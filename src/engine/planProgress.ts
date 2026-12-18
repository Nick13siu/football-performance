/**
 * Mehrwochenpläne laufen nach erledigten Einheiten weiter, nicht nach Kalender (Planungsregel der App):
 * Nach einer Pause (Krankheit, Urlaub) springt der Plan nicht einfach Wochen weiter.
 */
export interface WeekLike { n: number; runs: unknown[] }
export interface PlanPosition { week: number; calendarWeek?: number; behind: number; repeat: boolean; pauseDays?: number }

export function planPosition(weeks: WeekLike[], doneKeys: Set<string | undefined>, startISO: string | undefined, lastDoneISO: string | undefined, now = new Date()): PlanPosition {
  const open = weeks.find((w) => w.runs.some((_, i) => !doneKeys.has(`w${w.n}-${i}`)));
  const week = open?.n ?? weeks[weeks.length - 1]?.n ?? 1;
  const calendarWeek = startISO ? Math.floor((now.getTime() - new Date(startISO).getTime()) / (7 * 864e5)) + 1 : undefined;
  const pauseDays = lastDoneISO ? Math.floor((now.getTime() - new Date(lastDoneISO).getTime()) / 864e5) : undefined;
  // Nach mindestens 14 Tagen ohne Einheit: die letzte vollständige Woche wiederholen.
  const repeat = pauseDays !== undefined && pauseDays >= 14 && week > 1;
  return { week: repeat ? week - 1 : week, calendarWeek, behind: calendarWeek ? Math.max(0, calendarWeek - week) : 0, repeat, pauseDays };
}
