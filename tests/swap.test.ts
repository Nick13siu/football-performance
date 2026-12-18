import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import { alternatives } from '../src/engine/swap';
import type { Exercise } from '../src/db/types';

const all = exercises as unknown as Exercise[];
const by = (id: string) => all.find((e) => e.id === id)!;
const L = { none: 0, low: 1, medium: 2, high: 3 } as const;

describe('Übung tauschen', () => {
  it('Tut weh: schonender, gleiche Muskeln', () => {
    for (const id of ['bss', 'box_jump', 'goblet_squat']) {
      const ex = by(id); if (!ex) continue;
      const alts = alternatives(ex, all, 'joint');
      for (const a of alts) {
        expect(a.primary.some((m) => ex.primary.includes(m)), `${id}→${a.id}`).toBe(true);
        expect(L[a.legLoad]).toBeLessThan(Math.max(1, L[ex.legLoad]));
        expect(a.impact).not.toBe('high');
      }
    }
  });
  it('Ohne Geräte: nur Körpergewicht, Matte, Band', () => {
    const ex = by('pullup');
    const alts = alternatives(ex, all, 'equipment');
    expect(alts.length).toBeGreaterThan(0);
    for (const a of alts) expect(a.equipment.every((q) => ['bodyweight', 'mat', 'band'].includes(q))).toBe(true);
  });
});
