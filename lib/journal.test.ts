import { test } from "node:test";
import assert from "node:assert/strict";
import { plausibleWeight, rollDay, stepLog, trackingDays, weekDates } from "./journal.ts";
import { recipeFood } from "./recipe-food.ts";
import type { Food } from "./types.ts";

test("bouton + : un aliment à la pièce noté en grammes reste en grammes", () => {
  assert.deepEqual(stepLog({ qty: 240, displayQty: 240, displayUnit: "g" }, 1, "piece", 100), { qty: 250, displayQty: 250, displayUnit: "g" });
});
test("bouton + : pièces, centilitres et anciennes lignes sans unité", () => {
  assert.deepEqual(stepLog({ qty: 120, displayQty: 1, displayUnit: "piece" }, 1, "piece", 120), { qty: 240, displayQty: 2, displayUnit: "piece" });
  assert.deepEqual(stepLog({ qty: 250, displayQty: 25, displayUnit: "cl" }, 1, "ml", 100), { qty: 350, displayQty: 35, displayUnit: "cl" });
  assert.deepEqual(stepLog({ qty: 240 }, -1, "piece", 120), { qty: 120, displayQty: 1, displayUnit: "piece" });
  assert.deepEqual(stepLog({ qty: 150 }, 1, "g", 100), { qty: 160, displayQty: 160, displayUnit: "g" });
});
test("bouton − : arrivé à zéro, la ligne est retirée", () => {
  assert.equal(stepLog({ qty: 10, displayQty: 10, displayUnit: "g" }, -1, "g", 100), null);
  assert.equal(stepLog({ qty: 120, displayQty: 1, displayUnit: "piece" }, -1, "piece", 120), null);
});
test("changement de jour : seulement si on regardait aujourd'hui", () => {
  assert.equal(rollDay("2026-12-22", "2026-12-22", "2026-12-23"), "2026-12-23");
  assert.equal(rollDay("2026-12-20", "2026-12-22", "2026-12-23"), "2026-12-20");
});
test("moyennes : une journée à peine commencée ne compte pas", () => {
  const now = new Date(2026, 11, 22, 9);
  const kcal = (today: number) => (d: string) => (d === "2026-12-22" ? today : 2700);
  assert.equal(trackingDays(7, now, kcal(490), now)[0], "2026-12-21");
  assert.equal(trackingDays(7, now, kcal(490), now).length, 7);
  assert.equal(trackingDays(7, now, kcal(2100), now)[0], "2026-12-22");
  assert.equal(trackingDays(7, now, d => (d === "2026-12-22" ? 300 : 0), now)[0], "2026-12-22");
  assert.equal(trackingDays(7, new Date(2026, 11, 15), kcal(490), now)[0], "2026-12-15");
});
test("semaine en cours, du lundi au dimanche", () => {
  assert.deepEqual(weekDates(new Date(2026, 11, 22)).slice(0, 2), ["2026-12-21", "2026-12-22"]);
  assert.equal(weekDates(new Date(2026, 11, 27, 23, 30))[6], "2026-12-27");
});
test("pesée : une virgule oubliée est refusée", () => {
  assert.ok(plausibleWeight(74.8)); assert.ok(!plausibleWeight(748)); assert.ok(!plausibleWeight(NaN));
});

const food = (id: string, kcal: number, extra: Partial<Food> = {}) => ({ id, name: id, allergens: [], macros: { kcal, protein: 10, carbs: 0, fat: 0, fiber: 0 }, ...extra } as unknown as Food);
test("une portion de recette, pas tout le plat", () => {
  const foods = new Map([["riz", food("riz", 350, { allergens: ["gluten"] })], ["haricots", food("haricots", 100, { micros: { iron: 2 } })]]);
  const recipe = { id: "chili", title: "Chili", servings: 5, diets: [], ingredients: [{ foodId: "riz", qty: 500 }, { foodId: "haricots", qty: 500 }] };
  const f = recipeFood(recipe, id => foods.get(id))!;
  assert.equal(f.servingGrams, 200);
  assert.equal(Math.round(f.macros.kcal * f.servingGrams! / 100), 450);
  assert.equal(f.micros!.iron, 1);
  assert.deepEqual(f.allergens, ["gluten"]);
  assert.notEqual(f.id, recipeFood({ ...recipe, servings: 4 }, id => foods.get(id))!.id);
  assert.equal(recipeFood({ ...recipe, ingredients: [{ foodId: "inconnu", qty: 10 }] }, id => foods.get(id)), null);
});
