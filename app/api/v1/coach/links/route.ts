import { emailOf, missingTables, type Link } from "@/lib/coach-server";
import { hashSecret, normalizeCode } from "@/lib/integration";
import { adminClient, clientIp, json, notConfigured, sessionUser } from "@/lib/integration-server";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limit = createRateLimiter([{ limit: 5, windowMs: 60_000 }, { limit: 20, windowMs: 60 * 60_000 }]);

type Profile = { id: string; firstName?: string; lastName?: string };
function nameIn(data: Record<string, unknown> | undefined): string {
  const profiles = (data?.profiles as Profile[] | undefined) ?? [];
  const p = profiles.find(x => x.id === data?.activeProfileId) ?? profiles[0];
  return [p?.firstName, p?.lastName].filter(Boolean).join(" ").trim();
}

// Mes clients (je suis coach) et mes coachs (je suis client).
export async function GET(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const { data, error } = await admin.from("coach_links").select("id, coach_id, client_id, created_at").or(`coach_id.eq.${user.id},client_id.eq.${user.id}`).order("created_at");
  if (missingTables(error)) return json({ error: "L'espace coach n'est pas encore activé sur ce serveur (script supabase/coach.sql).", setup: true }, 501);
  if (error) return json({ error: "Lecture impossible." }, 500);
  const links = (data || []) as Link[];
  const clientIds = links.filter(l => l.coach_id === user.id).map(l => l.client_id);
  const states = clientIds.length ? (await admin.from("app_states").select("user_id, data").in("user_id", clientIds)).data || [] : [];
  const stateBy = new Map(states.map(s => [s.user_id as string, s.data as Record<string, unknown>]));
  const clients = await Promise.all(links.filter(l => l.coach_id === user.id).map(async l => ({ id: l.id, since: l.created_at, email: await emailOf(admin, l.client_id), name: nameIn(stateBy.get(l.client_id)) })));
  const coaches = await Promise.all(links.filter(l => l.client_id === user.id).map(async l => ({ id: l.id, since: l.created_at, email: await emailOf(admin, l.coach_id) })));
  return json({ clients, coaches });
}

// Le coach saisit le code donné par son client.
export async function POST(req: Request) {
  const rate = limit(clientIp(req));
  if (!rate.ok) return json({ error: "Trop d'essais, réessaie plus tard." }, 429, { "Retry-After": String(rate.retryAfterSec) });
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  let body: { code?: unknown } = {};
  try { body = await req.json(); } catch {}
  const code = normalizeCode(body.code);
  if (code.length !== 8) return json({ error: "Code invalide ou expiré." }, 400);
  // Le code est consommé d'un seul coup.
  const { data: invite, error } = await admin.from("coach_invites").delete().eq("code_hash", hashSecret(code)).gt("expires_at", new Date().toISOString()).select("client_id").maybeSingle();
  if (missingTables(error)) return json({ error: "L'espace coach n'est pas encore activé sur ce serveur (script supabase/coach.sql).", setup: true }, 501);
  if (error || !invite) return json({ error: "Code invalide ou expiré." }, 400);
  if (invite.client_id === user.id) return json({ error: "Ce code est le tien : donne-le à ton coach." }, 400);
  const { data: link, error: e2 } = await admin.from("coach_links").upsert({ coach_id: user.id, client_id: invite.client_id }, { onConflict: "coach_id,client_id" }).select("id").single();
  if (e2) return json({ error: "Création du lien impossible." }, 500);
  return json({ id: link.id });
}

// Le coach ou le client coupe le partage.
export async function DELETE(req: Request) {
  const admin = adminClient();
  if (!admin) return notConfigured();
  const user = await sessionUser(admin, req);
  if (!user) return json({ error: "Connecte-toi d'abord." }, 401);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Lien inconnu." }, 400);
  const { error } = await admin.from("coach_links").delete().eq("id", id).or(`coach_id.eq.${user.id},client_id.eq.${user.id}`);
  if (error) return json({ error: "Suppression impossible." }, 500);
  return json({ ok: true });
}
