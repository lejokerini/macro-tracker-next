# Macrolens — suivi calories & macros (Next.js)

> Dernière version : **V24** (voir en bas de page). Historique des versions ci-dessous.

Application Next.js / TypeScript pour le suivi alimentaire : profils, journal macros, catalogue aliments, recettes, programme, courses, placard et poids.

## Nouveautés V9

- Base Ciqual/Anses 2025 intégrée : 3 484 aliments.
- Valeurs nutritionnelles par 100 g issues du fichier Excel officiel `Table Ciqual 2025_FR_2025_11_03.xlsx`.
- Bug corrigé : une recherche inconnue n'ajoute plus automatiquement « Baguette ».
- Recherche mieux triée par pertinence : correspondance exacte, début du nom, puis source fiable.
- Interface retravaillée : hero premium, badges, cartes, recettes en grille, responsive mobile plus propre.
- Base de 80 recettes conservée.
- Client Open Food Facts conservé pour une future recherche de produits de marque / codes-barres.
- Structure Supabase conservée pour la prochaine étape : connexion utilisateur et sauvegarde cloud.

## Lancer en local

```powershell
npm.cmd install
npm.cmd run dev
```

Puis ouvrir :

```text
http://localhost:3000
```

## Réimporter Ciqual si besoin

Le fichier officiel est placé dans :

```text
data-sources/ciqual.xlsx
```

Pour régénérer la base :

```powershell
npm.cmd run import:ciqual
```

Cela recrée :

```text
data/ciqual-foods.generated.ts
```

## Déployer

Après test local :

```powershell
git add .
git commit -m "Add Ciqual database and premium UI"
git push
```

Vercel redéploiera automatiquement.

## V10 — quantités ajustables

Cette version ajoute un sélecteur de quantité dans le journal et le placard : boutons +/- 10 g, quantités rapides (25 g, 50 g, 100 g, 150 g, 200 g, 250 g, 300 g, 500 g) et aperçu macros recalculé selon la quantité choisie.

Les données Ciqual restent stockées pour 100 g de partie comestible, mais l'application convertit automatiquement les calories et macros selon la quantité saisie.

## V18 - Robustesse Supabase/Vercel

Cette version empêche le build Vercel de planter si les variables Supabase sont absentes ou mal saisies.
Pour activer la sauvegarde cloud, vérifier dans Vercel :

- `NEXT_PUBLIC_SUPABASE_URL` doit être une URL complète, par exemple `https://xxxx.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` doit contenir la publishable key Supabase, sans texte ajouté avant/après.

Ne jamais utiliser la clé `service_role` dans le front.


## V20
- Renommage de l’onglet Sauvegarde en Mon compte.
- Page compte clarifiée : cloud, auto-sauvegarde et sauvegarde locale.

## V21 - Open Food Facts intelligent

- Recherche produit de marque via Open Food Facts en direct.
- Recherche possible par nom ou code-barres.
- Carte produit avec image, marque, code-barres, portion et badge source.
- Les produits Open Food Facts ajoutés au journal/placard sont conservés dans la sauvegarde locale et cloud.

## CalSnap — Snap photo → calories (nouveau)

Première brique de **CalSnap** (le « Snapchat des calories », inspiré de Cal AI) : on prend
un repas en photo et l'IA estime les calories et les macros, puis on ajoute au journal.

- Bouton **« 📸 Snap mon repas »** sur le Dashboard et dans le Journal.
- Capture caméra ou import d'image → analyse par **Claude vision** via une route serveur
  sécurisée (`app/api/scan-photo`).
- Détection multi-aliments (une assiette = plusieurs items), portion et macros **éditables**
  avant validation.
- Les aliments scannés sont enregistrés comme aliments estimés et sauvegardés (local + cloud).

### Configuration requise

La reconnaissance photo a besoin d'**au moins une clé** (côté serveur, jamais `NEXT_PUBLIC_`).
Si les deux sont présentes, Gemini (gratuit) est prioritaire.

**Option gratuite (recommandée) — Google Gemini :**

- Crée une clé sur https://aistudio.google.com/app/apikey (gratuit, ~1500 req/jour).
- En local : `GEMINI_API_KEY=...` dans `.env.local`
- Sur Vercel : Settings → Environment Variables → `GEMINI_API_KEY`

