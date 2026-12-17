import { useEffect, useMemo, useRef, useState } from 'react';
import { attachPoint, bounds, framesOf, solve, timeline, type Anim, type Prop, type V } from './engine';

const P = (v: V) => `${v[0].toFixed(1)},${(-v[1]).toFixed(1)}`;
const line = (pts: V[]) => `M${pts.map(P).join(' L')}`;

function PropShape({ p }: { p: Prop }) {
  const stroke = 'var(--anim-prop)';
  switch (p.t) {
    case 'bar':
      return <g><line x1={p.x - 2} y1={-p.y - 3} x2={p.x - 2} y2={-p.y - 22} stroke={stroke} strokeWidth={2} /><circle cx={p.x} cy={-p.y} r={3.2} fill={stroke} /></g>;
    case 'box':
      return <g><rect x={p.x} y={-(p.y + p.h)} width={p.w} height={p.h} rx={2} fill="var(--anim-box)" stroke={stroke} strokeWidth={1.2} />{p.label && <text x={p.x + p.w / 2} y={-(p.y + p.h / 2) + 3} fontSize={8} textAnchor="middle" fill={stroke}>{p.label}</text>}</g>;
    case 'table':
      return <g stroke={stroke} strokeWidth={2.5}><line x1={p.x} y1={-p.y} x2={p.x + p.w} y2={-p.y} /><line x1={p.x + 4} y1={-p.y} x2={p.x + 4} y2={0} /><line x1={p.x + p.w - 4} y1={-p.y} x2={p.x + p.w - 4} y2={0} /></g>;
    case 'net':
      return <g stroke={stroke} strokeWidth={2} fill="none"><path d={`M${p.x - 12},0 L${p.x},-55 L${p.x + 8},0`} /><path d={`M${p.x - 9},-12 L${p.x + 2},-50`} strokeDasharray="2 3" strokeWidth={1} /></g>;
    case 'cone':
      return <path d={`M${p.x - 6},0 L${p.x},-14 L${p.x + 6},0 Z`} fill="var(--warn)" opacity={0.85} />;
    case 'wall':
      return <rect x={p.x} y={-(p.h ?? 150)} width={6} height={p.h ?? 150} fill="var(--anim-box)" stroke={stroke} strokeWidth={1} />;
    case 'anchor':
      return <rect x={p.x - 6} y={-p.y - 6} width={12} height={12} rx={2} fill="var(--anim-box)" stroke={stroke} strokeWidth={1.2} />;
    case 'mat':
      return <rect x={p.x} y={-2} width={p.w} height={2} fill={stroke} opacity={0.5} />;
    case 'arrow':
      return <g stroke="var(--accent)" strokeWidth={1.5} fill="none" opacity={0.7}><path d={`M${P(p.from)} L${P(p.to)}`} markerEnd="url(#arrowhead)" /></g>;
    case 'roller':
      return <circle cx={p.x} cy={-p.r} r={p.r} fill={p.ball ? '#d9572b' : '#e8772e'} stroke="#7a3a12" strokeWidth={1} />;
    case 'mark':
      return <rect x={p.x - 1} y={-1.5} width={2.5} height={1.5} fill="var(--accent)" />;
    case 'bike':
      return (
        <g stroke={stroke} strokeWidth={3} fill="none" strokeLinecap="round">
          <path d="M-18,0 L58,0" strokeWidth={4} />
          <path d="M-5,0 L-5,-60 M-12,-92 L4,-92 M-5,-60 L-5,-90 M-5,-60 L38,-68 L44,-98 M38,-98 L50,-98 M20,-36 L-5,-60" />
          <circle cx={20} cy={-36} r={6} />
          <circle cx={45} cy={-50} r={14} strokeWidth={2} opacity={0.6} />
        </g>
      );
  }
}

function Dumbbell({ at }: { at: V }) {
  return <g fill="var(--anim-prop)"><rect x={at[0] - 9} y={-at[1] - 1.5} width={18} height={3} rx={1} /><rect x={at[0] - 11} y={-at[1] - 5} width={5} height={10} rx={1.5} /><rect x={at[0] + 6} y={-at[1] - 5} width={5} height={10} rx={1.5} /></g>;
}

