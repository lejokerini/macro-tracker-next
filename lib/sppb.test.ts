import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceScore, chairScore, gaitScore, parseDecimal, scoreSppb, type SppbInput } from "./sppb.ts";

const base: SppbInput = {
  feetTogether: true, semiTandem: true, tandemSeconds: 10,
  gaitSeconds: 4, gaitUnable: false, chairSeconds: 10, chairUnable: false,
  fallRisk: false, dayRestriction: false, medicalClearance: true,
};

test("équilibre : barème et arrêt après un échec", () => {
  assert.equal(balanceScore({ feetTogether: false, semiTandem: null, tandemSeconds: null }), 0);
  assert.equal(balanceScore({ feetTogether: true, semiTandem: false, tandemSeconds: null }), 1);
  assert.equal(balanceScore({ feetTogether: true, semiTandem: true, tandemSeconds: 2.9 }), 2);
  assert.equal(balanceScore({ feetTogether: true, semiTandem: true, tandemSeconds: 3 }), 3);
  assert.equal(balanceScore({ feetTogether: true, semiTandem: true, tandemSeconds: 10 }), 4);
  assert.equal(balanceScore({ feetTogether: true, semiTandem: true, tandemSeconds: null }), null);
  assert.equal(balanceScore({ feetTogether: null, semiTandem: null, tandemSeconds: null }), null);
});

test("marche de 4 m : bornes du barème", () => {
  assert.equal(gaitScore(4.81, false), 4);
  assert.equal(gaitScore(4.82, false), 3);
  assert.equal(gaitScore(6.2, false), 3);
  assert.equal(gaitScore(6.21, false), 2);
  assert.equal(gaitScore(8.7, false), 2);
  assert.equal(gaitScore(8.71, false), 1);
  assert.equal(gaitScore(null, true), 0);
  assert.equal(gaitScore(null, false), null);
});

test("levers de chaise : bornes du barème", () => {
  assert.equal(chairScore(11.19, false), 4);
  assert.equal(chairScore(11.2, false), 3);
  assert.equal(chairScore(13.7, false), 2);
  assert.equal(chairScore(16.7, false), 1);
  assert.equal(chairScore(60, false), 1);
  assert.equal(chairScore(60.5, false), 0);
  assert.equal(chairScore(null, true), 0);
});

test("score complet : 12 = robuste, niveau 3 avec feu vert", () => {
  const r = scoreSppb(base);
  assert.ok(r.complete);
  assert.equal(r.total, 12);
  assert.equal(r.level, 2);
  assert.match(r.category, /Vivifrail D/);
});

test("niveau 3 sans feu vert médical : niveau 2", () => {
  const r = scoreSppb({ ...base, medicalClearance: false });
  assert.ok(r.complete);
  assert.equal(r.level, 1);
});

test("situation du jour : toujours niveau 1", () => {
  const r = scoreSppb({ ...base, dayRestriction: true });
  assert.ok(r.complete);
  assert.equal(r.level, 0);
});

test("score de 0 à 3 : pas de circuit collectif", () => {
  const r = scoreSppb({ ...base, feetTogether: false, gaitUnable: true, chairUnable: true });
  assert.ok(r.complete);
  assert.equal(r.total, 0);
  assert.equal(r.level, -1);
});

test("catégories Vivifrail aux bornes 6/7 et 9/10", () => {
  // équilibre 2 + marche 2 + chaise 2 = 6 ; puis 7
  const six = scoreSppb({ ...base, tandemSeconds: 0, gaitSeconds: 7, chairSeconds: 15 });
  assert.ok(six.complete); assert.equal(six.total, 6); assert.equal(six.level, 0);
  const seven = scoreSppb({ ...base, tandemSeconds: 3, gaitSeconds: 7, chairSeconds: 15 });
  assert.ok(seven.complete); assert.equal(seven.total, 7); assert.equal(seven.level, 1);
  const ten = scoreSppb({ ...base, tandemSeconds: 3, gaitSeconds: 4.5, chairSeconds: 12 });
  assert.ok(ten.complete); assert.equal(ten.total, 10); assert.equal(ten.level, 2);
});

test("saisie incomplète", () => {
  const r = scoreSppb({ ...base, gaitSeconds: null });
  assert.equal(r.complete, false);
  assert.equal(r.parts.gait, null);
});

test("virgule française", () => {
  assert.equal(parseDecimal("4,5"), 4.5);
  assert.equal(parseDecimal(""), null);
});
