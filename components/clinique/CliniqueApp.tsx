"use client";

import { ArrowLeft, Check as CheckIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import styles from "@/app/clinique/clinique.module.css";
import { CLINIC_EXERCISES, CLINIC_SOURCES, EQUIPMENT, STATIONS, ZONES, type Evidence, type Levels, type Zone } from "@/data/clinique";
import { advance, buildCircuit, formatClock, nextEffort, type Segment } from "@/lib/circuit";
import { parseDecimal, scoreSppb } from "@/lib/sppb";
import { FLOWS, POSE_BY_ID, POSES, YOGA_RULES, YOGA_SOURCES, YOGA_ZONES, type Flow, type YogaZone } from "@/data/clinique-yoga";
import { buildFlow, flowAt, flowSeconds, stepStart } from "@/lib/yoga-flow";

// Coach Clinique : séance circuit, chrono, exercices sourcés, test SPPB et sécurité,
// pour les séances en clinique psychiatrique. Fonctionne hors ligne une fois ouvert.
// Les réglages restent sur le téléphone (clés « cc2. », les mêmes que l'ancienne appli) ;
// aucune donnée patient n'est enregistrée.

type View = "seance" | "chrono" | "exercices" | "yoga" | "tests" | "securite";
const VIEWS: View[] = ["seance", "chrono", "exercices", "yoga", "tests", "securite"];
type LevelPick = "all" | "0" | "1" | "2";

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem("cc2." + key); return v == null ? fallback : (JSON.parse(v) as T); } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem("cc2." + key, JSON.stringify(value)); } catch {}
}

