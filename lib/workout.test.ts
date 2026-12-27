import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_TEMPLATES, EXERCISES, EXERCISE_BY_ID } from "../data/exercises.ts";
import {
  bestOf, e1rm, exerciseSeries, formatDuration, formatKg, formatTonnage, inWeek, lastSets, newRecords, parseNum, prefillSets,
  restLeft, setsPerMuscle, startWorkout, templateFromWorkout, weekStart, weeklyTotals, workoutSummary, type Workout, checkSet, nextInCircuit, timerPhase,
} from "./workout.ts";

const byId = (id: string) => EXERCISE_BY_ID[id];
const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h).getTime();
const done = (kg: number, reps: number, warm = false) => ({ kg, reps, done: true, warm });

const w1: Workout = { id: "1", name: "A", startedAt: at(2026, 11, 23), endedAt: at(2026, 11, 23) + 55 * 60_000, items: [
  { exId: "squat", rest: 150, sets: [done(40, 5, true), done(80, 5), done(80, 5), { kg: 80, reps: 5, done: false }] },
  { exId: "traction", rest: 120, sets: [done(0, 8), done(0, 7)] },
  { exId: "planche", rest: 60, sets: [done(0, 45)] },
] };
const w2: Workout = { id: "2", name: "A", startedAt: at(2026, 11, 30), endedAt: at(2026, 11, 30) + 60 * 60_000, items: [
  { exId: "squat", rest: 150, sets: [done(82.5, 5), done(82.5, 5), done(82.5, 4)] },
  { exId: "traction", rest: 120, sets: [done(0, 9), done(0, 8)] },
  { exId: "dc-barre", rest: 150, sets: [done(60, 8)] },
] };

test("bibliothèque cohérente", () => {
  const ids = new Set(EXERCISES.map(e => e.id));
  assert.equal(ids.size, EXERCISES.length);
  for (const t of BUILTIN_TEMPLATES) for (const i of t.items) assert.ok(ids.has(i.exId), `${t.id} → ${i.exId}`);
  for (const e of EXERCISES) { assert.ok(e.primary.length > 0, e.id); assert.ok(e.cues.length > 0, e.id); }
});

test("1RM estimé", () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(e1rm(80, 5), 93.3);
  assert.equal(e1rm(80, 15), 0);
  assert.equal(e1rm(0, 5), 0);
});

test("résumé d'une séance : échauffement et séries non cochées exclus, gainage sans tonnage", () => {
  const s = workoutSummary(w1, byId);
  assert.deepEqual(s, { exercises: 3, sets: 5, reps: 25, volume: 800, minutes: 55 });
});

test("séries par muscle : 1 en principal, 0,5 en secondaire", () => {
  const m = setsPerMuscle([w1], byId);
  assert.equal(m.quadriceps, 2);
  assert.equal(m.dos, 2);
  assert.equal(m.biceps, 1);
  assert.equal(m.abdos, 1 + 1); // planche 1 + squat 2 × 0,5
});

test("semaines du lundi au dimanche", () => {
  assert.equal(weekStart(at(2026, 12, 2)), new Date(2026, 10, 30).getTime());
  assert.deepEqual(inWeek([w1, w2], at(2026, 12, 6, 23)).map(w => w.id), ["2"]);
  const t = weeklyTotals([w1, w2], byId, at(2026, 12, 2), 3);
  assert.deepEqual(t.map(x => x.count), [0, 1, 1]);
  assert.equal(t[2].volume, 82.5 * 14 + 480);
});

test("pré-remplissage avec la dernière performance", () => {
  assert.deepEqual(lastSets([w1, w2], "squat").map(s => s.kg), [82.5, 82.5, 82.5]);
  assert.deepEqual(lastSets([w1, w2], "squat", w2.startedAt).map(s => s.kg), [80, 80]);
  const p = prefillSets([w1], "squat", 3, 8);
  assert.deepEqual(p, [{ reps: 5, kg: 80, done: false }, { reps: 5, kg: 80, done: false }, { reps: 5, kg: 80, done: false }]);
  assert.deepEqual(prefillSets([], "presse", 2, 12), [{ reps: 12, kg: 0, done: false }, { reps: 12, kg: 0, done: false }]);
  const s = startWorkout(BUILTIN_TEMPLATES[0], [w1], 5, "x");
  assert.equal(s.items[0].sets[0].kg, 80);
  assert.equal(s.items.length, BUILTIN_TEMPLATES[0].items.length);
  assert.deepEqual(startWorkout(null, [], 5, "y").items, []);
});

test("modèle depuis une séance", () => {
  const t = templateFromWorkout(w1, "Ma séance", "t1");
  assert.deepEqual(t.items[0], { exId: "squat", sets: 3, reps: 5, rest: 150 });
});

