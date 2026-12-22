import { NextRequest, NextResponse, after } from "next/server";
import { atsJobService } from "@/services";
import { ValidationError } from "@/services/errors";
import { MAX_RESUME_BYTES } from "@/lib/ats/resume-parser";
import { isDemoMode } from "@/lib/ai";
import { getNumber, handleError } from "@/lib/api-helpers";
import { getSession, ownStudentId } from "@/lib/session";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const NO_STORE = { "Cache-Control": "no-store" };
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

function runInBackground(jobId: number) {
  after(() =>
    atsJobService
      .runJob(jobId)
      .catch((error) =>
        console.error(`[ats] background job ${jobId} crashed:`, error),
      ),
  );
}

async function readSubmission(
  request: NextRequest,
): Promise<{ file: Uint8Array | null; domain: string | null }> {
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
      if (file.size > MAX_RESUME_BYTES) {
        throw new ValidationError(
          `Resume must be smaller than ${MAX_RESUME_BYTES / 1024 / 1024} MB`,
        );
      }
      bytes = new Uint8Array(await file.arrayBuffer());
    }
    return {
      file: bytes,
      domain: typeof domain === "string" && domain.trim() ? domain.trim() : null,
    };
  }

  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => ({}));
    const domain = typeof body?.domain === "string" ? body.domain.trim() : "";
    return { file: null, domain: domain || null };
  }

  return { file: null, domain: null };
}

/**
 * POST /api/agents/ats
 *   multipart: file (PDF, optional) + domain (optional) -> upload and analyze
 *   json {domain?} or empty body                        -> re-analyze stored resume
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const { file, domain } = await readSubmission(request);

    // Enforce 24h cooldown unless DEMO_MODE is enabled (cache hits on identical files are still instant)
    if (!isDemoMode() && file) {
      const latest = await resumeAnalysisRepo.findLatestDone(studentId);
      if (latest?.completed_at) {
        const elapsed = Date.now() - new Date(latest.completed_at).getTime();
        if (elapsed < COOLDOWN_MS) {
          const remaining = COOLDOWN_MS - elapsed;
          const hoursLeft = Math.floor(remaining / (1000 * 60 * 60));
          const minutesLeft = Math.floor(
            (remaining % (1000 * 60 * 60)) / (1000 * 60),
          );
          return NextResponse.json(
            {
              error: `Daily ATS limit reached. Please wait ${hoursLeft}h ${minutesLeft}m.`,
            },
            { status: 429 },
          );
        }
      }
    }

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
      {
        message: done ? "Analysis ready" : "Analysis started",
        data: job,
      },
      { status: done ? 200 : 202, headers: NO_STORE },
    );
  } catch (error) {
    return handleError(error);
  }
}

/**
 * GET /api/agents/ats            -> latest analysis (+ last completed while a new run is pending)
 * GET /api/agents/ats?jobId=123  -> one specific analysis
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);

    const { status, kickId } = await atsJobService.getStatus(
      studentId,
      getNumber(request, "jobId"),
    );
    if (kickId !== null) runInBackground(kickId);

    return NextResponse.json({ data: status }, { headers: NO_STORE });
  } catch (error) {
    return handleError(error);
  }
}
