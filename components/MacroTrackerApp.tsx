"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Session } from "@supabase/supabase-js";
import { ensureCiqualLoaded, estimateServingGrams, findFood, findFoodByBarcode, foods, formatQuantity, isCustomFood, isPieceInput, quantityToNutritionGrams, registerUserFoods, searchFoods, STORES } from "@/lib/food-engine";
import { buildWeeklyReport } from "@/lib/report";
import { COACH_PROGRAMS, adaptiveTDEE, average7, calculateTargets, effortFueling, isCoachProgram, theoreticalMaintenance, logMacros, recipeMacros, sumIngredients, tdeeHistory, trainingZones, weeklyRecap, weightTrendRecommendation, weightTrendPerWeek, type EffortIntensity } from "@/lib/nutrition";
import { COACH, coachWhatsAppLink } from "@/lib/coach";
import { makeT, LANGS, type Lang } from "@/lib/i18n";
import { TRAINING_METHODS, MEASURE_TOOLS, GOAL_SESSIONS, COMMON_MISTAKES, ENERGY_CONTRIB, ENERGY_RECOVERY, ENERGY_PRINCIPLES, bi } from "@/lib/training";
import { buildShoppingList, generateProgram, scoreProgram } from "@/lib/planner";
import { seedRecipes } from "@/data/recipes";
import { prepRecipes } from "@/data/prep-recipes";
import { createBrowserSupabaseClient } from "@/lib/supabase";
import OpenGymLink from "@/components/OpenGymLink";
import { hasMuscu, mergeMuscu, readLocalMuscu, writeLocalMuscu, type MuscuData } from "@/lib/muscu-sync";
import { BROKEN_KEY, readBase, readLocalPrep, STORAGE_KEY, SYNC_BASE_KEY, writeJson, writeLocalPrep } from "@/lib/app-storage";
import { mergeDocs, syncBase, type PrepSync, type SyncDoc } from "@/lib/cloud-merge";
import { syncCloud } from "@/lib/cloud-sync";
import { isoDay, plausibleWeight, rollDay, stepLog, type LogUnit } from "@/lib/journal";
import { recipeFood } from "@/lib/recipe-food";
import Link from "next/link";
import { Apple, ArrowLeft, Camera, ChevronRight, CirclePlus, Coffee, Cookie, Droplets, Eye, EyeOff, Flame, Globe, House, Menu, Moon, NotebookPen, Plus, Scale, ScanBarcode, Soup, Star, Sun, Utensils, UtensilsCrossed, X } from "lucide-react";
import { NAV, type Tab } from "@/components/nav-items";
import TodayPanel from "@/components/TodayPanel";
import MacroStrip from "@/components/MacroStrip";
import ProgramList from "@/components/ProgramList";
import ShoppingList from "@/components/ShoppingList";
import { dayLabel, num } from "@/lib/format";
import type { MicroKey } from "@/lib/micros";
import { BmiInfoModal, CaloriesInfoModal, cleanNumber, FoodPicture, HistoryChart, HydrationInfoModal, MetabolismInfoModal, MicroDetailModal, MicroInline, MicroPanel, ProductCard, ProductResults, ProgressRing, QuantityPicker, sourceLabel, bmiCategory, TdeeSparkline, WeightChart } from "@/components/app-widgets";
import { searchOpenFoodFacts } from "@/lib/openfoodfacts";
import dynamic from "next/dynamic";
import type { MacroKind } from "@/components/MacroInfoModal";
import { buildScannedFood, type EditableScanItem } from "@/lib/calsnap";
import { CIQUAL_FOOD_COUNT } from "@/data/ciqual-meta";
import type { DietType, Food, MealLogItem, MealType, PantryItem, Profile, ProgramMeal, Recipe, Store, WeightLog } from "@/lib/types";

type State = { profiles: Profile[]; activeProfileId?: string; logs: MealLogItem[]; pantry: PantryItem[]; weights: WeightLog[]; recipes: Recipe[]; program: ProgramMeal[]; offFoods: Food[]; favorites: string[]; water: Record<string, number>; premium?: boolean; lang?: Lang };

const MEALS: MealType[] = ["Petit-déjeuner", "Déjeuner", "Dîner", "Collation"];
const CATALOG_PAGE = 40;
const FOOD_STATES: Partial<Record<Food["state"], string>> = { brut: "Brut", cuit: "Cuit", egoutte: "Égoutté", prepare: "Préparé" };
const MEAL_ICONS: Record<MealType, typeof Coffee> = { "Petit-déjeuner": Coffee, "Déjeuner": Utensils, "Dîner": Soup, "Collation": Cookie };
const ALLERGENS = ["gluten","lait","oeufs","soja","fruits_a_coque","arachide","poisson","crustaces","mollusques","sesame","graines","moutarde","celeri","alcool"];
const ALLERGEN_LABELS: Record<string,string> = { gluten:"Gluten", lait:"Lait", oeufs:"Œufs", soja:"Soja", fruits_a_coque:"Fruits à coque", arachide:"Arachide", poisson:"Poisson", crustaces:"Crustacés", mollusques:"Mollusques", sesame:"Sésame", graines:"Graines & pépins", moutarde:"Moutarde", celeri:"Céleri", alcool:"Alcool" };
// Recettes fournies avec l'appli (base Macrolens + Prep Semaine). Celles qui manquent dans une
// sauvegarde plus ancienne y sont ajoutées, sans toucher aux recettes perso.
const builtInRecipes: Recipe[] = [...seedRecipes, ...prepRecipes];
function withBuiltInRecipes(list?: Recipe[]): Recipe[] {
  if (!list?.length) return builtInRecipes;
  const ids = new Set(list.map(r => r.id));
  return [...list, ...builtInRecipes.filter(r => !ids.has(r.id))];
}
const emptyState: State = { profiles: [], logs: [], pantry: [], weights: [], recipes: builtInRecipes, program: [], offFoods: [], favorites: [], water: {}, premium: false, lang: "fr" };
function hasUserData(state: State) {
  return state.profiles.length > 0 || state.logs.length > 0 || state.pantry.length > 0 || state.weights.length > 0 || state.program.length > 0;
}
// Sauvegarde complète : l'appli, plus le planning Prep semaine et les séances de musculation,
// qui ont leurs propres clés sur l'appareil.
type Backup = State & { prep?: PrepSync; muscu?: Partial<MuscuData>; savedAt?: string };
function stateToDoc(state: State): State & SyncDoc {
  return { ...state, recipes: withBuiltInRecipes(state.recipes), prep: typeof window === "undefined" ? undefined : readLocalPrep(localStorage) };
}
function stateFromDoc(doc: Partial<Backup>): State {
  const { prep: _prep, muscu: _muscu, savedAt: _savedAt, ...rest } = doc;
  const merged = { ...emptyState, ...rest };
  return { ...merged, profiles: migrateGoals(merged.profiles), recipes: withBuiltInRecipes(merged.recipes) };
}
function migrateGoals(profiles: Profile[] = []): Profile[] {
  return profiles.map(p => ((p as unknown as { goal: string }).goal === "lean_bulk" ? { ...p, goal: "prise_masse" } : p));
}
function recipeIsSoyFree(r: Recipe) {
  return !r.ingredients.some(it => findFood(it.foodId)?.allergens.includes("soja"));
}
function currentFasting(p?: Profile): string {
  const raw = String(p?.fasting || (p?.intermittentFasting ? "window_pm" : "none"));
  return raw === "16_8" || raw === "18_6" || raw === "20_4" ? "window_pm" : raw;
}


function uid(prefix="id") { return `${prefix}_${crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)}`; }
const isoLocal = isoDay;
function today() { return isoDay(new Date()); }
function frNum(v: FormDataEntryValue | string | null | undefined, fallback: number) {
  const x = Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(x) ? x : fallback;
}
// Convertit une quantité saisie (pièce / g / cl) en grammes pour les calculs.
function qtyToGrams(food: Food | undefined, qty: number, unit: "piece" | "g" | "cl") {
  if (!food) return qty;
  if (unit === "piece") return qty * estimateServingGrams(food);
  if (unit === "cl") return qty * 10;
  return qty;
}

function macrosFromBaseGrams(food: Food | undefined, baseGrams: number) {
  const ratio = Math.max(0, Number.isFinite(baseGrams) ? baseGrams : 0) / 100;
  if (!food) return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, grams: 0 };
  return {
    kcal: Math.round(food.macros.kcal * ratio),
    protein: +(food.macros.protein * ratio).toFixed(1),
    carbs: +(food.macros.carbs * ratio).toFixed(1),
    fat: +(food.macros.fat * ratio).toFixed(1),
    fiber: +(food.macros.fiber * ratio).toFixed(1),
    grams: Math.round(baseGrams),
  };
}
function scaledMicrosFromBase(food: Food | undefined, baseGrams: number) {
  if (!food?.micros) return {} as Partial<Record<MicroKey, number>>;
  const ratio = baseGrams / 100;
  return Object.fromEntries(Object.entries(food.micros).map(([k,v]) => [k, cleanNumber(Number(v || 0) * ratio)])) as Partial<Record<MicroKey, number>>;
}
function dayMicros(logs: MealLogItem[], date: string) {
  const out: Partial<Record<MicroKey, number>> = {};
  logs.filter(l => l.date === date).forEach(l => {
    const f = findFood(l.foodId);
    const micros = scaledMicrosFromBase(f, l.qty);
    Object.entries(micros).forEach(([k, v]) => { out[k as MicroKey] = cleanNumber((out[k as MicroKey] || 0) + Number(v || 0)); });
  });
  return out;
}
function recipeScaledMacros(recipe: Recipe, servingTarget: number) {
  const factor = servingTarget / Math.max(1, recipe.servings);
  const base = sumIngredients(recipe.ingredients.map(i => ({ foodId: i.foodId, qty: i.qty * factor })));
  return { kcal: Math.round(base.kcal), protein: Math.round(base.protein), carbs: Math.round(base.carbs), fat: Math.round(base.fat), fiber: Math.round(base.fiber) };
}
function defaultRecipeSteps(recipe: Recipe) {
  const generic = recipe.instructions.join(" ").toLowerCase().includes("préparer les ingrédients");
  if (!generic && recipe.instructions.length > 2) return recipe.instructions;
  const ingredientNames = recipe.ingredients.map(i => findFood(i.foodId)?.name).filter(Boolean).slice(0, 6).join(", ");
  const cold = recipe.tags.some(t => ["froid", "salade", "rapide", "frais"].includes(t.toLowerCase()));
  return [
    `Préparer et peser les ingrédients : ${ingredientNames}.`,
    "Laver, éplucher et découper les fruits ou légumes si nécessaire.",
    cold ? "Assembler les ingrédients froids dans un bol ou une assiette." : "Cuire séparément les féculents et/ou légumes selon leur temps de cuisson.",
    cold ? "Ajouter la source de protéines, l'assaisonnement et mélanger doucement." : "Cuire ou réchauffer la source de protéines, puis assembler avec les légumes et féculents.",
    "Assaisonner progressivement, goûter, puis ajuster sel, poivre, épices, herbes ou citron.",
    `Servir immédiatement ou conserver au frais jusqu'à ${recipe.storageDays} jour(s) dans une boîte hermétique.`
  ];
}

// Fenêtres chargées à la demande : leur code (dont le lecteur de code-barres) n'est
// téléchargé qu'à la première ouverture, et non plus au démarrage de l'app.
const ModalLoading = () => <div className="snap-overlay" aria-busy="true" />;
const SnapModal = dynamic(() => import("@/components/SnapModal"), { ssr: false, loading: ModalLoading });
const BarcodeScanModal = dynamic(() => import("@/components/BarcodeScanModal"), { ssr: false, loading: ModalLoading });
const BodyFatModal = dynamic(() => import("@/components/BodyFatModal"), { ssr: false, loading: ModalLoading });
const MacroInfoModal = dynamic(() => import("@/components/MacroInfoModal"), { ssr: false, loading: ModalLoading });
const CreateRecipeModal = dynamic(() => import("@/components/CreateRecipeModal"), { ssr: false, loading: ModalLoading });
const CustomFoodModal = dynamic(() => import("@/components/CustomFoodModal"), { ssr: false, loading: ModalLoading });

// Devient vrai à la première ouverture puis le reste : la fenêtre reste montée
// ensuite et garde son contenu entre deux ouvertures, comme avant.
function useOpenedOnce(open: boolean) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}

