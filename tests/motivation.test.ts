import { describe, it, expect } from 'vitest';
import { weekProgress, quickOptions } from '../src/engine/motivation';
import { openEntries } from '../src/engine/openEntries';
import { buildLoadContext } from '../src/engine/rules';
import plans from '../content/plans.json';
import type { Plan, Workout } from '../src/db/types';

const w = (iso: string, planId = 'core_huber'): Workout => ({ title: 'x', planId, startedAt: new Date(new Date(iso).getTime() - 20 * 60000).toISOString(), finishedAt: new Date(iso).toISOString(), legLoad: 'none', impact: 'none' });

describe('Motivation', () => {
  it('Wochenziel und Serie', () => {
    const now = new Date('2027-01-20T12:00');
    const ws = [w('2027-01-19T18:00'), w('2027-01-18T18:00'), w('2027-01-12T18:00'), w('2027-01-14T18:00'), w('2027-01-06T18:00')];
    const p = weekProgress(ws, 2, now);
    expect(p.done).toBe(2);
    expect(p.streak).toBe(2);
    expect(p.minutes).toBe(40);
  });
  it('Zeitbudget: nur kurze Pläne, keine abgeratenen', () => {
    const ctx = buildLoadContext([], [], new Date('2027-01-20T12:00'));
    const o = quickOptions(plans as Plan[], ctx, 15);
    expect(o.length).toBeGreaterThan(0);
    expect(o.every((x) => x.plan.durationMin <= 15 && x.verdict !== 'avoid')).toBe(true);
  });
  it('offene Einträge', () => {
    const e = openEntries({ now: new Date('2027-01-20T09:00'), checkinToday: false, unratedTeamEvents: 2, profile: { bodyWeightKg: 68 }, paceBase: true, vacation: false, inBreak: false });
    expect(e.map((x) => x.id)).toEqual(['checkin', 'team', 'profile', 'tests']);
    expect(openEntries({ now: new Date('2027-01-20T09:00'), checkinToday: true, unratedTeamEvents: 0, profile: { bodyWeightKg: 68, heightCm: 177, position: '10' }, paceBase: true, lastTestDate: '2027-01-05', vacation: false, inBreak: false })).toEqual([]);
  });
});
