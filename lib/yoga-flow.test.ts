import { test } from "node:test";
import assert from "node:assert/strict";
import { FLOWS, POSE_BY_ID, POSES } from "../data/clinique-yoga.ts";
import { buildFlow, flowAt, flowSeconds, stepStart } from "./yoga-flow.ts";

test("enchaînements valides", () => {
  assert.equal(new Set(POSES.map(p => p.id)).size, POSES.length);
  for (const f of FLOWS) for (const id of f.poses) assert.ok(POSE_BY_ID[id], `${f.id} → ${id}`);
  for (const p of POSES) assert.equal(p.levels.length, 3);
});

test("une étape par côté, durées arrondies à 5 s et au moins 10 s", () => {
  const s = buildFlow([{ id: "a", hold: 30, sides: true }, { id: "b", hold: 45, sides: false }]);
  assert.deepEqual(s, [{ poseId: "a", side: "droit", duration: 30 }, { poseId: "a", side: "gauche", duration: 30 }, { poseId: "b", duration: 45 }]);
  assert.equal(flowSeconds(s), 105);
  assert.deepEqual(buildFlow([{ id: "c", hold: 12, sides: false }], 0.5), [{ poseId: "c", duration: 10 }]);
  assert.equal(buildFlow([{ id: "c", hold: 30, sides: false }], 1.5)[0].duration, 45);
});

test("position dans le parcours", () => {
  const s = buildFlow([{ id: "a", hold: 30, sides: true }, { id: "b", hold: 45, sides: false }]);
  assert.deepEqual(flowAt(s, 0), { index: 0, remaining: 30, done: false });
  assert.deepEqual(flowAt(s, 29.2), { index: 0, remaining: 1, done: false });
  assert.deepEqual(flowAt(s, 30), { index: 1, remaining: 30, done: false });
  assert.deepEqual(flowAt(s, 104.5), { index: 2, remaining: 1, done: false });
  assert.deepEqual(flowAt(s, 105), { index: 3, remaining: 0, done: true });
  assert.equal(stepStart(s, 2), 60);
  assert.equal(stepStart(s, 9), 105);
});
