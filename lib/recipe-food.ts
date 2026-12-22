// Une portion de recette comme un aliment : le journal garde une seule ligne (« Chili sin carne ·
// 1 portion »), avec les bonnes calories, au lieu de tous les ingrédients du plat entier.
import { fingerprint } from "./cloud-merge.ts";
import type { Food, Recipe } from "./types";

export const RECIPE_FOOD_PREFIX = "recette_";
const round = (v: number, d = 2) => Number(v.toFixed(d));

/** null si un ingrédient est introuvable : mieux vaut ne rien ajouter que des calories fausses. */
export function recipeFood(recipe: Pick<Recipe, "id" | "title" | "servings" | "diets" | "ingredients">, find: (id: string) => Food | undefined): Food | null {
  const items = recipe.ingredients.map(i => ({ food: find(i.foodId), qty: i.qty }));
  const total = items.reduce((a, i) => a + i.qty, 0);
  if (!items.length || total <= 0 || items.some(i => !i.food)) return null;
  const per100 = (value: (f: Food) => number) => round(items.reduce((a, i) => a + (value(i.food!) || 0) * i.qty, 0) / total);
  const microKeys = new Set(items.flatMap(i => Object.keys(i.food!.micros ?? {})));
  return {
    // L'empreinte des ingrédients : si la recette change, l'ancien historique garde ses valeurs.
    id: `${RECIPE_FOOD_PREFIX}${recipe.id}_${fingerprint([recipe.servings, recipe.ingredients.map(i => [i.foodId, i.qty])])}`,
    name: recipe.title,
    category: "Plats maison & meal prep",
    state: "prepare",
    unit: "g",
    purchaseUnit: "maison",
    packageSize: Math.round(total),
    usableInRecipe: false,
    diets: recipe.diets,
    allergens: [...new Set(items.flatMap(i => i.food!.allergens))],
    prices: { leclerc: 0, intermarche: 0, carrefour: 0, auchan: 0, lidl: 0, aldi: 0, monoprix: 0 },
    macros: { kcal: per100(f => f.macros.kcal), protein: per100(f => f.macros.protein), carbs: per100(f => f.macros.carbs), fat: per100(f => f.macros.fat), fiber: per100(f => f.macros.fiber) },
    micros: Object.fromEntries([...microKeys].map(k => [k, per100(f => Number(f.micros?.[k]) || 0)])),
    reliability: "standard",
    source: "manual",
    sourceRef: "Calculé à partir des ingrédients de la recette.",
    servingLabel: "portion",
    servingGrams: round(total / Math.max(1, recipe.servings), 1),
  };
}
