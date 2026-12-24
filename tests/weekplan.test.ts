import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import { planDays, planWeek, workoutKind, type Pins } from '../src/engine/weekPlan';
import { buildLoadContext } from '../src/engine/rules';
import type { CalendarEvent, Expected, Plan, Workout } from '../src/db/types';

let nextId = 1;
const ev = (type: CalendarEvent['type'], d: string, h: number): CalendarEvent => ({ id: nextId++, source: 'manual', type, title: type, start: new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString(), end: new Date(`${d}T${String(h + 2).padStart(2, '0')}:00:00`).toISOString() });
// Mo 4.1.2027; Spiel So 3.1. und So 10.1.; Vereinstraining Di, Mi, Fr; Folgewoche Spiel Mi 13.1. (englische Woche)
const events = [ev('match', '2027-01-03', 15), ev('club_training', '2027-01-05', 19), ev('club_training', '2027-01-06', 19), ev('club_training', '2027-01-08', 19), ev('match', '2027-01-10', 15), ev('match', '2027-01-13', 19)];
const clubIds = events.filter((e) => e.type === 'club_training').map((e) => e.id!);
const SEASON = { speed: 1, legs: 1, upper: 1, zone2: 1, core: 0 };
const today = new Date(2027, 0, 4, 8);
const base = { events, workouts: [] as Workout[], plans: plans as Plan[], prefs: { budget: SEASON }, today };
const kindsOn = (r: ReturnType<typeof planDays>, i: number) => r.days[i].sessions.map((s) => s.kind);
const dayOf = (r: ReturnType<typeof planDays>, kind: string) => r.days.findIndex((d) => d.sessions.some((s) => s.kind === kind));

