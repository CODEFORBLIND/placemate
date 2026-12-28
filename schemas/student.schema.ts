import { z } from "zod";

export const courseEnum = z.enum(["MCA", "MSC"], {
  message: "Select a valid course (MCA or MSc)",
});
export const profileStatusEnum = z.enum([
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
]);
export const pcRoleEnum = z.enum(["MEMBER", "COORDINATOR"]);

const CURRENT_YEAR = new Date().getFullYear();
export const MIN_ENROLLMENT_YEAR = CURRENT_YEAR - 6;
export const MAX_ENROLLMENT_YEAR = CURRENT_YEAR + 1;
export const MAX_GRADUATION_YEAR = CURRENT_YEAR + 5;

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name (at least 2 characters, e.g., Aarav Sharma)")
  .max(100, "Full name must be 100 characters or fewer")
  .regex(
    /^[a-zA-Z][a-zA-Z\s.'-]*$/,
    "Full name can only contain letters, spaces, dots, hyphens, and apostrophes",
  )
  .refine((val) => (val.match(/[a-zA-Z]/g) ?? []).length >= 2, {
    message: "Full name must include at least 2 letters",
  });

const rollNoSchema = z
  .string()
  .trim()
  .min(4, "Roll number must be at least 4 characters (e.g., 25112012)")
  .max(20, "Roll number must be 20 characters or fewer")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9-]*$/,
    "Roll number can only contain letters, numbers, and hyphens",
  )
  .refine((val) => /\d/.test(val), {
    message: "Roll number must contain at least one digit (e.g., 25112012)",
  });

const phoneNumberSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      const digits = val.replace(/[\s()-]/g, "");
      return /^(\+91)?[6-9]\d{9}$/.test(digits) || /^\+?[1-9]\d{9,14}$/.test(digits);
    },
    {
      message: "Enter a valid 10-digit mobile number (e.g., +91 98765 43210)",
    },
  );

const optionalPhoneSchema = z
  .union([z.literal(""), phoneNumberSchema, z.null()])
  .transform((val) => (val === "" ? null : val))
  .optional();

const enrollmentYearSchema = z
  .number({ message: "Enter a valid 4-digit enrollment year" })
  .int("Enrollment year must be a whole number")
  .min(
    MIN_ENROLLMENT_YEAR,
    `Enrollment year must be between ${MIN_ENROLLMENT_YEAR} and ${MAX_ENROLLMENT_YEAR}`,
  )
  .max(
    MAX_ENROLLMENT_YEAR,
    `Enrollment year must be between ${MIN_ENROLLMENT_YEAR} and ${MAX_ENROLLMENT_YEAR}`,
  );

const graduationYearSchema = z
  .number({ message: "Enter a valid 4-digit graduation year" })
  .int("Graduation year must be a whole number")
  .min(
    MIN_ENROLLMENT_YEAR + 1,
    `Graduation year must be between ${MIN_ENROLLMENT_YEAR + 1} and ${MAX_GRADUATION_YEAR}`,
  )
  .max(
    MAX_GRADUATION_YEAR,
    `Graduation year must be between ${MIN_ENROLLMENT_YEAR + 1} and ${MAX_GRADUATION_YEAR}`,
  );

const cgpaSchema = z
  .number({ message: "Enter a valid numeric CGPA between 0 and 10" })
  .min(0, "CGPA cannot be negative")
  .max(10, "CGPA cannot exceed 10.0")
  .refine((val) => Math.round(val * 100) === val * 100, {
    message: "CGPA can have at most 2 decimal places (e.g., 8.45)",
  });

const preferredRolesSchema = z
  .array(
    z
      .string()
      .trim()
      .min(2, "Each preferred role must be at least 2 characters (e.g., Backend Engineer)")
      .max(60, "Each preferred role must be 60 characters or fewer")
      .refine((val) => /[a-zA-Z]{2,}/.test(val), {
        message: "Enter recognizable role titles (e.g., Full Stack Developer, Data Analyst)",
      }),
  )
  .max(8, "You can add up to 8 preferred roles")
  .nullable()
  .optional();

