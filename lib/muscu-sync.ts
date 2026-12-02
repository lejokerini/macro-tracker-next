// Données Musculation et fusion entre appareils. Elles voyagent dans la sauvegarde en ligne de
// Macrolens (champ « muscu » de app_states). Chaque séance, modèle ou exercice perso a un id ;
// la fusion garde l'union des deux côtés, sauf ce qui a été supprimé (liste « deleted »),
// pour qu'une séance faite sur un autre téléphone ne soit jamais écrasée.

import type { Exercise, Template } from "../data/exercises";
import type { Workout } from "./workout.ts";

export type MuscuData = {
  history: Workout[];
  templates: Template[];
  custom: Exercise[];
  deleted: string[];
  program: string;
  /** Horodatage du dernier choix de programme, pour garder le plus récent. */
  programAt: number;
};

export const EMPTY_MUSCU: MuscuData = { history: [], templates: [], custom: [], deleted: [], program: "", programAt: 0 };
export const MUSCU_KEYS = ["history", "templates", "custom", "deleted", "program", "programAt"] as const;

function unionById<T extends { id: string }>(a: T[], b: T[], gone: Set<string>, pick: (x: T, y: T) => T = x => x): T[] {
  const m = new Map<string, T>();
  for (const x of a) if (!gone.has(x.id)) m.set(x.id, x);
  for (const y of b) {
    if (gone.has(y.id)) continue;
    const x = m.get(y.id);
    m.set(y.id, x ? pick(x, y) : y);
  }
  return [...m.values()];
}

/** Une séance terminée plus tard (ou plus complète) l'emporte sur son autre version. */
const newerWorkout = (x: Workout, y: Workout) => ((y.endedAt ?? 0) > (x.endedAt ?? 0) ? y : x);

export function mergeMuscu(a: Partial<MuscuData> | null | undefined, b: Partial<MuscuData> | null | undefined): MuscuData {
  const A = { ...EMPTY_MUSCU, ...(a ?? {}) }, B = { ...EMPTY_MUSCU, ...(b ?? {}) };
  const deleted = [...new Set([...A.deleted, ...B.deleted])];
  const gone = new Set(deleted);
  const programFromB = B.programAt > A.programAt;
  return {
    history: unionById(A.history, B.history, gone, newerWorkout).sort((x, y) => x.startedAt - y.startedAt),
    templates: unionById(A.templates, B.templates, gone, (x, y) => ((y.at ?? 0) > (x.at ?? 0) ? y : x)),
    custom: unionById(A.custom, B.custom, gone),
    deleted,
    program: programFromB ? B.program : A.program,
    programAt: Math.max(A.programAt, B.programAt),
  };
}

/** Vrai si b apporte quelque chose que a n'a pas (pour éviter des envois inutiles). */
export function sameMuscu(a: MuscuData, b: MuscuData): boolean {
  const ids = (d: MuscuData) => [d.history.map(w => w.id + ":" + (w.endedAt ?? 0)), d.templates.map(t => t.id + ":" + (t.at ?? 0)), d.custom.map(c => c.id), d.deleted, [d.program, String(d.programAt)]].map(x => [...x].sort().join(",")).join("|");
  return ids(a) === ids(b);
}

/** Lecture des clés muscu-* du téléphone (aussi utilisé par la page principale de Macrolens). */
export function readLocalMuscu(storage: Pick<Storage, "getItem">): MuscuData {
  const out = { ...EMPTY_MUSCU } as Record<string, unknown>;
  for (const k of MUSCU_KEYS) {
    try { const v = storage.getItem("muscu-" + k); if (v) out[k] = JSON.parse(v); } catch {}
  }
  return out as MuscuData;
}

export function writeLocalMuscu(storage: Pick<Storage, "setItem">, d: MuscuData) {
  for (const k of MUSCU_KEYS) {
    try { storage.setItem("muscu-" + k, JSON.stringify(d[k])); } catch {}
  }
}

export function hasMuscu(d: MuscuData): boolean {
  return d.history.length + d.templates.length + d.custom.length + d.deleted.length > 0 || !!d.program;
}
