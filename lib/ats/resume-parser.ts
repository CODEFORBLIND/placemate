import { createHash } from "node:crypto";
import { extractText, getDocumentProxy } from "unpdf";
import { ValidationError } from "@/services/errors";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_PAGES = 5;

export type SectionKey =
  | "summary"
  | "education"
  | "experience"
  | "projects"
  | "skills"
  | "certifications"
  | "achievements";

export type ParseWarning = { code: string; message: string };

export type ParsedPdf = {
  sha256: string;
  sizeBytes: number;
  pageCount: number;
  text: string;
  links: string[];
  headingsFound: SectionKey[];
  /** false => the text layer can't be trusted (scanned/garbled); rely on visual extraction */
  textLayerUsable: boolean;
  warnings: ParseWarning[];
  metrics: { charsPerPage: number; wordCount: number; garbledRatio: number; iconGlyphs: number };
  /** Profile links found in the text layer (URLs, link annotations or "in/handle" style) */
  hasLinkedIn: boolean;
  hasGitHub: boolean;
};

// Headings are compared in a canonical form (letters only, lower-case) so that
// "E D U C A T I O N" (letter-spaced by pdf.js), "Education & Training" and "Work:" all match.
const HEADING_PHRASES: Record<SectionKey, string[]> = {
  summary: ["summary", "professionalsummary", "profile", "professionalprofile", "personalprofile", "objective", "careerobjective", "aboutme", "about"],
  education: ["education", "educationtraining", "educationandtraining", "educationalbackground", "educationalqualification", "educationalqualifications", "academics", "academic", "academicbackground", "academicqualification", "academicqualifications", "qualification", "qualifications", "studies"],
  experience: ["experience", "workexperience", "professionalexperience", "industrialexperience", "relevantexperience", "employment", "employmenthistory", "workhistory", "careerhistory", "work", "professionalbackground", "internship", "internships", "internshipexperience", "volunteerexperience", "volunteering"],
  projects: ["project", "projects", "academicprojects", "personalprojects", "keyprojects", "selectedprojects", "technicalprojects"],
  skills: ["skills", "technicalskills", "coreskills", "keyskills", "computerskills", "itskills", "competencies", "corecompetencies", "skillstools", "skillsandtools", "toolsandtechnologies", "technologies", "techstack", "technicalstack", "technicalproficiency", "technicalproficiencies"],
  certifications: ["certification", "certifications", "certificates", "licenses", "licensesandcertifications", "licensescertifications", "courses"],
  achievements: ["achievement", "achievements", "awards", "awardsandhonors", "awardsandhonours", "awardshonors", "accomplishments", "honorsandawards"],
};

const canonical = (line: string) => line.toLowerCase().replace(/[^a-z]/g, "");

// Two-column PDFs often merge a heading into the same text line as neighbouring content,
// so the line-anchored test misses it. ALL-CAPS headings are matched anywhere as a fallback.
const CAPS_HEADINGS: Record<SectionKey, RegExp> = {
  summary: /\b(?:PROFESSIONAL SUMMARY|SUMMARY|PROFILE|OBJECTIVE|CAREER OBJECTIVE|ABOUT ME)\b/,
  education: /\b(?:EDUCATION|ACADEMIC BACKGROUND|ACADEMICS|QUALIFICATIONS|STUDIES)\b/,
  experience: /\b(?:WORK EXPERIENCE|PROFESSIONAL EXPERIENCE|EXPERIENCE|WORK HISTORY|EMPLOYMENT HISTORY|EMPLOYMENT|INTERNSHIPS?)\b/,
  projects: /\b(?:PROJECTS?|ACADEMIC PROJECTS|PERSONAL PROJECTS)\b/,
  skills: /\b(?:TECHNICAL SKILLS|SKILLS|CORE COMPETENCIES|COMPETENCIES|TECH STACK|TECHNOLOGIES)\b/,
  certifications: /\b(?:CERTIFICATIONS?|LICENSES?|COURSES)\b/,
  achievements: /\b(?:ACHIEVEMENTS?|AWARDS?|ACCOMPLISHMENTS)\b/,
};

export function assertPdfBytes(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) throw new ValidationError("The resume file is empty");
  if (bytes.byteLength > MAX_RESUME_BYTES)
    throw new ValidationError(`Resume must be smaller than ${MAX_RESUME_BYTES / 1024 / 1024} MB`);
  // "%PDF-" magic bytes (may be preceded by a few junk bytes in the wild)
  const head = Buffer.from(bytes.subarray(0, 1024)).toString("latin1");
  if (!head.includes("%PDF-")) throw new ValidationError("Only PDF resumes are supported");
}

