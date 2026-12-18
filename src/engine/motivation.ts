import type { Plan, Workout } from '../db/types';
import { evaluate, type LoadContext, type Verdict } from './rules';

/** Montag 0 Uhr der Woche von d. */
export function weekStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}
const isExtra = (w: Workout) => !!w.finishedAt && w.planId !== undefined;

/**
 * Wochenziel und Serie (Planungsregel der App): Zusatzeinheiten = abgeschlossene Einheiten aus Plänen
 * (Kraft, Lauf, Core, Mobility). Eine Woche zählt für die Serie, wenn das Ziel erreicht ist; Urlaubswochen unterbrechen nicht.
 */
export function weekProgress(workouts: Workout[], target: number, now = new Date(), isVacationWeek: (monday: Date) => boolean = () => false) {
  const count = (from: Date) => {
    const to = new Date(from); to.setDate(from.getDate() + 7);
    return workouts.filter((w) => isExtra(w) && new Date(w.finishedAt!) >= from && new Date(w.finishedAt!) < to).length;
  };
  const mon = weekStart(now);
  const done = count(mon);
  let streak = 0;
  for (let i = 1; i <= 52; i++) {
    const m = new Date(mon); m.setDate(mon.getDate() - 7 * i);
    if (isVacationWeek(m)) continue;
    if (count(m) >= target) streak++; else break;
  }
  if (done >= target) streak++;
  const minutes = workouts.filter((w) => isExtra(w) && new Date(w.finishedAt!) >= mon).reduce((a, w) => a + (w.durationMin ?? Math.round((new Date(w.finishedAt!).getTime() - new Date(w.startedAt).getTime()) / 60000)), 0);
  return { done, target, streak, minutes };
}

export interface QuickOption { plan: Plan; verdict: Verdict }
/** Pläne, die ins Zeitbudget passen und heute nicht abgeraten sind; grün vor gelb, dann die längere Einheit. */
export function quickOptions(plans: Plan[], ctx: LoadContext, budgetMin: number, planOk: (id: string) => boolean = () => true): QuickOption[] {
  const rank: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };
  return plans
    .filter((p) => p.durationMin > 0 && p.durationMin <= budgetMin && planOk(p.id) && p.method !== 'endurance')
    .map((plan) => ({ plan, verdict: evaluate(plan, plan.sessions[0], ctx).verdict }))
    .filter((o) => o.verdict !== 'avoid')
    .sort((a, b) => rank[a.verdict] - rank[b.verdict] || b.plan.durationMin - a.plan.durationMin)
    .slice(0, 4);
}

/** Kurze Motivationssätze (eigene Formulierungen der App, keine Zitate). */
export const NUDGES = [
  'Schon 12 Minuten zählen. Fang mit der kürzesten Einheit an.',
  'Nicht motiviert? Starte nur das Aufwärmen. Meistens machst du dann weiter.',
  'Die Rückserie wird in diesen Wochen gewonnen.',
  'Eine Einheit heute, und dein Wochenziel ist näher.',
  'Kurz und sauber ist besser als gar nicht.',
];
