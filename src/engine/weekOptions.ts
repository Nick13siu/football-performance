import type { Budget, BudgetKind, Phase } from './phase';
import { BUDGET_KINDS, PHASES } from './phase';
import type { Kind, PlanDay } from './weekPlan';

/**
 * Drei Wochenvorschläge zum Auswählen (Nicks Wunsch vom 20.12.): Kompakt, Ausgewogen, Ziel-Fokus.
 * Wie viele Einheiten jeder Vorschlag hat, sind Planungsregeln der App; verteilt werden sie vom Wochenplaner
 * (gleiche Abstände, Ampel, Orte, Material und Videos).
 */
export type VariantId = 'compact' | 'balanced' | 'goal';
export type Lust = BudgetKind | 'video';
export const LUST: { id: Lust; label: string }[] = [
  { id: 'speed', label: 'Speed' }, { id: 'legs', label: 'Beine' }, { id: 'upper', label: 'Oberkörper' },
  { id: 'core', label: 'Rumpf' }, { id: 'zone2', label: 'Ausdauer' }, { id: 'video', label: 'Videos' },
];
export const VARIANT: Record<VariantId, { name: string; hint: string }> = {
  compact: { name: 'Kompakt', hint: 'Wenig Zeit: 2 kurze Einheiten, gern Videos' },
  balanced: { name: 'Ausgewogen', hint: 'Dein normales Wochenbudget' },
  goal: { name: 'Ziel-Fokus', hint: 'Eine Einheit mehr für dein Ziel' },
};

export interface Goal { kind: BudgetKind; label: string }
export interface RunGoalLite { distance: 'k5' | 'k10' | 'hm' | 'm' }
const RUN_NAME: Record<RunGoalLite['distance'], string> = { k5: '5 km', k10: '10 km', hm: 'Halbmarathon', m: 'Marathon' };
const TEST_GOAL: Record<string, Goal> = {
  sprint30: { kind: 'speed', label: 'Sprint 30 m' }, slj: { kind: 'legs', label: 'Standweitsprung' }, cmj: { kind: 'legs', label: 'Sprunghöhe' },
  sl_hop: { kind: 'legs', label: 'Einbeinsprung' }, sl_calf: { kind: 'legs', label: 'Wadenkraft' }, pullups: { kind: 'upper', label: 'Klimmzüge' },
  pushups: { kind: 'upper', label: 'Liegestütze' }, plank: { kind: 'core', label: 'Unterarmstütz' }, run5k: { kind: 'zone2', label: '5-km-Lauf' },
};
const PHASE_GOAL: Record<Phase, Goal> = {
  season: { kind: 'speed', label: 'Saison: Schnelligkeit halten' },
  prep: { kind: 'legs', label: 'Vorbereitung: Kraft aufbauen' },
  break: { kind: 'zone2', label: 'Pause: Grundlage' },
};

/** Langfristige Ziele aus Tests & Ziele (Laufziel, Testziele); ohne eigene Ziele der Schwerpunkt der Phase. */
export function longTermGoals(runGoal: RunGoalLite | null | undefined, testGoals: Record<string, number> | undefined, phase: Phase): Goal[] {
  const out: Goal[] = [];
  if (runGoal?.distance) out.push({ kind: 'zone2', label: `Laufziel ${RUN_NAME[runGoal.distance]}` });
  for (const id of Object.keys(testGoals ?? {})) { const g = TEST_GOAL[id]; if (g && !out.some((x) => x.label === g.label)) out.push(g); }
  if (!out.length) out.push(PHASE_GOAL[phase]);
  return out;
}

const ORDER: BudgetKind[] = BUDGET_KINDS.map((k) => k.id);

/** Kandidaten für eine zusätzliche Einheit, falls Ziel-Fokus sonst gleich wie Ausgewogen wäre: Ziele, Lust, Rest. */
export function bumpOrder(lust: Lust[], goals: Goal[]): BudgetKind[] {
  return [...new Set([...goals.map((g) => g.kind), ...lust.filter((l): l is BudgetKind => l !== 'video'), ...ORDER])];
}

export interface VariantSetup { budget: Budget; maxSessionMin?: number; videoFirst?: Kind[] }

