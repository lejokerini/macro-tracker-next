// Produits de marque de la base (data/marques.generated.ts), chargés après l'ouverture avec Ciqual.
// Même identifiant qu'un produit scanné (« off_<code-barres> ») : les deux ne font qu'un.
import { BRAND_ROWS, type BrandRow } from "@/data/marques.generated";
import { CATEGORY_BASE_PRICE, inferAllergens, inferDiets, normalizeFoodText, STORES } from "@/lib/food-engine";
import type { DietType, Food, Store } from "@/lib/types";

const AISLES = ["Céréales & Pain", "Fruits & Légumes", "Viandes, Poissons & Protéines", "Produits Laitiers & Crèmerie", "Épicerie, Huiles & Condiments", "Plaisirs, Surgelés & Divers", "Compléments alimentaires"];
const MEAT_AISLE = 2;

// Le nom seul ne suffit pas (« Knacks », « Allumettes fumées ») : le rayon et les allergènes complètent.
function dietsFor(name: string, aisle: number, allergens: string[]): DietType[] {
  const has = (...keys: string[]) => keys.some(k => allergens.includes(k));
  const meatless = /veget|vegan|soja|tofu|seitan|^(?:\d+ )?oeufs?\b/.test(normalizeFoodText(name));
  const seafood = has("poisson", "crustaces", "mollusques");
  const meat = aisle === MEAT_AISLE && !meatless && !seafood;
  return inferDiets(name).filter(diet => {
    if (diet === "pescetarien") return !meat;
    if (diet === "vegetarien") return !meat && !seafood;
    if (diet === "vegan") return !meat && !seafood && !has("lait", "oeufs");
    return true;
  });
}

function toFood([code, name, brand, aisle, kcal, protein, carbs, fat, fiber, sugars, salt, liquid, serving, pack, grade, nova, allergenList, image]: BrandRow): Food {
  const category = AISLES[aisle];
  const allergens = [...new Set([...inferAllergens(name), ...allergenList.split(",").filter(Boolean)])];
  const unit = liquid ? "ml" : "g";
  return {
    id: `off_${code}`,
    name,
    category,
    state: "standard",
    unit: serving ? "piece" : unit,
    purchaseUnit: pack ? `produit ${pack} ${unit}` : "produit",
    packageSize: pack || serving || 100,
    usableInRecipe: false,
    diets: dietsFor(name, aisle, allergens),
    allergens,
    prices: Object.fromEntries(Object.entries(STORES).map(([store, { factor }]) => [store, +(CATEGORY_BASE_PRICE[category] * factor).toFixed(2)])) as Record<Store, number>,
    macros: { kcal, protein, carbs, fat, fiber },
    micros: { sugars, salt, sodium: Math.round(salt * 400) },
    reliability: "standard",
    source: "openfoodfacts",
    sourceRef: "Open Food Facts · valeurs de l'étiquette. Les recettes changent : vérifie sur ton paquet.",
    barcode: code,
    brand,
    imageUrl: `https://images.openfoodfacts.org/images/products/${image}.200.jpg`,
    servingLabel: serving ? "portion" : undefined,
    servingGrams: serving || undefined,
    nutriScore: grade || undefined,
    novaGroup: nova || undefined,
  };
}

export const brandFoods: Food[] = BRAND_ROWS.map(toFood);
