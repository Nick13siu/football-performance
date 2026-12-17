import ICAL from 'ical.js';
import type { CalendarEvent, EventSource, EventType } from '../db/types';

const MATCH_WORDS = /(spiel|punktspiel|freundschaftsspiel|testspiel|pokal|turnier|match|liga)/i;
const TRAINING_WORDS = /(training|einheit|athletik)/i;

/**
 * Ordnet einen Termin anhand des Titels einer Terminart zu.
 * Das SpielerPlus-ICS-Format ist nicht offiziell dokumentiert: Die Regeln sind Heuristiken
 * und können pro Termin manuell korrigiert werden (EventOverride.typeOverride).
 */
export function classify(summary: string, description = ''): EventType {
  const text = `${summary} ${description}`;
  if (TRAINING_WORDS.test(summary)) return 'club_training';
  if (MATCH_WORDS.test(text)) return 'match';
  // "Team A - Team B" oder "Team A vs Team B" deutet auf eine Spielpaarung hin
  if (/\s(-|–|vs\.?|:)\s/i.test(summary)) return 'match';
  return 'other';
}

export function parseOpponent(summary: string, ownTeamHint?: string): { opponent?: string; homeAway?: 'home' | 'away' } {
  const m = summary.match(/^(.+?)\s(?:-|–|vs\.?|:)\s(.+)$/i);
  if (!m) return {};
  const [home, away] = [m[1].trim(), m[2].trim()];
  if (ownTeamHint) {
    const hint = ownTeamHint.toLowerCase();
    if (home.toLowerCase().includes(hint)) return { opponent: away, homeAway: 'home' };
    if (away.toLowerCase().includes(hint)) return { opponent: home, homeAway: 'away' };
  }
  return {};
}

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export function parseIcs(text: string, source: EventSource, ownTeamHint?: string): CalendarEvent[] {
  const comp = new ICAL.Component(ICAL.parse(text));
  const out: CalendarEvent[] = [];
  for (const ve of comp.getAllSubcomponents('vevent')) {
    const ev = new ICAL.Event(ve);
    if (!ev.startDate) continue;
    const summary = (ev.summary || '').trim();
    const description = (ev.description || '').trim();
    const start = ev.startDate.toJSDate().toISOString();
    const end = (ev.endDate ?? ev.startDate).toJSDate().toISOString();
    const status = String(ve.getFirstPropertyValue('status') ?? '').toUpperCase();
    const location = ev.location || undefined;
    const base: CalendarEvent = {
      source,
      externalUid: ev.uid || `${summary}|${start}`,
      type: classify(summary, description),
      title: summary || 'Termin',
      start, end, location,
      description: description || undefined,
      cancelled: status === 'CANCELLED' || undefined,
      ...parseOpponent(summary, ownTeamHint),
    };
    base.contentHash = hash(JSON.stringify([summary, description, start, end, location, status]));
    out.push(base);
  }
  return out;
}

export function toHttps(url: string): string {
  return url.trim().replace(/^webcal:\/\//i, 'https://');
}
