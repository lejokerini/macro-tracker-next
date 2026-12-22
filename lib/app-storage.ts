// Données de Macrolens gardées sur l'appareil. Les clés ne doivent pas changer : les données des
// utilisateurs y sont déjà.
import type { PrepSync, SyncBase, SyncDoc } from "./cloud-merge.ts";

export const STORAGE_KEY = "macro-tracker-next-v3";
/** Empreintes de la dernière synchronisation, avec le compte concerné. */
export const SYNC_BASE_KEY = `${STORAGE_KEY}:synced`;
/** Copie d'une sauvegarde locale illisible, pour ne pas la perdre. */
export const BROKEN_KEY = `${STORAGE_KEY}:illisible`;
export const PREP_KEYS = ["plan", "favs", "checked", "prefs"] as const;

type Reader = Pick<Storage, "getItem">;
type Writer = Pick<Storage, "setItem">;
export type StoredBase = { user: string; base: SyncBase };

function readJson<T>(storage: Reader, key: string): T | null {
  try { const v = storage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}

/** Écrit sans jamais faire planter l'appli (stockage plein ou bloqué). */
export function writeJson(storage: Writer, key: string, value: unknown): boolean {
  try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const readSaved = (storage: Reader) => readJson<SyncDoc>(storage, STORAGE_KEY);
export const readBase = (storage: Reader) => readJson<StoredBase>(storage, SYNC_BASE_KEY);

export function readLocalPrep(storage: Reader): PrepSync | undefined {
  const out: Record<string, unknown> = {};
  for (const k of PREP_KEYS) { const v = readJson<unknown>(storage, `prep-${k}`); if (v !== null) out[k] = v; }
  return Object.keys(out).length ? (out as PrepSync) : undefined;
}

export function writeLocalPrep(storage: Writer, prep: PrepSync | undefined) {
  if (!prep) return;
  for (const k of PREP_KEYS) if (prep[k] !== undefined) writeJson(storage, `prep-${k}`, prep[k]);
}
