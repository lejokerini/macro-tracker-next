import { clientOverview } from "@/lib/coach-space";
import { coachLink, emailOf, stateOf } from "@/lib/coach-server";
import { ensureCiqualLoaded, findFood } from "@/lib/food-engine";
import { buildSummary, parisToday, parseRange } from "@/lib/integration";
import { adminClient, json, notConfigured, sessionUser } from "@/lib/integration-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ce que le coach voit d'un client : séances, muscles de la semaine, nutrition des 14 derniers jours.
export async function GET(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const link = await coachLink(admin, user.id, new URL(req.url).searchParams.get("id"));
  if (!link) return json({ error: "Ce client ne partage pas (ou plus) ses données avec toi." }, 404);
  const doc = await stateOf(admin, link.client_id);
  await ensureCiqualLoaded();
  const today = parisToday();
  const summary = buildSummary(doc as Parameters<typeof buildSummary>[0], parseRange(null, null, today)!, findFood, today);
  const overview = clientOverview(doc, summary.days, Date.now());
  return json({ ...overview, email: await emailOf(admin, link.client_id) });
}
