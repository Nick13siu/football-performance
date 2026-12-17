import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { buildLoadContext } from '../engine/rules';

export function useLoadContext() {
  return useLiveQuery(async () => {
    const [events, overrides, workouts] = await Promise.all([db.events.toArray(), db.eventOverrides.toArray(), db.workouts.toArray()]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return { ctx: buildLoadContext(events, workouts, now, ov), weekWorkouts: workouts.filter((w) => new Date(w.startedAt) >= monday) };
  }, []);
}

export function useEquipment() {
  return useLiveQuery(async () => new Set((await db.equipment.toArray()).filter((e) => e.available).map((e) => e.id)), []);
}
