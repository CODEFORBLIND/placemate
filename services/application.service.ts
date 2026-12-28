import * as applicationRepo from "@/repositories/application.repository";
import * as studentRepo from "@/repositories/student.repository";
import * as userRepo from "@/repositories/user.repository";
import * as jobRepo from "@/repositories/job.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import { sendApplicationStatusEmail } from "@/lib/email";
import type {
  Application,
  ApplicationFilters,
  ApplicationWithDetails,
} from "@/repositories/application.repository";
import type { Database } from "@/types/database";
import { checkEligibility } from "./job.service";
import {
  NotFoundError,
  ValidationError,
  ConflictError,
  ForbiddenError,
  validate,
} from "./errors";
import {
  applySchema,
  updateApplicationStatusSchema,
  type ApplyInput,
  type UpdateApplicationStatusInput,
} from "@/schemas/application.schema";

export type { ApplyInput, UpdateApplicationStatusInput };
export type { Application, ApplicationWithDetails };

export type EnrichedApplication = ApplicationWithDetails & {
  atsScore: number | null;
};

type Status = Database["public"]["Enums"]["application_status"];

const ALLOWED_TRANSITIONS: Record<Status, Status[]> = {
  APPLIED: ["SHORTLISTED", "INTERVIEWING", "REJECTED"],
  SHORTLISTED: ["INTERVIEWING", "OFFERED", "REJECTED"],
  INTERVIEWING: ["OFFERED", "REJECTED"],
  OFFERED: ["REJECTED"],
  REJECTED: [],
};

async function attachAtsScores(
  applications: ApplicationWithDetails[],
): Promise<EnrichedApplication[]> {
  if (applications.length === 0) return [];
  const studentIds = [...new Set(applications.map((a) => a.student_id))];
  const scoreMap =
    await resumeAnalysisRepo.findLatestScoresByStudentIds(studentIds);

  return applications.map((app) => ({
    ...app,
    atsScore: scoreMap.get(app.student_id)?.atsScore ?? null,
  }));
}

export async function getById(id: number): Promise<ApplicationWithDetails> {
  const application = await applicationRepo.findByIdWithDetails(id);
  if (!application) throw new NotFoundError("Application", id);
  return application;
}

/** Lists all applications (used by PC dashboard) with optional filters and search. */
export async function listAll(
  filters: ApplicationFilters & { search?: string } = {},
  page = 1,
  limit = 20,
): Promise<EnrichedApplication[]> {
  const rows = await applicationRepo.findMany(
    {
      studentId: filters.studentId,
      jobId: filters.jobId,
      status: filters.status,
    },
    filters.search ? 1 : page,
    filters.search ? 200 : limit,
  );

  let enriched = await attachAtsScores(rows);

  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    enriched = enriched.filter((app) => {
      const name = app.student?.full_name.toLowerCase() ?? "";
      const roll = app.student?.roll_no.toLowerCase() ?? "";
      const title = app.job?.title.toLowerCase() ?? "";
      const company = app.job?.company?.name.toLowerCase() ?? "";
      return (
        name.includes(q) ||
        roll.includes(q) ||
        title.includes(q) ||
        company.includes(q)
      );
    });
    const start = (page - 1) * limit;
    enriched = enriched.slice(start, start + limit);
  }

  return enriched;
}

export async function listByStudent(
  studentId: number,
  status?: Status,
  page = 1,
  limit = 20,
): Promise<EnrichedApplication[]> {
  const student = await studentRepo.findById(studentId);
  if (!student) throw new NotFoundError("Student", studentId);
  return listAll({ studentId, status }, page, limit);
}

export async function listByJob(
  jobId: number,
  status?: Status,
  page = 1,
  limit = 20,
): Promise<EnrichedApplication[]> {
  const job = await jobRepo.findById(jobId);
  if (!job) throw new NotFoundError("Job", jobId);
  return listAll({ jobId, status }, page, limit);
}

export async function apply(
  studentId: number,
  jobId: number,
): Promise<Application> {
  const data = validate(applySchema, { studentId, jobId });

  const existing = await applicationRepo.findByStudentAndJob(
    data.studentId,
    data.jobId,
  );
  if (existing) {
    throw new ConflictError("You have already applied for this job");
  }

  const eligibility = await checkEligibility(data.jobId, data.studentId);
  if (!eligibility.eligible) {
    throw new ValidationError(
      `Not eligible: ${eligibility.reasons.join(". ")}`,
    );
  }

  return applicationRepo.create({
    student_id: data.studentId,
    job_id: data.jobId,
    status: "APPLIED",
    applied_on: new Date().toISOString().split("T")[0],
  });
}

export async function setStatus(
  id: number,
  status: Status,
  remark?: string,
): Promise<Application> {
  const data = validate(updateApplicationStatusSchema, { status, remark });
  const current = await applicationRepo.findById(id);
  if (!current) throw new NotFoundError("Application", id);

  if (current.status === data.status) return current;
  if (!ALLOWED_TRANSITIONS[current.status].includes(data.status)) {
    throw new ValidationError(
      `Cannot move application from ${current.status} to ${data.status}`,
    );
  }

  const updated = await applicationRepo.update(id, {
    status: data.status,
    remark: data.remark ?? current.remark,
  });

  if (
    data.status === "SHORTLISTED" ||
    data.status === "INTERVIEWING" ||
    data.status === "OFFERED" ||
    data.status === "REJECTED"
  ) {
    try {
      const [details, studentRow] = await Promise.all([
        applicationRepo.findByIdWithDetails(id),
        studentRepo.findById(current.student_id),
      ]);
      if (studentRow) {
        const user = await userRepo.findById(studentRow.user_id);
        if (user?.email) {
          await sendApplicationStatusEmail({
            to: user.email,
            studentName: studentRow.full_name,
            companyName: details?.job?.company?.name ?? "Campus Partner",
            jobTitle: details?.job?.title ?? "Placement Drive",
            status: data.status,
            remark: updated.remark,
          });
        }
      }
    } catch (emailErr) {
      console.error("[email] Failed to send application status update:", emailErr);
    }
  }

  return updated;
}

export async function withdraw(
  id: number,
  studentId: number,
): Promise<Application> {
  const application = await applicationRepo.findById(id);
  if (!application) throw new NotFoundError("Application", id);
  if (application.student_id !== studentId) {
    throw new ForbiddenError("This application is not yours");
  }
  if (application.status !== "APPLIED") {
    throw new ValidationError("Only fresh applications can be withdrawn");
  }

  return applicationRepo.update(id, {
    status: "REJECTED",
    remark: "Withdrawn by student",
  });
}

export async function remove(id: number): Promise<void> {
  await getById(id);
  await applicationRepo.remove(id);
}
