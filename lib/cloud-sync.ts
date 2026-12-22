// Synchronisation avec la sauvegarde en ligne (table app_states, une ligne par compte).
// Toujours dans cet ordre : lire le cloud, fusionner (lib/cloud-merge.ts), puis écrire seulement si
// personne d'autre n'a écrit entre-temps. Rien n'est jamais remplacé sans avoir été lu.
import type { SupabaseClient } from "@supabase/supabase-js";
import { mergeDocs, sameSync, syncBase, type SyncBase, type SyncDoc } from "./cloud-merge.ts";
import { hasMuscu, mergeMuscu, sameMuscu, type MuscuData } from "./muscu-sync.ts";

export type CloudDoc = SyncDoc & { muscu?: Partial<MuscuData>; savedAt?: string };
export type SyncResult =
  | { ok: true; at: string; wrote: boolean; base: SyncBase }
  | { ok: false; error: string };

export type SyncDevice = {
  /** Données actuelles de l'appareil (relues à chaque essai : elles peuvent changer pendant l'envoi). */
  read: () => SyncDoc;
  /** Applique ce que le cloud apporte. La fusion doit être refaite sur l'état du moment. */
  apply: (remote: SyncDoc, base: SyncBase | null, merged: SyncDoc) => void;
  readMuscu: () => MuscuData;
  writeMuscu: (d: MuscuData) => void;
};

/** Vrai s'il y a quelque chose à sauvegarder. */
export function hasContent(d: SyncDoc): boolean {
  const n = (x?: unknown[]) => x?.length ?? 0;
  return n(d.profiles) + n(d.logs) + n(d.pantry) + n(d.weights) + n(d.program) + n(d.offFoods) + n(d.favorites) > 0
    || Object.values(d.water ?? {}).some(v => v > 0) || !!d.prep;
}

/**
 * La base n'est fiable que si la dernière écriture du cloud vient d'une version de l'appli qui
 * fusionne : elle inscrit `savedAt`, égal à la date de la ligne. Sinon (ancienne version restée
 * ouverte quelque part), une ligne absente du cloud n'est pas prise pour une suppression.
 */
export function trustedBase(doc: CloudDoc, updatedAt: string | null, base: SyncBase | null): SyncBase | null {
  const a = Date.parse(doc.savedAt ?? ""), b = Date.parse(updatedAt ?? "");
  return Number.isFinite(a) && a === b ? base : null;
}

type Row = { data: CloudDoc; updated_at: string } | null;

async function readRow(supabase: SupabaseClient, userId: string): Promise<{ row: Row; error?: string }> {
  const { data, error } = await supabase.from("app_states").select("data, updated_at").eq("user_id", userId).maybeSingle();
  return { row: (data as Row) ?? null, error: error?.message };
}

/** Écrit la ligne si elle n'a pas changé depuis la lecture. `false` : un autre appareil vient d'écrire. */
async function writeRow(supabase: SupabaseClient, userId: string, row: Row, data: CloudDoc, at: string): Promise<{ done: boolean; error?: string }> {
  if (row) {
    const { data: done, error } = await supabase.from("app_states").update({ data, updated_at: at }).eq("user_id", userId).eq("updated_at", row.updated_at).select("user_id");
    return { done: !!done?.length, error: error?.message };
  }
  const { error } = await supabase.from("app_states").insert({ user_id: userId, data, updated_at: at });
  if (error?.code === "23505") return { done: false }; // ligne créée entre-temps
  return { done: !error, error: error?.message };
}

const BUSY = "un autre appareil enregistre en même temps, nouvel essai bientôt";

/** Modifie seulement les séances muscu, sans toucher au reste. `change` renvoie null si rien n'est à écrire. */
export async function updateMuscu(supabase: SupabaseClient, userId: string, change: (muscu: Partial<MuscuData> | undefined) => MuscuData | null): Promise<string | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { row, error } = await readRow(supabase, userId);
    if (error) return error;
    const doc = row?.data ?? {};
    const muscu = change(doc.muscu);
    if (!muscu) return null;
    const at = new Date().toISOString();
    const trusted = !row || trustedBase(doc, row.updated_at, {}) !== null;
    const w = await writeRow(supabase, userId, row, { ...doc, muscu, ...(trusted ? { savedAt: at } : {}) }, at);
    if (w.error) return w.error;
    if (w.done) return null;
  }
  return BUSY;
}

export async function syncCloud(supabase: SupabaseClient, userId: string, base: SyncBase | null, device: SyncDevice): Promise<SyncResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { row, error } = await readRow(supabase, userId);
    if (error) return { ok: false, error };
    const remote = row?.data ?? null;
    const known = remote ? trustedBase(remote, row!.updated_at, base) : null;

    const localMuscu = device.readMuscu();
    const muscu = mergeMuscu(localMuscu, remote?.muscu);
    if (!sameMuscu(muscu, localMuscu)) device.writeMuscu(muscu);

    const local = device.read();
    const merged = remote ? mergeDocs(local, remote, known) : local;
    if (remote && !sameSync(merged, local)) device.apply(remote, known, merged);

    const muscuChanged = hasMuscu(muscu) && !sameMuscu(muscu, mergeMuscu(remote?.muscu, null));
    const nothingToSave = !remote && !hasContent(merged) && !muscuChanged;
    if (nothingToSave || (remote && !muscuChanged && sameSync(merged, remote))) {
      return { ok: true, at: row?.updated_at ?? "", wrote: false, base: syncBase(merged) };
    }

    const at = new Date().toISOString();
    const data: CloudDoc = { ...merged, ...(hasMuscu(muscu) ? { muscu } : {}), savedAt: at };
    const w = await writeRow(supabase, userId, row, data, at);
    if (w.error) return { ok: false, error: w.error };
    if (!w.done) continue; // on relit et on refusionne
    return { ok: true, at, wrote: true, base: syncBase(merged) };
  }
  return { ok: false, error: BUSY };
}
