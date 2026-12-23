import type { Exercise, Load } from '../db/types';

const LOAD: Record<Load, number> = { none: 0, low: 1, medium: 2, high: 3 };
const IMPACT = { none: 0, low: 1, high: 2 } as const;
const SIMPLE = new Set(['bodyweight', 'mat', 'band']);

export type SwapMode = 'joint' | 'equipment' | 'other';

/**
 * Ersatzübungen mitten im Training (Planungsregel der App, keine Studie):
 * gleiche Hauptmuskelgruppe; 'joint' = weniger Bein- und Sprungbelastung (z. B. Knie zwickt),
 * 'equipment' = nur Körpergewicht, Matte oder Band (z. B. Stange nass),
 * 'other' = einfach eine andere Übung für dieselben Muskeln (gleiche oder geringere Beinbelastung).
 */
export function alternatives(ex: Exercise, all: Exercise[], mode: SwapMode, max = 3): Exercise[] {
  const prim = new Set(ex.primary);
  return all
    // gleiche Muskeln und gleiche Trainingsart (Kraft bleibt Kraft, Mobility bleibt Mobility)
    .filter((x) => x.id !== ex.id && x.unit === ex.unit && x.primary.some((m) => prim.has(m)) && Object.keys(x.methods).some((k) => k in ex.methods))
    .filter((x) => mode === 'other' ? LOAD[x.legLoad] <= LOAD[ex.legLoad] && IMPACT[x.impact] <= IMPACT[ex.impact]
      : mode === 'joint'
      ? LOAD[x.legLoad] < Math.max(1, LOAD[ex.legLoad]) && IMPACT[x.impact] <= Math.min(IMPACT[ex.impact], 1)
      : x.equipment.every((q) => SIMPLE.has(q)) && (!ex.equipment.every((q) => SIMPLE.has(q)) || x.equipment.length < ex.equipment.length)
        && LOAD[x.legLoad] <= LOAD[ex.legLoad] && IMPACT[x.impact] <= IMPACT[ex.impact])
    .map((x) => ({ x, score: x.primary.filter((m) => prim.has(m)).length * 10 - Math.abs(x.difficulty - ex.difficulty) - LOAD[x.legLoad] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((a) => a.x);
}