const yearsValid = (enrollmentYear: number, graduationYear: number) =>
  graduationYear > enrollmentYear && graduationYear - enrollmentYear <= 6;

export const registerProfileSchema = z
  .object({
    fullName: fullNameSchema,
    rollNo: rollNoSchema,
    contactNo: optionalPhoneSchema,
    courseName: courseEnum,
    enrollmentYear: enrollmentYearSchema,
    graduationYear: graduationYearSchema,
    cgpa: cgpaSchema.nullable().optional(),
    backlogs: z
      .number({ message: "Enter a valid number for total backlogs" })
      .int("Total backlogs must be a whole number")
      .min(0, "Total backlogs cannot be negative")
      .max(20, "Total backlogs cannot exceed 20")
      .default(0),
    activeBacklogs: z
      .number({ message: "Enter a valid number for active backlogs" })
      .int("Active backlogs must be a whole number")
      .min(0, "Active backlogs cannot be negative")
      .max(20, "Active backlogs cannot exceed 20")
      .default(0),
    preferredRoles: preferredRolesSchema,
    resumeStoragePath: z.string().trim().nullable().optional(),
  })
  .refine((data) => yearsValid(data.enrollmentYear, data.graduationYear), {
    message:
      "Graduation year must be 1 to 6 years after enrollment year (e.g., 2024 to 2026)",
    path: ["graduationYear"],
  })
  .refine((data) => data.activeBacklogs <= data.backlogs, {
    message: "Active backlogs cannot exceed total backlogs",
    path: ["activeBacklogs"],
  });

export const updateProfileSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    rollNo: rollNoSchema.optional(),
    contactNo: optionalPhoneSchema,
    courseName: courseEnum.optional(),
    enrollmentYear: enrollmentYearSchema.optional(),
    graduationYear: graduationYearSchema.optional(),
    cgpa: cgpaSchema.nullable().optional(),
    backlogs: z
      .number({ message: "Enter a valid number for total backlogs" })
      .int("Total backlogs must be a whole number")
      .min(0, "Total backlogs cannot be negative")
      .max(20, "Total backlogs cannot exceed 20")
      .optional(),
    activeBacklogs: z
      .number({ message: "Enter a valid number for active backlogs" })
      .int("Active backlogs must be a whole number")
      .min(0, "Active backlogs cannot be negative")
      .max(20, "Active backlogs cannot exceed 20")
      .optional(),
    preferredRoles: preferredRolesSchema,
    resumeStoragePath: z.string().trim().nullable().optional(),
  })
  .refine(
    (data) =>
      data.enrollmentYear === undefined ||
      data.graduationYear === undefined ||
      yearsValid(data.enrollmentYear, data.graduationYear),
    {
      message:
        "Graduation year must be 1 to 6 years after enrollment year (e.g., 2024 to 2026)",
      path: ["graduationYear"],
    },
  )
  .refine(
    (data) =>
      data.backlogs === undefined ||
      data.activeBacklogs === undefined ||
      data.activeBacklogs <= data.backlogs,
    {
      message: "Active backlogs cannot exceed total backlogs",
      path: ["activeBacklogs"],
    },
  );

export const reviewProfileSchema = z
  .object({
    decision: z.enum(["APPROVED", "DRAFT"]),
    remark: z.string().trim().max(500, "Remark must be 500 characters or fewer").optional(),
  })
  .refine(
    (data) =>
      data.decision !== "DRAFT" ||
      (typeof data.remark === "string" && data.remark.trim().length >= 5),
    {
      message:
        "Include a short note (at least 5 characters) explaining what the student needs to fix",
      path: ["remark"],
    },
  );

export const pcRoleSchema = z.object({
  role: pcRoleEnum.nullable(),
});

export type RegisterProfileInput = z.infer<typeof registerProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ReviewProfileInput = z.infer<typeof reviewProfileSchema>;
