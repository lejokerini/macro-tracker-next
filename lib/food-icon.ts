// Pictogramme d'un aliment, choisi d'après son nom.
// Dans un nom français, le mot qui compte vient en premier (« Tarte au citron », « Jus de pomme ») :
// la règle qui s'applique le plus tôt gagne, et à égalité, l'expression la plus longue
// (« pomme de terre » avant « pomme »). Chaque pictogramme a son image dans public/food.
import type { Food } from "./types";

const RULES: [icon: string, words: string][] = [
  // Compléments
  ["🥤", "whey|proteines? (?:de|en|vegetale|whey)|isolate?s?|caseine|(?:mass )?gainer|collagene|shaker"],
  ["⚡", "creatine|pre ?-?workout|booster|bcaa|eaa|citrulline|beta-alanine|cafeine"],
  ["💊", "multivitamines?|vitamines?|magnesium|omega|complement|zinc|melatonine"],

  // Œufs et crèmerie
  ["🥚", "(?:blancs?|jaunes?) d'oeufs?|oeufs?"],
  ["🍳", "omelette|oeufs? (?:au plat|brouilles?|poches?|sur le plat)|tortilla (?:espagnole|de patatas|aux pommes)"],
  ["🥛", "laits?|yaourts?|yogh?ourts?|skyr|fromages? (?:blancs?|frais)|petits?[- ]suisses?|faisselle|kefir|cremes?|lassi|boissons? (?:au|a l'|a la|aux)? ?(?:soja|avoine|amandes?|riz|coco|epeautre|lait)|boissons? (?:vegetales?|lactees?)|specialites? (?:au soja|laitieres?)|desserts? (?:au soja|vegetal|lactes?)|(?:semi-)?epaisse|brasses?|\\w*fidus"],
  ["🍼", "(?:lait|cereales|boisson|poudre) (?:infantile|de croissance|pour nourrissons?|1er age|2e age)|petits? pots?|preparation pour nourrissons?|blediner|aliment infantile"],
  ["🧀", "fromages?|comte|emmental|camembert|brie|chevre|burrata|parmesan|parmigiano|grana|cheddar|feta|raclette|gruyere|gouda|edam|roquefort|cantal|tomme|reblochon|munster|coulommiers|mimolette|morbier|saint-(?:nectaire|marcellin|paulin|moret|felicien)|bleu (?:de|d')|buches? de (?:chevre|brebis)|brebis|carre de l'est|vacherin|mont d'or|fontina|asiago|tomes?|maasdam|mozz?arella|mozza|sainte-maure|philadelphia|cottage cheese|primeur|gorgonzola|ricotta|mascarpone|beaufort|abondance|maroilles|livarot|pont-l'eveque|halloumi|brocciu|cancoillotte|babybel|rapes?\\b|boursin|carre frais|chaource|epoisses|langres|laguiole|salers|fourme|neufchatel|ossau|pecorino|provolone|manchego"],
  ["🧈", "beurre|margarine|matiere grasse|saindoux|ghee|graisse|st hubert|primevere"],

  // Viandes
  ["🍗", "poulets?|poules?|coquelet|dindes?|dindonneau|volailles?|cailles?|pintades?|chapon|nuggets?|tenders?|cordons?[- ]bleus?|faisan|perdrix|pigeon|oie|grenouilles?|autruche"],
  ["🦆", "canards?|magrets?|canette"],
  ["🥩", "boeufs?|steaks?|corned-beef|palette|bavette|entrecotes?|biftecks?|bifteck|onglet|faux-filet|rumsteck|rosbif|veaux?|porcs?|viandes?|cheval|noix de (?:veau|boeuf|porc|jambon)|carpaccio|tartare|bison|filet mignon|araignee|paleron|gite|macreuse|merlan de boeuf"],
  ["🍖", "agneaux?|moutons?|gigots?|cotes? (?:de porc|d'agneau|de veau|de boeuf)|cotelettes?|travers|jarret|lapins?|lievre|sanglier|chevreuil|cerf|gibier|chevreau|foies?|rognons?|tripes?|gesiers?|ris de|langue de|cervelle|coeur de (?:boeuf|veau|porc|poulet|dinde|agneau)|abats?|terrines?|rillettes?|andouillettes?|andouille|boudins?|tete de|pieds? de|museau|confit de|galantine|souris d'agneau"],
  ["🥓", "jambons?|jambonneaux?|lard|bacon|lardons?|poitrine|allumettes? (?:fumees?|nature|de)|saucissons?|chorizo|salami|coppa|pancetta|mortadelle|bresaola|viande des grisons|rosette|speck|charcuterie|prosciutto|cervelas|chipolatas? seche"],
  ["🌭", "saucisses?|merguez|chipolatas?|knacks?|hot[- ]?dogs?|chair a saucisse|figatelli|diots?"],

  // Mer
  ["🐟", "poissons?|saumons?|thons?|cabillauds?|morue|colins?|merlus?|truites?|maquereaux?|sardines?|harengs?|soles?|lieus?|dorades?|daurades?|anchois|bar\\b|lotte|raie|rouget|merlan|eglefin|haddock|espadon|turbot|limande|carrelet|flet\\b|fletan|brochet|carpe|perche|sandre|anguille|mulet|tilapia|panga|congre|grondin|hoki|sebaste|requin|roussette|silure|tacaud|vivaneau|rascasses?|lingue|julienne ou lingue|mahi-mahi|loups?|eperlans?|cardine|bogue|bonites?|dente|saint-pierre|corb|capelan|saupe|chinchards?|grenadier|sabre|carangue|coulirou|orphie|lompe|breme|omble|sprats?|coregone|merou|empereur|esturgeon|pilchards?|rillettes (?:de|aux?) (?:poissons?|thon|saumon|sardine|maquereau)|tarama|caviar|oeufs? de (?:lompe|saumon|truite|cabillaud|poisson)"],
  ["🍥", "surimi|batonnets? (?:de surimi|saveur crabe)"],
  ["🦐", "crevettes?|gambas|fruits de mer"],
  ["🦀", "crabes?|tourteaux?|araignees? de mer|miettes de crabe"],
  ["🦞", "homards?|langoustes?|langoustines?|ecrevisses?"],
  ["🦑", "calamars?|calmars?|encornets?|seiches?"],
  ["🐙", "poulpes?|pieuvre"],
  ["🦪", "huitres?|moules?|(?:noix de |coquilles? )?saint-jacques|coquillages?|palourdes?|coques?|bulots?|bigorneaux?|couteaux?|praires?|petoncles?|ormeau|clams?|noix de petoncles?"],
  ["🐌", "escargots?"],
  ["🍣", "sushis?|makis?|sashimis?|california|chirashi|poke"],

  // Plats
  ["🍕", "pizzas?|pates? a pizza|calzone|flammekueche|tarte flambee"],
  ["🍔", "burgers?|hamburgers?|cheeseburgers?|big mac|whopper|pains? (?:pour |a )?(?:hamburgers?|burgers?)"],
  ["🥪", "sandwichs?|sandwiches|paninis?|croque[- ]?(?:monsieur|madame)|clubs?\\b|bagnat|toasts?"],
  ["🥙", "kebabs?|doner|gyros|pita garnie"],
  ["🌮", "tacos"],
  ["🌯", "burritos?|fajitas?|wraps?|durum|enchiladas?|quesadillas?"],
  ["🧆", "falafels?|boulettes?|keftas?|accras?|croquettes?"],
  ["🥟", "nems?|samoussas?|samossas?|raviolis?|ravioles?|gyozas?|rouleaux? (?:de printemps|imperial)|dim sum|bouchees? (?:vapeur|a la)|bricks?|empanadas?|quenelles?|tortellinis?|cappelletti|won ?tons?|beignets? (?:de crevettes?|de calamars?|de legumes?)"],
  ["🍝", "pates|spaghettis?|penne|tagliatelles?|lasagnes?|macaronis?|coquillettes?|farfalles?|fusillis?|torsades?|torti|linguines?|vermicelles?|cannellonis?|rigatonis?|carbonara|bolognaise|crozets?|fettuccini|coudes?|gansettes|cheveux d'ange|conchiglie|orecchiette"],
  ["🍜", "nouilles?|ramen|pho|bo bun|pad thai|soba|udon"],
  ["🍛", "currys?|tikka|korma|colombo|massala|masala|dahls?|butter chicken"],
  ["🌶️", "chili|chilis|piments?|harissa|tabasco|sauce piquante|sriracha|jalapenos?"],
  ["🍚", "riz|risotto"],
  ["🍘", "galettes? (?:de |d'|au |aux )?(?:riz|mais|epeautre|sarrasin souffle|lentilles)|tortillas? chips?|crackers?"],
  ["🥘", "paellas?|piperade|tajines?|tagines?|ratatouilles?|gratins?|hachis|moussakas?|tartiflettes?|couscous (?:royal|au|a la|de|garni)|poelees?|ragouts?|bourguignon|blanquettes?|cassoulets?|choucroute garnie|parmentier|plats?|sautes?|wok|endives? au jambon|petit sale|potee|fondue|aligot|osso|navarin|coq au vin|poule au pot|axoa|galette de legumes"],
  ["🍲", "soupes?|moulines?|veloutes?|potages?|bouillons?|gaspacho|gazpacho|minestrone|pot[- ]au[- ]feu|bisque|consomme|bouillabaisse|court-bouillon"],
  ["🥗", "salades? (?:composees?|de|d'|nicoise|cesar|piemontaise|grecque|au|aux|a la|coleslaw)|taboules?|coleslaw|macedoine|crudites?|melange de legumes|legumes?|piemontaise|remoulade|(?:jardiniere|printaniere|julienne|brunoise)(?: de legumes)?"],

  // Féculents
  ["🍟", "frites?|potatoes|pommes? (?:frites?|dauphines?|noisettes?|duchesses?|rissolees?)"],
  ["🥔", "pommes? de terre|patates?|chips|purees? (?:mousseline|en flocons|de pommes? de terre)|gnocchis?|rostis?"],
  ["🍠", "patates? douces?|fruit a pain|kamanioc|crosnes?|igname|manioc|taro|dachine|topinambours?"],
  ["🍞", "pains?|muffins? anglais|panko|krisprolls|toasts? (?:grilles?|briochee?)|mie|brioches?|briochettes?|biscottes?|tartines?|cracottes?|craquottes?|craquantes?|chapelure|croutons?|gressins?|tranches? de pain|gaches?|pave de seigle|pain perdu"],
  ["🥖", "baguettes?|ficelle|flute"],
  ["🫓", "tortillas?|pitas?|naans?|galettes?|blinis?|fougasse|focaccia|chapati|pain (?:pita|libanais|azyme|naan)|matefaim|socca"],
  ["🥯", "bagels?"],
  ["🥨", "bretzels?|biscuits? (?:aperitifs?|sales?)|aperitifs? (?:sales?|souffles?)|snacks?|souffles? (?:au mais|aperitifs?)|curly|sticks?|tuc"],
  ["🥣", "cereales?|avoine|mueslis?|granola|flocons?|son (?:de|d')|porridge|petales?|corn ?flakes|boulgour|semoule|quinoa|couscous|epeautre|sarrasin|millet|orge|polenta|tapioca|ble\\b|germe de ble|houmous|hummus|caviar d'aubergines?|tzatziki|cruesly|chocapic|country crisp"],
  ["🌾", "farines?|amidon|maizena|fecule|preparation pour pain|seigle|levain|mil|sorgho|amarante|fonio|teff"],
  ["🌱", "tofu|tempeh|seitan|graines?|pousses?|chia|lin\\b|sesame|(?:steak|galette|hache|escalope|nuggets?|saucisse|boulettes?|emince)s? (?:de |au |aux )?(?:vegetale?s?|vegetaux|soja|vegetariens?|vegetariennes?|vegans?)|proteines? de soja|soja|luzerne"],

  // Fruits
  ["🍎", "pommes?|compotes? de pommes?"],
  ["🍏", "pommes? (?:granny|verte)|granny"],
  ["🍐", "poires?|coings?|nashi"],
  ["🍌", "bananes?|ti nain|plantain"],
  ["🍊", "oranges?|clementines?|mandarines?|pamplemousses?|pomelos?|kumquats?|agrumes?|tangerine|chadeque"],
  ["🍋", "citrons?|limes?\\b|yuzu|combava|bergamote|cedrat"],
  ["🥝", "kiwis?"],
  ["🍓", "fraises?|arbouses?"],
  ["🫐", "myrtilles?|mures?|cassis|framboises?|groseilles?|baies?|fruits rouges|airelles?|canneberges?|cranberry|cranberries|prunes?|pruneaux?|quetsches?|sureau|acai|goji"],
  ["🍇", "raisins?|figues?"],
  ["🍉", "pasteques?"],
  ["🍈", "melons?|goyaves?|corossol|papayes?|caramboles?|fruit de la passion|maracudja|feijoa|anones?|durian|dourian|nefles?|physalis"],
  ["🍍", "ananas"],
  ["🥭", "mangues?|mango|kakis?|fruit du jacquier"],
  ["🍒", "cerises?|ceriser|griottes?|bigarreaux?|acerola|litchis?|ramboutans?|longan|grenades?"],
  ["🍑", "peches?|abricots?|nectarines?|brugnons?|mirabelles?|reines?-claudes?"],
  ["🥥", "(?:noix de |lait de |creme de |eau de |huile de )?coco\\b"],
  ["🌴", "dattes?|coeurs? de palmiers?|huile de palme"],
  ["🥑", "avocats?|guacamole"],
  ["🍎", "fruits?|compotes?|salades? de fruits"],

  // Légumes
  ["🍅", "tomates?|ketchup|(?:sauce|coulis|puree|concentre|double concentre|pulpe)s? (?:de |a la |aux? )?tomates?|passata|sauce (?:bolognaise|napolitaine|provencale|basilic|pizza)"],
  ["🥕", "carottes?|panais"],
  ["🌽", "mais\\b|pop ?corn sucre"],
  ["🍄", "champignons?|cepes?|girolles?|morilles?|pleurotes?|shiitakes?|truffes? noires?|bolets?|chanterelles?|trompettes?"],
  ["🥬", "salades?(?: vertes?)?|laitues?|epinards?|choux?|roquette|mache|endives?|chicoree(?: frisee)?|blettes?|bettes?|cresson|poireaux?|celeris?|fenouil|oseille|pissenlit|batavia|frisee|scarole|romaine|asperges?|artichauts?|cardons?|rhubarbe|navets?|radis|betteraves?|rutabaga|choucroute|kale|pak choi|salsifis|bambou|jeunes pousses|mesclun|pourpier|salicorne|moringa|tetragone|massissi"],
  ["🥦", "brocolis?|choux?[- ]fleurs?|romanesco"],
  ["🥒", "concombres?|courgettes?|cornichons?|christophines?|chayotes?"],
  ["🍆", "aubergines?"],
  ["🫑", "poivrons?|gombos?"],
  ["🧅", "oignons?|echalotes?|ciboules?"],
  ["🧄", "ail\\b|aillade"],
  ["🫚", "gingembre|curcuma|raifort|wasabi"],
  ["🫛", "petits? pois|haricots? (?:verts?|beurre|plats?|mange-tout)|pois (?:gourmands?|mange-tout)|edamames?|flageolets? verts?"],
  ["🫘", "lentilles?|pois(?: chiches?| casses?| d'angole)?|haricots?|feves?|flageolets?|legumineuses?|legumes secs|lupins?|mogettes?"],
  ["🫒", "olives?|huiles? d'olives?|tapenade|capres?"],
  ["🌿", "basilic|persil|menthe|coriandre|thym|romarin|ciboulette|aneth|estragon|sauge|laurier|origan|cerfeuil|herbes?|algues?|spiruline|chlorelle|nori|wakame|kombu|vanille|fines herbes|agar|marjolaine|sarriette|citronnelle|aloe|criste marine|dulse|maerl|gracilaire|fucus|ascophylle|goemon"],
  ["🎃", "potirons?|courges?|citrouilles?|potimarrons?|butternut|giraumon|patissons?"],

  // Oléagineux
  ["🥜", "cacahuetes?|arachides?|(?:beurre|puree|pate) de cacahuetes?|peanuts?"],
  ["🌰", "noix|amandes?|noisettes?|cajou|pistaches?|pecan|pignons?|macadamia|chataignes?|marrons?|fruits a coque|cerneaux|purees? d'amandes?|pate d'amandes?|melange de (?:noix|fruits secs)|oleagineux|mix ap\\w*"],
  ["🌻", "graines? de tournesol|huiles? de tournesol|tournesol"],

  // Sucré
  ["🍫", "chocolats?|cacaos?|pates? a tartiner|barres? (?:chocolatees?|de chocolat|cereales?|cerealieres?|de cereales)|nutella|nocciolata|kinder|ganache|poudres? (?:cacaotee?|chocolatee?|maltee?)|rochers?|gianduja|bueno|toffifee|noir (?:extra|intense|equitable|\\d+%?)"],
  ["🍮", "flans?|cremes? (?:desserts?|brulees?|caramel|catalane|anglaise|aux oeufs)|mousses? (?:au|aux)|ile flottante|oeufs? a la neige|panna cotta|lieg\\w*ois|entremets?|desserts?|riz au lait|semoule au lait|gateau de (?:riz|semoule)|caramel|tiramisu|clafoutis"],
  ["🍨", "glaces?|sorbets?|cremes? glacees?|vacherin glace|profiteroles?|yaourts? glaces?"],
  ["🍦", "cones? glaces?|cornets?|batonnets? glaces?|esquimaux?|glaces? (?:batonnet|en cone|cone|ou creme glacee, cone)|sundae"],
  ["🍪", "biscuits?|cookies?|sables?|palets? bretons?|gouters?|palmiers?|prince|galettes? (?:bretonnes?|st michel|pur beurre)|petits?[- ]beurres?|macarons?|speculoos|boudoirs?|gaufrettes?|oreo|figolu|tuiles? aux|langues? de chat|cigarettes? russes?|spritz?s?|meringues?|pains? d'epices?"],
  ["🧁", "muffins?|cupcakes?|madeleines?|financiers?|quatre-quarts?|marbres?|moelleux|cann?eles?"],
  ["🍰", "gateaux?|napolitains?|cakes?|patisseries?|fraisier|foret noire|opera|cheesecakes?|brownies?|genoises?|biscuit roule|baba|charlotte|mille-?feuilles?|bavarois|savarin|paris-brest|saint-honore|buches?"],
  ["🥧", "tartes?|tartelettes?|quiches?|tourtes?|pates? (?:feuilletees?|brisees?|sablees?|a tarte|phyll?o|filo)|pissaladiere|tielle|feuillete[se]?|feuilles? de (?:filo|brick)|vol-au-vent|friands?|crumble|chaussons? sale|galette des rois|bouchees? a la reine|pithiviers|pastilla"],
  ["🥐", "croissants?|pains? (?:au chocolat|aux raisins|chocolat)|chaussons?|viennoiseries?|eclairs?|choux? a la creme|chouquettes?|oranais|kouign amann"],
  ["🥞", "crepes?|pancakes?"],
  ["🧇", "gaufres?"],
  ["🍩", "donuts?|beignets?|churros|chichis?|doughnuts?"],
  ["🍬", "bonbons?|pralines?|confiseries?|nougats?|dragees?|chewing[- ]gums?|guimauves?|reglisse|marshmallows?|pastilles?|loukoums?|pates? de fruits?|berlingots?|calissons?"],
  ["🍿", "pop[- ]?corn"],
  ["🍯", "miels?|sirops? d'agave|gelee royale|pollen|nectar d'agave|melasse"],
  ["🍁", "sirops? d'erable"],
  ["🫙", "confitures?|marmelades?|gelees?|sauces?|mayonnaise|moutardes?|vinaigrettes?|pesto|vinaigres?|huiles?|aioli|bechamel|chutney|condiments?|bocal|nuoc|fond de|roux|sirops?|miso|aromes?"],
  ["🥄", "sucres?|cassonade|edulcorants?|stevia|levures?|bicarbonate|fructose|aspartame|gelatine|additif"],
  ["🧂", "sel\\b|sels\\b|poivres?|epices?|cumin|paprika|cannelle|muscade|noix de muscade|safran|curry en poudre|clous? de girofle|aromates?|ras el hanout|assaisonnement|cardamome|anis|fenugrec"],

  // Boissons
  ["💧", "eaux?|electrolytes?"],
  ["☕", "cafes?|expressos?|espressos?|cappuccinos?|latte|decafeine|chicoree (?:cafe|et cafe|soluble|en poudre)|chocolat chaud"],
  ["🍵", "thes?\\b|infusions?|tisanes?|matcha|rooibos|camomille|verveine"],
  ["🧃", "jus\\b|purs? jus|smoothies?|nectars?|cocktail de fruits|citronnade|multifruits|boissons? aux fruits"],
  ["🥤", "sodas?|colas?|coca|limonades?|orangeade|tonic|ice tea|the glace|boissons?|milk-?shakes?|red bull|monster|pepsi|fanta|sprite|orangina|oasis|kombucha|substituts? de repas"],
  ["🍺", "bieres?|cidres?|panache|poire (?:petillant)"],
  ["🍷", "vins?|marsala|roses?|porto|sangria|muscat|banyuls|kir\\b|pineau"],
  ["🥂", "champagnes?|cremants?|prosecco|mousseux|vins? (?:mousseux|petillant)"],
  ["🍶", "sakes?"],
  ["🥃", "whisky|alcool pur|rhum|cognac|armagnac|calvados|eaux? de vie|vodka|gin\\b|tequila|liqueurs?|pastis|ouzo|marc\\b"],
  ["🍹", "cocktails?|punch|mojito|pina colada|aperitifs?|ti-punch|spritz"],
];

