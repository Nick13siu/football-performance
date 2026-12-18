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

import { parseRecipeText } from '../src/ui/myRecipes';
describe('Rezepttext erkennen', () => {
  it('mit Überschriften, umbrochenen Sätzen und Angaben', () => {
    const r = parseRecipeText(`Bananen-Porridge
Zubereitungszeit: 10 Min
Zutaten für 2 Portionen
160 g Haferflocken
500 ml Milch
2 Bananen
1 Prise Salz
Zubereitung
Haferflocken mit Milch und Salz in einem Topf auf-
kochen und unter Rühren 3 Minuten köcheln lassen.
Bananen in Scheiben schneiden und darauf verteilen.`);
    expect(r.title).toBe('Bananen-Porridge');
    expect(r.prepMin).toBe(10);
    expect(r.servings).toBe(2);
    expect(r.ingredients).toEqual(['160 g Haferflocken', '500 ml Milch', '2 Bananen', '1 Prise Salz']);
    expect(r.steps).toEqual(['Haferflocken mit Milch und Salz in einem Topf aufkochen und unter Rühren 3 Minuten köcheln lassen.', 'Bananen in Scheiben schneiden und darauf verteilen.']);
  });
  it('nummerierte Schritte ohne Überschriften', () => {
    const r = parseRecipeText('Reis-Bowl\n125 g Reis\n1 Paprika\n1. Reis nach Packung kochen.\n2. Paprika würfeln und\nanbraten.');
    expect(r.ingredients).toEqual(['125 g Reis', '1 Paprika']);
    expect(r.steps).toEqual(['Reis nach Packung kochen.', 'Paprika würfeln und anbraten.']);
  });
});
