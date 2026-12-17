import { describe, expect, it } from 'vitest';
import { detectPhase, resolvePhase } from '../src/engine/phase';
import type { CalendarEvent } from '../src/db/types';

const ev = (type: CalendarEvent['type'], daysFromNow: number): CalendarEvent => {
  const d = new Date(2026, 11, 17, 19); d.setDate(d.getDate() + daysFromNow);
  return { source: 'manual', type, title: type, start: d.toISOString(), end: d.toISOString() };
};
const now = new Date(2026, 11, 17, 12);

describe('phase', () => {
  it('erkennt Pause ohne Vereinstermine in 10 Tagen', () => {
    expect(detectPhase([ev('match', -5), ev('club_training', 25)], now).phase).toBe('break');
  });
  it('erkennt Saison mit Terminen', () => {
    expect(detectPhase([ev('club_training', 1), ev('match', 4)], now).phase).toBe('season');
  });
  it('Handauswahl gewinnt', () => {
    expect(resolvePhase('prep', [ev('club_training', 1)], now).phase).toBe('prep');
  });
});
