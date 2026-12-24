import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import { planDays, type Pin } from '../src/engine/weekPlan';
import { PHASES } from '../src/engine/phase';
import { prefillPins, stalePrefill } from '../src/engine/weekPrefill';
import type { CalendarEvent, Plan, Workout } from '../src/db/types';

let id = 900;
const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ id: id++, source: 'spielerplus', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
// Absichtlich nicht Mo/Di/Do: Training Di/Mi/Fr, Spiel Sa (rollierend aus dem Kalender).
const events = [ev('club_training', '2027-01-12', 19), ev('club_training', '2027-01-13', 19), ev('club_training', '2027-01-15', 19), ev('match', '2027-01-16', 15), ev('club_training', '2027-01-19', 19)];
const monday = new Date(2027, 0, 11, 15);
const base = { events, workouts: [] as Workout[], plans: plans as Plan[], today: monday, speedBeforeClub: false, horizon: 10, prefs: { budget: PHASES.season.budget }, phase: 'season' as const, mode: 'season' as const };

describe('Montags-Vorbefüllung (Nick, 24.12.)', () => {
  const r = planDays(base);
  const { pins, prefill } = prefillPins(r.days, {}, r.days[0].key);
  it('hält Montag bis Sonntag fest, nicht die Folgewoche', () => {
    const keys = Object.keys(pins).sort();
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) { expect(k >= '2027-01-11').toBe(true); expect(k <= '2027-01-17').toBe(true); }
    for (const v of Object.values(pins)) { expect(Array.isArray(v)).toBe(true); for (const x of v as Pin[]) expect(x.auto).toBe(true); }
    expect(prefill.week).toBe(r.days[0].weekKey);
  });
  it('mit den Pins plant die App dieselbe Woche (stabil)', () => {
    const r2 = planDays({ ...base, pins });
    for (const d of r.days.filter((x) => pins[x.key])) {
      expect(r2.days.find((x) => x.key === d.key)!.sessions.map((s) => s.planId + s.sessionKey)).toEqual(d.sessions.map((s) => s.planId + s.sessionKey));
    }
  });
  it('eigene Festlegung bleibt, nur leere Tage werden vorbefüllt', () => {
    const own = { '2027-01-14': 'none' as const };
    expect(prefillPins(r.days, own, r.days[0].key).pins['2027-01-14']).toBe('none');
  });
  it('Termin ändert sich: geänderter Tag erkannt, sonst nichts', () => {
    const moved = events.map((e) => (e.start.startsWith('2027-01-15') ? { ...e, start: e.start.replace(/T\d\d/, 'T15'), end: e.end.replace(/T\d\d/, 'T17') } : e));
    expect(stalePrefill(planDays({ ...base, events: moved, pins }).days, prefill)).toEqual(['2027-01-15']);
    expect(stalePrefill(planDays({ ...base, pins }).days, prefill)).toEqual([]);
    const extra = [...events, ev('match', '2027-01-14', 18)];
    expect(stalePrefill(planDays({ ...base, events: extra, pins }).days, prefill)).toEqual(['2027-01-14']);
  });
  it('Saison: an Vereinstagen nur kurze Aktivierung (höchstens 15 Min) und Routine ≤ 10 Min', () => {
    for (const d of r.days.filter((x) => x.club)) {
      for (const s of d.sessions) expect(s.minutes, `${d.key} ${s.title}`).toBeLessThanOrEqual(15);
      if (d.pre) expect(d.pre.minutes).toBeLessThanOrEqual(10);
    }
  });
});
