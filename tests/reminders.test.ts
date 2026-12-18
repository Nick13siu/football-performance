import { describe, expect, it } from 'vitest';
import { berlin, dueReminders } from '../src/engine/reminders';
import type { CalendarEvent } from '../src/db/types';

describe('Erinnerungen', () => {
  it('rechnet Berliner Zeit (Winter UTC+1)', () => {
    expect(berlin(new Date('2026-12-17T07:10:00Z')).hour).toBe(8);
  });
  it('8 Uhr Check-in, 9 Uhr Spieltag', () => {
    const m: CalendarEvent = { source: 'spielerplus', type: 'match', title: 'SVHR – Gegner', start: '2026-12-17T14:00:00Z', end: '2026-12-17T16:00:00Z' };
    expect(dueReminders([m], new Date('2026-12-17T07:10:00Z')).map((r) => r.tag)).toEqual(['checkin']);
    expect(dueReminders([m], new Date('2026-12-17T08:10:00Z')).map((r) => r.tag)).toEqual(['matchday']);
  });
  it('nach Terminende: Belastung eintragen', () => {
    const t: CalendarEvent = { source: 'spielerplus', type: 'club_training', title: 'Training', externalUid: 'x', start: '2026-12-17T18:00:00Z', end: '2026-12-17T19:30:00Z' };
    expect(dueReminders([t], new Date('2026-12-17T20:05:00Z')).map((r) => r.tag)).toEqual(['load-x']);
    expect(dueReminders([t], new Date('2026-12-17T21:05:00Z'))).toHaveLength(0);
  });
});

describe('Anstöße', () => {
  const plan = { quiet: [{ from: '2026-12-19', to: '2027-01-01' }], nudgeHourWeekday: 16, nudgeHourWeekend: 11, testDates: ['2027-01-05'], weeklyReview: { weekday: 0, hour: 18 } };
  const ev = (type: CalendarEvent['type'], iso: string): CalendarEvent => ({ source: 'spielerplus', type, title: type, start: new Date(iso).toISOString(), end: new Date(new Date(iso).getTime() + 5400000).toISOString() });
  it('freier Wochentag 16 Uhr: Anstoß; mit Training nicht; im Urlaub nicht', () => {
    expect(dueReminders([], new Date('2027-01-12T15:10:00Z'), plan).map((r) => r.tag)).toContain('nudge');
    expect(dueReminders([ev('club_training', '2027-01-12T19:00:00+01:00')], new Date('2027-01-12T15:10:00Z'), plan).map((r) => r.tag)).not.toContain('nudge');
    expect(dueReminders([ev('match', '2027-01-13T15:00:00+01:00')], new Date('2027-01-12T15:10:00Z'), plan).map((r) => r.tag)).not.toContain('nudge');
    expect(dueReminders([], new Date('2026-12-22T15:10:00Z'), plan).map((r) => r.tag)).not.toContain('nudge');
  });
  it('Testtag und Wochenrückblick', () => {
    expect(dueReminders([], new Date('2027-01-05T16:10:00Z'), plan).map((r) => r.tag)).toContain('tests');
    expect(dueReminders([], new Date('2027-01-10T17:10:00Z'), plan).map((r) => r.tag)).toContain('week');
    expect(dueReminders([], new Date('2027-01-10T10:10:00Z'), plan).map((r) => r.tag)).toContain('nudge');
  });
});
