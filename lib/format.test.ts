import test from "node:test";
import assert from "node:assert/strict";
import { dayLabel, euros, num } from "./format.ts";

const plain = (s: string) => s.replace(/\s/g, " ");

test("num écrit une virgule et limite les décimales", () => {
  assert.equal(num(62.74), "62,7");
  assert.equal(num(4), "4");
  assert.equal(plain(num(1848)), "1 848");
  assert.equal(num(Number.NaN), "0");
});

test("euros garde toujours deux décimales", () => {
  assert.equal(plain(euros(1.1)), "1,10 €");
});

test("dayLabel écrit le jour en toutes lettres et laisse passer une date invalide", () => {
  assert.equal(dayLabel("2026-12-22", "fr"), "Mardi 22 décembre");
  assert.match(dayLabel("2026-12-22", "es"), /^Martes, 22 de diciembre$/);
  assert.equal(dayLabel("bientôt", "fr"), "bientôt");
});
