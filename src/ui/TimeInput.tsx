import { useState } from 'react';

/**
 * Zeiteingabe ohne Doppelpunkt: getrennte Felder für Stunden, Minuten, Sekunden.
 * Auf dem iPhone hat die Zahlentastatur keinen Doppelpunkt, deshalb drei Zahlenfelder.
 * value/onChange arbeiten mit Text wie "54:07" oder "1:35:00" (wie parseTime erwartet).
 */
const split = (v: string) => {
  const p = v.split(':').map((x) => x.trim());
  if (p.length === 3) return { h: p[0], m: p[1], s: p[2] };
  if (p.length === 2) return { h: '', m: p[0], s: p[1] };
  return { h: '', m: v, s: '' };
};

export default function TimeInput({ value, onChange, hours = true, onBlur, label }: { value: string; onChange: (v: string) => void; hours?: boolean; onBlur?: (v: string) => void; label?: string }) {
  const [parts, setParts] = useState(() => split(value));
  const join = (p: { h: string; m: string; s: string }) => {
    if (!p.h && !p.m && !p.s) return '';
    const mm = String(Number(p.m) || 0), ss = String(Number(p.s) || 0).padStart(2, '0');
    return Number(p.h) > 0 ? `${Number(p.h)}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
  };
  const set = (k: 'h' | 'm' | 's', v: string) => {
    const p = { ...parts, [k]: v.replace(/\D/g, '').slice(0, 3) };
    setParts(p); onChange(join(p));
  };
  const field = (k: 'h' | 'm' | 's', ph: string, unit: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: 1 }}>
      <input inputMode="numeric" pattern="[0-9]*" aria-label={`${label ?? 'Zeit'} ${unit}`} value={parts[k]} placeholder={ph}
        onChange={(e) => set(k, e.target.value)} onBlur={() => onBlur?.(join(parts))} style={{ textAlign: 'center' }} />
      <span className="small muted">{unit}</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {hours && field('h', '0', 'h')}
      {field('m', '00', 'min')}
      {field('s', '00', 's')}
    </div>
  );
}
