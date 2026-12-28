/**
 * Idempotent demo seed script for PlaceMate.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/seed.ts
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
 * If GEMINI_API_KEY is also set, it backfills pgvector embeddings for jobs & students.
 */
import { hashPassword } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { backfillMissingEmbeddings } from "@/services/matcher.service";
import type { Database } from "@/types/database";

const DEMO_PASSWORD = "password123";

type Course = Database["public"]["Enums"]["course"];
type ProfileStatus = Database["public"]["Enums"]["profile_status"];
type PcRole = Database["public"]["Enums"]["pc_role"];

async function upsertUser(email: string, passwordHash: string): Promise<number> {
  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existing) return existing.id;

  const { data, error } = await db
    .from("users")
    .insert({
      email,
      password_hash: passwordHash,
      is_active: true,
      email_verified_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(`Failed to seed user ${email}: ${error.message}`);
  return data.id;
}

async function upsertStudent(input: {
  email: string;
  passwordHash: string;
  fullName: string;
  rollNo: string;
  contactNo: string;
  courseName: Course;
  enrollmentYear: number;
  graduationYear: number;
  cgpa: number;
  backlogs: number;
  activeBacklogs: number;
  preferredRoles: string[];
  profileStatus: ProfileStatus;
  pcRole: PcRole | null;
}): Promise<number> {
  const db = getSupabaseAdmin();
  const userId = await upsertUser(input.email, input.passwordHash);

  const { data: existing } = await db
    .from("students")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) return existing.id;

  const { data, error } = await db
    .from("students")
    .insert({
      user_id: userId,
      full_name: input.fullName,
      roll_no: input.rollNo,
      contact_no: input.contactNo,
      course_name: input.courseName,
      enrollment_year: input.enrollmentYear,
      graduation_year: input.graduationYear,
      cgpa: input.cgpa,
      backlogs: input.backlogs,
      active_backlogs: input.activeBacklogs,
      preferred_roles: input.preferredRoles,
      profile_status: input.profileStatus,
      pc_role: input.pcRole,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to seed student ${input.rollNo}: ${error.message}`);
  }
  return data.id;
}

async function upsertCompany(input: {
  name: string;
  location: string;
  industry: string;
  website: string;
  contactEmail: string;
  description: string;
}): Promise<number> {
  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("companies")
    .select("id")
    .eq("name", input.name)
    .maybeSingle();

  if (existing) return existing.id;

  const { data, error } = await db
    .from("companies")
    .insert({
      name: input.name,
      location: input.location,
      industry: input.industry,
      website: input.website,
      contact_email: input.contactEmail,
      description: input.description,
      is_hiring: true,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to seed company ${input.name}: ${error.message}`);
  }
  return data.id;
}

