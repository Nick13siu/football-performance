import { describe, expect, it } from 'vitest';
import { coachBriefing, hoursSinceHardLegs } from '../src/engine/briefing';
import { suggest } from '../src/engine/progression';
import type { LoadContext } from '../src/engine/rules';
import type { PlanDay, PlannedSession } from '../src/engine/weekPlan';
import type { CalendarEvent, Exercise } from '../src/db/types';
import exercises from '../content/exercises.json';

const now = new Date(2027, 0, 7, 7, 30); // Do
const at = (d: number, h: number): string => new Date(2027, 0, 7 + d, h, 0).toISOString();
const ev = (type: CalendarEvent['type'], d: number, h: number, id = d * 100 + h): CalendarEvent => ({ id, source: 'manual', type, title: type, start: at(d, h), end: at(d, h + 2) });
const ctx = (o: Partial<LoadContext['day']> = {}, x: Partial<LoadContext> = {}): LoadContext => ({ day: { date: '2027-01-07', eventsToday: [], ...o }, clubTrainingToday: false, clubTrainingTomorrow: false, recentWorkouts: [], now, ...x });
const day = (o: Partial<PlanDay> = {}): PlanDay => ({ date: now, key: '2027-01-07', weekKey: 'w', sessions: [], doneTitles: [], ...o });
const sess = (o: Partial<PlannedSession>): PlannedSession => ({ title: 'x', planId: 'p', sessionKey: 'A', kind: 'upper', minutes: 30, verdict: 'ok', reasons: [], ...o });
const sentences = (t: string) => t.replace(/z\. B\./g, 'zB').split(/(?<=[.!?])\s+/).filter(Boolean).length;
const check = (b: ReturnType<typeof coachBriefing>) => { for (const t of [b.what, b.why, b.food]) expect(sentences(t), t).toBeLessThanOrEqual(3); expect(b.reason.split(/\s+/).filter((w) => w !== '➔').length, b.reason).toBeLessThanOrEqual(10); expect(b.head.length, b.head).toBeLessThanOrEqual(60); };

describe('Coach-Karte', () => {
  it('MD-3: Speed vor dem Teamtraining, Beine frisch, Schlaf gut', () => {
    const club = ev('club_training', 0, 18);
    const match = ev('match', 3, 15);
    const b = coachBriefing({ now, day: day({ club, sessions: [sess({ title: 'Schnelligkeit vor dem Training', planId: 'speed_pre_training', kind: 'speed', minutes: 30 })] }), ctx: ctx({ daysToMatch: 3, nextMatch: match, matchdayTag: 'MD-3' }, { clubTrainingToday: true }), checkin: { date: '2027-01-07', sleepHours: 8.5, illness: 'none', complaints: [], savedAt: '' }, hoursSinceHardLegs: 60 });
    expect(b.what).toContain('direkt vor deinem Teamtraining um 18:00 Uhr');
    expect(b.why).toContain('über 48 h');
    expect(b.why).toContain('Schlaf war gut');
    expect(b.why).toContain('Sonntag');
    expect(b.food).toContain('14:30');
    expect(b.food).toContain('Shake');
    expect(b.food).not.toMatch(/\d\s?g\b/);
    check(b);
  });
  it('MD+1: Regeneration mit Spielminuten, Ernährung ohne Grammangaben', () => {
    const b = coachBriefing({ now, day: day({ fixed: { title: 'Regeneration', planId: 'recovery', sessionKey: 'A', text: 'Tag nach dem Spiel: lockere Bewegung, z. B. 20–30 Min Peloton locker und Mobility. Oberkörper nur, wenn du dich frisch fühlst.' } }), ctx: ctx({ daysSinceMatch: 1, matchdayTag: 'MD+1' }, { lastMatchMinutes: 85 }) });
    expect(b.what).toContain('Peloton');
    expect(b.why).toContain('85 Spielminuten');
    expect(b.food).toContain('Eiweiß');
    expect(b.food).not.toMatch(/g\/kg|\d\s?g\b/);
    expect(b.fixedPlan?.planId).toBe('recovery');
    check(b);
  });
  it('Spieltag: Anstoßzeit und Mahlzeit 3,5 h vorher', () => {
    const match = ev('match', 0, 15);
    const b = coachBriefing({ now, day: day({ match }), ctx: ctx({ daysToMatch: 0, matchdayTag: 'MD' }) });
    expect(b.what).toContain('15:00');
    expect(b.food).toContain('11:30');
    check(b);
  });
  it('krank: kein Training', () => {
    const b = coachBriefing({ now, day: day({ sessions: [sess({})] }), ctx: ctx({}, { readiness: { level: 'sick', factors: [], noTraining: true, maxIntensity: 'niedrig', avoidLegHeavy: true, avoidImpact: true, returnAfterIllness: false, complaints: [] } }) });
    expect(b.what).toContain('Kein Training');
  });
  it('Ruhetag ohne Termine', () => {
    const b = coachBriefing({ now, day: day(), ctx: ctx() });
    expect(b.what).toContain('Ruhetag');
    expect(b.food).toContain('Gemüse');
    check(b);
  });
  it('Stunden seit harter Beinbelastung: Spiel oder hartes Training', () => {
    const m = ev('match', -3, 15);
    const hard = ev('club_training', -1, 18, 9);
    expect(hoursSinceHardLegs(now, [m], [], new Map(), (e) => e.type)).toBe(Math.floor((now.getTime() - new Date(m.end).getTime()) / 3600e3));
    expect(hoursSinceHardLegs(now, [m, hard], [], new Map([[9, 'hard']]), (e) => e.type)).toBe(Math.floor((now.getTime() - new Date(hard.end).getTime()) / 3600e3));
  });
});

describe('Steigerung mit Kurzsatz', () => {
  const ex = (exercises as unknown as Exercise[]).find((e) => e.id === 'goblet_squat')!;
  const set = (kg: number, reps: number) => ({ workoutId: 1, exerciseId: ex.id, setIndex: 0, weightKg: kg, reps, done: true, at: '' });
  it('alle Sätze über der Spanne ➔ mehr Gewicht mit Nutzen', () => {
    const s = suggest(ex, '8–12', [set(12, 13), set(12, 13), set(12, 13)], 2, 'h', 20)!;
    expect(s.kind).toBe('increase');
    expect(s.short).toBe('↑ 14 kg · zuletzt 3×13');
    expect(s.text).toContain('Antritt');
  });
  it('Wiedereinstieg nach 16 Tagen ➔ −20 %', () => {
    const s = suggest(ex, '8–12', [set(12, 13)], 2, 'h', 20, { daysSince: 16 })!;
    expect(s.short).toContain('16 Tage Pause');
    expect(s.short).toContain('−20 %');
  });
});
