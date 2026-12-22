import {
  generateEmbedding,
  generateText,
  isAiConfigured,
  toPgVector,
} from "@/lib/ai";
import * as jobRepo from "@/repositories/job.repository";
import * as studentRepo from "@/repositories/student.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import type { JobWithCompany } from "@/repositories/job.repository";
import type { Student } from "@/repositories/student.repository";
import type { AtsAnalysis } from "@/schemas/ats.schema";
import { NotFoundError } from "./errors";

/**
 * Converts raw cosine similarity (typically 0.45–0.90 for text embeddings)
 * into a human-friendly 0–100 percentage score.
 */
export function similarityToPercent(similarity: number): number {
  const clamped = Math.max(0, Math.min(1, similarity));
  return Math.round(clamped * 100);
}

/** Builds a clean canonical text representation of a student's profile & parsed resume. */
export function buildStudentEmbeddingText(
  student: Student,
  analysis: AtsAnalysis | null,
): string {
  const lines: string[] = [
    `Course: ${student.course_name}`,
    student.preferred_roles?.length
      ? `Preferred roles: ${student.preferred_roles.join(", ")}`
      : "",
  ];

  if (analysis) {
    lines.push(`Target domain: ${analysis.domain.label}`);
    if (analysis.summary) lines.push(`Summary: ${analysis.summary}`);
    if (analysis.resume.skills.length) {
      lines.push(`Skills: ${analysis.resume.skills.join(", ")}`);
    }
    if (analysis.keyCompetencies.length) {
      lines.push(`Competencies: ${analysis.keyCompetencies.join(", ")}`);
    }
    for (const project of analysis.resume.projects.slice(0, 5)) {
      const tech = project.technologies.length
        ? ` (${project.technologies.join(", ")})`
        : "";
      lines.push(
        `Project: ${project.name}${tech} - ${project.bullets.slice(0, 3).join(" ")}`,
      );
    }
    for (const exp of analysis.resume.experience.slice(0, 4)) {
      lines.push(
        `Experience: ${exp.role} at ${exp.company} - ${exp.bullets.slice(0, 3).join(" ")}`,
      );
    }
  }

  return lines.filter(Boolean).join("\n");
}

