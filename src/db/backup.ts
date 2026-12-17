import { db } from './db';

export async function exportBackup() {
  const data: Record<string, unknown[]> = {};
  for (const t of db.tables) data[t.name] = await t.toArray();
  const blob = new Blob([JSON.stringify({ app: 'football-performance', version: db.verno, exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `performance-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function importBackup(text: string) {
  const parsed = JSON.parse(text);
  if (parsed.app !== 'football-performance') throw new Error('Keine Backup-Datei dieser App.');
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      const rows = parsed.data[t.name];
      if (Array.isArray(rows)) { await t.clear(); await t.bulkPut(rows); }
    }
  });
}
