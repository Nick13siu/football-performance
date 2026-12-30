import Dexie, { type Table } from 'dexie';
import { db as defaultDb, type PerformanceDB } from './db';
import type { CalendarEvent } from './types';
import { emptySnapshot, mergeSnapshots, needsUpload, type Rec, type Snapshot } from './syncCore';
import equipmentDefaults from '../../content/equipment.json';
import { decryptCalendar, encryptCalendar, type EncryptedCalendar } from '../crypto/calendarCrypto';

/** Einstellungen, die nur auf diesem Gerät gelten und nie abgeglichen werden. */
export const LOCAL_SETTINGS = new Set(['contentVersion', 'calendarPassphrase', 'syncToken', 'syncState', 'garmin', 'pushKeys', 'pushEnabledAt', 'icsProxy', 'lastBackup', 'syncApiBase', 'syncLast']);
const SYNCED = ['checkins', 'settings', 'profile', 'equipment', 'testResults', 'myRecipes', 'events', 'workouts', 'setLogs', 'teamLoads', 'eventOverrides'] as const;
const FILE = 'elevenx-sync.json';

/* ---------- Änderungszeiten (synchron, damit sie in Dexie-Hooks funktionieren) ---------- */
type KV = Record<string, number>;
const mem: Record<string, string> = {};
const store = {
  get: (k: string) => { try { return globalThis.localStorage?.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set: (k: string, v: string) => { try { if (globalThis.localStorage) globalThis.localStorage.setItem(k, v); else mem[k] = v; } catch { mem[k] = v; } },
};
const TIMES = 'elevenx-sync-times', TOMBS = 'elevenx-sync-tombs';
const readKV = (k: string): KV => { try { return JSON.parse(store.get(k) ?? '{}'); } catch { return {}; } };
let times: KV | null = null;
let tombs: KV | null = null; // Schlüssel: table|nk oder table|#localKey (wird beim Export aufgelöst)
let flushT: ReturnType<typeof setTimeout> | undefined;
const flush = () => { if (times) store.set(TIMES, JSON.stringify(times)); if (tombs) store.set(TOMBS, JSON.stringify(tombs)); };
const T = () => (times ??= readKV(TIMES));
const TB = () => (tombs ??= readKV(TOMBS));
let tracking = true;
/** Transaktionen der Übernahme vom anderen Gerät: nur deren Schreibvorgänge zählen nicht als eigene Änderung. */
const silent = new WeakSet<object>();
/** Eigene Änderungen, die noch nicht hochgeladen sind. */
let dirty = false;
export const hasPendingChanges = () => dirty;
let onChange: (() => void) | undefined;
function mark(dbn: string, table: string, key: unknown, t = Date.now()) {
  if (!tracking || (table === 'settings' && LOCAL_SETTINGS.has(String(key)))) return;
  T()[`${dbn}|${table}|${String(key)}`] = t;
  clearTimeout(flushT); flushT = setTimeout(flush, 50);
  dirty = true; onChange?.();
}
function tomb(dbn: string, table: string, id: string, t = Date.now()) {
  if (!tracking) return;
  TB()[`${dbn}|${table}|${id}`] = t;
  flush(); dirty = true; onChange?.();
}
const setTimeFor = (dbn: string) => (table: string, key: unknown, t: number) => { T()[`${dbn}|${table}|${String(key)}`] = t; };

/** Schreibt ohne Zeitstempel (z. B. Inhalte beim Start oder Übernahme vom anderen Gerät). */
export async function withoutTracking<R>(fn: () => Promise<R>): Promise<R> {
  tracking = false;
  try { return await fn(); } finally { tracking = true; flush(); }
}

/* ---------- natürliche Schlüssel ---------- */
export const eventKey = (e: Pick<CalendarEvent, 'externalUid' | 'start' | 'title'>) => (e.externalUid ? `uid:${e.externalUid}` : `m:${e.start}|${e.title}`);
const workoutNk = (w: { startedAt: string; planId?: string; title: string }) => `${w.startedAt}|${w.planId ?? ''}|${w.title}`;
const nkOf: Record<string, (r: Record<string, unknown>) => string | null> = {
  checkins: (r) => String(r.date),
  settings: (r) => (LOCAL_SETTINGS.has(String(r.key)) ? null : String(r.key)),
  profile: (r) => String(r.id),
  equipment: (r) => String(r.id),
  testResults: (r) => `${r.testId}|${r.date}`,
  myRecipes: (r) => `${r.createdAt}|${r.title}`,
  events: (r) => (r.source === 'spielerplus' ? null : eventKey(r as unknown as CalendarEvent)),
  workouts: (r) => workoutNk(r as never),
};

const installed = new Set<string>();
/** Hooks: jede Änderung an Nutzerdaten bekommt eine Zeit, jede Löschung einen Grabstein. */
export function installTracking(db: PerformanceDB = defaultDb, changed?: () => void) {
  onChange = changed;
  if (installed.has(db.name)) return;
  installed.add(db.name);
  const n = db.name;
  for (const name of SYNCED) {
    const t = (db as unknown as Record<string, Table>)[name];
    t.hook('creating', function (primKey, _obj, tx) {
      if (name === 'setLogs' || silent.has(tx)) return;
      if (primKey !== undefined) mark(n, name, primKey);
      else this.onsuccess = (k: unknown) => mark(n, name, k);
    });
    t.hook('updating', (_mods, primKey, _obj, tx) => { if (name !== 'setLogs' && !silent.has(tx)) mark(n, name, primKey); });
    t.hook('deleting', (primKey, obj, tx) => {
      if (name === 'setLogs' || silent.has(tx)) return;
      const nk = nkOf[name]?.(obj as Record<string, unknown>);
      if (name === 'teamLoads' || name === 'eventOverrides') tomb(n, name, `#${(obj as { eventId: number }).eventId}`);
      else if (nk) tomb(n, name, nk);
      delete T()[`${n}|${name}|${String(primKey)}`];
    });
  }
  // Sätze ändern die Einheit: Zeit der Einheit erhöhen
  db.setLogs.hook('creating', (_k, obj, tx) => { if (!silent.has(tx)) mark(n, 'workouts', obj.workoutId); });
  db.setLogs.hook('updating', (_m, _k, obj, tx) => { if (!silent.has(tx)) mark(n, 'workouts', (obj as { workoutId: number }).workoutId); });
}

/* ---------- lokaler Stand ---------- */
export async function localSnapshot(db: PerformanceDB = defaultDb, device?: string): Promise<Snapshot> {
  const s = emptySnapshot(device);
  const tm = T();
  const add = (table: string, nk: string, localKey: unknown, v: Record<string, unknown>) => {
    (s.tables[table] ??= {})[nk] = { t: tm[`${db.name}|${table}|${String(localKey)}`] ?? 0, v };
  };
  const strip = <O extends Record<string, unknown>>(o: O, ...keys: string[]) => { const c = { ...o } as Record<string, unknown>; keys.forEach((k) => delete c[k]); return c; };
  for (const r of await db.checkins.toArray()) add('checkins', r.date, r.date, r as never);
  for (const r of await db.settings.toArray()) if (!LOCAL_SETTINGS.has(r.key)) add('settings', r.key, r.key, r as never);
  // Unveränderte Standardwerte (z. B. frisch geöffnet am Laptop) verlieren immer gegen echte Angaben vom anderen Gerät.
  const lose = (table: string, nk: string) => { const r = s.tables[table]?.[nk]; if (r && r.t === 0) r.t = -1; };
  for (const r of await db.profile.toArray()) { add('profile', r.id, r.id, r as never); if (!r.name && !r.position && !r.bodyWeightKg && !r.heightCm) lose('profile', r.id); }
  const def = new Map((equipmentDefaults as { id: string; available: boolean }[]).map((e) => [e.id, e.available]));
  for (const r of await db.equipment.toArray()) { add('equipment', r.id, r.id, r as never); if (def.get(r.id) === r.available) lose('equipment', r.id); }
  for (const r of await db.testResults.toArray()) add('testResults', nkOf.testResults(r as never)!, r.id, strip(r as never, 'id'));
  for (const r of await db.myRecipes.toArray()) add('myRecipes', nkOf.myRecipes(r as never)!, r.id, strip(r as never, 'id'));
  const events = await db.events.toArray();
  const keyById = new Map(events.map((e) => [e.id!, eventKey(e)]));
  for (const e of events) if (e.source !== 'spielerplus') add('events', eventKey(e), e.id, strip(e as never, 'id'));
  // Vergangene Vereinstermine: SpielerPlus liefert sie irgendwann nicht mehr. Ein neues Gerät kennt sie dann nicht,
  // und Bewertungen dazu fehlen in Match-Readiness, Muskel-Ampel und Verlauf. Absage (2) schlägt Termin (1).
  const nowIso = new Date().toISOString();
  for (const e of events) if (e.source === 'spielerplus' && e.externalUid && e.start < nowIso) (s.tables.pastEvents ??= {})[eventKey(e)] = { t: e.cancelled ? 2 : 1, v: strip(e as never, 'id', 'importedAt', 'gone') };
  const sets = await db.setLogs.toArray();
  for (const w of await db.workouts.toArray()) {
    const own = sets.filter((x) => x.workoutId === w.id).map((x) => strip(x as never, 'id', 'workoutId'));
    add('workouts', workoutNk(w), w.id, { ...strip(w as never, 'id'), sets: own });
  }
  for (const r of await db.teamLoads.toArray()) { const k = keyById.get(r.eventId); if (k) add('teamLoads', k, r.eventId, { ...strip(r as never, 'eventId'), eventKey: k }); }
  for (const r of await db.eventOverrides.toArray()) { const k = keyById.get(r.eventId); if (k) add('eventOverrides', k, r.id, { ...strip(r as never, 'id', 'eventId'), eventKey: k }); }
  const pre = `${db.name}|`;
  for (const [full, t] of Object.entries(TB())) {
    if (!full.startsWith(pre)) continue;
    const key = full.slice(pre.length);
    const [table, id] = [key.slice(0, key.indexOf('|')), key.slice(key.indexOf('|') + 1)];
    const nk = id.startsWith('#') ? keyById.get(Number(id.slice(1))) : id;
    if (nk) (s.tomb[table] ??= {})[nk] = t;
  }
  return s;
}

/* ---------- Übernahme in die lokale Datenbank ---------- */
export async function applySnapshot(merged: Snapshot, db: PerformanceDB = defaultDb): Promise<number> {
  const setTime = setTimeFor(db.name);
  let changes = 0;
  await db.transaction('rw', [db.checkins, db.settings, db.profile, db.equipment, db.testResults, db.myRecipes, db.events, db.workouts, db.setLogs, db.teamLoads, db.eventOverrides], async () => {
    // Nur diese Transaktion läuft ohne Zeitstempel: Was du währenddessen eintippst, bleibt deine (neuere) Änderung.
    silent.add(Dexie.currentTransaction);
    // Vergleichsstand erst innerhalb der Sperre lesen, sonst könnte eine Eingabe dazwischen überschrieben werden.
    const local = await localSnapshot(db);
    const newer = (table: string, nk: string, r: Rec) => { const l = local.tables[table]?.[nk]; return !l || r.t > l.t; };
    const events = await db.events.toArray();
    const idByKey = new Map(events.map((e) => [eventKey(e), e.id!]));
    const tb = merged.tables;
    for (const [nk, r] of Object.entries(tb.checkins ?? {})) if (newer('checkins', nk, r)) { await db.checkins.put(r.v as never); setTime('checkins', nk, r.t); changes++; }
    for (const [nk, r] of Object.entries(tb.settings ?? {})) if (!LOCAL_SETTINGS.has(nk) && newer('settings', nk, r)) { await db.settings.put(r.v as never); setTime('settings', nk, r.t); changes++; }
    for (const [nk, r] of Object.entries(tb.profile ?? {})) if (newer('profile', nk, r)) { await db.profile.put(r.v as never); setTime('profile', nk, r.t); changes++; }
    for (const [nk, r] of Object.entries(tb.equipment ?? {})) if (newer('equipment', nk, r)) { if (await db.equipment.get(nk)) { await db.equipment.put(r.v as never); setTime('equipment', nk, r.t); changes++; } }
    for (const [nk, r] of Object.entries(tb.testResults ?? {})) if (newer('testResults', nk, r)) {
      const v = r.v as { testId: string; date: string };
      const ex = await db.testResults.where('testId').equals(v.testId).filter((x) => x.date === v.date).first();
      const id = await db.testResults.put({ ...r.v, ...(ex ? { id: ex.id } : {}) } as never); setTime('testResults', id, r.t); changes++;
    }
    for (const [nk, r] of Object.entries(tb.myRecipes ?? {})) if (newer('myRecipes', nk, r)) {
      const ex = (await db.myRecipes.toArray()).find((x) => nkOf.myRecipes(x as never) === nk);
      const id = await db.myRecipes.put({ ...r.v, ...(ex ? { id: ex.id } : {}) } as never); setTime('myRecipes', id, r.t); changes++;
    }
    for (const [nk, r] of Object.entries(tb.events ?? {})) if (newer('events', nk, r)) {
      const id = await db.events.put({ ...r.v, ...(idByKey.has(nk) ? { id: idByKey.get(nk) } : {}) } as never); idByKey.set(nk, id as number); setTime('events', id, r.t); changes++;
    }
    const byKey = new Map(events.map((e) => [eventKey(e), e]));
    for (const [nk, r] of Object.entries(tb.pastEvents ?? {})) {
      const own = byKey.get(nk);
      if (!own) { idByKey.set(nk, (await db.events.add({ ...r.v, gone: true } as never)) as number); changes++; }
      // Kurz vorher abgesagt, während dieses Gerät aus war
      else if (r.t === 2 && own.gone && !own.cancelled) { await db.events.update(own.id!, { cancelled: true }); changes++; }
    }
    for (const [nk, r] of Object.entries(tb.workouts ?? {})) if (newer('workouts', nk, r)) {
      const { sets, ...w } = r.v as { sets?: Record<string, unknown>[] } & Record<string, unknown>;
      const ex = (await db.workouts.where('startedAt').equals(String(w.startedAt)).toArray()).find((x) => workoutNk(x) === nk);
      const id = (await db.workouts.put({ ...w, ...(ex ? { id: ex.id } : {}) } as never)) as number;
      await db.setLogs.where('workoutId').equals(id).delete();
      if (sets?.length) await db.setLogs.bulkAdd(sets.map((x) => ({ ...x, workoutId: id }) as never));
      setTime('workouts', id, r.t); changes++;
    }
    for (const [nk, r] of Object.entries(tb.teamLoads ?? {})) if (newer('teamLoads', nk, r)) {
      const eventId = idByKey.get(nk); if (eventId == null) continue;
      const { eventKey: _k, ...v } = r.v; void _k;
      await db.teamLoads.put({ ...v, eventId } as never); setTime('teamLoads', eventId, r.t); changes++;
    }
    for (const [nk, r] of Object.entries(tb.eventOverrides ?? {})) if (newer('eventOverrides', nk, r)) {
      const eventId = idByKey.get(nk); if (eventId == null) continue;
      const { eventKey: _k, ...v } = r.v; void _k;
      const ex = await db.eventOverrides.where('eventId').equals(eventId).first();
      const id = await db.eventOverrides.put({ ...v, eventId, ...(ex ? { id: ex.id } : {}) } as never); setTime('eventOverrides', id, r.t); changes++;
    }
    // Löschungen vom anderen Gerät
    for (const [table, list] of Object.entries(merged.tomb)) for (const [nk, t] of Object.entries(list)) {
      const l = local.tables[table]?.[nk];
      if (!l || l.t > t) continue;
      changes++;
      if (table === 'checkins') await db.checkins.delete(nk);
      else if (table === 'settings') await db.settings.delete(nk);
      else if (table === 'testResults') { const [testId, date] = nk.split('|'); await db.testResults.where('testId').equals(testId).filter((x) => x.date === date).delete(); }
      else if (table === 'myRecipes') { const ex = (await db.myRecipes.toArray()).find((x) => nkOf.myRecipes(x as never) === nk); if (ex) await db.myRecipes.delete(ex.id!); }
      else if (table === 'events') { const id = idByKey.get(nk); if (id != null) await db.events.delete(id); }
      else if (table === 'workouts') { const ex = (await db.workouts.toArray()).find((x) => workoutNk(x) === nk); if (ex) { await db.setLogs.where('workoutId').equals(ex.id!).delete(); await db.workouts.delete(ex.id!); } }
      else if (table === 'teamLoads') { const id = idByKey.get(nk); if (id != null) await db.teamLoads.delete(id); }
      else if (table === 'eventOverrides') { const id = idByKey.get(nk); if (id != null) await db.eventOverrides.where('eventId').equals(id).delete(); }
      else changes--;
    }
  });
  // Grabsteine vom anderen Gerät merken, damit sie beim nächsten Hochladen erhalten bleiben
  for (const [table, list] of Object.entries(merged.tomb)) for (const [nk, t] of Object.entries(list)) { const k = `${db.name}|${table}|${nk}`; if (!(TB()[k] >= t)) TB()[k] = t; }
  flush();
  return changes;
}

/* ---------- GitHub Gist (geheim, Inhalt verschlüsselt) ---------- */
export interface SyncState { gistId?: string; lastSync?: string; lastError?: string; records?: number; otherDevice?: string; otherAt?: string }
export const loadSyncState = async (db: PerformanceDB = defaultDb) => ((await db.settings.get('syncState'))?.value as SyncState | undefined) ?? {};

/** iPadOS meldet sich im Browser als Mac; nur die Touch-Punkte verraten das iPad. */
export function deviceName(nav: { userAgent?: string; maxTouchPoints?: number } | undefined = globalThis.navigator) {
  const ua = nav?.userAgent ?? '';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && (nav?.maxTouchPoints ?? 0) > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  return /Windows/.test(ua) ? 'Windows-Laptop' : 'Gerät';
}

export class OfflineError extends Error {}
const TIMEOUT = 25000;
/** Ohne Zeitlimit könnte eine hängende Verbindung (z. B. iPad im Ruhezustand) den Abgleich dauerhaft blockieren. */
async function request(url: string, init: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try { return await fetch(url, { ...init, cache: 'no-store', signal: ctl.signal }); }
  catch { throw new OfflineError('Keine Verbindung zu GitHub. Der Abgleich läuft weiter, sobald du wieder online bist.'); }
  finally { clearTimeout(t); }
}
async function gh(base: string, token: string, path: string, init: RequestInit = {}, etag?: string): Promise<Response> {
  const r = await request(`${base}${path}`, { ...init, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, ...(etag ? { 'If-None-Match': etag } : {}), ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 304) return r;
  if (r.status === 401) throw new Error('GitHub lehnt den Token ab (abgelaufen oder falsch kopiert).');
  if (r.status === 429 || (r.status === 403 && (r.headers.get('retry-after') || r.headers.get('x-ratelimit-remaining') === '0'))) throw new Error('GitHub bremst gerade (zu viele Anfragen). Der Abgleich versucht es später von selbst wieder.');
  if (r.status === 403 || r.status === 404) throw new Error(`GitHub verweigert den Zugriff (HTTP ${r.status}). Hat der Token die Berechtigung „Gists: Read and write“?`);
  if (!r.ok) throw new Error(`GitHub antwortet mit HTTP ${r.status}.`);
  return r;
}

/** Stand auf GitHub, den dieses Gerät zuletzt vollständig übernommen hat. */
const seen = new Map<string, string>();
/**
 * Beim allerersten Abgleich darf der automatisch vorbefüllte Wochenplan eines neuen Geräts
 * nie deine Woche vom anderen Gerät ersetzen, auch wenn er jünger ist.
 */
async function demoteAutoPlan(db: PerformanceDB) {
  const pins = (await db.settings.get('weekPins'))?.value as Record<string, unknown> | undefined;
  const auto = Object.values(pins ?? {}).every((v) => Array.isArray(v) && v.every((x: { auto?: boolean }) => x.auto));
  if (!auto) return;
  for (const k of ['weekPins', 'weekPrefill']) {
    T()[`${db.name}|settings|${k}`] = -2;
    delete TB()[`${db.name}|settings|${k}`];
  }
  flush();
}

let running: Promise<SyncState> | null = null;
/**
 * Holt den Stand des anderen Geräts, führt zusammen, übernimmt lokal und lädt nur bei Neuem verschlüsselt hoch.
 * quick: fragt nur, ob sich auf GitHub etwas geändert hat (Antwort 304 ohne Inhalt), solange hier nichts Neues liegt.
 */
export function syncDevices(db: PerformanceDB = defaultDb, opts: { quick?: boolean } = {}): Promise<SyncState> {
  return (running ??= run(db, opts).finally(() => { running = null; }));
}
async function run(db: PerformanceDB, { quick }: { quick?: boolean }): Promise<SyncState> {
  const prev = await loadSyncState(db);
  const token = (await db.settings.get('syncToken'))?.value as string | undefined;
  const pass = (await db.settings.get('calendarPassphrase'))?.value as string | undefined;
  const base = ((await db.settings.get('syncApiBase'))?.value as string | undefined) ?? 'https://api.github.com';
  const save = async (s: SyncState) => { await db.settings.put({ key: 'syncState', value: s }); return s; };
  const hadChanges = dirty;
  try {
    if (!token) throw new Error('Kein GitHub-Token hinterlegt.');
    if (!pass) throw new Error('Kein Kalender-Passwort hinterlegt. Der Abgleich nutzt dasselbe Passwort auf allen Geräten.');
    let gistId = prev.gistId;
    if (!gistId) {
      const list = (await (await gh(base, token, '/gists?per_page=100')).json()) as { id: string; files: Record<string, unknown> }[];
      gistId = list.find((g) => g.files?.[FILE])?.id;
    }
    let remote: Snapshot | null = null;
    let etag: string | null = null;
    if (gistId) {
      const known = quick && !dirty ? seen.get(db.name) : undefined;
      const res = await gh(base, token, `/gists/${gistId}`, {}, known);
      if (res.status === 304) { const s = { ...prev, lastSync: new Date().toISOString(), lastError: undefined }; return prev.lastError ? save(s) : s; }
      etag = res.headers.get('etag');
      const g = (await res.json()) as { files: Record<string, { content?: string; truncated?: boolean; raw_url?: string }> };
      const f = g.files?.[FILE];
      let text = f?.content;
      if (f?.truncated && f.raw_url) {
        const raw = await request(f.raw_url, {});
        if (!raw.ok) throw new Error(`GitHub antwortet mit HTTP ${raw.status}.`);
        text = await raw.text();
      }
      if (text) {
        let payload: EncryptedCalendar;
        try { payload = JSON.parse(text); } catch { throw new Error('Gemeinsamer Stand ist beschädigt.'); }
        try { remote = JSON.parse(await decryptCalendar(payload, pass)); } catch { throw new Error('Gemeinsamer Stand lässt sich nicht entschlüsseln. Ist auf allen Geräten dasselbe Kalender-Passwort eingetragen?'); }
      }
    }
    const lastMerged = (await db.settings.get('syncLast'))?.value as Snapshot | undefined;
    if (!lastMerged && remote) await demoteAutoPlan(db);
    dirty = false; // ab hier zählt jede Eingabe wieder als neu
    const local = await localSnapshot(db, deviceName());
    const merged = mergeSnapshots([local, ...(lastMerged ? [lastMerged] : []), ...(remote ? [remote] : [])]);
    merged.device = deviceName(); merged.at = new Date().toISOString();
    await applySnapshot(merged, db);
    await db.settings.put({ key: 'syncLast', value: merged });
    if (needsUpload(merged, remote)) {
      const content = JSON.stringify(await encryptCalendar(JSON.stringify(merged), pass));
      const body = JSON.stringify({ description: 'ELEVENX Abgleich (verschlüsselt)', files: { [FILE]: { content } }, ...(gistId ? {} : { public: false }) });
      const res = await gh(base, token, gistId ? `/gists/${gistId}` : '/gists', { method: gistId ? 'PATCH' : 'POST', body });
      gistId = ((await res.json()) as { id: string }).id;
      // Der eigene Stand wird beim nächsten Blick einmal gegengelesen: So fällt auf, wenn zwei Geräte gleichzeitig hochgeladen haben.
      seen.delete(db.name);
    } else if (etag) seen.set(db.name, etag);
    const other = remote?.device && remote.device !== deviceName();
    return await save({ gistId, lastSync: merged.at, records: Object.values(merged.tables).reduce((n, r) => n + Object.keys(r).length, 0), otherDevice: other ? remote!.device : prev.otherDevice, otherAt: other ? remote!.at : prev.otherAt });
  } catch (e) {
    dirty = dirty || hadChanges;
    await save({ ...prev, lastError: e instanceof Error ? e.message : String(e) });
    if (e instanceof OfflineError) throw e;
    return loadSyncState(db);
  }
}