/** Builds a clean canonical text representation of a job posting. */
export function buildJobEmbeddingText(job: JobWithCompany): string {
  return [
    `Role: ${job.title}`,
    job.company ? `Company: ${job.company.name}` : "",
    job.company?.industry ? `Industry: ${job.company.industry}` : "",
    `Type: ${job.employment_type} (${job.job_type})`,
    job.location ? `Location: ${job.location}` : "",
    job.preferred_courses?.length
      ? `Courses: ${job.preferred_courses.join(", ")}`
      : "",
    `Description: ${job.description}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Generates and persists a student's 1536-dim pgvector embedding. Returns false if AI isn't configured. */
export async function syncStudentEmbedding(
  studentId: number,
  analysisOverride?: AtsAnalysis | null,
): Promise<boolean> {
  if (!isAiConfigured()) return false;

  const student = await studentRepo.findById(studentId);
  if (!student) throw new NotFoundError("Student", studentId);

  const analysis =
    analysisOverride !== undefined
      ? analysisOverride
      : ((await resumeAnalysisRepo.findLatestDone(studentId))?.result ?? null);

  const text = buildStudentEmbeddingText(student, analysis);
  const vector = await generateEmbedding(text);
  await studentRepo.updateEmbedding(studentId, toPgVector(vector));
  return true;
}

/** Generates and persists a job's 1536-dim pgvector embedding. Returns false if AI isn't configured. */
export async function syncJobEmbedding(jobId: number): Promise<boolean> {
  if (!isAiConfigured()) return false;

  const job = await jobRepo.findById(jobId);
  if (!job) throw new NotFoundError("Job", jobId);

  const text = buildJobEmbeddingText(job);
  const vector = await generateEmbedding(text);
  await jobRepo.updateEmbedding(jobId, toPgVector(vector));
  return true;
}

/** Returns a map of jobId -> matchScore (0-100) for a student using pgvector cosine similarity. */
export async function getMatchScoresForStudent(
  studentId: number,
  limit = 100,
): Promise<Map<number, number>> {
  const scores = new Map<number, number>();
  const student = await studentRepo.findById(studentId);
  if (!student) return scores;

  // Lazily generate the student's embedding once if missing and Gemini is configured
  if (!student.profile_embedding && isAiConfigured()) {
    try {
      await syncStudentEmbedding(studentId);
    } catch (error) {
      console.warn(
        `[matcher] lazy student embedding failed for student ${studentId}:`,
        error instanceof Error ? error.message : error,
      );
      return scores;
    }
  }

  try {
    const rows = await jobRepo.matchJobsForStudent(studentId, limit);
    for (const row of rows) {
      scores.set(row.id, similarityToPercent(row.similarity));
    }
  } catch (error) {
    console.warn(
      `[matcher] match_jobs_for_student RPC failed:`,
      error instanceof Error ? error.message : error,
    );
  }
  return scores;
}

/** For PC members: ranks approved students for a job using pgvector + latest ATS scores. */
export async function rankCandidatesForJob(jobId: number, limit = 50) {
  const job = await jobRepo.findById(jobId);
  if (!job) throw new NotFoundError("Job", jobId);

  if (!job.job_embedding && isAiConfigured()) {
    await syncJobEmbedding(jobId).catch(() => false);
  }

  const matches = await jobRepo.matchStudentsForJob(jobId, limit);
  if (matches.length === 0) return [];

  const studentIds = matches.map((m) => m.id);
  const [students, atsScores] = await Promise.all([
    studentRepo.findByIds(studentIds),
    resumeAnalysisRepo.findLatestScoresByStudentIds(studentIds),
  ]);

  const studentMap = new Map(students.map((s) => [s.id, s]));

  return matches
    .map((m) => {
      const student = studentMap.get(m.id);
      if (!student) return null;
      const ats = atsScores.get(m.id);
      return {
        studentId: student.id,
        fullName: student.full_name,
        rollNo: student.roll_no,
        courseName: student.course_name,
        cgpa: student.cgpa,
        activeBacklogs: student.active_backlogs,
        matchScore: similarityToPercent(m.similarity),
        atsScore: ats?.atsScore ?? null,
        domainId: ats?.domainId ?? null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

/** Generates a concise AI explanation of why a student matches (or has gaps for) a specific job. */
export async function explainJobMatch(studentId: number, jobId: number) {
  const [student, job, latestAnalysis] = await Promise.all([
    studentRepo.findById(studentId),
    jobRepo.findById(jobId),
    resumeAnalysisRepo.findLatestDone(studentId),
  ]);

  if (!student) throw new NotFoundError("Student", studentId);
  if (!job) throw new NotFoundError("Job", jobId);

  const matchScores = await getMatchScoresForStudent(studentId, 200);
  const matchScore = matchScores.get(jobId) ?? null;

  const studentSummary = buildStudentEmbeddingText(
    student,
    latestAnalysis?.result ?? null,
  );
  const jobSummary = buildJobEmbeddingText(job);

  const explanation = await generateText({
    label: "matcher-explain",
    system:
      "You are a concise campus placement advisor. Give practical, honest feedback in 2 to 3 sentences.",
    temperature: 0.3,
    prompt: `
Compare this student's profile against the job posting and explain in 2-3 sentences:
1) Which of the student's skills/projects match the role strongly.
2) The top 1-2 specific gaps or skills to brush up on before applying or interviewing.

STUDENT PROFILE:
${studentSummary}

JOB POSTING:
${jobSummary}
`,
  });

  return {
    jobId,
    studentId,
    matchScore,
    explanation,
  };
}

/** Backfills pgvector embeddings for any active jobs and approved students missing one. */
export async function backfillMissingEmbeddings(): Promise<{
  jobsEmbedded: number;
  studentsEmbedded: number;
}> {
  if (!isAiConfigured()) {
    return { jobsEmbedded: 0, studentsEmbedded: 0 };
  }

  const [jobs, students] = await Promise.all([
    jobRepo.findMany({ isActive: true }, 1, 100),
    studentRepo.findMany({}, 1, 100),
  ]);

  let jobsEmbedded = 0;
  for (const job of jobs) {
    if (!job.job_embedding) {
      const ok = await syncJobEmbedding(job.id).catch(() => false);
      if (ok) jobsEmbedded++;
    }
  }

  let studentsEmbedded = 0;
  for (const student of students) {
    if (!student.profile_embedding) {
      const ok = await syncStudentEmbedding(student.id).catch(() => false);
      if (ok) studentsEmbedded++;
    }
  }

  return { jobsEmbedded, studentsEmbedded };
}
