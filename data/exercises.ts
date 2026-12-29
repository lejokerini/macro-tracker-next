// Bibliothèque d'exercices de musculation de Macrolens, écrite pour l'appli (noms, muscles,
// consignes). Aucune image extérieure : les exercices à la maison ont un dessin calculé par l'appli
// (data/figures.ts) et un placement détaillé (data/exercise-details.ts).

export type Muscle =
  | "pecs" | "dos" | "trapezes" | "epaules" | "biceps" | "triceps" | "avantbras"
  | "abdos" | "psoas" | "lombaires" | "fessiers" | "quadriceps" | "ischios" | "adducteurs" | "mollets";
export type Equipment = "barre" | "halteres" | "machine" | "poulie" | "kettlebell" | "espalier" | "elastique" | "pdc";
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
  /** Un côté après l'autre : les reps notées sont celles de chaque côté. */
  side?: boolean;
  /** Durée fixe (étirement, round de boxe) : ne compte ni dans les séries par muscle ni dans les records. */
  fixed?: boolean;
};

export const MUSCLES: Record<Muscle, string> = {
  pecs: "Pectoraux", dos: "Dos", trapezes: "Trapèzes", epaules: "Épaules", biceps: "Biceps", triceps: "Triceps",
  avantbras: "Avant-bras", abdos: "Abdos", psoas: "Psoas", lombaires: "Lombaires", fessiers: "Fessiers", quadriceps: "Quadriceps",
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
  psoas: "lève le genou vers la poitrine et stabilise le bas du dos (principal fléchisseur de la hanche)",
  lombaires: "gardent le dos droit et redressent le buste",
  fessiers: "tendent la hanche (se relever, pousser le bassin vers l'avant)",
  quadriceps: "tendent le genou, moteur principal pour se relever",
  ischios: "plient le genou et aident les fessiers à tendre la hanche",
  adducteurs: "rapprochent les cuisses et stabilisent la hanche en bas du squat",
  mollets: "montent sur la pointe des pieds et stabilisent la cheville",
};

export const MUSCLE_ORDER = Object.keys(MUSCLES) as Muscle[];

export const EQUIPMENTS: Record<Equipment, string> = {
  barre: "Barre", halteres: "Haltères", machine: "Machine", poulie: "Poulie", kettlebell: "Kettlebell", espalier: "Espalier", elastique: "Élastique", pdc: "Poids du corps",
};

/** Plus petit saut de charge courant pour ce matériel (kg). Haltères : par haltère. */
export const INCREMENT: Record<Equipment, number> = {
  barre: 2.5, halteres: 2, machine: 5, poulie: 2.5, kettlebell: 4, espalier: 2.5, elastique: 0, pdc: 2.5,
};

