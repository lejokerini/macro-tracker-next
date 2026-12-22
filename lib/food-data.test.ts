import assert from "node:assert/strict";
import { test } from "node:test";
import { CIQUAL_ENERGY } from "../data/ciqual-energy.ts";
import { BRAND_ROWS } from "../data/marques.generated.ts";

// Calories attendues à partir des macros : une saisie fausse (kJ, virgule oubliée) saute aux yeux.
const expected = (protein: number, carbs: number, fat: number, fiber: number) => 4 * protein + 4 * carbs + 9 * fat + 2 * fiber;

test("produits de marque : codes uniques, calories cohérentes, photo et nom présents", () => {
  assert.equal(new Set(BRAND_ROWS.map(r => r[0])).size, BRAND_ROWS.length);
  for (const [code, name, brand, aisle, kcal, protein, carbs, fat, fiber, , , , serving, pack, , , , image] of BRAND_ROWS) {
    assert.match(code, /^(\d{8}|\d{12,14})$/);
    assert.ok(name.length > 2 && brand && image, code);
    assert.ok(aisle >= 0 && aisle <= 6, name);
    assert.ok(Math.abs(expected(protein, carbs, fat, fiber) - kcal) <= Math.max(14, 0.13 * kcal), `${name} ${kcal}`);
    assert.ok(!serving || !pack || serving < pack, `${name} : portion ${serving} / ${pack}`);
  }
});

test("Ciqual sans calories : valeurs calculées plausibles", () => {
  assert.deepEqual(CIQUAL_ENERGY[25400], [302, 14.3, 19.8, 18.4, 0]); // croque-monsieur maison
  assert.equal(CIQUAL_ENERGY[1024], null); // eau-de-vie : degré d'alcool inconnu
  for (const [code, v] of Object.entries(CIQUAL_ENERGY)) {
    if (!v) continue;
    const [kcal, protein, carbs, fat, fiber] = v;
    assert.ok(kcal > 0 && kcal <= 900, code);
    assert.ok(protein + carbs + fat + fiber <= 100.5, code);
  }
});
