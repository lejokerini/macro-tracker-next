// Espace coach : ce que le coach voit d'un client relié (séances, muscles, nutrition) et
// l'envoi d'une séance dans l'appli du client. Logique pure, testée dans coach-space.test.ts.
// Le client choisit de partager avec un code et peut couper le partage à tout moment.

import { BUILTIN_PROGRAMS, EXERCISE_BY_ID, gearLoads, type Template } from "../data/exercises.ts";
import { mergeMuscu, type MuscuData } from "./muscu-sync.ts";
import { newRecords, setsPerMuscle, weekStart, workoutSummary, type Workout } from "./workout.ts";
import type { SummaryDay } from "./integration.ts";

export const COACH_CODE_TTL_MS = 24 * 3600_000;
const DAY = 86_400_000;

type Doc = {
  profiles?: { id: string; firstName?: string; lastName?: string; weightKg?: number; goal?: string }[];
  activeProfileId?: string;
  weights?: { date: string; weightKg?: number; weight?: number }[];
  muscu?: Partial<MuscuData>;
};

export type ClientOverview = {
  name: string;
  weightKg: number | null;
  goal: string | null;
  program: string | null;
  weekSessions: number;
  weekSets: number;
  sessions28: number;
  perMuscle: Record<string, number>;
  lastWorkouts: { name: string; at: number; minutes: number; sets: number; volume: number; records: number; exercises: string[] }[];
  coachTemplates: { id: string; name: string }[];
  nutrition: { days: SummaryDay[]; avgKcal: number | null; avgProtein: number | null; targetKcal: number | null; targetProtein: number | null; loggedDays: number };
};

const byId = (id: string) => EXERCISE_BY_ID[id];

export function clientOverview(doc: Doc, nutritionDays: SummaryDay[], now: number): ClientOverview {
  const profile = (doc.profiles || []).find(p => p.id === doc.activeProfileId) ?? (doc.profiles || [])[0];
  const m = mergeMuscu(doc.muscu, null);
  const history = m.history;
  const start = weekStart(now);
  const week = history.filter(w => w.startedAt >= start && w.startedAt <= now);
  const weekSets = week.reduce((a, w) => a + workoutSummary(w, byId).sets, 0);
  const sorted = [...history].sort((a, b) => b.startedAt - a.startedAt);
  const lastWeight = [...(doc.weights || [])].sort((a, b) => b.date.localeCompare(a.date))[0];
  const complete = nutritionDays.filter(d => d.complete);
  const avg = (f: (d: SummaryDay) => number) => (complete.length ? Math.round(complete.reduce((a, d) => a + f(d), 0) / complete.length) : null);
  const target = nutritionDays.find(d => d.targets)?.targets;
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ").trim();
  return {
    name,
    weightKg: lastWeight ? Number(lastWeight.weightKg ?? lastWeight.weight) || null : profile?.weightKg ?? null,
    goal: profile?.goal ?? null,
    program: BUILTIN_PROGRAMS.find(p => p.id === m.program)?.name ?? null,
    weekSessions: week.length,
    weekSets,
    sessions28: history.filter(w => w.startedAt > now - 28 * DAY && w.startedAt <= now).length,
    perMuscle: setsPerMuscle(week, byId) as Record<string, number>,
    lastWorkouts: sorted.slice(0, 8).map(w => {
      const s = workoutSummary(w, byId);
      return { name: w.name, at: w.startedAt, minutes: s.minutes, sets: s.sets, volume: Math.round(s.volume), records: newRecords(w, history, byId).length, exercises: w.items.map(i => byId(i.exId)?.name ?? i.exId) };
    }),
    coachTemplates: m.templates.filter(t => t.from).map(t => ({ id: t.id, name: t.name })),
    nutrition: { days: nutritionDays, avgKcal: avg(d => d.energy), avgProtein: avg(d => d.protein), targetKcal: target?.energy ?? null, targetProtein: target?.protein ?? null, loggedDays: complete.length },
  };
}

/** Échauffement envoyé en texte : une ancienne version de l'appli ne sait afficher que ça. */
const warmupText = (v: Template["warmup"]): string[] =>
  (Array.isArray(v) ? v : []).flatMap(l => (typeof l === "string" ? [l] : l && EXERCISE_BY_ID[l.exId] ? [`${EXERCISE_BY_ID[l.exId].name} : ${l.dose}`] : []));
/** Lignes d'échauffement ou de retour au calme : texte court seulement. */
const lines = (v: unknown): string[] => (Array.isArray(v) ? v.filter((l): l is string => typeof l === "string").slice(0, 12).map(l => l.slice(0, 200)) : []);

/** Ajoute (ou remplace) une séance envoyée par le coach dans les données du client. */
export function withCoachTemplate(muscu: Partial<MuscuData> | undefined, tpl: Template, coachName: string, id: string, at: number): MuscuData {
  const clean: Template = {
    id, at, name: tpl.name.slice(0, 80), from: coachName.slice(0, 60), note: tpl.note?.slice(0, 300),
    ...(tpl.circuit ? { circuit: clamp(tpl.circuit, 15, 600) } : {}),
    ...(lines(warmupText(tpl.warmup)).length ? { warmup: lines(warmupText(tpl.warmup)) } : {}),
    ...(lines(tpl.cooldown).length ? { cooldown: lines(tpl.cooldown) } : {}),
    items: tpl.items.filter(i => EXERCISE_BY_ID[i.exId]).slice(0, 20).map(i => ({
      exId: i.exId, sets: clamp(i.sets, 1, 10), reps: clamp(i.reps, 1, 300), rest: clamp(i.rest, 15, 600),
      ...(i.repsMax && i.repsMax > i.reps ? { repsMax: clamp(i.repsMax, 1, 300) } : {}),
      ...(gearLoads(i.gear) ? { gear: i.gear, start: clamp(i.start ?? 0, 0, 500) } : {}),
      ...(typeof i.note === "string" && i.note ? { note: i.note.slice(0, 200) } : {}),
    })),
  };
  const base = mergeMuscu(muscu, null);
  return { ...base, templates: [...base.templates.filter(t => t.id !== id), clean] };
}

/** Retire une séance envoyée par le coach (le client la verra disparaître). */
export function withoutCoachTemplate(muscu: Partial<MuscuData> | undefined, id: string): MuscuData {
  const base = mergeMuscu(muscu, null);
  return { ...base, templates: base.templates.filter(t => t.id !== id), deleted: [...base.deleted, id] };
}

function clamp(v: number, lo: number, hi: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

export function emailName(email: string | null | undefined): string {
  return (email || "").split("@")[0] || "Coach";
}

export type { Workout };