const x = (
  id: string, name: string, primary: Muscle[], secondary: Muscle[], equipment: Equipment, compound: boolean, cues: string[], kind: LoadKind = "charge",
): Exercise => ({ id, name, primary, secondary, equipment, kind, compound, cues });
/** Exercice fait un côté après l'autre (reps par bras ou par jambe). */
const x1 = (...a: Parameters<typeof x>): Exercise => ({ ...x(...a), side: true });
const stretch = (id: string, name: string, primary: Muscle[], equipment: Equipment, side: boolean, cues: string[]): Exercise =>
  ({ ...x(id, name, primary, [], equipment, false, cues, "temps"), fixed: true, ...(side ? { side } : {}) });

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
  x1("planche-cote", "Gainage latéral", ["abdos"], ["fessiers"], "pdc", false, ["Coude sous l'épaule, hanches hautes.", "Fais les deux côtés."], "temps"),
  x("crunch", "Crunch", ["abdos"], [], "pdc", false, ["Enroule le haut du dos, les lombaires restent au sol.", "Expire en montant."], "pdc"),
  x("releve-jambes", "Relevé de jambes suspendu", ["abdos"], ["psoas", "avantbras"], "pdc", false, ["Suspendu à la barre, monte les genoux puis le bassin.", "Évite de te balancer."], "pdc"),
  x("crunch-poulie", "Crunch à la poulie", ["abdos"], [], "poulie", false, ["À genoux, corde derrière la tête.", "Enroule la colonne, les hanches ne bougent pas."]),
  x("roulette", "Roulette abdominale", ["abdos"], ["epaules", "lombaires"], "pdc", false, ["À genoux, dos rond au départ.", "Avance tant que le bas du dos ne se creuse pas."], "pdc"),
  x("pallof", "Pallof press", ["abdos"], [], "elastique", false, ["De profil à l'élastique ou à la poulie.", "Tends les bras devant toi sans laisser le buste tourner."]),
  x("lombaires-banc", "Extensions lombaires", ["lombaires"], ["fessiers", "ischios"], "pdc", false, ["Bassin calé sur le banc à 45°.", "Remonte jusqu'à l'alignement, pas au-delà."], "pdc"),

  // Élastiques et maison
  x("tirage-elastique", "Tirage élastique", ["dos"], ["biceps"], "elastique", true, ["Élastique fixé à hauteur de poitrine.", "Tire vers le ventre, omoplates serrées."], "pdc"),
  x("squat-pdc", "Squat au poids du corps", ["quadriceps", "fessiers"], ["adducteurs"], "pdc", true, ["Bras devant pour l'équilibre.", "Descends le plus bas possible en gardant les talons au sol."], "pdc"),
  x("rowing-inverse", "Rowing inversé", ["dos"], ["biceps", "trapezes"], "pdc", true, ["Sous une barre basse, corps gainé.", "Tire la poitrine vers la barre."], "pdc"),

  // Espalier (barreaux fixés au mur)
  x1("bulgare-espalier", "Squat bulgare, pied sur l'espalier", ["quadriceps", "fessiers"], ["adducteurs", "ischios"], "espalier", true, ["Dos à l'espalier, dessus du pied arrière sur un barreau à hauteur de genou. Kettlebell contre la poitrine.", "Descends droit, le poids sur la jambe avant, genou dans l'axe du pied.", "Plus facile : sans charge et moins bas. Plus dur : 2 secondes de pause en bas."], "pdc"),
  x1("pistol-espalier", "Squat à une jambe, main sur l'espalier", ["quadriceps", "fessiers"], ["adducteurs", "abdos"], "espalier", true, ["De profil à l'espalier, une main sur un barreau à hauteur de hanche, l'autre jambe tendue devant toi.", "Descends aussi bas que ton talon reste au sol, aide-toi de la main juste ce qu'il faut.", "Plus facile : assieds-toi sur une chaise puis relève-toi. Plus dur : la main ne fait qu'effleurer le barreau."], "pdc"),
  x("pompes-espalier", "Pompes, pieds sur l'espalier", ["pecs"], ["epaules", "triceps", "abdos"], "espalier", true, ["Mains au sol, pointes de pieds sur le 2e ou le 3e barreau, corps droit de la tête aux talons.", "Descends le haut de la poitrine vers le sol, sans creuser le bas du dos.", "Plus facile : un barreau plus bas. Plus dur : un barreau plus haut."], "pdc"),
  x("traction-espalier", "Tractions à l'espalier", ["dos"], ["biceps", "avantbras"], "espalier", true, ["Face à l'espalier, mains sur le barreau du haut, talons ramenés vers les fesses pour ne pas cogner les genoux.", "Tire les coudes vers les hanches, puis redescends bras tendus en contrôlant.", "Plus facile : un pied en appui léger sur un barreau. Plus dur : descente en 5 secondes."], "pdc"),
  x1("rowing-espalier", "Rowing à un bras à l'espalier", ["dos"], ["biceps", "trapezes", "avantbras"], "espalier", true, ["Pieds contre le bas de l'espalier, une main sur un barreau à hauteur de poitrine, corps gainé et penché en arrière, bras tendu.", "Tire la poitrine vers le barreau, coude près du corps, sans tourner le buste.", "Plus facile : à deux bras. Plus dur : 3 secondes de pause, poitrine au barreau."], "pdc"),
  x("nordic-espalier", "Nordic curl à l'espalier", ["ischios"], ["fessiers", "mollets"], "espalier", false, ["À genoux sur le tapis plié, dos à l'espalier, talons calés sous le barreau le plus bas.", "Hanches tendues, freine la descente le plus longtemps possible, rattrape-toi sur les mains et repousse le sol pour remonter.", "Plus facile : freine seulement le début de la descente. Si tes pieds ne passent pas sous le barreau, fais des ponts fessiers à une jambe."], "pdc"),
  x("releve-jambes-espalier", "Relevé de jambes, dos à l'espalier", ["abdos"], ["psoas", "avantbras"], "espalier", false, ["Suspendu au barreau du haut, dos contre l'espalier.", "Monte les jambes en enroulant le bassin, redescends sans élan.", "Plus facile : genoux pliés. Plus dur : jambes tendues, pieds plus haut que les hanches."], "pdc"),
  x1("mollets-espalier", "Mollets à une jambe sur l'espalier", ["mollets"], [], "espalier", false, ["En chaussures, avant du pied sur le barreau le plus bas, une main sur l'espalier, la kettlebell dans l'autre.", "Descends le talon sous le barreau, monte le plus haut possible et tiens 1 seconde."], "pdc"),
  x("pompes-piquees-espalier", "Pompes piquées, pieds sur l'espalier", ["epaules"], ["triceps", "trapezes"], "espalier", true, ["Mains au sol, pieds sur un barreau à hauteur de genou, hanches hautes, corps en V à l'envers.", "Descends le haut du crâne vers le sol, un peu devant tes mains, puis pousse.", "Plus facile : pieds au sol. Plus dur : un barreau plus haut."], "pdc"),

  // Kettlebell
  x1("dev-kb", "Développé épaule kettlebell à un bras", ["epaules"], ["triceps", "abdos"], "kettlebell", true, ["Kettlebell contre l'avant-bras, poignet droit, coude près des côtes.", "Pousse au-dessus de la tête, fessiers et abdos serrés, sans te pencher.", "Plus dur : à genoux sur le tapis, ou descente en 4 secondes."]),
  x1("elev-laterale-kb", "Élévation latérale kettlebell", ["epaules"], ["trapezes", "avantbras"], "kettlebell", false, ["Une main sur l'espalier pour rester droit, l'autre tient la kettlebell le long de la cuisse.", "Monte le bras sur le côté jusqu'à hauteur d'épaule, sans élan.", "Plus facile : coude plié à 90°. Plus dur : 2 secondes de pause en haut."]),
  x1("extension-kb", "Extension triceps kettlebell à un bras", ["triceps"], [], "kettlebell", false, ["Kettlebell derrière la tête, coude pointé vers le plafond.", "Tends le bras sans bouger le coude, redescends lentement.", "Plus facile : à deux mains."]),
  x1("curl-kb", "Curl kettlebell à un bras", ["biceps"], ["avantbras"], "kettlebell", false, ["Coude fixe contre le corps, poignet droit.", "Monte sans balancer, redescends en 3 secondes jusqu'au bras tendu.", "Plus dur : descente en 5 secondes."]),
  x1("sdt-une-jambe-kb", "Soulevé de terre roumain à une jambe", ["ischios", "fessiers"], ["lombaires", "avantbras"], "kettlebell", true, ["Kettlebell dans la main opposée à la jambe d'appui, l'autre main effleure l'espalier pour l'équilibre.", "Recule les fesses, dos plat, bassin face au sol, jusqu'à sentir l'étirement derrière la cuisse.", "Plus facile : pointe du pied arrière posée au sol. Plus dur : sans toucher l'espalier."]),
  x1("swing-un-bras", "Kettlebell swing à un bras", ["fessiers", "ischios"], ["lombaires", "abdos", "avantbras"], "kettlebell", true, ["Mouvement de hanches, pas un squat : projette le bassin vers l'avant, le bras ne fait que tenir.", "Garde les épaules de face, la kettlebell monte à hauteur de poitrine.", "Plus dur : hanches plus explosives, repos plus court."]),
  x1("releve-turc", "Relevé turc (Turkish get-up)", ["abdos", "epaules"], ["fessiers", "quadriceps", "triceps"], "kettlebell", true, ["Allongé sur le tapis, bras tendu vers le plafond, yeux sur la kettlebell.", "Passe sur le coude, sur la main, monte le bassin, glisse la jambe dessous, genou au sol, puis debout. Redescends par le même chemin.", "Plus facile : sans kettlebell, poing fermé, le temps d'apprendre les étapes."]),
  x("sdt-jambes-tendues-kb", "Soulevé de terre jambes presque tendues, kettlebell", ["ischios"], ["fessiers", "lombaires"], "kettlebell", true, ["Kettlebell à deux mains, genoux à peine pliés. Recule les hanches et descends-la le long des jambes, dos plat.", "Arrête-toi dès que le bas du dos veut s'arrondir, tiens 2 secondes, puis remonte en serrant les fessiers.", "Plus facile : sans kettlebell, mains qui glissent sur les cuisses."]),
  x1("fente-arriere-kb", "Fentes arrière kettlebell", ["quadriceps", "fessiers"], ["ischios", "adducteurs"], "kettlebell", true, ["Kettlebell contre la poitrine, grand pas en arrière, genou qui frôle le tapis.", "Remonte en poussant dans le talon avant, buste droit.", "Plus facile : sans charge. Plus dur : enchaîne sans reposer le pied arrière."]),
  x1("epaule-dev-kb", "Épaulé-développé kettlebell à un bras", ["epaules", "fessiers"], ["triceps", "ischios", "abdos", "avantbras"], "kettlebell", true, ["Pars kettlebell entre les jambes, dos plat, et monte-la à l'épaule d'un coup de hanches.", "Garde-la près du corps pour qu'elle ne tape pas l'avant-bras, puis pousse au-dessus de la tête.", "Redescends à l'épaule, puis entre les jambes."]),

  // Cardio et force au poids du corps
  x("mountain-climbers", "Mountain climbers", ["abdos"], ["psoas", "epaules", "quadriceps"], "pdc", true, ["Position de pompe, épaules au-dessus des mains.", "Ramène un genou puis l'autre vers la poitrine, sans lever les fesses.", "Plus facile : au pas, mains sur un barreau bas ou un banc."], "temps"),
  x("burpees", "Burpees", ["quadriceps", "pecs"], ["fessiers", "epaules", "triceps", "abdos"], "pdc", true, ["Accroupis-toi, pose les mains, lance les pieds en arrière et descends la poitrine au sol.", "Ramène les pieds sous toi et saute, réception souple.", "Plus facile : recule un pied après l'autre et ne saute pas."], "pdc"),
  x1("pompes-archer", "Pompes archer", ["pecs"], ["triceps", "epaules", "abdos"], "pdc", true, ["Mains très écartées. Descends sur un bras, l'autre reste presque tendu.", "Garde les hanches de face, corps droit.", "Plus facile : genoux au tapis. Plus dur : l'autre main ne touche le sol que du bout des doigts."], "pdc"),
  x1("drapeau-espalier", "Drapeau groupé à l'espalier", ["abdos", "dos"], ["epaules", "avantbras"], "espalier", true, ["De profil, une main haute qui tire, une main basse bras tendu qui pousse.", "Décolle les pieds, genoux contre la poitrine, et tiens sans tourner les épaules.", "Plus facile : un pied en appui sur un barreau. Plus dur : tends une jambe, puis les deux."], "temps"),
  x("equilibre-espalier", "Équilibre sur les mains à l'espalier", ["epaules"], ["triceps", "trapezes", "abdos"], "espalier", true, ["Ventre vers l'espalier, monte les pieds barreau par barreau et rapproche les mains du mur.", "Pousse le sol, côtes rentrées, fessiers serrés. Redescends par les barreaux avant d'être épuisé.", "Plus facile : reste à mi-hauteur, corps en équerre. Plus dur : décolle un pied, puis les deux."], "temps"),
  x("equerre-espalier", "Équerre suspendue à l'espalier", ["abdos"], ["psoas", "quadriceps", "avantbras"], "espalier", false, ["Suspendu au barreau du haut, dos contre l'espalier, jambes tendues à l'horizontale.", "Épaules basses, pointes de pieds tendues.", "Plus facile : genoux pliés, ou une jambe à la fois."], "temps"),
  x("hollow", "Gainage creux (hollow body)", ["abdos"], ["psoas", "quadriceps"], "pdc", false, ["Sur le dos, bas du dos collé au tapis, épaules et jambes décollées.", "Plus facile : genoux pliés. Plus dur : bras tendus derrière la tête, jambes plus basses."], "temps"),

  // Psoas (fléchisseurs de la hanche)
  x1("montee-genou-kb", "Montée de genou debout, kettlebell au pied", ["psoas"], ["quadriceps", "abdos"], "kettlebell", false, ["De profil à l'espalier, une main sur un barreau. Passe le pied dans la poignée et garde la pointe relevée.", "Monte le genou plus haut que la hanche sans pencher le buste en arrière, tiens 1 seconde, redescends en 3 secondes.", "Plus facile : sans kettlebell. Plus dur : 3 secondes de pause en haut."]),
  x1("genou-haut-tenu", "Genou haut tenu, dos à l'espalier", ["psoas"], ["abdos", "quadriceps"], "espalier", false, ["Dos plaqué contre l'espalier, monte un genou plus haut que la hanche et tiens.", "Le bas du dos ne bouge pas, la jambe d'appui reste tendue.", "Plus facile : cuisse à l'horizontale. Plus dur : appuie sur le genou avec la main."], "temps"),
  x("releve-jambes-assis", "Relevés de jambes tendues, assis", ["psoas"], ["quadriceps", "abdos"], "pdc", false, ["Assis sur le tapis, jambes tendues, mains au sol à côté des cuisses.", "Décolle les deux talons sans pencher le buste en arrière, tiens 1 seconde, redescends sans poser.", "Plus facile : une jambe à la fois. Plus dur : avance les mains vers les genoux."], "pdc"),

  // Boxe : puissance et rounds
  { ...x("shadow-boxing", "Shadow-boxing", ["epaules"], ["abdos", "mollets"], "pdc", true, ["Mains hautes, menton rentré, ramène chaque poing au visage.", "Déplace-toi après chaque enchaînement, frappe en tournant la hanche et le pied arrière.", "Rien dans les mains : une charge fatigue l'épaule et déforme le geste."], "temps"), fixed: true },
  { ...x("frappes-rapides", "Frappes rapides", ["epaules"], ["triceps", "abdos", "mollets"], "pdc", true, ["Directs gauche droite sans pause, le plus vite possible, sur la pointe des pieds.", "Garde les mains hautes et souffle à chaque coup."], "temps"), fixed: true },
  x("squat-saute", "Squats sautés", ["quadriceps", "fessiers"], ["mollets", "ischios"], "pdc", true, ["Descends à mi-squat et saute le plus haut possible.", "Réception souple et silencieuse, replace-toi avant de repartir.", "Arrête la série dès que tu sautes moins haut."], "pdc"),
  x("pompes-explosives", "Pompes explosives", ["pecs"], ["triceps", "epaules", "abdos"], "pdc", true, ["Descends en contrôle et pousse assez fort pour que les mains décollent.", "Arrête la série dès que tu ralentis.", "Plus facile : mains sur un barreau bas. Plus dur : claque des mains."], "pdc"),
  x1("arrache-kb", "Arraché kettlebell", ["epaules", "fessiers"], ["ischios", "dos", "trapezes", "avantbras"], "kettlebell", true, ["Pars entre les jambes comme un swing et monte la kettlebell au-dessus de la tête d'un seul trait.", "Garde-la près du corps et passe la main dessous en haut pour qu'elle ne tape pas l'avant-bras.", "Plus facile : swing à un bras."]),
  x("planche-passage-kb", "Planche, passage de kettlebell", ["abdos"], ["epaules", "pecs"], "kettlebell", false, ["En position de pompe, pieds écartés, kettlebell à côté d'une main.", "Tire-la sous toi avec l'autre main sans que le bassin tourne. Un passage compte pour une rep."]),
  x("russian-twist-kb", "Rotations assises kettlebell", ["abdos"], [], "kettlebell", false, ["Assis sur le tapis, buste incliné, dos long, kettlebell à deux mains.", "Tourne les épaules, pas seulement les bras. Chaque côté compte pour une rep.", "Plus facile : talons au sol. Plus dur : pieds décollés."]),

  // Calisthénie et boxe, niveau national
  x("traction-supination-espalier", "Tractions supination à l'espalier", ["dos", "biceps"], ["avantbras"], "espalier", true, ["Paumes vers toi, mains à largeur d'épaules, sur le barreau du haut.", "Tire la poitrine vers le barreau, redescends bras tendus en contrôlant.", "Plus facile : un pied en appui léger. Plus dur : gilet, ou descente en 5 secondes."], "pdc"),
  x1("traction-un-bras-espalier", "Traction à un bras assistée à l'espalier", ["dos", "biceps"], ["avantbras", "abdos"], "espalier", true, ["Une main sur le barreau du haut, l'autre 3 ou 4 barreaux plus bas, qui pousse le moins possible.", "Monte le menton au-dessus de la main de travail, redescends en 4 secondes.", "Plus facile : main d'aide plus haute. Plus dur : plus basse, puis deux doigts seulement."], "pdc"),
  x("traction-scapulaire", "Tractions d'omoplates", ["dos", "trapezes"], ["avantbras"], "espalier", false, ["Suspendu bras tendus, tire les omoplates vers le bas sans plier les coudes, tiens 2 secondes.", "Plus facile : pointes de pieds sur un barreau. Plus dur : à un bras."], "pdc"),
  x1("drapeau-complet-espalier", "Drapeau complet à l'espalier", ["abdos", "dos"], ["epaules", "avantbras", "fessiers"], "espalier", true, ["Pars groupé, stabilise, puis tends les deux jambes à l'horizontale.", "Pousse fort dans la main basse, bassin de face.", "Plus facile : une jambe pliée ou jambes écartées. Plus dur : jambes serrées, tenue plus longue."], "temps"),
  x("hspu-espalier", "Pompes en équilibre à l'espalier (HSPU)", ["epaules"], ["triceps", "trapezes", "abdos"], "espalier", true, ["En équilibre, ventre vers l'espalier, mains à 20 ou 30 cm du mur, tapis plié sous la tête.", "Descends la tête devant les mains, du côté opposé au mur, puis pousse jusqu'aux bras tendus.", "Plus facile : pompes piquées, pieds sur l'espalier. Plus dur : descente en 5 secondes."], "pdc"),
  x("planche-groupee", "Planche groupée (tuck planche)", ["epaules"], ["abdos", "pecs", "triceps"], "pdc", true, ["Bras tendus, épaules devant les mains, haut du dos rond, genoux contre la poitrine, pieds décollés.", "Plus facile : pointes de pieds en appui léger. Plus dur : dos plat, genoux sous les hanches."], "temps"),
  x("pompes-pseudo-planche", "Pompes pseudo-planche", ["epaules", "pecs"], ["triceps", "abdos"], "pdc", true, ["Mains reculées vers les hanches, doigts tournés vers l'extérieur, épaules devant les mains.", "Garde l'avancée des épaules du début à la fin de la rep.", "Plus facile : avance les mains de 10 cm. Plus dur : recule-les encore, ou pieds sur un barreau."], "pdc"),
  x1("pompes-un-bras", "Pompes à un bras", ["pecs"], ["triceps", "epaules", "abdos"], "pdc", true, ["Main sous l'épaule, pieds écartés, l'autre main dans le bas du dos.", "Descends en gardant les deux épaules à la même hauteur.", "Plus facile : main sur le 2e ou le 3e barreau. Plus dur : pieds plus serrés."], "pdc"),
  x1("pistol-kb", "Squat à une jambe sans appui (pistol)", ["quadriceps", "fessiers"], ["adducteurs", "abdos"], "kettlebell", true, ["Kettlebell tenue devant toi, l'autre jambe tendue, talon d'appui au sol.", "Descends en 3 secondes jusqu'à la fesse près du talon, remonte sans élan.", "Plus facile : une main sur l'espalier. Plus dur : 2 secondes de pause en bas."], "pdc"),
  { ...x1("poussee-iso-garde", "Poussée isométrique en garde", ["fessiers", "epaules"], ["quadriceps", "triceps", "abdos"], "espalier", true, ["En garde de boxe, poing contre un montant de l'espalier protégé par une serviette, coude presque tendu.", "Pousse à fond depuis le pied arrière, comme si tu voulais traverser le mur.", "Si l'espalier bouge, pousse contre un mur plein."], "temps"), fixed: true },

  // Mobilité (espalier et tapis)
  stretch("suspension-espalier", "Suspension à l'espalier", ["dos", "avantbras"], "espalier", false, ["Mains sur le barreau du haut, bras tendus, relâche les épaules et respire.", "Plus facile : garde la pointe des pieds sur un barreau."]),
  stretch("squat-profond-espalier", "Squat profond tenu à l'espalier", ["adducteurs", "quadriceps"], "espalier", false, ["Face à l'espalier, mains sur un barreau à hauteur de poitrine, descends en squat complet.", "Talons au sol, pousse doucement les genoux vers l'extérieur avec les coudes."]),
  stretch("etirement-hanche", "Étirement de l'avant de la hanche", ["psoas", "quadriceps"], "pdc", true, ["Un genou sur le tapis, l'autre pied devant.", "Serre la fesse du côté du genou au sol et avance le bassin, sans cambrer."]),
  stretch("etirement-ischios-espalier", "Étirement des ischios à l'espalier", ["ischios"], "espalier", true, ["Talon sur un barreau, à la hauteur où tu gardes le dos plat.", "Penche le buste depuis les hanches, genou à peine fléchi."]),
  { ...x1("balancier-jambe", "Balancers de jambe avant-arrière", ["ischios"], ["psoas", "fessiers"], "espalier", false, ["De profil à l'espalier, une main sur un barreau, jambe d'appui presque tendue.", "Balance l'autre jambe tendue devant puis derrière, sans bouger le buste, un peu plus haut à chaque passage.", "Plus facile : genou un peu plié, amplitude réduite."], "pdc"), fixed: true },
  { ...x1("contracte-relache-ischios", "Contracté-relâché des ischios au barreau", ["ischios"], ["fessiers"], "espalier", false, ["Talon sur un barreau, dos plat. Pousse le talon vers le bas 5 secondes, sans bouger.", "Relâche, souffle et avance le buste de quelques centimètres pendant 5 secondes. Le tout compte pour une rep.", "Plus facile : barreau plus bas, genou un peu plié."], "pdc"), fixed: true },
  { ...x("pince-assise-dynamique", "Pince assise dynamique", ["ischios"], ["psoas", "lombaires"], "pdc", false, ["Assis jambes tendues, bascule le bassin vers l'avant et avance la poitrine vers les pieds.", "Reste 1 seconde en bas, remonte, et va un peu plus loin à chaque rep.", "Plus facile : assis sur un coussin, genoux un peu pliés."], "pdc"), fixed: true },
  stretch("etirement-dos-espalier", "Étirement du dos à l'espalier", ["dos"], "espalier", false, ["Mains sur un barreau à hauteur de hanche, recule les pieds.", "Pousse les fesses en arrière et laisse descendre la poitrine entre les bras."]),
  stretch("etirement-pecs-espalier", "Étirement des pectoraux à l'espalier", ["pecs"], "espalier", true, ["De profil, main sur un barreau à hauteur d'épaule, bras tendu vers l'arrière.", "Tourne le buste à l'opposé, sans hausser l'épaule."]),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

