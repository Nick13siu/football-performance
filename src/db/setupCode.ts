/** Verbindungscode für ein weiteres Gerät: GitHub-Token und Kalender-Passwort in einer Zeile zum Kopieren. */
const PREFIX = 'ELEVENX1.';
export interface Setup { token: string; pass: string }

export function makeSetupCode({ token, pass }: Setup): string {
  const bytes = new TextEncoder().encode(JSON.stringify([token, pass]));
  return PREFIX + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** null, wenn der Text kein (vollständiger) Verbindungscode ist. */
export function readSetupCode(text: string): Setup | null {
  const s = text.replace(/\s/g, '');
  if (!s.startsWith(PREFIX)) return null;
  try {
    const bytes = Uint8Array.from(atob(s.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const v = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    return Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string' && v[0] && v[1] ? { token: v[0], pass: v[1] } : null;
  } catch { return null; }
}