// Mots trop vagues pour décider seuls (« Escalope de dinde », « Barre aux amandes ») :
// consultés seulement si aucune règle ne s'applique.
const VAGUE: [icon: string, words: string][] = [
  ["🥩", "escalopes?|haches?|roti|brochettes?|emincee?s?|paves?|supremes?"],
  ["🍫", "barres?|tablettes?|chocolatee?s?"],
  ["🍮", "mousses?"],
  ["🍪", "croustillants?|craquants?|croquants?"],
  ["🥨", "tuiles?"],
  ["🥄", "poudres?"],
  ["🫙", "concentres?"],
];

const compile = (rules: [string, string][]) => rules.map(([icon, words]) => ({ icon, re: new RegExp(`(?<![a-z0-9])(?:${words})(?:(?<=')|(?![a-z0-9]))`, "g") }));
const PASSES = [compile(RULES), compile(VAGUE)];

const AISLES: [RegExp, string][] = [
  [/complement/, "💊"], [/infantile/, "🍼"], [/boisson|\beaux\b/, "🥤"], [/legume|crudite/, "🥗"], [/fruit/, "🍎"],
  [/fromage/, "🧀"], [/laitier|cremerie/, "🥛"], [/poisson/, "🐟"], [/viande|proteine|oeuf/, "🥩"], [/cereal|pain/, "🍞"],
  [/glace/, "🍨"], [/sucre|plaisir/, "🍬"], [/grasse|condiment|culinaire|epicerie/, "🫙"], [/plats?/, "🥘"],
];

