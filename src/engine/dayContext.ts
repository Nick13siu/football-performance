import type { CalendarEvent, EventType } from '../db/types';

export interface DayContext {
  date: string;              // YYYY-MM-DD
  eventsToday: CalendarEvent[];
  nextMatch?: CalendarEvent;
  nextTraining?: CalendarEvent;
  daysToMatch?: number;      // 0 = Spieltag, 1 = Tag davor
  daysSinceMatch?: number;   // 1 = Tag nach dem Spiel
  /** Planungsstufe nach Spielnähe ("MD-1" usw.). */
  matchdayTag?: string;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayDiff = (a: Date, b: Date) => Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000);

export function effectiveType(e: CalendarEvent, overrides?: Map<number, EventType>): EventType {
  return (e.id != null && overrides?.get(e.id)) || e.type;
}

export function buildDayContext(events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>): DayContext {
  const active = events.filter((e) => !e.cancelled).sort((a, b) => a.start.localeCompare(b.start));
  const today = dayKey(now);
  const eventsToday = active.filter((e) => dayKey(new Date(e.start)) === today);
  const upcoming = active.filter((e) => new Date(e.end) >= now);
  const nextMatch = upcoming.find((e) => effectiveType(e, overrides) === 'match');
  const nextTraining = upcoming.find((e) => effectiveType(e, overrides) === 'club_training');
  const pastMatches = active.filter((e) => effectiveType(e, overrides) === 'match' && dayDiff(now, new Date(e.start)) > 0);
  const lastMatch = pastMatches[pastMatches.length - 1];
  const daysToMatch = nextMatch ? dayDiff(new Date(nextMatch.start), now) : undefined;
  const daysSinceMatch = lastMatch ? dayDiff(now, new Date(lastMatch.start)) : undefined;
  let matchdayTag: string | undefined;
  if (daysToMatch === 0) matchdayTag = 'MD';
  else if (daysSinceMatch !== undefined && daysSinceMatch <= 2) matchdayTag = `MD+${daysSinceMatch}`;
  else if (daysToMatch !== undefined && daysToMatch <= 4) matchdayTag = `MD-${daysToMatch}`;
  return { date: today, eventsToday, nextMatch, nextTraining, daysToMatch, daysSinceMatch, matchdayTag };
}
