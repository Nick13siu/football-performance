import { describe, expect, it } from 'vitest';
import { durationVideos, exercisesFor, DURATIONS, type DiyVideo } from '../src/engine/diy';

const v = (n: number, min: number, use: string[], extra: Partial<DiyVideo> = {}): DiyVideo => ({ n, kind: 'upper', min, use, diy: use.includes('muscle:legs') ? ['legs'] : ['upper'], ...extra });
const all = [
  v(1, 30, ['muscle:chest', 'muscle:back', 'muscle:shoulders']),
  v(2, 15, ['muscle:chest', 'muscle:triceps']),
  v(3, 10, ['muscle:back']),
  v(4, 45, ['muscle:chest', 'muscle:back', 'muscle:shoulders', 'muscle:core']),
  v(5, 20, ['muscle:chest', 'muscle:back'], { hard: true }),
  v(6, 20, ['muscle:legs', 'muscle:chest']),
];

describe('DIY nach Dauer (Nick, 24.12.)', () => {
  it('Videos nur, wenn sie je Video geprüft zur Art passen (keine Hüft-Stabilität im Oberkörper)', async () => {
    const picks = (await import('../content/playlistPicks.json')).default.picks as DiyVideo[];
    const up = durationVideos('upper', picks, 45, () => true, false).map((x) => x.n);
    expect(up).not.toContain(48); expect(up).not.toContain(17); expect(up).not.toContain(14);
    for (const x of durationVideos('upper', picks, 45, () => true, false)) expect(x.diy).toContain('upper');
    for (const k of ['legs', 'speed', 'zone2', 'prehab'] as const) for (const x of durationVideos(k, picks, 45, () => true, false)) expect(x.diy).toContain(k);
    expect(durationVideos('speed', picks, 30, () => true, false).map((x) => x.n)).toEqual(expect.arrayContaining([10, 28]));
  });
  it('bietet die sechs Dauern', () => expect([...DURATIONS]).toEqual([10, 15, 20, 25, 30, 45]));
  it('nur Videos, die in die Zeit passen', () => {
    for (const m of DURATIONS) for (const x of durationVideos('upper', all, m, () => true, false)) expect(x.min!).toBeLessThanOrEqual(m);
    expect(durationVideos('upper', all, 10, () => true, false).map((x) => x.n)).toEqual([3]);
  });
  it('Oberkörper: kein Video mit Beinen', () => {
    expect(durationVideos('upper', all, 45, () => true, false).some((x) => x.n === 6)).toBe(false);
  });
  it('Saison: harte Videos hinten', () => {
    const r = durationVideos('upper', all, 20, () => true, true);
    expect(r[r.length - 1].n).toBe(5);
  });
  it('30 Min: Video um 20 Min vor dem 30-Min-Video, Platz für Ergänzungen', () => {
    const r = durationVideos('upper', all, 30, () => true, false);
    expect(r.findIndex((x) => x.n === 2)).toBeLessThan(r.findIndex((x) => x.n === 1));
  });
  it('Ergänzungen nach Restzeit, ohne Video mindestens eine', () => {
    expect(exercisesFor(30, 15)).toBe(2);
    expect(exercisesFor(15, 15)).toBe(0);
    expect(exercisesFor(10, 0)).toBe(1);
    expect(exercisesFor(45, 0)).toBe(7);
  });
});
