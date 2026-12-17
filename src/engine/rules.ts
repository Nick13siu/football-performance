import type { CalendarEvent, EventType, Load, Plan, PlanSession, Workout } from '../db/types';
import { buildDayContext, effectiveType, type DayContext } from './dayContext';

/**
 * Regelbasierte Trainingssteuerung. Läuft komplett lokal, ohne KI.
 * Die Zeitfenster (MD-1, MD-2, 48 h) sind Planungsheuristiken (Quelle 'heuristic', Evidenz begrenzt).
 */
export type Verdict = 'ok' | 'caution' | 'avoid';
export interface Reason { text: string; severity: Verdict; sources: string[]; }
export interface Evaluation { verdict: Verdict; reasons: Reason[]; }

export interface LoadContext {
  day: DayContext;
  clubTrainingToday: boolean;
  clubTrainingTomorrow: boolean;
  recentWorkouts: Workout[];  // abgeschlossene Einheiten der letzten 72 h
  now: Date;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const rank: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };
const isHeavyLegs = (l: Load) => l === 'high';

export function buildLoadContext(events: CalendarEvent[], workouts: Workout[], now = new Date(), overrides?: Map<number, EventType>): LoadContext {
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  const active = events.filter((e) => !e.cancelled);
  const isTraining = (e: CalendarEvent) => effectiveType(e, overrides) === 'club_training';
  return {
    day: buildDayContext(events, now, overrides),
    clubTrainingToday: active.some((e) => isTraining(e) && sameDay(new Date(e.start), now)),
    clubTrainingTomorrow: active.some((e) => isTraining(e) && sameDay(new Date(e.start), tomorrow)),
    recentWorkouts: workouts.filter((w) => w.finishedAt && now.getTime() - new Date(w.finishedAt).getTime() < 72 * 3600000),
    now,
  };
}

export function evaluate(plan: Plan, session: PlanSession | undefined, ctx: LoadContext): Evaluation {
  const legLoad = session?.legLoad ?? plan.legLoad;
  const impact = session && session.legLoad === 'none' ? 'none' : plan.impact;
  const intensity = plan.intensity;
  const reasons: Reason[] = [];
  const add = (severity: Verdict, text: string, sources = ['heuristic']) => reasons.push({ severity, text, sources });
  const { daysToMatch, daysSinceMatch } = ctx.day;
  const lowKey = plan.method === 'recovery' || plan.method === 'prevention' || (plan.method === 'core' && intensity === 'niedrig');

  if (daysToMatch === 0 && !lowKey) add('avoid', 'Heute ist Spieltag. Zusätzliches Training kostet Energie für das Spiel. Stattdessen die Spieltagsaktivierung.');
  if (daysToMatch === 1) {
    if (legLoad !== 'none' && legLoad !== 'low') add('avoid', 'Morgen ist Spiel: keine zusätzliche Beinbelastung am Tag davor.');
    if (impact === 'high') add('avoid', 'Morgen ist Spiel: keine Sprungserien am Tag davor.');
    if (intensity === 'hoch') add('avoid', 'Morgen ist Spiel: keine hochintensive Einheit am Tag davor.');
    if (legLoad === 'none' && intensity === 'mittel') add('caution', 'Morgen ist Spiel: Oberkörper nur reduziert (etwa halbe Satzzahl, nicht bis zur Ausbelastung).');
  }
  if (daysToMatch === 2) {
    if (isHeavyLegs(legLoad)) add('avoid', 'Spiel in 2 Tagen: Schweres Beintraining kann Muskelkater bis zum Spiel verursachen.');
    else if (legLoad === 'medium') add('caution', 'Spiel in 2 Tagen: Beinvolumen niedrig halten, nicht bis zur Ermüdung.');
    if (impact === 'high') add('caution', 'Spiel in 2 Tagen: Sprünge nur in kleiner Zahl und mit voller Pause.');
  }
  if (daysSinceMatch === 1 && !lowKey) {
    if (legLoad !== 'none' || intensity === 'hoch') add('avoid', 'Gestern war Spiel: Heute steht Regeneration im Vordergrund.');
    else add('caution', 'Gestern war Spiel: Oberkörper nur, wenn du dich frisch fühlst, sonst Regeneration.');
  }
  if (ctx.clubTrainingToday && (isHeavyLegs(legLoad) || impact === 'high')) add('caution', 'Heute ist Vereinstraining: Zusätzliche Bein- oder Sprungbelastung erhöht die Tagesbelastung deutlich. Besser auf einen freien Tag legen.');
  if (ctx.clubTrainingTomorrow && isHeavyLegs(legLoad)) add('caution', 'Morgen ist Vereinstraining: Schweres Beintraining heute kann die Trainingsqualität morgen senken.');

  const legHeavyRecent = ctx.recentWorkouts.find((w) => isHeavyLegs(w.legLoad) && ctx.now.getTime() - new Date(w.finishedAt!).getTime() < 48 * 3600000);
  if (legHeavyRecent && isHeavyLegs(legLoad)) add('caution', `Beine wurden vor weniger als 48 h schwer belastet („${legHeavyRecent.title}“).`);
  const impactRecent = ctx.recentWorkouts.find((w) => w.impact === 'high' && ctx.now.getTime() - new Date(w.finishedAt!).getTime() < 48 * 3600000);
  if (impactRecent && impact === 'high') add('caution', `Sprungbelastung vor weniger als 48 h („${impactRecent.title}“). Sehnen brauchen Erholung.`);

  const verdict = reasons.reduce<Verdict>((v, r) => (rank[r.severity] > rank[v] ? r.severity : v), 'ok');
  if (verdict === 'ok') add('ok', 'Kein Konflikt mit Spielen, Vereinstraining oder letzten Einheiten erkannt.');
  return { verdict, reasons };
}

