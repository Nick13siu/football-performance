import { describe, it, expect } from 'vitest';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import equipment from '../content/equipment.json';
import sources from '../content/sources.json';
import runPlans from '../content/runPlans.json';
import type { CalendarEvent, Plan, Workout } from '../src/db/types';
import { buildLoadContext, evaluate, recommendToday } from '../src/engine/rules';

const P = plans as Plan[];
const plan = (id: string) => P.find((p) => p.id === id)!;
const ev = (type: CalendarEvent['type'], start: string): CalendarEvent => ({ source: 'manual', type, title: type, start: new Date(start).toISOString(), end: new Date(new Date(start).getTime() + 5400000).toISOString() });
const events = [ev('match', '2026-12-13T14:00'), ev('club_training', '2026-12-16T19:00'), ev('club_training', '2026-12-18T19:00'), ev('match', '2026-12-20T14:00')];

describe('Regel-Engine', () => {
  it('rät am Tag vor dem Spiel von Beinen/Explosiv ab', () => {
    const ctx = buildLoadContext(events, [], new Date('2026-12-19T10:00'));
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).toBe('avoid');
    expect(evaluate(plan('upper_physis'), undefined, ctx).verdict).toBe('caution');
    expect(evaluate(plan('core_stability'), undefined, ctx).verdict).toBe('ok');
  });
  it('Unterkörper-Tag des Upper/Lower-Plans an MD-2 vermeiden, Oberkörper-Tag ok', () => {
    const ctx = buildLoadContext(events, [], new Date('2026-12-18T09:00'));
    const ul = plan('upper_lower');
    expect(evaluate(ul, ul.sessions.find((s) => s.key === 'L'), ctx).verdict).toBe('avoid');
    expect(evaluate(ul, ul.sessions.find((s) => s.key === 'U'), ctx).verdict).not.toBe('avoid');
  });
  it('Spieltag und Tag danach', () => {
    expect(evaluate(plan('fullbody'), undefined, buildLoadContext(events, [], new Date('2026-12-20T09:00'))).verdict).toBe('avoid');
    expect(recommendToday(buildLoadContext(events, [], new Date('2026-12-14T09:00')), []).planId).toBe('recovery');
  });
  it('freier Tag mit Abstand: Beineinheit empfohlen, nach Beineinheit nicht nochmal', () => {
    const now = new Date('2026-12-15T10:00');
    expect(recommendToday(buildLoadContext(events, [], now), []).planId).toBe('upper_physis'); // morgen Vereinstraining
    const free = events.filter((e) => !e.start.startsWith('2026-12-16'));
    expect(recommendToday(buildLoadContext(free, [], now), []).planId).toBe('lower_explosive');
    const w: Workout = { title: 'Unterkörper', planId: 'lower_explosive', startedAt: '2026-12-15T09:00', finishedAt: new Date('2026-12-15T09:45').toISOString(), legLoad: 'high', impact: 'high' };
    const ctx = buildLoadContext(free, [w], now);
    expect(recommendToday(ctx, [w]).planId).toBe('upper_physis');
    expect(evaluate(plan('lower_explosive'), undefined, ctx).reasons.some((r) => r.text.includes('48 h'))).toBe(true);
  });
});

