import {
  GoogleGenAI,
  type GenerateContentResponse,
  type Part,
} from "@google/genai";
import { z } from "zod";
import { AppError } from "@/services/errors";
import { parseQuotaError, type QuotaInfo } from "./ai-quota";

export const AI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "";
export const EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 1536;

const THINKING_BUDGET = process.env.GEMINI_THINKING_BUDGET
  ? Number(process.env.GEMINI_THINKING_BUDGET)
  : undefined;

export type AiUsage = {
  calls: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
};

/** Returns true when Gemini API key is present in the environment. */
export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/** Returns true when presentation/demo mode is active (bypasses 24h agent cooldowns). */
export function isDemoMode(): boolean {
  return (
    process.env.DEMO_MODE === "true" ||
    process.env.DISABLE_AGENT_COOLDOWNS === "true" ||
    process.env.DISABLE_ASSESSMENT_COOLDOWN === "true"
  );
}

/** Thrown for 429 quota limits so callers/queues know whether to wait seconds or hours. */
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
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<
    string,
    unknown
  >;
  return rest;
}

function getHttpStatus(error: unknown): number | undefined {
  return (error as { status?: number })?.status;
}

function getQuotaInfo(error: unknown): QuotaInfo | null {
  const message = error instanceof Error ? error.message : "";
  return parseQuotaError(getHttpStatus(error), message);
}

function toAiAppError(label: string, error: unknown, model: string): AppError {
  const quota = getQuotaInfo(error);
  if (quota) {
    console.warn(
      `[ai:${label}] ${quota.kind} quota hit on ${model}; retry in ${quota.retryAfterSeconds}s`,
    );
    return new AiQuotaError(quota);
  }

  const message = error instanceof Error ? error.message : String(error);
  const status = getHttpStatus(error);

  if (
    status === 404 ||
    /is not found|not supported for generateContent/i.test(message)
  ) {
    console.error(`[ai:${label}] model "${model}" is not available.`);
    return new AppError(
      "The configured AI model is not available. Please contact the administrator.",
      500,
    );
  }

  console.error(`[ai:${label}] request failed:`, message.slice(0, 500));
  return new AppError(
    "The AI service is temporarily unavailable. Please try again.",
    502,
  );
}

function isSchemaRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  return (
    getHttpStatus(error) === 400 &&
    /schema|too many states|nesting|complex|constraint/i.test(message)
  );
}

type GenerateJsonOptions<S extends z.ZodType> = {
  label: string;
  schema: S;
  system: string;
  parts: Part[];
  temperature?: number;
  retries?: number;
};

/**
 * Generates structured JSON validated against a Zod schema.
 * Retries once on malformed/truncated output and falls back cleanly if
 * Gemini rejects a complex JSON schema or hits a daily quota with a fallback model configured.
 */
export async function generateJson<S extends z.ZodType>(
  opts: GenerateJsonOptions<S>,
): Promise<{ data: z.infer<S>; usage: AiUsage; model: string }> {
  const ai = getClient();
  const jsonSchema = toJsonSchema(opts.schema);
  const maxAttempts = (opts.retries ?? 1) + 1;
  const usage: AiUsage = {
    calls: 0,
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  let model = AI_MODEL;
  let useNativeSchema = true;
  let lastProblem = "";

  const callModel = (parts: Part[]): Promise<GenerateContentResponse> => {
    const systemInstruction = useNativeSchema
      ? opts.system
      : `${opts.system}\n\nReturn ONLY one JSON object (no prose, no code fences) matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`;

    return ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        ...(useNativeSchema ? { responseJsonSchema: jsonSchema } : {}),
        temperature: opts.temperature ?? 0,
        ...(THINKING_BUDGET !== undefined && !Number.isNaN(THINKING_BUDGET)
          ? { thinkingConfig: { thinkingBudget: THINKING_BUDGET } }
          : {}),
      },
    });
  };

  const requestWithRecovery = async (
    parts: Part[],
  ): Promise<GenerateContentResponse> => {
    try {
      return await callModel(parts);
    } catch (error) {
      const quota = getQuotaInfo(error);
      if (quota?.kind === "daily" && FALLBACK_MODEL && model !== FALLBACK_MODEL) {
        console.warn(
          `[ai:${opts.label}] daily quota on ${model}; switching to ${FALLBACK_MODEL}`,
        );
        model = FALLBACK_MODEL;
        try {
          return await callModel(parts);
        } catch (fallbackError) {
          throw toAiAppError(opts.label, fallbackError, model);
        }
      }

      if (useNativeSchema && isSchemaRejection(error)) {
        console.warn(
          `[ai:${opts.label}] schema rejected by API; retrying in plain JSON mode`,
        );
        useNativeSchema = false;
        try {
          return await callModel(parts);
        } catch (jsonModeError) {
          throw toAiAppError(opts.label, jsonModeError, model);
        }
      }

      throw toAiAppError(opts.label, error, model);
    }
  };

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const parts: Part[] = lastProblem
      ? [
          ...opts.parts,
          {
            text: `Your previous output was invalid (${lastProblem}). Return corrected JSON only.`,
          },
        ]
      : opts.parts;

    const response = await requestWithRecovery(parts);
    usage.calls += 1;
    usage.promptTokens += response.usageMetadata?.promptTokenCount ?? 0;
    usage.outputTokens += response.usageMetadata?.candidatesTokenCount ?? 0;
    usage.totalTokens += response.usageMetadata?.totalTokenCount ?? 0;

    if (String(response.candidates?.[0]?.finishReason) === "MAX_TOKENS") {
      lastProblem = "output was truncated; be more concise";
      continue;
    }

    const rawText = response.text
      ?.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")
      .trim();
    if (!rawText) {
      lastProblem = "empty response";
      continue;
    }

    try {
      const parsed = opts.schema.safeParse(JSON.parse(rawText));
      if (parsed.success) {
        return { data: parsed.data, usage, model };
      }
      lastProblem = parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
        .join("; ");
    } catch {
      lastProblem = "not valid JSON";
    }
  }

  console.error(`[ai:${opts.label}] failed validation: ${lastProblem}`);
  throw new AppError(
    "The AI returned an unusable response. Please try again.",
    502,
  );
}

type GenerateTextOptions = {
  label?: string;
  system?: string;
  prompt: string;
  temperature?: number;
  model?: string;
};

/** Generates a plain text response (used by coaching and match explanation prompts). */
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
        temperature: opts.temperature ?? 0.5,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty response received from AI");
    }

    return text;
  } catch (error) {
    throw toAiAppError(label, error, targetModel);
  }
}

/**
 * Generates a 1536-dimensional embedding vector using Gemini for pgvector similarity search.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    throw new AppError("Cannot generate embedding for empty text", 400);
  }

  const ai = getClient();

  try {
    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: cleaned.slice(0, 8000),
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `Unexpected embedding dimension: got ${values?.length ?? 0}, expected ${EMBEDDING_DIMENSIONS}`,
      );
    }

    return values;
  } catch (error) {
    throw toAiAppError("embedding", error, EMBEDDING_MODEL);
  }
}

/** Formats a numeric vector array into the pgvector literal format "[0.1,0.2,...]". */
export function toPgVector(values: number[]): string {
  return `[${values.join(",")}]`;
}
