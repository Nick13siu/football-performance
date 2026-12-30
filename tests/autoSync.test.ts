import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mergeEvents } from '../src/calendar/sync';
import { PerformanceDB } from '../src/db/db';
import { applySnapshot, deviceName, installTracking, localSnapshot, syncDevices } from '../src/db/deviceSync';
import { emptySnapshot, needsUpload } from '../src/db/syncCore';
import { makeSetupCode, readSetupCode } from '../src/db/setupCode';
import { calendarUpToDate } from '../src/engine/weekPrefill';

/** Nachgebautes GitHub-Gist mit ETag. */
function fakeGitHub() {
  const g = { body: null as string | null, rev: 0, calls: [] as string[] };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET', etag = `"${g.rev}"`;
    const h = init.headers as Record<string, string>;
    const reply = (status: number, data?: unknown) => { g.calls.push(`${method} ${status}`); return new Response(status === 304 ? null : JSON.stringify(data), { status, headers: { etag: `"${g.rev}"` } }); };
    if (method !== 'GET') { g.body = JSON.parse(init.body as string).files['elevenx-sync.json'].content; g.rev++; return reply(200, { id: 'g1' }); }
    if (url.includes('per_page')) return reply(200, g.body ? [{ id: 'g1', files: { 'elevenx-sync.json': {} } }] : []);
    if (h['If-None-Match'] === etag) return reply(304);
    return reply(200, { files: { 'elevenx-sync.json': { content: g.body } } });
  });
  return g;
}
async function device(name: string) {
  const db = new PerformanceDB(name);
  installTracking(db);
  await db.settings.bulkPut([{ key: 'syncToken', value: 't' }, { key: 'calendarPassphrase', value: 'geheimes-passwort' }]);
  return db;
}
const later = () => new Promise((r) => setTimeout(r, 5));
afterEach(() => vi.unstubAllGlobals());

describe('Laufender Abgleich iPhone ↔ iPad', () => {
  it('Änderungen gehen in beide Richtungen, ohne Neues wird nichts hochgeladen', async () => {
    const g = fakeGitHub();
    const phone = await device('auto-a1'), pad = await device('auto-b1');
    await phone.checkins.put({ date: '2026-12-30', illness: 'none', complaints: [], sleepHours: 8, savedAt: 'x' } as never);
    await syncDevices(phone);
    await syncDevices(pad);
    expect((await pad.checkins.get('2026-12-30'))?.sleepHours).toBe(8);
    await later();
    await pad.checkins.update('2026-12-30', { sleepHours: 6 });
    await syncDevices(pad, { quick: true });
    await syncDevices(phone, { quick: true });
    expect((await phone.checkins.get('2026-12-30'))?.sleepHours).toBe(6);
    // Beide Geräte offen, niemand gibt etwas ein: kein Hin und Her
    await syncDevices(pad, { quick: true });
    const n = g.calls.length;
    for (let i = 0; i < 3; i++) { await syncDevices(phone, { quick: true }); await syncDevices(pad, { quick: true }); }
    expect(new Set(g.calls.slice(n))).toEqual(new Set(['GET 304']));
  });

  it('gleichzeitiges Hochladen: der überschriebene Eintrag kommt beim nächsten Blick zurück', async () => {
    const g = fakeGitHub();
    const phone = await device('auto-a2'), pad = await device('auto-b2');
    await syncDevices(phone); await syncDevices(pad);
    const before = g.body;
    await phone.testResults.add({ testId: 'cmj', date: '2026-12-30', value: 41 });
    await syncDevices(phone);
    g.body = before; g.rev++; // iPad hat auf altem Stand darübergeschrieben
    await syncDevices(phone, { quick: true });
    await syncDevices(pad, { quick: true });
    expect((await pad.testResults.toArray()).map((t) => t.value)).toEqual([41]);
  });

  it('neues iPad überschreibt die eigene Woche vom iPhone nicht mit seiner Vorbefüllung', async () => {
    fakeGitHub();
    const phone = await device('auto-a3'), pad = await device('auto-b3');
    const own = { '2026-12-31': { kind: 'core', planId: 'x', sessionKey: 'A', title: 'Meine Wahl', minutes: 20 } };
    await phone.settings.put({ key: 'weekPins', value: own });
    await syncDevices(phone);
    await later();
    await pad.settings.put({ key: 'weekPins', value: { '2026-12-31': [{ kind: 'upper', planId: 'y', sessionKey: 'A', title: 'Auto', minutes: 30, auto: true }] } });
    await syncDevices(pad); await syncDevices(phone);
    for (const db of [phone, pad]) expect((await db.settings.get('weekPins'))?.value).toEqual(own);
  });

  it('Eingabe während der Übernahme bleibt erhalten und zählt als neu', async () => {
    const phone = await device('auto-a4');
    await phone.checkins.put({ date: '2026-12-29', illness: 'none', complaints: [], sleepHours: 5, savedAt: 'x' } as never);
    const shared = emptySnapshot();
    shared.tables.checkins = { '2026-12-28': { t: 5, v: { date: '2026-12-28', sleepHours: 7 } } };
    const t0 = (await localSnapshot(phone)).tables.checkins['2026-12-29'].t;
    await later();
    await Promise.all([applySnapshot(shared, phone), phone.checkins.update('2026-12-29', { sleepHours: 9 })]);
    const s = await localSnapshot(phone);
    expect(s.tables.checkins['2026-12-29'].t).toBeGreaterThan(t0);
    expect(s.tables.checkins['2026-12-29'].v.sleepHours).toBe(9);
    expect(s.tables.checkins['2026-12-28'].t).toBe(5); // Übernommenes behält die Zeit des anderen Geräts
  });

  it('ohne Netz: Eingabe bleibt vorgemerkt und geht danach hoch', async () => {
    const pad = await device('auto-b5');
    vi.stubGlobal('fetch', async () => { throw new TypeError('Load failed'); });
    await pad.testResults.add({ testId: 'cmj', date: '2026-12-30', value: 40 });
    await expect(syncDevices(pad, { quick: true })).rejects.toThrow('Keine Verbindung');
    const g = fakeGitHub();
    const s = await syncDevices(pad, { quick: true });
    expect(s.lastError).toBeUndefined();
    expect(g.body).toBeTruthy();
  });
});

