import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import type { Exercise, Plan } from '../src/db/types';
import { scaleSession } from '../src/engine/scalePlan';
import { alternatives } from '../src/engine/swap';
import { prepStage, prepWeek } from '../src/engine/phase';
import type { CalendarEvent } from '../src/db/types';

const EX = exercises as unknown as Exercise[];
const P = (id: string) => (plans as unknown as Plan[]).find((p) => p.id === id)!;

describe('Skalierung (Zeit, Ampel, Ort)', () => {
  const kontrast = P('lower_explosive').sessions[0];
  it('Krank oder Antibiotika: 0 %', () => {
    const r = scaleSession(kontrast, EX, { readiness: { level: 'sick', noTraining: true } });
    expect(r.items).toEqual([]);
    expect(r.blocked).toBeTruthy();
  });
  it('Rot: nur Mobility', () => {
    expect(scaleSession(kontrast, EX, { readiness: { level: 'red', noTraining: false } }).blocked).toContain('Mobility');
  });
  it('Gelb: keine Sprünge, Sprints, IK oder Kontrast, −30 % Sätze', () => {
    const up = P('upper_physis').sessions[0];
    const r = scaleSession(up, EX, { readiness: { level: 'yellow', noTraining: false } });
    const pull = r.items.find((i) => i.exerciseId === 'pullup')!;
    expect(pull.sets).toBe(3); // 4 × 0,7 = 2,8 → 3
    const k = scaleSession(kontrast, EX, { readiness: { level: 'yellow', noTraining: false } });
    expect(k.items.every((i) => !['plyo', 'sprint', 'ik', 'contrast'].includes(i.load ?? ''))).toBe(true);
    const max = scaleSession(P('max_home').sessions[0], EX, { readiness: { level: 'yellow', noTraining: false } });
    expect(max.items.some((i) => i.load === 'ik')).toBe(false);
  });
  it('Grün: unverändert', () => {
    const r = scaleSession(kontrast, EX, { readiness: { level: 'green', noTraining: false } });
    expect(r.items.length).toBe(kontrast.items.length);
  });
  it('Zeit: erst optionale Übungen weg, Pflicht bleibt', () => {
    const up = P('upper_physis');
    const r = scaleSession(up.sessions[0], EX, { minutes: 30, planMinutes: up.durationMin });
    expect(r.items.some((i) => i.exerciseId === 'db_curl')).toBe(false);
    expect(r.items.some((i) => i.exerciseId === 'pullup')).toBe(true);
    expect(r.minutes).toBeLessThanOrEqual(35);
    const r15 = scaleSession(up.sessions[0], EX, { minutes: 15, planMinutes: up.durationMin });
    expect(r15.minutes).toBeLessThanOrEqual(18);
    expect(r15.items.length).toBeGreaterThan(0);
  });
  it('Ort ohne Kurzhanteln: Ersatz mit Band oder Körpergewicht', () => {
    const r = scaleSession(P('upper_physis').sessions[0], EX, { have: new Set(['pullup_bar', 'band']) });
    const row = r.items.find((i) => i.swappedFrom === 'db_row');
    expect(row).toBeDefined();
    expect(EX.find((e) => e.id === row!.exerciseId)!.equipment.every((q) => ['bodyweight', 'mat', 'band', 'backpack'].includes(q))).toBe(true);
  });
  it('Reihenfolge bleibt nach dem Skalieren erhalten', () => {
    const r = scaleSession(P('speed_stages').sessions[0], EX, { minutes: 15, planMinutes: 35 });
    const ids = P('speed_stages').sessions[0].items.map((i) => i.exerciseId);
    const idx = r.items.map((i) => ids.indexOf(i.exerciseId));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });
});

describe('Tausch und Vorbereitung', () => {
  it('„Andere Übung“: gleiche Muskeln, nicht mehr Beinbelastung', () => {
    const bss = EX.find((e) => e.id === 'bss')!;
    const alts = alternatives(bss, EX, 'other');
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.every((a) => a.primary.some((m) => bss.primary.includes(m)))).toBe(true);
  });
  it('Vorbereitung: Woche 1–2 früh, 3–4 Mitte, ab 5 spät', () => {
    expect([1, 2, 3, 4, 5, 7].map(prepStage)).toEqual(['EARLY', 'EARLY', 'MID', 'MID', 'LATE', 'LATE']);
    const ev = (d: string): CalendarEvent => ({ source: 'manual', type: 'club_training', title: 't', start: `${d}T18:00:00`, end: `${d}T20:00:00` });
    const events = [ev('2026-12-10'), ev('2027-01-05'), ev('2027-01-08'), ev('2027-01-12'), ev('2027-01-19')];
    expect(prepWeek(events, new Date('2027-01-06T12:00:00'))).toBe(1);
    expect(prepWeek(events, new Date('2027-01-20T12:00:00'))).toBe(3);
  });
});
