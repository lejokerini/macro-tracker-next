import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, buildCircuit, formatClock, nextEffort, totalSeconds } from "./circuit.ts";

test("2 tours de 8 ateliers avec pause de 2 min : 26 min", () => {
  const c = buildCircuit(2, 8, 120);
  // 16 efforts, 15 récupérations (aucune après le dernier atelier), 1 pause
  assert.equal(c.filter(s => s.kind === "effort").length, 16);
  assert.equal(c.filter(s => s.kind === "rest").length, 15);
  assert.equal(c.filter(s => s.kind === "pause").length, 1);
  assert.equal(totalSeconds(c), 16 * 60 + 15 * 30 + 120);
  assert.equal(c[c.length - 1].kind, "effort");
});

test("sans pause entre les tours", () => {
  const c = buildCircuit(3, 8, 0);
  assert.equal(c.filter(s => s.kind === "pause").length, 0);
});

test("avance d'une ou plusieurs étapes", () => {
  const c = buildCircuit(2, 8, 120);
  assert.deepEqual(advance(c, 0, 59), { index: 0, elapsed: 59, changed: 0 });
  assert.deepEqual(advance(c, 0, 60), { index: 1, elapsed: 0, changed: 1 });
  assert.deepEqual(advance(c, 0, 95), { index: 2, elapsed: 5, changed: 2 });
  const end = advance(c, 0, totalSeconds(c) + 10);
  assert.equal(end.index, c.length);
});

test("prochain atelier", () => {
  const c = buildCircuit(1, 3, 0);
  const n = nextEffort(c, 0);
  assert.ok(n);
  assert.equal(n.station, 1);
  assert.equal(nextEffort(c, c.length - 1), null);
});

test("affichage du chrono", () => {
  assert.equal(formatClock(60), "1:00");
  assert.equal(formatClock(59.2), "1:00");
  assert.equal(formatClock(5), "0:05");
  assert.equal(formatClock(-1), "0:00");
});
