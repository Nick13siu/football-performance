import type { CalendarEvent } from '../db/types';

export interface Reminder { title: string; body: string; url: string; tag: string }
/** Zeitplan für Anstöße (content/pushPlan.json, im Repo, weil der Server keine Gerätedaten kennt). */
export interface PushPlan { quiet?: { from: string; to: string }[]; nudgeHourWeekday?: number; nudgeHourWeekend?: number; testDates?: string[]; weeklyReview?: { weekday: number; hour: number } }
const NUDGE_TEXT = [
  'Heute ist ein guter Tag für deine Zusatzeinheit. Schon 12 Minuten zählen.',
  'Keine Lust? Starte nur das Aufwärmen, meistens machst du dann weiter.',
  'Die Rückserie wird in diesen Wochen gewonnen. Eine kurze Einheit heute?',
  'Eine Einheit heute, und dein Wochenziel ist näher.',
  'Kurz und sauber ist besser als gar nicht. Wähl im Cockpit dein Zeitfenster.',
];
/** Schultage: Zusatzeinheiten und Anstöße erst ab dieser Stunde (Nick, 23.12.: morgens vor der Schule kein Training). */
export const SCHOOL_END_HOUR = 14;
const addDays = (key: string, n: number) => { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Stunde und Datum in Berlin (Sommer-/Winterzeit über Intl). */
export function berlin(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
  const key = `${parts.year}-${parts.month}-${parts.day}`;
  return { hour: Number(parts.hour) % 24, day: Number(parts.day), key, weekday: new Date(`${key}T12:00:00Z`).getUTCDay() };
}

/**
 * Welche Erinnerungen in diesem stündlichen Lauf fällig sind (Planungsregel der App):
 * 8 Uhr Check-in, 9 Uhr Spieltag, Termin-Ende in der letzten Stunde → Belastung eintragen, am 1. um 19 Uhr Backup.
 * Mit PushPlan: Anstoß an freien Tagen, Testtage, Wochenrückblick (nicht in Ruhezeiten).
 */
export function dueReminders(events: CalendarEvent[], now: Date, plan: PushPlan = {}): Reminder[] {
  const b = berlin(now);
  const out: Reminder[] = [];
  const active = events.filter((e) => !e.cancelled);
  const matchToday = active.find((e) => e.type === 'match' && berlin(new Date(e.start)).key === b.key);
  if (b.hour === 8) out.push({ title: 'Check-in', body: '30 Sekunden: Schlaf, Müdigkeit, Beschwerden. Dann passt die Empfehlung für heute.', url: './#/health', tag: 'checkin' });
  if (b.hour === 9 && matchToday) out.push({ title: 'Spieltag', body: `${matchToday.title}: Ablauf, Trinken und Snack ansehen.`, url: './#/matchday', tag: 'matchday' });
  const ended = active.filter((e) => (e.type === 'match' || e.type === 'club_training') && now.getTime() - new Date(e.end).getTime() >= 0 && now.getTime() - new Date(e.end).getTime() < 60 * 60000);
  for (const e of ended) out.push({ title: e.type === 'match' ? 'Wie lief das Spiel?' : 'Wie hart war das Training?', body: 'Minuten und Anstrengung eintragen, dauert 10 Sekunden.', url: './#/', tag: `load-${e.externalUid ?? e.start}` });
  if (b.day === 1 && b.hour === 19) out.push({ title: 'Backup', body: 'Einmal im Monat sichern: Einstellungen → Backup exportieren.', url: './#/settings', tag: 'backup' });
  const quiet = (plan.quiet ?? []).some((q) => q.from <= b.key && b.key <= q.to);
  if (!quiet) {
    // Anstoß für eine Zusatzeinheit an freien Tagen: kein Vereinstermin heute, kein Spiel gestern, heute oder morgen.
    const teamOn = (key: string, types: string[]) => active.some((e) => types.includes(e.type) && berlin(new Date(e.start)).key === key);
    const free = !teamOn(b.key, ['match', 'club_training']) && !teamOn(addDays(b.key, 1), ['match']) && !teamOn(addDays(b.key, -1), ['match']);
    // Mo–Fr kein Training vor der Schule (Nick, 23.12.): Anstoß an Schultagen frühestens um 14 Uhr.
    const hour = b.weekday === 0 || b.weekday === 6 ? plan.nudgeHourWeekend : plan.nudgeHourWeekday === undefined ? undefined : Math.max(SCHOOL_END_HOUR, plan.nudgeHourWeekday);
    if (free && hour !== undefined && b.hour === hour) out.push({ title: 'Zusatzeinheit?', body: NUDGE_TEXT[b.day % NUDGE_TEXT.length], url: './#/', tag: 'nudge' });
    if ((plan.testDates ?? []).includes(b.key) && b.hour === 17) out.push({ title: 'Testtag', body: 'Heute die Tests machen und eintragen: Sprint, Sprung, Klimmzüge. Dann siehst du deinen Fortschritt.', url: './#/progress', tag: 'tests' });
    if (plan.weeklyReview && b.weekday === plan.weeklyReview.weekday && b.hour === plan.weeklyReview.hour) out.push({ title: 'Wochenrückblick', body: 'Offene Einträge prüfen (Cockpit) und die neue Woche ansehen.', url: './#/training/week', tag: 'week' });
  }
  return out;
}
