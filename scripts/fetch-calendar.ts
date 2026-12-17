// Läuft in GitHub Actions: holt den SpielerPlus-Kalender und legt ihn verschlüsselt ab.
// Benötigte Repository-Secrets: SPIELERPLUS_ICS_URL, CALENDAR_PASSPHRASE.
import { writeFileSync } from 'node:fs';
import { encryptCalendar } from '../src/crypto/calendarCrypto';

const url = process.env.SPIELERPLUS_ICS_URL?.trim();
const pass = process.env.CALENDAR_PASSPHRASE;
if (!url || !pass) {
  console.log('Secrets fehlen, Kalender wird übersprungen.');
  process.exit(0);
}
const res = await fetch(url.replace(/^webcal:\/\//i, 'https://'), { headers: { Accept: 'text/calendar' } });
if (!res.ok) { console.error(`SpielerPlus antwortet mit HTTP ${res.status}`); process.exit(1); }
const text = await res.text();
if (!text.includes('BEGIN:VCALENDAR')) { console.error('Antwort ist keine ICS-Datei.'); process.exit(1); }
const count = (text.match(/BEGIN:VEVENT/g) || []).length;
writeFileSync('public/calendar.enc.json', JSON.stringify(await encryptCalendar(text, pass)));
console.log(`Kalender verschlüsselt: ${count} Termine.`);
