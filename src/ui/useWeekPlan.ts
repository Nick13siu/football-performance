import { useClock } from './useClock';
import { prepWeek, resolvePhase } from '../engine/phase';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType, Expected } from '../db/types';
import { dayKey, planDays, type Kind, type Pins, type VideoPick } from '../engine/weekPlan';
import type { Budget, Phase } from '../engine/phase';
import { PICKS, pickShort, pickMinutes } from './PlaylistPicks';
import { loadHomes } from './useHomes';
import { videoGear } from './videoRules';
import { planGear } from '../engine/homes';
import { loadReadiness } from './readinessData';
import { isVacationActive, loadVacation, skiWorkouts, vacationPlanOk } from './useVacation';
import { loadEvents } from './loadEvents';
import { loadPins } from './weekPins';
import { effectiveBudget, modeOf, useTrainingPrefs, type TrainingPrefs } from './useTrainingPrefs';
import type { RunGoalLite, VariantId } from '../engine/weekOptions';

/** Videos für den Planer; Handtuch-Übungen mit Band (Nick, 23.12.), dann zählt das Band als Gerät. */
export const VIDEOS: VideoPick[] = PICKS.map((p) => ({ n: p.n, title: pickShort(p), kind: p.kind, min: pickMinutes(p), hard: p.hard, phases: p.phases, gear: videoGear(p), area: p.area }));
const ZONE2_EX = new Set(['easy_run', 'long_run', 'peloton_recovery', 'tempo_run', 'int_4x4', 'int_15_15', 'rsa_sprints', 'fartlek']);

/** Alle Daten, die der Wochenplaner braucht (Wochenansicht und Coach-Karte im Cockpit). */
export function useWeekPlanData() {
  const clock = useClock();
  return useLiveQuery(async () => {
    const now = new Date();
    const [events, overrides, workouts, plans, rd, teamLoads, vacation, exercises, pins, homes, runGoal, testGoals, weekChoice] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), db.plans.toArray(), loadReadiness(now), db.teamLoads.toArray(), loadVacation(), db.exercises.toArray(), loadPins(), loadHomes(), db.settings.get('runGoal'), db.settings.get('testGoals'), db.settings.get('weekChoice')]);
    const ov = new Map<number, EventType>();
    const expected = new Map<number, Expected>();
    overrides.forEach((o) => { if (o.typeOverride) ov.set(o.eventId, o.typeOverride); if (o.expected) expected.set(o.eventId, o.expected); });
    // Frei eingetragene Läufe/Peloton (ohne Plan) als Zone 2 zählen
    const since = new Date(now.getTime() - 16 * 864e5).toISOString(); // reicht für Woche und 14-Tage-Bremse
    const free = workouts.filter((w) => !w.planId && w.id != null && w.startedAt >= since);
    const logs = free.length ? await db.setLogs.where('workoutId').anyOf(free.map((w) => w.id!)).toArray() : [];
    const workoutKinds = new Map<number, Kind>();
    logs.forEach((l) => { if (ZONE2_EX.has(l.exerciseId)) workoutKinds.set(l.workoutId, 'zone2'); else if (l.exerciseId === 'strides') workoutKinds.set(l.workoutId, 'speed'); });
    workouts.forEach((w) => { const v = w.planId?.startsWith("video:") ? PICKS.find((x) => `video:${x.n}` === w.planId) : undefined; if (v?.kind && w.id != null) workoutKinds.set(w.id, v.kind); });
    return { events, ov, expected, workouts, plans, readiness: rd.readiness, teamLoads, vacation, exercises, pins, workoutKinds, homes, gear: planGear(plans, exercises),
      runGoal: runGoal?.value as RunGoalLite | undefined, testGoals: testGoals?.value as Record<string, number> | undefined, weekChoice: weekChoice?.value as WeekChoice | undefined };
  }, [clock]);
}
export type WeekPlanData = NonNullable<ReturnType<typeof useWeekPlanData>>;

/** Gewählter Wochenvorschlag (settings 'weekChoice'). */
export interface WeekChoice { variant: VariantId; from: string; to: string; budget: Budget; maxSessionMin?: number; videoFirst?: Kind[] }
/** Gilt ein gewählter Vorschlag heute? */
/** Gewählte Woche; ältere Wahl (vor dem Prehab-Bereich, 23.12.) bekommt 1× Prehab dazu. */
export const activeChoice = (c: WeekChoice | undefined, todayKey: string) => (c && c.from <= todayKey && c.to >= todayKey ? { ...c, budget: { ...c.budget, prehab: c.budget.prehab ?? 1 } } : undefined);

export function computeWeekPlan(data: WeekPlanData, prefs: TrainingPrefs, phase: Phase, budget: Budget, planOk: ((id: string) => boolean) | undefined, pins: Pins = data.pins, extra: { maxSessionMin?: number; videoFirst?: Kind[]; avoid?: Record<string, Kind[]> } = {}) {
  const vacOn = isVacationActive(data.vacation);
  return planDays({
    events: data.events, overrides: data.ov, expected: data.expected, workouts: [...data.workouts, ...skiWorkouts(data.vacation)], plans: data.plans,
    prefs: { budget, dayMinutes: prefs.dayMinutes, capacity: prefs.capacity }, readinessToday: data.readiness, teamLoads: data.teamLoads,
    pins, workoutKinds: data.workoutKinds, planOk, horizon: 10,
    homes: vacOn ? null : data.homes, planGear: data.gear, videos: VIDEOS, phase, prepWeek: phase === 'prep' ? prepWeek(data.events, new Date(), data.ov) : undefined,
    speedBeforeClub: prefs.speedBeforeClub ?? false, mode: modeOf(prefs, phase), ...extra,
  });
}

/** Gleiche Wochenplanung wie Wochenseite und Tageskarte (Pins, Wochenwahl, Urlaub). */
export function useComputedWeek() {
  const data = useWeekPlanData();
  const prefs = useTrainingPrefs();
  if (!data || !prefs) return undefined;
  const now = new Date();
  const vacOn = isVacationActive(data.vacation);
  const ph = resolvePhase(prefs.phase, data.events, now, data.ov, vacOn);
  const planOk = vacOn ? vacationPlanOk(data.vacation!, data.plans, data.exercises) : undefined;
  const choice = activeChoice(data.weekChoice, dayKey(now));
  return { data, prefs, ph, planOk, ...computeWeekPlan(data, prefs, ph.phase, choice?.budget ?? effectiveBudget(prefs, ph.phase), planOk, data.pins, { maxSessionMin: choice?.maxSessionMin, videoFirst: choice?.videoFirst }) };
}
