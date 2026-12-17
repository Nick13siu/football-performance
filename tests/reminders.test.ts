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
