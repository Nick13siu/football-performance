/**
 * Lauf-Dateien aus Garmin Connect & Co. einlesen (TCX oder GPX), ohne Bibliothek:
 * Startzeit, Dauer, Distanz und Durchschnittspuls. Rechnet nur, was in der Datei steht.
 */
export interface ActivitySummary { start: string; minutes: number; km?: number; avgHr?: number; maxHr?: number; sport?: string }

const nums = (xml: string, re: RegExp) => [...xml.matchAll(re)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n));
const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;
function haversine(a: [number, number], b: [number, number]) {
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : undefined);

export function parseActivityFile(text: string): ActivitySummary {
  if (/<TrainingCenterDatabase/i.test(text)) {
    const start = text.match(/<Lap[^>]*StartTime="([^"]+)"/)?.[1] ?? text.match(/<Id>([^<]+)<\/Id>/)?.[1];
    if (!start) throw new Error('Keine Startzeit in der TCX-Datei.');
    const secs = nums(text, /<TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds>/g).reduce((s, x) => s + x, 0);
    const laps = [...text.matchAll(/<Lap[\s\S]*?<\/Lap>/g)].map((m) => m[0]);
    const meters = laps.map((l) => Number(l.match(/<DistanceMeters>([\d.]+)<\/DistanceMeters>/)?.[1] ?? 0)).reduce((s, x) => s + x, 0);
    // Durchschnittspuls: aus den einzelnen Messpunkten, sonst gewichtet aus den Runden
    const hr = nums(text, /<HeartRateBpm>\s*<Value>(\d+)<\/Value>/g);
    const lapHr = laps.map((l) => [Number(l.match(/<AverageHeartRateBpm>\s*<Value>(\d+)/)?.[1]), Number(l.match(/<TotalTimeSeconds>([\d.]+)/)?.[1])]).filter(([h, t]) => h && t);
    const avgHr = hr.length ? avg(hr) : lapHr.length ? Math.round(lapHr.reduce((s, [h, t]) => s + h * t, 0) / lapHr.reduce((s, [, t]) => s + t, 0)) : undefined;
    const maxHr = Math.max(0, ...hr, ...nums(text, /<MaximumHeartRateBpm>\s*<Value>(\d+)/g)) || undefined;
    return { start: new Date(start).toISOString(), minutes: Math.round(secs / 60), km: meters ? Math.round(meters / 10) / 100 : undefined, avgHr, maxHr, sport: text.match(/<Activity Sport="([^"]+)"/)?.[1] };
  }
  if (/<gpx/i.test(text)) {
    const pts = [...text.matchAll(/<trkpt[^>]*lat="([-\d.]+)"[^>]*lon="([-\d.]+)"[^>]*>([\s\S]*?)<\/trkpt>/g)].map((m) => ({
      ll: [Number(m[1]), Number(m[2])] as [number, number],
      t: m[3].match(/<time>([^<]+)<\/time>/)?.[1],
      hr: Number(m[3].match(/<(?:\w+:)?hr>(\d+)<\/(?:\w+:)?hr>/)?.[1]) || undefined,
    }));
    const timed = pts.filter((p) => p.t);
    if (timed.length < 2) throw new Error('Zu wenige Messpunkte mit Zeit in der GPX-Datei.');
    let m = 0;
    for (let i = 1; i < pts.length; i++) m += haversine(pts[i - 1].ll, pts[i].ll);
    const secs = (new Date(timed[timed.length - 1].t!).getTime() - new Date(timed[0].t!).getTime()) / 1000;
    const hr = pts.map((p) => p.hr).filter((h): h is number => !!h);
    return { start: new Date(timed[0].t!).toISOString(), minutes: Math.round(secs / 60), km: Math.round(m / 10) / 100, avgHr: avg(hr), maxHr: hr.length ? Math.max(...hr) : undefined, sport: text.match(/<type>([^<]+)<\/type>/)?.[1] };
  }
  throw new Error('Unbekanntes Format. Bitte TCX oder GPX aus Garmin Connect exportieren.');
}
