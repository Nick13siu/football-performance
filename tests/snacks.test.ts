import { describe, it, expect } from 'vitest';
import snacks from '../content/snacks.json';
import foods from '../content/foods.json';
import { RECIPES, recipeTotals, recipesOfDay } from '../src/engine/snackRecipe';

describe('Snack-Rezepte', () => {
  it('jede Situation hat Rezepte, alle Zutaten haben Nährwerte', () => {
    for (const s of snacks.situations) expect(RECIPES.some((r) => r.situations.includes(s.id)), s.id).toBe(true);
    for (const r of RECIPES) for (const i of r.ingredients) expect(i.food in foods.foods, `${r.id}: ${i.food}`).toBe(true);
  });
  it('Vor-Spiel-Rezepte liegen im Konsensbereich 30–60 g Kohlenhydrate', () => {
    for (const r of RECIPES.filter((x) => x.situations.includes('pre_match'))) {
      const t = recipeTotals(r).carb;
      expect(t, r.id).toBeGreaterThanOrEqual(30); expect(t, r.id).toBeLessThanOrEqual(60);
    }
  });
  it('Nach-Spiel-Rezepte liefern mindestens 20 g Protein', () => {
    for (const r of RECIPES.filter((x) => x.situations.includes('post'))) expect(recipeTotals(r).protein, r.id).toBeGreaterThanOrEqual(20);
  });
  it('Tagesrezepte wechseln täglich, jede Situation hat mindestens 5 Rezepte', () => {
    for (const s of snacks.situations) expect(RECIPES.filter((r) => r.situations.includes(s.id)).length, s.id).toBeGreaterThanOrEqual(5);
    const a = recipesOfDay('post', '2027-01-05'), b = recipesOfDay('post', '2027-01-06');
    expect(a.today).toHaveLength(2); expect(a.today.map((r) => r.id)).not.toEqual(b.today.map((r) => r.id));
    expect(a.today.length + a.more.length).toBe(RECIPES.filter((r) => r.situations.includes('post')).length);
  });
  it('Rechenbeispiel Banane', () => {
    const t = recipeTotals(RECIPES.find((r) => r.id === 'banana_ricecake')!);
    expect(t.rows[0].carb).toBe(23.6); // 120 g × 19,7 / 100
  });
});

import mob from '../content/mobility.json';
import exercises from '../content/exercises.json';
import sources from '../content/sources.json';

describe('Mobility nach Region und Situation', () => {
  const ex = new Set(exercises.map((e) => e.id));
  const src = new Set(sources.map((s) => s.id));
  it('alle Verweise gültig, 5 Situationen', () => {
    mob.regions.forEach((r) => r.items.forEach((i) => { expect(ex.has(i.exerciseId), i.exerciseId).toBe(true); expect(i.type in mob.types).toBe(true); }));
    mob.situations.forEach((s) => { s.routine.forEach((id) => expect(ex.has(id), id).toBe(true)); s.sources.forEach((x) => expect(src.has(x), x).toBe(true)); });
    expect(mob.situations.map((s) => s.id)).toEqual(['pre_training', 'pre_match', 'cooldown', 'rest', 'general']);
  });
  it('vor Belastung keine statischen Übungen in der Routine', () => {
    const typeOf = new Map(mob.regions.flatMap((r) => r.items.map((i) => [i.exerciseId, i.type] as const)));
    for (const s of mob.situations.filter((x) => x.id.startsWith('pre_'))) s.routine.forEach((id) => expect(typeOf.get(id), id).not.toBe('s'));
  });
});
