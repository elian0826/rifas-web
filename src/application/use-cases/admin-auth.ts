import type { AuthChangeEvent } from "@supabase/supabase-js";
import { adminLoginSchema } from "@/domain/rules/schemas";
import { getBrowserSupabase } from "@/infrastructure/supabase/client";

export type AdminIdentity = { id: string; email: string | null };

function requireClient() {
  const client = getBrowserSupabase();
  if (!client) throw new Error("Faltan las variables públicas de Supabase.");
  return client;
}

export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const { data, error } = await requireClient().auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
}

export function subscribeToAdminAuth(callback: (identity: AdminIdentity | null, event: AuthChangeEvent) => void): () => void {
  const { data } = requireClient().auth.onAuthStateChange((event, session) => {
    callback(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null, event);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInAdmin(input: { email: string; password: string }): Promise<void> {
  const parsed = adminLoginSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Revisa tus credenciales.");
  const { error } = await requireClient().auth.signInWithPassword(parsed.data);
  if (error) throw error;
}

export async function signOutAdmin(): Promise<void> {
  const { error } = await requireClient().auth.signOut();
  if (error) throw error;
}