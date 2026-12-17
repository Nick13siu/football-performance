import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { HistoryFlag } from '../engine/history';
import { dateKey } from '../engine/readiness';

export async function setHistory(flags: HistoryFlag[]) {
  await db.settings.put({ key: 'history', value: flags });
}
export async function setHistoryAlways(on: boolean) {
  await db.settings.put({ key: 'historyAlways', value: on });
}

/** Alle gespeicherten früheren Beschwerden. Nur lokal. undefined = lädt. */
export function useHistory(): HistoryFlag[] | undefined {
  return useLiveQuery(async () => ((await db.settings.get('history'))?.value as HistoryFlag[] | undefined) ?? []);
}
export function useHistoryAlways(): boolean | undefined {
  return useLiveQuery(async () => ((await db.settings.get('historyAlways'))?.value as boolean | undefined) ?? false);
}

/**
 * Frühere Beschwerden, die gerade Hinweise auslösen: standardmäßig nur, wenn im Check-in
 * der letzten 7 Tage wieder Beschwerden im selben Bereich gemeldet wurden.
 */
export function useActiveHistory(): HistoryFlag[] | undefined {
  return useLiveQuery(async () => {
    const flags = ((await db.settings.get('history'))?.value as HistoryFlag[] | undefined) ?? [];
    if (((await db.settings.get('historyAlways'))?.value as boolean | undefined) ?? false) return flags;
    const from = new Date(); from.setDate(from.getDate() - 6);
    const recent = await db.checkins.where('date').between(dateKey(from), dateKey(), true, true).toArray();
    const complained = new Set(recent.flatMap((c) => c.complaints));
    return flags.filter((f) => complained.has(f));
  });
}
