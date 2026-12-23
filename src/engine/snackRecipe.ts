import foodsData from '../../content/foods.json';
import recipes from '../../content/snackRecipes.json';

type Food = { name: string; carb: number; protein?: number; label: string };
const FOODS = foodsData.foods as Record<string, Food>;
export interface Ingredient { food: string; grams: number; label: string }
export interface Recipe { id: string; situations: string[]; title: string; prepMin: number; ingredients: Ingredient[]; steps: string[]; alternatives: string[] }
export const RECIPES = recipes as Recipe[];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Nährwerte je Zutat und Summe. Protein nur, wo die Tabelle einen Wert liefert (sonst „mindestens“). */
export function recipeTotals(r: Recipe) {
  const rows = r.ingredients.map((i) => {
    const f = FOODS[i.food];
    return { ...i, name: f.name, carb: r1((f.carb * i.grams) / 100), protein: f.protein !== undefined ? r1((f.protein * i.grams) / 100) : undefined, per100: f };
  });
  return {
    rows,
    carb: Math.round(rows.reduce((s, x) => s + x.carb, 0)),
    protein: Math.round(rows.reduce((s, x) => s + (x.protein ?? 0), 0)),
    proteinComplete: rows.every((x) => x.protein !== undefined),
  };
}
export const recipesFor = (situation: string) => RECIPES.filter((r) => r.situations.includes(situation));

/** Tagesrezepte: jeden Tag n andere Rezepte der Situation (feste Reihenfolge, Startpunkt wandert mit dem Datum). */
export function recipesOfDay(situation: string, dateKey: string, n = 2): { today: Recipe[]; more: Recipe[] } {
  const list = recipesFor(situation);
  if (list.length <= n) return { today: list, more: [] };
  const day = Math.floor(Date.parse(dateKey + 'T12:00:00Z') / 864e5);
  const start = (day * n) % list.length;
  const today = Array.from({ length: n }, (_, i) => list[(start + i) % list.length]);
  return { today, more: list.filter((r) => !today.includes(r)) };
}
