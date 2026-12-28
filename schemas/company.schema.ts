import { z } from "zod";

const companyNameSchema = z
  .string()
  .trim()
  .min(2, "Company name must be at least 2 characters (e.g., Vercel Labs)")
  .max(120, "Company name must be 120 characters or fewer")
  .refine((val) => /[a-zA-Z0-9]{2,}/.test(val), {
    message: "Enter a recognizable company name",
  });

const optionalText = (min: number, max: number, message: string) =>
  z
    .union([
      z.literal(""),
      z
        .string()
        .trim()
        .min(min, message)
        .max(max, `Must be ${max} characters or fewer`)
        .refine((val) => /[a-zA-Z]{2,}/.test(val), { message }),
      z.null(),
    ])
    .transform((val) => (val === "" ? null : val))
    .optional();

const optionalWebsiteSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .refine(
        (val) => {
          try {
            const parsed = new URL(val);
            return (
              (parsed.protocol === "http:" || parsed.protocol === "https:") &&
              parsed.hostname.includes(".") &&
              parsed.hostname.length >= 4
            );
          } catch {
            return false;
          }
        },
        {
          message:
            "Enter a valid website URL starting with https:// (e.g., https://company.com)",
        },
      ),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

const optionalEmailSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid contact email (e.g., campus@company.com)"),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

const optionalContactNoSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .refine(
        (val) => {
          const digits = val.replace(/[\s()-]/g, "");
          return /^\+?[0-9]{7,15}$/.test(digits);
        },
        {
          message: "Enter a valid phone number (7–15 digits, e.g., +91 20 2569 1234)",
        },
      ),
    z.null(),
  ])
  .transform((val) => (val === "" ? null : val))
  .optional();

export const createCompanySchema = z.object({
  name: companyNameSchema,
  location: optionalText(
    2,
    120,
    "Enter a valid city or location (at least 2 characters, e.g., Pune / Remote)",
  ),
  contactEmail: optionalEmailSchema,
  contactNo: optionalContactNoSchema,
  website: optionalWebsiteSchema,
  isHiring: z.boolean().optional(),
  industry: optionalText(
    2,
    80,
    "Enter a valid industry (at least 2 characters, e.g., FinTech, Cloud)",
  ),
  description: optionalText(
    10,
    2000,
    "Company overview should be at least 10 characters if provided",
  ),
});

export const updateCompanySchema = z.object({
  name: companyNameSchema.optional(),
  location: optionalText(
    2,
    120,
    "Enter a valid city or location (at least 2 characters, e.g., Pune / Remote)",
  ),
  contactEmail: optionalEmailSchema,
  contactNo: optionalContactNoSchema,
  website: optionalWebsiteSchema,
  isHiring: z.boolean().optional(),
  industry: optionalText(
    2,
    80,
    "Enter a valid industry (at least 2 characters, e.g., FinTech, Cloud)",
  ),
  description: optionalText(
    10,
    2000,
    "Company overview should be at least 10 characters if provided",
  ),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
