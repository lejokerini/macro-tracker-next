import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_TEMPLATES } from "../data/exercises.ts";
import { clientOverview, emailName, withCoachTemplate, withoutCoachTemplate } from "./coach-space.ts";
import { mergeMuscu } from "./muscu-sync.ts";
import type { Workout } from "./workout.ts";

const NOW = new Date(2026, 11, 2, 12).getTime(); // mercredi
const w = (id: string, daysAgo: number, kg: number): Workout => ({ id, name: "Full body A", templateId: "fb-a", startedAt: NOW - daysAgo * 86_400_000, endedAt: NOW - daysAgo * 86_400_000 + 3e6,
  items: [{ exId: "squat", rest: 90, sets: [{ kg, reps: 5, done: true }, { kg, reps: 5, done: true }] }] });

test("vue d'ensemble d'un client", () => {
  const doc = {
    profiles: [{ id: "p", firstName: "Sam", lastName: "B.", weightKg: 80, goal: "seche" }], activeProfileId: "p",
    weights: [{ date: "2026-11-30", weightKg: 79.4 }, { date: "2026-11-20", weightKg: 80.2 }],
    muscu: { history: [w("a", 9, 80), w("b", 1, 82.5)], program: "p-fb", programAt: 1 },
  };
  const days = [
    { date: "2026-11-30", energy: 2000, protein: 150, carbohydrate: 200, fat: 60, complete: true, targets: { energy: 2200, protein: 160 } },
    { date: "2026-12-01", energy: 2400, protein: 170, carbohydrate: 250, fat: 70, complete: true, targets: { energy: 2200, protein: 160 } },
    { date: "2026-12-02", energy: 500, protein: 30, carbohydrate: 50, fat: 10, complete: false, targets: { energy: 2200, protein: 160 } },
  ];
  const o = clientOverview(doc, days, NOW);
  assert.equal(o.name, "Sam B.");
  assert.equal(o.weightKg, 79.4);
  assert.equal(o.program, "Débuter en full body");
  assert.equal(o.weekSessions, 1);
  assert.equal(o.weekSets, 2);
  assert.equal(o.sessions28, 2);
  assert.equal(o.perMuscle.quadriceps, 2);
  assert.equal(o.lastWorkouts[0].records, 1);
  assert.deepEqual(o.lastWorkouts[0].exercises, ["Squat barre"]);
  assert.equal(o.nutrition.avgKcal, 2200);
  assert.equal(o.nutrition.avgProtein, 160);
  assert.equal(o.nutrition.loggedDays, 2);
  assert.equal(o.nutrition.targetKcal, 2200);
  assert.equal(clientOverview({}, [], NOW).name, "");
});

test("échauffement avec images : envoyé au client en texte, sans rien perdre", () => {
  const tpl = BUILTIN_TEMPLATES.find(t => t.id === "esp-nat-tirage")!;
  const sent = withCoachTemplate(undefined, tpl, "lilian", "c", 1).templates[0].warmup!;
  assert.equal(sent.length, tpl.warmup!.length);
  assert.ok(sent.every(l => typeof l === "string"));
  assert.equal(sent[1], "Balancers de jambe avant-arrière : 12 par jambe");
});

test("séance envoyée par le coach : circuit, matériel et échauffement conservés", () => {
  const tpl = BUILTIN_TEMPLATES.find(t => t.id === "esp-seche-a")!;
  const t = withCoachTemplate(undefined, { ...tpl, items: [...tpl.items, { exId: "pompes", sets: 3, reps: 8, rest: 60, gear: "toString" as never }] }, "lilian", "coach-2", 1).templates[0];
  assert.equal(t.circuit, 90);
  assert.deepEqual(t.warmup, tpl.warmup);
  assert.deepEqual(t.cooldown, tpl.cooldown);
  assert.deepEqual([t.items[2].gear, t.items[2].start, t.items[2].note], ["kb8-gilet5", 8, tpl.items[2].note]);
  assert.deepEqual(t.items[t.items.length - 1], { exId: "pompes", sets: 3, reps: 8, rest: 60 }, "matériel inconnu ignoré");
});

test("séance envoyée par le coach : nettoyée, remplaçable, supprimable", () => {
  const tpl = { ...BUILTIN_TEMPLATES[0], items: [...BUILTIN_TEMPLATES[0].items, { exId: "inconnu", sets: 3, reps: 5, rest: 90 }, { exId: "squat", sets: 99, reps: 0, rest: 1 }] };
  const m = withCoachTemplate({ history: [w("a", 1, 80)] }, tpl, "lilian", "coach-1", 1);
  const t = m.templates[0];
  assert.equal(t.from, "lilian");
  assert.equal(t.items.length, BUILTIN_TEMPLATES[0].items.length + 1);
  assert.deepEqual(t.items[t.items.length - 1], { exId: "squat", sets: 10, reps: 1, rest: 15 });
  assert.equal(m.history.length, 1);
  const again = withCoachTemplate(m, { ...tpl, name: "Nouvelle version" }, "lilian", "coach-1", 2);
  assert.equal(mergeMuscu(m, again).templates[0].name, "Nouvelle version", "la version la plus récente gagne");
  assert.deepEqual(again.templates.map(x => x.name), ["Nouvelle version"]);
  const gone = withoutCoachTemplate(again, "coach-1");
  assert.equal(gone.templates.length, 0);
  // Le téléphone du client qui avait encore l'ancienne version ne la fait pas revenir.
  assert.equal(mergeMuscu(m, gone).templates.length, 0);
  assert.equal(emailName("coach.lili@exemple.fr"), "coach.lili");
});
