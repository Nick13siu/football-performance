/**
 * Garmin Connect Personal API (offiziell, seit Okt. 2026): Rohantworten auf das Nötigste kürzen.
 * Die genauen Feldnamen der Antworten sind nicht öffentlich dokumentiert (nur Swagger hinter JavaScript),
 * deshalb sucht die Funktion tolerant nach bekannten Schlüsselnamen. Fehlt etwas, bleibt das Feld leer.
 */
export interface GarminDay { date: string; sleepH?: number; restingHr?: number; hrv?: number }
export interface GarminActivity { id: string; name: string; type: string; start: string; minutes: number; km?: number; avgHr?: number; maxHr?: number }
export interface GarminData { v: 1; createdAt: string; days: GarminDay[]; activities: GarminActivity[]; notes: string[] }

type J = unknown;
const isObj = (x: J): x is Record<string, J> => !!x && typeof x === 'object' && !Array.isArray(x);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Alle Objekte im Baum, die ein Kalenderdatum tragen. */
function datedObjects(root: J): { date: string; obj: Record<string, J> }[] {
  const out: { date: string; obj: Record<string, J> }[] = [];
  const walk = (x: J, depth: number) => {
    if (depth > 6) return;
    if (Array.isArray(x)) { x.forEach((y) => walk(y, depth + 1)); return; }
    if (!isObj(x)) return;
    const d = ['calendarDate', 'date', 'summaryDate'].map((k) => x[k]).find((v) => typeof v === 'string' && DATE.test(v.slice(0, 10))) as string | undefined;
    if (d) out.push({ date: d.slice(0, 10), obj: x });
    else Object.values(x).forEach((y) => walk(y, depth + 1));
  };
  walk(root, 0);
  return out;
}

/** Erste Zahl im Objektbaum, deren Pfad zum Muster passt (z. B. "restingHeartRate" oder "heartRate.restingValue"). */
export function findNumber(x: J, re: RegExp, path = '', depth = 0): number | undefined {
  if (depth > 5 || !isObj(x)) return undefined;
  for (const [k, v] of Object.entries(x)) {
    const p = path ? `${path}.${k}` : k;
    if (typeof v === 'number' && Number.isFinite(v) && re.test(p)) return v;
  }
  for (const [k, v] of Object.entries(x)) {
    if (isObj(v)) { const r = findNumber(v, re, path ? `${path}.${k}` : k, depth + 1); if (r !== undefined) return r; }
  }
  return undefined;
}

const SLEEP = /(^|\.)(sleepTimeSeconds|totalSleepSeconds|sleepDurationSeconds|totalSleepTimeSeconds)$/i;
const RHR = /(^|\.)(restingHeartRate|restingHeartRateValue|restingHr)$|heartRate\.resting(Value)?$/i;
const HRV = /(^|\.)(lastNightAvg|lastNightAverage|nightlyAvg|overnightAvg)$/i;

export function summarizeGarmin(raw: { sleep?: J; summaries?: J; hrv?: J; activities?: J }, now = new Date()): GarminData {
  const days = new Map<string, GarminDay>();
  const day = (d: string) => { if (!days.has(d)) days.set(d, { date: d }); return days.get(d)!; };
  const notes: string[] = [];
  for (const { date, obj } of datedObjects(raw.sleep)) {
    const s = findNumber(obj, SLEEP);
    if (s && s > 3600 && s < 16 * 3600) day(date).sleepH = Math.round((s / 3600) * 2) / 2;
  }
  for (const src of [raw.summaries, raw.sleep]) for (const { date, obj } of datedObjects(src)) {
    const r = findNumber(obj, RHR);
    if (r && r >= 30 && r <= 120 && day(date).restingHr == null) day(date).restingHr = Math.round(r);
  }
  for (const { date, obj } of datedObjects(raw.hrv)) {
    const h = findNumber(obj, HRV);
    if (h && h > 5 && h < 300) day(date).hrv = Math.round(h);
  }
  const list = Array.isArray(raw.activities) ? raw.activities : isObj(raw.activities) ? (Object.values(raw.activities).find(Array.isArray) as J[] | undefined) ?? [] : [];
  const activities: GarminActivity[] = [];
  for (const a of list) {
    if (!isObj(a)) continue;
    const id = a.activityId ?? a.id;
    const start = (a.startTimeLocal ?? a.startTimeGMT ?? a.startTime) as string | undefined;
    const secs = Number(a.duration ?? a.elapsedDuration ?? a.movingDuration ?? 0);
    if (id == null || typeof start !== 'string' || !secs) continue;
    const t = a.activityType;
    const type = (isObj(t) ? t.typeKey : typeof t === 'string' ? t : undefined) as string | undefined;
    const m = Number(a.distance ?? 0);
    activities.push({
      id: String(id), name: String(a.activityName ?? type ?? 'Aktivität'), type: type ?? 'other',
      // startTimeLocal kommt ohne Zeitzone ("2026-12-18 17:00:00"): als lokale Zeit behandeln.
      start: start.replace(' ', 'T').replace(/\.\d+$/, '').slice(0, 19), minutes: Math.round(secs / 60),
      km: m > 50 ? Math.round(m / 10) / 100 : undefined,
      avgHr: Number(a.averageHR ?? a.avgHr) || undefined, maxHr: Number(a.maxHR ?? a.maxHr) || undefined,
    });
  }
  if (!days.size) notes.push('Keine Tageswerte erkannt.');
  if (!activities.length) notes.push('Keine Aktivitäten erkannt.');
  return { v: 1, createdAt: now.toISOString(), days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), activities: activities.sort((a, b) => b.start.localeCompare(a.start)), notes };
}

/** Garmin-Aktivitätstyp → passende Art in der App. */
export function appKindOf(type: string): { kind: 'run' | 'ride' | 'football' | 'other'; label: string } {
  const t = type.toLowerCase();
  if (/run/.test(t)) return { kind: 'run', label: 'Lauf' };
  if (/cycl|bik|spin/.test(t)) return { kind: 'ride', label: 'Radfahren' };
  if (/soccer|football/.test(t)) return { kind: 'football', label: 'Fußball' };
  return { kind: 'other', label: type.replace(/_/g, ' ') };
}
