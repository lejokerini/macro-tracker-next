import { test } from "node:test";
import assert from "node:assert/strict";
import { autoFill, DEFAULT_PREFS, fitsPrefs, formatQty, keepStatus, mealFits, packsFor, roundQty, sessionSummary, shoppingList, weekStats, type PlanRecipe, type WeekPlan } from "./prep-week.ts";

const chicken: PlanRecipe = {
  id: "a", title: "Poulet riz", category: "plat", equipment: ["plaque"], servings: 4, totalMin: 35, fridgeDays: 4, freezable: true, tags: ["sans gluten"],
  ingredients: [
    { name: "Filets de poulet", qty: 600, unit: "g", aisle: "V", grams: 600, foodId: "x" },
    { name: "Oignon", qty: 2, unit: "", aisle: "L", grams: 240, foodId: "y" },
  ],
};
const salad: PlanRecipe = { ...chicken, id: "b", title: "Salade", fridgeDays: 2, freezable: false, tags: ["végétarien"], equipment: [], ingredients: [{ name: "Oignon", qty: 1, unit: "", aisle: "L", grams: 120, foodId: "y" }] };
const oats: PlanRecipe = { ...salad, id: "c", title: "Oats", category: "petitdej", tags: ["végétarien", "végan"] };
const byId = (id: string) => [chicken, salad, oats].find(r => r.id === id);
const nutr = (id: string) => ({ a: { kcal: 600, protein: 45, fiber: 4, cost: 2 }, b: { kcal: 300, protein: 10, fiber: 6, cost: 1 }, c: { kcal: 400, protein: 15, fiber: 8, cost: 0.8 } } as Record<string, { kcal: number; protein: number; fiber: number; cost: number }>)[id];

test("repas compatibles", () => {
  assert.equal(mealFits(chicken, "midi"), true);
  assert.equal(mealFits(chicken, "matin"), false);
  assert.equal(mealFits(oats, "collation"), true);
});

test("préférences : régime, équipement, exclusions", () => {
  assert.equal(fitsPrefs(chicken, DEFAULT_PREFS), true);
  assert.equal(fitsPrefs(chicken, { ...DEFAULT_PREFS, regime: "vege" }), false);
  assert.equal(fitsPrefs(salad, { ...DEFAULT_PREFS, regime: "vege" }), true);
  assert.equal(fitsPrefs(salad, { ...DEFAULT_PREFS, regime: "vegan" }), false);
  assert.equal(fitsPrefs(chicken, { ...DEFAULT_PREFS, equipment: ["airfryer"] }), false);
  assert.equal(fitsPrefs(chicken, { ...DEFAULT_PREFS, exclude: "oignon, champignons" }), false);
  assert.equal(fitsPrefs(chicken, { ...DEFAULT_PREFS, maxMin: 30 }), false);
});

test("conservation : frigo, congélation ou trop tard", () => {
  assert.equal(keepStatus(chicken, 4), "ok");
  assert.equal(keepStatus(chicken, 5), "freeze");
  assert.equal(keepStatus(salad, 3), "too-late");
});

test("taille des portions vers l'objectif calorique, bornée", () => {
  const plan: WeekPlan = {}; for (const d of ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const) plan[`${d}-midi`] = "a";
  const w = weekStats(plan, nutr, { kcal: 1200, people: 1 });
  assert.equal(w.rawKcal, 600);
  assert.equal(w.factor, 2);
  assert.equal(Math.round(w.kcal), 1200);
  assert.equal(w.protein, 90);
  assert.equal(weekStats(plan, nutr, { kcal: 6000, people: 1 }).factor, 2.2);
  assert.equal(weekStats(plan, nutr, { kcal: 0, people: 1 }).factor, 1);
  assert.equal(weekStats(plan, nutr, { kcal: 0, people: 2 }).cost, 28);
});

test("sessions : alerte quand un plat ne tient pas jusqu'au jour prévu", () => {
  const s = sessionSummary({ "mer-midi": "b", "lun-midi": "b", "dim-soir": "a" }, "dim", byId);
  assert.equal(s.counts.b, 2);
  assert.deepEqual(s.warnings, [{ id: "b", day: "mer", age: 3, status: "too-late" }]);
  const m = sessionSummary({ "dim-soir": "a" }, "mer", byId);
  assert.deepEqual(m.warnings, [{ id: "a", day: "dim", age: 4, status: "ok" }].filter(w => w.status !== "ok"));
});

test("paquets entiers", () => {
  assert.deepEqual(packsFor({ pricePerKg: 10, pieceGrams: 0 }, ["barquette 500 g", 500], 600, null), { label: "barquette 500 g", count: 2, euros: 10 });
  assert.equal(packsFor({ pricePerKg: 10, pieceGrams: 0 }, ["barquette 500 g", 500], 520, null).count, 1);
  assert.deepEqual(packsFor({ pricePerKg: 1.5, pieceGrams: 120 }, undefined, 360, 3), { label: "à la pièce", count: 3, euros: 0.54 });
});

test("liste de courses : quantités additionnées et rangées par rayon", () => {
  const plan: WeekPlan = { "lun-midi": "a", "mar-midi": "a", "jeu-soir": "b" };
  const shop = () => ({ pricePerKg: 10, pieceGrams: 120 });
  const pack = (n: string) => (n === "Filets de poulet" ? ["barquette 500 g", 500] as [string, number] : undefined);
  const all = shoppingList(plan, "tout", 1, 1, byId, shop, pack);
  const poulet = all.groups.V![0];
  assert.equal(Math.round(poulet.grams), 300); // 2 portions sur 4
  assert.equal(poulet.pack.count, 1);
  const onion = all.groups.L![0];
  assert.equal(onion.need, "2"); // 0,5 + 1 oignon, arrondi à la pièce au-dessus
  assert.deepEqual(onion.usedIn.sort(), ["Poulet riz", "Salade"]);
  const sunday = shoppingList(plan, "dim", 1, 1, byId, shop, pack);
  assert.equal(sunday.groups.L![0].usedIn.length, 1);
});

test("arrondis d'affichage", () => {
  assert.equal(roundQty(1234, "g"), 1250);
  assert.equal(roundQty(123, "g"), 120);
  assert.equal(roundQty(3, "g"), 5);
  assert.equal(formatQty(1250, "g"), "1,3 kg");
  assert.equal(formatQty(2, "gousse"), "2 gousses");
  assert.equal(formatQty(2, "c. à s."), "2 c. à s.");
});

test("remplissage automatique : une recette par repas et par session", () => {
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const p = autoFill([chicken, salad, oats], DEFAULT_PREFS, new Set(), nutr, rnd, 50);
  assert.ok(p);
  assert.equal(p["lun-matin"], "c");
  assert.equal(p["lun-midi"], p["mer-midi"]);
  assert.equal(autoFill([chicken], { ...DEFAULT_PREFS, regime: "vegan" }, new Set(), nutr, rnd, 5), null);
});
