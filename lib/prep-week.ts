// Logique de Prep Semaine : deux sessions de cuisine par semaine (dimanche pour lundi à mercredi,
// mercredi soir pour jeudi à dimanche), conservation au frigo, taille des portions selon l'objectif
// calorique, liste de courses par rayon en paquets entiers. Fonctions pures : la nutrition d'une
// recette est passée en paramètre (calculée ailleurs avec la base d'aliments Macrolens).

import type { Aisle, PrepCategory, PrepEquipment, PrepIngredient } from "../data/prep-recipes";

export type DayKey = "lun" | "mar" | "mer" | "jeu" | "ven" | "sam" | "dim";
export type MealKey = "matin" | "midi" | "collation" | "soir";
export type SessionKey = "dim" | "mer";
export type SlotKey = `${DayKey}-${MealKey}`;
export type WeekPlan = Partial<Record<SlotKey, string>>;

export const DAYS: [DayKey, string][] = [["lun", "Lundi"], ["mar", "Mardi"], ["mer", "Mercredi"], ["jeu", "Jeudi"], ["ven", "Vendredi"], ["sam", "Samedi"], ["dim", "Dimanche"]];
export const MEALS: [MealKey, string][] = [["matin", "Matin"], ["midi", "Midi"], ["collation", "Collation"], ["soir", "Soir"]];
/** Session de cuisine qui prépare chaque jour, et nombre de jours écoulés depuis. */
export const SESSION_OF: Record<DayKey, [SessionKey, number]> = { lun: ["dim", 1], mar: ["dim", 2], mer: ["dim", 3], jeu: ["mer", 1], ven: ["mer", 2], sam: ["mer", 3], dim: ["mer", 4] };
export const SESSION_LABEL: Record<SessionKey, string> = { dim: "Session du dimanche", mer: "Session du mercredi soir" };

/** Ce qu'il faut savoir d'une recette pour planifier. */
export type PlanRecipe = {
  id: string; title: string; category: PrepCategory; equipment: PrepEquipment[]; servings: number;
  totalMin: number; fridgeDays: number; freezable: boolean; tags: string[]; ingredients: PrepIngredient[];
};
/** Valeurs par portion. */
export type PortionNutrition = { kcal: number; protein: number; fiber: number; cost: number };

export type PrepPrefs = { people: number; regime: "tout" | "vege" | "vegan"; glutenFree: boolean; maxMin: number; budget: number; kcal: number; equipment: PrepEquipment[]; exclude: string };
export const DEFAULT_PREFS: PrepPrefs = { people: 1, regime: "tout", glutenFree: false, maxMin: 999, budget: 50, kcal: 2750, equipment: ["plaque", "airfryer"], exclude: "" };

export const slotKey = (d: DayKey, m: MealKey) => `${d}-${m}` as SlotKey;
export const dayOf = (s: SlotKey) => s.split("-")[0] as DayKey;
export const mealOf = (s: SlotKey) => s.split("-")[1] as MealKey;

export function mealFits(r: Pick<PlanRecipe, "category">, meal: MealKey): boolean {
  if (meal === "matin") return r.category === "petitdej";
  if (meal === "collation") return r.category !== "plat";
  return r.category === "plat";
}

export function fitsPrefs(r: PlanRecipe, p: PrepPrefs): boolean {
  if (p.regime === "vege" && !r.tags.includes("végétarien") && !r.tags.includes("végan")) return false;
  if (p.regime === "vegan" && !r.tags.includes("végan")) return false;
  if (p.glutenFree && !r.tags.includes("sans gluten")) return false;
  if (r.totalMin > p.maxMin) return false;
  if (!r.equipment.every(e => p.equipment.includes(e))) return false;
  const ex = p.exclude.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  if (ex.length) {
    const txt = (r.title + " " + r.ingredients.map(i => i.name).join(" ")).toLowerCase();
    if (ex.some(e => txt.includes(e))) return false;
  }
  return true;
}

/** Statut de conservation d'un repas mangé `age` jours après la session. */
export function keepStatus(r: Pick<PlanRecipe, "fridgeDays" | "freezable">, age: number): "ok" | "freeze" | "too-late" {
  if (age <= r.fridgeDays) return "ok";
  return r.freezable ? "freeze" : "too-late";
}

export type WeekStats = { kcal: number; protein: number; fiber: number; cost: number; rawKcal: number; factor: number };

/**
 * Moyennes par jour et par personne, avec le facteur de taille des portions qui atteint l'objectif
 * calorique (borné entre 0,7 et 2,2), et le coût de la semaine pour toutes les personnes.
 */