/** État gardé sur le téléphone, lu après le premier rendu pour éviter un écart serveur/client. */
function useStored<T>(key: string, fallback: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => { setValue(load(key, fallback)); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = useCallback((v: T) => { setValue(v); save(key, v); }, [key]);
  return [value, set];
}

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

function Lv({ l }: { l: number }) {
  const label = ["● N1", "●● N2", "●●● N3"][l];
  return <span className={cx(styles.lv, [styles.l1, styles.l2, styles.l3][l])}>{label}</span>;
}
function Ev({ ev }: { ev: Evidence }) {
  if (ev === "v") return <span className={cx(styles.ev, styles.evv)}><CheckIcon size={14} className="ic" aria-hidden="true" /> Testé</span>;
  if (ev === "r") return <span className={cx(styles.ev, styles.evr)}>◆ Recommandé</span>;
  return <span className={cx(styles.ev, styles.evp)}>○ Préliminaire</span>;
}
function Versions({ levels, pick }: { levels: Levels; pick: LevelPick }) {
  const shown = pick === "all" ? [0, 1, 2] : [Number(pick)];
  return <div className={styles.lvl}>{shown.map(l => <FragmentPair key={l} a={<Lv l={l} />} b={<span>{levels[l]}</span>} />)}</div>;
}
function FragmentPair({ a, b }: { a: ReactNode; b: ReactNode }) { return <>{a}{b}</>; }

/** Tableau qui se lit en fiches sur téléphone (chaque cellule reprend le nom de sa colonne). */
function Stack({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className={styles.stack}>
      <thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-l={head[j]}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Seg<T extends string | number>({ options, value, onPick, disabled, label }: { options: [T, string][]; value: T | null; onPick: (v: T) => void; disabled?: boolean; label: string }) {
  return (
    <div className={styles.seg} role="group" aria-label={label}>
      {options.map(([v, l]) => <button type="button" key={String(v)} aria-pressed={v === value} disabled={disabled} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  );
}
const LEVEL_OPTS: [LevelPick, string][] = [["all", "Tous"], ["0", "N1"], ["1", "N2"], ["2", "N3"]];

export default function CliniqueApp() {
  const [view, setViewState] = useState<View>("seance");
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const fromHash = location.hash.slice(1) as View;
    const start = VIEWS.includes(fromHash) ? fromHash : load<View>("tab", "seance");
    setViewState(VIEWS.includes(start) ? start : "seance");
    const onHash = () => { const h = location.hash.slice(1) as View; if (VIEWS.includes(h)) setViewState(h); };
    const net = () => setOnline(navigator.onLine);
    net();
    addEventListener("hashchange", onHash); addEventListener("online", net); addEventListener("offline", net);
    return () => { removeEventListener("hashchange", onHash); removeEventListener("online", net); removeEventListener("offline", net); };
  }, []);

  const go = useCallback((v: View) => {
    setViewState(v); save("tab", v);
    history.replaceState(null, "", "#" + v);
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className={styles.root}>
      <header className={styles.top}>
        <Link href="/app" className={styles.back} aria-label="Retour à Macrolens"><ArrowLeft size={20} className="ic" aria-hidden="true" /></Link>
        <div className={styles.ti}><b>Coach Clinique</b><small>{online ? "Consignes sourcées · 3 niveaux" : "Hors connexion · tout fonctionne"}</small></div>
        <button type="button" className={styles.stopbtn} onClick={() => go("securite")}>Signes d&apos;arrêt</button>
      </header>
      <main className={styles.main}>
        {view === "seance" && <Seance go={go} />}
        {view === "chrono" && <Chrono />}
        {view === "exercices" && <Exercices />}
        {view === "yoga" && <Yoga />}
        {view === "tests" && <Tests />}
        {view === "securite" && <Securite />}
      </main>
      <nav className={styles.tabs} aria-label="Navigation">
        <TabBtn v="seance" cur={view} go={go} label="Séance"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 3h6v3H9zM8.5 11h7M8.5 15h5" /></TabBtn>
        <TabBtn v="chrono" cur={view} go={go} label="Chrono"><circle cx="12" cy="13.5" r="7.5" /><path d="M12 13.5V9.5M10 2.5h4M18.5 6.5l1.5-1.5" /></TabBtn>
        <TabBtn v="exercices" cur={view} go={go} label="Exercices"><path d="M2.5 10v4M6 7.5v9M18 7.5v9M21.5 10v4M6 12h12" /></TabBtn>
        <TabBtn v="yoga" cur={view} go={go} label="Yoga"><circle cx="12" cy="4.5" r="2" /><path d="M12 7.5v6M5 10.5l7 1.5 7-1.5M12 13.5l-4.5 6.5M12 13.5l4.5 6.5" /></TabBtn>
        <TabBtn v="tests" cur={view} go={go} label="Tests"><path d="M4 20h16M7 20v-7M12 20V6M17 20v-4" /></TabBtn>
        <TabBtn v="securite" cur={view} go={go} label="Sécurité"><path d="M12 3l7 3v5c0 5-3 8.2-7 10-4-1.8-7-5-7-10V6z" /><path d="M12 8.5v4.5M12 16.2v.3" /></TabBtn>
      </nav>
    </div>
  );
}

function TabBtn({ v, cur, go, label, children }: { v: View; cur: View; go: (v: View) => void; label: string; children: ReactNode }) {
  return <button type="button" className={styles.tab} aria-current={cur === v ? "page" : undefined} onClick={() => go(v)}><svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>{label}</button>;
}

/* ================= SÉANCE ================= */
function Seance({ go }: { go: (v: View) => void }) {
  const [mat, setMat] = useStored<boolean[]>("mat", []);
  const [stL, setStL] = useStored<LevelPick>("stL", "all");
  return (
    <section>
      <h1>Séance circuit · 45 min</h1>
      <p className={styles.lead}>Format testé en psychiatrie : 10 min d&apos;échauffement, un circuit où chaque atelier dure 1 min d&apos;effort puis 30 s de récupération, 5 min de retour au calme. Répétitions et charges adaptées à chacun.</p>
      <p className={styles.src}>Source : Firth et al. 2017, circuit en soins psychiatriques résidentiels (étude pilote).</p>
      <div className={styles.time}>
        <b>−5 → 0</b><div><strong>Accueil</strong><br /><span className={cx(styles.mut, styles.sm)}>Liste des patients autorisés, 3 questions, niveaux</span></div>
        <b>0 → 10</b><div><strong>Échauffement</strong><br /><span className={cx(styles.mut, styles.sm)}>Échauffement du programme Otago + montée progressive</span></div>
        <b>10 → 36</b><div><strong>Circuit</strong><br /><span className={cx(styles.mut, styles.sm)}>2 tours de 8 ateliers (1 min d&apos;effort, 30 s de récupération), 2 min de pause eau entre les tours</span></div>
        <b>36 → 41</b><div><strong>Retour au calme</strong><br /><span className={cx(styles.mut, styles.sm)}>Marche lente, étirements doux</span></div>
        <b>41 → 45</b><div><strong>Transmissions</strong><br /><span className={cx(styles.mut, styles.sm)}>Présents, incidents, observations à l&apos;infirmier</span></div>
      </div>
      <button type="button" className={cx(styles.btn, styles.em, styles.big, styles.wide)} onClick={() => go("chrono")}>Ouvrir le chrono du circuit</button>
      <p className={cx(styles.sm, styles.mut)}>Séance de 60 min : passe à 3 tours dans le chrono (le circuit de l&apos;étude durait 45 min).</p>

      <h2>Les 3 questions d&apos;accueil</h2>
      <ol><li>« Comment tu as dormi ? »</li><li>« Tu as des vertiges ou des douleurs aujourd&apos;hui ? »</li><li>« Ton traitement a changé ces derniers jours ? »</li></ol>
      <p>Une réponse inquiétante → niveau 1 pour la séance et un mot à l&apos;infirmier. <span className={styles.src}>Base : effets des traitements, onglet Sécurité.</span></p>

      <h2>Les niveaux viennent du test SPPB</h2>
      <Stack head={["Score SPPB", "Catégorie validée", "Dans le circuit"]} rows={[
        ["0 à 3", "Limitation sévère (Vivifrail A)", "Pas de circuit collectif : programme individuel avec l'équipe"],
        ["4 à 6", "Fragilité (Vivifrail B)", <Lv key="1" l={0} />],
        ["7 à 9", "Pré-fragilité (Vivifrail C)", <Lv key="2" l={1} />],
        ["10 à 12", "Robuste (Vivifrail D)", <span key="3"><Lv l={2} /> avec feu vert médical, sinon N2</span>],
      ]} />
      <p className={styles.sm}>Calcul du score dans l&apos;onglet Tests. Patient pas encore testé : N1. <span className={styles.src}>Sources : Guralnik 1994 ; classement Vivifrail ; HAS 2022 pour le feu vert.</span></p>

      <h2>Matériel</h2>
      <div>{EQUIPMENT.map((m, i) => (
        <label key={m} className={cx(styles.check, mat[i] && styles.done)}>
          <input type="checkbox" checked={!!mat[i]} onChange={e => { const n = [...mat]; n[i] = e.target.checked; setMat(n); }} /><span>{m}</span>
        </label>
      ))}</div>
      <p><button type="button" className={cx(styles.btn, styles.ghost)} onClick={() => setMat([])}>Tout décocher</button></p>

      <h2>Échauffement · 10 min</h2>
      <Stack head={["Durée", "Exercice", "Version assise"]} rows={[
        ["2 min", "Marche sur place", "Pieds qui marchent, assis"],
        ["1 min", "Rotations de tête lentes", "Identique"],
        ["1 min", "Rentrer le menton (rétraction du cou)", "Identique"],
        ["1 min", "Extension du dos debout, mains sur les hanches", "Assis au bord de la chaise"],
        ["1 min", "Rotations du tronc", "Identique"],
        ["1 min", "Mobilité des chevilles", "Identique"],
        ["3 min", "Montée progressive : marche rapide puis montées de genoux", "Marche assise plus rapide"],
      ]} />
      <p className={styles.src}>Les 6 premiers exercices sont l&apos;échauffement du programme Otago. Fin de l&apos;échauffement : le patient parle encore en phrases (test de la parole).</p>

      <h2>Les 8 ateliers</h2>
      <p className={styles.sm}>Chaque atelier : 1 min d&apos;effort, 30 s de récupération. Le niveau change la version et la charge, pas le temps.</p>
      <Seg label="Niveau affiché" options={LEVEL_OPTS} value={stL} onPick={setStL} />
      {STATIONS.map((s, i) => (
        <div key={s.name} className={styles.ex}>
          <h3>{i + 1}. {s.name}</h3><Ev ev={s.ev} />
          <Versions levels={s.levels} pick={stL} />
          <div className={styles.sm}><b>Consigne :</b> {s.cue}</div>
          <div className={styles.src}>Source : {s.source}</div>
        </div>
      ))}

      <h2>Intensité par niveau</h2>
      <Stack head={["Paramètre", "N1 ●", "N2 ●●", "N3 ●●●"]} rows={[
        ["Effort / récup", "60 s / 30 s, à son rythme", "60 s / 30 s", "60 s / 30 s"],
        ["Échelle OMNI (0-10)", "4 à 6", "6 à 7", "7 à 8"],
        ["Test de la parole", "Parle en phrases", "Phrases courtes", "Quelques mots"],
        ["Charge", "Poids du corps, appui", "Élastique moyen, haltères légers", "Haltères, élastique fort"],
      ]} />
      <p className={styles.src}>Sources : Firth 2017 (effort vigoureux, charges adaptées) ; échelle OMNI validée (Robertson 2003) ; test de la parole (Reed et Pipe 2014) ; ACSM 2019 (dernières répétitions à environ 8/10) ; départ bas chez les personnes fragiles (NSCA, Fragala 2019).</p>

      <h2>Retour au calme · 5 min</h2>
      <ol>
        <li><b>Marche lente, 2 min.</b></li>
        <li><b>Étirements doux, main sur une chaise, 3 min</b> : mollets, arrière des cuisses, poitrine contre un mur.</li>
      </ol>
      <p>Avant de partir, transmets à l&apos;infirmier les présents, les incidents et tout ce qui t&apos;a semblé inhabituel.</p>

      <h2>Variables à moduler</h2>
      <p>Une seule variable à la fois, sur un patient à la fois.</p>
      <Stack head={["Variable", "Pour faciliter", "Pour corser", "Source"]} rows={[
        ["Charge", "Plus légère", "+2 à 10 % si 1 à 2 répétitions de plus que l'objectif", "ACSM 2009"],
        ["Répétitions", "Moins, plus lentes", "Plus dans la minute", "ACSM 2009"],
        ["Récupération", "Plus longue", "Plus courte", "ACSM 2009"],
        ["Vitesse", "Lente et contrôlée", "Montée rapide, charge légère (N3)", "ACSM 2009, NSCA"],
        ["Volume", "2 tours", "3 tours", "ACSM 2009"],
        ["Appui", "Deux mains sur un support", "Une main, puis sans appui", "Otago"],
      ]} />
      <h3>Formats pour les prochaines séances</h3>
      <ul>
        <li><b>Carte à choisir</b> : à chaque atelier, le patient choisit entre deux versions. <span className={styles.src}>La motivation autonome réduit les abandons (Vancampfort 2021).</span></li>
        <li><b>Séance de 60 min</b> : 3 tours, comme le format de 45 min de circuit de l&apos;étude. <span className={styles.src}>Firth 2017.</span></li>
        <li><b>Circuit boxe sans contact</b> : possible, mais preuves seulement préliminaires. <span className={styles.src}>Bozdarov 2022.</span></li>
      </ul>
    </section>
  );
}

/* ================= CHRONO : 1 min d'effort, 30 s de récupération (Firth 2017) ================= */
type WakeLockLike = { release: () => Promise<void> };

function Chrono() {
  const [rounds, setRounds] = useStored<number>("R", 2);
  const [pause, setPause] = useStored<number>("P", 120);
  const [sound, setSound] = useStored<boolean>("snd", true);
  const segments = useMemo<Segment[]>(() => buildCircuit(rounds, STATIONS.length, pause), [rounds, pause]);

  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);

  // Horloge : temps accumulé + départ du morceau en cours (performance.now), pour rester juste en arrière-plan.
  const acc = useRef(0);
  const t0 = useRef(0);
  const idxRef = useRef(0);
  const cues = useRef(new Set<number>());
  const audio = useRef<AudioContext | null>(null);
  const lock = useRef<WakeLockLike | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const beep = useCallback((f: number, ms: number, v: number) => {
    const ctx = audio.current;
    if (!soundRef.current || !ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
    } catch {}
  }, []);
  const pattern = useCallback((n: number, f: number, ms: number, gap: number) => { for (let i = 0; i < n; i++) setTimeout(() => beep(f, ms, 0.35), i * gap); }, [beep]);
  const vib = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch {} };
  const cueStart = useCallback((i: number) => {
    const sg = segments[i]; if (!sg) return;
    if (sg.kind === "effort") { beep(1320, 450, 0.4); vib(300); } else { pattern(2, 520, 220, 300); vib([150, 100, 150]); }
  }, [segments, beep, pattern]);
  const wake = useCallback(async (on: boolean) => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockLike> } };
      if (on && nav.wakeLock && document.visibilityState === "visible") lock.current = await nav.wakeLock.request("screen");
      else if (!on && lock.current) { await lock.current.release(); lock.current = null; }
    } catch {}
  }, []);

  const reset = useCallback(() => {
    setRunning(false); setStarted(false); setIndex(0); setElapsed(0);
    idxRef.current = 0; acc.current = 0; cues.current.clear(); wake(false);
  }, [wake]);
  // Changer les réglages remet le chrono à zéro.
  useEffect(() => { reset(); }, [segments, reset]);

  const tick = useCallback(() => {
    const raw = (acc.current + performance.now() - t0.current) / 1000;
    const r = advance(segments, idxRef.current, raw);
    if (r.changed > 0) {
      idxRef.current = r.index; acc.current = r.elapsed * 1000; t0.current = performance.now(); cues.current.clear();
      if (r.index >= segments.length) {
        setRunning(false); setIndex(r.index); setElapsed(0); wake(false);
        pattern(3, 1320, 200, 250); vib([200, 100, 200, 100, 200]);
        return;
      }
      cueStart(r.index);
    }
    const rem = segments[r.index].duration - r.elapsed;
    for (const n of [3, 2, 1]) if (rem <= n && !cues.current.has(n)) { cues.current.add(n); beep(880, 90, 0.3); }
    setIndex(r.index); setElapsed(r.elapsed);
  }, [segments, cueStart, beep, pattern, wake]);

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(tick, 100);
    const onVis = () => { if (document.visibilityState === "visible") { wake(true); tick(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
  }, [running, tick, wake]);
  useEffect(() => () => { wake(false); }, [wake]);

  const done = index >= segments.length;
  const busy = running || (started && !done);

  function toggle() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = audio.current || new AC();
      audio.current.resume?.();
    } catch {}
    if (done) { reset(); return; }
    if (running) { acc.current += performance.now() - t0.current; setRunning(false); wake(false); return; }
    const first = !started;
    setStarted(true); setRunning(true); t0.current = performance.now(); wake(true);
    if (first && acc.current === 0) cueStart(idxRef.current);
  }
  function jump(d: number) {
    if (done && d > 0) return;
    const ni = Math.max(0, Math.min(segments.length - 1, (done ? segments.length : idxRef.current) + d));
    idxRef.current = ni; acc.current = 0; t0.current = performance.now(); cues.current.clear();
    setIndex(ni); setElapsed(0);
    if (running) cueStart(ni);
  }

  const sg = segments[index];
  const nx = nextEffort(segments, index);
  let bandClass = styles.clockband, metaText = "", nameText = "", nextText = "";
  let versionsOf: { station: number; label: string } | null = null;
  if (done) {
    bandClass = cx(styles.clockband, styles.fin);
    metaText = `Circuit terminé · ${rounds} tours`; nameText = "Retour au calme · 5 min"; nextText = "Marche lente, puis étirements doux";
  } else if (sg.kind === "effort") {
    metaText = `${started ? "Effort" : "Prêt"} · Atelier ${sg.station + 1} / ${STATIONS.length} · Tour ${sg.round} / ${rounds}`;
    nameText = STATIONS[sg.station].name;
    nextText = nx ? `Ensuite : récupération 30 s, puis ${STATIONS[nx.station].name}` : "Dernier atelier";
    versionsOf = { station: sg.station, label: "Pendant l'effort" };
  } else {
    bandClass = cx(styles.clockband, styles.rc);
    if (sg.kind === "rest") {
      metaText = "Récupération · changement d'atelier";
      nameText = nx ? `Vers ${nx.station + 1}. ${STATIONS[nx.station].name}` : "Fin";
      nextText = "Souffler, se placer, préparer le matériel";
    } else {
      metaText = `Fin du tour ${sg.round} / ${rounds}`; nameText = "Pause eau, assis"; nextText = `Ensuite : tour ${sg.round + 1}`;
    }
    if (nx) versionsOf = { station: nx.station, label: "Atelier suivant" };
  }
  const remaining = done ? 0 : sg.duration - elapsed;
  const pct = done ? 100 : Math.min(100, (elapsed / sg.duration) * 100);

  return (
    <section>
      <div className={bandClass}>
        <div className={styles.meta}>{metaText}</div>
        <div className={styles.nm}>{nameText}</div>
        <div className={styles.clock} aria-live="off">{formatClock(remaining)}</div>
        <div className={styles.prog}><i style={{ width: pct + "%" }} /></div>
        <div className={styles.next}>{nextText}</div>
      </div>
      {versionsOf && (() => { const row = STATIONS[versionsOf.station]; return (
        <div className={styles.ex}>
          <div className={cx(styles.sm, styles.mut)}>{versionsOf.label}</div>
          <h3>{versionsOf.station + 1}. {row.name}</h3>
          <Versions levels={row.levels} pick="all" />
          <div className={styles.sm}><b>Consigne :</b> {row.cue}</div>
        </div>
      ); })()}
      <div className={styles.ctrl}>
        <button type="button" className={cx(styles.btn, styles.ghost)} aria-label="Étape précédente" onClick={() => jump(-1)}>◀︎</button>
        <button type="button" className={cx(styles.btn, styles.em, styles.big)} onClick={toggle}>{done ? "Recommencer" : running ? "Pause" : started ? "Reprendre" : "Démarrer"}</button>
        <button type="button" className={cx(styles.btn, styles.ghost)} aria-label="Étape suivante" onClick={() => jump(1)}>▶︎</button>
      </div>
      <div className={cx(styles.row, styles.between)}>
        <button type="button" className={cx(styles.btn, styles.ghost)} onClick={reset}>Remettre à zéro</button>
        <button type="button" className={cx(styles.btn, styles.ghost)} aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? "Son activé" : "Son coupé"}</button>
      </div>
      <h3>Réglages</h3>
      <p className={cx(styles.sm, styles.mut)}>Modifiables quand le chrono est remis à zéro.</p>
      <label className={styles.f}>Nombre de tours</label>
      <Seg label="Nombre de tours" options={[[2, "2"], [3, "3"], [4, "4"]]} value={rounds} onPick={setRounds} disabled={busy} />
      <label className={styles.f}>Pause eau entre les tours</label>
      <Seg label="Pause entre les tours" options={[[0, "Aucune"], [60, "1 min"], [120, "2 min"]]} value={pause} onPick={setPause} disabled={busy} />
      <div className={cx(styles.card, styles.sm)}>
        <b>Les signaux sonores</b>
        <ul>
          <li>Bip long aigu : début de l&apos;effort (1 min).</li>
          <li>2 bips graves : récupération (30 s), on change d&apos;atelier.</li>
          <li>3 petits bips : compte à rebours avant chaque changement.</li>
        </ul>
        <p>Format 1 min / 30 s : Firth 2017. La pause eau entre les tours tient compte de la moins bonne tolérance à la chaleur sous certains traitements.</p>
        <p>Sur iPhone, si tu n&apos;entends rien, désactive le mode silencieux.</p>
      </div>
    </section>
  );
}

