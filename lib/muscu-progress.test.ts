import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_PROGRAMS, BUILTIN_TEMPLATES, EXERCISE_BY_ID, INCREMENT, KIT_GROUP } from "../data/exercises.ts";
import { cyclePosition, nextInProgram, planWorkout, plannedItem, programWeekCount, roundTo, suggestTarget } from "./muscu-progress.ts";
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

test("matériel à charge fixe : on ne propose que des charges qui existent", () => {
  const item = { reps: 8, repsMax: 12, sets: 3, gear: "kb8-gilet5", start: 8 } as const;
  const go = (h: Workout[], it: Parameters<typeof suggestTarget>[2] = item, id = "bulgare-espalier") => suggestTarget(h, ex(id), it, 2.5, NOW);
  const sets = (kg: number, ...reps: number[]) => reps.map(r => [kg, r] as [number, number]);
  const first = go([]);
  assert.deepEqual([first.kind, first.kg, first.reps, first.load], ["first", 8, 8, "kettlebell (8 kg)"]);
  const up = go([W(2, "bulgare-espalier", sets(8, 12, 12, 12))]);
  assert.deepEqual([up.kind, up.kg, up.reps, up.repsMax], ["up", 13, 8, 12]);
  const more = go([W(2, "bulgare-espalier", sets(8, 11, 10, 9))]);
  assert.deepEqual([more.kind, more.kg, more.reps], ["reps", 8, 10]);
  const max = go([W(2, "bulgare-espalier", sets(13, 12, 12, 12))]);
  assert.deepEqual([max.kind, max.kg, max.reps, max.repsMax], ["reps", 13, 13, undefined], "charge max : on continue en reps");
  const down = go([W(5, "bulgare-espalier", sets(13, 8, 7, 6)), W(2, "bulgare-espalier", sets(13, 7, 7, 6))]);
  assert.deepEqual([down.kind, down.kg], ["deload", 8]);
  const other = go([W(2, "bulgare-espalier", sets(24, 12, 12, 12))]);
  assert.deepEqual([other.kind, other.kg], ["same", 13], "charge faite en salle ramenée au matériel dispo");
  const pushups = go([W(2, "pompes", sets(0, 20, 20, 20, 20))], { reps: 8, repsMax: 20, sets: 4, gear: "gilet5" }, "pompes");
  assert.deepEqual([pushups.kind, pushups.kg], ["up", 5]);
});

test("programmes espalier : matériel respecté sur chaque charge proposée", () => {
  const programs = BUILTIN_PROGRAMS.filter(p => p.group === KIT_GROUP);
  assert.equal(programs.length, 6);
  for (const p of programs) for (const id of p.templateIds) {
    const tpl = BUILTIN_TEMPLATES.find(t => t.id === id)!;
    assert.ok(tpl?.warmup?.length && tpl.cooldown?.length, id);
    // Douze séances toutes réussies d'affilée : la charge ne quitte jamais 0, 5, 8 ou 13 kg.
    const h: Workout[] = [];
    for (let k = 0; k < 12; k++) {
      const w = planWorkout(tpl, h, ex, e => INCREMENT[e.equipment], (k + 1) * day, "p" + k);
      for (const it of w.items) {
        assert.ok(["kettlebell", "espalier", "pdc"].includes(ex(it.exId).equipment), it.exId);
        for (const s of it.sets) assert.ok([0, 5, 8, 13].includes(s.kg), `${id} ${it.exId} ${s.kg}`);
      }
      h.push({ ...w, endedAt: w.startedAt + 1, items: w.items.map(it => ({ ...it, sets: it.sets.map(s => ({ ...s, reps: it.target?.repsMax ?? s.reps, done: true })) })) });
    }
    if (tpl.circuit) assert.equal(new Set(tpl.items.map(i => i.sets)).size, 1, "circuit : même nombre de tours partout");
  }
});

