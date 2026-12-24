import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import picks from '../content/playlistPicks.json';
import { planDays } from '../src/engine/weekPlan';
import { HOLIDAY_BUDGET, PHASES } from '../src/engine/phase';
import type { Exercise, Plan, Workout } from '../src/db/types';
import { vacationPlanOk } from '../src/ui/useVacation';
import { gearTag, needsTowel, videoGearOk } from '../src/ui/videoRules';
import { VIDEOS } from '../src/ui/useWeekPlan';
import { pickLabel, type Pick } from '../src/ui/PlaylistPicks';

const P = plans as unknown as Plan[];
const byId = new Map(P.map((p) => [p.id, p]));
const PK = picks.picks as unknown as Pick[];
const videoOf = (s: { planId: string; sessionKey: string }) => s.planId.startsWith('video:') ? Number(s.planId.slice(6)) : byId.get(s.planId)?.sessions.find((x) => x.key === s.sessionKey)?.video;
const monday = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };

/** Prüft: kein Video an zwei Tagen hintereinander, höchstens 1× pro Kalenderwoche. */
function checkVariety(days: { date: Date; sessions: { planId: string; sessionKey: string }[] }[]) {
  const seen = new Map<number, Date[]>();
  for (const d of days) for (const s of d.sessions) { const n = videoOf(s); if (n != null) seen.set(n, [...(seen.get(n) ?? []), d.date]); }
  for (const [n, ds] of seen) {
    for (let i = 1; i < ds.length; i++) expect(ds[i].getTime() - ds[i - 1].getTime(), `Video ${n} zu dicht`).toBeGreaterThan(1.5 * 864e5);
    const weeks = ds.map(monday);
    expect(new Set(weeks).size, `Video ${n} mehrfach in einer Woche`).toBe(weeks.length);
  }
  return seen;
}

describe('Abwechslung (Nick, 24.12.: „Ich lauf mit dir“ 4× fast hintereinander)', () => {
  const today = new Date(2026, 11, 24, 15);
  const base = { events: [], workouts: [] as Workout[], plans: P, today, speedBeforeClub: false, horizon: 14, videos: VIDEOS };
  it('Ferien, 2 Wochen: kein Video doppelt hintereinander oder mehrfach pro Woche', () => {
    const r = planDays({ ...base, prefs: { budget: HOLIDAY_BUDGET }, phase: 'break', mode: 'holiday' });
    checkVariety(r.days);
  });
  it('Skiurlaub mit Band (nur Videos und Bandpläne möglich): trotzdem keine Wiederholung', () => {
    const vac = { from: '2026-12-19', to: '2027-01-02', equipment: ['band', 'mat'], ski: true };
    const ok = vacationPlanOk(vac, P, exercises as unknown as Exercise[]);
    const r = planDays({ ...base, prefs: { budget: PHASES.break.budget }, phase: 'break', mode: 'holiday', planOk: ok });
    const seen = checkVariety(r.days);
    expect((seen.get(4) ?? []).length).toBeLessThanOrEqual(2);
  });
});

describe('Handtuch-Videos (Nick, 23./24.12.)', () => {
  const towel = PK.filter((p) => needsTowel(p));
  it('bleiben wählbar, wenn ein Band da ist', () => {
    expect(towel.length).toBeGreaterThan(0);
    for (const p of towel) expect(videoGearOk(p, new Set(['band', ...(p.gear ?? [])])), String(p.n)).toBe(true);
  });
  it('ohne Band-Hinweistext', () => {
    for (const p of towel) expect(gearTag(p)).not.toMatch(/Handtuch|Terra/);
  });
});

describe('Video-Kurztitel (Nick, 24.12.)', () => {
  it('Kurzname + Minuten aus dem Titel, nicht die echte Videolänge', () => {
    const pull = PK.find((p) => p.n === 20)!;
    expect(pull.videoMin).not.toBe(pull.min);
    expect(pickLabel(pull)).toBe('Pull Day · 30 Min');
    for (const p of PK.filter((x) => x.kind)) {
      const m = (p.title.match(/(\d+)\s*(Min|Minute)/i) ?? [])[1];
      if (m) expect(pickLabel(p), String(p.n)).toContain(`· ${m} Min`);
      expect(pickLabel(p).length, String(p.n)).toBeLessThanOrEqual(34);
    }
  });
});
