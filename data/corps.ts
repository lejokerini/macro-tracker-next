// Contenu de l'onglet Corps & poids. Synthèse reformulée (pas de recopie) de McArdle, Katch et Katch,
// Sports and Exercise Nutrition, 5e éd. : chapitre 13 (composition corporelle), chapitre 14
// (bilan énergétique et contrôle du poids) et encadrés « Connections to the Past » des chapitres 10 à 15.

export type Fiche = { id: string; titre: string; chapitre: 13 | 14; points: string[]; terrain: string };

export const FICHES: Fiche[] = [
  {
    id: "pourquoi", chapitre: 13, titre: "Pourquoi mesurer la composition corporelle",
    points: [
      "Le poids seul ne dit pas ce qui change : gras, muscle ou eau.",
      "Un point de départ chiffré permet de fixer un objectif réaliste et de vérifier qu'il est atteint.",
      "Le taux de gras renseigne sur la santé et sur le besoin de bouger plus, même sans projet de perte de poids.",
      "Il sert aussi à évaluer un programme d'entraînement ou de nutrition après quelques semaines.",
    ],
    terrain: "Mesure au départ, puis toutes les 4 à 6 semaines, dans les mêmes conditions (matin, à jeun, même pince ou même ruban).",
  },
  {
    id: "imc", chapitre: 13, titre: "L'IMC : utile, mais pas pour juger le gras",
    points: [
      "L'IMC (poids / taille²) suit bien le risque de maladie et de mortalité dans une population : il est au plus bas entre 20 et 25.",
      "Il ne sépare pas le muscle du gras. Un rugbyman ou un pratiquant de musculation peut être classé « obèse » avec peu de gras.",
      "À IMC égal, le taux de gras varie selon l'origine, l'âge et le sexe.",
      "Pour un sportif, on le complète toujours par le tour de taille et une estimation du gras.",
    ],
    terrain: "Avec un client musclé, présente l'IMC comme un indicateur de santé publique, pas comme un verdict.",
  },
  {
    id: "compartiments", chapitre: 13, titre: "Gras essentiel, gras de réserve, masse maigre",
    points: [
      "Le gras essentiel (moelle osseuse, cœur, foie, système nerveux…) est indispensable : environ 3 % du poids chez l'homme, 12 % chez la femme, qui a en plus un gras propre à la fonction hormonale et reproductive.",
      "Le gras de réserve se trouve sous la peau (sous-cutané) et autour des organes (viscéral).",
      "La masse non grasse comprend les muscles, les os, les organes et l'eau.",
      "Chez le jeune adulte, la moyenne tourne autour de 12 à 15 % de gras pour l'homme et 25 à 28 % pour la femme.",
      "Les hommes les plus fins descendent rarement sous 5 % ; chez les femmes, 10 à 12 % est déjà la limite basse.",
    ],
    terrain: "Ne fixe jamais d'objectif sous le gras essentiel. Chez une femme, viser moins de 12 % expose à des troubles hormonaux.",
  },
  {
    id: "regles", chapitre: 13, titre: "Maigreur, sport et cycle menstruel",
    points: [
      "Les sports « à catégorie de poids » ou « à apparence » (fond, danse, gym, aviron poids léger, culturisme, cyclisme…) exposent à un retard des premières règles, à des cycles irréguliers ou à leur arrêt.",
      "L'absence de règles touche 2 à 5 % des femmes en général, mais jusqu'à 40 % dans certains groupes de sportives.",
      "Un cycle perturbé fait perdre de l'os et augmente le risque de fracture de fatigue.",
      "La cause principale est un apport énergétique trop faible pour la charge d'entraînement, plus que le taux de gras lui-même.",
    ],
    terrain: "Une cliente qui n'a plus ses règles doit consulter un médecin. Remonte l'apport calorique avant de toucher à l'entraînement.",
  },
  {
    id: "methodes", chapitre: 13, titre: "Comment estimer le gras",
    points: [
      "Pesée hydrostatique (principe d'Archimède) : on déduit la densité du corps, puis le % de gras avec la formule de Siri (495 / densité − 450).",
      "Plis cutanés : rapides et peu coûteux. Bien faits, ils estiment le gras à 3 ou 4 points près chez 7 personnes sur 10.",
      "Mensurations (taille, abdomen, hanches, cou) : pratiques pour suivre un client, surtout s'il est en surpoids, car la pince ne s'ouvre plus assez.",
      "Impédancemètre (balance) : dépend beaucoup de l'hydratation. Il surestime le gras des sportifs secs et sous-estime celui des personnes en surpoids.",
      "DXA, scanner, IRM, Bod Pod : précis, mais réservés aux laboratoires et aux cabinets médicaux.",
    ],
    terrain: "Garde toujours la même méthode et le même opérateur. La tendance compte plus que la valeur exacte.",
  },
  {
    id: "repartition", chapitre: 13, titre: "Où se loge le gras compte autant que sa quantité",
    points: [
      "Le gras abdominal (silhouette « pomme ») est plus dangereux que le gras des hanches et des cuisses (silhouette « poire »).",
      "Il est lié à la résistance à l'insuline, au diabète de type 2, au cholestérol, à l'hypertension et à certains cancers.",
      "Tour de taille à risque élevé : plus de 102 cm chez l'homme, plus de 88 cm chez la femme.",
      "Le rapport taille/hanches complète le tour de taille, avec des seuils qui montent avec l'âge.",
      "Même avec un IMC normal, un gros tour de taille augmente le risque.",
    ],
    terrain: "Le tour de taille est la mesure la plus simple à suivre en séance : un ruban, debout, relâché, au niveau du nombril.",
  },
  {
    id: "poids-cible", chapitre: 13, titre: "Calculer un poids cible",
    points: [
      "On part de la masse maigre actuelle (poids − masse grasse) et on suppose qu'elle ne bouge pas.",
      "Poids cible = masse maigre / (1 − % de gras visé).",
      "Exemple : 120 kg à 24 % de gras, objectif 15 % : masse maigre 91,2 kg, poids cible 107,3 kg, soit 12,7 kg de gras à perdre.",
      "Le calcul vaut aussi pour une prise de masse : on vérifie au fil des pesées que le poids gagné est surtout du muscle.",
    ],
    terrain: "Le calculateur « Mesures » fait ce calcul et te prévient si l'objectif passe sous le gras essentiel.",
  },
  {
    id: "bilan", chapitre: 14, titre: "Le bilan énergétique, sans raccourci",
    points: [
      "Un petit excès quotidien suffit à faire grossir : quelques dizaines de kcal en trop par jour, c'est 0,5 à 1 kg de plus par an.",
      "Un kilo de gras correspond à environ 7 700 kcal. Un déficit de 500 kcal par jour fait perdre à peu près 0,5 kg de gras par semaine.",
      "Prendre de l'âge ne fait pas grossir en soi : c'est surtout la baisse d'activité qui fait monter le gras.",
      "Chez les sportifs d'endurance, le taux de gras dépend de la dépense, pas de ce qu'ils mangent : ceux qui mangent le plus sont souvent les plus fins.",
    ],
    terrain: "Fais noter au client son activité sur 3 jours avant de couper les calories : l'écart vient souvent du manque de mouvement.",
  },
  {
    id: "regimes", chapitre: 14, titre: "Ce que font les régimes trop sévères",
    points: [
      "Les premiers kilos perdus sont surtout de l'eau et du glycogène, d'où des résultats spectaculaires puis un arrêt.",
      "Quand on mange beaucoup moins, la dépense au repos baisse plus que prévu : c'est le plateau.",
      "Un régime très basses calories (moins de 800 kcal) fait fondre du muscle, vide les réserves de glycogène et fatigue à l'effort.",
      "Les régimes très pauvres en glucides peuvent déshydrater, faire monter l'acide urique, fragiliser les reins et l'os.",
      "La reprise de poids après un régime seul reste la règle : seuls 5 à 20 % des gens gardent leur perte.",
    ],
    terrain: "Vise une perte de 5 à 15 % du poids de départ comme première étape, à 0,5 à 1 kg par semaine au maximum.",
  },
  {
    id: "activite", chapitre: 14, titre: "Bouger : la vraie clé du contrôle du poids",
    points: [
      "Combiner une restriction modérée et plus d'activité marche mieux que l'un ou l'autre seul, et garde l'énergie pour s'entraîner.",
      "Au moins 3 séances par semaine sont nécessaires pour changer la composition corporelle ; 4 donnent plus de résultats.",
      "Chaque séance devrait dépenser au moins 300 kcal : 30 minutes de course, de vélo, de natation ou de circuit, ou 60 minutes de marche rapide.",
      "Pour la perte de gras, le type d'activité aérobie compte peu : c'est la dépense totale qui fait la différence.",
      "L'activité régulière est aussi ce qui protège le mieux contre la reprise de poids.",
    ],
    terrain: "Pour un débutant, commence à 2 ou 3 séances et ajoute du volume peu à peu plutôt que d'imposer 5 séances d'emblée.",
  },
  {
    id: "muscu", chapitre: 14, titre: "La musculation pendant une perte de poids",
    points: [
      "Elle aide à garder la masse maigre quand on mange moins, et donc la dépense au repos.",
      "Un circuit à charges légères et nombreuses répétitions dépense environ 9 kcal par minute.",
      "Un an de musculation sérieuse peut faire gagner beaucoup de muscle à un jeune homme débutant, puis les gains ralentissent vite.",
      "Les femmes gagnent en valeur absolue environ 50 à 75 % de ce que gagnent les hommes, surtout parce qu'elles partent d'une masse maigre plus faible.",
      "Les hormones, la part de fibres rapides et la masse maigre de départ expliquent les grandes différences entre personnes.",
    ],
    terrain: "Suis le poids et le taux de gras ensemble pendant une prise de masse : c'est le seul moyen de savoir si le poids pris est du muscle.",
  },
  {
    id: "spot", chapitre: 14, titre: "Perdre du gras à un endroit précis : non",
    points: [
      "Faire des abdos ne fait pas fondre le ventre plus qu'ailleurs.",
      "Chez des joueurs de tennis, le bras qui frappe est plus musclé, mais pas moins gras que l'autre.",
      "Le gras est puisé dans tout le corps, selon la génétique et les hormones, pas selon le muscle qui travaille.",
    ],
    terrain: "Explique-le dès le premier rendez-vous : ça évite les séances de 200 crunchs et la déception qui va avec.",
  },
  {
    id: "comportement", chapitre: 14, titre: "Changer les habitudes",
    points: [
      "Commencer par décrire la journée type : sommeil, repas, trajets, temps assis.",
      "Remplacer des moments inactifs par des moments actifs plutôt qu'ajouter une contrainte de plus.",
      "Progresser lentement, varier les activités, se fixer un objectif précis et mesurable.",
      "Garder un journal (repas et activité) : on sous-estime presque toujours ce qu'on mange.",
      "Choisir plus souvent les versions brutes et peu transformées (légumes frais, céréales complètes, viandes maigres) et plus rarement les versions en sauce, frites ou sucrées.",
    ],
    terrain: "Le journal de Macrolens et l'onglet Poids servent exactement à ça : note, pèse-toi, regarde la tendance sur 2 semaines.",
  },
  {
    id: "categories", chapitre: 14, titre: "Sports à catégories de poids",
    points: [
      "Un poids de compétition se calcule à partir de la masse maigre et d'un taux de gras minimal sûr (environ 7 % chez le lutteur lycéen, 12 % chez la lutteuse).",
      "La perte, si elle est utile, ne doit pas dépasser 0,5 à 1 kg par semaine.",
      "Les coupes de poids par déshydratation (sauna, combinaisons, diurétiques) font baisser la performance et sont dangereuses.",
    ],
    terrain: "Pour un combattant, calcule d'abord son poids minimal (même calcul que le poids cible, avec 7 % ou 12 %) et prévois la descente sur plusieurs semaines.",
  },
];

