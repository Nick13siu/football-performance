import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import { planDays } from '../src/engine/weekPlan';
import { PHASES } from '../src/engine/phase';
import type { CalendarEvent, Plan, Workout } from '../src/db/types';

let id = 900;
const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ id: id++, source: 'manual', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
const season = [ev('club_training', '2027-01-11', 19), ev('club_training', '2027-01-12', 19), ev('club_training', '2027-01-14', 19), ev('match', '2027-01-16', 15),
  ev('club_training', '2027-01-18', 19), ev('club_training', '2027-01-19', 19), ev('club_training', '2027-01-21', 19), ev('match', '2027-01-24', 14)];
const base = { workouts: [] as Workout[], plans: plans as Plan[], today: new Date(2027, 0, 11, 8), speedBeforeClub: false, horizon: 14 };

/** Ruhetag = kein Verein, kein Spiel, keine Einheit außer Mobility (Planungsregel der App). */
const restDays = (days: ReturnType<typeof planDays>['days'], weekKey: string) =>
  days.filter((d) => d.weekKey === weekKey && !d.club && !d.match && !d.sessions.some((s) => s.kind !== 'mobility'));

describe('Ruhetag (Nick, 24.12.: „Achte auf Restdays“)', () => {
  it('Saisonwoche: mindestens ein voller Ruhetag je Kalenderwoche', () => {
    const r = planDays({ ...base, events: season, prefs: { budget: PHASES.season.budget }, phase: 'season', mode: 'season' });
    for (const wk of new Set(r.days.map((d) => d.weekKey))) expect(restDays(r.days, wk).length, wk).toBeGreaterThanOrEqual(1);
  });
  it('Pause mit vollem Budget: trotzdem ein Ruhetag', () => {
    const r = planDays({ ...base, events: [], prefs: { budget: PHASES.break.budget }, phase: 'break', mode: 'holiday' });
    for (const wk of new Set(r.days.map((d) => d.weekKey))) expect(restDays(r.days, wk).length, wk).toBeGreaterThanOrEqual(1);
  });
});