function mapPdfError(error: unknown): ValidationError {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";
  if (name === "PasswordException" || /password/i.test(message))
    return new ValidationError("Password-protected PDFs are not supported. Please remove the password.");
  if (name === "InvalidPDFException")
    return new ValidationError("This file is not a valid PDF. Please re-export it and try again.");
  return new ValidationError("We couldn't read this PDF. Please re-export it and try again.");
}

function detectHeadings(text: string): SectionKey[] {
  const found = new Set<SectionKey>();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.length > 60) continue; // letter-spaced headings are ~2x longer
    const key = canonical(line);
    if (!key) continue;
    for (const [section, phrases] of Object.entries(HEADING_PHRASES) as [SectionKey, string[]][]) {
      if (phrases.includes(key)) found.add(section);
    }
  }
  for (const [key, re] of Object.entries(CAPS_HEADINGS) as [SectionKey, RegExp][]) {
    if (re.test(text)) found.add(key);
  }
  return [...found];
}

const LINKEDIN_RE = /linkedin\.com\/in\/|(?<![A-Za-z0-9\/.])in\/[A-Za-z0-9_%-]{3,}/i;
const GITHUB_RE = /github\.com\/[A-Za-z0-9_-]+/i;

export async function parseResumePdf(input: Uint8Array): Promise<ParsedPdf> {
  assertPdfBytes(input);
  const sha256 = createHash("sha256").update(input).digest("hex");

  // pdf.js may detach the buffer it is given: always hand it a copy.
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(new Uint8Array(input));
  } catch (error) {
    throw mapPdfError(error);
  }

  const pageCount = pdf.numPages;
  if (pageCount > MAX_RESUME_PAGES)
    throw new ValidationError(`Resume has ${pageCount} pages; the maximum is ${MAX_RESUME_PAGES}`);

  let pages: string[];
  try {
    const result = await extractText(pdf, { mergePages: false });
    pages = result.text;
  } catch (error) {
    throw mapPdfError(error);
  }

  // Hyperlink annotations carry URLs that never appear in the visible text.
  const links = new Set<string>();
  try {
    for (let i = 1; i <= pageCount; i++) {
      const page = await pdf.getPage(i);
      for (const a of await page.getAnnotations()) {
        if (a?.subtype === "Link" && typeof a.url === "string") links.add(a.url);
      }
    }
  } catch {
    /* link extraction is best-effort */
  }

  const text = pages.join("\n\n").replace(/\u0000/g, "").trim();
  const compact = text.replace(/\s/g, "");
  const charCount = compact.length;
  const charsPerPage = pageCount ? charCount / pageCount : 0;
  const wordCount = text ? text.split(/\s+/).length : 0;
  const garbled = (text.match(/[\uFFFD\u0001-\u0008\u000B\u000C\u000E-\u001F]/g) ?? []).length;
  const garbledRatio = charCount ? garbled / charCount : 0;
  const iconGlyphs = (text.match(/[\uE000-\uF8FF]/g) ?? []).length; // icon fonts (FontAwesome etc.)

  const warnings: ParseWarning[] = [];
  const scanned = charsPerPage < 150;
  const garbledText = garbledRatio > 0.05;

  if (scanned)
    warnings.push({
      code: "SCANNED_OR_IMAGE_ONLY",
      message: "Little or no selectable text found. ATS software cannot read image-based resumes.",
    });
  if (garbledText)
    warnings.push({
      code: "GARBLED_TEXT",
      message: "The text layer contains many unreadable characters (font encoding problem).",
    });
  if (iconGlyphs >= 3)
    warnings.push({
      code: "ICON_FONT_GLYPHS",
      message: "Icon-font symbols detected; skills or contact details shown as icons may be unreadable to ATS.",
    });

  return {
    sha256,
    sizeBytes: input.byteLength,
    pageCount,
    text,
    links: [...links],
    headingsFound: detectHeadings(text),
    hasLinkedIn: LINKEDIN_RE.test(text) || [...links].some((l) => /linkedin\.com/i.test(l)),
    hasGitHub: GITHUB_RE.test(text) || [...links].some((l) => /github\.com/i.test(l)),
    textLayerUsable: !scanned && !garbledText,
    warnings,
    metrics: { charsPerPage: Math.round(charsPerPage), wordCount, garbledRatio, iconGlyphs },
  };
}
