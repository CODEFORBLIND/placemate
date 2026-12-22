import { GoogleGenAI, type GenerateContentResponse, type Part } from "@google/genai";
import { z } from "zod";
import { AppError } from "@/services/errors";
import { parseQuotaError, type QuotaInfo } from "./ai-quota";

export const AI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
// Optional. Free-tier quotas are counted per model, so a second model keeps the queue moving when
// the primary one hits its daily limit. Scores can differ slightly between models (see meta.model).
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "";

// Optional: cap "thinking" tokens (they are billed as output). Unset = model default.
const THINKING_BUDGET = process.env.GEMINI_THINKING_BUDGET ? Number(process.env.GEMINI_THINKING_BUDGET) : undefined;

export type AiUsage = { calls: number; promptTokens: number; outputTokens: number; totalTokens: number };

/** Thrown for 429s. `kind` tells the queue whether to retry in seconds or in hours. */
export class AiQuotaError extends AppError {
  kind: QuotaInfo["kind"];
  retryAfterSeconds: number;

  constructor(info: QuotaInfo) {
    super(
      info.kind === "daily"
        ? "The daily AI quota has been reached."
        : "The AI service is busy (per-minute limit).",
      429,
    );
    this.kind = info.kind;
    this.retryAfterSeconds = info.retryAfterSeconds;
  }
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (client) return client;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AppError("AI service is not configured", 503);
  client = new GoogleGenAI({ apiKey, httpOptions: { timeout: 120_000 } });
  return client;
}

function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

function statusOf(error: unknown): number | undefined {
  return (error as { status?: number })?.status;
}

function quotaOf(error: unknown): QuotaInfo | null {
  return parseQuotaError(statusOf(error), error instanceof Error ? error.message : "");
}

function apiFailure(label: string, error: unknown, model: string): AppError {
  const quota = quotaOf(error);
  if (quota) {
    console.warn(`[ai:${label}] ${quota.kind} quota hit on ${model}; retry in ${quota.retryAfterSeconds}s`);
    return new AiQuotaError(quota);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (statusOf(error) === 404 || /is not found|not supported for generateContent/i.test(message)) {
    console.error(`[ai:${label}] model "${model}" is not available. Check GEMINI_MODEL (retired models return 404).`);
    return new AppError("The configured AI model is not available. Please contact the administrator.", 500);
  }
  console.error(`[ai:${label}] request failed`, message.slice(0, 500));
  return new AppError("The AI service is temporarily unavailable. Please try again.", 502);
}

// Large nested schemas can be rejected by Gemini's structured-output engine.
function isSchemaRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  return statusOf(error) === 400 && /schema|too many states|nesting|complex|constraint/i.test(message);
}

type GenerateJsonOptions<S extends z.ZodType> = {
  label: string; // logs/errors only
  schema: S;
  system: string;
  parts: Part[];
  temperature?: number; // default 0: deterministic as far as the API allows
  retries?: number; // extra attempts after the first (default 1)
};

/**
 * Schema-constrained generation + Zod validation.
 * - Temperature defaults to 0. (Gemini is still not bit-for-bit deterministic; the result cache is.)
 * - Retries once on invalid/truncated output, telling the model what was wrong.
 * - If the API rejects the schema as too complex, falls back to JSON mode with the schema in the prompt.
 * - 429s throw AiQuotaError (minute vs daily); on a daily quota it first tries GEMINI_FALLBACK_MODEL.
 * - Returns token usage and the model that actually answered.
 */