export function weekStats(plan: WeekPlan, nutr: (id: string) => PortionNutrition | undefined, p: Pick<PrepPrefs, "kcal" | "people">): WeekStats {
  let protein = 0, fiber = 0, kcal = 0, cost = 0;
  for (const id of Object.values(plan)) {
    const x = id ? nutr(id) : undefined; if (!x) continue;
    protein += x.protein; fiber += x.fiber; kcal += x.kcal; cost += x.cost * p.people;
  }
  const rawKcal = kcal / 7;
  const factor = p.kcal && rawKcal ? Math.min(2.2, Math.max(0.7, p.kcal / rawKcal)) : 1;
  return { kcal: rawKcal * factor, protein: (protein / 7) * factor, fiber: (fiber / 7) * factor, cost: cost * factor, rawKcal, factor };
}

export type SessionSummary = { counts: Record<string, number>; warnings: { id: string; day: DayKey; age: number; status: "freeze" | "too-late" }[] };

export function sessionSummary(plan: WeekPlan, ses: SessionKey, byId: (id: string) => PlanRecipe | undefined): SessionSummary {
  const counts: Record<string, number> = {};
  const warnings: SessionSummary["warnings"] = [];
  for (const [slot, id] of Object.entries(plan) as [SlotKey, string][]) {
    const day = dayOf(slot); const [s, age] = SESSION_OF[day];
    const r = byId(id); if (s !== ses || !r) continue;
    counts[id] = (counts[id] || 0) + 1;
    const st = keepStatus(r, age);
    if (st !== "ok") warnings.push({ id, day, age, status: st });
  }
  return { counts, warnings };
}

/* ---------- Quantités ---------- */

export function roundQty(v: number, unit: string): number {
  if (unit === "g" || unit === "ml") {
    if (v >= 1000) return Math.round(v / 50) * 50;
    if (v >= 100) return Math.round(v / 10) * 10;
    return Math.max(5, Math.round(v / 5) * 5);
  }
  return Math.max(0.5, Math.round(v * 2) / 2);
}
/** Unités de mesure (pas de pluriel, pas d'arrondi à la pièce). */
const isMeasure = (u: string) => u === "g" || u === "ml" || u.startsWith("c. à");
const frNum = (n: number) => { const s = (Math.round(n * 10) / 10).toString().replace(".", ","); return s.endsWith(",0") ? s.slice(0, -2) : s; };
export function formatQty(v: number, unit: string): string {
  if (unit === "g" && v >= 1000) return frNum(v / 1000) + " kg";
  if (unit === "ml" && v >= 1000) return frNum(v / 1000) + " l";
  if (!unit) return frNum(v);
  const plural = v > 1 && !isMeasure(unit) && !unit.endsWith("s") ? unit + "s" : unit;
  return frNum(v) + " " + plural;
}
export const euro = (v: number) => v.toFixed(2).replace(".", ",") + " €";
export function formatMinutes(m: number): string {
  return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : m + " min";
}

/* ---------- Courses ---------- */

export type ShopInfo = { pricePerKg: number; pieceGrams: number };
export type Pack = { label: string; count: number; euros: number };

/** Paquets entiers à acheter pour couvrir `grams` (ou `pieces` pour ce qui s'achète à l'unité). */
export function packsFor(info: ShopInfo, pack: [string, number] | undefined, grams: number, pieces: number | null): Pack {
  if (pack) {
    const [label, size] = pack;
    const count = Math.max(1, Math.ceil(grams / size - 0.05));
    return { label, count, euros: (count * size / 1000) * info.pricePerKg };
  }
  const per = info.pieceGrams || 100;
  const count = Math.max(1, Math.ceil((pieces ?? grams / per) - 0.05));
  return { label: "à la pièce", count, euros: (count * per / 1000) * info.pricePerKg };
}

export type ShopLine = { name: string; aisle: Aisle; grams: number; need: string; pack: Pack; usedIn: string[]; euros: number };
export type ShoppingList = { groups: Partial<Record<Aisle, ShopLine[]>>; portionsByRecipe: Record<string, number>; consumed: number; ticket: number; ticketPantry: number };

/**
 * Additionne les ingrédients des repas prévus (pour une session ou toute la semaine), à la taille
 * des portions `factor`, puis les convertit en paquets entiers par rayon.
 */
