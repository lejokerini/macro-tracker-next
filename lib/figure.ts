// Dessine un mannequin articulé (exercices de l'onglet Muscu) à partir d'une pose, sans image
// extérieure. Unités proches du centimètre, y vers le haut, sol à y = 0. Une main ou un pied se
// place par sa cible (barreau, sol) : les angles du coude et du genou sont calculés.
// Logique pure, testée dans figure.test.ts ; l'affichage est dans components/muscu/ExerciseFigure.tsx.

export type Pt = [number, number];
/** to : cible de la main ou de la cheville ; b : côté de la pliure (1 ou -1) ; s : raccourci quand le membre vient vers nous. */
export type Limb = { to: Pt; b?: 1 | -1; s?: number };
export type Leg = Limb & { /** Direction du pied, en degrés (0 = vers la droite). */ f?: number };
export type Pose = {
  hip: Pt;
  /** Direction bassin vers épaules, en degrés (90 = debout). */
  t: number;
  /** Rondeur du dos, en unités (positif = vers la gauche du sens de marche). */
  bow?: number;
  /** Tête, en degrés par rapport au buste. */
  h?: number;
  /** Longueur du cou : plus court quand les épaules montent vers les oreilles. */
  neck?: number;
  /** Profil : 1 regarde à droite, -1 à gauche. */
  face?: 1 | -1;
  /** De profil : bras et jambe proches (n) et éloignés (f). De face : côté droit (n) et gauche (f) de l'image. */
  an: Limb; af?: Limb; ln: Leg; lf?: Leg;
};
export type Prop =
  | { k: "kb"; at: Pt; /** Direction poignée vers boule, en degrés. */ d?: number; back?: boolean }
  | { k: "arrow"; pts: [Pt, Pt] | [Pt, Pt, Pt] }
  | { k: "dim"; a: Pt; b: Pt; t: string; off?: number }
  | { k: "text"; at: Pt; t: string }
  | { k: "chair"; at: Pt };
/** t : légende courte sous la vue. */
export type Frame = { p: Pose; props?: Prop[]; t?: string };
export type Figure = {
  view: "side" | "front" | "back";
  /** Profil : position du mur et côté où se trouve la personne (1 = à droite du mur). */
  wall?: { x: number; side: 1 | -1 };
  /** De face : espalier en échelle derrière la personne, x du centre. */
  ladder?: number;
  mat?: [number, number];
  vest?: boolean;
  /** Vue de dessus : pas de sol. */
  top?: boolean;
  frames: Frame[];
};

export type Shape = { d: string; c: string };
export type Label = { x: number; y: number; t: string };
export type Drawing = { shapes: Shape[]; labels: Label[]; box: [number, number, number, number]; /** Écart maximal entre une main ou un pied et sa cible. */ miss: number };

export const BODY = { torso: 50, neck: 9, head: 10.5, uarm: 28, farm: 26, thigh: 42, shin: 40, foot: 17, sole: 5, shoulders: 19, hips: 9 };
/** Espalier : un barreau tous les 15, le plus haut dépasse. */
export const RUNG = { step: 15, count: 15, out: 9, topOut: 16 };
export const rung = (n: number): number => n * RUNG.step;

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const dir = (d: number): Pt => [Math.cos(rad(d)), Math.sin(rad(d))];
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** Articulation du milieu (coude, genou) et extrémité atteinte, pour deux segments de longueurs l1 et l2. */
export function reach(from: Pt, to: Pt, l1: number, l2: number, bend: number): { mid: Pt; end: Pt; miss: number } {
  const d = dist(from, to) || 0.001;
  const u: Pt = [(to[0] - from[0]) / d, (to[1] - from[1]) / d];
  const c = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + c * c) / (2 * c);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { mid: [from[0] + u[0] * a - u[1] * h * bend, from[1] + u[1] * a + u[0] * h * bend], end: add(from, u, c), miss: Math.abs(d - c) };
}

