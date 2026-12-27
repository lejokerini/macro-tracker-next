// Schémas de placement des mains et des pieds (prise, écartement, orientation), dessinés sans
// image extérieure. Mêmes unités et mêmes classes de couleur que lib/figure.ts, y vers le bas ici.
// Logique pure, testée dans figure.test.ts ; affichage dans components/muscu/ExerciseFigure.tsx.

import type { Label, Shape } from "./figure.ts";

export type Hands =
  /** Vu par toi, sous le barreau. w : écart entre les mains, en largeurs d'épaules. */
  | { on: "barreau"; grip: "pronation" | "supination"; w: number }
  /** Une main au barreau, l'autre plus bas (traction assistée, drapeau). */
  | { on: "barreaux"; high: "pronation" | "supination"; low: "pronation" | "supination"; t: string }
  | { on: "un-barreau"; grip: "pronation" | "supination" | "neutre" }
  /** Vu de dessus. turn : doigts tournés vers l'extérieur, en degrés. back : recul par rapport aux épaules, en cm. */
  | { on: "sol"; w: number; turn: number; back?: number; one?: boolean }
  | { on: "kb"; grip: "pronation" | "supination" | "marteau" | "cornes" | "rack"; /** Légende, si le sens de la paume change selon l'exercice. */ t?: string }
  | { on: "poings" };
/** Vu de dessus. w : écart entre les pieds, en largeurs d'épaules. split : pied avant devant l'autre, en cm. */
export type Feet = { w: number; turn: number; split?: number; one?: boolean; heel?: boolean };
export type Plan = { shapes: Shape[]; labels: Label[]; box: [number, number, number, number]; title: string };

const SHOULDERS = 42;
const f = (v: number) => (Math.round(v * 10) / 10).toString();
type T = (x: number, y: number) => string;
/** Repère local : déplacement, rotation en degrés, miroir. */
const at = (cx: number, cy: number, deg = 0, flip = false): T => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return (x, y) => { const u = flip ? -x : x; return `${f(cx + u * c - y * s)},${f(cy + u * s + y * c)}`; };
};
const poly = (t: T, pts: [number, number][], close = true) => pts.map(([x, y], i) => (i ? "L" : "M") + t(x, y)).join("") + (close ? "Z" : "");
/** Rectangle arrondi (coins en courbes), placé dans un repère local. */
const box = (t: T, x: number, y: number, w: number, h: number, r: number) =>
  `M${t(x + r, y)}L${t(x + w - r, y)}Q${t(x + w, y)} ${t(x + w, y + r)}L${t(x + w, y + h - r)}Q${t(x + w, y + h)} ${t(x + w - r, y + h)}L${t(x + r, y + h)}Q${t(x, y + h)} ${t(x, y + h - r)}L${t(x, y + r)}Q${t(x, y)} ${t(x + r, y)}Z`;
const rect = (x: number, y: number, w: number, h: number, c: string, r = 0): Shape => ({ d: box(at(0, 0), x, y, w, h, r), c });
const outlined = (s: Shape[]): Shape[] => [...s.map(q => ({ d: q.d, c: "o" })), ...s];
const mul = (w: number) => (w === 1 ? "largeur d'épaules" : `${f(w).replace(".", ",")} × épaules`);

/** Poing fermé sur un barreau horizontal. Pronation : on voit le dos de la main. Supination : on voit les ongles. thumb : côté du pouce (1 = droite). */
function fist(cx: number, cy: number, grip: "pronation" | "supination", thumb: 1 | -1): Shape[] {
  const t = at(cx, cy, 0, thumb === -1);
  const arm: Shape = { d: poly(t, [[-7.5, 10], [7, 10], [8.5, 40], [-8.5, 40]]), c: "s" };
  if (grip === "pronation") return [
    ...outlined([{ d: box(t, 7, 3, 12, 7, 3.4), c: "s2" }]),
    ...outlined([arm, { d: box(t, -12, -8, 24, 24, 7), c: "s" }]),
    ...[-6, 0, 6].map(x => ({ d: poly(t, [[x, -7.5], [x, 1]], false), c: "l" })),
  ];
  return [
    ...outlined([arm, { d: box(t, -11, 0, 22, 18, 6), c: "s" }]),
    ...outlined([-12, -6, 0, 6].map(x => ({ d: box(t, x, -8, 6, 18, 2.9), c: "s" }))),
    ...[-12, -6, 0, 6].map(x => ({ d: box(t, x + 1.4, 4, 3.2, 4.4, 1.3), c: "n" })),
    ...outlined([{ d: box(t, 10, 0, 6.5, 14, 3), c: "s2" }]),
  ];
}

