import { ChevronRight } from "lucide-react";
import { dayLabel, num } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { ProgramMeal, Recipe } from "@/lib/types";

type Props = {
  program: ProgramMeal[];
  recipes: Recipe[];
  macrosOf: (r: Recipe) => { kcal: number; protein: number };
  lang: Lang;
  tr: (k: string) => string;
  onOpen: (r: Recipe, factor: number) => void;
};

// Programme de la semaine : une section par jour, avec le total du jour.
export default function ProgramList({ program, recipes, macrosOf, lang, tr, onOpen }: Props) {
  if (!program.length) return <p className="empty">{tr("prog2.empty")}</p>;
  return <div className="days">{[...new Set(program.map(p => p.date))].map(date => {
    const meals = program.filter(p => p.date === date).map(pm => {
      const recipe = recipes.find(r => r.id === pm.recipeId);
      const factor = pm.factor ?? 1;
      const m = recipe ? macrosOf(recipe) : { kcal: 0, protein: 0 };
      return { pm, recipe, factor, kcal: m.kcal * factor, protein: m.protein * factor };
    });
    const training = meals[0].pm.dayType === "entrainement";
    return <section className="day" key={date}>
      <header>
        <h3>{dayLabel(date, lang)}</h3>
        <span className={`tag ${training ? "warn" : ""}`}>{tr(training ? "prog2.train" : "prog2.rest")}</span>
        <b>{num(meals.reduce((a, x) => a + x.kcal, 0), 0)} kcal · {num(meals.reduce((a, x) => a + x.protein, 0), 0)} g {tr("macro.prot")}</b>
      </header>
      {meals.map(({ pm, recipe, factor, kcal, protein }, i) => <button type="button" className="day-meal" key={i} disabled={!recipe} onClick={() => recipe && onOpen(recipe, factor)}>
        <span className="day-meal-slot">{tr("meal." + pm.mealType)}</span>
        <span className="day-meal-name"><strong>{recipe?.title ?? "—"}</strong><small>{num(kcal, 0)} kcal · {num(protein, 0)} g {tr("macro.prot")}{factor !== 1 && ` · ${tr("prog2.portion")} ×${num(factor)}`}</small></span>
        <ChevronRight size={20} className="ic program-arrow" aria-hidden="true" />
      </button>)}
    </section>;
  })}</div>;
}
