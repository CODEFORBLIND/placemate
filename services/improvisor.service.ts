import { AI_MODEL, generateText } from "@/lib/ai";
import * as assessmentRepo from "@/repositories/assessment.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import * as improvisorRepo from "@/repositories/improvisorReport.repository";

/**
 * Generates (or returns a cached) 2-3 sentence coaching report synthesizing
 * the student's latest resume analysis and recent completed practice assessments.
 */
export async function getCoachingReport(
  studentId: number,
  options: { forceRefresh?: boolean } = {},
): Promise<{
  report: string | null;
  cached: boolean;
  generatedAt: string | null;
}> {
  const [latestResume, pastAssessments] = await Promise.all([
    resumeAnalysisRepo.findLatestDone(studentId),
    assessmentRepo.findCompletedByStudentId(studentId, 5),
  ]);

  if (pastAssessments.length === 0) {
    return { report: null, cached: false, generatedAt: null };
  }

  const latestResumeId = latestResume?.id ?? null;
  const latestAssessmentId = pastAssessments[0].id;

  // Return cached report if inputs haven't changed and caller didn't force a refresh
  if (!options.forceRefresh) {
    const cached = await improvisorRepo.findLatestByStudentId(studentId);
    if (
      cached &&
      cached.resume_analysis_id === latestResumeId &&
      cached.latest_assessment_id === latestAssessmentId
    ) {
      return {
        report: cached.report,
        cached: true,
        generatedAt: cached.created_at,
      };
    }
  }

  const resumeContext =
    latestResume?.result?.summary || "No resume summary available yet.";
  const missingCoreSkills =
    latestResume?.result?.skills.missing
      .filter((s) => s.tier === "core")
      .map((s) => s.name)
      .slice(0, 5) ?? [];

  const assessmentHistory = pastAssessments
    .map(
      (a) =>
        `- ${new Date(a.completed_at).toLocaleDateString("en-US")}: Scored ${a.score}/${a.max_score}. Notes: ${a.summary ?? "Completed"}`,
    )
    .join("\n");

  const prompt = `
You are an expert AI Career Coach (the "Improvisor Agent").
Review this student's resume baseline and recent practice assessment history, then write a 2-to-3 sentence coaching report on their skill trajectory and the exact technical skill they should focus on next.

RESUME BASELINE:
${resumeContext}
${missingCoreSkills.length ? `MISSING CORE SKILLS: ${missingCoreSkills.join(", ")}` : ""}

RECENT COMPLETED ASSESSMENTS:
${assessmentHistory}

INSTRUCTIONS:
- Write exactly 2 to 3 concise sentences.
- Speak directly to the student ("You have...").
- Synthesize both the resume and test scores into a clear verdict on progress.
- Name a specific technical skill or topic to focus on next.
`;

  const reportText = await generateText({
    label: "improvisor-report",
    system: "You are a concise, analytical AI career coach.",
    prompt,
    temperature: 0.4,
  });

  const saved = await improvisorRepo.create({
    studentId,
    resumeAnalysisId: latestResumeId,
    latestAssessmentId,
    report: reportText,
    model: AI_MODEL,
  });

  return {
    report: saved.report,
    cached: false,
    generatedAt: saved.created_at,
  };
}
