// Calculs de l'onglet Corps & poids : IMC, tour de taille, rapport taille/hanches, poids cible
// à un taux de gras visé et rythme de perte. Repères tirés de McArdle, Katch et Katch,
// Sports and Exercise Nutrition (5e éd., chap. 13 et 14), de l'OMS et de l'ACSM.
// Rien n'est enregistré.

export type Sex = "homme" | "femme";

/** Lit un nombre saisi au clavier, virgule acceptée. null si vide ou invalide. */
export function parseDecimal(v: string): number | null {
  const s = String(v ?? "").replace(",", ".").trim();
  if (!s) return null;
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** IMC = poids (kg) / taille (m)². */
export function bmi(weightKg: number, heightCm: number): number | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const m = heightCm / 100;
  return round1(weightKg / (m * m));
}

export type BmiClass = { key: "maigreur" | "normal" | "surpoids" | "obesite1" | "obesite2" | "obesite3"; label: string; risk: string };

/** Classes de l'OMS pour l'adulte. */
export function bmiClass(value: number): BmiClass {
  if (value < 18.5) return { key: "maigreur", label: "Insuffisance pondérale", risk: "Risque accru (carences, os fragiles)" };
  if (value < 25) return { key: "normal", label: "Corpulence normale", risk: "Risque le plus bas" };
  if (value < 30) return { key: "surpoids", label: "Surpoids", risk: "Risque augmenté" };
  if (value < 35) return { key: "obesite1", label: "Obésité classe I", risk: "Risque élevé" };
  if (value < 40) return { key: "obesite2", label: "Obésité classe II", risk: "Risque très élevé" };
  return { key: "obesite3", label: "Obésité classe III", risk: "Risque extrêmement élevé" };
}

export type Level = "bas" | "modere" | "eleve" | "tres-eleve";
export const LEVEL_LABEL: Record<Level, string> = { bas: "Bas", modere: "Modéré", eleve: "Élevé", "tres-eleve": "Très élevé" };

/** Tour de taille : risque élevé au-delà de 102 cm (homme) ou 88 cm (femme). */
export function waistRisk(sex: Sex, waistCm: number): Level | null {
  if (!(waistCm > 0)) return null;
  const [mid, high] = sex === "homme" ? [94, 102] : [80, 88];
  if (waistCm > high) return "eleve";
  if (waistCm >= mid) return "modere";
  return "bas";
}

/** Rapport taille/hanches, arrondi à 0,01. */
export function whr(waistCm: number, hipCm: number): number | null {
  if (!(waistCm > 0) || !(hipCm > 0)) return null;
  return Math.round((waistCm / hipCm) * 100) / 100;
}

// Seuils du tableau « rapport taille/hanches et risque » (Bray et Gray), par tranche d'âge :
// [limite bas/modéré, limite modéré/élevé, limite élevé/très élevé].
const WHR_TABLE: Record<Sex, [number, number, number, number][]> = {
  homme: [[29, 0.83, 0.89, 0.95], [39, 0.84, 0.92, 0.97], [49, 0.88, 0.96, 1.01], [59, 0.90, 0.97, 1.03], [200, 0.91, 0.99, 1.04]],
  femme: [[29, 0.71, 0.78, 0.83], [39, 0.72, 0.79, 0.85], [49, 0.73, 0.80, 0.88], [59, 0.74, 0.82, 0.89], [200, 0.76, 0.84, 0.91]],
};

/** Niveau de risque selon le rapport taille/hanches, l'âge (20 ans et plus) et le sexe. */
export function whrRisk(sex: Sex, age: number, ratio: number): Level | null {
  if (!(ratio > 0) || !(age >= 18)) return null;
  const row = WHR_TABLE[sex].find(r => age <= r[0])!;
  if (ratio < row[1]) return "bas";
  if (ratio < row[2]) return "modere";
  if (ratio < row[3]) return "eleve";
  return "tres-eleve";
}

/** Gras essentiel : en dessous, la santé se dégrade (3 % homme, 12 % femme). */
export const ESSENTIAL_FAT: Record<Sex, number> = { homme: 3, femme: 12 };
/** Moyenne chez le jeune adulte (12 à 15 % homme, 25 à 28 % femme). */
export const AVERAGE_FAT: Record<Sex, [number, number]> = { homme: [12, 15], femme: [25, 28] };

export type GoalWeight = {
  fatMass: number;
  leanMass: number;
  goalWeight: number;
  /** Positif = gras à perdre, négatif = poids à prendre (en gardant la même masse maigre). */
  change: number;
  /** Taux visé sous le gras essentiel. */
  belowEssential: boolean;
};

/** Poids cible = masse maigre / (1 − % de gras visé), à masse maigre constante. */
export function goalWeight(weightKg: number, bodyFatPct: number, targetPct: number, sex: Sex): GoalWeight | null {
  if (!(weightKg > 0) || !(bodyFatPct > 0) || bodyFatPct >= 70 || !(targetPct > 0) || targetPct >= 70) return null;
  const fatMass = weightKg * bodyFatPct / 100;
  const leanMass = weightKg - fatMass;
  const goal = leanMass / (1 - targetPct / 100);
  return {
    fatMass: round1(fatMass),
    leanMass: round1(leanMass),
    goalWeight: round1(goal),
    change: round1(weightKg - goal),
    belowEssential: targetPct < ESSENTIAL_FAT[sex],
  };
}

/** Formule de Siri : % de gras à partir de la densité corporelle (g/cm³). */
export function siri(density: number): number | null {
  if (!(density > 0.9 && density < 1.2)) return null;
  return round1(495 / density - 450);
}

/** Environ 7 700 kcal par kilo de tissu adipeux (3 500 kcal par livre). */
export const KCAL_PER_KG_FAT = 7700;

export type LossPlan = {
  /** Perte de 5 à 15 % du poids de départ, l'objectif recommandé en premier. */
  firstStep: [number, number];
  /** Rythme prudent : 0,5 à 1 kg par semaine, plafonné à 1 % du poids. */
  weeklyKg: [number, number];
  weeks: [number, number];
  /** Déficit quotidien correspondant, en kcal. */
  dailyDeficit: [number, number];
};

export function lossPlan(weightKg: number, toLoseKg: number): LossPlan | null {
  if (!(weightKg > 0) || !(toLoseKg > 0)) return null;
  const cap = weightKg / 100;
  const slow = Math.min(0.5, cap), fast = Math.min(1, cap);
  return {
    firstStep: [round1(weightKg * 0.05), round1(weightKg * 0.15)],
    weeklyKg: [round1(slow), round1(fast)],
    weeks: [Math.ceil(toLoseKg / fast), Math.ceil(toLoseKg / slow)],
    dailyDeficit: [Math.round((slow * KCAL_PER_KG_FAT) / 7 / 10) * 10, Math.round((fast * KCAL_PER_KG_FAT) / 7 / 10) * 10],
  };
}
