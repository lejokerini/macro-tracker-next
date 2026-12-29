// Positions de départ et d'arrivée des exercices, dessinées par lib/figure.ts.
// Aucune image extérieure : tout est calculé à partir de ces points (en centimètres environ, sol à 0).
// Debout : bassin à 86, épaules à 132. Bras tendu : 54. Jambe tendue : 82.

import type { Figure, Frame, Leg, Pose, Prop, Pt } from "../lib/figure";

const D = Math.PI / 180;
const polar = (o: Pt, len: number, deg: number): Pt => [o[0] + len * Math.cos(deg * D), o[1] + len * Math.sin(deg * D)];
/** Jambe tendue depuis le bassin, dans une direction donnée. */
const straight = (hip: Pt, deg: number, f?: number): Leg => ({ to: polar(hip, 81.8, deg), ...(f === undefined ? {} : { f }) });
/** Corps droit des chevilles aux épaules (planche, pompes, appui) : bassin, buste et jambes d'après la cheville et l'angle. */
const line = (ankle: Pt, deg: number, f: number): Pick<Pose, "hip" | "t" | "ln"> => ({ hip: polar(ankle, 81.8, deg), t: deg, ln: { to: ankle, f } });
const arrow = (...pts: [Pt, Pt] | [Pt, Pt, Pt]): Prop => ({ k: "arrow", pts });
const kb = (at: Pt, d = -90, back = false): Prop => ({ k: "kb", at, d, ...(back ? { back } : {}) });
const dim = (a: Pt, b: Pt, t: string, off?: number): Prop => ({ k: "dim", a, b, t, ...(off === undefined ? {} : { off }) });
const WALL = { x: 0, side: 1 as const };

const stand: Pose = { hip: [0, 86], t: 90, an: { to: [6, 80] }, ln: { to: [0, 5] } };
const F = (p: Pose, t?: string, ...props: Prop[]): Frame => ({ p, props, ...(t ? { t } : {}) });

const pushTop: Pose = { ...line([0, 19], 17.7, -72), an: { to: [121, 5] } };
const pushLow: Pose = { ...line([0, 19], 1, -72), an: { to: [121, 5] } };
const hang = (hipY: number, hands: number): Pose => ({ hip: [0, hipY], t: 90, an: { to: [hands, 225], b: -1 }, af: { to: [-hands, 225], b: 1 }, ln: { to: [8, hipY - 79], f: -90 }, lf: { to: [-8, hipY - 79], f: -90 } });
const hinge: Pose = { hip: [-20, 72], t: 42, h: 18, an: { to: [-8, 52] }, ln: { to: [0, 5] } };
const guard: Pose = { hip: [0, 80], t: 86, an: { to: [18, 140] }, af: { to: [34, 134] }, ln: { to: [-26, 9], f: -28 }, lf: { to: [20, 5] } };
const vHang: Pose = { hip: [24, 126], t: 90, an: { to: [16, 225] }, ln: { to: [26, 44.5], f: -65 } };

