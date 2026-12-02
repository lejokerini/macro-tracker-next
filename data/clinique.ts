// Contenu de Coach Clinique (repris de lejokerini.github.io/clinique, version sourcée du 28/11/2026).
// Circuit en psychiatrie : Firth 2017 ; niveaux : SPPB (Guralnik 1994) et Vivifrail ; équilibre et jambes : Otago.
// Aucune donnée patient n'est stockée par ce module.

/** Niveau de preuve : v = testé en essai, r = recommandé (NSCA, ACSM...), p = préliminaire. */
export type Evidence = "v" | "r" | "p";
export type Zone = "j" | "e" | "t" | "h" | "b";
/** Trois versions d'un exercice : N1, N2, N3. */
export type Levels = [string, string, string];

export type Station = { name: string; levels: Levels; cue: string; source: string; ev: Evidence };
export type ClinicExercise = { zone: Zone; name: string; levels: Levels; keyPoints: string; floor: boolean; source: string; ev: Evidence };

export const ZONES: Record<Zone, string> = {"j":"Jambes","e":"Équilibre","t":"Tronc","h":"Haut du corps","b":"Boxe"};

/** Les 8 ateliers du circuit, dans l'ordre. */
export const STATIONS: Station[] = [
  { name: "Assis-debout", levels: ["Chaise haute, mains sur les cuisses", "Chaise standard, bras croisés", "Haltère contre la poitrine (goblet)"], cue: "Se lever en expirant, s'asseoir lentement", source: "Otago (sit to stand), épreuve du SPPB", ev: "v" },
  { name: "Tirage à l'élastique", levels: ["Assis, élastique léger", "Debout, élastique moyen", "Élastique fort, pause 2 s bras pliés"], cue: "Omoplates serrées, coudes près du corps", source: "NSCA : tirages pour les grands groupes musculaires", ev: "r" },
  { name: "Cardio sur place", levels: ["Marche sur place, assis ou debout", "Montées de genoux", "Sauts écart (star jumps)"], cue: "N1 parle en phrases, N3 quelques mots", source: "Exercice aérobie (Noetel 2024, EPA 2018) ; star jumps : Firth 2017", ev: "v" },
  { name: "Montée de marche", levels: ["Marche de 10 cm, main au mur", "Marche de 20 cm", "Marche de 20 cm avec haltères"], cue: "Tout le pied sur la marche", source: "Otago (stair walking)", ev: "v" },
  { name: "Pompes inclinées", levels: ["Contre le mur", "Mains sur une table", "Mains sur un banc bas"], cue: "Corps gainé, descente en 2 s", source: "Firth 2017 (press-ups) ; NSCA (presses)", ev: "r" },
  { name: "Équilibre", levels: ["Talon-pointe immobile, main sur un support", "Marche talon-pointe", "Sur une jambe, sans appui"], cue: "Chaise à côté, changer de pied à mi-temps", source: "Otago (tandem stance, tandem walk, one leg stand)", ev: "v" },
  { name: "Fente", levels: ["Fente statique, main sur une chaise", "Fente arrière alternée", "Fente arrière avec haltères"], cue: "Petit pas, genou avant au-dessus du pied", source: "Firth 2017 (lunges) ; NSCA", ev: "r" },
  { name: "Développé vertical", levels: ["Bâton sans charge, assis", "Haltères légers, assis", "Haltères, debout"], cue: "Pas de charge au-dessus de la tête si somnolence ou tremblements", source: "Firth 2017 (shoulder press) ; NSCA", ev: "r" },
];

export const EQUIPMENT: string[] = ["8 chaises sans accoudoirs","Élastiques de 3 résistances","Haltères de 1 à 10 kg ou bouteilles d'eau","Bâton (manche à balai)","Marche ou step de 10 et 20 cm","Plots pour numéroter les ateliers","Téléphone chargé (chrono), enceinte","Eau pour tous, salle aérée","Fiche de suivi imprimée"];

