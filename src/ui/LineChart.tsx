import { useState } from 'react';

export interface Point { date: string; value: number }

/**
 * Einfaches Liniendiagramm für eine Messreihe: 2px-Linie, Punkte ≥ 8px, dezentes Raster,
 * optionale Ziellinie (gestrichelt, beschriftet). Antippen eines Punktes zeigt Datum und Wert.
 */
export default function LineChart({ points, format, goal, height = 150, label }: { points: Point[]; format: (v: number) => string; goal?: number; height?: number; label: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const pts = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length === 0) return null;
  const W = 320, H = height, L = 44, R = 12, T = 12, B = 22;
  const vals = pts.map((p) => p.value).concat(goal != null ? [goal] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts[pts.length - 1].date).getTime();
  const x = (d: string) => (t1 === t0 ? L + (W - L - R) / 2 : L + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - L - R));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const dshort = (d: string) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const s = sel != null ? pts[sel] : null;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${label}: ${pts.map((p) => `${dshort(p.date)} ${format(p.value)}`).join(', ')}`} onClick={() => setSel(null)}>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--muted)">{format(v)}</text>
          </g>
        ))}
        {goal != null && (
          <g>
            <line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} stroke="var(--text)" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.7" />
            <text x={W - R} y={y(goal) - 5} textAnchor="end" fontSize="10" fill="var(--text)">Ziel {format(goal)}</text>
          </g>
        )}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <g key={i} onClick={(e) => { e.stopPropagation(); setSel(sel === i ? null : i); }} style={{ cursor: 'pointer' }}>
            <circle cx={x(p.date)} cy={y(p.value)} r="14" fill="transparent" />
            <circle cx={x(p.date)} cy={y(p.value)} r={sel === i ? 6 : 4.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="10" fill="var(--muted)">{dshort(pts[0].date)}</text>
        {pts.length > 1 && <text x={W - R} y={H - 6} textAnchor="end" fontSize="10" fill="var(--muted)">{dshort(pts[pts.length - 1].date)}</text>}
      </svg>
      <div className="small" style={{ minHeight: 18, color: s ? 'var(--text)' : 'var(--muted)' }}>{s ? `${dshort(s.date)}: ${format(s.value)}` : pts.length > 1 ? 'Punkt antippen für Datum und Wert' : 'Ab dem zweiten Eintrag siehst du eine Linie.'}</div>
    </div>
  );
}