**Option payante — Anthropic Claude :**

- `ANTHROPIC_API_KEY=...` (local) / Vercel → Environment Variables → `ANTHROPIC_API_KEY`

Puis installer la nouvelle dépendance et lancer :

```powershell
npm.cmd install
npm.cmd run dev
```

Sans la clé, le bouton Snap renvoie un message d'erreur explicite (le reste de l'app fonctionne).

Voir `CAHIER-DES-CHARGES-CALSNAP.md` (racine du dépôt) pour la feuille de route complète.

## V22 - Open Food Facts renforcé
- Recherche Open Food Facts améliorée avec correction des requêtes courtes/accentuées (`oré` -> `oreo`, `nutel` -> `nutella`, etc.).
- Tri prioritaire des produits avec image, marque, nutrition complète et produits France.
- Filtrage renforcé pour éviter les résultats absurdes quand la recherche est trop vague.
- Les produits sans image restent affichés avec une icône et une note de prudence.

## V23 - Fiabilité, mentions légales et programmes Lilian Cattani

- **Versions figées** : les dépendances ne sont plus en `latest`, et `package-lock.json` est versionné. Un même commit donne toujours le même build (Vercel utilise le fichier de verrouillage). Pour mettre à jour une dépendance : `npm install paquet@version`, tester, puis committer `package.json` et `package-lock.json` ensemble.
- **Mentions légales** : nouvelle page `/mentions-legales` (éditeur, hébergeur, sources des données, avertissement santé), liée depuis l'accueil et l'onglet « Mon compte ». Les coordonnées sont regroupées en haut de `app/mentions-legales/page.tsx`. La politique de confidentialité indique désormais le responsable du traitement.
- **Analyse photo protégée** : `/api/scan-photo` limite les appels à 10 par 10 minutes et 60 par jour et par connexion (`lib/rate-limit.ts`), pour éviter qu'un script vide le quota Gemini / Anthropic. Voir « Protection de l'analyse photo » ci-dessous.
- **Programmes Lilian Cattani** : dans le profil, le champ « Programme Lilian Cattani » (prise de masse, sèche, remise en forme, prépa combat) calcule les calories et les macros exactement comme le carnet de suivi Excel (Mifflin-St Jeor, maintien arrondi à 10 kcal, calories arrondies à 50 kcal, plancher 1 500 / 1 200 kcal, protéines et lipides en g/kg). L'objectif se règle tout seul, et le conseil de l'onglet Poids suit la zone de variation du programme (±150 kcal après deux semaines hors zone).
- **Coaching** : carte « Coaching avec Lilian Cattani » dans le profil et section sur la page d'accueil (contact WhatsApp). Le lien du site de coaching se renseigne dans `lib/coach.ts` (`siteUrl`).
- **Correctif** : le « maintien théorique » de l'onglet Poids ne reprend plus les calories fixées à la main.
- **Chargement plus léger** : les fenêtres (photo, code-barres, masse grasse, recettes…) sont chargées à la demande ; le lecteur de code-barres ne pèse plus sur l'ouverture de l'app.
- **Code** : les petits composants d'affichage sont sortis de `MacroTrackerApp.tsx` (`components/app-widgets.tsx`, `lib/micros.ts`).
- Routes d'images (`/api/icon`, `/api/feature-graphic`) passées du runtime Edge au runtime Node.js (recommandé par Next.js).

## V24 - Scanner, aliments et bilan pour le coach

Analyse photo
- Modèles retirés gérés automatiquement : Gemini essaie `GEMINI_MODEL`, puis
  gemini-3.6-flash, gemini-flash-latest, gemini-3.5-flash et gemini-2.5-flash (un modèle
  qui répond 404 est sauté ; le premier qui marche est retenu). Même chose côté Anthropic
  (`ANTHROPIC_MODEL`, claude-sonnet-5-5, claude-haiku-5-5).
- Nouveau mode « lecture d'étiquette » (`mode=label`) : renvoie les valeurs pour 100 g
  lues sur le tableau nutritionnel.

Scanner de code-barres
- Lecteur natif du téléphone quand il existe (BarcodeDetector), sinon ZXing limité aux
  codes alimentaires (EAN-13, EAN-8, UPC). Caméra HD, mise au point continue, lampe,
  vibration, clé de contrôle vérifiée (et deux lectures identiques avec ZXing).