/**
 * Matériel à charge fixe : les seules charges possibles, de la plus légère à la plus lourde.
 * La progression passe de l'une à la suivante au lieu d'ajouter des kilos qu'on n'a pas.
 */
export type Load = { kg: number; label: string };
export const GEAR = {
  "kb8": [{ kg: 8, label: "kettlebell (8 kg)" }],
  "gilet5": [{ kg: 0, label: "sans charge" }, { kg: 5, label: "gilet (5 kg)" }],
  "kb8-gilet5": [{ kg: 0, label: "sans charge" }, { kg: 5, label: "gilet (5 kg)" }, { kg: 8, label: "kettlebell (8 kg)" }, { kg: 13, label: "kettlebell + gilet (13 kg)" }],
} satisfies Record<string, Load[]>;
export type GearId = keyof typeof GEAR;
export const gearLoads = (id?: string): Load[] | undefined => (id && Object.hasOwn(GEAR, id) ? GEAR[id as GearId] : undefined);

/**
 * reps = bas de la fourchette visée ; repsMax (facultatif) = haut de la fourchette (double progression).
 * gear : matériel à charge fixe ; start : charge conseillée la première fois ; note : consigne affichée pendant la séance.
 * key : mouvement principal, celui qui gagne des séries dans un programme par cycles.
 */
