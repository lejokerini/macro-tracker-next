"use client";

import { ArrowLeft, Check, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/app/prep/prep.module.css";
import { PREP_INFO, prepRecipes } from "@/data/prep-recipes";
import { AISLES, AISLE_ORDER, PACKS, SHOP_ITEMS } from "@/data/prep-shop";
import { STORAGE_KEY } from "@/lib/app-storage";
import { type DeviceSync, syncDevice } from "@/lib/device-sync";
import { ensureCiqualLoaded, findFood } from "@/lib/food-engine";
import { isoDay, weekDates } from "@/lib/journal";
import { sumIngredients } from "@/lib/nutrition";
import { eatenSlots, togglePrepMeal } from "@/lib/prep-journal";
import { recipeFood } from "@/lib/recipe-food";
import { createBrowserSupabaseClient } from "@/lib/supabase";
import {
  autoFill, dayOf, DAYS, DEFAULT_PREFS, euro, fitsPrefs, formatMinutes, formatQty, keepStatus, MEALS, mealFits, roundQty,
  SESSION_LABEL, SESSION_OF, sessionSummary, shoppingList, slotKey, weekStats,
  type DayKey, type MealKey, type PlanRecipe, type PortionNutrition, type PrepPrefs, type SessionKey, type SlotKey, type WeekPlan,
} from "@/lib/prep-week";

// Prep Semaine : recettes à préparer à l'avance sans four, planning en deux sessions de cuisine
// et liste de courses par rayon. Les macros viennent de la base d'aliments Macrolens. « Mangé »
// ajoute la portion prévue au journal ; avec un compte, le planning est aussi sauvegardé en ligne.

type View = "recettes" | "semaine" | "courses";
const VIEWS: View[] = ["recettes", "semaine", "courses"];
const CATS = { plat: "Plat", petitdej: "Petit-déjeuner", collation: "Collation" } as const;
const EQUIP = { plaque: "Plaque", airfryer: "Airfryer" } as const;
const TAG_PILLS = ["végétarien", "végan", "sans gluten"];

/** Semaine de Lilian du 21 au 28/11, chargée au premier lancement. */
const SAMPLE: WeekPlan = {"lun-matin":"prep_bol-avoine-pb","lun-midi":"prep_poulet-riz-brocoli","lun-collation":"prep_collation-fb-oeufs","lun-soir":"prep_pates-thon-tomate","mar-matin":"prep_bol-avoine-pb","mar-midi":"prep_poulet-riz-brocoli","mar-collation":"prep_collation-fb-oeufs","mar-soir":"prep_pates-thon-tomate","mer-matin":"prep_bol-avoine-pb","mer-midi":"prep_poulet-riz-brocoli","mer-collation":"prep_collation-fb-oeufs","mer-soir":"prep_pates-thon-tomate","jeu-matin":"prep_bol-avoine-pb","jeu-midi":"prep_poulet-riz-brocoli","jeu-collation":"prep_collation-fb-oeufs","jeu-soir":"prep_lentilles-poischiches","ven-matin":"prep_bol-avoine-pb","ven-midi":"prep_poulet-riz-brocoli","ven-collation":"prep_collation-fb-oeufs","ven-soir":"prep_lentilles-poischiches","sam-matin":"prep_bol-avoine-pb","sam-midi":"prep_poulet-riz-brocoli","sam-collation":"prep_collation-fb-oeufs","sam-soir":"prep_lentilles-poischiches","dim-matin":"prep_bol-avoine-pb","dim-midi":"prep_poulet-riz-brocoli","dim-collation":"prep_collation-fb-oeufs","dim-soir":"prep_lentilles-poischiches"};

const RECIPES: PlanRecipe[] = prepRecipes.map(r => {
  const info = PREP_INFO[r.id];
  return { id: r.id, title: r.title, category: info.category, equipment: info.equipment, servings: r.servings, totalMin: info.prepMin + info.cookMin, fridgeDays: info.fridgeDays, freezable: info.freezable, tags: r.tags, ingredients: info.ingredients };
});
const BY_ID = new Map(RECIPES.map(r => [r.id, r]));
const byId = (id: string) => BY_ID.get(id);
const shopInfo = (name: string) => { const s = SHOP_ITEMS[name] || [0, 0, 0]; return { pricePerKg: s[0], pieceGrams: s[1] }; };
const packOf = (name: string) => PACKS[name];
const fx = (f: number) => "×" + String(Math.round(f * 10) / 10).replace(".", ",");

const DAY_KEYS = DAYS.map(d => d[0]);

type FullNutrition = PortionNutrition & { carbs: number; fat: number };

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem("prep-" + key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown) { try { localStorage.setItem("prep-" + key, JSON.stringify(v)); } catch {} }
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export default function PrepApp() {
  const [view, setViewState] = useState<View>("recettes");
  const [ready, setReady] = useState(false);
  const [prefs, setPrefsState] = useState<PrepPrefs>(DEFAULT_PREFS);
  const [plan, setPlanState] = useState<WeekPlan>({});
  const [favs, setFavsState] = useState<Set<string>>(new Set());
  const [checked, setCheckedState] = useState<Set<string>>(new Set());
  const [toastMsg, setToastMsg] = useState("");
  const [dialog, setDialog] = useState<null | { kind: "recipe"; id: string; focusPlan?: boolean } | { kind: "picker"; slot: SlotKey } | { kind: "prefs" } | { kind: "copy"; text: string }>(null);
  const [today, setToday] = useState("");
  const [eaten, setEaten] = useState<Set<string>>(new Set());
  const [sync, setSync] = useState<DeviceSync | "">("");
  const [change, setChange] = useState(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const dates = useMemo(() => (today ? weekDates(new Date(`${today}T12:00:00`)) : []), [today]);

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), 2400);
  }, []);

  const readDevice = useCallback(() => {
    const day = isoDay(new Date());
    const stored = load<WeekPlan | null>("plan", null);
    setToday(day);
    setPrefsState({ ...DEFAULT_PREFS, ...load<Partial<PrepPrefs>>("prefs", {}) });
    if (stored) setPlanState(stored);
    setFavsState(new Set(load<string[]>("favs", [])));
    setCheckedState(new Set(load<string[]>("checked", [])));
    setEaten(eatenSlots(localStorage, weekDates(new Date(`${day}T12:00:00`)), Object.keys(stored ?? SAMPLE), DAY_KEYS));
    return stored !== null;
  }, []);

  useEffect(() => {
    if (!readDevice()) {
      setPlanState(SAMPLE);
      setTimeout(() => toast("Exemple de semaine chargé, modifie-le librement"), 500);
    }
    const h = location.hash.slice(1) as View;
    if (VIEWS.includes(h)) setViewState(h);
    ensureCiqualLoaded().then(() => setReady(true));
    // Retour sur la page, ou changement fait dans un autre onglet : on relit l'appareil, puis le cloud.
    const onVisible = () => { if (document.visibilityState === "visible") { readDevice(); setChange(n => n + 1); } };
    const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key?.startsWith("prep-")) readDevice(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("storage", onStorage); };
  }, [readDevice, toast]);

  // Sauvegarde en ligne : à l'ouverture, puis peu après chaque changement.
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const result = data.session ? await syncDevice(supabase, data.session.user.id, localStorage) : "";
        if (cancelled) return;
        setSync(result);
        if (result === "saved") readDevice();
      } catch { if (!cancelled) setSync("error"); }
    }, change ? 1200 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [supabase, change, readDevice]);
  const saveAndSync = (key: string, v: unknown) => { save(key, v); setChange(n => n + 1); };

  const go = (v: View) => { setViewState(v); history.replaceState(null, "", "#" + v); window.scrollTo(0, 0); };
  const setPrefs = (p: PrepPrefs) => { setPrefsState(p); saveAndSync("prefs", p); };
  const setPlan = (p: WeekPlan) => { setPlanState(p); setEaten(eatenSlots(localStorage, dates, Object.keys(p), DAY_KEYS)); saveAndSync("plan", p); };
  const toggleFav = (id: string) => { const n = new Set(favs); if (n.has(id)) n.delete(id); else n.add(id); setFavsState(n); saveAndSync("favs", [...n]); };
  const setChecked = (n: Set<string>) => { setCheckedState(n); saveAndSync("checked", [...n]); };

  // Valeurs par portion, calculées avec la base Ciqual une fois chargée.
  const nutrition = useMemo(() => {
    const m = new Map<string, FullNutrition>();
    if (!ready) return m;
    for (const r of prepRecipes) {
      const s = sumIngredients(r.ingredients);
      const cost = PREP_INFO[r.id].ingredients.reduce((a, i) => a + (i.grams / 1000) * shopInfo(i.name).pricePerKg, 0);
      const k = r.servings;
      m.set(r.id, { kcal: s.kcal / k, protein: s.protein / k, carbs: s.carbs / k, fat: s.fat / k, fiber: s.fiber / k, cost: cost / k });
    }
    return m;
  }, [ready]);
  const nutr = useCallback((id: string) => nutrition.get(id), [nutrition]);
  const stats = useMemo(() => weekStats(plan, nutr, prefs), [plan, nutr, prefs]);

  // Une portion à la taille prévue par le planning ; un second appui la retire du journal.
  function toggleEaten(slot: SlotKey) {
    const recipe = prepRecipes.find(r => r.id === plan[slot]);
    const food = recipe && recipeFood(recipe, findFood);
    if (!food) { toast("Impossible de calculer les calories de ce repas"); return; }
    const result = togglePrepMeal(localStorage, { day: dates[DAY_KEYS.indexOf(dayOf(slot))], slot, food, portions: stats.factor });
    if (result === "failed") { toast("Pas enregistré : le stockage de l'appareil est plein"); return; }
    setPlan(plan);
    toast(result === "added" ? `Ajouté au journal : ${Math.round((food.macros.kcal * food.servingGrams! * stats.factor) / 100)} kcal` : "Retiré du journal");
  }

  function runAutoFill() {
    const best = autoFill(RECIPES, prefs, favs, nutr);
    if (!best) { toast("Aucune recette ne correspond à tes préférences"); return; }
    setPlan(best);
    const w = weekStats(best, nutr, prefs);
    toast(w.cost <= prefs.budget ? `Semaine remplie : ${euro(w.cost)}, ${Math.round(w.kcal / 10) * 10} kcal et ${Math.round(w.protein)} g de protéines par jour` : `Meilleure semaine trouvée : ${euro(w.cost)}, au-dessus du budget`);
  }

  return (
    <div className={styles.root}>
      <header className={styles.top}>
        <div className={cx(styles.wrap, styles.topbar)}>
          <div className={styles.brand}>
            <Link href="/app" className={styles.back} aria-label="Retour à Macrolens"><ArrowLeft size={20} className="ic" aria-hidden="true" /></Link>
            <h1>Prep Semaine</h1><span>meal prep sans four, plaque et airfryer</span>
          </div>
          <nav className={styles.tabs} aria-label="Sections">
            {VIEWS.map(v => <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>{v === "recettes" ? "Recettes" : v === "semaine" ? "Ma semaine" : "Courses"}</button>)}
          </nav>
          <button className={styles.btn} type="button" onClick={() => setDialog({ kind: "prefs" })}>Préférences</button>
        </div>
      </header>
      <main className={cx(styles.wrap, styles.main)}>
        {view === "recettes" && <Recipes prefs={prefs} plan={plan} favs={favs} toggleFav={toggleFav} nutr={nutr} open={(id, focusPlan) => setDialog({ kind: "recipe", id, focusPlan })} openPrefs={() => setDialog({ kind: "prefs" })} />}
        {view === "semaine" && <Week plan={plan} prefs={prefs} stats={stats} nutr={nutr} dates={dates} today={today} eaten={eaten} onEaten={ready ? toggleEaten : undefined} sync={sync}
          onPick={slot => setDialog({ kind: "picker", slot })} onOpen={id => setDialog({ kind: "recipe", id })}
          onClear={slot => { const p = { ...plan }; delete p[slot]; setPlan(p); }}
          onSample={() => { setPlan({ ...SAMPLE }); toast("Semaine du 21 au 28/11 chargée"); }}
          onEmpty={() => { setPlan({}); toast("Semaine vidée"); }} onAuto={runAutoFill} />}
        {view === "courses" && <Shop plan={plan} prefs={prefs} factor={stats.factor} checked={checked} setChecked={setChecked} toast={toast} copyFallback={text => setDialog({ kind: "copy", text })} />}
      </main>

      {dialog && (
        <div className={styles.backdrop} onClick={e => { if (e.target === e.currentTarget) setDialog(null); }}>
          <div className={styles.dlg} role="dialog" aria-modal="true">
            {dialog.kind === "recipe" && <RecipeDialog id={dialog.id} focusPlan={dialog.focusPlan} prefs={prefs} plan={plan} nutr={nutr} close={() => setDialog(null)}
              save={(p, n) => { setPlan(p); setDialog(null); toast(n ? `Ajouté sur ${n} repas` : "Retiré de ta semaine"); }} />}
            {dialog.kind === "picker" && <Picker slot={dialog.slot} prefs={prefs} nutr={nutr} close={() => setDialog(null)}
              choose={id => { setPlan({ ...plan, [dialog.slot]: id }); setDialog(null); toast("Ajouté"); }} />}
            {dialog.kind === "prefs" && <PrefsDialog prefs={prefs} close={() => setDialog(null)} save={p => { setPrefs(p); setDialog(null); toast("Préférences enregistrées"); }} />}
            {dialog.kind === "copy" && <>
              <div className={styles.dlgHead}><h2>Copier la liste</h2><button className={styles.close} type="button" onClick={() => setDialog(null)} aria-label="Fermer">×</button></div>
              <textarea readOnly rows={14} defaultValue={dialog.text} onFocus={e => e.currentTarget.select()} style={{ width: "100%", font: "inherit", border: "1px solid var(--line)", borderRadius: 8, padding: 10, background: "var(--surface)", color: "var(--ink)" }} />
            </>}
          </div>
        </div>
      )}
      {toastMsg && <div className={styles.toast} role="status">{toastMsg}</div>}
    </div>
  );
}

