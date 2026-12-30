import { db } from '../db/db';
import type { Expected } from '../db/types';
import type { Pins } from '../engine/weekPlan';

/** Festgelegte Tage des Wochenplaners (z. B. nach „Heute mit morgen tauschen“). Werden mit abgeglichen. */
export async function loadPins(): Promise<Pins> {
  return ((await db.settings.get('weekPins'))?.value as Pins | undefined) ?? {};
}
export async function savePins(pins: Pins, todayKey: string) {
  const clean: Pins = {};
  for (const [k, v] of Object.entries(pins)) if (k >= todayKey) clean[k] = v;
  await db.settings.put({ key: 'weekPins', value: clean });
}
export async function setExpected(eventId: number, expected: Expected | undefined) {
  const o = await db.eventOverrides.where('eventId').equals(eventId).first();
  if (o) await db.eventOverrides.update(o.id!, { expected });
  else if (expected) await db.eventOverrides.add({ eventId, expected });
}


export const PREFILL_KEY = 'weekPrefill';
/** Stand der SpielerPlus-Daten auf diesem Gerät. */
export const calendarStamp = async () => (await db.syncStatus.get('spielerplus'))?.dataTime;
/** Vorbefüllung verwerfen und die Woche frisch planen lassen (eigene Festlegungen bleiben). */
export async function replanWeek(pins: Pins, todayKey: string) {
  const next: Pins = {};
  for (const [k, v] of Object.entries(pins)) if (!(Array.isArray(v) && v.every((x) => x.auto))) next[k] = v;
  // Erst die Vorbefüllung löschen, dann Pins speichern: die Pin-Änderung löst die frische Vorbefüllung aus (sonst Wettlauf).
  await db.settings.delete(PREFILL_KEY);
  await savePins(next, todayKey);
}