export type TemplateItem = { exId: string; sets: number; reps: number; repsMax?: number; rest: number; gear?: GearId; start?: number; note?: string; key?: boolean };
/** Ligne d'échauffement : texte simple, ou exercice de la bibliothèque affiché avec ses images. */
export type WarmupStep = string | { exId: string; dose: string; note: string };
/**
 * from : nom du coach quand la séance a été envoyée depuis l'espace coach ; at : date de la dernière version.
 * circuit : on enchaîne une série de chaque exercice, la valeur est le repos en secondes à la fin du tour.
 * group : rubrique d'affichage (séances pour un matériel précis).
 */
export type Template = { id: string; name: string; note?: string; from?: string; at?: number; warmup?: WarmupStep[]; cooldown?: string[]; circuit?: number; group?: string; items: TemplateItem[] };

const t = (exId: string, sets: number, reps: number | [number, number], rest = 90): TemplateItem =>
  Array.isArray(reps) ? { exId, sets, reps: reps[0], repsMax: reps[1], rest } : { exId, sets, reps, rest };
/** Ligne avec matériel à charge fixe. */
const g = (exId: string, sets: number, reps: number | [number, number], rest: number, note: string, gear?: GearId, start?: number): TemplateItem =>
  ({ ...t(exId, sets, reps, rest), note, ...(gear ? { gear } : {}), ...(start !== undefined ? { start } : {}) });

const key = (i: TemplateItem): TemplateItem => ({ ...i, key: true });

/** Rubrique des séances faites avec une kettlebell de 8 kg, un gilet de 5 kg, un espalier et un tapis. */
export const KIT_GROUP = "Kettlebell, gilet et espalier";
export const KIT_NOTE = "Avec une kettlebell de 8 kg, un gilet de 5 kg, un espalier et un tapis. Vérifie que l'espalier est bien fixé au mur et qu'il supporte ton poids plus le gilet.";
const RIR = "Arrête chaque série à 1 ou 2 reps de l'échec.";

/**
 * Mobilité des ischios et compression pour les fermetures à l'espalier, environ 6 min. Tout est
 * dynamique ou très court : les longues tenues restent en fin de séance, pour ne pas perdre de force.
 */
