import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseDatabaseClient, Database } from "@/infrastructure/supabase/database.types";

let browserClient: SupabaseDatabaseClient | null = null;

export function getBrowserSupabase(): SupabaseDatabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  browserClient ??= createBrowserClient<Database, "public">(url, key);
  return browserClient;
}