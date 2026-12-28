import { z } from "zod";
import { courseEnum } from "./student.schema";

export const jobTypeEnum = z.enum(["REMOTE", "ONSITE", "HYBRID"], {
  message: "Select a valid work mode (Remote, On-site, or Hybrid)",
});
export const employmentTypeEnum = z.enum(["FULL_TIME", "INTERNSHIP"], {
  message: "Select Full-time or Internship",
});

function isIsoDateValid(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isTodayOrFuture(value: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return value >= today;
}

function isWithinTwoYears(value: string): boolean {
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 2);
  return value <= maxDate.toISOString().slice(0, 10);
}

const createDeadlineSchema = z
  .union([z.literal(""), z.string().trim(), z.null()])
  .transform((v) => (v === "" ? null : v))
  .optional()
  .refine((v) => !v || isIsoDateValid(v), {
    message: "Enter a valid deadline date (YYYY-MM-DD)",
  })
  .refine((v) => !v || isTodayOrFuture(v), {
    message: "Application deadline cannot be in the past",
  })
  .refine((v) => !v || isWithinTwoYears(v), {
    message: "Application deadline must be within the next 2 years",
  });

const updateDeadlineSchema = z
  .union([z.literal(""), z.string().trim(), z.null()])
  .transform((v) => (v === "" ? null : v))
  .optional()
  .refine((v) => !v || isIsoDateValid(v), {
    message: "Enter a valid deadline date (YYYY-MM-DD)",
  });

const titleSchema = z
  .string()
  .trim()
  .min(3, "Role title must be at least 3 characters (e.g., Backend Engineer)")
  .max(120, "Role title must be 120 characters or fewer")
  .refine((val) => /[a-zA-Z]{2,}/.test(val), {
    message: "Enter a descriptive role title with letters (e.g., Software Engineer)",
  });

const descriptionSchema = z
  .string()
  .trim()
  .min(
    20,
    "Job description must be at least 20 characters so students understand the role",
  )
  .max(5000, "Job description must be 5000 characters or fewer")
  .refine((val) => (val.match(/[a-zA-Z]/g) ?? []).length >= 10, {
    message: "Write a meaningful role description covering skills and responsibilities",
  });

const ctcSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .min(2, "Enter compensation with a number (e.g., 12 LPA or 35,000 / month)")
      .max(60, "Compensation text must be 60 characters or fewer")
      .refine((val) => /\d/.test(val), {
        message: "Compensation must include an amount (e.g., 12 LPA or 30,000 / month)",
      }),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

const locationSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .min(2, "Location must be at least 2 characters (e.g., Pune, Bengaluru)")
      .max(120, "Location must be 120 characters or fewer")
      .refine((val) => /[a-zA-Z]{2,}/.test(val), {
        message: "Enter a valid city or location name",
      }),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

const minCgpaSchema = z
  .number({ message: "Minimum CGPA must be a number between 0 and 10" })
  .min(0, "Minimum CGPA cannot be negative")
  .max(10, "Minimum CGPA cannot exceed 10.0")
  .nullable()
  .optional();

const maxBacklogsSchema = z
  .number({ message: "Max backlogs must be a whole number between 0 and 10" })
  .int("Max backlogs must be a whole number")
  .min(0, "Max backlogs cannot be negative")
  .max(10, "Max backlogs cannot exceed 10")
  .nullable()
  .optional();

const preferredCoursesSchema = z
  .array(courseEnum)
  .min(1, "Select at least one eligible course (MCA or MSc)")
  .nullable()
  .optional();

export const createJobSchema = z
  .object({
    companyId: z
      .number({ message: "Select a partner company" })
      .int()
      .positive("Select a partner company"),
    title: titleSchema,
    description: descriptionSchema,
    preferredCourses: preferredCoursesSchema,
    jobType: jobTypeEnum,
    employmentType: employmentTypeEnum.optional(),
    ctc: ctcSchema,
    location: locationSchema,
    minCgpa: minCgpaSchema,
    maxBacklogs: maxBacklogsSchema,
    applicationDeadline: createDeadlineSchema,
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.jobType === "REMOTE" ||
      (typeof data.location === "string" && data.location.trim().length >= 2),
    {
      message: "Enter a work location for On-site or Hybrid drives (e.g., Pune)",
      path: ["location"],
    },
  );

export const updateJobSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    preferredCourses: preferredCoursesSchema,
    jobType: jobTypeEnum.optional(),
    employmentType: employmentTypeEnum.optional(),
    ctc: ctcSchema,
    location: locationSchema,
    minCgpa: minCgpaSchema,
    maxBacklogs: maxBacklogsSchema,
    applicationDeadline: updateDeadlineSchema,
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      !data.jobType ||
      data.jobType === "REMOTE" ||
      data.location === undefined ||
      (typeof data.location === "string" && data.location.trim().length >= 2),
    {
      message: "Enter a work location for On-site or Hybrid drives (e.g., Pune)",
      path: ["location"],
    },
  );

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
