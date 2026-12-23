import type { Lust } from '../engine/weekOptions';
import { HOLIDAY_BUDGET, PHASES, budgetTotal, holidayOn, weekMode, type Budget, type Phase, type PhaseSetting, type WeekMode } from '../engine/phase';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

/** Kapazitätsgrenze der Teamwoche: Punkte je Termin und Grenze. Planungsregel der App, nicht wissenschaftlich belegt. */
export interface Capacity { limit: number; light: number; normal: number; hard: number; match: number }
export const DEFAULT_CAPACITY: Capacity = { limit: 12, light: 1, normal: 2, hard: 3, match: 4 };

export interface TrainingPrefs {
  /** Kleinster Gewichtssprung je Kurzhantel in kg. */
  stepKg: number;
  /** Schwerste Kurzhantel, die vorhanden ist (kg je Hantel). */
  maxKg: number;
  /** Alt (bis 19.12.2026): Zusatzeinheiten pro Woche. Ersetzt durch budget. */
  extraPerWeek: number;
  /** Alt (bis 19.12.2026): Läufe pro Woche. Ersetzt durch budget. */
  runsPerWeek: number;
  /** Trainingsphase: automatisch aus dem Kalender oder von Hand. */
  phase: PhaseSetting;
  /** Eigenes Wochenbudget; fehlt es, gilt die Voreinstellung der Phase. */
  budget?: Budget;
  /** Zeit pro Wochentag in Minuten, Index wie Date.getDay() (0 = Sonntag). null = keine Grenze. */
  dayMinutes?: (number | null)[];
  capacity?: Capacity;
  /** Speed direkt vor dem Vereinstraining planen (Standard aus, Nicks Wunsch vom 20.12.). */
  speedBeforeClub?: boolean;
  /** Worauf du Lust hast (für die Wochenvorschläge). */
  lust?: Lust[];
  /** Schalter „Ferien / spielfreie Woche“: gilt bis einschließlich diesem Tag (JJJJ-MM-TT). */
  holidayUntil?: string;
}
export const DEFAULT_PREFS: TrainingPrefs = { stepKg: 2, maxKg: 13, extraPerWeek: 2, runsPerWeek: 1, phase: 'auto' };

export async function loadPrefs(): Promise<TrainingPrefs> {
  return { ...DEFAULT_PREFS, ...(((await db.settings.get('trainingPrefs'))?.value as Partial<TrainingPrefs> | undefined) ?? {}) };
}
export function useTrainingPrefs(): TrainingPrefs | undefined {
  return useLiveQuery(loadPrefs);
}
export async function setPrefs(p: Partial<TrainingPrefs>) {
  const next: Record<string, unknown> = { ...(await loadPrefs()), ...p };
  for (const k of Object.keys(p)) if ((p as Record<string, unknown>)[k] === undefined) delete next[k];
  await db.settings.put({ key: 'trainingPrefs', value: next });
}
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Ferien-Schalter heute an? */
export const holidayActive = (prefs: TrainingPrefs, now = new Date()) => holidayOn(prefs.holidayUntil, keyOf(now));
/** Modus der Woche: Saison oder Ferien (Pause, Vorbereitung, Schalter). */
export const modeOf = (prefs: TrainingPrefs, phase: Phase, now = new Date()): WeekMode => weekMode(phase, holidayActive(prefs, now));
/** Wochenbudget, das gerade gilt: Ferien-Schalter, sonst eigenes oder Voreinstellung der Phase. */
export function effectiveBudget(prefs: TrainingPrefs, phase: Phase, now = new Date()): Budget {
  if (phase === 'season' && holidayActive(prefs, now)) return { ...HOLIDAY_BUDGET };
  return { ...PHASES[phase].budget, ...(prefs.budget ?? {}) };
}
/** Wochenziel für Motivation und Glocke: Summe des Budgets. */
export function weeklyTarget(prefs: TrainingPrefs, phase: Phase): number {
  return budgetTotal(effectiveBudget(prefs, phase));
}
