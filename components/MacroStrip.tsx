import { num } from "@/lib/format";

type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber?: number };

// Calories et macros d'une quantité, avec les mêmes couleurs que l'accueil.
export default function MacroStrip({ m, tr, digits = 1 }: { m: Macros; tr: (k: string) => string; digits?: number }) {
  const cells: [string, number, string][] = [
    ["macro.prot", m.protein, "prot"],
    ["macro.carb", m.carbs, "carb"],
    ["macro.fat", m.fat, "fat"],
    ...(m.fiber === undefined ? [] : [["macro.fib", m.fiber, "fib"] as [string, number, string]]),
  ];
  return <dl className="macro-strip">
    <div><dt>kcal</dt><dd>{num(m.kcal, 0)}</dd></div>
    {cells.map(([k, v, c]) => <div key={k} style={{ borderColor: `var(--ml-${c})` }}><dt>{tr(k)}</dt><dd>{num(v, digits)} <small>g</small></dd></div>)}
  </dl>;
}