export default function ExerciseAnim({ anim, height = 200, caption, still, atMs }: { anim: Anim; height?: number; caption?: string; still?: number; atMs?: number }) {
  const tl = useMemo(() => timeline(anim), [anim]);
  const box = useMemo(() => bounds(anim), [anim]);
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const raf = useRef(0);
  const start = useRef<number | null>(null);
  const offset = useRef(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (paused || reduce || still != null || atMs != null) return;
    start.current = null;
    const loop = (now: number) => {
      if (start.current == null) start.current = now - offset.current;
      const v = now - start.current;
      offset.current = v;
      setT(v);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [paused, reduce, tl, still]);

  const pose = still != null ? framesOf(anim)[still] : tl.at(reduce ? 0 : (atMs ?? t));
  const s = solve(pose, anim.front, anim.ik === 'authored');
  const ground = box.y <= 0;
  const limb = (a: V, b: V, c: V) => line([a, b, c]);
  return (
    <figure className="anim" onClick={() => setPaused((p) => !p)} role="img" aria-label={caption ?? 'Bewegungsanimation'}>
      <svg viewBox={`${box.x} ${-(box.y + box.h)} ${box.w} ${box.h}`} style={{ height, width: '100%' }} preserveAspectRatio="xMidYMid meet">
        <defs><marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="var(--accent)" /></marker></defs>
        {ground && <line x1={box.x} y1={0} x2={box.x + box.w} y2={0} stroke="var(--anim-ground)" strokeWidth={1.5} />}
        {(anim.props ?? []).filter((p) => p.t !== 'bar').map((p, i) => <PropShape key={i} p={p} />)}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* ferne Seite */}
          <path d={limb(s.legRoot[1], s.knee[1], s.ankle[1])} stroke="var(--anim-far)" strokeWidth={6.5} />
          <path d={line([s.ankle[1], s.toe[1]])} stroke="var(--anim-far)" strokeWidth={5} />
          <path d={limb(s.armRoot[1], s.elbow[1], s.hand[1])} stroke="var(--anim-far)" strokeWidth={5.5} />
          {/* Rumpf und Kopf */}
          <path d={line([s.hip, s.shoulder, s.neck])} stroke="var(--anim-body)" strokeWidth={9} />
          {anim.front && <path d={line([s.armRoot[1], s.armRoot[0]])} stroke="var(--anim-body)" strokeWidth={8} />}
          {anim.front && <path d={line([s.legRoot[1], s.legRoot[0]])} stroke="var(--anim-body)" strokeWidth={8} />}
          <circle cx={s.head[0]} cy={-s.head[1]} r={9} fill="var(--anim-body)" />
          {/* nahe Seite */}
          <path d={limb(s.legRoot[0], s.knee[0], s.ankle[0])} stroke="var(--anim-near)" strokeWidth={7} />
          <path d={line([s.ankle[0], s.toe[0]])} stroke="var(--anim-near)" strokeWidth={5.5} />
          <path d={limb(s.armRoot[0], s.elbow[0], s.hand[0])} stroke="var(--anim-near)" strokeWidth={6} />
        </g>
        {(anim.band ?? []).map(([a, b], i) => <path key={i} d={line([attachPoint(a, s), attachPoint(b, s)])} stroke="var(--anim-band)" strokeWidth={2.2} fill="none" />)}
        {(anim.db ?? []).map((a, i) => <Dumbbell key={i} at={attachPoint(a, s)} />)}
        {anim.gun && (() => { const g = attachPoint(anim.gun, s); return <g fill="var(--anim-prop)"><rect x={g[0] - 3} y={-g[1] - 2} width={6} height={14} rx={2} /><rect x={g[0] - 4} y={-g[1] - 8} width={16} height={7} rx={2} /><circle cx={g[0] + 13} cy={-g[1] - 4.5} r={3.5} fill="var(--accent)" /></g>; })()}
        {(anim.props ?? []).filter((p) => p.t === 'bar').map((p, i) => <PropShape key={i} p={p} />)}
        {pose.ball && <g><circle cx={pose.ball[0]} cy={-pose.ball[1]} r={6.5} fill="#f4f4f4" stroke="#222" strokeWidth={1} /><path d={`M${pose.ball[0] - 2.5},${-pose.ball[1] - 1} l2.5,-2 l2.5,2 l-1,3 h-3 z`} fill="#222" /></g>}
      </svg>
      <figcaption className="small muted">
        {pose.label ? <b style={{ color: 'var(--text)' }}>{pose.label}</b> : <span>&nbsp;</span>}
        {still == null && <span>{paused ? 'Pausiert · tippen zum Abspielen' : 'Tippen zum Anhalten'}</span>}
      </figcaption>
    </figure>
  );
}
