import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import plans from '../content/plans.json';
import sources from '../content/sources.json';
import equipment from '../content/equipment.json';
import groups from '../content/muscleGroups.json';
import { exerciseNotes } from '../src/engine/history';
import type { Exercise } from '../src/db/types';

const src = new Set(sources.map((s) => s.id));
const ex = new Set(exercises.map((e) => e.id));

describe('Inhalte', () => {
  it('alle Verweise sind gültig', () => {
    const eq = new Set(equipment.map((e) => e.id));
    const mg = new Set(groups.map((g) => g.id));
    for (const e of exercises) {
      e.sources.forEach((s) => expect(src.has(s), `${e.id}: ${s}`).toBe(true));
      e.equipment.forEach((q) => expect(eq.has(q), `${e.id}: ${q}`).toBe(true));
      [...e.primary, ...e.secondary].forEach((m) => expect(mg.has(m), `${e.id}: ${m}`).toBe(true));
    }
    for (const p of plans) {
      p.sources.forEach((s) => expect(src.has(s), `${p.id}: ${s}`).toBe(true));
      p.sessions.forEach((s) => s.items.forEach((i) => expect(ex.has(i.exerciseId), `${p.id}: ${i.exerciseId}`).toBe(true)));
    }
  });
  it('Vorbelastungen erzeugen passende Hinweise', () => {
    const get = (id: string) => exercises.find((e) => e.id === id) as Exercise;
    expect(exerciseNotes(get('drop_jump'), ['ankle']).map((n) => n.flag)).toContain('ankle');
    expect(exerciseNotes(get('flying_sprint'), ['hamstring']).map((n) => n.flag)).toContain('hamstring');
    expect(exerciseNotes(get('bss'), ['knee']).map((n) => n.flag)).toContain('knee');
    expect(exerciseNotes(get('plank'), ['knee', 'ankle', 'hamstring', 'back'])).toEqual([]);
    expect(exerciseNotes(get('drop_jump'), [])).toEqual([]);
  });
});
