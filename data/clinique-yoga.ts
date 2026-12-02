// Yoga doux et étirements pour le Coach Clinique. Postures écrites pour l'appli, en trois
// versions comme les autres exercices : N1 sur chaise, N2 debout (appui possible), N3 au sol.
// Les consignes sont des phrases à dire au groupe, sur le mode de l'invitation.

import type { Evidence, Levels } from "./clinique";

export type YogaZone = "souffle" | "cou" | "dos" | "hanches" | "jambes" | "global";
export const YOGA_ZONES: Record<YogaZone, string> = {
  souffle: "Respiration", cou: "Cou et épaules", dos: "Dos", hanches: "Hanches", jambes: "Jambes", global: "Corps entier",
};

export type Pose = {
  id: string;
  name: string;
  zone: YogaZone;
  levels: Levels;
  /** Temps conseillé par répétition ou par côté, en secondes. */
  hold: number;
  sides: boolean;
  /** Phrase à dire pendant la posture. */
  say: string;
  caution?: string;
  ev: Evidence;
};

export const POSES: Pose[] = [
  { id: "resp-ventre", name: "Respiration ventrale", zone: "souffle", hold: 60, sides: false, ev: "r",
    levels: ["Assis, une main sur le ventre", "Debout, pieds largeur de bassin", "Allongé sur le dos, genoux pliés"],
    say: "Inspirez par le nez, le ventre se gonfle sous la main. Expirez doucement, le ventre redescend.",
    caution: "Si quelqu'un se sent mal en fermant les yeux, il garde les yeux ouverts sur un point au sol." },
  { id: "resp-46", name: "Souffle lent 4-6", zone: "souffle", hold: 90, sides: false, ev: "r",
    levels: ["Assis, 4 temps d'inspiration, 4 d'expiration", "Assis, 4 temps puis 6 temps", "4 temps puis 6 temps, 2 min"],
    say: "Inspirez en comptant jusqu'à 4… expirez plus lentement en comptant jusqu'à 6.",
    caution: "Jamais de rétention du souffle. Si la tête tourne, on reprend une respiration normale." },
  { id: "cou-oui", name: "Le oui et le non", zone: "cou", hold: 40, sides: false, ev: "r",
    levels: ["Assis, petits mouvements", "Debout, mouvements lents", "Debout, avec un temps de pause dans chaque direction"],
    say: "Baissez doucement le menton, remontez. Tournez la tête à droite, au centre, à gauche. Sans forcer.",
    caution: "Pas de grands cercles de la tête. Amplitude réduite en cas de vertiges." },
  { id: "cou-lateral", name: "Étirement latéral du cou", zone: "cou", hold: 30, sides: true, ev: "r",
    levels: ["Assis, main sous la cuisse du même côté", "Debout, bras relâché vers le sol", "Debout, main posée sur la tête sans tirer"],
    say: "Penchez l'oreille vers l'épaule, l'autre épaule descend. Respirez dans l'étirement." },
  { id: "epaules-cercles", name: "Cercles d'épaules", zone: "cou", hold: 30, sides: false, ev: "r",
    levels: ["Assis, 5 cercles vers l'arrière", "Debout, 10 cercles", "Debout, bras tendus sur les côtés"],
    say: "Montez les épaules vers les oreilles, roulez-les vers l'arrière, relâchez vers le bas." },
  { id: "bras-croise", name: "Bras croisé devant", zone: "cou", hold: 30, sides: true, ev: "r",
    levels: ["Assis", "Debout", "Debout, en tournant doucement le buste du côté opposé"],
    say: "Amenez le bras devant vous, l'autre main le rapproche de la poitrine. Les épaules restent basses." },
  { id: "chat-vache", name: "Chat et vache", zone: "dos", hold: 45, sides: false, ev: "r",
    levels: ["Assis, mains sur les genoux", "Debout, mains sur les cuisses", "À quatre pattes"],
    say: "En inspirant, ouvrez la poitrine et regardez devant. En expirant, arrondissez le dos et rentrez le menton." },
  { id: "torsion", name: "Torsion assise", zone: "dos", hold: 30, sides: true, ev: "r",
    levels: ["Assis, une main sur le dossier", "Debout, mains sur les hanches", "Assis au sol, jambes croisées"],
    say: "Grandissez-vous en inspirant. En expirant, tournez doucement le buste, la tête suit en dernier.",
    caution: "Mouvement lent et sans élan, surtout en cas de douleur au dos." },
  { id: "flexion-laterale", name: "Le croissant de lune", zone: "dos", hold: 30, sides: true, ev: "r",
    levels: ["Assis, un bras au-dessus de la tête", "Debout, un bras au-dessus de la tête", "Debout, les deux bras, mains jointes"],
    say: "Levez le bras, penchez-vous doucement sur le côté. Respirez dans les côtes qui s'ouvrent." },
  { id: "enfant", name: "Posture de l'enfant", zone: "dos", hold: 45, sides: false, ev: "r",
    levels: ["Assis, buste penché sur les cuisses, bras pendants", "Debout, mains sur une table, recul des hanches", "À genoux, front vers le sol, bras devant"],
    say: "Laissez le dos s'arrondir et se relâcher. Restez ici quelques respirations.",
    caution: "Au sol seulement si se relever ne pose pas de problème. Éviter juste après le repas." },
  { id: "papillon", name: "Le papillon", zone: "hanches", hold: 40, sides: false, ev: "r",
    levels: ["Assis, une cheville posée sur le genou opposé, de chaque côté", "Assis au bord de la chaise, genoux ouverts", "Assis au sol, plantes de pieds jointes"],
    say: "Laissez les genoux s'ouvrir vers l'extérieur sans appuyer dessus. Le dos reste long." },
  { id: "fente-basse", name: "Étirement de l'avant de la hanche", zone: "hanches", hold: 30, sides: true, ev: "r",
    levels: ["Assis de côté sur la chaise, une jambe vers l'arrière", "Debout, en fente, mains sur le dossier", "Un genou au sol, l'autre pied devant"],
    say: "Avancez doucement le bassin, sans creuser le dos. On sent l'étirement en haut de la cuisse arrière." },
  { id: "pigeon-chaise", name: "Le quatre (fessiers)", zone: "hanches", hold: 30, sides: true, ev: "r",
    levels: ["Assis, cheville sur le genou opposé", "Assis, puis buste penché en avant", "Allongé, cheville sur le genou, on tire la cuisse"],
    say: "Posez la cheville sur le genou opposé. Si c'est confortable, penchez le buste vers l'avant." },
  { id: "ischios", name: "Arrière des cuisses", zone: "jambes", hold: 30, sides: true, ev: "r",
    levels: ["Assis au bord, une jambe tendue, talon au sol", "Debout, talon sur une marche, buste penché", "Allongé, sangle ou serviette autour du pied"],
    say: "Gardez le dos droit et penchez-vous depuis les hanches. On cherche un étirement doux, pas une douleur." },
  { id: "quadri", name: "Avant de la cuisse", zone: "jambes", hold: 30, sides: true, ev: "r",
    levels: ["Debout derrière la chaise, pied ramené vers les fesses avec une serviette", "Debout, une main au mur, main à la cheville", "Allongé sur le côté, main à la cheville"],
    say: "Ramenez le talon vers les fesses, les genoux restent côte à côte. Appui toujours possible.",
    caution: "Toujours une main en appui debout : risque de perte d'équilibre." },
  { id: "mollet", name: "Mollets au mur", zone: "jambes", hold: 30, sides: true, ev: "r",
    levels: ["Assis, pointe du pied tirée vers soi avec une serviette", "Debout, mains au mur, une jambe derrière", "Debout, jambe arrière tendue puis genou plié"],
    say: "Le talon arrière reste au sol. Penchez-vous vers le mur jusqu'à sentir le mollet." },
  { id: "chevilles", name: "Cercles de chevilles", zone: "jambes", hold: 30, sides: false, ev: "r",
    levels: ["Assis, un pied puis l'autre", "Debout, une main en appui", "Debout sans appui"],
    say: "Dessinez de petits cercles avec la pointe du pied, dans un sens puis dans l'autre." },
  { id: "montagne", name: "La montagne", zone: "global", hold: 45, sides: false, ev: "r",
    levels: ["Assis, pieds à plat, dos décollé du dossier", "Debout, pieds parallèles, bras le long du corps", "Debout, yeux fermés si c'est confortable"],
    say: "Sentez vos pieds dans le sol. Grandissez-vous en douceur, épaules relâchées. Respirez.",
    caution: "Yeux ouverts conseillés : un regard posé sur un point aide à se sentir stable." },
  { id: "salut-bras", name: "Bras vers le ciel", zone: "global", hold: 40, sides: false, ev: "r",
    levels: ["Assis, bras qui montent en inspirant", "Debout, bras qui montent, on se grandit", "Debout, montée sur la pointe des pieds"],
    say: "Inspirez en montant les bras, expirez en les redescendant. À votre rythme." },
  { id: "arbre", name: "L'arbre", zone: "global", hold: 30, sides: true, ev: "r",
    levels: ["Debout, une main sur le dossier, talon contre la cheville", "Debout, pied contre le mollet, appui à portée", "Debout, pied contre la cuisse, bras levés"],
    say: "Fixez un point devant vous. Le pied d'appui pousse dans le sol. On peut toujours reposer le pied.",
    caution: "Chaise ou mur toujours à portée. À éviter si l'équilibre est très fragile (SPPB bas)." },
  { id: "relaxation", name: "Relâchement final", zone: "global", hold: 120, sides: false, ev: "r",
    levels: ["Assis, mains sur les cuisses, yeux ouverts ou mi-clos", "Assis ou allongé, au choix", "Allongé sur le dos, une couverture si besoin"],
    say: "Laissez le corps se poser. Remarquez vos pieds, vos mains, votre respiration. Rien à faire de plus.",
    caution: "Pas d'imagerie guidée ni de scan prolongé avec des patients en crise ou dissociatifs : on reste concret (pieds, mains, sons de la pièce)." },
];

