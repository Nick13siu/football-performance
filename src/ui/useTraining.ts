import { useClock } from './useClock';
import { loadEvents } from './loadEvents';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType, Expected } from '../db/types';
import { buildLoadContext } from '../engine/rules';
import { loadReadiness } from './readinessData';
import { isVacationActive, loadVacation, skiWorkouts, vacationPlanOk } from './useVacation';
import { loadHomes } from './useHomes';
import { gearOk, homeFor, planGear } from '../engine/homes';

export function useLoadContext() {
  const clock = useClock();
  return useLiveQuery(async () => {
    const now = new Date();
    const [events, overrides, workouts, rd, teamLoads, hops, vac, homes] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), loadReadiness(now), db.teamLoads.toArray(), db.testResults.where('testId').equals('sl_hop').sortBy('date'), loadVacation(), loadHomes()]);
    const vacationOk = isVacationActive(vac) ? vacationPlanOk(vac!, await db.plans.toArray(), await db.exercises.toArray()) : undefined;
    // Zwei Wohnorte: Material am heutigen Ort (nicht im Urlaub)
    const home = vacationOk ? undefined : homeFor(homes, now);
    let homeOk: ((planId: string) => boolean) | undefined;
    if (home) {
      const gear = planGear(await db.plans.toArray(), await db.exercises.toArray());
      const have = new Set(home.equipment);
      homeOk = (planId: string) => gearOk(gear.get(planId), have);
    }
    const hop = hops[hops.length - 1];
    const lsi = hop && now.getTime() - new Date(hop.date).getTime() < 56 * 864e5 ? hop.value : undefined;
    const readiness = rd.readiness;
    const ov = new Map<number, EventType>();
    const expected = new Map<number, Expected>();
    overrides.forEach((o) => { if (o.typeOverride) ov.set(o.eventId, o.typeOverride); if (o.expected) expected.set(o.eventId, o.expected); });
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return { sitting: !!rd.today?.sitting, checkin: rd.today, ctx: { ...buildLoadContext(events, [...workouts, ...skiWorkouts(vac, now)], now, ov, readiness, teamLoads, expected), lsi }, weekWorkouts: workouts.filter((w) => new Date(w.startedAt) >= monday), readiness, vacationOk, home, homeOk };
  }, [clock]);
}

export function useEquipment() {
  // Tisch und Handtuch gibt es überall (Nick, 25.12.).
  return useLiveQuery(async () => new Set(['table', 'towel', ...(await db.equipment.toArray()).filter((e) => e.available).map((e) => e.id)]), []);
}
