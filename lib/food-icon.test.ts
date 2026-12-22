import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DEFAULT_ICON, foodIcon, foodImage, iconForName } from "./food-icon.ts";
import type { Food } from "./types.ts";

test("le premier mot qui compte décide", () => {
  const cases: [string, string][] = [
    ["Pomme, chair et peau, crue", "🍎"], ["Pomme de terre, bouillie", "🥔"], ["Frites surgelées", "🍟"],
    ["Tarte au citron", "🥧"], ["Jus d'orange, frais", "🧃"], ["Yaourt aux fruits", "🥛"], ["Pain au chocolat", "🥐"],
    ["Pain au lait", "🍞"], ["Huile d'olive vierge extra", "🫒"], ["Beurre de cacahuète", "🥜"], ["Beurre doux", "🧈"],
    ["Noix de coco", "🥥"], ["Noix de veau", "🥩"], ["Noix de cajou", "🌰"], ["Noix de muscade", "🧂"],
    ["Pâté de campagne", "🍖"], ["Pâtes complètes cuites", "🍝"], ["Pâte à tartiner", "🍫"], ["Pâte feuilletée", "🥧"],
    ["Salade de fruits", "🍎"], ["Salade de thon", "🥗"], ["Salade verte", "🥬"], ["Œufs frais", "🥚"], ["Omelette aux champignons", "🍳"],
    ["Escalope de dinde", "🍗"], ["Escalope panée", "🥩"], ["Bûche de chèvre", "🧀"], ["Bûche de Noël", "🍰"],
    ["Haricots verts extra-fins", "🫛"], ["Haricots rouges", "🫘"], ["Steak végétal", "🌱"], ["Lait de coco", "🥥"], ["Crème dessert au chocolat", "🍮"],
  ];
  for (const [name, icon] of cases) assert.equal(iconForName(name), icon, name);
});

test("un goût ou une absence n'est pas l'aliment", () => {
  assert.equal(iconForName("Tuiles goût crème oignon"), "🥨");
  assert.equal(iconForName("Riz blanc, cuit, sans sel ajouté"), "🍚");
});

test("sans mot connu, le rayon décide", () => {
  assert.equal(iconForName("Zzz", "Produits laitiers"), "🥛");
  assert.equal(iconForName("Zzz"), DEFAULT_ICON);
});

test("l'étiquette passe-partout ne masque pas l'aliment", () => {
  assert.equal(foodIcon({ name: "Skyr vanille", category: "", icon: "🏷️" } as Food), "🥛");
  assert.equal(foodIcon({ name: "Skyr vanille", category: "", icon: "🍨" } as Food), "🍨");
});

test("chaque pictogramme a son image", () => {
  const root = new URL("../", import.meta.url);
  const read = (path: string) => readFileSync(new URL(path, root), "utf8");
  const icons = new Set([
    DEFAULT_ICON,
    ...[...read("lib/food-icon.ts").matchAll(/\["([^"\w]+)", "|\/, "([^"\w]+)"\]/g)].map(m => m[1] ?? m[2]),
    ...["lib/food-engine.ts", "data/extra-foods.ts"].flatMap(file => [...read(file).matchAll(/icon: ?"([^"]+)"/g)].map(m => m[1])),
  ]);
  icons.delete("🏷️");
  assert.ok(icons.size > 90);
  for (const icon of icons) assert.ok(existsSync(new URL(`public${foodImage(icon)}`, root)), `${icon} ${foodImage(icon)}`);
});
