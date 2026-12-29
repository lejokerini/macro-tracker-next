"use client";

import { ArrowLeft, Trophy } from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "@/app/muscu/muscu.module.css";
import BodyMap, { type Level } from "@/components/muscu/BodyMap";
import { ExerciseBrief, ExercisePlacement, ExerciseViews, hasFigure } from "@/components/muscu/ExerciseFigure";
import { updateMuscu } from "@/lib/cloud-sync";
import { createBrowserSupabaseClient } from "@/lib/supabase";
import { cyclePosition, cycleText, nextInProgram, planWorkout, plannedItem, programWeekCount } from "@/lib/muscu-progress";
import { EMPTY_MUSCU, hasMuscu, mergeMuscu, readLocalMuscu, sameMuscu, writeLocalMuscu, type MuscuData } from "@/lib/muscu-sync";
import {
  BUILTIN_PROGRAMS, BUILTIN_TEMPLATES, EQUIPMENTS, EXERCISES, INCREMENT, KIT_GROUP, KIT_NOTE, MUSCLE_ORDER, MUSCLE_ROLE, MUSCLES,
  type Equipment, type Exercise, type LoadKind, type Muscle, type Program, type Template,
} from "@/data/exercises";
import {
  bestOf, checkSet, e1rm, exerciseSeries, formatDuration, formatKg, formatTonnage, inWeek, lastSets, newRecords, parseNum,
  setsPerMuscle, startWorkout, templateFromWorkout, timerPhase, weeklyTotals, workSets, workoutSummary,
  type NewRecord, type SetEntry, type Timer, type Workout, type WorkoutItem,
} from "@/lib/workout";

// Musculation : séance en cours (séries, charges, minuteur de repos), bibliothèque d'exercices
// et historique avec records. Tout reste sur le téléphone ; une sauvegarde JSON permet de
// changer d'appareil.

type View = "seance" | "exercices" | "historique";
const VIEWS: View[] = ["seance", "exercices", "historique"];
const VIEW_LABEL: Record<View, string> = { seance: "Séance", exercices: "Exercices", historique: "Historique" };
const RESTS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];

