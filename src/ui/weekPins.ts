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

