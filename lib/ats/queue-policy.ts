/**
 * What to do when an analysis job fails. Pure (no I/O) so it can be unit-tested.
 * The worker maps a raw error to a Failure; this decides requeue-vs-fail and when to retry.
 */
export const MAX_ATTEMPTS = 3;
export const MAX_JOB_AGE_MS = 24 * 60 * 60 * 1000;

export type Failure =
  | { type: "quota"; kind: "minute" | "daily"; retryAfterSeconds: number }
  | { type: "permanent"; message: string } // e.g. password-protected or empty PDF: retrying cannot help
  | { type: "transient"; message?: string }; // AI hiccup, network, storage: retry with backoff

export type Decision =
  | { action: "requeue"; runAfter: Date; refundAttempt: boolean; code: string; message: string }
  | { action: "fail"; code: string; message: string };

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 90) return `${s} seconds`;
  const m = Math.round(s / 60);
  if (m < 90) return `${m} minutes`;
  const h = Math.floor(s / 3600);
  const rest = Math.round((s % 3600) / 60);
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

export function decideNext(failure: Failure, attempts: number, createdAt: Date, now: Date = new Date()): Decision {
  if (failure.type === "permanent") {
    return { action: "fail", code: "INVALID_RESUME", message: failure.message };
  }

  if (failure.type === "quota") {
    if (now.getTime() - createdAt.getTime() > MAX_JOB_AGE_MS) {
      return {
        action: "fail",
        code: "AI_QUOTA_EXPIRED",
        message: "The AI quota stayed exhausted for too long. Please try again later.",
      };
    }
    const max = failure.kind === "daily" ? 26 * 3600 : 600;
    const delay = Math.min(Math.max(failure.retryAfterSeconds + 5, 15), max);
    return {
      action: "requeue",
      runAfter: new Date(now.getTime() + delay * 1000),
      refundAttempt: true, // waiting for quota is not the resume's fault: do not burn an attempt
      code: failure.kind === "daily" ? "AI_QUOTA_DAILY" : "AI_QUOTA_MINUTE",
      message:
        failure.kind === "daily"
          ? `The daily AI quota has been reached. Your analysis will run automatically in about ${formatDuration(delay)}.`
          : `The AI service is busy. Retrying automatically in about ${formatDuration(delay)}.`,
    };
  }

  if (attempts >= MAX_ATTEMPTS) {
    return {
      action: "fail",
      code: "ANALYSIS_FAILED",
      message: "We couldn't analyze this resume right now. Please try again later.",
    };
  }
  const delay = 30 * 2 ** Math.max(0, attempts - 1); // 30s, 60s, ...
  return {
    action: "requeue",
    runAfter: new Date(now.getTime() + delay * 1000),
    refundAttempt: false,
    code: "RETRYING",
    message: `Something went wrong; retrying automatically in about ${formatDuration(delay)}.`,
  };
}
