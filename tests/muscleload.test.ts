import { describe, expect, it } from 'vitest';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import picks from '../content/playlistPicks.json';
import type { CalendarEvent, CheckIn, Exercise, Plan, TeamLoad, Workout } from '../src/db/types';
import { MUSCLES, collectHits, muscleStates, type VideoTags } from '../src/engine/muscleLoad';
import { DIY_SLOTS } from '../src/engine/diy';

const P = plans as unknown as Plan[];
const E = exercises as unknown as Exercise[];
const V = (picks.picks as unknown as VideoTags[]);
const now = new Date('2027-01-06T18:00:00');
const hAgo = (h: number) => new Date(now.getTime() - h * 36e5).toISOString();
const base = { workouts: [] as Workout[], setLogs: [], plans: P, exercises: E, videos: V, events: [] as CalendarEvent[], teamLoads: [] as TeamLoad[], now };
const states = (inp: Partial<typeof base>, c?: CheckIn) => muscleStates(collectHits({ ...base, ...inp }), now, c);
const match = (h: number, id = 1): CalendarEvent => ({ id, source: 'manual', type: 'match', title: 'Spiel', start: hAgo(h + 2), end: hAgo(h) });

describe('„Ich“-Figur: Ampel rein automatisch (Nick, 24.12.)', () => {
  it('18 Muskelgruppen, jede mit vorhandenem DIY-Bereich', () => {
    expect(MUSCLES.length).toBe(18);
    expect(new Set(MUSCLES.map((m) => m.id)).size).toBe(18);
    for (const m of MUSCLES) expect((DIY_SLOTS as Record<string, { id: string }[]>)[m.diy.kind].some((s) => s.id === m.diy.slot), m.id).toBe(true);
  });
  it('ohne Daten alles grün', () => {
    for (const s of states({}).values()) expect(s.light).toBe('green');
  });
  it('Spiel = sehr hohe Belastung: 48 h, erste Hälfte rot, dann gelb, dann grün', () => {
    expect(states({ events: [match(20)] }).get('quads')!.light).toBe('red');
    expect(states({ events: [match(30)] }).get('quads')!.light).toBe('yellow');
    expect(states({ events: [match(50)] }).get('quads')!.light).toBe('green');
    expect(states({ events: [match(20)] }).get('chest')!.light).toBe('green');
  });
  it('kühlt stündlich ab: Stunden bis grün sinken', () => {
    const a = states({ events: [match(10)] }).get('hamstrings')!.hoursLeft;
    const b = states({ events: [match(11)] }).get('hamstrings')!.hoursLeft;
    expect(a - b).toBe(1);
  });
  it('Vereinstraining mit sRPE: wenig Minuten = leicht', () => {
    const tr: CalendarEvent = { id: 7, source: 'manual', type: 'club_training', title: 'Training', start: hAgo(12), end: hAgo(10) };
    expect(states({ events: [tr] }).get('quads')!.light).toBe('red'); // mittel 36 h, 10 h < 18 h
    expect(states({ events: [tr], teamLoads: [{ eventId: 7, date: '', kind: 'club_training', minutes: 20, rpe: 4, savedAt: '' }] }).get('quads')!.light).toBe('yellow'); // leicht 18 h
    expect(states({ events: [tr], teamLoads: [{ eventId: 7, date: '', kind: 'club_training', minutes: 0, rpe: 0, savedAt: '' }] }).get('quads')!.light).toBe('green');
  });
  it('geloggtes Oberkörper-Training belastet Brust, nicht die Beine', () => {
    const w: Workout = { id: 1, planId: 'wk_upper_a', sessionKey: '30', title: 'Oberkörper Druck', startedAt: hAgo(6), finishedAt: hAgo(5), legLoad: 'none', impact: 'none' };
    const s = states({ workouts: [w] });
    expect(s.get('chest')!.light).not.toBe('green');
    expect(s.get('quads')!.light).toBe('green');
  });
  it('abgehaktes Lauf-Video belastet die Beine leicht', () => {
    const w: Workout = { id: 2, planId: 'video:4', title: '▶ Lockerer Lauf', startedAt: hAgo(4), finishedAt: hAgo(3), legLoad: 'medium', impact: 'low' };
    const q = states({ workouts: [w] }).get('quads')!;
    expect(q.light).toBe('red'); expect(q.last!.level).toBe('low');
  });
  it('RPE ≥ 8 macht eine Einheit zur sehr hohen Belastung', () => {
    const w: Workout = { id: 3, planId: 'wk_legs', sessionKey: '30', title: 'Beine', startedAt: hAgo(21), finishedAt: hAgo(20), legLoad: 'low', impact: 'none', rpe: 9 };
    expect(states({ workouts: [w] }).get('quads')!.last!.level).toBe('high');
  });
  it('Check-in mit starkem Muskelkater verlängert die Erholung', () => {
    const c = { date: '2027-01-06', soreness: 5, illness: 'none', complaints: [], savedAt: '' } as CheckIn;
    expect(states({ events: [match(26)] }).get('quads')!.light).toBe('yellow');
    expect(states({ events: [match(26)] }, c).get('quads')!.light).toBe('red');
  });
  it('Skifahren (freie Einheit mit hoher Beinlast) zählt für die Beine', () => {
    const ski: Workout = { title: 'Skifahren', startedAt: hAgo(8), finishedAt: hAgo(2), legLoad: 'high', impact: 'low' };
    expect(states({ workouts: [ski] }).get('glutes')!.light).toBe('red');
  });
});

describe('Übungsdaten', () => {
  it('Schwierigkeit 1–3 (Anzeige mit 3 Punkten)', () => {
    for (const e of E) expect(e.difficulty >= 1 && e.difficulty <= 3, e.id).toBe(true);
  });
});
