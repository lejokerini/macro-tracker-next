// Progression automatique des charges et programmes de séances, en logique pure (testée dans
// muscu-progress.test.ts). Règles simples et connues :
// - reps fixes (ex. 3 × 5) : toutes les séries réussies → on ajoute le plus petit saut de charge ;
// - fourchette (ex. 3 × 8 à 12) : on gagne des reps jusqu'au haut de la fourchette, puis on monte
//   la charge et on repart du bas ;
// - deux séances de suite sous le minimum à la même charge → on redescend d'environ 10 % ;
// - poids du corps sans lest : une rep de plus ; gainage : 5 secondes de plus ;
// - programme par cycles : une semaine = un tour complet des séances, la semaine de récupération
//   ne compte pas pour la progression ;
// - matériel à charge fixe (gear) : on passe à la charge suivante qu'on possède, jamais entre deux.

import { gearLoads, type CycleWeek, type Exercise, type Load, type Program, type Template, type TemplateItem } from "../data/exercises.ts";
import { lastSets, prefillSets, workSets, type SetEntry, type Target, type Workout, type WorkoutItem } from "./workout.ts";

export type { Target };

const fmt = (kg: number) => (Math.round(kg * 100) / 100).toString().replace(".", ",");

export function roundTo(kg: number, inc: number): number {
  if (!(inc > 0)) return Math.round(kg * 10) / 10;
  return Math.round(Math.round(kg / inc) * inc * 100) / 100;
}

/** Les n dernières séances (les plus récentes d'abord) où l'exercice a des séries de travail. */
function recentSessions(history: Workout[], exId: string, before: number, n: number): SetEntry[][] {
  const out: SetEntry[][] = [];
  for (const w of [...history].sort((a, b) => b.startedAt - a.startedAt)) {
    if (w.startedAt >= before || w.light) continue;
    const sets = w.items.filter(i => i.exId === exId).flatMap(workSets);
    if (sets.length) out.push(sets);
    if (out.length >= n) break;
  }
  return out;
}

/** Objectif avec un matériel à charge fixe (loads : charges possibles, de la plus légère à la plus lourde). */
function fixedLoadTarget(last: SetEntry[] | undefined, prev: SetEntry[] | undefined, item: { reps: number; repsMax?: number; sets: number; start?: number }, loads: Load[]): Target {
  const low = item.reps, high = item.repsMax && item.repsMax > low ? item.repsMax : undefined, top = high ?? low;
  const goal = (l: Load, reps: number, kind: Target["kind"], text: string): Target =>
    ({ kg: l.kg, load: l.label, reps, repsMax: high && high > reps ? high : undefined, kind, text });
  if (!last) return goal(loads.find(l => l.kg === item.start) ?? loads[0], low, "first", loads.length > 1 ? "Première fois : si c'est trop facile ou trop dur, change la charge." : "Première fois : note les reps que tu tiens proprement.");

  const kg = Math.max(...last.map(s => s.kg));
  let i = loads.length - 1;
  while (i > 0 && loads[i].kg > kg) i--;
  const cur = loads[i];
  if (cur.kg !== kg) return goal(cur, low, "same", "La dernière fois, tu avais une autre charge : voici la plus proche avec ce matériel.");

  const atKg = last.filter(s => s.kg === kg);
  const minReps = Math.min(...atKg.map(s => s.reps));
  if (atKg.length >= item.sets && minReps >= top) {
    const next = loads[i + 1];
    return next
      ? goal(next, low, "up", `Toutes les séries réussies : passe à ${next.label} et repars à ${low} reps.`)
      : goal(cur, minReps + 1, "reps", "Tu es à la charge max de ton matériel : une rep de plus, ou la version plus dure de la fiche.");
  }
  const failed = (sets?: SetEntry[]) => !!sets && Math.max(...sets.map(s => s.kg)) === kg && sets.some(s => s.kg === kg && s.reps < low);
  if (i > 0 && failed(last) && failed(prev)) return goal(loads[i - 1], low, "deload", `Deux séances sous ${low} reps : reviens à ${loads[i - 1].label} pour repartir.`);
  return goal(cur, Math.min(top, Math.max(low, minReps + 1)), "reps", `Garde la même charge et gagne des reps jusqu'à ${top}.`);
}

/**
 * Objectif du jour pour un exercice. item = la ligne du modèle (séries, reps visées,
 * fourchette) ; sans modèle, on reprend les reps de la dernière fois.
 */