/** Fourchettes de % de gras observées chez des sportifs de haut niveau (homme, femme). */
export const SPORTS: { sport: string; homme: string; femme: string }[] = [
  { sport: "Culturisme", homme: "5 à 8 %", femme: "10 à 15 %" },
  { sport: "Cyclisme", homme: "5 à 15 %", femme: "15 à 20 %" },
  { sport: "Escalade", homme: "5 à 10 %", femme: "13 à 18 %" },
  { sport: "Gymnastique", homme: "5 à 12 %", femme: "10 à 16 %" },
  { sport: "Triathlon", homme: "5 à 12 %", femme: "10 à 15 %" },
  { sport: "Aviron", homme: "6 à 14 %", femme: "12 à 18 %" },
  { sport: "Natation", homme: "9 à 12 %", femme: "14 à 24 %" },
  { sport: "Tennis", homme: "12 à 16 %", femme: "16 à 24 %" },
  { sport: "Volley-ball", homme: "11 à 14 %", femme: "16 à 25 %" },
  { sport: "Haltérophilie", homme: "9 à 16 %", femme: "–" },
  { sport: "Lutte", homme: "5 à 16 %", femme: "–" },
  { sport: "Rugby", homme: "10 à 17 %", femme: "–" },
];

export type QuizItem = { chapitre: 13 | 14; affirmation: string; vrai: boolean; explication: string };