describe('Wochenplaner V2', () => {
  const r = planDays(base);
  it('feste Tage: Regeneration nach dem Spiel, Aktivierung davor, Spiel', () => {
    expect(r.days[0].fixed?.title).toBe('Regeneration');
    expect(r.days[5].fixed?.planId).toBe('mobility_flow');
    expect(r.days[6].fixed?.title).toBe('Spiel');
    expect(kindsOn(r, 5)).toEqual([]);
    expect(kindsOn(r, 6)).toEqual([]);
  });
  it('Speed vor dem Vereinstraining mit 48 h Puffer, Beine mit 48 h Abstand zu Speed und Spiel', () => {
    const speed = dayOf(r, 'speed'), legs = dayOf(r, 'legs');
    expect(speed).toBe(1); // Di: >48 h nach dem Spiel, Mi würde die Beine blockieren
    expect(r.days[speed].sessions[0].planId).toBe('speed_pre_training');
    expect(r.days[speed].club).toBeDefined();
    expect(legs).toBe(3); // Do
    expect(Math.abs(legs - speed)).toBeGreaterThanOrEqual(2);
  });
  it('Oberkörper an einem Tag, an dem die Beine Pause brauchen; Zone 2 nicht am Vereinstrainingstag', () => {
    const upper = dayOf(r, 'upper');
    expect(upper).toBe(4); // Fr, Tag nach den Beinen
    // Woche ohne freien lockeren Tag: Zone 2 findet keinen Platz und wird gemeldet (Regeneration an MD+1 enthält Peloton locker)
    expect(r.weeks[0].missing).toEqual(['zone2']);
    const loose = planDays({ ...base, events: events.filter((e) => e.start.slice(0, 10) !== '2027-01-06') });
    const z = loose.days.filter((d) => d.sessions.some((s) => s.kind === 'zone2'));
    expect(z.length).toBe(1);
    expect(z.every((d) => !d.club && !d.fixed)).toBe(true);
  });
  it('10 Tage Vorschau: Spiel am Mi der Folgewoche wird berücksichtigt', () => {
    expect(r.days).toHaveLength(10);
    expect(r.days[7].fixed?.title).toBe('Regeneration'); // Mo 11.1.
    expect(r.days[8].fixed?.title).toBe('Aktivierung / Mobility'); // Di 12.1. = MD-1
    expect(r.days[9].fixed?.title).toBe('Spiel');
    expect(r.weeks[1].partial).toBe(true);
    expect(planWeek(base)).toHaveLength(7);
  });
  it('Kapazitätsgrenze: drei harte Trainings + Spiel = 13 Punkte → nur kurzer Oberkörper und Mobility', () => {
    const expected = new Map<number, Expected>(clubIds.map((id) => [id, 'hard']));
    const f = planDays({ ...base, expected });
    expect(f.weeks[0].points).toBe(13);
    expect(f.weeks[0].full).toBe(true);
    const all = f.days.slice(0, 7).flatMap((d) => d.sessions);
    expect(all.some((s) => ['legs', 'speed', 'zone2'].includes(s.kind))).toBe(false);
    expect(all.filter((s) => s.kind === 'upper').every((s) => s.planId === 'upper_emom')).toBe(true);
    expect(all.some((s) => s.kind === 'mobility')).toBe(true);
    // Grenze einstellbar
    expect(planDays({ ...base, expected, prefs: { budget: SEASON, capacity: { limit: 14, light: 1, normal: 2, hard: 3, match: 4 } } }).weeks[0].full).toBe(false);
  });
  it('Zeitbudget pro Wochentag: lange Einheiten nur an Tagen mit genug Zeit', () => {
    const dayMinutes = [null, null, null, null, 20, null, null]; // Do nur 20 Min
    const t = planDays({ ...base, prefs: { budget: SEASON, dayMinutes } });
    expect(kindsOn(t, 3)).not.toContain('legs');
    for (const d of t.days) for (const s of d.sessions) if (d.minutes != null) expect(s.minutes).toBeLessThanOrEqual(d.minutes);
  });
  it('Briefing „Hart“ zählt bis zur echten Bewertung wie eine schwere Beineinheit', () => {
    const exp = new Map<number, Expected>([[clubIds[0], 'hard']]);
    const after = new Date(2027, 0, 6, 12);
    const tr = (c: ReturnType<typeof buildLoadContext>) => c.recentWorkouts.find((w) => w.title === 'club_training')!;
    expect(tr(buildLoadContext(events, [], after, undefined, undefined, [], exp)).legLoad).toBe('high');
    expect(tr(buildLoadContext(events, [], after, undefined, undefined, [{ eventId: clubIds[0], rpe: 4, date: '2027-01-05' } as never], exp)).legLoad).toBe('medium');
    expect(tr(buildLoadContext(events, [], after)).legLoad).toBe('medium');
  });
  it('Soll-Ist: erledigte Einheit zählt, heute als erledigt, Beine nicht noch einmal', () => {
    const w: Workout = { id: 1, planId: 'lower_explosive', sessionKey: 'A', title: 'Unterkörper Explosivkraft', startedAt: new Date(2027, 0, 4, 7).toISOString(), finishedAt: new Date(2027, 0, 4, 7, 45).toISOString(), legLoad: 'high', impact: 'high' };
    const d = planDays({ ...base, workouts: [w] });
    expect(d.weeks[0].done.legs).toBe(1);
    expect(d.days[0].sessions[0]).toMatchObject({ kind: 'legs', done: true });
    expect(d.days.slice(1, 7).some((x) => x.sessions.some((s) => s.kind === 'legs'))).toBe(false);
  });
  it('Festgelegte Tage bleiben stehen und werden live geprüft', () => {
    const pins: Pins = { '2027-01-09': { kind: 'legs', planId: 'lower_explosive', sessionKey: 'A', title: 'Unterkörper Explosivkraft', minutes: 40 }, '2027-01-07': 'none' };
    const p = planDays({ ...base, pins });
    expect(p.days[5].sessions[0]).toMatchObject({ pinned: true, verdict: 'avoid' }); // Sa = MD-1
    expect(p.days[3].pinned).toBe(true);
    expect(kindsOn(p, 3)).toEqual([]);
  });
  it('Art erledigter Einheiten', () => {
    const w = (planId?: string, sessionKey?: string, id?: number) => ({ id, planId, sessionKey, title: 'x', startedAt: '', legLoad: 'none', impact: 'none' }) as Workout;
    expect(workoutKind(w('upper_lower', 'L'))).toBe('legs');
    expect(workoutKind(w('upper_lower', 'U'))).toBe('upper');
    expect(workoutKind(w('speed_pre_training'))).toBe('speed');
    expect(workoutKind(w('hm12'))).toBe('zone2');
    expect(workoutKind(w(undefined, undefined, 7), new Map([[7, 'zone2']]))).toBe('zone2');
    expect(workoutKind(w(undefined, undefined, 8))).toBeUndefined();
  });
});

import exercises from '../content/exercises.json';
import picks from '../content/playlistPicks.json';
import { gearOk, homeFor, maxKgToday, planGear, type Homes } from '../src/engine/homes';
import type { Exercise } from '../src/db/types';
import type { VideoPick } from '../src/engine/weekPlan';

