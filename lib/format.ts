// Affichage des nombres et des dates, communs au français et à l'espagnol
// (virgule décimale dans les deux langues).
import type { Lang } from "./i18n";

export function num(value: number, digits = 1) {
  return (Number.isFinite(value) ? value : 0).toLocaleString("fr-FR", { maximumFractionDigits: digits });
}

export function euros(value: number) {
  return `${value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

// « 2026-12-22 » devient « Mardi 22 décembre ». Midi évite le décalage d'un jour selon le fuseau.
export function dayLabel(iso: string, lang: Lang, weekday: "long" | "short" = "long") {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const s = d.toLocaleDateString(lang === "es" ? "es-ES" : "fr-FR", { weekday, day: "numeric", month: weekday === "long" ? "long" : "short" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