/* ---------- Pastilles communes ---------- */
function NutrLine({ n }: { n?: FullNutrition }) {
  if (!n) return <div className={styles.nutr}><span>Calcul des valeurs…</span></div>;
  return (
    <div className={styles.nutr}>
      <span><b>{Math.round(n.kcal / 10) * 10}</b> kcal</span>
      <span><b>{Math.round(n.protein)} g</b> prot.</span>
      <span><b>{Math.round(n.carbs)} g</b> gluc.</span>
      <span><b>{Math.round(n.fat)} g</b> lip.</span>
      <span><b>{Math.round(n.fiber)} g</b> fibres</span>
      <span><b>{euro(n.cost)}</b> / portion</span>
    </div>
  );
}
function Badges({ r, n }: { r: PlanRecipe; n?: FullNutrition }) {
  const main = r.category === "plat";
  return (
    <div className={styles.meta}>
      <span className={styles.pill}>{formatMinutes(r.totalMin)}</span>
      {r.equipment.length ? r.equipment.map(e => <span key={e} className={styles.pill}>{EQUIP[e]}</span>) : <span className={styles.pill}>Sans cuisson</span>}
      <span className={cx(styles.pill, styles.acc)}>{r.fridgeDays} j au frigo</span>
      {r.freezable && <span className={styles.pill}>Se congèle</span>}
      {TAG_PILLS.filter(t => r.tags.includes(t) && !(t === "végétarien" && r.tags.includes("végan"))).map(t => <span key={t} className={styles.pill}>{t[0].toUpperCase() + t.slice(1)}</span>)}
      {n && n.protein >= (main ? 25 : 12) && <span className={cx(styles.pill, styles.acc)}>Riche en protéines</span>}
      {n && n.fiber >= (main ? 8 : 5) && <span className={cx(styles.pill, styles.acc)}>Riche en fibres</span>}
      {n && n.cost <= (main ? 1.6 : 0.8) && <span className={cx(styles.pill, styles.acc)}>Petit budget</span>}
    </div>
  );
}

