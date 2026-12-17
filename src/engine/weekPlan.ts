import type { CalendarEvent, EventType, Plan, TeamLoad, Workout } from '../db/types';
import { effectiveType } from './dayContext';
import { buildLoadContext, evaluate, type Verdict } from './rules';
import type { Readiness } from './readiness';

/**
 * Wochenplanung: verteilt Zusatzeinheiten auf die nächsten 7 Tage um Spiel und Vereinstraining.
 * Nutzt dieselbe Ampel wie die Tagesempfehlung (evaluate). Reihenfolge und Abstände sind Planungsregeln der App;
 * "1 Krafteinheit pro Woche in der Saison" stützt sich auf Silva 2015.
 */
export interface PlannedSession { title: string; planId: string; sessionKey: string; verdict: Verdict; reasons: string[]; kind: 'legs' | 'upper' | 'core' | 'speed' | 'run' | 'technique' }
export interface PlanDay {
  date: Date;
  key: string;
  tag?: string;
  match?: CalendarEvent;
  club?: CalendarEvent;
  fixed?: { title: string; planId?: string; sessionKey?: string; text: string };
  sessions: PlannedSession[];
  doneTitles: string[];
}
export interface WeekPrefs { extraPerWeek: number; runsPerWeek: number }

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);
const rank: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };

interface Candidate { kind: PlannedSession['kind']; planId: string; sessionKey: string; title: string }

