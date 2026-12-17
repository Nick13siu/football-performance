import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { HistoryFlag } from '../engine/history';

export async function setHistory(flags: HistoryFlag[]) {
  await db.settings.put({ key: 'history', value: flags });
}

/** Nur lokal gespeichert. undefined = lädt. */
export function useHistory(): HistoryFlag[] | undefined {
  return useLiveQuery(async () => ((await db.settings.get('history'))?.value as HistoryFlag[] | undefined) ?? []);
}
