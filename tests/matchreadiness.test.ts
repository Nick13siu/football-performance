import { describe, expect, it } from 'vitest';
import { calculateReadiness, THRESHOLDS, WEIGHTS } from '../src/engine/matchReadiness';
import { assessReadiness } from '../src/engine/readiness';
import { MUSCLES, type Light, type MuscleId } from '../src/engine/muscleLoad';
import type { CheckIn } from '../src/db/types';

const day = '2027-01-16';
const ci = (p: Partial<CheckIn> = {}): CheckIn => ({ date: day, sleepHours: 8.5, sleepQuality: 5, fatigue: 1, soreness: 1, wellbeing: 5, illness: 'none', complaints: [], savedAt: '', ...p });
const muscles = (light: Light = 'green', over: Partial<Record<MuscleId, Light>> = {}) => new Map(MUSCLES.map((m) => [m.id, { light: over[m.id] ?? light }]));
const top = (p: Partial<CheckIn> = {}, extra = {}) => {
  const c = ci(p);
  return calculateReadiness({ readiness: assessReadiness(c, []), checkin: c, hrDelta: 0, muscles: muscles(), hoursSinceHardLegs: 96, ...extra });
};

describe('Match-Readiness (Planungsregel der App)', () => {
  it('Gewichte ergeben 1', () => expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1));
  it('Top-Zustand: Bereit, nahe 100', () => {
    const r = top();
    expect(r.state).toBe('ready'); expect(r.label).toBe('Bereit'); expect(r.score!).toBeGreaterThanOrEqual(95); expect(r.provisional).toBe(false);
  });
  it('wenig Schlaf (5 h): Check-in gelb → höchstens 69', () => {
    const r = top({ sleepHours: 5 });
    expect(r.score!).toBeLessThanOrEqual(THRESHOLDS.capYellow);
    expect(r.state).toBe('moderate');
    expect(r.parts.find((p) => p.id === 'checkin')!.value).toBe('5 h Schlaf');
  });
  it('Ruhepuls +7 bpm: Teilwert deutlich unten, Gesamt gekappt (Check-in gelb)', () => {
    const c = ci({ restingHr: 62 });
    const prev = [1, 2, 3, 4, 5, 6].map((d) => ({ ...ci(), date: `2027-01-${String(16 - d).padStart(2, '0')}`, restingHr: 55 }));
    const rd = assessReadiness(c, prev);
    expect(rd!.level).toBe('yellow');
    const r = calculateReadiness({ readiness: rd, checkin: c, hrDelta: 7, muscles: muscles(), hoursSinceHardLegs: 96 });
    expect(r.parts.find((p) => p.id === 'hr')!.score!).toBeLessThanOrEqual(40);
    expect(r.score!).toBeLessThanOrEqual(69);
  });
  it('MD+1 nach hartem Spiel: Beine rot, Belastung höchstens 50 → nicht Bereit', () => {
    const legsRed = muscles('green', { quads: 'red', hamstrings: 'red', glutes: 'red', calves: 'red', adductors: 'yellow' });
    const c = ci({ soreness: 3, fatigue: 3 });
    const r = calculateReadiness({ readiness: assessReadiness(c, []), checkin: c, hrDelta: 1, muscles: legsRed, hoursSinceHardLegs: 18, daysSinceMatch: 1, lastTeam: { srpe: 90 * 8, hoursAgo: 18 } });
    expect(r.parts.find((p) => p.id === 'load')!.score!).toBeLessThanOrEqual(50);
    expect(r.state).not.toBe('ready');
  });
  it('fehlender Check-in: vorläufig, Gewichte umverteilt', () => {
    const r = calculateReadiness({ hrDelta: 0, muscles: muscles(), hoursSinceHardLegs: 96 });
    expect(r.provisional).toBe(true);
    expect(r.parts.find((p) => p.id === 'checkin')!.score).toBeNull();
    expect(r.score).toBe(100);
  });
  it('fehlender Ruhepuls: Gewicht umverteilt, kein Abzug', () => {
    const c = ci();
    const r = calculateReadiness({ readiness: assessReadiness(c, []), checkin: c, hrDelta: null, muscles: muscles(), hoursSinceHardLegs: 96 });
    expect(r.parts.find((p) => p.id === 'hr')!.score).toBeNull();
    expect(r.score!).toBeGreaterThanOrEqual(95);
  });
  it('Check-in rot: höchstens 39 (Schonen)', () => {
    const c = ci({ pain: 7, complaints: ['knee'] });
    const rd = assessReadiness(c, []);
    expect(rd!.level).toBe('red');
    const r = calculateReadiness({ readiness: rd, checkin: c, hrDelta: 0, muscles: muscles(), hoursSinceHardLegs: 96 });
    expect(r.score!).toBeLessThanOrEqual(THRESHOLDS.capRed); expect(r.state).toBe('rest'); expect(r.label).toBe('Schonen');
  });
  it('krank: Pause ohne Prozentzahl', () => {
    const c = ci({ illness: 'fever' });
    const r = calculateReadiness({ readiness: assessReadiness(c, []), checkin: c, hrDelta: 0, muscles: muscles() });
    expect(r.state).toBe('pause'); expect(r.score).toBeNull(); expect(r.label).toBe('Pause');
  });
  it('Antibiotika aktiv: Pause, auch ohne Check-in', () => {
    const rd = assessReadiness({ date: day, illness: 'none', complaints: [], savedAt: '' }, [], [], { active: true, restDays: 3 });
    const r = calculateReadiness({ readiness: rd, hrDelta: null, muscles: muscles() });
    expect(r.state).toBe('pause'); expect(r.score).toBeNull(); expect(r.provisional).toBe(true);
  });
  it('Schwellen: 75 Bereit, 45 Mäßig, darunter Schonen', async () => {
    const { stateFor } = await import('../src/engine/matchReadiness');
    expect(stateFor(75)).toBe('ready'); expect(stateFor(74)).toBe('moderate'); expect(stateFor(45)).toBe('moderate'); expect(stateFor(44)).toBe('rest');
  });
});