/* ================= EXERCICES ================= */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function Exercices() {
  const [zone, setZone] = useStored<"all" | Zone>("exZ", "all");
  const [lvl, setLvl] = useStored<LevelPick>("exL", "all");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const nq = norm(q.trim());
    return CLINIC_EXERCISES.filter(e => (zone === "all" || e.zone === zone) && (!nq || norm([e.name, ...e.levels, e.keyPoints, e.source].join(" ")).includes(nq)));
  }, [zone, q]);
  return (
    <section>
      <h1>Exercices</h1>
      <p className={styles.mut}>{list.length} exercice{list.length > 1 ? "s" : ""} · 3 niveaux chacun · source indiquée</p>
      <p className={styles.sm}><Ev ev="v" /> issu d&apos;un programme ou d&apos;un test évalué en essais (Otago, SPPB, aérobie) · <Ev ev="r" /> par la NSCA ou l&apos;ACSM, ou exercice d&apos;une étude en psychiatrie · <Ev ev="p" /> premières études seulement</p>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher : fente, talon, sac…" aria-label="Rechercher un exercice" />
      <div className={styles.scroll} role="group" aria-label="Zone">
        {([["all", "Tout"], ...Object.entries(ZONES)] as [string, string][]).map(([k, l]) => (
          <button type="button" key={k} className={styles.chip} aria-pressed={k === zone} onClick={() => setZone(k as "all" | Zone)}>{l}</button>
        ))}
      </div>
      <Seg label="Niveau affiché" options={LEVEL_OPTS} value={lvl} onPick={setLvl} />
      <div className={cx(styles.card, styles.sm)}><b>Douleur pendant l&apos;exercice</b> : jusqu&apos;à 5/10 accepté. Elle doit revenir à son niveau habituel le lendemain matin et ne pas augmenter d&apos;une semaine à l&apos;autre. Sinon, réduis amplitude ou charge. <span className={styles.src}>Modèle de suivi de la douleur testé en essai randomisé (Silbernagel 2007) ; exercices modérément douloureux non nuisibles (Smith 2017).</span></div>
      {list.length ? list.map(e => (
        <div key={e.zone + e.name} className={styles.ex}>
          <h3>{e.name}</h3><Ev ev={e.ev} /><span className={styles.tag}>{ZONES[e.zone]}</span>{e.floor && <span className={cx(styles.tag, styles.sol)}>Passage au sol</span>}
          <Versions levels={e.levels} pick={lvl} />
          <div className={styles.sm}><b>Points clés :</b> {e.keyPoints}</div>
          <div className={styles.src}>Source : {e.source}</div>
        </div>
      )) : <p className={styles.mut}>Aucun exercice ne correspond. Essaie un autre mot.</p>}
    </section>
  );
}

