// Déroulé du chrono de circuit : 1 min d'effort, 30 s de récupération par atelier (Firth 2017),
// une pause eau optionnelle entre les tours. Fonctions pures, sans horloge.

export const WORK_SECONDS = 60;
export const REST_SECONDS = 30;

export type Segment =
  | { kind: "effort"; round: number; station: number; duration: number }
  | { kind: "rest"; round: number; station: number; duration: number }
  | { kind: "pause"; round: number; duration: number };

/** Construit la suite des étapes : pas de récupération après le tout dernier atelier. */
export function buildCircuit(rounds: number, stations: number, pauseSeconds: number, work = WORK_SECONDS, rest = REST_SECONDS): Segment[] {
  const out: Segment[] = [];
  for (let r = 1; r <= rounds; r++) {
    for (let s = 0; s < stations; s++) {
      out.push({ kind: "effort", round: r, station: s, duration: work });
      if (!(r === rounds && s === stations - 1)) out.push({ kind: "rest", round: r, station: s, duration: rest });
    }
    if (r < rounds && pauseSeconds > 0) out.push({ kind: "pause", round: r, duration: pauseSeconds });
  }
  return out;
}

export function totalSeconds(segments: Segment[]): number {
  return segments.reduce((sum, s) => sum + s.duration, 0);
}

/**
 * Avance dans le circuit : à partir de l'étape `index` et du temps passé dedans,
 * renvoie l'étape courante et le temps écoulé dans celle-ci. `index === segments.length` : terminé.
 */
export function advance(segments: Segment[], index: number, elapsed: number): { index: number; elapsed: number; changed: number } {
  let changed = 0;
  while (index < segments.length && elapsed >= segments[index].duration) {
    elapsed -= segments[index].duration;
    index++;
    changed++;
  }
  return { index, elapsed: index >= segments.length ? 0 : elapsed, changed };
}

/** Prochaine étape d'effort après `index`, ou null. */
export function nextEffort(segments: Segment[], index: number): Extract<Segment, { kind: "effort" }> | null {
  for (let j = index + 1; j < segments.length; j++) {
    const s = segments[j];
    if (s.kind === "effort") return s;
  }
  return null;
}

/** 1:05 pour 65 s ; arrondi au-dessus pour qu'un compte à rebours n'affiche jamais 0:00 trop tôt. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