async function upsertJob(input: {
  companyId: number;
  title: string;
  description: string;
  jobType: Database["public"]["Enums"]["job_type"];
  employmentType: Database["public"]["Enums"]["employment_type"];
  ctc: string;
  location: string;
  preferredCourses: Course[];
  minCgpa: number;
  maxBacklogs: number;
  deadlineDaysFromNow: number;
}): Promise<number> {
  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("jobs")
    .select("id")
    .eq("company_id", input.companyId)
    .eq("title", input.title)
    .maybeSingle();

  if (existing) return existing.id;

  const deadline = new Date(
    Date.now() + input.deadlineDaysFromNow * 24 * 60 * 60 * 1000,
  )
    .toISOString()
    .split("T")[0];

  const { data, error } = await db
    .from("jobs")
    .insert({
      company_id: input.companyId,
      title: input.title,
      description: input.description,
      job_type: input.jobType,
      employment_type: input.employmentType,
      ctc: input.ctc,
      location: input.location,
      preferred_courses: input.preferredCourses,
      min_cgpa: input.minCgpa,
      max_backlogs: input.maxBacklogs,
      application_deadline: deadline,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to seed job ${input.title}: ${error.message}`);
  }
  return data.id;
}

async function main() {
  console.log("Seeding PlaceMate demo data...");
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const db = getSupabaseAdmin();

  // 1. Seed TPO Admin (COORDINATOR) + PC Member (MEMBER) + 4 Demo Students
  await upsertStudent({
    email: "tpo@unipune.ac.in",
    passwordHash,
    fullName: "Dr. Meera Kulkarni",
    rollNo: "TPO-001",
    contactNo: "+91 98765 00000",
    courseName: "MCA",
    enrollmentYear: 2020,
    graduationYear: 2026,
    cgpa: 9.5,
    backlogs: 0,
    activeBacklogs: 0,
    preferredRoles: ["Placement Oversight"],
    profileStatus: "APPROVED",
    pcRole: "COORDINATOR",
  });

  await upsertStudent({
    email: "pc@unipune.ac.in",
    passwordHash,
    fullName: "Nikhil Thorat",
    rollNo: "25112001",
    contactNo: "+91 98765 00001",
    courseName: "MCA",
    enrollmentYear: 2024,
    graduationYear: 2026,
    cgpa: 8.9,
    backlogs: 0,
    activeBacklogs: 0,
    preferredRoles: ["Full Stack Developer", "Backend Engineer"],
    profileStatus: "APPROVED",
    pcRole: "MEMBER",
  });

  const aaravId = await upsertStudent({
    email: "aarav@unipune.ac.in",
    passwordHash,
    fullName: "Aarav Sharma",
    rollNo: "25112012",
    contactNo: "+91 98765 00012",
    courseName: "MCA",
    enrollmentYear: 2024,
    graduationYear: 2026,
    cgpa: 8.7,
    backlogs: 0,
    activeBacklogs: 0,
    preferredRoles: ["Frontend Engineer", "Full Stack Developer"],
    profileStatus: "APPROVED",
    pcRole: null,
  });

  const diyaId = await upsertStudent({
    email: "diya@unipune.ac.in",
    passwordHash,
    fullName: "Diya Patel",
    rollNo: "25112024",
    contactNo: "+91 98765 00024",
    courseName: "MSC",
    enrollmentYear: 2024,
    graduationYear: 2026,
    cgpa: 8.2,
    backlogs: 0,
    activeBacklogs: 0,
    preferredRoles: ["Machine Learning Engineer", "Data Scientist"],
    profileStatus: "APPROVED",
    pcRole: null,
  });

  await upsertStudent({
    email: "kabir@unipune.ac.in",
    passwordHash,
    fullName: "Kabir Nair",
    rollNo: "25112035",
    contactNo: "+91 98765 00035",
    courseName: "MCA",
    enrollmentYear: 2024,
    graduationYear: 2026,
    cgpa: 7.4,
    backlogs: 1,
    activeBacklogs: 0,
    preferredRoles: ["Backend Developer", "DevOps Engineer"],
    profileStatus: "PENDING_APPROVAL",
    pcRole: null,
  });

  await upsertStudent({
    email: "saanvi@unipune.ac.in",
    passwordHash,
    fullName: "Saanvi Reddy",
    rollNo: "25112041",
    contactNo: "+91 98765 00041",
    courseName: "MSC",
    enrollmentYear: 2024,
    graduationYear: 2026,
    cgpa: 7.9,
    backlogs: 0,
    activeBacklogs: 0,
    preferredRoles: ["Data Analyst", "Python Developer"],
    profileStatus: "PENDING_APPROVAL",
    pcRole: null,
  });

  // 2. Seed Companies
  const vercelId = await upsertCompany({
    name: "Vercel Labs",
    location: "Pune / Remote",
    industry: "Cloud & Developer Tools",
    website: "https://vercel.com",
    contactEmail: "campus@vercel-demo.example",
    description: "Frontend cloud platform powering modern Next.js applications.",
  });

  const nimbusId = await upsertCompany({
    name: "Nimbus AI",
    location: "Bengaluru",
    industry: "Artificial Intelligence",
    website: "https://nimbus-ai.example",
    contactEmail: "hiring@nimbus-ai.example",
    description: "Applied machine learning and LLM infrastructure company.",
  });

  const corewaveId = await upsertCompany({
    name: "Corewave Systems",
    location: "Pune",
    industry: "FinTech & Distributed Systems",
    website: "https://corewave.example",
    contactEmail: "careers@corewave.example",
    description: "High-throughput payment APIs and backend infrastructure.",
  });

  const quantelId = await upsertCompany({
    name: "Quantel Analytics",
    location: "Pune",
    industry: "Data & Analytics",
    website: "https://quantel.example",
    contactEmail: "talent@quantel.example",
    description: "Enterprise analytics, BI pipelines, and forecasting platforms.",
  });

  // 3. Seed Active Jobs
  const frontendJobId = await upsertJob({
    companyId: vercelId,
    title: "Frontend Software Engineer",
    description:
      "Build responsive web applications using React, Next.js, TypeScript, and Tailwind CSS. Collaborate with designers and backend engineers to ship accessible, high-performance UI components and REST integrations.",
    jobType: "REMOTE",
    employmentType: "FULL_TIME",
    ctc: "14.0 LPA",
    location: "Remote",
    preferredCourses: ["MCA", "MSC"],
    minCgpa: 7.0,
    maxBacklogs: 0,
    deadlineDaysFromNow: 12,
  });

  const mlJobId = await upsertJob({
    companyId: nimbusId,
    title: "Machine Learning Engineer",
    description:
      "Design, train, and evaluate Python ML models using PyTorch, scikit-learn, NLP transformers, and vector databases. Build production inference APIs and evaluation pipelines.",
    jobType: "HYBRID",
    employmentType: "FULL_TIME",
    ctc: "18.5 LPA",
    location: "Bengaluru",
    preferredCourses: ["MSC", "MCA"],
    minCgpa: 7.5,
    maxBacklogs: 0,
    deadlineDaysFromNow: 18,
  });

  const backendJobId = await upsertJob({
    companyId: corewaveId,
    title: "Backend Developer (Node.js / PostgreSQL)",
    description:
      "Develop scalable microservices and REST APIs in TypeScript/Node.js and PostgreSQL. Focus on database schema design, authentication, Docker containers, and API reliability.",
    jobType: "ONSITE",
    employmentType: "FULL_TIME",
    ctc: "12.0 LPA",
    location: "Pune",
    preferredCourses: ["MCA", "MSC"],
    minCgpa: 6.5,
    maxBacklogs: 1,
    deadlineDaysFromNow: 9,
  });

  await upsertJob({
    companyId: quantelId,
    title: "Data Science & Analytics Intern",
    description:
      "Analyze structured datasets with Python, SQL, Pandas, and PowerBI/Tableau. Build dashboards, clean ETL pipelines, and support statistical modeling for client teams.",
    jobType: "HYBRID",
    employmentType: "INTERNSHIP",
    ctc: "35,000 / month",
    location: "Pune",
    preferredCourses: ["MSC", "MCA"],
    minCgpa: 6.5,
    maxBacklogs: 0,
    deadlineDaysFromNow: 15,
  });

  // 4. Seed Sample Applications + Offers
  const ensureApp = async (
    studentId: number,
    jobId: number,
    status: Database["public"]["Enums"]["application_status"],
  ): Promise<number> => {
    const { data: existing } = await db
      .from("applications")
      .select("id")
      .eq("student_id", studentId)
      .eq("job_id", jobId)
      .maybeSingle();
    if (existing) return existing.id;

    const { data, error } = await db
      .from("applications")
      .insert({
        student_id: studentId,
        job_id: jobId,
        status,
        applied_on: new Date().toISOString().split("T")[0],
      })
      .select("id")
      .single();
    if (error) throw new Error(`Failed to seed application: ${error.message}`);
    return data.id;
  };

  const aaravAppId = await ensureApp(aaravId, frontendJobId, "OFFERED");
  await ensureApp(aaravId, backendJobId, "SHORTLISTED");
  const diyaAppId = await ensureApp(diyaId, mlJobId, "INTERVIEWING");
  await ensureApp(diyaId, frontendJobId, "APPLIED");

  // Seed one accepted offer for Aarav & one pending offer for Diya if none exist
  const { data: existingAaravOffer } = await db
    .from("offers")
    .select("id")
    .eq("application_id", aaravAppId)
    .maybeSingle();

  if (!existingAaravOffer) {
    await db.from("offers").insert({
      application_id: aaravAppId,
      role_offered: "Frontend Software Engineer",
      stipend: 116000,
      is_ppo: true,
      joining_date: "2027-07-01",
      status: "ACCEPTED",
    });
  }

  const { data: existingDiyaOffer } = await db
    .from("offers")
    .select("id")
    .eq("application_id", diyaAppId)
    .maybeSingle();

  if (!existingDiyaOffer) {
    await db.from("offers").insert({
      application_id: diyaAppId,
      role_offered: "ML Engineer Intern",
      stipend: 45000,
      is_ppo: true,
      internship_duration: 6,
      joining_date: "2027-01-15",
      status: "PENDING",
    });
  }

  // 5. Optionally backfill pgvector embeddings if GEMINI_API_KEY is configured
  const embedSummary = await backfillMissingEmbeddings();
  console.log("Embeddings backfilled:", embedSummary);

  console.log("\nSeed complete! Demo accounts (password: password123):");
  console.log("  Admin (TPO)    : tpo@unipune.ac.in");
  console.log("  PC Member      : pc@unipune.ac.in");
  console.log("  Student (Placed): aarav@unipune.ac.in");
  console.log("  Student (Active): diya@unipune.ac.in");
  console.log("  Student (Pending): kabir@unipune.ac.in");
  console.log("  Student (Pending): saanvi@unipune.ac.in");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
