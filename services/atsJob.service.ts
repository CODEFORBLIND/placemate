import { createHash } from "node:crypto";
import { AiQuotaError, isDemoMode } from "@/lib/ai";
import { MAX_RESUME_BYTES, assertPdfBytes } from "@/lib/ats/resume-parser";
import { decideNext, type Failure } from "@/lib/ats/queue-policy";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import * as repo from "@/repositories/resumeAnalysis.repository";
import type { AnalysisStatus, ResumeAnalysisRow } from "@/repositories/resumeAnalysis.repository";
import { ATS_RUBRIC_VERSION, type AtsAnalysis } from "@/schemas/ats.schema";
import { analyzeResume, resolveKnownDomain } from "./ats.service";
import { AppError, NotFoundError, ValidationError } from "./errors";
import * as studentService from "./student.service";
import * as matcherService from "./matcher.service";

const BUCKET = "resumes";
const MAX_NEW_ANALYSES_PER_HOUR = 5;
const STALE_LOCK_MS = 10 * 60 * 1000; // a worker that has been silent this long is presumed dead
const MIN_SECONDS_BETWEEN_JOBS = Number(process.env.ATS_MIN_SECONDS_BETWEEN_JOBS ?? 6); // ~10 requests/min

/* ------------------------------------------------------------------ */
/* What the API returns                                                 */
/* ------------------------------------------------------------------ */

export type JobView = {
  id: number;
  status: AnalysisStatus;
  /** true when the answer came from an earlier identical analysis: no AI call was made */
  cached: boolean;
  createdAt: string;
  completedAt: string | null;
  /** queued jobs that are waiting (AI quota / retry backoff): when they will next run */
  retryAt: string | null;
  waiting: "quota" | "retry" | null;
  error: { code: string; message: string } | null;
  result: AtsAnalysis | null; // only when status === "done"
};

export type StatusView = { job: JobView | null; lastCompleted: JobView | null };

const isDue = (row: ResumeAnalysisRow) => new Date(row.run_after).getTime() <= Date.now();

function toView(row: ResumeAnalysisRow, cached = false): JobView {
  const waiting =
    row.status === "queued" && row.error_code
      ? row.error_code.startsWith("AI_QUOTA")
        ? "quota"
        : "retry"
      : null;
  return {
    id: row.id,
    status: row.status,
    cached,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    retryAt: row.status === "queued" && !isDue(row) ? row.run_after : null,
    waiting,
    error: row.error_code && (row.status === "failed" || waiting) ? { code: row.error_code, message: row.error_message ?? "" } : null,
    result: row.status === "done" ? row.result : null,
  };
}

/* ------------------------------------------------------------------ */
/* Storage helpers                                                      */
/* ------------------------------------------------------------------ */

const sha256Of = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

/** Students may only read their own folder. (The older PATCH /resume route accepts any path string.) */
function assertOwnPath(studentId: number, path: string) {
  if (!path.startsWith(`${studentId}/`) || path.includes(".."))
    throw new ValidationError("Resume file not found. Please upload it again.");
}

async function uploadResume(path: string, bytes: Uint8Array) {
  const { error } = await getSupabaseAdmin().storage.from(BUCKET).upload(path, bytes, {
    contentType: "application/pdf",
    upsert: true, // same bytes => same path: re-uploading an identical file is harmless
  });
  if (error) {
    console.error("🔥 SUPABASE STORAGE ERROR:", error);
    throw new AppError("Could not store your resume. Please try again.", 502);
  }
}

async function downloadResume(path: string): Promise<Uint8Array> {
  const { data, error } = await getSupabaseAdmin().storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(`Failed to download resume: ${error?.message ?? "no data"}`);
  return new Uint8Array(await data.arrayBuffer());
}

/* ------------------------------------------------------------------ */
/* Submit (called by POST)                                              */
/* ------------------------------------------------------------------ */

export type SubmitInput = {
  studentId: number; // always from the verified session, never from the request body
  preferredRoles: string[] | null;
  currentResumePath: string | null;
  domainOverride?: string | null;
  file?: Uint8Array | null; // omit to re-analyze the stored resume
};

/**
 * Cache-or-enqueue. Order matters:
 *   1. hash the file, 2. look for an identical non-failed analysis (cache hit / already running),
 *   3. only then apply the hourly limit and create a new job.
 * Identical re-submissions therefore cost nothing and are never rate-limited.
 */
export async function submit(input: SubmitInput): Promise<{ job: JobView; shouldProcess: boolean }> {
  const { studentId } = input;
  const domainOverride = input.domainOverride?.trim() || null;
  // Throws a clear ValidationError for an unknown domain.
  const domainKey = resolveKnownDomain({ domainOverride, preferredRoles: input.preferredRoles })?.domain.id ?? "auto";

  let storagePath: string;
  let sha256: string;
  if (input.file) {
    assertPdfBytes(input.file);
    sha256 = sha256Of(input.file);
    storagePath = `${studentId}/${sha256}.pdf`;
    await uploadResume(storagePath, input.file);
    if (input.currentResumePath !== storagePath) await studentService.setResume(studentId, storagePath);
  } else {
    const path = input.currentResumePath?.trim();
    if (!path) throw new ValidationError("Upload your resume first");
    assertOwnPath(studentId, path);
    storagePath = path;
    sha256 = sha256Of(await downloadResume(path));
  }

  const existing = await repo.findActiveByKey(studentId, sha256, domainKey, ATS_RUBRIC_VERSION);
  if (existing) {
    return {
      job: toView(existing, existing.status === "done"),
      shouldProcess: existing.status === "queued" && isDue(existing), // nudges a job stuck after a restart
    };
  }

  if (!isDemoMode()) {
    const recent = await repo.countCreatedSince(studentId, new Date(Date.now() - 60 * 60 * 1000));
    if (recent >= MAX_NEW_ANALYSES_PER_HOUR)
      throw new AppError("You have analysed your resume several times in the last hour. Please try again later.", 429);
  }

  const { row, created } = await repo.insertQueued({
    studentId,
    sha256,
    domainKey,
    rubricVersion: ATS_RUBRIC_VERSION,
    storagePath,
    domainOverride,
    preferredRoles: input.preferredRoles?.length ? input.preferredRoles : null,
  });
  return {
    job: toView(row, !created && row.status === "done"),
    shouldProcess: created || (row.status === "queued" && isDue(row)),
  };
}

