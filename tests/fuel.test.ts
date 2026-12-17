import { describe, expect, it } from 'vitest';
import fuel from '../content/fuel.json';
import sources from '../content/sources.json';
import matchday from '../content/matchday.json';
import { gramsForCarbs, fuelAmountText, type FuelItem } from '../src/engine/fuel';

describe('Snacks während Spiel und Lauf', () => {
  it('rechnet Gramm aus Kohlenhydraten pro 100 g', () => {
    expect(gramsForCarbs('dates', 30)).toEqual({ grams: 45, exact: 44.1, carbPer100: 68 });
    expect(gramsForCarbs('gummies', 30).exact).toBe(45.8);
  });
  it('jede Option hat Menge oder Lebensmittel, alle Quellen existieren', () => {
    const ids = new Set(sources.map((s) => s.id));
    for (const x of fuel.match.items as FuelItem[]) expect(fuelAmountText(x).length).toBeGreaterThan(10);
    for (const s of [...fuel.match.sources, ...fuel.match.before.sources, ...fuel.running.sources]) expect(ids.has(s)).toBe(true);
  });
  it('Option "Rasen sehr kurz/glatt" ist entfernt', () => {
    expect(matchday.surfaces.some((s) => s.id === 'grass_short')).toBe(false);
  });
});

import { dayCompass, gramRange, rehydration } from '../src/engine/dayNutrition';
describe('Tages-Kompass', () => {
  it('MD-1: 6–8 g/kg Kohlenhydrate bei 68 kg', () => {
    const c = dayCompass('MD-1');
    expect(gramRange(c.carb!, 68)).toBe('408–544 g');
    expect(gramRange(c.protein, 68)).toBe('109 g');
  });
  it('Ruhetag ohne feste Kohlenhydratzahl', () => {
    expect(dayCompass(undefined).carb).toBeUndefined();
  });
  it('Nachtrinken 1,5 l je kg', () => {
    const r = rehydration(68, 67.2);
    expect(r.drinkL).toBeCloseTo(1.2, 5);
    expect(r.pct).toBeCloseTo(1.18, 1);
  });
});
