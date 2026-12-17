import type { CalendarEvent } from '../db/types';

export interface Reminder { title: string; body: string; url: string; tag: string }

/** Stunde und Datum in Berlin (Sommer-/Winterzeit über Intl). */
export function berlin(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
  return { hour: Number(parts.hour) % 24, day: Number(parts.day), key: `${parts.year}-${parts.month}-${parts.day}` };
}

/**
 * Welche Erinnerungen in diesem stündlichen Lauf fällig sind (Planungsregel der App):
 * 8 Uhr Check-in, 9 Uhr Spieltag, Termin-Ende in der letzten Stunde → Belastung eintragen, am 1. um 19 Uhr Backup.
 */
export function dueReminders(events: CalendarEvent[], now: Date): Reminder[] {
  const b = berlin(now);
  const out: Reminder[] = [];
  const active = events.filter((e) => !e.cancelled);
  const matchToday = active.find((e) => e.type === 'match' && berlin(new Date(e.start)).key === b.key);
  if (b.hour === 8) out.push({ title: 'Check-in', body: '30 Sekunden: Schlaf, Müdigkeit, Beschwerden. Dann passt die Empfehlung für heute.', url: './#/health', tag: 'checkin' });
  if (b.hour === 9 && matchToday) out.push({ title: 'Spieltag', body: `${matchToday.title}: Ablauf, Trinken und Snack ansehen.`, url: './#/matchday', tag: 'matchday' });
  const ended = active.filter((e) => (e.type === 'match' || e.type === 'club_training') && now.getTime() - new Date(e.end).getTime() >= 0 && now.getTime() - new Date(e.end).getTime() < 60 * 60000);
  for (const e of ended) out.push({ title: e.type === 'match' ? 'Wie lief das Spiel?' : 'Wie hart war das Training?', body: 'Minuten und Anstrengung eintragen, dauert 10 Sekunden.', url: './#/', tag: `load-${e.externalUid ?? e.start}` });
  if (b.day === 1 && b.hour === 19) out.push({ title: 'Backup', body: 'Einmal im Monat sichern: Einstellungen → Backup exportieren.', url: './#/settings', tag: 'backup' });
  return out;
}
