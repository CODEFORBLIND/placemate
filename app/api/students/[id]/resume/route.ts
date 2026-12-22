import { NextRequest } from "next/server";
import { studentService } from "@/services";
import { ValidationError } from "@/services/errors";
import { MAX_RESUME_BYTES } from "@/lib/ats/resume-parser";
import { handleError, ok, routeId } from "@/lib/api-helpers";
import { getSession, requireStudentAccess } from "@/lib/session";

/** GET /api/students/:id/resume -> returns a short-lived signed URL for viewing/downloading the PDF. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(request);
    const id = await routeId(params);
    requireStudentAccess(session, id);
    const signed = await studentService.getResumeSignedUrl(id);
    return ok(signed);
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/students/:id/resume -> uploads a PDF resume (multipart/form-data, field "file"). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(request);
    const id = await routeId(params);
    requireStudentAccess(session, id);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError("Expected multipart/form-data with a PDF file");
    }

    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new ValidationError("Please select a PDF resume file");
    }
    if (file.size > MAX_RESUME_BYTES) {
      throw new ValidationError(
        `Resume must be smaller than ${MAX_RESUME_BYTES / 1024 / 1024} MB`,
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const student = await studentService.uploadResumeFile(id, bytes);
    return ok(student, "Resume uploaded");
  } catch (error) {
    return handleError(error);
  }
}

/** PATCH /api/students/:id/resume -> updates resumeStoragePath directly. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession(request);
    const id = await routeId(params);
    requireStudentAccess(session, id);
    const body = await request.json();
    if (typeof body.resumeStoragePath !== "string") {
      throw new ValidationError("resumeStoragePath is required");
    }
    const student = await studentService.setResume(id, body.resumeStoragePath);
    return ok(student, "Resume updated");
  } catch (error) {
    return handleError(error);
  }
}
