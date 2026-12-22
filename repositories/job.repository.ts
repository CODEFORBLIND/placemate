import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database } from "@/types/database";
import { toRange } from "./util";

export type Job = Database["public"]["Tables"]["jobs"]["Row"];
export type JobInsert = Database["public"]["Tables"]["jobs"]["Insert"];
export type JobUpdate = Database["public"]["Tables"]["jobs"]["Update"];

export type CompanySummary = {
  id: number;
  name: string;
  location: string | null;
  industry: string | null;
  website: string | null;
};

export type JobWithCompany = Job & {
  company: CompanySummary | null;
};

export type JobFilters = {
  companyId?: number;
  location?: string;
  jobType?: Database["public"]["Enums"]["job_type"];
  employmentType?: Database["public"]["Enums"]["employment_type"];
  isActive?: boolean;
  course?: Database["public"]["Enums"]["course"];
  search?: string;
};

export type VectorMatchRow = {
  id: number;
  similarity: number;
};

function attachCompany(
  row: Job & { companies: CompanySummary | null },
): JobWithCompany {
  const { companies, ...job } = row;
  return {
    ...job,
    company: companies ?? null,
  };
}

export async function findById(id: number): Promise<JobWithCompany | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("jobs")
    .select("*, companies(id, name, location, industry, website)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch job: ${error.message}`);
  if (!data) return null;
  return attachCompany(data as Job & { companies: CompanySummary | null });
}

export async function findMany(
  filters: JobFilters = {},
  page = 1,
  limit = 20,
): Promise<JobWithCompany[]> {
  let query = getSupabaseAdmin()
    .from("jobs")
    .select("*, companies(id, name, location, industry, website)");

  if (filters.companyId !== undefined) {
    query = query.eq("company_id", filters.companyId);
  }
  if (filters.location?.trim()) {
    query = query.ilike("location", `%${filters.location.trim()}%`);
  }
  if (filters.jobType) {
    query = query.eq("job_type", filters.jobType);
  }
  if (filters.employmentType) {
    query = query.eq("employment_type", filters.employmentType);
  }
  if (filters.isActive !== undefined) {
    query = query.eq("is_active", filters.isActive);
  }
  if (filters.course) {
    query = query.contains("preferred_courses", [filters.course]);
  }
  if (filters.search?.trim()) {
    const term = filters.search.trim();
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  }

  const { from, to } = toRange(page, limit);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch jobs: ${error.message}`);
  return (data ?? []).map((row) =>
    attachCompany(row as Job & { companies: CompanySummary | null }),
  );
}

export async function findByCompanyId(
  companyId: number,
  page = 1,
  limit = 20,
): Promise<JobWithCompany[]> {
  return findMany({ companyId }, page, limit);
}

export async function create(job: JobInsert): Promise<Job> {
  const { data, error } = await getSupabaseAdmin()
    .from("jobs")
    .insert(job)
    .select()
    .single();

  if (error) throw new Error(`Failed to create job: ${error.message}`);
  return data;
}

export async function update(id: number, job: JobUpdate): Promise<Job> {
  const { data, error } = await getSupabaseAdmin()
    .from("jobs")
    .update({ ...job, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`Failed to update job: ${error.message}`);
  return data;
}

export async function updateEmbedding(
  id: number,
  vectorLiteral: string,
): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("jobs")
    .update({
      job_embedding: vectorLiteral,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to update job embedding: ${error.message}`);
  }
}

export async function remove(id: number): Promise<void> {
  const { error } = await getSupabaseAdmin().from("jobs").delete().eq("id", id);
  if (error) throw new Error(`Failed to delete job: ${error.message}`);
}

/** Runs pgvector cosine similarity search to rank active jobs for a student. */
export async function matchJobsForStudent(
  studentId: number,
  limit = 50,
): Promise<VectorMatchRow[]> {
  const { data, error } = await getSupabaseAdmin().rpc(
    "match_jobs_for_student",
    {
      p_student_id: studentId,
      p_limit: limit,
    },
  );

  if (error) {
    throw new Error(`Failed to match jobs via pgvector: ${error.message}`);
  }
  return (data ?? []).map((row) => ({
    id: row.job_id,
    similarity: row.similarity,
  }));
}

/** Runs pgvector cosine similarity search to rank approved students for a job. */
export async function matchStudentsForJob(
  jobId: number,
  limit = 50,
): Promise<VectorMatchRow[]> {
  const { data, error } = await getSupabaseAdmin().rpc(
    "match_students_for_job",
    {
      p_job_id: jobId,
      p_limit: limit,
    },
  );

  if (error) {
    throw new Error(`Failed to match students via pgvector: ${error.message}`);
  }
  return (data ?? []).map((row) => ({
    id: row.student_id,
    similarity: row.similarity,
  }));
}