/* ================= YOGA ET ÉTIREMENTS ================= */
const YOGA_LEVELS: [LevelPick, string][] = [["0", "N1 chaise"], ["1", "N2 debout"], ["2", "N3 sol"]];
const YOGA_SCALE: [number, string][] = [[0.66, "Court"], [1, "Normal"], [1.5, "Long"]];
const minutes = (sec: number) => `${Math.max(1, Math.round(sec / 60))} min`;

function Yoga() {
  const [lvl, setLvl] = useStored<LevelPick>("yL", "0");
  const [scale, setScale] = useStored<number>("yS", 1);
  const [zone, setZone] = useStored<"all" | YogaZone>("yZ", "all");
  const [flow, setFlow] = useState<Flow | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const level = lvl === "all" ? 0 : Number(lvl);
  const poses = POSES.filter(p => zone === "all" || p.zone === zone);
  return (
    <section>
      <div ref={top} />
      <h1>Yoga et étirements</h1>
      <p className={styles.lead}>Postures douces en trois versions : sur chaise, debout avec appui, ou au sol. Des enchaînements prêts à lancer avec un minuteur qui guide le groupe.</p>
      <p className={styles.src}>Yoga en complément du soin : effets favorables sur l&apos;humeur et l&apos;anxiété (Cramer 2013, dépression) et en schizophrénie (Vancampfort 2012, Broderick 2015 Cochrane, preuves encore modestes).</p>

      {flow ? <YogaPlayer flow={flow} level={level} scale={scale} onClose={() => { setFlow(null); top.current?.scrollIntoView(); }} /> : <>
        <label className={styles.f}>Version proposée au groupe</label>
        <Seg label="Version" options={YOGA_LEVELS} value={lvl === "all" ? "0" : lvl} onPick={setLvl} />
        <label className={styles.f}>Durée de chaque posture</label>
        <Seg label="Durée" options={YOGA_SCALE} value={scale} onPick={setScale} />
        <h2>Enchaînements guidés</h2>
        {FLOWS.map(f => {
          const steps = buildFlow(f.poses.map(id => POSE_BY_ID[id]), scale);
          return (
            <div key={f.id} className={styles.ex}>
              <h3>{f.name}</h3>
              <span className={styles.tag}>{minutes(flowSeconds(steps))} · {f.poses.length} postures</span>
              <p className={styles.sm}>{f.when}</p>
              <p className={cx(styles.sm, styles.mut)}>{f.poses.map(id => POSE_BY_ID[id].name).join(" · ")}</p>
              <button type="button" className={cx(styles.btn, styles.em, styles.wide)} onClick={() => { setFlow(f); top.current?.scrollIntoView(); }}>Lancer le minuteur</button>
            </div>
          );
        })}
      </>}

      <h2>Les règles du yoga en clinique</h2>
      {YOGA_RULES.map(r => <div key={r.title} className={cx(styles.card, styles.sm)}><b>{r.title}</b><p>{r.text}</p></div>)}

      <h2>Toutes les postures</h2>
      <div className={styles.scroll} role="group" aria-label="Zone">
        {([["all", "Tout"], ...Object.entries(YOGA_ZONES)] as [string, string][]).map(([k, l]) => (
          <button type="button" key={k} className={styles.chip} aria-pressed={k === zone} onClick={() => setZone(k as "all" | YogaZone)}>{l}</button>
        ))}
      </div>
      {poses.map(p => (
        <div key={p.id} className={styles.ex}>
          <h3>{p.name}</h3><Ev ev={p.ev} /><span className={styles.tag}>{YOGA_ZONES[p.zone]} · {p.hold} s{p.sides ? " par côté" : ""}</span>
          <Versions levels={p.levels} pick="all" />
          <div className={styles.sm}><b>À dire :</b> « {p.say} »</div>
          {p.caution && <div className={cx(styles.sm, styles.caution)}><b>Attention :</b> {p.caution}</div>}
        </div>
      ))}

      <h2>Sources</h2>
      <ul className={styles.src}>{YOGA_SOURCES.map(x => <li key={x}>{x}</li>)}</ul>
    </section>
  );
}

