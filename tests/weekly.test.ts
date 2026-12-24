import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import picks from '../content/playlistPicks.json';
import quotes from '../content/quotes.json';
import type { Exercise, Plan, Workout } from '../src/db/types';
import { videoCoach, videoLevel, videoRpes } from '../src/engine/videoProgress';
import { quoteOfDay } from '../src/engine/quotes';
import { vacationPlanOk } from '../src/ui/useVacation';
import { needsTowel } from '../src/ui/videoRules';

const P = plans as unknown as Plan[];
const byId = new Map(P.map((p) => [p.id, p]));
const PK = picks.picks as { n: number; hard?: boolean; kind?: string; needs?: string; gear?: string[] }[];

describe('Wochentrainings (Nick, 24.12.)', () => {
  const weekly = P.filter((p) => p.weekly);
  it('5 Wochentrainings, jede Version mit Video aus der Playlist und mindestens 1 Zusatzübung', () => {
    expect(weekly.map((p) => p.id).sort()).toEqual(['wk_core', 'wk_legs', 'wk_prehab', 'wk_upper_a', 'wk_upper_b']);
    for (const p of weekly) for (const s of p.sessions) {
      const v = PK.find((x) => x.n === s.video);
      expect(v, `${p.id}/${s.key}`).toBeDefined();
      expect(v!.hard, `${p.id}/${s.key} hart`).toBeFalsy();
      expect(s.items.length).toBeGreaterThan(0);
    }
  });
  it('Versionen 15/30/45 (Prehab 15), Urlaub nur Band und Körpergewicht', () => {
    for (const id of ['wk_upper_a', 'wk_upper_b', 'wk_legs', 'wk_core']) expect(byId.get(id)!.sessions.filter((s) => Number(s.key)).map((s) => s.key).sort()).toEqual(['15', '30', '45']);
    const ok = vacationPlanOk({ from: '2026-12-19', to: '2027-01-02', equipment: ['band', 'mat'] }, P, exercises as unknown as Exercise[]);
    for (const id of ['wk_upper_a', 'wk_upper_b', 'wk_legs']) { expect(ok(id, 'U'), id).toBe(true); expect(ok(id, '30'), id).toBe(false); expect(ok(id)).toBe(true); }
    for (const id of ['wk_upper_a', 'wk_upper_b', 'wk_legs', 'wk_core']) { const u = byId.get(id)!.sessions.find((s) => s.key === 'U'); if (u) { const v = PK.find((x) => x.n === u.video)!; expect(v.gear?.length ?? 0).toBe(0); } }
  });
  it('Handtuch-Videos nur, wo ein Band-Ersatz geht', () => {
    for (const p of weekly) for (const s of p.sessions) { const v = PK.find((x) => x.n === s.video)!; if (needsTowel(v as never)) expect(p.id).toMatch(/upper/); }
  });
  it('Ergänzungen haben 15/30/45 Min', () => {
    for (const id of ['erg_speed', 'erg_legs', 'erg_cardio']) expect(byId.get(id)!.sessions.map((s) => s.key).sort()).toEqual(['15', '30', '45']);
  });
});

describe('Video-Steigerung', () => {
  it('leicht → Stufe hoch, sehr schwer → zurück, max 4', () => {
    expect(videoLevel([])).toBe(1);
    expect(videoLevel([5])).toBe(2);
    expect(videoLevel([5, 7, 6])).toBe(3);
    expect(videoLevel([5, 5, 5, 5, 5])).toBe(4);
    expect(videoLevel([5, 9])).toBe(1);
    expect(videoCoach('upper', [5]).change).toBe('up');
    expect(videoCoach('core', [9]).change).toBe('same');
    expect(videoCoach('legs', []).tip).toMatch(/Video normal/);
  });
  it('RPE aus Einheiten mit demselben Video', () => {
    const w = [
      { id: 1, planId: 'wk_upper_a', sessionKey: '30', finishedAt: '2027-01-06T18:00:00', rpe: 6 },
      { id: 2, planId: 'wk_upper_a', sessionKey: 'U', finishedAt: '2027-01-13T18:00:00', rpe: 8 },
      { id: 3, planId: 'wk_upper_b', sessionKey: '30', finishedAt: '2027-01-08T18:00:00', rpe: 5 },
    ] as unknown as Workout[];
    expect(videoRpes(5, P, w)).toEqual([6, 8]);
  });
});

describe('Motivationsspruch', () => {
  it('jeden Tag ein anderer', () => {
    expect(quotes.quotes.length).toBeGreaterThanOrEqual(30);
    expect(quoteOfDay(new Date(2027, 0, 5))).not.toBe(quoteOfDay(new Date(2027, 0, 6)));
    for (const q of quotes.quotes) expect(q.split(' ').length).toBeLessThanOrEqual(12);
  });
});
