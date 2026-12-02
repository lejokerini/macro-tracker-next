// Côté serveur : liens coach ↔ client (tables coach_links et coach_invites, voir supabase/coach.sql).
import type { SupabaseClient } from "@supabase/supabase-js";

export type Link = { id: string; coach_id: string; client_id: string; created_at: string };

export async function emailOf(admin: SupabaseClient, userId: string): Promise<string> {
  try { const { data } = await admin.auth.admin.getUserById(userId); return data?.user?.email ?? ""; } catch { return ""; }
}

/** Le lien demandé, seulement s'il appartient bien à ce coach. */
export async function coachLink(admin: SupabaseClient, coachId: string, linkId: string | null): Promise<Link | null> {
  if (!linkId || !/^[0-9a-f-]{36}$/i.test(linkId)) return null;
  const { data } = await admin.from("coach_links").select("id, coach_id, client_id, created_at").eq("id", linkId).eq("coach_id", coachId).maybeSingle();
  return (data as Link) ?? null;
}

export async function stateOf(admin: SupabaseClient, userId: string): Promise<Record<string, unknown>> {
  const { data } = await admin.from("app_states").select("data").eq("user_id", userId).maybeSingle();
  return (data?.data ?? {}) as Record<string, unknown>;
}

/** Message clair si les tables de l'espace coach n'ont pas encore été créées dans Supabase. */
export function missingTables(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /coach_(links|invites)/.test(error.message || ""));
}
