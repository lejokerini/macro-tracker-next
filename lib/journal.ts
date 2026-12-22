// Petites règles du journal, sans dépendance à l'interface : quantités, changement de jour,
// jours pris en compte dans les moyennes, repas du planning Prep semaine.
import type { MealLogItem, MealType } from "./types";

export type LogUnit = NonNullable<MealLogItem["displayUnit"]>;

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Poids en grammes d'une unité affichée : 1 pièce, 1 cl, 1 g ou 1 ml. */
export function gramsPerUnit(unit: LogUnit, pieceGrams: number): number {
  return unit === "piece" ? pieceGrams : unit === "cl" ? 10 : 1;
}

/**
 * Boutons − et + du journal : une pièce à la fois, sinon 10 g, 10 ml ou 10 cl. La quantité reste dans
 * l'unité choisie à l'ajout (240 g d'oignon restent des grammes, même si l'oignon se compte à la pièce).
 * null : la quantité tombe à zéro, la ligne est à retirer.
 */
export function stepLog(log: Pick<MealLogItem, "qty" | "displayQty" | "displayUnit">, direction: 1 | -1, fallbackUnit: LogUnit, pieceGrams: number): Pick<MealLogItem, "qty" | "displayQty" | "displayUnit"> | null {
  const unit = log.displayUnit ?? fallbackUnit;
  const per = gramsPerUnit(unit, pieceGrams);
  const current = typeof log.displayQty === "number" ? log.displayQty : log.qty / per;
  const next = Math.round((current + direction * (unit === "piece" ? 1 : 10)) * 100) / 100;
  if (next <= 0) return null;
  return { qty: Math.round(next * per * 100) / 100, displayQty: next, displayUnit: unit };
}

/** Appli restée ouverte la nuit : si on regardait « aujourd'hui », on passe au nouveau jour. */
export function rollDay(selected: string, previousToday: string, today: string): string {
  return selected === previousToday ? today : selected;
}

/**
 * Jours utilisés pour une moyenne, du plus récent au plus ancien. La journée en cours ne compte que
 * si elle est assez remplie (70 % de la moyenne des autres jours) : le matin, elle ferait baisser
 * les moyennes. Sinon la période s'arrête la veille.
 */
export function trackingDays(count: number, asOf: Date, kcalOf: (day: string) => number, now: Date = new Date()): string[] {
  const back = (from: number) => Array.from({ length: count }, (_, i) => { const d = new Date(asOf); d.setDate(d.getDate() - i - from); return isoDay(d); });
  const days = back(0);
  if (days[0] !== isoDay(now)) return days;
  const others = days.slice(1).map(kcalOf).filter(k => k > 0);
  if (!others.length) return days;
  const avg = others.reduce((a, k) => a + k, 0) / others.length;
  return kcalOf(days[0]) >= 0.7 * avg ? days : back(1);
}

export const PREP_MEAL: Record<"matin" | "midi" | "collation" | "soir", MealType> = { matin: "Petit-déjeuner", midi: "Déjeuner", collation: "Collation", soir: "Dîner" };
/** Identifiant fixe d'un repas du planning : le même repas ne peut pas être compté deux fois, même sur deux appareils. */
export const prepLogId = (day: string, slot: string) => `prep_${day}_${slot}`;

/** Dates (lundi à dimanche) de la semaine qui contient `now`. */
export function weekDates(now: Date): string[] {
  const monday = new Date(now); monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return isoDay(d); });
}

/** Poids plausible pour une pesée (748 au lieu de 74,8 est refusé). */
export const plausibleWeight = (kg: number) => Number.isFinite(kg) && kg >= 25 && kg <= 350;
