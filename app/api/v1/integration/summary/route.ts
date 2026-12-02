import { ensureCiqualLoaded, findFood } from "@/lib/food-engine";
import { buildSummary, corsHeaders, parisToday, parseRange } from "@/lib/integration";
import { adminClient, clientIp, json, notConfigured, tokenOwner } from "@/lib/integration-server";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// openGym lit ici le résumé nutrition (opennutrition.summary.v1) avec un jeton `on_…`.
const limit = createRateLimiter([{ limit: 60, windowMs: 10 * 60_000 }]);

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

export async function GET(req: Request) {
  const cors = corsHeaders(req.headers.get("origin"));
  const rate = limit(clientIp(req));
  if (!rate.ok) return json({ error: "Trop de requêtes." }, 429, { ...cors, "Retry-After": String(rate.retryAfterSec) });

  const admin = adminClient();
  if (!admin) return notConfigured();
  const userId = await tokenOwner(admin, req);
  if (!userId) return json({ error: "Jeton invalide ou révoqué." }, 401, cors);

  const params = new URL(req.url).searchParams;
  const today = parisToday();
  const range = parseRange(params.get("from"), params.get("to"), today);
  if (!range) return json({ error: "Plage de dates invalide (from et to au format AAAA-MM-JJ, 400 jours au plus)." }, 400, cors);

  const { data, error } = await admin.from("app_states").select("data").eq("user_id", userId).maybeSingle();
  if (error) return json({ error: "Lecture impossible." }, 500, cors);

  await ensureCiqualLoaded();
  return json(buildSummary((data?.data || {}) as Parameters<typeof buildSummary>[0], range, findFood, today), 200, cors);
}
