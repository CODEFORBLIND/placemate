import { z } from "zod";
import { generateJson, isDemoMode } from "@/lib/ai";
import * as assessmentRepo from "@/repositories/assessment.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import type { AssessmentQuestion } from "@/repositories/assessment.repository";
import { ForbiddenError, NotFoundError, ValidationError } from "./errors";

const COOLDOWN_HOURS = 24;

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

/**
 * Starts a new 5-question Tutor assessment tailored to the student's resume skills,
 * resumes an in-progress session, or returns a cooldown lock if one was completed
 * in the last 24 hours (unless DEMO_MODE is active).
 */
export async function startOrResumeAssessment(studentId: number) {
  const recent = await assessmentRepo.findLatestWithinHours(
    studentId,
    COOLDOWN_HOURS,
  );

  if (recent) {
    if (recent.summary === assessmentRepo.IN_PROGRESS_SUMMARY) {
      const existingQuestions =
        await assessmentRepo.findQuestionsByAssessmentId(recent.id);
      if (existingQuestions.length === 5) {
        return {
          locked: false as const,
          resumed: true,
          assessmentId: recent.id,
          questions: existingQuestions.map(toPublicQuestion),
        };
      }
    } else if (!isDemoMode()) {
      const nextAvailableAt = new Date(
        new Date(recent.completed_at).getTime() +
          COOLDOWN_HOURS * 60 * 60 * 1000,
      ).toISOString();
      const gradedQuestions =
        await assessmentRepo.findQuestionsByAssessmentId(recent.id);

      return {
        locked: true as const,
        nextAvailableAt,
        lastScore: recent.score,
        maxScore: recent.max_score,
        report: gradedQuestions.map(toGradedQuestion),
      };
    }
  }

  // Build context from the student's latest completed resume analysis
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

/** Grades a student's submitted answers and saves the completed assessment report. */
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

  let score = 0;
  const answerUpdates: { id: number; userAnswer: string | null }[] = [];
  const report: GradedQuestion[] = questions.map((q) => {
    const userAnswer = answers[q.id] ?? null;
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

  await Promise.all([
    assessmentRepo.saveQuestionAnswers(answerUpdates),
    assessmentRepo.update(assessmentId, {
      score,
      summary: `Completed practice session with score: ${score}/${questions.length}`,
      completed_at: new Date().toISOString(),
    }),
  ]);

  return {
    assessmentId,
    score,
    maxScore: questions.length,
    report,
  };
}

/** Returns past completed assessments and whether the student is currently on cooldown. */
export async function getHistory(studentId: number) {
  const completed = await assessmentRepo.findCompletedByStudentId(studentId, 20);
  const latest = completed[0] ?? null;

  let nextAvailableAt: string | null = null;
  if (latest && !isDemoMode()) {
    const unlockAt =
      new Date(latest.completed_at).getTime() + COOLDOWN_HOURS * 60 * 60 * 1000;
    if (unlockAt > Date.now()) {
      nextAvailableAt = new Date(unlockAt).toISOString();
    }
  }

  return {
    demoMode: isDemoMode(),
    nextAvailableAt,
    assessments: completed.map((a) => ({
      id: a.id,
      title: a.title,
      score: a.score,
      maxScore: a.max_score,
      percent: Math.round((a.score / a.max_score) * 100),
      summary: a.summary,
      completedAt: a.completed_at,
    })),
  };
}
