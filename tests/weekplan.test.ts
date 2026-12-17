import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import { planWeek } from '../src/engine/weekPlan';
import type { CalendarEvent, Plan } from '../src/db/types';

const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ source: 'manual', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
// Mo 4.1.2027; Spiel So 3.1. und So 10.1.; Vereinstraining Di, Mi, Fr
const events = [ev('match', '2027-01-03', 15), ev('club_training', '2027-01-05', 19), ev('club_training', '2027-01-06', 19), ev('club_training', '2027-01-08', 19), ev('match', '2027-01-10', 15)];

describe('Wochenplanung', () => {
  const week = planWeek({ events, workouts: [], plans: plans as Plan[], prefs: { extraPerWeek: 2, runsPerWeek: 1 }, today: new Date(2027, 0, 4) });
  const byDay = (i: number) => week[i];
  it('feste Tage: Regeneration nach dem Spiel, Aktivierung davor, Spiel', () => {
    expect(byDay(0).fixed?.title).toBe('Regeneration');
    expect(byDay(5).fixed?.planId).toBe('mobility_flow');
    expect(byDay(6).fixed?.title).toBe('Spiel');
  });
  it('verteilt 2 Zusatzeinheiten und 1 Lauf, nie am Spiel, Tag davor oder danach', () => {
    const all = week.flatMap((d) => d.sessions);
    expect(all.map((s) => s.kind).sort()).toEqual(['legs', 'run', 'upper']);
    expect([0, 5, 6].every((i) => byDay(i).sessions.length === 0)).toBe(true);
  });
  it('Beine mit größtem Abstand zum Spiel, Lauf nicht an Vereinstrainingstagen', () => {
    const legDay = week.findIndex((d) => d.sessions.some((s) => s.kind === 'legs'));
    const runDay = week.find((d) => d.sessions.some((s) => s.kind === 'run'))!;
    expect(legDay).toBeLessThanOrEqual(3);
    expect(runDay.club).toBeUndefined();
  });
});
