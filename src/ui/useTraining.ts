import { loadEvents } from './loadEvents';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { buildLoadContext } from '../engine/rules';
import { loadReadiness } from './readinessData';
import { isVacationActive, loadVacation, skiWorkouts, vacationPlanOk } from './useVacation';

export function useLoadContext() {
  return useLiveQuery(async () => {
    const now = new Date();
    const [events, overrides, workouts, rd, teamLoads, hops, vac] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), loadReadiness(now), db.teamLoads.toArray(), db.testResults.where('testId').equals('sl_hop').sortBy('date'), loadVacation()]);
    const vacationOk = isVacationActive(vac) ? vacationPlanOk(vac!, await db.plans.toArray(), await db.exercises.toArray()) : undefined;
    const hop = hops[hops.length - 1];
    const lsi = hop && now.getTime() - new Date(hop.date).getTime() < 56 * 864e5 ? hop.value : undefined;
    const readiness = rd.readiness;
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return { sitting: !!rd.today?.sitting, ctx: { ...buildLoadContext(events, [...workouts, ...skiWorkouts(vac, now)], now, ov, readiness, teamLoads), lsi }, weekWorkouts: workouts.filter((w) => new Date(w.startedAt) >= monday), readiness, vacationOk };
  }, []);
}

export function useEquipment() {
  return useLiveQuery(async () => new Set((await db.equipment.toArray()).filter((e) => e.available).map((e) => e.id)), []);
}