/* ---------- Recettes ---------- */
function Recipes({ prefs, plan, favs, toggleFav, nutr, open, openPrefs }: { prefs: PrepPrefs; plan: WeekPlan; favs: Set<string>; toggleFav: (id: string) => void; nutr: (id: string) => FullNutrition | undefined; open: (id: string, focusPlan?: boolean) => void; openPrefs: () => void }) {
  const [cat, setCat] = useState<"tout" | "plat" | "petitdej" | "collation" | "fav">("tout");
  const [q, setQ] = useState("");
  const [tmax, setTmax] = useState(999);
  const [sort, setSort] = useState<"prot" | "fib" | "cost" | "time">("prot");
  const fitting = RECIPES.filter(r => fitsPrefs(r, prefs));
  const nq = q.trim().toLowerCase();
  const list = fitting.filter(r => (cat === "tout" || (cat === "fav" ? favs.has(r.id) : r.category === cat)) && r.totalMin <= tmax
    && (!nq || (r.title + " " + r.ingredients.map(i => i.name).join(" ")).toLowerCase().includes(nq)));
  const key = { prot: (r: PlanRecipe) => -(nutr(r.id)?.protein ?? 0), fib: (r: PlanRecipe) => -(nutr(r.id)?.fiber ?? 0), cost: (r: PlanRecipe) => nutr(r.id)?.cost ?? 0, time: (r: PlanRecipe) => r.totalMin }[sort];
  list.sort((a, b) => key(a) - key(b));
  const bits: string[] = [];
  if (prefs.regime !== "tout") bits.push(prefs.regime === "vege" ? "végétarien" : "végan");
  if (prefs.glutenFree) bits.push("sans gluten");
  if (prefs.maxMin < 999) bits.push("≤ " + prefs.maxMin + " min");
  if (prefs.kcal) bits.push(prefs.kcal + " kcal/jour");
  if (prefs.exclude.trim()) bits.push("sans : " + prefs.exclude);
  bits.push(prefs.equipment.length ? prefs.equipment.map(e => EQUIP[e]).join(" + ") + ", sans four" : "sans cuisson");
  bits.push("budget " + prefs.budget + " €/semaine");
  const used = (id: string) => Object.values(plan).filter(v => v === id).length;
  return (
    <section>
      <div className={styles.head}>
        <div><h2>Recettes à préparer à l&apos;avance</h2>
          <p className={styles.lede}>Chaque fiche indique combien de jours le plat tient au frigo et s&apos;il se congèle, pour savoir quoi cuisiner dimanche et quoi garder pour mercredi. Ces recettes sont aussi dans l&apos;onglet Recettes de Macrolens, pour les ajouter à ton journal.</p></div>
      </div>
      <div className={styles.note}>
        <span>{prefs.people} personne{prefs.people > 1 ? "s" : ""} par repas</span><span>·</span><span>Filtré selon tes préférences :</span>
        {bits.map(b => <span key={b} className={styles.pill}>{b}</span>)}
        <span>· {fitting.length} recettes sur {RECIPES.length}</span>
        <button className={cx(styles.btn, styles.small)} type="button" onClick={openPrefs}>Modifier</button>
      </div>
      <div className={styles.filters}>
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher une recette ou un ingrédient (poulet, lentilles…)" aria-label="Rechercher" />
        <div className={styles.seg} role="group" aria-label="Catégorie">
          {([["tout", "Tout"], ["plat", "Plats"], ["petitdej", "Petit-déj"], ["collation", "Collations"], ["fav", "Favoris"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}
        </div>
        <select value={tmax} onChange={e => setTmax(Number(e.target.value))} aria-label="Temps maximum">
          <option value={999}>Tous les temps</option><option value={30}>30 min max</option><option value={45}>45 min max</option><option value={60}>1 h max</option>
        </select>
        <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Trier">
          <option value="prot">Plus de protéines</option><option value="fib">Plus de fibres</option><option value="cost">Moins cher</option><option value="time">Plus rapide</option>
        </select>
      </div>
      {list.length ? <div className={styles.grid}>{list.map(r => (
        <article key={r.id} className={styles.card}>
          <div className={styles.cat}><span>{CATS[r.category]} · {r.servings} portions</span>
            <button className={styles.fav} type="button" aria-pressed={favs.has(r.id)} aria-label="Favori" onClick={() => toggleFav(r.id)}><Star size={20} className="ic" fill={favs.has(r.id) ? "currentColor" : "none"} aria-hidden="true" /></button></div>
          <h3>{r.title}</h3>
          <NutrLine n={nutr(r.id)} />
          <Badges r={r} n={nutr(r.id)} />
          {used(r.id) > 0 && <div className={cx(styles.pill, styles.acc)} style={{ alignSelf: "flex-start" }}>Prévu {used(r.id)} fois cette semaine</div>}
          <div className={styles.acts}>
            <button className={styles.btn} type="button" onClick={() => open(r.id)}>Voir la fiche</button>
            <button className={cx(styles.btn, styles.primary)} type="button" onClick={() => open(r.id, true)}>Planifier</button>
          </div>
        </article>
      ))}</div> : <div className={styles.empty}>Aucune recette ne correspond. Essaie un autre mot ou assouplis tes préférences.</div>}
    </section>
  );
}

/* ---------- Fiche recette ---------- */
function RecipeDialog({ id, focusPlan, prefs, plan, nutr, close, save }: { id: string; focusPlan?: boolean; prefs: PrepPrefs; plan: WeekPlan; nutr: (id: string) => FullNutrition | undefined; close: () => void; save: (p: WeekPlan, n: number) => void }) {
  const r = byId(id)!;
  const src = prepRecipes.find(x => x.id === id)!;
  const [portions, setPortions] = useState(Math.max(1, prefs.people * 3));
  const meals = MEALS.filter(([m]) => mealFits(r, m));
  const [slots, setSlots] = useState<Set<SlotKey>>(() => new Set((Object.entries(plan) as [SlotKey, string][]).filter(([, v]) => v === id).map(([k]) => k)));
  const planRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focusPlan) setTimeout(() => planRef.current?.scrollIntoView({ block: "nearest" }), 30); }, [focusPlan]);
  const f = portions / r.servings;
  const toggle = (s: SlotKey) => { const n = new Set(slots); if (n.has(s)) n.delete(s); else n.add(s); setSlots(n); };
  const quick = (ses: SessionKey) => {
    const meal: MealKey = r.category === "plat" ? "midi" : "matin";
    const n = new Set(slots);
    for (const [d] of DAYS) if (SESSION_OF[d][0] === ses && mealFits(r, meal)) n.add(slotKey(d, meal));
    setSlots(n);
  };
  function commit() {
    const p = { ...plan };
    for (const [d] of DAYS) for (const [m] of meals) { const s = slotKey(d, m); if (slots.has(s)) p[s] = id; else if (p[s] === id) delete p[s]; }
    save(p, slots.size);
  }
  return <>
    <div className={styles.dlgHead}><div><div className={styles.pill} style={{ marginBottom: 6 }}>{CATS[r.category]}</div><h2>{r.title}</h2></div><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
    <NutrLine n={nutr(id)} />
    <div className={styles.meta}><Badges r={r} n={nutr(id)} /><span className={styles.pill}>Prépa {PREP_INFO[id].prepMin} min · cuisson {formatMinutes(PREP_INFO[id].cookMin)}</span></div>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><span>Portions à préparer</span>
      <div className={styles.stepper}><button type="button" onClick={() => setPortions(Math.max(1, portions - 1))} aria-label="Moins">−</button><output>{portions} portion{portions > 1 ? "s" : ""}</output><button type="button" onClick={() => setPortions(portions + 1)} aria-label="Plus">+</button></div>
      <span className={styles.hint}>recette de base : {r.servings}</span></div>
    <div className={styles.cols}>
      <div><h3 className={styles.colTitle}>Ingrédients</h3><ul className={styles.ing}>{r.ingredients.map(i => <li key={i.name}><span className={styles.num}>{formatQty(roundQty(i.qty * f, i.unit), i.unit)}</span><span>{i.name}</span></li>)}</ul></div>
      <div><h3 className={styles.colTitle}>Étapes</h3><ol className={styles.steps}>{src.instructions.map((s, k) => <li key={k}>{s}</li>)}</ol></div>
    </div>
    <div className={styles.tip}><strong>Conservation :</strong> {r.fridgeDays} jours au réfrigérateur dans des boîtes hermétiques{r.freezable ? ", jusqu'à 3 mois au congélateur. Pour les jours au-delà, congèle des portions dès la préparation." : ". Ne se congèle pas bien, à prévoir en début de session."}</div>
    <div ref={planRef}>
      <h3 className={styles.colTitle}>Ajouter à ma semaine</h3>
      <div style={{ overflowX: "auto" }}><div className={styles.addgrid}>
        <span />{DAYS.map(([d, l]) => <span key={d} className={styles.h}>{l.slice(0, 3)}</span>)}
        {meals.map(([m, ml]) => [<span key={m}>{ml}</span>, ...DAYS.map(([d]) => { const s = slotKey(d, m); return <input key={s} type="checkbox" checked={slots.has(s)} onChange={() => toggle(s)} aria-label={`${d} ${ml}`} />; })])}
      </div></div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button className={cx(styles.btn, styles.small)} type="button" onClick={() => quick("dim")}>Lun → Mer</button>
        <button className={cx(styles.btn, styles.small)} type="button" onClick={() => quick("mer")}>Jeu → Dim</button>
        <button className={cx(styles.btn, styles.small, styles.primary)} type="button" onClick={commit} style={{ marginLeft: "auto" }}>Enregistrer dans ma semaine</button>
      </div>
    </div>
  </>;
}