type Dialog =
  | { kind: "exercise"; id: string }
  | { kind: "picker"; replace?: number }
  | { kind: "create"; name: string; replace?: number }
  | { kind: "finished"; workout: Workout; records: NewRecord[] }
  | { kind: "workout"; id: string }
  | { kind: "backup" };

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem("muscu-" + key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown) {
  try { if (v === null) localStorage.removeItem("muscu-" + key); else localStorage.setItem("muscu-" + key, JSON.stringify(v)); } catch {}
}
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const dateFr = (ts: number, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => new Date(ts).toLocaleDateString("fr-FR", opts);
const unitOf = (k: LoadKind) => (k === "temps" ? "s" : "reps");
const muscleList = (m: Muscle[]) => m.map(x => MUSCLES[x]).join(", ");

function describeSets(sets: SetEntry[], kind: LoadKind): string {
  if (!sets.length) return "";
  const parts: string[] = [];
  for (const s of sets) {
    const load = kind === "temps" ? `${s.reps} s` : s.kg > 0 ? `${s.reps} × ${formatKg(s.kg)} kg` : `${s.reps} reps`;
    const last = parts[parts.length - 1];
    const m = last?.match(/^(\d+) séries? de (.+)$/);
    if (m && m[2] === load) parts[parts.length - 1] = `${Number(m[1]) + 1} séries de ${load}`;
    else if (last === load) parts[parts.length - 1] = `2 séries de ${load}`;
    else parts.push(load);
  }
  return parts.join(", ");
}

// Un seul contexte audio, réveillé à chaque appui : l'iPhone bloque le son lancé sans geste.
let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio ??= new AC();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch {}
}
function beep() {
  try {
    unlockAudio();
    const ctx = audio!;
    [0, 0.25, 0.5].forEach(t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch {}
  try { navigator.vibrate?.([200, 100, 200]); } catch {}
}

export default function MuscuApp() {
  const [view, setViewState] = useState<View>("seance");
  const [active, setActiveState] = useState<Workout | null>(null);
  const [data, setDataState] = useState<MuscuData>(EMPTY_MUSCU);
  const { history, templates: mine, custom } = data;
  const [cloud, setCloud] = useState<"off" | "syncing" | "ok" | "error">("off");
  const [rest, setRestState] = useState<Timer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phase = useRef("");

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), 2600);
  }, []);

  useEffect(() => {
    setDataState(readLocalMuscu(localStorage));
    setActiveState(load<Workout | null>("active", null));
    const r = load<Timer | null>("rest", null);
    if (r && r.endAt > Date.now()) setRestState(r);
    const h = location.hash.slice(1) as View;
    if (VIEWS.includes(h)) setViewState(h);
  }, []);

  // Une horloge par seconde suffit pour le chrono de séance et le repos.
  useEffect(() => {
    if (!active && !rest) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active, rest]);

  // Écran allumé pendant une séance, quand le navigateur le permet.
  useEffect(() => {
    if (!active) return;
    let lock: { release: () => Promise<void> } | null = null;
    const ask = () => { (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then(l => { lock = l; }).catch(() => {}); };
    ask();
    const onVis = () => { if (document.visibilityState === "visible") ask(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release().catch(() => {}); };
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sauvegarde en ligne : même compte que Macrolens, champ « muscu » de la sauvegarde.
  const dirty = useRef(false);
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: d }) => setUserId(d.session?.user.id ?? null));
    const { data: l } = supabase.auth.onAuthStateChange((_e, sess) => setUserId(sess?.user.id ?? null));
    return () => l.subscription.unsubscribe();
  }, [supabase]);
  const sync = useCallback(async (local: MuscuData) => {
    if (!supabase || !userId) return;
    setCloud("syncing");
    try {
      const error = await updateMuscu(supabase, userId, remote => {
        const merged = mergeMuscu(local, remote);
        if (!sameMuscu(merged, local)) { setDataState(merged); writeLocalMuscu(localStorage, merged); }
        return (!remote || !sameMuscu(merged, mergeMuscu(remote, null))) && hasMuscu(merged) ? merged : null;
      });
      if (error) throw new Error(error);
      setCloud("ok");
    } catch { setCloud("error"); }
  }, [supabase, userId]);
  useEffect(() => { if (userId) sync(readLocalMuscu(localStorage)); }, [userId, sync]);
  useEffect(() => {
    if (!dirty.current || !userId) return;
    const t = setTimeout(() => { dirty.current = false; sync(data); }, 1500);
    return () => clearTimeout(t);
  }, [data, userId, sync]);

  const allExercises = useMemo(() => [...EXERCISES, ...custom], [custom]);
  const exMap = useMemo(() => new Map(allExercises.map(e => [e.id, e])), [allExercises]);
  const byId = useCallback((id: string) => exMap.get(id), [exMap]);

  const go = (v: View) => { setViewState(v); window.history.replaceState(null, "", "#" + v); window.scrollTo(0, 0); };
  const setData = (d: MuscuData) => { setDataState(d); writeLocalMuscu(localStorage, d); dirty.current = true; };
  const openExercise = useCallback((id: string) => setDialog({ kind: "exercise", id }), []);
  const setHistory = (h: Workout[]) => setData({ ...data, history: h });
  const setMine = (t: Template[]) => setData({ ...data, templates: t });
  const setCustom = (c: Exercise[]) => setData({ ...data, custom: c });
  const remove = (key: "history" | "templates" | "custom", id: string) =>
    setData({ ...data, [key]: (data[key] as { id: string }[]).filter(x => x.id !== id), deleted: [...data.deleted, id] });
  const setProgram = (id: string) => setData({ ...data, program: id, programAt: Date.now() });
  const setActive = (w: Workout | null) => { setActiveState(w); save("active", w); };
  const inc = useCallback((ex: Exercise) => INCREMENT[ex.equipment], []);
  const program = BUILTIN_PROGRAMS.find(p => p.id === data.program) ?? null;
  const setRest = (r: Timer | null) => { phase.current = ""; setRestState(r); save("rest", r); };

  /** Lance le chrono d'une série en secondes, les deux côtés à la suite si l'exercice se fait un côté après l'autre. */
  const startWork = (i: number, k: number, lead = 5) => {
    const it = active?.items[i], ex = it && byId(it.exId);
    if (!it?.sets[k] || !ex) return setRest(null);
    const total = Math.max(1, it.sets[k].reps) * (ex.side ? 2 : 1);
    setRest({ endAt: Date.now() + (lead + total) * 1000, total, label: `${ex.name}, série ${k + 1}`, work: { i, k, exId: ex.id, sides: ex.side } });
  };
  /** Coche une série et lance le repos. auto : la série vient du chrono, la suivante partira toute seule après le repos. */
  const check = (i: number, k: number, auto = false) => {
    if (!active) return;
    const r = checkSet(active, i, k, byId);
    setActive(r.w);
    if (!r.rest) return;
    const chain = auto && r.next && byId(r.w.items[r.next.i].exId)?.kind === "temps" ? { then: r.next } : {};
    setRest({ endAt: Date.now() + r.rest.sec * 1000, total: r.rest.sec, label: r.rest.label, ...chain });
    const to = r.next?.i;
    if (to !== undefined && to !== i) setTimeout(() => document.getElementById(`ex-${to}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  // Sonne à chaque changement de phase du minuteur, et enchaîne séries chronométrées et repos.
  useEffect(() => {
    if (!rest) return;
    const p = timerPhase(rest, now).phase, before = phase.current;
    if (p === before) return;
    phase.current = p;
    if (!before && p !== "done") return;
    beep();
    if (p !== "done") return;
    if (rest.work) {
      const { i, k, exId } = rest.work, it = active?.items[i];
      if (it?.exId === exId && it.sets[k] && !it.sets[k].done) check(i, k, true); else setRest(null);
    } else if (rest.then) startWork(rest.then.i, rest.then.k, 0);
  }, [now, rest]); // eslint-disable-line react-hooks/exhaustive-deps

  function start(tpl: Template | null) {
    if (active && !confirm("Une séance est déjà en cours. La remplacer ?")) return;
    const at = Date.now(), cycle = tpl && program ? cyclePosition(program, history, at, tpl.id) : null;
    setActive(tpl && tpl.items.length ? planWorkout(tpl, history, byId, inc, at, uid(), cycle) : startWorkout(tpl, history, at, uid()));
    setRest(null);
    go("seance");
  }

  function addExercise(ex: Exercise, replace?: number) {
    const base = active ?? startWorkout(null, history, Date.now(), uid());
    const item: WorkoutItem = plannedItem(history, ex, inc(ex), ex.compound && ex.kind === "charge" ? 120 : 75, Date.now());
    if (!item.target || item.target.kind === "first") {
      const reps = ex.kind === "temps" ? 30 : ex.compound ? 8 : 12;
      item.sets = item.sets.map(x => ({ ...x, reps: x.reps || reps }));
    }
    const items = [...base.items];
    if (replace !== undefined) items[replace] = item; else items.push(item);
    setActive({ ...base, items });
    setDialog(null);
    if (view !== "seance") go("seance");
    toast(replace !== undefined ? `Remplacé par ${ex.name}` : `${ex.name} ajouté`);
  }

  function finish() {
    if (!active) return;
    const items = active.items.filter(it => workSets(it).length || it.sets.some(s => s.done));
    if (!items.length) {
      if (confirm("Aucune série cochée. Abandonner la séance ?")) { setActive(null); setRest(null); }
      return;
    }
    const w: Workout = { ...active, endedAt: Date.now(), items: items.map(it => ({ ...it, sets: it.sets.filter(s => s.done) })) };
    const h = [...history, w];
    setHistory(h);
    setActive(null);
    setRest(null);
    setDialog({ kind: "finished", workout: w, records: newRecords(w, h, byId) });
  }

  const hasActive = !!active;
  return (
    <div className={styles.root}>
      <header className={styles.top}>
        <div className={cx(styles.wrap, styles.topbar)}>
          <div className={styles.brand}>
            <Link href="/app" className={styles.back} aria-label="Retour à Macrolens"><ArrowLeft size={20} className="ic" aria-hidden="true" /></Link>
            <h1>Musculation</h1><span>séances, charges et records</span>
          </div>
          <nav className={styles.tabs} aria-label="Sections">
            {VIEWS.map(v => <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
              {VIEW_LABEL[v]}{v === "seance" && hasActive && <span className={styles.dot} aria-label="en cours" />}
            </button>)}
          </nav>
        </div>
      </header>

      <main className={cx(styles.wrap, styles.main)}>
        {view === "seance" && (active
          ? <Live w={active} tpl={mine.find(t => t.id === active.templateId) ?? TPL_BY_ID.get(active.templateId ?? "")} now={now} history={history} byId={byId} setW={setActive}
              onCheck={(i, k) => { unlockAudio(); check(i, k); }} onTimer={(i, k) => { unlockAudio(); startWork(i, k); }}
              onPick={replace => setDialog({ kind: "picker", replace })} onOpen={openExercise}
              onFinish={finish} onCancel={() => { if (confirm("Abandonner cette séance ? Les séries ne seront pas enregistrées.")) { setActive(null); setRest(null); } }} />
          : <StartScreen history={history} mine={mine} byId={byId} onStart={start} onPick={() => setDialog({ kind: "picker" })}
              onDelete={id => { if (confirm("Supprimer ce modèle ?")) remove("templates", id); }}
              program={program} onProgram={setProgram} cloud={cloud} signedIn={!!userId} />)}
        {view === "exercices" && <Library list={allExercises} history={history} onOpen={openExercise} onCreate={() => setDialog({ kind: "create", name: "" })} />}
        {view === "historique" && <History history={history} byId={byId} now={now} onOpen={id => setDialog({ kind: "workout", id })} onBackup={() => setDialog({ kind: "backup" })} />}
      </main>

      {rest && <RestBar rest={rest} now={now} onChange={r => setRest(r)} onNext={() => { unlockAudio(); if (rest.then) startWork(rest.then.i, rest.then.k); }} />}

      {dialog && (
        <div className={styles.backdrop} onClick={e => { if (e.target === e.currentTarget) setDialog(null); }}>
          <div className={styles.dlg} role="dialog" aria-modal="true">
            {dialog.kind === "exercise" && <ExerciseDialog ex={byId(dialog.id)} history={history} close={() => setDialog(null)}
              onAdd={ex => addExercise(ex)} isCustom={custom.some(c => c.id === dialog.id)}
              onDelete={() => { remove("custom", dialog.id); setDialog(null); toast("Exercice supprimé"); }} />}
            {dialog.kind === "picker" && <Picker list={allExercises} history={history} replace={dialog.replace} close={() => setDialog(null)}
              onChoose={ex => addExercise(ex, dialog.replace)} onCreate={name => setDialog({ kind: "create", name, replace: dialog.replace })} />}
            {dialog.kind === "create" && <CreateDialog initial={dialog.name} close={() => setDialog(null)}
              onSave={ex => { setCustom([...custom, ex]); if (active || dialog.replace !== undefined) addExercise(ex, dialog.replace); else { setDialog(null); toast("Exercice créé"); } }} />}
            {dialog.kind === "finished" && <FinishedDialog w={dialog.workout} records={dialog.records} byId={byId} close={() => setDialog(null)}
              onSaveTemplate={name => { setMine([...mine, templateFromWorkout(dialog.workout, name, uid())]); toast("Modèle enregistré"); }} />}
            {dialog.kind === "workout" && <WorkoutDialog w={history.find(h => h.id === dialog.id)} history={history} byId={byId} close={() => setDialog(null)}
              onDelete={() => { if (confirm("Supprimer cette séance de l'historique ?")) { remove("history", dialog.id); setDialog(null); toast("Séance supprimée"); } }}
              onRepeat={w => { setDialog(null); start({ id: w.templateId ?? "", name: w.name, items: templateFromWorkout(w, w.name, "").items }); }} />}
            {dialog.kind === "backup" && <BackupDialog data={{ history, templates: mine, custom }} close={() => setDialog(null)}
              onImport={d => { setData(mergeMuscu(data, { history: d.history, templates: d.templates, custom: d.custom })); setDialog(null); toast(`${d.history.length} séances importées`); }} />}
          </div>
        </div>
      )}
      {toastMsg && <div className={styles.toast} role="status">{toastMsg}</div>}
    </div>
  );
}

/* ---------- Démarrer ---------- */
const repsRange = (i: { reps: number; repsMax?: number }) => (i.repsMax && i.repsMax > i.reps ? `${i.reps} à ${i.repsMax}` : `${i.reps}`);
const repsLabel = (i: { reps: number; repsMax?: number }, ex?: Exercise) => repsRange(i) + (ex?.kind === "temps" ? " s" : "") + (ex?.side ? " / côté" : "");
const TPL_BY_ID = new Map(BUILTIN_TEMPLATES.map(t => [t.id, t]));

function CloudNote({ cloud, signedIn }: { cloud: "off" | "syncing" | "ok" | "error"; signedIn: boolean }) {
  if (!signedIn) return <p className={styles.muted}>Tes séances sont gardées sur ce téléphone. Connecte-toi dans <Link href="/app">Macrolens, onglet Sauvegarde</Link>, pour les retrouver sur tous tes appareils.</p>;
  return <p className={styles.muted}>{cloud === "syncing" ? "Sauvegarde en ligne en cours…" : cloud === "error" ? "Sauvegarde en ligne impossible pour l'instant, tes séances restent sur ce téléphone." : "Séances sauvegardées sur ton compte Macrolens."}</p>;
}

function StartScreen({ history, mine, byId, onStart, onPick, onDelete, program, onProgram, cloud, signedIn }: {
  history: Workout[]; mine: Template[]; byId: (id: string) => Exercise | undefined; onStart: (t: Template | null) => void; onPick: () => void; onDelete: (id: string) => void;
  program: Program | null; onProgram: (id: string) => void; cloud: "off" | "syncing" | "ok" | "error"; signedIn: boolean;
}) {
  const [choosing, setChoosing] = useState(false);
  const last = [...history].sort((a, b) => b.startedAt - a.startedAt)[0];
  const next = program ? nextInProgram(program, history) : null;
  const nextTpl = next ? TPL_BY_ID.get(next.templateId) : undefined;
  const cycle = program ? cyclePosition(program, history, Date.now()) : null;
  // Les séances du même matériel que le programme suivi passent en premier.
  const groups = [...new Set([...(program ? [program.group] : []), ...BUILTIN_TEMPLATES.map(t => t.group)])];
  const programBtn = (p: Program) => (
    <button key={p.id} type="button" className={cx(styles.card, styles.cardBtn)} aria-pressed={program?.id === p.id} onClick={() => { onProgram(p.id); setChoosing(false); window.scrollTo(0, 0); }}>
      <div className={styles.cat}><span>{p.perWeek}</span></div>
      <h3>{p.name}</h3>
      {p.note && <span className={styles.muted}>{p.note}</span>}
      <div className={styles.meta}>{p.templateIds.map(id => <span key={id} className={styles.pill}>{TPL_BY_ID.get(id)?.name}</span>)}</div>
    </button>
  );
  const card = (t: Template, own: boolean) => (
    <div key={t.id} className={styles.card}>
      <div className={styles.cat}><span>{t.from ? `Envoyé par ${t.from}` : own ? "Mon modèle" : "Modèle"}</span><span>{t.items.length} exercices</span></div>
      <h3>{t.name}</h3>
      {t.note && <p className={styles.muted} style={{ margin: 0 }}>{t.note}</p>}
      <ul className={styles.list}>{t.items.map((i, k) => <li key={k}>{i.sets} × {repsLabel(i, byId(i.exId))} · {byId(i.exId)?.name ?? i.exId}</li>)}</ul>
      <div className={styles.acts}>
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={() => onStart(t)}>Commencer</button>
        {own && <button type="button" className={cx(styles.btn, styles.danger)} onClick={() => onDelete(t.id)} style={{ flex: "none" }}>Supprimer</button>}
      </div>
    </div>
  );
  return (
    <>
      <div className={styles.head}>
        <div><h2>Nouvelle séance</h2>
          <p className={styles.lede}>Les charges du jour sont calculées d'après ta dernière fois : elles montent quand toutes tes séries sont réussies.{last ? ` Dernière séance : ${last.name}, ${dateFr(last.startedAt)}.` : ""}</p></div>
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={() => onStart(null)}>Séance vide</button>
        <button type="button" className={styles.btn} onClick={onPick}>Ajouter un exercice</button>
      </div>

      {program && nextTpl && !choosing ? (
        <div className={cx(styles.card, styles.programCard)}>
          <div className={styles.cat}><span>Mon programme · {program.perWeek}</span><span>{programWeekCount(program, history, Date.now())} séance{programWeekCount(program, history, Date.now()) > 1 ? "s" : ""} ces 7 derniers jours</span></div>
          <h3>{program.name}</h3>
          <p style={{ margin: 0 }}>Prochaine séance : <strong>{nextTpl.name}</strong>{next?.lastAt ? <span className={styles.muted}> · précédente {dateFr(next.lastAt, { weekday: "long", day: "numeric", month: "short" })}</span> : null}</p>
          {cycle && <p className={styles.tip} style={{ margin: 0 }}>{cycleText(cycle)}</p>}
          <div className={styles.meta}>{program.templateIds.map((id, i) => <span key={id} className={cx(styles.pill, i === next?.index && styles.acc)}>{TPL_BY_ID.get(id)?.name}</span>)}</div>
          <div className={styles.acts}>
            <button type="button" className={cx(styles.btn, styles.primary)} onClick={() => onStart(nextTpl)}>Commencer {nextTpl.name}</button>
            <button type="button" className={styles.btn} style={{ flex: "none" }} onClick={() => setChoosing(true)}>Changer</button>
          </div>
        </div>
      ) : (
        <>
          <h3 className={styles.section}>Choisis un programme</h3>
          <p className={styles.muted} style={{ marginTop: -4 }}>Un programme enchaîne les séances dans l'ordre : l'appli te propose toujours la suivante.</p>
          <div className={styles.grid}>{BUILTIN_PROGRAMS.filter(p => !p.group).map(programBtn)}</div>
          <h3 className={styles.section}>{KIT_GROUP} : choisis ton objectif</h3>
          <p className={styles.muted} style={{ marginTop: -4 }}>{KIT_NOTE}</p>
          <div className={styles.grid}>{BUILTIN_PROGRAMS.filter(p => p.group === KIT_GROUP).map(programBtn)}</div>
          {program && <button type="button" className={cx(styles.link)} style={{ marginTop: 10 }} onClick={() => { onProgram(""); setChoosing(false); }}>Arrêter de suivre un programme</button>}
        </>
      )}

      {mine.length > 0 && <><h3 className={styles.section}>Mes modèles</h3><div className={styles.grid}>{mine.map(t => card(t, true))}</div></>}
      {groups.map(gr => (
        <Fragment key={gr ?? ""}>
          <h3 className={styles.section}>{gr ? `Séances ${gr.toLowerCase()}` : "Toutes les séances"}</h3>
          <div className={styles.grid}>{BUILTIN_TEMPLATES.filter(t => t.group === gr).map(t => card(t, false))}</div>
        </Fragment>
      ))}
      <p className={styles.muted} style={{ marginTop: 20 }}>À la fin d'une séance, tu peux l'enregistrer comme modèle pour la refaire.</p>
      <CloudNote cloud={cloud} signedIn={signedIn} />
      <p className={styles.muted}>Tu as un coach ? <Link href="/coach#coach">Partage tes séances avec lui</Link>.</p>
    </>
  );
}

/* ---------- Séance en cours ---------- */
function Live({ w, tpl, now, history, byId, setW, onCheck, onTimer, onPick, onOpen, onFinish, onCancel }: {
  w: Workout; tpl?: Template; now: number; history: Workout[]; byId: (id: string) => Exercise | undefined; setW: (w: Workout) => void;
  onCheck: (i: number, k: number) => void; onTimer: (i: number, k: number) => void; onPick: (replace?: number) => void; onOpen: (id: string) => void; onFinish: () => void; onCancel: () => void;
}) {
  const s = workoutSummary(w, byId);
  const setItem = (i: number, it: WorkoutItem | null) => {
    const items = [...w.items];
    if (it) items[i] = it; else items.splice(i, 1);
    setW({ ...w, items });
  };
  const move = (i: number, d: number) => {
    const j = i + d; if (j < 0 || j >= w.items.length) return;
    const items = [...w.items]; [items[i], items[j]] = [items[j], items[i]]; setW({ ...w, items });
  };
  return (
    <div className={styles.live}>
      <div className={styles.liveHead}>
        <input className={styles.liveName} value={w.name} onChange={e => setW({ ...w, name: e.target.value })} aria-label="Nom de la séance" />
        <span className={styles.clock}>{formatDuration(Math.max(0, Math.floor((now - w.startedAt) / 1000)))}</span>
        <span className={styles.pill}>{s.sets} série{s.sets > 1 ? "s" : ""}</span>
        {s.volume > 0 && <span className={styles.pill}>{formatTonnage(s.volume)}</span>}
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={onFinish}>Terminer</button>
        <button type="button" className={cx(styles.btn, styles.small, styles.danger)} onClick={onCancel}>Abandonner</button>
      </div>
      {tpl?.warmup && <details className={styles.steps} open={s.sets === 0}><summary>Échauffement</summary><ul className={styles.cues}>{tpl.warmup.map((l, k) => <li key={k}>{typeof l === "string" ? l : <>
        <strong>{byId(l.exId)?.name} : {l.dose}.</strong> {l.note}
        <ExerciseBrief id={l.exId} name={byId(l.exId)?.name ?? ""} onOpen={onOpen} />
      </>}</li>)}</ul></details>}
      {w.phase && <p className={styles.tip} style={{ margin: 0 }}>{w.phase}</p>}
      {!!w.circuit && <p className={styles.tip} style={{ margin: 0 }}>Circuit : fais une série de chaque exercice, puis {formatDuration(w.circuit)} de repos à la fin du tour. L'appli te mène à l'exercice suivant.</p>}
      {w.items.length === 0 && <div className={styles.empty}>Séance vide. Ajoute ton premier exercice.</div>}
      {w.items.map((it, i) => {
        const ex = byId(it.exId);
        if (!ex) return null;
        return <ExerciseBlock key={i + it.exId} id={`ex-${i}`} it={it} ex={ex} prev={lastSets(history, it.exId, w.startedAt)} first={i === 0} lastOne={i === w.items.length - 1}
          set={next => setItem(i, next)} onCheck={k => onCheck(i, k)} onTimer={k => onTimer(i, k)} onOpen={onOpen} onReplace={() => onPick(i)} onMove={d => move(i, d)} />;
      })}
      <button type="button" className={styles.addEx} onClick={() => onPick()}>+ Ajouter un exercice</button>
      {tpl?.cooldown && <details className={styles.steps}><summary>Retour au calme</summary><ul className={styles.cues}>{tpl.cooldown.map((l, k) => <li key={k}>{l}</li>)}</ul></details>}
    </div>
  );
}

function ExerciseBlock({ id, it, ex, prev, first, lastOne, set, onCheck, onTimer, onOpen, onReplace, onMove }: {
  id: string; it: WorkoutItem; ex: Exercise; prev: SetEntry[]; first: boolean; lastOne: boolean; set: (it: WorkoutItem | null) => void;
  onCheck: (k: number) => void; onTimer: (k: number) => void; onOpen: (id: string) => void; onReplace: () => void; onMove: (d: number) => void;
}) {
  const [menu, setMenu] = useState(false);
  const timed = ex.kind === "temps";
  const kgLabel = ex.kind === "pdc" ? "Lest" : "kg";
  // Changer la charge ou les reps d'une série met à jour les séries suivantes non faites qui avaient la même valeur.
  const update = (k: number, patch: Partial<SetEntry>) => {
    const old = it.sets[k];
    set({ ...it, sets: it.sets.map((s, j) => {
      if (j === k) return { ...s, ...patch };
      if (j < k || s.done || s.warm || old.warm) return s;
      const next = { ...s };
      if (patch.kg !== undefined && s.kg === old.kg) next.kg = patch.kg;
      if (patch.reps !== undefined && s.reps === old.reps) next.reps = patch.reps;
      return next;
    }) });
  };
  const nextSet = it.sets.findIndex(s => !s.done);
  const doneCount = workSets(it).length;
  const best = it.sets.filter(s => s.done).reduce((a, s) => Math.max(a, e1rm(s.kg, s.reps)), 0);
  return (
    <section className={styles.ex} id={id}>
      <div className={styles.exHead}>
        <h3><button type="button" className={styles.exTitle} onClick={() => onOpen(ex.id)}>{ex.name}</button></h3>
        <button type="button" className={styles.icon} onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label="Options de l'exercice">⋯</button>
      </div>
      <p className={styles.prev}>{prev.length ? `Dernière fois : ${describeSets(prev, ex.kind)}` : "Première fois sur cet exercice"}{best > 0 && ` · 1RM estimé ${formatKg(best)} kg`}</p>
      {doneCount < it.sets.length && <ExerciseBrief id={ex.id} name={ex.name} onOpen={onOpen} />}
      {it.note && <p className={styles.note}>{it.note}</p>}
      {it.target && (it.target.kind !== "first" || it.target.load) && <p className={cx(styles.goal, it.target.kind === "up" && styles.goalUp, it.target.kind === "deload" && styles.goalDown)}>
        <strong>{it.target.kind === "up" ? "↑ " : it.target.kind === "deload" ? "↓ " : ""}Objectif : {it.target.kg > 0 && !it.target.load ? `${formatKg(it.target.kg)} kg × ` : ""}{repsRange(it.target)}{timed ? " s" : " reps"}{ex.side ? " par côté" : ""}{it.target.load ? `, ${it.target.load}` : ""}</strong> · {it.target.text}
      </p>}
      {menu && <div className={styles.exFoot} style={{ marginTop: 0, marginBottom: 8 }}>
        <button type="button" className={cx(styles.btn, styles.small)} onClick={() => { onMove(-1); setMenu(false); }} disabled={first}>Monter</button>
        <button type="button" className={cx(styles.btn, styles.small)} onClick={() => { onMove(1); setMenu(false); }} disabled={lastOne}>Descendre</button>
        <button type="button" className={cx(styles.btn, styles.small)} onClick={() => { onReplace(); setMenu(false); }}>Remplacer</button>
        <button type="button" className={cx(styles.btn, styles.small, styles.danger)} onClick={() => set(null)}>Retirer</button>
      </div>}
      <table className={styles.sets}>
        <thead><tr><th>Série</th><th className={styles.prevCell}>Avant</th>{!timed && <th>{kgLabel}</th>}<th>{timed ? "Secondes" : "Reps"}{ex.side ? " / côté" : ""}</th><th><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Fait</span></th></tr></thead>
        <tbody>
          {it.sets.map((s, k) => {
            const p = prev[k];
            const n = it.sets.slice(0, k + 1).filter(x => !x.warm).length;
            return (
              <tr key={k} className={s.done ? styles.isDone : undefined}>
                <td><button type="button" className={cx(styles.setNo, s.warm && styles.warmSet)} onClick={() => update(k, { warm: !s.warm })}
                  title="Appuie pour marquer en échauffement" aria-label={s.warm ? "Échauffement, appuie pour en faire une série de travail" : `Série ${n}, appuie pour la marquer en échauffement`}>{s.warm ? "É" : n}</button></td>
                <td className={styles.prevCell}>{p ? (timed ? `${p.reps} s` : p.kg > 0 ? `${formatKg(p.kg)} × ${p.reps}` : `${p.reps}`) : "–"}</td>
                {!timed && <td><NumInput value={s.kg} step={0.5} label={`${kgLabel} série ${k + 1}`} onChange={v => update(k, { kg: v })} /></td>}
                <td><NumInput value={s.reps} step={1} label={`${timed ? "Secondes" : "Reps"} série ${k + 1}`} onChange={v => update(k, { reps: Math.round(v) })} /></td>
                <td><button type="button" className={styles.check} aria-pressed={s.done} onClick={() => onCheck(k)} aria-label={s.done ? "Série faite, appuie pour annuler" : "Valider la série"}>✓</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {timed && nextSet >= 0 && <button type="button" className={cx(styles.btn, styles.primary, styles.timerBtn)} onClick={() => onTimer(nextSet)}>Lancer le chrono, série {nextSet + 1}</button>}
      <div className={styles.exFoot}>
        <button type="button" className={cx(styles.btn, styles.small)} onClick={() => { const l = it.sets[it.sets.length - 1]; set({ ...it, sets: [...it.sets, { reps: l?.reps ?? 10, kg: l?.kg ?? 0, done: false }] }); }}>+ Série</button>
        <button type="button" className={cx(styles.btn, styles.small)} disabled={it.sets.length <= 1} onClick={() => set({ ...it, sets: it.sets.slice(0, -1) })}>− Série</button>
        <label className={styles.muted} style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>Repos
          <select value={it.rest} onChange={e => set({ ...it, rest: Number(e.target.value) })}>
            {(RESTS.includes(it.rest) ? RESTS : [...RESTS, it.rest].sort((a, b) => a - b)).map(r => <option key={r} value={r}>{formatDuration(r)}</option>)}
          </select>
        </label>
        <span className={styles.muted}>{doneCount}/{it.sets.filter(s => !s.warm).length}</span>
      </div>
    </section>
  );
}

/** Champ numérique qui accepte la virgule et garde la saisie en cours (« 62, »). */
function NumInput({ value, onChange, label, step }: { value: number; onChange: (v: number) => void; label: string; step: number }) {
  const [text, setText] = useState(value ? formatKg(value) : "");
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setText(value ? formatKg(value) : ""); } }, [value]);
  return (
    <input className={styles.num} inputMode="decimal" aria-label={label} placeholder="0" value={text}
      onChange={e => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setText(t);
        const n = parseNum(t);
        const v = Number.isFinite(n) ? n : 0;
        last.current = v; onChange(v);
      }}
      onFocus={e => e.currentTarget.select()} />
  );
}

/* ---------- Minuteur : repos et séries chronométrées ---------- */
function RestBar({ rest, now, onChange, onNext }: { rest: Timer; now: number; onChange: (r: Timer | null) => void; onNext: () => void }) {
  const { phase, left } = timerPhase(rest, now);
  const span = rest.work?.sides ? rest.total / 2 : rest.total;
  const pct = span ? Math.min(100, (left / span) * 100) : 0;
  const what = phase === "prep" ? "Prépare-toi" : phase === "side2" ? "2e côté" : phase === "work" ? (rest.work?.sides ? "1er côté" : "En cours") : left === 0 ? "Repos terminé" : "Repos";
  const add = (d: number) => {
    const endAt = Math.max(Date.now(), rest.endAt) + d * 1000;
    onChange({ ...rest, endAt, total: Math.max(rest.total + d, 1) });
  };
  return (
    <div className={cx(styles.rest, (left === 0 || phase === "work" || phase === "side2") && styles.restDone)} role="timer" aria-live="off">
      <div className={cx(styles.wrap, styles.restIn)}>
        <span className={styles.restTime}>{left === 0 ? "Go" : formatDuration(left)}</span>
        <span className={styles.restLbl}>{what} · {rest.label}</span>
        {rest.work ? <button type="button" className={styles.restBtn} onClick={() => onChange(null)}>Arrêter</button> : <>
          <button type="button" className={styles.restBtn} onClick={() => add(-15)} disabled={left === 0}>−15</button>
          <button type="button" className={styles.restBtn} onClick={() => add(15)}>+15</button>
          <button type="button" className={styles.restBtn} onClick={() => (rest.then ? onNext() : onChange(null))}>{left === 0 ? "Fermer" : "Passer"}</button>
        </>}
      </div>
      <div className={styles.wrap}><div className={styles.restBar}><i style={{ width: `${pct}%` }} /></div></div>
    </div>
  );
}

/* ---------- Bibliothèque ---------- */
function useFilter(list: Exercise[]) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<Muscle | "">("");
  const [equip, setEquip] = useState<Equipment | "">("");
  const nq = q.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const filtered = list.filter(e => (!muscle || e.primary.includes(muscle) || e.secondary.includes(muscle)) && (!equip || e.equipment === equip)
    && (!nq || (e.name + " " + muscleList(e.primary)).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").includes(nq)))
    .sort((a, b) => Number(!!muscle && !a.primary.includes(muscle)) - Number(!!muscle && !b.primary.includes(muscle)));
  const controls = (
    <div className={styles.filters}>
      <input type="search" className={styles.search} placeholder="Chercher un exercice" value={q} onChange={e => setQ(e.target.value)} aria-label="Chercher un exercice" />
      <select value={muscle} onChange={e => setMuscle(e.target.value as Muscle | "")} aria-label="Muscle">
        <option value="">Tous les muscles</option>
        {MUSCLE_ORDER.map(m => <option key={m} value={m}>{MUSCLES[m]}</option>)}
      </select>
      <select value={equip} onChange={e => setEquip(e.target.value as Equipment | "")} aria-label="Matériel">
        <option value="">Tout le matériel</option>
        {(Object.keys(EQUIPMENTS) as Equipment[]).map(k => <option key={k} value={k}>{EQUIPMENTS[k]}</option>)}
      </select>
    </div>
  );
  return { q, filtered, controls };
}

function Library({ list, history, onOpen, onCreate }: { list: Exercise[]; history: Workout[]; onOpen: (id: string) => void; onCreate: () => void }) {
  const { filtered, controls } = useFilter(list);
  return (
    <>
      <div className={styles.head}>
        <div><h2>Exercices</h2><p className={styles.lede}>{list.length} exercices avec les muscles travaillés et les consignes clés. Il en manque un ? Crée-le.</p></div>
        <button type="button" className={styles.btn} onClick={onCreate}>Créer un exercice</button>
      </div>
      {controls}
      {filtered.length === 0 ? <div className={styles.empty}>Aucun exercice trouvé.</div> : (
        <div className={styles.grid}>
          {filtered.map(e => {
            const b = bestOf(history, e.id);
            return (
              <button key={e.id} type="button" className={cx(styles.card, styles.cardBtn)} onClick={() => onOpen(e.id)}>
                <div className={styles.cat}><span>{EQUIPMENTS[e.equipment]}</span><span>{e.compound ? "Polyarticulaire" : "Isolation"}</span></div>
                <h3>{e.name}</h3>
                <div className={styles.meta}>
                  {e.primary.map(m => <span key={m} className={cx(styles.pill, styles.acc)}>{MUSCLES[m]}</span>)}
                  {e.secondary.map(m => <span key={m} className={styles.pill}>{MUSCLES[m]}</span>)}
                </div>
                {b.sessions > 0 && <span className={styles.muted}>{b.sessions} séance{b.sessions > 1 ? "s" : ""}{b.e1rm > 0 ? ` · 1RM estimé ${formatKg(b.e1rm)} kg` : b.maxReps ? ` · record ${b.maxReps} ${unitOf(e.kind)}` : ""}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function Picker({ list, history, replace, close, onChoose, onCreate }: { list: Exercise[]; history: Workout[]; replace?: number; close: () => void; onChoose: (e: Exercise) => void; onCreate: (name: string) => void }) {
  const { q, filtered, controls } = useFilter(list);
  const recent = useMemo(() => {
    const ids: string[] = [];
    for (const w of [...history].sort((a, b) => b.startedAt - a.startedAt)) for (const it of w.items) if (!ids.includes(it.exId)) ids.push(it.exId);
    return ids;
  }, [history]);
  const shown = q || filtered.length !== list.length ? filtered : [...filtered].sort((a, b) => {
    const ra = recent.indexOf(a.id), rb = recent.indexOf(b.id);
    return (ra < 0 ? 999 : ra) - (rb < 0 ? 999 : rb);
  });
  return (
    <>
      <div className={styles.dlgHead}><h2>{replace !== undefined ? "Remplacer l'exercice" : "Ajouter un exercice"}</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      {controls}
      <div className={styles.picklist}>
        {shown.slice(0, 80).map(e => (
          <button key={e.id} type="button" className={styles.pick} onClick={() => onChoose(e)}>
            <span><strong>{e.name}</strong><br /><span className={styles.muted}>{muscleList(e.primary)} · {EQUIPMENTS[e.equipment]}</span></span>
            {recent.includes(e.id) && <span className={cx(styles.pill, styles.acc)}>Déjà fait</span>}
          </button>
        ))}
        {q.trim() && <button type="button" className={styles.pick} onClick={() => onCreate(q.trim())}><span>Créer « {q.trim()} »</span><span>+</span></button>}
      </div>
    </>
  );
}

function CreateDialog({ initial, close, onSave }: { initial: string; close: () => void; onSave: (e: Exercise) => void }) {
  const [name, setName] = useState(initial);
  const [primary, setPrimary] = useState<Muscle>("pecs");
  const [equipment, setEquipment] = useState<Equipment>("halteres");
  const [kind, setKind] = useState<LoadKind>("charge");
  const [compound, setCompound] = useState(false);
  return (
    <>
      <div className={styles.dlgHead}><h2>Créer un exercice</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      <form className={styles.form} onSubmit={e => {
        e.preventDefault();
        if (!name.trim()) return;
        onSave({ id: "perso-" + uid(), name: name.trim(), primary: [primary], secondary: [], equipment, kind, compound, cues: ["Exercice ajouté par toi."] });
      }}>
        <label>Nom<input type="text" value={name} onChange={e => setName(e.target.value)} required autoFocus /></label>
        <label>Muscle principal<select value={primary} onChange={e => setPrimary(e.target.value as Muscle)}>{MUSCLE_ORDER.map(m => <option key={m} value={m}>{MUSCLES[m]}</option>)}</select></label>
        <label>Matériel<select value={equipment} onChange={e => setEquipment(e.target.value as Equipment)}>{(Object.keys(EQUIPMENTS) as Equipment[]).map(k => <option key={k} value={k}>{EQUIPMENTS[k]}</option>)}</select></label>
        <label>Ce que tu notes<select value={kind} onChange={e => setKind(e.target.value as LoadKind)}>
          <option value="charge">Charge et répétitions</option><option value="pdc">Répétitions au poids du corps (lest possible)</option><option value="temps">Durée en secondes</option>
        </select></label>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 8, fontWeight: 400 }}><input type="checkbox" checked={compound} onChange={e => setCompound(e.target.checked)} style={{ width: 20, height: 20 }} /> Mouvement polyarticulaire (plusieurs articulations)</label>
        <button type="submit" className={cx(styles.btn, styles.primary)}>Créer</button>
      </form>
    </>
  );
}

function Spark({ points, unit }: { points: { at: number; v: number }[]; unit: string }) {
  if (points.length < 2) return null;
  const W = 300, H = 90, pad = 8;
  const vs = points.map(p => p.v), min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i / (points.length - 1)) * (W - 2 * pad), H - pad - ((p.v - min) / span) * (H - 2 * pad)] as const);
  return (
    <figure style={{ margin: 0 }}>
      <svg className={styles.spark} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Évolution de ${formatKg(vs[0])} à ${formatKg(vs[vs.length - 1])} ${unit}`}>
        <path d={xy.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} vectorEffect="non-scaling-stroke" />
        {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={2.5} />)}
      </svg>
      <figcaption className={styles.muted}>{dateFr(points[0].at, { day: "numeric", month: "short" })} : {formatKg(vs[0])} {unit} · {dateFr(points[points.length - 1].at, { day: "numeric", month: "short" })} : {formatKg(vs[vs.length - 1])} {unit}</figcaption>
    </figure>
  );
}

