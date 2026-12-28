import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database, Json } from "@/types/database";
import { toRange } from "./util";

export type Assessment = Database["public"]["Tables"]["assessments"]["Row"];
export type AssessmentInsert =
  Database["public"]["Tables"]["assessments"]["Insert"];
export type AssessmentUpdate =
  Database["public"]["Tables"]["assessments"]["Update"];

export type AssessmentQuestion =
  Database["public"]["Tables"]["assessment_questions"]["Row"];

export const IN_PROGRESS_SUMMARY = "In progress";

export async function findById(id: number): Promise<Assessment | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch assessment: ${error.message}`);
  return data;
}

export async function findMany(page = 1, limit = 20): Promise<Assessment[]> {
  const { from, to } = toRange(page, limit);
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch assessments: ${error.message}`);
  return data ?? [];
}

export async function findByStudentId(
  studentId: number,
  page = 1,
  limit = 20,
): Promise<Assessment[]> {
  const { from, to } = toRange(page, limit);
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch assessments: ${error.message}`);
  return data ?? [];
}

/** Returns only completed assessments (excludes active "In progress" sessions). */
export async function findCompletedByStudentId(
  studentId: number,
  limit = 50,
): Promise<Assessment[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .eq("student_id", studentId)
    .or(`summary.is.null,summary.neq."${IN_PROGRESS_SUMMARY}"`)
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to fetch assessments: ${error.message}`);
  return data ?? [];
}

/** Batch helper: completed assessments for many students at once (avoids N+1 queries). */
export async function findCompletedByStudentIds(
  studentIds: number[],
): Promise<Assessment[]> {
  if (studentIds.length === 0) return [];

  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .in("student_id", studentIds)
    .or(`summary.is.null,summary.neq."${IN_PROGRESS_SUMMARY}"`)
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) throw new Error(`Failed to fetch assessments: ${error.message}`);
  return data ?? [];
}

export async function findLatestInProgressWithinHours(
  studentId: number,
  hours: number,
): Promise<Assessment | null> {
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .eq("student_id", studentId)
    .eq("summary", IN_PROGRESS_SUMMARY)
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch in-progress assessment: ${error.message}`);
  }
  return data;
}

export async function findLatestWithinHours(
  studentId: number,
  hours: number,
): Promise<Assessment | null> {
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .select("*")
    .eq("student_id", studentId)
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error)
    throw new Error(`Failed to fetch recent assessment: ${error.message}`);
  return data;
}

export async function create(
  assessment: AssessmentInsert,
): Promise<Assessment> {
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .insert(assessment)
    .select()
    .single();

  if (error) throw new Error(`Failed to create assessment: ${error.message}`);
  return data;
}

export async function update(
  id: number,
  assessment: AssessmentUpdate,
): Promise<Assessment> {
  const { data, error } = await getSupabaseAdmin()
    .from("assessments")
    .update({ ...assessment, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`Failed to update assessment: ${error.message}`);
  return data;
}

export async function remove(id: number): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("assessments")
    .delete()
    .eq("id", id);

  if (error) throw new Error(`Failed to delete assessment: ${error.message}`);
}

/* ------------------------------------------------------------------ */
/* Assessment questions (Tutor agent MCQs)                            */
/* ------------------------------------------------------------------ */

export async function insertQuestions(
  assessmentId: number,
  questions: {
    question_type: string;
    question_text: string;
    options: string[];
    correct_answer: string;
    explanation: string;
  }[],
): Promise<AssessmentQuestion[]> {
  const rows = questions.map((q) => ({
    assessment_id: assessmentId,
    question_type: q.question_type,
    question_text: q.question_text,
    options: q.options as unknown as Json,
    correct_answer: q.correct_answer,
    explanation: q.explanation,
  }));

  const { data, error } = await getSupabaseAdmin()
    .from("assessment_questions")
    .insert(rows)
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    throw new Error(`Failed to save assessment questions: ${error.message}`);
  }
  return data ?? [];
}

export async function findQuestionsByAssessmentId(
  assessmentId: number,
): Promise<AssessmentQuestion[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("assessment_questions")
    .select("*")
    .eq("assessment_id", assessmentId)
    .order("id", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch assessment questions: ${error.message}`);
  }
  return data ?? [];
}

export async function saveQuestionAnswers(
  answers: { id: number; userAnswer: string | null }[],
): Promise<void> {
  const db = getSupabaseAdmin();
  const results = await Promise.all(
    answers.map((item) =>
      db
        .from("assessment_questions")
        .update({ user_answer: item.userAnswer })
        .eq("id", item.id),
    ),
  );

  const failed = results.find((r) => r.error);
  if (failed?.error) {
    throw new Error(`Failed to save answers: ${failed.error.message}`);
  }
}