/** Main ouverte à plat, vue de dessus, doigts vers le haut. thumb : côté du pouce. */
function palm(cx: number, cy: number, deg: number, thumb: 1 | -1): Shape[] {
  const t = at(cx, cy, deg, thumb === -1);
  return outlined([
    { d: box(t, -5, 6, 10, 16, 3), c: "s" },
    ...[[-8.6, -15, 13], [-4.2, -18.5, 17], [0.2, -19, 17], [4.6, -16, 14]].map(([x, y, h]) => ({ d: box(t, x, y, 4, h, 1.9), c: "s" })),
    { d: poly(t, [[7, 5], [9, 1], [15, -5], [17, -2.5], [12, 6], [7, 9]]), c: "s" },
    { d: box(t, -9, -5, 18, 16, 5), c: "s" },
  ]);
}

function sole(cx: number, cy: number, deg: number, big: 1 | -1, c = "k"): Shape[] {
  const t = at(cx, cy, deg, big === -1);
  return outlined([{ d: `M${t(-3, 14)}Q${t(-6, 14)} ${t(-6, 8)}Q${t(-4.5, 0)} ${t(-7, -6)}Q${t(-7.5, -14)} ${t(1, -15.5)}Q${t(7.5, -15)} ${t(7, -6)}Q${t(5, 1)} ${t(5.5, 8)}Q${t(5, 14)} ${t(1, 14)}Z`, c }]);
}

const dimH = (x0: number, x1: number, y: number): Shape => ({ d: `M${f(x0)},${y}L${f(x1)},${y}M${f(x0)},${y - 4}L${f(x0)},${y + 4}M${f(x1)},${y - 4}L${f(x1)},${y + 4}`, c: "m" });
const dash = (d: string): Shape => ({ d, c: "dash" });

/** Kettlebell vue de face, poignée en haut, à vide. */
function bell(cx: number, cy: number): Shape[] {
  const t = at(cx, cy);
  return [
    { d: `M${t(-9, 8)}L${t(-15, -10)}Q${t(-16, -16)} ${t(-9, -16)}L${t(9, -16)}Q${t(16, -16)} ${t(15, -10)}L${t(9, 8)}`, c: "kh2" },
    ...outlined([{ d: `M${t(-19, 22)}a19,19 0 1 0 38,0a19,19 0 1 0 -38,0Z`, c: "kb" }]),
  ];
}

