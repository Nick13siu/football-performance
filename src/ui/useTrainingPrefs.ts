import type { PhaseSetting } from '../engine/phase';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export interface TrainingPrefs {
  /** Kleinster Gewichtssprung je Kurzhantel in kg. */
  stepKg: number;
  /** Schwerste Kurzhantel, die vorhanden ist (kg je Hantel). */
  maxKg: number;
  /** Zusatzeinheiten pro Woche neben Vereinstraining und Spiel (Kraft, Schnelligkeit, Core). */
  extraPerWeek: number;
  /** Läufe pro Woche (z. B. Halbmarathon-Vorbereitung). */
  runsPerWeek: number;
  /** Trainingsphase: automatisch aus dem Kalender oder von Hand. */
  phase: PhaseSetting;
}
export const DEFAULT_PREFS: TrainingPrefs = { stepKg: 2, maxKg: 13, extraPerWeek: 2, runsPerWeek: 1, phase: 'auto' };

export async function loadPrefs(): Promise<TrainingPrefs> {
  return { ...DEFAULT_PREFS, ...(((await db.settings.get('trainingPrefs'))?.value as Partial<TrainingPrefs> | undefined) ?? {}) };
}
export function useTrainingPrefs(): TrainingPrefs | undefined {
  return useLiveQuery(loadPrefs);
}
export async function setPrefs(p: Partial<TrainingPrefs>) {
  await db.settings.put({ key: 'trainingPrefs', value: { ...(await loadPrefs()), ...p } });
}