export function planWeek(opts: {
  events: CalendarEvent[]; overrides?: Map<number, EventType>; workouts: Workout[]; plans: Plan[];
  prefs: WeekPrefs; today?: Date; readinessToday?: Readiness; teamLoads?: TeamLoad[];
  /** Darf der Plan genutzt werden (z. B. Equipment im Urlaub)? */
  planOk?: (planId: string) => boolean;
}): PlanDay[] {
  const today = opts.today ?? new Date();
  const plans = new Map(opts.plans.map((p) => [p.id, p]));
  const active = opts.events.filter((e) => !e.cancelled);
  const typeOf = (e: CalendarEvent) => effectiveType(e, opts.overrides);
  const days: PlanDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const key = dayKey(date);
    const onDay = active.filter((e) => dayKey(new Date(e.start)) === key);
    const done = opts.workouts.filter((w) => w.finishedAt && dayKey(new Date(w.finishedAt)) === key).map((w) => w.title);
    return { date, key, match: onDay.find((e) => typeOf(e) === 'match'), club: onDay.find((e) => typeOf(e) === 'club_training'), sessions: [], doneTitles: done };
  });

  // Simulierte Einheiten, damit die 48-h-Regeln auch für geplante Tage greifen.
  const simulated: Workout[] = [...opts.workouts];
  const ctxFor = (d: PlanDay) => {
    const noon = at(d.date, 12);
    const before = simulated.filter((w) => w.finishedAt && new Date(w.finishedAt) < noon);
    return buildLoadContext(opts.events, before, noon, opts.overrides, dayKey(today) === d.key ? opts.readinessToday : undefined, opts.teamLoads);
  };
  for (const d of days) {
    const ctx = ctxFor(d);
    d.tag = ctx.day.matchdayTag;
    if (ctx.day.daysToMatch === 0) d.fixed = { title: 'Spiel', text: 'Spieltagsroutine statt Zusatzeinheit.' };
    else if (ctx.day.daysSinceMatch === 1 && ctx.lastMatchMinutes != null && ctx.lastMatchMinutes < 30) d.fixed = { title: 'Ausgleichstraining', planId: 'run_football', sessionKey: '4X4', text: `Gestern ${ctx.lastMatchMinutes === 0 ? 'nicht eingesetzt' : 'weniger als 30 Min gespielt'}: Ausgleichsreiz statt Regeneration.` };
    else if (ctx.day.daysSinceMatch === 1) d.fixed = { title: 'Regeneration', planId: 'recovery', sessionKey: 'A', text: 'Tag nach dem Spiel: lockere Bewegung.' };
    else if (ctx.day.daysToMatch === 1) d.fixed = { title: 'Aktivierung / Mobility', planId: 'mobility_flow', sessionKey: 'A', text: 'Tag vor dem Spiel: keine Zusatzbelastung.' };
  }

  const lastLeg = [...opts.workouts].filter((w) => w.finishedAt && (w.planId === 'lower_explosive' || (w.planId === 'upper_lower' && w.sessionKey === 'L'))).sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))[0];
  const legs: Candidate = lastLeg?.planId === 'lower_explosive'
    ? { kind: 'legs', planId: 'upper_lower', sessionKey: 'L', title: 'Unterkörper Kraft' }
    : { kind: 'legs', planId: 'lower_explosive', sessionKey: 'A', title: 'Unterkörper Explosivkraft' };
  const extras = ([
    legs,
    { kind: 'upper', planId: 'upper_physis', sessionKey: 'A', title: 'Oberkörper Physis' },
    { kind: 'core', planId: 'core_stability', sessionKey: 'A', title: 'Core & Stabilität' },
    { kind: 'speed', planId: 'speed_stages', sessionKey: 'S1', title: 'Schnelligkeit S1' },
    { kind: 'technique', planId: 'running_technique', sessionKey: 'A', title: 'Lauf-ABC' },
  ] as Candidate[]).slice(0, Math.max(0, Math.min(5, opts.prefs.extraPerWeek)));
  const runs: Candidate[] = Array.from({ length: Math.max(0, Math.min(4, opts.prefs.runsPerWeek)) }, () => ({ kind: 'run' as const, planId: 'run_football', sessionKey: 'EASY', title: 'Lockerer Lauf' }));

  const FALLBACK: Candidate[] = [
    { kind: 'core', planId: 'core_huber', sessionKey: 'A', title: 'Core-Zirkel' },
    { kind: 'technique', planId: 'running_technique', sessionKey: 'A', title: 'Lauf-ABC' },
    { kind: 'core', planId: 'ankle_stability', sessionKey: 'W1', title: 'Sprunggelenk' },
  ];
  const used = new Set<string>();
  const place = (c0: Candidate) => {
    let c = c0;
    if (opts.planOk && !opts.planOk(c.planId)) {
      const alt = FALLBACK.find((f) => !used.has(f.planId) && opts.planOk!(f.planId));
      if (!alt) return;
      c = alt;
    }
    if (c.kind !== 'run') used.add(c.planId);
    const plan = plans.get(c.planId);
    if (!plan) return;
    const session = plan.sessions.find((s) => s.key === c.sessionKey);
    let best: { d: PlanDay; v: Verdict; reasons: string[]; score: number } | undefined;
    for (const d of days) {
      if (d.fixed || d.sessions.length > 0) continue;
      if (c.kind === 'run' && d.club) continue; // Lauf nicht zusätzlich zum Vereinstraining (Planungsregel)
      const ev = evaluate(plan, session, ctxFor(d));
      if (ev.verdict === 'avoid') continue;
      const dist = c.kind === 'legs' || c.kind === 'speed' ? (ctxFor(d).day.daysToMatch ?? 7) : 0;
      // Niedriger ist besser: erst Ampel, dann Abstand zum Spiel (für Beine/Sprints), dann früher in der Woche.
      const score = rank[ev.verdict] * 100 - dist * 10 + days.indexOf(d) + (d.club ? 5 : 0);
      if (!best || score < best.score) best = { d, v: ev.verdict, reasons: ev.reasons.map((r) => r.text), score };
    }
    if (!best) return;
    best.d.sessions.push({ ...c, verdict: best.v, reasons: best.reasons });
    simulated.push({ title: c.title, planId: c.planId, sessionKey: c.sessionKey, startedAt: at(best.d.date, 17).toISOString(), finishedAt: at(best.d.date, 18).toISOString(), legLoad: session?.legLoad ?? plan.legLoad, impact: plan.impact });
  };
  if (extras.length) place(extras[0]);
  runs.forEach(place);
  extras.slice(1).forEach(place);
  return days;
}
