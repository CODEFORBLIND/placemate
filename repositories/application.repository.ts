import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database } from "@/types/database";
import { toRange } from "./util";

export type Application = Database["public"]["Tables"]["applications"]["Row"];
export type ApplicationInsert =
  Database["public"]["Tables"]["applications"]["Insert"];
export type ApplicationUpdate =
  Database["public"]["Tables"]["applications"]["Update"];

export type ApplicationWithDetails = Application & {
  student: {
    id: number;
    full_name: string;
    roll_no: string;
    course_name: Database["public"]["Enums"]["course"];
    cgpa: number | null;
    resume_storage_path: string | null;
  } | null;
  job: {
    id: number;
    title: string;
    job_type: Database["public"]["Enums"]["job_type"];
    employment_type: Database["public"]["Enums"]["employment_type"];
    ctc: string | null;
    location: string | null;
    company: {
      id: number;
      name: string;
    } | null;
  } | null;
};

export type ApplicationFilters = {
  studentId?: number;
  jobId?: number;
  status?: Database["public"]["Enums"]["application_status"];
};

const DETAILS_SELECT = `
  *,
  students (
    id,
    full_name,
    roll_no,
    course_name,
    cgpa,
    resume_storage_path
  ),
  jobs (
    id,
    title,
    job_type,
    employment_type,
    ctc,
    location,
    companies (
      id,
      name
    )
  )
`;

function formatDetails(raw: Record<string, unknown>): ApplicationWithDetails {
  const { students, jobs, ...application } = raw as Application & {
    students: ApplicationWithDetails["student"];
    jobs:
      | (Omit<NonNullable<ApplicationWithDetails["job"]>, "company"> & {
          companies: { id: number; name: string } | null;
        })
      | null;
  };

  return {
    ...application,
    student: students ?? null,
    job: jobs
      ? {
          id: jobs.id,
          title: jobs.title,
          job_type: jobs.job_type,
          employment_type: jobs.employment_type,
          ctc: jobs.ctc,
          location: jobs.location,
          company: jobs.companies ?? null,
        }
      : null,
  };
}

export async function findById(id: number): Promise<Application | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch application: ${error.message}`);
  return data;
}

export async function findByIdWithDetails(
  id: number,
): Promise<ApplicationWithDetails | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .select(DETAILS_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch application: ${error.message}`);
  if (!data) return null;
  return formatDetails(data as unknown as Record<string, unknown>);
}

export async function findByStudentAndJob(
  studentId: number,
  jobId: number,
): Promise<Application | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .select("*")
    .eq("student_id", studentId)
    .eq("job_id", jobId)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch application: ${error.message}`);
  return data;
}

export async function findMany(
  filters: ApplicationFilters = {},
  page = 1,
  limit = 20,
): Promise<ApplicationWithDetails[]> {
  let query = getSupabaseAdmin()
    .from("applications")
    .select(DETAILS_SELECT);

  if (filters.studentId !== undefined) {
    query = query.eq("student_id", filters.studentId);
  }
  if (filters.jobId !== undefined) {
    query = query.eq("job_id", filters.jobId);
  }
  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { from, to } = toRange(page, limit);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch applications: ${error.message}`);
  return (data ?? []).map((row) =>
    formatDetails(row as unknown as Record<string, unknown>),
  );
}

export async function findByStudentId(
  studentId: number,
  page = 1,
  limit = 20,
): Promise<ApplicationWithDetails[]> {
  return findMany({ studentId }, page, limit);
}

export async function findByJobId(
  jobId: number,
  page = 1,
  limit = 20,
): Promise<ApplicationWithDetails[]> {
  return findMany({ jobId }, page, limit);
}

export async function create(
  application: ApplicationInsert,
): Promise<Application> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .insert(application)
    .select()
    .single();

  if (error) throw new Error(`Failed to create application: ${error.message}`);
  return data;
}

export async function update(
  id: number,
  application: ApplicationUpdate,
): Promise<Application> {
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .update({ ...application, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`Failed to update application: ${error.message}`);
  return data;
}

export async function remove(id: number): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("applications")
    .delete()
    .eq("id", id);

  if (error) throw new Error(`Failed to delete application: ${error.message}`);
}