// « pâté » deviendrait « pate » (la pâte) une fois sans accents.
const plain = (s: string) => s.toLowerCase().replace(/pâtés?(?![a-zà-ÿ])/g, "terrine").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’`]/g, "'");

export const DEFAULT_ICON = "🍴";

export function iconForName(name: string, category = ""): string {
  // « goût oignon », « sans sucres » : ce que le produit évoque ou évite, pas ce qu'il est.
  const text = plain(name).replace(/\b(?:(?:gout|saveur|parfum)s? [^,(]*|sans [a-z']+)/g, " ");
  for (const patterns of PASSES) {
    let best = { icon: "", at: Infinity, length: 0 };
    for (const { icon, re } of patterns) {
      re.lastIndex = 0;
      const m = re.exec(text);
      if (m && (m.index < best.at || (m.index === best.at && m[0].length > best.length))) best = { icon, at: m.index, length: m[0].length };
    }
    if (best.icon) return best.icon;
  }
  const aisle = plain(category);
  return AISLES.find(([re]) => re.test(aisle))?.[1] ?? DEFAULT_ICON;
}

const cache = new WeakMap<Food, string>();
export function foodIcon(food?: Food): string {
  if (!food) return DEFAULT_ICON;
  // 🏷️ était l'icône passe-partout des produits scannés et des aliments créés à la main.
  if (food.icon && food.icon !== "🏷️") return food.icon;
  let icon = cache.get(food);
  if (!icon) cache.set(food, icon = iconForName(food.name, food.category));
  return icon;
}

// « 🌶️ » devient /food/1f336-fe0f.webp.
export function foodImage(icon: string): string {
  return `/food/${[...icon].map(c => c.codePointAt(0)!.toString(16)).join("-")}.webp`;
}
