import * as jobRepo from "@/repositories/job.repository";
import * as companyRepo from "@/repositories/company.repository";
import * as studentRepo from "@/repositories/student.repository";
import * as applicationRepo from "@/repositories/application.repository";
import type {
  Job,
  JobFilters,
  JobWithCompany,
} from "@/repositories/job.repository";
import type { Student } from "@/repositories/student.repository";
import type { Database } from "@/types/database";
import { NotFoundError, validate } from "./errors";
import * as matcherService from "./matcher.service";
import {
  createJobSchema,
  updateJobSchema,
  type CreateJobInput,
  type UpdateJobInput,
} from "@/schemas/job.schema";

export type { CreateJobInput, UpdateJobInput };
export type { Job, JobWithCompany };

export type Eligibility = {
  eligible: boolean;
  reasons: string[];
};

export type StudentJobView = JobWithCompany & {
  eligible: boolean;
  ineligibilityReasons: string[];
  hasApplied: boolean;
  applicationId: number | null;
  applicationStatus: Database["public"]["Enums"]["application_status"] | null;
  matchScore: number | null;
};

export async function getById(id: number): Promise<JobWithCompany> {
  const job = await jobRepo.findById(id);
  if (!job) throw new NotFoundError("Job", id);
  return job;
}

export async function list(
  filters: JobFilters = {},
  page = 1,
  limit = 20,
): Promise<JobWithCompany[]> {
  return jobRepo.findMany(filters, page, limit);
}

export async function create(input: CreateJobInput): Promise<JobWithCompany> {
  const data = validate(createJobSchema, input);
  const company = await companyRepo.findById(data.companyId);
  if (!company) throw new NotFoundError("Company", data.companyId);

  const created = await jobRepo.create({
    company_id: data.companyId,
    title: data.title,
    description: data.description,
    preferred_courses: data.preferredCourses ?? null,
    job_type: data.jobType,
    employment_type: data.employmentType ?? "FULL_TIME",
    ctc: data.ctc ?? null,
    location: data.location ?? null,
    min_cgpa: data.minCgpa ?? null,
    max_backlogs: data.maxBacklogs ?? null,
    application_deadline: data.applicationDeadline ?? null,
    is_active: data.isActive ?? true,
  });

  // Best-effort pgvector embedding generation (never blocks job creation if AI is unavailable)
  await matcherService.syncJobEmbedding(created.id).catch((err) => {
    console.warn(
      `[jobs] embedding sync skipped for job ${created.id}:`,
      err instanceof Error ? err.message : err,
    );
  });

  return getById(created.id);
}

export async function update(
  id: number,
  input: UpdateJobInput,
): Promise<JobWithCompany> {
  await getById(id);
  const data = validate(updateJobSchema, input);

  await jobRepo.update(id, {
    title: data.title,
    description: data.description,
    preferred_courses: data.preferredCourses,
    job_type: data.jobType,
    employment_type: data.employmentType,
    ctc: data.ctc,
    location: data.location,
    min_cgpa: data.minCgpa,
    max_backlogs: data.maxBacklogs,
    application_deadline: data.applicationDeadline,
    is_active: data.isActive,
  });

  const embeddingRelevantChanged =
    data.title !== undefined ||
    data.description !== undefined ||
    data.jobType !== undefined ||
    data.employmentType !== undefined ||
    data.location !== undefined ||
    data.preferredCourses !== undefined;

  if (embeddingRelevantChanged) {
    await matcherService.syncJobEmbedding(id).catch((err) => {
      console.warn(
        `[jobs] embedding refresh skipped for job ${id}:`,
        err instanceof Error ? err.message : err,
      );
    });
  }

  return getById(id);
}

export async function setActive(
  id: number,
  isActive: boolean,
): Promise<JobWithCompany> {
  await getById(id);
  await jobRepo.update(id, { is_active: isActive });
  return getById(id);
}