/** Contour d'un segment arrondi entre deux cercles de rayons différents. */
function capsule(a: Pt, r1: number, b: Pt, r2: number): string {
  const d = dist(a, b);
  if (d <= Math.abs(r1 - r2) + 0.01) { const [p, r] = r1 > r2 ? [a, r1] : [b, r2]; return circle(p, r); }
  const base = Math.atan2(b[1] - a[1], b[0] - a[0]), off = Math.acos((r1 - r2) / d);
  const at = (p: Pt, r: number, t: number): Pt => [p[0] + r * Math.cos(t), p[1] + r * Math.sin(t)];
  const p1 = at(a, r1, base + off), p2 = at(b, r2, base + off), p3 = at(b, r2, base - off), p4 = at(a, r1, base - off);
  return `M${n(p1[0])},${n(-p1[1])}L${n(p2[0])},${n(-p2[1])}A${r2},${r2} 0 ${off * 2 > Math.PI ? 1 : 0} 1 ${n(p3[0])},${n(-p3[1])}L${n(p4[0])},${n(-p4[1])}A${r1},${r1} 0 ${Math.PI * 2 - off * 2 > Math.PI ? 1 : 0} 1 ${n(p1[0])},${n(-p1[1])}Z`;
}
function circle(p: Pt, r: number): string {
  return `M${n(p[0] - r)},${n(-p[1])}a${r},${r} 0 1 0 ${r * 2},0a${r},${r} 0 1 0 ${-r * 2},0Z`;
}
const poly = (pts: Pt[], close = true) => pts.map((p, i) => `${i ? "L" : "M"}${n(p[0])},${n(-p[1])}`).join("") + (close ? "Z" : "");

/** Un membre : tous les contours d'abord, puis les remplissages, pour des articulations propres. */
function group(parts: Shape[]): Shape[] {
  return [...parts.map(s => ({ d: s.d, c: "o" })), ...parts];
}

