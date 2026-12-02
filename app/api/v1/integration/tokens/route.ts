import { hashSecret, newToken, SUMMARY_SCOPE } from "@/lib/integration";
import { adminClient, json, notConfigured, sessionUser } from "@/lib/integration-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Les applis reliées (Mon compte) : liste, jeton personnel à coller dans openGym, révocation.

export async function GET(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const { data, error } = await admin
    .from("integration_tokens")
    .select("id, label, app, scopes, created_at, last_used_at")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) return json({ error: "Lecture impossible." }, 500);
  return json({ tokens: data || [] });
}

export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);

  const { count } = await admin.from("integration_tokens").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("revoked_at", null);
  if ((count || 0) >= 10) return json({ error: "10 liaisons au plus : révoque-en une d'abord." }, 400);

  const token = newToken();
  const { error } = await admin.from("integration_tokens").insert({
    user_id: user.id, token_hash: hashSecret(token), scopes: [SUMMARY_SCOPE], app: "manual", label: "Jeton personnel",
  });
  if (error) return json({ error: "Création du jeton impossible." }, 500);
  // Le jeton n'est montré qu'ici, une seule fois : seule son empreinte est gardée.
  return json({ token, scopes: [SUMMARY_SCOPE] });
}

export async function DELETE(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Identifiant invalide." }, 400);
  const { error } = await admin.from("integration_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  if (error) return json({ error: "Révocation impossible." }, 500);
  return json({ ok: true });
}
