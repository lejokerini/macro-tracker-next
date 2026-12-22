// Lien entre le planning Prep semaine et le journal : « Mangé » ajoute la portion prévue au bon jour,
// un second appui la retire. Les pages /app et /prep partagent la sauvegarde de l'appareil.
import { BROKEN_KEY, readSaved, STORAGE_KEY, SYNC_BASE_KEY, writeJson } from "./app-storage.ts";
import { PREP_MEAL, prepLogId } from "./journal.ts";
import type { Food, MealLogItem } from "./types";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Repas du planning déjà notés, parmi ces dates (lundi à dimanche) : « mar-midi », etc. */
export function eatenSlots(storage: Store, dates: string[], slots: string[], days: readonly string[]): Set<string> {
  const ids = new Set((readSaved(storage)?.logs ?? []).map(l => l.id));
  return new Set(slots.filter(slot => ids.has(prepLogId(dates[days.indexOf(slot.split("-")[0])], slot))));
}

/** `portions` : taille de la portion prévue par le planning (1,3 = 30 % de plus que la recette). */
export function togglePrepMeal(storage: Store, meal: { day: string; slot: string; food: Food; portions: number }): "added" | "removed" | "failed" {
  const raw = storage.getItem(STORAGE_KEY);
  const doc = readSaved(storage);
  // Sauvegarde illisible : on la met de côté au lieu de l'écraser, et on oublie les empreintes de
  // synchronisation, sinon tout ce qui manque passerait pour supprimé.
  if (raw && !doc && !(writeText(storage, BROKEN_KEY, raw) && writeJson(storage, SYNC_BASE_KEY, null))) return "failed";
  const logs = doc?.logs ?? [];
  const id = prepLogId(meal.day, meal.slot);
  if (logs.some(l => l.id === id)) {
    return writeJson(storage, STORAGE_KEY, { ...doc, logs: logs.filter(l => l.id !== id) }) ? "removed" : "failed";
  }
  const portions = Math.round(meal.portions * 100) / 100;
  const log: MealLogItem = {
    id, foodId: meal.food.id, date: meal.day, meal: PREP_MEAL[meal.slot.split("-")[1] as keyof typeof PREP_MEAL],
    qty: Math.round(portions * (meal.food.servingGrams ?? 100) * 10) / 10, displayQty: portions, displayUnit: "piece",
  };
  const saved = doc?.offFoods ?? [];
  const offFoods = saved.some(f => f.id === meal.food.id) ? saved : [...saved, meal.food];
  return writeJson(storage, STORAGE_KEY, { ...doc, offFoods, logs: [...logs, log] }) ? "added" : "failed";
}

function writeText(storage: Store, key: string, value: string): boolean {
  try { storage.setItem(key, value); return true; } catch { return false; }
}