test("cycle de 4 semaines : un tour de séances = une semaine, la récupération ne casse pas la progression", () => {
  const p = BUILTIN_PROGRAMS.find(x => x.id === "p-esp-national")!;
  const tpl = (id: string) => BUILTIN_TEMPLATES.find(t => t.id === id)!;
  const id = "esp-nat-tirage", item = tpl(id).items[0], start = 1_800_000_000_000;
  const h: Workout[] = [], firsts: Workout[] = [];
  for (let k = 0; k < 25; k++) {
    const now = start + k * 1.4 * day, next = nextInProgram(p, h).templateId, c = cyclePosition(p, h, now)!;
    assert.equal(c.index, Math.floor(k / 5) % 4, `séance ${k}`);
    const w = planWorkout(tpl(next), h, ex, e => INCREMENT[e.equipment], now, "n" + k, c);
    if (next === id) firsts.push(w);
    h.push({ ...w, endedAt: now + 1, items: w.items.map(it => ({ ...it, sets: it.sets.map(s => ({ ...s, done: true })) })) });
  }
  assert.deepEqual(firsts.map(w => w.items[0].sets.length), [item.sets, item.sets + 1, item.sets + 1, Math.round(item.sets * 0.6), item.sets]);
  assert.deepEqual(firsts.map(w => w.items[2].sets.length), [4, 4, 4, 2, 4], "les autres exercices gardent leurs séries");
  assert.deepEqual(firsts.map(w => !!w.light), [false, false, false, true, false]);
  assert.match(firsts[3].phase!, /^Semaine 4 sur 4, récupération/);
  // Sans la semaine de récupération, l'objectif continue là où la semaine 3 s'était arrêtée.
  assert.equal(firsts[3].items[0].target!.reps, item.reps);
  assert.equal(firsts[4].items[0].target!.reps, firsts[2].items[0].target!.reps + 1);

  const done = (tid: string, at: number): Workout => ({ id: tid + at, name: tid, templateId: tid, startedAt: at, endedAt: at + 1, items: [] });
  const four = [0, 1, 2, 3].map(i => done(p.templateIds[i], start + i * day));
  assert.equal(cyclePosition(p, four, start + 7 * day, id)!.index, 1, "5e séance sautée : la semaine suivante commence quand même");
  assert.equal(cyclePosition(p, four, start + 40 * day, id)!.index, 0, "longue coupure : on repart à la première semaine");
  assert.equal(cyclePosition(BUILTIN_PROGRAMS[0], four, start), null);
  assert.equal(cyclePosition(p, four, start, "fb-a"), null, "séance hors programme");
});

test("niveau national : mobilité des ischios à chaque échauffement, une fois les muscles chauds", () => {
  const p = BUILTIN_PROGRAMS.find(x => x.id === "p-esp-national")!;
  for (const id of p.templateIds) {
    const w = BUILTIN_TEMPLATES.find(t => t.id === id)!.warmup!;
    assert.match(String(w[0]), /^Corde à sauter/, id);
    const moves = w.flatMap(l => (typeof l === "string" ? [] : [l.exId]));
    assert.deepEqual(moves, ["balancier-jambe", "sdt-jambes-tendues-kb", "contracte-relache-ischios", "pince-assise-dynamique", "releve-jambes-assis"], id);
    for (const m of moves) assert.ok(ex(m), m);
  }
});

test("mobilité et rounds de boxe : durée fixe", () => {
  const round = suggestTarget([W(2, "shadow-boxing", [[0, 180], [0, 180]])], ex("shadow-boxing"), { reps: 180, sets: 2 }, 0, NOW);
  assert.equal(round.reps, 180);
  const s = suggestTarget([W(2, "etirement-hanche", [[0, 45], [0, 45]])], ex("etirement-hanche"), { reps: 45, sets: 2 }, 0, NOW);
  assert.deepEqual([s.kind, s.reps], ["same", 45]);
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
