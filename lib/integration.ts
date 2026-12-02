// Liaison avec openGym (tracker de musculation) : ce que Macrolens lui envoie.
//
// openGym lit un résumé jour par jour au format « opennutrition.summary.v1 »
// (docs/dev/SISTER_APPS.md dans openGym). Macrolens sert ce même format, en lecture seule :
// calories, protéines, glucides, lipides et objectifs du jour. Jamais le détail des repas.
//
// Ce fichier ne contient que des fonctions pures (pas de Supabase, pas de réseau),
// pour pouvoir les vérifier facilement.

import { createHash, randomBytes } from "crypto";
import { calculateTargets } from "@/lib/nutrition";
import type { Food, MealLogItem, Profile } from "@/lib/types";

export const SUMMARY_SCHEMA = "opennutrition.summary.v1";
export const SUMMARY_SCOPE = "summary:read";
export const TOKEN_PREFIX = "on_";
export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_RANGE_DAYS = 400;
// Un repas « riche en protéines » : au moins 0,4 g par kg de poids de corps (même seuil qu'openNutrition).
export const PROTEIN_MEAL_G_PER_KG = 0.4;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export type SummaryDay = {
  date: string;
  energy: number;
  protein: number;
  carbohydrate: number;
  fat: number;
  complete: boolean;
  targets?: { energy: number; protein: number };
  proteinMeals?: number;
};

type SavedState = {
  profiles?: Profile[];
  activeProfileId?: string;
  logs?: MealLogItem[];
  offFoods?: Food[];
};

const round1 = (v: number) => Math.round(v * 10) / 10;

/** La date du jour à Paris (AAAA-MM-JJ) : un jour n'est « complet » qu'une fois terminé. */
export function parisToday(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Lit ?from=&to= ; par défaut les 14 derniers jours. null si la plage est invalide ou trop longue. */
export function parseRange(from: string | null, to: string | null, today: string): { from: string; to: string } | null {
  const t = to || today;
  const f = from || new Date(Date.parse(t) - 13 * DAY_MS).toISOString().slice(0, 10);
  if (!ISO_DATE.test(f) || !ISO_DATE.test(t) || Number.isNaN(Date.parse(f)) || Number.isNaN(Date.parse(t))) return null;
  if (f > t) return null;
  if ((Date.parse(t) - Date.parse(f)) / DAY_MS >= MAX_RANGE_DAYS) return null;
  return { from: f, to: t };
}

/**
 * Le résumé jour par jour, à partir de la sauvegarde cloud de l'utilisateur.
 * `findFood` cherche dans la base commune ; les aliments créés ou scannés par
 * l'utilisateur (offFoods) passent en premier. Seuls les jours avec au moins un repas sont envoyés.
 */
export function buildSummary(state: SavedState, range: { from: string; to: string }, findFood: (id: string) => Food | undefined, today: string) {
  const own = new Map((state.offFoods || []).map(f => [f.id, f]));
  const lookup = (id: string) => own.get(id) ?? findFood(id);
  const profile = (state.profiles || []).find(p => p.id === state.activeProfileId) ?? (state.profiles || [])[0];
  let targets: SummaryDay["targets"];
  if (profile) {
    try {
      const t = calculateTargets(profile);
      if (Number.isFinite(t.kcal) && Number.isFinite(t.protein)) targets = { energy: Math.round(t.kcal), protein: Math.round(t.protein) };
    } catch { /* profil incomplet : pas d'objectifs */ }
  }
  const proteinMealMin = profile?.weightKg ? profile.weightKg * PROTEIN_MEAL_G_PER_KG : null;

  type Acc = { energy: number; protein: number; carbohydrate: number; fat: number; meals: Map<string, number> };
  const byDate = new Map<string, Acc>();
  for (const l of state.logs || []) {
    if (!l || typeof l.date !== "string" || l.date < range.from || l.date > range.to) continue;
    const food = lookup(l.foodId);
    const qty = Number(l.qty);
    if (!food || !Number.isFinite(qty) || qty <= 0) continue;
    const r = qty / 100;
    const acc = byDate.get(l.date) || { energy: 0, protein: 0, carbohydrate: 0, fat: 0, meals: new Map() };
    acc.energy += (food.macros.kcal || 0) * r;
    acc.protein += (food.macros.protein || 0) * r;
    acc.carbohydrate += (food.macros.carbs || 0) * r;
    acc.fat += (food.macros.fat || 0) * r;
    acc.meals.set(l.meal, (acc.meals.get(l.meal) || 0) + (food.macros.protein || 0) * r);
    byDate.set(l.date, acc);
  }

  const days: SummaryDay[] = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, a]) => {
      const day: SummaryDay = {
        date,
        energy: Math.round(a.energy),
        protein: round1(a.protein),
        carbohydrate: round1(a.carbohydrate),
        fat: round1(a.fat),
        complete: date < today,
      };
      if (targets) day.targets = targets;
      if (proteinMealMin) day.proteinMeals = Math.min(12, [...a.meals.values()].filter(p => p >= proteinMealMin).length);
      return day;
    });
  return { schema: SUMMARY_SCHEMA, from: range.from, to: range.to, days };
}

/** Un jeton `on_…` (affiché une seule fois) ; seule son empreinte est gardée en base. */
export function newToken() {
  return TOKEN_PREFIX + randomBytes(24).toString("base64url");
}

export function hashSecret(secret: string) {
  return createHash("sha256").update(secret.trim()).digest("hex");
}

// Code d'appairage : 8 caractères faciles à recopier (pas de 0/O, 1/I/L).
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newPairCode() {
  const bytes = randomBytes(8);
  return [...bytes].map(b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
export function normalizeCode(raw: unknown) {
  return String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Origines autorisées pour l'app web openGym (INTEGRATION_ORIGINS, sinon OPENGYM_URL). Jamais « * ». */
export function allowedOrigins(env: Record<string, string | undefined> = process.env) {
  const raw = env.INTEGRATION_ORIGINS || env.OPENGYM_URL || "";
  return raw.split(",").map(s => s.trim().replace(/\/+$/, "")).filter(s => /^https?:\/\/[^/]+$/.test(s));
}

export function corsHeaders(origin: string | null, env: Record<string, string | undefined> = process.env): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (origin && allowedOrigins(env).includes(origin.replace(/\/+$/, ""))) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}