export interface Recommendation { title: string; planId?: string; sessionKey?: string; reasons: string[]; sources: string[]; }

/** Tagesempfehlung. Bewusst einfach und erklärbar; die automatische Wochenplanung folgt in Version 2. */
export function recommendToday(ctx: LoadContext, weekWorkouts: Workout[]): Recommendation {
  const { daysToMatch, daysSinceMatch } = ctx.day;
  if (daysToMatch === 0) return { title: 'Spieltag: Aktivierung statt Training', reasons: ['Heute ist Spiel. Energie für das Spiel sparen.'], sources: ['heuristic'] };
  if (daysSinceMatch === 1) return { title: 'Regeneration', planId: 'recovery', sessionKey: 'A', reasons: ['Gestern war Spiel. Lockere Bewegung statt Belastung.'], sources: ['heuristic'] };
  if (daysToMatch === 1) return { title: 'Core & Stabilität (reduziert) oder Pause', planId: 'core_stability', sessionKey: 'A', reasons: ['Morgen ist Spiel. Nur geringe Belastung ohne Beinermüdung.'], sources: ['heuristic'] };
  const heavyLegsThisWeek = weekWorkouts.filter((w) => w.finishedAt && w.legLoad === 'high').length;
  const nearMatch = daysToMatch !== undefined && daysToMatch <= 2;
  if (ctx.clubTrainingToday) {
    return nearMatch
      ? { title: 'Heute nur Vereinstraining', reasons: ['Vereinstraining und Spiel in Kürze: keine Zusatzeinheit.'], sources: ['heuristic'] }
      : { title: 'Oberkörper Physis (beinneutral)', planId: 'upper_physis', sessionKey: 'A', reasons: ['Heute ist Vereinstraining. Eine beinneutrale Oberkörpereinheit lässt sich ergänzen.'], sources: ['heuristic'] };
  }
  if (nearMatch) return { title: 'Oberkörper Physis', planId: 'upper_physis', sessionKey: 'A', reasons: [`Spiel in ${daysToMatch} Tagen: Beine schonen, Oberkörper möglich.`], sources: ['heuristic'] };
  const legBlocked = ctx.clubTrainingTomorrow || ctx.recentWorkouts.some((w) => w.legLoad === 'high' && ctx.now.getTime() - new Date(w.finishedAt!).getTime() < 48 * 3600000);
  if (heavyLegsThisWeek === 0 && !legBlocked) {
    const lastExplosive = weekWorkouts.some((w) => w.planId === 'lower_explosive');
    return lastExplosive
      ? { title: 'Unterkörper (Kraft)', planId: 'upper_lower', sessionKey: 'L', reasons: ['Freier Tag mit Abstand zum Spiel. Diese Woche noch keine Beineinheit.', 'In der Saison reicht laut Review 1 Krafteinheit pro Woche, um Kraft zu halten.'], sources: ['silva2015soccer', 'heuristic'] }
      : { title: 'Unterkörper Explosivkraft', planId: 'lower_explosive', sessionKey: 'A', reasons: ['Freier Tag mit Abstand zum Spiel. Diese Woche noch keine Beineinheit.', 'In der Saison reicht laut Review 1 Krafteinheit pro Woche, um Kraft zu halten.'], sources: ['silva2015soccer', 'heuristic'] };
  }
  return { title: 'Oberkörper Physis', planId: 'upper_physis', sessionKey: 'A', reasons: [legBlocked ? 'Beine aktuell vorbelastet oder morgen Vereinstraining.' : 'Beine wurden diese Woche schon trainiert.'], sources: ['heuristic'] };
}
