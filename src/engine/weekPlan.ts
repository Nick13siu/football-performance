import type { CalendarEvent, EventType, Expected, Plan, TeamLoad, Workout } from '../db/types';
import { effectiveType } from './dayContext';
import { buildLoadContext, evaluate, type LoadContext, type Verdict } from './rules';
import type { Readiness } from './readiness';
import { BUDGET_KINDS, prepStage, type Budget, type BudgetKind, type Phase, type WeekMode } from './phase';
import { gearOk, homeFor, type Homes } from './homes';

/**
 * Wochenplaner V2: verteilt das Wochenbudget (Speed, Beine, Oberkörper, Zone 2, Core) rückwärts um Spiele und Vereinstraining.
 * Nutzt dieselbe Ampel wie die Tagesempfehlung (evaluate). Reihenfolge, Abstände (48 h), Kapazitätspunkte und
 * Zeitgrenzen sind Planungsregeln der App, nicht wissenschaftlich belegt. "1–2 Krafteinheiten pro Woche" stützt sich auf Silva 2015.
 */
export type Kind = BudgetKind | 'mobility';
export interface PlannedSession {
  title: string; planId: string; sessionKey: string; kind: Kind; minutes: number;
  verdict: Verdict; reasons: string[];
  /** Von dir festgelegt (z. B. getauscht), bleibt beim Neuberechnen stehen. */
  pinned?: boolean;
  /** Schon erledigt (heute). */
  done?: boolean;
  /** Aus der Montags-Vorbefüllung. */
  auto?: boolean;
  /** Passende Videos aus der Playlist als Alternative (gleiche Art, Material, Zeit, Spielabstand). */
  videos?: VideoRef[];
  /** Material unbekannt (nur bei Video-Einheiten). */
  gearUnknown?: boolean;
}
export interface VideoRef { n: number; title: string; min: number; hard?: boolean; gearUnknown?: boolean }
/** Video aus der Playlist mit Einordnung (content/playlistPicks.json). gear = Geräte laut Transkript; fehlt es, ist es unbekannt. min = Videolänge. */
export interface VideoPick { n: number; title: string; kind?: Kind; min?: number; hard?: boolean; phases?: Phase[]; gear?: string[]; area?: string }
const videoId = (n: number) => `video:${n}`;
/** Ersatzplan für die Ampel: Belastung eines Videos nach Art (Planungsregel der App). */
export function videoPlan(v: VideoPick): Plan {
  const k = v.kind ?? 'core';
  return {
    id: videoId(v.n), name: v.title, goal: '', recovery: '', sources: [], videos: [], durationMin: v.min ?? 10,
    method: k === 'speed' ? 'explosive' : k === 'legs' ? (v.hard ? 'explosive' : 'hypertrophy') : k === 'core' ? 'core' : k === 'zone2' ? 'endurance' : k === 'mobility' ? 'recovery' : 'hypertrophy',
    intensity: v.hard ? 'hoch' : k === 'core' || k === 'mobility' ? 'niedrig' : 'mittel',
    legLoad: k === 'legs' ? (v.hard ? 'high' : 'medium') : k === 'speed' || k === 'zone2' ? 'medium' : k === 'core' ? 'low' : 'none',
    impact: k === 'speed' || (k === 'legs' && v.hard) ? 'high' : k === 'zone2' || k === 'legs' ? 'low' : 'none',
    sessions: [{ key: '', name: v.title, items: [] }],
  } as Plan;
}
export interface Pin { planId: string; sessionKey: string; kind: Kind; title: string; minutes: number; /** Von der Montags-Vorbefüllung (nicht von dir). */ auto?: boolean }
/** Festgelegte Tage: Einheit(en) oder 'none' (bewusst frei). Schlüssel = Datum JJJJ-MM-TT. */
export type Pins = Record<string, Pin | Pin[] | 'none'>;
export interface PlanDay {
  date: Date;
  key: string;
  weekKey: string;
  tag?: string;
  match?: CalendarEvent;
  club?: CalendarEvent;
  clubExpected?: Expected;
  fixed?: { title: string; planId?: string; sessionKey?: string; text: string };
  sessions: PlannedSession[];
  doneTitles: string[];
  /** Tag von dir festgelegt. */
  pinned?: boolean;
  /** Zeitbudget des Wochentags in Minuten (undefined = keine Grenze). */
  minutes?: number;
  /** Wohnort an diesem Tag (wenn eingerichtet). */
  place?: string;
  /** Vereinstag: optionale kurze Aktivierung direkt vor dem Training (5–10 Min). */
  pre?: { title: string; planId: string; sessionKey: string; minutes: number };
}
export interface WeekInfo {
  key: string; monday: Date;
  points: number; limit: number; full: boolean;
  /** Budget, das in dieser Woche noch verteilt wird (nach Kapazitätsgrenze und angeschnittener Vorschau). */
  budget: Budget & { mobility: number };
  target: Budget;
  done: Record<Kind, number>;
  planned: Record<Kind, number>;
  /** Nur ein Teil der Woche ist in der Vorschau. */
  partial: boolean;
  /** Nicht untergebrachte Einheiten (kein passender Tag). */
  missing: Kind[];
}
export interface WeekPlanResult { days: PlanDay[]; weeks: WeekInfo[]; replanNote?: string }

/** Kapazitätsgrenze der Teamwoche (Planungsregel der App, nicht belegt, einstellbar). */
export interface Capacity { limit: number; light: number; normal: number; hard: number; match: number }
export const DEFAULT_CAPACITY: Capacity = { limit: 12, light: 1, normal: 2, hard: 3, match: 4 };

export interface WeekPrefs { budget: Budget; dayMinutes?: (number | null)[]; capacity?: Capacity }

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (d: Date, h: number, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const rank: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };
const H = 3600000;
/** Wochenziel aus dem Plan: erledigt + noch eingeplant (ohne Mobility). */
export function planGoal(w: WeekInfo) {
  const ks = BUDGET_KINDS.map((k) => k.id);
  const done = ks.reduce((n, k) => n + w.done[k], 0);
  return { done, target: done + ks.reduce((n, k) => n + w.planned[k], 0) };
}
/** Voller Ruhetag: kein Verein, kein Spiel, keine Einheit außer Mobility (Planungsregel der App). */
export const isRestDay = (d: PlanDay) => !d.club && !d.match && !d.sessions.some((s) => s.kind !== 'mobility');
const ALL_KINDS: Kind[] = ['speed', 'legs', 'upper', 'zone2', 'core', 'prehab', 'mobility'];
const zero = (): Record<Kind, number> => ({ speed: 0, legs: 0, upper: 0, zone2: 0, core: 0, prehab: 0, mobility: 0 });
const WEIGHT: Record<Kind, number> = { speed: 5, legs: 4, upper: 3, zone2: 2, core: 1, prehab: 1, mobility: 1 };

