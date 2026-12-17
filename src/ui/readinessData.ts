import { db } from '../db/db';
import { assessReadiness, dateKey, type Antibiotics } from '../engine/readiness';

export const DEFAULT_ANTIBIOTICS: Antibiotics = { active: false, restDays: 3 };

export async function loadAntibiotics(): Promise<Antibiotics> {
  return { ...DEFAULT_ANTIBIOTICS, ...(((await db.settings.get('antibiotics'))?.value as Partial<Antibiotics> | undefined) ?? {}) };
}
export async function saveAntibiotics(p: Partial<Antibiotics>) {
  await db.settings.put({ key: 'antibiotics', value: { ...(await loadAntibiotics()), ...p } });
}

/** Lädt Check-ins der letzten 14 Tage, Vorbelastungen und Antibiotika-Status und bewertet heute. */
export async function loadReadiness(now = new Date()) {
  const from = new Date(now); from.setDate(now.getDate() - 15);
  const todayKey = dateKey(now);
  const [checkins, hist, ab] = await Promise.all([db.checkins.where('date').between(dateKey(from), todayKey, true, true).toArray(), db.settings.get('history'), loadAntibiotics()]);
  const today = checkins.find((c) => c.date === todayKey);
  const previous = checkins.filter((c) => c.date !== todayKey);
  const history = (hist?.value as string[] | undefined) ?? [];
  // Ohne Check-in, aber mit Antibiotika-Sperre: trotzdem sperren.
  const base = today ?? (ab.active || ab.endedOn ? { date: todayKey, illness: 'none' as const, complaints: [], savedAt: '' } : undefined);
  return { readiness: assessReadiness(base, previous, history, ab), today, previous, history, antibiotics: ab, checkins };
}
