// Bibliothèque d'exercices de musculation de Macrolens, écrite pour l'appli (noms, muscles,
// consignes). Aucune image : les consignes courtes suffisent en salle et rien n'est sous licence.

export type Muscle =
  | "pecs" | "dos" | "trapezes" | "epaules" | "biceps" | "triceps" | "avantbras"
  | "abdos" | "lombaires" | "fessiers" | "quadriceps" | "ischios" | "adducteurs" | "mollets";
export type Equipment = "barre" | "halteres" | "machine" | "poulie" | "kettlebell" | "elastique" | "pdc";
/** charge : kg × reps. pdc : reps au poids du corps, lest possible. temps : secondes tenues. */
export type LoadKind = "charge" | "pdc" | "temps";

export type Exercise = {
  id: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: Equipment;
  kind: LoadKind;
  /** Mouvement poly-articulaire (plusieurs articulations) ou d'isolation. */
  compound: boolean;
  cues: string[];
};

export const MUSCLES: Record<Muscle, string> = {
  pecs: "Pectoraux", dos: "Dos", trapezes: "Trapèzes", epaules: "Épaules", biceps: "Biceps", triceps: "Triceps",
  avantbras: "Avant-bras", abdos: "Abdos", lombaires: "Lombaires", fessiers: "Fessiers", quadriceps: "Quadriceps",
  ischios: "Ischios", adducteurs: "Adducteurs", mollets: "Mollets",
};
/** À quoi sert chaque muscle, en une phrase simple (affiché sous le schéma du corps). */
export const MUSCLE_ROLE: Record<Muscle, string> = {
  pecs: "rapprochent les bras devant toi et poussent vers l'avant",
  dos: "tirent les bras vers le corps et vers le bas (grand dorsal, rhomboïdes)",
  trapezes: "haussent, serrent et stabilisent les omoplates",
  epaules: "lèvent le bras devant, sur le côté ou en arrière (deltoïdes)",
  biceps: "plient le coude et tournent la paume vers le haut",
  triceps: "tendent le coude, ils travaillent dans toutes les poussées",
  avantbras: "serrent la prise et stabilisent le poignet",
  abdos: "gainent le tronc, protègent le dos et enroulent la colonne",
  lombaires: "gardent le dos droit et redressent le buste",
  fessiers: "tendent la hanche (se relever, pousser le bassin vers l'avant)",
  quadriceps: "tendent le genou, moteur principal pour se relever",
  ischios: "plient le genou et aident les fessiers à tendre la hanche",
  adducteurs: "rapprochent les cuisses et stabilisent la hanche en bas du squat",
  mollets: "montent sur la pointe des pieds et stabilisent la cheville",
};

export const MUSCLE_ORDER = Object.keys(MUSCLES) as Muscle[];

export const EQUIPMENTS: Record<Equipment, string> = {
  barre: "Barre", halteres: "Haltères", machine: "Machine", poulie: "Poulie", kettlebell: "Kettlebell", elastique: "Élastique", pdc: "Poids du corps",
};

/** Plus petit saut de charge courant pour ce matériel (kg). Haltères : par haltère. */
export const INCREMENT: Record<Equipment, number> = {
  barre: 2.5, halteres: 2, machine: 5, poulie: 2.5, kettlebell: 4, elastique: 0, pdc: 2.5,
};

const x = (
  id: string, name: string, primary: Muscle[], secondary: Muscle[], equipment: Equipment, compound: boolean, cues: string[], kind: LoadKind = "charge",
): Exercise => ({ id, name, primary, secondary, equipment, kind, compound, cues });

