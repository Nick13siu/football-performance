import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Homes } from '../engine/homes';

export async function loadHomes(): Promise<Homes | null> {
  return ((await db.settings.get('homes'))?.value as Homes | undefined) ?? null;
}
export function useHomes() { return useLiveQuery(loadHomes); }
export async function saveHomes(h: Homes) { await db.settings.put({ key: 'homes', value: h }); }
