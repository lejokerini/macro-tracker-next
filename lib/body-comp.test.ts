import { test } from "node:test";
import assert from "node:assert/strict";
import { bmi, bmiClass, goalWeight, lossPlan, parseDecimal, siri, waistRisk, whr, whrRisk } from "./body-comp.ts";

test("saisie avec virgule", () => {
  assert.equal(parseDecimal("82,5"), 82.5);
  assert.equal(parseDecimal(" "), null);
  assert.equal(parseDecimal("abc"), null);
});

test("IMC et classes OMS (exemple du chapitre 13 : 175,3 cm et 97,1 kg)", () => {
  assert.equal(bmi(97.1, 175.3), 31.6);
  assert.equal(bmiClass(31.6).key, "obesite1");
  assert.equal(bmiClass(18.4).key, "maigreur");
  assert.equal(bmiClass(24.9).key, "normal");
  assert.equal(bmiClass(25).key, "surpoids");
  assert.equal(bmiClass(40).key, "obesite3");
  assert.equal(bmi(0, 170), null);
});

test("tour de taille : seuils 102 cm homme, 88 cm femme", () => {
  assert.equal(waistRisk("homme", 103), "eleve");
  assert.equal(waistRisk("homme", 102), "modere");
  assert.equal(waistRisk("femme", 96.5), "eleve");
  assert.equal(waistRisk("femme", 70), "bas");
});

test("rapport taille/hanches : les deux exemples du chapitre 13", () => {
  assert.equal(whr(83.2, 101), 0.82);
  assert.equal(whrRisk("femme", 41, 0.82), "eleve");
  assert.equal(whr(101.6, 93.5), 1.09);
  assert.equal(whrRisk("homme", 21, 1.08), "tres-eleve");
  assert.equal(whrRisk("homme", 25, 0.82), "bas");
  assert.equal(whrRisk("homme", 25, 0.88), "modere");
  assert.equal(whrRisk("homme", 25, 0.94), "eleve");
  assert.equal(whrRisk("femme", 65, 0.90), "eleve");
  assert.equal(whrRisk("femme", 65, 0.91), "tres-eleve");
  assert.equal(whrRisk("homme", 15, 0.9), null);
});

test("poids cible : lanceur de 120 kg à 24 % qui vise 15 %", () => {
  const g = goalWeight(120, 24, 15, "homme")!;
  assert.equal(g.fatMass, 28.8);
  assert.equal(g.leanMass, 91.2);
  assert.equal(g.goalWeight, 107.3);
  assert.equal(g.change, 12.7);
  assert.equal(g.belowEssential, false);
  assert.equal(goalWeight(55, 20, 10, "femme")!.belowEssential, true);
  assert.ok(goalWeight(60, 10, 15, "homme")!.change < 0);
});

test("formule de Siri", () => {
  assert.equal(siri(1.0719), 11.8);
  assert.equal(siri(2), null);
});

test("rythme de perte : 0,5 à 1 kg par semaine, plafonné à 1 % du poids", () => {
  const p = lossPlan(90, 9)!;
  assert.deepEqual(p.firstStep, [4.5, 13.5]);
  assert.deepEqual(p.weeklyKg, [0.5, 0.9]);
  assert.deepEqual(p.weeks, [10, 18]);
  assert.deepEqual(p.dailyDeficit, [550, 990]);
  assert.equal(lossPlan(90, 0), null);
});
