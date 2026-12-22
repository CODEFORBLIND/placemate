/**
 * Local evaluation harness for the ATS agent (no DB, no route needed).
 *
 *   npx tsx --env-file=.env.local scripts/ats-eval.ts
 *   RUNS=3 npx tsx --env-file=.env.local scripts/ats-eval.ts     # check score stability
 *
 * Input : .local/resumes/*.pdf   (+ optional .local/resumes/labels.json)
 * Output: .local/reports/<name>.json (contact details redacted) + a summary table
 */
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseResumePdf } from "@/lib/ats/resume-parser";
import { analyzeResume, type AtsAnalysis } from "@/services/ats.service";

const IN_DIR = ".local/resumes";
const OUT_DIR = ".local/reports";
const RUNS = Math.max(1, Number(process.env.RUNS ?? 1));

// Optional: { "asha.pdf": { "roles": ["Frontend Developer"], "domain": "frontend", "myScore": 72 } }
type Label = { roles?: string[]; domain?: string; myScore?: number };

async function loadLabels(): Promise<Record<string, Label>> {
  try {
    return JSON.parse(await readFile(path.join(IN_DIR, "labels.json"), "utf8"));
  } catch {
    return {};
  }
}

function redact(a: AtsAnalysis): AtsAnalysis {
  const safe: AtsAnalysis = {
    ...a,
    resume: {
      ...a.resume,
      contact: {
        fullName: "[redacted]",
        email: "[redacted]",
        phone: "[redacted]",
        location: "",
        links: a.resume.contact.links.map((l) => l.replace(/(github\.com|linkedin\.com\/in)\/[^/\s]+/i, "$1/[user]")),
      },
    },
  };
  // Names can also appear inside generated text (summary, strengths): scrub every name part.
  let json = JSON.stringify(safe);
  for (const part of a.resume.contact.fullName.split(/\s+/).filter((p) => p.length >= 3)) {
    json = json.split(part).join("[candidate]");
  }
  return JSON.parse(json);
}

async function main() {
  const files = (await readdir(IN_DIR)).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
  if (!files.length) throw new Error(`No PDFs found in ${IN_DIR}`);
  await mkdir(OUT_DIR, { recursive: true });
  const labels = await loadLabels();
  const rows: Record<string, unknown>[] = [];

  for (const file of files) {
    const label = labels[file] ?? {};
    const bytes = new Uint8Array(await readFile(path.join(IN_DIR, file)));

    // Debug dump of what the PDF text layer really contains (check headings / column merging here).
    // Contains personal data: stays inside the gitignored .local/ folder.
    try {
      const parsed = await parseResumePdf(bytes);
      await writeFile(
        path.join(OUT_DIR, file.replace(/\.pdf$/i, ".textlayer.txt")),
        `# headings found: ${parsed.headingsFound.join(", ") || "none"}\n# metrics: ${JSON.stringify(parsed.metrics)}\n# linkedin: ${parsed.hasLinkedIn}, github: ${parsed.hasGitHub}\n\n${parsed.text}`,
      );
    } catch {
      /* the analysis below reports the real error */
    }
    const scores: number[] = [];
    const fits: number[] = [];
    let last: AtsAnalysis | null = null;
    const started = Date.now();

    try {
      for (let i = 0; i < RUNS; i++) {
        last = await analyzeResume(bytes, { domainOverride: label.domain, preferredRoles: label.roles });
        scores.push(last.atsScore);
        fits.push(last.roleFit.score);
      }
    } catch (error) {
      console.error(`✘ ${file}:`, error instanceof Error ? error.message : error);
      rows.push({ file, error: error instanceof Error ? error.message : String(error) });
      continue;
    }

    const a = last!;
    await writeFile(path.join(OUT_DIR, file.replace(/\.pdf$/i, ".json")), JSON.stringify(redact(a), null, 2));
    const part = (list: AtsAnalysis["documentQuality"]["breakdown"]) =>
      list.map((b) => `${b.key.slice(0, 5)} ${b.score}/${b.max}`).join(" | ");
    rows.push({
      file,
      quality: scores.length > 1 ? `${Math.min(...scores)}–${Math.max(...scores)}` : a.atsScore,
      fit: `${fits.length > 1 ? `${Math.min(...fits)}–${Math.max(...fits)}` : a.roleFit.score}${a.roleFit.provisional ? " (provisional)" : ""}`,
      myScore: label.myScore ?? "",
      domain: `${a.domain.id} (${a.domain.source}, ${a.domain.confidence})`,
      qualityParts: part(a.documentQuality.breakdown),
      fitParts: part(a.roleFit.breakdown),
      skills: a.resume.skills.length,
      projects: a.resume.projects.length,
      jobs: a.resume.experience.length,
      missingCore: a.skills.missing.filter((m) => m.tier === "core").map((m) => m.name).slice(0, 4).join(", "),
      warnings: a.source.warnings.map((w) => w.code).join(",") || "-",
      sugg: `${a.documentSuggestions.length} doc / ${a.skillSuggestions.length} skill`,
      tokens: `${a.meta.usage.promptTokens}+${a.meta.usage.outputTokens} (total ${a.meta.usage.totalTokens})`,
      calls: a.meta.usage.calls,
      sec: Math.round((Date.now() - started) / 1000),
    });
    console.log(`✔ ${file}`);
  }

  console.table(rows);
  console.log(`\nFull reports: ${OUT_DIR}/ (contact details redacted)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
