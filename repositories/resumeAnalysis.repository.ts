import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { AtsAnalysis } from "@/schemas/ats.schema";
import type { Json } from "@/types/database";

// Service-role access only: the table has RLS enabled with no policies (see the migration).
// Not part of the generated Database types yet, so the row type is declared here.
const TABLE = "resume_analyses";

export type AnalysisStatus = "queued" | "processing" | "done" | "failed";

export type ResumeAnalysisRow = {
  id: number;
  student_id: number;
  resume_sha256: string;
  domain_key: string;
  rubric_version: string;
  resume_storage_path: string;
  domain_override: string | null;
  preferred_roles: string[] | null;
  status: AnalysisStatus;
  attempts: number;
  run_after: string;
  locked_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  ats_score: number | null;
  role_fit_score: number | null;
  domain_id: string | null;
  domain_source: string | null;
  domain_confidence: string | null;
  result: AtsAnalysis | null;
  model: string | null;
  total_tokens: number | null;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type NewAnalysis = {
  studentId: number;
  sha256: string;
  domainKey: string;
  rubricVersion: string;
  storagePath: string;
  domainOverride: string | null;
  preferredRoles: string[] | null;
};

const db = () => getSupabaseAdmin();
const nowIso = () => new Date().toISOString();

/** The non-failed row for this key (at most one, enforced by the unique index): cached result or in-flight job. */
export async function findActiveByKey(
  studentId: number,
  sha256: string,
  domainKey: string,
  rubricVersion: string,
): Promise<ResumeAnalysisRow | null> {
  const { data, error } = await db()
    .from(TABLE)
    .select("*")
    .eq("student_id", studentId)
    .eq("resume_sha256", sha256)
    .eq("domain_key", domainKey)
    .eq("rubric_version", rubricVersion)
    .neq("status", "failed")
    .maybeSingle();
  if (error) throw new Error(`Failed to fetch analysis: ${error.message}`);
  return data as unknown as ResumeAnalysisRow | null;
}

/**
 * Race-safe enqueue: the unique index rejects a duplicate, and we return the existing row instead.
 * created=false means "cache hit or already in flight".
 */
export async function insertQueued(input: NewAnalysis): Promise<{ row: ResumeAnalysisRow; created: boolean }> {
  const { data, error } = await db()
    .from(TABLE)
    .insert({
      student_id: input.studentId,
      resume_sha256: input.sha256,
      domain_key: input.domainKey,
      rubric_version: input.rubricVersion,
      resume_storage_path: input.storagePath,
      domain_override: input.domainOverride,
      preferred_roles: input.preferredRoles,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      const existing = await findActiveByKey(input.studentId, input.sha256, input.domainKey, input.rubricVersion);
      if (existing) return { row: existing, created: false };
    }
    throw new Error(`Failed to queue analysis: ${error.message}`);
  }
  return { row: data as unknown as ResumeAnalysisRow, created: true };
}

export async function findByIdForStudent(id: number, studentId: number): Promise<ResumeAnalysisRow | null> {
  const { data, error } = await db().from(TABLE).select("*").eq("id", id).eq("student_id", studentId).maybeSingle();
  if (error) throw new Error(`Failed to fetch analysis: ${error.message}`);
  return data as unknown as ResumeAnalysisRow | null;
}

export async function findLatest(studentId: number): Promise<ResumeAnalysisRow | null> {
  const { data, error } = await db()
    .from(TABLE)
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to fetch analysis: ${error.message}`);
  return data as unknown as ResumeAnalysisRow | null;
}

export async function findLatestDone(studentId: number): Promise<ResumeAnalysisRow | null> {
  const { data, error } = await db()
    .from(TABLE)
    .select("*")
    .eq("student_id", studentId)
    .eq("status", "done")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to fetch analysis: ${error.message}`);
  return data as unknown as ResumeAnalysisRow | null;
}

/** Batch helper: returns the latest completed ATS & role-fit scores for a set of student IDs. */
export async function findLatestScoresByStudentIds(
  studentIds: number[],
): Promise<Map<number, { atsScore: number | null; roleFitScore: number | null; domainId: string | null }>> {
  const map = new Map<
    number,
    { atsScore: number | null; roleFitScore: number | null; domainId: string | null }
  >();
  if (studentIds.length === 0) return map;

  const { data, error } = await db()
    .from(TABLE)
    .select("student_id, ats_score, role_fit_score, domain_id, completed_at")
    .in("student_id", studentIds)
    .eq("status", "done")
    .order("completed_at", { ascending: false });

  if (error) throw new Error(`Failed to fetch analysis scores: ${error.message}`);

  for (const row of data ?? []) {
    if (!map.has(row.student_id)) {
      map.set(row.student_id, {
        atsScore: row.ats_score,
        roleFitScore: row.role_fit_score,
        domainId: row.domain_id,
      });
    }
  }
  return map;
}

