import { describe, it, expect } from 'vitest';
import { planPosition } from '../src/engine/planProgress';

const weeks = [1, 2, 3, 4, 5, 6].map((n) => ({ n, runs: [1, 2, 3] }));
const keys = (upTo: number) => new Set(weeks.filter((w) => w.n <= upTo).flatMap((w) => w.runs.map((_, i) => `w${w.n}-${i}`)));

describe('Mehrwochenpläne', () => {
  it('springt nach Pause nicht nach Kalender weiter', () => {
    const p = planPosition(weeks, keys(3), '2026-11-02', '2026-11-22T10:00:00Z', new Date('2026-11-30T10:00:00Z'));
    expect(p.week).toBe(4);
    expect(p.calendarWeek).toBe(5);
    expect(p.behind).toBe(1);
    expect(p.repeat).toBe(false);
  });
  it('nach 14 Tagen ohne Einheit die letzte Woche wiederholen', () => {
    const p = planPosition(weeks, keys(3), '2026-11-02', '2026-11-22T10:00:00Z', new Date('2026-12-08T10:00:00Z'));
    expect(p.repeat).toBe(true);
    expect(p.week).toBe(3);
  });
});
