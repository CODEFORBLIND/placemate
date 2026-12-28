import { z } from "zod";
import { ApiError } from "./client-api";

export type FieldErrors = Record<string, string>;

/**
 * Validates form input against a Zod schema and returns a map of
 * field name -> human-readable error message.
 */
export function validateForm<T>(
  schema: z.ZodType<T>,
  data: unknown,
): { ok: true; data: T } | { ok: false; errors: FieldErrors; message: string } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }

  const count = Object.keys(errors).length;
  const firstMsg = result.error.issues[0]?.message ?? "Please review the highlighted fields.";
  const message =
    count > 1
      ? `Please fix the ${count} highlighted fields below.`
      : firstMsg;

  return { ok: false, errors, message };
}

/**
 * Extracts per-field errors from a backend ApiError (`details: Record<string, string[]>`).
 * Also infers the most likely field for common conflict errors (e.g. duplicate email or roll number).
 */
export function extractApiErrors(err: unknown): {
  message: string;
  fieldErrors: FieldErrors;
  code?: string;
} {
  if (!(err instanceof ApiError)) {
    return {
      message:
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      fieldErrors: {},
    };
  }

  const fieldErrors: FieldErrors = {};
  if (err.details && typeof err.details === "object") {
    for (const [key, messages] of Object.entries(err.details)) {
      if (Array.isArray(messages) && typeof messages[0] === "string") {
        const rootKey = key.split(".")[0] || "_form";
        if (!fieldErrors[rootKey]) {
          fieldErrors[rootKey] = messages[0];
        }
      }
    }
  }

  // Helpful heuristic mapping when server returns a 409 Conflict without field details
  if (Object.keys(fieldErrors).length === 0) {
    const lower = err.message.toLowerCase();
    if (lower.includes("roll number")) {
      fieldErrors.rollNo = err.message;
    } else if (lower.includes("email")) {
      fieldErrors.email = err.message;
    } else if (lower.includes("old password") || lower.includes("current password")) {
      fieldErrors.oldPassword = err.message;
    } else if (lower.includes("graduation year")) {
      fieldErrors.graduationYear = err.message;
    } else if (lower.includes("active backlogs")) {
      fieldErrors.activeBacklogs = err.message;
    }
  }

  const fieldCount = Object.keys(fieldErrors).filter((k) => k !== "_form").length;
  const summary =
    fieldCount > 1
      ? `Please fix the ${fieldCount} highlighted fields below.`
      : err.message;

  return {
    message: summary,
    fieldErrors,
    code: err.code,
  };
}

/**
 * Safely parses a required numeric input string. Returns NaN when blank or non-numeric
 * so Zod's number validation produces a clear, consistent error message.
 */
export function parseNumberInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

/**
 * Safely parses an optional numeric input string.
 * Blank returns null; non-numeric strings return NaN so Zod flags the field!
 */
export function parseOptionalNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}
