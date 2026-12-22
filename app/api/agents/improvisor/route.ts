import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { generateText } from "@/lib/ai"; // Assuming you have a generic text generator here, or adapt to your ai.ts

export async function GET(req: Request) {
  try {
    // 1. Get the current user (Mocked here for your dashboard, replace with real session logic)
    const studentId = 2; // Replace with your actual student session ID

    const supabase = getSupabaseAdmin();

    // 2. Fetch the latest Resume Analysis
    const { data: latestResume } = await supabase
      .from("resume_analyses")
      .select("result, domain_key")
      .eq("student_id", studentId)
      .eq("status", "done")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    // 3. Fetch their past Assessments (up to 5)
    const { data: pastAssessments } = await supabase
      .from("assessments")
      .select("title, score, max_score, summary, created_at")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(5);

    // If no resume and no assessments, we can't generate a report
    if (!latestResume && (!pastAssessments || pastAssessments.length === 0)) {
      return NextResponse.json({ report: null });
    }

    // If they haven't taken any assessments yet, return a null report to trigger the UI empty state
    if (!pastAssessments || pastAssessments.length === 0) {
      return NextResponse.json({ report: null });
    }

    // 4. Construct the prompt for the small model
    const resumeContext = latestResume?.result?.summary || "No resume summary available.";
    const assessmentHistory = pastAssessments.map(a => 
      `- ${new Date(a.created_at).toLocaleDateString()}: Scored ${a.score}/${a.max_score}. AI Notes: ${a.summary}`
    ).join("\n");

    const prompt = `
You are an expert AI Career Coach (the "Improvisor Agent"). 
Your job is to look at a student's resume baseline and their recent practice assessment history, and write a 2-to-3 sentence detailed report on their skill trajectory and exactly how they should improve their overall skill set next.

RESUME BASELINE:
${resumeContext}

PAST ASSESSMENTS HISTORY:
${assessmentHistory}

INSTRUCTIONS:
- Write exactly 2 to 3 sentences.
- Speak directly to the candidate (e.g., "You have shown growth in...").
- Synthesize both the resume and the test scores to give a high-level verdict on their progress.
- Be highly specific about which technical skill they must focus on next.
`;

    // 5. Call the small, fast model (e.g., Gemini Flash)
    // Adapt this call to whatever helper function you export from "@/lib/ai"
    const reportText = await generateText({
      system: "You are a concise, analytical AI career coach.",
      prompt: prompt,
      temperature: 0.4, // Keep it focused and analytical
      // model: "gemini-2.5-flash" // Force the smaller model if your wrapper supports it
    });

    return NextResponse.json({ report: reportText });

  } catch (error) {
    console.error("[Improvisor Agent] Error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}