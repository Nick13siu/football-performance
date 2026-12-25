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
  it('Handtuch-Übungen nur mit Material „towel“ (Nick, 25.12.: alle möglichen Übungen freischalten)', () => {
    const towel = EX.filter((e) => JSON.stringify(e).includes('Handtuch')).map((e) => e.id);
    expect(towel.sort()).toEqual(['towel_pull_apart', 'towel_pulldown_iso', 'towel_row']);
    for (const id of towel) expect(EX.find((e) => e.id === id)!.equipment).toContain('towel');
  });
});

import plans from '../content/plans.json';
import type { Plan } from '../src/db/types';
import { checkPlan, contactsOf } from '../src/engine/loadPresets';
describe('Pläne halten die Vorlagen ein', () => {
  const PL = plans as unknown as Plan[];
  const exMap = new Map(EX.map((e) => [e.id, e]));
  it('Vorlage, Reihenfolge und max. 60 Bodenkontakte', () => {
    expect(PL.flatMap((p) => checkPlan(p, exMap))).toEqual([]);
  });
  it('jede Übung in einem Plan existiert', () => {
    const missing = PL.flatMap((p) => p.sessions.flatMap((s) => s.items.map((i) => i.exerciseId))).filter((id) => !exMap.has(id));
    expect(missing).toEqual([]);
  });
  it('zählt Kontakte je Bein doppelt', () => {
    expect(contactsOf({ exerciseId: 'sl_hops', sets: 2, reps: '5 je Bein', rest: '2 Min', load: 'plyo' })).toBe(20);
  });
  it('Kontrast-Fehler wird erkannt', () => {
    const p: Plan = { id: 'x', name: 'x', method: 'explosive', goal: '', durationMin: 10, intensity: 'hoch', legLoad: 'high', impact: 'high', recovery: '', sources: [], sessions: [{ key: 'A', name: 'A', items: [
      { exerciseId: 'bss', sets: 3, reps: '5', rest: '20 s', load: 'contrast' },
      { exerciseId: 'goblet_squat', sets: 3, reps: '10', rest: '90 s', load: 'hyp' },
      { exerciseId: 'box_jump', sets: 3, reps: '3', rest: '2 Min', load: 'plyo' },
    ] }] };
    const out = checkPlan(p, exMap);
    expect(out.some((x) => x.includes('Kontrast ohne'))).toBe(true);
    expect(out.some((x) => x.includes('Reihenfolge'))).toBe(true);
  });
  it('sichtbare Pläne haben eine Kategorie, zusammengelegte ein Ziel', () => {
    for (const p of PL) {
      expect(p.category, p.id).toBeTruthy();
      if (p.hidden) expect(PL.some((q) => q.id === p.mergedInto && !q.hidden), p.id).toBe(true);
    }
  });
});