/** Rows created since `since`, any status: the basis of the per-student hourly limit. */
export async function countCreatedSince(studentId: number, since: Date): Promise<number> {
  const { count, error } = await db()
    .from(TABLE)
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .gte("created_at", since.toISOString());
  if (error) throw new Error(`Failed to count analyses: ${error.message}`);
  return count ?? 0;
}

/**
 * Atomically takes a due job. Compare-and-set on (status, attempts): if two workers race,
 * exactly one update matches and the other gets null.
 */
export async function claim(id: number): Promise<ResumeAnalysisRow | null> {
  const { data: row, error } = await db().from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to fetch analysis: ${error.message}`);
  const current = row as unknown as ResumeAnalysisRow | null;
  if (!current || current.status !== "queued" || new Date(current.run_after) > new Date()) return null;

  const now = nowIso();
  const { data, error: updateError } = await db()
    .from(TABLE)
    .update({
      status: "processing",
      attempts: current.attempts + 1,
      locked_at: now,
      started_at: current.started_at ?? now,
      updated_at: now,
    })
    .eq("id", id)
    .eq("status", "queued")
    .eq("attempts", current.attempts)
    .select("*");
  if (updateError) throw new Error(`Failed to claim analysis: ${updateError.message}`);
  return data && data.length ? (data[0] as unknown as ResumeAnalysisRow) : null;
}

export async function markDone(id: number, analysis: AtsAnalysis): Promise<void> {
  const now = nowIso();
  const { error } = await db()
    .from(TABLE)
    .update({
      status: "done",
      result: analysis as unknown as Json,
      ats_score: analysis.atsScore,
      role_fit_score: analysis.roleFit.score,
      domain_id: analysis.domain.id,
      domain_source: analysis.domain.source,
      domain_confidence: analysis.domain.confidence,
      model: analysis.meta.model,
      total_tokens: analysis.meta.usage.totalTokens,
      error_code: null,
      error_message: null,
      locked_at: null,
      completed_at: now,
      updated_at: now,
    })
    .eq("id", id);
  if (error) throw new Error(`Failed to save analysis: ${error.message}`);
}

export async function markFailed(id: number, code: string, message: string): Promise<void> {
  const now = nowIso();
  const { error } = await db()
    .from(TABLE)
    .update({ status: "failed", error_code: code, error_message: message, locked_at: null, completed_at: now, updated_at: now })
    .eq("id", id);
  if (error) throw new Error(`Failed to update analysis: ${error.message}`);
}

export async function requeue(
  row: Pick<ResumeAnalysisRow, "id" | "attempts">,
  opts: { runAfter: Date; code: string; message: string; refundAttempt: boolean },
): Promise<void> {
  const { error } = await db()
    .from(TABLE)
    .update({
      status: "queued",
      run_after: opts.runAfter.toISOString(),
      attempts: opts.refundAttempt ? Math.max(row.attempts - 1, 0) : row.attempts,
      error_code: opts.code,
      error_message: opts.message,
      locked_at: null,
      updated_at: nowIso(),
    })
    .eq("id", row.id);
  if (error) throw new Error(`Failed to requeue analysis: ${error.message}`);
}

/** Recovers jobs whose worker died mid-run (server restart, timeout): back to the queue. */
export async function requeueStale(lockedBefore: Date): Promise<number> {
  const { data, error } = await db()
    .from(TABLE)
    .update({ status: "queued", locked_at: null, updated_at: nowIso() })
    .eq("status", "processing")
    .lt("locked_at", lockedBefore.toISOString())
    .select("id");
  if (error) throw new Error(`Failed to recover stale analyses: ${error.message}`);
  return data?.length ?? 0;
}

export async function listDueIds(limit: number): Promise<number[]> {
  const { data, error } = await db()
    .from(TABLE)
    .select("id")
    .eq("status", "queued")
    .lte("run_after", nowIso())
    .order("run_after", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Failed to list queued analyses: ${error.message}`);
  return (data ?? []).map((r: { id: number }) => r.id);
}
