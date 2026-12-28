import { z } from "zod";
import { generateJson } from "@/lib/ai";
import * as assessmentRepo from "@/repositories/assessment.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import type {
  Assessment,
  AssessmentQuestion,
} from "@/repositories/assessment.repository";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "./errors";

const COOLDOWN_HOURS = 24;
const COOLDOWN_MS = COOLDOWN_HOURS * 60 * 60 * 1000;

const GeneratedAssessmentSchema = z.object({
  questions: z
    .array(
      z.object({
        question_type: z.enum(["technical", "behavioral", "puzzle", "scenario"]),
        question_text: z.string(),
        options: z.array(z.string()).length(4, "Must provide exactly 4 options"),
        correct_answer: z.string(),
        explanation: z.string(),
      }),
    )
    .length(5, "Must generate exactly 5 questions"),
});

export type PublicQuestion = {
  id: number;
  question_type: string;
  question_text: string;
  options: string[];
};

export type GradedQuestion = PublicQuestion & {
  correct_answer: string;
  explanation: string;
  user_answer: string | null;
  is_correct: boolean;
};

export type AssessmentSummaryItem = {
  id: number;
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  summary: string | null;
  completedAt: string;
};

export type AssessmentReportResult = {
  assessment: AssessmentSummaryItem;
  report: GradedQuestion[];
};

function toPublicQuestion(q: AssessmentQuestion): PublicQuestion {
  return {
    id: q.id,
    question_type: q.question_type,
    question_text: q.question_text,
    options: Array.isArray(q.options) ? (q.options as string[]) : [],
  };
}

function toGradedQuestion(q: AssessmentQuestion): GradedQuestion {
  return {
    ...toPublicQuestion(q),
    correct_answer: q.correct_answer,
    explanation: q.explanation,
    user_answer: q.user_answer,
    is_correct: q.user_answer === q.correct_answer,
  };
}

function toSummaryItem(a: Assessment): AssessmentSummaryItem {
  return {
    id: a.id,
    title: a.title,
    score: a.score,
    maxScore: a.max_score,
    percent: a.max_score > 0 ? Math.round((a.score / a.max_score) * 100) : 0,
    summary: a.summary,
    completedAt: a.completed_at,
  };
}

function computeNextAvailableAt(
  completedAt: string,
  nowMs = Date.now(),
): string | null {
  const completedMs = new Date(completedAt).getTime();
  if (Number.isNaN(completedMs)) return null;
  const unlockMs = completedMs + COOLDOWN_MS;
  return unlockMs > nowMs ? new Date(unlockMs).toISOString() : null;
}

/**
 * Starts a new 5-question Tutor assessment tailored to the student's resume skills,
 * resumes an in-progress session, or returns a strict 24-hour cooldown lock if an
 * assessment has already been completed within the last 24 hours (1 assessment per day).
 */
