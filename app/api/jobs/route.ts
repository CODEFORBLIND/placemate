import { NextRequest } from "next/server";
import { jobService } from "@/services";
import {
  handleError,
  ok,
  created,
  getPage,
  getNumber,
  getText,
  getFlag,
  getEnum,
} from "@/lib/api-helpers";
import {
  getSession,
  requirePc,
  requireApproved,
  ownStudentId,
} from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    requireApproved(session);
    const { page, limit } = getPage(request);

    const filters = {
      companyId: getNumber(request, "companyId"),
      location: getText(request, "location"),
      jobType: getEnum(request, "jobType", ["REMOTE", "ONSITE", "HYBRID"]),
      employmentType: getEnum(request, "employmentType", [
        "FULL_TIME",
        "INTERNSHIP",
      ]),
      isActive: getFlag(request, "isActive"),
      course: getEnum(request, "course", ["MCA", "MSC"]),
      search: getText(request, "search"),
    };

    const eligibleOnly = getFlag(request, "eligible") === true;
    const sortBy = getEnum(request, "sortBy", ["match", "recent"]) ?? "recent";

    // Students receive jobs enriched with eligibility, applied status, and pgvector match %.
    if (!session.isPc || eligibleOnly || sortBy === "match") {
      const jobs = await jobService.listForStudent(ownStudentId(session), {
        filters,
        eligibleOnly,
        sortBy,
        page,
        limit,
      });
      return ok(jobs);
    }

    const jobs = await jobService.list(filters, page, limit);
    return ok(jobs);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    requirePc(session);
    const body = await request.json();
    const job = await jobService.create(body);
    return created(job, "Job created");
  } catch (error) {
    return handleError(error);
  }
}
