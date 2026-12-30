import { useClock } from './useClock';
import { loadEvents } from './loadEvents';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { buildDayContext } from '../engine/dayContext';

export function useCalendar(now = new Date()) {
  const clock = useClock();
  return useLiveQuery(async () => {
    const [events, overrides] = await Promise.all([loadEvents(), db.eventOverrides.toArray()]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { events, overrides: ov, ctx: buildDayContext(events, now, ov) };
  }, [now.toDateString(), clock]);
}
