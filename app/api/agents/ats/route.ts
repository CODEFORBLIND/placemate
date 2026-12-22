import { NextRequest, NextResponse, after } from "next/server";
import { atsJobService } from "@/services";
import { ValidationError } from "@/services/errors";
import { MAX_RESUME_BYTES } from "@/lib/ats/resume-parser";
import { getNumber, handleError } from "@/lib/api-helpers";
import { getSession, ownStudentId } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs"; 
export const dynamic = "force-dynamic";

export const maxDuration = 120;

const NO_STORE = { "Cache-Control": "no-store" };

function runInBackground(jobId: number) {
  after(() =>
    atsJobService.runJob(jobId).catch((error) => console.error(`[ats] background job ${jobId} crashed:`, error)),
  );
}

async function readSubmission(request: NextRequest): Promise<{ file: Uint8Array | null; domain: string | null }> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError("Invalid upload");
    }
    const file = form.get("file");
    const domain = form.get("domain");
    let bytes: Uint8Array | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_RESUME_BYTES)
        throw new ValidationError(`Resume must be smaller than ${MAX_RESUME_BYTES / 1024 / 1024} MB`);
      bytes = new Uint8Array(await file.arrayBuffer());
    }
    return { file: bytes, domain: typeof domain === "string" && domain.trim() ? domain.trim() : null };
  }

  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => ({}));
    const domain = typeof body?.domain === "string" ? body.domain.trim() : "";
    return { file: null, domain: domain || null };
  }

  return { file: null, domain: null }; // no body: re-analyze the stored resume
}

/**
 * POST /api/agents/ats
 *   multipart: file (PDF, optional) + domain (optional)   -> upload and analyze
 *   json {domain?} or empty body                           -> re-analyze the stored resume
 * Responds immediately: 200 with the result if this exact resume was already analyzed (no AI call),
 * otherwise 202 with a job to poll via GET.
 */
export async function POST(request: NextRequest) {
  try {
    const session = { student: { preferred_roles: null, resume_storage_path: null } };
    const studentId = 2; 

    const supabaseAdmin = getSupabaseAdmin();
    const { data: latestAnalysis } = await supabaseAdmin
      .from('resume_analyses')
      .select('created_at') 
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (latestAnalysis?.created_at) {
      const lastRun = new Date(latestAnalysis.created_at).getTime();
      // const cooldownMs = 24 * 60 * 60 * 1000;
      const cooldownMs = 0; 
      
      if (Date.now() - lastRun < cooldownMs) {
        const msRemaining = cooldownMs - (Date.now() - lastRun);
        const hoursLeft = Math.floor(msRemaining / (1000 * 60 * 60));
        const minutesLeft = Math.floor((msRemaining % (1000 * 60 * 60)) / (1000 * 60));

        return NextResponse.json(
          { error: `Rate limit enforced. Please wait ${hoursLeft}h ${minutesLeft}m.` },
          { status: 429 } 
        );
      }
    }

    const { file, domain } = await readSubmission(request);

    const { job, shouldProcess } = await atsJobService.submit({
      studentId,
      preferredRoles: session.student?.preferred_roles ?? null,
      currentResumePath: session.student?.resume_storage_path ?? null,
      domainOverride: domain,
      file,
    });
    
    if (shouldProcess) runInBackground(job.id);

    const done = job.status === "done";
    return NextResponse.json(
      { message: done ? "Analysis ready" : "Analysis started", data: job },
      { status: done ? 200 : 202, headers: NO_STORE },
    );
  } catch (error: any) {
    console.error("UPLOAD CRASH REPORT:", error);
    return NextResponse.json(
      { error: "Could not store your resume. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/agents/ats            -> latest analysis (+ the last completed one while a new run is pending)
 * GET /api/agents/ats?jobId=123  -> one specific analysis
 * `data` is { job, lastCompleted }; job is null if the student never analyzed a resume.
 * Poll every few seconds while job.status is "queued" or "processing".
 */
export async function GET(request: NextRequest) {
  try {
    // const session = await getSession(request);
    // const studentId = ownStudentId(session);

    // --- ADD THIS MOCK DATA ---
    const session = { student: { preferred_roles: null, resume_storage_path: null } };
    const studentId = 2; // Changed from a UUID string to a number

    const { status, kickId } = await atsJobService.getStatus(studentId, getNumber(request, "jobId"));
    if (kickId !== null) runInBackground(kickId);
    return NextResponse.json({ data: status }, { headers: NO_STORE });
  } catch (error) {
    return handleError(error);
  }
}
