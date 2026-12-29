import assert from "node:assert/strict";
import { test } from "node:test";
import { DETAILS } from "../data/exercise-details.ts";
import { BUILTIN_TEMPLATES, EXERCISE_BY_ID, KIT_GROUP } from "../data/exercises.ts";
import { FIGURES } from "../data/figures.ts";
import { BODY, drawFigure, reach } from "./figure.ts";
import { drawFeet, drawHands } from "./placement.ts";

const kit = [...new Set(BUILTIN_TEMPLATES.filter(t => t.group === KIT_GROUP).flatMap(t => [...t.items.map(i => i.exId), ...(t.warmup ?? []).flatMap(l => (typeof l === "string" ? [] : [l.exId]))]))];

test("chaque exercice des séances à l'espalier a ses images et son placement", () => {
  for (const id of kit) {
    assert.ok(FIGURES[id], `image manquante : ${id}`);
    assert.ok(DETAILS[id], `placement manquant : ${id}`);
  }
  for (const id of [...Object.keys(FIGURES), ...Object.keys(DETAILS)]) assert.ok(EXERCISE_BY_ID[id], `exercice inconnu : ${id}`);
});

test("les mains et les pieds touchent leur cible, chaque vue a sa légende", () => {
  for (const [id, fig] of Object.entries(FIGURES)) {
    const d = drawFigure(fig);
    assert.ok(d.miss <= 2, `${id} : écart de ${d.miss.toFixed(1)} cm`);
    assert.ok(d.box.every(Number.isFinite) && d.box[2] > d.box[0] && d.box[3] > d.box[1], id);
    for (const f of fig.frames) assert.ok(f.t, `légende manquante : ${id}`);
    for (const f of d.frames) for (const s of f.shapes) assert.ok(!/NaN|Infinity|undefined/.test(s.d), `${id} : ${s.d}`);
  }
});

test("coude et genou : longueurs des segments respectées, cible trop loin signalée", () => {
  const r = reach([0, 0], [30, 20], BODY.uarm, BODY.farm, 1);
  const len = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(Math.abs(len([0, 0], r.mid) - BODY.uarm) < 0.01 && Math.abs(len(r.mid, r.end) - BODY.farm) < 0.01);
  assert.ok(r.miss < 0.01);
  assert.ok(Math.abs(reach([0, 0], [100, 0], 28, 26, 1).miss - 46.01) < 0.05);
});

test("placement : consignes complètes et schéma cohérent avec le texte", () => {
  for (const [id, d] of Object.entries(DETAILS)) {
    assert.ok(d.short.length <= 95, `${id} : rappel trop long (${d.short.length})`);
    for (const k of ["body", "range", "tempo", "breath"] as const) assert.ok(d[k], `${id} : ${k}`);
    assert.ok(d.errors.length >= 2, id);
    assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(d)), `${id} : tiret long`);
    if (d.hands?.on === "barreau" || d.hands?.on === "un-barreau" || (d.hands?.on === "kb" && d.hands.grip === "supination")) {
      const grip = "grip" in d.hands ? d.hands.grip : "";
      if (/pronation|supination/i.test(d.grip ?? "")) assert.match(d.grip!, new RegExp(grip, "i"), id);
    }
    if (d.hands?.on === "barreau" || d.hands?.on === "sol") assert.ok(d.width, `${id} : écartement manquant`);
    for (const p of [d.hands && drawHands(d.hands), d.feet && drawFeet(d.feet)]) {
      if (!p) continue;
      assert.ok(p.title && p.shapes.length, id);
      for (const s of p.shapes) assert.ok(!/NaN|undefined/.test(s.d), `${id} : ${s.d}`);
    }
  }
});
