import { db } from './db';

export async function exportBackup() {
  const data: Record<string, unknown[]> = {};
  // Abgleich-Token und -Zwischenstand gehören nicht in eine Datei
  const skip = new Set(['syncToken', 'syncLast', 'syncState']);
  for (const t of db.tables) data[t.name] = t.name === 'settings' ? (await db.settings.toArray()).filter((r) => !skip.has(r.key)) : await t.toArray();
  const json = JSON.stringify({ app: 'football-performance', version: db.verno, exportedAt: new Date().toISOString(), data }, null, 2);
  const name = `elevenx-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([json], name, { type: 'application/json' });
  // iPhone: Teilen-Menü, damit die Datei direkt in "Dateien" (iCloud) landet.
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'ELEVENX-Backup' }); await markBackup(); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  await markBackup();
}

async function markBackup() { await db.settings.put({ key: 'lastBackup', value: new Date().toISOString() }); }

/** Tage seit dem letzten Backup (null = noch nie). */
export async function daysSinceBackup(): Promise<number | null> {
  const v = (await db.settings.get('lastBackup'))?.value as string | undefined;
  return v ? Math.floor((Date.now() - new Date(v).getTime()) / 864e5) : null;
}

export async function importBackup(text: string) {
  const parsed = JSON.parse(text);
  if (parsed.app !== 'football-performance') throw new Error('Keine Backup-Datei dieser App.');
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      const rows = parsed.data[t.name];
      if (!Array.isArray(rows)) continue;
      // Abgleich-Token dieses Geräts behalten
      const keep = t.name === 'settings' ? (await db.settings.toArray()).filter((r) => r.key === 'syncToken' || r.key === 'syncState') : [];
      await t.clear(); await t.bulkPut(rows); if (keep.length) await db.settings.bulkPut(keep);
    }
  });
}
