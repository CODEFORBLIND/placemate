import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/services/errors";

let admin: SupabaseClient | null = null;

/**
 * Service-role client: bypasses RLS. SERVER ONLY. Never import it from a client component and
 * never expose SUPABASE_SERVICE_ROLE_KEY (no NEXT_PUBLIC_ prefix). With the new Supabase API keys
 * this is the "secret" key (sb_secret_...). Used for the private `resumes` bucket and the
 * `resume_analyses` table, which the publishable key cannot touch.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (admin) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new AppError("Server storage is not configured", 500);
  admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
