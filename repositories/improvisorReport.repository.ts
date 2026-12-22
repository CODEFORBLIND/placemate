import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database } from "@/types/database";

export type ImprovisorReport =
  Database["public"]["Tables"]["improvisor_reports"]["Row"];

export async function findLatestByStudentId(
  studentId: number,
): Promise<ImprovisorReport | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("improvisor_reports")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch improvisor report: ${error.message}`);
  }
  return data;
}

export async function create(input: {
  studentId: number;
  resumeAnalysisId: number | null;
  latestAssessmentId: number | null;
  report: string;
  model: string;
}): Promise<ImprovisorReport> {
  const { data, error } = await getSupabaseAdmin()
    .from("improvisor_reports")
    .insert({
      student_id: input.studentId,
      resume_analysis_id: input.resumeAnalysisId,
      latest_assessment_id: input.latestAssessmentId,
      report: input.report,
      model: input.model,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to save improvisor report: ${error.message}`);
  }
  return data;
}
