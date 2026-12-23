import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import plans from '../content/plans.json';
import picks from '../content/playlistPicks.json';
import { DIY_SLOTS, diyItem, pushHeavy, slotExercises, videoSlots } from '../src/engine/diy';
import { needsTowel } from '../src/ui/videoRules';
import type { Exercise, Plan } from '../src/db/types';

const EX = exercises as unknown as Exercise[];
const byId = new Map(EX.map((e) => [e.id, e]));

describe('DIY-Baukasten (Nick, 23.12.)', () => {
  it('alle Übungen der Bereiche existieren, keine Handtuch-Übung', () => {
    for (const k of ['upper', 'legs'] as const) for (const s of DIY_SLOTS[k]) for (const id of s.ids) {
      expect(byId.has(id), id).toBe(true);
      expect(JSON.stringify(byId.get(id)).toLowerCase()).not.toContain('handtuch');
    }
    expect(DIY_SLOTS.upper.map((s) => s.id)).toEqual(['chest', 'back', 'shoulder', 'rear', 'arms', 'core']);
    expect(DIY_SLOTS.legs.map((s) => s.id)).toEqual(['single', 'hinge', 'groin', 'calf', 'knee']);
  });
  it('Beine in der Saison ohne Sprünge, in den Ferien mit', () => {
    const single = DIY_SLOTS.legs[0];
    expect(slotExercises('legs', single, EX, undefined, 'season').some((e) => e.impact === 'high')).toBe(false);
    expect(slotExercises('legs', single, EX, undefined, 'holiday').some((e) => e.impact === 'high')).toBe(true);
  });
  it('Material am Ort: ohne Kurzhanteln keine Kurzhantel-Übung', () => {
    const have = new Set(['band', 'pullup_bar']);
    for (const s of DIY_SLOTS.upper) for (const e of slotExercises('upper', s, EX, have, 'season')) expect(e.equipment.every((q) => ['band', 'pullup_bar', 'bodyweight', 'mat', 'backpack', 'pitch'].includes(q)), e.id).toBe(true);
  });
  it('Dosierung aus der Übung, 2–4 Sätze', () => {
    const it = diyItem('upper', byId.get('pushup')!);
    expect(it.sets).toBeGreaterThanOrEqual(2);
    expect(it.sets).toBeLessThanOrEqual(4);
    expect(it.reps).toBe('10–20');
  });
  it('Video deckt zwei Bereiche ab (Brust + Trizeps → Brust, Arme)', () => {
    const v5 = (picks.picks as { n: number; use: string[] }[]).find((p) => p.n === 5)!;
    expect(videoSlots('upper', v5.use)).toEqual(['chest', 'arms']);
  });
  it('Push-Übergewicht erkannt, ausgeglichen nicht', () => {
    expect(pushHeavy({ chest: { type: 'ex', id: 'pushup' }, shoulder: { type: 'ex', id: 'pike_pushup' } }, new Set())).toBe(true);
    expect(pushHeavy({ chest: { type: 'ex', id: 'pushup' }, back: { type: 'ex', id: 'pullup' } }, new Set())).toBe(false);
  });
  it('Handtuch-Videos werden erkannt (Pull Day ja, Leg Day „optional“ nein)', () => {
    const P = picks.picks as { n: number; needs?: string }[];
    expect(needsTowel(P.find((p) => p.n === 20) as never)).toBe(true);
    expect(needsTowel(P.find((p) => p.n === 22) as never)).toBe(false);
  });
  it('DIY-Pläne existieren und zählen als Oberkörper/Beine', () => {
    const ids = (plans as Plan[]).filter((p) => p.diy).map((p) => p.id);
    expect(ids.sort()).toEqual(['diy_legs', 'diy_upper']);
  });
});

import { videoGear, videoGearOk } from '../src/ui/videoRules';
describe('Handtuch-Videos mit Band (Nick, 23.12. abends)', () => {
  const P = picks.picks as never[];
  const pull = (P as { n: number }[]).find((p) => p.n === 20) as never;
  it('Pull Day braucht das Band statt Handtuch', () => {
    expect(videoGear(pull)).toContain('band');
    expect(videoGearOk(pull, new Set(['band']))).toBe(true);
    expect(videoGearOk(pull, new Set(['dumbbells']))).toBe(false);
  });
});