export const EXERCISES: Exercise[] = [
  // Pectoraux
  x("dc-barre", "Développé couché barre", ["pecs"], ["triceps", "epaules"], "barre", true, ["Omoplates serrées et basses, pieds bien ancrés au sol.", "Descends la barre au bas des pectoraux, coudes à environ 45° du buste.", "Pousse en gardant les fesses sur le banc."]),
  x("dc-halteres", "Développé couché haltères", ["pecs"], ["triceps", "epaules"], "halteres", true, ["Descends les haltères sur les côtés de la poitrine, avant-bras verticaux.", "Remonte en rapprochant légèrement les haltères sans les cogner."]),
  x("di-barre", "Développé incliné barre", ["pecs"], ["epaules", "triceps"], "barre", true, ["Banc à 30° environ, pas plus.", "Descends la barre sous les clavicules."]),
  x("di-halteres", "Développé incliné haltères", ["pecs"], ["epaules", "triceps"], "halteres", true, ["Banc à 30°, omoplates serrées.", "Amplitude complète, étirement en bas sans rebond."]),
  x("dips", "Dips", ["pecs", "triceps"], ["epaules"], "pdc", true, ["Penche le buste vers l'avant pour viser les pectoraux.", "Descends jusqu'à ce que les épaules passent un peu sous les coudes, si tes épaules le tolèrent."], "pdc"),
  x("pompes", "Pompes", ["pecs"], ["triceps", "epaules", "abdos"], "pdc", true, ["Corps gainé en planche, du talon à la tête.", "Poitrine jusqu'au sol, coudes pas trop écartés."], "pdc"),
  x("ecarte-halteres", "Écarté haltères", ["pecs"], ["epaules"], "halteres", false, ["Coudes légèrement fléchis et fixes tout le mouvement.", "Descends jusqu'à sentir l'étirement, sans forcer l'épaule."]),
  x("ecarte-poulie", "Écarté à la poulie vis-à-vis", ["pecs"], ["epaules"], "poulie", false, ["Un pied devant, buste légèrement penché.", "Ramène les mains devant toi comme pour serrer un arbre."]),
  x("pec-deck", "Pec deck", ["pecs"], [], "machine", false, ["Règle le siège pour que les poignées soient à hauteur de poitrine.", "Serre 1 seconde en fin de mouvement."]),
  x("presse-pecs", "Presse à pectoraux", ["pecs"], ["triceps", "epaules"], "machine", true, ["Dos collé au dossier, omoplates serrées.", "Pousse sans verrouiller complètement les coudes."]),

  // Dos
  x("traction", "Tractions pronation", ["dos"], ["biceps", "avantbras"], "pdc", true, ["Mains un peu plus larges que les épaules, paumes vers l'avant.", "Tire les coudes vers les hanches, menton au-dessus de la barre.", "Descends bras tendus à chaque répétition."], "pdc"),
  x("traction-supination", "Tractions supination", ["dos", "biceps"], ["avantbras"], "pdc", true, ["Mains écartées de la largeur des épaules, paumes vers toi.", "Monte la poitrine vers la barre."], "pdc"),
  x("tirage-vertical", "Tirage vertical", ["dos"], ["biceps"], "poulie", true, ["Cale bien les cuisses sous les boudins.", "Tire la barre vers le haut de la poitrine, buste légèrement en arrière.", "Remonte lentement, bras tendus."]),
  x("tirage-serre", "Tirage vertical prise serrée", ["dos"], ["biceps"], "poulie", true, ["Poignée triangle, coudes le long du corps.", "Tire vers le sternum."]),
  x("rowing-barre", "Rowing barre", ["dos"], ["biceps", "lombaires", "trapezes"], "barre", true, ["Buste penché à 45° environ, dos plat.", "Tire la barre vers le nombril, coudes près du corps.", "Pas d'élan avec les jambes."]),
  x("rowing-haltere", "Rowing haltère un bras", ["dos"], ["biceps", "trapezes"], "halteres", true, ["Main et genou en appui sur le banc, dos plat.", "Tire l'haltère vers la hanche, pas vers l'épaule."]),
  x("tirage-horizontal", "Tirage horizontal à la poulie", ["dos"], ["biceps", "trapezes"], "poulie", true, ["Buste droit et fixe, ne te balance pas.", "Tire la poignée vers le ventre en serrant les omoplates."]),
  x("rowing-machine", "Rowing machine", ["dos"], ["biceps", "trapezes"], "machine", true, ["Poitrine collée au support.", "Serre les omoplates en fin de mouvement."]),
  x("pullover-poulie", "Pull-over à la poulie", ["dos"], ["triceps"], "poulie", false, ["Bras presque tendus, descends la barre jusqu'aux cuisses.", "Garde le buste immobile."]),
  x("shrug-halteres", "Shrugs haltères", ["trapezes"], ["avantbras"], "halteres", false, ["Monte les épaules vers les oreilles, sans rouler.", "Tiens 1 seconde en haut."]),
  x("face-pull", "Face pull", ["epaules", "trapezes"], ["dos"], "poulie", false, ["Corde à hauteur des yeux.", "Tire vers le visage en écartant les mains, coudes hauts."]),

  // Épaules
  x("dm-barre", "Développé militaire barre", ["epaules"], ["triceps", "trapezes"], "barre", true, ["Debout, fessiers et abdos serrés.", "Pousse la barre au-dessus de la tête, la tête passe sous la barre."]),
  x("dm-halteres", "Développé épaules haltères", ["epaules"], ["triceps"], "halteres", true, ["Assis, dos contre le dossier.", "Descends les haltères à hauteur d'oreilles."]),
  x("presse-epaules", "Presse à épaules", ["epaules"], ["triceps"], "machine", true, ["Poignées à hauteur d'épaules au départ.", "Pousse sans cambrer."]),
  x("elev-laterales", "Élévations latérales", ["epaules"], ["trapezes"], "halteres", false, ["Coudes légèrement fléchis, monte jusqu'à hauteur d'épaules.", "Pense à écarter les haltères plutôt qu'à les monter."]),
  x("elev-laterales-poulie", "Élévation latérale à la poulie", ["epaules"], [], "poulie", false, ["Poulie basse, câble qui passe devant toi.", "Monte doucement jusqu'à l'horizontale."]),
  x("oiseau", "Oiseau haltères", ["epaules"], ["trapezes", "dos"], "halteres", false, ["Buste penché, dos plat.", "Écarte les bras comme des ailes, petits poids."]),
  x("reverse-fly", "Reverse fly machine", ["epaules"], ["trapezes"], "machine", false, ["Poitrine contre le dossier du pec deck.", "Ouvre les bras vers l'arrière, sans hausser les épaules."]),
  x("elev-frontales", "Élévations frontales", ["epaules"], [], "halteres", false, ["Monte devant toi jusqu'à hauteur des yeux.", "Pas d'élan avec le buste."]),

  // Bras
  x("curl-barre", "Curl barre", ["biceps"], ["avantbras"], "barre", false, ["Coudes fixes contre le corps.", "Descends bras presque tendus, sans balancer."]),
  x("curl-halteres", "Curl haltères", ["biceps"], ["avantbras"], "halteres", false, ["Tourne les paumes vers le haut en montant.", "Un bras après l'autre ou les deux ensemble."]),
  x("curl-marteau", "Curl marteau", ["biceps", "avantbras"], [], "halteres", false, ["Paumes face à face tout le mouvement.", "Coudes fixes."]),
  x("curl-poulie", "Curl à la poulie", ["biceps"], ["avantbras"], "poulie", false, ["Recule d'un pas pour garder la tension en bas."]),
  x("curl-pupitre", "Curl pupitre", ["biceps"], [], "machine", false, ["Aisselles calées en haut du pupitre.", "Descends jusqu'à bras presque tendus."]),
  x("extension-poulie", "Extension triceps à la poulie", ["triceps"], [], "poulie", false, ["Coudes collés au corps, seuls les avant-bras bougent.", "Tends complètement les bras en bas."]),
  x("barre-front", "Barre au front", ["triceps"], [], "barre", false, ["Allongé, barre au-dessus du front, coudes vers le plafond.", "Descends lentement derrière la tête, remonte en tendant les bras."]),
  x("extension-nuque", "Extension triceps au-dessus de la tête", ["triceps"], [], "halteres", false, ["Haltère tenu à deux mains derrière la tête.", "Coudes pointés vers le haut, ne les écarte pas."]),
  x("dc-serre", "Développé couché prise serrée", ["triceps", "pecs"], ["epaules"], "barre", true, ["Mains à la largeur des épaules.", "Coudes le long du corps en descendant."]),
  x("dips-banc", "Dips entre deux bancs", ["triceps"], ["pecs", "epaules"], "pdc", false, ["Mains derrière toi sur le banc, fesses proches.", "Descends à 90° aux coudes."], "pdc"),
  x("curl-poignets", "Curl poignets", ["avantbras"], [], "halteres", false, ["Avant-bras posés sur les cuisses.", "Seuls les poignets bougent."]),

  // Jambes
  x("squat", "Squat barre", ["quadriceps", "fessiers"], ["adducteurs", "lombaires", "abdos"], "barre", true, ["Barre sur le haut du dos, pieds largeur d'épaules.", "Descends en poussant les genoux dans l'axe des pieds.", "Cuisses au moins parallèles au sol si ta mobilité le permet."]),
  x("squat-goblet", "Goblet squat", ["quadriceps", "fessiers"], ["adducteurs", "abdos"], "kettlebell", true, ["Charge tenue contre la poitrine.", "Descends entre les jambes, buste droit."]),
  x("squat-avant", "Squat avant", ["quadriceps"], ["fessiers", "abdos"], "barre", true, ["Barre posée sur l'avant des épaules, coudes hauts.", "Buste le plus vertical possible."]),
  x("presse", "Presse à cuisses", ["quadriceps", "fessiers"], ["adducteurs"], "machine", true, ["Bas du dos collé au dossier tout le mouvement.", "Ne verrouille pas les genoux en haut."]),
  x("hack-squat", "Hack squat", ["quadriceps"], ["fessiers"], "machine", true, ["Pieds au milieu de la plateforme.", "Descends lentement, remonte sans à-coups."]),
  x("fentes", "Fentes marchées", ["quadriceps", "fessiers"], ["adducteurs", "ischios"], "halteres", true, ["Grand pas, genou arrière qui frôle le sol.", "Le genou avant reste dans l'axe du pied."]),
  x("bulgare", "Squat bulgare", ["quadriceps", "fessiers"], ["adducteurs"], "halteres", true, ["Pied arrière posé sur un banc.", "Descends droit, poids sur la jambe avant."]),
  x("leg-extension", "Leg extension", ["quadriceps"], [], "machine", false, ["Genou aligné avec l'axe de la machine.", "Tiens 1 seconde jambes tendues."]),
  x("sdt", "Soulevé de terre", ["ischios", "fessiers", "lombaires"], ["dos", "trapezes", "avantbras", "quadriceps"], "barre", true, ["Barre au-dessus du milieu des pieds, tibias près de la barre.", "Dos plat, pousse le sol avec les jambes.", "La barre frôle les jambes tout le trajet."]),
  x("sdt-roumain", "Soulevé de terre roumain", ["ischios", "fessiers"], ["lombaires", "avantbras"], "barre", true, ["Genoux légèrement fléchis et fixes.", "Recule les fesses, dos plat, jusqu'à sentir l'étirement derrière les cuisses."]),
  x("sdt-roumain-halteres", "Soulevé de terre roumain haltères", ["ischios", "fessiers"], ["lombaires"], "halteres", true, ["Haltères le long des cuisses.", "Bascule depuis les hanches, dos plat."]),
  x("leg-curl", "Leg curl allongé", ["ischios"], ["mollets"], "machine", false, ["Hanches collées au banc.", "Remonte les talons vers les fesses, redescends lentement."]),
  x("leg-curl-assis", "Leg curl assis", ["ischios"], [], "machine", false, ["Cuisses bien calées sous le boudin.", "Contrôle la remontée."]),
  x("hip-thrust", "Hip thrust", ["fessiers"], ["ischios"], "barre", true, ["Haut du dos sur un banc, barre sur les hanches avec une mousse.", "Monte jusqu'à l'alignement épaules, hanches, genoux et serre les fessiers."]),
  x("pont-fessier", "Pont fessier", ["fessiers"], ["ischios"], "pdc", false, ["Allongé au sol, pieds près des fesses.", "Monte le bassin et serre 2 secondes."], "pdc"),
  x("abducteurs", "Machine abducteurs", ["fessiers"], [], "machine", false, ["Ouvre les jambes lentement, garde le buste immobile."]),
  x("adducteurs-machine", "Machine adducteurs", ["adducteurs"], [], "machine", false, ["Referme les jambes sans à-coups."]),
  x("swing", "Kettlebell swing", ["fessiers", "ischios"], ["lombaires", "abdos", "avantbras"], "kettlebell", true, ["C'est un mouvement de hanches, pas un squat.", "Projette les hanches vers l'avant, les bras ne font que tenir."]),
  x("mollets-debout", "Mollets debout", ["mollets"], [], "machine", false, ["Talons qui descendent sous la marche.", "Monte sur la pointe des pieds et tiens 1 seconde."]),
  x("mollets-assis", "Mollets assis", ["mollets"], [], "machine", false, ["Genoux à 90°.", "Amplitude complète, sans rebond."]),

  // Gainage et abdos
  x("planche", "Gainage planche", ["abdos"], ["epaules", "lombaires"], "pdc", false, ["Appui sur les avant-bras, corps aligné.", "Serre fessiers et abdos, respire normalement."], "temps"),
  x("planche-cote", "Gainage latéral", ["abdos"], ["fessiers"], "pdc", false, ["Coude sous l'épaule, hanches hautes.", "Fais les deux côtés."], "temps"),
  x("crunch", "Crunch", ["abdos"], [], "pdc", false, ["Enroule le haut du dos, les lombaires restent au sol.", "Expire en montant."], "pdc"),
  x("releve-jambes", "Relevé de jambes suspendu", ["abdos"], ["avantbras"], "pdc", false, ["Suspendu à la barre, monte les genoux puis le bassin.", "Évite de te balancer."], "pdc"),
  x("crunch-poulie", "Crunch à la poulie", ["abdos"], [], "poulie", false, ["À genoux, corde derrière la tête.", "Enroule la colonne, les hanches ne bougent pas."]),
  x("roulette", "Roulette abdominale", ["abdos"], ["epaules", "lombaires"], "pdc", false, ["À genoux, dos rond au départ.", "Avance tant que le bas du dos ne se creuse pas."], "pdc"),
  x("pallof", "Pallof press", ["abdos"], [], "elastique", false, ["De profil à l'élastique ou à la poulie.", "Tends les bras devant toi sans laisser le buste tourner."]),
  x("lombaires-banc", "Extensions lombaires", ["lombaires"], ["fessiers", "ischios"], "pdc", false, ["Bassin calé sur le banc à 45°.", "Remonte jusqu'à l'alignement, pas au-delà."], "pdc"),

  // Élastiques et maison
  x("tirage-elastique", "Tirage élastique", ["dos"], ["biceps"], "elastique", true, ["Élastique fixé à hauteur de poitrine.", "Tire vers le ventre, omoplates serrées."], "pdc"),
  x("squat-pdc", "Squat au poids du corps", ["quadriceps", "fessiers"], ["adducteurs"], "pdc", true, ["Bras devant pour l'équilibre.", "Descends le plus bas possible en gardant les talons au sol."], "pdc"),
  x("rowing-inverse", "Rowing inversé", ["dos"], ["biceps", "trapezes"], "pdc", true, ["Sous une barre basse, corps gainé.", "Tire la poitrine vers la barre."], "pdc"),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

/** reps = bas de la fourchette visée ; repsMax (facultatif) = haut de la fourchette (double progression). */
export type TemplateItem = { exId: string; sets: number; reps: number; repsMax?: number; rest: number };
/** from : nom du coach quand la séance a été envoyée depuis l'espace coach ; at : date de la dernière version. */
export type Template = { id: string; name: string; note?: string; from?: string; at?: number; items: TemplateItem[] };

const t = (exId: string, sets: number, reps: number | [number, number], rest = 90): TemplateItem =>
  Array.isArray(reps) ? { exId, sets, reps: reps[0], repsMax: reps[1], rest } : { exId, sets, reps, rest };

/**
 * Séances de départ. Les gros mouvements ont un nombre de reps fixe (on monte la charge dès que
 * toutes les séries sont réussies), les autres une fourchette (on gagne des reps, puis de la charge).
 */
export const BUILTIN_TEMPLATES: Template[] = [
  { id: "fb-a", name: "Full body A", note: "À alterner avec Full body B, 3 fois par semaine. Idéal pour débuter.", items: [t("squat", 3, 5, 150), t("dc-barre", 3, 5, 150), t("rowing-barre", 3, [8, 12], 120), t("elev-laterales", 2, [12, 15], 60), t("planche", 3, 40, 60)] },
  { id: "fb-b", name: "Full body B", note: "À alterner avec Full body A.", items: [t("sdt", 3, 5, 180), t("dm-barre", 3, 5, 150), t("tirage-vertical", 3, [8, 12], 120), t("fentes", 2, [10, 12], 90), t("curl-halteres", 2, [10, 15], 60)] },
  { id: "haut", name: "Haut du corps", note: "4 séances par semaine avec Bas du corps.", items: [t("dc-barre", 4, 6, 150), t("rowing-barre", 4, [6, 10], 120), t("di-halteres", 3, [8, 12], 90), t("tirage-vertical", 3, [8, 12], 90), t("elev-laterales", 3, [12, 15], 60), t("extension-poulie", 2, [10, 15], 60), t("curl-halteres", 2, [10, 15], 60)] },
  { id: "bas", name: "Bas du corps", items: [t("squat", 4, 6, 180), t("sdt-roumain", 3, [8, 10], 150), t("presse", 3, [10, 15], 120), t("leg-curl", 3, [10, 15], 90), t("mollets-debout", 3, [12, 20], 60), t("releve-jambes", 3, [10, 15], 60)] },
  { id: "push", name: "Push (poussée)", note: "Push, pull et jambes : 3 à 6 séances par semaine.", items: [t("dc-barre", 4, 6, 150), t("dm-halteres", 3, [8, 12], 120), t("di-halteres", 3, [8, 12], 90), t("elev-laterales", 3, [12, 15], 60), t("extension-poulie", 3, [10, 15], 60)] },
  { id: "pull", name: "Pull (tirage)", items: [t("traction", 4, [6, 10], 150), t("rowing-haltere", 3, [8, 12], 90), t("tirage-horizontal", 3, [10, 12], 90), t("face-pull", 3, [12, 15], 60), t("curl-barre", 3, [8, 12], 60)] },
  { id: "legs", name: "Jambes", items: [t("squat", 4, 6, 180), t("sdt-roumain", 3, [8, 10], 150), t("bulgare", 3, [8, 12], 90), t("leg-curl", 3, [10, 15], 90), t("mollets-assis", 3, [12, 20], 60)] },
  { id: "maison", name: "Maison sans matériel", note: "En circuit si tu veux : enchaîne et repose-toi à la fin du tour.", items: [t("pompes", 3, [10, 20], 60), t("squat-pdc", 3, [15, 25], 60), t("rowing-inverse", 3, [8, 15], 60), t("fentes", 3, [10, 15], 60), t("planche", 3, 45, 45)] },
];

/** Un programme enchaîne des séances dans l'ordre, la suivante est proposée automatiquement. */
export type Program = { id: string; name: string; perWeek: string; note?: string; templateIds: string[] };
export const BUILTIN_PROGRAMS: Program[] = [
  { id: "p-fb", name: "Débuter en full body", perWeek: "3 séances par semaine", note: "Un jour sur deux, en alternant A et B.", templateIds: ["fb-a", "fb-b"] },
  { id: "p-hb", name: "Haut / Bas", perWeek: "4 séances par semaine", note: "Par exemple lundi, mardi, jeudi, vendredi.", templateIds: ["haut", "bas"] },
  { id: "p-ppl", name: "Push Pull Jambes", perWeek: "3 à 6 séances par semaine", note: "Une fois ou deux le cycle par semaine.", templateIds: ["push", "pull", "legs"] },
  { id: "p-maison", name: "À la maison", perWeek: "3 séances par semaine", templateIds: ["maison"] },
];