export function shoppingList(
  plan: WeekPlan, session: SessionKey | "tout", people: number, factor: number,
  byId: (id: string) => PlanRecipe | undefined,
  shop: (name: string) => ShopInfo, packOf: (name: string) => [string, number] | undefined,
): ShoppingList {
  const portionsByRecipe: Record<string, number> = {};
  for (const [slot, id] of Object.entries(plan) as [SlotKey, string][]) {
    if (!byId(id)) continue;
    if (session !== "tout" && SESSION_OF[dayOf(slot)][0] !== session) continue;
    portionsByRecipe[id] = (portionsByRecipe[id] || 0) + people * factor;
  }
  type Acc = { name: string; aisle: Aisle; grams: number; byUnit: Record<string, number>; usedIn: Set<string>; euros: number };
  const acc: Record<string, Acc> = {};
  for (const [id, portions] of Object.entries(portionsByRecipe)) {
    const r = byId(id)!; const f = portions / r.servings;
    for (const ing of r.ingredients) {
      const a = acc[ing.name] || (acc[ing.name] = { name: ing.name, aisle: ing.aisle, grams: 0, byUnit: {}, usedIn: new Set(), euros: 0 });
      a.grams += ing.grams * f;
      a.byUnit[ing.unit] = (a.byUnit[ing.unit] || 0) + ing.qty * f;
      a.usedIn.add(r.title);
      a.euros += (ing.grams * f / 1000) * shop(ing.name).pricePerKg;
    }
  }
  const groups: ShoppingList["groups"] = {};
  let ticket = 0, ticketPantry = 0, consumed = 0;
  for (const a of Object.values(acc)) {
    const units = Object.keys(a.byUnit);
    let need: string;
    if (units.length === 1) {
      const u = units[0], q = a.byUnit[u];
      need = formatQty(isMeasure(u) || u === "pincée" ? roundQty(q, u) : Math.max(1, Math.ceil(q - 1e-9)), u);
    } else need = formatQty(roundQty(a.grams, "g"), "g");
    const pack = packsFor(shop(a.name), packOf(a.name), a.grams, units.length === 1 && units[0] === "" ? a.byUnit[""] : null);
    if (a.aisle === "P") ticketPantry += pack.euros; else ticket += pack.euros;
    consumed += a.euros;
    (groups[a.aisle] || (groups[a.aisle] = [])).push({ name: a.name, aisle: a.aisle, grams: a.grams, need, pack, usedIn: [...a.usedIn], euros: a.euros });
  }
  for (const g of Object.values(groups)) g!.sort((x, y) => x.name.localeCompare(y.name, "fr"));
  return { groups, portionsByRecipe, consumed, ticket, ticketPantry };
}

/* ---------- Remplissage automatique ---------- */

/**
 * Cherche une semaine variée (un plat différent par repas et par session) qui maximise protéines et
 * fibres sans dépasser le budget ni gonfler les portions. `random` est injecté pour les tests.
 */
export function autoFill(
  recipes: PlanRecipe[], prefs: PrepPrefs, favorites: Set<string>,
  nutr: (id: string) => PortionNutrition | undefined, random: () => number = Math.random, tries = 600,
): WeekPlan | null {
  const daysOf = (ses: SessionKey) => DAYS.map(d => d[0]).filter(d => SESSION_OF[d][0] === ses);
  const candidates = (meal: MealKey, ses: SessionKey) => {
    const maxAge = Math.max(...daysOf(ses).map(d => SESSION_OF[d][1]));
    const ok = recipes.filter(r => fitsPrefs(r, prefs) && mealFits(r, meal));
    const good = ok.filter(r => r.fridgeDays >= maxAge || r.freezable);
    return good.length ? good : ok;
  };
  const slots: [SessionKey, MealKey, PlanRecipe[]][] = [];
  for (const ses of ["dim", "mer"] as SessionKey[]) for (const [m] of MEALS) slots.push([ses, m, candidates(m, ses)]);
  let best: WeekPlan | null = null, bestScore = -Infinity;
  for (let k = 0; k < tries; k++) {
    const used = new Set<string>(); const p: WeekPlan = {};
    for (const [ses, m, c] of slots) {
      const pool = c.filter(r => !used.has(r.id)); if (!pool.length) continue;
      const fav = pool.filter(r => favorites.has(r.id));
      const src = fav.length && random() < 0.5 ? fav : pool;
      const r = src[Math.floor(random() * src.length)];
      used.add(r.id);
      for (const d of daysOf(ses)) p[slotKey(d, m)] = r.id;
    }
    const w = weekStats(p, nutr, prefs);
    const score = w.protein + 1.5 * Math.min(w.fiber, 45) - (w.cost > prefs.budget ? (w.cost - prefs.budget) * 20 : 0) - (w.factor > 1.5 ? (w.factor - 1.5) * 150 : 0);
    if (score > bestScore && Object.keys(p).length) { bestScore = score; best = p; }
  }
  return best;
}