const HAMSTRING_WARMUP: WarmupStep[] = [
  { exId: "balancier-jambe", dose: "12 par jambe", note: "Commence bas, monte un peu à chaque passage." },
  { exId: "sdt-jambes-tendues-kb", dose: "8 reps, 8 kg", note: "Descente en 4 secondes, 2 secondes en bas." },
  { exId: "contracte-relache-ischios", dose: "3 par jambe", note: "Pousse 5 secondes, puis gagne un peu pendant 5 secondes." },
  { exId: "pince-assise-dynamique", dose: "8 reps", note: "1 seconde en bas, sans forcer." },
  { exId: "releve-jambes-assis", dose: "2 fois 6, 20 s de repos", note: "Tiens 2 secondes en haut. Reste loin de l'échec." },
];

const KIT_TEMPLATES: Template[] = ([
  // Niveau national : figures de force, puissance de frappe et rounds, sur un cycle de 4 semaines.
  {
    id: "esp-nat-tirage", name: "National tirage", note: "Traction à un bras, drapeau complet et chaîne postérieure, environ 80 min. Qualité maximale sur les deux premiers exercices.",
    warmup: ["Corde à sauter ou sautillements, 3 min", ...HAMSTRING_WARMUP, "Suspension bras tendus, 2 fois 20 s", "Tractions d'omoplates, 2 fois 8", "Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "Tractions : 5 au poids du corps, puis 3 avec le gilet, 90 s de repos entre les deux", "Drapeau groupé : 5 s par côté"],
    items: [
      key(g("traction-un-bras-espalier", 5, [2, 5], 150, "Baisse la main d'aide dès que tu tiens 5 reps propres.", "gilet5")),
      key(g("drapeau-complet-espalier", 4, 8, 90, "Jambes écartées si tu ne tiens pas 3 secondes. Même durée des deux côtés.")),
      g("traction-supination-espalier", 4, [6, 10], 120, "Descente en 3 secondes, bras tendus en bas.", "gilet5", 5),
      g("nordic-espalier", 4, [4, 8], 120, "Descente en 4 à 5 secondes, hanches tendues.", "gilet5"),
      g("rowing-espalier", 3, [10, 15], 75, "2 secondes de pause, poitrine contre la main.", "gilet5", 5),
      g("releve-jambes-espalier", 3, [10, 15], 75, "Jambes tendues, pieds jusqu'au barreau.", "gilet5", 5),
    ],
    cooldown: ["Dos : mains sur un barreau à hauteur de hanche, recule les fesses, 60 s", "Avant-bras : paumes au sol, doigts vers toi, 45 s", "Arrière de la cuisse : talon sur un barreau, dos plat, 60 s par côté"],
  },
  {
    id: "esp-nat-puissance", name: "National puissance", note: "Puissance des jambes et de la frappe, puis 6 rounds, environ 85 min. Chaque rep à fond : arrête la série dès que la vitesse baisse.",
    warmup: ["Corde à sauter ou sautillements, 3 min", ...HAMSTRING_WARMUP, "Cercles de bras, de hanches et de chevilles, 1 min", "Cou : pousse la tête contre ta main, 10 s dans chaque direction, sans forcer", "10 squats, 6 fentes arrière par jambe, 10 pompes", "3 squats sautés faciles, puis 3 plus hauts", "1 round de shadow léger, 2 min"],
    items: [
      key(g("squat-saute", 5, [3, 5], 120, "Hauteur maximale, replace-toi entre deux reps.", "gilet5")),
      g("poussee-iso-garde", 4, 6, 60, "À fond 6 secondes, la force part du pied arrière. Alterne les deux gardes."),
      key(g("pompes-explosives", 5, [3, 6], 120, "Mains décollées d'au moins 5 cm.", "gilet5")),
      g("arrache-kb", 3, [10, 15], 60, "8 kg, c'est léger : cherche la vitesse maximale.", "kb8"),
      g("shadow-boxing", 6, 180, 60, "1 déplacements et jab, 2 enchaînements, 3 contres, 4 corps et tête, 5 pression, 6 rythme de combat."),
      g("planche-passage-kb", 3, [16, 24], 45, "Le bassin ne bouge pas. Rapproche les pieds quand c'est facile.", "kb8"),
    ],
    cooldown: ["Marche et respire par le nez, 3 min", "Pectoraux : main sur un barreau à hauteur d'épaule, 45 s par côté", "Avant de la hanche : un genou sur le tapis, 60 s par côté"],
  },
  {
    id: "esp-nat-poussee", name: "National poussée", note: "Pompes en équilibre, planche et squat à une jambe, environ 80 min. Qualité maximale sur les deux premiers exercices.",
    warmup: ["Corde à sauter ou sautillements, 2 min", ...HAMSTRING_WARMUP, "Poignets : cercles, puis appui paumes au sol, doigts devant puis vers toi, 2 min", "10 pompes d'omoplates : en planche, bras tendus, serre puis écarte les omoplates", "Équilibre à l'espalier, 2 fois 20 s", "Pompes piquées, pieds sur l'espalier, 5 reps", "Chevilles : genou vers le mur, talon au sol, 10 par côté", "5 squats à une jambe par côté, une main sur l'espalier"],
    items: [
      key(g("hspu-espalier", 5, [3, 6], 150, "Descente en 3 secondes, tapis plié sous la tête. Garde 1 rep en réserve.")),
      key(g("planche-groupee", 5, 10, 90, "Bras tendus, dos rond. Arrête dès que les hanches descendent.")),
      g("pompes-pseudo-planche", 4, [6, 12], 90, "Épaules devant les mains du début à la fin.", "gilet5"),
      g("pistol-kb", 4, [5, 8], 90, "Descente en 3 secondes, sans rebond en bas.", "kb8-gilet5", 8),
      g("pompes-un-bras", 3, [4, 8], 90, "Épaules à la même hauteur. Main sur un barreau si tu tournes.", "gilet5"),
      g("mollets-espalier", 3, [12, 20], 45, "1 seconde en haut, étirement complet en bas.", "kb8-gilet5", 13),
      g("hollow", 3, 45, 45, "Bas du dos collé au tapis, bras derrière la tête."),
    ],
    cooldown: ["Poignets : dos des mains au sol, sans forcer, 30 s", "Pectoraux : main sur un barreau à hauteur d'épaule, 45 s par côté", "Mollets : pointe du pied contre le bas de l'espalier, 45 s par côté", "Suspension relâchée, 30 s"],
  },
  {
    id: "esp-nat-rounds", name: "National rounds", note: "5 rounds puis un travail au rythme de combat, environ 75 min. Vise 9 sur 10 d'effort dans le dernier round.",
    warmup: ["Corde à sauter ou sautillements, 4 min", ...HAMSTRING_WARMUP, "Cercles de bras, de hanches et de chevilles, 1 min", "Cou : pousse la tête contre ta main, 10 s dans chaque direction, sans forcer", "6 fentes arrière par jambe, en tournant le buste", "1 round de shadow léger, 2 min"],
    items: [
      key(g("shadow-boxing", 5, 180, 60, "Rounds 1 et 2 techniques, 3 et 4 au rythme de combat, 5 avec 10 s à fond toutes les 30 s.")),
      g("swing-un-bras", 4, [20, 30], 30, "Hanches explosives, souffle sec en haut.", "kb8"),
      g("burpees", 4, [10, 15], 30, "Rythme régulier, termine en garde."),
      g("mountain-climbers", 4, 45, 30, "Rapide, fesses basses."),
      g("russian-twist-kb", 4, [24, 40], 30, "Pieds décollés, tourne les épaules.", "kb8"),
      g("frappes-rapides", 8, 30, 30, "À fond 30 secondes, mains au visage à chaque retour."),
    ],
    cooldown: ["Marche et respire par le nez, 3 min", "Posture de l'enfant, bras loin devant, 1 min", "Allongé, jambes en appui sur l'espalier, respiration lente, 3 min"],
  },
  {
    id: "esp-nat-technique", name: "National technique", note: "5e séance, légère : équilibre, équerre, omoplates et souplesse, environ 60 min. Tu dois finir plus frais qu'au début.",
    warmup: ["Corde à sauter ou sautillements, 2 min", ...HAMSTRING_WARMUP, "Poignets : cercles, puis appui paumes au sol, 2 min", "Chat-vache sur le tapis, 10 fois", "10 pompes d'omoplates : en planche, bras tendus, serre puis écarte les omoplates"],
    items: [
      g("equilibre-espalier", 6, 30, 60, "Décolle les deux pieds quand c'est stable."),
      g("equerre-espalier", 4, 20, 60, "Jambes tendues, épaules basses."),
      g("releve-jambes-assis", 3, [8, 12], 60, "Buste droit, arrête-toi 3 reps avant l'échec."),
      g("traction-scapulaire", 3, [8, 12], 60, "2 secondes en haut, coudes tendus."),
      g("squat-profond-espalier", 2, 60, 15, "Talons au sol."),
      g("etirement-hanche", 2, 60, 15, "Fesse serrée, sans cambrer."),
      g("etirement-ischios-espalier", 2, 60, 15, "Dos plat."),
      g("etirement-dos-espalier", 2, 60, 15, "Laisse descendre la poitrine."),
      g("etirement-pecs-espalier", 2, 45, 15, "Épaule basse."),
    ],
    cooldown: ["Allongé, jambes en appui sur l'espalier, respiration lente, 3 min"],
  },
  // Calisthénie et boxe : force au poids du corps (tirage, poussée), puissance et rounds.
  {
    id: "esp-cali-tirage", name: "Cali tirage", note: "Tractions, drapeau et arrière des cuisses, environ 55 min. Garde 1 à 2 reps en réserve.",
    warmup: ["Suspension bras tendus au barreau du haut, 2 fois 20 s", "Suspendu, descends et serre les omoplates sans plier les bras, 8 fois", "Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "12 ponts fessiers", "1 série facile de tractions, un pied en appui"],
    items: [
      g("traction-espalier", 5, [4, 8], 150, "Monte vite, descends en 3 secondes.", "gilet5"),
      g("drapeau-espalier", 4, 10, 90, "Épaules verrouillées. Arrête avant de tourner."),
      g("rowing-espalier", 3, [8, 12], 60, "1 seconde de pause, poitrine au barreau.", "gilet5"),
      g("nordic-espalier", 3, [3, 8], 90, "Freine la descente 3 à 5 secondes."),
      g("releve-jambes-espalier", 3, [6, 12], 60, "Monte les pieds vers les mains, sans élan.", "gilet5"),
      g("curl-kb", 2, [10, 20], 60, "Descente en 3 secondes.", "kb8"),
    ],
    cooldown: ["Dos : mains sur un barreau à hauteur de hanche, recule les fesses, 45 s", "Avant-bras : paumes au sol, doigts vers toi, 30 s", "Arrière de la cuisse : talon sur un barreau, dos plat, 45 s par côté"],
  },
  {
    id: "esp-boxe-puissance", name: "Boxe puissance", note: "Explosivité puis 4 rounds, environ 55 min. Chaque rep à fond, arrête la série dès que tu ralentis.",
    warmup: ["Sautillements sur place, 2 min", "Cercles de bras, de hanches et de chevilles, 1 min", "Cou : pousse la tête contre ta main, 10 s dans chaque direction, sans forcer", "8 squats profonds en te tenant à l'espalier", "10 swings à deux mains, puis 5 pompes rapides"],
    items: [
      g("squat-saute", 4, [4, 8], 90, "Hauteur maximale, réception silencieuse.", "gilet5"),
      g("pompes-explosives", 4, [4, 8], 90, "Les mains décollent à chaque rep."),
      g("arrache-kb", 4, [8, 12], 60, "Vitesse de hanches, bras relâché.", "kb8"),
      g("shadow-boxing", 4, 180, 60, "Round 1 déplacements et jab, 2 enchaînements, 3 contres et corps, 4 rythme de combat."),
      g("planche-passage-kb", 3, [8, 16], 45, "Le bassin ne bouge pas.", "kb8"),
    ],
    cooldown: ["Marche et respire par le nez, 2 min", "Pectoraux : main sur un barreau à hauteur d'épaule, 30 s par côté", "Avant de la hanche : un genou sur le tapis, 45 s par côté"],
  },
  {
    id: "esp-cali-poussee", name: "Cali poussée", note: "Équilibre, pompes dures et squat à une jambe, environ 55 min. Garde 1 à 2 reps en réserve.",
    warmup: ["Poignets : cercles, puis appui paumes au sol, 1 min", "10 pompes mains sur un barreau à hauteur de hanche", "10 pompes d'omoplates : en planche, bras tendus, serre puis écarte les omoplates", "8 squats profonds en te tenant à l'espalier", "Chevilles : genou vers le mur, talon au sol, 10 par côté"],
    items: [
      g("equilibre-espalier", 4, 20, 90, "Pousse le sol, côtes rentrées."),
      g("pompes-piquees-espalier", 4, [4, 8], 120, "Hanches hautes, descente en 3 secondes.", "gilet5"),
      g("pistol-espalier", 4, [4, 8], 90, "Descente en 3 secondes, talon au sol.", "gilet5"),
      g("pompes-archer", 3, [5, 10], 90, "Descente en 3 secondes, hanches de face.", "gilet5"),
      g("hollow", 3, 30, 45, "Bas du dos collé au tapis."),
      g("mollets-espalier", 3, [12, 20], 45, "1 seconde en haut, étirement complet en bas.", "kb8-gilet5", 8),
    ],
    cooldown: ["Pectoraux : main sur un barreau à hauteur d'épaule, 30 s par côté", "Mollets : pointe du pied contre le bas de l'espalier, 30 s par côté", "Suspension relâchée au barreau du haut, 30 s"],
  },
  {
    id: "esp-boxe-rounds", name: "Boxe rounds", note: "Cardio et endurance d'épaules, environ 50 min. Garde les mains hautes même fatigué.",
    warmup: ["Sautillements sur place, 2 min", "Cercles de bras, de hanches et de chevilles, 1 min", "Cou : pousse la tête contre ta main, 10 s dans chaque direction, sans forcer", "6 fentes arrière par jambe, en tournant le buste"],
    items: [
      g("shadow-boxing", 3, 180, 60, "Round 1 jab et déplacements, 2 enchaînements de 3 coups, 3 rythme de combat."),
      g("swing-un-bras", 3, [15, 25], 45, "Hanches explosives, respire à chaque rep.", "kb8"),
      g("burpees", 3, [8, 15], 45, "Régulier, termine en garde."),
      g("mountain-climbers", 3, 40, 30, "Rythme rapide, fesses basses."),
      g("russian-twist-kb", 3, [16, 30], 30, "Tourne les épaules, pas seulement les bras.", "kb8"),
      g("frappes-rapides", 6, 30, 30, "À fond, mains hautes."),
    ],
    cooldown: ["Marche et respire par le nez, 2 min", "Posture de l'enfant, bras loin devant, 1 min", "Allongé, jambes en appui sur l'espalier, respiration lente, 2 min"],
  },
  {
    id: "esp-cali-technique", name: "Cali technique", note: "5e séance, légère : équilibre, drapeau, équerre et souplesse, environ 35 min. Jamais à l'échec, tu dois finir plus frais qu'au début.",
    warmup: ["Poignets : cercles, puis appui paumes au sol, 1 min", "Chat-vache sur le tapis, 10 fois", "10 pompes d'omoplates : en planche, bras tendus, serre puis écarte les omoplates"],
    items: [
      g("equilibre-espalier", 4, 20, 60, "Décolle un pied, puis l'autre, quand c'est stable."),
      g("drapeau-espalier", 3, 10, 60, "Qualité avant durée, épaules verrouillées."),
      g("equerre-espalier", 3, 15, 60, "Jambes tendues, épaules basses."),
      g("suspension-espalier", 2, 30, 30, "Épaules relâchées."),
      g("squat-profond-espalier", 2, 45, 15, "Talons au sol."),
      g("etirement-hanche", 2, 45, 15, "Fesse serrée, sans cambrer."),
      g("etirement-ischios-espalier", 2, 45, 15, "Dos plat."),
      g("etirement-dos-espalier", 2, 45, 15, "Laisse descendre la poitrine."),
      g("etirement-pecs-espalier", 2, 30, 15, "Épaule basse."),
    ],
    cooldown: ["Allongé, jambes en appui sur l'espalier, respiration lente, 2 min"],
  },

  // Prendre du muscle : séries longues proches de l'échec, chaque muscle deux à trois fois par semaine.
  {
    id: "esp-muscle-a", name: "Muscle A", note: `Jambes et poussée, environ 55 min. ${RIR}`,
    warmup: ["Grands cercles de bras et de hanches, 1 min", "Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "10 squats lents en te tenant à l'espalier", "10 pompes mains sur un barreau à hauteur de hanche", "6 fentes arrière par jambe"],
    items: [
      g("bulgare-espalier", 3, [8, 12], 90, "Descente en 3 secondes.", "kb8-gilet5", 8),
      g("pompes", 4, [8, 20], 90, "Descente en 2 secondes, poitrine au tapis.", "gilet5"),
      g("dev-kb", 3, [10, 20], 60, "Descente en 3 secondes, sans cambrer.", "kb8"),
      g("releve-jambes-espalier", 3, [8, 15], 60, "Enroule le bassin, pas d'élan.", "gilet5"),
      g("extension-kb", 2, [10, 20], 60, "Le coude ne bouge pas.", "kb8"),
      g("mollets-espalier", 3, [12, 20], 45, "1 seconde en haut, étirement complet en bas.", "kb8-gilet5", 8),
    ],
    cooldown: ["Avant de la hanche : un genou sur le tapis, bassin vers l'avant, 45 s par côté", "Pectoraux : main sur un barreau à hauteur d'épaule, tourne le buste à l'opposé, 30 s par côté", "Suspension relâchée au barreau du haut, 30 s"],
  },
  {
    id: "esp-muscle-b", name: "Muscle B", note: `Dos et arrière des cuisses, environ 55 min. ${RIR}`,
    warmup: ["Chat-vache sur le tapis, 10 fois", "Suspension bras tendus au barreau du haut, 2 fois 20 s", "Suspendu, descends et serre les omoplates sans plier les bras, 8 fois", "12 ponts fessiers", "10 flexions de hanches dos plat, kettlebell à deux mains"],
    items: [
      g("traction-espalier", 4, [4, 10], 120, "Bras tendus en bas à chaque rep.", "gilet5"),
      g("sdt-une-jambe-kb", 3, [8, 15], 90, "Descente en 3 secondes, dos plat.", "kb8-gilet5", 8),
      g("rowing-espalier", 3, [8, 15], 60, "1 seconde de pause, poitrine au barreau.", "gilet5"),
      g("nordic-espalier", 3, [3, 8], 120, "Freine la descente 3 à 5 secondes."),
      g("curl-kb", 3, [10, 20], 60, "Descente en 3 secondes.", "kb8"),
      g("planche-cote", 2, 30, 45, "Sur le tapis. Même durée des deux côtés."),
    ],
    cooldown: ["Arrière de la cuisse : talon sur un barreau à hauteur de hanche, dos plat, 45 s par côté", "Dos : mains sur un barreau à hauteur de hanche, recule les fesses, 45 s", "Posture de l'enfant sur le tapis, 1 min"],
  },
  {
    id: "esp-muscle-c", name: "Muscle C", note: `Corps entier, environ 50 min. ${RIR}`,
    warmup: ["Montées de genoux sur place, 1 min", "Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "8 squats profonds en te tenant à l'espalier", "10 pompes mains sur un barreau à hauteur de hanche", "10 swings à deux mains, tranquilles"],
    items: [
      g("releve-turc", 2, [2, 4], 60, "Lentement, une étape à la fois.", "kb8"),
      g("pistol-espalier", 3, [5, 10], 90, "Descente en 3 secondes, talon au sol.", "gilet5"),
      g("pompes-espalier", 4, [6, 15], 90, "Corps droit, pieds sur le 2e barreau pour commencer.", "gilet5"),
      g("rowing-espalier", 3, [8, 15], 60, "1 seconde de pause, poitrine au barreau.", "gilet5"),
      g("elev-laterale-kb", 3, [8, 15], 45, "Sans élan, descente en 3 secondes.", "kb8"),
      g("swing-un-bras", 4, [12, 20], 45, "8 kg, c'est léger ici : cherche la vitesse des hanches.", "kb8"),
    ],
    cooldown: ["Mollets : pointe du pied contre le bas de l'espalier, 30 s par côté", "Hanches : posture du pigeon sur le tapis, 45 s par côté", "Allongé, jambes en appui sur l'espalier, respiration lente, 2 min"],
  },

  // Sécher : circuits à repos courts, assez de séries dures pour garder le muscle.
  {
    id: "esp-seche-a", name: "Circuit A", circuit: 90, note: "4 tours, environ 40 min. Enchaîne une série de chaque exercice, puis repose-toi 1 min 30.",
    warmup: ["Montées de genoux sur place, 1 min", "10 squats lents en te tenant à l'espalier", "10 pompes mains sur un barreau à hauteur de hanche", "10 swings à deux mains, tranquilles"],
    items: [
      g("swing-un-bras", 4, [12, 20], 20, "Hanches explosives, bras relâché.", "kb8"),
      g("pompes", 4, [8, 20], 20, "Corps droit jusqu'à la dernière rep.", "gilet5"),
      g("squat-goblet", 4, [12, 20], 20, "Descente en 2 secondes, remonte vite.", "kb8-gilet5", 8),
      g("rowing-espalier", 4, [8, 15], 20, "Pas d'élan, poitrine au barreau.", "gilet5"),
      g("mountain-climbers", 4, 30, 20, "Rythme régulier, fesses basses."),
    ],
    cooldown: ["Marche et respire par le nez, 2 min", "Avant de la hanche, 30 s par côté", "Dos : mains sur un barreau à hauteur de hanche, recule les fesses, 45 s"],
  },
  {
    id: "esp-seche-b", name: "Circuit B", circuit: 90, note: "4 tours, environ 40 min. Enchaîne une série de chaque exercice, puis repose-toi 1 min 30.",
    warmup: ["Montées de genoux sur place, 1 min", "Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "6 fentes arrière par jambe", "8 flexions de hanches dos plat, kettlebell à deux mains"],
    items: [
      g("epaule-dev-kb", 4, [8, 15], 20, "Un coup de hanches, puis pousse.", "kb8"),
      g("fente-arriere-kb", 4, [8, 15], 20, "Buste droit, genou qui frôle le tapis.", "kb8-gilet5", 8),
      g("traction-espalier", 4, [3, 8], 20, "Un pied en appui sur un barreau si tu bloques.", "gilet5"),
      g("burpees", 4, [6, 12], 20, "Garde un rythme que tu tiens 4 tours."),
      g("releve-jambes-espalier", 4, [8, 15], 20, "Genoux pliés si tes mains fatiguent.", "gilet5"),
    ],
    cooldown: ["Marche et respire par le nez, 2 min", "Arrière de la cuisse : talon sur un barreau, dos plat, 30 s par côté", "Posture de l'enfant sur le tapis, 1 min"],
  },

  // Force : variantes dures au poids du corps, peu de reps, repos longs.
  {
    id: "esp-force-a", name: "Force A", note: "Tirage, jambes et pompes, environ 50 min. Peu de reps, très propres, repos complet.",
    warmup: ["Suspension bras tendus au barreau du haut, 2 fois 20 s", "Suspendu, descends et serre les omoplates sans plier les bras, 8 fois", "8 squats profonds en te tenant à l'espalier", "10 pompes lentes", "2 séries faciles du premier exercice"],
    items: [
      g("traction-espalier", 5, [3, 6], 150, "Monte vite, descends en 3 secondes.", "gilet5"),
      g("pistol-espalier", 4, [3, 6], 120, "Aide-toi de la main le moins possible.", "gilet5"),
      g("pompes-archer", 4, [3, 8], 120, "Descente en 3 secondes, hanches de face.", "gilet5"),
      g("releve-jambes-espalier", 3, [6, 12], 90, "Jambes tendues si tu peux.", "gilet5"),
    ],
    cooldown: ["Suspension relâchée au barreau du haut, 30 s", "Avant de la hanche, 45 s par côté", "Pectoraux : main sur un barreau à hauteur d'épaule, 30 s par côté"],
  },
  {
    id: "esp-force-b", name: "Force B", note: "Épaules, arrière des cuisses et gainage, environ 55 min. Peu de reps, très propres, repos complet.",
    warmup: ["Halo : kettlebell autour de la tête, 6 tours dans chaque sens", "10 pompes mains sur un barreau à hauteur de hanche", "12 ponts fessiers", "1 relevé turc sans charge de chaque côté"],
    items: [
      g("pompes-piquees-espalier", 4, [4, 8], 120, "Hanches hautes, descente en 3 secondes.", "gilet5"),
      g("nordic-espalier", 4, [3, 6], 120, "Freine la descente 5 secondes."),
      g("rowing-espalier", 4, [5, 10], 90, "2 secondes de pause, poitrine au barreau.", "gilet5"),
      g("releve-turc", 3, [1, 3], 90, "Lentement, une étape à la fois.", "kb8"),
      g("planche-cote", 3, 40, 60, "Sur le tapis. Même durée des deux côtés."),
    ],
    cooldown: ["Dos : mains sur un barreau à hauteur de hanche, recule les fesses, 45 s", "Arrière de la cuisse : talon sur un barreau, dos plat, 45 s par côté", "Allongé, respiration lente, 1 min"],
  },

  // Mobilité : durées fixes, jamais de douleur.
  {
    id: "esp-mobilite", name: "Mobilité", note: "Environ 25 min, aussi les jours de repos entre deux séances. Étire sans douleur, en respirant lentement.",
    warmup: ["Chat-vache sur le tapis, 10 fois", "Grands cercles de bras et de hanches, 1 min"],
    items: [
      g("suspension-espalier", 3, 30, 30, "Épaules relâchées."),
      g("squat-profond-espalier", 2, 45, 15, "Talons au sol."),
      g("etirement-hanche", 2, 45, 15, "Fesse serrée, sans cambrer."),
      g("etirement-ischios-espalier", 2, 45, 15, "Dos plat."),
      g("etirement-dos-espalier", 2, 45, 15, "Laisse descendre la poitrine."),
      g("etirement-pecs-espalier", 2, 30, 15, "Épaule basse."),
      g("pont-fessier", 2, [12, 20], 30, "2 secondes en haut."),
      g("planche", 2, 30, 30, "Sur le tapis."),
    ],
    cooldown: ["Allongé, jambes en appui sur l'espalier, respiration lente, 2 min"],
  },
] satisfies Template[]).map(tpl => ({ ...tpl, group: KIT_GROUP }));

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
  ...KIT_TEMPLATES,
];

/**
 * Semaine d'un cycle. keySets : séries ajoutées aux mouvements principaux (key).
 * light : semaine de récupération, 40 % de séries en moins, ignorée par la progression des charges.
 */
export type CycleWeek = { name: string; text: string; keySets: number; light?: boolean };
/** Un programme enchaîne des séances dans l'ordre, la suivante est proposée automatiquement. */
export type Program = { id: string; name: string; perWeek: string; note?: string; group?: string; templateIds: string[]; cycle?: CycleWeek[] };
/** Quatre semaines : on installe, on ajoute du volume, on pousse, on récupère. */
export const NATIONAL_CYCLE: CycleWeek[] = [
  { name: "Base", text: "garde 2 reps en réserve et soigne chaque placement.", keySets: 0 },
  { name: "Volume", text: "une série de plus sur les mouvements principaux, 1 à 2 reps en réserve.", keySets: 1 },
  { name: "Pic", text: "une série de plus sur les mouvements principaux, 0 à 1 rep en réserve.", keySets: 1 },
  { name: "Récupération", text: "environ 40 % de séries en moins, même charge, loin de l'échec.", keySets: 0, light: true },
];
export const BUILTIN_PROGRAMS: Program[] = [
  { id: "p-fb", name: "Débuter en full body", perWeek: "3 séances par semaine", note: "Un jour sur deux, en alternant A et B.", templateIds: ["fb-a", "fb-b"] },
  { id: "p-hb", name: "Haut / Bas", perWeek: "4 séances par semaine", note: "Par exemple lundi, mardi, jeudi, vendredi.", templateIds: ["haut", "bas"] },
  { id: "p-ppl", name: "Push Pull Jambes", perWeek: "3 à 6 séances par semaine", note: "Une fois ou deux le cycle par semaine.", templateIds: ["push", "pull", "legs"] },
  { id: "p-maison", name: "À la maison", perWeek: "3 séances par semaine", templateIds: ["maison"] },
  { id: "p-esp-national", group: KIT_GROUP, name: "Calisthénie et boxe, niveau national", perWeek: "4 à 5 séances par semaine", note: "Séances de 75 à 85 min, sur un cycle de 4 semaines. Par exemple lundi, mardi, jeudi, vendredi, et samedi pour la 5e, légère. Pour commencer, il te faut 10 tractions strictes avec le gilet, 30 s d'équilibre à l'espalier et 5 squats à une jambe par côté. Sinon, fais d'abord « Calisthénie et boxe » 4 à 6 semaines. En club, tes entraînements de boxe remplacent National puissance et National rounds.", templateIds: ["esp-nat-tirage", "esp-nat-puissance", "esp-nat-poussee", "esp-nat-rounds", "esp-nat-technique"], cycle: NATIONAL_CYCLE },
  { id: "p-esp-cali-boxe", group: KIT_GROUP, name: "Calisthénie et boxe", perWeek: "4 à 5 séances par semaine", note: "Un physique sec, fort et explosif : force au poids du corps, puissance et rounds. Par exemple lundi, mardi, jeudi, vendredi, et samedi pour la 5e, plus légère. À 4 séances, l'appli reprend là où tu t'es arrêté. Si tu boxes déjà en club, tes entraînements remplacent les séances Boxe. Côté nutrition, choisis « Prépa physique sports de combat » dans ton profil.", templateIds: ["esp-cali-tirage", "esp-boxe-puissance", "esp-cali-poussee", "esp-boxe-rounds", "esp-cali-technique"] },
  { id: "p-esp-muscle", group: KIT_GROUP, name: "Prendre du muscle", perWeek: "3 séances par semaine", note: "Un jour sur deux, environ 55 min. À associer à une prise de masse côté nutrition.", templateIds: ["esp-muscle-a", "esp-muscle-b", "esp-muscle-c"] },
  { id: "p-esp-seche", group: KIT_GROUP, name: "Sécher et gagner en cardio", perWeek: "3 à 4 séances par semaine", note: "Circuits de 40 min en alternant A et B. Le déficit de calories fait la perte de gras, les circuits aident à garder le muscle.", templateIds: ["esp-seche-a", "esp-seche-b"] },
  { id: "p-esp-force", group: KIT_GROUP, name: "Gagner en force", perWeek: "3 séances par semaine", note: "Tractions, squat à une jambe, pompes archer. Un jour sur deux, en alternant A et B, 50 à 55 min.", templateIds: ["esp-force-a", "esp-force-b"] },
  { id: "p-esp-mobilite", group: KIT_GROUP, name: "Mobilité et souplesse", perWeek: "2 à 5 séances par semaine", note: "25 min avec l'espalier et le tapis, seule ou en plus d'un autre programme.", templateIds: ["esp-mobilite"] },
];
