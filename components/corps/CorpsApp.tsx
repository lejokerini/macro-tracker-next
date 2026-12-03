"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "@/app/corps/corps.module.css";
import { FICHES, PIONNIERS, QUIZ, SOURCE, SPORTS } from "@/data/corps";
import {
  AVERAGE_FAT, ESSENTIAL_FAT, LEVEL_LABEL, bmi, bmiClass, goalWeight, lossPlan, parseDecimal, waistRisk, whr, whrRisk,
  type Level, type Sex,
} from "@/lib/body-comp";

// Corps & poids : composition corporelle et contrôle du poids (McArdle, Katch et Katch, chap. 13 et 14).
// Les mesures saisies restent sur le téléphone ; le profil Macrolens actif sert à préremplir.

type View = "mesures" | "fiches" | "quiz" | "pionniers";
const VIEWS: { v: View; label: string }[] = [
  { v: "mesures", label: "Mesures" },
  { v: "fiches", label: "Fiches" },
  { v: "quiz", label: "Quiz" },
  { v: "pionniers", label: "Pionniers" },
];

type Inputs = { sex: Sex; age: string; height: string; weight: string; waist: string; hip: string; bf: string; target: string };
const EMPTY: Inputs = { sex: "homme", age: "", height: "", weight: "", waist: "", hip: "", bf: "", target: "" };

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const fr = (x: number) => String(x).replace(".", ",");

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem("corps-" + key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown) { try { localStorage.setItem("corps-" + key, JSON.stringify(v)); } catch {} }

/** Reprend sexe, âge, taille, poids et % de gras du profil Macrolens actif. */
function fromProfile(): Partial<Inputs> {
  try {
    const raw = localStorage.getItem("macro-tracker-next-v3");
    if (!raw) return {};
    const s = JSON.parse(raw) as { profiles?: { id: string; sex?: Sex; age?: number; heightCm?: number; weightKg?: number; bodyFatPct?: number }[]; activeProfileId?: string };
    const p = s.profiles?.find(x => x.id === s.activeProfileId) ?? s.profiles?.[0];
    if (!p) return {};
    const out: Partial<Inputs> = {};
    if (p.sex) out.sex = p.sex;
    if (p.age) out.age = String(p.age);
    if (p.heightCm) out.height = String(p.heightCm);
    if (p.weightKg) out.weight = String(p.weightKg);
    if (p.bodyFatPct) out.bf = String(p.bodyFatPct);
    return out;
  } catch { return {}; }
}

export default function CorpsApp() {
  const [view, setViewState] = useState<View>("mesures");
  const [inp, setInp] = useState<Inputs>(EMPTY);

  useEffect(() => {
    const stored = load<Partial<Inputs> | null>("inputs", null);
    setInp({ ...EMPTY, ...fromProfile(), ...(stored ?? {}) });
    const h = location.hash.slice(1) as View;
    if (VIEWS.some(x => x.v === h)) setViewState(h);
  }, []);

  const go = (v: View) => { setViewState(v); history.replaceState(null, "", "#" + v); window.scrollTo(0, 0); };
  const set = (patch: Partial<Inputs>) => { const n = { ...inp, ...patch }; setInp(n); save("inputs", n); };

  return (
    <div className={styles.root}>
      <header className={styles.top}>
        <div className={cx(styles.wrap, styles.topbar)}>
          <div className={styles.brand}>
            <Link href="/app" className={styles.back} aria-label="Retour à Macrolens">←</Link>
            <h1>Corps & poids</h1><span>composition corporelle et contrôle du poids</span>
          </div>
          <nav className={styles.tabs} aria-label="Sections">
            {VIEWS.map(x => <button key={x.v} type="button" aria-current={view === x.v ? "page" : undefined} onClick={() => go(x.v)}>{x.label}</button>)}
          </nav>
        </div>
      </header>
      <main className={cx(styles.wrap, styles.main)}>
        {view === "mesures" && <Mesures inp={inp} set={set} />}
        {view === "fiches" && <Fiches />}
        {view === "quiz" && <Quiz />}
        {view === "pionniers" && <Pionniers />}
        <p className={styles.source}>Source : {SOURCE} Contenu reformulé pour le coaching. Ces calculs ne remplacent pas un avis médical.</p>
      </main>
    </div>
  );
}

