import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import picks from '../content/playlistPicks.json';
import type { Exercise } from '../src/db/types';
import { DIY_KINDS, DIY_SLOTS, DIY_VIDEO_KINDS, TOP_N, coveredSlots, frameVideos, gapSlots, slotExercises, type DiyVideo } from '../src/engine/diy';

const EX = exercises as unknown as Exercise[];
const V = (picks.picks as unknown as DiyVideo[]);
const byN = (n: number) => V.find((v) => v.n === n)!;
const all = () => true;

describe('DIY-Rahmen: Video-Basis + Lücken füllen (Nick, 24.12.)', () => {
  it('1 langes Video: ab 25 Min, 2 kurze: bis 20 Min', () => {
    for (const v of frameVideos('upper', V, 'long', all, false)) expect(v.min!).toBeGreaterThanOrEqual(25);
    for (const v of frameVideos('upper', V, 'short', all, false)) expect(v.min!).toBeLessThanOrEqual(20);
    expect(frameVideos('upper', V, 'none', all, false)).toEqual([]);
    for (const v of frameVideos('speed', V, 'long', all, false)) expect(v.diy).toContain('speed');
  });
  it('Push Day deckt Brust/Schulter/Arme ab, Lücken bleiben Rücken, hintere Schulter, Rumpf', () => {
    const push = byN(19);
    const cov = coveredSlots('upper', [push]);
    expect(cov.has('chest')).toBe(true); expect(cov.has('shoulder')).toBe(true);
    const gaps = gapSlots('upper', [push]).filter((s) => !s.optional).map((s) => s.id);
    expect(gaps).toEqual(expect.arrayContaining(['back', 'rear', 'core']));
    expect(gaps).not.toContain('chest');
    for (const id of gaps) expect(slotExercises('upper', DIY_SLOTS.upper.find((s) => s.id === id)!, EX, undefined, 'season').length).toBeGreaterThan(0);
  });
  it('lange Videos sortiert nach Abdeckung der Pflichtbereiche', () => {
    const l = frameVideos('upper', V, 'long', all, false);
    const req = DIY_SLOTS.upper.filter((s) => !s.optional).map((s) => s.id);
    const cov = (v: DiyVideo) => [...coveredSlots('upper', [v])].filter((id) => req.includes(id)).length;
    for (let i = 1; i < l.length; i++) expect(cov(l[i - 1])).toBeGreaterThanOrEqual(cov(l[i]));
  });
  it('Material zählt: ohne passendes Gerät kein Video', () => {
    expect(frameVideos('upper', V, 'long', () => false, false)).toEqual([]);
  });
  it('3 Möglichkeiten je Pflichtbereich (mit vollem Material), wirksamste zuerst', () => {
    expect(TOP_N).toBe(3);
    for (const k of DIY_KINDS) for (const s of DIY_SLOTS[k].filter((x) => !x.optional)) {
      const n = slotExercises(k, s, EX, undefined, 'holiday').length;
      expect(n, `${k}/${s.id}`).toBeGreaterThanOrEqual(Math.min(3, s.ids.length));
    }
    expect(DIY_SLOTS.upper.find((s) => s.id === 'chest')!.ids[0]).toBe('weighted_pushup');
    expect(DIY_SLOTS.core.find((s) => s.id === 'front')!.ids.slice(0, 2)).toEqual(['ab_wheel', 'ab_wheel_pause']);
  });
  it('jede Art mit Videos hat für lang oder kurz mindestens 3 Videos', () => {
    for (const k of DIY_KINDS.filter((x) => DIY_VIDEO_KINDS[x].length)) {
      const n = frameVideos(k, V, 'long', all, false).length + frameVideos(k, V, 'short', all, false).length;
      expect(n, k).toBeGreaterThanOrEqual(3);
    }
  });
});
