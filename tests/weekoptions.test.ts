import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import { planDays } from '../src/engine/weekPlan';
import { choiceScope, longTermGoals, neglected, summarize, variantSetup } from '../src/engine/weekOptions';
import type { CalendarEvent, Plan, Workout } from '../src/db/types';

let nextId = 1;
const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ id: nextId++, source: 'manual', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
const events = [ev('match', '2027-01-03', 15), ev('club_training', '2027-01-05', 19), ev('club_training', '2027-01-06', 19), ev('club_training', '2027-01-08', 19), ev('match', '2027-01-10', 15)];
const SEASON = { speed: 1, legs: 1, upper: 1, zone2: 1, core: 0 };
const today = new Date(2027, 0, 4, 8);
const base = { events, workouts: [] as Workout[], plans: plans as Plan[], today };

describe('Speed vor dem Vereinstraining abschaltbar', () => {
  it('aus: keine Speed-Einheit an Vereinstagen', () => {
    const r = planDays({ ...base, prefs: { budget: SEASON }, speedBeforeClub: false });
    for (const d of r.days) if (d.club) expect(d.sessions.some((s) => s.kind === 'speed')).toBe(false);
    expect(r.days.some((d) => d.sessions.some((s) => s.planId === 'speed_pre_training'))).toBe(false);
  });
  it('an: Speed vor dem Vereinstraining möglich', () => {
    const r = planDays({ ...base, prefs: { budget: SEASON }, speedBeforeClub: true });
    expect(r.days.some((d) => d.sessions.some((s) => s.planId === 'speed_pre_training'))).toBe(true);
  });
});

describe('Langfristige Ziele', () => {
  it('Laufziel und Testziele, sonst Phase', () => {
    expect(longTermGoals({ distance: 'hm' }, { pullups: 10 }, 'season').map((g) => g.kind)).toEqual(['zone2', 'upper']);
    expect(longTermGoals(undefined, undefined, 'prep')[0].kind).toBe('legs');
    expect(longTermGoals(undefined, undefined, 'season')[0].kind).toBe('upper'); // Saison: kein Speed als Standardziel (23.12.)
  });
});

describe('Drei Vorschläge', () => {
  const goals = longTermGoals(undefined, { plank: 120 }, 'season');
  it('Kompakt: 2 kurze Einheiten, Ziel immer dabei, Videos zuerst', () => {
    const v = variantSetup('compact', SEASON, ['upper'], goals);
    expect(Object.values(v.budget).reduce((a, b) => a + b, 0)).toBe(2);
    expect(v.budget.core).toBe(1);
    expect(v.budget.upper).toBe(1);
    expect(v.maxSessionMin).toBe(25);
    expect(v.videoFirst).toContain('core');
  });
  it('Ausgewogen: Phasenbudget, Ziel bekommt eine Einheit', () => {
    const v = variantSetup('balanced', SEASON, [], goals);
    expect(v.budget).toEqual({ ...SEASON, core: 1 });
  });
  it('Ziel-Fokus: eine Einheit mehr fürs Ziel', () => {
    const v = variantSetup('goal', SEASON, ['legs'], longTermGoals({ distance: 'k10' }, undefined, 'season'));
    expect(v.budget.zone2).toBe(2);
    expect(v.budget.legs).toBe(2);
  });
  it('Kompakt plant nichts über 25 Minuten', () => {
    const v = variantSetup('compact', SEASON, [], goals);
    const r = planDays({ ...base, prefs: { budget: v.budget }, speedBeforeClub: false, maxSessionMin: v.maxSessionMin, videoFirst: v.videoFirst });
    const s = summarize(r.days, goals);
    expect(s.sessions).toBeGreaterThan(0);
    for (const d of r.days) for (const x of d.sessions) expect(x.minutes).toBeLessThanOrEqual(25);
    expect(s.goals[0].n).toBeGreaterThan(0);
  });
  it('Auswahlzeitraum: heute bis Sonntag der Woche von übermorgen', () => {
    const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
    expect(fmt(choiceScope(new Date(2027, 0, 4)).to)).toBe('1/10'); // Mo → So
    expect(fmt(choiceScope(new Date(2027, 0, 9)).to)).toBe('1/17'); // Sa → nächster So
  });
});

describe('Vernachlässigungs-Bremse (14 Tage)', () => {
  const now = new Date(2027, 0, 20, 8);
  const goals = longTermGoals(undefined, { sprint30: 4 }, 'season');
  it('ohne geloggte Einheiten keine Bremse', () => {
    expect(neglected([], SEASON, goals, now)).toEqual([]);
  });
  it('Bereich seit ≥ 14 Tagen offen, nie geloggt zählt ab der ersten Einheit, Core ohne Budget zählt nicht', () => {
    const logs = [
      { at: new Date(2027, 0, 1, 18).toISOString(), kind: 'upper' as const },
      { at: new Date(2027, 0, 18, 18).toISOString(), kind: 'speed' as const },
      { at: new Date(2027, 0, 4, 18).toISOString(), kind: 'legs' as const },
    ];
    const n = neglected(logs, SEASON, goals, now);
    expect(n.map((x) => x.kind)).toEqual(['upper', 'zone2', 'legs']);
    expect(n.find((x) => x.kind === 'zone2')?.never).toBe(true);
    expect(n.find((x) => x.kind === 'legs')?.days).toBe(15);
  });
  it('offene Bereiche stehen in jedem Vorschlag, der Schwerpunkt verdrängt sie nicht', () => {
    const c = variantSetup('compact', SEASON, ['upper'], goals, ['legs', 'zone2']);
    expect(c.budget.speed).toBe(1); // Ziel
    expect(c.budget.legs).toBe(1);
    expect(c.budget.zone2).toBe(1);
    expect(c.budget.upper).toBe(0); // Schwerpunkt bekommt hier keinen Platz mehr
    const b = variantSetup('balanced', { ...SEASON, legs: 0 }, ['upper'], goals, ['legs']);
    expect(b.budget.legs).toBe(1);
  });
});

describe('Rumpf immer dabei (Nicks Wunsch)', () => {
  it('Kompakt enthält Rumpf, wenn er im Budget ist', () => {
    const v = variantSetup('compact', { ...SEASON, core: 1 }, ['upper'], longTermGoals(undefined, { sprint30: 4 }, 'season'));
    expect(v.budget.core).toBe(1);
    expect(v.budget.speed).toBe(1);
  });
});
