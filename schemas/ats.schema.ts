import { z } from "zod";

export const ATS_RUBRIC_VERSION = "ats-rubric-v2";

/* ------------------------------------------------------------------ */
/* Normalized resume (the "resume" part of the single Gemini payload)   */
/* ------------------------------------------------------------------ */
// No nullable fields on purpose: Gemini structured output is most reliable with
// plain strings/arrays ("" or [] when a field is absent).
export const parsedResumeSchema = z.object({
  contact: z.object({
    fullName: z.string(),
    email: z.string(),
    phone: z.string(),
    location: z.string(),
    links: z.array(z.string()).describe("Full URLs or handles as written: LinkedIn, GitHub, portfolio"),
  }),
  summary: z.string().describe("Objective/summary text if present, else empty"),
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string(),
      field: z.string(),
      startYear: z.string(),
      endYear: z.string(),
      grade: z.string().describe("CGPA / percentage as written, else empty"),
    }),
  ),
  experience: z.array(
    z.object({
      company: z.string(),
      role: z.string(),
      startDate: z.string().describe("YYYY-MM or YYYY"),
      endDate: z.string().describe("YYYY-MM, YYYY or Present"),
      bullets: z.array(z.string()),
    }),
  ),
  projects: z.array(
    z.object({
      name: z.string(),
      technologies: z.array(z.string()),
      bullets: z.array(z.string()),
    }),
  ),
  skills: z.array(z.string()).describe("One skill/technology per item"),
  certifications: z.array(z.string()),
  achievements: z.array(z.string()),
  unmappedText: z.string().describe("Anything that fits no other field"),
});
export type ParsedResume = z.infer<typeof parsedResumeSchema>;

/* ------------------------------------------------------------------ */
/* The single Gemini payload: extraction + qualitative evaluation       */
/* ------------------------------------------------------------------ */
const score = (description: string) => z.number().int().min(0).max(100).describe(description);

export const llmSuggestionAreaSchema = z.enum(["projects", "experience", "impact", "structure", "content"]);
export const prioritySchema = z.enum(["high", "medium", "low"]);

// Property order matters: the model extracts first, then evaluates what it just extracted.
export const llmAnalysisSchema = z.object({
  resume: parsedResumeSchema,
  domainId: z.string().describe("Id of the domain every evaluation below is relative to"),
  domainConfidence: z.enum(["high", "medium", "low"]),
  impactScore: score("Measurable results, outcomes and ownership in the bullets (domain-independent)"),
  evidenceQualityScore: score("Specificity, depth, complexity and credibility of projects/experience (domain-independent)"),
  writingScore: score("Clarity, concision, grammar, consistency and tone (domain-independent)"),
  domainRelevanceScore: score("Relevance of projects/experience to the target domain"),
  strengths: z.array(
    z.object({
      title: z.string(),
      evidence: z.string().describe("Specific evidence taken from the resume"),
    }),
  ),
  keyCompetencies: z.array(z.string()),
  suggestions: z.array(
    z.object({
      area: llmSuggestionAreaSchema,
      priority: prioritySchema,
      action: z.string().describe("One concrete improvement; never about missing skills"),
    }),
  ),
  skillAdvice: z.array(
    z.object({
      skill: z.string().describe("Copied exactly from the target domain's skill list"),
      action: z.string().describe("Self-contained imperative sentence on how to learn/demonstrate this skill; no references to other items"),
    }),
  ),
  summary: z.string().describe("2-3 sentences; refer to 'the candidate', never by name"),
  recommendedResources: z.array(
    z.object({
      title: z.string().describe("Name of the specific course, article, or topic to study"),
      type: z.string().describe("The format of the resource. Must be 'Course', 'Article', 'Book', or 'Documentation'"),
      url: z.string().describe("Leave empty, or provide a real, highly relevant link if known").optional(),
    })
  ).optional(),
});
export type LlmAnalysis = z.infer<typeof llmAnalysisSchema>;

/* ------------------------------------------------------------------ */
/* Service input                                                        */
/* ------------------------------------------------------------------ */
export const analyzeOptionsSchema = z.object({
  domainOverride: z.string().trim().min(1).nullable().optional(),
  preferredRoles: z.array(z.string().trim()).nullable().optional(),
});
export type AnalyzeOptions = z.infer<typeof analyzeOptionsSchema>;

/* ------------------------------------------------------------------ */
/* Result types                                                         */
/* ------------------------------------------------------------------ */
export type ComponentKey =
  | "atsReadability"
  | "completeness"
  | "impact"
  | "writing"
  | "evidenceQuality"
  | "skillsMatch"
  | "domainRelevance";

export type ScoreComponent = {
  key: ComponentKey;
  label: string;
  score: number;
  max: number;
  notes: string[];
};

export type ScoreSection = { score: number; breakdown: ScoreComponent[] };

export type SkillTier = "core" | "supporting";

export type SkillCoverage = {
  matched: { name: string; tier: SkillTier; demonstrated: boolean }[];
  missing: { name: string; tier: SkillTier }[];
  /** 0..1, tier-weighted, listed-only skills earn partial credit */
  weightedRatio: number;
  coreCoveragePercent: number;
};

export type AtsCheck = { id: string; label: string; passed: boolean; detail?: string };

export type DomainSource = "override" | "profile" | "inferred";
export type DomainConfidence = "high" | "medium" | "low";

export type Priority = "high" | "medium" | "low";

/** Shown under the Document Quality score. */
export type DocumentSuggestion = {
  area: z.infer<typeof llmSuggestionAreaSchema>;
  priority: Priority;
  action: string;
};

/**
- Shown under the Role Fit score. "Missing" means "not shown on the resume", so the UI should render:
-   If you've already used it:  {addIfKnown}
-   If not:                     {learnIfNot}
 */
export type SkillSuggestion = {
  skill: string;
  tier: SkillTier;
  priority: Priority;
  addIfKnown: string;
  learnIfNot: string;
};

export type ParseMethod = "text-layer" | "pdf-vision";

export type AiUsageMeta = { calls: number; promptTokens: number; outputTokens: number; totalTokens: number };

export type AtsAnalysis = {
  rubricVersion: string;
  /** Headline number for the UI ring: equals documentQuality.score */
  atsScore: number;
  /** Part 1: how well the document reads to an ATS and a recruiter (domain-independent) */
  documentQuality: ScoreSection;
  /**
- Part 2: how well the candidate matches the target domain.
- provisional = true when the domain was only guessed with low confidence: the UI should ask the
- student to pick a target domain instead of presenting this number as meaningful.
   */
  roleFit: ScoreSection & { provisional: boolean };
  domain: { id: string; label: string; source: DomainSource; confidence: DomainConfidence };
  checks: AtsCheck[];
  skills: SkillCoverage;
  strengths: LlmAnalysis["strengths"];
  keyCompetencies: string[];
  documentSuggestions: DocumentSuggestion[];
  /** Empty when roleFit.provisional (no point advising skills for a guessed domain) */
  skillSuggestions: SkillSuggestion[];
  summary: string;
  resources?: { title: string; type: string; url?: string }[];
  resume: ParsedResume;
  source: {
    sha256: string;
    pageCount: number;
    parseMethod: ParseMethod;
    textLayerUsable: boolean;
    warnings: { code: string; message: string }[];
  };
  meta: { model: string; generatedAt: string; usage: AiUsageMeta };
};