function Field({ label, value, onChange, unit }: { label: string; value: string; onChange: (v: string) => void; unit?: string }) {
  return (
    <label className={styles.field}>
      {label}{unit ? ` (${unit})` : ""}
      <input type="text" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

function Badge({ level }: { level: Level }) {
  return <span className={cx(styles.badge, styles["lv-" + level])}>Risque {LEVEL_LABEL[level].toLowerCase()}</span>;
}

function Mesures({ inp, set }: { inp: Inputs; set: (p: Partial<Inputs>) => void }) {
  const n = (s: string) => parseDecimal(s) ?? 0;
  const imc = bmi(n(inp.weight), n(inp.height));
  const cls = imc != null ? bmiClass(imc) : null;
  const wRisk = waistRisk(inp.sex, n(inp.waist));
  const ratio = whr(n(inp.waist), n(inp.hip));
  const rRisk = ratio != null ? whrRisk(inp.sex, n(inp.age), ratio) : null;
  const goal = goalWeight(n(inp.weight), n(inp.bf), n(inp.target), inp.sex);
  const plan = goal && goal.change > 0 ? lossPlan(n(inp.weight), goal.change) : null;
  const [avgLo, avgHi] = AVERAGE_FAT[inp.sex];

  return (
    <>
      <div className={styles.head}>
        <h2>Mesures</h2>
        <p className={styles.lede}>Saisis les mesures de ton client (ou les tiennes). Le profil Macrolens actif préremplit ce qu&apos;il connaît. Tout reste sur ce téléphone.</p>
      </div>
      <div className={styles.grid}>
        <section className={styles.card}>
          <span className={styles.cat}>Profil</span>
          <div className={styles.seg} role="group" aria-label="Sexe">
            {(["homme", "femme"] as Sex[]).map(s => <button key={s} type="button" aria-pressed={inp.sex === s} onClick={() => set({ sex: s })}>{s === "homme" ? "Homme" : "Femme"}</button>)}
          </div>
          <div className={styles.fields}>
            <Field label="Âge" unit="ans" value={inp.age} onChange={v => set({ age: v })} />
            <Field label="Taille" unit="cm" value={inp.height} onChange={v => set({ height: v })} />
            <Field label="Poids" unit="kg" value={inp.weight} onChange={v => set({ weight: v })} />
          </div>
        </section>

        <section className={styles.card}>
          <span className={styles.cat}>Indice de masse corporelle</span>
          {imc != null && cls ? (
            <div className={styles.result}>
              <div className={styles.row}><span className={styles.big}>{fr(imc)}</span><b>{cls.label}</b></div>
              <span className={styles.hint}>{cls.risk}. Ne distingue pas le muscle du gras : un sportif très musclé peut sortir en surpoids.</span>
            </div>
          ) : <span className={styles.hint}>Renseigne la taille et le poids.</span>}
        </section>

        <section className={styles.card}>
          <span className={styles.cat}>Répartition du gras</span>
          <div className={styles.fields}>
            <Field label="Tour de taille" unit="cm" value={inp.waist} onChange={v => set({ waist: v })} />
            <Field label="Tour de hanches" unit="cm" value={inp.hip} onChange={v => set({ hip: v })} />
          </div>
          {wRisk && (
            <div className={styles.result}>
              <div className={styles.row}><span>Tour de taille</span><Badge level={wRisk} /></div>
              <span className={styles.hint}>Risque élevé au-delà de {inp.sex === "homme" ? "102" : "88"} cm, accru dès {inp.sex === "homme" ? "94" : "80"} cm.</span>
              {ratio != null && (rRisk
                ? <div className={styles.row}><span>Taille/hanches : <b>{fr(ratio)}</b></span><Badge level={rRisk} /></div>
                : <span className={styles.hint}>Taille/hanches : {fr(ratio)}. Indique l&apos;âge (18 ans et plus) pour situer le risque.</span>)}
            </div>
          )}
          <span className={styles.hint}>Taille : au plus fin de l&apos;abdomen, debout, relâché. Hanches : au plus large des fesses, pieds joints.</span>
        </section>

        <section className={styles.card}>
          <span className={styles.cat}>Poids cible</span>
          <div className={styles.fields}>
            <Field label="Gras actuel" unit="%" value={inp.bf} onChange={v => set({ bf: v })} />
            <Field label="Gras visé" unit="%" value={inp.target} onChange={v => set({ target: v })} />
          </div>
          {goal ? (
            <div className={styles.result}>
              <div className={styles.row}><span className={styles.big}>{fr(goal.goalWeight)} kg</span><span className={styles.hint}>à masse maigre constante</span></div>
              <span>Masse grasse {fr(goal.fatMass)} kg · masse maigre {fr(goal.leanMass)} kg</span>
              <span>{goal.change > 0 ? <>Gras à perdre : <b>{fr(goal.change)} kg</b></> : goal.change < 0 ? <>Poids à prendre : <b>{fr(-goal.change)} kg</b>, à vérifier qu&apos;il s&apos;agit surtout de muscle</> : "Objectif déjà atteint"}</span>
              {goal.belowEssential && <span className={styles.warn}>Objectif sous le gras essentiel ({ESSENTIAL_FAT[inp.sex]} %). Ce n&apos;est pas un objectif sûr.</span>}
            </div>
          ) : <span className={styles.hint}>Renseigne le poids, le % de gras (pince, ruban ou balance) et l&apos;objectif. Moyenne du jeune adulte : {avgLo} à {avgHi} %.</span>}
        </section>

        {plan && goal && (
          <section className={styles.card}>
            <span className={styles.cat}>Rythme de perte</span>
            <div className={styles.result}>
              <div className={styles.row}><span className={styles.big}>{plan.weeks[0]} à {plan.weeks[1]} sem.</span></div>
              <span>À {fr(plan.weeklyKg[0])} à {fr(plan.weeklyKg[1])} kg par semaine, soit un déficit d&apos;environ {plan.dailyDeficit[0]} à {plan.dailyDeficit[1]} kcal par jour.</span>
              <span className={styles.hint}>Première étape conseillée : perdre 5 à 15 % du poids de départ, soit {fr(plan.firstStep[0])} à {fr(plan.firstStep[1])} kg. Mieux vaut manger un peu moins et bouger plus que couper fort : au-delà, on perd du muscle et le métabolisme ralentit.</span>
            </div>
          </section>
        )}
      </div>

      <div className={styles.tablewrap}>
        <h3>Taux de gras des sportifs de haut niveau</h3>
        <table className={styles.table}>
          <thead><tr><th>Sport</th><th>Hommes</th><th>Femmes</th></tr></thead>
          <tbody>{SPORTS.map(s => <tr key={s.sport}><td>{s.sport}</td><td>{s.homme}</td><td>{s.femme}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

function Fiches() {
  const [ch, setCh] = useState<0 | 13 | 14>(0);
  const list = FICHES.filter(f => !ch || f.chapitre === ch);
  return (
    <>
      <div className={styles.head}>
        <h2>Fiches</h2>
        <p className={styles.lede}>L&apos;essentiel des chapitres sur la composition corporelle et le contrôle du poids, avec à chaque fois ce que ça change en séance.</p>
      </div>
      <div className={styles.seg} role="group" aria-label="Chapitre" style={{ marginBottom: 16 }}>
        <button type="button" aria-pressed={ch === 0} onClick={() => setCh(0)}>Toutes</button>
        <button type="button" aria-pressed={ch === 13} onClick={() => setCh(13)}>Composition corporelle</button>
        <button type="button" aria-pressed={ch === 14} onClick={() => setCh(14)}>Contrôle du poids</button>
      </div>
      <div className={styles.grid}>
        {list.map(f => (
          <article key={f.id} className={styles.card}>
            <span className={styles.cat}>Chapitre {f.chapitre}</span>
            <h3>{f.titre}</h3>
            <ul>{f.points.map(p => <li key={p}>{p}</li>)}</ul>
            <div className={styles.tip}><b>Sur le terrain : </b>{f.terrain}</div>
          </article>
        ))}
      </div>
    </>
  );
}

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  useEffect(() => { setAnswers(load<Record<number, boolean>>("quiz", {})); }, []);
  const answer = (i: number, v: boolean) => { const n = { ...answers, [i]: v }; setAnswers(n); save("quiz", n); };
  const reset = () => { setAnswers({}); save("quiz", {}); };
  const done = Object.keys(answers).length;
  const good = QUIZ.filter((q, i) => answers[i] === q.vrai).length;
  return (
    <>
      <div className={styles.head}>
        <h2>Vrai ou faux ?</h2>
        <p className={styles.lede}>{QUIZ.length} affirmations sur le gras, le poids et l&apos;activité. Pratique pour toi, ou pour casser les idées reçues d&apos;un client au premier rendez-vous.</p>
      </div>
      <div className={styles.quizTop}>
        <button type="button" className={styles.btn} onClick={reset}>Recommencer</button>
        <span className={styles.score}>{good} / {done} juste{good > 1 ? "s" : ""}{done < QUIZ.length ? ` · ${QUIZ.length - done} restante${QUIZ.length - done > 1 ? "s" : ""}` : ""}</span>
      </div>
      <div className={styles.qlist}>
        {QUIZ.map((q, i) => {
          const a = answers[i];
          const answered = a !== undefined;
          const btn = (v: boolean) => cx(answered && v === q.vrai && styles.right, answered && a === v && v !== q.vrai && styles.wrong);
          return (
            <div key={i} className={styles.q}>
              <p>{i + 1}. {q.affirmation}</p>
              <div className={styles.answers}>
                <button type="button" className={btn(true)} disabled={answered} onClick={() => answer(i, true)}>Vrai</button>
                <button type="button" className={btn(false)} disabled={answered} onClick={() => answer(i, false)}>Faux</button>
              </div>
              {answered && <span className={styles.expl}><b>{q.vrai ? "Vrai" : "Faux"}. </b>{q.explication}</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Pionniers() {
  return (
    <>
      <div className={styles.head}>
        <h2>Pionniers</h2>
        <p className={styles.lede}>Cinq chercheurs dont le travail est derrière ce que tu fais en salle et en nutrition.</p>
      </div>
      <div className={styles.people}>
        {PIONNIERS.map(p => (
          <article key={p.nom} className={styles.card}>
            <span className={styles.cat}>{p.titre}</span>
            <h3>{p.nom} <span className={styles.dates}>({p.dates})</span></h3>
            {p.texte.map(t => <p key={t}>{t}</p>)}
            <div className={styles.tip}><b>À retenir : </b>{p.aRetenir}</div>
          </article>
        ))}
      </div>
    </>
  );
}
