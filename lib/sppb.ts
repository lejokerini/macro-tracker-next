// Score SPPB (Short Physical Performance Battery, Guralnik 1994), barème du guide COSA,
// et niveau de circuit proposé selon le classement Vivifrail. Rien n'est enregistré.

export type SppbInput = {
  /** Pieds joints tenus 10 s : true, false, ou null si pas encore fait. */
  feetTogether: boolean | null;
  /** Semi-tandem tenu 10 s. */
  semiTandem: boolean | null;
  /** Tandem : secondes tenues (10 max). */
  tandemSeconds: number | null;
  /** Marche de 4 m : meilleur temps en secondes. */
  gaitSeconds: number | null;
  gaitUnable: boolean;
  /** Cinq levers de chaise : temps en secondes. */
  chairSeconds: number | null;
  chairUnable: boolean;
  /** 2 chutes ou plus dans l'année, ou une chute ayant demandé des soins. */
  fallRisk: boolean;
  /** Situation du jour qui impose le niveau 1 (traitement nouveau, vertiges, sevrage, mauvaise nuit). */
  dayRestriction: boolean;
  /** Feu vert médical pour le niveau 3. */
  medicalClearance: boolean;
};

export type SppbParts = { balance: number | null; gait: number | null; chair: number | null };

export type SppbResult =
  | { complete: false; parts: SppbParts }
  | {
      complete: true;
      parts: { balance: number; gait: number; chair: number };
      total: number;
      category: string;
      /** -1 : pas de circuit collectif ; 0, 1, 2 : niveaux N1, N2, N3. */
      level: -1 | 0 | 1 | 2;
      notes: string[];
    };

export function balanceScore(i: Pick<SppbInput, "feetTogether" | "semiTandem" | "tandemSeconds">): number | null {
  if (i.feetTogether === false) return 0;
  if (i.feetTogether !== true) return null;
  if (i.semiTandem === false) return 1;
  if (i.semiTandem !== true) return null;
  if (i.tandemSeconds === null) return null;
  return 2 + (i.tandemSeconds >= 10 ? 2 : i.tandemSeconds >= 3 ? 1 : 0);
}

export function gaitScore(seconds: number | null, unable: boolean): number | null {
  if (unable) return 0;
  if (seconds === null) return null;
  if (seconds < 4.82) return 4;
  if (seconds <= 6.2) return 3;
  if (seconds <= 8.7) return 2;
  if (seconds < 60) return 1;
  return 0;
}

export function chairScore(seconds: number | null, unable: boolean): number | null {
  if (unable) return 0;
  if (seconds === null) return null;
  if (seconds <= 11.19) return 4;
  if (seconds <= 13.69) return 3;
  if (seconds <= 16.69) return 2;
  if (seconds <= 60) return 1;
  return 0;
}

export function sppbCategory(total: number): string {
  if (total <= 3) return "Limitation sévère (Vivifrail A)";
  if (total <= 6) return "Fragilité (Vivifrail B)";
  if (total <= 9) return "Pré-fragilité (Vivifrail C)";
  return "Robuste (Vivifrail D)";
}

export function scoreSppb(i: SppbInput): SppbResult {
  const parts = {
    balance: balanceScore(i),
    gait: gaitScore(i.gaitSeconds, i.gaitUnable),
    chair: chairScore(i.chairSeconds, i.chairUnable),
  };
  if (parts.balance === null || parts.gait === null || parts.chair === null) return { complete: false, parts };
  const total = parts.balance + parts.gait + parts.chair;
  let level: -1 | 0 | 1 | 2 = total <= 3 ? -1 : total <= 6 ? 0 : total <= 9 ? 1 : 2;
  const notes = [`Équilibre ${parts.balance} · marche ${parts.gait} · chaise ${parts.chair}.`];
  if (level > 0 && i.dayRestriction) { level = 0; notes.push("Situation du jour : niveau 1."); }
  if (level === 2 && !i.medicalClearance) { level = 1; notes.push("Niveau 3 après feu vert médical."); }
  if (i.fallRisk) notes.push("Risque de chute : équilibre surveillé de près, chaise toujours à portée de main.");
  return { complete: true, parts: parts as { balance: number; gait: number; chair: number }, total, category: sppbCategory(total), level, notes };
}

/** Lit un nombre saisi au clavier français (virgule acceptée). */
export function parseDecimal(text: string): number | null {
  const v = parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : null;
}
