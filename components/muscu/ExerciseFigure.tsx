import { memo } from "react";
import css from "@/components/muscu/figure.module.css";
import { DETAILS, type ExerciseDetail } from "@/data/exercise-details";
import { FIGURES } from "@/data/figures";
import { drawFigure, type Label, type Shape } from "@/lib/figure";
import { drawFeet, drawHands, type Plan } from "@/lib/placement";

// Dessins des exercices et schémas de placement. Tout est calculé, aucune image à télécharger :
// ça marche hors ligne et rien n'est sous licence.

const cache = new Map<string, ReturnType<typeof drawFigure>>();
function drawing(id: string) {
  const fig = Object.hasOwn(FIGURES, id) ? FIGURES[id] : undefined;
  if (!fig) return null;
  if (!cache.has(id)) cache.set(id, drawFigure(fig));
  return { fig, ...cache.get(id)! };
}
export const hasFigure = (id: string) => Object.hasOwn(FIGURES, id);

function Drawn({ shapes, labels = [], viewBox, title }: { shapes: Shape[]; labels?: Label[]; viewBox: string; title?: string }) {
  return (
    <svg className={css.fg} viewBox={viewBox} {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
      {shapes.map((s, i) => <path key={i} d={s.d} className={`fg-${s.c}`} />)}
      {labels.map((l, i) => <text key={i} x={l.x} y={l.y}>{l.t}</text>)}
    </svg>
  );
}
/** Le calcul se fait y vers le haut, le SVG y vers le bas. */
const flip = ([x0, y0, x1, y1]: [number, number, number, number]) => `${x0} ${-y1} ${x1 - x0} ${y1 - y0}`;
const ratio = ([x0, y0, x1, y1]: [number, number, number, number]) => (x1 - x0) / (y1 - y0);

/** Les positions de l'exercice, du départ à l'arrivée. */
export const ExerciseViews = memo(function ExerciseViews({ id, name }: { id: string; name: string }) {
  const d = drawing(id);
  if (!d) return null;
  const n = d.frames.length, columns = ratio(d.box) > 1.25 || n === 1 ? 1 : n === 4 ? 2 : n;
  return (
    <div className={css.views} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {d.frames.map((f, i) => {
        const t = d.fig.frames[i].t ?? "";
        return (
          <figure key={i} className={css.view}>
            <Drawn shapes={f.shapes} labels={f.labels} viewBox={flip(d.box)} title={`${name}, position ${i + 1} : ${t}`} />
            <figcaption>{n > 1 && !/^\d/.test(t) && <span className={css.no}>{i + 1}</span>}{t}</figcaption>
          </figure>
        );
      })}
    </div>
  );
});

function PlanView({ p, label }: { p: Plan; label: string }) {
  // Même largeur minimale partout, pour que mains et pieds gardent la même échelle d'un exercice à l'autre.
  const [x0, y0, x1, y1] = p.box, w = Math.max(x1 - x0, 150), mid = (x0 + x1) / 2;
  return (
    <figure className={css.plan}>
      <Drawn shapes={p.shapes} labels={p.labels} viewBox={`${mid - w / 2} ${y0} ${w} ${y1 - y0}`} title={`${label}. ${p.title}`} />
      <figcaption><strong>{label}</strong><br />{p.title}</figcaption>
    </figure>
  );
}

const rows = (d: ExerciseDetail): [string, string | undefined][] => {
  const spaced = d.hands && ["barreau", "barreaux", "sol"].includes(d.hands.on);
  return [
    [d.hands?.on === "sol" ? "Appui des mains" : d.hands ? "Prise" : "Mains", d.grip], [spaced ? "Écartement des mains" : "Bras", d.width], ["Pieds", d.stance], ["Corps", d.body],
    ["Amplitude", d.range], ["Tempo", d.tempo], ["Respiration", d.breath],
  ];
};

/** Mains, pieds et consignes précises. */
export const ExercisePlacement = memo(function ExercisePlacement({ id, heading, list }: { id: string; heading: string; list: string }) {
  const d = Object.hasOwn(DETAILS, id) ? DETAILS[id] : undefined;
  if (!d) return null;
  return (
    <>
      {(d.hands || d.feet) && <div className={css.plans}>
        {d.hands && <PlanView p={drawHands(d.hands)} label="Tes mains" />}
        {d.feet && <PlanView p={drawFeet(d.feet)} label="Tes pieds" />}
      </div>}
      <h3 className={heading} style={{ margin: "4px 0 0" }}>Placement</h3>
      <dl className={css.rows}>{rows(d).map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3 className={heading} style={{ margin: "4px 0 0" }}>Erreurs à éviter</h3>
      <ul className={list}>{d.errors.map(e => <li key={e}>{e}</li>)}</ul>
    </>
  );
});

/** Pendant la séance : départ, arrivée et l'essentiel du placement en une ligne. */
export const ExerciseBrief = memo(function ExerciseBrief({ id, name, onOpen }: { id: string; name: string; onOpen: (id: string) => void }) {
  const d = drawing(id);
  if (!d) return null;
  const frames = d.frames.length > 1 ? [d.frames[0], d.frames[d.frames.length - 1]] : d.frames;
  const wide = ratio(d.box) > 1.25 || frames.length === 1;
  return (
    <button type="button" className={css.brief} onClick={() => onOpen(id)} aria-label={`Voir les images et le placement : ${name}`}>
      <span className={css.thumbs} style={{ gridTemplateColumns: wide ? "1fr" : "1fr 1fr" }}>
        {frames.map((f, i) => <Drawn key={i} shapes={f.shapes} viewBox={flip(d.box)} />)}
      </span>
      <span className={css.briefText}>{DETAILS[id]?.short}<span className={css.more}>Images et placement</span></span>
    </button>
  );
});
