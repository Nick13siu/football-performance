import type { CheckIn, SetLog } from '../db/types';

/**
 * Hinweis auf eine Entlastungswoche (Planungsregel der App, keine Studie geprüft):
 * - an mindestens 3 der letzten 5 Check-ins Müdigkeit 4 oder 5, oder
 * - bei mindestens 2 Übungen in der letzten Einheit RIR 0 im schwersten Satz (am Limit).
 */
export function deloadAdvice(checkins: CheckIn[], recentSets: SetLog[] = []): { needed: boolean; reasons: string[] } {
  const last5 = [...checkins].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const tired = last5.filter((c) => (c.fatigue ?? 0) >= 4).length;
  const reasons: string[] = [];
  if (tired >= 3) reasons.push(`An ${tired} der letzten ${last5.length} Check-ins hohe Müdigkeit.`);
  const byEx = new Map<string, SetLog[]>();
  recentSets.filter((l) => l.done && l.rir != null).forEach((l) => byEx.set(l.exerciseId, [...(byEx.get(l.exerciseId) ?? []), l]));
  const limit = [...byEx.values()].filter((sets) => sets.some((l) => l.rir === 0)).length;
  if (limit >= 2) reasons.push(`In der letzten Einheit bei ${limit} Übungen am Limit (RIR 0).`);
  return { needed: reasons.length > 0, reasons };
}

export const DELOAD_TEXT = 'Vorschlag: eine Woche Entlastung. Krafteinheiten mit etwa halber Satzzahl und 1–2 Wdh. mehr Reserve, keine neuen Bestwerte, Vereinstraining normal. Danach wieder steigern. Umfang und Dauer sind Planungsregeln der App.';
