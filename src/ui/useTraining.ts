import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { buildLoadContext } from '../engine/rules';
import { assessReadiness, dateKey } from '../engine/readiness';

export function useLoadContext() {
  return useLiveQuery(async () => {
    const now = new Date();
    const from = new Date(now); from.setDate(now.getDate() - 3);
    const [events, overrides, workouts, checkins, hist] = await Promise.all([db.events.toArray(), db.eventOverrides.toArray(), db.workouts.toArray(), db.checkins.where('date').between(dateKey(from), dateKey(now), true, true).toArray(), db.settings.get('history')]);
    const todayKey = dateKey(now);
    const readiness = assessReadiness(checkins.find((c) => c.date === todayKey), checkins.filter((c) => c.date !== todayKey), (hist?.value as string[] | undefined) ?? []);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return { ctx: buildLoadContext(events, workouts, now, ov, readiness), weekWorkouts: workouts.filter((w) => new Date(w.startedAt) >= monday), readiness };
  }, []);
}

export function useEquipment() {
  return useLiveQuery(async () => new Set((await db.equipment.toArray()).filter((e) => e.available).map((e) => e.id)), []);
}
