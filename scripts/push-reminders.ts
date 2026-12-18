// Läuft stündlich in GitHub Actions (Workflow "Erinnerungen") und schickt fällige Push-Mitteilungen.
// Secrets: PUSH_CONFIG (aus der App: Einstellungen → Erinnerungen), SPIELERPLUS_ICS_URL (für Termine).
// Es werden nur Termine gelesen; Gesundheitsdaten liegen nur auf dem Gerät.
import * as webpush from 'web-push';
import { parseIcs } from '../src/calendar/ics';
import { dueReminders } from '../src/engine/reminders';
import { applySkips, type ClubBreak } from '../src/engine/clubBreak';
import clubBreaks from '../content/clubBreaks.json';
import pushPlan from '../content/pushPlan.json';
import type { CalendarEvent } from '../src/db/types';

const raw = process.env.PUSH_CONFIG?.trim();
if (!raw) { console.log('PUSH_CONFIG fehlt, keine Erinnerungen.'); process.exit(0); }
const cfg = JSON.parse(raw) as { subscription: webpush.PushSubscription; vapidPublicKey: string; vapidPrivateKey: string };
webpush.setVapidDetails('https://nick13siu.github.io/football-performance/', cfg.vapidPublicKey, cfg.vapidPrivateKey);

let events: CalendarEvent[] = [];
const url = process.env.SPIELERPLUS_ICS_URL?.trim();
if (url) {
  const res = await fetch(url.replace(/^webcal:\/\//i, 'https://'), { headers: { Accept: 'text/calendar' } });
  if (res.ok) events = parseIcs(await res.text(), 'spielerplus');
  else console.log(`Kalender nicht erreichbar (HTTP ${res.status}), nur Termin-unabhängige Erinnerungen.`);
}
// Vereinspausen aus content/clubBreaks.json (die Einstellung in der App liegt nur auf dem Gerät).
const due = dueReminders(applySkips(events, clubBreaks as ClubBreak[]), new Date(), pushPlan);
for (const r of due) {
  try {
    await webpush.sendNotification(cfg.subscription, JSON.stringify(r), { TTL: 3600, urgency: 'normal' });
    console.log(`Gesendet: ${r.tag}`);
  } catch (e) {
    const err = e as { statusCode?: number; body?: string };
    console.error(`Fehler ${err.statusCode ?? ''}: ${err.body ?? String(e)}`);
    if (err.statusCode === 404 || err.statusCode === 410) { console.error('Abo abgelaufen: in der App Push neu aktivieren und PUSH_CONFIG ersetzen.'); process.exit(1); }
  }
}
if (!due.length) console.log('Nichts fällig.');
