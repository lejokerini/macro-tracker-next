// Logique pure du module Musculation : séances, séries, volume, records et historique.
// Rien ici ne touche au navigateur, tout est testé dans workout.test.ts.

import type { Exercise, GearId, LoadKind, Muscle, Template } from "../data/exercises";

export type SetEntry = { reps: number; kg: number; done: boolean; warm?: boolean };
/** Objectif proposé par la progression automatique (lib/muscu-progress.ts). */
export type Target = { kg: number; reps: number; repsMax?: number; kind: "first" | "up" | "reps" | "same" | "deload"; text: string; /** Nom de la charge quand le matériel est à charge fixe. */ load?: string };
export type WorkoutItem = { exId: string; sets: SetEntry[]; rest: number; note?: string; gear?: GearId; target?: Target };
export type Workout = { id: string; name: string; templateId?: string; startedAt: number; endedAt?: number; /** Circuit : repos en fin de tour, en secondes. */ circuit?: number; /** Semaine du cycle, telle qu'affichée pendant la séance. */ phase?: string; /** Séance de récupération : ne compte pas pour la progression des charges. */ light?: boolean; items: WorkoutItem[] };
export type ExLookup = (id: string) => Exercise | undefined;

const DAY = 86_400_000;

/** Séries de travail : cochées et hors échauffement. */
export function workSets(item: WorkoutItem): SetEntry[] {
  return item.sets.filter(s => s.done && !s.warm);
}

/**
 * 1RM estimé (formule d'Epley : charge × (1 + reps / 30)). Au-delà de 12 répétitions
 * l'estimation devient trop imprécise, on renvoie 0.
 */
export function e1rm(kg: number, reps: number): number {
  if (!(kg > 0) || !(reps >= 1) || reps > 12) return 0;
  if (reps === 1) return kg;
  return Math.round(kg * (1 + reps / 30) * 10) / 10;
}

/** Tonnage d'un exercice : somme charge × reps des séries de travail (lest compris). */
export function itemVolume(item: WorkoutItem, kind: LoadKind = "charge"): number {
  if (kind === "temps") return 0;
  return workSets(item).reduce((a, s) => a + s.kg * s.reps, 0);
}

export type WorkoutSummary = { exercises: number; sets: number; reps: number; volume: number; minutes: number };
export function workoutSummary(w: Workout, byId: ExLookup): WorkoutSummary {
  let sets = 0, reps = 0, volume = 0, exercises = 0;
  for (const it of w.items) {
    const kind = byId(it.exId)?.kind ?? "charge";
    const ws = workSets(it);
    if (ws.length) exercises++;
    sets += ws.length;
    if (kind !== "temps") reps += ws.reduce((a, s) => a + s.reps, 0);
    volume += itemVolume(it, kind);
  }
  const minutes = w.endedAt ? Math.max(1, Math.round((w.endedAt - w.startedAt) / 60_000)) : 0;
  return { exercises, sets, reps, volume, minutes };
}

/** Séries de travail par muscle : 1 pour un muscle principal, 0,5 pour un muscle secondaire. */
export function setsPerMuscle(workouts: Workout[], byId: ExLookup): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const w of workouts) for (const it of w.items) {
    const ex = byId(it.exId); if (!ex || ex.fixed) continue;
    const n = workSets(it).length; if (!n) continue;
    for (const m of ex.primary) out[m] = (out[m] ?? 0) + n;
    for (const m of ex.secondary) out[m] = (out[m] ?? 0) + n / 2;
  }
  return out;
}

/** Lundi 0 h (heure locale) de la semaine qui contient ts. */
export function weekStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export function inWeek(history: Workout[], now: number): Workout[] {
  const start = weekStart(now), end = start + 7 * DAY;
  return history.filter(w => w.startedAt >= start && w.startedAt < end);
}

/** Nombre de séances et tonnage des n dernières semaines, de la plus ancienne à la courante. */
export function weeklyTotals(history: Workout[], byId: ExLookup, now: number, weeks = 8): { start: number; count: number; volume: number; sets: number }[] {
  const current = weekStart(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(current); d.setDate(d.getDate() - 7 * i);
    const ws = inWeek(history, d.getTime());
    let volume = 0, sets = 0;
    for (const w of ws) { const s = workoutSummary(w, byId); volume += s.volume; sets += s.sets; }
    out.push({ start: d.getTime(), count: ws.length, volume, sets });
  }
  return out;
}

const newestFirst = (h: Workout[]) => [...h].sort((a, b) => b.startedAt - a.startedAt);