describe('Hilfen', () => {
  it('erkennt das iPad trotz Mac-Kennung', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
    expect(deviceName({ userAgent: mac, maxTouchPoints: 5 })).toBe('iPad');
    expect(deviceName({ userAgent: mac, maxTouchPoints: 0 })).toBe('Gerät');
    expect(deviceName({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 })).toBe('iPhone');
  });
  it('Verbindungscode: hin und zurück, auch mit Umlauten und Zeilenumbruch', () => {
    const s = { token: 'github_pat_abc', pass: 'Grün & Weiß ⚽ 1904' };
    const c = makeSetupCode(s);
    expect(readSetupCode(` ${c.slice(0, 20)}\n${c.slice(20)} `)).toEqual(s);
    expect(readSetupCode('github_pat_abc')).toBeNull();
    expect(readSetupCode(c.slice(0, -5))).toBeNull();
  });
  it('lädt nur hoch, wenn auf GitHub etwas fehlt', () => {
    const a = emptySnapshot(), b = emptySnapshot();
    a.tables.x = { k: { t: 2, v: {} } }; b.tables.x = { k: { t: 2, v: {} } };
    expect(needsUpload(a, null)).toBe(true);
    expect(needsUpload(a, b)).toBe(false);
    a.tomb.x = { z: 3 };
    expect(needsUpload(a, b)).toBe(true);
  });
  it('plant nur mit mindestens so aktuellen Terminen wie das andere Gerät um', () => {
    const p = { week: 'w', sig: {}, cal: '2026-12-30T12:00:00Z' };
    expect(calendarUpToDate('2026-12-30T10:00:00Z', p)).toBe(false);
    expect(calendarUpToDate(undefined, p)).toBe(false);
    expect(calendarUpToDate('2026-12-30T12:00:00Z', p)).toBe(true);
    expect(calendarUpToDate(undefined, { week: 'w', sig: {} })).toBe(true);
  });
});

describe('Gleiche Werte auf beiden Geräten', () => {
  const past = { source: 'spielerplus', type: 'match', title: 'Hallenspiel', start: '2026-12-20T17:00:00.000Z', end: '2026-12-20T18:30:00.000Z' } as const;
  it('alter Vereinstermin, den SpielerPlus nicht mehr liefert, kommt samt Bewertung aufs iPad', async () => {
    fakeGitHub();
    const phone = await device('same-a1'), pad = await device('same-b1');
    const id = (await phone.events.add({ ...past, externalUid: 'alt' } as never)) as number;
    await phone.teamLoads.put({ eventId: id, date: '2026-12-20', kind: 'match', minutes: 90, rpe: 8, savedAt: 'x' });
    await pad.events.add({ ...past, title: 'anderer', externalUid: 'andere-id' } as never); // andere lokale IDs
    await syncDevices(phone); await syncDevices(pad);
    const ev = (await pad.events.where('externalUid').equals('alt').first())!;
    expect((await pad.teamLoads.get(ev.id!))?.rpe).toBe(8);
    // Der nächste Kalenderabruf ohne diesen Termin lässt ihn stehen
    await mergeEvents([], 'spielerplus', pad);
    expect((await pad.events.get(ev.id!))?.cancelled).toBeFalsy();
  });
  it('kurzfristige Absage gilt auch auf dem Gerät, das aus war; gelieferte Termine bleiben', async () => {
    fakeGitHub();
    const phone = await device('same-a2'), pad = await device('same-b2');
    await phone.events.bulkAdd([{ ...past, externalUid: 'weg', cancelled: true }, { ...past, externalUid: 'da', contentHash: 'h', cancelled: true }] as never);
    await pad.events.bulkAdd([{ ...past, externalUid: 'weg' }, { ...past, externalUid: 'da', contentHash: 'h' }] as never);
    await mergeEvents([{ ...past, externalUid: 'da', contentHash: 'h' } as never], 'spielerplus', pad);
    await syncDevices(phone); await syncDevices(pad);
    const c = async (u: string) => !!(await pad.events.where('externalUid').equals(u).first())?.cancelled;
    expect(await c('weg')).toBe(true);
    expect(await c('da')).toBe(false);
  });
});
