import foodsData from '../../content/foods.json';
import fuel from '../../content/fuel.json';

type Food = { name: string; carb: number };
const FOODS = foodsData.foods as Record<string, Food>;

/** Gramm eines Lebensmittels für eine Kohlenhydrat-Zielmenge: Ziel ÷ (KH pro 100 g ÷ 100), auf 5 g gerundet. */
export function gramsForCarbs(foodId: string, targetCarb: number) {
  const f = FOODS[foodId];
  if (!f) throw new Error(`Lebensmittel fehlt: ${foodId}`);
  const exact = targetCarb / (f.carb / 100);
  return { grams: Math.round(exact / 5) * 5, exact: Math.round(exact * 10) / 10, carbPer100: f.carb };
}

export type FuelItem = { id: string; name: string; food?: string; unit?: string; grams?: string; when: string; note: string };

/** Text zur Menge eines Spiel-Snacks inklusive Rechenweg. */
export function fuelAmountText(item: FuelItem, target = fuel.match.target) {
  if (!item.food) return item.grams ?? '';
  const g = gramsForCarbs(item.food, target);
  const u = item.unit ?? 'g';
  return `ca. ${g.grams} ${u} für ${target} g Kohlenhydrate (${target} ÷ ${String(g.carbPer100).replace('.', ',')} × 100 = ${String(g.exact).replace('.', ',')} ${u})`;
}
