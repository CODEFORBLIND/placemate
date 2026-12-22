import type { Domain, DomainSkill } from "./domains";
import type { ParsedResume, SkillCoverage, SkillTier } from "@/schemas/ats.schema";

const LISTED_ONLY_CREDIT = 0.7; // skill named in the skills list but never used in a project/job
const TIER_WEIGHT: Record<SkillTier, number> = { core: 2, supporting: 1 };

export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ");
}

const regexCache = new Map<string, RegExp>();

// Token-aware match: "java" must not match "javascript", "c#"/"c++"/".net" work.
function termRegex(term: string): RegExp {
  let re = regexCache.get(term);
  if (!re) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
    re = new RegExp(`(?<![a-z0-9+#.])${escaped}(?![a-z0-9+#])`);
    regexCache.set(term, re);
  }
  return re;
}

export function skillTerms(skill: DomainSkill): string[] {
  const all: string[] = skill.matchName ? [skill.name, ...skill.aliases] : skill.aliases;
  return [...new Set(all.map((t: string) => normalizeForMatch(t).trim()).filter(Boolean))];
}

export function evaluateSkillCoverage(domain: Domain, resume: ParsedResume): SkillCoverage {
  const listedText = normalizeForMatch([...resume.skills, resume.unmappedText].join(" \n "));
  const contextText = normalizeForMatch(
    [
      resume.summary,
      ...resume.experience.flatMap((e) => [e.role, ...e.bullets]),
      ...resume.projects.flatMap((p) => [p.name, ...p.technologies, ...p.bullets]),
      ...resume.certifications,
      ...resume.achievements,
    ].join(" \n "),
  );

  const matched: SkillCoverage["matched"] = [];
  const missing: SkillCoverage["missing"] = [];
  let earned = 0;
  let total = 0;
  let coreMatched = 0;

  const tiers: [SkillTier, DomainSkill[]][] = [
    ["core", domain.coreSkills],
    ["supporting", domain.supportingSkills],
  ];

  for (const [tier, skills] of tiers) {
    for (const skill of skills) {
      const terms = skillTerms(skill);
      const demonstrated = terms.some((t) => termRegex(t).test(contextText));
      const listed = demonstrated || terms.some((t) => termRegex(t).test(listedText));
      total += TIER_WEIGHT[tier];
      if (listed) {
        earned += TIER_WEIGHT[tier] * (demonstrated ? 1 : LISTED_ONLY_CREDIT);
        matched.push({ name: skill.name, tier, demonstrated });
        if (tier === "core") coreMatched++;
      } else {
        missing.push({ name: skill.name, tier });
      }
    }
  }

  return {
    matched,
    missing,
    weightedRatio: total ? earned / total : 0,
    coreCoveragePercent: domain.coreSkills.length
      ? Math.round((coreMatched / domain.coreSkills.length) * 100)
      : 0,
  };
}
