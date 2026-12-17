import type { CalendarEvent, EventType, TeamLoad, Workout } from '../db/types';
import { effectiveType } from './dayContext';

/**
 * Trainingslast nach der Session-RPE-Methode (Foster 2001): Minuten × Anstrengung (1–10) = Last in AU.
 * Quellen: Vereinstermine (Abfrage nach dem Termin) und eigene Einheiten (Dauer × RPE beim Abschließen).
 * Ein festes Verhältnis zwischen Wochen als Verletzungsampel ist umstritten (Impellizzeri 2020);
 * die App zeigt Sprünge deshalb nur als Hinweis. Die Schwelle +50 % ist eine Planungsregel.
 */
export const MINUTE_OPTIONS = [
  { label: '0', minutes: 0 },
  { label: 'unter 30', minutes: 20 },
  { label: '30–60', minutes: 45 },
  { label: '60–90+', minutes: 90 },
];

const dayMs = 864e5;
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface LoadEntry { date: string; au: number; label: string }

export function loadEntries(teamLoads: TeamLoad[], workouts: Workout[]): LoadEntry[] {
  return [
    ...teamLoads.map((t) => ({ date: t.date, au: t.minutes * t.rpe, label: t.kind === 'match' ? 'Spiel' : 'Vereinstraining' })),
    ...workouts.filter((w) => w.finishedAt && w.durationMin && w.rpe).map((w) => ({ date: key(new Date(w.finishedAt!)), au: w.durationMin! * w.rpe!, label: w.title })),
  ];
}

/** Summe der letzten 7 Tage (inkl. heute) und Schnitt der 3 Wochen davor. */
export function loadTrend(entries: LoadEntry[], now = new Date()) {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ageDays = (d: string) => Math.round((t - new Date(d + 'T00:00').getTime()) / dayMs);
  const sum = (a: number, b: number) => entries.filter((e) => ageDays(e.date) >= a && ageDays(e.date) <= b).reduce((s, e) => s + e.au, 0);
  const week = sum(0, 6);
  const prevWeeks = [sum(7, 13), sum(14, 20), sum(21, 27)];
  const withData = prevWeeks.filter((x) => x > 0);
  const avg = withData.length >= 2 ? withData.reduce((a, b) => a + b, 0) / withData.length : null;
  const change = avg ? (week - avg) / avg : null;
  return { week, avg, change, spike: change != null && change > 0.5 };
}

/** Wochensummen (Montag bis Sonntag) der letzten n Wochen, älteste zuerst. */
export function weeklyLoads(entries: LoadEntry[], n = 8, now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(monday); start.setDate(monday.getDate() - (n - 1 - i) * 7);
    const end = new Date(start); end.setDate(start.getDate() + 7);
    const au = entries.filter((e) => { const d = new Date(e.date + 'T12:00'); return d >= start && d < end; }).reduce((s, e) => s + e.au, 0);
    return { date: key(start), value: au };
  });
}

/** Vereinstermine der letzten 3 Tage, die vorbei und noch nicht bewertet sind. */
export function unratedTeamEvents(events: CalendarEvent[], teamLoads: TeamLoad[], now = new Date(), overrides?: Map<number, EventType>, vacation?: { from: string; to: string } | null) {
  const rated = new Set(teamLoads.map((t) => t.eventId));
  return events
    .filter((e) => !e.cancelled && e.id != null && !rated.has(e.id) && ['match', 'club_training'].includes(effectiveType(e, overrides)))
    .filter((e) => new Date(e.end).getTime() <= now.getTime() && now.getTime() - new Date(e.end).getTime() < 3 * dayMs)
    .filter((e) => !vacation || key(new Date(e.start)) < vacation.from || key(new Date(e.start)) > vacation.to)
    .sort((a, b) => b.start.localeCompare(a.start));
}
