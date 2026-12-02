import { COACH_CODE_TTL_MS } from "@/lib/coach-space";
import { missingTables } from "@/lib/coach-server";
import { hashSecret, newPairCode } from "@/lib/integration";
import { adminClient, json, notConfigured, sessionUser } from "@/lib/integration-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Le client crée un code à 8 caractères, valable 24 h et une seule fois, à donner à son coach.
export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);

  await admin.from("coach_invites").delete().eq("client_id", user.id);
  const code = newPairCode();
  const expiresAt = new Date(Date.now() + COACH_CODE_TTL_MS).toISOString();
  const { error } = await admin.from("coach_invites").insert({ code_hash: hashSecret(code), client_id: user.id, expires_at: expiresAt });
  if (missingTables(error)) return json({ error: "L'espace coach n'est pas encore activé sur ce serveur (script supabase/coach.sql)." }, 501);
  if (error) return json({ error: "Création du code impossible." }, 500);
  return json({ code, expiresAt });
}
