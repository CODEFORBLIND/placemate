import { createHash } from "node:crypto";
import { assertPdfBytes } from "@/lib/ats/resume-parser";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import * as studentRepo from "@/repositories/student.repository";
import * as userRepo from "@/repositories/user.repository";
import * as resumeAnalysisRepo from "@/repositories/resumeAnalysis.repository";
import * as assessmentRepo from "@/repositories/assessment.repository";
import * as offerRepo from "@/repositories/offer.repository";
import type {
  Student,
  StudentFilters,
  StudentWithEmail,
} from "@/repositories/student.repository";
import type { Database } from "@/types/database";
import {
  classifyPerformanceLevel,
  type PerformanceLevel,
} from "./assessment.service";
import * as matcherService from "./matcher.service";
import { sendProfileReviewEmail } from "@/lib/email";
import {
  AppError,
  ConflictError,
  NotFoundError,
  ValidationError,
  validate,
} from "./errors";
import {
  registerProfileSchema,
  updateProfileSchema,
  reviewProfileSchema,
  type RegisterProfileInput,
  type UpdateProfileInput,
  type ReviewProfileInput,
} from "@/schemas/student.schema";

export type { RegisterProfileInput, UpdateProfileInput, ReviewProfileInput };
export type { Student };

type PcRole = Database["public"]["Enums"]["pc_role"];

export type EnrichedStudent = StudentWithEmail & {
  atsScore: number | null;
  roleFitScore: number | null;
  domainId: string | null;
  assessmentAverage: number | null;
  category: PerformanceLevel;
  placementStatus: "Placed" | "Active" | "Pending" | "Draft";
};

const RESUME_BUCKET = "resumes";

export async function getById(id: number): Promise<Student> {
  const student = await studentRepo.findById(id);
  if (!student) throw new NotFoundError("Student", id);
  return student;
}

export async function getByUserId(userId: number): Promise<Student | null> {
  return studentRepo.findByUserId(userId);
}

export async function requireByUserId(userId: number): Promise<Student> {
  const student = await studentRepo.findByUserId(userId);
  if (!student) throw new NotFoundError("Profile for user", userId);
  return student;
}

/**
 * Lists students enriched with email, latest ATS score, assessment category,
 * and placement status using batch queries (no N+1).
 */
export async function list(
  filters: StudentFilters = {},
  page = 1,
  limit = 20,
): Promise<EnrichedStudent[]> {
  const students = await studentRepo.findMany(filters, page, limit);
  if (students.length === 0) return [];

  const studentIds = students.map((s) => s.id);
  const [scoresByStudent, assessments, placedIds] = await Promise.all([
    resumeAnalysisRepo.findLatestScoresByStudentIds(studentIds),
    assessmentRepo.findCompletedByStudentIds(studentIds),
    offerRepo.findPlacedStudentIds(),
  ]);

  const assessmentSums = new Map<number, { totalPct: number; count: number }>();
  for (const a of assessments) {
    const pct = (a.score / a.max_score) * 100;
    const prev = assessmentSums.get(a.student_id) ?? { totalPct: 0, count: 0 };
    assessmentSums.set(a.student_id, {
      totalPct: prev.totalPct + pct,
      count: prev.count + 1,
    });
  }

  return students.map((student) => {
    const ats = scoresByStudent.get(student.id);
    const stats = assessmentSums.get(student.id);
    const avg = stats ? Math.round(stats.totalPct / stats.count) : null;

    let placementStatus: EnrichedStudent["placementStatus"] = "Draft";
    if (placedIds.has(student.id)) {
      placementStatus = "Placed";
    } else if (student.profile_status === "APPROVED") {
      placementStatus = "Active";
    } else if (student.profile_status === "PENDING_APPROVAL") {
      placementStatus = "Pending";
    }

    return {
      ...student,
      atsScore: ats?.atsScore ?? null,
      roleFitScore: ats?.roleFitScore ?? null,
      domainId: ats?.domainId ?? null,
      assessmentAverage: avg,
      category: classifyPerformanceLevel(avg),
      placementStatus,
    };
  });
}

export async function createProfile(
  userId: number,
  input: RegisterProfileInput,
): Promise<Student> {
  const data = validate(registerProfileSchema, input);
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError("User", userId);

  const existing = await studentRepo.findByUserId(userId);
  if (existing) throw new ConflictError("You already have a profile");

  const rollTaken = await studentRepo.findByRollNo(data.rollNo);
  if (rollTaken) throw new ConflictError("This roll number is already used");

  const created = await studentRepo.create({
    user_id: userId,
    full_name: data.fullName,
    roll_no: data.rollNo,
    contact_no: data.contactNo ?? null,
    course_name: data.courseName,
    enrollment_year: data.enrollmentYear,
    graduation_year: data.graduationYear,
    cgpa: data.cgpa ?? null,
    backlogs: data.backlogs,
    active_backlogs: data.activeBacklogs,
    preferred_roles: data.preferredRoles ?? null,
    resume_storage_path: data.resumeStoragePath ?? null,
    profile_status: "DRAFT",
  });

  await matcherService.syncStudentEmbedding(created.id).catch(() => false);
  return created;
}