export async function startOrResumeAssessment(studentId: number) {
  const nowMs = Date.now();
  const serverNow = new Date(nowMs).toISOString();

  // 1. Strictly enforce 1 completed assessment per 24 hours
  const completed = await assessmentRepo.findCompletedByStudentId(studentId, 1);
  const latestCompleted = completed[0] ?? null;

  if (latestCompleted) {
    const nextAvailableAt = computeNextAvailableAt(
      latestCompleted.completed_at,
      nowMs,
    );
    if (nextAvailableAt) {
      const gradedQuestions =
        await assessmentRepo.findQuestionsByAssessmentId(latestCompleted.id);

      return {
        locked: true as const,
        assessmentId: latestCompleted.id,
        title: latestCompleted.title,
        completedAt: latestCompleted.completed_at,
        nextAvailableAt,
        serverNow,
        lastScore: latestCompleted.score,
        maxScore: latestCompleted.max_score,
        report: gradedQuestions.map(toGradedQuestion),
      };
    }
  }

  // 2. Resume an existing uncompleted session started within the last 24 hours
  const inProgress = await assessmentRepo.findLatestInProgressWithinHours(
    studentId,
    COOLDOWN_HOURS,
  );
  if (inProgress) {
    const existingQuestions =
      await assessmentRepo.findQuestionsByAssessmentId(inProgress.id);
    if (existingQuestions.length === 5) {
      return {
        locked: false as const,
        resumed: true,
        assessmentId: inProgress.id,
        questions: existingQuestions.map(toPublicQuestion),
      };
    }
  }

  // 3. Generate a new 5-question assessment tailored to the student's latest resume
  const latestResume = await resumeAnalysisRepo.findLatestDone(studentId);
  const resumeContext = latestResume?.result
    ? JSON.stringify({
        domain: latestResume.domain_id ?? latestResume.domain_key,
        skills: latestResume.result.resume.skills.slice(0, 20),
        strengths: latestResume.result.strengths.map((s) => s.title),
        summary: latestResume.result.summary,
      })
    : "General Computer Science & Full-Stack Software Development (MCA/MSc level)";

  const prompt = `
Generate a 5-question multiple choice assessment to test how deeply a student knows their STRONGEST / CLAIMED skills from their resume:
${resumeContext}

REQUIREMENTS:
- Exactly 5 questions total.
- Focus on the candidate's core strengths and listed skills (do NOT test missing skills).
- Include a mix of 'technical', 'behavioral', 'puzzle', and 'scenario' types.
- Make questions practical and scenario-based to verify real understanding.
- Provide exactly 4 options per question.
- 'correct_answer' MUST be an exact string match to one of the 4 options.
- Provide a brief, clear explanation of why the answer is correct.
`;

  const { data: generated } = await generateJson({
    label: "tutor-assessment",
    schema: GeneratedAssessmentSchema,
    system: "You are an expert technical interviewer and AI Tutor.",
    parts: [{ text: prompt }],
    temperature: 0.4,
  });

  const assessment = await assessmentRepo.create({
    student_id: studentId,
    title: "AI Technical Screening",
    score: 0,
    max_score: 5,
    summary: assessmentRepo.IN_PROGRESS_SUMMARY,
    completed_at: new Date().toISOString(),
  });

  const insertedQuestions = await assessmentRepo.insertQuestions(
    assessment.id,
    generated.questions,
  );

  return {
    locked: false as const,
    resumed: false,
    assessmentId: assessment.id,
    questions: insertedQuestions.map(toPublicQuestion),
  };
}

/**
 * Grades a student's submitted answers, saves the completed assessment report,
 * and starts the 24-hour daily cooldown timer.
 */
