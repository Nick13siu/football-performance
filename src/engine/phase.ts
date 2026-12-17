import type { CalendarEvent, EventType } from '../db/types';
import { effectiveType } from './dayContext';

/**
 * Trainingsphasen. Die Erkennung aus dem Kalender und die Wochenwerte sind Planungsregeln der App.
 * Gestützt: 1 Krafteinheit pro Woche hält in der Saison die Kraft, 2 pro Woche bringen in der Vorbereitung Zuwächse (Silva 2015).
 */
export type Phase = 'prep' | 'season' | 'break';
export type PhaseSetting = Phase | 'auto';

export interface PhaseInfo {
  id: Phase; name: string; focus: string; strength: string; running: string;
  extraPerWeek: number; runsPerWeek: number; points: string[]; sources: string[];
}

export const PHASES: Record<Phase, PhaseInfo> = {
  prep: {
    id: 'prep', name: 'Vorbereitung', focus: 'Grundlagen und Kraft aufbauen, Schnelligkeit vorbereiten',
    strength: '2 Krafteinheiten pro Woche', running: '1 Lauf pro Woche zusätzlich zum Vereinstraining',
    extraPerWeek: 3, runsPerWeek: 1,
    points: [
      '2 Krafteinheiten pro Woche für Zuwächse (Silva 2015).',
      'Schnelligkeit S1 → S2 → S3 der Reihe nach, nicht am Tag vor einem Testspiel.',
      'Zu Beginn testen (Tests & Ziele), am Ende der Vorbereitung noch einmal.',
    ],
    sources: ['silva2015soccer', 'heuristic'],
  },
  season: {
    id: 'season', name: 'Saison', focus: 'Kraft und Schnelligkeit halten, frisch ins Spiel',
    strength: '1–2 Krafteinheiten pro Woche', running: 'höchstens 1 lockerer Zusatzlauf',
    extraPerWeek: 2, runsPerWeek: 1,
    points: [
      '1 Krafteinheit pro Woche reicht, um die Kraft zu halten (Silva 2015). Eine zweite ist möglich, wenn die Ampel passt.',
      'Beine und Sprints mindestens 48 Stunden vor dem Spiel (Planungsregel der App).',
      'Halbmarathon oder Marathon nur mit langem Lauf und einem lockeren Lauf, nie am Tag vor dem Spiel.',
    ],
    sources: ['silva2015soccer', 'heuristic'],
  },
  break: {
    id: 'break', name: 'Pause (Winter oder Sommer)', focus: 'Erholen, dann Grundlagenausdauer und Kraft',
    strength: '2 Krafteinheiten pro Woche', running: '3 Läufe pro Woche, z. B. Halbmarathon- oder Marathon-Plan',
    extraPerWeek: 2, runsPerWeek: 3,
    points: [
      'Erste Woche locker: Regeneration, Mobility, Blackroll.',
      'Dann gute Zeit für den Laufplan (3 Läufe pro Woche) und 2 Krafteinheiten.',
      'Gegen Ende der Pause testen, damit du für die Vorbereitung eine Ausgangslage hast.',
    ],
    sources: ['heuristic'],
  },
};

/**
 * Erkennung aus dem Kalender (Planungsregel):
 * - Kein Spiel und kein Vereinstraining in den nächsten 10 Tagen → Pause.
 * - Sonst Saison. Die Vorbereitung lässt sich aus dem Kalender nicht sicher von der Saison trennen,
 *   weil auch dort Testspiele stattfinden; sie wird deshalb von Hand gewählt.
 */
export function detectPhase(events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>): { phase: Phase; reason: string } {
  const until = new Date(now); until.setDate(now.getDate() + 10);
  const team = events.filter((e) => !e.cancelled && ['match', 'club_training'].includes(effectiveType(e, overrides)));
  const next = team.filter((e) => new Date(e.start) >= now && new Date(e.start) <= until);
  if (team.length === 0) return { phase: 'season', reason: 'Keine Termine im Kalender, deshalb Standard: Saison.' };
  if (next.length === 0) return { phase: 'break', reason: 'In den nächsten 10 Tagen steht kein Spiel und kein Vereinstraining im Kalender.' };
  return { phase: 'season', reason: `${next.length} Vereinstermine in den nächsten 10 Tagen.` };
}

export function resolvePhase(setting: PhaseSetting | undefined, events: CalendarEvent[], now = new Date(), overrides?: Map<number, EventType>, vacation = false) {
  if (setting && setting !== 'auto') return { phase: setting, reason: 'Von dir gewählt.', auto: false };
  if (vacation) return { phase: 'break' as Phase, reason: 'Urlaubsmodus aktiv.', auto: true };
  return { ...detectPhase(events, now, overrides), auto: true };
}
