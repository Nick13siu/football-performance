import type { CalendarEvent, EventType } from '../db/types';
import { effectiveType } from './dayContext';

/**
 * Trainingsphasen. Die Erkennung aus dem Kalender und die Wochenwerte sind Planungsregeln der App.
 * Gestützt: 1 Krafteinheit pro Woche hält in der Saison die Kraft, 2 pro Woche bringen in der Vorbereitung Zuwächse (Silva 2015).
 */
export type Phase = 'prep' | 'season' | 'break';
export type PhaseSetting = Phase | 'auto';

/** Wochenbudget nach Art der Zusatzeinheit (Anzahl pro Kalenderwoche). */
export type BudgetKind = 'speed' | 'legs' | 'upper' | 'zone2' | 'core' | 'prehab';
export type Budget = Record<BudgetKind, number>;
export const BUDGET_KINDS: { id: BudgetKind; name: string; short: string }[] = [
  { id: 'speed', name: 'Intensiv (HIIT, Explosivkraft, Muay Thai)', short: 'Intensiv' },
  { id: 'legs', name: 'Beine / Explosivkraft', short: 'Beine' },
  { id: 'upper', name: 'Oberkörper', short: 'Oberkörper' },
  { id: 'zone2', name: 'Zone 2 (Lauf oder Peloton)', short: 'Zone 2' },
  { id: 'core', name: 'Rumpf extra (steckt sonst im Oberkörper)', short: 'Rumpf' },
  { id: 'prehab', name: 'Prehab (Knie, Knöchel, Leiste)', short: 'Prehab' },
];
export const budgetTotal = (b: Budget) => BUDGET_KINDS.reduce((n, k) => n + (b[k.id] ?? 0), 0);

export interface PhaseInfo {
  id: Phase; name: string; focus: string; strength: string; running: string;
  extraPerWeek: number; runsPerWeek: number;
  /** Voreinstellung für den Wochenplaner (Planungsregel der App; Krafteinheiten nach Silva 2015). */
  budget: Budget;
  points: string[]; sources: string[];
}

export const PHASES: Record<Phase, PhaseInfo> = {
  prep: {
    id: 'prep', name: 'Vorbereitung', focus: 'Grundlagen und Kraft aufbauen, Schnelligkeit vorbereiten',
    strength: 'Oberkörper 2× mit Rumpf, 1× intensiv', running: 'Laufen steckt im Vereinstraining',
    extraPerWeek: 3, runsPerWeek: 0,
    // Mit Vereinstraining kleiner als in der Pause (Nick, 23.12.); intensive Reize nur an freien Tagen mit Abstand.
    // Nick (24.12. 22:27): immer 2× Oberkörper (mit Rumpf), 1× intensiv, Prehab; Recovery dazu.
    // Nick (24.12. 22:52): Vorbereitung genauso wie Saison (2× Oberkörper, 1× intensiv, Prehab, Recovery).
    budget: { speed: 1, legs: 0, upper: 2, zone2: 0, core: 0, prehab: 1 },
    points: [
      '2 Krafteinheiten pro Woche für Zuwächse (Silva 2015).',
      'Schnelligkeit S1 → S2 → S3 der Reihe nach, nicht am Tag vor einem Testspiel.',
      'Zu Beginn testen (Tests & Ziele), am Ende der Vorbereitung noch einmal.',
    ],
    sources: ['silva2015soccer', 'heuristic'],
  },
  season: {
    id: 'season', name: 'Saison', focus: 'Kraft und Schnelligkeit halten, frisch ins Spiel',
    strength: 'Oberkörper 2× mit Rumpf, 1× intensiv', running: 'Peloton locker am Tag nach dem Spiel',
    extraPerWeek: 2, runsPerWeek: 0,
    // Nicks Wochenrhythmus (23.12.): in der Saison keine intensiven Zusatzreize, Beine nur leicht.
    // Nick (24.12. 22:27): immer 2× Oberkörper (mit Rumpf), 1× intensiv (HIIT, Explosivkraft, Muay Thai), Prehab; Recovery dazu.
    budget: { speed: 1, legs: 0, upper: 2, zone2: 0, core: 0, prehab: 1 },
    points: [
      '1 Krafteinheit pro Woche reicht, um die Kraft zu halten (Silva 2015). Eine zweite ist möglich, wenn die Ampel passt.',
      'Beine und Sprints mindestens 48 Stunden vor dem Spiel (Planungsregel der App).',
      'Halbmarathon oder Marathon nur mit langem Lauf und einem lockeren Lauf, nie am Tag vor dem Spiel.',
    ],
    sources: ['silva2015soccer', 'heuristic'],
  },
  break: {
    id: 'break', name: 'Pause (Winter oder Sommer)', focus: 'Erholen, dann Grundlagenausdauer und Kraft',
    strength: 'Oberkörper 2× mit Rumpf, 1× intensiv', running: 'Peloton oder Lauf statt Vereinstraining (2× pro Woche)',
    extraPerWeek: 2, runsPerWeek: 2,
    // Nick (24.12. 22:52): wie Saison, dazu Peloton oder Läufe statt der Vereinstrainings.
    // 23:05: Volumen runter für Erholung, Grundfitness halten → höchstens 2 Ausdauereinheiten, Einheiten bis 30 Min.
    budget: { speed: 1, legs: 0, upper: 2, zone2: 2, core: 0, prehab: 1 },
    points: [
      'Erste Woche locker: Regeneration, Mobility, Blackroll.',
      'Sommerpause nach Saisonende (meist Ende Mai): gute Zeit für den Halbmarathon-Plan und Ausgleichssport wie Schwimmen.',
      'Dann gute Zeit für den Laufplan (3 Läufe pro Woche) und 2 Krafteinheiten.',
      'Gegen Ende der Pause testen, damit du für die Vorbereitung eine Ausgangslage hast.',
    ],
    sources: ['heuristic'],
  },
};