export async function submitAnswers(
  studentId: number,
  assessmentId: number,
  answers: Record<number, string>,
) {
  if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
    throw new ValidationError("Valid assessmentId is required");
  }

  const assessment = await assessmentRepo.findById(assessmentId);
  if (!assessment) throw new NotFoundError("Assessment", assessmentId);
  if (assessment.student_id !== studentId) {
    throw new ForbiddenError("You can only submit your own assessment");
  }

  const questions =
    await assessmentRepo.findQuestionsByAssessmentId(assessmentId);
  if (questions.length === 0) {
    throw new NotFoundError("Questions for assessment", assessmentId);
  }

  const nowMs = Date.now();
  const serverNow = new Date(nowMs).toISOString();

  // Idempotent guard: if already submitted, return existing graded result without resetting timer
  if (assessment.summary !== assessmentRepo.IN_PROGRESS_SUMMARY) {
    return {
      assessmentId: assessment.id,
      title: assessment.title,
      score: assessment.score,
      maxScore: assessment.max_score,
      completedAt: assessment.completed_at,
      nextAvailableAt: computeNextAvailableAt(assessment.completed_at, nowMs),
      serverNow,
      report: questions.map(toGradedQuestion),
    };
  }

  // Prevent completing a second assessment within the same 24-hour window (e.g. from another tab)
  const completed = await assessmentRepo.findCompletedByStudentId(studentId, 1);
  const latestCompleted = completed[0] ?? null;
  if (
    latestCompleted &&
    latestCompleted.id !== assessmentId &&
    computeNextAvailableAt(latestCompleted.completed_at, nowMs)
  ) {
    throw new ConflictError(
      "You have already completed your daily assessment. Please wait for the cooldown timer to finish.",
    );
  }

  let score = 0;
  const answerUpdates: { id: number; userAnswer: string | null }[] = [];
  const report: GradedQuestion[] = questions.map((q) => {
    const raw = answers[q.id];
    const userAnswer = typeof raw === "string" && raw.length > 0 ? raw : null;
    const isCorrect = userAnswer === q.correct_answer;
    if (isCorrect) score += 1;

    answerUpdates.push({ id: q.id, userAnswer });
    return {
      ...toPublicQuestion(q),
      correct_answer: q.correct_answer,
      explanation: q.explanation,
      user_answer: userAnswer,
      is_correct: isCorrect,
    };
  });

  const completedAt = serverNow;
  const nextAvailableAt = new Date(nowMs + COOLDOWN_MS).toISOString();

  await Promise.all([
    assessmentRepo.saveQuestionAnswers(answerUpdates),
    assessmentRepo.update(assessmentId, {
      score,
      summary: `Completed practice session with score: ${score}/${questions.length}`,
      completed_at: completedAt,
    }),
  ]);

  return {
    assessmentId,
    title: assessment.title,
    score,
    maxScore: questions.length,
    completedAt,
    nextAvailableAt,
    serverNow,
    report,
  };
}

/**
 * Returns the full detailed report for a specific completed assessment owned by the student,
 * or the student's latest completed assessment when assessmentId is omitted.
 */
export async function getAssessmentReport(
  studentId: number,
  assessmentId?: number,
): Promise<AssessmentReportResult> {
  let assessment: Assessment | null = null;

  if (assessmentId !== undefined) {
    if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
      throw new ValidationError("Valid assessmentId is required");
    }
    assessment = await assessmentRepo.findById(assessmentId);
    if (!assessment) throw new NotFoundError("Assessment", assessmentId);
    if (assessment.student_id !== studentId) {
      throw new ForbiddenError("You can only view your own assessment report");
    }
    if (assessment.summary === assessmentRepo.IN_PROGRESS_SUMMARY) {
      throw new ValidationError(
        "This assessment has not been completed yet.",
      );
    }
  } else {
    const completed = await assessmentRepo.findCompletedByStudentId(
      studentId,
      1,
    );
    assessment = completed[0] ?? null;
    if (!assessment) {
      throw new NotFoundError("Completed assessment");
    }
  }

  const questions = await assessmentRepo.findQuestionsByAssessmentId(
    assessment.id,
  );

  return {
    assessment: toSummaryItem(assessment),
    report: questions.map(toGradedQuestion),
  };
}

/** Returns past completed assessments and the active 24-hour cooldown status. */
export async function getHistory(studentId: number) {
  const nowMs = Date.now();
  const serverNow = new Date(nowMs).toISOString();

  const [completed, inProgress] = await Promise.all([
    assessmentRepo.findCompletedByStudentId(studentId, 20),
    assessmentRepo.findLatestInProgressWithinHours(studentId, COOLDOWN_HOURS),
  ]);

  const latest = completed[0] ?? null;
  const nextAvailableAt = latest
    ? computeNextAvailableAt(latest.completed_at, nowMs)
    : null;

  return {
    demoMode: false,
    nextAvailableAt,
    serverNow,
    hasInProgress: Boolean(!nextAvailableAt && inProgress),
    latestAssessmentId: latest?.id ?? null,
    assessments: completed.map(toSummaryItem),
  };
}
