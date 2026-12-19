import type { TeamLoad, CalendarEvent, EventType, Expected, Load, Plan, PlanSession, Workout } from '../db/types';
import { buildDayContext, effectiveType, type DayContext } from './dayContext';
import type { Readiness } from './readiness';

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
  readiness?: Readiness;  // aus dem heutigen Check-in, falls vorhanden
  /** Gespielte Minuten im letzten Spiel (aus der Abfrage nach dem Spiel), falls eingetragen. */
  lastMatchMinutes?: number;
  /** Seitenverhältnis (%) im letzten einbeinigen Weitsprung, wenn jünger als 8 Wochen. */
  lsi?: number;
  /** Eigener Termin morgen mit starker Beinbelastung (z. B. Volkslauf, Schulsport). */
  legEventTomorrow?: string;
  /** Klausur/Prüfung morgen oder heute. */
  examTomorrow?: string;
  examToday?: string;
  /** Erstes Teamtraining nach einer Pause von mindestens 14 Tagen, falls in den letzten 7 Tagen: Tage der Pause. */
  returnAfterBreakDays?: number;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const rank: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };
const isHeavyLegs = (l: Load) => l === 'high';

export function buildLoadContext(events: CalendarEvent[], workouts: Workout[], now = new Date(), overrides?: Map<number, EventType>, readiness?: Readiness, teamLoads: TeamLoad[] = [], expected?: Map<number, Expected>): LoadContext {
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  const active = events.filter((e) => !e.cancelled);
  const typeOf = (e: CalendarEvent) => effectiveType(e, overrides);
  const isTraining = (e: CalendarEvent) => typeOf(e) === 'club_training';
  // Eigene Termine mit Beinbelastung zählen wie Einheiten (48-h-Regel), sobald sie vorbei sind.
  const fromEvents: Workout[] = active
    .filter((e) => e.legLoad && e.legLoad !== 'none' && new Date(e.end) <= now && now.getTime() - new Date(e.end).getTime() < 72 * 3600000)
    .map((e) => ({ title: e.title, startedAt: e.start, finishedAt: e.end, legLoad: e.legLoad!, impact: e.legLoad === 'high' ? 'high' : 'low' }));
  // Vereinstrainings zählen ab ihrem Ende (Uhrzeit, nicht Datum): hart bewertet (Anstrengung ≥ 7) wie eine schwere Beineinheit.
  // Ohne eingetragene Anstrengung gilt die Erwartung aus dem Wochen-Briefing (Hart = schwer, Leicht = gering).
  const fromTeam: Workout[] = active
    .filter((e) => isTraining(e) && new Date(e.end) <= now && now.getTime() - new Date(e.end).getTime() < 72 * 3600000)
    .map((e) => {
      const rpe = e.id != null ? teamLoads.find((t) => t.eventId === e.id)?.rpe : undefined;
      const exp = e.id != null ? expected?.get(e.id) : undefined;
      const legLoad = rpe !== undefined ? (rpe >= 7 ? 'high' : 'medium') : exp === 'hard' ? 'high' : exp === 'light' ? 'low' : 'medium';
      return { title: e.title, startedAt: e.start, finishedAt: e.end, legLoad, impact: 'low' } as Workout;
    });
  // Rückkehr nach Pause: Lücke von mindestens 14 Tagen zwischen Teamterminen, erster Termin danach höchstens 7 Tage her.
  const team = active.filter((e) => ['club_training', 'match'].includes(typeOf(e)) && new Date(e.start) <= now).sort((a, b) => a.start.localeCompare(b.start));
  let returnAfterBreakDays: number | undefined;
  for (let i = team.length - 1; i > 0; i--) {
    const cur = new Date(team[i].start), prev = new Date(team[i - 1].start);
    if ((now.getTime() - cur.getTime()) / 864e5 > 7) break;
    const gap = Math.round((cur.getTime() - prev.getTime()) / 864e5);
    if (gap >= 14) { returnAfterBreakDays = gap; break; }
  }
  const examOn = (d: Date) => active.find((e) => typeOf(e) === 'exam' && sameDay(new Date(e.start), d))?.title;
  return {
    day: buildDayContext(events, now, overrides),
    clubTrainingToday: active.some((e) => isTraining(e) && sameDay(new Date(e.start), now)),
    clubTrainingTomorrow: active.some((e) => isTraining(e) && sameDay(new Date(e.start), tomorrow)),
    recentWorkouts: [...workouts.filter((w) => w.finishedAt && now.getTime() - new Date(w.finishedAt).getTime() < 72 * 3600000), ...fromEvents, ...fromTeam],
    now,
    readiness,
    lastMatchMinutes: (() => {
      const lastMatch = active.filter((e) => typeOf(e) === 'match' && new Date(e.start) < now).sort((a, b) => b.start.localeCompare(a.start))[0];
      return lastMatch?.id != null ? teamLoads.find((t) => t.eventId === lastMatch.id)?.minutes : undefined;
    })(),
    legEventTomorrow: active.find((e) => e.legLoad === 'high' && sameDay(new Date(e.start), tomorrow))?.title,
    examTomorrow: examOn(tomorrow),
    examToday: examOn(now),
    returnAfterBreakDays,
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
  // Englische Woche: zwei Spiele innerhalb von 4 Tagen. Das nächste Spiel hat Vorrang (Planungsregel der App).
  if (daysSinceMatch !== undefined && daysToMatch !== undefined && daysSinceMatch <= 2 && daysToMatch >= 1 && daysToMatch <= 3 && daysSinceMatch + daysToMatch <= 4 && !lowKey) {
    if (legLoad !== 'none' || impact !== 'none') add('avoid', `Englische Woche: Spiel vor ${daysSinceMatch === 1 ? 'einem Tag' : `${daysSinceMatch} Tagen`} und in ${daysToMatch === 1 ? 'einem Tag' : `${daysToMatch} Tagen`}. Zusätzlich nur Aktivierung, Mobility und Regeneration.`);
    else add('caution', 'Englische Woche: Oberkörper nur kurz und locker, Erholung geht vor.');
  }
  if (ctx.returnAfterBreakDays && (isHeavyLegs(legLoad) || impact === 'high' || intensity === 'hoch') && !lowKey) add('caution', `Erste Woche nach ${ctx.returnAfterBreakDays} Tagen ohne Teamtraining: neben dem Teamtraining noch keine harten Bein-, Sprung- oder Sprinteinheiten. Der Körper muss sich erst wieder an die Belastung gewöhnen.`);
  if (ctx.legEventTomorrow && (isHeavyLegs(legLoad) || impact === 'high')) add('caution', `Morgen „${ctx.legEventTomorrow}“ mit starker Beinbelastung: heute keine schweren Bein- oder Sprungeinheiten.`);
  if (ctx.examTomorrow && intensity === 'hoch') add('caution', `Morgen „${ctx.examTomorrow}“: heute Abend keine harte Einheit, lieber kurze Mobility. Guter Schlaf geht vor.`);
  const bench = daysSinceMatch === 1 && ctx.lastMatchMinutes != null && ctx.lastMatchMinutes < 30;
  if (bench && !lowKey) add('ok', `Gestern ${ctx.lastMatchMinutes === 0 ? 'nicht eingesetzt' : 'weniger als 30 Min gespielt'}: ein Ausgleichsreiz ist heute möglich (Planungsregel der App).`);
  if (daysSinceMatch === 1 && !lowKey && !bench) {
    if (legLoad !== 'none' || intensity === 'hoch') add('avoid', 'Gestern war Spiel: Heute steht Regeneration im Vordergrund.');
    else add('caution', 'Gestern war Spiel: Oberkörper nur, wenn du dich frisch fühlst, sonst Regeneration.');
  }
  const preTraining = plan.id === 'speed_pre_training' && ctx.clubTrainingToday;
  if (preTraining) add('ok', 'Kurz vor dem Vereinstraining, solange die Beine frisch sind. Danach direkt ins Training (Planungsregel der App).');
  if (ctx.clubTrainingToday && !preTraining && (isHeavyLegs(legLoad) || impact === 'high')) add('caution', 'Heute ist Vereinstraining: Zusätzliche Bein- oder Sprungbelastung erhöht die Tagesbelastung deutlich. Besser auf einen freien Tag legen.');
  // Reihenfolge am selben Tag (Planungsregel der App): Schnelligkeit und Sprünge mit frischen Beinen, also vor Ausdauer und Teamtraining.
  if (plan.method === 'explosive' && ctx.clubTrainingToday && !preTraining && !isHeavyLegs(legLoad) && impact !== 'high') add('caution', 'Heute ist Vereinstraining: Schnelligkeit nur vorher und kurz, nicht danach. Schnell geht nur mit frischen Beinen.');
  const doneToday = ctx.recentWorkouts.find((w) => w.legLoad !== 'none' && sameDay(new Date(w.finishedAt!), ctx.now) && new Date(w.finishedAt!) <= ctx.now);
  if (plan.method === 'explosive' && doneToday) add('caution', `Heute schon „${doneToday.title}“: Schnelligkeit und Sprünge gehören an den Anfang des Tages. Besser morgen oder vor der nächsten Einheit.`);
  if (ctx.clubTrainingTomorrow && isHeavyLegs(legLoad)) add('caution', 'Morgen ist Vereinstraining: Schweres Beintraining heute kann die Trainingsqualität morgen senken.');

  const legHeavyRecent = ctx.recentWorkouts.find((w) => isHeavyLegs(w.legLoad) && ctx.now.getTime() - new Date(w.finishedAt!).getTime() < 48 * 3600000);
  if (legHeavyRecent && isHeavyLegs(legLoad)) add('caution', `Beine wurden vor weniger als 48 h schwer belastet („${legHeavyRecent.title}“).`);
  const impactRecent = ctx.recentWorkouts.find((w) => w.impact === 'high' && ctx.now.getTime() - new Date(w.finishedAt!).getTime() < 48 * 3600000);
  if (impactRecent && impact === 'high') add('caution', `Sprungbelastung vor weniger als 48 h („${impactRecent.title}“). Sehnen brauchen Erholung.`);

  if (ctx.lsi != null && ctx.lsi < 90 && impact === 'high') add('caution', `Seitenverhältnis beim einbeinigen Weitsprung ${Math.round(ctx.lsi)} %: Sprünge kontrolliert und beidseitig sauber. Die 90-%-Marke stammt aus der Kreuzband-Reha und ist nur ein Hinweis.`, ['markstrom2022lsi']);

  const rd = ctx.readiness;
  if (rd) {
    const hard = rd.level === 'red' ? 'avoid' : 'caution';
    if (rd.noTraining) add('avoid', 'Laut Check-in krank (Fieber oder Beschwerden unterhalb des Halses): heute kein Training.', ['mayo_illness', 'nhs_fever']);
    else {
      const order = { niedrig: 0, mittel: 1, hoch: 2 } as const;
      if (order[intensity] > order[rd.maxIntensity]) add(hard, `Check-in: heute höchstens ${rd.maxIntensity === 'niedrig' ? 'leichte' : 'mittlere'} Intensität.`, ['heuristic']);
      if (rd.avoidLegHeavy && isHeavyLegs(legLoad)) add(hard, 'Check-in (Muskelkater, Beschwerden oder hohe Belastung): heute keine schwere Beineinheit.', ['cheung2003doms', 'heuristic']);
      if (rd.avoidImpact && impact === 'high') add(hard, 'Check-in: heute keine Sprung- oder Sprintserien.', ['heuristic']);
      if (rd.complaints.length && !lowKey && (legLoad !== 'none' || impact !== 'none')) add('caution', 'Du hast Beschwerden angegeben: Übungen, die schmerzen, weglassen.', ['heuristic']);
    }
  }

  const verdict = reasons.reduce<Verdict>((v, r) => (rank[r.severity] > rank[v] ? r.severity : v), 'ok');
  if (verdict === 'ok') add('ok', rd ? 'Kein Konflikt mit Spielen, Vereinstraining, letzten Einheiten oder deinem Check-in erkannt.' : 'Kein Konflikt mit Spielen, Vereinstraining oder letzten Einheiten erkannt.');
  return { verdict, reasons };
}

export interface Recommendation { title: string; planId?: string; sessionKey?: string; reasons: string[]; sources: string[]; }

/** Tagesempfehlung. Bewusst einfach und erklärbar; die automatische Wochenplanung folgt in Version 2. */
export function recommendToday(ctx: LoadContext, weekWorkouts: Workout[]): Recommendation {
  const base = recommendByCalendar(ctx, weekWorkouts);
  const rd = ctx.readiness;
  if (!rd) return base;
  if (rd.noTraining) {
    return ctx.day.daysToMatch === 0
      ? { title: 'Krank: nicht spielen', reasons: ['Mit Fieber oder Beschwerden unterhalb des Halses nicht spielen. Gib dem Trainer früh Bescheid. Gesundheit geht vor.'], sources: ['mayo_illness', 'nhs_fever'] }
      : { title: 'Auskurieren: kein Training', reasons: ['Laut Check-in krank. Ausruhen, viel trinken, Kontakt zu anderen meiden.', 'Danach schrittweise einsteigen.'], sources: ['mayo_illness', 'nhs_fever'] };
  }
  if (ctx.day.daysToMatch === 0) return rd.complaints.length ? { ...base, reasons: [...base.reasons, 'Du hast Beschwerden angegeben: vor dem Spiel im Bereich Spieltag die Beschwerden-Prüfung machen.'] } : base;
  if (rd.level === 'red') return { title: rd.complaints.length ? 'Regeneration und schmerzfreie Mobility' : 'Nur Regeneration oder lockere Bewegung', planId: 'mobility_flow', sessionKey: 'A', reasons: ['Dein Check-in zeigt deutliche Warnsignale (Details unter Regenerationsstatus). Heute nur lockere, schmerzfreie Bewegung.'], sources: ['heuristic'] };
  const legPlan = base.planId === 'lower_explosive' || (base.planId === 'upper_lower' && base.sessionKey === 'L');
  if ((rd.avoidLegHeavy || rd.avoidImpact || rd.maxIntensity !== 'hoch') && legPlan) {
    return { title: 'Oberkörper Physis (statt Beine)', planId: 'upper_physis', sessionKey: 'A', reasons: ['Laut Kalender wäre heute eine Beineinheit dran, dein Check-in spricht dagegen (Details unter Regenerationsstatus).'], sources: ['heuristic'] };
  }
  if (rd.level === 'yellow') return { ...base, reasons: [...base.reasons, 'Check-in mit Einschränkungen: Umfang reduzieren und nicht bis zur Ausbelastung.'] };
  return base;
}

function recommendByCalendar(ctx: LoadContext, weekWorkouts: Workout[]): Recommendation {
  const { daysToMatch, daysSinceMatch } = ctx.day;
  if (daysToMatch === 0) return { title: 'Spieltag: Aktivierung statt Training', reasons: ['Heute ist Spiel. Energie für das Spiel sparen.'], sources: ['heuristic'] };
  if (daysSinceMatch === 1 && ctx.lastMatchMinutes != null && ctx.lastMatchMinutes < 30) return { title: 'Ausgleichstraining (wenig Einsatzzeit)', planId: 'run_football', sessionKey: '4X4', reasons: [`Gestern ${ctx.lastMatchMinutes === 0 ? 'nicht eingesetzt' : 'weniger als 30 Min gespielt'}: statt Regeneration ein Ausgleichsreiz, z. B. 4 × 4 Min, damit die Fitness nicht leidet.`, 'Wie viel Ausgleich nötig ist, ist eine Planungsregel der App.'], sources: ['helgerud2001', 'heuristic'] };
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
