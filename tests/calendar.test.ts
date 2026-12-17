import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { PerformanceDB } from '../src/db/db';
import { parseIcs, classify } from '../src/calendar/ics';
import { mergeEvents } from '../src/calendar/sync';

const ics = readFileSync(new URL('./fixture.ics', import.meta.url), 'utf8');

describe('ICS', () => {
  it('erkennt Training und Spiel inkl. Auswärtsspiel', () => {
    const evs = parseIcs(ics, 'spielerplus', 'FC Heim');
    expect(evs).toHaveLength(3);
    expect(evs[0].type).toBe('club_training');
    expect(evs[1].type).toBe('match');
    expect(evs[1].homeAway).toBe('away');
    expect(evs[1].opponent).toBe('SV Musterstadt');
  });
  it('classify fallback', () => {
    expect(classify('Mannschaftsabend')).toBe('other');
    expect(classify('Punktspiel gegen X')).toBe('match');
  });
});

describe('Abgleich', () => {
  let db: PerformanceDB;
  beforeEach(async () => { db = new PerformanceDB('t' + Math.random()); await db.open(); });
  const now = new Date('2026-12-17T12:00:00Z');

  it('keine Duplikate, Änderungen und Absagen erkannt', async () => {
    const evs = parseIcs(ics, 'spielerplus');
    let r = await mergeEvents(evs, 'spielerplus', db, now);
    expect(r.added).toBe(2);
    r = await mergeEvents(evs, 'spielerplus', db, now);
    expect(r).toMatchObject({ added: 0, unchanged: 2 });
    const changed = parseIcs(ics.replace('LOCATION:Sportplatz', 'LOCATION:Kunstrasen'), 'spielerplus');
    r = await mergeEvents(changed, 'spielerplus', db, now);
    expect(r.updated).toBe(1);
    r = await mergeEvents(changed.filter((e) => e.externalUid !== 'm1@test'), 'spielerplus', db, now);
    expect(r.removed).toBe(1);
    expect((await db.events.where('externalUid').equals('m1@test').first())?.cancelled).toBe(true);
  });
});