function exerciseLevels(ex: Exercise): Partial<Record<Muscle, Level>> {
  const l: Partial<Record<Muscle, Level>> = {};
  for (const m of ex.secondary) l[m] = 1;
  for (const m of ex.primary) l[m] = 2;
  return l;
}

function MuscleExplain({ ex }: { ex: Exercise }) {
  return (
    <div className={styles.explain}>
      <p><span className={cx(styles.swatch, styles.swRed)} /><strong>Travaillent le plus : </strong>{ex.primary.map((m, i) => <span key={m}>{i ? " ; " : ""}<b>{MUSCLES[m]}</b>, qui {MUSCLE_ROLE[m]}</span>)}.</p>
      {ex.secondary.length > 0 && <p><span className={cx(styles.swatch, styles.swBlue)} /><strong>Aident : </strong>{ex.secondary.map((m, i) => <span key={m}>{i ? " ; " : ""}<b>{MUSCLES[m]}</b>, qui {MUSCLE_ROLE[m]}</span>)}.</p>}
    </div>
  );
}

function ExerciseDialog({ ex, history, close, onAdd, isCustom, onDelete }: { ex?: Exercise; history: Workout[]; close: () => void; onAdd: (e: Exercise) => void; isCustom: boolean; onDelete: () => void }) {
  if (!ex) return <><div className={styles.dlgHead}><h2>Exercice introuvable</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div></>;
  const b = bestOf(history, ex.id);
  const series = exerciseSeries(history, ex.id);
  const useKg = ex.kind === "charge" || b.maxKg > 0;
  const points = series.map(p => ({ at: p.at, v: useKg ? (p.e1rm || p.maxKg) : p.maxReps })).filter(p => p.v > 0);
  return (
    <>
      <div className={styles.dlgHead}><h2>{ex.name}</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      <div className={styles.meta}>
        <span className={styles.pill}>{EQUIPMENTS[ex.equipment]}</span>
        <span className={styles.pill}>{ex.compound ? "Polyarticulaire" : "Isolation"}</span>
        {ex.primary.map(m => <span key={m} className={cx(styles.pill, styles.acc)}>{MUSCLES[m]}</span>)}
        {ex.secondary.map(m => <span key={m} className={styles.pill}>{MUSCLES[m]}</span>)}
      </div>
      <ExerciseViews id={ex.id} name={ex.name} />
      <ExercisePlacement id={ex.id} heading={styles.section} list={styles.cues} />
      <h3 className={styles.section} style={{ margin: "4px 0 0" }}>{hasFigure(ex.id) ? "À retenir" : "Consignes"}</h3>
      <ul className={styles.cues}>{ex.cues.map((c, i) => <li key={i}>{c}</li>)}</ul>
      <h3 className={styles.section} style={{ margin: "4px 0 0" }}>Muscles travaillés</h3>
      <BodyMap levels={exerciseLevels(ex)} label={`Muscles travaillés : ${muscleList(ex.primary)}`} />
      <MuscleExplain ex={ex} />
      {b.sessions > 0 ? (
        <>
          <div className={styles.summary}>
            {useKg && b.e1rm > 0 && <div className={styles.stat}><span className={styles.lbl}>1RM estimé</span><span className={styles.big}>{formatKg(b.e1rm)} kg</span></div>}
            {useKg && <div className={styles.stat}><span className={styles.lbl}>Charge max</span><span className={styles.big}>{formatKg(b.maxKg)} kg</span></div>}
            {!useKg && <div className={styles.stat}><span className={styles.lbl}>Record</span><span className={styles.big}>{b.maxReps} {unitOf(ex.kind)}</span></div>}
            <div className={styles.stat}><span className={styles.lbl}>Séances</span><span className={styles.big}>{b.sessions}</span></div>
          </div>
          <Spark points={points} unit={useKg ? "kg" : unitOf(ex.kind)} />
        </>
      ) : <p className={styles.tip}>Pas encore fait. Tes records et ta progression apparaîtront ici.</p>}
      <div className={styles.acts}>
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={() => onAdd(ex)}>Ajouter à la séance</button>
        {isCustom && <button type="button" className={cx(styles.btn, styles.danger)} style={{ flex: "none" }} onClick={() => { if (confirm("Supprimer cet exercice ? Il reste dans tes anciennes séances.")) onDelete(); }}>Supprimer</button>}
      </div>
    </>
  );
}

