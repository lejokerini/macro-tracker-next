"use client";

import { ProgressRing } from "@/components/app-widgets";
import { num } from "@/lib/format";
import type { MacroKind } from "@/components/MacroInfoModal";

type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };

// Accueil : calories restantes et avancement de chaque macro, dans un seul panneau.
export default function TodayPanel({ totals, targets, tr, onInfo, onKcalInfo }: { totals: Macros; targets: Macros | null; tr: (k: string) => string; onInfo: (m: MacroKind) => void; onKcalInfo: () => void }) {
  const left = targets ? targets.kcal - totals.kcal : 0;
  const rows: { key: MacroKind | "fiber"; label: string; color: string; value: number; max?: number }[] = [
    { key: "protein", label: tr("common.protein"), color: "var(--ml-prot)", value: totals.protein, max: targets?.protein },
    { key: "carbs", label: tr("common.carbs"), color: "var(--ml-carb)", value: totals.carbs, max: targets?.carbs },
    { key: "fat", label: tr("common.fat"), color: "var(--ml-fat)", value: totals.fat, max: targets?.fat },
    { key: "fiber", label: tr("common.fiber"), color: "var(--ml-fib)", value: totals.fiber, max: targets?.fiber },
  ];
  const energy = [totals.protein * 4, totals.carbs * 4, totals.fat * 9];
  const sum = energy[0] + energy[1] + energy[2];
  return <div className="today span-8">
    <div className="today-ring">
      <ProgressRing value={totals.kcal} max={targets?.kcal || 0} color="var(--ml-lime)" top={num(targets ? Math.abs(left) : totals.kcal, 0)} bottom={targets ? tr(left >= 0 ? "dash.left" : "dash.over") : tr("dash.noTarget")} />
      <span>{targets ? <><b>{num(totals.kcal, 0)}</b> {tr("dash.eaten")} {num(targets.kcal, 0)}</> : tr("dash.needProfile")}</span>
      <button type="button" className="info-link" onClick={onKcalInfo}>{tr("dash.howKcal")}</button>
    </div>
    <div className="today-macros">
      {rows.map(r => {
        const inner = <>
          <span><i className="legend-dot" style={{ background: r.color }} />{r.label}{r.key !== "fiber" && <i className="info-i" aria-hidden="true">i</i>}</span>
          <b>{num(r.value)}{r.max ? <small> / {num(r.max, 0)} g</small> : <small> g</small>}</b>
          <span className="bar"><i style={{ width: `${r.max ? Math.min(100, (r.value / r.max) * 100) : 0}%`, background: r.color }} /></span>
        </>;
        const kind = r.key;
        return kind === "fiber" ? <div className="macro-row" key={kind}>{inner}</div> : <button type="button" className="macro-row" key={kind} onClick={() => onInfo(kind)}>{inner}</button>;
      })}
      {sum > 0 && <div className="split">
        <div className="bar" aria-hidden="true">{rows.slice(0, 3).map((r, i) => <i key={r.key} style={{ width: `${(energy[i] / sum) * 100}%`, background: r.color }} />)}</div>
        {tr("dash.split")} : {rows.slice(0, 3).map((r, i) => <b key={r.key}>{r.label} {Math.round((energy[i] / sum) * 100)} %</b>)}
      </div>}
    </div>
  </div>;
}
