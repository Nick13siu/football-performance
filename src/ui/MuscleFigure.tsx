import ReadinessRing from './ReadinessRing';
import { useState, type CSSProperties, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { MUSCLE_BY_ID, RECOVERY_H, type Light, type MuscleId, type MuscleState } from '../engine/muscleLoad';
import { useMuscleStates } from './useMuscleLoad';

/** Form einer Muskelgruppe in der Figur (viewBox 200 × 420), links gezeichnet und gespiegelt. */
type Shape = { m: MuscleId; mirror?: boolean } & ({ e: [number, number, number, number, number?] } | { d: string } | { r: [number, number, number, number] });

const FRONT: Shape[] = [
  { m: 'front_delts', mirror: true, e: [61, 84, 13, 15, -20] },
  { m: 'chest', mirror: true, d: 'M99,74 C86,71 72,75 68,88 C66,100 72,110 84,112 C92,113 98,110 99,106 Z' },
  { m: 'biceps', mirror: true, e: [52, 120, 8.5, 19, 10] },
  { m: 'forearms', mirror: true, e: [44, 176, 7.5, 22, 8] },
  ...[114, 132, 150, 168].flatMap((y) => [{ m: 'abs' as MuscleId, r: [89, y, 10, 15] as [number, number, number, number] }, { m: 'abs' as MuscleId, r: [101, y, 10, 15] as [number, number, number, number] }]),
  { m: 'obliques', mirror: true, d: 'M86,114 C78,124 74,146 77,170 C79,180 83,186 87,186 Z' },
  { m: 'hip_flexors', mirror: true, d: 'M83,190 L98,203 L95,214 L79,198 Z' },
  { m: 'quads', mirror: true, d: 'M73,208 C66,240 70,276 80,298 C86,300 92,298 94,294 C96,264 96,232 92,214 Z' },
  { m: 'adductors', mirror: true, d: 'M95,212 C99,232 99,252 96,272 C93,256 93,236 94,214 Z' },
  { m: 'shins', mirror: true, e: [82, 346, 6.5, 34, 0] },
];
const BACK: Shape[] = [
  { m: 'traps', d: 'M100,56 L84,70 L73,80 L92,87 L100,128 L108,87 L127,80 L116,70 Z' },
  { m: 'rear_delts', mirror: true, e: [61, 85, 13, 14, -20] },
  { m: 'lats', mirror: true, d: 'M80,92 C70,104 67,126 76,148 L96,150 L97,132 L91,96 Z' },
  { m: 'triceps', mirror: true, e: [51, 121, 8.5, 19, 10] },
  { m: 'forearms', mirror: true, e: [44, 176, 7.5, 22, 8] },
  { m: 'lower_back', r: [87, 154, 26, 30] },
  { m: 'glutes', mirror: true, e: [86, 204, 15, 17, 0] },
  { m: 'hamstrings', mirror: true, d: 'M72,226 C70,252 74,280 82,298 L96,296 C98,272 98,246 96,226 Z' },
  { m: 'calves', mirror: true, e: [84, 336, 11, 26, 0] },
];

const FILL: Record<Light, string> = { green: 'var(--ok)', yellow: 'var(--warn)', red: 'var(--danger)' };
const WORD: Record<Light, string> = { green: 'Erholt', yellow: 'Bald frei', red: 'Erholt sich' };

/** Körper-Silhouette hinter den Muskeln. */
function Body() {
  const limb = (x1: number, y1: number, x2: number, y2: number, w: number) => <><line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w} /><line x1={200 - x1} y1={y1} x2={200 - x2} y2={y2} strokeWidth={w} /></>;
  return (
    <g className="mf-body">
      <ellipse cx={100} cy={32} rx={17} ry={21} />
      <rect x={91} y={46} width={18} height={18} rx={6} />
      <path d="M64,70 Q100,60 136,70 L142,110 Q132,150 124,186 L76,186 Q68,150 58,110 Z" />
      <path d="M76,182 L124,182 Q130,200 121,214 L100,222 L79,214 Q70,200 76,182 Z" />
      <g strokeLinecap="round" className="mf-limb">
        {limb(60, 80, 48, 148, 22)}{limb(48, 150, 41, 204, 17)}{limb(86, 206, 84, 298, 34)}{limb(84, 304, 84, 392, 22)}
      </g>
      <circle cx={38} cy={216} r={8} /><circle cx={162} cy={216} r={8} />
      <ellipse cx={82} cy={404} rx={12} ry={6} /><ellipse cx={118} cy={404} rx={12} ry={6} />
    </g>
  );
}

