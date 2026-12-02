// Minuteur guidé des enchaînements yoga et étirements : une étape par posture, deux si la
// posture se fait de chaque côté. Logique pure, testée dans yoga-flow.test.ts.

export type FlowPose = { id: string; hold: number; sides: boolean };
export type FlowStep = { poseId: string; side?: "droit" | "gauche"; duration: number };

/** scale : 1 = temps conseillé ; 0,5 à 2 pour raccourcir ou allonger toute la séance. */
export function buildFlow(poses: FlowPose[], scale = 1): FlowStep[] {
  const d = (s: number) => Math.max(10, Math.round((s * scale) / 5) * 5);
  return poses.flatMap(p => p.sides
    ? [{ poseId: p.id, side: "droit" as const, duration: d(p.hold) }, { poseId: p.id, side: "gauche" as const, duration: d(p.hold) }]
    : [{ poseId: p.id, duration: d(p.hold) }]);
}

export function flowSeconds(steps: FlowStep[]): number {
  return steps.reduce((a, s) => a + s.duration, 0);
}

/** Étape en cours après t secondes, secondes restantes dans l'étape, et fin du parcours. */
export function flowAt(steps: FlowStep[], t: number): { index: number; remaining: number; done: boolean } {
  let acc = 0;
  for (let i = 0; i < steps.length; i++) {
    if (t < acc + steps[i].duration) return { index: i, remaining: Math.ceil(acc + steps[i].duration - t), done: false };
    acc += steps[i].duration;
  }
  return { index: steps.length, remaining: 0, done: true };
}

/** Temps écoulé au début de l'étape i (pour sauter en avant ou en arrière). */
export function stepStart(steps: FlowStep[], i: number): number {
  return steps.slice(0, Math.max(0, Math.min(i, steps.length))).reduce((a, s) => a + s.duration, 0);
}
