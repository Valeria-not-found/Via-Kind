import { z } from "zod";
import { DIMENSION_KEYS, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, GROWTH_KEYS, IMPORTANCE_LEVELS, WORK_ARRANGEMENTS } from "./matching/dimensions";

/** Server-side validation schemas. Every write goes through one of these. */

const text = (max: number) => z.string().trim().max(max, `Please keep this under ${max} characters.`);
const req = (max: number, msg = "This field is required.") => text(max).min(1, msg);
const optionalText = (max: number) => text(max).nullish().transform((v) => (v ? v : null));
const monthOrEmpty = z
  .string()
  .trim()
  .regex(/^(\d{4}-\d{2})?$/, "Use the format YYYY-MM.")
  .optional()
  .transform((v) => (v ? v : null));

export const emailSchema = z.string().trim().toLowerCase().email("Please enter a valid email address.").max(200);
export const passwordSchema = z.string().min(10, "Use at least 10 characters.").max(200);

export const registerSchema = z
  .object({
    role: z.enum(["candidate", "employer"], { message: "Choose how you'll use KINDVA." }),
    fullName: req(120, "Please enter your name."),
    email: emailSchema,
    password: passwordSchema,
    companyName: optionalText(120),
    consent: z.literal("on", { message: "Please confirm to continue." }),
  })
  .refine((d) => d.role !== "employer" || !!d.companyName, { message: "Please enter your company name.", path: ["companyName"] });

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Please enter your password.").max(200) });

export const basicsSchema = z.object({
  fullName: req(120),
  headline: optionalText(140),
  location: req(120, "Where are you based?"),
  contactEmail: emailSchema,
  phone: optionalText(40),
  availability: optionalText(80),
  workArrangement: z.enum(WORK_ARRANGEMENTS, { message: "Choose a working arrangement." }),
  workArrangementImportance: z.enum(IMPORTANCE_LEVELS).default("flexible"),
  employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).min(1, "Choose at least one employment type."),
  industries: z.array(text(60)).max(8),
});

export const educationSchema = z.object({
  institution: req(160),
  qualification: req(120),
  subject: optionalText(120),
  startDate: monthOrEmpty,
  endDate: monthOrEmpty,
  notes: optionalText(600),
});

export const experienceSchema = z.object({
  kind: z.enum(["work", "internship", "volunteer", "project", "competition", "activity"]),
  organisation: req(160),
  title: req(160),
  startDate: monthOrEmpty,
  endDate: monthOrEmpty,
  description: optionalText(1200),
  achievements: optionalText(1200),
});

export const skillSchema = z.object({ name: req(80), category: z.enum(["technical", "professional", "certification"]) });
export const languageSchema = z.object({ language: req(60), level: req(40) });

export const importanceSchema = z.object(
  Object.fromEntries(DIMENSION_KEYS.map((k) => [k, z.enum(IMPORTANCE_LEVELS).nullable()])) as Record<(typeof DIMENSION_KEYS)[number], z.ZodNullable<z.ZodEnum<{ [K in (typeof IMPORTANCE_LEVELS)[number]]: K }>>>,
);

export const growthSchema = z.array(z.enum(GROWTH_KEYS)).max(GROWTH_KEYS.length);

export const companySchema = z.object({
  name: req(120),
  industry: req(80, "Choose an industry."),
  location: req(120),
  sizeBand: req(40, "Choose a company size."),
  website: z.string().trim().max(200).optional().transform((v) => (v ? v : null)).refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v), "Use a full URL starting with https://"),
  tagline: optionalText(140),
  description: req(2000, "Describe your company in a few sentences."),
  mission: optionalText(400),
  products: optionalText(600),
  contactEmail: emailSchema,
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5368D8"),
});

export const jobSchema = z
  .object({
    title: req(120),
    summary: req(200, "Add a one-line summary."),
    description: req(4000),
    responsibilities: req(3000, "List at least one responsibility."),
    experienceLevel: z.enum(EXPERIENCE_LEVELS),
    employmentType: z.enum(EMPLOYMENT_TYPES),
    location: req(120),
    workArrangement: z.enum(WORK_ARRANGEMENTS),
    salaryMin: z.union([z.literal("").transform(() => undefined), z.coerce.number().int().min(0).max(10_000_000)]).optional(),
    salaryMax: z.union([z.literal("").transform(() => undefined), z.coerce.number().int().min(0).max(10_000_000)]).optional(),
    salaryPeriod: z.enum(["year", "month", "hour"]).default("year"),
    deadline: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).optional().transform((v) => (v ? v : null)),
    status: z.enum(["draft", "open"]).default("open"),
  })
  .refine((d) => d.salaryMin == null || d.salaryMax == null || d.salaryMax >= d.salaryMin, {
    message: "The maximum must be at least the minimum.",
    path: ["salaryMax"],
  });

export const messageSchema = z.object({ conversationId: z.string().uuid(), body: req(4000, "Write a message first.") });

export const ALLOWED_UPLOAD_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/png", "image/jpeg"];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
