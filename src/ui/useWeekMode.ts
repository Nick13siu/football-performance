import { useClock } from './useClock';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { resolvePhase, type Phase, type WeekMode } from '../engine/phase';
import { loadEvents } from './loadEvents';
import { isVacationActive, loadVacation } from './useVacation';
import { modeOf, useTrainingPrefs } from './useTrainingPrefs';

/** Phase und Modus (Saison/Ferien) für heute. */
export function useWeekMode(): { phase: Phase; mode: WeekMode } | undefined {
  const clock = useClock();
  const prefs = useTrainingPrefs();
  const data = useLiveQuery(async () => {
    const [events, overrides, vac] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), loadVacation()]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => { if (o.typeOverride) ov.set(o.eventId, o.typeOverride); });
    return { events, ov, vacOn: isVacationActive(vac) };
  }, [clock]);
  if (!prefs || !data) return undefined;
  const phase = resolvePhase(prefs.phase, data.events, new Date(), data.ov, data.vacOn).phase;
  return { phase, mode: modeOf(prefs, phase) };
}