export default function MacroTrackerApp() {
  const [state, setState] = useState<State>(emptyState);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [date, setDate] = useState(today());
  const [copyDate, setCopyDate] = useState(today());
  const [progressPeriod, setProgressPeriod] = useState(7);
  const [weightInput, setWeightInput] = useState("");
  const [pantryQuery, setPantryQuery] = useState("");
  const [pantrySelectedFood, setPantrySelectedFood] = useState("");
  const [pantryQty, setPantryQty] = useState(100);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [bmiInfoOpen, setBmiInfoOpen] = useState(false);
  const [metabInfoOpen, setMetabInfoOpen] = useState(false);
  const [hydrInfoOpen, setHydrInfoOpen] = useState(false);
  const [kcalInfoOpen, setKcalInfoOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selectedMeal, setSelectedMeal] = useState<MealType>("Déjeuner");
  const [selectedFood, setSelectedFood] = useState("");
  const [catLimit, setCatLimit] = useState(CATALOG_PAGE);
  // Sur téléphone, la liste des recettes et la fiche ne tiennent pas ensemble : on montre l'une ou l'autre.
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [qty, setQty] = useState(100);
  const [journalUnit, setJournalUnit] = useState<"piece" | "g" | "cl">("g");
  const [recipeQuery, setRecipeQuery] = useState("");
  const [recipeMealFilter, setRecipeMealFilter] = useState<"all" | MealType>("all");
  const [onlyMealPrep, setOnlyMealPrep] = useState(false);
  const [onlySoyFree, setOnlySoyFree] = useState(false);
  const [createRecipeOpen, setCreateRecipeOpen] = useState(false);
  const createRecipeMounted = useOpenedOnce(createRecipeOpen);
  const [ciqualReady, setCiqualReady] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState(seedRecipes[0]?.id || "");
  const [recipeServings, setRecipeServings] = useState(1);
  const [servingsText, setServingsText] = useState("");
  // Ce qu'on mange (et pas ce qu'on prépare) : une portion par défaut, au repas de la recette.
  const [eatenPortions, setEatenPortions] = useState(1);
  const [eatenMeal, setEatenMeal] = useState<MealType | null>(null);
  const [servingsFocused, setServingsFocused] = useState(false);
  const [checkedRecipeItems, setCheckedRecipeItems] = useState<Record<string, boolean>>({});
  const [offResults, setOffResults] = useState<Food[]>([]);
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState("");
  const [snapOpen, setSnapOpen] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [bodyFat, setBodyFat] = useState("");
  const [bfModalOpen, setBfModalOpen] = useState(false);
  const [macroInfo, setMacroInfo] = useState<MacroKind | null>(null);
  const snapMounted = useOpenedOnce(snapOpen);
  const barcodeMounted = useOpenedOnce(barcodeOpen);
  const [customFoodOpen, setCustomFoodOpen] = useState(false);
  const [customFoodSeed, setCustomFoodSeed] = useState("");
  const [reportFeeling, setReportFeeling] = useState("");
  const bfModalMounted = useOpenedOnce(bfModalOpen);
  const macroInfoMounted = useOpenedOnce(macroInfo !== null);
  const [microDetail, setMicroDetail] = useState<MicroKey | null>(null);
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [gentleStart, setGentleStart] = useState(true);
  const [effortMin, setEffortMin] = useState(120);
  const [effortIntensity, setEffortIntensity] = useState<EffortIntensity>("modere");
  const [effortHeat, setEffortHeat] = useState(false);
  const [effortSport, setEffortSport] = useState("run");
  const [effortRestHr, setEffortRestHr] = useState(0);
  const [effortQuality, setEffortQuality] = useState("aero");
  const [methodFil, setMethodFil] = useState("");
  const [methodOpen, setMethodOpen] = useState(-1);
  const [qDetails, setQDetails] = useState(false);
  const [bioDistIdx, setBioDistIdx] = useState(0);
  const [bioRecovOpen, setBioRecovOpen] = useState(false);
  const [bioPrincOpen, setBioPrincOpen] = useState(false);
  const [recapSeen, setRecapSeen] = useState<string | null>(null);
  const [recapChecked, setRecapChecked] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [lastCloudSaveAt, setLastCloudSaveAt] = useState<string>("");
  const [cloudHydrated, setCloudHydrated] = useState(false);
  // Rien n'est enregistré ni synchronisé tant que les données de l'appareil ne sont pas relues.
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);
  const syncing = useRef(false);
  const syncAgain = useRef(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dynamicFoods = useMemo(() => {
    const map = new Map<string, Food>();
    [...(state.offFoods || []), ...offResults].forEach(f => map.set(f.id, f));
    const list = [...map.values()];
    // Rend ces aliments visibles pour tous les calculs (TDEE réel, récap, bilan).
    registerUserFoods(list);
    return list;
  }, [state.offFoods, offResults]);
  // Aliments de l'utilisateur proposés dans la recherche : créés à la main ou déjà
  // scannés (pas les lignes issues d'une analyse photo).
  const userSavedFoods = useMemo(() => (state.offFoods || []).filter(f => f.source !== "estimated"), [state.offFoods]);
  const myFoods = useMemo(() => (state.offFoods || []).filter(f => isCustomFood(f)), [state.offFoods]);
  const usedFoodIds = useMemo(() => new Set(state.logs.map(l => l.foodId)), [state.logs]);
  const allFoods = useMemo(() => [...dynamicFoods, ...foods], [dynamicFoods, ciqualReady]);
  function findFoodAny(id?: string) { return id ? allFoods.find(f => f.id === id) : undefined; }
  const recentFoods = useMemo(() => {
    const seen = new Set<string>();
    const out: Food[] = [];
    for (let i = state.logs.length - 1; i >= 0 && out.length < 10; i--) {
      const id = state.logs[i].foodId;
      if (seen.has(id)) continue;
      seen.add(id);
      const f = allFoods.find(x => x.id === id);
      if (f) out.push(f);
    }
    return out;
  }, [state.logs, allFoods]);
  const favoriteFoods = useMemo(() => (state.favorites || []).map(id => allFoods.find(f => f.id === id)).filter((f): f is Food => !!f), [state.favorites, allFoods]);

  const activeProfile = state.profiles.find(p => p.id === state.activeProfileId);
  const targets = activeProfile ? calculateTargets(activeProfile) : null;
  const waterGoal = activeProfile?.customWaterMl && activeProfile.customWaterMl > 0 ? activeProfile.customWaterMl : (activeProfile ? Math.max(1500, Math.round(activeProfile.weightKg * 35)) : 2000);
  const lang: Lang = state.lang || "fr";
  const tr = makeT(lang);
  const weightGoal = (() => {
    const tw = activeProfile?.targetWeightKg;
    if (!tw || tw <= 0) return null;
    const cur = average7(state.weights);
    if (cur == null) return null;
    const diff = Math.round((tw - cur) * 10) / 10; // + = prendre, - = perdre
    const reached = Math.abs(diff) < 0.3;
    const daysLeft = activeProfile?.targetDate ? Math.round((new Date(activeProfile.targetDate + "T12:00:00").getTime() - Date.now()) / 86400000) : null;
    const requiredPerWeek = (daysLeft != null && daysLeft > 0) ? Math.round((diff / (daysLeft / 7)) * 100) / 100 : null;
    const safeMax = diff < 0 ? Math.min(1, Math.round(cur * 0.01 * 100) / 100) : 0.5;
    const paceOk = requiredPerWeek == null ? null : Math.abs(requiredPerWeek) <= safeMax + 0.02;
    const trend = weightTrendPerWeek(state.weights);
    let etaDate: string | null = null;
    let movingToward: boolean | null = null;
    if (trend != null && !reached) {
      if (Math.abs(trend) < 0.05) movingToward = null; // poids stable
      else {
        movingToward = (diff < 0 && trend < 0) || (diff > 0 && trend > 0);
        if (movingToward) etaDate = new Date(Date.now() + (diff / trend) * 7 * 86400000).toLocaleDateString(lang === "es" ? "es-ES" : "fr-FR");
      }
    }
    return { cur, target: tw, diff, reached, daysLeft, requiredPerWeek, safeMax, paceOk, trend, etaDate, movingToward };
  })();
  const maintenanceKcal = activeProfile ? theoreticalMaintenance(activeProfile) : 0;
  const adaptiveTdee = adaptiveTDEE(state.logs, state.weights);
  const tdeeHist = tdeeHistory(state.logs, state.weights);
  const effortFuel = effortFueling({ durationMin: effortMin, intensity: effortIntensity, weightKg: activeProfile?.weightKg || 70, heat: effortHeat });
  const recap = weeklyRecap(state.logs, state.weights);
  const recapDue = recapChecked && recap.daysLogged > 0 && (!recapSeen || (new Date(today()).getTime() - new Date(recapSeen).getTime()) / 86400000 >= 7);
  const fcMax = activeProfile?.age && activeProfile.age > 0 ? Math.round(208 - 0.7 * activeProfile.age) : null; // FC max estimée (Tanaka 2001)
  const zoneCalc = fcMax ? trainingZones(fcMax, effortRestHr > 0 ? effortRestHr : undefined) : null;
  // Calories conseillées pour tenir le rythme de l'objectif (base = TDEE réel si fiable, sinon maintien théorique).
  const goalEatKcal = weightGoal && weightGoal.requiredPerWeek != null
    ? Math.round(((adaptiveTdee.reliable ? adaptiveTdee.tdee : maintenanceKcal) + (weightGoal.requiredPerWeek * 7700) / 7) / 10) * 10
    : null;
  const latestWeight = state.weights.length ? [...state.weights].sort((a, b) => a.date.localeCompare(b.date))[state.weights.length - 1].weightKg : activeProfile?.weightKg;
  const bmi = activeProfile && latestWeight && activeProfile.heightCm > 0 ? latestWeight / Math.pow(activeProfile.heightCm / 100, 2) : null;
  const categories = useMemo(() => ["all", ...Array.from(new Set(foods.map(f => f.category))).sort((a,b)=>a.localeCompare(b,"fr"))], [ciqualReady]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try { setState(stateFromDoc(JSON.parse(raw))); } catch {
        // Sauvegarde illisible : on la met de côté, et la prochaine synchronisation ne supprime rien.
        try { localStorage.setItem(BROKEN_KEY, raw); localStorage.removeItem(SYNC_BASE_KEY); } catch {}
      }
    } else localStorage.removeItem(SYNC_BASE_KEY);
    const rawAutoSync = localStorage.getItem(`${STORAGE_KEY}:autoSync`);
    if (rawAutoSync) setAutoSync(rawAutoSync !== "false");
    setLoaded(true);
    // Un autre onglet a enregistré (autre fenêtre, page Prep semaine) : on reprend ses données.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try { setState(stateFromDoc(JSON.parse(e.newValue))); } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const json = JSON.stringify(state);
    if (json === localStorage.getItem(STORAGE_KEY)) return;
    // Sans enregistrement local, les empreintes ne valent plus rien : ce qui manque passerait pour supprimé.
    if (!writeJson(localStorage, STORAGE_KEY, state)) { localStorage.removeItem(SYNC_BASE_KEY); if (!writeJson(localStorage, STORAGE_KEY, state)) showToast(tr("save.full")); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, loaded]);
  useEffect(() => { localStorage.setItem(`${STORAGE_KEY}:autoSync`, String(autoSync)); }, [autoSync]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const closers = document.querySelectorAll<HTMLButtonElement>(".snap-overlay .snap-close");
      closers[closers.length - 1]?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Appli restée ouverte la nuit : « aujourd'hui » suit le calendrier.
  const lastToday = useRef(today());
  useEffect(() => {
    const check = () => {
      const now = today(), before = lastToday.current;
      if (now === before) return;
      lastToday.current = now;
      setDate(d => rollDay(d, before, now));
      setCopyDate(d => rollDay(d, before, now));
    };
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, []);
  useEffect(() => { try { setRecapSeen(localStorage.getItem("macrolens-recap-seen")); } catch {} setRecapChecked(true); }, []);
  useEffect(() => {
    if (!recapDue) return;
    try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("Macrolens", { body: tr("recap.nudge") }); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recapDue]);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setCloudHydrated(false);
      if (!nextSession) {
        setLastCloudSaveAt("");
        setSyncStatus("");
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  // La recherche passe après l'affichage de la frappe : le champ reste fluide sur un téléphone lent.
  const searchQuery = useDeferredValue(query);
  const staticVisibleFoods = useMemo(() => searchFoods(searchQuery, { category, diet: activeProfile?.diet, excludeAllergens: activeProfile?.allergies, extra: searchQuery.trim() ? userSavedFoods : myFoods }), [searchQuery, category, activeProfile?.diet, activeProfile?.allergies, ciqualReady, userSavedFoods, myFoods]);
  const pantryOptions = useMemo(() => searchFoods(pantryQuery, { diet: activeProfile?.diet, excludeAllergens: activeProfile?.allergies }).slice(0, 300), [pantryQuery, activeProfile?.diet, activeProfile?.allergies, ciqualReady]);
  const pantrySelectedObj = pantrySelectedFood ? findFoodAny(pantrySelectedFood) : undefined;
  useEffect(() => {
    if (!pantryOptions.length) { if (pantrySelectedFood) setPantrySelectedFood(""); return; }
    if (!pantryOptions.some(f => f.id === pantrySelectedFood)) setPantrySelectedFood(pantryOptions[0].id);
  }, [pantryOptions, pantrySelectedFood]);
  useEffect(() => { if (pantrySelectedObj) setPantryQty(isPieceInput(pantrySelectedObj) ? 1 : 100); }, [pantrySelectedObj?.id]);
  const visibleFoods = useMemo(() => {
    const map = new Map<string, Food>();
    if (category === "all" || category.startsWith("Produit de marque")) offResults.forEach(f => map.set(f.id, f));
    staticVisibleFoods.forEach(f => map.set(f.id, f));
    return [...map.values()];
  }, [staticVisibleFoods, offResults, category]);
  const foodOptions = useMemo(() => visibleFoods.slice(0, 300), [visibleFoods]);
  useEffect(() => {
    if (foodOptions.length === 0) { if (selectedFood) setSelectedFood(""); return; }
    if (!foodOptions.some(f => f.id === selectedFood)) setSelectedFood(foodOptions[0].id);
  }, [foodOptions, selectedFood]);
  useEffect(() => {
    const q = query.trim();
    setOffError("");
    if (q.length < 3) { setOffResults([]); setOffLoading(false); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setOffLoading(true);
        const results = await searchOpenFoodFacts(q, 10);
        if (!controller.signal.aborted) setOffResults(results);
      } catch (error) {
        if (!controller.signal.aborted) {
          setOffResults([]);
          setOffError("Recherche Open Food Facts indisponible pour le moment.");
        }
      } finally {
        if (!controller.signal.aborted) setOffLoading(false);
      }
    }, 450);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query]);
  // Tant que rien n'est cherché, le journal reste court : ni résultats, ni fiche.
  const searching = query.trim() !== "";
  const selectedFoodObj = selectedFood ? findFoodAny(selectedFood) : undefined;
  useEffect(() => {
    if (!selectedFoodObj) return;
    const u: "piece" | "g" | "cl" = isPieceInput(selectedFoodObj) ? "piece" : selectedFoodObj.unit === "ml" ? "cl" : "g";
    setJournalUnit(u);
    setQty(u === "piece" ? 1 : u === "cl" ? 25 : 100);
  }, [selectedFoodObj?.id]);
  function changeJournalUnit(u: "piece" | "g" | "cl") {
    setJournalUnit(u);
    setQty(u === "piece" ? 1 : u === "cl" ? 25 : 100);
  }

  const selectedBaseGrams = qtyToGrams(selectedFoodObj, qty, journalUnit);
  const selectedPreview = macrosFromBaseGrams(selectedFoodObj, selectedBaseGrams);
  const selectedMicros = scaledMicrosFromBase(selectedFoodObj, selectedBaseGrams);
  const dayLogs = state.logs.filter(l => l.date === date);
  const totals = useMemo(() => {
    return state.logs.filter(l => l.date === date).reduce((acc, l) => {
      const f = findFoodAny(l.foodId);
      const m = macrosFromBaseGrams(f, l.qty);
      return { kcal: acc.kcal + m.kcal, protein: +(acc.protein + m.protein).toFixed(1), carbs: +(acc.carbs + m.carbs).toFixed(1), fat: +(acc.fat + m.fat).toFixed(1), fiber: +(acc.fiber + m.fiber).toFixed(1) };
    }, { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  }, [state.logs, date, allFoods]);
  const microsToday = useMemo(() => {
    const out: Partial<Record<MicroKey, number>> = {};
    state.logs.filter(l => l.date === date).forEach(l => {
      const micros = scaledMicrosFromBase(findFoodAny(l.foodId), l.qty);
      Object.entries(micros).forEach(([k, v]) => { out[k as MicroKey] = cleanNumber((out[k as MicroKey] || 0) + Number(v || 0)); });
    });
    return out;
  }, [state.logs, date, allFoods]);
  const streak = useMemo(() => {
    const set = new Set(state.logs.map(l => l.date));
    let s = 0;
    const d = new Date();
    if (!set.has(isoLocal(d))) d.setDate(d.getDate() - 1);
    while (set.has(isoLocal(d))) { s++; d.setDate(d.getDate() - 1); }
    return s;
  }, [state.logs]);
  const history = useMemo(() => {
    const period = progressPeriod;
    const start = new Date(); start.setDate(start.getDate() - (period - 1));
    const startIso = isoLocal(start);
    const byDate = new Map<string, { kcal: number; protein: number; carbs: number; fat: number }>();
    state.logs.forEach(l => {
      if (l.date < startIso) return;
      const m = macrosFromBaseGrams(findFoodAny(l.foodId), l.qty);
      const cur = byDate.get(l.date) || { kcal: 0, protein: 0, carbs: 0, fat: 0 };
      cur.kcal += m.kcal; cur.protein += m.protein; cur.carbs += m.carbs; cur.fat += m.fat;
      byDate.set(l.date, cur);
    });
    const loggedDays = [...byDate.values()];
    const daysLogged = loggedDays.length;
    const sum = loggedDays.reduce((a, d) => ({ kcal: a.kcal + d.kcal, protein: a.protein + d.protein, carbs: a.carbs + d.carbs, fat: a.fat + d.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
    const avg = daysLogged ? { kcal: Math.round(sum.kcal / daysLogged), protein: Math.round(sum.protein / daysLogged), carbs: Math.round(sum.carbs / daysLogged), fat: Math.round(sum.fat / daysLogged) } : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    let calOk = 0, protOk = 0;
    if (targets) loggedDays.forEach(d => {
      if (Math.abs(d.kcal - targets.kcal) <= targets.kcal * 0.1) calOk++;
      if (d.protein >= targets.protein * 0.9) protOk++;
    });
    const pctCal = daysLogged ? Math.round((calOk / daysLogged) * 100) : 0;
    const pctProt = daysLogged ? Math.round((protOk / daysLogged) * 100) : 0;
    const bucketDays = period <= 30 ? 1 : period <= 182 ? 7 : 30;
    const nBuckets = Math.ceil(period / bucketDays);
    const points: { kcal: number; label: string }[] = [];
    for (let b = 0; b < nBuckets; b++) {
      let bs = 0, bc = 0, lastIso = "";
      for (let k = 0; k < bucketDays; k++) {
        const off = b * bucketDays + k;
        if (off >= period) break;
        const dd = new Date(start); dd.setDate(start.getDate() + off);
        lastIso = isoLocal(dd);
        const dv = byDate.get(lastIso);
        if (dv) { bs += dv.kcal; bc++; }
      }
      points.push({ kcal: bc ? Math.round(bs / bc) : 0, label: lastIso });
    }
    return { avg, daysLogged, daysInPeriod: period, pctCal, pctProt, points };
  }, [state.logs, progressPeriod, targets, allFoods]);
  const programScore = activeProfile && targets ? scoreProgram(state.program, state.recipes, targets, activeProfile.weeklyBudget, activeProfile.store) : null;
  const shopping = activeProfile ? buildShoppingList(state.program, state.recipes, state.pantry, activeProfile.store) : [];

  const filteredRecipes = useMemo(() => state.recipes.filter(r => {
    const q = recipeQuery.trim().toLowerCase();
    if (recipeMealFilter !== "all" && r.mealType !== recipeMealFilter) return false;
    if (onlyMealPrep && !r.tags.some(t => t.toLowerCase().includes("meal prep"))) return false;
    if (onlySoyFree && !recipeIsSoyFree(r)) return false;
    if (q && !`${r.title} ${r.tags.join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  }), [state.recipes, recipeQuery, recipeMealFilter, onlyMealPrep, onlySoyFree]);
  const selectedRecipe = state.recipes.find(r => r.id === selectedRecipeId) || filteredRecipes[0] || state.recipes[0];
  const recipeSteps = selectedRecipe ? defaultRecipeSteps(selectedRecipe) : [];
  const selectedRecipeMacros = selectedRecipe ? recipeScaledMacros(selectedRecipe, recipeServings) : null;

  function saveProfile(form: FormData) {
    const profileId = String(form.get("profileId") || "");
    const coachPick = form.get("coachProgram");
    const profile: Profile = {
      id: profileId || uid("profile"), firstName: String(form.get("firstName") || "Antoine"), lastName: String(form.get("lastName") || "Dupont"),
      sex: form.get("sex") as Profile["sex"], age: Number(form.get("age") || 25), heightCm: Number(form.get("heightCm") || 175), weightKg: frNum(form.get("weightKg"), 70),
      bodyFatPct: frNum(form.get("bodyFatPct"), 0) || undefined, activity: Number(form.get("activity") || 1.55), goal: form.get("goal") as Profile["goal"], coachProgram: isCoachProgram(coachPick) ? coachPick : undefined, proteinPerKg: frNum(form.get("proteinPerKg"), 0) || undefined, customBmr: frNum(form.get("customBmr"), 0) || undefined, customKcal: frNum(form.get("customKcal"), 0) || undefined, customWaterMl: frNum(form.get("customWaterMl"), 0) || undefined, targetWeightKg: frNum(form.get("targetWeightKg"), 0) || undefined, targetDate: String(form.get("targetDate") || "") || undefined, diet: form.get("diet") as DietType,
      weeklyBudget: Number(form.get("weeklyBudget") || 75), store: form.get("store") as Store, allergies: ALLERGENS.filter(a => form.get(`allergy_${a}`)),
      dislikedFoods: String(form.get("dislikedFoods") || "").split(",").map(x=>x.trim()).filter(Boolean), likedFoods: String(form.get("likedFoods") || "").split(",").map(x=>x.trim()).filter(Boolean),
      trainingDays: [1,2,3,4,5,6,0].filter(d => form.get(`day_${d}`)), fasting: (form.get("fasting") as Profile["fasting"]) || "none", maxPrepTime: Number(form.get("maxPrepTime") || 30), cookingLevel: form.get("cookingLevel") as Profile["cookingLevel"],
    };
    setState(s => {
      const exists = s.profiles.some(p => p.id === profile.id);
      return { ...s, profiles: exists ? s.profiles.map(p => p.id === profile.id ? profile : p) : [...s.profiles, profile], activeProfileId: profile.id };
    });
    setTab("dashboard");
  }
  function rememberOpenFoodFactsFood(food: Food) {
    if (food.source !== "openfoodfacts") return;
    setState(s => s.offFoods?.some(f => f.id === food.id) ? s : { ...s, offFoods: [...(s.offFoods || []), food] });
  }
  function addFoodLog() {
    const food = selectedFood ? findFoodAny(selectedFood) : undefined;
    if (!food || !foodOptions.some(f => f.id === selectedFood)) { showToast("Choisis un aliment valide dans la liste."); return; }
    const baseQty = qtyToGrams(food, qty, journalUnit);
    rememberOpenFoodFactsFood(food);
    setState(s => ({ ...s, offFoods: food.source === "openfoodfacts" && !(s.offFoods || []).some(f => f.id === food.id) ? [...(s.offFoods || []), food] : (s.offFoods || []), logs: [...s.logs, { id: uid("log"), foodId: selectedFood, qty: baseQty, displayQty: qty, displayUnit: journalUnit, meal: selectedMeal, date }] }));
    setQuery("");
    showToast(tr("journal.addedTo") + food.name);
  }
  function addCustomRecipe(recipe: Recipe) {
    setState(s => ({ ...s, recipes: [recipe, ...s.recipes] }));
    setSelectedRecipeId(recipe.id);
    setRecipeServings(recipe.servings);
    setRecipeOpen(true);
    setTab("recettes");
  }
  function deleteRecipe(id: string) {
    if (!confirm("Supprimer cette recette ?")) return;
    setState(s => ({ ...s, recipes: s.recipes.filter(r => r.id !== id) }));
  }
  // Une ligne « recette · n portions » : on note ce qu'on mange, pas tout le plat préparé.
  async function addRecipeToJournal(recipe: Recipe) {
    await ensureCiqualLoaded();
    const food = recipeFood(recipe, findFoodAny) ?? recipeFood(recipe, findFood);
    if (!food) { showToast(tr("rec.missingFood")); return; }
    const portions = Math.max(0.5, eatenPortions);
    const item: MealLogItem = { id: uid("log"), foodId: food.id, qty: Math.round(portions * food.servingGrams! * 10) / 10, displayQty: portions, displayUnit: "piece", meal: eatenMeal ?? recipe.mealType, date };
    setState(s => ({ ...s, offFoods: (s.offFoods || []).some(f => f.id === food.id) ? s.offFoods : [...(s.offFoods || []), food], logs: [...s.logs, item] }));
    showToast(`${tr("journal.addedTo")}${recipe.title} · ${formatQuantity(food, item.qty, portions, "piece").split(" ≈")[0]}`);
  }
  function addScannedItems(items: EditableScanItem[], mealForItems: MealType) {
    if (!items.length) return;
    const newFoods: Food[] = [];
    const newLogs: MealLogItem[] = [];
    items.forEach(it => {
      const food = buildScannedFood(it);
      newFoods.push(food);
      newLogs.push({ id: uid("log"), foodId: food.id, qty: it.grams, displayQty: it.grams, displayUnit: "g", meal: mealForItems, date });
    });
    setState(s => ({ ...s, offFoods: [...(s.offFoods || []), ...newFoods], logs: [...s.logs, ...newLogs] }));
    setTab("journal");
    showToast(`${items.length} ${tr("journal.addedN")}`);
  }
  function addBarcodeFood(food: Food, baseGrams: number, displayQty: number, displayUnit: "piece" | "g" | "cl", mealForItem: MealType) {
    setState(s => ({
      ...s,
      offFoods: (s.offFoods || []).some(f => f.id === food.id) ? (s.offFoods || []) : [...(s.offFoods || []), food],
      logs: [...s.logs, { id: uid("log"), foodId: food.id, qty: baseGrams, displayQty, displayUnit, meal: mealForItem, date }],
    }));
    setTab("journal");
    showToast(tr("journal.addedTo") + food.name);
  }
  // Aliment créé (journal ou code-barres introuvable) : enregistré avec les autres
  // aliments de l'utilisateur, donc sauvegardé et synchronisé comme eux.
  function saveCustomFood(food: Food, selectInJournal = true) {
    setState(s => {
      const list = s.offFoods || [];
      const exists = list.some(f => f.id === food.id);
      return { ...s, offFoods: exists ? list.map(f => f.id === food.id ? food : f) : [...list, food] };
    });
    if (selectInJournal) { setQuery(food.name); setSelectedFood(food.id); setCustomFoodOpen(false); setTab("journal"); }
    showToast(tr("cf.saved") + food.name);
  }
  function deleteCustomFood(food: Food) {
    if (state.logs.some(l => l.foodId === food.id)) { showToast(tr("cf.usedHint")); return; }
    setState(s => ({ ...s, offFoods: (s.offFoods || []).filter(f => f.id !== food.id), favorites: (s.favorites || []).filter(id => id !== food.id) }));
  }
  function openCustomFood(seed = "") { setCustomFoodSeed(seed); setCustomFoodOpen(true); }
  const weeklyReport = useMemo(() => buildWeeklyReport({ profile: activeProfile, logs: state.logs, weights: state.weights, targets, feeling: reportFeeling, lang: lang === "es" ? "es" : "fr" }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile, state.logs, state.weights, targets?.kcal, targets?.protein, reportFeeling, lang, dynamicFoods, ciqualReady]);
  async function shareReport() {
    const text = weeklyReport.text;
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch { /* partage annulé : on copie */ }
    try { await navigator.clipboard.writeText(text); showToast(tr("report.copied")); } catch { showToast(tr("report.copyFail")); }
  }
  function quickAddFood(food: Food) {
    const q = isPieceInput(food) ? 1 : 100;
    const baseQty = quantityToNutritionGrams(food, q);
    setState(s => ({
      ...s,
      offFoods: (food.source === "openfoodfacts" || food.source === "estimated") && !(s.offFoods || []).some(f => f.id === food.id) ? [...(s.offFoods || []), food] : (s.offFoods || []),
      logs: [...s.logs, { id: uid("log"), foodId: food.id, qty: baseQty, displayQty: q, displayUnit: isPieceInput(food) ? "piece" : food.unit, meal: selectedMeal, date }],
    }));
    showToast(tr("journal.addedTo") + food.name);
  }
  function toggleFavorite(food: Food) {
    setState(s => {
      const favs = s.favorites || [];
      const isFav = favs.includes(food.id);
      const nextFavs = isFav ? favs.filter(x => x !== food.id) : [...favs, food.id];
      const needsPersist = !isFav && (food.source === "openfoodfacts" || food.source === "estimated") && !(s.offFoods || []).some(f => f.id === food.id);
      return { ...s, favorites: nextFavs, offFoods: needsPersist ? [...(s.offFoods || []), food] : (s.offFoods || []) };
    });
  }
  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }
  function removeLog(id: string) { setState(s => ({ ...s, logs: s.logs.filter(x=>x.id!==id) })); }
  function adjustLog(log: MealLogItem, direction: 1 | -1) {
    const food = findFoodAny(log.foodId);
    const unit: LogUnit = isPieceInput(food) ? "piece" : food?.unit === "ml" ? "ml" : "g";
    const next = stepLog(log, direction, unit, estimateServingGrams(food));
    if (!next) { removeLog(log.id); return; }
    setState(s => ({ ...s, logs: s.logs.map(x => x.id === log.id ? { ...x, ...next } : x) }));
  }
  function duplicateDay(target: string) {
    const dayLogsNow = state.logs.filter(l => l.date === date);
    if (!dayLogsNow.length) { showToast("Rien à dupliquer pour ce jour."); return; }
    if (target === date) { showToast("Choisis une date différente."); return; }
    const copies = dayLogsNow.map(l => ({ ...l, id: uid("log"), date: target }));
    setState(s => ({ ...s, logs: [...s.logs, ...copies] }));
    showToast(`Journal copié vers le ${target}.`);
  }
  function generate() { if(!activeProfile) return; setState(s => ({ ...s, program: generateProgram(activeProfile, s.recipes, 7, gentleStart) })); setTab("programme"); }
  function applyGoalCalories(kcal: number) {
    if (!activeProfile) return;
    setState(s => ({ ...s, profiles: s.profiles.map(p => p.id === s.activeProfileId ? { ...p, customKcal: kcal } : p) }));
    showToast(`${tr("w.appliedPre")}${kcal} ${tr("w.perDay")}`);
  }
  function seenRecap(goProgres: boolean) {
    const t = today();
    try { localStorage.setItem("macrolens-recap-seen", t); } catch {}
    setRecapSeen(t);
    if (goProgres) setTab("progres");
  }
  function enableRecapNotif() {
    try { if (typeof Notification !== "undefined" && Notification.requestPermission) Notification.requestPermission(); } catch {}
  }
  function shareRecap() {
    const parts = [
      tr("recap.shareText"),
      `${recap.avgKcal} ${tr("recap.avgKcal")} · ${recap.daysLogged}/7 ${tr("recap.days")}`,
      `P ${recap.avgProtein} g · G ${recap.avgCarbs} g · L ${recap.avgFat} g ${tr("recap.perDayShort")}`,
    ];
    if (recap.weightChange != null && recap.weightChange !== 0) parts.push(`${tr("recap.weight")} ${recap.weightChange > 0 ? "+" : ""}${num(recap.weightChange, 2)} kg`);
    if (streak > 0) parts.push(`${streak} ${tr("recap.streak")}`);
    const text = parts.join("\n");
    const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string }) => Promise<void> };
    if (nav.share) { nav.share({ title: tr("recap.title"), text }).catch(() => {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(text).then(() => showToast(tr("recap.screenshot"))).catch(() => {}); }
    else { showToast(tr("recap.screenshot")); }
  }
  function applyGoal(g: (typeof GOAL_SESSIONS)[number]) {
    setEffortMin(g.durationMin);
    setEffortIntensity(g.intensity);
    setEffortQuality(g.quality);
    showToast(tr("eff.goalApplied"));
  }
  function logEffortFuel(carbsG: number, fluidMl: number) {
    const food = findFoodAny("fr_ravito_effort");
    if (food && carbsG > 0) {
      const grams = Math.round(carbsG); // 100 g de produit = 100 g de glucides
      setState(s => ({ ...s, logs: [...s.logs, { id: uid("log"), foodId: food.id, qty: grams, displayQty: grams, displayUnit: "g", meal: "Collation", date }] }));
    }
    if (fluidMl > 0) addWater(Math.round(fluidMl));
    showToast(tr("eff.added"));
  }
  function addPantry(foodId: string, q: number) {
    const food = foodId ? findFoodAny(foodId) : undefined;
    if (!food) { showToast("Choisis un aliment valide."); return; }
    const baseQty = quantityToNutritionGrams(food, q);
    setState(s => ({ ...s, offFoods: food.source === "openfoodfacts" && !(s.offFoods || []).some(f => f.id === food.id) ? [...(s.offFoods || []), food] : (s.offFoods || []), pantry: [...s.pantry, { id: uid("pantry"), foodId, qty: baseQty, unit: food.unit, displayQty: q, displayUnit: isPieceInput(food) ? "piece" : food.unit }] }));
  }
  function submitWeight() {
    const w = frNum(weightInput, 0);
    if (!plausibleWeight(w)) { showToast(tr("w.implausible")); return; }
    addWeight(w); setWeightInput("");
  }
  function removeWeight(w: WeightLog) {
    if (!confirm(`${tr("w.deleteConfirm")} ${num(w.weightKg, 2)} kg (${dayLabel(w.date, lang)}) ?`)) return;
    setState(s => ({ ...s, weights: s.weights.filter(x => x.id !== w.id) }));
  }
  function resetSection(key: "logs" | "weights" | "pantry", label: string) {
    const n = state[key].length;
    if (!n) { showToast(tr("acc.nothingToReset")); return; }
    if (confirm(`${label} : ${tr("acc.resetConfirm").replace("{n}", String(n))}${session?.user ? ` ${tr("acc.resetCloud")}` : ""}`)) setState(s => ({ ...s, [key]: [] }));
  }
  function addWeight(w: number) { setState(s => ({ ...s, weights: [...s.weights, { id: uid("weight"), date: today(), weightKg: w, note: "Pesée à jeun" }] })); }
  function addWater(ml: number) {
    setState(s => {
      const cur = (s.water || {})[date] || 0;
      return { ...s, water: { ...(s.water || {}), [date]: Math.max(0, cur + ml) } };
    });
  }
  function exportJson() {
    const muscu = readLocalMuscu(localStorage);
    const backup = { ...stateToDoc(state), ...(hasMuscu(muscu) ? { muscu } : {}) };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `macrolens-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
  }
  async function importJson(file: File | null) {
    if (!file) return;
    try {
      const doc = JSON.parse(await file.text()) as Partial<Backup>;
      if (!doc || typeof doc !== "object" || (!Array.isArray(doc.logs) && !Array.isArray(doc.profiles))) throw new Error("format");
      if (hasUserData(state) && !confirm(tr("acc.importConfirm"))) return;
      // Sans empreintes, ce qui manque dans le fichier n'est pas supprimé du cloud.
      localStorage.removeItem(SYNC_BASE_KEY);
      if (doc.muscu) writeLocalMuscu(localStorage, mergeMuscu(readLocalMuscu(localStorage), doc.muscu));
      writeLocalPrep(localStorage, doc.prep);
      setState(stateFromDoc(doc));
      showToast(tr("acc.imported"));
    } catch { showToast(tr("acc.importInvalid")); }
  }
  async function signUp() {
    if (!supabase) { setAuthMessage("Supabase n'est pas encore configuré."); return; }
    setAuthMessage("Création du compte...");
    const { error } = await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword });
    setAuthMessage(error ? error.message : "Compte créé. Si la confirmation email est activée, vérifie ta boîte mail.");
  }
  async function signIn() {
    if (!supabase) { setAuthMessage("Supabase n'est pas encore configuré."); return; }
    setAuthMessage("Connexion...");
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
    setAuthMessage(error ? error.message : "Connecté.");
  }
  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthMessage("Déconnecté. Les données locales restent sur ce navigateur.");
  }
  async function deleteAccount() {
    if (!confirm("Supprimer DÉFINITIVEMENT ton compte et toutes tes données ? Cette action est irréversible.")) return;
    try {
      if (supabase && session?.user) {
        await supabase.from("app_states").delete().eq("user_id", session.user.id);
        try {
          const token = session.access_token;
          if (token) await fetch("/api/delete-account", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
        } catch {}
        await supabase.auth.signOut();
      }
    } catch {}
    setState(emptyState);
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(SYNC_BASE_KEY); } catch {}
    showToast("Compte et données supprimés.");
  }
  // Fusionne l'appareil et le cloud, puis enregistre : jamais d'écriture sans avoir lu (voir lib/cloud-sync.ts).
  async function persistCloud(mode: "manual" | "auto" = "manual"): Promise<boolean> {
    if (!supabase || !session?.user) { setSyncStatus(tr("sync.needLogin")); return false; }
    if (!loaded) return false;
    if (syncing.current) { syncAgain.current = true; return false; }
    const userId = session.user.id;
    const stored = readBase(localStorage);
    if (stored && stored.user !== userId && hasUserData(stateRef.current)) {
      // Les données de l'appareil viennent d'un autre compte : on ne mélange rien sans le demander.
      if (mode === "auto") { setSyncStatus(tr("sync.otherAccount")); return false; }
      if (!confirm(tr("sync.otherAccountConfirm"))) return false;
    }
    syncing.current = true;
    if (mode === "manual") setSyncStatus(tr("sync.running"));
    try {
      const result = await syncCloud(supabase, userId, stored?.user === userId ? stored.base : null, {
        read: () => stateToDoc(stateRef.current),
        apply: (remote, base, merged) => {
          writeLocalPrep(localStorage, merged.prep);
          const next = (cur: State) => stateFromDoc(mergeDocs(stateToDoc(cur), remote, base));
          stateRef.current = next(stateRef.current);
          setState(next);
        },
        readMuscu: () => readLocalMuscu(localStorage),
        writeMuscu: d => writeLocalMuscu(localStorage, d),
      });
      setCloudHydrated(true);
      if (!result.ok) { setSyncStatus(`${tr("sync.error")}${result.error}`); return false; }
      if (writeJson(localStorage, STORAGE_KEY, stateRef.current)) writeJson(localStorage, SYNC_BASE_KEY, { user: userId, base: result.base });
      if (result.at) setLastCloudSaveAt(result.at);
      const time = new Date().toLocaleTimeString(lang === "es" ? "es-ES" : "fr-FR", { hour: "2-digit", minute: "2-digit" });
      setSyncStatus(mode === "manual" ? tr("sync.done") : `${tr("sync.autoAt")}${time}.`);
      return true;
    } catch (error) {
      setSyncStatus(`${tr("sync.error")}${error instanceof Error ? error.message : ""}`);
      return false;
    } finally {
      syncing.current = false;
      if (syncAgain.current) { syncAgain.current = false; scheduleSync(); }
    }
  }
  function scheduleSync(delay = 1600) {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => { persistRef.current("auto"); }, delay);
  }
  const persistRef = useRef(persistCloud);
  useEffect(() => { persistRef.current = persistCloud; });
  async function saveCloud() { await persistCloud("manual"); }
  async function fetchCloud(confirmBeforeReplace: boolean) {
    if (!supabase || !session?.user) { setSyncStatus(tr("sync.needLogin")); return; }
    if (confirmBeforeReplace && !confirm(tr("sync.replaceConfirm"))) return;
    setSyncStatus(tr("sync.loading"));
    const { data, error } = await supabase.from("app_states").select("data, updated_at").eq("user_id", session.user.id).maybeSingle();
    setCloudHydrated(true);
    if (error) { setSyncStatus(`${tr("sync.error")}${error.message}`); return; }
    if (!data?.data) { setSyncStatus(tr("sync.none")); return; }
    const doc = data.data as Partial<Backup>;
    if (doc.muscu) writeLocalMuscu(localStorage, mergeMuscu(readLocalMuscu(localStorage), doc.muscu));
    writeLocalPrep(localStorage, doc.prep);
    const next = stateFromDoc(doc);
    setState(next);
    if (writeJson(localStorage, STORAGE_KEY, next)) writeJson(localStorage, SYNC_BASE_KEY, { user: session.user.id, base: syncBase({ ...next, prep: doc.prep }) });
    setLastCloudSaveAt(data.updated_at || "");
    setSyncStatus(tr("sync.loaded"));
  }
  async function loadCloud() { await fetchCloud(true); }
  // Auto-sauvegarde coupée : on ne lit le cloud que si l'appareil est vide.
  useEffect(() => {
    if (!supabase || !session?.user || !loaded || autoSync || cloudHydrated || hasUserData(state)) return;
    fetchCloud(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, session?.user?.id, cloudHydrated, loaded, autoSync]);
  useEffect(() => {
    if (!supabase || !session?.user || !autoSync || !loaded) return;
    scheduleSync(cloudHydrated ? 1600 : 0);
    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, autoSync, session?.user?.id, supabase, loaded]);
  // Retour sur l'appli : on récupère ce qui a été noté sur un autre appareil.
  useEffect(() => {
    if (!supabase || !session?.user || !autoSync || !loaded) return;
    const onVisible = () => { if (document.visibilityState === "visible") scheduleSync(300); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, session?.user?.id, autoSync, loaded]);
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem("calsnap-theme"); } catch {}
    const prefersDark = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)").matches : false;
    const next: "light" | "dark" = stored === "dark" || stored === "light" ? stored : (prefersDark ? "dark" : "light");
    document.documentElement.dataset.theme = next;
    setTheme(next);
  }, []);
  useEffect(() => { setBodyFat(activeProfile?.bodyFatPct ? String(activeProfile.bodyFatPct) : ""); }, [activeProfile?.id]);
  useEffect(() => { ensureCiqualLoaded().then(() => setCiqualReady(true)); }, []);
  function toggleTheme() {
    setTheme(prev => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("calsnap-theme", next); } catch {}
      return next;
    });
  }
  function toggleRecipeItem(key: string) { setCheckedRecipeItems(s => ({ ...s, [key]: !s[key] })); }
  function resetRecipeTracking() { setCheckedRecipeItems({}); }

  function openRecipe(r: Recipe, servings = r.servings) {
    setSelectedRecipeId(r.id); resetRecipeTracking(); setRecipeServings(servings); setEatenPortions(1); setEatenMeal(null); setRecipeOpen(true); setTab("recettes"); window.scrollTo(0, 0);
  }
  const go = (t: Tab) => { setRecipeOpen(false); setTab(t); setMenuOpen(false); window.scrollTo(0, 0); };
  const navCount: Partial<Record<Tab, number>> = { catalogue: ciqualReady ? foods.length : CIQUAL_FOOD_COUNT, recettes: state.recipes.length };
  const tabTitle = tr((NAV.flatMap(g => g.items).find(i => i.tab === tab) ?? NAV[0].items[0]).label);
  // La page est générée à l'avance : la date du jour ne peut s'écrire qu'une fois dans le navigateur.
  const dateLabel = !recapChecked ? "\u00a0" : dayLabel(date, lang);
  const themeLabel = theme === "dark" ? tr("theme.lightFull") : tr("theme.darkFull");
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return <div className="shell">
    <aside className="side">
      <button type="button" className="logo" onClick={()=>go("dashboard")}><img src="/logo-mark.svg" alt="" width={36} height={36} />Macrolens</button>
      <nav aria-label={tr("menu.title")} style={{display:"contents"}}>{NAV.map(g => <div className="side-group" key={g.title}><span>{tr(g.title)}</span>{g.items.map(i => i.tab
        ? <button type="button" key={i.label} data-tab={i.tab} className={`side-item ${tab===i.tab?"active":""}`} aria-current={tab===i.tab?"page":undefined} onClick={()=>go(i.tab)}><i.icon size={20} className="ic" aria-hidden="true" />{tr(i.label)}{navCount[i.tab] ? <small>{navCount[i.tab]!.toLocaleString("fr-FR")}</small> : null}</button>
        : <Link key={i.label} href={i.href} className="side-item"><i.icon size={20} className="ic" aria-hidden="true" />{tr(i.label)}</Link>)}</div>)}</nav>
      <div className="side-foot">
        <button type="button" className="side-profile" onClick={()=>go("profil")}>
          {activeProfile ? <><strong>{activeProfile.firstName} {activeProfile.lastName}</strong><span>{tr("diet."+activeProfile.diet)} · {STORES[activeProfile.store].label} · {activeProfile.weeklyBudget} €/sem</span></> : <strong>{tr("onboarding.createProfile")}</strong>}
          <span>{session?.user ? `Cloud connecté · auto-save ${autoSync ? "ON" : "OFF"}` : !loaded || supabase ? "Cloud prêt · non connecté" : "Cloud non configuré"}</span>
        </button>
        <div className="side-tools">
          <select aria-label={tr("common.language")} value={lang} onChange={e=>setState(s=>({...s, lang: e.target.value as Lang}))}>{LANGS.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}</select>
          <button type="button" className="btn secondary icon" style={{flex:"none"}} onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}><ThemeIcon size={20} className="ic" aria-hidden="true" /></button>
        </div>
      </div>
    </aside>
    <main className="page">
    <header className="topbar">
      <button type="button" className="logo" onClick={()=>go("dashboard")} aria-label={tr("tab.dashboard")}><img src="/logo-mark.svg" alt="" width={36} height={36} /></button>
      <div className="topbar-title"><h1>{tab === "dashboard" ? `${tr("dash.hello")}${activeProfile ? ` ${activeProfile.firstName}` : ""}` : tabTitle}</h1>{(tab === "dashboard" || tab === "journal") && <p>{dateLabel}</p>}</div>
      {streak > 0 && <button type="button" className="streak-badge" onClick={()=>go("progres")} aria-label={`${streak} ${tr("recap.streak")}`}><Flame size={18} className="ic" aria-hidden="true" />{streak} j</button>}
      <button type="button" className="btn snap-top" onClick={()=>setSnapOpen(true)}><Camera size={20} className="ic" aria-hidden="true" />{tr("dash.snap")}</button>
      <button type="button" className="avatar" onClick={()=>go("profil")} aria-label={tr("tab.profil")}>{(activeProfile?.firstName || "?").slice(0,1).toUpperCase()}</button>
    </header>

    {tab === "dashboard" && <section className="grid">
      {recapDue && <div className="card span-12 recap-nudge"><strong>{tr("recap.nudge")}</strong><div className="row" style={{gap:8}}><button className="btn" onClick={()=>seenRecap(true)}>{tr("recap.nudgeSee")}</button><button className="btn secondary" onClick={enableRecapNotif}>{tr("recap.enableNotif")}</button><button className="btn secondary" onClick={()=>seenRecap(false)}>{tr("recap.later")}</button></div></div>}
      {!activeProfile && <div className="card span-12 onboarding-card"><h2>{tr("onboarding.welcome")}</h2><p className="muted">{tr("onboarding.text")}</p><div className="row" style={{marginTop:8}}><button className="btn" onClick={()=>setTab("profil")}>{tr("onboarding.createProfile")}</button><button className="btn secondary" onClick={()=>setSnapOpen(true)}>{tr("onboarding.trySnap")}</button></div></div>}
      <TodayPanel totals={totals} targets={targets} tr={tr} onInfo={setMacroInfo} onKcalInfo={()=>setKcalInfoOpen(true)} />
      <div className="card span-4 water"><h3><Droplets size={20} className="ic" aria-hidden="true" />{tr("dash.hydration")}<button type="button" className="info-link" onClick={()=>setHydrInfoOpen(true)} aria-label="Comment l'objectif d'hydratation est calculé"><i className="info-i">i</i></button></h3><ProgressRing value={(state.water||{})[date]||0} max={waterGoal} color="var(--ml-water)" top={num((state.water||{})[date]||0, 0)} bottom={`/ ${num(waterGoal, 0)} ml`} /><div className="water-btns">{[100,150,250,500].map(ml=><button type="button" className="btn secondary" key={ml} onClick={()=>addWater(ml)}>+{ml/10} cl</button>)}<button type="button" className="btn secondary" onClick={()=>addWater(-100)} disabled={!((state.water||{})[date])}>−10 cl</button></div></div>
      <div className="span-12 sec-title"><h2>{tr("dash.meals")}</h2><button type="button" className="info-link" onClick={()=>go("journal")}>{tr("dash.seeJournal")}</button></div>
      <div className="span-12 meals">{MEALS.map(m=>{const MealIcon=MEAL_ICONS[m]; const items=dayLogs.filter(l=>l.meal===m).map(l=>({ id:l.id, food:findFoodAny(l.foodId), qty:l.qty })); return <article className="meal-tile" key={m}><header><MealIcon size={20} className="ic" aria-hidden="true" /><h3>{tr("meal."+m)}</h3></header><strong>{items.reduce((a,i)=>a+macrosFromBaseGrams(i.food,i.qty).kcal,0).toLocaleString("fr-FR")} <small>kcal</small></strong><ul>{items.length ? items.slice(0,3).map(i=><li key={i.id}>{i.food?.name || "—"}</li>) : <li>{tr("dash.emptyMeal")}</li>}{items.length>3 && <li>+{items.length-3}</li>}</ul><button type="button" className="btn secondary" aria-label={`${tr("dash.add")} · ${tr("meal."+m)}`} onClick={()=>{setSelectedMeal(m); go("journal");}}><Plus size={20} className="ic" aria-hidden="true" /><span>{tr("dash.add")}</span></button></article>;})}</div>
      <div className="card span-12"><MicroPanel title={tr("dash.micros")} empty={tr(dayLogs.length ? "dash.microsUnknown" : "dash.noMicros")} micros={microsToday} onInfo={setMicroDetail}/></div>
    </section>}

    {tab === "profil" && <section className="grid">
      <div className="card span-8">
        <div className="space"><div><h2>{activeProfile ? tr("prof.editTitle") : tr("prof.createTitle")}</h2><p className="muted">{tr("prof.intro")}</p></div>{activeProfile && <button className="btn secondary" onClick={()=>setState(s=>({...s,activeProfileId:undefined}))}>{tr("prof.newProfile")}</button>}</div>
        {activeProfile && targets && <MacroStrip m={targets} tr={tr} digits={0} />}
        {activeProfile && isCoachProgram(activeProfile.coachProgram) && <p className="form-help" style={{margin:"10px 0 4px"}}>{tr("coach.active")} <strong>{tr("coach."+activeProfile.coachProgram)}</strong></p>}
        <form action={saveProfile} className="grid" key={activeProfile?.id || "new-profile"}>
      <input type="hidden" name="profileId" value={activeProfile?.id || ""}/>
      <div className="span-6"><label htmlFor="f-prof-firstName">{tr("prof.firstName")}</label><input id="f-prof-firstName" name="firstName" placeholder="Antoine" defaultValue={activeProfile?.firstName || ""} /></div><div className="span-6"><label htmlFor="f-prof-lastName">{tr("prof.lastName")}</label><input id="f-prof-lastName" name="lastName" placeholder="Dupont" defaultValue={activeProfile?.lastName || ""} /></div>
      <div className="span-3"><label htmlFor="f-prof-sex">{tr("prof.sex")}</label><select id="f-prof-sex" name="sex" defaultValue={activeProfile?.sex || "homme"}><option value="homme">{tr("prof.male")}</option><option value="femme">{tr("prof.female")}</option></select></div><div className="span-3"><label htmlFor="f-prof-age">{tr("prof.age")}</label><input id="f-prof-age" name="age" type="number" defaultValue={activeProfile?.age || 25}/></div><div className="span-3"><label htmlFor="f-prof-height">{tr("prof.height")}</label><input id="f-prof-height" name="heightCm" type="number" defaultValue={activeProfile?.heightCm || 175}/></div><div className="span-3"><label htmlFor="f-prof-weight">{tr("prof.weight")}</label><input id="f-prof-weight" name="weightKg" type="text" inputMode="decimal" placeholder="ex. 65,45" defaultValue={activeProfile?.weightKg ?? 70}/></div>
      <h3 className="span-12 form-sec">{tr("prof.secGoal")}</h3><div className="span-12"><label htmlFor="f-prof-coachProgram">{tr("prof.coachProgram")}</label><select id="f-prof-coachProgram" name="coachProgram" defaultValue={activeProfile?.coachProgram || ""} onChange={e=>{const pick=e.currentTarget.value; const goalSel=e.currentTarget.form?.elements.namedItem("goal"); if(isCoachProgram(pick) && goalSel instanceof HTMLSelectElement) goalSel.value=COACH_PROGRAMS[pick].goal;}}><option value="">{tr("coach.none")}</option>{(["masse","seche","forme","combat"] as const).map(k=><option key={k} value={k}>{tr("coach."+k)}</option>)}</select><p className="form-help">{tr("coach.help")}</p></div>
      <div className="span-3"><label htmlFor="f-prof-bodyFat">{tr("prof.bodyFat")}</label><div className="bf-row"><input id="f-prof-bodyFat" name="bodyFatPct" type="text" inputMode="decimal" placeholder="%" value={bodyFat} onChange={e=>setBodyFat(e.target.value)}/><button type="button" className="btn secondary bf-estimate" onClick={()=>setBfModalOpen(true)}>{tr("prof.estimate")}</button></div></div><div className="span-3"><label htmlFor="f-prof-activity">{tr("prof.activity")}</label><select id="f-prof-activity" name="activity" defaultValue={String(activeProfile?.activity || 1.55)}><option value="1.2">{tr("act.sedentary")}</option><option value="1.375">{tr("act.light")}</option><option value="1.55">{tr("act.moderate")}</option><option value="1.725">{tr("act.high")}</option><option value="1.9">{tr("act.veryHigh")}</option></select></div><div className="span-3"><label htmlFor="f-prof-goal">{tr("prof.goal")}</label><select id="f-prof-goal" name="goal" defaultValue={activeProfile?.goal || "maintien"} onChange={e=>{const progSel=e.currentTarget.form?.elements.namedItem("coachProgram"); if(progSel instanceof HTMLSelectElement && isCoachProgram(progSel.value) && COACH_PROGRAMS[progSel.value].goal!==e.currentTarget.value) progSel.value="";}}><option value="perte">{tr("goal.perte")}</option><option value="seche">{tr("goal.seche")}</option><option value="maintien">{tr("goal.maintien")}</option><option value="prise_masse">{tr("goal.prise_masse")}</option></select></div><div className="span-3"><label htmlFor="f-prof-protPerKg">{tr("prof.protPerKg")}</label><select id="f-prof-protPerKg" name="proteinPerKg" defaultValue={activeProfile?.proteinPerKg ? String(activeProfile.proteinPerKg) : ""}><option value="">{tr("prof.autoByGoal")}</option><option value="1.6">1,6 g/kg</option><option value="1.8">1,8 g/kg</option><option value="2.0">2,0 g/kg</option><option value="2.2">2,2 g/kg</option><option value="2.4">2,4 g/kg</option><option value="2.6">2,6 g/kg</option></select></div><div className="span-12 helps"><details><summary>{tr("prof.helpGoals")}</summary><p className="form-help"><strong>Perte de poids</strong> = déficit plus marqué (~20 %) pour perdre du gras plus vite. <strong>Sèche</strong> = déficit plus modéré (~15 %) avec davantage de protéines pour préserver le muscle (idéal si tu es déjà sec/sportif). Un plancher de sécurité empêche des calories trop basses (jamais sous ton métabolisme de base, ni sous 1700 kcal homme / 1500 kcal femme).</p></details><details><summary>{tr("prof.helpProtein")}</summary><p className="form-help">Protéines par kg de poids de corps. Repère : <strong>1,6 g/kg</strong> = minimum pour progresser ; <strong>1,8–2,2 g/kg</strong> = zone optimale (maintien / prise de masse) ; <strong>2,2–2,6 g/kg</strong> = conseillé en sèche pour préserver le muscle pendant le déficit calorique. Au-delà, peu de bénéfice prouvé. « Auto » choisit selon ton objectif (et ta masse maigre si renseignée).</p></details></div><h3 className="span-12 form-sec">{tr("prof.secManual")}</h3><div className="span-4 half-sm"><label htmlFor="f-prof-bmr" className="label-info">{tr("prof.bmr")} <button type="button" className="info-link" onClick={()=>setMetabInfoOpen(true)} aria-label="Comment le métabolisme de base est calculé"><i className="info-i">i</i></button></label><input id="f-prof-bmr" name="customBmr" type="text" inputMode="numeric" placeholder={tr("prof.autoCalc")} defaultValue={activeProfile?.customBmr ? String(activeProfile.customBmr) : ""}/></div><div className="span-4 half-sm"><label htmlFor="f-prof-customKcal">{tr("prof.customKcal")}</label><input id="f-prof-customKcal" name="customKcal" type="text" inputMode="numeric" placeholder={tr("prof.autoCalc")} defaultValue={activeProfile?.customKcal ? String(activeProfile.customKcal) : ""}/></div><div className="span-4 half-sm"><label htmlFor="f-prof-waterGoal">{tr("prof.waterGoal")}</label><input id="f-prof-waterGoal" name="customWaterMl" type="text" inputMode="numeric" placeholder={tr("prof.autoCalc")} defaultValue={activeProfile?.customWaterMl ? String(activeProfile.customWaterMl) : ""}/></div><div className="span-6 half-sm"><label htmlFor="f-prof-targetWeight">{tr("prof.targetWeight")}</label><input id="f-prof-targetWeight" name="targetWeightKg" type="text" inputMode="decimal" placeholder="ex. 72" defaultValue={activeProfile?.targetWeightKg ? String(activeProfile.targetWeightKg) : ""}/></div><div className="span-6 half-sm"><label htmlFor="f-prof-targetDate">{tr("prof.targetDate")}</label><input id="f-prof-targetDate" name="targetDate" type="date" defaultValue={activeProfile?.targetDate || ""}/></div><div className="span-12 helps"><details><summary>{tr("prof.helpManual")}</summary><p className="form-help">Laisse ces deux champs <strong>vides</strong> pour un calcul automatique. <strong>Métabolisme de base</strong> : si tu connais ta valeur (mesurée), l&apos;app l&apos;utilise à la place de l&apos;estimation. <strong>Calories/jour</strong> : impose directement ta cible calorique (elle remplace tout le calcul : objectif, activité, plancher).</p></details></div><h3 className="span-12 form-sec">{tr("prof.secKitchen")}</h3><div className="span-3"><label htmlFor="f-prof-diet">{tr("prof.diet")}</label><select id="f-prof-diet" name="diet" defaultValue={activeProfile?.diet || "omnivore"}><option value="omnivore">{tr("diet.omnivore")}</option><option value="flexitarien">{tr("diet.flexitarien")}</option><option value="pescetarien">{tr("diet.pescetarien")}</option><option value="vegetarien">{tr("diet.vegetarien")}</option><option value="vegan">{tr("diet.vegan")}</option><option value="sans_porc">{tr("diet.sans_porc")}</option></select></div>
      <div className="span-3"><label htmlFor="f-prof-budget">{tr("prof.budget")}</label><select id="f-prof-budget" name="weeklyBudget" defaultValue={String(activeProfile?.weeklyBudget || 75)}><option>50</option><option>75</option><option>100</option><option>150</option><option>200</option></select></div><div className="span-3"><label htmlFor="f-prof-store">{tr("prof.store")}</label><select id="f-prof-store" name="store" defaultValue={activeProfile?.store || "leclerc"}>{Object.entries(STORES).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></div><div className="span-3"><label htmlFor="f-prof-maxPrep">{tr("prof.maxPrep")}</label><input id="f-prof-maxPrep" name="maxPrepTime" type="number" defaultValue={activeProfile?.maxPrepTime || 30}/></div><div className="span-4"><label htmlFor="f-prof-cookLevel">{tr("prof.cookLevel")}</label><select id="f-prof-cookLevel" name="cookingLevel" defaultValue={activeProfile?.cookingLevel || "normal"}><option value="etudiant">{tr("cook.etudiant")}</option><option value="normal">{tr("cook.normal")}</option><option value="meal_prep">{tr("cook.meal_prep")}</option><option value="famille">{tr("cook.famille")}</option></select></div>
      <div className="span-4"><label htmlFor="f-prof-liked">{tr("prof.liked")}</label><input id="f-prof-liked" name="likedFoods" placeholder="riz, poulet, skyr" defaultValue={activeProfile?.likedFoods.join(", ") || ""}/></div><div className="span-4"><label htmlFor="f-prof-disliked">{tr("prof.disliked")}</label><input id="f-prof-disliked" name="dislikedFoods" placeholder="thon, fromage, etc." defaultValue={activeProfile?.dislikedFoods.join(", ") || ""}/></div>
      <div className="span-12"><p className="flabel" id="l-allergies">{tr("prof.allergies")}</p><div className="row chips" role="group" aria-labelledby="l-allergies">{ALLERGENS.map(a=><label key={a} className="tag"><input type="checkbox" name={`allergy_${a}`} defaultChecked={!!activeProfile?.allergies.includes(a)} style={{width:"auto"}}/> {ALLERGEN_LABELS[a] || a}</label>)}</div><p className="form-help">« Graines &amp; pépins » exclut les graines, oléagineux et petits pépins (utile en cas de diverticules).</p></div>
      <h3 className="span-12 form-sec">{tr("prof.secRhythm")}</h3><div className="span-12"><p className="flabel" id="l-days">{tr("prof.trainingDays")}</p><div className="row chips" role="group" aria-labelledby="l-days">{["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"].map((d,i)=><label key={d} className="tag"><input type="checkbox" name={`day_${i}`} defaultChecked={!!activeProfile?.trainingDays.includes(i)} style={{width:"auto"}}/> {tr("day."+d)}</label>)}</div></div>
      <div className="span-12"><label htmlFor="f-prof-fasting">{tr("prof.fasting")}</label><select id="f-prof-fasting" name="fasting" defaultValue={currentFasting(activeProfile)}><option value="none">{tr("fast.none")}</option><option value="window_pm">{tr("fast.window_pm")}</option><option value="window_am">{tr("fast.window_am")}</option><option value="omad">{tr("fast.omad")}</option></select><details><summary>{tr("prof.helpFasting")}</summary><p className="form-help">Le jeûne intermittent = concentrer les repas sur une fenêtre horaire (~8h de repas, ~16h de jeûne). Deux façons courantes : commencer à manger vers midi (sans petit-déj) ou arrêter vers 16h (sans dîner). Son intérêt vient surtout de la réduction de l'apport calorique, sans être supérieur à un simple déficit bien suivi (source : de Cabo &amp; Mattson, <em>New England Journal of Medicine</em>, 2019). Le générateur répartit tes calories sur la fenêtre choisie. Pour exclure un ingrédient (soja, gluten…), utilise « Allergies / exclusions » ci-dessus.</p></details></div>
      <div className="span-12"><button className="btn">{activeProfile ? tr("prof.updateBtn") : tr("prof.createBtn")}</button></div>
    </form></div><div className="span-4 side-stack"><div className="card"><h3>{tr("prof.existing")}</h3><div className="list">{state.profiles.map(p=><div className="item" key={p.id}><div className="space"><strong>{p.firstName} {p.lastName}</strong>{p.id === activeProfile?.id ? <span className="tag">{tr("prof.active")}</span> : <button className="btn secondary" onClick={()=>setState(s=>({...s,activeProfileId:p.id}))}>{tr("prof.activate")}</button>}</div><span className="muted">{tr("goal."+p.goal)} · {tr("diet."+p.diet)}</span><div className="row" style={{marginTop:8}}><button className="btn danger" onClick={()=>{if(confirm("Supprimer ce profil ?")) setState(s=>({ ...s, profiles: s.profiles.filter(x=>x.id!==p.id), activeProfileId: s.activeProfileId === p.id ? undefined : s.activeProfileId }))}}>{tr("common.delete")}</button></div></div>)}</div>{!state.profiles.length && <p className="muted">{tr("prof.noProfile")}</p>}</div><div className="card coach-card"><h3>{tr("coach.cardTitle")}</h3><p className="muted">{tr("coach.cardText")}</p><div className="row"><a className="btn" href={coachWhatsAppLink(tr("coach.waMessage"))} target="_blank" rel="noopener noreferrer">{tr("coach.cardCta")}</a>{COACH.siteUrl && <a className="btn secondary" href={COACH.siteUrl} target="_blank" rel="noopener noreferrer">{tr("coach.cardSite")}</a>}</div></div></div></section>}

    {tab === "journal" && <section className="grid" style={{alignItems:"start"}}>
      <div className="card span-5"><h2>{tr("journal.add")}</h2><div className="add-ways"><button type="button" className="btn" onClick={()=>setSnapOpen(true)}><Camera size={22} className="ic" aria-hidden="true" />{tr("journal.snapCta")}</button><button type="button" className="btn secondary" onClick={()=>setBarcodeOpen(true)}><ScanBarcode size={20} className="ic" aria-hidden="true" />{tr("journal.scanCta")}</button><button type="button" className="btn secondary" onClick={()=>openCustomFood(query.trim())}><CirclePlus size={20} className="ic" aria-hidden="true" />{tr("cf.journalCta")}</button></div><div className="pair"><div><label htmlFor="f-common-date">{tr("common.date")}</label><input id="f-common-date" type="date" value={date} onChange={e=>e.target.value && setDate(e.target.value)} /></div><div><label htmlFor="f-common-meal">{tr("common.meal")}</label><select id="f-common-meal" value={selectedMeal} onChange={e=>setSelectedMeal(e.target.value as MealType)}>{MEALS.map(m=><option key={m} value={m}>{tr("meal."+m)}</option>)}</select></div></div><label htmlFor="f-common-search">{tr("common.search")}</label><input id="f-common-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr("journal.searchPlaceholder")}/>{!searching && <p className="form-help">Recherche locale + Open Food Facts pour les produits de marque.</p>}{!searching && (favoriteFoods.length > 0 || recentFoods.length > 0) && <div className="quick-foods">{favoriteFoods.length > 0 && <><div className="quick-foods-title"><Star size={16} className="ic" aria-hidden="true" />{tr("journal.favorites")}</div><div className="quick-foods-row">{favoriteFoods.slice(0,8).map(f=><button type="button" key={f.id} className="quick-food-chip" onClick={()=>quickAddFood(f)} title="Ajouter au journal"><FoodPicture food={f} /><b>{f.name}</b></button>)}</div></>}{recentFoods.length > 0 && <><div className="quick-foods-title">{tr("journal.recents")}</div><div className="quick-foods-row">{recentFoods.slice(0,8).map(f=><button type="button" key={f.id} className="quick-food-chip" onClick={()=>quickAddFood(f)} title="Ajouter au journal"><FoodPicture food={f} /><b>{f.name}</b></button>)}</div></>}</div>}{offLoading && <p className="form-help">Recherche Open Food Facts en cours...</p>}{offError && <p className="form-help bad-text">{offError}</p>}{searching && <><ProductResults foods={foodOptions.slice(0,10)} selectedId={selectedFood} onSelect={setSelectedFood}/>{!foodOptions.length && !offLoading && <p className="form-help bad-text">{tr("cf.noResult")} <button type="button" className="info-link" onClick={()=>openCustomFood(query.trim())}>{tr("cf.createNamed").replace("{name}", query.trim() || "…")}</button></p>}{selectedFoodObj && <ProductCard food={selectedFoodObj} qty={qty} macros={selectedPreview} isFavorite={(state.favorites||[]).includes(selectedFoodObj.id)} onToggleFavorite={()=>toggleFavorite(selectedFoodObj)}/>}<QuantityPicker value={qty} onChange={setQty} food={selectedFoodObj} unit={journalUnit} onUnitChange={changeJournalUnit}/><MacroStrip m={selectedPreview} tr={tr} /><button className="btn wide" disabled={!selectedFood || !foodOptions.length || qty <= 0} onClick={addFoodLog}>{tr("journal.addToJournal")}</button><MicroPanel title="Vitamines & minéraux de l'aliment" micros={selectedMicros} onInfo={setMicroDetail}/></>}</div>
      <div className="card span-7"><h2>{tr("journal.diaryOf")} {dateLabel.toLowerCase()}</h2><div className="pillbar"><div className="kpi k">Kcal <strong>{num(totals.kcal, 0)}</strong></div><div className="kpi p" style={{"--c":"var(--ml-prot)"} as CSSProperties}>P <strong>{num(totals.protein)} g</strong></div><div className="kpi g" style={{"--c":"var(--ml-carb)"} as CSSProperties}>G <strong>{num(totals.carbs)} g</strong></div><div className="kpi l" style={{"--c":"var(--ml-fat)"} as CSSProperties}>L <strong>{num(totals.fat)} g</strong></div></div>{MEALS.map(m=><div className="meal" key={m} style={{marginTop:12}}><div className="meal-head">{tr("meal."+m)}<span>{dayLogs.filter(l=>l.meal===m).reduce((a,l)=>a+macrosFromBaseGrams(findFoodAny(l.foodId),l.qty).kcal,0)} kcal</span></div><div className="meal-body list">{!dayLogs.some(l=>l.meal===m) && <p className="muted" style={{margin:0}}>{tr("dash.emptyMeal")}</p>}{dayLogs.filter(l=>l.meal===m).map(l=>{const f=findFoodAny(l.foodId); const kcal = f ? macrosFromBaseGrams(f,l.qty).kcal : 0; return <div className="item log" key={l.id}><FoodPicture food={f} /><strong>{f?.name}</strong><span className="muted">{formatQuantity(f, l.qty, l.displayQty, l.displayUnit)}{f && ` · ${num(kcal, 0)} kcal`}</span><div className="row" style={{gap:6}}><button className="qty-btn qty-btn-sm" onClick={()=>adjustLog(l, -1)} aria-label="Diminuer">−</button><button className="qty-btn qty-btn-sm" onClick={()=>adjustLog(l, 1)} aria-label="Augmenter">+</button><button className="btn danger icon qty-btn-sm" onClick={()=>removeLog(l.id)} aria-label={`${tr("journal.remove")} ${f?.name || ""}`} title={tr("journal.remove")}><X size={18} className="ic" aria-hidden="true" /></button></div></div>})}</div></div>)}<MicroPanel title="Micros cumulés du jour" empty={tr(dayLogs.length ? "dash.microsUnknown" : "dash.noMicros")} micros={microsToday} onInfo={setMicroDetail}/><div className="dup"><span className="muted" id="dup-label">Dupliquer ce jour vers :</span><input type="date" aria-labelledby="dup-label" value={copyDate} onChange={e=>setCopyDate(e.target.value)}/><button className="btn secondary" onClick={()=>duplicateDay(copyDate)} disabled={!dayLogs.length}>Copier</button></div></div>
    </section>}

    {tab === "catalogue" && <section className="grid"><div className="card span-12"><h2>{tr("cat.title")}</h2><p className="muted">{tr("cat.desc")}</p><div className="row"><input value={query} onChange={e=>{setQuery(e.target.value); setCatLimit(CATALOG_PAGE);}} aria-label={tr("cat.searchDo")} placeholder={tr("cat.searchDo")}/><select value={category} aria-label={tr("cat.thShelf")} onChange={e=>{setCategory(e.target.value); setCatLimit(CATALOG_PAGE);}}>{categories.map(c=><option key={c} value={c}>{c === "all" ? tr("cat.allShelves") : c}</option>)}</select></div><table className="table cat-table"><thead><tr><th>{tr("cat.thFood")}</th><th>{tr("cat.thShelf")}</th><th>{tr("cat.thMacros")}</th><th>{tr("cat.thVitMin")}</th><th>{tr("cat.thDiets")}</th><th>{tr("cat.thAllergens")}</th><th>{tr("cat.thBuy")}</th></tr></thead><tbody>{visibleFoods.slice(0,catLimit).map(f=><tr key={f.id}><td><div className="catalog-food"><span className="mini-food-icon"><FoodPicture food={f} /></span><span><strong>{f.name}</strong><br/><span className="muted">{f.brand ? `${f.brand} · ` : ""}{FOOD_STATES[f.state] ? `${FOOD_STATES[f.state]} · ` : ""}{sourceLabel(f)}{isPieceInput(f) ? ` · 1 ${f.servingLabel || "pièce"} ≈ ${estimateServingGrams(f)} g` : ""}</span></span></div></td><td className="muted">{f.category}</td><td className="cat-macros"><strong>{num(f.macros.kcal, 0)} kcal</strong> <span>P {num(f.macros.protein)} · G {num(f.macros.carbs)} · L {num(f.macros.fat)}</span></td><td className="muted"><MicroInline food={f}/></td><td className="muted" data-label={tr("cat.thDiets")}>{f.diets.length === 6 ? tr("cat.allDiets") : f.diets.map(d=>tr("diet."+d)).join(", ") || "—"}</td><td data-label={tr("cat.thAllergens")}>{f.allergens.length ? f.allergens.map(a=><span className="tag warn" key={a}>{ALLERGEN_LABELS[a] || a}</span>) : <span className="muted">{tr("cat.none")}</span>}</td><td data-label={tr("cat.thBuy")}>{f.purchaseUnit}</td></tr>)}</tbody></table>{visibleFoods.length > catLimit && <button type="button" className="btn secondary wide" onClick={()=>setCatLimit(n=>n+CATALOG_PAGE)}>{tr("cat.more")}</button>}</div></section>}

    {tab === "recettes" && <section className={`grid recipes ${recipeOpen ? "open" : ""}`}>
      <div className="card span-4 recipe-list"><h2 className="sr">{tr("rec.title")}</h2><div className="row"><input value={recipeQuery} onChange={e=>setRecipeQuery(e.target.value)} aria-label={tr("rec.searchPlaceholder")} placeholder={tr("rec.searchPlaceholder")}/><select aria-label={tr("common.meal")} value={recipeMealFilter} onChange={e=>setRecipeMealFilter(e.target.value as "all" | MealType)}><option value="all">{tr("rec.allMeals")}</option>{MEALS.map(m=><option key={m} value={m}>{tr("meal."+m)}</option>)}</select></div><div className="row" style={{marginTop:8}}><button type="button" className={`filter-chip ${onlyMealPrep?"active":""}`} onClick={()=>setOnlyMealPrep(v=>!v)}>{tr("rec.mealPrep")}</button><button type="button" className={`filter-chip ${onlySoyFree?"active":""}`} onClick={()=>setOnlySoyFree(v=>!v)}>{tr("rec.soyFree")}</button><button type="button" className="btn secondary push" onClick={()=>setCreateRecipeOpen(true)}><Plus size={20} className="ic" aria-hidden="true" />{tr("rec.create")}</button></div><div className="list" style={{marginTop:12}}>{filteredRecipes.map(r=>{const m=recipeMacros(r); return <button className={`recipe-list-btn ${selectedRecipe?.id===r.id ? "active" : ""}`} key={r.id} onClick={()=>openRecipe(r)}><strong>{r.title}</strong><span>{num(m.kcal/r.servings, 0)} kcal · {num(m.protein/r.servings, 0)} g {tr("macro.prot")} · {r.prepTime} min{r.servings > 1 && ` · ${r.servings} ${tr("rec.servings")}`}</span></button>})}</div></div>
      <div className="card span-8 recipe-detail"><button type="button" className="btn secondary recipe-back" onClick={()=>{setRecipeOpen(false); window.scrollTo(0,0);}}><ArrowLeft size={20} className="ic" aria-hidden="true" />{tr("rec.back")}</button>{selectedRecipe && <><div className="space"><div><h2>{selectedRecipe.title}</h2><p className="muted">{tr("meal."+selectedRecipe.mealType)} · {selectedRecipe.prepTime} min · difficulté {selectedRecipe.difficulty} · conservation {selectedRecipe.storageDays} jour{selectedRecipe.storageDays > 1 ? "s" : ""}{selectedRecipe.isCustom ? " · recette perso" : ""}</p></div><div className="row">{selectedRecipe.isCustom && <button className="btn danger" onClick={()=>deleteRecipe(selectedRecipe.id)}>{tr("common.delete")}</button>}</div></div><div>{selectedRecipe.tags.map(t=><span className="tag" key={t}>{t}</span>)}</div>{selectedRecipe.diets.length > 0 && <p className="muted">{tr("rec.suits")} : {selectedRecipe.diets.map(d=>tr("diet."+d).toLowerCase()).join(", ")}</p>}<div className="recipe-eat"><strong>{tr("rec.iEat")}</strong><div className="row"><button type="button" className="qty-btn" aria-label={tr("rec.lessEaten")} disabled={eatenPortions<=0.5} onClick={()=>setEatenPortions(p=>Math.max(0.5, p-0.5))}>−</button><output aria-live="polite">{num(eatenPortions)} {tr(eatenPortions >= (lang === "es" ? 1.5 : 2) ? "rec.servings" : "rec.serving")}</output><button type="button" className="qty-btn" aria-label={tr("rec.moreEaten")} onClick={()=>setEatenPortions(p=>p+0.5)}>+</button><select aria-label={tr("common.meal")} value={eatenMeal ?? selectedRecipe.mealType} onChange={e=>setEatenMeal(e.target.value as MealType)}>{MEALS.map(m=><option key={m} value={m}>{tr("meal."+m)}</option>)}</select><button type="button" className="btn" onClick={()=>addRecipeToJournal(selectedRecipe)}>{tr("journal.addToJournal")}</button></div>{ciqualReady && <p className="muted">{(m=>`${num(m.kcal/selectedRecipe.servings*eatenPortions, 0)} kcal · ${num(m.protein/selectedRecipe.servings*eatenPortions, 0)} g ${tr("macro.prot")}`)(recipeMacros(selectedRecipe))}</p>}</div><div className="recipe-toolbar"><label htmlFor="rec-servings">{tr("rec.servingsToPrep")}</label><div className="row"><button className="qty-btn" aria-label="Une portion de moins" onClick={()=>setRecipeServings(Math.max(1, recipeServings-1))}>−</button><input id="rec-servings" type="text" inputMode="numeric" value={servingsFocused ? servingsText : String(recipeServings)} onFocus={e=>{ setServingsFocused(true); setServingsText(String(recipeServings)); e.currentTarget.select(); }} onBlur={()=>{ setServingsFocused(false); setRecipeServings(v=>Math.max(1, v)); }} onChange={e=>{ const t=e.target.value; setServingsText(t); if(t.trim()==="") return; const n=Number(t.replace(",", ".")); if(Number.isFinite(n)) setRecipeServings(Math.max(1, Math.round(n))); }}/><button className="qty-btn" aria-label="Une portion de plus" onClick={()=>setRecipeServings(recipeServings+1)}>+</button></div></div>{selectedRecipeMacros && <MacroStrip m={selectedRecipeMacros} tr={tr} digits={0} />}<h3>{tr("rec.ingredients")}</h3><div className="check-list">{selectedRecipe.ingredients.map((it, idx)=>{const f=findFood(it.foodId); const factor=recipeServings/Math.max(1, selectedRecipe.servings); const q=it.qty*factor; const key=`${selectedRecipe.id}_ing_${idx}`; return <label className={`check-item ${checkedRecipeItems[key] ? "done" : ""}`} key={key}><input type="checkbox" checked={!!checkedRecipeItems[key]} onChange={()=>toggleRecipeItem(key)}/><span><strong>{f?.name || it.foodId}</strong><br/><span className="muted">{Math.round(q)} g · {f ? macrosFromBaseGrams(f,q).kcal : 0} kcal</span></span></label>})}</div><h3>{tr("rec.steps")}</h3><div className="check-list">{recipeSteps.map((step, idx)=>{const key=`${selectedRecipe.id}_step_${idx}`; return <label className={`check-item ${checkedRecipeItems[key] ? "done" : ""}`} key={key}><input type="checkbox" checked={!!checkedRecipeItems[key]} onChange={()=>toggleRecipeItem(key)}/><span><strong>{tr("rec.step")} {idx+1}</strong><br/><span>{step}</span></span></label>})}</div><div className="row" style={{marginTop:12}}><button className="btn secondary" onClick={resetRecipeTracking}>{tr("rec.resetTracking")}</button></div></>}</div>
    </section>}

    {tab === "programme" && <section className="grid"><div className="card span-12"><div className="space"><h2>{tr("prog2.title")}</h2><button className="btn" disabled={!activeProfile} onClick={generate}>{tr("prog2.generate")}</button></div>{activeProfile && (activeProfile.goal === "perte" || activeProfile.goal === "seche") && <><label className="toggle-line" style={{marginTop:10}}><input type="checkbox" checked={gentleStart} onChange={e=>setGentleStart(e.target.checked)} style={{width:"auto"}}/> Démarrage en douceur (entrée progressive dans le déficit)</label>{gentleStart && <p className="form-help">Les 3 premiers jours partent près de ton maintien puis descendent doucement vers ta cible ; à partir du 4ᵉ jour, tu es à la cible. Après avoir changé cette option, régénère le programme.</p>}</>}{programScore && state.program.length > 0 && <div className="notice"><strong>Score {programScore.score}/100</strong><br/>{programScore.notes.join(" · ")}</div>}{programScore && state.program.length > 0 && targets && (targets.protein - programScore.avgProtein) > 12 && <div className="notice whey-suggest"><strong>Protéines un peu justes</strong><br/>Il te manque environ {Math.round(targets.protein - programScore.avgProtein)} g de protéines par jour. La whey est idéale pour combler ça : très riche en protéines et peu calorique (≈ 23 g de protéines pour seulement ≈ 117 kcal par dose de 30 g).<br/><button className="btn secondary" style={{marginTop:10}} onClick={()=>{const w=findFood("supp_whey_concentree_generique"); if(w) quickAddFood(w);}}>+ Ajouter une dose de whey aujourd'hui</button></div>}<ProgramList program={state.program} recipes={state.recipes} macrosOf={recipeMacros} lang={lang} tr={tr} onOpen={(r,f)=>openRecipe(r, Math.max(1, Math.round(r.servings * f)))} /></div></section>}

    {tab === "courses" && <section className="grid"><div className="card span-12"><h2>{tr("shop.title")}</h2><p className="muted">{tr("shop.desc")}</p><ShoppingList items={shopping} tr={tr} onGoProgram={()=>go("programme")} /></div></section>}

    {tab === "placard" && <section className="grid top"><div className="card span-4 stack"><h2>{tr("pan.addTitle")}</h2><input value={pantryQuery} onChange={e=>setPantryQuery(e.target.value)} aria-label={tr("pan.searchPlaceholder")} placeholder={tr("pan.searchPlaceholder")}/><select aria-label={tr("cat.thFood")} value={pantrySelectedFood} disabled={!pantryOptions.length} onChange={e=>setPantrySelectedFood(e.target.value)}>{!pantryOptions.length ? <option value="">{tr("pan.noFood")}</option> : pantryOptions.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>{!pantryOptions.length && <p className="form-help bad-text">{tr("pan.noFoodFilter")}</p>}<QuantityPicker value={pantryQty} onChange={setPantryQty} food={pantrySelectedObj}/><button className="btn" disabled={!pantrySelectedFood || !pantryOptions.length || pantryQty <= 0} onClick={()=>addPantry(pantrySelectedFood, pantryQty)}>{tr("journal.add")}</button></div><div className="card span-8"><h2>{tr("pan.pantryTitle")}</h2>{!state.pantry.length && <p className="empty">{tr("pan.empty")}</p>}<div className="list">{state.pantry.map(p=>{const f=findFoodAny(p.foodId); return <div className="item space" key={p.id}><span>{f?.name} · {formatQuantity(f, p.qty, p.displayQty, p.displayUnit)}</span><button className="btn danger icon" aria-label={`${tr("journal.remove")} ${f?.name || ""}`} title={tr("journal.remove")} onClick={()=>setState(s=>({...s,pantry:s.pantry.filter(x=>x.id!==p.id)}))}><X size={18} className="ic" aria-hidden="true" /></button></div>})}</div></div></section>}

    {tab === "poids" && <section className="grid top"><div className="card span-4"><h2>{tr("w.fastingWeigh")}</h2><label htmlFor="f-w-morningWeight">{tr("w.morningWeight")}</label><input id="f-w-morningWeight" type="text" inputMode="decimal" placeholder="ex. 70,90" value={weightInput} onChange={e=>setWeightInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter' && weightInput.trim()) submitWeight();}}/><button className="btn" style={{marginTop:8}} disabled={frNum(weightInput,0)<=0} onClick={submitWeight}>{tr("w.addWeigh")}</button></div><div className="card span-8"><h2>{tr("w.tracking")}</h2><p>{tr("w.avg7")}<strong>{average7(state.weights) == null ? "—" : num(average7(state.weights)!, 2)} kg</strong></p>{bmi ? <p>{tr("w.imc")}<strong>{num(bmi)}</strong> <span className={`tag ${bmiCategory(bmi).tone}`}>{bmiCategory(bmi).label}</span> <button type="button" className="info-link" onClick={()=>setBmiInfoOpen(true)}>{tr("w.imcInfo")}</button></p> : <p className="muted">{tr("w.imcHint")}</p>}<p className="notice">{activeProfile ? weightTrendRecommendation(activeProfile, state.weights) : tr("w.createProfileReco")}</p><WeightChart weights={state.weights} targetWeightKg={activeProfile?.targetWeightKg} targetDate={activeProfile?.targetDate} trendPerWeek={weightTrendPerWeek(state.weights)} lang={lang}/>{(activeProfile?.targetWeightKg || weightTrendPerWeek(state.weights) != null) && <p className="form-help">{tr("w.projection")}</p>}<div className="list">{[...state.weights].sort((a,b)=>a.date.localeCompare(b.date)).slice(-10).reverse().map(w=><div className="item space" key={w.id}><span>{dayLabel(w.date, lang)}<br/><span className="muted">{w.note}</span></span><div className="row" style={{gap:10}}><strong>{num(w.weightKg, 2)} kg</strong><button type="button" className="btn danger icon qty-btn-sm" onClick={()=>removeWeight(w)} aria-label={`${tr("w.delete")} ${num(w.weightKg, 2)} kg`} title={tr("w.delete")}><X size={18} className="ic" aria-hidden="true" /></button></div></div>)}</div></div><div className="card span-12"><h2>{tr("w.goalTitle")}</h2>{!weightGoal ? <p className="muted">{tr("w.goalNoTarget")}</p> : weightGoal.reached ? <p className="notice"><strong>{tr("w.goalReached")}</strong></p> : <><p>{tr("w.goalTargetLabel")} : <strong>{weightGoal.target} kg</strong>{activeProfile?.targetDate ? <>{tr("w.goalBy")}<strong>{new Date(activeProfile.targetDate+"T12:00:00").toLocaleDateString(lang==="es"?"es-ES":"fr-FR")}</strong></> : null} · {tr("w.goalCurrent")} {weightGoal.cur} kg ({weightGoal.diff > 0 ? "+" : ""}{weightGoal.diff} kg)</p>{weightGoal.daysLeft != null && weightGoal.daysLeft <= 0 && <p className="bad-text">{tr("w.goalPastDate")}</p>}{weightGoal.requiredPerWeek != null && <p>{tr("w.goalNeedPace")} : <strong>{weightGoal.requiredPerWeek > 0 ? "+" : ""}{weightGoal.requiredPerWeek} {tr("w.perWeek")}</strong> ({weightGoal.daysLeft} {tr("w.goalDaysLeft")})</p>}<p className="notice">{tr("w.goalSafe")} {weightGoal.paceOk === false ? tr("w.goalTooFast") : weightGoal.paceOk === true ? tr("w.goalRealistic") : ""}</p>{goalEatKcal != null && <p><strong>{tr("w.goalEat")} {goalEatKcal} {tr("w.perDay")}</strong></p>}{goalEatKcal != null && <button className="btn secondary" style={{marginTop:2}} onClick={()=>applyGoalCalories(goalEatKcal)}>{tr("w.applyGoal")}</button>}{weightGoal.trend == null ? <p className="form-help">{tr("w.needWeighs")}</p> : weightGoal.movingToward === true && weightGoal.etaDate ? <p className="muted">{tr("w.goalTrendReachPre")}<strong>{weightGoal.etaDate}</strong>.</p> : weightGoal.movingToward === false ? <p className="muted">{tr("w.goalTrendAway")}</p> : <p className="muted">{tr("w.goalTrendFlat")}</p>}</>}</div><div className="card span-12"><h2>{tr("tdee.title")}</h2>{!adaptiveTdee.reliable ? <p className="muted">{tr("tdee.needData")} ({adaptiveTdee.daysLogged}/14)</p> : <><p className="macro-info-kcal" style={{color:"var(--primary)"}}>{adaptiveTdee.tdee} {tr("tdee.perDay")}</p><p className="muted">{tr("tdee.theoretical")} : {maintenanceKcal} kcal · {tr("tdee.basedOn")} {adaptiveTdee.daysLogged} {tr("tdee.days")}</p><p className="notice">{adaptiveTdee.tdee - maintenanceKcal > 120 ? tr("tdee.above") : adaptiveTdee.tdee - maintenanceKcal < -120 ? tr("tdee.below") : tr("tdee.close")}</p>{tdeeHist.length >= 2 && <><p className="muted" style={{marginTop:6}}>{tr("tdee.history")}</p><TdeeSparkline points={tdeeHist}/><div className="row" style={{justifyContent:"space-between",fontSize:14}}><span>{tdeeHist[0].label} · {tdeeHist[0].tdee}</span><span>{tdeeHist[tdeeHist.length-1].label} · {tdeeHist[tdeeHist.length-1].tdee}</span></div></>}<p className="form-help">{tr("tdee.caveat")}</p></>}</div></section>}

    {tab === "effort" && <section className="grid top effort">
      <div className="card span-12"><h2>{tr("eff.title")}</h2><p className="muted">{tr("eff.desc")}</p>
        <div className="grid" style={{marginTop:8}}>
          <div className="span-3"><label htmlFor="f-eff-sport">{tr("eff.sport")}</label><select id="f-eff-sport" value={effortSport} onChange={e=>setEffortSport(e.target.value)}><option value="run">{tr("eff.sportRun")}</option><option value="bike">{tr("eff.sportBike")}</option><option value="other">{tr("eff.sportOther")}</option></select></div>
          <div className="span-3"><label htmlFor="f-eff-duration">{tr("eff.duration")}</label><input id="f-eff-duration" type="number" min={0} step={15} value={effortMin} onChange={e=>setEffortMin(Math.max(0, Math.round(Number(e.target.value)||0)))}/></div>
          <div className="span-3"><label htmlFor="f-eff-intensity">{tr("eff.intensity")}</label><select id="f-eff-intensity" value={effortIntensity} onChange={e=>setEffortIntensity(e.target.value as EffortIntensity)}><option value="facile">{tr("eff.intFacile")}</option><option value="modere">{tr("eff.intModere")}</option><option value="intense">{tr("eff.intIntense")}</option></select></div>
          <div className="span-3"><p className="flabel">{tr("eff.conditions")}</p><label className="toggle-line" style={{margin:0}}><input type="checkbox" checked={effortHeat} onChange={e=>setEffortHeat(e.target.checked)}/><span>{tr("eff.heat")}</span></label></div>
        </div>
        <details className="zones-box"><summary>{tr("eff.zonesTitle")}</summary>{!zoneCalc ? <p className="form-help">{tr("eff.fcmaxNo")}</p> : <>
          <div style={{maxWidth:220,marginTop:6}}><label htmlFor="f-eff-restHr">{tr("eff.restHr")}</label><input id="f-eff-restHr" type="number" min={0} value={effortRestHr>0?effortRestHr:""} onChange={e=>setEffortRestHr(Math.max(0,Math.round(Number(e.target.value)||0)))}/></div>
          <p className="form-help"><strong>{tr("eff.fcmax")} : {fcMax} bpm</strong> · {zoneCalc.method === "hrr" ? tr("eff.methodHrr") : tr("eff.methodHrmax")}</p>
          <ol className="zones">{zoneCalc.zones.map(z => <li key={z.key}><strong>{tr("eff."+z.key+"Name")}</strong><b>{z.lowBpm}–{z.highBpm} bpm</b><span>{tr("eff."+z.key+"Desc")}</span></li>)}</ol>
          <p className="form-help">{tr("eff.zoneMap")}</p>
          <p className="form-help" >{tr("eff.fcmaxHint")} {tr("eff.zonesSrc")}</p>
        </>}</details>
      </div>
      <div className="card span-12 after-result"><h2>{tr("eff.qTitle")}</h2>
        <div className="row" style={{flexWrap:"wrap",gap:8}}>{["aero","vma","lac","alac"].map(q=><button key={q} type="button" className={`filter-chip ${effortQuality===q?"active":""}`} onClick={()=>{setEffortQuality(q);setQDetails(false);}}>{tr("eff.q_"+q+"_name")}</button>)}</div>
        <p style={{marginTop:10}}><strong>{tr("eff.qFil")} :</strong> {tr("eff.q_"+effortQuality+"_fil")}</p>
        <p><strong>{tr("eff.qHow")} :</strong> {tr("eff.q_"+effortQuality+"_how")}</p>
        <p><strong>{tr("eff.qDur")} :</strong> {tr("eff.q_"+effortQuality+"_dur")}</p>
        <p><strong>{tr("eff.qInt")} :</strong> {tr("eff.q_"+effortQuality+"_int")}</p>
        <p><strong>{tr("eff.qEx")} :</strong> {tr("eff.q_"+effortQuality+"_ex")}</p>
        <p className="notice"><strong>{tr("eff.qNut")} :</strong> {tr("eff.q_"+effortQuality+"_nut")}</p>
        <button className="btn secondary" style={{marginTop:4}} onClick={()=>setQDetails(!qDetails)}>{qDetails ? tr("eff.qLess") : tr("eff.qMore")}</button>
        {qDetails && <div style={{marginTop:8}}>
          <p><strong>{tr("eff.qPow")} :</strong> {tr("eff.q_"+effortQuality+"_pow")}</p>
          <p><strong>{tr("eff.qRec")} :</strong> {tr("eff.q_"+effortQuality+"_rec")}</p>
          <p><strong>{tr("eff.qRecov")} :</strong> {tr("eff.q_"+effortQuality+"_recov")}</p>
          <p><strong>{tr("eff.qLim")} :</strong> {tr("eff.q_"+effortQuality+"_lim")}</p>
          <p><strong>{tr("eff.qAdapt")} :</strong> {tr("eff.q_"+effortQuality+"_adapt")}</p>
        </div>}
        <p className="form-help" >{tr("eff.qSrc")}</p>
      </div>
      <div className="card span-8"><h2>{tr("eff.during")} · {effortFuel.hours} h</h2>
        {!effortFuel.needsFuel ? <p className="notice">{tr("eff.noFuel")}</p> : <>
          <div className="target-panel" style={{gridTemplateColumns:"repeat(3,minmax(0,1fr))"}}>
            <div><span>{tr("eff.carbs")}</span><strong>{effortFuel.carbsPerHour}</strong><span>{tr("eff.gPerH")} · {effortFuel.carbsTotal} {tr("eff.total") || "total"}</span></div>
            <div><span>{tr("eff.water")}</span><strong>{effortFuel.fluidPerHour}</strong><span>{tr("eff.mlPerH")} · {effortFuel.fluidTotal}</span></div>
            <div><span>{tr("eff.sodium")}</span><strong>{effortFuel.sodiumPerHour}</strong><span>{tr("eff.mgPerH")} · {effortFuel.sodiumTotal}</span></div>
          </div>
          <p className="muted">{effortFuel.carbType === "mix" ? tr("eff.carbTypeMix") : tr("eff.carbTypeSimple")}</p>
          <p className="notice">{tr("eff.tip")}</p>
          <p className="form-help">{tr("eff.drinkSpec")}</p>
          <p className="form-help">{tr("eff.dehydration")}</p>
          <p className="form-help" >{tr("eff.fuelSrc")}</p>
          <button className="btn" style={{marginTop:8}} onClick={()=>logEffortFuel(effortFuel.carbsTotal, effortFuel.fluidTotal)}>{tr("eff.addJournal")}</button>
        </>}
      </div>
      <div className="card span-4">
        {effortFuel.preMealCarbs != null && <><h2>{tr("eff.before")}</h2><p>{tr("eff.beforeCarbs")} <strong>{effortFuel.preMealCarbs} {tr("eff.gCarbs")}</strong></p></>}
        <h2 style={{marginTop: effortFuel.preMealCarbs != null ? 12 : 0}}>{tr("eff.after")}</h2>
        <p>{tr("eff.afterLine")}</p>
        <p><strong>{effortFuel.postCarbs} {tr("eff.gCarbs")}</strong> · <strong>{effortFuel.postProtein} {tr("eff.gProtein")}</strong></p>
        <details><summary>{tr("eff.moreRecovery")}</summary><p className="form-help">{tr("eff.recovery")}</p>
        <p className="form-help" >{tr("eff.recoverySrc")}</p>
        <p className="form-help" style={{marginTop:6}}><strong>{tr("eff.coldTitle")}</strong> — {(effortSport === "run" || effortSport === "bike") ? tr("eff.coldEndurance") : tr("eff.coldStrength")}</p>
        <p className="form-help">{tr("eff.coldWarn")}</p>
        <p className="form-help" >{tr("eff.coldSrc")}</p></details>
      </div>
      <details className="card span-12 fold"><summary><h2>{tr("eff.sleepTitle")}</h2></summary><p>{tr("eff.sleepTarget")}</p><p className="muted">{tr("eff.sleepNutri")}</p><p className="muted">{tr("eff.sleepHydra")}</p><p className="notice">{tr("eff.sleepWarn")}</p><p className="form-help" >{tr("eff.sleepSrc")}</p></details>
      <details className="card span-12 fold"><summary><h2>{tr("eff.mTitle")}</h2></summary><p className="muted">{tr("eff.mPickHint")}</p>
        <div className="row" style={{flexWrap:"wrap",gap:8}}>{Array.from(new Set(TRAINING_METHODS.map(m=>m.fil.fr))).map(f=>{const row=TRAINING_METHODS.find(m=>m.fil.fr===f); const label=row?bi(row.fil,lang):f; return <button key={f} type="button" className={`filter-chip ${methodFil===f?"active":""}`} onClick={()=>{setMethodFil(methodFil===f?"":f);setMethodOpen(-1);}}>{label}</button>;})}</div>
        {methodFil && <div className="list" style={{marginTop:10}}>{TRAINING_METHODS.filter(m=>m.fil.fr===methodFil).map((m,i)=><div className="item" key={i} style={{cursor:"pointer"}} onClick={()=>setMethodOpen(methodOpen===i?-1:i)}><div className="space"><strong>{bi(m.obj,lang)}</strong><span className="muted">{methodOpen===i?"−":"+"}</span></div>{methodOpen===i && <div style={{marginTop:6}}><p><strong>{tr("eff.mMeth")} :</strong> {bi(m.meth,lang)}</p><p><strong>{tr("eff.mEx")} :</strong> {bi(m.ex,lang)}</p><p><strong>{tr("eff.mInt")} :</strong> {bi(m.intensite,lang)}</p><p><strong>{tr("eff.mRec")} :</strong> {bi(m.recup,lang)}</p></div>}</div>)}</div>}
      </details>
      <div className="card span-12"><h2>{tr("eff.goalTitle")}</h2><p className="muted">{tr("eff.goalTapHint")}</p><div className="goal-list">{GOAL_SESSIONS.map((r,i)=><button type="button" className="recipe-list-btn" key={i} onClick={()=>applyGoal(r)}><strong>{bi(r.goal,lang)}</strong><span>{bi(r.fil,lang)} · {bi(r.session,lang)}</span></button>)}</div></div>
      <details className="card span-12 fold"><summary><h2>{tr("eff.toolTitle")}</h2></summary><table className="table"><thead><tr><th>{tr("eff.toolCol")}</th><th>{tr("eff.toolRepl")}</th><th>{tr("eff.toolUse")}</th></tr></thead><tbody>{MEASURE_TOOLS.map((r,i)=><tr key={i}><td><strong>{bi(r.tool,lang)}</strong></td><td>{bi(r.repl,lang)}</td><td>{bi(r.use,lang)}</td></tr>)}</tbody></table></details>
      <details className="card span-12 fold"><summary><h2>{tr("eff.mistTitle")}</h2></summary><table className="table"><thead><tr><th>{tr("eff.mistErr")}</th><th>{tr("eff.mistWhy")}</th><th>{tr("eff.mistFix")}</th></tr></thead><tbody>{COMMON_MISTAKES.map((r,i)=><tr key={i}><td><strong>{bi(r.err,lang)}</strong></td><td>{bi(r.why,lang)}</td><td>{bi(r.fix,lang)}</td></tr>)}</tbody></table></details>
      <details className="card span-12 fold"><summary><h2>{tr("eff.bioTitle")}</h2></summary>
        <p className="muted" style={{marginTop:4}}><strong>{tr("eff.bioContrib")}</strong></p>
        <div className="row" style={{flexWrap:"wrap",gap:8}}>{ENERGY_CONTRIB.map((r,i)=><button key={i} type="button" className={`filter-chip ${bioDistIdx===i?"active":""}`} onClick={()=>setBioDistIdx(i)}>{r.dist}</button>)}</div>
        {(() => { const r = ENERGY_CONTRIB[bioDistIdx]; return <div className="target-panel" style={{gridTemplateColumns:"repeat(3,minmax(0,1fr))",marginTop:10}}><div><span>PCr</span><strong>{r.pcr}</strong></div><div><span>{tr("eff.q_lac_name")}</span><strong>{r.ana}</strong></div><div><span>{tr("eff.q_aero_name")}</span><strong>{r.aero}</strong></div></div>; })()}
        {ENERGY_CONTRIB[bioDistIdx].note.fr && <p className="form-help">{bi(ENERGY_CONTRIB[bioDistIdx].note,lang)}</p>}
        <p className="form-help" >{tr("eff.bioNote")}</p>
        <button className="btn secondary" style={{marginTop:6}} onClick={()=>setBioRecovOpen(!bioRecovOpen)}>{tr("eff.bioRecovery")}</button>
        {bioRecovOpen && <div style={{marginTop:6}}>{ENERGY_RECOVERY.map((t,i)=><p className="form-help" key={i}>• {bi(t,lang)}</p>)}</div>}
        <button className="btn secondary" style={{marginTop:6,marginLeft:8}} onClick={()=>setBioPrincOpen(!bioPrincOpen)}>{tr("eff.bioPrinciples")}</button>
        {bioPrincOpen && <div className="notice" style={{marginTop:6}}>{ENERGY_PRINCIPLES.map((t,i)=><p className="form-help" key={i}>{bi(t,lang)}</p>)}</div>}
        <p className="form-help" style={{marginTop:8}}>{tr("eff.bioSrc")}</p>
      </details>
      <div className="card span-12"><p className="form-help">{tr("eff.vitamins")}</p><p className="form-help">{tr("eff.disclaimer")}</p></div>
    </section>}

    {tab === "progres" && <section className="grid">
      <div className="card span-12 report-card">
        <h2>{tr("report.title")}</h2>
        <p className="muted">{tr("report.intro")}</p>
        <label htmlFor="f-report-feeling">{tr("report.feeling")}</label>
        <textarea id="f-report-feeling" rows={2} value={reportFeeling} onChange={e=>setReportFeeling(e.target.value.slice(0, 400))} placeholder={tr("report.feelingPh")} />
        <pre className="report-preview">{weeklyReport.text}</pre>
        <div className="row">
          <a className="btn" href={coachWhatsAppLink(weeklyReport.text)} target="_blank" rel="noopener noreferrer">{tr("report.sendCoach")}</a>
          <button type="button" className="btn secondary" onClick={shareReport}>{tr("report.share")}</button>
        </div>
        {weeklyReport.daysLogged < 4 && <p className="form-help">{tr("report.fewDays")}</p>}
      </div>
      <div className="card span-12 recap">
        <div className="space"><h2>{tr("recap.title")}</h2><small>Macrolens</small></div>
        {recap.daysLogged === 0 ? <p style={{opacity:.9,marginTop:8}}>{tr("recap.needData")}</p> : <>
          <div className="recap-main"><strong>{num(recap.avgKcal, 0)}</strong><span>{tr("recap.avgKcal")} · {recap.daysLogged}/7 {tr("recap.days")}</span></div>
          <div className="recap-macros">
            <div style={{"--c":"var(--ml-prot)"} as CSSProperties}><span>{tr("recap.protein")}</span><strong>{recap.avgProtein} g</strong></div>
            <div style={{"--c":"var(--ml-carb)"} as CSSProperties}><span>{tr("recap.carbs")}</span><strong>{recap.avgCarbs} g</strong></div>
            <div style={{"--c":"var(--ml-fat)"} as CSSProperties}><span>{tr("recap.fat")}</span><strong>{recap.avgFat} g</strong></div>
          </div>
          <div className="recap-facts">
            {recap.weightChange != null && recap.weightChange !== 0 && <span><Scale size={18} className="ic" aria-hidden="true" /><strong>{recap.weightChange>0?"+":""}{num(recap.weightChange, 2)} kg</strong> {recap.weightChange>0?tr("recap.weightUp"):tr("recap.weightDown")}</span>}
            {adaptiveTdee.reliable && <span><Flame size={18} className="ic" aria-hidden="true" />{tr("recap.tdee")} : <strong>{adaptiveTdee.tdee} kcal</strong></span>}
            {recap.topFood && <span><UtensilsCrossed size={18} className="ic" aria-hidden="true" /><span className="recap-food">{tr("recap.topFood")} : <strong>{recap.topFood}</strong></span></span>}
            {streak > 0 && <span><Flame size={18} className="ic" aria-hidden="true" /><strong>{streak}</strong> {tr("recap.streak")}</span>}
          </div>
          <button className="btn secondary" onClick={shareRecap}>{tr("recap.share")}</button>
          <small className="recap-tip">{tr("recap.screenshot")}</small>
        </>}
      </div>
      <div className="card span-12">
        <div className="space"><h2>{tr("prog.title")}</h2>{streak > 0 && <span className="streak-badge"><Flame size={18} className="ic" aria-hidden="true" />{streak} {streak > 1 ? tr("prog.streakDays") : tr("prog.streakDay")} {tr("prog.streakSuffix")}</span>}</div>
        <div className="row" style={{marginBottom:10}}>{[{d:7,l:tr("prog.p7")},{d:30,l:tr("prog.p30")},{d:182,l:tr("prog.p6m")},{d:365,l:tr("prog.p1y")}].map(p=><button key={p.d} type="button" className={`filter-chip ${progressPeriod===p.d?"active":""}`} onClick={()=>setProgressPeriod(p.d)}>{p.l}</button>)}</div>
        <p className="muted">{tr("prog.caloriesVsTarget")}</p>
        <HistoryChart points={history.points} target={targets?.kcal} lang={lang} targetLabel={tr("chart.target")}/>
        <div className="pillbar wide"><div className="kpi">{tr("prog.avgKcal")} <strong>{num(history.avg.kcal, 0)}</strong></div><div className="kpi">{tr("prog.avgProt")} <strong>{history.avg.protein} g</strong></div><div className="kpi">{tr("prog.daysTracked")} <strong>{history.daysLogged}/{history.daysInPeriod}</strong></div><div className="kpi">{tr("prog.streakLabel")} <strong>{streak} {streak > 1 ? tr("prog.streakDays") : tr("prog.streakDay")}</strong></div></div>
        {targets && history.daysLogged > 0 && <div className="met">{([["prog.calTargetMet",history.pctCal,"var(--ml-brand)"],["prog.protTargetMet",history.pctProt,"var(--ml-prot)"]] as const).map(([k,pct,c])=><div key={k}><span>{tr(k)}</span><strong>{pct} {tr("prog.pctDays")}</strong><div className="progress" aria-hidden="true"><div style={{width:`${pct}%`,background:c}}/></div></div>)}</div>}
        {!history.daysLogged && <p className="form-help">{tr("prog.logHint")}</p>}
      </div>
    </section>}

    {tab === "sauvegarde" && <section className="grid">
      <div className="card span-12 premium-card"><div className="space"><h2>Macrolens Premium</h2><span className={`tag ${state.premium ? "" : "warn"}`}>{state.premium ? tr("acc.premiumActive") : tr("acc.freePlan")}</span></div><p className="muted">{tr("acc.premiumDesc")}</p><div className="row" style={{marginTop:8}}>{state.premium ? <button className="btn secondary" onClick={()=>setState(s=>({...s, premium:false}))}>{tr("acc.backToFree")}</button> : <button className="btn" onClick={()=>{setState(s=>({...s, premium:true})); showToast(tr("acc.premiumToast"));}}>{tr("acc.goPremium")}</button>}</div><p className="form-help">{tr("acc.premiumNote")}</p></div>
      <div className="card span-6"><h2>{tr("acc.cloudTitle")}</h2><p className="muted">{tr("acc.cloudDesc")}</p>{!supabase && <div className="notice">Supabase n'est pas encore configuré. Ajoute les variables <strong>NEXT_PUBLIC_SUPABASE_URL</strong> et <strong>NEXT_PUBLIC_SUPABASE_ANON_KEY</strong>.</div>}{session?.user ? <div className="cloud-box"><strong>{tr("acc.connected")}</strong><p className="muted">{session.user.email}</p><div className="cloud-status"><span>{autoSync ? tr("acc.autoSaveOn") : tr("acc.autoSaveOff")}</span><strong>{lastCloudSaveAt ? `${tr("acc.lastSave")}${new Date(lastCloudSaveAt).toLocaleString(lang==="es"?"es-ES":"fr-FR")}` : tr("acc.notSaved")}</strong></div><label className="toggle-line"><input type="checkbox" checked={autoSync} onChange={e=>setAutoSync(e.target.checked)} style={{width:"auto"}}/> {tr("acc.autoSaveToggle")}</label><div className="row"><button className="btn" onClick={saveCloud}>{tr("acc.saveNow")}</button><button className="btn secondary" onClick={loadCloud}>{tr("acc.loadCloud")}</button><button className="btn danger" onClick={signOut}>{tr("acc.signOut")}</button></div><button className="btn danger" style={{marginTop:10,width:"100%"}} onClick={deleteAccount}>{tr("acc.deleteAccount")}</button></div> : <div className="cloud-box"><label htmlFor="f-acc-email">{tr("acc.email")}</label><input id="f-acc-email" type="email" autoComplete="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="ton@email.com"/><label htmlFor="f-acc-password">{tr("acc.password")}</label><div className="pwd-field"><input id="f-acc-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder={tr("acc.passwordPlaceholder")}/><button type="button" className="pwd-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword ? tr("acc.hidePwd") : tr("acc.showPwd")} aria-pressed={showPassword}>{showPassword ? <EyeOff size={20} className="ic" aria-hidden="true" /> : <Eye size={20} className="ic" aria-hidden="true" />}</button></div><div className="row auth-actions"><button className="btn" onClick={signIn} disabled={!supabase || !authEmail || authPassword.length < 6}>{tr("acc.signIn")}</button><button className="btn secondary" onClick={signUp} disabled={!supabase || !authEmail || authPassword.length < 6}>{tr("acc.signUp")}</button></div></div>}{authMessage && <p className="notice">{authMessage}</p>}{syncStatus && <p className="notice">{syncStatus}</p>}</div>{session?.access_token && <OpenGymLink accessToken={session.access_token} tr={tr} locale={lang==="es"?"es-ES":"fr-FR"}/>}
      <div className="card span-6"><h2>{tr("acc.localTitle")}</h2><p className="muted">{tr("acc.localDesc")}</p><button className="btn" onClick={exportJson}>{tr("acc.exportJson")}</button><label htmlFor="f-acc-importBackup">{tr("acc.importBackup")}</label><input id="f-acc-importBackup" type="file" accept="application/json" onChange={e=>importJson(e.target.files?.[0] || null)}/></div>
      <div className="card span-12"><h2>{tr("acc.resetTitle")}</h2><div className="row"><button className="btn danger" onClick={()=>resetSection("logs", tr("nav.journal"))}>{tr("nav.journal")}</button><button className="btn danger" onClick={()=>resetSection("weights", tr("tab.poids"))}>{tr("tab.poids")}</button><button className="btn danger" onClick={()=>resetSection("pantry", tr("tab.placard"))}>{tr("tab.placard")}</button><button className="btn danger" onClick={()=>{if(confirm(`${tr("acc.resetAllConfirm")}${session?.user ? ` ${tr("acc.resetCloud")}` : ""}`)) setState({...emptyState, lang})}}>{tr("acc.all")}</button></div></div>
      <div className="span-12" style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:18,marginTop:6}}><a href="/confidentialite" className="info-link">{tr("acc.privacy")}</a><a href="/mentions-legales" className="info-link">{tr("acc.legal")}</a></div>
    </section>}

    {snapMounted && <SnapModal open={snapOpen} onClose={()=>setSnapOpen(false)} onConfirm={addScannedItems} onScanBarcode={()=>{ setSnapOpen(false); setBarcodeOpen(true); }} defaultMeal={selectedMeal} date={date} dailyLimit={state.premium ? 50 : 5} isPremium={!!state.premium} lang={lang} />}
    {barcodeMounted && <BarcodeScanModal open={barcodeOpen} onClose={()=>setBarcodeOpen(false)} onConfirm={addBarcodeFood} defaultMeal={selectedMeal} date={date} lang={lang} findLocal={(code)=>findFoodByBarcode(code, state.offFoods || [])} onCreateFood={(food)=>saveCustomFood(food, false)} />}
    {customFoodOpen && <CustomFoodModal open={customFoodOpen} onClose={()=>setCustomFoodOpen(false)} myFoods={myFoods} usedIds={usedFoodIds} initialName={customFoodSeed} lang={lang} onSave={(food, isNew)=>saveCustomFood(food, isNew)} onDelete={deleteCustomFood} />}
    {bfModalMounted && <BodyFatModal open={bfModalOpen} onClose={()=>setBfModalOpen(false)} onApply={(v)=>{ setBodyFat(String(v)); setBfModalOpen(false); }} defaultSex={activeProfile?.sex || "homme"} defaultHeight={activeProfile?.heightCm} lang={lang} />}
    {macroInfoMounted && <MacroInfoModal macro={macroInfo} onClose={()=>setMacroInfo(null)} lang={lang} />}
    {createRecipeMounted && <CreateRecipeModal open={createRecipeOpen} onClose={()=>setCreateRecipeOpen(false)} onSave={addCustomRecipe} lang={lang} />}
    <MicroDetailModal micro={microDetail} onClose={()=>setMicroDetail(null)} />
    <BmiInfoModal open={bmiInfoOpen} onClose={()=>setBmiInfoOpen(false)} />
    <MetabolismInfoModal open={metabInfoOpen} onClose={()=>setMetabInfoOpen(false)} sex={activeProfile?.sex || "homme"} />
    <CaloriesInfoModal open={kcalInfoOpen} onClose={()=>setKcalInfoOpen(false)} targetKcal={targets?.kcal || 0} manual={!!(activeProfile?.customKcal && activeProfile.customKcal > 0)} />
    <HydrationInfoModal open={hydrInfoOpen} onClose={()=>setHydrInfoOpen(false)} goal={waterGoal} />
    {toast && <div className="toast" role="status">{toast}</div>}

    </main>
    <nav className="bottom-nav" aria-label={tr("menu.title")}>
      <button type="button" data-tab="dashboard" className={`bn-item ${tab==="dashboard"?"active":""}`} aria-current={tab==="dashboard"?"page":undefined} onClick={()=>go("dashboard")}><span className="bn-ico"><House size={22} className="ic" aria-hidden="true" /></span>{tr("nav.home")}</button>
      <button type="button" className={`bn-item ${tab==="journal"?"active":""}`} aria-current={tab==="journal"?"page":undefined} onClick={()=>go("journal")}><span className="bn-ico"><NotebookPen size={22} className="ic" aria-hidden="true" /></span>{tr("nav.journal")}</button>
      <button type="button" className="bn-snap" onClick={()=>setSnapOpen(true)} aria-label={tr("dash.snap")}><Camera size={27} className="ic" aria-hidden="true" /></button>
      <button type="button" className={`bn-item ${tab==="catalogue"?"active":""}`} aria-current={tab==="catalogue"?"page":undefined} onClick={()=>go("catalogue")}><span className="bn-ico"><Apple size={22} className="ic" aria-hidden="true" /></span>{tr("nav.foods")}</button>
      <button type="button" className={`bn-item ${menuOpen || !["dashboard","journal","catalogue"].includes(tab)?"active":""}`} aria-expanded={menuOpen} onClick={()=>setMenuOpen(true)}><span className="bn-ico"><Menu size={22} className="ic" aria-hidden="true" /></span>{tr("nav.menu")}</button>
    </nav>

    {menuOpen && <div className="sheet-overlay" onClick={()=>setMenuOpen(false)} onKeyDown={e=>{if(e.key==="Escape") setMenuOpen(false);}}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={tr("menu.title")} onClick={e=>e.stopPropagation()}>
        <div className="sheet-head"><strong>{tr("menu.title")}</strong><button type="button" className="snap-close" autoFocus onClick={()=>setMenuOpen(false)} aria-label="Fermer"><X size={20} className="ic" aria-hidden="true" /></button></div>
        {NAV.map(g => <div className="sheet-group" key={g.title}><span className="sheet-group-title">{tr(g.title)}</span><div className="sheet-items">{g.items.filter(i => !i.tab || !["dashboard","journal","catalogue"].includes(i.tab)).map(i => i.tab
          ? <button type="button" key={i.label} data-tab={i.tab} className={`sheet-item ${tab===i.tab?"active":""}`} onClick={()=>go(i.tab)}><i.icon size={20} className="ic" aria-hidden="true" />{tr(i.label)}</button>
          : <Link key={i.label} href={i.href} className="sheet-item"><i.icon size={20} className="ic" aria-hidden="true" />{tr(i.label)}</Link>)}</div></div>)}
        <div className="sheet-group"><span className="sheet-group-title">{tr("menu.groupAppearance")} · {tr("common.language")}</span><div className="sheet-items"><button type="button" className="sheet-item" onClick={toggleTheme}><ThemeIcon size={20} className="ic" aria-hidden="true" />{themeLabel}</button>{LANGS.map(l=><button type="button" key={l.code} className={`sheet-item ${lang===l.code?"active":""}`} aria-pressed={lang===l.code} onClick={()=>setState(s=>({...s, lang: l.code}))}><Globe size={20} className="ic" aria-hidden="true" />{l.label}</button>)}</div></div>
      </div>
    </div>}
  </div>;
}