export async function remove(id: number): Promise<void> {
  await getById(id);
  await jobRepo.remove(id);
}

function isPastDeadline(deadline: string | null): boolean {
  if (!deadline) return false;
  const end = new Date(deadline);
  if (isNaN(end.getTime())) return false;
  end.setHours(23, 59, 59, 999);
  return new Date() > end;
}

export function evaluateEligibilityRules(job: Job, student: Student): string[] {
  const reasons: string[] = [];

  if (student.profile_status !== "APPROVED") {
    reasons.push("Student profile is not approved");
  }
  if (!job.is_active) {
    reasons.push("This job is no longer active");
  }
  if (isPastDeadline(job.application_deadline)) {
    reasons.push("Application deadline has passed");
  }
  if (job.preferred_courses && job.preferred_courses.length > 0) {
    if (!job.preferred_courses.includes(student.course_name)) {
      reasons.push(
        `This job is only for ${job.preferred_courses.join(", ")} students`,
      );
    }
  }
  if (job.min_cgpa !== null && job.min_cgpa !== undefined) {
    if (student.cgpa === null) {
      reasons.push(`This job needs minimum CGPA of ${job.min_cgpa}`);
    } else if (student.cgpa < job.min_cgpa) {
      reasons.push(`CGPA ${student.cgpa} is below required ${job.min_cgpa}`);
    }
  }
  if (job.max_backlogs !== null && job.max_backlogs !== undefined) {
    if (student.active_backlogs > job.max_backlogs) {
      reasons.push(
        `Active backlogs exceed allowed limit of ${job.max_backlogs}`,
      );
    }
  }

  return reasons;
}

export async function checkEligibility(
  jobId: number,
  studentId: number,
): Promise<Eligibility> {
  const [job, student] = await Promise.all([
    getById(jobId),
    studentRepo.findById(studentId),
  ]);
  if (!student) throw new NotFoundError("Student", studentId);

  const reasons = evaluateEligibilityRules(job, student);
  return { eligible: reasons.length === 0, reasons };
}

/**
 * Returns active jobs enriched with company info, eligibility status,
 * whether the student has already applied, and their pgvector AI Match %.
 */
export async function listForStudent(
  studentId: number,
  options: {
    filters?: JobFilters;
    eligibleOnly?: boolean;
    sortBy?: "match" | "recent";
    page?: number;
    limit?: number;
  } = {},
): Promise<StudentJobView[]> {
  const student = await studentRepo.findById(studentId);
  if (!student) throw new NotFoundError("Student", studentId);

  const page = options.page ?? 1;
  const limit = options.limit ?? 20;

  const [jobs, applications, matchScores] = await Promise.all([
    jobRepo.findMany({ ...options.filters, isActive: true }, 1, 200),
    applicationRepo.findByStudentId(studentId, 1, 200),
    matcherService.getMatchScoresForStudent(studentId, 200),
  ]);

  const appByJobId = new Map(applications.map((a) => [a.job_id, a]));

  let enriched: StudentJobView[] = jobs.map((job) => {
    const reasons = evaluateEligibilityRules(job, student);
    const existingApp = appByJobId.get(job.id);
    return {
      ...job,
      eligible: reasons.length === 0,
      ineligibilityReasons: reasons,
      hasApplied: Boolean(existingApp),
      applicationId: existingApp?.id ?? null,
      applicationStatus: existingApp?.status ?? null,
      matchScore: matchScores.get(job.id) ?? null,
    };
  });

  if (options.eligibleOnly) {
    enriched = enriched.filter((j) => j.eligible);
  }

  if (options.sortBy === "match") {
    enriched.sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
  }

  const start = (page - 1) * limit;
  return enriched.slice(start, start + limit);
}

export async function eligibleForStudent(
  studentId: number,
  page = 1,
  limit = 20,
): Promise<StudentJobView[]> {
  return listForStudent(studentId, { eligibleOnly: true, page, limit });
}