export const POSE_BY_ID: Record<string, Pose> = Object.fromEntries(POSES.map(p => [p.id, p]));

export type Flow = { id: string; name: string; when: string; poses: string[] };

/** Enchaînements prêts à lancer avec le minuteur guidé. */
export const FLOWS: Flow[] = [
  { id: "reveil", name: "Réveil doux sur chaise", when: "Le matin ou en début de séance, tout le groupe peut le faire.", poses: ["montagne", "resp-ventre", "cou-oui", "epaules-cercles", "salut-bras", "chat-vache", "flexion-laterale", "torsion", "chevilles"] },
  { id: "apres-circuit", name: "Étirements après le circuit", when: "Les 5 min de retour au calme, muscles chauds.", poses: ["quadri", "ischios", "mollet", "pigeon-chaise", "bras-croise", "cou-lateral"] },
  { id: "detente", name: "Retour au calme et respiration", when: "Fin de séance ou moment d'agitation dans le groupe.", poses: ["montagne", "resp-46", "enfant", "papillon", "relaxation"] },
  { id: "equilibre", name: "Yoga debout et équilibre", when: "Patients autorisés N2 ou N3, chaise à portée.", poses: ["montagne", "salut-bras", "flexion-laterale", "fente-basse", "arbre", "mollet", "resp-ventre"] },
];