/* ---------- Fin de séance ---------- */
function recordText(r: NewRecord, byId: (id: string) => Exercise | undefined) {
  const ex = byId(r.exId);
  const name = ex?.name ?? r.exId;
  if (r.kind === "e1rm") return `${name} : 1RM estimé ${formatKg(r.value)} kg (avant ${formatKg(r.previous)} kg)`;
  if (r.kind === "kg") return `${name} : ${formatKg(r.value)} kg (avant ${formatKg(r.previous)} kg)`;
  return `${name} : ${r.value} ${unitOf(ex?.kind ?? "pdc")} (avant ${r.previous})`;
}

function FinishedDialog({ w, records, byId, close, onSaveTemplate }: { w: Workout; records: NewRecord[]; byId: (id: string) => Exercise | undefined; close: () => void; onSaveTemplate: (name: string) => void }) {
  const s = workoutSummary(w, byId);
  const [name, setName] = useState(w.name);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <div className={styles.dlgHead}><h2>Séance terminée</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      <div className={styles.summary}>
        <div className={styles.stat}><span className={styles.lbl}>Durée</span><span className={styles.big}>{s.minutes} min</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Séries</span><span className={styles.big}>{s.sets}</span></div>
        {s.volume > 0 && <div className={styles.stat}><span className={styles.lbl}>Tonnage</span><span className={styles.big}>{formatTonnage(s.volume)}</span></div>}
      </div>
      {records.length > 0 && <><h3 className={styles.section} style={{ margin: "4px 0 0" }}>Nouveaux records</h3><ul className={styles.prs}>{records.map((r, i) => <li key={i}><Trophy size={14} className="ic" aria-hidden="true" /> {recordText(r, byId)}</li>)}</ul></>}
      {!saved ? (
        <form className={styles.form} onSubmit={e => { e.preventDefault(); if (name.trim()) { onSaveTemplate(name.trim()); setSaved(true); } }}>
          <label>Enregistrer comme modèle pour la refaire<input type="text" value={name} onChange={e => setName(e.target.value)} /></label>
          <div className={styles.acts}><button type="submit" className={styles.btn}>Enregistrer le modèle</button><button type="button" className={cx(styles.btn, styles.primary)} onClick={close}>Fermer</button></div>
        </form>
      ) : <button type="button" className={cx(styles.btn, styles.primary)} onClick={close}>Fermer</button>}
    </>
  );
}

