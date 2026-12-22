import { z } from "zod";
import raw from "./domains.json";

const skillSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
  matchName: z.boolean().default(true),
});

const domainSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  description: z.string().min(1),
  roleKeywords: z.array(z.string().min(1)).min(1),
  coreSkills: z.array(skillSchema).min(1),
  supportingSkills: z.array(skillSchema).default([]),
});

export type DomainSkill = z.infer<typeof skillSchema>;
export type Domain = z.infer<typeof domainSchema>;

export const DOMAINS: Domain[] = z.array(domainSchema).min(1).parse(raw);

if (new Set(DOMAINS.map((d) => d.id)).size !== DOMAINS.length) {
  throw new Error("domains.json contains duplicate domain ids");
}

export const DOMAIN_IDS = DOMAINS.map((d) => d.id) as [string, ...string[]];

const slug = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim()} `;

export function getDomain(idOrLabel: string): Domain | undefined {
  const key = slug(idOrLabel);
  return DOMAINS.find((d) => d.id === key || slug(d.label) === key);
}


export function matchDomainFromRoles(roles: string[]): Domain | null {
  for (const role of roles) {
    const text = words(role);
    let best: { domain: Domain; len: number } | null = null;
    for (const domain of DOMAINS) {
      for (const keyword of domain.roleKeywords) {
        const k = words(keyword);
        if (text.includes(k) && (!best || k.length > best.len)) {
          best = { domain, len: k.length };
        }
      }
    }
    if (best) return best.domain;
  }
  return null;
}