export function drawFrame(fig: Figure, frame: Frame): Drawing {
  const { p } = frame, B = BODY, side = fig.view === "side";
  const face = p.face ?? 1;
  const shapes: Shape[] = [], labels: Label[] = [];
  let miss = 0;
  const up = dir(p.t), perp: Pt = [-up[1], up[0]];
  const bow = p.bow ?? 0;
  const spine = (k: number): Pt => add(add(p.hip, up, B.torso * k), perp, bow * 4 * k * (1 - k));
  const neckDir = dir(p.t + (p.h ?? 0));
  const shoulder = spine(1), neckTop = add(shoulder, neckDir, p.neck ?? B.neck), head = add(neckTop, neckDir, B.head * 0.85);
  // De face, les épaules et les hanches sont écartées de part et d'autre de la colonne.
  const sh = (s: 1 | -1): Pt => (side ? add(shoulder, up, -4) : add(add(shoulder, up, -4), perp, -B.shoulders * s));
  const hp = (s: 1 | -1): Pt => (side ? p.hip : add(p.hip, perp, -B.hips * s));

  const arm = (l: Limb, s: 1 | -1, far: boolean): Shape[] => {
    const k = l.s ?? 1, r = reach(sh(s), l.to, B.uarm * k, B.farm * k, l.b ?? (side ? -face : s));
    miss = Math.max(miss, r.miss);
    const skin = far ? "s2" : "s", u = lerp(sh(s), r.mid, 0.55), fore = lerp(r.mid, r.end, 0.3);
    return group([
      { d: capsule(sh(s), 6, r.mid, 5), c: skin },
      { d: capsule(r.mid, 5, fore, 5.4), c: skin }, { d: capsule(fore, 5.4, r.end, 3.4), c: skin },
      { d: circle(r.end, 4.6), c: skin },
      { d: capsule(sh(s), 7.6, u, 6.6), c: far ? "t2" : "t" },
    ]);
  };
  const leg = (l: Leg, s: 1 | -1, far: boolean): Shape[] => {
    const k = l.s ?? 1, r = reach(hp(s), l.to, B.thigh * k, B.shin * k, l.b ?? (side ? face : s));
    miss = Math.max(miss, r.miss);
    const skin = far ? "s2" : "s", calf = lerp(r.mid, r.end, 0.32), half = lerp(hp(s), r.mid, 0.58);
    const fdir = dir(l.f ?? (side ? (face === 1 ? 0 : 180) : -90)), fl = side ? 1 : 0.45;
    const down: Pt = side ? [fdir[1] * face, -fdir[0] * face] : [0, 0];
    const flat = !side && l.f === undefined && !fig.top;
    const heel = flat ? add(r.end, [0, -0.5]) : add(add(r.end, fdir, -4 * fl), down, 1.6), toe = flat ? add(r.end, [3 * s, -1]) : add(add(r.end, fdir, B.foot * fl), down, 2.6);
    return group([
      { d: capsule(hp(s), 9.4, r.mid, 6.4), c: skin },
      { d: capsule(r.mid, 6.4, calf, 6.6), c: skin }, { d: capsule(calf, 6.6, r.end, 3.6), c: skin },
      { d: capsule(heel, 4.2, toe, flat ? 5 : 2.8), c: far ? "k2" : "k" },
      { d: capsule(hp(s), 10.4, half, 9), c: far ? "p2" : "p" },
    ]);
  };

  const torso: Shape[] = side
    ? group([
        { d: capsule(shoulder, 5, neckTop, 4.6), c: "s" },
        { d: capsule(spine(0.02), 10.4, spine(0.4), 9.6), c: "t" }, { d: capsule(spine(0.4), 9.6, spine(0.76), 12.2), c: "t" }, { d: capsule(spine(0.76), 12.2, spine(0.95), 8.4), c: "t" },
        { d: capsule(spine(-0.02), 10.6, spine(0.1), 10.2), c: "p" },
      ])
    : group([
        { d: capsule(shoulder, 5.4, neckTop, 5), c: "s" },
        { d: capsule(sh(1), 7.4, sh(-1), 7.4), c: "t" },
        { d: poly([add(sh(1), up, 3), add(sh(-1), up, 3), add(add(spine(0.35), perp, 14), up, 0), add(spine(0), perp, 14.5), add(spine(0), perp, -14.5), add(spine(0.35), perp, -14)]), c: "t" },
        { d: capsule(hp(1), 9.6, hp(-1), 9.6), c: "p" },
      ]);
  const vest: Shape[] = !fig.vest ? [] : side
    ? [{ d: capsule(spine(0.44), 10.6, spine(0.8), 12.8), c: "v" }]
    : [{ d: poly([add(add(spine(0.9), perp, 13), up, 2), add(add(spine(0.9), perp, -13), up, 2), add(spine(0.38), perp, -13.5), add(spine(0.38), perp, 13.5)]), c: "v" }];
  const hp2 = add(head, neckDir, 1.2);
  const look: Pt = side ? [neckDir[1] * face, -neckDir[0] * face] : [0, 0];
  const headShapes: Shape[] = side
    ? group([
        { d: circle(head, B.head), c: "s" }, { d: capsule(add(head, look, B.head - 2), 2.4, add(add(head, look, B.head), neckDir, -1), 1.8), c: "s" },
      ]).concat([{ d: hair(head, neckDir, look, B.head), c: "h" }, { d: circle(add(head, look, -1), 1.9), c: "s2" }])
    : group([{ d: circle(head, B.head), c: fig.view === "back" ? "h" : "s" }]).concat(fig.view === "back" ? [] : [
        { d: cap(hp2, neckDir, B.head), c: "h" },
        ...[3.6, -3.6].map(o => ({ d: circle(add(add(head, neckDir, -1), perp, o), 1.1), c: "h" })),
      ]);

  // Décor
  if (!fig.top) shapes.push({ d: "M-400,0H900V60H-400Z", c: "g" });
  if (fig.mat) {
    const [a, b] = fig.mat, low = fig.top ? -14 : -1, high = fig.top ? 186 : 2;
    shapes.push({ d: poly([[a, low], [b, low], [b, high], [a, high]]), c: fig.top ? "mat2" : "mat" });
  }
  if (fig.wall) {
    const { x, side: s } = fig.wall, top = rung(RUNG.count) + 8;
    shapes.push({ d: poly([[x, -1], [x - 7 * s, -1], [x - 7 * s, top], [x, top]]), c: "w" });
    shapes.push({ d: poly([[x + 2 * s, 0], [x + 6 * s, 0], [x + 6 * s, top - 3], [x + 2 * s, top - 3]]), c: "u" });
    for (let i = 1; i <= RUNG.count; i++) {
      const c = wallRung(fig.wall, i);
      if (i === RUNG.count) shapes.push({ d: capsule([x + 4 * s, c[1]], 1.6, c, 1.6), c: "u" });
      shapes.push({ d: circle(c, 2.5), c: "r" });
    }
  }
  if (fig.ladder !== undefined) {
    const x = fig.ladder, top = rung(RUNG.count) + 8;
    for (let i = 1; i <= RUNG.count; i++) shapes.push({ d: capsule([x - 46, rung(i)], 1.9, [x + 46, rung(i)], 1.9), c: "r" });
    for (const s of [-1, 1]) shapes.push({ d: poly([[x + 44 * s, 0], [x + 50 * s, 0], [x + 50 * s, top], [x + 44 * s, top]]), c: "u" });
  }
  const props = frame.props ?? [];
  const kb = (at: Pt, d = -90): Shape[] => {
    const u = dir(d), v: Pt = [-u[1], u[0]], ball = add(at, u, 13.5);
    const h = [add(add(at, u, 9), v, 5.4), add(at, v, 5), add(at, v, -5), add(add(at, u, 9), v, -5.4)];
    return [{ d: poly(h, false), c: "kh" }, ...group([{ d: circle(ball, 8), c: "kb" }]), { d: circle(add(ball, [-2.4, 2.6]), 2), c: "ki" }];
  };
  for (const q of props) if (q.k === "chair") shapes.push(...group([{ d: poly([[q.at[0] - 16, q.at[1]], [q.at[0] + 16, q.at[1]], [q.at[0] + 16, q.at[1] - 4], [q.at[0] - 16, q.at[1] - 4]]), c: "u" }]));
  for (const q of props) if (q.k === "kb" && q.back) shapes.push(...kb(q.at, q.d));

  const af = p.af ?? { ...p.an, to: add(p.an.to, [side ? 2.5 : 0, side ? 1 : 0]) }, lf = p.lf ?? p.ln;
  if (side) {
    shapes.push(...arm(af, -1, true), ...leg(lf, -1, true), ...torso, ...vest, ...headShapes, ...leg(p.ln, 1, false));
    for (const q of props) if (q.k === "kb" && !q.back) shapes.push(...kb(q.at, q.d));
    shapes.push(...arm(p.an, 1, false));
  } else {
    const limbs = [...leg(p.ln, 1, false), ...leg(lf, -1, false)], arms = [...arm(p.an, 1, false), ...arm(af, -1, false)];
    if (fig.view === "back") shapes.push(...limbs, ...torso, ...vest, ...arms, ...headShapes); else shapes.push(...limbs, ...torso, ...vest, ...headShapes, ...arms);
    for (const q of props) if (q.k === "kb" && !q.back) shapes.push(...kb(q.at, q.d));
  }

  // Cadre : la personne et le matériel qu'elle touche, pas tout l'espalier.
  const xs: number[] = [], ys: number[] = [];
  const seeText = (q: Pt, t: string) => { const w = t.length * 3.7; xs.push(q[0] - w, q[0] + w); ys.push(q[1] - 4, q[1] + 12); };
  const see = (q: Pt, r: number) => { xs.push(q[0] - r, q[0] + r); ys.push(q[1] - r, q[1] + r); };
  for (const q of [head, shoulder, p.hip]) see(q, 14);
  for (const [q, s] of [[p.an, 1], [af, -1]] as const) { const r = reach(sh(s), q.to, B.uarm * (q.s ?? 1), B.farm * (q.s ?? 1), q.b ?? (side ? -face : s)); see(r.end, 8); see(r.mid, 7); }
  for (const q of [p.ln, lf]) { see(q.to, 8); const f = dir(q.f ?? 0); if (side) see(add(q.to, f, B.foot), 4); see(reach(hp(1), q.to, B.thigh * (q.s ?? 1), B.shin * (q.s ?? 1), q.b ?? (side ? face : 1)).mid, 8); }

  // Flèches et cotes par-dessus tout.
  for (const q of props) {
    if (q.k === "kb") see(add(q.at, dir(q.d ?? -90), 13), 10);
    if (q.k === "chair") see(q.at, 16);
    if (q.k === "arrow") {
      const a = q.pts[0], c = q.pts[q.pts.length - 1], m = q.pts.length === 3 ? q.pts[1] : lerp(a, c, 0.5);
      const t = Math.atan2(c[1] - m[1], c[0] - m[0]), w = (o: number): Pt => [c[0] - 9 * Math.cos(t + o), c[1] - 9 * Math.sin(t + o)];
      const stop: Pt = [c[0] - 5 * Math.cos(t), c[1] - 5 * Math.sin(t)];
      shapes.push({ d: `M${n(a[0])},${n(-a[1])}Q${n(m[0])},${n(-m[1])} ${n(stop[0])},${n(-stop[1])}`, c: "a" }, { d: poly([c, w(0.5), w(-0.5)]), c: "ah" });
      for (const z of q.pts) see(z, 4);
    }
    if (q.k === "dim") {
      const t = Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]), o: Pt = [-Math.sin(t) * 4, Math.cos(t) * 4];
      shapes.push({ d: poly([q.a, q.b], false) + poly([add(q.a, o), add(q.a, o, -1)], false) + poly([add(q.b, o), add(q.b, o, -1)], false), c: "m" });
      const mid = lerp(q.a, q.b, 0.5);
      labels.push({ x: mid[0], y: -(mid[1] + (q.off ?? 6)), t: q.t });
      see(q.a, 4); see(q.b, 4); seeText([mid[0], mid[1] + (q.off ?? 6)], q.t);
    }
    if (q.k === "text") { labels.push({ x: q.at[0], y: -q.at[1], t: q.t }); seeText(q.at, q.t); }
  }
  if (fig.wall) see([fig.wall.x, 40], 6);
  if (fig.ladder !== undefined) { see([fig.ladder - 46, 100], 4); see([fig.ladder + 46, 100], 4); }
  if (fig.top && fig.mat) { see([fig.mat[0], -8], 6); see([fig.mat[1], 180], 6); }
  if (!fig.top && Math.min(...ys) < 26) ys.push(-4);
  const box: [number, number, number, number] = [Math.min(...xs) - 6, Math.min(...ys) - 3, Math.max(...xs) + 6, Math.max(...ys) + 6];
  return { shapes, labels, box, miss };
}

