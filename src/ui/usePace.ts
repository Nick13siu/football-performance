import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { zonesFromRace, type PaceZones } from '../engine/pace';

export interface PaceBase { meters: number; seconds: number; label: string }

export async function setPaceBase(b: PaceBase | null) {
  if (b) await db.settings.put({ key: 'paceBase', value: b });
  else await db.settings.delete('paceBase');
}

/** undefined = lädt, null = keine Basis gesetzt. */
export function usePace(): { base: PaceBase | null; zones: PaceZones | null } | undefined {
  return useLiveQuery(async () => {
    const b = ((await db.settings.get('paceBase'))?.value as PaceBase | undefined) ?? null;
    return { base: b, zones: b ? zonesFromRace(b.meters, b.seconds) : null };
  });
}