test("records : charge, 1RM et reps au poids du corps, pas à la première fois", () => {
  const r = newRecords(w2, [w1, w2], byId);
  assert.deepEqual(r, [
    { exId: "squat", kind: "e1rm", value: 96.3, previous: 93.3 },
    { exId: "traction", kind: "reps", value: 9, previous: 8 },
  ]);
  assert.deepEqual(newRecords(w1, [w1, w2], byId), []);
  const b = bestOf([w1, w2], "squat");
  assert.equal(b.maxKg, 82.5); assert.equal(b.sessions, 2); assert.equal(b.bestVolume, 1155);
  assert.deepEqual(exerciseSeries([w2, w1], "traction").map(p => p.maxReps), [8, 9]);
});

test("repos et formats", () => {
  assert.equal(restLeft(10_500, 10_000), 1);
  assert.equal(restLeft(9_000, 10_000), 0);
  assert.equal(parseNum("62,5"), 62.5);
  assert.ok(Number.isNaN(parseNum(" ")));
  assert.equal(formatKg(62.5), "62,5");
  assert.equal(formatTonnage(12345), "12,3 t");
  assert.equal(formatTonnage(800), "800 kg");
  assert.equal(formatDuration(95), "1:35");
});

test("circuit : exercice suivant, puis nouveau tour avec le repos long", () => {
  const set = (done: boolean) => ({ kg: 0, reps: 10, done });
  const w = (...done: boolean[][]) => ({ id: "c", name: "c", startedAt: 0, circuit: 90, items: done.map((d, i) => ({ exId: "e" + i, rest: 20, sets: d.map(set) })) });
  assert.deepEqual(nextInCircuit(w([true, false], [false, false], [false, false]), 0), { index: 1, round: 1, roundEnd: false });
  assert.deepEqual(nextInCircuit(w([true, false], [true, false], [true, false]), 2), { index: 0, round: 2, roundEnd: true });
  // Un exercice sauté est rattrapé avant de passer au tour suivant.
  assert.deepEqual(nextInCircuit(w([true, false], [false, false], [true, false]), 2), { index: 1, round: 1, roundEnd: true });
  assert.equal(nextInCircuit(w([true, true], [true, true]), 1), null);
});

test("étirements hors du volume et des records, matériel gardé dans un modèle enregistré", () => {
  const w = (id: string, at: number, reps: number) => ({ id, name: "m", startedAt: at, endedAt: at + 1, circuit: 90, items: [
    { exId: "etirement-hanche", rest: 15, sets: [{ kg: 0, reps, done: true }] },
    { exId: "pompes", rest: 20, gear: "gilet5" as const, note: "Lentement", sets: [{ kg: 5, reps: 12, done: true }] },
  ] });
  const by = (id: string) => EXERCISE_BY_ID[id];
  assert.equal(setsPerMuscle([w("a", 1, 45)], by).quadriceps, undefined);
  assert.equal(setsPerMuscle([w("a", 1, 45)], by).pecs, 1);
  assert.deepEqual(newRecords(w("b", 2, 60), [w("a", 1, 45), w("b", 2, 60)], by), []);
  const t = templateFromWorkout(w("a", 1, 45), "Mon circuit", "t");
  assert.equal(t.circuit, 90);
  assert.deepEqual(t.items[1], { exId: "pompes", sets: 1, reps: 12, rest: 20, gear: "gilet5", start: 5, note: "Lentement" });
});

test("cocher une série : charge recopiée, repos et série suivante", () => {
  const w: Workout = { id: "k", name: "k", startedAt: 0, items: [
    { exId: "pompes", rest: 90, sets: [{ kg: 5, reps: 8, done: false }, { kg: 0, reps: 8, done: false }] },
    { exId: "planche", rest: 30, sets: [{ kg: 0, reps: 30, done: false }] },
  ] };
  const a = checkSet(w, 0, 0, byId);
  assert.deepEqual(a.w.items[0].sets.map(s => [s.kg, s.done]), [[5, true], [5, false]]);
  assert.deepEqual([a.rest, a.next], [{ sec: 90, label: "Pompes, série 2" }, { i: 0, k: 1 }]);
  const b = checkSet(a.w, 0, 1, byId);
  assert.deepEqual([b.rest?.label, b.next], ["Exercice suivant", undefined]);
  const undo = checkSet(b.w, 0, 1, byId);
  assert.deepEqual([undo.w.items[0].sets[1].done, undo.rest], [false, undefined]);
  const c = checkSet({ ...w, circuit: 90 }, 0, 0, byId);
  assert.deepEqual([c.rest, c.next], [{ sec: 90, label: "Tour 1 : Gainage planche" }, { i: 1, k: 0 }]);
});

test("minuteur : préparation, travail, deuxième côté, fin", () => {
  const t = { endAt: 65_000, total: 60, label: "x", work: { i: 0, k: 0, exId: "e", sides: true } };
  assert.deepEqual(timerPhase(t, 0), { phase: "prep", left: 5 });
  assert.deepEqual(timerPhase(t, 5_000), { phase: "work", left: 30 });
  assert.deepEqual(timerPhase(t, 34_000), { phase: "work", left: 1 });
  assert.deepEqual(timerPhase(t, 35_000), { phase: "side2", left: 30 });
  assert.deepEqual(timerPhase(t, 65_000), { phase: "done", left: 0 });
  assert.equal(timerPhase({ ...t, work: undefined }, 0).phase, "rest");
});