export const FIGURES: Record<string, Figure> = {
  // Tirage à l'espalier
  "traction-espalier": { view: "back", ladder: 0, frames: [
    F(hang(125, 28), "Bras tendus", dim([-28, 238], [28, 238], "1,5 × épaules")),
    F(hang(168, 28), "Menton au-dessus", arrow([62, 120], [62, 168])),
  ] },
  "traction-supination-espalier": { view: "side", wall: WALL, frames: [
    F({ hip: [32, 128], t: 92, face: -1, an: { to: [16, 225] }, ln: { to: [58, 62], f: 250 } }, "Bras tendus"),
    F({ hip: [37, 168], t: 84, face: -1, an: { to: [16, 225], b: 1 }, ln: { to: [63, 102], f: 250 } }, "Menton au-dessus", arrow([86, 110], [86, 160])),
  ] },
  "traction-un-bras-espalier": { view: "back", ladder: 0, frames: [
    F({ ...hang(126, 19), af: { to: [-34, 165], b: -1 } }, "Bras de travail tendu"),
    F({ ...hang(167, 19), af: { to: [-34, 165], b: -1 } }, "L'autre main pousse à peine", arrow([62, 120], [62, 168])),
  ] },
  "traction-scapulaire": { view: "back", ladder: 0, frames: [
    F({ ...hang(125, 26), neck: 1 }, "Épaules relâchées"),
    F({ ...hang(132, 26), neck: 13 }, "Omoplates tirées vers le bas", arrow([56, 196], [56, 168]), arrow([-56, 196], [-56, 168])),
  ] },
  "suspension-espalier": { view: "back", ladder: 0, frames: [F(hang(125, 20), "Bras tendus, épaules relâchées", dim([-20, 238], [20, 238], "largeur d'épaules"))] },
  "rowing-espalier": { view: "side", wall: WALL, frames: [
    F({ ...line([26, 5], 73, 180), face: -1, an: { to: [9, 135] }, af: { to: [52, 92], b: 1 } }, "Bras tendu, corps droit"),
    F({ ...line([26, 5], 87, 180), face: -1, an: { to: [9, 135], b: 1 }, af: { to: [32, 92], b: 1 } }, "Poitrine au barreau", arrow([92, 118], [62, 118])),
  ] },
  "releve-jambes-espalier": { view: "side", wall: WALL, frames: [
    F(vHang, "Dos contre l'espalier"),
    F({ ...vHang, hip: [27, 127], t: 94, bow: 5, ln: straight([27, 127], 42, 60) }, "Bassin enroulé", arrow([78, 84], [104, 118], [102, 152])),
  ] },
  "equerre-espalier": { view: "side", wall: WALL, frames: [
    F({ ...vHang, ln: { to: [66, 86], f: -40 } }, "Plus facile : genoux pliés"),
    F({ ...vHang, ln: straight([24, 126], 0, 20) }, "Jambes à l'horizontale", { k: "text", at: [60, 146], t: "90°" }),
  ] },
  "drapeau-espalier": { view: "back", ladder: -26, frames: [
    F({ hip: [2, 87], t: 114, an: { to: [-30, 180], b: -1 }, af: { to: [-38, 75], b: 1 }, ln: { to: [16, 9.5] }, lf: { to: [-1, 6] } }, "Mains à 1 m l'une de l'autre", dim([-64, 75], [-64, 180], "1 m", 0)),
    F({ hip: [50, 127], t: 180, an: { to: [-37, 180], b: -1 }, af: { to: [-39, 75], b: 1 }, ln: { to: [86, 122], b: 1, s: 0.72, f: 0 }, lf: { to: [84, 108], b: 1, s: 0.72, f: 0 } }, "Genoux groupés, corps horizontal"),
  ] },
  "drapeau-complet-espalier": { view: "back", ladder: -26, frames: [
    F({ hip: [50, 127], t: 180, an: { to: [-37, 180], b: -1 }, af: { to: [-39, 75], b: 1 }, ln: { to: [86, 122], b: 1, s: 0.72, f: 0 }, lf: { to: [84, 108], b: 1, s: 0.72, f: 0 } }, "Départ groupé"),
    F({ hip: [50, 127], t: 180, an: { to: [-37, 180], b: -1 }, af: { to: [-39, 75], b: 1 }, ln: { to: [131, 131], f: 0 }, lf: { to: [131, 121], f: 0 } }, "Corps tendu, à l'horizontale"),
  ] },

  // Poussée
  "pompes": { view: "side", mat: [-14, 166], frames: [F(pushTop, "Corps droit, bras tendus"), F(pushLow, "Poitrine à 2 cm du sol", arrow([60, 66], [60, 40]))] },
  "pompes-explosives": { view: "side", mat: [-14, 166], frames: [
    F(pushLow, "Descente contrôlée"),
    F({ ...line([0, 19], 23.5, -72), an: { to: [124, 18] } }, "Les mains décollent", arrow([146, 20], [146, 48])),
  ] },
  "pompes-espalier": { view: "side", wall: WALL, mat: [20, 176], frames: [
    F({ ...line([14, 50], 3.5, -60), an: { to: [142, 5] } }, "Pieds sur le barreau"),
    F({ ...line([14, 50], -13, -60), an: { to: [142, 5] } }, "Haut de la poitrine au sol", arrow([88, 88], [88, 60])),
  ] },
  "pompes-archer": { view: "back", top: true, mat: [-78, 78], frames: [
    F({ hip: [0, 82], t: 90, an: { to: [58, 126], s: 0.73 }, af: { to: [-58, 126], s: 0.73 }, ln: { to: [13, 1], f: -90 }, lf: { to: [-13, 1], f: -90 } }, "Vu de dessus : mains très écartées", dim([-58, 166], [58, 166], "2 à 2,5 × épaules")),
    F({ hip: [15, 82], t: 90, an: { to: [58, 126], b: -1 }, af: { to: [-56, 126] }, ln: { to: [18, 1], f: -90 }, lf: { to: [-8, 1], f: -90 } }, "Descends sur un bras", arrow([4, 168], [40, 168])),
  ] },
  "pompes-un-bras": { view: "side", mat: [-14, 166], frames: [
    F({ ...pushTop, af: { to: [74, 54], b: 1 } }, "Main sous l'épaule, pieds écartés"),
    F({ ...line([0, 19], 2, -72), an: { to: [121, 5] }, af: { to: [78, 32], b: 1 } }, "Épaules parallèles au sol", arrow([60, 66], [60, 40])),
  ] },
  "pompes-pseudo-planche": { view: "side", mat: [-14, 166], frames: [
    F({ ...line([0, 19], 14.5, -72), an: { to: [97, 5] } }, "Mains reculées vers les hanches", dim([97, -9], [124, -9], "20 à 25 cm", -14)),
    F({ ...line([0, 19], 1.5, -72), an: { to: [97, 5] } }, "Épaules en avant des mains", arrow([60, 66], [60, 40])),
  ] },
  "planche-groupee": { view: "side", mat: [-60, 60], frames: [
    F({ hip: [-30, 44], t: 14, an: { to: [6, 5] }, ln: { to: [-22, 8], f: -30 } }, "Accroupi, penche-toi en avant"),
    F({ hip: [-25, 56], t: 0, an: { to: [0, 5] }, ln: { to: [-31, 37], f: 200 }, bow: 5 }, "Pieds décollés, bras tendus", arrow([34, 96], [56, 90], [64, 72])),
  ] },
  "pompes-piquees-espalier": { view: "side", wall: WALL, mat: [30, 136], frames: [
    F({ hip: [72, 102], t: -78, an: { to: [86, 5] }, ln: { to: [14, 47], f: 215 } }, "Hanches hautes"),
    F({ hip: [84, 86], t: -74, an: { to: [86, 5] }, ln: { to: [14, 47], f: 215 } }, "Tête devant les mains", arrow([132, 80], [132, 48])),
  ] },
  "hspu-espalier": { view: "side", wall: WALL, mat: [6, 84], frames: [
    F({ hip: [31, 104], t: -88, an: { to: [36, 5] }, ln: { to: [20, 185], f: 130 } }, "Bras tendus"),
    F({ hip: [33, 81], t: -72, an: { to: [36, 5] }, ln: { to: [20, 159], f: 130 } }, "Tête devant les mains, coudes vers le mur", arrow([74, 120], [74, 86])),
  ] },
  "equilibre-espalier": { view: "side", wall: WALL, mat: [6, 160], frames: [
    F({ ...line([15, 94], -17, 200), an: { to: [131, 5] } }, "Monte barreau par barreau"),
    F({ hip: [31, 104], t: -88, an: { to: [35, 5] }, ln: { to: [20, 185], f: 130 } }, "Mains à 20 ou 30 cm du mur"),
  ] },
  "planche": { view: "side", mat: [-14, 160], frames: [F({ ...line([0, 19], 6.5, -72), an: { to: [152, 6] } }, "Coudes sous les épaules")] },
  "mountain-climbers": { view: "side", mat: [-14, 166], frames: [
    F({ ...pushTop, lf: { to: [70, 22], f: -40 } }, "Genou vers la poitrine"),
    F({ ...pushTop, ln: { to: [70, 22], f: -40 }, lf: { to: [0, 19], f: -72 } }, "Change de jambe"),
  ] },
  "poussee-iso-garde": { view: "side", wall: WALL, frames: [
    F({ hip: [65, 78], t: 98, face: -1, an: { to: [8, 128], b: 1 }, af: { to: [41, 134], b: 1 }, ln: { to: [99, 9], f: 208 }, lf: { to: [49, 5], f: 180 } }, "Pousse le montant à fond, sans bouger", arrow([114, 112], [88, 112])),
  ] },

  // Jambes
  "bulgare-espalier": { view: "side", wall: WALL, frames: [
    F({ hip: [66, 86], t: 88, an: { to: [82, 122] }, ln: { to: [72, 5] }, lf: { to: [19, 48], f: 200 } }, "Pied avant à 60 ou 70 cm", kb([82, 122])),
    F({ hip: [57, 50], t: 76, an: { to: [84, 88] }, ln: { to: [72, 5] }, lf: { to: [19, 48], f: 200 } }, "Cuisse parallèle au sol", kb([84, 88]), arrow([116, 116], [116, 82])),
  ] },
  "pistol-espalier": { view: "side", ladder: 6, frames: [
    F({ hip: [0, 86], t: 90, an: { to: [34, 104] }, af: { to: [22, 105] }, ln: { to: [2, 5] }, lf: straight([0, 86], -38, 20) }, "Jambe libre tendue"),
    F({ hip: [-22, 25], t: 62, an: { to: [46, 84] }, af: { to: [26, 90] }, ln: { to: [4, 5] }, lf: straight([-22, 25], 5, 60) }, "Fesses au talon, talon au sol", arrow([-44, 96], [-44, 60])),
  ] },
  "pistol-kb": { view: "side", frames: [
    F({ hip: [0, 86], t: 90, an: { to: [24, 122] }, ln: { to: [2, 5] }, lf: straight([0, 86], -38, 20) }, "Kettlebell contre la poitrine", kb([24, 122])),
    F({ hip: [-22, 25], t: 60, an: { to: [34, 68] }, ln: { to: [4, 5] }, lf: straight([-22, 25], 5, 60) }, "Bras avancés pour l'équilibre", kb([34, 68]), arrow([-44, 96], [-44, 60])),
  ] },
  "squat-goblet": { view: "side", frames: [
    F({ ...stand, an: { to: [18, 120] } }, "Coudes serrés", kb([18, 120])),
    F({ hip: [-26, 36], t: 68, an: { to: [14, 72] }, ln: { to: [0, 5] } }, "Hanches sous les genoux", kb([14, 72]), arrow([50, 120], [50, 84])),
  ] },
  "fente-arriere-kb": { view: "side", mat: [-100, 20], frames: [
    F({ ...stand, an: { to: [18, 120] } }, "Debout", kb([18, 120])),
    F({ hip: [-30, 51], t: 86, an: { to: [-10, 86] }, ln: { to: [0, 5] }, lf: { to: [-76, 12], f: -65 } }, "Genou à 2 cm du tapis", kb([-10, 86]), arrow([-20, 146], [-52, 146])),
  ] },
  "squat-saute": { view: "side", frames: [
    F({ hip: [-20, 58], t: 58, an: { to: [-22, 62] }, ln: { to: [0, 5] } }, "Mi-squat, bras en arrière"),
    F({ hip: [0, 116], t: 90, an: { to: [18, 208] }, ln: { to: [-2, 35], f: -60 } }, "Extension complète", arrow([42, 70], [42, 112])),
  ] },
  "mollets-espalier": { view: "side", wall: WALL, frames: [
    F({ hip: [31, 93], t: 92, face: -1, an: { to: [38, 86] }, af: { to: [9, 150] }, ln: { to: [26, 12], f: 152 }, lf: { to: [64, 50], f: 250 } }, "Talon sous le barreau", kb([38, 86])),
    F({ hip: [25, 115], t: 92, face: -1, an: { to: [32, 108] }, af: { to: [9, 165] }, ln: { to: [22, 34], f: 226 }, lf: { to: [58, 72], f: 250 } }, "Le plus haut possible", kb([32, 108]), arrow([84, 30], [84, 62])),
  ] },
  "nordic-espalier": { view: "side", wall: WALL, mat: [22, 160], frames: [
    F({ hip: [57, 48], t: 90, an: { to: [76, 82] }, ln: { to: [17, 8], f: 185 } }, "Talons sous le barreau"),
    F({ hip: [88, 34], t: 40, an: { to: [150, 34] }, ln: { to: [17, 8], f: 185 } }, "Épaules, hanches et genoux alignés", arrow([84, 128], [118, 122], [138, 102])),
  ] },
  "sdt-une-jambe-kb": { view: "side", wall: WALL, frames: [
    F({ hip: [80, 86], t: 92, face: -1, an: { to: [74, 80] }, af: { to: [34, 108], b: 1 }, ln: { to: [90, 9], f: 200 }, lf: { to: [80, 5], f: 180 } }, "Genou à peine fléchi", kb([74, 80])),
    F({ hip: [92, 81], t: 166, face: -1, an: { to: [48, 40] }, af: { to: [9, 90], b: 1 }, ln: straight([92, 81], 10, -75), lf: { to: [80, 5], f: 180 } }, "Buste et jambe alignés", kb([48, 40]), arrow([84, 140], [60, 138], [44, 122])),
  ] },
  "sdt-jambes-tendues-kb": { view: "side", frames: [
    F({ ...stand, an: { to: [10, 80] } }, "Debout, genoux à peine pliés", kb([10, 80])),
    F({ hip: [-20, 82], t: 14, an: { to: [20, 42] }, ln: { to: [0, 5] } }, "Hanches en arrière, dos plat", kb([20, 42]), arrow([-6, 122], [-40, 122])),
  ] },
  "pont-fessier": { view: "side", mat: [-86, 60], frames: [
    F({ hip: [0, 12], t: 180, an: { to: [6, 5], b: 1 }, ln: { to: [40, 5] } }, "Pieds près des fesses"),
    F({ hip: [-2, 37], t: 212, h: -30, an: { to: [6, 5], b: 1 }, ln: { to: [40, 5] } }, "Épaules, hanches, genoux alignés", arrow([-4, 60], [-4, 84])),
  ] },

  // Kettlebell
  "dev-kb": { view: "front", frames: [
    F({ hip: [0, 86], t: 90, an: { to: [30, 131], b: -1 }, af: { to: [-36, 82] }, ln: { to: [14, 5] }, lf: { to: [-14, 5] } }, "Avant-bras vertical", kb([30, 131], -50)),
    F({ hip: [0, 86], t: 90, an: { to: [23, 185] }, af: { to: [-36, 82] }, ln: { to: [14, 5] }, lf: { to: [-14, 5] } }, "Biceps près de l'oreille", kb([23, 185], -45), arrow([56, 128], [56, 166])),
  ] },
  "elev-laterale-kb": { view: "front", wall: { x: -66, side: 1 }, frames: [
    F({ hip: [0, 86], t: 90, an: { to: [30, 82] }, af: { to: [-57, 105] }, ln: { to: [13, 5] }, lf: { to: [-13, 5] } }, "Bras le long du corps", kb([30, 82])),
    F({ hip: [0, 86], t: 90, an: { to: [72, 133], b: -1 }, af: { to: [-57, 105] }, ln: { to: [13, 5] }, lf: { to: [-13, 5] } }, "Main à hauteur d'épaule", kb([72, 133]), arrow([52, 72], [76, 86], [84, 106])),
  ] },
  "extension-kb": { view: "side", frames: [
    F({ ...stand, an: { to: [-17, 142] }, af: { to: [12, 82] } }, "Coude vers le plafond", kb([-17, 142])),
    F({ ...stand, an: { to: [3, 185] }, af: { to: [12, 82] } }, "Bras tendu", kb([3, 185], -110), arrow([-42, 150], [-40, 176], [-24, 192])),
  ] },
  "curl-kb": { view: "side", frames: [
    F({ ...stand, an: { to: [6, 79] }, af: { to: [-4, 80] } }, "Bras tendu", kb([6, 79])),
    F({ ...stand, an: { to: [16, 124] }, af: { to: [-4, 80] } }, "Coude fixe contre les côtes", kb([16, 124], -70), arrow([42, 76], [54, 96], [44, 118])),
  ] },
  "swing-un-bras": { view: "side", frames: [
    F({ ...hinge, af: { to: [-14, 66], b: 1 } }, "Charnière de hanches, dos plat", kb([-8, 52], 205)),
    F({ ...stand, an: { to: [53, 126] }, af: { to: [-14, 82] } }, "Hanches verrouillées", kb([53, 126], -12), arrow([24, 50], [62, 62], [72, 96])),
  ] },
  "epaule-dev-kb": { view: "side", frames: [
    F({ ...hinge, af: { to: [-14, 66], b: 1 } }, "Départ entre les jambes", kb([-8, 52], 205)),
    F({ ...stand, an: { to: [14, 130] }, af: { to: [-6, 80] } }, "Épaulé, coude serré", kb([14, 130], 215)),
    F({ ...stand, an: { to: [3, 185] }, af: { to: [-6, 80] } }, "Bras tendu au-dessus", kb([3, 185], 215), arrow([36, 136], [36, 172])),
  ] },
  "arrache-kb": { view: "side", frames: [
    F({ ...hinge, af: { to: [-14, 66], b: 1 } }, "Charnière de hanches, dos plat", kb([-8, 52], 205)),
    F({ ...stand, an: { to: [16, 156] }, af: { to: [-12, 82] } }, "Coude haut, près du corps", kb([16, 156], -10), arrow([42, 96], [44, 134])),
    F({ ...stand, an: { to: [3, 185] }, af: { to: [-12, 82] } }, "Bras verrouillé", kb([3, 185], 215)),
  ] },
  "releve-turc": { view: "side", mat: [-86, 92], frames: [
    F({ hip: [0, 12], t: 180, an: { to: [-46, 65] }, af: { to: [-18, 6], b: 1 }, ln: { to: [40, 5] }, lf: { to: [80, 10], f: 60 } }, "1. Bras vertical, une jambe pliée", kb([-46, 65], 60)),
    F({ hip: [0, 13], t: 126, an: { to: [-27, 103] }, af: { to: [-56, 5] }, ln: { to: [40, 5] }, lf: { to: [80, 10], f: 60 } }, "2. Assis sur la main", kb([-27, 103], 60)),
    F({ hip: [0, 47], t: 90, an: { to: [2, 146] }, af: { to: [-14, 46] }, ln: { to: [38, 5] }, lf: { to: [-38, 9], f: 190 } }, "3. Genou au sol, buste droit", kb([2, 146], 215)),
    F({ ...stand, an: { to: [3, 185] }, af: { to: [-10, 80] }, lf: { to: [-4, 5] } }, "4. Debout, bras verrouillé", kb([3, 185], 215)),
  ] },
  "planche-passage-kb": { view: "back", top: true, mat: [-62, 62], frames: [
    F({ hip: [0, 82], t: 90, an: { to: [-26, 104], b: 1 }, af: { to: [-21, 142], s: 0.5 }, ln: { to: [20, 3], f: -90 }, lf: { to: [-20, 3], f: -90 } }, "Vu de dessus : attrape de l'autre main", kb([-30, 104], 200, true)),
    F({ hip: [0, 82], t: 90, an: { to: [42, 104], s: 0.8 }, af: { to: [-21, 142], s: 0.5 }, ln: { to: [20, 3], f: -90 }, lf: { to: [-20, 3], f: -90 } }, "Tire sans tourner le bassin", kb([44, 104], -20), arrow([-30, 60], [0, 48], [40, 66])),
  ] },
  "russian-twist-kb": { view: "side", mat: [-60, 62], frames: [
    F({ hip: [0, 12], t: 126, h: -16, an: { to: [4, 34] }, af: { to: [6, 36] }, ln: { to: [44, 20], f: 25 } }, "Kettlebell à côté de la hanche", kb([4, 34], -75)),
    F({ hip: [0, 12], t: 126, h: -16, an: { to: [12, 48] }, af: { to: [14, 44] }, ln: { to: [44, 20], f: 25 } }, "Puis de l'autre côté, les épaules tournent", kb([16, 46], -50, true), arrow([-50, 84], [-34, 94], [-14, 92])),
  ] },

  // Psoas
  "montee-genou-kb": { view: "side", ladder: 6, frames: [
    F({ ...stand, an: { to: [34, 104] }, af: { to: [-10, 80] }, ln: { to: [12, 24], f: 8 }, lf: { to: [0, 5] } }, "Pied dans la poignée", kb([22, 27])),
    F({ ...stand, an: { to: [34, 114] }, af: { to: [-10, 80] }, ln: { to: [40, 60], f: 12 }, lf: { to: [0, 5] } }, "Genou plus haut que la hanche", kb([50, 64]), arrow([82, 40], [82, 84])),
  ] },
  "genou-haut-tenu": { view: "side", wall: WALL, frames: [
    F({ hip: [24, 86], t: 90, an: { to: [10, 90] }, ln: { to: [66, 46], f: 0 }, lf: { to: [26, 5] } }, "Plus facile : cuisse à l'horizontale"),
    F({ hip: [24, 86], t: 90, an: { to: [10, 90] }, ln: { to: [64, 61], f: 8 }, lf: { to: [26, 5] } }, "Genou plus haut que la hanche, tiens", arrow([94, 64], [94, 104])),
  ] },
  "releve-jambes-assis": { view: "side", mat: [-40, 112], frames: [
    F({ hip: [0, 12], t: 84, an: { to: [21, 7] }, ln: straight([0, 12], -3, 60) }, "Mains à côté des cuisses"),
    F({ hip: [0, 12], t: 84, an: { to: [21, 7] }, ln: straight([0, 12], 14, 35) }, "Talons décollés, buste droit", arrow([108, 10], [108, 40])),
  ] },

  // Sol, cardio et boxe
  "planche-cote": { view: "front", mat: [-20, 168], frames: [
    F({ hip: [73, 38], t: 160, an: { to: [71, 53], b: 1 }, af: { to: [23, 7], s: 0.55 }, ln: { to: [152, 18], f: 0 }, lf: { to: [150, 8], f: 0 } }, "Coude sous l'épaule, bassin haut"),
  ] },
  "hollow": { view: "side", mat: [-106, 92], frames: [
    F({ hip: [0, 12], t: 168, an: { to: [6, 28], b: 1 }, ln: { to: [34, 40], f: 30 } }, "Plus facile : genoux pliés"),
    F({ hip: [0, 12], t: 168, bow: -3, an: { to: [-97, 34], b: 1 }, ln: straight([0, 12], 15, 20) }, "Bas du dos collé au tapis"),
  ] },
  "burpees": { view: "side", frames: [
    F({ hip: [-28, 44], t: 24, an: { to: [24, 8] }, ln: { to: [-10, 6] } }, "Mains au sol"),
    F({ hip: [-40, 17], t: 5, an: { to: [4, 5] }, ln: { to: [-121, 12], f: -75 } }, "Poitrine au sol"),
    F({ hip: [0, 110], t: 90, an: { to: [14, 204] }, ln: { to: [-2, 29], f: -60 } }, "Saut, bras en haut"),
  ] },
  "shadow-boxing": { view: "side", frames: [
    F(guard, "Garde : mains au menton"),
    F({ hip: [6, 79], t: 80, an: { to: [67, 134] }, af: { to: [30, 136] }, ln: { to: [-24, 13], f: -45 }, lf: { to: [22, 5] } }, "Direct arrière : la hanche tourne", arrow([-16, 44], [-2, 38], [10, 46])),
  ] },
  "frappes-rapides": { view: "side", frames: [
    F({ ...guard, hip: [2, 80], af: { to: [58, 130] }, an: { to: [20, 140] }, lf: { to: [20, 8], f: -22 } }, "Direct avant"),
    F({ ...guard, hip: [4, 80], an: { to: [61, 132] }, af: { to: [30, 138] }, lf: { to: [20, 8], f: -22 } }, "Direct arrière"),
  ] },

  // Mobilité
  "squat-profond-espalier": { view: "side", wall: WALL, frames: [F({ hip: [70, 30], t: 100, face: -1, an: { to: [9, 90], b: 1 }, ln: { to: [46, 5], f: 180 } }, "Talons au sol, dos long")] },
  "etirement-hanche": { view: "side", mat: [-70, 60], frames: [
    F({ hip: [0, 47], t: 90, an: { to: [18, 60] }, ln: { to: [38, 5] }, lf: { to: [-38, 9], f: 190 } }, "Départ"),
    F({ hip: [16, 41], t: 92, an: { to: [32, 56] }, ln: { to: [38, 5] }, lf: { to: [-34, 9], f: 190 } }, "Bassin avancé, fesse serrée", arrow([-26, 66], [-2, 66])),
  ] },
  "etirement-ischios-espalier": { view: "side", wall: WALL, frames: [F({ hip: [88, 85], t: 122, face: -1, an: { to: [46, 88] }, ln: { to: [90, 5], f: 180 }, lf: { to: [14, 80], f: 100 } }, "Dos plat, bascule depuis les hanches")] },
  "balancier-jambe": { view: "side", ladder: 6, frames: [
    F({ ...stand, an: { to: [34, 104] }, af: { to: [-10, 80] }, ln: straight([0, 86], -122, -70), lf: { to: [0, 5] } }, "Derrière, sans cambrer"),
    F({ ...stand, an: { to: [34, 104] }, af: { to: [-10, 80] }, ln: straight([0, 86], -14, 70), lf: { to: [0, 5] } }, "Devant, jambe tendue", arrow([34, 18], [72, 28], [94, 52])),
  ] },
  "contracte-relache-ischios": { view: "side", wall: WALL, frames: [
    F({ hip: [88, 85], t: 106, face: -1, an: { to: [54, 92] }, ln: { to: [90, 5], f: 180 }, lf: { to: [14, 80], f: 100 } }, "Pousse le talon vers le bas, 5 s", arrow([28, 124], [28, 98])),
    F({ hip: [88, 85], t: 130, face: -1, an: { to: [38, 86] }, ln: { to: [90, 5], f: 180 }, lf: { to: [14, 80], f: 100 } }, "Relâche et avance le buste, 5 s", arrow([88, 158], [66, 158], [48, 146])),
  ] },
  "pince-assise-dynamique": { view: "side", mat: [-40, 112], frames: [
    F({ hip: [0, 12], t: 88, an: { to: [34, 22] }, ln: straight([0, 12], -3, 75) }, "Assis grand, jambes tendues"),
    F({ hip: [0, 12], t: 44, an: { to: [74, 18] }, ln: straight([0, 12], -3, 75) }, "Poitrine vers les pieds, dos long", arrow([26, 92], [56, 84], [70, 62])),
  ] },
  "etirement-dos-espalier": { view: "side", wall: WALL, frames: [F({ hip: [104, 84], t: 176, face: -1, an: { to: [9, 90] }, ln: { to: [106, 5], f: 180 } }, "Fesses en arrière, bras tendus", arrow([112, 122], [138, 122]))] },
  "etirement-pecs-espalier": { view: "front", wall: { x: -76, side: 1 }, frames: [F({ hip: [0, 86], t: 90, af: { to: [-67, 135], b: 1 }, an: { to: [32, 82] }, ln: { to: [13, 5] }, lf: { to: [-13, 5] } }, "Main à hauteur d'épaule, tourne à l'opposé", arrow([20, 178], [42, 172], [46, 156]))] },
};
