import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { generateJson } from "@/lib/ai";
import { z } from "zod";

// 1. Define the strict JSON schema for the 5 questions
const AssessmentSchema = z.object({
  questions: z.array(z.object({
    question_type: z.enum(["technical", "behavioral", "puzzle", "scenario"]),
    question_text: z.string(),
    options: z.array(z.string()).length(4, "Must provide exactly 4 options"),
    correct_answer: z.string(),
    explanation: z.string()
  })).length(5, "Must generate exactly 5 questions")
});

export async function POST(req: Request) {
  try {
    // 2. Mock user session (replace with real auth logic later)
    const studentId = 2;
    const supabase = getSupabaseAdmin();

    // // 2.5 Check for an existing assessment in the last 24 hours
    // const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // const { data: recentAssessment } = await supabase
    //   .from("assessments")
    //   .select("id, score, max_score, summary, completed_at, created_at")
    //   .eq("student_id", studentId)
    //   .gte("created_at", twentyFourHoursAgo)
    //   .order("created_at", { ascending: false })
    //   .limit(1)
    //   .maybeSingle();

    // if (recentAssessment) {
    //   // Freeze for 24 hours if already completed, and return the saved report
    //   if (recentAssessment.summary !== "In progress") {
    //     const nextAvailableAt = new Date(
    //       new Date(recentAssessment.completed_at).getTime() + 24 * 60 * 60 * 1000
    //     ).toISOString();

    //     const { data: gradedQuestions } = await supabase
    //       .from("assessment_questions")
    //       .select("id, question_type, question_text, options, correct_answer, explanation, user_answer")
    //       .eq("assessment_id", recentAssessment.id)
    //       .order("id", { ascending: true });

    //     const report = (gradedQuestions || []).map((q) => ({
    //       ...q,
    //       is_correct: q.user_answer === q.correct_answer,
    //     }));

    //     return NextResponse.json(
    //       {
    //         locked: true,
    //         nextAvailableAt,
    //         lastScore: recentAssessment.score,
    //         maxScore: recentAssessment.max_score,
    //         report,
    //         error: "You have already completed an assessment in the last 24 hours."
    //       },
    //       { status: 429 }
    //     );
    //   }

    //   // Resume existing questions if the user reloaded mid-test (answers stripped)
    //   const { data: existingQuestions } = await supabase
    //     .from("assessment_questions")
    //     .select("id, question_type, question_text, options")
    //     .eq("assessment_id", recentAssessment.id)
    //     .order("id", { ascending: true });

    //   if (existingQuestions && existingQuestions.length === 5) {
    //     return NextResponse.json({
    //       assessmentId: recentAssessment.id,
    //       questions: existingQuestions,
    //       resumed: true
    //     });
    //   }
    // }


    // 2.5 Check for an existing assessment in the last 24 hours
    const skipCooldown =
      process.env.NODE_ENV !== "production" &&
      process.env.DISABLE_ASSESSMENT_COOLDOWN === "true";

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: recentAssessment } = await supabase
      .from("assessments")
      .select("id, score, max_score, summary, completed_at, created_at")
      .eq("student_id", studentId)
      .gte("created_at", twentyFourHoursAgo)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentAssessment) {
      // Freeze for 24 hours if already completed (unless bypassed in dev)
      if (recentAssessment.summary !== "In progress") {
        if (!skipCooldown) {
          const nextAvailableAt = new Date(
            new Date(recentAssessment.completed_at).getTime() + 24 * 60 * 60 * 1000
          ).toISOString();

          const { data: gradedQuestions } = await supabase
            .from("assessment_questions")
            .select("id, question_type, question_text, options, correct_answer, explanation, user_answer")
            .eq("assessment_id", recentAssessment.id)
            .order("id", { ascending: true });

          const report = (gradedQuestions || []).map((q) => ({
            ...q,
            is_correct: q.user_answer === q.correct_answer,
          }));

          return NextResponse.json(
            {
              locked: true,
              nextAvailableAt,
              lastScore: recentAssessment.score,
              maxScore: recentAssessment.max_score,
              report,
              error: "You have already completed an assessment in the last 24 hours."
            },
            { status: 429 }
          );
        }
      } else {
        // Resume existing questions if the user reloaded mid-test (answers stripped)
        const { data: existingQuestions } = await supabase
          .from("assessment_questions")
          .select("id, question_type, question_text, options")
          .eq("assessment_id", recentAssessment.id)
          .order("id", { ascending: true });

        if (existingQuestions && existingQuestions.length === 5) {
          return NextResponse.json({
            assessmentId: recentAssessment.id,
            questions: existingQuestions,
            resumed: true
          });
        }
      }
    }

    // 3. Fetch their latest resume to assess their strong/claimed skills
    const { data: latestResume } = await supabase
      .from("resume_analyses")
      .select("result, domain_key")
      .eq("student_id", studentId)
      .eq("status", "done")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    const strongSkills = latestResume?.result
      ? JSON.stringify({
          domain: latestResume.domain_key,
          skills:
            latestResume.result.skills ??
            latestResume.result.strengths ??
            latestResume.result.matched_skills,
          summary: latestResume.result.summary,
        })
      : "General Full-Stack Web Development";

    const prompt = `
Generate a 5-question multiple choice assessment to measure how deeply a student knows their STRONGEST / CLAIMED skills from their resume:
${strongSkills}

REQUIREMENTS:
- Exactly 5 questions total.
- Focus strictly on the candidate's core strengths and skills listed on their resume (do NOT test missing skills or weaknesses).
- Include a mix of 'technical', 'behavioral', 'puzzle', and 'scenario' types.
- Make the questions challenging and scenario-based to verify real depth of knowledge.
- Provide exactly 4 options per question.
- 'correct_answer' MUST be an exact string match to one of the 4 options.
- Provide a brief explanation of why it is correct.
`;

    // 4. Generate the questions via Gemini
    const { data: aiResponse } = await generateJson({
      label: "tutor-assessment",
      schema: AssessmentSchema,
      system: "You are an expert technical interviewer and AI Tutor.",
      parts: [{ text: prompt }]
    });

    // 5. Save the Session to the `assessments` table
    const { data: assessmentRecord, error: assessmentError } = await supabase
      .from("assessments")
      .insert({
        student_id: studentId,
        title: "AI Technical Screening",
        score: 0,
        max_score: 5,
        summary: "In progress",
        completed_at: new Date().toISOString()
      })
      .select()
      .single();

    if (assessmentError || !assessmentRecord) throw assessmentError;

    // 6. Save the 5 questions to the `assessment_questions` table
    const questionsToInsert = aiResponse.questions.map(q => ({
      assessment_id: assessmentRecord.id,
      question_type: q.question_type,
      question_text: q.question_text,
      options: q.options,
      correct_answer: q.correct_answer,
      explanation: q.explanation
    }));

    const { data: insertedQuestions, error: questionsError } = await supabase
      .from("assessment_questions")
      .insert(questionsToInsert)
      .select("id, question_type, question_text, options")
      .order("id", { ascending: true });

    if (questionsError || !insertedQuestions) throw questionsError;

    // 7. Return sanitized questions (no correct_answer or explanation)
    return NextResponse.json({
      assessmentId: assessmentRecord.id,
      questions: insertedQuestions
    });

  } catch (error) {
    console.error("[Tutor Agent] Error:", error);
    return NextResponse.json({ error: "Failed to generate assessment" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { assessmentId, answers } = (await req.json()) as {
      assessmentId: number;
      answers: Record<number, string>;
    };

    if (!assessmentId || !answers) {
      return NextResponse.json({ error: "Missing assessmentId or answers" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    // 1. Fetch the ground-truth questions (include assessment_id for bulk upsert)
    const { data: questions, error: fetchError } = await supabase
      .from("assessment_questions")
      .select("id, assessment_id, question_type, question_text, options, correct_answer, explanation")
      .eq("assessment_id", assessmentId)
      .order("id", { ascending: true });

    if (fetchError || !questions || questions.length === 0) {
      throw fetchError || new Error("Questions not found");
    }

    // 2. Grade synchronously in memory
    let score = 0;
    const rowsToUpsert = questions.map((q) => {
      const userAnswer = answers[q.id] ?? null;
      if (userAnswer === q.correct_answer) score += 1;

      return {
        id: q.id,
        assessment_id: q.assessment_id,
        question_type: q.question_type,
        question_text: q.question_text,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
        user_answer: userAnswer,
      };
    });

    const report = rowsToUpsert.map((q) => ({
      ...q,
      is_correct: q.user_answer === q.correct_answer,
    }));

    // 3. Persist all 5 answers + final score in a single parallel round-trip
    const [{ error: upsertError }, { error: assessmentError }] = await Promise.all([
      supabase.from("assessment_questions").upsert(rowsToUpsert, { onConflict: "id" }),
      supabase
        .from("assessments")
        .update({
          score,
          summary: `Completed practice session with score: ${score}/${questions.length}`,
          completed_at: new Date().toISOString(),
        })
        .eq("id", assessmentId),
    ]);

    if (upsertError) throw upsertError;
    if (assessmentError) throw assessmentError;

    return NextResponse.json({
      success: true,
      score,
      maxScore: questions.length,
      report,
    });
  } catch (error) {
    console.error("[Tutor Agent PATCH] Error:", error);
    return NextResponse.json({ error: "Failed to grade and save assessment" }, { status: 500 });
  }
}