/* ---------- Semaine ---------- */
const SYNC_NOTE: Record<DeviceSync | "", string> = {
  "": "Planning gardé sur cet appareil. Connecte-toi dans l'appli pour le retrouver partout.",
  saved: "Planning sauvegardé en ligne.",
  off: "Planning gardé sur cet appareil : la sauvegarde automatique est coupée.",
  "other-account": "Pas sauvegardé en ligne : les données de cet appareil viennent d'un autre compte.",
  error: "Pas encore sauvegardé en ligne. Nouvel essai au prochain changement.",
};

function Week({ plan, prefs, stats, nutr, dates, today, eaten, onEaten, sync, onPick, onOpen, onClear, onSample, onEmpty, onAuto }: { plan: WeekPlan; prefs: PrepPrefs; stats: ReturnType<typeof weekStats>; nutr: (id: string) => FullNutrition | undefined; dates: string[]; today: string; eaten: Set<string>; onEaten?: (s: SlotKey) => void; sync: DeviceSync | ""; onPick: (s: SlotKey) => void; onOpen: (id: string) => void; onClear: (s: SlotKey) => void; onSample: () => void; onEmpty: () => void; onAuto: () => void }) {
  const pct = Math.min(100, (stats.cost / prefs.budget) * 100), over = stats.cost > prefs.budget;
  const todayKey = DAY_KEYS[dates.indexOf(today)];
  const todayMeals = todayKey ? MEALS.map(([m, ml]) => ({ slot: slotKey(todayKey, m), label: ml, recipe: byId(plan[slotKey(todayKey, m)] ?? "") })).filter(x => x.recipe) : [];
  const eatenButton = (slot: SlotKey, title: string) => (
    <button className={cx(styles.eat, eaten.has(slot) && styles.eaten)} type="button" disabled={!onEaten} aria-pressed={eaten.has(slot)} aria-label={`Mangé : ${title}`} onClick={() => onEaten?.(slot)}>
      {eaten.has(slot) && <Check size={16} aria-hidden="true" />}Mangé
    </button>
  );
  return (
    <section>
      <div className={styles.head}>
        <div><h2>Ma semaine</h2><p className={styles.lede}>Deux sessions de cuisine : dimanche pour lundi à mercredi, mercredi soir pour jeudi à dimanche. Clique sur une case pour choisir un plat.</p><p className={styles.hint} style={{ margin: "4px 0 0" }} role="status">{SYNC_NOTE[sync]}</p></div>
        <button className={styles.btn} type="button" onClick={onSample}>Semaine du 21/11</button>
        <button className={styles.btn} type="button" onClick={onEmpty}>Vider</button>
        <button className={cx(styles.btn, styles.primary)} type="button" onClick={onAuto}>Remplir automatiquement</button>
      </div>
      {todayMeals.length > 0 && <div className={styles.today}>
        <h3>Aujourd&apos;hui</h3>
        <p className={styles.hint}>« Mangé » ajoute la portion prévue à ton journal.</p>
        {todayMeals.map(({ slot, label, recipe }) => { const n = nutr(recipe!.id); return (
          <div key={slot} className={styles.todayMeal}>
            <div><span className={styles.lbl}>{label}</span><strong>{recipe!.title}</strong>
              <span className={styles.hint}>{n ? `${Math.round(n.kcal * stats.factor)} kcal · ${Math.round(n.protein * stats.factor)} g de protéines` : "…"}</span></div>
            {eatenButton(slot, recipe!.title)}
          </div>
        ); })}
      </div>}
      <div className={styles.summary}>
        <div className={styles.stat}><span className={styles.lbl}>Courses estimées</span><span className={cx(styles.big, over && styles.bigWarn)}>{euro(stats.cost)}</span><span className={styles.hint}>sur {prefs.budget} € de budget</span><div className={styles.bar}><i style={{ width: pct + "%" }} className={over ? styles.over : undefined} /></div></div>
        <div className={styles.stat}><span className={styles.lbl}>Calories par jour</span><span className={styles.big}>{Math.round(stats.kcal / 10) * 10}</span><span className={styles.hint}>objectif {prefs.kcal || "non défini"}{prefs.kcal ? ` kcal · portions ${fx(stats.factor)}` : ""}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Protéines par jour</span><span className={styles.big}>{Math.round(stats.protein)} g</span><span className={styles.hint}>par personne · repère sportif : 1,6 à 2 g par kg de poids</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Fibres par jour</span><span className={styles.big}>{Math.round(stats.fiber)} g</span><span className={styles.hint}>repère conseillé : 30 g</span></div>
      </div>
      <div className={styles.weekwrap}>
        <table className={styles.week}>
          <thead><tr><th className={styles.rowh} />{DAYS.map(([d, l]) => <th key={d} className={d === "jeu" ? styles.sep : undefined}>{l}<small>{SESSION_OF[d][0] === "dim" ? "cuisiné dimanche" : "cuisiné mercredi"}</small></th>)}</tr></thead>
          <tbody>{MEALS.map(([m, ml]) => (
            <tr key={m}><th className={styles.rowh}>{ml}</th>{DAYS.map(([d]) => {
              const s = slotKey(d, m), id = plan[s], r = id ? byId(id) : undefined, age = SESSION_OF[d][1];
              const st = r ? keepStatus(r, age) : "ok";
              return <td key={d} className={d === "jeu" ? styles.sep : undefined}><div className={styles.slot}>{r ? <>
                <button className={styles.slotName} type="button" onClick={() => onOpen(r.id)}>{r.title}</button>
                <div className={styles.slotRow}>{st === "freeze" && <span className={styles.pill}>À congeler</span>}{st === "too-late" && <span className={cx(styles.pill, styles.warm)}>J+{age} : trop tard</span>}
                  {dates[DAY_KEYS.indexOf(d)] <= today && eatenButton(s, r.title)}
                  <button className={styles.x} type="button" onClick={() => onClear(s)} aria-label="Retirer">Retirer</button></div>
              </> : <button className={styles.addslot} type="button" onClick={() => onPick(s)}>+ Choisir</button>}</div></td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
      <div className={styles.sessions}>{(["dim", "mer"] as SessionKey[]).map(ses => {
        const { counts, warnings } = sessionSummary(plan, ses, byId);
        const ids = Object.keys(counts);
        const mins = ids.reduce((a, id) => a + byId(id)!.totalMin, 0);
        const port = ids.reduce((a, id) => a + counts[id] * prefs.people, 0);
        const eur = ids.reduce((a, id) => a + (nutr(id)?.cost ?? 0) * counts[id] * prefs.people * stats.factor, 0);
        const dayName = (d: DayKey) => DAYS.find(x => x[0] === d)![1].toLowerCase();
        return (
          <div key={ses} className={styles.session}><h3>{SESSION_LABEL[ses]}</h3>
            <div className={styles.sub}>{ses === "dim" ? "Couvre lundi, mardi, mercredi" : "Couvre jeudi, vendredi, samedi, dimanche"} · {ids.length} recette{ids.length > 1 ? "s" : ""}, {port} portion{port > 1 ? "s" : ""} taille {fx(stats.factor)} · {euro(eur)} · environ {formatMinutes(mins)} si tout est fait à la suite (moins en parallèle)</div>
            {ids.length ? <ul>{ids.map(id => <li key={id}><span>{byId(id)!.title}</span><span className={styles.num}>{counts[id] * prefs.people} × {Math.round(((nutr(id)?.kcal ?? 0) * stats.factor) / 10) * 10} kcal</span></li>)}</ul> : <p className={styles.hint}>Rien de prévu pour l&apos;instant.</p>}
            {warnings.length > 0 && <div className={styles.warnlist}>{warnings.map(w => { const r = byId(w.id)!; return <div key={w.id + w.day}>{w.status === "freeze" ? `${r.title} pour ${dayName(w.day)} : à J+${w.age}, congèle cette portion dès la préparation.` : `${r.title} pour ${dayName(w.day)} : tient ${r.fridgeDays} jours, choisis autre chose ce jour-là.`}</div>; })}</div>}
          </div>
        );
      })}</div>
    </section>
  );
}

function Picker({ slot, prefs, nutr, close, choose }: { slot: SlotKey; prefs: PrepPrefs; nutr: (id: string) => FullNutrition | undefined; close: () => void; choose: (id: string) => void }) {
  const [d, m] = slot.split("-") as [DayKey, MealKey];
  const [ses, age] = SESSION_OF[d];
  const list = RECIPES.filter(r => fitsPrefs(r, prefs) && mealFits(r, m))
    .sort((a, b) => Number(b.fridgeDays >= age) - Number(a.fridgeDays >= age) || Number(b.freezable) - Number(a.freezable));
  return <>
    <div className={styles.dlgHead}><h2>{DAYS.find(x => x[0] === d)![1]}, {MEALS.find(x => x[0] === m)![1].toLowerCase()}</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
    <p className={styles.hint} style={{ margin: 0 }}>Ce repas sera mangé {age} jour{age > 1 ? "s" : ""} après la session du {ses === "dim" ? "dimanche" : "mercredi"}. Les recettes qui tiennent au frigo sont en premier.</p>
    <div className={styles.picklist}>{list.map(r => { const n = nutr(r.id); return (
      <button key={r.id} className={styles.pick} type="button" onClick={() => choose(r.id)}>
        <span>{r.title}<br /><span className={styles.hint}>{n ? `${Math.round(n.kcal)} kcal · ${Math.round(n.protein)} g prot. · ${Math.round(n.fiber)} g fibres · ${euro(n.cost)}` : "…"}</span></span>
        {r.fridgeDays >= age ? <span className={cx(styles.pill, styles.acc)}>{r.fridgeDays} j</span> : r.freezable ? <span className={styles.pill}>À congeler</span> : <span className={cx(styles.pill, styles.warm)}>{r.fridgeDays} j seulement</span>}
      </button>
    ); })}</div>
  </>;
}

/* ---------- Courses ---------- */
function Shop({ plan, prefs, factor, checked, setChecked, toast, copyFallback }: { plan: WeekPlan; prefs: PrepPrefs; factor: number; checked: Set<string>; setChecked: (s: Set<string>) => void; toast: (m: string) => void; copyFallback: (t: string) => void }) {
  const [ses, setSes] = useState<SessionKey | "tout">("tout");
  const [hideDone, setHideDone] = useState(false);
  const list = shoppingList(plan, ses, prefs.people, factor, byId, shopInfo, packOf);
  const nR = Object.keys(list.portionsByRecipe).length;
  const nP = Math.round(Object.values(list.portionsByRecipe).reduce((a, b) => a + b, 0) / factor);
  const keys = AISLE_ORDER.filter(a => list.groups[a]);
  function copy() {
    const text = `Courses Leclerc Drive (≈ ${euro(list.ticket)}) · marques Repère ou Eco+ uniquement\n` + keys.map(a => `\n${AISLES[a]}\n` + list.groups[a]!.map(it => `- ${it.name} : ${it.pack.count} × ${it.pack.label}`).join("\n")).join("\n");
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast("Liste copiée"), () => copyFallback(text));
  }
  return (
    <section>
      <div className={styles.head}>
        <div><h2>Liste de courses</h2>
          <p className={styles.lede}>{nR ? `${nR} recette${nR > 1 ? "s" : ""}, ${nP} portions au total, quantités ajustées pour ${prefs.people} personne${prefs.people > 1 ? "s" : ""} et des portions ${fx(factor)} (objectif ${prefs.kcal} kcal). Ticket estimé en paquets entiers : environ ${euro(list.ticket)}${ses === "tout" ? ` pour un budget de ${prefs.budget} €` : ""}, plus ${euro(list.ticketPantry)} si ton placard est vide. Tu consommes en réalité pour ${euro(list.consumed)} : le reste des paquets sert la semaine suivante. Coche au fur et à mesure dans le magasin.` : "Ta semaine est vide. Ajoute des recettes dans « Ma semaine » pour générer la liste."}</p></div>
        <div className={styles.seg} role="group" aria-label="Session">
          {([["tout", "Toute la semaine"], ["dim", "Dimanche"], ["mer", "Mercredi"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={ses === k} onClick={() => setSes(k)}>{l}</button>)}
        </div>
        <button className={styles.btn} type="button" aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}>{hideDone ? "Afficher les articles cochés" : "Masquer les articles cochés"}</button>
        <button className={styles.btn} type="button" onClick={() => { setChecked(new Set()); toast("Liste remise à zéro"); }}>Tout décocher</button>
        <button className={cx(styles.btn, styles.primary)} type="button" onClick={copy}>Copier pour le Drive</button>
      </div>
      {keys.length ? <div className={cx(styles.shop, hideDone && styles.hideDone)}>{keys.map(a => (
        <div key={a} className={styles.aisle}><h3>{AISLES[a]}<span className={styles.num}>{list.groups[a]!.length}</span></h3>
          {list.groups[a]!.map(it => { const c = checked.has(it.name); return (
            <label key={it.name} className={c ? styles.done : undefined} title={"Pour : " + it.usedIn.join(", ")}>
              <input type="checkbox" checked={c} onChange={e => { const n = new Set(checked); if (e.target.checked) n.add(it.name); else n.delete(it.name); setChecked(n); }} />
              <span className={styles.it}>{it.name}<span className={styles.need}>besoin : {it.need}</span></span>
              <span className={cx(styles.num, styles.buy)}>{it.pack.count} × {it.pack.label}</span>
            </label>
          ); })}
        </div>
      ))}</div> : <div className={styles.empty}>Rien à acheter pour l&apos;instant.</div>}
    </section>
  );
}

/* ---------- Préférences ---------- */
function PrefsDialog({ prefs, close, save }: { prefs: PrepPrefs; close: () => void; save: (p: PrepPrefs) => void }) {
  const [p, setP] = useState(prefs);
  const toggleEq = (e: "plaque" | "airfryer", on: boolean) => setP({ ...p, equipment: on ? [...new Set([...p.equipment, e])] : p.equipment.filter(x => x !== e) });
  return <>
    <div className={styles.dlgHead}><h2>Mes préférences</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
    <form className={styles.form} onSubmit={e => { e.preventDefault(); save({ ...p, people: Math.min(8, Math.max(1, Math.round(p.people) || 1)), budget: Math.max(10, Math.round(p.budget) || 50), kcal: Math.max(0, Math.round(p.kcal) || 0) }); }}>
      <label>Personnes par repas<input type="number" min={1} max={8} value={p.people} onChange={e => setP({ ...p, people: Number(e.target.value) })} /><span className={styles.hint}>Les portions et la liste de courses s&apos;ajustent automatiquement.</span></label>
      <label>Régime<select value={p.regime} onChange={e => setP({ ...p, regime: e.target.value as PrepPrefs["regime"] })}><option value="tout">Je mange de tout</option><option value="vege">Végétarien</option><option value="vegan">Végan</option></select></label>
      <label className={styles.chk}><input type="checkbox" checked={p.glutenFree} onChange={e => setP({ ...p, glutenFree: e.target.checked })} /> Sans gluten uniquement</label>
      <label>Temps de préparation max par recette<select value={p.maxMin} onChange={e => setP({ ...p, maxMin: Number(e.target.value) })}><option value={999}>Peu importe</option><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>1 h</option></select></label>
      <label>Objectif calories par jour (kcal)<input type="number" min={0} max={6000} step={50} value={p.kcal} onChange={e => setP({ ...p, kcal: Number(e.target.value) })} /><span className={styles.hint}>Les portions du planning sont agrandies ou réduites pour l&apos;atteindre. 0 pour désactiver.</span></label>
      <label>Budget courses par semaine (€)<input type="number" min={10} max={300} value={p.budget} onChange={e => setP({ ...p, budget: Number(e.target.value) })} /></label>
      <fieldset className={styles.fieldset}><legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Mon équipement</legend>
        <label className={styles.chk}><input type="checkbox" checked={p.equipment.includes("plaque")} onChange={e => toggleEq("plaque", e.target.checked)} /> Plaque de cuisson</label>
        <label className={styles.chk}><input type="checkbox" checked={p.equipment.includes("airfryer")} onChange={e => toggleEq("airfryer", e.target.checked)} /> Airfryer</label>
        <span className={styles.hint}>Aucune recette n&apos;utilise de four.</span></fieldset>
      <label>Ingrédients à éviter<input type="text" value={p.exclude} onChange={e => setP({ ...p, exclude: e.target.value })} placeholder="ex. champignons, saumon, cacahuète" /><span className={styles.hint}>Séparés par des virgules. Les recettes qui en contiennent sont masquées.</span></label>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}><button className={styles.btn} type="button" onClick={close}>Annuler</button><button className={cx(styles.btn, styles.primary)} type="submit">Enregistrer</button></div>
    </form>
  </>;
}
