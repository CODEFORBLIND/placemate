import type {
  AtsCheck,
  LlmAnalysis,
  ParsedResume,
  ScoreComponent,
  ScoreSection,
  SkillCoverage,
} from "@/schemas/ats.schema";
import type { ParsedPdf } from "./resume-parser";

/**
 * Rubric v2: two independent scores, each out of 100.
 * Changing any weight or formula here => bump ATS_RUBRIC_VERSION in schemas/ats.schema.ts.
 *
 *  Part 1  ATS & Document Quality (domain-independent)
 *          readability 20 | completeness 10 | impact 25 | writing 20 | evidence quality 25
 *  Part 2  Role Fit (domain-specific)
 *          skills match 60 (local, deterministic) | domain relevance 40 (Gemini)
 */
export const QUALITY_MAX = {
  atsReadability: 20,
  completeness: 10,
  impact: 25,
  writing: 20,
  evidenceQuality: 25,
} as const;

export const FIT_MAX = { skillsMatch: 60, domainRelevance: 40 } as const;

export type LlmScores = Pick<
  LlmAnalysis,
  "impactScore" | "evidenceQualityScore" | "writingScore" | "domainRelevanceScore"
>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const pct = (n: number) => clamp(n, 0, 100) / 100;

/* ------------------------------------------------------------------ */
/* Bullet analysis (deterministic signals used to anchor the LLM score)  */
/* ------------------------------------------------------------------ */

const ACTION_VERB =
  /^(?:built|developed|designed|implemented|led|created|optimi[sz]ed|reduced|improved|automated|deployed|integrated|engineered|managed|launched|analy[sz]ed|architected|migrated|achieved|increased|delivered|trained|tested|collaborated|resolved|established|streamlined|spearheaded|authored|configured|refactored|secured|scaled|mentored|coordinated|executed|enhanced|generated|maintained|monitored|orchestrated|published|researched|shipped|supported|utili[sz]ed|visuali[sz]ed|won|conducted|crafted|identified|initiated|programmed|debugged|containeri[sz]ed|documented|evaluated|fine-tuned|leveraged|composed|organi[sz]ed|presented)\b/i;

const METRIC =
  /%|\d[\d,.]*\s?(?:x\b|k\b|\+|ms\b|users?\b|requests?\b|records?\b|students?\b|hours?\b|seconds?\b|queries\b|tests?\b|endpoints?\b|datasets?\b|rows\b|gb\b|mb\b|apis?\b|models?\b|pages?\b|features?\b|screens?\b)/i;

export function bulletsOf(resume: ParsedResume): string[] {
  return [
    ...resume.experience.flatMap((e) => e.bullets),
    ...resume.projects.flatMap((p) => p.bullets),
  ]
    .map((b) => b.trim())
    .filter((b) => b.length >= 10);
}

export function metricRatio(resume: ParsedResume): number {
  const bullets = bulletsOf(resume);
  return bullets.length ? bullets.filter((b) => METRIC.test(b)).length / bullets.length : 0;
}

/* ------------------------------------------------------------------ */
/* Part 1: ATS & Document Quality                                       */
/* ------------------------------------------------------------------ */

export function scoreAtsReadability(pdf: ParsedPdf): ScoreComponent {
  const max = QUALITY_MAX.atsReadability;
  const scale = max / 10; // deductions below are written on a 10-point basis
  let score = 10;
  const notes: string[] = [];

  if (!pdf.textLayerUsable) {
    score -= 6;
    notes.push("Text layer is unreadable or missing: ATS software would not parse this resume");
  } else {
    const missing = (["education", "skills"] as const).filter((h) => !pdf.headingsFound.includes(h));
    const hasWork = pdf.headingsFound.includes("experience") || pdf.headingsFound.includes("projects");
    if (missing.length) {
      score -= missing.length * 1.5;
      notes.push(`Standard heading(s) not found: ${missing.join(", ")}`);
    }
    if (!hasWork) {
      score -= 1.5;
      notes.push("No standard Experience or Projects heading found");
    }
  }
  if (pdf.metrics.iconGlyphs >= 3) {
    score -= 1.5;
    notes.push("Icon-font symbols may hide text from ATS");
  }
  if (pdf.metrics.garbledRatio > 0.01 && pdf.textLayerUsable) {
    score -= 1;
    notes.push("Some characters did not extract cleanly");
  }
  if (pdf.pageCount > 2) {
    score -= 2;
    notes.push(`${pdf.pageCount} pages is too long for a student resume`);
  } else if (pdf.pageCount === 2) {
    score -= 0.5;
    notes.push("Two pages: one page is preferred for freshers");
  }

  return {
    key: "atsReadability",
    label: "ATS readability",
    score: round1(clamp(score, 0, 10) * scale),
    max,
    notes: notes.length ? notes : ["Clean, machine-readable structure"],
  };
}