function YogaPlayer({ flow, level, scale, onClose }: { flow: Flow; level: number; scale: number; onClose: () => void }) {
  const steps = useMemo(() => buildFlow(flow.poses.map(id => POSE_BY_ID[id]), scale), [flow, scale]);
  const total = flowSeconds(steps);
  const [t, setT] = useState(0);
  const [running, setRunning] = useState(false);
  const acc = useRef(0), t0 = useRef(0), last = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const lock = useRef<WakeLockLike | null>(null);

  const chime = useCallback(() => {
    const ctx = audio.current; if (!ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime;
      o.type = "sine"; o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.3, n + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, n + 1.2);
      o.connect(g).connect(ctx.destination); o.start(n); o.stop(n + 1.3);
    } catch {}
    try { navigator.vibrate?.(200); } catch {}
  }, []);
  const wake = useCallback(async (on: boolean) => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockLike> } };
      if (on && nav.wakeLock) lock.current = await nav.wakeLock.request("screen");
      else if (!on && lock.current) { await lock.current.release(); lock.current = null; }
    } catch {}
  }, []);

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      const now = (acc.current + performance.now() - t0.current) / 1000;
      const i = flowAt(steps, now).index;
      if (i !== last.current) { last.current = i; chime(); }
      if (now >= total) { setRunning(false); wake(false); setT(total); acc.current = total * 1000; return; }
      setT(now);
    }, 200);
    return () => clearInterval(iv);
  }, [running, steps, total, chime, wake]);
  useEffect(() => () => { wake(false); }, [wake]);

  function toggle() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = audio.current || new AC(); audio.current.resume?.();
    } catch {}
    if (t >= total) { acc.current = 0; last.current = 0; setT(0); return; }
    if (running) { acc.current += performance.now() - t0.current; setRunning(false); wake(false); return; }
    t0.current = performance.now(); setRunning(true); wake(true);
  }
  function jump(d: number) {
    const cur = flowAt(steps, t).index;
    const ni = Math.max(0, Math.min(steps.length - 1, cur + d));
    const nt = stepStart(steps, ni);
    acc.current = nt * 1000; t0.current = performance.now(); last.current = ni; setT(nt);
  }

  const pos = flowAt(steps, t);
  const step = steps[pos.index];
  const pose = step ? POSE_BY_ID[step.poseId] : null;
  const nextStep = steps[pos.index + 1];
  const next = nextStep ? POSE_BY_ID[nextStep.poseId] : null;
  return (
    <div>
      <div className={cx(styles.clockband, styles.yogaband, pos.done && styles.fin)}>
        <div className={styles.meta}>{flow.name} · {pos.done ? "terminé" : `posture ${pos.index + 1} / ${steps.length}`}</div>
        <div className={styles.nm}>{pose ? `${pose.name}${step.side ? ` · côté ${step.side}` : ""}` : "Séance terminée"}</div>
        <div className={styles.clock} aria-live="off">{formatClock(pos.done ? 0 : pos.remaining)}</div>
        <div className={styles.prog}><i style={{ width: `${Math.min(100, (t / total) * 100)}%` }} /></div>
        <div className={styles.next}>{pos.done ? "Prenez le temps de vous relever doucement." : next ? `Ensuite : ${next.name}${nextStep.side ? ` (${nextStep.side})` : ""}` : "Dernière posture"}</div>
      </div>
      {pose && <div className={styles.ex}>
        <div className={cx(styles.sm, styles.mut)}>Version {["N1 sur chaise", "N2 debout", "N3 au sol"][level]}</div>
        <h3>{pose.levels[level]}</h3>
        <p><b>À dire :</b> « {pose.say} »</p>
        {pose.caution && <div className={cx(styles.sm, styles.caution)}><b>Attention :</b> {pose.caution}</div>}
      </div>}
      <div className={styles.ctrl}>
        <button type="button" className={cx(styles.btn, styles.ghost)} aria-label="Posture précédente" onClick={() => jump(-1)}>◀︎</button>
        <button type="button" className={cx(styles.btn, styles.em, styles.big)} onClick={toggle}>{pos.done ? "Recommencer" : running ? "Pause" : t > 0 ? "Reprendre" : "Démarrer"}</button>
        <button type="button" className={cx(styles.btn, styles.ghost)} aria-label="Posture suivante" onClick={() => jump(1)}>▶︎</button>
      </div>
      <button type="button" className={cx(styles.btn, styles.ghost, styles.wide)} onClick={() => { wake(false); onClose(); }}>Fermer le minuteur</button>
      <p className={cx(styles.sm, styles.mut)}>Un son doux et une vibration marquent chaque changement de posture.</p>
    </div>
  );
}

