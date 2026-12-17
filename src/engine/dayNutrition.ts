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

export const gramRange = (r: [number, number], kg: number) => (r[0] === r[1] ? `${Math.round(r[0] * kg)} g` : `${Math.round(r[0] * kg)}–${Math.round(r[1] * kg)} g`);

/** Nachtrinken nach dem Spiel: 1,5 l je kg Gewichtsverlust (Abreu 2021), Getränke im Spiel zählen mit. */
export function rehydration(before: number, after: number, drankL = 0) {
  const lossKg = before - after;
  const sweatL = lossKg + drankL;
  return { lossKg, pct: (lossKg / before) * 100, drinkL: Math.max(0, lossKg * 1.5), sweatL };
}
