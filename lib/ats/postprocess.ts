import type {
  DocumentSuggestion,
  LlmAnalysis,
  SkillCoverage,
  SkillSuggestion,
} from "@/schemas/ats.schema";

const RANK = { high: 0, medium: 1, low: 2 } as const;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Letter-spaced headings ("E D U C A T I O N") sometimes leak into unmappedText. */
export function cleanUnmappedText(text: string): string {
  return text.replace(/(?:\b[A-Za-z]\s){3,}[A-Za-z]\b/g, " ").replace(/\s+/g, " ").trim();
}

/** "Graduated: 2016" is a date, not a grade. */
export function cleanGrade(grade: string): string {
  const g = grade.trim();
  return /graduat|class of|expected/i.test(g) && !/cgpa|gpa|%|\d\.\d/i.test(g) ? "" : g;
}

/** Drops strengths whose evidence is just a fragment of (or identical to) another strength's evidence. */
export function dedupeStrengths<T extends { evidence: string }>(items: T[]): T[] {
  return items.filter((s, i) => {
    const e = norm(s.evidence);
    return !items.some((o, j) => {
      if (j === i) return false;
      const other = norm(o.evidence);
      return (other.length > e.length && other.includes(e)) || (other === e && j < i);
    });
  });
}

/** Model advice must stand alone: it is shown under a skill name, away from the other suggestions. */
export function isSelfContained(action: string): boolean {
  const a = action.trim();
  return (
    a.length >= 20 &&
    !/\b(these|those|above|previous(?:ly)?|aforementioned|same)\b/i.test(a) &&
    !/^\s*(otherwise|if you(?:'ve| have))/i.test(a)
  );
}

/** "Frontend framework (React / Angular / Vue)" -> { label: "Frontend framework", options: "React, Angular, Vue" } */
function splitGroup(name: string): { label: string; options?: string } {
  const m = name.match(/^(.*?)\s*\((.+)\)$/);
  return m ? { label: m[1].trim(), options: m[2].split("/").map((s) => s.trim()).join(", ") } : { label: name };
}

/**
 * Skill gaps come from the deterministic matcher, so they can never contradict the score.
 * The model's `skillAdvice` is used only as wording for skills that really are missing.
 */
export function buildSkillSuggestions(
  coverage: SkillCoverage,
  advice: LlmAnalysis["skillAdvice"],
  max = 6,
): SkillSuggestion[] {
  const byName = new Map<string, string>(advice.map((a): [string, string] => [norm(a.skill), a.action.trim()]));
  const ordered = [
    ...coverage.missing.filter((m) => m.tier === "core"),
    ...coverage.missing.filter((m) => m.tier === "supporting"),
  ].slice(0, max);

  return ordered.map((m, i): SkillSuggestion => {
    const { label, options } = splitGroup(m.name);
    const modelAdvice = byName.get(norm(m.name));
    return {
      skill: m.name,
      tier: m.tier,
      priority: m.tier === "core" ? (i < 4 ? "high" : "medium") : "low",
      addIfKnown: options
        ? `Name the ${label.toLowerCase()} you have used (e.g. ${options}) in your Skills section and in a project or experience bullet.`
        : `Add "${m.name}" to your Skills section and mention it in a project or experience bullet.`,
      learnIfNot:
        modelAdvice && isSelfContained(modelAdvice)
          ? modelAdvice
          : options
            ? `Build a small project using any one of ${options}; then add it to your resume with one measurable result.`
            : `Build a small project or feature that uses ${m.name}, then add it to your resume with one measurable result.`,
    };
  });
}

export function buildDocumentSuggestions(items: LlmAnalysis["suggestions"], max = 8): DocumentSuggestion[] {
  return items
    .map((s) => ({ ...s, action: s.action.trim() }))
    .filter((s) => s.action)
    .map((s, i) => ({ s, i }))
    .sort((a, b) => RANK[a.s.priority] - RANK[b.s.priority] || a.i - b.i)
    .map(({ s }) => s)
    .slice(0, max);
}
