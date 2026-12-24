/**
 * Tages-Kompass Ernährung nach Abreu 2021 (Konsens des portugiesischen Fußballverbands):
 * MD-2/MD-1 und MD+1/MD+2: 6–8 g/kg Kohlenhydrate, 1,6 g/kg Protein. Saison/Pause allgemein: 1,6–2,0 g/kg Protein.
 * Für Trainings- und Ruhetage nennt die Quelle keine feste Kohlenhydratmenge, sondern "nach Belastung anpassen".
 */
export interface DayCompass { title: string; carb?: [number, number]; protein: [number, number]; carbText: string; focus: string }

export function dayCompass(tag: string | undefined): DayCompass {
  if (tag === 'MD-1' || tag === 'MD-2') return { title: 'Vor dem Spiel: Speicher füllen', carb: [6, 8], protein: [1.6, 1.6], carbText: '6–8 g/kg Kohlenhydrate', focus: 'Kohlenhydrate bei jeder Mahlzeit (Reis, Nudeln, Kartoffeln, Brot), Fett und Ballaststoffe am Vortag eher sparsam.' };
  if (tag === 'MD') return { title: 'Spieltag', carb: [6, 8], protein: [1.6, 1.6], carbText: '6–8 g/kg in den 24–48 h vor dem Spiel, dazu der Ablauf unter Spieltag', focus: 'Mahlzeit 3–4 h vor dem Anstoß, kleiner Snack davor, nach dem Spiel Protein und Kohlenhydrate.' };
  if (tag === 'MD+1' || tag === 'MD+2') return { title: 'Nach dem Spiel: auffüllen und reparieren', carb: [6, 8], protein: [1.6, 1.6], carbText: '6–8 g/kg Kohlenhydrate', focus: 'Speicher wieder auffüllen und Protein über den Tag verteilen.' };
  return { title: 'Trainings- oder Ruhetag', protein: [1.6, 2.0], carbText: 'keine feste Zahl in der Quelle: nach Belastung anpassen (mehr an harten Tagen, weniger an Ruhetagen)', focus: 'Protein über 3–4 Mahlzeiten verteilen.' };
}

/**
 * Teller-Regel (Athlete's Plate, UCCS Sport Nutrition Graduate Program mit den Sport-Dietitians des US-Olympiakomitees;
 * Anteile laut UCHealth Today): leichter Tag ¼ Beilage, ½ Gemüse/Obst, ¼ Eiweiß; mittlerer Tag je ⅓;
 * harter Tag ½ Beilage, Rest Gemüse/Obst und Eiweiß (Aufteilung dort nicht genannt).
 * Zuordnung der Tage ist eine Planungsregel der App: Spiel und die Tage davor/danach = hart, Vereinstraining = mittel, sonst leicht.
 */
export type PlateDay = 'hard' | 'moderate' | 'easy';
export interface Plate { day: PlateDay; title: string; why: string; parts: { label: string; share: string; frac: number; examples: string }[]; meals: string[] }

export function plateDay(tag: string | undefined, clubTrainingToday: boolean): PlateDay {
  if (tag && ['MD-2', 'MD-1', 'MD', 'MD+1', 'MD+2'].includes(tag)) return 'hard';
  return clubTrainingToday ? 'moderate' : 'easy';
}

const STARCH = 'Nudeln, Reis, Kartoffeln, Brot, Haferflocken, Wraps';
const PROTEIN = 'Hähnchen, Fisch, Eier, Quark/Skyr, Linsen, Tofu';
const COLOR = 'Gemüse, Salat, Obst';

export function plate(day: PlateDay): Plate {
  if (day === 'hard') return {
    day, title: 'Harter Tag: halber Teller Beilage',
    why: 'Rund ums Spiel braucht dein Körper viel Energie: Speicher vorher füllen, danach wieder auffüllen.',
    parts: [{ label: 'Beilage', share: '½', frac: 0.5, examples: STARCH }, { label: 'Gemüse/Obst', share: '¼', frac: 0.25, examples: COLOR }, { label: 'Eiweiß', share: '¼', frac: 0.25, examples: PROTEIN }],
    meals: ['Frühstück: Porridge aus 100 g Haferflocken mit Milch, dazu 1 Banane', 'Mittag: großer Teller Nudeln mit Tomatensoße und Hähnchen', 'Zwischendurch: dein Snack des Tages (siehe oben)', 'Abend: Reis oder Kartoffeln mit Gemüse und Fisch oder Eiern'],
  };
  if (day === 'moderate') return {
    day, title: 'Trainingstag: je ein Drittel',
    why: 'Normale Belastung: Beilage, Gemüse/Obst und Eiweiß gleich verteilen.',
    parts: [{ label: 'Beilage', share: '⅓', frac: 1 / 3, examples: STARCH }, { label: 'Gemüse/Obst', share: '⅓', frac: 1 / 3, examples: COLOR }, { label: 'Eiweiß', share: '⅓', frac: 1 / 3, examples: PROTEIN }],
    meals: ['Frühstück: 2 Scheiben Brot mit Ei oder Quark, dazu 1 Stück Obst', 'Mittag: Teller mit Reis, Gemüse und Hähnchen zu gleichen Teilen', 'Vor dem Training: dein Snack des Tages', 'Nach dem Training: dein Proteinshake, später Abendessen nach Teller-Regel'],
  };
  return {
    day, title: 'Ruhetag: halber Teller Gemüse und Obst',
    why: 'Weniger Belastung, weniger Beilage. Eiweiß bleibt wichtig für die Erholung.',
    parts: [{ label: 'Gemüse/Obst', share: '½', frac: 0.5, examples: COLOR }, { label: 'Beilage', share: '¼', frac: 0.25, examples: STARCH }, { label: 'Eiweiß', share: '¼', frac: 0.25, examples: PROTEIN }],
    meals: ['Frühstück: Skyr oder Quark mit Beeren und einer Handvoll Haferflocken', 'Mittag: großer Salat oder Gemüsepfanne mit Ei, Fisch oder Hähnchen, kleine Beilage', 'Abend: Gemüse, Eiweiß und eine kleine Portion Kartoffeln oder Brot'],
  };
}