export async function generateJson<S extends z.ZodType>(
  opts: GenerateJsonOptions<S>,
): Promise<{ data: z.infer<S>; usage: AiUsage; model: string }> {
  const ai = getClient();
  const jsonSchema = toJsonSchema(opts.schema);
  const attempts = (opts.retries ?? 1) + 1;
  const usage: AiUsage = { calls: 0, promptTokens: 0, outputTokens: 0, totalTokens: 0 };
  let model = AI_MODEL;
  let nativeSchema = true;
  let lastProblem = "";

  const callModel = (parts: Part[]): Promise<GenerateContentResponse> =>
    ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: nativeSchema
          ? opts.system
          : `${opts.system}\n\nReturn ONLY one JSON object (no prose, no code fences) matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
        responseMimeType: "application/json",
        ...(nativeSchema ? { responseJsonSchema: jsonSchema } : {}),
        temperature: opts.temperature ?? 0,
        ...(THINKING_BUDGET !== undefined && !Number.isNaN(THINKING_BUDGET)
          ? { thinkingConfig: { thinkingBudget: THINKING_BUDGET } }
          : {}),
      },
    });

  /** One request, with the two recoverable API failures handled in place. */
  const request = async (parts: Part[]): Promise<GenerateContentResponse> => {
    try {
      return await callModel(parts);
    } catch (error) {
      const quota = quotaOf(error);
      if (quota?.kind === "daily" && FALLBACK_MODEL && model !== FALLBACK_MODEL) {
        console.warn(`[ai:${opts.label}] daily quota on ${model}; switching to ${FALLBACK_MODEL}`);
        model = FALLBACK_MODEL;
        try {
          return await callModel(parts);
        } catch (error2) {
          throw apiFailure(opts.label, error2, model);
        }
      }
      if (nativeSchema && isSchemaRejection(error)) {
        console.warn(`[ai:${opts.label}] schema rejected by API; retrying in JSON mode`);
        nativeSchema = false;
        try {
          return await callModel(parts);
        } catch (error2) {
          throw apiFailure(opts.label, error2, model);
        }
      }
      throw apiFailure(opts.label, error, model);
    }
  };

  for (let attempt = 0; attempt < attempts; attempt++) {
    const parts: Part[] = lastProblem
      ? [...opts.parts, { text: `Your previous output was invalid (${lastProblem}). Return corrected JSON only.` }]
      : opts.parts;

    const response = await request(parts);
    usage.calls += 1;
    usage.promptTokens += response.usageMetadata?.promptTokenCount ?? 0;
    usage.outputTokens += response.usageMetadata?.candidatesTokenCount ?? 0;
    usage.totalTokens += response.usageMetadata?.totalTokenCount ?? 0;

    if (String(response.candidates?.[0]?.finishReason) === "MAX_TOKENS") {
      lastProblem = "output was truncated; be more concise";
      continue;
    }
    const text = response.text?.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "").trim();
    if (!text) {
      lastProblem = "empty response";
      continue;
    }

    try {
      const parsed = opts.schema.safeParse(JSON.parse(text));
      if (parsed.success) return { data: parsed.data, usage, model };
      lastProblem = parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
        .join("; ");
    } catch {
      lastProblem = "not valid JSON";
    }
  }

  console.error(`[ai:${opts.label}] gave up: ${lastProblem}`);
  throw new AppError("The AI returned an unusable response. Please try again.", 502);
}

type GenerateTextOptions = {
  label?: string;
  system?: string;
  prompt: string;
  temperature?: number;
  model?: string;
};

/**
 * Standard text generation.
 * Used for when we want a plain text response (like a paragraph or essay) rather than strict JSON.
 */
export async function generateText(opts: GenerateTextOptions): Promise<string> {
  const ai = getClient();
  const label = opts.label || "text-gen";
  const targetModel = opts.model || AI_MODEL;
  
  try {
    const response = await ai.models.generateContent({
      model: targetModel,
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
      config: {
        ...(opts.system ? { systemInstruction: opts.system } : {}),
        temperature: opts.temperature ?? 0.7,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty response received from AI");
    }

    return text;
  } catch (error) {
    const quota = quotaOf(error);
    if (quota) {
      console.warn(`[ai:${label}] ${quota.kind} quota hit; retry in ${quota.retryAfterSeconds}s`);
      throw new AiQuotaError(quota);
    }
    
    console.error(`[ai:${label}] request failed`, error instanceof Error ? error.message : String(error));
    throw new AppError("The AI service is temporarily unavailable. Please try again.", 502);
  }
}