export const YOGA_RULES: { title: string; text: string }[] = [
  { title: "Inviter, jamais imposer", text: "« Je vous propose… », « si c'est confortable… ». Chacun peut rester dans la version la plus simple ou observer. Pas de correction en touchant sans demander." },
  { title: "Yeux ouverts par défaut", text: "Fermer les yeux est un choix, pas une consigne. Pour certains patients (trauma, psychose, dissociation), garder un regard posé sur un point aide à rester présent." },
  { title: "Étirer sans douleur", text: "On va jusqu'à une tension légère, jamais jusqu'à la douleur. Pas de rebond. Respiration libre pendant la posture." },
  { title: "Combien de temps", text: "Tenir chaque étirement 10 à 30 s (30 à 60 s chez les plus âgés), 2 à 4 fois, au moins 2 à 3 fois par semaine. Plus efficace quand les muscles sont chauds." },
  { title: "Sol avec prudence", text: "Les versions au sol seulement si se relever est facile. Hypotension orthostatique (fréquente sous antipsychotiques) : se relever en deux temps, assis d'abord." },
];

export const YOGA_SOURCES: string[] = [
  "ACSM's Guidelines for Exercise Testing and Prescription, 11e éd. (2021) : souplesse, 10 à 30 s par étirement, 30 à 60 s chez la personne âgée, 2 à 3 jours par semaine.",
  "Cramer H. et al. (2013) Yoga for depression: a systematic review and meta-analysis. Depression and Anxiety.",
  "Vancampfort D. et al. (2012) Yoga in schizophrenia: a systematic review of randomised controlled trials. Acta Psychiatrica Scandinavica.",
  "Broderick J. et al. (2015) Yoga versus standard care for schizophrenia. Cochrane Database of Systematic Reviews.",
  "Zaccaro A. et al. (2018) How breath-control can change your life: a systematic review on psycho-physiological correlates of slow breathing. Frontiers in Human Neuroscience.",
  "van der Kolk B. et al. (2014) Yoga as an adjunctive treatment for posttraumatic stress disorder: a randomized controlled trial. Journal of Clinical Psychiatry (langage d'invitation, choix laissé au patient).",
];
