import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/infrastructure/supabase/proxy";

export function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};