/** Séries de travail de la dernière séance où l'exercice a été fait. */
export function lastSets(history: Workout[], exId: string, before = Infinity): SetEntry[] {
  for (const w of newestFirst(history)) {
    if (w.startedAt >= before) continue;
    for (const it of w.items) if (it.exId === exId) { const ws = workSets(it); if (ws.length) return ws; }
  }
  return [];
}

/** Pré-remplit les séries avec la dernière performance, sinon avec les reps visées et 0 kg. */
export function prefillSets(history: Workout[], exId: string, sets: number, reps: number): SetEntry[] {
  const last = lastSets(history, exId);
  return Array.from({ length: Math.max(1, sets) }, (_, i) => {
    const l = last[Math.min(i, last.length - 1)];
    return l ? { reps: l.reps, kg: l.kg, done: false } : { reps, kg: 0, done: false };
  });
}

export function startWorkout(tpl: Template | null, history: Workout[], now: number, id: string): Workout {
  return {
    id, startedAt: now, name: tpl?.name ?? "Séance libre", templateId: tpl?.id,
    items: (tpl?.items ?? []).map(i => ({ exId: i.exId, rest: i.rest, sets: prefillSets(history, i.exId, i.sets, i.reps) })),
  };
}

/** Transforme une séance faite en modèle réutilisable (séries de travail seulement). */
export function templateFromWorkout(w: Workout, name: string, id: string): Template {
  return {
    id, name, ...(w.circuit ? { circuit: w.circuit } : {}),
    items: w.items.map(it => {
      const ws = it.sets.filter(s => !s.warm);
      return {
        exId: it.exId, sets: Math.max(1, ws.length), reps: ws[0]?.reps || 10, rest: it.rest,
        ...(it.gear ? { gear: it.gear, start: ws[0]?.kg ?? 0 } : {}), ...(it.note ? { note: it.note } : {}),
      };
    }),
  };
}

/**
 * Circuit : ce qui vient après la série cochée de l'exercice i. On cherche la série la moins
 * avancée en partant de l'exercice suivant ; roundEnd dit qu'on recommence un tour (repos long).
 * null quand tout est fait.
 */
export function nextInCircuit(w: Workout, i: number): { index: number; round: number; roundEnd: boolean } | null {
  const left = w.items.map((it, j) => ({ j, k: it.sets.findIndex(s => !s.done) })).filter(x => x.k >= 0);
  if (!left.length) return null;
  const round = Math.min(...left.map(x => x.k));
  const now = left.filter(x => x.k === round);
  const next = now.find(x => x.j > i) ?? now[0];
  return { index: next.j, round: round + 1, roundEnd: next.j <= i };
}

export type Best = { e1rm: number; maxKg: number; maxReps: number; bestVolume: number; sessions: number; lastAt: number };
/** Meilleures valeurs pour un exercice sur l'historique donné. */
export function bestOf(history: Workout[], exId: string): Best {
  const b: Best = { e1rm: 0, maxKg: 0, maxReps: 0, bestVolume: 0, sessions: 0, lastAt: 0 };
  for (const w of history) {
    let did = false;
    for (const it of w.items) {
      if (it.exId !== exId) continue;
      const ws = workSets(it); if (!ws.length) continue;
      did = true;
      for (const s of ws) {
        b.e1rm = Math.max(b.e1rm, e1rm(s.kg, s.reps));
        b.maxKg = Math.max(b.maxKg, s.kg);
        b.maxReps = Math.max(b.maxReps, s.reps);
      }
      b.bestVolume = Math.max(b.bestVolume, itemVolume(it));
    }
    if (did) { b.sessions++; b.lastAt = Math.max(b.lastAt, w.startedAt); }
  }
  return b;
}

export type RecordKind = "e1rm" | "kg" | "reps";
export type NewRecord = { exId: string; kind: RecordKind; value: number; previous: number };
/**
 * Records battus par une séance, comparés aux séances précédentes. Un exercice fait pour la
 * première fois ne compte pas comme record. En poids du corps sans lest on regarde les reps,
 * en gainage la durée.
 */
