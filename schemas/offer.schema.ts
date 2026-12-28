import { z } from "zod";

export const offerStatusEnum = z.enum(["PENDING", "ACCEPTED", "REJECTED"]);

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

const roleOfferedSchema = z
  .string()
  .trim()
  .min(3, "Offered role must be at least 3 characters (e.g., Software Engineer)")
  .max(120, "Offered role must be 120 characters or fewer")
  .refine((val) => /[a-zA-Z]{2,}/.test(val), {
    message: "Enter a descriptive role title (e.g., Backend Developer)",
  });

const stipendSchema = z
  .number({ message: "Enter a valid numeric amount in ₹" })
  .int("Monthly pay / stipend must be a whole number in ₹")
  .min(1000, "Monthly pay / stipend must be at least ₹1,000")
  .max(10_000_000, "Monthly pay / stipend cannot exceed ₹1,00,00,000")
  .nullable()
  .optional();

const durationSchema = z
  .number({ message: "Enter internship duration in months (1–24)" })
  .int("Internship duration must be a whole number of months")
  .min(1, "Internship duration must be at least 1 month")
  .max(24, "Internship duration cannot exceed 24 months")
  .nullable()
  .optional();

const createJoiningDateSchema = z
  .union([z.literal(""), z.string().trim(), z.null()])
  .transform((v) => (v === "" ? null : v))
  .optional()
  .refine((v) => !v || isIsoDateValid(v), {
    message: "Enter a valid joining date (YYYY-MM-DD)",
  })
  .refine((v) => !v || isTodayOrFuture(v), {
    message: "Joining date cannot be in the past",
  })
  .refine((v) => !v || isWithinTwoYears(v), {
    message: "Joining date must be within the next 2 years",
  });

const updateJoiningDateSchema = z
  .union([z.literal(""), z.string().trim(), z.null()])
  .transform((v) => (v === "" ? null : v))
  .optional()
  .refine((v) => !v || isIsoDateValid(v), {
    message: "Enter a valid joining date (YYYY-MM-DD)",
  });

export const createOfferSchema = z.object({
  applicationId: z
    .number({ message: "Select a valid candidate application" })
    .int()
    .positive("Select a valid candidate application"),
  roleOffered: roleOfferedSchema,
  stipend: stipendSchema,
  isPpo: z.boolean().optional(),
  internshipDuration: durationSchema,
  joiningDate: createJoiningDateSchema,
  offeredOn: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || isIsoDateValid(value), {
      message: "Invalid offer date",
    }),
});

export const respondOfferSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED"]),
});

export const updateOfferSchema = z.object({
  roleOffered: roleOfferedSchema.optional(),
  stipend: stipendSchema,
  isPpo: z.boolean().optional(),
  internshipDuration: durationSchema,
  joiningDate: updateJoiningDateSchema,
});

export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type RespondOfferInput = z.infer<typeof respondOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
