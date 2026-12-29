import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { normalizeSupabaseUrl } from "@/lib/supabase/env";

/**
 * Server-only administrative Supabase client.
 * Restricted strictly to protected server-side system operations (e.g., weekly cron).
 * NEVER import this in Client Components and NEVER prefix SUPABASE_SECRET_KEY with NEXT_PUBLIC_.
 */
export function createAdminClient() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!rawUrl || !secretKey) {
    throw new Error(
      "Missing server-only Supabase admin environment variables (NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY)."
    );
  }

  return createClient<Database>(normalizeSupabaseUrl(rawUrl), secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