export function newRecords(w: Workout, history: Workout[], byId: ExLookup): NewRecord[] {
  const before = history.filter(h => h.id !== w.id && h.startedAt < w.startedAt);
  const out: NewRecord[] = [];
  const seen = new Set<string>();
  for (const it of w.items) {
    if (seen.has(it.exId) || byId(it.exId)?.fixed) continue; seen.add(it.exId);
    const prev = bestOf(before, it.exId);
    if (!prev.sessions) continue;
    const now = bestOf([{ ...w, items: w.items.filter(i => i.exId === it.exId) }], it.exId);
    if (!now.sessions) continue;
    const kind = byId(it.exId)?.kind ?? "charge";
    if (kind === "charge" || now.maxKg > 0) {
      if (now.e1rm > prev.e1rm && prev.e1rm > 0) out.push({ exId: it.exId, kind: "e1rm", value: now.e1rm, previous: prev.e1rm });
      else if (now.maxKg > prev.maxKg) out.push({ exId: it.exId, kind: "kg", value: now.maxKg, previous: prev.maxKg });
    } else if (now.maxReps > prev.maxReps) {
      out.push({ exId: it.exId, kind: "reps", value: now.maxReps, previous: prev.maxReps });
    }
  }
  return out;
}

/** Une valeur par séance pour un exercice, de la plus ancienne à la plus récente. */
export function exerciseSeries(history: Workout[], exId: string): { at: number; e1rm: number; maxKg: number; maxReps: number; volume: number }[] {
  return [...history].sort((a, b) => a.startedAt - b.startedAt).flatMap(w => {
    const b = bestOf([w], exId);
    return b.sessions ? [{ at: w.startedAt, e1rm: b.e1rm, maxKg: b.maxKg, maxReps: b.maxReps, volume: b.bestVolume }] : [];
  });
}

/**
 * Coche ou décoche une série. Une série cochée recopie sa charge sur les suivantes encore vides et
 * donne le repos à lancer. next : série suivante à enchaîner (même exercice, ou suivant en circuit).
 */
export function checkSet(w: Workout, i: number, k: number, byId: ExLookup): { w: Workout; rest?: { sec: number; label: string }; next?: { i: number; k: number } } {
  const it = w.items[i], s = it.sets[k];
  const sets = it.sets.map((x, j) => {
    if (j === k) return { ...x, done: !x.done };
    return !s.done && s.kg > 0 && j > k && !x.done && x.kg === 0 ? { ...x, kg: s.kg } : x;
  });
  const after = { ...w, items: w.items.map((x, j) => (j === i ? { ...x, sets } : x)) };
  if (s.done) return { w: after };
  const name = (j: number) => byId(w.items[j].exId)?.name ?? "";
  if (w.circuit) {
    const n = nextInCircuit(after, i);
    if (!n) return { w: after, rest: { sec: w.circuit, label: "Circuit terminé" } };
    return { w: after, rest: { sec: n.roundEnd ? w.circuit : it.rest, label: `Tour ${n.round} : ${name(n.index)}` }, next: { i: n.index, k: n.round - 1 } };
  }
  const left = sets.findIndex(x => !x.done);
  return left < 0 ? { w: after, rest: { sec: it.rest, label: "Exercice suivant" } } : { w: after, rest: { sec: it.rest, label: `${name(i)}, série ${left + 1}` }, next: { i, k: left } };
}

/** Minuteur affiché en bas : repos, ou série chronométrée (work). then : série chronométrée à lancer après le repos. */
export type Timer = { endAt: number; total: number; label: string; work?: { i: number; k: number; exId: string; sides?: boolean }; then?: { i: number; k: number } };
export type TimerPhase = "prep" | "work" | "side2" | "rest" | "done";
/** Où en est le minuteur, et les secondes à afficher pour cette phase. */
export function timerPhase(t: Timer, now: number): { phase: TimerPhase; left: number } {
  const left = restLeft(t.endAt, now);
  if (left === 0) return { phase: "done", left };
  if (!t.work) return { phase: "rest", left };
  if (left > t.total) return { phase: "prep", left: left - t.total };
  if (!t.work.sides) return { phase: "work", left };
  return left > t.total / 2 ? { phase: "work", left: left - t.total / 2 } : { phase: "side2", left };
}

/** Secondes restantes d'un repos qui finit à endAt (horodatage), jamais négatif. */
export function restLeft(endAt: number, now: number): number {
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

/** Nombre saisi au clavier français ou anglais (« 62,5 » ou « 62.5 »). NaN si vide. */
export function parseNum(v: string): number {
  const s = v.trim().replace(",", ".");
  return s === "" ? NaN : Number(s);
}

export function formatKg(kg: number): string {
  return (Math.round(kg * 100) / 100).toString().replace(".", ",");
}

export function formatTonnage(kg: number): string {
  return kg >= 1000 ? (Math.round(kg / 100) / 10).toString().replace(".", ",") + " t" : Math.round(kg) + " kg";
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
