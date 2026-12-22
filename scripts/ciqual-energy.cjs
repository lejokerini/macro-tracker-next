/*
  Ciqual ne publie pas de calories pour 143 aliments (croque-monsieur maison, ricotta, poireau cuit…) :
  l'import les laissait à 0 kcal. Ce script les recalcule depuis le même fichier officiel.
  Usage : npm run import:ciqual-energy   ->   data/ciqual-energy.ts

  - Calories : 4 kcal/g de protéines et de glucides, 9 de lipides, 2 de fibres, 7 d'alcool, 2,4 de polyols
    (règlement UE 1169/2011, annexe XIV).
  - S'il ne manque qu'un macronutriment et que l'eau est connue, il est déduit : 100 g moins tout le reste.
    Sans fibres mesurées, elles sont comptées avec les glucides.
  - Sinon la valeur est `null` : l'aliment reste lisible dans un ancien journal, mais n'est plus proposé.
*/
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const COL = { code: 6, name: 7, kcal: 10, water: 13, protein: 14, carbs: 16, fat: 17, fiber: 26, polyols: 27, ash: 28, alcohol: 29 };
const inputPath = process.argv[2] || path.join(process.cwd(), 'data-sources', 'ciqual.xlsx');
const outputPath = path.join(process.cwd(), 'data', 'ciqual-energy.ts');

// null = non mesuré, à ne pas confondre avec 0 ou « traces ».
function measured(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const raw = String(v ?? '').trim().toLowerCase().replace(',', '.');
  if (!raw || raw === '-') return null;
  if (raw.includes('traces')) return 0;
  const m = raw.match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}
const r1 = v => Math.round(v * 10) / 10;

function complete(row) {
  const v = Object.fromEntries(Object.entries(COL).map(([k, i]) => [k, measured(row[i])]));
  const macros = ['protein', 'carbs', 'fat'];
  const missing = macros.filter(k => v[k] === null);
  // Une boisson alcoolisée sans degré connu paraîtrait presque sans calories.
  if (v.alcohol === null && /pastis|eau de vie|liqueur|rhum/i.test(row[COL.name])) return null;
  if (missing.length > 1) return null;
  if (missing.length === 1) {
    if (v.water === null) return null;
    const known = v.water + macros.reduce((sum, k) => sum + (v[k] ?? 0), 0) + (v.fiber ?? 0) + (v.ash ?? 0) + (v.alcohol ?? 0);
    v[missing[0]] = Math.max(0, 100 - known);
  }
  const kcal = v.protein * 4 + v.carbs * 4 + v.fat * 9 + (v.fiber ?? 0) * 2 + (v.alcohol ?? 0) * 7
    - Math.min(v.polyols ?? 0, v.carbs) * 1.6;
  return [Math.round(kcal), r1(v.protein), r1(v.carbs), r1(v.fat), r1(v.fiber ?? 0)];
}

const wb = XLSX.readFile(inputPath);
const sheet = wb.Sheets['composition nutritionnelle'] || wb.Sheets[wb.SheetNames[0]];
const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }).slice(1);
const todo = rows.filter(r => r[COL.code] && r[COL.name] && measured(r[COL.kcal]) === null);

const lines = todo.map(r => `  ${r[COL.code]}: ${JSON.stringify(complete(r))}, // ${String(r[COL.name]).replace(/\s+/g, ' ')}`);
fs.writeFileSync(outputPath, `// Généré par scripts/ciqual-energy.cjs : calories des aliments que Ciqual publie sans valeur d'énergie.
// code Ciqual : [kcal, protéines, glucides, lipides, fibres] pour 100 g, ou null si le calcul est impossible.
export const CIQUAL_ENERGY: Record<string, [number, number, number, number, number] | null> = {
${lines.join('\n')}
};
`);
console.log(`${todo.length} aliments sans énergie : ${lines.filter(l => !l.includes(': null')).length} calculés, ${lines.filter(l => l.includes(': null')).length} écartés.`);
