import { describe, it, expect } from 'vitest';
import snacks from '../content/snacks.json';
import foods from '../content/foods.json';
import { RECIPES, recipeTotals } from '../src/engine/snackRecipe';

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
  it('Rechenbeispiel Banane', () => {
    const t = recipeTotals(RECIPES.find((r) => r.id === 'banana_ricecake')!);
    expect(t.rows[0].carb).toBe(23.6); // 120 g × 19,7 / 100
  });
});
