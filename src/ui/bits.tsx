
import type { Evidence } from '../db/types';
import type { Evaluation, Verdict } from '../engine/rules';

export const METHOD_LABEL: Record<string, string> = { h: 'Hypertrophie', i: 'Intramuskuläre Koordination', e: 'Explosiv/Schnellkraft', p: 'Prävention', c: 'Core', r: 'Regeneration', m: 'Mobility' };
export const LOAD_LABEL: Record<string, string> = { none: 'keine', low: 'gering', medium: 'mittel', high: 'hoch' };
const LOAD_ORDER = ['none', 'low', 'medium', 'high'];
/** Dauer einer Planseite: „40 Min“ oder „4 Einheiten · je 20–40 Min“. */
export function planTimeLabel(p: { durationMin: number; versions?: boolean; sessions: { key?: string; durationMin?: number }[] }): string {
  if (p.versions) return `${[...new Set(p.sessions.filter((s) => Number(s.key)).map((s) => s.durationMin ?? p.durationMin))].sort((a, b) => a - b).join(' · ')} Min`;
  if (p.sessions.length < 2) return `${p.sessions[0]?.durationMin ?? p.durationMin} Min`;
  const m = p.sessions.map((s) => s.durationMin ?? p.durationMin);
  const lo = Math.min(...m), hi = Math.max(...m);
  return `${p.sessions.length} Einheiten · je ${lo === hi ? lo : `${lo}–${hi}`} Min`;
}
/** Beinlast über alle Einheiten: „keine“ oder „keine–hoch“. */
export function planLegLabel(p: { legLoad: string; sessions: { legLoad?: string }[] }): string {
  const l = p.sessions.map((s) => s.legLoad ?? p.legLoad).sort((a, b) => LOAD_ORDER.indexOf(a) - LOAD_ORDER.indexOf(b));
  const lo = l[0] ?? p.legLoad, hi = l[l.length - 1] ?? p.legLoad;
  return lo === hi ? LOAD_LABEL[lo] : `${LOAD_LABEL[lo]}–${LOAD_LABEL[hi]}`;
}

/** Evidenz-Badges ausgeblendet (Nick, 24.12.: „Evidenz gering“ überall weg). Quellen bleiben unter „Quellen“. */
export function EvidenceBadge(_: { e: Evidence }) {
  void _;
  return null;
}

const V_TEXT: Record<Verdict, string> = { ok: 'Passt heute', caution: 'Mit Vorsicht', avoid: 'Heute ungünstig' };
export function VerdictPill({ v, text }: { v: Verdict; text?: string }) {
  return <span className={`pill ${v === 'ok' ? 'ok' : v === 'caution' ? 'warn' : 'danger'}`}>{text ?? V_TEXT[v]}</span>;
}

export function VerdictBox({ ev }: { ev: Evaluation }) {
  // „Passt heute“ + Warum nicht mehr zeigen (Nick, 24.12.); Vorsicht/ungünstig bleibt sichtbar.
  if (ev.verdict === 'ok') return null;
  return (
    <div className={`notice ${ev.verdict === 'avoid' ? 'error' : ''}`} style={{ marginBottom: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><strong className="small">Warum?</strong><VerdictPill v={ev.verdict} /></div>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{ev.reasons.map((r, i) => <li key={i} className="small">{r.text}</li>)}</ul>
    </div>
  );
}

export function MediaPlaceholder({ name, region }: { name: string; region?: string }) {
  // Einheitlicher Platzhalter; echte Bilder/Videos über exercise.media ergänzbar.
  return (
    <div style={{ height: 160, borderRadius: 12, background: 'linear-gradient(135deg, var(--surface-2), var(--bg))', border: '1px solid var(--border)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
      <div style={{ textAlign: 'center' }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round"><circle cx="12" cy="4.5" r="2"/><path d="M5 9l7 2 7-2M12 11v4l-4 6M12 15l4 6"/></svg>
        <div className="small muted">{name}{region ? ` · ${region}` : ''}</div>
        <div className="small muted">Bild/Animation folgt</div>
      </div>
    </div>
  );
}
