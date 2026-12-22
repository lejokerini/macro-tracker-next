import assert from "node:assert/strict";
import { test } from "node:test";
import { BROKEN_KEY, readBase, STORAGE_KEY, SYNC_BASE_KEY } from "./app-storage.ts";
import { eatenSlots, togglePrepMeal } from "./prep-journal.ts";
import type { Food } from "./types.ts";

const DAYS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const DATES = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"];
const food = { id: "recette_prep_chili_abc", name: "Chili", servingGrams: 400 } as Food;

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
}
const saved = (s: ReturnType<typeof memory>) => JSON.parse(s.getItem(STORAGE_KEY)!);

test("Mangé ajoute la portion prévue au bon jour et au bon repas, une seule fois", () => {
  const s = memory({ [STORAGE_KEY]: JSON.stringify({ profiles: [{ id: "p" }], logs: [{ id: "log_1" }] }) });
  assert.equal(togglePrepMeal(s, { day: "2026-12-22", slot: "mar-midi", food, portions: 1.3 }), "added");
  const doc = saved(s);
  assert.deepEqual(doc.logs[1], { id: "prep_2026-12-22_mar-midi", foodId: food.id, date: "2026-12-22", meal: "Déjeuner", qty: 520, displayQty: 1.3, displayUnit: "piece" });
  assert.deepEqual(doc.offFoods, [food]);
  assert.deepEqual(doc.profiles, [{ id: "p" }]);
  assert.deepEqual([...eatenSlots(s, DATES, ["mar-midi", "mar-soir"], DAYS)], ["mar-midi"]);
});

test("un second appui la retire, sans toucher au reste", () => {
  const s = memory({ [STORAGE_KEY]: JSON.stringify({ logs: [{ id: "log_1" }] }) });
  togglePrepMeal(s, { day: "2026-12-22", slot: "mar-midi", food, portions: 1 });
  assert.equal(togglePrepMeal(s, { day: "2026-12-22", slot: "mar-midi", food, portions: 1 }), "removed");
  assert.deepEqual(saved(s).logs, [{ id: "log_1" }]);
});

test("la même case de la semaine suivante n'est pas déjà mangée", () => {
  const s = memory();
  togglePrepMeal(s, { day: "2026-12-22", slot: "mar-midi", food, portions: 1 });
  assert.equal(eatenSlots(s, DATES.map(d => d.replace("2026-12-2", "2027-01-0")), ["mar-midi"], DAYS).size, 0);
});

test("une sauvegarde illisible est mise de côté, et un stockage plein est signalé", () => {
  const s = memory({ [STORAGE_KEY]: "{cassé", [SYNC_BASE_KEY]: JSON.stringify({ user: "u", base: {} }) });
  assert.equal(togglePrepMeal(s, { day: "2026-12-22", slot: "mar-midi", food, portions: 1 }), "added");
  assert.equal(s.getItem(BROKEN_KEY), "{cassé");
  assert.equal(readBase(s), null);
  const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  assert.equal(togglePrepMeal(full, { day: "2026-12-22", slot: "mar-midi", food, portions: 1 }), "failed");
});