export const CLINIC_EXERCISES: ClinicExercise[] = [
  { zone: "j", name: "Assis-debout", levels: ["Chaise haute, mains sur les cuisses", "Chaise standard, bras croisés", "Haltère contre la poitrine"], keyPoints: "Pieds largeur de bassin, genoux dans l'axe", floor: false, source: "Otago ; épreuve du SPPB", ev: "v" },
  { zone: "j", name: "Montée de marche", levels: ["Marche de 10 cm, main au mur", "Marche de 20 cm", "Marche de 20 cm avec haltères"], keyPoints: "Tout le pied sur la marche", floor: false, source: "Otago (stair walking)", ev: "v" },
  { zone: "j", name: "Extension de genou assis", levels: ["Sans charge, tenue 3 s", "Lest de 1 kg à la cheville", "Lest de 2 à 3 kg, descente en 3 s"], keyPoints: "Amplitude sans douleur", floor: false, source: "Otago (knee extensor)", ev: "v" },
  { zone: "j", name: "Flexion de genou debout", levels: ["Sans charge, mains sur un support", "Lest de 1 kg à la cheville", "Lest de 2 à 3 kg"], keyPoints: "Genou aligné avec l'autre", floor: false, source: "Otago (knee flexor)", ev: "v" },
  { zone: "j", name: "Écartement de hanche debout", levels: ["Sans charge, mains sur un support", "Lest de 1 kg à la cheville", "Lest de 2 à 3 kg, une main"], keyPoints: "Buste droit, pied vers l'avant", floor: false, source: "Otago (hip abductor)", ev: "v" },
  { zone: "j", name: "Mollets sur pointes", levels: ["Deux mains sur un support", "Bout des doigts sur le support", "Sans appui"], keyPoints: "Montée 1 s, descente 3 s", floor: false, source: "Otago (calf raises)", ev: "v" },
  { zone: "j", name: "Relevés de pointes de pieds", levels: ["Deux mains sur un support", "Bout des doigts sur le support", "Sans appui"], keyPoints: "Talons au sol, orteils vers le haut", floor: false, source: "Otago (toe raises)", ev: "v" },
  { zone: "j", name: "Fente", levels: ["Fente statique, main sur une chaise", "Fente arrière alternée", "Fente arrière avec haltères"], keyPoints: "Genou avant au-dessus du pied", floor: false, source: "Firth 2017 (lunges) ; NSCA", ev: "r" },
  { zone: "j", name: "Charnière de hanche (soulevé de terre roumain)", levels: ["Bâton le long du dos, sans charge", "Kettlebell posée sur un plot", "Haltères ou kettlebell"], keyPoints: "Dos plat, jamais arrondi", floor: false, source: "NSCA : grands groupes musculaires", ev: "r" },
  { zone: "j", name: "Pont fessier", levels: ["Deux pieds, petite amplitude", "Tenue 3 s en haut", "Une jambe"], keyPoints: "Expirer en montant", floor: true, source: "NSCA : grands groupes musculaires", ev: "r" },
  { zone: "e", name: "Flexions de genoux (knee bends)", levels: ["Deux mains sur un support", "Une main", "Sans appui"], keyPoints: "Descendre peu, talons au sol", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche arrière", levels: ["Une main le long d'un plan de travail", "Sans appui, près d'un mur", "Sans appui, 10 pas × 4"], keyPoints: "Regard devant, pas réguliers", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche et demi-tour", levels: ["Large demi-tour", "Demi-tour en huit", "Demi-tour serré, plus vite"], keyPoints: "Chaise à proximité", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche latérale", levels: ["Pas chassés lents, une main au mur", "Sans appui", "10 pas de chaque côté × 4"], keyPoints: "Pieds qui ne se croisent pas", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Station talon-pointe (tandem)", levels: ["Main sur un support, 10 s", "Sans appui, 10 s", "Sans appui, 30 s"], keyPoints: "Regard fixe devant soi", floor: false, source: "Otago ; épreuve du SPPB", ev: "v" },
  { zone: "e", name: "Marche talon-pointe", levels: ["Le long d'un mur, main posée", "Sans appui, 10 pas", "Sans appui, 10 pas × 2"], keyPoints: "Lent, sans regarder les pieds", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Appui sur une jambe", levels: ["Main sur un support, 10 s", "Bout des doigts, 10 s", "Sans appui, 30 s"], keyPoints: "Bassin horizontal", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche sur les talons", levels: ["Une main au mur", "Sans appui", "10 pas × 4"], keyPoints: "Orteils relevés", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche sur la pointe des pieds", levels: ["Une main au mur", "Sans appui", "10 pas × 4"], keyPoints: "Talons hauts, buste droit", floor: false, source: "Otago", ev: "v" },
  { zone: "e", name: "Marche arrière talon-pointe", levels: ["Le long d'un mur, main posée", "Sans appui", "10 pas × 2"], keyPoints: "Seulement si la marche talon-pointe avant est sûre", floor: false, source: "Otago", ev: "v" },
  { zone: "t", name: "Gainage ventral", levels: ["Mains contre un mur, 20 s", "À genoux au sol, 20 à 30 s", "Sur les pieds, 30 à 45 s"], keyPoints: "Ligne droite épaules-bassin", floor: true, source: "Exercice pour lombalgie efficace (Cochrane 2021) ; ce type précis : preuve faible", ev: "r" },
  { zone: "t", name: "Gainage latéral", levels: ["Épaule contre un mur, 15 s", "Au sol sur les genoux, 20 s", "Jambes tendues, 30 s"], keyPoints: "Hanches hautes", floor: true, source: "Exercice pour lombalgie efficace (Cochrane 2021) ; ce type précis : preuve faible", ev: "r" },
  { zone: "t", name: "Dead bug", levels: ["Pieds au sol, bras seuls", "Bras et jambe opposés", "Bras et jambe tendus"], keyPoints: "Bas du dos collé au sol", floor: true, source: "Exercice pour lombalgie efficace (Cochrane 2021) ; ce type précis : preuve faible", ev: "r" },
  { zone: "t", name: "Bird dog (quadrupédie)", levels: ["Lever un bras ou une jambe", "Bras et jambe opposés, tenue 3 s", "Tenue 5 s, 10 répétitions"], keyPoints: "Dos plat", floor: true, source: "Exercice pour lombalgie efficace (Cochrane 2021) ; ce type précis : preuve faible", ev: "r" },
  { zone: "t", name: "Relevé de buste (crunch)", levels: ["Mains sous le creux du dos, tête soulevée de 2 cm", "Épaules décollées", "Tenue 5 s en haut"], keyPoints: "Le cou ne tire pas", floor: true, source: "Firth 2017 (crunches) ; Exercice pour lombalgie efficace (Cochrane 2021) ; ce type précis : preuve faible", ev: "r" },
  { zone: "h", name: "Pompes inclinées", levels: ["Contre un mur", "Mains sur une table", "Mains sur un banc bas ou au sol"], keyPoints: "Corps gainé", floor: false, source: "Firth 2017 (press-ups) ; NSCA (presses)", ev: "r" },
  { zone: "h", name: "Développé vertical", levels: ["Bâton sans charge, assis", "Haltères légers, assis", "Haltères, debout"], keyPoints: "Pas de charge au-dessus de la tête si somnolence", floor: false, source: "Firth 2017 (shoulder press) ; NSCA", ev: "r" },
  { zone: "h", name: "Développé couché au sol", levels: ["Bouteilles d'eau ou 1 à 2 kg", "Haltères de 4 à 6 kg", "Haltères de 8 à 12 kg"], keyPoints: "Coudes à 45° du corps", floor: true, source: "NSCA (presses)", ev: "r" },
  { zone: "h", name: "Tirage horizontal (rowing)", levels: ["Assis, élastique léger", "Debout, élastique moyen", "Un bras avec haltère, appui sur un banc"], keyPoints: "Omoplates serrées", floor: false, source: "NSCA : tirages", ev: "r" },
  { zone: "h", name: "Tirage vertical à l'élastique", levels: ["Assis, élastique fixé en hauteur", "À genoux, deux bras", "Un bras, pause 2 s en bas"], keyPoints: "Coudes vers les poches", floor: false, source: "NSCA (pulldowns)", ev: "r" },
  { zone: "h", name: "Curl biceps et extension triceps", levels: ["Bouteilles d'eau", "Haltères de 3 à 5 kg", "Haltères de 6 à 10 kg"], keyPoints: "Coudes fixes, sans élan", floor: false, source: "NSCA (curls, extensions)", ev: "r" },
  { zone: "h", name: "Lancer de ballon contre un mur (puissance)", levels: ["Passe poitrine, ballon mou de 1 kg", "Ballon de 2 à 3 kg, plus vite", "Lancer en rotation"], keyPoints: "Montée rapide, charge légère", floor: false, source: "NSCA et ACSM : travail de puissance", ev: "r" },
  { zone: "b", name: "Garde et déplacements", levels: ["Garde, pas avant et arrière", "Pas latéraux et pivots", "Déplacements au signal"], keyPoints: "Pieds jamais croisés", floor: false, source: "Boxe sans contact : preuves préliminaires (Bozdarov 2022)", ev: "p" },
  { zone: "b", name: "Shadow boxing", levels: ["Directs lents", "Direct-direct-crochet", "Combinaisons de 3 à 4 coups + esquives"], keyPoints: "Revenir en garde", floor: false, source: "Boxe sans contact : preuves préliminaires (Bozdarov 2022)", ev: "p" },
  { zone: "b", name: "Frappe au sac", levels: ["Directs lents, 20 s", "Direct-direct-crochet, 30 s", "Rounds de 45 s"], keyPoints: "Poignet aligné", floor: false, source: "Boxe sans contact : preuves préliminaires (Bozdarov 2022)", ev: "p" },
  { zone: "b", name: "Paos avec l'éducateur", levels: ["Cible fixe, un coup à la fois", "Combinaisons annoncées", "Combinaisons au signal visuel"], keyPoints: "Tu règles la cadence", floor: false, source: "Boxe sans contact : preuves préliminaires (Bozdarov 2022)", ev: "p" },
  { zone: "b", name: "Esquives et rotations", levels: ["Rotation du buste assis", "Esquives rotatives debout, lentes", "Esquives sous un élastique tendu"], keyPoints: "Fléchir les jambes, pas le dos", floor: false, source: "Boxe sans contact : preuves préliminaires (Bozdarov 2022)", ev: "p" },
];

export const CLINIC_SOURCES: { label: string; url: string }[] = [
  { label: "Firth 2017 – circuit en soins psychiatriques résidentiels", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5455809" },
  { label: "Guralnik 1994 – Short Physical Performance Battery", url: "https://academic.oup.com/geronj/article/49/2/M85/595537" },
  { label: "Barème SPPB (guide COSA)", url: "https://cosa.org.au/media/gjbdsm1f/how-to-guide_short-physical-performace-battery.pdf" },
  { label: "Pavasini – SPPB et mortalité, méta-analyse", url: "https://escholarship.org/uc/item/51h2w0f4" },
  { label: "Classement Vivifrail par le SPPB (essai NCT07436715)", url: "https://clinicaltrials.gov/study/NCT07436715" },
  { label: "Casas-Herrero 2022 – Vivifrail, essai randomisé", url: "https://doaj.org/article/595835036526473bbb5d28d75a8b7bd6" },
  { label: "Vivifrail 2025 – méta-analyse", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12339439/" },
  { label: "Thomas 2010 – programme Otago, méta-analyse", url: "https://researchnow.flinders.edu.au/en/publications/does-the-otago-exercise-programme-reduce-mortality-and-falls-in-o/" },
  { label: "Liste des exercices Otago", url: "https://Www.physio-Pedia.com/Otago_Exercise_Programme" },
  { label: "Livret Otago (échauffement)", url: "https://www.ouh.nhs.uk/media/5xydterh/85619otago.pdf" },
  { label: "Robertson 2003 – validation de l'échelle OMNI-RES", url: "https://vufind-test.katalog.k.utb.cz/SummonRecord/FETCH-LOGICAL-c551t-ad50b0f1e5e68fd311680a33d90b5ed10b82b01f0459eca2a8c5d73b0ca8a29a2" },
  { label: "Lagally 2006 – OMNI et Borg équivalentes", url: "https://vufind-test.katalog.k.utb.cz/SummonRecord/FETCH-LOGICAL-c272t-2e1a9f5bed16467211a744954bacfe687f01984ea070e4157f6b5a5ca4d78d9d3/Details" },
  { label: "Reed et Pipe 2014 – test de la parole", url: "https://www.academia.edu/13329620/" },
  { label: "Test de la parole – revue systématique 2022", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11266803/" },
  { label: "ACSM 2009 – progression en musculation", url: "https://pubmed.ncbi.nlm.nih.gov/19204579/" },
  { label: "Fragala 2019 – NSCA, musculation des seniors", url: "https://pubmed.ncbi.nlm.nih.gov/31343601/" },
  { label: "Zourdos 2016 – répétitions en réserve", url: "https://openrepository.aut.ac.nz/items/efef3b25-6701-4fb5-bb82-55fcd2a26027/full" },
  { label: "Silbernagel 2007 – modèle de suivi de la douleur, essai randomisé", url: "https://search.pedro.org.au/search-results/record-detail/18389" },
  { label: "Smith 2017 – exercices douloureux, méta-analyse", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5739826" },
  { label: "Gordon 2018 – musculation et dépression", url: "https://pubmed.ncbi.nlm.nih.gov/29800984/" },
  { label: "Noetel 2024 – exercice et dépression", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10870815/" },
  { label: "Stubbs 2018 – EPA, troubles psychiques sévères", url: "https://researchers.westernsydney.edu.au/en/publications/epa-guidance-on-physical-activity-as-a-treatment-for-severe-menta/" },
  { label: "Vancampfort 2021 – abandons et motivation", url: "https://arro.anglia.ac.uk/id/eprint/706424" },
  { label: "Hayden 2021 – Cochrane, lombalgie chronique", url: "https://pubmed.ncbi.nlm.nih.gov/34580864/" },
  { label: "Sherrington 2019 – Cochrane, chutes", url: "https://www.cochrane.org/news/new-cochrane-review-assesses-benefits-and-harms-exercise-preventing-falls-older-people-living" },
  { label: "Jones 1999 – lever de chaise 30 s", url: "https://pubmed.ncbi.nlm.nih.gov/10380242/" },
  { label: "Podsiadlo 1991 – Timed Up and Go", url: "https://pubmed.ncbi.nlm.nih.gov/1991946/" },
  { label: "Barry 2014 – TUG et prédiction des chutes", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3924230" },
  { label: "Lin 2024 – tests d'équilibre dans la schizophrénie", url: "https://doaj.org/article/10eda558ca0f4b4689f0ed62a8e69acd" },
  { label: "Springer 2007 – appui sur une jambe", url: "https://geriatrictoolkit.missouri.edu/balance/Normative_Values_for_the_Unipedal_Stance_Test_Springer-JGPT.pdf" },
  { label: "Bozdarov 2022 – boxe et santé mentale", url: "https://pubmed.ncbi.nlm.nih.gov/37426738/" },
  { label: "Gugger 2011 – antipsychotiques et hypotension orthostatique", url: "https://pubmed.ncbi.nlm.nih.gov/21790209/" },
  { label: "Antipsychotiques et chutes – Eur Geriatr Med 2023", url: "https://link.springer.com/article/10.1007/s41999-023-00837-3" },
  { label: "Tolérance à la chaleur sous antipsychotiques – Am J Psychiatry 2000", url: "https://ajp.psychiatryonline.org/doi/10.1176/appi.ajp.157.8.1327" },
  { label: "HAS 2022 – prescription d'activité physique ; fiche schizophrénie", url: "https://www.has-sante.fr/upload/docs/application/pdf/2022-08/fiche_aps_schizophrenie_vf.pdf" },
  { label: "ACSM 2019 – musculation pour la santé (repères résumés par ExRx)", url: "https://exrx.net/WeightTraining/Guidelines.html" },
  { label: "Cleveland Clinic – lithium et déshydratation", url: "https://my.clevelandclinic.org/health/diseases/25207-lithium-toxicity" },
  { label: "MBBT 2025 – boxe sans contact, étude pilote", url: "https://pubmed.ncbi.nlm.nih.gov/39913542/" },
];