export function suggestTarget(history: Workout[], ex: Exercise, item: Pick<TemplateItem, "reps" | "repsMax" | "sets" | "gear" | "start"> | null, inc: number, before = Infinity): Target {
  const [last, prev] = recentSessions(history, ex.id, before, 2);
  if (ex.fixed) return { kg: 0, reps: item?.reps ?? last?.[0].reps ?? 30, kind: "same", text: ex.kind === "temps" ? "Durée fixe : soigne la qualité, pas la durée." : "Mobilité : soigne l'amplitude, pas le nombre." };
  const loads = gearLoads(item?.gear);
  if (item && loads) return fixedLoadTarget(last, prev, item, loads);
  const low = item?.reps ?? (last ? Math.min(...last.map(s => s.reps)) : ex.kind === "temps" ? 30 : 10);
  const high = item?.repsMax && item.repsMax > low ? item.repsMax : undefined;
  const top = high ?? low;
  if (!last) return { kg: 0, reps: low, repsMax: high, kind: "first", text: "Première fois : choisis une charge que tu tiens proprement." };

  const kg = Math.max(...last.map(s => s.kg));
  const atKg = last.filter(s => s.kg === kg);
  const minReps = Math.min(...atKg.map(s => s.reps));
  // Réussi = assez de séries à la charge du jour, toutes au haut de la fourchette.
  const allTop = atKg.length >= (item?.sets ?? 1) && atKg.every(s => s.reps >= top);

  if (ex.kind === "temps") {
    return allTop
      ? { kg: 0, reps: top + 5, kind: "up", text: `Toutes les séries tenues : vise ${top + 5} s.` }
      : { kg: 0, reps: top, kind: "same", text: `Vise ${top} s sur chaque série.` };
  }

  // Poids du corps sans lest, ou matériel sans charge réglable : on progresse en reps.
  if (kg === 0 || !(inc > 0)) {
    const best = Math.max(...last.map(s => s.reps));
    return allTop || !item
      ? { kg, reps: Math.max(best, low) + 1, repsMax: high, kind: "reps", text: `Une rep de plus que la dernière fois : ${Math.max(best, low) + 1}.` }
      : { kg, reps: Math.min(top, minReps + 1), repsMax: high, kind: "reps", text: `Gagne une rep par série jusqu'à ${top}.` };
  }

  if (allTop) {
    const next = roundTo(kg + inc, inc);
    return { kg: next, reps: low, repsMax: high, kind: "up", text: `Toutes les séries réussies : +${fmt(next - kg)} kg, ${high ? `repars à ${low} reps` : `${low} reps`}.` };
  }

  const failed = (sets: SetEntry[] | undefined) => !!sets && sets.some(s => s.kg >= kg && s.reps < low);
  if (failed(last) && failed(prev) && Math.max(...prev!.map(s => s.kg)) === kg) {
    const down = Math.max(inc, roundTo(kg * 0.9, inc));
    return { kg: down, reps: low, repsMax: high, kind: "deload", text: `Deux séances sous ${low} reps à ${fmt(kg)} kg : redescends à ${fmt(down)} kg pour repartir.` };
  }

  if (high) return { kg, reps: Math.min(high, Math.max(low, minReps + 1)), repsMax: high, kind: "reps", text: `Garde ${fmt(kg)} kg et gagne des reps jusqu'à ${high}.` };
  return { kg, reps: low, kind: "same", text: `Garde ${fmt(kg)} kg et vise ${low} reps sur toutes les séries.` };
}

/** Séries pré-remplies avec l'objectif : la charge proposée sur chaque série. */
export function targetSets(t: Target, count: number): SetEntry[] {
  return Array.from({ length: Math.max(1, count) }, () => ({ kg: t.kg, reps: t.reps, done: false }));
}

export type PlannedItem = WorkoutItem;

/** Nombre de séries d'une ligne pour la semaine du cycle. */
export function cycleSets(i: Pick<TemplateItem, "sets" | "key">, week?: CycleWeek): number {
  if (!week) return i.sets;
  return week.light ? Math.max(1, Math.round(i.sets * 0.6)) : i.sets + (i.key ? week.keySets : 0);
}