/**
 * Modus der Woche (Nick, 23.12.): Saison = kurze, leichte Reize rund ums Vereinstraining.
 * Ferien = intensive Reize (Kontrast, Sprint, Sprung), aber nur mit Abstand zu Spiel und Vereinstraining.
 * Pause und Vorbereitung gelten als Ferien-Modus; in der Saison per Schalter „Ferien / spielfreie Woche“.
 */
export type WeekMode = 'season' | 'holiday';
/** Wochenbudget, wenn der Schalter „Ferien / spielfreie Woche“ in der Saison an ist (Planungsregel der App). */
/** Nick (24.12.): wie Saison; ausfallende Vereinstrainings werden zu Peloton oder Lauf, Volumen reduziert (höchstens 2, je bis 30 Min). */
export const HOLIDAY_BUDGET: Budget = { speed: 1, legs: 0, upper: 2, zone2: 2, core: 0, prehab: 1 };
/** Ist der Ferien-Schalter heute an? until = letzter Tag (JJJJ-MM-TT). */
export const holidayOn = (until: string | undefined, todayKey: string) => !!until && todayKey <= until;
export function weekMode(phase: Phase, holiday: boolean): WeekMode {
  return phase === 'season' && !holiday ? 'season' : 'holiday';
}

/** Nicks Saisonrhythmus (seine Angabe vom 18.12.2026), Grundlage für Hinweise und Tests. */
export const SEASON_RHYTHM = [
  'Winterpause ab Mitte Dezember, Vereinstraining wieder ab Anfang Januar.',
  'Januar: Vorbereitung auf die Rückserie.',
  'Saisonende meist Ende Mai, danach Sommerpause.',
  'Nach der Sommerpause etwa 1 Monat Vorbereitung.',
];

/**
 * Erkennung aus dem Kalender (Planungsregel):
 * - Kein Spiel und kein Vereinstraining in den nächsten 10 Tagen → Pause.
 * - Bis 5 Wochen nach einer Pause von mindestens 14 Tagen → Vorbereitung.
 * - Sonst Saison. Eine Vorbereitung ohne vorherige Pause im Kalender lässt sich von Hand wählen.
 */
export function detectPhase(events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>): { phase: Phase; reason: string } {
  const until = new Date(now); until.setDate(now.getDate() + 10);
  const team = events.filter((e) => !e.cancelled && ['match', 'club_training'].includes(effectiveType(e, overrides)));
  const next = team.filter((e) => new Date(e.start) >= now && new Date(e.start) <= until);
  if (team.length === 0) return { phase: 'season', reason: 'Keine Termine im Kalender, deshalb Standard: Saison.' };
  if (next.length === 0) return { phase: 'break', reason: 'In den nächsten 10 Tagen steht kein Spiel und kein Vereinstraining im Kalender.' };
  // Nach einer Pause von mindestens 14 Tagen: die ersten 5 Wochen gelten als Vorbereitung.
  const past = team.filter((e) => new Date(e.start) <= now).map((e) => new Date(e.start).getTime()).sort((a, b) => a - b);
  for (let i = past.length - 1; i > 0; i--) {
    if ((now.getTime() - past[i]) / 864e5 > 35) break;
    if ((past[i] - past[i - 1]) / 864e5 >= 14) return { phase: 'prep', reason: `Erste Wochen nach der Pause (Wiedereinstieg am ${new Date(past[i]).toLocaleDateString('de-DE')}). Nach 5 Wochen stellt die App automatisch auf Saison.` };
  }
  return { phase: 'season', reason: `${next.length} Vereinstermine in den nächsten 10 Tagen.` };
}

export function resolvePhase(setting: PhaseSetting | undefined, events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>, vacation = false) {
  if (setting && setting !== 'auto') return { phase: setting, reason: 'Von dir gewählt.', auto: false };
  if (vacation) return { phase: 'break' as Phase, reason: 'Urlaubsmodus aktiv.', auto: true };
  return { ...detectPhase(events, now, overrides), auto: true };
}

/** Woche der Vorbereitung (1 = erste Woche nach mindestens 14 Tagen ohne Vereinstermin), sonst undefined. */
export function prepWeek(events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>): number | undefined {
  const team = events.filter((e) => !e.cancelled && ['match', 'club_training'].includes(effectiveType(e, overrides)));
  const past = team.filter((e) => new Date(e.start) <= now).map((e) => new Date(e.start).getTime()).sort((a, b) => a - b);
  for (let i = past.length - 1; i > 0; i--) {
    if ((now.getTime() - past[i]) / 864e5 > 42) break;
    if ((past[i] - past[i - 1]) / 864e5 >= 14) return Math.floor((now.getTime() - past[i]) / (7 * 864e5)) + 1;
  }
  return undefined;
}
/** Stufe der Vorbereitung: Woche 1–2 früh, 3–4 Mitte, ab 5 spät. */
export const prepStage = (week = 1): 'EARLY' | 'MID' | 'LATE' => (week <= 2 ? 'EARLY' : week <= 4 ? 'MID' : 'LATE');
