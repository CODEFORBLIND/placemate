/**
 * Classifies a Gemini 429 so the queue can tell a per-minute limit (retry in seconds) from a
 * per-day limit (retry in hours). No imports: pure and unit-testable.
 */
export type QuotaInfo = { kind: "minute" | "daily"; retryAfterSeconds: number };

export function parseQuotaError(status: number | undefined, message: string): QuotaInfo | null {
  if (status !== 429 && !/RESOURCE_EXHAUSTED/.test(message)) return null;

  let body: any = null;
  try {
    body = JSON.parse(message);
  } catch {
    /* message is not JSON: fall back to text matching */
  }

  const details: any[] = Array.isArray(body?.error?.details) ? body.error.details : [];
  const violations = details.flatMap((d) => (Array.isArray(d?.violations) ? d.violations : []));
  const text = `${JSON.stringify(violations)} ${body?.error?.message ?? message}`;
  const kind: QuotaInfo["kind"] = /PerDay|per day|requests per day/i.test(text) ? "daily" : "minute";

  // RetryInfo.retryDelay looks like "9012s" / "26.5s"; the message says "retry in 2h30m12.18s".
  let seconds = NaN;
  const retryDelay = details.find((d) => typeof d?.retryDelay === "string")?.retryDelay;
  if (typeof retryDelay === "string") seconds = parseFloat(retryDelay);
  if (!Number.isFinite(seconds)) {
    const m = text.match(/retry in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i);
    if (m && (m[1] || m[2] || m[3])) seconds = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + parseFloat(m[3] ?? "0");
  }
  if (!Number.isFinite(seconds) || seconds <= 0) seconds = kind === "daily" ? 3600 : 30;
  return { kind, retryAfterSeconds: Math.ceil(seconds) };
}
