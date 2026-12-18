import { describe, expect, it } from 'vitest';
import { lines, parseRecipeFile } from '../src/ui/myRecipes';
import { plate, plateDay } from '../src/engine/dayNutrition';

describe('Teller-Regel', () => {
  it('ordnet Tage zu', () => {
    expect(plateDay('MD-1', false)).toBe('hard');
    expect(plateDay('MD+1', true)).toBe('hard');
    expect(plateDay(undefined, true)).toBe('moderate');
    expect(plateDay('MD-3', false)).toBe('easy');
  });
  it('Anteile ergeben einen ganzen Teller, harter Tag = halber Teller Beilage', () => {
    for (const d of ['hard', 'moderate', 'easy'] as const) expect(plate(d).parts.reduce((s, p) => s + p.frac, 0)).toBeCloseTo(1, 6);
    expect(plate('hard').parts.find((p) => p.label === 'Beilage')!.frac).toBe(0.5);
    expect(plate('easy').parts.find((p) => p.label === 'Beilage')!.frac).toBe(0.25);
  });
});

describe('Eigene Rezepte', () => {
  it('Zeilen: Aufzählungszeichen und Nummern werden entfernt', () => {
    expect(lines('- 100 g Haferflocken\n\n2) Milch aufkochen\n• 1 Banane ')).toEqual(['100 g Haferflocken', 'Milch aufkochen', '1 Banane']);
  });
  it('Import-Datei: Liste oder {recipes}, unbekannte Tags fallen weg', () => {
    const a = parseRecipeFile(JSON.stringify({ app: 'elevenx-recipes', recipes: [{ title: 'Porridge', ingredients: ['100 g Haferflocken', '250 ml Milch'], steps: 'Aufkochen\nQuellen lassen', tags: ['breakfast', 'xyz'], prepMin: 5 }] }));
    expect(a[0]).toMatchObject({ title: 'Porridge', steps: ['Aufkochen', 'Quellen lassen'], tags: ['breakfast'], prepMin: 5 });
    expect(parseRecipeFile(JSON.stringify([{ title: 'X', ingredients: '1 Apfel' }]))[0].ingredients).toEqual(['1 Apfel']);
  });
  it('Import-Datei: Fehler bei fehlendem Titel oder fehlenden Zutaten', () => {
    expect(() => parseRecipeFile('[{"ingredients":["1 Apfel"]}]')).toThrow(/Titel/);
    expect(() => parseRecipeFile('[{"title":"Leer"}]')).toThrow(/Zutaten/);
    expect(() => parseRecipeFile('{}')).toThrow(/Keine Rezepte/);
  });
  it('Import-Datei: Fotos nur als Bild-Daten', () => {
    expect(parseRecipeFile('[{"title":"A","ingredients":["x"],"photo":"https://example.org/a.jpg"}]')[0].photo).toBeUndefined();
  });
});
