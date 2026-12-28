import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { Database } from "@/types/database";

export type EmailOtp = Database["public"]["Tables"]["email_otps"]["Row"];
export type EmailOtpInsert =
  Database["public"]["Tables"]["email_otps"]["Insert"];
export type OtpPurpose = Database["public"]["Enums"]["otp_purpose"];

export async function findLatestActive(
  email: string,
  purpose: OtpPurpose,
): Promise<EmailOtp | null> {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await getSupabaseAdmin()
    .from("email_otps")
    .select("*")
    .eq("email", normalized)
    .eq("purpose", purpose)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch OTP record: ${error.message}`);
  return data;
}

export async function findLatestAny(
  email: string,
  purpose: OtpPurpose,
): Promise<EmailOtp | null> {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await getSupabaseAdmin()
    .from("email_otps")
    .select("*")
    .eq("email", normalized)
    .eq("purpose", purpose)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch latest OTP: ${error.message}`);
  return data;
}

export async function invalidatePending(
  email: string,
  purpose: OtpPurpose,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const { error } = await getSupabaseAdmin()
    .from("email_otps")
    .update({ consumed_at: new Date().toISOString() })
    .eq("email", normalized)
    .eq("purpose", purpose)
    .is("consumed_at", null);

  if (error) throw new Error(`Failed to invalidate OTPs: ${error.message}`);
}

export async function create(row: EmailOtpInsert): Promise<EmailOtp> {
  const { data, error } = await getSupabaseAdmin()
    .from("email_otps")
    .insert({ ...row, email: row.email.trim().toLowerCase() })
    .select()
    .single();

  if (error) throw new Error(`Failed to create OTP record: ${error.message}`);
  return data;
}

export async function incrementAttempts(
  id: number,
  attempts: number,
  consume = false,
): Promise<void> {
  const patch: Database["public"]["Tables"]["email_otps"]["Update"] = {
    attempts,
    ...(consume ? { consumed_at: new Date().toISOString() } : {}),
  };
  const { error } = await getSupabaseAdmin()
    .from("email_otps")
    .update(patch)
    .eq("id", id);

  if (error) throw new Error(`Failed to update OTP attempts: ${error.message}`);
}

export async function markConsumed(id: number): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("email_otps")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(`Failed to consume OTP: ${error.message}`);
}
