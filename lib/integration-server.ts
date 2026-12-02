// Côté serveur uniquement : accès Supabase avec la clé secrète pour la liaison openGym.
// Les jetons et les codes ne sont jamais lisibles depuis le navigateur (règles d'accès
// sans autorisation, voir supabase/schema.sql) : tout passe par ces routes.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { hashSecret, SUMMARY_SCOPE, TOKEN_PREFIX } from "@/lib/integration";

export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

export function bearer(req: Request) {
  return (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "inconnue";
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export const notConfigured = () => json({ error: "Liaison non configurée sur ce serveur (Supabase)." }, 501);

/** L'utilisateur connecté à Macrolens (jeton de session Supabase), ou null. */
export async function sessionUser(admin: SupabaseClient, req: Request) {
  const token = bearer(req);
  if (!token || token.startsWith(TOKEN_PREFIX)) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error || !data?.user ? null : data.user;
}

/** Le propriétaire d'un jeton `on_…` encore valide qui a le droit `summary:read`, ou null. */
export async function tokenOwner(admin: SupabaseClient, req: Request) {
  const token = bearer(req);
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const { data, error } = await admin
    .from("integration_tokens")
    .select("id, user_id, scopes")
    .eq("token_hash", hashSecret(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (error || !data || !Array.isArray(data.scopes) || !data.scopes.includes(SUMMARY_SCOPE)) return null;
  // Date de dernière lecture, pour l'affichage dans « Mon compte » (sans bloquer la réponse si ça échoue).
  admin.from("integration_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id).then(() => {}, () => {});
  return data.user_id as string;
}