export const QUIZ: QuizItem[] = [
  { chapitre: 13, affirmation: "L'IMC permet de classer les gens selon leur taux de gras et leur masse musculaire.", vrai: false, explication: "L'IMC suit le risque de maladie dans une population, mais ne distingue pas le gras du muscle." },
  { chapitre: 13, affirmation: "Un homme de 1,75 m et 97 kg est classé obèse selon l'IMC.", vrai: true, explication: "97,1 / 1,753² = 31,6, au-dessus du seuil de 30." },
  { chapitre: 13, affirmation: "Les sportifs et sportives de haut niveau ont à peu près le même taux de gras.", vrai: false, explication: "Les hommes les plus fins sont vers 3 à 5 %, les femmes rarement sous 12 à 15 %, à cause du gras essentiel propre aux femmes." },
  { chapitre: 13, affirmation: "Le gras du corps se divise en gras sous-cutané et gras abdominal.", vrai: false, explication: "On distingue le gras essentiel (organes, moelle, nerfs) et le gras de réserve, lui-même sous la peau ou autour des organes." },
  { chapitre: 13, affirmation: "Archimède a découvert le principe qui permet de calculer la densité du corps.", vrai: true, explication: "Un corps immergé perd un poids égal à celui de l'eau qu'il déplace : c'est la base de la pesée hydrostatique." },
  { chapitre: 13, affirmation: "Une femme avec 96 cm de tour de taille est juste sous le seuil de risque.", vrai: false, explication: "Le risque est élevé au-delà de 88 cm chez la femme (102 cm chez l'homme)." },
  { chapitre: 13, affirmation: "Le jeune homme moyen a 12 à 15 % de gras, la jeune femme 25 à 28 %.", vrai: true, explication: "Ce sont les moyennes observées dans de nombreuses études." },
  { chapitre: 13, affirmation: "Un lanceur de 120 kg à 24 % de gras qui vise 15 % doit perdre 18 kg de gras.", vrai: false, explication: "Masse maigre 91,2 kg / 0,85 = 107,3 kg : il doit perdre environ 12,7 kg." },
  { chapitre: 13, affirmation: "Une balance à impédance mesure le gras aussi bien qu'une pince à plis cutanés.", vrai: false, explication: "L'impédance dépend de l'hydratation et se trompe souvent plus que les plis ou les mensurations bien faits." },
  { chapitre: 14, affirmation: "Le régime seul est la meilleure protection contre la reprise de poids.", vrai: false, explication: "Seuls 5 à 20 % gardent leur perte après un régime seul ; l'activité régulière protège bien mieux." },
  { chapitre: 14, affirmation: "Prendre du poids avec l'âge est inévitable.", vrai: false, explication: "Les adultes qui restent actifs ne suivent pas la prise de gras habituelle : c'est surtout la baisse d'activité qui fait grossir." },
  { chapitre: 14, affirmation: "Le plus sûr pour maigrir est de manger un peu moins et de bouger plus.", vrai: true, explication: "C'est la combinaison la plus souple, et elle laisse assez d'énergie pour s'entraîner." },
  { chapitre: 14, affirmation: "Manger beaucoup moins fait baisser la dépense au repos.", vrai: true, explication: "Le métabolisme ralentit plus que la perte de poids ne l'explique, d'où les plateaux." },
  { chapitre: 14, affirmation: "Un régime à très basses calories est la meilleure façon de maigrir.", vrai: false, explication: "Il vide le glycogène, fait perdre du muscle, fatigue, et les résultats tiennent rarement." },
  { chapitre: 14, affirmation: "On grossit avant tout parce qu'on mange trop.", vrai: false, explication: "La prise de poids suit souvent la baisse d'activité plus que la hausse des apports." },
  { chapitre: 14, affirmation: "Le sport améliore la santé mais aide peu à maigrir, car il brûle peu de calories.", vrai: false, explication: "Plus on est actif, mieux on contrôle son poids, avec un effet dose-réponse." },
  { chapitre: 14, affirmation: "Pour maigrir, seule l'activité aérobie compte ; la musculation ne sert à rien.", vrai: false, explication: "La musculation garde la masse maigre, et un circuit dépense environ 9 kcal par minute." },
  { chapitre: 14, affirmation: "Faire des abdos fait perdre le gras du ventre en priorité.", vrai: false, explication: "La perte de gras localisée n'existe pas : le gras est puisé dans tout le corps." },
  { chapitre: 14, affirmation: "Il faut au moins 3 séances par semaine pour changer sa composition corporelle.", vrai: true, explication: "Deux séances ne suffisaient pas dans les études ; 3 à 4 séances donnent des résultats." },
];

