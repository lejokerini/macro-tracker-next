import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_TEMPLATES, EXERCISES, EXERCISE_BY_ID } from "../data/exercises.ts";
import {
  bestOf, e1rm, exerciseSeries, formatDuration, formatKg, formatTonnage, inWeek, lastSets, newRecords, parseNum, prefillSets,
  restLeft, setsPerMuscle, startWorkout, templateFromWorkout, weekStart, weeklyTotals, workoutSummary, type Workout,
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
