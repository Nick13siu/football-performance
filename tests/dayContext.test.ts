import { describe, it, expect } from 'vitest';
import { buildDayContext } from '../src/engine/dayContext';
import type { CalendarEvent } from '../src/db/types';

const ev = (type: CalendarEvent['type'], start: string): CalendarEvent => ({
  source: 'manual', type, title: type, start: new Date(start).toISOString(),
  end: new Date(new Date(start).getTime() + 5400000).toISOString(),
});

describe('Spielnähe', () => {
  const events = [ev('match', '2026-12-13T14:00'), ev('club_training', '2026-12-18T19:00'), ev('match', '2026-12-20T14:00')];
  it('MD-1 am Samstag vor Sonntagsspiel', () => {
    const c = buildDayContext(events, new Date('2026-12-19T10:00'));
    expect(c.daysToMatch).toBe(1);
    expect(c.matchdayTag).toBe('MD-1');
  });
  it('MD+1 am Montag nach dem Spiel', () => {
    const c = buildDayContext(events, new Date('2026-12-14T10:00'));
    expect(c.matchdayTag).toBe('MD+1');
  });
  it('nächstes Training', () => {
    const c = buildDayContext(events, new Date('2026-12-17T10:00'));
    expect(c.nextTraining?.title).toBe('club_training');
    expect(c.daysToMatch).toBe(3);
  });
});
