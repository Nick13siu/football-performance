import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { PerformanceDB } from '../src/db/db';
import { applySnapshot, installTracking, localSnapshot } from '../src/db/deviceSync';
import { mergeSnapshots } from '../src/db/syncCore';

const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
async function twoDevices(tag: string) {
  const a = new PerformanceDB(`sync-a-${tag}`), b = new PerformanceDB(`sync-b-${tag}`);
  installTracking(a); installTracking(b);
  // Beide Geräte haben denselben SpielerPlus-Termin, aber mit anderer lokaler ID
  await b.events.add({ source: 'manual', type: 'other', title: 'nur Platzhalter', start: '2026-01-01T10:00:00Z', end: '2026-01-01T11:00:00Z' } as never);
  const ev = { source: 'spielerplus', externalUid: 'spiel-1', type: 'match', title: 'Spiel', start: '2026-12-13T13:00:00Z', end: '2026-12-13T15:00:00Z' };
  const idA = (await a.events.add({ ...ev } as never)) as number, idB = (await b.events.add({ ...ev } as never)) as number;
  return { a, b, idA, idB };
}
/** Ein Abgleich-Durchgang wie in der App: lokal + gemeinsamer Stand zusammenführen, übernehmen. */
async function sync(db: PerformanceDB, shared: ReturnType<typeof mergeSnapshots> | null) {
  const merged = mergeSnapshots([await localSnapshot(db), ...(shared ? [shared] : [])]);
  await applySnapshot(merged, db);
  return merged;
}

describe('Abgleich Laptop ↔ iPhone', () => {
  it('überträgt Check-in, Einheit mit Sätzen, Bewertung und Einstellungen', async () => {
    const { a, b, idB } = await twoDevices('1');
    await a.checkins.put({ date: '2026-12-18', illness: 'none', complaints: [], sleepHours: 7.5, fatigue: 2, savedAt: 'x' } as never);
    const wid = (await a.workouts.add({ title: 'Core', planId: 'core_huber', startedAt: '2026-12-18T16:00:00Z', legLoad: 'none', impact: 'none' } as never)) as number;
    await a.setLogs.bulkAdd([{ workoutId: wid, exerciseId: 'plank', setIndex: 0, seconds: 60, done: true }, { workoutId: wid, exerciseId: 'plank', setIndex: 1, seconds: 45, done: true }] as never);
    const evA = (await a.events.where('externalUid').equals('spiel-1').first())!;
    await a.teamLoads.put({ eventId: evA.id!, date: '2026-12-13', kind: 'match', minutes: 90, rpe: 8, savedAt: 'x' });
    await a.settings.put({ key: 'trainingPrefs', value: { extraPerWeek: 3 } });
    await a.settings.put({ key: 'calendarPassphrase', value: 'geheim' });
    await wait();
    const shared = await sync(a, null);
    await sync(b, shared);
    expect((await b.checkins.get('2026-12-18'))?.sleepHours).toBe(7.5);
    const w = (await b.workouts.toArray())[0];
    expect(w.title).toBe('Core');
    expect(await b.setLogs.where('workoutId').equals(w.id!).count()).toBe(2);
    expect((await b.teamLoads.get(idB))?.rpe).toBe(8);
    expect((await b.settings.get('trainingPrefs'))?.value).toEqual({ extraPerWeek: 3 });
    expect(await b.settings.get('calendarPassphrase')).toBeUndefined();
  });

  it('neuere Änderung gewinnt, Löschungen kommen an, Einträge beider Geräte bleiben', async () => {
    const { a, b } = await twoDevices('2');
    await a.checkins.put({ date: '2026-12-17', illness: 'none', complaints: [], sleepHours: 6, savedAt: 'x' } as never);
    await a.testResults.add({ testId: 'cmj', date: '2026-12-10', value: 40 });
    await wait();
    let shared = await sync(a, null);
    shared = await sync(b, shared);
    await wait(20);
    // iPhone (b) ändert den Check-in und trägt etwas Neues ein, Laptop (a) löscht den Test
    await b.checkins.put({ date: '2026-12-17', illness: 'none', complaints: [], sleepHours: 8, savedAt: 'y' } as never);
    await b.checkins.put({ date: '2026-12-18', illness: 'none', complaints: [], sleepHours: 7, savedAt: 'y' } as never);
    await a.testResults.where('testId').equals('cmj').delete();
    await wait();
    shared = await sync(b, shared);
    shared = await sync(a, shared);
    shared = await sync(b, shared);
    for (const db of [a, b]) {
      expect((await db.checkins.get('2026-12-17'))?.sleepHours).toBe(8);
      expect(await db.checkins.get('2026-12-18')).toBeTruthy();
      expect(await db.testResults.count()).toBe(0);
    }
  });

  it('Angabe zu einem künftigen Termin, den das Gerät noch nicht kennt, geht nicht verloren', async () => {
    const a = new PerformanceDB('sync-a-3'), b = new PerformanceDB('sync-b-3');
    installTracking(a); installTracking(b);
    const id = (await a.events.add({ source: 'spielerplus', externalUid: 'neu', type: 'club_training', title: 'Training', start: '2099-12-16T18:00:00Z', end: '2099-12-16T19:30:00Z' } as never)) as number;
    await a.teamLoads.put({ eventId: id, date: '2099-12-16', kind: 'club_training', minutes: 80, rpe: 6, savedAt: 'x' });
    await wait();
    const shared = await sync(a, null);
    const afterB = await sync(b, shared); // b hat den Termin noch nicht
    expect(await b.teamLoads.count()).toBe(0);
    expect(Object.keys(afterB.tables.teamLoads ?? {})).toEqual(['uid:neu']);
    const idB = (await b.events.add({ source: 'spielerplus', externalUid: 'neu', type: 'club_training', title: 'Training', start: '2099-12-16T18:00:00Z', end: '2099-12-16T19:30:00Z' } as never)) as number;
    await sync(b, afterB);
    expect((await b.teamLoads.get(idB))?.rpe).toBe(6);
  });
});

describe('Erster Abgleich mit frischem Gerät', () => {
  it('Standardwerte am Laptop überschreiben nicht das echte Profil vom iPhone', async () => {
    const phone = new PerformanceDB('sync-a-4'), laptop = new PerformanceDB('sync-b-4');
    // Altbestand ohne Zeitstempel (vor dem Abgleich angelegt), Tracking erst danach
    await phone.profile.put({ id: 'me', name: '', level: 'Landesliga', goals: [], bodyWeightKg: 74, position: 'ZOM' });
    await laptop.profile.put({ id: 'me', name: '', level: 'Landesliga', goals: [] });
    installTracking(phone); installTracking(laptop);
    const lap = await sync(laptop, null); // Laptop gleicht zuerst ab
    await sync(phone, lap);
    const shared = mergeSnapshots([await localSnapshot(phone), lap]);
    await sync(laptop, shared);
    expect((await laptop.profile.get('me'))?.bodyWeightKg).toBe(74);
    expect((await phone.profile.get('me'))?.bodyWeightKg).toBe(74);
  });
});
