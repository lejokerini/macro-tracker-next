import { CODE_TTL_MS, hashSecret, newPairCode, SUMMARY_SCOPE } from "@/lib/integration";
import { adminClient, json, notConfigured, sessionUser } from "@/lib/integration-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// « Relier openGym » dans Mon compte : un code à 8 caractères, valable 10 minutes, une seule fois.
export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);

  // Un seul code en attente à la fois : les anciens non utilisés sont effacés.
  await admin.from("integration_pair_codes").delete().eq("user_id", user.id).is("used_at", null);

  const code = newPairCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();
  const { error } = await admin.from("integration_pair_codes").insert({
    code_hash: hashSecret(code), user_id: user.id, scopes: [SUMMARY_SCOPE], expires_at: expiresAt,
  });
  if (error) return json({ error: "Création du code impossible." }, 500);
  return json({ code, expiresAt });
}
