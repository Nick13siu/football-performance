import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import picks from '../content/playlistPicks.json';
import type { Plan } from '../src/db/types';

type P = { n: number; kind?: string; videoMin?: number; hard?: boolean; gear?: string[]; needs?: string };
const PICKS = new Map((picks.picks as P[]).map((p) => [p.n, p]));
const PL = plans as unknown as Plan[];
const plan = (id: string) => PL.find((p) => p.id === id)!;

describe('Videos in Plänen (Nick, 23.12.)', () => {
  it('jedes Plan-Video existiert, hat echte Länge und geprüftes Material', () => {
    for (const p of PL) for (const v of p.videoPicks ?? []) {
      const pk = PICKS.get(v.n);
      expect(pk, `${p.id}:${v.n}`).toBeDefined();
      expect(pk!.videoMin, `${p.id}:${v.n}`).toBeGreaterThan(0);
      expect(Array.isArray(pk!.gear), `${p.id}:${v.n}`).toBe(true);
      for (const s of v.sessions ?? []) expect(p.sessions.some((x) => x.key === s), `${p.id}:${s}`).toBe(true);
    }
  });
  it('Oberkörper Aufbau hat die Kurz-Optionen Brust + Trizeps und Bizeps + Rücken', () => {
    const kurz = plan('upper_physis').videoPicks!.filter((v) => v.label === 'Kurz').map((v) => v.n).sort();
    expect(kurz).toEqual([5, 8]);
    expect(kurz.every((n) => PICKS.get(n)!.videoMin === 15)).toBe(true);
  });
  it('Beschriftungen: ruhige Mobility-Alternative, ehrliches Bein-Workout', () => {
    expect(plan('pre_activation').videoPicks![0].label).toBe('Ruhige Mobility-Alternative');
    expect(plan('legs_single').videoPicks![0].label).toBe('Alternative: Bein-Workout (34 Min)');
    expect(PICKS.get(plan('legs_single').videoPicks![0].n)!.videoMin).toBe(34);
  });
  it('Saison-Kernpläne bekommen keine harten Videos, Sprint-Einheiten kein Video', () => {
    for (const id of ['upper_physis', 'core_rotation', 'legs_light', 'knee_thigh', 'pre_activation']) for (const v of plan(id).videoPicks ?? []) expect(PICKS.get(v.n)!.hard, `${id}:${v.n}`).toBeFalsy();
    const ts = plan('speed_stages').videoPicks!.filter((v) => !v.sessions || v.sessions.includes('TS'));
    expect(ts).toEqual([]);
    expect(plan('decel_accel').videoPicks).toBeUndefined();
  });
  it('kein Plan-Titel mit Klammerzusatz', () => {
    for (const p of PL.filter((x) => !x.hidden)) expect(p.name, p.id).not.toMatch(/\(/);
  });
});
