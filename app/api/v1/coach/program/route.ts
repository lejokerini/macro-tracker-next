import type { Template } from "@/data/exercises";
import { emailName, withCoachTemplate, withoutCoachTemplate } from "@/lib/coach-space";
import { coachLink, stateOf } from "@/lib/coach-server";
import { adminClient, json, notConfigured, sessionUser } from "@/lib/integration-server";
import type { MuscuData } from "@/lib/muscu-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Le coach envoie une séance : elle apparaît dans « Mes modèles » de l'onglet Muscu du client.
export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  let body: { link?: string; template?: Template; templateId?: string } = {};
  try { body = await req.json(); } catch {}
  const link = await coachLink(admin, user.id, body.link ?? null);
  if (!link) return json({ error: "Ce client ne partage pas (ou plus) ses données avec toi." }, 404);
  const tpl = body.template;
  if (!tpl || typeof tpl.name !== "string" || !Array.isArray(tpl.items) || !tpl.items.length) return json({ error: "Séance vide." }, 400);
  const id = typeof body.templateId === "string" && /^coach-[\w-]{4,60}$/.test(body.templateId) ? body.templateId : `coach-${link.id.slice(0, 8)}-${Date.now().toString(36)}`;
  const doc = await stateOf(admin, link.client_id);
  const muscu = withCoachTemplate(doc.muscu as Partial<MuscuData> | undefined, tpl, emailName(user.email), id, Date.now());
  const { error } = await admin.from("app_states").upsert({ user_id: link.client_id, data: { ...doc, muscu }, updated_at: new Date().toISOString() });
  if (error) return json({ error: "Envoi impossible." }, 500);
  return json({ id });
}

export async function DELETE(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const params = new URL(req.url).searchParams;
  const link = await coachLink(admin, user.id, params.get("link"));
  const id = params.get("templateId") || "";
  if (!link || !id.startsWith("coach-")) return json({ error: "Séance inconnue." }, 404);
  const doc = await stateOf(admin, link.client_id);
  const muscu = withoutCoachTemplate(doc.muscu as Partial<MuscuData> | undefined, id);
  const { error } = await admin.from("app_states").upsert({ user_id: link.client_id, data: { ...doc, muscu }, updated_at: new Date().toISOString() });
  if (error) return json({ error: "Suppression impossible." }, 500);
  return json({ ok: true });
}