/** Prépare une séance à partir d'un modèle, avec un objectif par exercice. cycle : semaine en cours du programme suivi. */
export function planWorkout(tpl: Template, history: Workout[], byId: (id: string) => Exercise | undefined, inc: (ex: Exercise) => number, now: number, id: string, cycle?: CyclePosition | null): Workout & { items: PlannedItem[] } {
  const week = cycle?.week;
  return {
    id, startedAt: now, name: tpl.name, templateId: tpl.id, ...(tpl.circuit ? { circuit: tpl.circuit } : {}),
    ...(cycle ? { phase: cycleText(cycle) } : {}), ...(week?.light ? { light: true } : {}),
    items: tpl.items.map(i => {
      const ex = byId(i.exId), count = cycleSets(i, week);
      if (!ex) return { exId: i.exId, rest: i.rest, sets: prefillSets(history, i.exId, count, i.reps) };
      let target = suggestTarget(history, ex, i, inc(ex), now);
      if (week?.light && !ex.fixed) target = { ...target, reps: ex.kind === "temps" ? Math.max(3, Math.round(i.reps * 0.7)) : i.reps, repsMax: undefined, kind: "same", text: "Semaine de récupération : reste loin de l'échec, la progression reprend la semaine prochaine." };
      const sets = target.kind === "first" && !target.load ? prefillSets(history, i.exId, count, i.reps) : targetSets(target, count);
      return { exId: i.exId, rest: i.rest, sets, target, ...(i.gear ? { gear: i.gear } : {}), ...(i.note ? { note: i.note } : {}) };
    }),
  };
}

/** Objectif pour un exercice ajouté à la main : séries de la dernière fois, charge ajustée. */
export function plannedItem(history: Workout[], ex: Exercise, inc: number, rest: number, now: number): PlannedItem {
  const last = lastSets(history, ex.id, now);
  const target = suggestTarget(history, ex, null, inc, now);
  const count = last.length || 3;
  return { exId: ex.id, rest, target, sets: target.kind === "first" ? Array.from({ length: count }, () => ({ reps: target.reps, kg: 0, done: false })) : targetSets(target, count) };
}

/** Prochaine séance d'un programme : celle qui suit la dernière faite parmi ses modèles. */
export function nextInProgram(p: Program, history: Workout[]): { templateId: string; index: number; lastAt: number } {
  const last = [...history].sort((a, b) => b.startedAt - a.startedAt).find(w => w.templateId && p.templateIds.includes(w.templateId));
  if (!last) return { templateId: p.templateIds[0], index: 0, lastAt: 0 };
  const i = (p.templateIds.indexOf(last.templateId!) + 1) % p.templateIds.length;
  return { templateId: p.templateIds[i], index: i, lastAt: last.startedAt };
}

export type CyclePosition = { index: number; total: number; week: CycleWeek };
/** Coupure à partir de laquelle on reprend le cycle à la première semaine. */
const CYCLE_BREAK = 21 * 86_400_000;

/**
 * Semaine du cycle pour la prochaine séance (ou pour templateId si on en choisit une autre).
 * Une semaine = un tour des séances du programme : on compte les tours, pas les jours, pour que
 * 4 ou 5 séances par semaine donnent le même cycle.
 */
export function cyclePosition(p: Program, history: Workout[], now: number, templateId?: string): CyclePosition | null {
  if (!p.cycle?.length) return null;
  const target = p.templateIds.indexOf(templateId ?? nextInProgram(p, history).templateId);
  if (target < 0) return null;
  let turn = 0, last = -1, at = 0;
  const step = (i: number, t: number) => {
    if (last >= 0 && t - at > CYCLE_BREAK) turn = 0;
    else if (last >= 0 && i <= last) turn++;
    last = i; at = t;
  };
  for (const w of [...history].sort((a, b) => a.startedAt - b.startedAt)) {
    const i = w.templateId && w.startedAt < now ? p.templateIds.indexOf(w.templateId) : -1;
    if (i >= 0) step(i, w.startedAt);
  }
  step(target, now);
  const index = turn % p.cycle.length;
  return { index, total: p.cycle.length, week: p.cycle[index] };
}

export function cycleText(c: CyclePosition): string {
  return `Semaine ${c.index + 1} sur ${c.total}, ${c.week.name.toLowerCase()} : ${c.week.text}`;
}

/** Séances du programme faites sur les 7 derniers jours. */
export function programWeekCount(p: Program, history: Workout[], now: number): number {
  return history.filter(w => w.templateId && p.templateIds.includes(w.templateId) && w.startedAt > now - 7 * 86_400_000 && w.startedAt <= now).length;
}
