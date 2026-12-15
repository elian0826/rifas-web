import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database, SupabaseDatabaseClient } from "@/infrastructure/supabase/database.types";

export async function createServerSupabaseClient(): Promise<SupabaseDatabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Faltan las variables públicas de Supabase.");
  const cookieStore = await cookies();
  return createServerClient<Database, "public">(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies; proxy.ts handles session refresh.
        }
      },
    },
  });
}