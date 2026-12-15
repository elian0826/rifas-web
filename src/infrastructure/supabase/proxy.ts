import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/infrastructure/supabase/database.types";

export async function refreshSupabaseSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient<Database, "public">(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;
  const isAdminRoot = pathname === "/admin";
  const isLegacyLogin = pathname === "/admin/login";

  // Consolidated admin: /admin handles both login (unauthenticated) and panel (authenticated).
  if (isLegacyLogin) {
    const url = new URL("/admin", request.url);
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!user && !isAdminRoot) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return response;
}