describe('Inhalte', () => {
  const eq = new Set(equipment.map((e) => e.id));
  const src = new Set(sources.map((s) => s.id));
  it('nur vorhandenes Equipment', () => { for (const e of exercises) for (const q of e.equipment) expect(eq.has(q), `${e.id}:${q}`).toBe(true); });
  it('alle Quellenverweise existieren', () => {
    for (const e of exercises) for (const s of e.sources) expect(src.has(s), `${e.id}:${s}`).toBe(true);
    for (const p of P) for (const s of p.sources) expect(src.has(s), `${p.id}:${s}`).toBe(true);
  });
  it('Laufpläne und Pläne verweisen nur auf vorhandene Übungen', () => {
    const ids = new Set(exercises.map((e) => e.id));
    for (const p of P) for (const s of p.sessions) for (const i of s.items) expect(ids.has(i.exerciseId), `${p.id}:${i.exerciseId}`).toBe(true);
    for (const rp of runPlans) { for (const w of rp.weeks) for (const r of w.runs) expect(ids.has(r.exerciseId)).toBe(true); for (const s of rp.sources) expect(src.has(s)).toBe(true); }
  });
  it('jede Übung hat mindestens 3 Technik-Hinweise', () => { for (const e of exercises) expect(e.cues.length, e.id).toBeGreaterThanOrEqual(3); });
  it('Halbmarathon-Plan: langer Lauf steigt höchstens ~25 % pro Woche', () => {
    const longs = runPlans[0].weeks.map((w) => parseFloat(w.runs.find((r) => r.exerciseId === 'long_run')!.amount));
    for (let i = 1; i < longs.length - 1; i++) expect(longs[i] / Math.max(...longs.slice(0, i))).toBeLessThanOrEqual(1.25);
  });
  it('jede Übung hat Technik, Fehler und mindestens eine Methode', () => {
    for (const e of exercises) { expect(e.steps.length).toBeGreaterThan(1); expect(e.mistakes.length).toBeGreaterThan(0); expect(Object.keys(e.methods).length).toBeGreaterThan(0); }
  });
  it('neue Pläne: Speed und Laufkraft nicht am Tag vor dem Spiel, Sprunggelenk und Mobility schon', () => {
    const ctx = buildLoadContext(events, [], new Date('2026-12-19T10:00'));
    const sp = plan('speed_stages');
    for (const s of sp.sessions) expect(evaluate(sp, s, ctx).verdict, s.key).toBe('avoid');
    expect(evaluate(plan('running_strength'), undefined, ctx).verdict).toBe('avoid');
    expect(evaluate(plan('ankle_stability'), undefined, ctx).verdict).toBe('ok');
    expect(evaluate(plan('mobility_flow'), undefined, ctx).verdict).toBe('ok');
  });
});

describe('Regel-Engine: Zusatzregeln', () => {
  it('englische Woche: Spiel vor 2 Tagen und in 2 Tagen → Beine vermeiden', () => {
    const e = [ev('match', '2026-12-13T14:00'), ev('match', '2026-12-17T19:00')];
    const ctx = buildLoadContext(e, [], new Date('2026-12-15T10:00'));
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).toBe('avoid');
  });
  it('Rückkehr nach Pause wird erkannt', () => {
    const e = [ev('club_training', '2026-11-20T19:00'), ev('club_training', '2026-12-14T19:00')];
    const ctx = buildLoadContext(e, [], new Date('2026-12-15T10:00'));
    expect(ctx.returnAfterBreakDays).toBe(24);
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).not.toBe('ok');
  });
  it('eigener Termin mit starker Beinbelastung morgen und Klausur morgen', () => {
    const run: CalendarEvent = { ...ev('other', '2026-12-16T10:00'), title: 'Volkslauf', legLoad: 'high' };
    const exam: CalendarEvent = { ...ev('exam', '2026-12-16T08:00'), title: 'Mathe-Klausur' };
    const ctx = buildLoadContext([run, exam], [], new Date('2026-12-15T10:00'));
    expect(ctx.legEventTomorrow).toBe('Volkslauf');
    expect(ctx.examTomorrow).toBe('Mathe-Klausur');
    expect(evaluate(plan('lower_explosive'), undefined, ctx).verdict).not.toBe('ok');
  });
  it('vergangener Termin mit Beinbelastung zählt für die 48-h-Regel', () => {
    const run: CalendarEvent = { ...ev('other', '2026-12-14T10:00'), title: 'Schulsport', legLoad: 'high' };
    const ctx = buildLoadContext([run], [], new Date('2026-12-15T10:00'));
    expect(ctx.recentWorkouts.length).toBe(1);
  });
});

describe('48-h-Regel nach Uhrzeit', () => {
  it('hartes Vereinstraining Do bis 21:30 zählt Sa 9:30 noch (36 h)', () => {
    const tr: CalendarEvent = { id: 7, source: 'spielerplus', type: 'club_training', title: 'Training', start: new Date('2027-01-07T20:00').toISOString(), end: new Date('2027-01-07T21:30').toISOString() };
    const tl = [{ eventId: 7, date: '2027-01-07', kind: 'club_training' as const, minutes: 90, rpe: 8, savedAt: '' }];
    const ctx = buildLoadContext([tr], [], new Date('2027-01-09T09:30'), undefined, undefined, tl);
    expect(evaluate(plan('lower_explosive'), undefined, ctx).reasons.some((r) => r.text.includes('48 h'))).toBe(true);
    const later = buildLoadContext([tr], [], new Date('2027-01-09T22:00'), undefined, undefined, tl);
    expect(evaluate(plan('lower_explosive'), undefined, later).reasons.some((r) => r.text.includes('48 h'))).toBe(false);
  });
});
