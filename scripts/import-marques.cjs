/*
  Produits de marque les plus scannés en France -> data/marques.generated.ts
  Usage : npm run import:marques -- chemin/vers/en.openfoodfacts.org.products.csv.gz

  Source : export quotidien d'Open Food Facts (licence ODbL), séparé par des tabulations :
  https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz

  Les marques E.Leclerc (Marque Repère, Eco+, Bio Village…) sont prises largement, les autres seulement
  si elles sont très scannées. Un produit sans photo, incomplet, ou dont les calories ne collent pas
  avec ses macros est écarté.
*/
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const readline = require('readline');

const inputPath = process.argv[2];
const outputPath = path.join(process.cwd(), 'data', 'marques.generated.ts');
if (!inputPath || !fs.existsSync(inputPath)) {
  console.error('Indique le chemin de l\'export Open Food Facts (.csv ou .csv.gz).');
  process.exit(1);
}

const MIN_SCANS = { leclerc: 8, eco: 3, autres: 300 };
const LECLERC = /marque repere|bio village|leclerc|scamark|delisse|notre jardin|les croises|epi d'or|peche ocean|grainea|turini|tokapi|ferial|volandrie|comptoir du grain/;
// Très scannés, mais surtout vendus hors de France.
const ELSEWHERE = /jaouda|jebli|cappy|berger|arte lactico|sportyfeel|goldium|cioccolato|alternative natur/;
const ECO = /\beco ?\+/;
const SUB_BRANDS = ['Bio Village', 'Délisse', 'Notre Jardin', 'Les Croisés', "Épi d'Or", 'Pêche Océan', 'Grainéa', 'Turini', 'Tokapi', 'Férial', 'Volandrie', 'Comptoir du Grain', 'Rustica', "P'tit Déli", 'Côté Table', 'Tablier Blanc', 'Tradilège', 'Jafaden', 'Douceur du Verger', 'Ronde des Mers', 'Saint-Azay', 'Pom\'Lisse', 'Tables du Monde', 'Equador', 'Nat&Vie', 'Végé', 'Menu Fraîcheur', 'Régal Soupe', 'Frucci', 'Plantation'];

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’`]/g, "'").trim();
const number = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
const round = (v, d = 1) => Number((v ?? 0).toFixed(d));

// Rayons déjà utilisés par la base interne (voir AISLES dans lib/brand-foods.ts), du plus précis au plus large.
const AISLES = [
  [6, /dietary-supplements|bodybuilding|protein-powders/],
  [5, /ice-cream|frozen-dessert|sorbet|pizza|sandwich|quiche|biscuit|cakes|chocolate|candies|confectioner|sweet-snacks|crisps|appetizers|salty-snacks|desserts-glaces|pastries|viennoiser|sodas|alcoholic|beers|wines/],
  [3, /dairies|dairy|yogurt|cheese|milks|creams|butters-|plant-based-milk|fromages|skyr/],
  [2, /meats|fish|seafood|eggs|hams|poultr|sausage|surimi|tofu|meat-analogues|charcuter/],
  [0, /breads|breakfast-cereals|cereals|pastas|rices|flours|biscottes|rusks|mueslis|noodles|semolina/],
  [1, /vegetables|fruits|legumes|juices|compotes|potatoes|nuts|mushrooms/],
  [5, /meals|prepared-dish/],
  [4, /./],
];
const ALLERGENS = { gluten: 'gluten', milk: 'lait', eggs: 'oeufs', soybeans: 'soja', nuts: 'fruits_a_coque', peanuts: 'arachide', fish: 'poisson', crustaceans: 'crustaces', molluscs: 'mollusques', 'sesame-seeds': 'sesame', mustard: 'moutarde', celery: 'celeri' };

function cleanName(raw, brands) {
  let s = String(raw).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  for (const b of [...brands, 'Marque Repère', 'Marque Repere', 'E.Leclerc', 'Eco+', 'Eco +', 'ECO+', 'Bio Village']) {
    const i = norm(s).indexOf(norm(b));
    if (b.length > 2 && i >= 0 && norm(s).length === s.length && s.length - b.length > 5) s = (s.slice(0, i) + ' ' + s.slice(i + b.length));
  }
  s = s
    .replace(/\b\d+\s?[x×]\s?\d+(?:[.,]\d+)?\s?(?:g|gr|cl|ml|l|kg)(?![\p{L}\d])/giu, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s?(?:g|gr|cl|ml|l|kg)(?![\p{L}\d])\.?/giu, ' ')
    .replace(/\s+[x×]\s?\d+\b/gi, ' ')
    .replace(/\(\s*\)/g, ' ').replace(/\s+([,.)])/g, '$1').replace(/\s+/g, ' ')
    .replace(/^[\s\-–,.:*•]+|[\s\-–,:*•]+$/g, '').trim();
  if (s === s.toUpperCase()) s = s.toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function packageSize(text) {
  const m = norm(text).replace(',', '.').match(/(?:(\d+)\s*[x*]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  if (!m) return 0;
  return Math.round((Number(m[1]) || 1) * Number(m[2]) * { kg: 1000, l: 1000, cl: 10, g: 1, ml: 1 }[m[3]]);
}

function toRow(get) {
  const code = get('code');
  const scans = number(get('unique_scans_n')) ?? 0;
  const brandText = norm(get('brands'));
  const eco = ECO.test(brandText);
  const leclerc = eco || LECLERC.test(brandText);
  if (scans < (eco ? MIN_SCANS.eco : leclerc ? MIN_SCANS.leclerc : MIN_SCANS.autres)) return null;
  if (!/^(\d{8}|\d{12,14})$/.test(code) || !/en:france/.test(get('countries_tags'))) return null;

  const [kcal, protein, carbs, fat] = ['energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g'].map(c => number(get(c)));
  if ([kcal, protein, carbs, fat].some(v => v === null || v < 0) || kcal > 905 || protein + carbs + fat > 101) return null;
  const fiber = number(get('fiber_100g')) ?? 0;
  if (Math.abs(4 * protein + 4 * carbs + 9 * fat + 2 * fiber - kcal) > Math.max(12, 0.12 * kcal)) return null;

  const image = (get('image_small_url').match(/\/images\/products\/(.+)\.200\.jpg$/) || [])[1];
  if (!image) return null;
  const cats = get('categories_tags');
  if (/en:(waters|spring-waters|baby-|infant|pet-food)/.test(cats)) return null;

  const brands = get('brands').split(',').map(b => b.trim()).filter(Boolean);
  const name = cleanName(get('product_name'), brands);
  if (!/\p{L}{3}/u.test(name) || /dentifrice|shampo|pour (?:chien|chat)/i.test(name) || name.length > 80 || /[^\u0000-\u024f\u2010-\u203a€™°]/.test(name)) return null;
  const brand = eco ? 'Eco+' : leclerc
    ? SUB_BRANDS.find(b => brandText.includes(norm(b))) || 'Marque Repère'
    : (brands.find(b => b.length > 1) || '').slice(0, 30);
  if (!brand || norm(name) === norm(brand) || ELSEWHERE.test(`${norm(name)} ${brandText}`)) return null;

  const pack = packageSize(get('quantity'));
  const serving = number(get('serving_quantity')) ?? 0;
  const liquid = /en:(beverages|milks|juices|plant-based-milk|fruit-juices|vegetable-oils|olive-oils|syrups)/.test(cats) && !/powder|instant|coffees|teas|yogurt|cheese|cream/.test(cats) || /\b(\d+(?:[.,]\d+)?)\s?(cl|ml|l)\b/i.test(get('quantity')) && !/sauce|cream|ice|dessert|crème/.test(cats);
  const allergens = [...new Set((get('allergens') || '').split(',').map(a => ALLERGENS[a.replace(/^.*:/, '').trim()]).filter(Boolean))];
  const grade = get('nutriscore_grade');
  return { leclerc, scans, key: `${norm(name)}|${norm(brand)}`, row: [
    code, name, leclerc && brand !== 'Marque Repère' && brand !== 'Eco+' ? `${brand} (Marque Repère)` : brand,
    AISLES.find(([, re]) => re.test(cats))?.[0] ?? 4,
    Math.round(kcal), round(protein), round(carbs), round(fat), round(fiber), round(number(get('sugars_100g'))), round(number(get('salt_100g')), 2),
    liquid ? 1 : 0, serving >= 3 && serving <= 500 && (!pack || serving < pack) ? round(serving) : 0, pack,
    /^[a-e]$/.test(grade) ? grade : '', number(get('nova_group')) ?? 0, allergens.join(','), image,
  ] };
}

async function main() {
  const file = fs.createReadStream(inputPath);
  const lines = readline.createInterface({ input: inputPath.endsWith('.gz') ? file.pipe(zlib.createGunzip()) : file, crlfDelay: Infinity });
  let index;
  const kept = new Map();
  for await (const line of lines) {
    const cells = line.split('\t');
    if (!index) { index = Object.fromEntries(cells.map((c, i) => [c, i])); continue; }
    const item = toRow(col => cells[index[col]] ?? '');
    if (item && (kept.get(item.key)?.scans ?? -1) < item.scans) kept.set(item.key, item);
  }
  const items = [...kept.values()].sort((a, b) => b.scans - a.scans);
  fs.writeFileSync(outputPath, `// Généré par scripts/import-marques.cjs depuis Open Food Facts (licence ODbL). Valeurs pour 100 g ou 100 ml.
// code-barres, nom, marque, rayon, kcal, protéines, glucides, lipides, fibres, sucres, sel, liquide, portion (g),
// contenance, Nutri-Score, NOVA, allergènes, photo
export type BrandRow = [string, string, string, number, number, number, number, number, number, number, number, number, number, number, string, number, string, string];
export const BRAND_ROWS = [
${items.map(i => JSON.stringify(i.row)).join(',\n')}
] as BrandRow[];
`);
  console.log(`${items.length} produits, dont ${items.filter(i => i.leclerc).length} de marques E.Leclerc.`);
}
main();
