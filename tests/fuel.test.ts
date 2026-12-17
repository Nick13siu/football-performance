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
