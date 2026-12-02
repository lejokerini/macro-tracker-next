import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_PROGRAMS, BUILTIN_TEMPLATES, EXERCISE_BY_ID, INCREMENT } from "../data/exercises.ts";
import { nextInProgram, planWorkout, plannedItem, programWeekCount, roundTo, suggestTarget } from "./muscu-progress.ts";
import { mergeMuscu, readLocalMuscu, sameMuscu, writeLocalMuscu, EMPTY_MUSCU } from "./muscu-sync.ts";
import type { Workout } from "./workout.ts";

const ex = (id: string) => EXERCISE_BY_ID[id];
const day = 86_400_000;
let n = 0;
const W = (daysAgo: number, exId: string, sets: [number, number][], templateId?: string): Workout => ({
  id: "w" + ++n, name: "s", ...(templateId ? { templateId } : {}), startedAt: 100 * day - daysAgo * day, endedAt: 100 * day - daysAgo * day + 3600_000,
  items: [{ exId, rest: 90, sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) }],
});
const NOW = 100 * day;

test("arrondi au saut de charge", () => {
  assert.equal(roundTo(81.3, 2.5), 82.5);
  assert.equal(roundTo(72, 2.5), 72.5);
  assert.equal(roundTo(9.04, 0), 9);
});

test("reps fixes : on monte la charge quand tout est réussi, sinon on garde", () => {
  const h = [W(2, "squat", [[80, 5], [80, 5], [80, 5]])];
  const up = suggestTarget(h, ex("squat"), { reps: 5, sets: 3 }, 2.5, NOW);
  assert.equal(up.kind, "up"); assert.equal(up.kg, 82.5); assert.equal(up.reps, 5);
  const miss = suggestTarget([W(2, "squat", [[80, 5], [80, 5], [80, 4]])], ex("squat"), { reps: 5, sets: 3 }, 2.5, NOW);
  assert.equal(miss.kind, "same"); assert.equal(miss.kg, 80);
  const short = suggestTarget([W(2, "squat", [[80, 5], [80, 5]])], ex("squat"), { reps: 5, sets: 3 }, 2.5, NOW);
  assert.equal(short.kind, "same", "2 séries sur 3 ne suffisent pas");
});

test("fourchette : on gagne des reps, puis de la charge", () => {
  const mid = suggestTarget([W(2, "rowing-barre", [[50, 10], [50, 9], [50, 9]])], ex("rowing-barre"), { reps: 8, repsMax: 12, sets: 3 }, 2.5, NOW);
  assert.deepEqual([mid.kind, mid.kg, mid.reps, mid.repsMax], ["reps", 50, 10, 12]);
  const top = suggestTarget([W(2, "rowing-barre", [[50, 12], [50, 12], [50, 12]])], ex("rowing-barre"), { reps: 8, repsMax: 12, sets: 3 }, 2.5, NOW);
  assert.deepEqual([top.kind, top.kg, top.reps], ["up", 52.5, 8]);
});

test("deux échecs à la même charge : on redescend de 10 %", () => {
  const h = [W(5, "dc-barre", [[80, 5], [80, 3], [80, 3]]), W(2, "dc-barre", [[80, 4], [80, 3], [80, 3]])];
  const t = suggestTarget(h, ex("dc-barre"), { reps: 5, sets: 3 }, 2.5, NOW);
  assert.deepEqual([t.kind, t.kg], ["deload", 72.5]);
  const once = suggestTarget([W(2, "dc-barre", [[80, 4], [80, 3], [80, 3]])], ex("dc-barre"), { reps: 5, sets: 3 }, 2.5, NOW);
  assert.equal(once.kind, "same");
});

test("poids du corps, gainage et première fois", () => {
  const pdc = suggestTarget([W(2, "traction", [[0, 8], [0, 7]])], ex("traction"), { reps: 6, repsMax: 10, sets: 2 }, 2.5, NOW);
  assert.deepEqual([pdc.kind, pdc.reps], ["reps", 8]);
  const pdcTop = suggestTarget([W(2, "traction", [[0, 10], [0, 10]])], ex("traction"), { reps: 6, repsMax: 10, sets: 2 }, 2.5, NOW);
  assert.equal(pdcTop.reps, 11);
  const plank = suggestTarget([W(2, "planche", [[0, 40], [0, 40], [0, 40]])], ex("planche"), { reps: 40, sets: 3 }, 0, NOW);
  assert.deepEqual([plank.kind, plank.reps], ["up", 45]);
  assert.equal(suggestTarget([], ex("squat"), { reps: 5, sets: 3 }, 2.5, NOW).kind, "first");
});

test("séance préparée depuis un modèle", () => {
  const h = [W(2, "squat", [[80, 5], [80, 5], [80, 5]])];
  const w = planWorkout(BUILTIN_TEMPLATES[0], h, ex, e => INCREMENT[e.equipment], NOW, "x");
  assert.equal(w.items[0].sets.length, 3);
  assert.ok(w.items[0].sets.every(s => s.kg === 82.5 && s.reps === 5 && !s.done));
  assert.equal(w.items[1].target?.kind, "first");
  const free = plannedItem(h, ex("squat"), 2.5, 120, NOW);
  assert.equal(free.sets.length, 3); assert.equal(free.sets[0].kg, 82.5);
});

test("programme : séance suivante dans l'ordre", () => {
  const p = BUILTIN_PROGRAMS[0];
  assert.equal(nextInProgram(p, []).templateId, "fb-a");
  const h = [W(4, "squat", [[80, 5]], "fb-a"), W(2, "sdt", [[100, 5]], "fb-b"), W(1, "curl-barre", [[20, 10]])];
  assert.equal(nextInProgram(p, h).templateId, "fb-a");
  assert.equal(nextInProgram(p, h.slice(0, 1)).templateId, "fb-b");
  assert.equal(programWeekCount(p, h, NOW), 2);
});

test("fusion entre appareils : union, suppressions et version la plus récente", () => {
  const a = { ...EMPTY_MUSCU, history: [W(3, "squat", [[80, 5]])], program: "p-fb", programAt: 10 };
  const shared = W(2, "squat", [[82.5, 5]]);
  const b = { ...EMPTY_MUSCU, history: [shared, W(1, "dc-barre", [[60, 8]])], deleted: [a.history[0].id], program: "p-hb", programAt: 20 };
  const m = mergeMuscu({ ...a, history: [...a.history, { ...shared, endedAt: undefined }] }, b);
  assert.deepEqual(m.history.map(w => w.id), [shared.id, b.history[1].id]);
  assert.equal(m.history[0].endedAt, shared.endedAt);
  assert.equal(m.program, "p-hb");
  assert.ok(sameMuscu(m, mergeMuscu(m, b)));
  assert.ok(!sameMuscu(m, a as never));
  const store = new Map<string, string>();
  writeLocalMuscu({ setItem: (k, v) => store.set(k, v) }, m);
  assert.deepEqual(readLocalMuscu({ getItem: k => store.get(k) ?? null }), m);
  assert.deepEqual(mergeMuscu(null, undefined), EMPTY_MUSCU);
});
