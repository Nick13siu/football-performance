import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import picks from '../content/playlistPicks.json';
import { planDays } from '../src/engine/weekPlan';
import { HOLIDAY_BUDGET, PHASES, budgetTotal, holidayOn, weekMode } from '../src/engine/phase';
import { dueReminders } from '../src/engine/reminders';
import type { CalendarEvent, Plan, Workout } from '../src/db/types';

let nextId = 500;
const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ id: nextId++, source: 'manual', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
// Nicks Saisonwoche: Vereinstraining Mo/Di/Do, Spiel So. Heute Di 5.1.2027 (Spiel So 3.1. liegt hinter uns).
const events = [ev('match', '2027-01-03', 15), ev('club_training', '2027-01-04', 19), ev('club_training', '2027-01-05', 19), ev('club_training', '2027-01-07', 19), ev('match', '2027-01-10', 15),
  ev('club_training', '2027-01-11', 19), ev('club_training', '2027-01-12', 19), ev('club_training', '2027-01-14', 19)];
const today = new Date(2027, 0, 5, 8);
const base = { events, workouts: [] as Workout[], plans: plans as Plan[], today, speedBeforeClub: false, horizon: 7 };
const planById = new Map((plans as Plan[]).map((p) => [p.id, p]));

const VIDEOS = (picks.picks as { n: number; short?: string; title: string; kind?: string; min?: number; hard?: boolean; phases?: string[]; gear?: string[]; area?: string }[]).filter((p) => p.kind && p.min).map((p) => ({ n: p.n, title: p.short ?? p.title, kind: p.kind, min: p.min, hard: p.hard, phases: p.phases, gear: p.gear ?? [], area: p.area }));
describe('Saison-Modus (Nick, 23.12.)', () => {
  const r = planDays({ ...base, videos: VIDEOS as never, prefs: { budget: PHASES.season.budget }, phase: 'season', mode: 'season' });
  it('Vereinstag: keine Zusatzeinheit, nur optionale Aktivierung 5–10 Min', () => {
    const clubDays = r.days.filter((x) => x.club);
    for (const d of clubDays) {
      if (d.sessions.length) {
        // höchstens eine kurze Vorbeugung (FIFA 11+ Teil 2), dann keine zusätzliche Aktivierung
        expect(d.sessions).toHaveLength(1);
        expect(d.sessions[0].kind).toBe('prehab');
        expect(d.sessions[0].minutes).toBeLessThanOrEqual(12);
        expect(d.pre).toBeUndefined();
      } else {
        expect(d.pre?.planId).toBe('pre_activation');
        expect(d.pre!.minutes).toBeLessThanOrEqual(10);
      }
    }
    expect(clubDays.some((d) => d.pre)).toBe(true);
    expect(planById.get('pre_activation')!.durationMin).toBeLessThanOrEqual(10);
  });
  it('Nick 24.12.: 2× Oberkörper, 1× intensiv (auch mit Sprüngen), keine Zusatz-Beine, höchstens 2 Einheiten am Tag', () => {
    const all = r.days.flatMap((d) => d.sessions);
    const speed = all.filter((s) => s.kind === 'speed');
    expect(speed.length).toBeGreaterThanOrEqual(1);
    for (const s of speed) expect(s.planId.startsWith('video:') || s.planId === 'erg_speed').toBe(true);
    expect(all.filter((s) => s.kind === 'legs')).toHaveLength(0);
    for (const d of r.days) expect(d.sessions.length).toBeLessThanOrEqual(2);
    expect(all.filter((s) => s.kind === 'upper').length).toBeGreaterThanOrEqual(2);
    for (const d of r.days.filter((x) => x.sessions.some((s) => s.kind === 'speed'))) { expect(d.club).toBeUndefined(); expect(d.tag).not.toBe('MD+1'); }
  });
  it('MD-1 bleibt kurz: nur Aktivierung/Mobility', () => {
    const md1 = r.days.find((d) => d.tag === 'MD-1')!;
    expect(md1.fixed?.planId).toBe('mobility_flow');
    expect(md1.sessions).toEqual([]);
  });
  it('freie Tage (Mi, Fr) tragen die Einheiten, Fr ohne schwere Beine', () => {
    const wed = r.days.find((d) => d.date.getDay() === 3)!, fri = r.days.find((d) => d.date.getDay() === 5)!;
    expect(wed.sessions.length + fri.sessions.length).toBeGreaterThanOrEqual(3);
    for (const s of fri.sessions) expect(['none', 'low']).toContain(planById.get(s.planId)?.legLoad ?? 'none');
  });
});

