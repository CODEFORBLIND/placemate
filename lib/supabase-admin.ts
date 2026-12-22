import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { AppError } from "@/services/errors";

let adminClient: SupabaseClient<Database> | null = null;

/**
 * Server-only Supabase client using the service-role key.
 * All public tables have RLS enabled with no public policies, so every
 * backend repository queries the database through this client.
 */
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (adminClient) return adminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new AppError(
      "Server database credentials are not configured (missing SUPABASE_SERVICE_ROLE_KEY).",
      500,
    );
  }

  adminClient = createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return adminClient;
}