/** Vernachlässigungs-Bremse (Planungsregel der App): Kernbereich seit so vielen Tagen nicht geloggt → in jedem Vorschlag. */
export const NEGLECT_DAYS = 14;
export interface Neglect { kind: BudgetKind; days: number; never: boolean }
/**
 * Bereiche (Phasenbudget > 0 oder Ziel), die seit ≥ 14 Tagen nicht geloggt wurden. Nie geloggt zählt ab der ersten
 * geloggten Einheit überhaupt; ohne jede Einheit gibt es keine Bremse (keine Daten).
 */
export function neglected(finishedAt: { at: string; kind?: Kind }[], base: Budget, goals: Goal[], now: Date): Neglect[] {
  if (!finishedAt.length) return [];
  const first = finishedAt.reduce((m, w) => (w.at < m ? w.at : m), finishedAt[0].at);
  const kinds = ORDER.filter((k) => base[k] > 0 || goals.some((g) => g.kind === k));
  const out: Neglect[] = [];
  for (const k of kinds) {
    const last = finishedAt.filter((w) => w.kind === k).reduce<string | undefined>((m, w) => (!m || w.at > m ? w.at : m), undefined);
    const days = Math.floor((now.getTime() - new Date(last ?? first).getTime()) / 864e5);
    if (days >= NEGLECT_DAYS) out.push({ kind: k, days, never: !last });
  }
  return out.sort((a, b) => b.days - a.days);
}

/** Nick (20.12.): Rumpf ist ihm mit das Wichtigste → steht in jedem Vorschlag, auch in Kompakt. */
export const CORE_ALWAYS: BudgetKind[] = ['core'];

export function variantSetup(id: VariantId, base: Budget, lust: Lust[], goals: Goal[], neglect: BudgetKind[] = []): VariantSetup {
  const lk = lust.filter((l): l is BudgetKind => l !== 'video');
  const video = lust.includes('video');
  if (id === 'compact') {
    // Ziel und offene Bereiche zuerst; die Lust bekommt nur einen freien Platz.
    const prio = [...goals.slice(0, 1).map((g) => g.kind), ...CORE_ALWAYS.filter((k) => base[k] > 0), ...neglect, ...lk, ...goals.map((g) => g.kind), ...ORDER.filter((k) => base[k] > 0)];
    const pick = [...new Set(prio)].slice(0, neglect.length ? 3 : 2);
    const budget = Object.fromEntries(ORDER.map((k) => [k, pick.includes(k) ? 1 : 0])) as Budget;
    return { budget, maxSessionMin: 25, videoFirst: video ? ['legs', 'upper', 'core', 'mobility'] : ['upper', 'core', 'mobility'] };
  }
  const budget = { ...base };
  const g0 = goals[0]?.kind;
  if (g0 && budget[g0] === 0) budget[g0] = 1; // Ziel nie ohne Einheit
  for (const k of neglect) if (budget[k] === 0) budget[k] = 1; // Bremse
  if (id === 'balanced') {
    const missing = lk.find((k) => budget[k] === 0);
    if (missing) budget[missing] = 1;
  } else {
    const g = goals[0]?.kind;
    if (g) budget[g] = Math.min(3, budget[g] + 1);
    const extra = lk.find((k) => k !== g);
    if (extra) budget[extra] = Math.min(3, budget[extra] + 1);
  }
  return { budget, videoFirst: video ? ['upper', 'core', 'mobility'] : undefined };
}

/** Tage, für die gewählt wird: heute bis zum Sonntag der Woche, in die übermorgen fällt (Sa/So: die ganze nächste Woche). */
export function choiceScope(today: Date): { from: Date; to: Date } {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2);
  const to = new Date(t.getFullYear(), t.getMonth(), t.getDate() + ((7 - t.getDay()) % 7));
  return { from: new Date(today.getFullYear(), today.getMonth(), today.getDate()), to };
}

export interface VariantSummary { sessions: number; minutes: number; videos: number; byKind: Partial<Record<Kind, number>>; goals: { label: string; n: number }[] }
export function summarize(days: PlanDay[], goals: Goal[]): VariantSummary {
  const byKind: Partial<Record<Kind, number>> = {};
  let sessions = 0, minutes = 0, videos = 0;
  for (const d of days) for (const s of d.sessions) {
    if (s.done) continue;
    sessions++; minutes += s.minutes; if (s.planId.startsWith('video:')) videos++;
    byKind[s.kind] = (byKind[s.kind] ?? 0) + 1;
  }
  return { sessions, minutes, videos, byKind, goals: goals.map((g) => ({ label: g.label, n: byKind[g.kind] ?? 0 })) };
}
export const phaseFocus = (p: Phase) => PHASES[p].focus;