describe('Feste Wochentrainings (Nick, 24.12.)', () => {
  const r = planDays({ ...base, horizon: 10, prefs: { budget: PHASES.season.budget }, phase: 'season', mode: 'season' });
  const all = r.days.flatMap((d) => d.sessions);
  it('Oberkörper 2×: erst Druck, dann Zug; Rumpf und Prehab aus den Wochentrainings', () => {
    const upper = all.filter((s) => s.kind === 'upper').map((s) => s.planId);
    expect(upper.slice(0, 2)).toEqual(['wk_upper_a', 'wk_upper_b']);
    expect(all.filter((s) => s.kind === 'core').every((s) => s.planId === 'wk_core')).toBe(true);
    expect(all.filter((s) => s.kind === 'prehab').every((s) => ['wk_prehab', 'fifa11_part2'].includes(s.planId))).toBe(true);
  });
  it('Standard 30 Min, jede Version hat ein Video als Grundlage', () => {
    expect(all.find((s) => s.planId === 'wk_upper_a')?.sessionKey).toBe('30');
    for (const id of ['wk_upper_a', 'wk_upper_b', 'wk_legs', 'wk_core', 'wk_prehab']) for (const s of planById.get(id)!.sessions) expect(s.video, `${id}/${s.key}`).toBeTypeOf('number');
  });
  it('Spieltag hat immer die Pre-Match-Routine, Vereinstage die Pre-Training-Routine', () => {
    for (const d of r.days.filter((x) => x.match)) expect(d.pre?.planId).toBe('matchday');
    for (const d of r.days.filter((x) => x.club && !x.match && !x.sessions.some((s) => s.kind === 'prehab'))) expect(d.pre?.planId).toBe('pre_activation');
  });
  it('gleiche Woche, gleiche Pläne: zwei Wochen nutzen dieselben Pläne', () => {
    const ids = (from: number, to: number) => [...new Set(r.days.slice(from, to).flatMap((d) => d.sessions.map((s) => s.planId)))].sort();
    expect(ids(0, 5).every((id) => id.startsWith('wk_') || id === 'fifa11_part2')).toBe(true);
    expect(ids(5, 10).every((id) => id.startsWith('wk_') || id === 'fifa11_part2')).toBe(true);
  });
});

describe('Ferien-Modus', () => {
  it('intensive Reize nur mit 48 h bis zum Spiel und ohne Vereinstraining heute oder morgen', () => {
    const r = planDays({ ...base, horizon: 10, prefs: { budget: HOLIDAY_BUDGET }, phase: 'season', mode: 'holiday' });
    const intense = ['lower_explosive', 'legs_single', 'decel_accel', 'speed_stages', 'top_speed', 'prep_stages', 'erg_speed', 'erg_legs'];
    for (let i = 0; i < r.days.length; i++) {
      const d = r.days[i];
      for (const s of d.sessions.filter((x) => intense.includes(x.planId))) {
        expect(d.club).toBeUndefined();
        expect(r.days[i + 1]?.club).toBeUndefined();
        expect(d.tag === 'MD-1' || d.tag === 'MD-2').toBe(false);
      }
    }
  });
  it('spielfreie Pause (Nick 24.12. 22:52): wie Saison, dazu Peloton oder Läufe statt Vereinstraining', () => {
    const r = planDays({ ...base, events: [], today: new Date(2027, 0, 11, 8), horizon: 7, prefs: { budget: PHASES.break.budget }, phase: 'break', mode: 'holiday' });
    const all = r.days.flatMap((d) => d.sessions);
    expect(all.some((s) => s.kind === 'speed' && s.planId !== 'running_technique')).toBe(true);
    expect(all.filter((s) => s.kind === 'upper')).toHaveLength(2);
    expect(all.filter((s) => s.kind === 'prehab')).toHaveLength(1);
    expect(all.filter((s) => s.kind === 'legs')).toHaveLength(0);
    expect(all.filter((s) => s.kind === 'zone2')).toHaveLength(2);
    // Volumen runter (Nick 23:05): Einheiten bis 30 Min, höchstens Prehab als zweite Einheit am Tag.
    for (const s of all) expect(s.minutes).toBeLessThanOrEqual(30);
    for (const d of r.days) expect(d.sessions.filter((s) => s.kind !== 'prehab').length).toBeLessThanOrEqual(1);
  });
  it('Ferien mit Vereinstraining: Zone 2 nur für die fehlenden Vereinstrainings', () => {
    // Woche 4.–10.1.: 3 Vereinstrainings → kein Zusatzlauf; nur 1 Vereinstraining → 1 Lauf/Peloton.
    const r = planDays({ ...base, horizon: 7, prefs: { budget: HOLIDAY_BUDGET }, phase: 'season', mode: 'holiday' });
    expect(r.weeks[0].budget.zone2).toBe(0);
    const one = planDays({ ...base, events: [ev('club_training', '2027-01-12', 19)], today: new Date(2027, 0, 11, 8), horizon: 7, prefs: { budget: HOLIDAY_BUDGET }, phase: 'season', mode: 'holiday' });
    expect(one.weeks[0].budget.zone2).toBe(1);
    expect(one.days.flatMap((d) => d.sessions).filter((s) => s.kind === 'zone2')).toHaveLength(1);
  });
});