export function wallRung(w: { x: number; side: 1 | -1 }, i: number): Pt {
  return [w.x + (i === RUNG.count ? RUNG.topOut : RUNG.out) * w.side, rung(i)];
}

/** Cheveux de profil : dessus et arrière du crâne. */
function hair(c: Pt, u: Pt, look: Pt, r: number): string {
  const at = (a: number, k = 1): Pt => [c[0] + (look[0] * Math.cos(a) + u[0] * Math.sin(a)) * r * k, c[1] + (look[1] * Math.cos(a) + u[1] * Math.sin(a)) * r * k];
  const pts: Pt[] = [];
  for (let a = 0.62; a <= Math.PI + 0.75; a += 0.18) pts.push(at(a, 1.05));
  pts.push(at(Math.PI + 0.75, 0.75), at(Math.PI - 0.1, 0.5), at(2.1, 0.45), at(1.1, 0.62));
  return poly(pts);
}
/** Cheveux de face : calotte sur le dessus. */
function cap(c: Pt, u: Pt, r: number): string {
  const v: Pt = [u[1], -u[0]], at = (a: number, k = 1): Pt => [c[0] + (v[0] * Math.cos(a) + u[0] * Math.sin(a)) * r * k, c[1] + (v[1] * Math.cos(a) + u[1] * Math.sin(a)) * r * k];
  const pts: Pt[] = [];
  for (let a = 0.25; a <= Math.PI - 0.2; a += 0.18) pts.push(at(a, 1.02));
  pts.push(at(Math.PI - 0.6, 0.6), at(Math.PI / 2, 0.45), at(0.6, 0.6));
  return poly(pts);
}

/** Dessine les vues d'une figure dans un même cadre, pour que l'échelle ne change pas de l'une à l'autre. */
export function drawFigure(fig: Figure): { frames: Drawing[]; box: [number, number, number, number]; miss: number } {
  const frames = fig.frames.map(f => drawFrame(fig, f));
  const b = frames.map(f => f.box);
  return {
    frames, miss: Math.max(...frames.map(f => f.miss)),
    box: [Math.min(...b.map(x => x[0])), Math.min(...b.map(x => x[1])), Math.max(...b.map(x => x[2])), Math.max(...b.map(x => x[3]))],
  };
}