describe('Zwei Wohnorte und Videos', () => {
  const gear = planGear(plans as Plan[], exercises as Exercise[]);
  // Ort A (So–Di): wenig Material; Ort B (Mi–Sa): alles
  const homes: Homes = { enabled: true, list: [
    { id: 'a', name: 'Ort A', days: [0, 1, 2], equipment: ['pullup_bar', 'band', 'pushup_handles', 'ab_roller', 'blackroll_ball', 'dumbbells'], maxKg: 11 },
    { id: 'b', name: 'Ort B', days: [3, 4, 5, 6], equipment: ['pullup_bar', 'balance_board', 'peloton', 'plyobox', 'pitch', 'band', 'dumbbells', 'rebounder', 'blackroll', 'mat'], maxKg: 13 },
  ] };
  const videos: VideoPick[] = (picks.picks as VideoPick[]).map((p) => ({ ...p }));
  it('Ort nach Wochentag, Hantelgewicht je Ort', () => {
    expect(homeFor(homes, new Date(2027, 0, 4))?.id).toBe('a'); // Mo
    expect(homeFor(homes, new Date(2027, 0, 6))?.id).toBe('b'); // Mi
    expect(maxKgToday(homes, 13, new Date(2027, 0, 5))).toBe(11);
    expect(homeFor({ ...homes, enabled: false }, new Date(2027, 0, 4))).toBeUndefined();
  });
  it('Materialprüfung: Matte keine Pflicht, Platz am Vereinstrainingstag vorhanden', () => {
    expect(gear.get('mobility_flow')?.has('mat')).toBe(false);
    expect(gearOk(gear.get('speed_pre_training'), new Set(), { club: true })).toBe(true);
    expect(gearOk(gear.get('lower_explosive'), new Set(homes.list[0].equipment))).toBe(false);
  });
  it('Planer nimmt nur Pläne, die am Ort gehen, sonst ein Video gleicher Art', () => {
    const r = planDays({ ...base, homes, planGear: gear, videos, phase: 'season' });
    for (const d of r.days) {
      const h = homeFor(homes, d.date)!;
      expect(d.place).toBe(h.name);
      for (const s of d.sessions) {
        if (s.planId.startsWith('video:')) {
          const v = videos.find((x) => `video:${x.n}` === s.planId)!;
          expect(v.kind).toBe(s.kind);
          if (v.gear) expect(v.gear.every((q) => h.equipment.includes(q))).toBe(true);
        } else if (s.kind !== 'zone2') expect(gearOk(gear.get(s.planId), new Set(h.equipment), { club: !!d.club })).toBe(true);
      }
    }
    // Beine kommen an Ort B (Do), Speed am Vereinstag Di trotz Ort A
    expect(r.days[3].sessions[0]?.kind).toBe('legs');
    expect(r.days[1].sessions[0]?.planId).toBe('speed_pre_training');
  });
  it('Videos als Alternative: gleiche Art, harte Videos nicht 48 h vor dem Spiel', () => {
    const r = planDays({ ...base, videos, phase: 'season' });
    for (const d of r.days) for (const s of d.sessions) for (const v of s.videos ?? []) {
      const p = videos.find((x) => x.n === v.n)!;
      expect(p.kind).toBe(s.kind);
      if (p.hard) expect(d.key < '2027-01-08').toBe(true); // Fr 8.1. liegt < 48 h vor dem Spiel
    }
    expect(r.days.some((d) => d.sessions.some((s) => (s.videos ?? []).length > 0))).toBe(true);
  });
  it('Video-Einheit zählt fürs Budget', () => {
    const w: Workout = { id: 9, planId: 'video:5', title: 'Brust', startedAt: new Date(2027, 0, 4, 7).toISOString(), finishedAt: new Date(2027, 0, 4, 7, 10).toISOString(), legLoad: 'none', impact: 'none' };
    const r = planDays({ ...base, workouts: [w], videos, workoutKinds: new Map([[9, 'upper']]) });
    expect(r.weeks[0].done.upper).toBe(1);
  });
});

describe('Verteilung über die Woche', () => {
  it('zwei Einheiten ohne Termine liegen nicht direkt nebeneinander', () => {
    const r = planDays({ events: [], workouts: [] as Workout[], plans: plans as Plan[], prefs: { budget: { speed: 0, legs: 0, upper: 1, zone2: 0, core: 1 } }, today: new Date(2027, 0, 4, 8) });
    const idx = r.days.slice(0, 7).map((d, i) => (d.sessions.some((s) => s.kind !== 'mobility') ? i : -1)).filter((i) => i >= 0);
    expect(idx.length).toBe(2);
    expect(idx[1] - idx[0]).toBeGreaterThan(1);
  });
});

describe('Trainingspläne-Umbau (23.12.)', () => {
  it('Prehab: 1× pro Woche, auch an einem Vereinstrainingstag möglich', () => {
    const r = planDays({ ...base, prefs: { budget: { ...SEASON, prehab: 1 } } });
    const week0 = r.days.slice(0, 7).flatMap((d) => d.sessions.filter((s) => s.kind === 'prehab'));
    expect(week0.length).toBe(1);
    expect(['knee_thigh', 'ankle_stability', 'fifa11_part2']).toContain(week0[0].planId);
  });
  it('Joker MD+1 erst unter 25 Einsatzminuten', () => {
    const played = (min: number) => planDays({ ...base, today: new Date(2027, 0, 11, 8), workouts: [], events: [...events], teamLoads: [{ eventId: events[4].id!, rpe: 7, minutes: min }] as never });
    expect(played(20).days[0].fixed?.planId).toBe('joker_md1');
    expect(played(28).days[0].fixed?.planId).toBe('recovery');
  });
  it('Art der neuen Pläne', () => {
    const w = (planId: string, sessionKey?: string) => ({ planId, sessionKey, title: 'x', startedAt: '', legLoad: 'none', impact: 'none' }) as Workout;
    expect(workoutKind(w('max_home', 'UK'))).toBe('legs');
    expect(workoutKind(w('max_home', 'OK'))).toBe('upper');
    expect(workoutKind(w('knee_thigh'))).toBe('prehab');
    expect(workoutKind(w('top_speed'))).toBe('speed');
    expect(workoutKind(w('legs_single'))).toBe('legs');
  });
});
