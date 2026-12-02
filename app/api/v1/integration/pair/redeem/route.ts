import { corsHeaders, hashSecret, newToken, normalizeCode, SUMMARY_SCOPE } from "@/lib/integration";
import { adminClient, clientIp, json, notConfigured } from "@/lib/integration-server";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// openGym échange ici le code à 8 caractères affiché dans Macrolens contre un jeton `summary:read`.
// Limité comme une connexion : un code ne se devine pas en boucle.
const limit = createRateLimiter([{ limit: 5, windowMs: 60_000 }, { limit: 20, windowMs: 60 * 60_000 }]);

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

export async function POST(req: Request) {
  const cors = corsHeaders(req.headers.get("origin"));
  const rate = limit(clientIp(req));
  if (!rate.ok) return json({ error: "Trop d'essais, réessaie plus tard." }, 429, { ...cors, "Retry-After": String(rate.retryAfterSec) });

  const admin = adminClient();
  if (!admin) return notConfigured();

  let body: { code?: unknown; app?: unknown; scopes?: unknown } = {};
  try { body = await req.json(); } catch { /* corps vide : code invalide plus bas */ }
  const code = normalizeCode(body.code);
  const wanted = Array.isArray(body.scopes) ? body.scopes : [SUMMARY_SCOPE];
  if (wanted.some(s => s !== SUMMARY_SCOPE)) return json({ error: "Seul summary:read est proposé." }, 400, cors);
  if (code.length !== 8) return json({ error: "Code invalide ou expiré." }, 401, cors);

  // Le code est consommé d'un seul coup (used_at), même si deux appareils l'essaient en même temps.
  const now = new Date().toISOString();
  const { data: claimed, error } = await admin
    .from("integration_pair_codes")
    .update({ used_at: now })
    .eq("code_hash", hashSecret(code))
    .is("used_at", null)
    .gt("expires_at", now)
    .select("user_id")
    .maybeSingle();
  if (error || !claimed) return json({ error: "Code invalide ou expiré." }, 401, cors);

  const token = newToken();
  const app = typeof body.app === "string" ? body.app.slice(0, 40) : "opengym";
  const { error: insErr } = await admin.from("integration_tokens").insert({
    user_id: claimed.user_id,
    token_hash: hashSecret(token),
    scopes: [SUMMARY_SCOPE],
    app,
    label: app === "opengym" ? "openGym" : app,
  });
  if (insErr) return json({ error: "Création du jeton impossible." }, 500, cors);
  return json({ token, scopes: [SUMMARY_SCOPE] }, 200, cors);
}