export function scoreCompleteness(resume: ParsedResume, pdf: ParsedPdf): ScoreComponent {
  const links = resume.contact.links.join(" ").toLowerCase();
  const hasGitHub = pdf.hasGitHub || /github\.com/.test(links);
  const hasLinkedIn = pdf.hasLinkedIn || /linkedin\.com|(^|\s)in\//.test(links);
  const checks: [boolean, number, string][] = [
    [!!resume.contact.email.trim(), 2, "email"],
    [!!resume.contact.phone.trim(), 1, "phone number"],
    [hasGitHub, 1.5, "GitHub link"],
    [hasLinkedIn, 1, "LinkedIn link"],
    [resume.education.length > 0, 1.5, "education"],
    [resume.skills.length > 0, 1.5, "skills section"],
    [resume.experience.length + resume.projects.length > 0, 1.5, "projects or experience"],
  ];
  const score = checks.reduce((s, [ok, pts]) => s + (ok ? pts : 0), 0);
  const absent = checks.filter(([ok]) => !ok).map(([, , label]) => label);
  return {
    key: "completeness",
    label: "Completeness",
    score: round1(score),
    max: QUALITY_MAX.completeness,
    notes: absent.length ? [`Missing: ${absent.join(", ")}`] : ["All key sections present"],
  };
}

/** 40% deterministic (metrics, action verbs, volume) + 60% Gemini's impactScore. */
export function scoreImpact(resume: ParsedResume, llmImpact: number): ScoreComponent {
  const max = QUALITY_MAX.impact;
  const bullets = bulletsOf(resume);
  if (!bullets.length) {
    return { key: "impact", label: "Impact & results", score: 0, max, notes: ["No project or experience bullets found"] };
  }
  const metrics = metricRatio(resume);
  const verbs = bullets.filter((b) => ACTION_VERB.test(b)).length / bullets.length;
  const volume = Math.min(1, bullets.length / 6);
  const deterministic = 0.6 * Math.min(1, metrics / 0.4) + 0.3 * verbs + 0.1 * volume;
  const ratio = 0.4 * deterministic + 0.6 * pct(llmImpact);
  return {
    key: "impact",
    label: "Impact & results",
    score: round1(max * ratio),
    max,
    notes: [
      `${Math.round(metrics * 100)}% of bullets contain measurable results (target ≥ 40%)`,
      `${Math.round(verbs * 100)}% of bullets start with a strong action verb`,
    ],
  };
}

export function scoreWriting(llmWriting: number): ScoreComponent {
  const max = QUALITY_MAX.writing;
  return { key: "writing", label: "Writing & presentation", score: round1(max * pct(llmWriting)), max, notes: [] };
}

export function scoreEvidenceQuality(llmEvidence: number): ScoreComponent {
  const max = QUALITY_MAX.evidenceQuality;
  return {
    key: "evidenceQuality",
    label: "Depth & quality of evidence",
    score: round1(max * pct(llmEvidence)),
    max,
    notes: [],
  };
}

/**
 * Formatting points (readability, completeness) are worth less when there is little
 * to read: a clean but empty resume must not score well. Range 0.5..1.0.
 */
export function substanceFactor(evidenceQualityScore: number): number {
  return Math.round((0.5 + 0.5 * pct(evidenceQualityScore)) * 100) / 100;
}

