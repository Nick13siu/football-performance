import type { Exercise, Plan } from '../db/types';

/**
 * Zwei Wohnorte mit eigenem Material (z. B. unter der Woche hier, am Wochenende dort).
 * Die Zuordnung zu Wochentagen und das Material trägst du selbst ein; es bleibt auf dem Gerät (und im eigenen Abgleich).
 */
export interface Home { id: string; name: string; /** Wochentage wie Date.getDay() (0 = Sonntag). */ days: number[]; equipment: string[]; /** Schwerste Kurzhantel dort (kg). */ maxKg?: number }
export interface Homes { enabled: boolean; list: Home[] }

/** Matte zählt nicht als Pflicht: Bodenübungen gehen auch auf Teppich oder Handtuch (Planungsregel der App). */
const SOFT = new Set(['bodyweight', 'mat', 'backpack', 'table', 'towel']);

export function homeFor(homes: Homes | null | undefined, date: Date): Home | undefined {
  if (!homes?.enabled) return undefined;
  return homes.list.find((h) => h.days.includes(date.getDay()));
}

/** Material, das ein Plan braucht (alle Übungen, ohne Körpergewicht und Matte). */
export function planGear(plans: Plan[], exercises: Exercise[]): Map<string, Set<string>> {
  const ex = new Map(exercises.map((e) => [e.id, e]));
  return new Map(plans.map((p) => {
    const need = new Set<string>();
    for (const s of p.sessions) for (const i of s.items) for (const q of ex.get(i.exerciseId)?.equipment ?? []) if (!SOFT.has(q)) need.add(q);
    return [p.id, need];
  }));
}

/** Geht der Plan mit diesem Material? Am Vereinstrainingstag ist der Platz da (Speed vor dem Training). */
export function gearOk(need: Set<string> | undefined, have: Set<string>, opts: { club?: boolean } = {}): boolean {
  if (!need) return true;
  for (const q of need) if (!have.has(q) && !(q === 'pitch' && opts.club)) return false;
  return true;
}

/** Schwerste Hantel heute: Wohnort vor allgemeiner Einstellung. */
export function maxKgToday(homes: Homes | null | undefined, fallback: number, now = new Date()): number {
  if (!homes?.enabled) return fallback;
  const h = homes.list.find((x) => x.days.includes(now.getDay()));
  return h?.maxKg ?? fallback;
}