const KIND_OF_PLAN: Record<string, Kind> = {
  speed_stages: 'speed', speed_pre_training: 'speed', agility_markers: 'speed', running_technique: 'speed',
  lower_explosive: 'legs', explosive_split: 'legs', football_athletic: 'legs', running_strength: 'legs', fullbody: 'legs', hypertrophy_split: 'legs',
  upper_physis: 'upper', pullup_program: 'upper', upper_emom: 'upper',
  run_football: 'zone2', hm12: 'zone2', m16: 'zone2',
  core_stability: 'core', core_huber: 'core', ankle_stability: 'prehab', foot_ankle: 'prehab', knee_thigh: 'prehab', fifa11_part2: 'prehab',
  legs_single: 'legs', top_speed: 'speed', prep_stages: 'legs', joker_md1: 'zone2', legs_light: 'legs', pre_activation: 'mobility', diy_upper: 'upper', diy_legs: 'legs', diy_core: 'core', diy_speed: 'speed', diy_prehab: 'prehab', diy_zone2: 'zone2',
  recovery: 'mobility', mobility_flow: 'mobility', regen_roll: 'mobility',
  core_rotation: 'core', decel_accel: 'speed', minimum10: 'upper', peloton_football: 'zone2', comeback_week: 'zone2',
};
/** Art einer erledigten Einheit (für Soll-Ist). extra: Art für frei eingetragene Einheiten ohne Plan (z. B. Lauf, Peloton). */
export function workoutKind(w: Workout, extra?: Map<number, Kind>): Kind | undefined {
  if (w.planId === 'upper_lower') return w.sessionKey === 'L' ? 'legs' : 'upper';
  if (w.planId === 'ppl') return w.sessionKey === 'LEGS' ? 'legs' : 'upper';
  if (w.planId === 'max_home') return w.sessionKey === 'UK' ? 'legs' : 'upper';
  if (w.planId && !w.planId.startsWith('video:')) return KIND_OF_PLAN[w.planId];
  return w.id != null ? extra?.get(w.id) : undefined;
}

/** Anstrengung eines Vereinstrainings: echte Bewertung vor Briefing-Erwartung. */
export function clubIntensity(e: CalendarEvent, teamLoads: TeamLoad[] = [], expected?: Map<number, Expected>): Expected | undefined {
  const rpe = e.id != null ? teamLoads.find((t) => t.eventId === e.id)?.rpe : undefined;
  if (rpe !== undefined) return rpe >= 7 ? 'hard' : rpe <= 4 ? 'light' : 'normal';
  return e.id != null ? expected?.get(e.id) : undefined;
}

interface Candidate { kind: Kind; planId: string; sessionKey: string; title: string; minutes: number }
interface State { sessions: Map<string, PlannedSession[]>; simulated: Workout[]; legsExplosiveNext: boolean; used: Set<string>; /** Video → Tage, an denen es eingeplant ist (Abwechslung). */ vids: Map<number, Date[]> }
const clone = (s: State): State => ({ sessions: new Map([...s.sessions].map(([k, v]) => [k, [...v]])), simulated: [...s.simulated], legsExplosiveNext: s.legsExplosiveNext, used: new Set(s.used), vids: new Map([...s.vids].map(([k, v]) => [k, [...v]])) });

const slotKey = (c: { planId: string; sessionKey: string }) => `${c.planId}:${c.sessionKey}`;
/** Joker MD+1 ab weniger als 25 Einsatzminuten (Nick, 23.12.). */
export const JOKER_MINUTES = 25;

const FALLBACK: Candidate[] = [
  { kind: 'core', planId: 'core_rotation', sessionKey: 'B', title: 'Core-Zirkel', minutes: 15 },
  { kind: 'speed', planId: 'running_technique', sessionKey: 'A', title: 'Lauf-ABC', minutes: 15 },
  { kind: 'core', planId: 'knee_thigh', sessionKey: 'W1', title: 'Sprunggelenk & Wade', minutes: 15 },
];

