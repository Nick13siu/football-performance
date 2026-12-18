/**
 * Spieltags-Packliste. Grundliste und Zusätze je Platz/Wetter sind App-Vorschläge (heuristic),
 * die persönlichen Dinge trägt Nick selbst ein (nur auf dem Gerät).
 */
export type PackWhen = 'always' | 'hot' | 'cold' | 'wet' | 'away';
export interface PackItem { id: string; label: string; when?: PackWhen; }
export const WHEN_LABEL: Record<PackWhen, string> = { always: 'immer', hot: 'bei Hitze', cold: 'bei Kälte', wet: 'bei Nässe', away: 'auswärts' };

export const BASE_ITEMS: PackItem[] = [
  { id: 'boots', label: 'Fußballschuhe passend zum Platz' },
  { id: 'shin', label: 'Schienbeinschoner' },
  { id: 'socks', label: 'Stutzen und Ersatzsocken' },
  { id: 'drink', label: 'Trinkflasche mit isotonischem Getränk' },
  { id: 'shake', label: 'Proteinshake für danach' },
  { id: 'snack', label: 'Snack für vor dem Spiel (z. B. 1 Banane)' },
  { id: 'clothes', label: 'Wechselkleidung und Handtuch' },
];

/** Persönliche Vorschläge (vom Agenten genannt), beim ersten Öffnen vorbelegt und frei änderbar. */
export const DEFAULT_PERSONAL: PackItem[] = [
  { id: 'p_sun', label: 'Sonnencreme (Australian Gold)', when: 'hot' },
  { id: 'p_wipes', label: 'Feuchttücher (Isana Sensitiv)', when: 'always' },
  { id: 'p_iso', label: 'Iso-Pulver', when: 'always' },
  { id: 'p_bottle2', label: '2. Trinkflasche', when: 'hot' },
  { id: 'p_hrm', label: 'Garmin HRM 600 (Brustgurt)', when: 'always' },
  { id: 'p_gel', label: 'Traumeel oder Kytta', when: 'always' },
  { id: 'p_sweets', label: 'Gummibärchen oder Datteln für die Halbzeit', when: 'always' },
  { id: 'p_tape', label: 'Tape', when: 'always' },
];

export interface PackContext { surface?: string; weather?: 'normal' | 'cold' | 'hot'; home?: boolean; }

export function packingList(ctx: PackContext, personal: PackItem[], bootLabel?: string): PackItem[] {
  const wet = ctx.surface === 'grass_wet' || ctx.surface === 'grass_deep';
  const extra: PackItem[] = [];
  if (wet) extra.push({ id: 'x_wet', label: 'Zweites Paar Socken und Plastiktüte für nasse Schuhe', when: 'wet' }, { id: 'x_studs', label: 'Stollenschlüssel (bei Schraubstollen)', when: 'wet' });
  if (ctx.weather === 'cold') extra.push({ id: 'x_cold', label: 'Langes Unterziehshirt, Handschuhe, warme Jacke für Bank und Halbzeit', when: 'cold' });
  if (ctx.weather === 'hot') extra.push({ id: 'x_hot', label: 'Cap und Kühltuch für die Bank', when: 'hot' });
  if (ctx.home === false) extra.push({ id: 'x_away', label: 'Duschzeug und Badelatschen', when: 'away' });
  const active = (w?: PackWhen) => !w || w === 'always' || (w === 'hot' && ctx.weather === 'hot') || (w === 'cold' && ctx.weather === 'cold') || (w === 'wet' && wet) || (w === 'away' && ctx.home === false);
  const base = BASE_ITEMS.map((i) => (i.id !== 'boots' ? i : ctx.surface === 'indoor' ? { ...i, label: 'Hallenschuhe (keine Stollen oder Nocken)' } : bootLabel ? { ...i, label: `Fußballschuhe: ${bootLabel}` } : i));
  return [...base, ...extra, ...personal.filter((p) => active(p.when))];
}

// ---- Ablauf als Kalenderdatei (.ics) ----------------------------------------------------------
const pad = (n: number) => String(n).padStart(2, '0');
const utc = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Zeilen über 75 Byte falten (RFC 5545, 3.1). */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

export interface IcsStep { key: string; at: Date; title: string; text: string; }
/** Jeder Schritt wird ein 5-Minuten-Termin mit Erinnerung zur Startzeit. */
export function timelineIcs(steps: IcsStep[], stamp = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ELEVENX//Spieltag//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const s of steps) {
    lines.push('BEGIN:VEVENT', `UID:elevenx-${s.key}-${utc(s.at)}@elevenx`, `DTSTAMP:${utc(stamp)}`, `DTSTART:${utc(s.at)}`, `DTEND:${utc(new Date(s.at.getTime() + 5 * 60000))}`,
      `SUMMARY:${esc('⚽ ' + s.title)}`, `DESCRIPTION:${esc(s.text)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(s.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