function applySubstance(c: ScoreComponent, factor: number): ScoreComponent {
  return {
    ...c,
    score: round1(c.score * factor),
    // Only mention the scaling when it is a real reduction, i.e. the content itself is thin.
    notes: factor < 0.75 ? [...c.notes, `Scaled ×${factor.toFixed(2)} because the resume's content is thin`] : c.notes,
  };
}

export function totalScore(breakdown: ScoreComponent[]): number {
  return clamp(Math.round(breakdown.reduce((s, c) => s + c.score, 0)), 0, 100);
}

export function assembleDocumentQuality(resume: ParsedResume, pdf: ParsedPdf, llm: LlmScores): ScoreSection {
  const factor = substanceFactor(llm.evidenceQualityScore);
  const breakdown = [
    applySubstance(scoreAtsReadability(pdf), factor),
    applySubstance(scoreCompleteness(resume, pdf), factor),
    scoreImpact(resume, llm.impactScore),
    scoreWriting(llm.writingScore),
    scoreEvidenceQuality(llm.evidenceQualityScore),
  ];
  return { score: totalScore(breakdown), breakdown };
}

/* ------------------------------------------------------------------ */
/* Part 2: Role Fit                                                     */
/* ------------------------------------------------------------------ */

export function scoreSkillsMatch(coverage: SkillCoverage): ScoreComponent {
  const max = FIT_MAX.skillsMatch;
  const core = coverage.matched.filter((m) => m.tier === "core").length;
  const coreTotal = core + coverage.missing.filter((m) => m.tier === "core").length;
  const listedOnly = coverage.matched.filter((m) => !m.demonstrated).length;
  const notes = [`${core} of ${coreTotal} core skills found`];
  if (listedOnly) notes.push(`${listedOnly} skill(s) are listed but not shown in any project or experience`);
  return { key: "skillsMatch", label: "Domain skills match", score: round1(max * coverage.weightedRatio), max, notes };
}

export function scoreDomainRelevance(llmRelevance: number): ScoreComponent {
  const max = FIT_MAX.domainRelevance;
  return {
    key: "domainRelevance",
    label: "Relevance of projects & experience",
    score: round1(max * pct(llmRelevance)),
    max,
    notes: [],
  };
}

export function assembleRoleFit(coverage: SkillCoverage, llm: LlmScores): ScoreSection {
  const breakdown = [scoreSkillsMatch(coverage), scoreDomainRelevance(llm.domainRelevanceScore)];
  return { score: totalScore(breakdown), breakdown };
}

/* ------------------------------------------------------------------ */
/* Pass/fail checklist for the UI                                       */
/* ------------------------------------------------------------------ */

export function buildChecks(resume: ParsedResume, pdf: ParsedPdf, coverage: SkillCoverage): AtsCheck[] {
  const missingCore = coverage.missing.filter((m) => m.tier === "core").map((m) => m.name);
  const links = resume.contact.links.join(" ").toLowerCase();
  const contactOk =
    !!resume.contact.email.trim() &&
    !!resume.contact.phone.trim() &&
    (pdf.hasGitHub || pdf.hasLinkedIn || /github\.com|linkedin\.com/.test(links));
  const headingsOk =
    pdf.textLayerUsable &&
    pdf.headingsFound.includes("education") &&
    pdf.headingsFound.includes("skills") &&
    (pdf.headingsFound.includes("experience") || pdf.headingsFound.includes("projects"));

  return [
    {
      id: "keywords",
      label: "Domain keywords covered",
      passed: missingCore.length === 0,
      detail: missingCore.length ? `Missing keywords: ${missingCore.slice(0, 5).join(", ")}` : undefined,
    },
    { id: "impact", label: "Measurable impact in bullets", passed: metricRatio(resume) >= 0.3 },
    { id: "contact", label: "Contact info and links are complete", passed: contactOk },
    { id: "headings", label: "Consistent formatting and section headers", passed: headingsOk },
    { id: "length", label: "Resume length within one page", passed: pdf.pageCount === 1 },
  ];
}