/* ================= TEST SPPB (rien n'est enregistré) ================= */
function Check({ v, set, children }: { v: boolean; set: (b: boolean) => void; children: ReactNode }) {
  return <label className={styles.check}><input type="checkbox" checked={v} onChange={e => set(e.target.checked)} /><span>{children}</span></label>;
}

function Tests() {
  const [b1, setB1] = useState<boolean | null>(null);
  const [b2, setB2] = useState<boolean | null>(null);
  const [b3, setB3] = useState("");
  const [g1, setG1] = useState(""); const [g0, setG0] = useState(false);
  const [c1, setC1] = useState(""); const [c0, setC0] = useState(false);
  const [x1, setX1] = useState(false); const [x2, setX2] = useState(false); const [x3, setX3] = useState(false);
  const r = scoreSppb({
    feetTogether: b1, semiTandem: b2, tandemSeconds: parseDecimal(b3),
    gaitSeconds: parseDecimal(g1), gaitUnable: g0, chairSeconds: parseDecimal(c1), chairUnable: c0,
    fallRisk: x1, dayRestriction: x2, medicalClearance: x3,
  });
  const yn = (v: boolean | null) => (v === null ? null : v ? "1" : "0");
  const partial = !r.complete && (r.parts.balance !== null || r.parts.gait !== null || r.parts.chair !== null)
    ? ` Partiel : équilibre ${r.parts.balance ?? "?"} · marche ${r.parts.gait ?? "?"} · chaise ${r.parts.chair ?? "?"}` : "";
  function clear() { setB1(null); setB2(null); setB3(""); setG1(""); setG0(false); setC1(""); setC0(false); setX1(false); setX2(false); setX3(false); }
  return (
    <section>
      <h1>Test SPPB</h1>
      <p>Batterie validée en trois épreuves : équilibre, marche de 4 m, 5 levers de chaise. Score sur 12, environ 10 minutes. Rien n&apos;est enregistré.</p>
      <p className={styles.src}>Guralnik 1994 : lié à l&apos;incapacité et prédictif de la mortalité et de l&apos;entrée en institution. Barème du guide COSA.</p>

      <h2>1. Équilibre</h2>
      <div className={styles.yn}><span>Pieds joints, tenu 10 s ?</span><Seg label="Pieds joints" options={[["1", "Oui"], ["0", "Non"]]} value={yn(b1)} onPick={v => setB1(v === "1")} /></div>
      <div className={styles.yn}><span>Semi-tandem (talon contre le gros orteil), tenu 10 s ?</span><Seg label="Semi-tandem" options={[["1", "Oui"], ["0", "Non"]]} value={yn(b2)} onPick={v => setB2(v === "1")} /></div>
      <label className={styles.f} htmlFor="cc-b3">Tandem (talon-pointe) : secondes tenues, 10 max</label>
      <input type="number" id="cc-b3" inputMode="decimal" min={0} max={10} step={0.1} value={b3} onChange={e => setB3(e.target.value)} />
      <p className={cx(styles.sm, styles.mut)}>Si une position échoue, on ne fait pas la suivante (0 point).</p>

      <h2>2. Marche de 4 m</h2>
      <label className={styles.f} htmlFor="cc-g1">Meilleur de 2 essais, allure habituelle (secondes)</label>
      <input type="number" id="cc-g1" inputMode="decimal" min={0} max={120} step={0.01} value={g1} onChange={e => setG1(e.target.value)} />
      <Check v={g0} set={setG0}>Incapable de marcher 4 m</Check>

      <h2>3. Cinq levers de chaise</h2>
      <label className={styles.f} htmlFor="cc-c1">Temps pour 5 levers, bras croisés (secondes)</label>
      <input type="number" id="cc-c1" inputMode="decimal" min={0} max={120} step={0.01} value={c1} onChange={e => setC1(e.target.value)} />
      <Check v={c0} set={setC0}>Incapable, ou plus de 60 s</Check>

      <h2>Contexte</h2>
      <Check v={x1} set={setX1}>2 chutes ou plus dans l&apos;année, ou 1 chute ayant demandé des soins (critère Vivifrail)</Check>
      <Check v={x2} set={setX2}>Situation du jour qui impose le niveau 1 : traitement nouveau, vertiges, sevrage, mauvaise nuit</Check>
      <Check v={x3} set={setX3}>Feu vert médical pour le niveau 3</Check>

      <div className={styles.card}>
        <div className={cx(styles.mut, styles.sm)}>Score SPPB</div>
        <div className={styles.result}>{r.complete ? `${r.total} / 12` : "—"}</div>
        {r.complete && <div style={{ fontWeight: 700 }}>{r.category} → {r.level < 0 ? "pas de circuit collectif, programme individuel avec l'équipe" : <Lv l={r.level} />}</div>}
        <div className={styles.sm}>{r.complete ? r.notes.join(" ") : "Remplis les trois épreuves." + partial}</div>
      </div>
      <p><button type="button" className={cx(styles.btn, styles.ghost)} onClick={clear}>Effacer</button></p>

      <h2>Barème</h2>
      <Stack head={["Épreuve", "Points"]} rows={[
        ["Pieds joints 10 s", "1 point"],
        ["Semi-tandem 10 s", "1 point"],
        ["Tandem", "10 s : 2 · 3 à 9,99 s : 1 · moins de 3 s : 0"],
        ["Marche 4 m", "< 4,82 s : 4 · 4,82-6,20 : 3 · 6,21-8,70 : 2 · > 8,70 : 1 · incapable : 0"],
        ["5 levers de chaise", "≤ 11,19 s : 4 · 11,20-13,69 : 3 · 13,70-16,69 : 2 · ≥ 16,70 : 1 · incapable ou > 60 s : 0"],
      ]} />
      <p className={styles.sm}><b>Limite :</b> le SPPB a été validé chez les personnes âgées. Chez l&apos;adulte jeune, la plupart obtiennent 12 : l&apos;intensité se règle alors avec l&apos;échelle OMNI et le test de la parole.</p>

      <h2>Tests de suivi</h2>
      <p>Pour montrer les progrès, tous validés et fiables :</p>
      <ul>
        <li><b>Lever de chaise en 30 s</b> : nombre de levers, bras croisés. Mesure fiable et valide de la force des jambes (Jones 1999).</li>
        <li><b>Timed Up and Go</b> : se lever, marcher 3 m, demi-tour, se rasseoir. Fiable, lié à l&apos;équilibre et à l&apos;autonomie (Podsiadlo 1991). Fiable aussi dans la schizophrénie (Lin 2024). À ne pas utiliser seul pour prédire les chutes (Barry 2014).</li>
        <li><b>Appui sur une jambe</b> : jusqu&apos;à 30 s, normes par âge (Springer 2007).</li>
      </ul>
    </section>
  );
}

