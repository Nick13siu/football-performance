/**
 * Abgleich zwischen Geräten (iPhone, Laptop): reine Zusammenführung zweier Stände.
 * Jeder Datensatz hat einen natürlichen Schlüssel (nk) und eine Änderungszeit (t).
 * Neuere Änderung gewinnt, Löschungen (tomb) gewinnen gegen ältere Stände.
 */
export interface Rec { t: number; v: Record<string, unknown> }
export interface Snapshot { app: 'elevenx-sync'; v: 1; at: string; device?: string; tables: Record<string, Record<string, Rec>>; tomb: Record<string, Record<string, number>> }

export const emptySnapshot = (device?: string): Snapshot => ({ app: 'elevenx-sync', v: 1, at: new Date().toISOString(), device, tables: {}, tomb: {} });
const TOMB_DAYS = 180;

/** Führt Stände zusammen. Bei gleicher Zeit gewinnt der erste (lokale). */
export function mergeSnapshots(list: Snapshot[], now = Date.now()): Snapshot {
  const out = emptySnapshot(list[0]?.device);
  for (const s of list) {
    for (const [table, recs] of Object.entries(s.tables ?? {})) {
      const o = (out.tables[table] ??= {});
      for (const [nk, r] of Object.entries(recs)) if (!o[nk] || r.t > o[nk].t) o[nk] = r;
    }
    for (const [table, tombs] of Object.entries(s.tomb ?? {})) {
      const o = (out.tomb[table] ??= {});
      for (const [nk, t] of Object.entries(tombs)) if (!(o[nk] >= t)) o[nk] = t;
    }
  }
  for (const [table, tombs] of Object.entries(out.tomb)) {
    for (const [nk, t] of Object.entries(tombs)) {
      const r = out.tables[table]?.[nk];
      if (r && r.t <= t) delete out.tables[table][nk];
      else if (r && r.t > t) delete tombs[nk];
      if (now - t > TOMB_DAYS * 864e5) delete tombs[nk];
    }
  }
  return out;
}

/** Enthält der zusammengeführte Stand etwas, das auf GitHub noch fehlt oder dort älter ist? */
export function needsUpload(merged: Snapshot, remote: Snapshot | null): boolean {
  if (!remote) return true;
  for (const [table, recs] of Object.entries(merged.tables)) for (const [nk, r] of Object.entries(recs)) {
    const o = remote.tables?.[table]?.[nk];
    if (!o || r.t > o.t) return true;
  }
  for (const [table, list] of Object.entries(merged.tomb)) for (const [nk, t] of Object.entries(list)) if (!(remote.tomb?.[table]?.[nk] >= t)) return true;
  return false;
}

export const countRecords = (s: Snapshot) => Object.values(s.tables).reduce((n, r) => n + Object.keys(r).length, 0);
