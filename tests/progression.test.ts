import { describe, expect, it } from 'vitest';
import { parseRange, suggest } from '../src/engine/progression';
import type { Exercise, SetLog } from '../src/db/types';

const ex = (o: Partial<Exercise> = {}): Exercise => ({ id: 'x', name: 'Kurzhantel-Rudern', primary: [], secondary: [], equipment: ['dumbbells'], methods: { h: { sets: '3', reps: '8–12', rest: '90 s', intensity: 'RIR 1–3' } }, difficulty: 2, legLoad: 'none', impact: 'none', goal: '', steps: [], mistakes: [], cues: [], progression: [], sources: [], evidence: 'moderat', unit: 'reps', ...o });
const sets = (reps: number[], kg?: number): SetLog[] => reps.map((r, i) => ({ workoutId: 1, exerciseId: 'x', setIndex: i, reps: r, weightKg: kg, done: true }));

describe('Progression', () => {
  it('liest Spannen', () => {
    expect(parseRange('8–12')).toEqual({ min: 8, max: 12, unit: 'reps' });
    expect(parseRange('20–40 s je Seite')).toEqual({ min: 20, max: 40, unit: 's' });
    expect(parseRange('20–30 m')).toBeNull();
  });
  it('ohne Verlauf: Startgewicht finden', () => {
    expect(suggest(ex(), '8–12', [], 2, 'h')?.kind).toBe('start');
  });
  it('alle Sätze über der Obergrenze: Gewicht +Schritt, Hinweis bei mehr als 10 %', () => {
    const s = suggest(ex(), '8–12', sets([13, 13, 14], 12), 2, 'h')!;
    expect(s.kind).toBe('increase');
    expect(s.weightKg).toBe(14);
    expect(s.text).toContain('17 %');
  });
  it('in der Spanne: Gewicht halten', () => {
    const s = suggest(ex(), '8–12', sets([12, 11, 10], 12), 2, 'h')!;
    expect(s.kind).toBe('hold');
    expect(s.weightKg).toBe(12);
  });
  it('deutlich darunter: einen Schritt runter', () => {
    expect(suggest(ex(), '8–12', sets([6, 5, 5], 16), 2, 'h')!.weightKg).toBe(14);
  });
  it('Schnellkraft: Gewicht halten', () => {
    expect(suggest(ex(), '3–5', sets([6, 6], 10), 2, 'e')!.kind).toBe('hold');
  });
  it('Höchstgewicht: Steigerung wird auf das Maximum begrenzt', () => {
    const s = suggest(ex(), '8–12', sets([13, 13, 13], 12), 2, 'h', 13)!;
    expect(s.kind).toBe('increase');
    expect(s.weightKg).toBe(13);
  });
  it('am Höchstgewicht: mehr Wdh. statt mehr Gewicht', () => {
    const s = suggest(ex(), '8–12', sets([13, 14, 13], 13), 2, 'h', 13)!;
    expect(s.kind).toBe('maxed');
    expect(s.weightKg).toBe(13);
    expect(s.target).toBe('8–20 Wdh.');
  });
  it('RIR 0 im letzten Training: nicht steigern', () => {
    const l = sets([13, 13, 13], 12); l[2].rir = 0;
    const s = suggest(ex(), '8–12', l, 2, 'h', 13)!;
    expect(s.kind).toBe('hold');
    expect(s.weightKg).toBe(12);
  });
});

describe('Wiedereinstieg und Plateau', () => {
  const s = (w: number, reps: number[], wid = 1): SetLog[] => reps.map((r, i) => ({ workoutId: wid, exerciseId: 'x', setIndex: i, done: true, reps: r, weightKg: w }));
  it('nach mehr als 14 Tagen Pause etwa 20 % leichter', () => {
    const sg = suggest(ex(), '8–12', s(12, [13, 13, 13]), 2, 'h', 13, { daysSince: 21 })!;
    expect(sg.kind).toBe('reduce');
    expect(sg.weightKg).toBe(10);
    expect(sg.text).toContain('21 Tagen');
    expect(suggest(ex(), '8–12', s(12, [13, 13, 13]), 2, 'h', 13, { daysSince: 5 })!.kind).not.toBe('reduce');
  });
  it('3 Einheiten ohne Fortschritt: Reizwechsel-Hinweis', () => {
    const last = s(10, [9, 9, 9], 4);
    const earlier = [s(10, [9, 9, 9], 3), s(10, [9, 9, 9], 2), s(10, [10, 9, 9], 1)];
    expect(suggest(ex(), '8–12', last, 2, 'h', 13, { earlier })!.text).toContain('Reiz wechseln');
    const better = [s(10, [9, 9, 8], 3), s(10, [8, 8, 8], 2), s(10, [8, 8, 8], 1)];
    expect(suggest(ex(), '8–12', last, 2, 'h', 13, { earlier: better })!.text).not.toContain('Reiz wechseln');
  });
});