export type Pionnier = { nom: string; dates: string; chapitre: number; titre: string; texte: string[]; aRetenir: string };

/** Les encadrés « Connections to the Past » des chapitres 10, 11, 12, 14 et 15. */
export const PIONNIERS: Pionnier[] = [
  {
    nom: "William Harvey", dates: "1578–1657", chapitre: 10, titre: "La circulation du sang",
    texte: [
      "Médecin anglais, il montre que le sang circule dans un seul sens et en circuit fermé : du cœur vers les artères, des veines vers le cœur, en passant par les poumons. On croyait depuis 2 000 ans qu'il traversait le cœur par des pores.",
      "Il le démontre avec un garrot sur le bras et un calcul simple : le cœur pompe en une heure bien plus de sang que le corps ne pourrait en fabriquer, donc c'est le même sang qui tourne. Il publie son traité en 1628.",
      "Les capillaires, qui relient artères et veines, ne seront vus que plus tard au microscope par Malpighi.",
    ],
    aRetenir: "Observer, mesurer, calculer : la démarche qui fonde la physiologie de l'effort.",
  },
  {
    nom: "Francis G. Benedict", dates: "1870–1957", chapitre: 11, titre: "Mesurer la dépense d'énergie",
    texte: [
      "Chimiste américain, il réalise avec Atwater plus de 500 expériences dans une chambre calorimétrique pour mesurer l'énergie dépensée au repos, à l'effort et selon l'alimentation.",
      "Il dirige ensuite pendant 30 ans le laboratoire de nutrition de Boston et étudie nourrissons, enfants, sportifs, végétariens et personnes en jeûne.",
      "En 1919, il publie avec Harris les tables du métabolisme de base selon le sexe, l'âge, la taille et le poids : l'équation de Harris-Benedict.",
    ],
    aRetenir: "Les calculs de besoins caloriques que tu utilises descendent directement de ses mesures.",
  },
  {
    nom: "Frederick G. Hopkins", dates: "1861–1947", chapitre: 12, titre: "Vitamines et acide lactique",
    texte: [
      "Biochimiste anglais au parcours atypique, il montre que des rats nourris de protéines, glucides, lipides et minéraux purs dépérissent, mais se portent bien avec un peu de lait : il existe des « facteurs alimentaires accessoires », les futures vitamines. Prix Nobel 1929.",
      "Il isole aussi le tryptophane, un acide aminé.",
      "Avec Fletcher (1907), il montre qu'un muscle qui se contracte sans assez d'oxygène produit de l'acide lactique à partir du glycogène, et que l'oxygène freine cette production.",
    ],
    aRetenir: "Une alimentation ne se résume pas aux calories et aux macros : les micronutriments comptent.",
  },
  {
    nom: "Claude Bernard", dates: "1813–1878", chapitre: 14, titre: "Le foie, le glycogène et la méthode expérimentale",
    texte: [
      "Physiologiste français, professeur au Collège de France, souvent considéré comme le plus grand physiologiste de l'histoire.",
      "Il découvre que le foie fabrique du sucre et le libère dans le sang, isole le glycogène (1857) et montre le rôle du pancréas dans la digestion des graisses.",
      "Son Introduction à l'étude de la médecine expérimentale (1865) pose la méthode : observer, formuler une hypothèse, puis la tester par une expérience décisive. Il disait en substance qu'on ne reconnaît pas ce qu'on trouve si l'on ne sait pas ce qu'on cherche.",
    ],
    aRetenir: "Chaque programme est une hypothèse : fixe un objectif mesurable, puis vérifie-le.",
  },
  {
    nom: "Thomas K. Cureton", dates: "1901–1993", chapitre: 15, titre: "Le pionnier de la condition physique",
    texte: [
      "Nageur et ingénieur de formation, il crée en 1944 le laboratoire de recherche sur la condition physique de l'université de l'Illinois.",
      "Il invente des batteries de tests (dont un test moteur en 18 épreuves), étudie les athlètes de haut niveau et lance un programme de course pour adultes, ancêtre des cours de fitness universitaires, qui visait à baisser le gras, le cholestérol et la tension.",
      "Auteur de dizaines de livres, membre fondateur de l'ACSM, il conseille Roger Bannister, premier coureur sous les 4 minutes au mile (1954), et bat lui-même des records du monde en natation masters.",
    ],
    aRetenir: "Tester, suivre et adapter : la base du métier de coach que tu exerces.",
  },
];

export const SOURCE = "McArdle, Katch et Katch, Sports and Exercise Nutrition, 5e éd. (Wolters Kluwer, 2019), chapitres 13 et 14 ; encadrés « Connections to the Past » des chapitres 10 à 15. Seuils de l'OMS et de l'ACSM.";