/* ------------------------------------------------------------------ */
/* Status (called by GET; the UI polls this)                            */
/* ------------------------------------------------------------------ */

/**
 * `kickId` is set when a job is due but nobody is running it (server restart, quota wait finished,
 * crashed worker). The route starts it in the background: the queue needs no cron to make progress
 * while students are using the page. The claim is atomic, so double kicks are harmless.
 */
export async function getStatus(
  studentId: number,
  jobId?: number,
): Promise<{ status: StatusView; kickId: number | null }> {
  let row = jobId !== undefined ? await repo.findByIdForStudent(jobId, studentId) : await repo.findLatest(studentId);
  if (jobId !== undefined && !row) throw new NotFoundError("Analysis", jobId);
  if (!row) return { status: { job: null, lastCompleted: null }, kickId: null };

  if (row.status === "processing" && row.locked_at && Date.now() - new Date(row.locked_at).getTime() > STALE_LOCK_MS) {
    await repo.requeueStale(new Date(Date.now() - STALE_LOCK_MS));
    row = (await repo.findByIdForStudent(row.id, studentId)) ?? row;
  }

  const lastDone = row.status === "done" ? null : await repo.findLatestDone(studentId);
  return {
    status: { job: toView(row), lastCompleted: lastDone ? toView(lastDone) : null },
    kickId: row.status === "queued" && isDue(row) ? row.id : null,
  };
}

/* ------------------------------------------------------------------ */
/* Worker                                                               */
/* ------------------------------------------------------------------ */

// In-process concurrency cap so a burst of uploads doesn't trip the per-minute limit.
function createLimiter(max: number) {
  let active = 0;
  const waiters: (() => void)[] = [];
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((resolve) => waiters.push(resolve));
    else active++;
    try {
      return await fn();
    } finally {
      const next = waiters.shift();
      if (next) next(); // hand the slot over directly
      else active--;
    }
  };
}
const limiter = createLimiter(Math.max(1, Number(process.env.ATS_MAX_CONCURRENCY ?? 2)));

function toFailure(error: unknown): Failure {
  if (error instanceof AiQuotaError)
    return { type: "quota", kind: error.kind, retryAfterSeconds: error.retryAfterSeconds };
  if (error instanceof ValidationError) return { type: "permanent", message: error.message };
  return { type: "transient" };
}

/** Runs one job. Never throws: every outcome is recorded on the row. */
export async function runJob(jobId: number): Promise<void> {
  let row: ResumeAnalysisRow | null = null;
  try {
    row = await repo.claim(jobId); // atomic: null if not due or already taken
    if (!row) return;
    const job = row;
    const started = Date.now();

    const analysis = await limiter(async () => {
      const bytes = await downloadResume(job.resume_storage_path);
      return analyzeResume(bytes, { domainOverride: job.domain_override, preferredRoles: job.preferred_roles });
    });
    await repo.markDone(job.id, analysis);
    // Keep the student's pgvector profile embedding in sync with their newly parsed resume
    await matcherService.syncStudentEmbedding(job.student_id, analysis).catch((err) => {
      console.warn(
        `[ats] job ${job.id}: student embedding sync skipped:`,
        err instanceof Error ? err.message : err,
      );
    });
    console.info(
      `[ats] job ${job.id} done in ${Math.round((Date.now() - started) / 1000)}s ` +
        `(${analysis.meta.model}, ${analysis.meta.usage.totalTokens} tokens)`,
    );
  } catch (error) {
    console.error(`[ats] job ${jobId} failed:`, error instanceof Error ? error.message : error);
    if (!row) return; // the claim itself failed: nothing to record, the job stays queued
    try {
      const decision = decideNext(toFailure(error), row.attempts, new Date(row.created_at));
      if (decision.action === "requeue") await repo.requeue(row, decision);
      else await repo.markFailed(row.id, decision.code, decision.message);
    } catch (recordError) {
      // Row stays "processing"; stale-lock recovery returns it to the queue.
      console.error(`[ats] job ${jobId}: could not record failure:`, recordError);
    }
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** For the cron/bulk worker route: recover dead jobs, then work through due ones one at a time. */
export async function processDue(limit = 3): Promise<{ recovered: number; processed: number }> {
  const recovered = await repo.requeueStale(new Date(Date.now() - STALE_LOCK_MS));
  const ids = await repo.listDueIds(limit);
  for (let i = 0; i < ids.length; i++) {
    await runJob(ids[i]);
    if (i < ids.length - 1) await sleep(MIN_SECONDS_BETWEEN_JOBS * 1000);
  }
  return { recovered, processed: ids.length };
}

export { MAX_RESUME_BYTES };
