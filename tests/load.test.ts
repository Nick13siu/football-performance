import { describe, expect, it } from 'vitest';
import { loadEntries, loadTrend, unratedTeamEvents } from '../src/engine/load';
import type { CalendarEvent, TeamLoad } from '../src/db/types';

const now = new Date(2026, 11, 17, 12);
const d = (ago: number) => { const x = new Date(now); x.setDate(x.getDate() - ago); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const tl = (ago: number, minutes: number, rpe: number, id = ago): TeamLoad => ({ eventId: id, date: d(ago), kind: 'club_training', minutes, rpe, savedAt: '' });

describe('Session-RPE-Last', () => {
  it('Minuten × RPE', () => {
    expect(loadEntries([tl(1, 90, 6)], [])[0].au).toBe(540);
  });
  it('Sprung über 50 % gegenüber den Vorwochen wird markiert', () => {
    const e = loadEntries([tl(1, 90, 8), tl(2, 90, 8), tl(3, 90, 8), tl(9, 90, 5), tl(16, 90, 5), tl(23, 90, 5)], []);
    const t = loadTrend(e, now);
    expect(t.week).toBe(2160);
    expect(t.avg).toBe(450);
    expect(t.spike).toBe(true);
  });
  it('fragt nur vergangene, unbewertete Termine ab', () => {
    const ev = (id: number, hAgo: number): CalendarEvent => ({ id, source: 'manual', type: 'club_training', title: 'T', start: new Date(now.getTime() - (hAgo + 2) * 36e5).toISOString(), end: new Date(now.getTime() - hAgo * 36e5).toISOString() });
    const open = unratedTeamEvents([ev(1, 5), ev(2, -3), ev(3, 100)], [tl(0, 90, 5, 9)], now);
    expect(open.map((e) => e.id)).toEqual([1]);
  });
});