- Produits déjà scannés ou créés reconnus tout de suite, même sans réseau.
- Correctif : un produit absent d'Open Food Facts (réponse 404) affichait « recherche
  indisponible » ; il affiche maintenant « introuvable » et propose de le créer
  (photo de l'étiquette ou saisie), avec son code-barres retenu.

Aliments
- « Créer un aliment » dans le journal (et « Mes aliments » pour modifier ou supprimer).
- 62 aliments ajoutés (`data/extra-foods.ts`) : plats maison et meal prep calculés avec la
  table Ciqual, McDonald's France (tableau officiel, édition 2014), nutrition sportive prête
  à consommer, plats à emporter et cocktails (estimations signalées comme telles).
- Recherche tolérante aux fautes de frappe (« yahourt », « spageti », « sardinnes »).
- Correctif : le TDEE réel, le récap hebdo et le nouveau bilan ignoraient les produits
  scannés et les aliments créés (ils n'étaient cherchés que dans la base fixe).

Coaching
- Onglet Progrès : « Bilan de la semaine pour ton coach » (repas, poids moyen, zone du
  programme, ressenti), à envoyer sur WhatsApp ou à partager.

## Sauvegarde cloud et comptes (Supabase)

L'app fonctionne sans compte (données dans le navigateur). Pour activer les comptes et la synchronisation entre appareils :

1. Crée un projet gratuit sur https://supabase.com (région Europe, par exemple Paris ou Francfort).
2. Dans **SQL Editor**, colle tout le contenu de `supabase/schema.sql` puis clique sur **Run**. Les tables sont protégées par des règles d'accès (chaque utilisateur ne voit que ses propres données).
3. Dans **Project Settings → API Keys** (ou **API**), récupère :
   - l'URL du projet (`https://xxxx.supabase.co`) ;
   - la clé publique (*publishable* / *anon*) ;
   - la clé secrète (*secret* / *service_role*).
4. Dans Vercel → **Settings → Environment Variables**, ajoute :
   - `NEXT_PUBLIC_SUPABASE_URL` = l'URL du projet ;
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = la clé publique ;
   - `SUPABASE_SERVICE_ROLE_KEY` = la clé secrète (**jamais** avec le préfixe `NEXT_PUBLIC_` : elle reste côté serveur et sert uniquement à supprimer un compte).
5. Dans Supabase → **Authentication → URL Configuration** :
   - **Site URL** : `https://tracker-calorique.vercel.app`
   - **Redirect URLs** : ajoute `https://tracker-calorique.vercel.app/**`
6. Redéploie sur Vercel, puis teste dans l'onglet « Mon compte » : créer un compte, confirmer l'e-mail, sauvegarder, puis charger depuis un autre appareil.

En local, mets les mêmes variables dans `.env.local` (ce fichier n'est jamais envoyé sur GitHub).

## Liaison avec openGym (suivi muscu)

openGym peut lire les totaux du jour de Macrolens (calories, protéines, glucides, lipides, objectifs, nombre de repas riches en protéines), jamais le détail des repas. Macrolens sert le format `opennutrition.summary.v1` attendu par openGym.

Pour l'activer (en plus de la sauvegarde cloud ci-dessus) :

1. Dans Supabase → **SQL Editor**, exécute de nouveau `supabase/schema.sql` (la partie V25 crée les tables `integration_tokens` et `integration_pair_codes`).
2. Vérifie que `SUPABASE_SERVICE_ROLE_KEY` est bien dans Vercel : les jetons passent uniquement par le serveur.
3. Pour la version web d'openGym, ajoute dans Vercel `INTEGRATION_ORIGINS` = l'adresse d'openGym (par exemple `https://gym.mondomaine.fr`, plusieurs adresses séparées par des virgules). Les applis téléphone d'openGym n'en ont pas besoin.
4. Le client va dans **Mon compte → Relier openGym**, crée un code (10 minutes, une seule fois) ou un jeton, et le saisit dans openGym : **Réglages → Intégrations → openNutrition**, avec l'adresse de Macrolens.

Routes : `POST /api/v1/integration/pair/redeem` (code → jeton `on_…`), `GET /api/v1/integration/summary?from=AAAA-MM-JJ&to=AAAA-MM-JJ` (jeton en `Authorization: Bearer`), et pour l'utilisateur connecté `POST /api/v1/integration/pair/code` et `GET|POST|DELETE /api/v1/integration/tokens`. Seules les empreintes des jetons et des codes sont gardées en base, et l'utilisateur peut couper chaque liaison.

## Protection de l'analyse photo

La limite intégrée (`lib/rate-limit.ts`) est gardée en mémoire par chaque instance du serveur : elle arrête les abus simples, mais deux instances Vercel ne partagent pas leur compteur. Pour une limite stricte :

1. Vercel → ton projet → **Firewall** → **Configure** → **New Rule**.
2. Condition : *Request Path* égal à `/api/scan-photo`.
3. Action : **Rate Limit**, par exemple 20 requêtes par 10 minutes, comptées par adresse IP, avec la réponse 429 par défaut (l'offre gratuite Hobby autorise une règle de ce type par projet).
4. Enregistre et publie la règle.

Pense aussi à fixer un plafond de dépenses chez Google AI Studio ou Anthropic.


## Coach Clinique (`/clinique`)

L'ancienne appli Coach Clinique (lejokerini.github.io/clinique) fait maintenant partie de Macrolens, à l'adresse `/clinique` (bouton « Clinique » dans les onglets) : séance circuit de 45 min, chrono 1 min / 30 s avec bips, 37 exercices sur 3 niveaux avec leur source, test SPPB et consignes de sécurité.

- Le contenu est dans `data/clinique.ts`, le calcul du SPPB dans `lib/sppb.ts` et le déroulé du chrono dans `lib/circuit.ts`.
- Rien n'est envoyé ni enregistré sur un patient. Seuls les réglages (onglet, matériel coché, tours, son) restent sur le téléphone.
- La page est gardée par le service worker dès l'installation : elle s'ouvre sans réseau après une première visite.

### Yoga et étirements (onglet Yoga du Coach Clinique)

21 postures douces en trois versions (chaise, debout avec appui, sol), 4 enchaînements guidés avec minuteur (son doux et vibration à chaque posture), règles adaptées à la psychiatrie et sources. Données : `data/clinique-yoga.ts`. Minuteur : `lib/yoga-flow.ts`, testé dans `lib/yoga-flow.test.ts`.

## Tests

```powershell
npm.cmd test
```

Lance les tests des fonctions de calcul (`lib/*.test.ts`) avec Node 22, sans dépendance en plus.

## Prep Semaine (`/prep`)

L'ancienne page Prep Semaine fait maintenant partie de Macrolens, à l'adresse `/prep` (bouton « Prep semaine » dans les onglets) : 51 recettes de meal prep sans four (plaque et airfryer), planning en deux sessions de cuisine (dimanche pour lundi à mercredi, mercredi soir pour jeudi à dimanche), alertes de conservation et liste de courses par rayon en paquets entiers.

- Chaque ingrédient est relié à un aliment de la base Macrolens (Ciqual en priorité) et converti en grammes : calories, protéines, glucides, lipides et fibres sont calculés comme partout dans l'appli. Les 51 recettes apparaissent aussi dans l'onglet Recettes (étiquette « prep semaine »), pour les ajouter au journal.
- Données : `data/prep-recipes.ts` (recettes et ingrédients tels qu'on les achète), `data/prep-shop.ts` (prix moyens Leclerc, conditionnements). Logique : `lib/prep-week.ts`, testée dans `lib/prep-week.test.ts`.
- Le plan, les préférences, les favoris et la liste cochée restent sur le téléphone.

## Musculation (`/muscu`)

Onglet « Muscu » : noter ses séances de musculation, écrit pour Macrolens (aucun code ni image repris d'une autre appli).

- 126 exercices avec muscles principaux et secondaires, matériel et 2 ou 3 consignes clés, plus les exercices qu'on crée soi-même (`data/exercises.ts`). 8 modèles de séance de départ (full body, haut/bas, push/pull/jambes, maison), plus 18 séances « Kettlebell, gilet et espalier ».
- Séance en cours : séries avec charge et répétitions (ou durée pour le gainage, lest pour les exercices au poids du corps), séries d'échauffement, charges de la dernière fois reprises automatiquement, minuteur de repos qui sonne et vibre, écran maintenu allumé.
- Historique : séances, records (1RM estimé avec la formule d'Epley, charge max, reps), séries par semaine et par muscle, sauvegarde JSON à télécharger ou importer.
- Logique : `lib/workout.ts`, testée dans `lib/workout.test.ts`. Les données restent sur le téléphone (clés `muscu-*`).
- Progression automatique (`lib/muscu-progress.ts`) : reps fixes, on ajoute le plus petit saut de charge quand toutes les séries sont réussies ; fourchette (ex. 8 à 12), on gagne des reps puis de la charge ; deux échecs de suite à la même charge, on redescend d'environ 10 %. L'objectif du jour s'affiche sur chaque exercice.
- Programmes (full body A/B, haut/bas, push pull jambes, maison) : l'appli propose la séance suivante.
- Programmes « Kettlebell, gilet et espalier » (kettlebell 8 kg, gilet 5 kg, espalier, tapis), un par objectif : calisthénie et boxe (deux niveaux, dont niveau national), prendre du muscle, sécher et cardio, force, mobilité. Chaque séance a son échauffement, une consigne par exercice et son retour au calme.
- Matériel à charge fixe : `GEAR` dans `data/exercises.ts` liste les charges possibles, et la progression passe de l'une à la suivante (sans charge, gilet 5 kg, kettlebell 8 kg, les deux 13 kg) au lieu d'ajouter des kilos. Arrivé au maximum, elle ajoute des reps.
- Chrono des séries en secondes (gainage, étirements, rounds de boxe) : 5 s pour se placer, les deux côtés à la suite si besoin, puis le repos et la série suivante partent tout seuls, avec un bip à chaque étape.
- Circuit (`circuit` sur un modèle) : après chaque série, l'appli mène à l'exercice suivant, avec le repos long en fin de tour.
- Cycle de 4 semaines (`Program.cycle`) pour le programme niveau national : base, volume, pic, récupération. Une semaine correspond à un tour des séances, et la semaine de récupération ne compte pas dans la progression des charges.
- Échauffement (`warmup`) : des lignes de texte, ou un exercice de la bibliothèque affiché avec ses images. Les 5 séances du niveau national commencent par une mobilité des ischios d'environ 6 min (`HAMSTRING_WARMUP`), pour les fermetures à l'espalier.
- Images des exercices à l'espalier et à la kettlebell : un mannequin dessiné en SVG à partir de poses (`lib/figure.ts`, `data/figures.ts`), sans image extérieure. Schémas des mains et des pieds (`lib/placement.ts`) et consignes de placement (`data/exercise-details.ts`) : prise, écartement, pieds, amplitude, tempo, erreurs. Pour ajouter un exercice à une séance de cette rubrique, il faut sa figure et son placement : `lib/figure.test.ts` le vérifie.
- Schéma du corps face et dos dessiné en SVG (`components/muscu/BodyMap.tsx`) : muscles principaux en rouge, secondaires en bleu, le reste en gris, avec le rôle de chaque muscle. Le même schéma montre les muscles travaillés dans la semaine.
- Sauvegarde en ligne : connecté à Macrolens, les séances vont dans le champ `muscu` de `app_states` et se fusionnent entre appareils (`lib/muscu-sync.ts` : union par id, suppressions gardées).

## Espace coach (`/coach`)

Un client partage ses données avec son coach grâce à un code :

1. Le client ouvre **Coach › Mon coach** et crée un code (valable 24 h, à usage unique).
2. Le coach ouvre **Coach › Mes clients** et saisit ce code.
3. Le coach voit alors les séances, le volume par muscle (schéma du corps), la nutrition des
   14 derniers jours, et peut envoyer des séances qui apparaissent dans l'onglet Muscu du client
   (« Envoyé par … »). Chacun peut arrêter le partage à tout moment.

Mise en place, une seule fois : Supabase › SQL Editor › coller `supabase/coach.sql` › Run.
Les routes `/api/v1/coach/*` utilisent `SUPABASE_SERVICE_ROLE_KEY` (déjà requise pour la
liaison openGym). Seul le hash des codes est enregistré ; les tables n'ont aucune règle d'accès
public, elles ne sont lues que par le serveur.
