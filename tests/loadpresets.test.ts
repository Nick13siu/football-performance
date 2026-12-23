import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import type { Exercise, MethodKey } from '../src/db/types';
import { checkDose, kindFor, parseRange, PRESETS, restFor } from '../src/engine/loadPresets';

const EX = exercises as unknown as Exercise[];

describe('Belastungsvorlagen', () => {
  it('liest Pausen und Sätze', () => {
    expect(parseRange('60–90 s')).toEqual([60, 90]);
    expect(parseRange('2–3 Min')).toEqual([120, 180]);
    expect(parseRange('1,5 Min')).toEqual([90, 90]);
    expect(parseRange('3–4')).toEqual([3, 4]);
  });
  it('Nicks Vorgaben stehen so in den Vorlagen', () => {
    expect(PRESETS.hyp.sets).toEqual([3, 4]);
    expect(PRESETS.ik.rest).toEqual([180, 240]);
    expect(PRESETS.contrast.rest).toEqual([150, 180]);
    expect(PRESETS.ke.rest).toEqual([30, 60]);
    expect(PRESETS.iso.rest).toEqual([45, 60]);
    expect(PRESETS.ik.info).toContain('Lehrbuch-IK: 85–100 %, 1–5 Wdh., 3–5 Min. Pause.');
  });
  it('große Übungen 90–120 s, kleine 60–90 s Pause', () => {
    const get = (id: string) => EX.find((e) => e.id === id)!;
    expect(restFor(get('goblet_squat'), 'hyp')).toEqual([90, 120]);
    expect(restFor(get('db_curl'), 'hyp')).toEqual([60, 90]);
  });
  it('jede Übungsdosis hält die Vorlage ein', () => {
    const bad: string[] = [];
    for (const e of EX) for (const [m, d] of Object.entries(e.methods)) {
      const issues = checkDose(e, m as MethodKey, d!);
      if (issues.length) bad.push(`${e.id}:${m} ${issues.join(', ')}`);
    }
    expect(bad).toEqual([]);
  });
  it('Drills und Ausdauer haben keine Vorlage', () => {
    expect(kindFor({ id: 'a_skip', impact: 'low' }, 'e')).toBeNull();
    expect(kindFor({ id: 'int_4x4', impact: 'low' }, 'r')).toBeNull();
  });
  it('keine Handtuch-Übungen', () => {
    const towel = EX.filter((e) => JSON.stringify(e).includes('Handtuch')).map((e) => e.id);
    expect(towel).toEqual([]);
  });
});
