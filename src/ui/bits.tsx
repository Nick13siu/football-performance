import { Link } from 'react-router-dom';
import type { Evidence } from '../db/types';
import type { Evaluation, Verdict } from '../engine/rules';

export const METHOD_LABEL: Record<string, string> = { h: 'Hypertrophie', i: 'Intramuskuläre Koordination', e: 'Explosiv/Schnellkraft', p: 'Prävention', c: 'Core', r: 'Regeneration', m: 'Mobility' };
export const LOAD_LABEL: Record<string, string> = { none: 'keine', low: 'gering', medium: 'mittel', high: 'hoch' };

export function EvidenceBadge({ e }: { e: Evidence }) {
  const cls = e === 'gut' ? 'ok' : e === 'moderat' ? '' : 'warn';
  return <span className={`pill ${cls}`} title="Evidenzgrad der Empfehlung">Evidenz: {e}</span>;
}

const V_TEXT: Record<Verdict, string> = { ok: 'Passt heute', caution: 'Mit Vorsicht', avoid: 'Heute ungünstig' };
export function VerdictPill({ v, text }: { v: Verdict; text?: string }) {
  return <span className={`pill ${v === 'ok' ? 'ok' : v === 'caution' ? 'warn' : 'danger'}`}>{text ?? V_TEXT[v]}</span>;
}

export function VerdictBox({ ev }: { ev: Evaluation }) {
  return (
    <div className={`notice ${ev.verdict === 'avoid' ? 'error' : ''}`} style={{ marginBottom: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><strong className="small">Warum?</strong><VerdictPill v={ev.verdict} /></div>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{ev.reasons.map((r, i) => <li key={i} className="small">{r.text}</li>)}</ul>
      {ev.reasons.some((r) => r.sources.includes('heuristic')) && <p className="small muted" style={{ marginBottom: 0 }}>Zeitfenster sind Planungsregeln mit begrenzter Evidenz. <Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link></p>}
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
