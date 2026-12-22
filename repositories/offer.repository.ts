import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database } from "@/types/database";
import { toRange } from "./util";

export type Offer = Database["public"]["Tables"]["offers"]["Row"];
export type OfferInsert = Database["public"]["Tables"]["offers"]["Insert"];
export type OfferUpdate = Database["public"]["Tables"]["offers"]["Update"];

export type OfferWithDetails = Offer & {
  student: {
    id: number;
    full_name: string;
    roll_no: string;
    course_name: Database["public"]["Enums"]["course"];
  } | null;
  job: {
    id: number;
    title: string;
    ctc: string | null;
    company: {
      id: number;
      name: string;
    } | null;
  } | null;
};

const OFFER_DETAILS_SELECT = `
  *,
  applications!inner (
    id,
    student_id,
    students (
      id,
      full_name,
      roll_no,
      course_name
    ),
    jobs (
      id,
      title,
      ctc,
      companies (
        id,
        name
      )
    )
  )
`;

function formatOfferDetails(raw: Record<string, unknown>): OfferWithDetails {
  const { applications, ...offer } = raw as Offer & {
    applications: {
      students: OfferWithDetails["student"];
      jobs: {
        id: number;
        title: string;
        ctc: string | null;
        companies: { id: number; name: string } | null;
      } | null;
    } | null;
  };

  const job = applications?.jobs ?? null;
  return {
    ...offer,
    student: applications?.students ?? null,
    job: job
      ? {
          id: job.id,
          title: job.title,
          ctc: job.ctc,
          company: job.companies ?? null,
        }
      : null,
  };
}

export async function findById(id: number): Promise<Offer | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch offer: ${error.message}`);
  return data;
}

export async function findByApplicationId(
  applicationId: number,
): Promise<Offer | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .select("*")
    .eq("application_id", applicationId)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch offer: ${error.message}`);
  return data;
}

export async function findByStudentId(
  studentId: number,
  page = 1,
  limit = 20,
): Promise<OfferWithDetails[]> {
  const { from, to } = toRange(page, limit);
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .select(OFFER_DETAILS_SELECT)
    .eq("applications.student_id", studentId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch offers: ${error.message}`);
  return (data ?? []).map((row) =>
    formatOfferDetails(row as unknown as Record<string, unknown>),
  );
}

export async function findMany(
  page = 1,
  limit = 20,
): Promise<OfferWithDetails[]> {
  const { from, to } = toRange(page, limit);
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .select(OFFER_DETAILS_SELECT)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw new Error(`Failed to fetch offers: ${error.message}`);
  return (data ?? []).map((row) =>
    formatOfferDetails(row as unknown as Record<string, unknown>),
  );
}

/** Batch helper: returns student IDs that have at least one ACCEPTED offer. */
export async function findPlacedStudentIds(): Promise<Set<number>> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .select("applications!inner(student_id)")
    .eq("status", "ACCEPTED");

  if (error) {
    throw new Error(`Failed to fetch placed students: ${error.message}`);
  }

  const ids = new Set<number>();
  for (const row of data ?? []) {
    const app = (row as { applications: { student_id: number } | null })
      .applications;
    if (app?.student_id) ids.add(app.student_id);
  }
  return ids;
}

export async function create(offer: OfferInsert): Promise<Offer> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .insert(offer)
    .select()
    .single();

  if (error) throw new Error(`Failed to create offer: ${error.message}`);
  return data;
}

export async function update(id: number, offer: OfferUpdate): Promise<Offer> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers")
    .update({ ...offer, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`Failed to update offer: ${error.message}`);
  return data;
}

export async function remove(id: number): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("offers")
    .delete()
    .eq("id", id);

  if (error) throw new Error(`Failed to delete offer: ${error.message}`);
}
