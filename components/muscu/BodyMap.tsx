import type { Muscle } from "@/data/exercises";

// Schéma du corps dessiné pour Macrolens (face et dos), sans image extérieure.
// Chaque zone est un tracé SVG ; la moitié gauche est dessinée puis recopiée en miroir.

export type Level = 0 | 1 | 2; // 0 : pas sollicité, 1 : secondaire, 2 : principal

type Shape = { m: Muscle; d: string };

const FRONT: Shape[] = [
  { m: "trapezes", d: "M99,57 L92,57 Q84,63 74,68 L95,69 Z" },
  { m: "epaules", d: "M73,69 Q59,68 53,80 Q49,93 52,106 Q60,97 66,89 Q72,79 79,72 Z" },
  { m: "pecs", d: "M98,73 L80,73 Q67,82 63,98 Q67,112 84,114 Q96,114 98,108 Z" },
  { m: "biceps", d: "M52,110 Q46,124 46,140 Q49,150 56,149 Q62,134 62,114 Q58,105 52,110 Z" },
  { m: "avantbras", d: "M46,153 Q40,173 38,196 L47,198 Q55,177 58,154 Z" },
  { m: "abdos", d: "M98,118 L86,118 Q83,150 85,181 Q90,194 98,197 Z" },
  { m: "abdos", d: "M83,117 Q70,118 67,130 Q66,160 72,182 L82,186 Q80,150 83,117 Z" },
  { m: "psoas", d: "M70,186 L83,190 Q88,197 96,201 Q88,203 83,209 Q80,200 65,203 Q66,193 70,186 Z" },
  { m: "quadriceps", d: "M81,203 Q67,204 63,222 Q60,260 70,292 L90,296 Q95,280 95,262 Q86,240 81,212 Z" },
  { m: "adducteurs", d: "M98,205 Q89,207 83,213 Q87,240 95,262 L98,262 Z" },
  { m: "mollets", d: "M68,307 Q62,330 66,360 L73,369 L79,367 Q83,336 82,307 Z" },
];

const BACK: Shape[] = [
  { m: "trapezes", d: "M99,51 L92,56 Q81,64 71,70 Q86,76 92,96 L99,112 Z" },
  { m: "epaules", d: "M71,70 Q59,68 53,80 Q49,93 52,106 Q60,97 66,89 Q72,80 78,74 Z" },
  { m: "dos", d: "M91,99 Q81,83 71,78 Q63,93 64,112 Q70,138 84,156 L98,160 L98,116 Z" },
  { m: "triceps", d: "M52,108 Q46,124 48,142 Q54,150 58,147 Q62,129 62,111 Z" },
  { m: "avantbras", d: "M47,153 Q40,173 38,196 L47,198 Q55,177 58,154 Z" },
  { m: "lombaires", d: "M98,163 L86,161 Q84,177 86,190 L98,192 Z" },
  { m: "fessiers", d: "M98,196 Q80,192 68,200 Q60,216 66,234 Q82,244 98,238 Z" },
  { m: "ischios", d: "M65,239 Q58,265 66,294 L92,296 Q96,266 96,243 Q81,247 65,239 Z" },
  { m: "mollets", d: "M67,305 Q58,323 62,344 Q68,357 76,353 Q85,340 86,321 Q84,306 80,302 Z" },
];

/** Silhouette d'une moitié de corps (tête et cou dessinés à part). */
const HALF = "M100,50 L92,50 L92,57 Q78,61 67,67 Q52,71 48,90 Q44,110 44,140 Q38,170 34,200 Q32,214 40,219 Q48,215 50,201 Q58,177 60,151 Q64,131 64,120 Q64,152 70,184 Q62,200 60,222 Q56,262 66,300 Q58,330 63,364 Q61,383 70,389 L84,389 Q85,374 84,360 Q90,330 88,300 Q96,270 98,232 L100,232 Z";

function Figure({ shapes, levels, title }: { shapes: Shape[]; levels: Partial<Record<Muscle, Level>>; title: string }) {
  const MIRROR = "translate(200,0) scale(-1,1)";
  const muscles = shapes.map((s, i) => <path key={i} d={s.d} className={`bm-m bm-l${levels[s.m] ?? 0}`} />);
  return (
    <figure className="bm-fig">
      <svg viewBox="28 6 144 390" role="img" aria-label={title}>
        <ellipse cx="100" cy="30" rx="16" ry="20" className="bm-skin" />
        <path d={HALF} className="bm-skin" />
        <path d={HALF} className="bm-skin" transform={MIRROR} />
        {/* Cache la couture au milieu du corps entre les deux moitiés. */}
        <rect x="97" y="50.6" width="6" height="178" className="bm-seam" />
        <g>{muscles}</g>
        <g transform={MIRROR}>{muscles}</g>
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

export default function BodyMap({ levels, label, legend = ["Très sollicité", "Sollicité", "Peu ou pas"] }: { levels: Partial<Record<Muscle, Level>>; label?: string; legend?: [string, string, string] }) {
  return (
    <div className="bm" aria-label={label}>
      <style>{CSS}</style>
      <Figure shapes={FRONT} levels={levels} title="Face" />
      <Figure shapes={BACK} levels={levels} title="Dos" />
      <div className="bm-legend" aria-hidden="true">
        <span><i className="bm-l2" />{legend[0]}</span>
        <span><i className="bm-l1" />{legend[1]}</span>
        <span><i className="bm-l0" />{legend[2]}</span>
      </div>
    </div>
  );
}

const CSS = `
.bm { --bm-skin: var(--ml-soft); --bm-line: var(--ml-line); --bm-0: #c2cdba; --bm-1: var(--ml-carb); --bm-2: var(--ml-prot);
  display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; align-items: end; max-width: 300px; margin: 0 auto; width: 100%; }
html[data-theme="dark"] .bm { --bm-0: #46533f; }
.bm-fig { margin: 0; text-align: center; min-width: 0; }
.bm-fig svg { width: 100%; height: auto; display: block; }
.bm-fig figcaption { font-size: 13px; color: var(--muted, #667); margin-top: 2px; }
.bm-seam { fill: var(--bm-skin); }
.bm-skin { fill: var(--bm-skin); stroke: var(--bm-line); stroke-width: 1; stroke-linejoin: round; }
.bm-m { stroke: var(--bm-skin); stroke-width: 1.2; stroke-linejoin: round; transition: fill .2s; }
.bm-l0 { fill: var(--bm-0); background: var(--bm-0); }
.bm-l1 { fill: var(--bm-1); background: var(--bm-1); }
.bm-l2 { fill: var(--bm-2); background: var(--bm-2); }
.bm-legend { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; font-size: 13px; color: var(--muted, #667); }
.bm-legend span { display: inline-flex; align-items: center; gap: 5px; }
.bm-legend i { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
`;