/** Name der Mahlzeit nach Uhrzeit (Planungsregel der App). */
export function mealName(d: Date): 'Frühstück' | 'Mittagessen' | 'Mahlzeit am Nachmittag' | 'Abendessen' {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 10.5) return 'Frühstück';
  if (h < 15) return 'Mittagessen';
  if (h < 17.5) return 'Mahlzeit am Nachmittag';
  return 'Abendessen';
}

/** Kohlenhydratreiche, leicht verdauliche Beispiele, passend zur Tageszeit. */
export function carbMealExample(d: Date, name: string = mealName(d)): string {
  return name === 'Frühstück' || name === 'Brunch'
    ? 'Porridge aus Haferflocken mit Milch und 1 Banane, oder 2–3 Brötchen bzw. Toast mit Honig oder Marmelade, dazu ein Joghurt. Wenig Fett, also eher keine Wurst, Speck oder viel Käse.'
    : 'ein halber Teller Beilage, etwa Nudeln mit Tomatensoße und etwas Hähnchen oder Reis mit Gemüse und Hähnchen.';
}

/**
 * Hauptmahlzeit vor dem Spiel: Rahmen 3–4 h vorher (Abreu 2021). Planungsregel der App (Nick, 24.12.: bei Anstoß 14 Uhr
 * ist ein Mittagessen um 10:30 unrealistisch): fällt 3,5 h vorher in den späten Vormittag (9:30–11:30), wird daraus ein
 * kohlenhydratreicher Brunch 3 h vorher – also das erste richtige Essen nach dem Aufstehen, kein zweites Frühstück.
 */
export function preMatchMeal(ko: Date): { at: Date; name: 'Frühstück' | 'Brunch' | 'Mittagessen' | 'Mahlzeit am Nachmittag' | 'Abendessen' } {
  const base = new Date(ko.getTime() - 3.5 * 3600e3);
  const h = base.getHours() + base.getMinutes() / 60;
  if (h >= 9.5 && h < 11.5) return { at: new Date(ko.getTime() - 3 * 3600e3), name: 'Brunch' };
  return { at: base, name: mealName(base) };
}

/** Mahlzeiten am Spieltag nach Anstoßzeit. Rahmen: Mahlzeit 3–4 h vorher, Snack 1–2 h vorher (Abreu 2021); Zuordnung zur Tageszeit ist eine Planungsregel der App. */
export function matchDayMeals(ko: Date): string[] {
  const at = (h: number) => new Date(ko.getTime() - h * 3600e3);
  const { at: pre, name: preName } = preMatchMeal(ko);
  const time = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const end = new Date(ko.getTime() + 105 * 60e3);
  const out: string[] = [];
  if (preName !== 'Frühstück' && preName !== 'Brunch') out.push('Frühstück: normal und kohlenhydratbetont, z. B. Porridge mit Banane oder Brot mit Honig und Quark');
  if (preName === 'Mahlzeit am Nachmittag' || preName === 'Abendessen') out.push('Mittagessen: kohlenhydratreich, z. B. Nudeln oder Reis mit Hähnchen');
  out.push(`${preName} gegen ${time(pre)} (Hauptmahlzeit vor dem Spiel): ${carbMealExample(pre, preName)}`);
  out.push(`Gegen ${time(at(1.5))}: dein Snack des Tages (siehe oben)`);
  const after = mealName(new Date(end.getTime() + 60 * 60e3));
  out.push(`Nach dem Spiel: Proteinshake, danach ${after} mit halbem Teller Beilage${after === 'Abendessen' && end.getHours() >= 20 ? ' (spät zu Hause: belegte Brote und ein Glas Milch reichen)' : ''}`);
  return out;
}

export const gramRange = (r: [number, number], kg: number) => (r[0] === r[1] ? `${Math.round(r[0] * kg)} g` : `${Math.round(r[0] * kg)}–${Math.round(r[1] * kg)} g`);

/** Nachtrinken nach dem Spiel: 1,5 l je kg Gewichtsverlust (Abreu 2021), Getränke im Spiel zählen mit. */
export function rehydration(before: number, after: number, drankL = 0) {
  const lossKg = before - after;
  const sweatL = lossKg + drankL;
  return { lossKg, pct: (lossKg / before) * 100, drinkL: Math.max(0, lossKg * 1.5), sweatL };
}
