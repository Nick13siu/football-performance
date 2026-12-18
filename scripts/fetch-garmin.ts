// Läuft in GitHub Actions: holt deine Daten über die offizielle Garmin Connect Personal API
// und legt sie verschlüsselt (gleiches Passwort wie der Kalender) neben der App ab.
// Secrets: GARMIN_PERSONAL_API_KEY (selbst erstellt unter connect.garmin.com → Einstellungen → Personal API), CALENDAR_PASSPHRASE.
// Ins Log kommen nur Statuscodes und Anzahlen, nie Werte (das Repo ist öffentlich).
import { writeFileSync } from 'node:fs';
import { encryptCalendar } from '../src/crypto/calendarCrypto';
import { summarizeGarmin } from '../src/garmin/extract';

const BASE = (process.env.GARMIN_PERSONAL_API_BASE_URL ?? 'https://personal.connectapi.garmin.com').replace(/\/$/, '');
const key = process.env.GARMIN_PERSONAL_API_KEY?.trim();
const pass = process.env.CALENDAR_PASSPHRASE;
if (!key || !pass) { console.log('Garmin: Secret fehlt, wird übersprungen.'); process.exit(0); }

const tok = await fetch(`${BASE}/personalapitoken-service/personal-api/personal-api-key/token`, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${key}` } });
if (!tok.ok) { console.error(`Garmin: Schlüssel abgelehnt (HTTP ${tok.status}). Abgelaufen oder falsch kopiert?`); process.exit(1); }
const token = (await tok.text()).trim();

const iso = (d: Date) => d.toISOString().slice(0, 10);
const end = new Date(); const start = new Date(); start.setDate(end.getDate() - 21);
async function get(path: string, params: Record<string, string | number> = {}) {
  const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const r = await fetch(`${BASE}${path}${q ? `?${q}` : ''}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  const name = path.split('/').slice(1, 2)[0];
  if (!r.ok) { console.log(`Garmin ${name}: HTTP ${r.status}`); return undefined; }
  const text = await r.text();
  let json: unknown; try { json = text ? JSON.parse(text) : undefined; } catch { console.log(`Garmin ${name}: keine JSON-Antwort`); return undefined; }
  const shape = Array.isArray(json) ? `Liste mit ${json.length} Einträgen` : json && typeof json === 'object' ? `Felder: ${Object.keys(json).slice(0, 12).join(', ')}` : 'leer';
  console.log(`Garmin ${name}: OK, ${shape}`);
  return json;
}
const range = { startDate: iso(start), endDate: iso(end) };
const [sleep, summaries, hrv, activities] = await Promise.all([
  get('/sleep-service/sleep/dailySleepSummariesByDate', range),
  get('/usersummary-service/v2/dailysummaries', range),
  get(`/hrv-service/hrv/daily/${range.startDate}/${range.endDate}`),
  get('/activitylist-service/activities/search/activities', { start: 0, limit: 40, startDate: range.startDate, endDate: range.endDate }),
]);
const data = summarizeGarmin({ sleep, summaries, hrv, activities });
writeFileSync('public/garmin.enc.json', JSON.stringify(await encryptCalendar(JSON.stringify(data), pass)));
const n = (k: 'sleepH' | 'restingHr' | 'hrv') => data.days.filter((d) => d[k] != null).length;
console.log(`Garmin verschlüsselt: ${data.activities.length} Aktivitäten, Schlaf an ${n('sleepH')}, Ruhepuls an ${n('restingHr')}, HRV an ${n('hrv')} Tagen.`);
