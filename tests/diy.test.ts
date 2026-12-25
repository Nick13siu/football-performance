import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import plans from '../content/plans.json';
import picks from '../content/playlistPicks.json';
import { DIY_SLOTS, diyItem, pushHeavy, slotExercises, videoSlots } from '../src/engine/diy';
import { needsTowel } from '../src/ui/videoRules';
import type { Exercise, Plan } from '../src/db/types';
import { workoutKind } from '../src/engine/weekPlan';

const EX = exercises as unknown as Exercise[];
const byId = new Map(EX.map((e) => [e.id, e]));

describe('DIY-Baukasten (Nick, 23.12.)', () => {
  it('alle Übungen der Bereiche existieren; Handtuch nur als eigenes Material (Nick, 25.12.)', () => {
    for (const k of ['upper', 'legs'] as const) for (const s of DIY_SLOTS[k]) for (const id of s.ids) {
      expect(byId.has(id), id).toBe(true);
      if (JSON.stringify(byId.get(id)).toLowerCase().includes('handtuch')) expect(byId.get(id)!.equipment, id).toContain('towel');
    }
    expect(DIY_SLOTS.upper.map((s) => s.id)).toEqual(['chest', 'back', 'shoulder', 'rear', 'arms', 'core', 'rotation', 'side', 'flex']);
    expect(DIY_SLOTS.legs.map((s) => s.id)).toEqual(['single', 'hinge', 'groin', 'calf', 'knee']);
  });
  it('Beine: Sprünge auch in der Saison wählbar, aber hinten (Nick, 24.12.)', () => {
    const single = DIY_SLOTS.legs[0];
    const season = slotExercises('legs', single, EX, undefined, 'season');
    expect(season.some((e) => e.impact === 'high')).toBe(true);
    const firstJump = season.findIndex((e) => e.impact === 'high');
    expect(season.slice(firstJump).every((e) => e.impact === 'high')).toBe(true);
    expect(slotExercises('legs', single, EX, undefined, 'holiday')[0].impact).not.toBe('high');
  });
  it('Material am Ort: ohne Kurzhanteln keine Kurzhantel-Übung', () => {
    const have = new Set(['band', 'pullup_bar']);
    for (const s of DIY_SLOTS.upper) for (const e of slotExercises('upper', s, EX, have, 'season')) expect(e.equipment.every((q) => ['band', 'pullup_bar', 'bodyweight', 'mat', 'backpack', 'pitch', 'table', 'towel'].includes(q)), e.id).toBe(true);
  });
  it('Dosierung aus der Übung, 2–4 Sätze', () => {
    const it = diyItem('upper', byId.get('pushup')!);
    expect(it.sets).toBeGreaterThanOrEqual(2);
    expect(it.sets).toBeLessThanOrEqual(4);
    expect(it.reps).toBe('15–25');
    expect(it.sets).toBe(4);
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
  it('DIY-Pläne für alle 6 Bereiche, Art passt zum Budget', () => {
    const list = (plans as Plan[]).filter((p) => p.diy);
    expect(list.map((p) => p.id).sort()).toEqual(['diy_core', 'diy_legs', 'diy_prehab', 'diy_speed', 'diy_upper', 'diy_zone2']);
    for (const p of list) expect(workoutKind({ planId: p.id } as never), p.id).toBe(p.diy);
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

import { DIY_KINDS, DIY_SLOTS as SLOTS2, DIY_VIDEO_KINDS, diyItem as item2, slotExercises as slotEx2, videoSlots as vs2 } from '../src/engine/diy';
describe('DIY für alle Bereiche (Nick, 23.12. abends)', () => {
  it('alle Übungen existieren, jeder Pflichtbereich hat in Saison und Ferien eine Übung', () => {
    for (const k of DIY_KINDS) for (const s of SLOTS2[k]) {
      for (const id of s.ids) expect(byId.has(id), `${k}/${s.id}: ${id}`).toBe(true);
      if (!s.optional) { expect(slotEx2(k, s, EX, undefined, 'season').length, `${k}/${s.id} Saison`).toBeGreaterThan(0); expect(slotEx2(k, s, EX, undefined, 'holiday').length).toBeGreaterThan(0); }
    }
  });
  it('Saison: harte Speed-/Cardio-Reize bleiben wählbar, stehen aber hinten', () => {
    const accel = SLOTS2.speed.find((s) => s.id === 'accel')!;
    const sp = slotEx2('speed', accel, EX, undefined, 'season').map((e) => e.id);
    expect(sp).toContain('sprint_10'); expect(sp.indexOf('sprint_10')).toBe(sp.length - 1);
    const z = SLOTS2.zone2.flatMap((s) => slotEx2('zone2', s, EX, undefined, 'season')).map((e) => e.id);
    expect(z).toContain('int_4x4'); expect(z.indexOf('peloton_zone2')).toBeLessThan(z.indexOf('int_4x4'));
    const zh = SLOTS2.zone2.flatMap((s) => slotEx2('zone2', s, EX, undefined, 'holiday')).map((e) => e.id);
    expect(zh).toContain('int_4x4');
  });
  it('Dosis: Cardio 1 Block, Lauf-ABC als Aufwärmen, Antritt als Sprint', () => {
    expect(item2('zone2', byId.get('peloton_zone2')!)).toMatchObject({ sets: 1, load: 'endurance' });
    expect(item2('speed', byId.get('a_skip')!).load).toBe('warmup');
    expect(item2('speed', byId.get('half_kneeling_start')!).load).toBe('sprint');
    expect(item2('core', byId.get('plank')!).load).toBe('ke');
  });
  it('Intensiv mit HIIT-/Explosiv-Videos, Cardio-Videos nur Laufen', () => {
    expect(DIY_VIDEO_KINDS.speed).toEqual(['speed']);
    expect(vs2('zone2', ['running', 'phase:break'])).toEqual(['main']);
    expect(vs2('prehab', ['muscle:quads'])).toEqual([]);
  });
});

describe('Urlaub ohne Material (Nick, 25.12.)', () => {
  it('Rücken, Schultern und hintere Schulter haben Übungen mit Tisch, Handtuch, Band oder Körpergewicht', async () => {
    const { vacationGear } = await import('../src/ui/useVacation');
    const have = vacationGear({ equipment: [] });
    for (const id of ['back', 'shoulder', 'rear']) {
      const s = DIY_SLOTS.upper.find((x) => x.id === id)!;
      expect(slotExercises('upper', s, EX, have, 'season').length, id).toBeGreaterThanOrEqual(2);
    }
  });
});