export async function updateProfile(
  id: number,
  input: UpdateProfileInput,
  options: { isPc?: boolean } = {},
): Promise<Student> {
  const current = await getById(id);
  const data = validate(updateProfileSchema, input);

  if (data.rollNo !== undefined && data.rollNo !== current.roll_no) {
    const taken = await studentRepo.findByRollNo(data.rollNo);
    if (taken && taken.id !== id) {
      throw new ConflictError("This roll number is already used");
    }
  }

  const enrollmentYear = data.enrollmentYear ?? current.enrollment_year;
  const graduationYear = data.graduationYear ?? current.graduation_year;
  if (graduationYear < enrollmentYear) {
    throw new ValidationError(
      "Graduation year cannot be earlier than enrollment year",
    );
  }

  const backlogs = data.backlogs ?? current.backlogs;
  const activeBacklogs = data.activeBacklogs ?? current.active_backlogs;
  if (activeBacklogs > backlogs) {
    throw new ValidationError("Active backlogs cannot exceed total backlogs");
  }

  // If an approved student modifies verified academic records themselves,
  // reset their profile status to DRAFT so PC can re-verify the changes.
  const academicFieldChanged =
    (data.rollNo !== undefined && data.rollNo !== current.roll_no) ||
    (data.courseName !== undefined && data.courseName !== current.course_name) ||
    (data.cgpa !== undefined && data.cgpa !== current.cgpa) ||
    (data.backlogs !== undefined && data.backlogs !== current.backlogs) ||
    (data.activeBacklogs !== undefined &&
      data.activeBacklogs !== current.active_backlogs) ||
    (data.enrollmentYear !== undefined &&
      data.enrollmentYear !== current.enrollment_year) ||
    (data.graduationYear !== undefined &&
      data.graduationYear !== current.graduation_year);

  const needsReapproval =
    !options.isPc &&
    current.profile_status === "APPROVED" &&
    academicFieldChanged;

  const updated = await studentRepo.update(id, {
    full_name: data.fullName,
    roll_no: data.rollNo,
    contact_no: data.contactNo,
    course_name: data.courseName,
    enrollment_year: data.enrollmentYear,
    graduation_year: data.graduationYear,
    cgpa: data.cgpa,
    backlogs: data.backlogs,
    active_backlogs: data.activeBacklogs,
    preferred_roles: data.preferredRoles,
    resume_storage_path: data.resumeStoragePath,
    ...(needsReapproval
      ? {
          profile_status: "DRAFT",
          profile_remark:
            "Academic details were updated. Please re-submit for PC approval.",
        }
      : {}),
  });

  if (data.preferredRoles !== undefined || data.courseName !== undefined) {
    await matcherService.syncStudentEmbedding(id).catch(() => false);
  }

  return updated;
}

export async function submitForApproval(id: number): Promise<Student> {
  const student = await getById(id);
  if (student.profile_status === "APPROVED") {
    throw new ValidationError("Profile is already approved");
  }
  if (student.profile_status === "PENDING_APPROVAL") {
    throw new ValidationError("Profile is already waiting for approval");
  }
  if (!student.resume_storage_path) {
    throw new ValidationError("Upload your resume before submitting");
  }
  if (student.cgpa === null) {
    throw new ValidationError("Enter your CGPA before submitting");
  }

  return studentRepo.update(id, {
    profile_status: "PENDING_APPROVAL",
    profile_remark: null,
  });
}

export async function reviewProfile(
  id: number,
  input: ReviewProfileInput,
): Promise<Student> {
  const data = validate(reviewProfileSchema, input);
  const student = await getById(id);
  if (student.profile_status !== "PENDING_APPROVAL") {
    throw new ValidationError(
      "Only profiles waiting for approval can be reviewed",
    );
  }

  const updated = await studentRepo.update(id, {
    profile_status: data.decision,
    profile_remark: data.remark ?? null,
  });

  try {
    const user = await userRepo.findById(student.user_id);
    if (user?.email) {
      await sendProfileReviewEmail({
        to: user.email,
        studentName: student.full_name,
        decision: data.decision,
        remark: data.remark ?? null,
      });
    }
  } catch (emailErr) {
    console.error("[email] Failed to send profile review notification:", emailErr);
  }

  return updated;
}

export async function setPcRole(
  id: number,
  role: PcRole | null,
): Promise<Student> {
  await getById(id);
  return studentRepo.update(id, { pc_role: role });
}

export async function setResume(
  id: number,
  resumeStoragePath: string,
): Promise<Student> {
  const path = resumeStoragePath.trim();
  if (!path) throw new ValidationError("Resume path cannot be empty");
  await getById(id);
  return studentRepo.update(id, { resume_storage_path: path });
}

/** Uploads a validated PDF resume to the private `resumes` bucket and updates the student row. */
export async function uploadResumeFile(
  studentId: number,
  bytes: Uint8Array,
): Promise<Student> {
  await getById(studentId);
  assertPdfBytes(bytes);

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const storagePath = `${studentId}/${sha256}.pdf`;

  const { error } = await getSupabaseAdmin()
    .storage.from(RESUME_BUCKET)
    .upload(storagePath, bytes, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (error) {
    console.error("[resume] Supabase storage upload failed:", error);
    throw new AppError("Could not store your resume. Please try again.", 502);
  }

  return studentRepo.update(studentId, { resume_storage_path: storagePath });
}

/** Creates a short-lived signed URL so a student or PC member can view/download a resume PDF. */
export async function getResumeSignedUrl(
  studentId: number,
): Promise<{ url: string; path: string }> {
  const student = await getById(studentId);
  const path = student.resume_storage_path?.trim();
  if (!path) {
    throw new NotFoundError("Resume for student", studentId);
  }

  const { data, error } = await getSupabaseAdmin()
    .storage.from(RESUME_BUCKET)
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    throw new AppError("Could not generate resume download link", 502);
  }

  return { url: data.signedUrl, path };
}

export async function remove(id: number): Promise<void> {
  await getById(id);
  await studentRepo.remove(id);
}