export function drawHands(h: Hands): Plan {
  const shapes: Shape[] = [], labels: Label[] = [];
  if (h.on === "barreau") {
    const half = (h.w * SHOULDERS) / 2, edge = Math.max(half + 26, 62);
    shapes.push(...outlined([rect(-edge, -3.5, edge * 2, 7, "r", 2)]));
    for (const s of [-1, 1] as const) shapes.push(...fist(s * half, 0, h.grip, (h.grip === "pronation" ? -s : s) as 1 | -1));
    shapes.push(dimH(-half, half, -20), dash(`M${-SHOULDERS / 2},46L${-SHOULDERS / 2},70M${SHOULDERS / 2},46L${SHOULDERS / 2},70`));
    shapes.push(...outlined([rect(-SHOULDERS / 2 - 4, 58, SHOULDERS + 8, 14, "t", 7)]));
    labels.push({ x: 0, y: -27, t: mul(h.w) }, { x: 0, y: 84, t: "tes épaules" });
    return { shapes, labels, box: [-edge - 3, -40, edge + 3, 89], title: h.grip === "pronation" ? "Pronation : tu vois le dos de tes mains, pouces vers l'intérieur" : "Supination : paumes vers toi, pouces vers l'extérieur" };
  }
  if (h.on === "barreaux") {
    for (const y of [-34, -11.5, 11, 33.5]) shapes.push(...outlined([rect(-46, y - 3, 92, 6, "r", 2)]));
    shapes.push(...fist(14, -34, h.high, h.high === "pronation" ? -1 : 1), ...fist(-20, 33.5, h.low, h.low === "pronation" ? 1 : -1));
    labels.push({ x: 0, y: -50, t: h.t });
    const word = (g: string) => (g === "pronation" ? "en pronation (dos de la main visible)" : "en supination (paume vers toi)");
    return { shapes, labels, box: [-62, -64, 62, 78], title: `Main haute ${word(h.high)}, main basse ${word(h.low)}` };
  }
  if (h.on === "un-barreau") {
    shapes.push(...outlined([rect(-46, -3.5, 92, 7, "r", 2)]), ...fist(0, 0, h.grip === "supination" ? "supination" : "pronation", h.grip === "supination" ? 1 : -1));
    return { shapes, labels, box: [-49, -20, 49, 44], title: h.grip === "supination" ? "Supination : paume vers toi, pouce vers l'extérieur" : "Pronation : tu vois le dos de ta main, pouce vers l'intérieur" };
  }
  if (h.on === "sol") {
    const half = h.one ? SHOULDERS / 2 : (h.w * SHOULDERS) / 2, y = (h.back ?? 0) * 0.9;
    const edge = Math.max(half + 24, 46);
    shapes.push(...outlined([rect(-SHOULDERS / 2 - 5, -7, SHOULDERS + 10, 14, "t", 7)]), ...outlined([{ d: `M-9,-15a9,9 0 1 0 18,0a9,9 0 1 0 -18,0Z`, c: "h" }]));
    for (const s of h.one ? ([1] as const) : ([-1, 1] as const)) shapes.push(...palm(s * half, y, s * h.turn, -s as 1 | -1));
    const low = Math.max(y, 0) + 32;
    if (!h.one) { shapes.push(dimH(-half, half, low)); labels.push({ x: 0, y: low + 14, t: mul(h.w) }); }
    else { shapes.push(dash(`M${half},${-34}L${half},${low + 2}`)); labels.push({ x: 6, y: low + 14, t: "sous l'épaule" }); }
    if (h.back) { shapes.push({ d: `M${-edge + 6},0L${-edge + 6},${y}M${-edge + 2},0L${-edge + 10},0M${-edge + 2},${y}L${-edge + 10},${y}`, c: "m" }); labels.push({ x: -edge + 6, y: y + 13, t: `${h.back} cm` }); }
    return { shapes, labels, box: [-edge - 14, -38, edge + 6, low + 20], title: `Vu de dessus : ${h.turn === 0 ? "doigts vers l'avant" : `doigts tournés de ${h.turn}° vers l'extérieur`}` };
  }
  if (h.on === "poings") {
    for (const s of [-1, 1] as const) {
      const t = at(s * 13, s === -1 ? 0 : 4, s * -12, s === 1);
      shapes.push(...outlined([{ d: poly(t, [[-7, 10], [7, 10], [9, 44], [-9, 44]]), c: "s" }, { d: box(t, -10, -10, 20, 22, 6), c: "s" }]),
        ...[-5, 0, 5].map(x => ({ d: poly(t, [[x, -9], [x, -1]], false), c: "l" })), ...outlined([{ d: box(t, -9, 0, 15, 6.5, 3), c: "s2" }]));
    }
    return { shapes, labels, box: [-34, -18, 34, 50], title: "Poings à hauteur de pommettes, pouce fermé sur l'extérieur des doigts" };
  }
  // Kettlebell
  if (h.grip === "rack") {
    const t = at(0, 0, 0);
    shapes.push(...outlined([
      { d: box(t, -9, 16, 18, 26, 4), c: "s" },
      ...[[-15.5, -29, 24], [-7.6, -35, 30], [0.4, -36, 30], [8.4, -31, 26]].map(([x, y, w]) => ({ d: box(t, x, y, 7.2, w, 3.4), c: "s" })),
      { d: poly(t, [[12, 10], [16, 2], [27, -8], [31, -4], [22, 10], [12, 18]]), c: "s" },
      { d: box(t, -16, -10, 32, 32, 9), c: "s" },
    ]), { d: "M19,-5L-13,19", c: "kh2" });
    labels.push({ x: 0, y: 56, t: "poignet droit" });
    return { shapes, labels, box: [-46, -42, 46, 61], title: "Poignée en diagonale dans la paume, du creux du pouce au talon de la main. La boule repose sur l'avant-bras." };
  }
  shapes.push(...bell(0, 12));
  if (h.grip === "cornes") {
    for (const s of [-1, 1] as const) {
      const t = at(s * 14, 4, s * 16, s === 1);
      shapes.push(...outlined([{ d: poly(t, [[-10, -4], [-10, 9], [-32, 20], [-36, 6]]), c: "s" }, ...[-8, -2.5, 3].map(y => ({ d: box(t, -10, y, 16, 5.6, 2.7), c: "s" }))]));
    }
    return { shapes, labels, box: [-54, -16, 54, 58], title: "Une main de chaque côté de la poignée, coudes serrés" };
  }
  const t = at(0, -4);
  const up = h.grip === "supination";
  if (h.grip === "marteau") {
    shapes.push(...outlined([{ d: poly(t, [[-7, -38], [7, -38], [7, -8], [-7, -8]]), c: "s" }, { d: box(t, -10, -11, 20, 20, 6), c: "s" }]), ...outlined([{ d: box(t, -9, -4, 7, 14, 3), c: "s2" }]));
    return { shapes, labels, box: [-40, -46, 40, 58], title: h.t ?? "Paume vers la cuisse, bras relâché, poignet droit" };
  }
  if (up) shapes.push(...outlined([{ d: poly(t, [[-7.5, 6], [7.5, 6], [8, 4], [-8, 4]]), c: "s" }, { d: poly(t, [[-8, -40], [8, -40], [7, -8], [-7, -8]]), c: "s" }]), ...outlined([-12, -6, 0, 6].map(x => ({ d: box(t, x, -10, 6, 17, 2.9), c: "s" }))), ...[-12, -6, 0, 6].map(x => ({ d: box(t, x + 1.4, -8.6, 3.2, 4.2, 1.3), c: "n" })));
  else shapes.push(...outlined([{ d: poly(t, [[-8, -40], [8, -40], [7, -8], [-7, -8]]), c: "s" }, { d: box(t, -12, -12, 24, 21, 7), c: "s" }]), ...[-6, 0, 6].map(x => ({ d: poly(t, [[x, 0], [x, 8.5]], false), c: "l" })), ...outlined([{ d: box(t, -19, -6, 9, 7, 3.2), c: "s2" }]));
  return { shapes, labels, box: [-40, -48, 40, 58], title: up ? "Supination : paume vers l'avant puis vers le plafond" : "Pronation : tu vois le dos de ta main, prise en crochet, pouce relâché" };
}

export function drawFeet(p: Feet): Plan {
  const shapes: Shape[] = [], labels: Label[] = [], half = (p.w * SHOULDERS) / 2, split = (p.split ?? 0) * 0.55;
  const tag = p.turn === 0 ? "pointes vers l'avant" : `pointes ouvertes de ${p.turn}°`;
  if (p.one) {
    shapes.push(...sole(0, 0, p.turn, -1), dash("M0,-30L0,24"));
    return { shapes, labels, box: [-40, -34, 40, 28], title: "Un seul pied d'appui, genou dans l'axe des orteils" };
  }
  if (split) {
    // Pied avant à gauche de l'image (garde d'un droitier), pied arrière à droite.
    shapes.push(...sole(-half, -split / 2, 0 + p.turn * (p.heel ? 1 : 0), 1), ...sole(half, split / 2, p.heel ? p.turn : 0, -1, p.heel ? "k2" : "k"));
    shapes.push(dimH(-half, half, split / 2 + 26), { d: `M${half + 18},${-split / 2}L${half + 18},${split / 2}M${half + 14},${-split / 2}L${half + 22},${-split / 2}M${half + 14},${split / 2}L${half + 22},${split / 2}`, c: "m" });
    labels.push({ x: 0, y: split / 2 + 40, t: mul(p.w) }, { x: half + 26, y: 4, t: `${p.split} cm` });
    labels[1].x = half + 40;
    return { shapes, labels, box: [-half - 30, -split / 2 - 22, half + 62, split / 2 + 46], title: p.heel ? `Vu de dessus : ${tag.replace("ouvertes", "tournées")}, talon arrière décollé (en gris)` : "Vu de dessus : un pied devant, l'autre derrière" };
  }
  for (const s of [-1, 1] as const) shapes.push(...sole(s * half, 0, s * p.turn, -s as 1 | -1));
  shapes.push(dimH(-half, half, 24));
  labels.push({ x: 0, y: 38, t: mul(p.w) });
  const edge = Math.max(half + 16, 46);
  return { shapes, labels, box: [-edge, -22, edge, 44], title: `Vu de dessus : ${tag}` };
}