describe('Budgets und Schalter', () => {
  it('Vorbereitung mit Vereinstraining hat weniger Einheiten als Pause und Ferien', () => {
    expect(budgetTotal(PHASES.prep.budget)).toBeLessThan(budgetTotal(HOLIDAY_BUDGET));
    expect(budgetTotal(PHASES.prep.budget)).toBeLessThan(budgetTotal(PHASES.break.budget));
    expect(PHASES.season.budget.speed).toBe(1);
    expect(PHASES.season.budget.core).toBe(0);
    expect(PHASES.season.budget.upper).toBe(2);
  });
  it('Modus: Saison nur ohne Schalter, Pause und Vorbereitung sind Ferien-Modus', () => {
    expect(weekMode('season', false)).toBe('season');
    expect(weekMode('season', true)).toBe('holiday');
    expect(weekMode('break', false)).toBe('holiday');
    expect(weekMode('prep', false)).toBe('holiday');
    expect(holidayOn('2027-01-10', '2027-01-10')).toBe(true);
    expect(holidayOn('2027-01-10', '2027-01-11')).toBe(false);
    expect(holidayOn(undefined, '2027-01-11')).toBe(false);
  });
  it('Vorbereitung: volle Teamwoche deckelt auf Oberkörper, Prehab und Mobility', () => {
    const prepEvents = [ev('club_training', '2027-01-04', 19), ev('club_training', '2027-01-05', 19), ev('club_training', '2027-01-06', 19), ev('club_training', '2027-01-07', 19), ev('match', '2027-01-09', 15)];
    const r = planDays({ ...base, events: prepEvents, today: new Date(2027, 0, 4, 8), prefs: { budget: PHASES.prep.budget }, phase: 'prep', mode: 'holiday' });
    expect(r.weeks[0].full).toBe(true);
    expect(r.days.flatMap((d) => d.sessions).some((s) => ['legs', 'speed', 'zone2'].includes(s.kind))).toBe(false);
  });
});

describe('Kein Training morgens an Schultagen', () => {
  const free: CalendarEvent[] = [ev('match', '2027-01-17', 15)];
  it('Anstoß Mo–Fr frühestens 14 Uhr, auch wenn früher eingestellt', () => {
    const at = (h: number) => new Date(Date.UTC(2027, 0, 13, h - 1)); // Mi, Berlin = UTC+1
    expect(dueReminders(free, at(7), { nudgeHourWeekday: 7 }).some((r) => r.tag === 'nudge')).toBe(false);
    expect(dueReminders(free, at(14), { nudgeHourWeekday: 7 }).some((r) => r.tag === 'nudge')).toBe(true);
    expect(dueReminders(free, at(16), { nudgeHourWeekday: 16 }).some((r) => r.tag === 'nudge')).toBe(true);
  });
});