const flipPath = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${200 - Number(x)},${y}`);

/** Elemente einer Form; gespiegelte Seite mit umgerechneten Koordinaten (keine CSS-Transformation, damit Animation und Drehung sich nicht stören). */
function shapeEls(s: Shape, key: string, props: Record<string, unknown>): ReactElement[] {
  const one = (flip: boolean, k: string) => {
    if ('e' in s) { const [cx0, cy, rx, ry, rot0 = 0] = s.e; const cx = flip ? 200 - cx0 : cx0, rot = flip ? -rot0 : rot0; return <ellipse key={k} cx={cx} cy={cy} rx={rx} ry={ry} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} {...props} />; }
    if ('r' in s) { const [x, y, w, h] = s.r; return <rect key={k} x={flip ? 200 - x - w : x} y={y} width={w} height={h} rx={4} {...props} />; }
    return <path key={k} d={flip ? flipPath(s.d) : s.d} {...props} />;
  };
  return s.mirror ? [one(false, key + 'l'), one(true, key + 'r')] : [one(false, key)];
}

function Figure({ shapes, states, sel, onPick, label }: { shapes: Shape[]; states: Map<MuscleId, MuscleState>; sel: MuscleId | null; onPick: (m: MuscleId) => void; label: string }) {
  return (
    <figure className="mf-fig">
      <svg viewBox="0 0 200 420" role="group" aria-label={`Muskeln ${label}`}>
        <Body />
        {shapes.map((s, i) => {
          const st = states.get(s.m)!;
          return <g key={`${s.m}${i}`} className={`mf-g ${st.light}`} style={{ '--i': i } as CSSProperties}>{shapeEls(s, `${s.m}${i}`, { className: `mf-m${sel === s.m ? ' sel' : ''}`, fill: FILL[st.light] })}</g>;
        })}
        {/* größere Tippflächen */}
        {shapes.flatMap((s, i) => shapeEls(s, `hit${s.m}${i}`, { className: 'mf-hit', onClick: () => onPick(s.m), role: 'button', 'aria-label': MUSCLE_BY_ID.get(s.m)!.name }))}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

const hAgo = (at: string) => { const h = Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 36e5)); return h < 24 ? `vor ${h} h` : `vor ${Math.round(h / 24)} T`; };

/** „Ich“: Muskelgruppen vorne/hinten mit automatischer Ampel. Tippen zeigt Infos und „Trainieren“. */
export default function MuscleFigure() {
  const states = useMuscleStates();
  const [sel, setSel] = useState<MuscleId | null>(null);
  const [why, setWhy] = useState(false);
  if (!states) return null;
  const st = sel ? states.get(sel)! : undefined;
  const info = sel ? MUSCLE_BY_ID.get(sel)! : undefined;
  const count = (l: Light) => [...states.values()].filter((x) => x.light === l).length;
  return (
    <div className="card mf">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>Ich</h2>
          <span className="small muted mf-legend"><i className="mf-dot red" />{count('red')} <i className="mf-dot yellow" />{count('yellow')} <i className="mf-dot green" />{count('green')}</span>
        </div>
        <ReadinessRing muscles={states} />
      </div>
      <div className="mf-figs">
        <Figure shapes={FRONT} states={states} sel={sel} onPick={(m) => setSel(sel === m ? null : m)} label="Vorne" />
        <Figure shapes={BACK} states={states} sel={sel} onPick={(m) => setSel(sel === m ? null : m)} label="Hinten" />
      </div>
      {!st || !info ? <p className="small muted" style={{ margin: '4px 0 0', textAlign: 'center' }}>Muskel antippen</p> : (
        <div className="mf-info">
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <b>{info.name}</b>
            <span className={`pill ${st.light === 'green' ? 'ok' : st.light === 'yellow' ? 'warn' : 'danger'}`}>{WORD[st.light]}</span>
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            {st.last ? <>{st.last.source} · {hAgo(st.last.at)}{st.hoursLeft > 0 ? <> · <span className="nowrap">grün in ca. {st.hoursLeft} h</span></> : ''}</> : 'Keine Belastung in den letzten Tagen.'}
          </div>
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <Link className="btn primary" style={{ flex: 1 }} to={`/training/diy/${info.diy.kind}?slot=${info.diy.slot}`}>Trainieren</Link>
            <button className="btn" onClick={() => setWhy(!why)} aria-expanded={why}>Warum? {why ? '▴' : '▾'}</button>
          </div>
          {why && <p className="small muted" style={{ margin: '8px 0 0' }}>Planungsregel der App: sehr hohe Belastung {RECOVERY_H.high} h, mittel {RECOVERY_H.medium} h, leicht {RECOVERY_H.low} h. Erste Hälfte Rot, dann Gelb. Muskelkater, Müdigkeit oder wenig Schlaf im Check-in: +25 %.</p>}
        </div>
      )}
    </div>
  );
}