/* ================= SÉCURITÉ ================= */
function Securite() {
  return (
    <section>
      <div className={styles.stop}>
        <h2>Arrêt immédiat de l&apos;exercice</h2>
        <p>Douleur ou oppression dans la poitrine, essoufflement anormal, palpitations, vertige, pâleur, sueurs froides, confusion, douleur articulaire aiguë ou chute.</p>
        <p><b>Fais asseoir ou allonger le patient, reste avec lui et fais prévenir l&apos;infirmier.</b> Tout propos inquiétant (idées noires, envie de se faire du mal) se signale tout de suite à l&apos;infirmier.</p>
      </div>

      <h2>Ton rôle</h2>
      <ul>
        <li>Tu conçois, animes et adaptes les exercices. Tu ne poses pas de diagnostic et ne touches jamais au traitement.</li>
        <li>Avant chaque séance : liste des patients autorisés et restrictions auprès de l&apos;équipe.</li>
        <li>La HAS recommande une évaluation médicale minimale avant une activité au moins modérée, et une consultation dédiée avant une intensité élevée : niveau 3 = feu vert médical.</li>
      </ul>

      <h2>Demander l&apos;avis de l&apos;équipe d&apos;abord</h2>
      <ul>
        <li>Traitement nouveau ou dose augmentée : niveau 1 à la première séance.</li>
        <li>Sevrage en cours (alcool, benzodiazépines) : seulement avec feu vert, intensité légère.</li>
        <li>Douleur thoracique, malaise ou chute récents, maladie cardiaque connue, diabète déséquilibré.</li>
      </ul>

      <h2>Effets des traitements</h2>
      <Stack head={["Ce que tu observes", "Souvent en cause", "Ce que tu adaptes"]} rows={[
        ["Vertige en se levant, voile noir", "Antipsychotiques (clozapine, quétiapine, rispéridone)", "Se relever lentement, chaise à portée de main"],
        ["Somnolence, réflexes ralentis", "Antipsychotiques, benzodiazépines, hypnotiques", "Consignes courtes, pas de charge au-dessus de la tête"],
        ["Tremblements, raideur, petits pas", "Antipsychotiques", "Équilibre surveillé, mouvements simples"],
        ["Mauvaise tolérance à la chaleur", "Antipsychotiques, anticholinergiques", "Salle aérée, eau, pauses"],
        ["Sensibilité à la déshydratation", "Lithium", "Boire ; vomissements, tremblements marqués ou confusion → infirmier"],
      ]} />
      <p className={styles.src}>Gugger 2011 ; Eur Geriatr Med 2023 ; Am J Psychiatry 2000 ; Cleveland Clinic.</p>

      <h2>Mesurer l&apos;intensité</h2>
      <ul>
        <li><b>Échelle OMNI (0 à 10)</b>, validée pour la musculation : 0 extrêmement facile, 2 facile, 4 plutôt facile, 6 plutôt difficile, 8 difficile, 10 extrêmement difficile. Elle donne les mêmes résultats que l&apos;échelle de Borg. <span className={styles.src}>Robertson 2003 ; Lagally 2006.</span></li>
        <li><b>Test de la parole</b> pour le cardio : parler confortablement = sous le seuil ventilatoire, intensité modérée. <span className={styles.src}>Reed et Pipe 2014 ; revue systématique 2022.</span></li>
        <li><b>Répétitions en réserve</b> : « Combien tu aurais pu en faire encore ? ». Validé chez des pratiquants de musculation, peu étudié chez les patients. <span className={styles.src}>Zourdos 2016.</span></li>
      </ul>

      <h2>Doser et progresser</h2>
      <Stack head={["Paramètre", "Débutant ou fragile", "Intermédiaire et avancé"]} rows={[
        ["Séries", "1 au début, puis 2 à 3", "2 à 3"],
        ["Répétitions", "10 à 15", "6 à 12"],
        ["Charge de départ", "20 à 30 % du maximum chez les fragiles", "50 à 70 % du maximum"],
        ["Repos", "Environ 2 min", "1 à 2 min"],
        ["Fréquence", "2 à 3 fois par semaine", "2 à 3 fois par semaine"],
      ]} />
      <p><b>Progression</b> : +2 à 10 % de charge quand le patient fait 1 à 2 répétitions de plus que l&apos;objectif. Aller à l&apos;échec n&apos;apporte rien de plus. <span className={styles.src}>NSCA, Fragala 2019 ; ACSM 2009.</span></p>

      <h2>Posture d&apos;animation</h2>
      <ul>
        <li>Propose au lieu d&apos;imposer : laisse choisir entre deux variantes. Supervision par un spécialiste de l&apos;exercice et motivation autonome réduisent les abandons. <span className={styles.src}>Vancampfort 2021.</span></li>
        <li>Effet plus fort en groupe et avec une consigne claire. <span className={styles.src}>Noetel 2024.</span></li>
        <li>Aucun commentaire sur le poids, la silhouette ou l&apos;alimentation. Accord demandé avant toute correction manuelle.</li>
      </ul>

      <h2>Boxe sans contact <Ev ev="p" /></h2>
      <p className={styles.sm}>Une revue de 16 documents et une étude pilote seulement (Bozdarov 2022 ; MBBT 2025). À proposer en complément, pas comme base du programme.</p>
      <ul>
        <li>Aucun contact entre patients. Cibles : sac ou paos tenus par toi seul.</li>
        <li>Gants ou bandes, 2 m entre deux patients. Technique et rythme avant la puissance.</li>
        <li>Patient qui s&apos;énerve : pause, respiration lente, autre atelier, transmission à l&apos;équipe.</li>
      </ul>

      <h2>Niveau de preuve de l&apos;appli</h2>
      <Stack head={["Élément", "Source", "Niveau"]} rows={[
        ["Bienfaits de la musculation et de l'exercice", "Gordon 2018, Noetel 2024, EPA 2018", "Méta-analyses"],
        ["Format du circuit 1 min / 30 s", "Firth 2017, en psychiatrie", "Étude pilote"],
        ["Niveaux par le SPPB", "Guralnik 1994, Vivifrail", "Test validé, programme testé en essai"],
        ["Exercices d'équilibre et de jambes", "Programme Otago", "Méta-analyse (moins de chutes et de décès)"],
        ["Exercices du haut du corps et du tronc", "NSCA, ACSM, Cochrane lombalgie", "Recommandations d'experts"],
        ["Intensité et progression", "OMNI, test de la parole, ACSM 2009", "Outils validés, recommandation"],
        ["Douleur pendant l'effort", "Silbernagel 2007, Smith 2017", "Essai randomisé, méta-analyse"],
        ["Boxe sans contact", "Bozdarov 2022", "Préliminaire"],
      ]} />

      <details className={styles.refs}>
        <summary>Toutes les sources ({CLINIC_SOURCES.length})</summary>
        <ol>{CLINIC_SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}</ol>
        <p className={cx(styles.sm, styles.mut)}>Les liens demandent une connexion. Tout le reste de l&apos;appli marche hors ligne.</p>
      </details>
      <p className={cx(styles.sm, styles.mut)}>Outil d&apos;aide pour l&apos;éducateur sportif. Il ne remplace pas l&apos;avis de l&apos;équipe médicale.</p>
    </section>
  );
}