/* ---------- Historique ---------- */
function weekLevels(per: Partial<Record<Muscle, number>>): Partial<Record<Muscle, Level>> {
  const l: Partial<Record<Muscle, Level>> = {};
  for (const m of MUSCLE_ORDER) { const v = per[m] ?? 0; l[m] = v >= 8 ? 2 : v > 0 ? 1 : 0; }
  return l;
}

function muscleTarget(v: number) { return v >= 20 ? styles.hi : v >= 10 ? styles.ok : undefined; }

function History({ history, byId, now, onOpen, onBackup }: { history: Workout[]; byId: (id: string) => Exercise | undefined; now: number; onOpen: (id: string) => void; onBackup: () => void }) {
  const week = inWeek(history, now);
  const totals = weeklyTotals(history, byId, now, 8);
  const perMuscle = setsPerMuscle(week, byId);
  const weekSum = week.reduce((a, w) => { const s = workoutSummary(w, byId); return { sets: a.sets + s.sets, volume: a.volume + s.volume, minutes: a.minutes + s.minutes }; }, { sets: 0, volume: 0, minutes: 0 });
  const maxCount = Math.max(1, ...totals.map(t => t.sets));
  const sorted = [...history].sort((a, b) => b.startedAt - a.startedAt);
  return (
    <>
      <div className={styles.head}>
        <div><h2>Historique</h2><p className={styles.lede}>{history.length ? `${history.length} séance${history.length > 1 ? "s" : ""} enregistrée${history.length > 1 ? "s" : ""}.` : "Tes séances terminées apparaîtront ici."}</p></div>
        <button type="button" className={styles.btn} onClick={onBackup}>Sauvegarde</button>
      </div>
      <div className={styles.summary}>
        <div className={styles.stat}><span className={styles.lbl}>Cette semaine</span><span className={styles.big}>{week.length} séance{week.length > 1 ? "s" : ""}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Séries</span><span className={styles.big}>{weekSum.sets}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Tonnage</span><span className={styles.big}>{formatTonnage(weekSum.volume)}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Temps</span><span className={styles.big}>{weekSum.minutes} min</span></div>
      </div>

      <h3 className={styles.section}>Séries par semaine</h3>
      <div className={styles.bars} role="img" aria-label={`Séries des 8 dernières semaines : ${totals.map(t => t.sets).join(", ")}`}>
        {totals.map((t, i) => (
          <div key={t.start} className={cx(styles.barCol, i === totals.length - 1 && styles.now)}>
            <b>{t.sets || ""}</b>
            <i style={{ height: `${(t.sets / maxCount) * 70}%` }} />
            <small>{dateFr(t.start, { day: "numeric", month: "numeric" })}</small>
          </div>
        ))}
      </div>

      <h3 className={styles.section}>Séries par muscle cette semaine</h3>
      <BodyMap levels={weekLevels(perMuscle)} label="Muscles travaillés cette semaine" legend={["8 séries ou plus", "Moins de 8 séries", "Pas travaillé"]} />
      <div className={styles.muscles} style={{ marginTop: 12 }}>
        {MUSCLE_ORDER.map(m => {
          const v = perMuscle[m] ?? 0;
          return (
            <div key={m} className={styles.mRow}>
              <span>{MUSCLES[m]}</span>
              <span className={styles.mBar}><i className={muscleTarget(v)} style={{ width: `${Math.min(100, (v / 20) * 100)}%` }} /></span>
              <b>{formatKg(Math.round(v * 2) / 2)}</b>
            </div>
          );
        })}
      </div>
      <p className={styles.muted}>Repère courant pour progresser : environ 10 à 20 séries par muscle et par semaine (vert dès 10). Une série compte pour moitié sur les muscles secondaires.</p>

      <h3 className={styles.section}>Séances</h3>
      {sorted.length === 0 ? <div className={styles.empty}>Aucune séance pour l'instant.</div> : (
        <div className={styles.hist}>
          {sorted.map(w => {
            const s = workoutSummary(w, byId);
            const prs = newRecords(w, history, byId).length;
            return (
              <button key={w.id} type="button" className={styles.histRow} onClick={() => onOpen(w.id)}>
                <span><strong>{w.name}</strong><span className={styles.muted}>{dateFr(w.startedAt)}</span></span>
                <span className={styles.meta}>
                  {s.minutes > 0 && <span className={styles.pill}>{s.minutes} min</span>}
                  <span className={styles.pill}>{s.sets} séries</span>
                  {s.volume > 0 && <span className={styles.pill}>{formatTonnage(s.volume)}</span>}
                  {prs > 0 && <span className={cx(styles.pill, styles.good)}><Trophy size={14} className="ic" aria-hidden="true" /> {prs}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function WorkoutDialog({ w, history, byId, close, onDelete, onRepeat }: { w?: Workout; history: Workout[]; byId: (id: string) => Exercise | undefined; close: () => void; onDelete: () => void; onRepeat: (w: Workout) => void }) {
  if (!w) return null;
  const s = workoutSummary(w, byId);
  const records = newRecords(w, history, byId);
  return (
    <>
      <div className={styles.dlgHead}><div style={{ marginRight: "auto" }}><h2>{w.name}</h2><span className={styles.muted}>{dateFr(w.startedAt)} · {s.minutes} min · {s.sets} séries{s.volume ? ` · ${formatTonnage(s.volume)}` : ""}</span></div><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      {records.length > 0 && <ul className={styles.prs}>{records.map((r, i) => <li key={i}><Trophy size={14} className="ic" aria-hidden="true" /> {recordText(r, byId)}</li>)}</ul>}
      <table className={styles.detail}><tbody>
        {w.items.map((it, i) => {
          const ex = byId(it.exId);
          return <tr key={i}><td><strong>{ex?.name ?? it.exId}</strong></td><td>{describeSets(it.sets.filter(x => !x.warm), ex?.kind ?? "charge")}{it.sets.some(x => x.warm) ? ` (+ ${it.sets.filter(x => x.warm).length} échauff.)` : ""}</td></tr>;
        })}
      </tbody></table>
      <div className={styles.acts}>
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={() => onRepeat(w)}>Refaire cette séance</button>
        <button type="button" className={cx(styles.btn, styles.danger)} style={{ flex: "none" }} onClick={onDelete}>Supprimer</button>
      </div>
    </>
  );
}

type Backup = { history: Workout[]; templates: Template[]; custom: Exercise[] };
function BackupDialog({ data, close, onImport }: { data: Backup; close: () => void; onImport: (d: Backup) => void }) {
  const [err, setErr] = useState("");
  const download = () => {
    const blob = new Blob([JSON.stringify({ app: "macrolens-muscu", version: 1, ...data }, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `muscu-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <>
      <div className={styles.dlgHead}><h2>Sauvegarde</h2><button className={styles.close} type="button" onClick={close} aria-label="Fermer">×</button></div>
      <p className={styles.tip}>Tes séances restent sur ce téléphone. Télécharge une sauvegarde de temps en temps, ou pour passer sur un autre appareil.</p>
      <div className={styles.acts}>
        <button type="button" className={cx(styles.btn, styles.primary)} onClick={download}>Télécharger ({data.history.length} séances)</button>
        <label className={styles.btn} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", flex: 1 }}>Importer un fichier
          <input type="file" accept="application/json,.json" style={{ display: "none" }} onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return;
            try {
              const d = JSON.parse(await f.text());
              if (d?.app !== "macrolens-muscu" || !Array.isArray(d.history)) throw new Error();
              if (!confirm(`Remplacer tes données par ce fichier (${d.history.length} séances) ?`)) return;
              onImport({ history: d.history, templates: Array.isArray(d.templates) ? d.templates : [], custom: Array.isArray(d.custom) ? d.custom : [] });
            } catch { setErr("Ce fichier n'est pas une sauvegarde Musculation."); }
          }} />
        </label>
      </div>
      {err && <p className={styles.muted} role="alert">{err}</p>}
    </>
  );
}