export function planDays(opts: {
  events: CalendarEvent[]; overrides?: Map<number, EventType>; workouts: Workout[]; plans: Plan[];
  prefs: WeekPrefs; today?: Date; readinessToday?: Readiness; teamLoads?: TeamLoad[];
  expected?: Map<number, Expected>; pins?: Pins; horizon?: number;
  /** Art frei eingetragener Einheiten ohne Plan (Workout-ID → Art). */
  workoutKinds?: Map<number, Kind>;
  /** Darf der Plan genutzt werden (z. B. Equipment im Urlaub)? */
  planOk?: (planId: string, sessionKey?: string) => boolean;
  /** Zwei Wohnorte mit eigenem Material; planGear = Material je Plan. */
  homes?: Homes | null; planGear?: Map<string, Set<string>>;
  /** Videos aus der Playlist (als Alternative oder wenn kein Plan zum Material passt). */
  videos?: VideoPick[]; phase?: Phase;
  /** Speed direkt vor dem Vereinstraining erlauben (Standard ja; in der App Nicks Einstellung, Standard aus). */
  speedBeforeClub?: boolean;
  /** Höchstdauer je Einheit in Minuten (Vorschlag „Kompakt“). */
  maxSessionMin?: number;
  /** „Woche neu planen“: an diesen Tagen lagen vorher diese Arten – nach Möglichkeit anders verteilen. */
  avoid?: Record<string, Kind[]>;
  /** Bei diesen Arten zuerst ein passendes Video aus der Playlist nehmen. */
  videoFirst?: Kind[];
  /** Woche der Vorbereitung (1 = erste); wählt die Stufe von „Vorbereitung in 3 Stufen“. */
  prepWeek?: number;
  /**
   * Wochenrhythmus (Nick, 23.12.). Gesetzt: an Vereinstagen nur eine kurze Aktivierung vor dem Training,
   * bis zu 2 Einheiten an freien Tagen. season = Beine nur leicht, kein Sprint/Sprung.
   * holiday = intensive Reize nur mit 48 h bis zum Spiel und ohne Vereinstraining heute oder morgen.
   * Ohne Angabe: alte Regeln (für ältere Tests).
   */
  mode?: WeekMode;
}): WeekPlanResult {
  const today = opts.today ?? new Date();
  const todayKey = dayKey(today);
  const horizon = opts.horizon ?? 10;
  const cap = opts.prefs.capacity ?? DEFAULT_CAPACITY;
  const speedBeforeClub = opts.speedBeforeClub ?? true;
  const mode = opts.mode;
  /** Ferien/Pause (nicht Vorbereitung): Volumen runter, Grundfitness halten (Nick, 24.12. 23:05) – Einheiten bis 30 Min, nur Prehab als zweite Einheit am Tag. */
  const lowVol = mode === 'holiday' && opts.phase !== 'prep';
  const plans = new Map(opts.plans.map((p) => [p.id, p]));
  const videos = (opts.videos ?? []).filter((v) => v.kind && v.min);
  for (const v of videos) plans.set(videoId(v.n), videoPlan(v));
  const teamLoads = opts.teamLoads ?? [];
  const active = opts.events.filter((e) => !e.cancelled);
  const typeOf = (e: CalendarEvent) => effectiveType(e, opts.overrides);
  const matches = active.filter((e) => typeOf(e) === 'match').sort((a, b) => a.start.localeCompare(b.start));
  const clubs = active.filter((e) => typeOf(e) === 'club_training');
  const pins = opts.pins ?? {};
  const finished = opts.workouts.filter((w) => w.finishedAt);

  const days: PlanDay[] = Array.from({ length: horizon }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const key = dayKey(date);
    const onDay = active.filter((e) => dayKey(new Date(e.start)) === key);
    const done = finished.filter((w) => dayKey(new Date(w.finishedAt!)) === key).map((w) => w.title);
    const club = onDay.find((e) => typeOf(e) === 'club_training');
    const m = opts.prefs.dayMinutes?.[date.getDay()];
    return {
      date, key, weekKey: dayKey(mondayOf(date)), match: onDay.find((e) => typeOf(e) === 'match'), club,
      clubExpected: club ? clubIntensity(club, teamLoads, opts.expected) : undefined,
      sessions: [], doneTitles: done, minutes: m == null ? undefined : m, place: homeFor(opts.homes, date)?.name,
    };
  });
  const idx = new Map(days.map((d, i) => [d.key, i]));

  const ctxFor = (d: PlanDay, simulated: Workout[]): LoadContext => {
    const noon = at(d.date, 12);
    return buildLoadContext(opts.events, simulated.filter((w) => w.finishedAt && new Date(w.finishedAt) < noon), noon, opts.overrides, d.key === todayKey ? opts.readinessToday : undefined, teamLoads, opts.expected);
  };
  const mdPlus1 = new Set<string>();
  for (const d of days) {
    const ctx = ctxFor(d, finished);
    d.tag = ctx.day.matchdayTag;
    if (ctx.day.daysToMatch === 0) d.fixed = { title: 'Spiel', text: 'Spieltagsroutine statt Zusatzeinheit.' };
    else if (ctx.day.daysSinceMatch === 1 && ctx.lastMatchMinutes != null && ctx.lastMatchMinutes < JOKER_MINUTES) { const h = homeFor(opts.homes, d.date); d.fixed = { title: 'Joker MD+1', planId: 'joker_md1', sessionKey: !h || h.equipment.includes('peloton') ? 'BIKE' : 'RUN', text: `Gestern ${ctx.lastMatchMinutes === 0 ? 'nicht eingesetzt' : `unter ${JOKER_MINUTES} Min gespielt`}: Ausgleich statt Regeneration.` }; }
    else if (ctx.day.daysSinceMatch === 1) { d.fixed = { title: 'Regeneration', planId: 'recovery', sessionKey: 'A', text: `Tag nach dem Spiel: lockere Bewegung, z. B. ${(() => { const h = homeFor(opts.homes, d.date); return !h || h.equipment.includes('peloton') ? '20–30 Min Peloton locker' : '20–30 Min locker gehen'; })()} und Mobility. Oberkörper nur, wenn du dich frisch fühlst.` }; mdPlus1.add(d.key); }
    else if (ctx.day.daysToMatch === 1) d.fixed = { title: 'Aktivierung / Mobility', planId: 'mobility_flow', sessionKey: 'A', text: 'Tag vor dem Spiel: keine Zusatzbelastung.' };
  }

  // Zeitpunkte für 48-h-Abstände
  const slotTime = (d: PlanDay, kind: Kind) => (kind === 'speed' && d.club && speedBeforeClub ? new Date(new Date(d.club.start).getTime() - 0.75 * H) : at(d.date, 17));
  const hoursToMatch = (t: Date) => {
    const next = matches.find((m) => new Date(m.start) > t);
    return next ? (new Date(next.start).getTime() - t.getTime()) / H : Infinity;
  };
  const hoursSinceLeg = (t: Date, simulated: Workout[]) => {
    const ends: number[] = [];
    for (const m of matches) if (new Date(m.end) <= t) ends.push(new Date(m.end).getTime());
    for (const c of clubs) if (new Date(c.end) <= t && clubIntensity(c, teamLoads, opts.expected) === 'hard') ends.push(new Date(c.end).getTime());
    for (const w of simulated) if (w.finishedAt && new Date(w.finishedAt) <= t && (w.legLoad === 'high' || w.impact === 'high')) ends.push(new Date(w.finishedAt).getTime());
    return ends.length ? (t.getTime() - Math.max(...ends)) / H : Infinity;
  };
  const near = (st: State, d: PlanDay, kinds: Kind[]) => {
    const i = idx.get(d.key)!;
    for (const j of [i - 1, i, i + 1]) {
      const o = days[j];
      if (o && (st.sessions.get(o.key) ?? []).some((s) => kinds.includes(s.kind))) return true;
    }
    // erledigte Einheiten gestern zählen auch
    const y = dayKey(new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate() - 1));
    return finished.some((w) => { const k = workoutKind(w, opts.workoutKinds); return k && kinds.includes(k) && dayKey(new Date(w.finishedAt!)) === y; });
  };

  /** Intensive Reize (Ferien-Modus): 48 h bis zum Spiel, kein Vereinstraining heute oder morgen (Nick, 23.12.). */
  const intenseOk = (d: PlanDay, anyMode = false) => {
    if (mode === 'season' && !anyMode) return false;
    const next = days[idx.get(d.key)! + 1];
    const clubTomorrow = next ? !!next.club : clubs.some((c) => dayKey(new Date(c.start)) === dayKey(new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate() + 1)));
    return !d.club && !clubTomorrow && hoursToMatch(at(d.date, 17)) >= 48;
  };
  const videoOf = (c: { planId: string; sessionKey: string }): number | undefined => c.planId.startsWith('video:') ? Number(c.planId.slice(6)) : plans.get(c.planId)?.sessions.find((x) => x.key === c.sessionKey)?.video;
  const haveOf = (d: PlanDay) => { const h = homeFor(opts.homes, d.date); return h ? new Set(h.equipment) : undefined; };
  /** Videos, die an diesem Tag passen: Art, Material, Zeit, Phase, harte Videos nicht 48 h vor dem Spiel und nicht am Tag nach dem Spiel. */
  const videosFor = (kind: Kind, d: PlanDay, minMin = 0): VideoPick[] => {
    const have = haveOf(d);
    const avail = d.minutes ?? Infinity;
    const t = slotTime(d, kind);
    return videos.filter((v) => v.kind === kind && v.min! <= avail && v.min! >= minMin
      && (!v.phases || !opts.phase || v.phases.includes(opts.phase))
      && (!have || (mode ? !!v.gear && v.gear.every((q) => have.has(q)) : !v.gear || v.gear.every((q) => have.has(q))))
      && (!v.hard || (hoursToMatch(t) >= 48 && !mdPlus1.has(d.key) && (!mode || intenseOk(d)))))
      .sort((a, b) => Number(!a.gear) - Number(!b.gear));
  };
  const pickVideo = (kind: Kind, d: PlanDay, st: State, avail: number): Candidate | undefined => {
    const vids = videosFor(kind, d, kind === 'core' || kind === 'mobility' || kind === 'speed' ? 4 : 10).filter((v) => !st.used.has(videoId(v.n)) && v.min! <= avail);
    if (!vids.length) return undefined;
    const v = vids[idx.get(d.key)! % vids.length];
    return { kind, planId: videoId(v.n), sessionKey: '', title: v.title, minutes: v.min! };
  };
  const candidateFor = (kind: Kind, d: PlanDay, st: State, short: boolean): Candidate | undefined => {
    const avail = Math.min(d.minutes ?? Infinity, opts.maxSessionMin ?? Infinity, lowVol ? 30 : Infinity);
    const have = haveOf(d);
    const list: Candidate[] = [];
    if (opts.videoFirst?.includes(kind) && !opts.planOk) { const v = pickVideo(kind, d, st, avail); if (v) return v; }
    /** Feste Versionen eines Wochentrainings (Nick, 24.12.): Standard zuerst, dann Urlaub, dann kurz. */
    const ver = (planId: string, title: string, keys: string[]): Candidate[] => keys.map((k) => ({ kind, planId, sessionKey: k, title, minutes: Number(k) || 30 }));
    const weekly = !!mode && plans.has('wk_upper_a');
    if (weekly && kind === 'upper') {
      const aDone = [...st.used].some((k) => k.startsWith('wk_upper_a')), bDone = [...st.used].some((k) => k.startsWith('wk_upper_b'));
      const a = ver('wk_upper_a', 'Push-Day', ['30', 'U', '15']), b = ver('wk_upper_b', 'Pull-Day', ['30', 'U', '15']);
      list.push(...(aDone && !bDone ? [...b, ...a] : [...a, ...b]));
    } else if (weekly && kind === 'core') {
      list.push(...ver('wk_core', 'Rumpf', ['15', '30']));
    } else if (weekly && kind === 'prehab') {
      if (d.club) list.push({ kind, planId: 'fifa11_part2', sessionKey: 'A', title: 'FIFA 11+ Teil 2', minutes: 12 });
      else list.push(...ver('wk_prehab', 'Prehab', ['15']), { kind, planId: 'fifa11_part2', sessionKey: 'A', title: 'FIFA 11+ Teil 2', minutes: 12 });
    } else if (weekly && kind === 'legs') {
      if (intenseOk(d)) {
        if (opts.phase === 'prep' && !st.used.has('prep_stages')) {
          const stage = prepStage(opts.prepWeek);
          list.push({ kind, planId: 'prep_stages', sessionKey: stage, title: `Vorbereitung: ${stage === 'EARLY' ? 'früh' : stage === 'MID' ? 'Mitte' : 'spät'}`, minutes: 60 });
        }
        list.push(...ver('erg_legs', 'Beine Kraft', ['30', '15']));
      }
      list.push(...ver('wk_legs', 'Beine leicht', ['30', 'U', '15']));
    } else if (weekly && kind === 'speed') {
      if (d.club && speedBeforeClub && mode === 'holiday') list.push({ kind, planId: 'speed_pre_training', sessionKey: 'A', title: 'Schnelligkeit vor dem Training', minutes: 30 });
      // Intensiv (Nick, 24.12.: immer 1×, HIIT, Explosivkraft oder Muay Thai; 22:52: darf auch mit Sprüngen sein), auch in der Saison:
      // nicht am Vereinstag, nicht am Tag nach dem Spiel, mindestens 48 h bis zum Spiel (Planungsregel der App).
      if (!d.club && !mdPlus1.has(d.key) && hoursToMatch(at(d.date, 17)) >= 48) {
        const have = haveOf(d);
        const vids = videos.filter((x) => x.kind === 'speed' && x.min! >= 15 && x.min! <= avail && (!have || (x.gear ?? []).every((q) => have.has(q))) && !st.used.has(videoId(x.n))).sort((a, b) => a.min! - b.min!)
          .map((v): Candidate => ({ kind, planId: videoId(v.n), sessionKey: '', title: v.title, minutes: v.min! }));
        // Explosivkraft (mit Sprüngen) zusätzlich nur ohne Vereinstraining morgen; Ferien zuerst, Saison nach den Videos.
        const erg = intenseOk(d, true) ? ver('erg_speed', 'Explosivkraft', ['30', '15']) : [];
        list.push(...(mode === 'season' ? [...vids, ...erg] : [...erg, ...vids]));
      }
    } else if (weekly && kind === 'zone2') {
      list.push({ kind, planId: 'erg_cardio', sessionKey: '30', title: 'Laufen locker', minutes: 30 }, { kind, planId: 'erg_cardio', sessionKey: '45', title: 'Peloton 4 × 4', minutes: 45 }, { kind, planId: 'erg_cardio', sessionKey: '15', title: 'Peloton 15/15', minutes: 15 },
        // Lauf-Video schon diese Woche dran (Abwechslung): einfach ohne Video laufen.
        { kind, planId: 'run_football', sessionKey: 'EASY', title: 'Laufen locker', minutes: 30 });
    } else if (kind === 'speed' && mode) {
      if (d.club && speedBeforeClub && mode === 'holiday') list.push({ kind, planId: 'speed_pre_training', sessionKey: 'A', title: 'Schnelligkeit vor dem Training', minutes: 30 });
      else if (intenseOk(d)) {
        const all: Candidate[] = [
          { kind, planId: 'decel_accel', sessionKey: 'A', title: 'Antritt & Abbremsen', minutes: 25 },
          { kind, planId: 'speed_stages', sessionKey: 'S1', title: 'Sprungkraft S1', minutes: 35 },
          { kind, planId: 'speed_stages', sessionKey: 'TS', title: 'Top-Speed', minutes: 25 },
        ];
        list.push(...all.filter((c) => !st.used.has(slotKey(c))), ...all.filter((c) => st.used.has(slotKey(c))));
      }
      if (hoursToMatch(at(d.date, 17)) >= 36) list.push({ kind, planId: 'running_technique', sessionKey: 'A', title: 'Lauf-ABC', minutes: 15 });
    } else if (kind === 'speed') {
      if (d.club && speedBeforeClub) list.push({ kind, planId: 'speed_pre_training', sessionKey: 'A', title: 'Schnelligkeit vor dem Training', minutes: 30 });
      else {
        const stages: Candidate = { kind, planId: 'speed_stages', sessionKey: 'S1', title: 'Sprungkraft S1', minutes: 35 };
        const decel: Candidate = { kind, planId: 'decel_accel', sessionKey: 'A', title: 'Antritt & Abbremsen', minutes: 25 };
        const top: Candidate = { kind, planId: 'speed_stages', sessionKey: 'TS', title: 'Top-Speed', minutes: 25 };
        const all = [decel, stages, top];
        list.push(...all.filter((c) => !st.used.has(slotKey(c))), ...all.filter((c) => st.used.has(slotKey(c))));
      }
      list.push({ kind, planId: 'running_technique', sessionKey: 'A', title: 'Lauf-ABC', minutes: 15 });
    } else if (kind === 'legs' && mode) {
      const light: Candidate = { kind, planId: 'legs_light', sessionKey: 'A', title: 'Beine & Stabilität leicht', minutes: 20 };
      if (intenseOk(d)) {
        const ex: Candidate = { kind, planId: 'lower_explosive', sessionKey: 'A', title: 'Kontrast', minutes: 40 };
        const kr: Candidate = { kind, planId: 'legs_single', sessionKey: 'A', title: 'Beine einbeinig', minutes: 40 };
        if (opts.phase === 'prep' && !st.used.has('prep_stages')) {
          const stage = prepStage(opts.prepWeek);
          list.push({ kind, planId: 'prep_stages', sessionKey: stage, title: `Vorbereitung: ${stage === 'EARLY' ? 'früh' : stage === 'MID' ? 'Mitte' : 'spät'}`, minutes: 60 });
        }
        list.push(...(st.legsExplosiveNext ? [ex, kr] : [kr, ex]));
      }
      list.push(light);
    } else if (kind === 'legs') {
      const ex: Candidate = { kind, planId: 'lower_explosive', sessionKey: 'A', title: 'Kontrast', minutes: 40 };
      const kr: Candidate = { kind, planId: 'legs_single', sessionKey: 'A', title: 'Beine einbeinig', minutes: 40 };
      if (opts.phase === 'prep' && !st.used.has('prep_stages')) {
        const stage = prepStage(opts.prepWeek);
        list.push({ kind, planId: 'prep_stages', sessionKey: stage, title: `Vorbereitung: ${stage === 'EARLY' ? 'früh' : stage === 'MID' ? 'Mitte' : 'spät'}`, minutes: 60 });
      }
      list.push(...(st.legsExplosiveNext ? [ex, kr] : [kr, ex]));
    } else if (kind === 'upper') {
      if (!short) list.push({ kind, planId: 'upper_physis', sessionKey: 'A', title: 'Oberkörper Aufbau', minutes: 45 });
      list.push({ kind, planId: 'upper_emom', sessionKey: 'A', title: 'Oberkörper-EMOM', minutes: 15 });
      list.push({ kind, planId: 'minimum10', sessionKey: 'A', title: '10-Minuten-Minimum', minutes: 10 });
    } else if (kind === 'zone2') {
      const m = Math.min(45, avail);
      const bike = !have || have.has('peloton');
      if (m >= 20) list.push({ kind, planId: 'run_football', sessionKey: 'EASY', title: `Zone 2: lockerer Lauf${bike ? ' oder Peloton' : ''} (${m} Min)`, minutes: m });
    } else if (kind === 'core') {
      list.push({ kind, planId: 'core_rotation', sessionKey: 'A', title: 'Rumpf Anti-Rotation', minutes: 20 }, { kind, planId: 'core_rotation', sessionKey: 'B', title: 'Core-Zirkel', minutes: 15 });
    } else if (kind === 'prehab') {
      const knee: Candidate = { kind, planId: 'knee_thigh', sessionKey: 'A', title: 'Knie & Oberschenkel', minutes: 15 };
      const ankle: Candidate = { kind, planId: 'knee_thigh', sessionKey: 'W1', title: 'Sprunggelenk & Wade', minutes: 15 };
      const fifa: Candidate = { kind, planId: 'fifa11_part2', sessionKey: 'A', title: 'FIFA 11+ Teil 2', minutes: 12 };
      const all = mode && d.club ? [fifa] : [knee, ankle, fifa];
      list.push(...all.filter((c) => !st.used.has(slotKey(c))), ...all.filter((c) => st.used.has(slotKey(c))));
    } else {
      list.push({ kind, planId: 'mobility_flow', sessionKey: 'A', title: 'Recovery', minutes: 10 });
    }
    for (const c0 of list) {
      const sm = plans.get(c0.planId)?.sessions.find((x) => x.key === c0.sessionKey)?.durationMin;
      const c = sm ? { ...c0, minutes: sm } : c0;
      if (c.minutes > avail) continue;
      if (opts.planOk && !opts.planOk(c.planId, plans.get(c.planId)?.versions ? c.sessionKey : undefined)) continue;
      // Abwechslung (Nick, 24.12.): dasselbe Video nie am Vortag/Folgetag und höchstens 1× pro Kalenderwoche.
      const vn = videoOf(c);
      if (vn != null && (st.vids.get(vn) ?? []).some((x) => Math.abs(x.getTime() - d.date.getTime()) < 1.5 * 864e5 || dayKey(mondayOf(x)) === dayKey(mondayOf(d.date)))) continue;
      if (!plans.has(c.planId)) continue;
      if (have && kind !== 'zone2' && !gearOk(opts.planGear?.get(c.planId), have, { club: !!d.club })) continue;
      return c;
    }
    // Kein Plan passt zum Material oder zur Zeit: Video aus der Playlist (Ski-/Urlaubsregel über planOk bleibt)
    if (!opts.planOk || kind === 'upper' || kind === 'core' || kind === 'mobility') {
      const v = pickVideo(kind, d, st, avail);
      if (v) return v;
    }
    if (opts.planOk && kind !== 'zone2' && kind !== 'mobility') {
      const alt = FALLBACK.find((f) => !st.used.has(f.planId) && f.minutes <= avail && opts.planOk!(f.planId) && plans.has(f.planId));
      if (alt) return { ...alt, kind };
    }
    return undefined;
  };

  /** Bewertung eines Tages für eine Art; undefined = nicht erlaubt. Niedriger ist besser. */
  const restDay = (x: PlanDay, st: State) => !x.club && !x.match && !(st.sessions.get(x.key) ?? []).some((y) => y.kind !== 'mobility');
  const takesLastRest = (d: PlanDay, st: State) => {
    const wk = days.filter((x) => x.weekKey === d.weekKey);
    if (wk.length < 4) return false; // angeschnittene Woche: zu wenig Tage im Blick
    const rest = wk.filter((x) => restDay(x, st));
    return rest.length === 1 && rest[0].key === d.key;
  };
  const scoreFor = (kind: Kind, d: PlanDay, st: State, short: boolean): { c: Candidate; v: Verdict; reasons: string[]; score: number } | undefined => {
    const already = st.sessions.get(d.key) ?? [];
    // Prehab (15 Min) darf zu einer anderen Einheit dazu, sonst eine Einheit pro Tag.
    // Mit Wochenrhythmus: an freien Tagen bis zu 2 Einheiten, die zweite nur Oberkörper, Rumpf oder Prehab (Nick, 23.12.).
    const STACK: Kind[] = mode && !lowVol ? ['upper', 'core', 'prehab'] : ['prehab'];
    const stack = STACK.includes(kind) && already.length === 1 && already[0].kind !== kind && !d.club && (mode ? already[0].kind !== 'speed' || already[0].planId === 'running_technique' || already[0].planId.startsWith('video:') : already[0].kind !== 'prehab')
      && (mode ? !(kind === 'upper' && already[0].kind === 'upper') : true)
      && already[0].minutes + 15 <= (d.minutes ?? (mode ? 70 : Infinity));
    if (!stack && (d.pinned || already.length > 0)) return undefined;
    // Vereinstag: nur kurze Vorbeugung vor dem Training (z. B. FIFA 11+ Teil 2), sonst nichts (Nick, 23.12.).
    if (mode && d.club && kind !== 'prehab' && !(kind === 'speed' && speedBeforeClub && mode === 'holiday')) return undefined;
    if (d.minutes === 0) return undefined;
    // Mindestens ein voller Ruhetag pro Woche: kein Verein, kein Spiel, keine Einheit (Planungsregel der App, Nick 24.12.: „Achte auf Restdays“).
    if (kind !== 'mobility' && !stack && takesLastRest(d, st)) return undefined;
    if (d.fixed && !mdPlus1.has(d.key)) return undefined; // Spiel, MD-1, Ausgleich: keine Zusatzeinheit
    if (mdPlus1.has(d.key) && !['upper', 'core', 'mobility'].includes(kind)) return undefined; // Zone 2 steckt schon in der Regeneration (Peloton locker)
    if (kind === 'zone2' && d.club) return undefined; // Lauf nicht zusätzlich zum Vereinstraining (Planungsregel)
    if (kind === 'speed' && d.club && !speedBeforeClub) return undefined; // Speed nur an freien Tagen (Nicks Einstellung)
    const c = candidateFor(kind, d, st, short);
    if (!c) return undefined;
    if (stack && d.minutes == null && mode && already[0].minutes + c.minutes > 70) return undefined;
    if (stack && d.minutes != null && already[0].minutes + c.minutes > d.minutes) return undefined;
    const plan = plans.get(c.planId)!;
    const ev = evaluate(plan, plan.sessions.find((s) => s.key === c.sessionKey), ctxFor(d, st.simulated));
    if (ev.verdict === 'avoid') return undefined;
    const i = idx.get(d.key)!;
    const t = slotTime(d, kind);
    // Ferien: Oberkörper lieber zum Beintag dazu, damit ein Ruhetag frei bleibt (Planungsregel der App).
    let score = i * 0.1 + (stack ? (mode === 'holiday' && kind === 'upper' && already[0].kind === 'legs' ? 0 : 20) : 0);
    if (kind === 'speed') {
      const since = hoursSinceLeg(t, st.simulated), to = hoursToMatch(t);
      // HIIT/Muay-Thai-Video: 48 h bis zum Spiel, 20 h nach harter Beinlast; Explosivkraft wie bisher 48 h (Planungsregel der App).
      if (c.planId.startsWith('video:') ? (since < 20 || to < 48) : (since < 48 || to < 48 || near(st, d, ['legs']))) return undefined;
      score += rank[ev.verdict] * 100 + (d.club ? 0 : 40) + (d.clubExpected === 'hard' ? 60 : 0) - Math.min(since, to, 96) / 4;
    } else if (kind === 'legs') {
      if (near(st, d, ['speed', 'legs'])) return undefined;
      score += rank[ev.verdict] * 100 + (d.club ? 30 : 0) - Math.min(hoursSinceLeg(t, st.simulated), hoursToMatch(t), 120) / 4;
    } else if (kind === 'upper') {
      const prev = days[i - 1];
      const legRest = mdPlus1.has(d.key) || (prev && (st.sessions.get(prev.key) ?? []).some((s) => s.kind === 'legs'));
      score += rank[ev.verdict] * 15 + (legRest ? 0 : 20) + (d.club ? 5 : 0);
    } else if (kind === 'zone2') {
      const next = days[i + 1];
      const beforeLegs = next && (st.sessions.get(next.key) ?? []).some((s) => s.kind === 'legs');
      score += rank[ev.verdict] * 30 + (beforeLegs ? 10 : 0);
    } else {
      score += rank[ev.verdict] * 30 + (d.club ? 5 : 0);
    }
    if (opts.avoid?.[d.key]?.includes(kind)) score += 12;
    // Über die Woche verteilen statt alles an den Anfang (Nick, 20.12.): Nachbartage mit Zusatzeinheit kosten Punkte.
    for (const dist of [1, 2]) for (const j of [i - dist, i + dist]) {
      const o = days[j];
      if (o && (st.sessions.get(o.key) ?? []).some((x) => x.kind !== 'mobility' && x.kind !== 'prehab')) score += dist === 1 ? 8 : 3;
    }
    return { c, v: ev.verdict, reasons: ev.reasons.map((r) => r.text), score };
  };

  const commit = (st: State, d: PlanDay, c: Candidate, v: Verdict, reasons: string[], pinned = false) => {
    const vn = videoOf(c); if (vn != null) st.vids.set(vn, [...(st.vids.get(vn) ?? []), d.date]);
    st.sessions.set(d.key, [...(st.sessions.get(d.key) ?? []), { ...c, verdict: v, reasons, pinned }]);
    if ((c.kind !== 'zone2' && c.kind !== 'mobility') || c.planId.startsWith('video:')) { st.used.add(c.planId); st.used.add(slotKey(c)); }
    if (c.kind === 'legs') st.legsExplosiveNext = c.planId !== 'lower_explosive';
    const plan = plans.get(c.planId);
    const session = plan?.sessions.find((s) => s.key === c.sessionKey);
    const start = slotTime(d, c.kind);
    st.simulated.push({ title: c.title, planId: c.planId, sessionKey: c.sessionKey, startedAt: start.toISOString(), finishedAt: new Date(start.getTime() + c.minutes * 60000).toISOString(), legLoad: session?.legLoad ?? plan?.legLoad ?? 'none', impact: plan?.impact ?? 'none' });
  };
  const placeOne = (st: State, kind: Kind, wdays: PlanDay[], short: boolean) => {
    let best: ReturnType<typeof scoreFor> & { d: PlanDay } | undefined;
    for (const d of wdays) {
      const s = scoreFor(kind, d, st, short);
      if (s && (!best || s.score < best.score)) best = { ...s, d };
    }
    if (!best) return false;
    commit(st, best.d, best.c, best.v, best.reasons);
    return true;
  };

  // Startzustand: echte Einheiten, Beinfolge, erledigte Einheiten heute, festgelegte Tage
  const lastLeg = [...finished].filter((w) => workoutKind(w) === 'legs').sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))[0];
  const state: State = { sessions: new Map(), simulated: [...finished], legsExplosiveNext: lastLeg?.planId !== 'lower_explosive', used: new Set(), vids: new Map() };
  const today0 = days[0];
  const doneToday = finished.filter((w) => dayKey(new Date(w.finishedAt!)) === todayKey && workoutKind(w, opts.workoutKinds) && workoutKind(w, opts.workoutKinds) !== 'mobility');
  if (doneToday.length) state.sessions.set(today0.key, doneToday.map((w) => ({ title: w.title, planId: w.planId ?? '', sessionKey: w.sessionKey ?? '', kind: workoutKind(w, opts.workoutKinds)!, minutes: w.durationMin ?? 0, verdict: 'ok' as Verdict, reasons: [], done: true })));
  const pinnedKeys: string[] = [];
  for (const d of days) {
    const p = pins[d.key];
    if (!p || (d.key === todayKey && doneToday.length)) continue;
    d.pinned = true;
    const list = p === 'none' ? [] : Array.isArray(p) ? p : [p];
    for (const x of list) if (plans.has(x.planId)) { commit(state, d, x, 'ok', [], true); if (!pinnedKeys.includes(d.key)) pinnedKeys.push(d.key); }
  }

  // Wochen in der Vorschau
  const weekKeys = [...new Set(days.map((d) => d.weekKey))];
  const weeks: WeekInfo[] = [];
  let st = state;
  for (const wk of weekKeys) {
    const monday = new Date(wk + 'T00:00');
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 7);
    const inWeek = (iso: string) => { const t = new Date(iso); return t >= monday && t < sunday; };
    const wdays = days.filter((d) => d.weekKey === wk);
    let points = 0;
    for (const e of active) {
      if (!inWeek(e.start)) continue;
      const ty = typeOf(e);
      if (ty === 'match') points += cap.match;
      else if (ty === 'club_training') { const x = clubIntensity(e, teamLoads, opts.expected) ?? 'normal'; points += cap[x]; }
    }
    const full = points >= cap.limit;
    // Ferien (Nick, 24.12. 22:52): Peloton oder Läufe nur statt ausfallender Vereinstrainings (höchstens 2, Erholung geht vor).
    const clubN = active.filter((e) => inWeek(e.start) && typeOf(e) === 'club_training').length;
    const target = mode === 'holiday' ? { ...opts.prefs.budget, zone2: Math.max(0, (opts.prefs.budget.zone2 ?? 0) - clubN) } : opts.prefs.budget;
    const done = zero();
    for (const w of finished) if (inWeek(w.finishedAt!)) { const k = workoutKind(w, opts.workoutKinds); if (k) done[k]++; }
    // Festgelegte Einheiten (eigene und Montags-Vorbefüllung) zählen als eingeplant, nicht als erledigt.
    const pinnedN = zero();
    for (const k of pinnedKeys) if (wdays.some((d) => d.key === k)) for (const s of st.sessions.get(k) ?? []) if (s.pinned && !s.done) pinnedN[s.kind]++;
    const budget: Budget & { mobility: number } = full
      ? { speed: 0, legs: 0, zone2: 0, core: 0, prehab: Math.min(1, target.prehab ?? 0), upper: Math.min(2, Math.max(1, target.upper)), mobility: 1 }
      // Recovery 1× pro Woche (Nick, 24.12.); in Wochen mit Tag nach dem Spiel steckt sie schon in der Regeneration.
      : { ...target, mobility: wdays.some((d) => mdPlus1.has(d.key) || (d.fixed && ['recovery', 'mobility_flow'].includes(d.fixed.planId ?? ''))) ? 0 : 1 };
    const remaining = zero();
    for (const k of ALL_KINDS) remaining[k] = Math.max(0, (budget[k] ?? 0) - done[k] - pinnedN[k]);
    // Angeschnittene Folgewoche: nur anteilig vorplanen
    const partial = wdays.length < 7 && wk !== weekKeys[0];
    if (partial) {
      let allowed = Math.round(BUDGET_KINDS.reduce((n, k) => n + remaining[k.id], 0) * wdays.length / 7);
      for (const k of ALL_KINDS) { const take = Math.min(remaining[k], allowed); allowed -= take; remaining[k] = take; }
    }
    const order: Kind[] = [];
    for (const k of ALL_KINDS) for (let n = 0; n < remaining[k]; n++) order.push(k);
    const short = full;
    const runGreedy = (s: State, list: Kind[]) => { let v = 0; const miss: Kind[] = []; for (const k of list) { if (placeOne(s, k, wdays, short)) v += WEIGHT[k]; else miss.push(k); } return { v, miss }; };
    let chosen: { s: State; miss: Kind[] } | undefined;
    if (order[0] === 'speed') {
      // Speed-Tag gemeinsam mit den Beinen wählen: bester Puffer, aber so, dass die Beine noch Platz haben.
      const cands = wdays.map((d) => ({ d, sc: scoreFor('speed', d, st, short) })).filter((x) => x.sc).sort((a, b) => a.sc!.score - b.sc!.score);
      let bestV = -1;
      for (const { d, sc } of cands) {
        const s = clone(st);
        commit(s, d, sc!.c, sc!.v, sc!.reasons);
        const r = runGreedy(s, order.slice(1));
        if (r.v + WEIGHT.speed > bestV) { bestV = r.v + WEIGHT.speed; chosen = { s, miss: r.miss }; }
      }
      if (!chosen) { const s = clone(st); const r = runGreedy(s, order); chosen = { s, miss: r.miss }; }
    } else {
      const s = clone(st); const r = runGreedy(s, order); chosen = { s, miss: r.miss };
    }
    st = chosen.s;
    const planned = zero();
    for (const d of wdays) for (const s of st.sessions.get(d.key) ?? []) if (!s.done) planned[s.kind]++;
    weeks.push({ key: wk, monday, points, limit: cap.limit, full, budget, target, done, planned, partial, missing: chosen.miss });
  }

  // Festgelegte Einheiten live prüfen (Ampel mit allen geplanten Einheiten, 48 h zwischen Beinen und Speed)
  const withVideos = (s: PlannedSession, d: PlanDay): PlannedSession => {
    if (s.done) return s;
    const isVideo = s.planId.startsWith('video:');
    const own = isVideo ? videos.find((v) => videoId(v.n) === s.planId) : undefined;
    const alts = videosFor(s.kind, d, 4).filter((v) => videoId(v.n) !== s.planId)
      .sort((a, b) => Math.abs(a.min! - s.minutes) - Math.abs(b.min! - s.minutes)).slice(0, 2)
      .map((v) => ({ n: v.n, title: v.title, min: v.min!, hard: v.hard, gearUnknown: !v.gear }));
    return { ...s, videos: alts, gearUnknown: own ? !own.gear : undefined };
  };
  for (const d of days) {
    const list = st.sessions.get(d.key) ?? [];
    d.sessions = list.map((s0) => {
      const s = withVideos(s0, d);
      if (!s.pinned) return s;
      const plan = plans.get(s.planId)!;
      const others = st.simulated.filter((w) => !(w.planId === s.planId && dayKey(new Date(w.startedAt)) === d.key));
      const ev = evaluate(plan, plan.sessions.find((x) => x.key === s.sessionKey), ctxFor(d, others));
      const reasons = ev.reasons.map((r) => r.text);
      let v = ev.verdict;
      const tmp: State = { ...st, sessions: new Map([...st.sessions].map(([k, val]) => [k, k === d.key ? val.filter((x) => x !== s) : val])) };
      if ((s.kind === 'legs' || s.kind === 'speed') && near(tmp, d, s.kind === 'legs' ? ['speed', 'legs'] : ['legs'])) {
        reasons.unshift('Weniger als 48 h Abstand zwischen Beinen und Schnelligkeit (Planungsregel der App).');
        if (v === 'ok') v = 'caution';
      }
      if (s.kind === 'speed' && hoursToMatch(slotTime(d, 'speed')) < 48) { reasons.unshift('Weniger als 48 h bis zum Spiel: Schnelligkeit lieber früher in der Woche (Planungsregel der App).'); if (v === 'ok') v = 'caution'; }
      return { ...s, verdict: v, reasons };
    });
  }

  // Vereinstag ohne Einheit: optionale kurze Aktivierung vor dem Training
  if (mode && plans.has('pre_activation')) for (const d of days) if (d.club && !d.match && !d.sessions.some((x) => x.kind === 'prehab')) d.pre = { title: 'Pre-Training-Routine', planId: 'pre_activation', sessionKey: 'A', minutes: 8 };
  // Oberkörper je Kalenderwoche in fester Reihenfolge: erst Druck, dann Zug (Nick, 24.12.: jede Woche gleich).
  if (mode) {
    const byWeek = new Map<string, PlannedSession[]>();
    for (const d of days) for (const x of d.sessions) if (!x.done && !x.pinned && (x.planId === 'wk_upper_a' || x.planId === 'wk_upper_b')) {
      const wk = dayKey(mondayOf(d.date)); byWeek.set(wk, [...(byWeek.get(wk) ?? []), x]);
    }
    for (const list of byWeek.values()) list.forEach((x, i) => { const a = i % 2 === 0; x.planId = a ? 'wk_upper_a' : 'wk_upper_b'; x.title = a ? 'Push-Day' : 'Pull-Day'; });
  }
  // Spieltag: Pre-Match-Routine = FIFA 11+ Teil 1 und 3 (Ablauf auf der Spieltag-Seite).
  if (mode) for (const d of days) if (d.match) d.pre = { title: 'Pre-Match-Routine · FIFA 11+ Teil 1 + 3', planId: 'matchday', sessionKey: '', minutes: 10 };

  // Hinweis zur Neuplanung
  let replanNote: string | undefined;
  const rd = opts.readinessToday;
  const yKey = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));
  const yClub = clubs.find((e) => dayKey(new Date(e.start)) === yKey);
  const yRpe = yClub?.id != null ? teamLoads.find((t) => t.eventId === yClub.id)?.rpe : undefined;
  if (rd?.noTraining) replanNote = 'Laut Check-in krank: heute kein Training. Die offenen Einheiten sind auf später verteilt.';
  else if (rd && (rd.level === 'red' || rd.level === 'yellow')) replanNote = 'Neu geplant nach deinem Check-in: Beine und Sprünge rutschen nach hinten, Oberkörper oder Core rückt vor.';
  else if (yRpe !== undefined && yRpe >= 8) replanNote = `Gestern sehr anstrengendes Training (Anstrengung ${yRpe}): Beine und Schnelligkeit frühestens nach 48 h.`;
  return { days, weeks, replanNote };
}

/** Kompatibilität: nur die Tage der nächsten 7 Tage. */
export function planWeek(opts: Parameters<typeof planDays>[0]): PlanDay[] {
  return planDays({ ...opts, horizon: opts.horizon ?? 7 }).days;
}
