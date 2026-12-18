import { describe, expect, it } from 'vitest';
import { applySkips } from '../src/engine/clubBreak';
import { buildDayContext } from '../src/engine/dayContext';
import type { CalendarEvent } from '../src/db/types';

const ev = (id: number, type: CalendarEvent['type'], start: string, source: CalendarEvent['source'] = 'spielerplus'): CalendarEvent => ({ id, source, type, title: type, start, end: start });

describe('Vereinspause und Absagen', () => {
  const events = [ev(1, 'club_training', '2026-12-22T18:00:00'), ev(2, 'match', '2027-01-10T14:00:00'), ev(3, 'club_training', '2027-01-20T18:00:00'), ev(4, 'strength', '2026-12-23T10:00:00', 'manual')];
  const br = [{ from: '2026-12-19', to: '2027-01-15', label: 'Winterpause' }];
  it('Trainings in der Pause zählen nicht, Spiele und eigene Termine schon', () => {
    const out = applySkips(events, br);
    expect(out.map((e) => !!e.cancelled)).toEqual([true, false, false, false]);
    expect(out[0].skipReason).toBe('Winterpause');
  });
  it('auf Wunsch auch Spiele', () => {
    expect(applySkips(events, [{ ...br[0], matchesToo: true }])[1].cancelled).toBe(true);
  });
  it('eigene Absage: Spiel entfällt -> kein Spieltag mehr', () => {
    const out = applySkips(events, [], [{ eventId: 2, cancelled: true }]);
    expect(out[1].skipReason).toBe('von dir abgesagt');
    expect(buildDayContext(out, new Date('2027-01-09T09:00:00')).matchdayTag).toBeUndefined();
    expect(buildDayContext(events, new Date('2027-01-09T09:00:00')).matchdayTag).toBe('MD-1');
  });
});
