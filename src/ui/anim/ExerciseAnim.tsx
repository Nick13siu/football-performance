import { useEffect, useMemo, useRef, useState } from 'react';
import { attachPoint, bounds, framesOf, joint, motionSummary, solve, timeline, type Anim, type Guide, type Prop, type Skeleton, type V } from './engine';

const P = (v: V) => `${v[0].toFixed(1)},${(-v[1]).toFixed(1)}`;
const line = (pts: V[]) => `M${pts.map(P).join(' L')}`;

function PropShape({ p }: { p: Prop }) {
  const stroke = 'var(--anim-prop)';
  switch (p.t) {
    case 'bar':
      return <g><line x1={p.x} y1={-p.y - 4} x2={p.x} y2={-p.y - 26} stroke={stroke} strokeWidth={3} /><line x1={p.x - 14} y1={-p.y - 26} x2={p.x + 14} y2={-p.y - 26} stroke={stroke} strokeWidth={3} /><circle cx={p.x} cy={-p.y} r={4.5} fill="var(--anim-body)" stroke={stroke} strokeWidth={1.5} /></g>;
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

/** Strichfigur aus einem Skelett. ghost = blasses Geisterbild der Start- oder Endposition. */
function Figure({ s, front, ghost, fade = 1 }: { s: Skeleton; front?: boolean; ghost?: boolean; fade?: number }) {
  const limb = (a: V, b: V, c: V) => line([a, b, c]);
  const k = ghost ? 0.55 : 1;
  const far = ghost ? 'var(--anim-ghost)' : 'var(--anim-far)';
  const near = ghost ? 'var(--anim-ghost)' : 'var(--anim-near)';
  const body = ghost ? 'var(--anim-ghost)' : 'var(--anim-body)';
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={ghost ? 0.34 * fade : 1} strokeDasharray={ghost ? '1 0' : undefined}>
      {/* ferne Seite */}
      <path d={limb(s.legRoot[1], s.knee[1], s.ankle[1])} stroke={far} strokeWidth={7.5 * k} />
      <path d={line([s.ankle[1], s.toe[1]])} stroke={far} strokeWidth={5.5 * k} />
      <path d={limb(s.armRoot[1], s.elbow[1], s.hand[1])} stroke={far} strokeWidth={6.5 * k} />
      {/* Rumpf und Kopf */}
      <path d={s.spineCtl ? `M${P(s.hip)} Q${P(s.spineCtl)} ${P(s.shoulder)} L${P(s.neck)}` : line([s.hip, s.shoulder, s.neck])} stroke={body} strokeWidth={12 * k} />
      {front && <path d={line([s.armRoot[1], s.armRoot[0]])} stroke={body} strokeWidth={10 * k} />}
      {front && <path d={line([s.legRoot[1], s.legRoot[0]])} stroke={body} strokeWidth={10 * k} />}
      <circle cx={s.head[0]} cy={-s.head[1]} r={10} fill={body} stroke="none" />
      {!ghost && !front && <circle cx={s.head[0]} cy={-s.head[1]} r={10} fill="none" stroke="var(--anim-far)" strokeWidth={1.2} />}
      {/* nahe Seite */}
      <path d={limb(s.legRoot[0], s.knee[0], s.ankle[0])} stroke={near} strokeWidth={8.5 * k} />
      <path d={line([s.ankle[0], s.toe[0]])} stroke={near} strokeWidth={6 * k} />
      <path d={limb(s.armRoot[0], s.elbow[0], s.hand[0])} stroke={near} strokeWidth={7 * k} />
      {!ghost && <g fill="var(--anim-joint)" stroke="none">
        {[s.knee[0], s.elbow[0], s.hip, s.shoulder].map((j, i) => <circle key={i} cx={j[0]} cy={-j[1]} r={2.4} />)}
      </g>}
    </g>
  );
}

/** Pfeil neben dem Punkt, der sich am stärksten bewegt (beidseitig beim Hin und Her). */
function MotionArrow({ from, to, away, both }: { from: V; to: V; away: V; both: boolean }) {
  let dx = to[0] - from[0], dy = to[1] - from[1];
  const l = Math.hypot(dx, dy) || 1;
  dx /= l; dy /= l;
  // Mindestens 34 Einheiten lang, damit der Pfeil auch bei kleinen Bewegungen lesbar ist.
  const half = Math.max(17, l * 0.42);
  const off = 17;
  const m: V = [(from[0] + to[0]) / 2 + away[0] * off, (from[1] + to[1]) / 2 + away[1] * off];
  const a: V = [m[0] - dx * half, m[1] - dy * half];
  const b: V = [m[0] + dx * half, m[1] + dy * half];
  const c: V = [m[0] + away[0] * half * 0.25, m[1] + away[1] * half * 0.25];
  const d = `M${P(a)} Q${P(c)} ${P(b)}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke="var(--bg)" strokeWidth={6} opacity={0.7} />
      <path d={d} stroke="var(--anim-arrow)" strokeWidth={3} markerEnd="url(#ah)" markerStart={both ? 'url(#ahs)' : undefined} />
    </g>
  );
}

/** Gestrichelte Technik-Hilfslinie (z. B. Körper in einer Linie). */
function GuideLine({ g, s }: { g: Guide; s: Skeleton }) {
  const a = joint(s, g.a), b = joint(s, g.b);
  const e = g.extend ?? 10;
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const a2: V = [a[0] - (dx / l) * e, a[1] - (dy / l) * e], b2: V = [b[0] + (dx / l) * e, b[1] + (dy / l) * e];
  return <path d={line([a2, b2])} stroke="var(--anim-guide)" strokeWidth={2.2} strokeDasharray="5 4" fill="none" opacity={0.9} />;
}

export default function ExerciseAnim({ anim, height = 200, caption, still, atMs, legend }: { anim: Anim; height?: number; caption?: string; still?: number; atMs?: number; legend?: boolean }) {
  const tl = useMemo(() => timeline(anim), [anim]);
  const box = useMemo(() => bounds(anim), [anim]);
  const frames = useMemo(() => framesOf(anim), [anim]);
  const motion = useMemo(() => motionSummary(anim), [anim]);
  const ghosts = useMemo(() => {
    if (!motion || (anim.cycle && frames.length > 3)) return [];
    return [solve(frames[motion.start], anim.front, anim.ik === 'authored'), solve(frames[motion.end], anim.front, anim.ik === 'authored')];
  }, [anim, frames, motion]);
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
  }, [paused, reduce, tl, still, atMs]);

  const ms = reduce ? 0 : (atMs ?? t);
  const pose = still != null ? frames[still] : tl.at(ms);
  const idx = still != null ? still : tl.index(ms);
  const s = solve(pose, anim.front, anim.ik === 'authored');
  const ground = box.y <= 0;
  const hasArrow = (anim.props ?? []).some((p) => p.t === 'arrow');
  const label = pose.label ?? frames[idx]?.label;
  return (
    <figure className="anim" onClick={() => setPaused((p) => !p)} role="img" aria-label={caption ?? 'Bewegungsanimation'}>
      <svg viewBox={`${box.x} ${-(box.y + box.h)} ${box.w} ${box.h}`} style={{ height: box.tall && atMs == null ? Math.round(height * 1.3) : height, width: '100%' }} preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="var(--accent)" /></marker>
          <marker id="ah" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="var(--anim-arrow)" /></marker>
          <marker id="ahs" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M4,0 L0,2 L4,4 Z" fill="var(--anim-arrow)" /></marker>
        </defs>
        {ground && <line x1={box.x} y1={0} x2={box.x + box.w} y2={0} stroke="var(--anim-ground)" strokeWidth={2} />}
        {(anim.props ?? []).filter((p) => p.t !== 'bar').map((p, i) => <PropShape key={i} p={p} />)}
        {ghosts.map((g, i) => {
          // Geisterbild ausblenden, je näher die Figur ihm kommt: zeigt immer, wohin die Bewegung geht.
          const d = [[g.hip, s.hip], [g.head, s.head], [g.hand[0], s.hand[0]], [g.ankle[0], s.ankle[0]]].reduce((a, [p, q]) => a + Math.hypot(p[0] - q[0], p[1] - q[1]), 0);
          const fade = Math.min(1, d / 50);
          return fade > 0.05 ? <Figure key={i} s={g} front={anim.front} ghost fade={fade} /> : null;
        })}
        {motion && !hasArrow && still == null && <MotionArrow from={motion.from} to={motion.to} away={motion.away} both={!anim.cycle} />}
        <Figure s={s} front={anim.front} />
        {(anim.guides ?? []).map((g, i) => <GuideLine key={i} g={g} s={s} />)}
        {(anim.band ?? []).map(([a, b], i) => <path key={i} d={line([attachPoint(a, s), attachPoint(b, s)])} stroke="var(--anim-band)" strokeWidth={2.6} fill="none" />)}
        {(anim.db ?? []).map((a, i) => <Dumbbell key={i} at={attachPoint(a, s)} />)}
        {anim.gun && (() => { const g = attachPoint(anim.gun, s); return <g fill="var(--anim-prop)"><rect x={g[0] - 3} y={-g[1] - 2} width={6} height={14} rx={2} /><rect x={g[0] - 4} y={-g[1] - 8} width={16} height={7} rx={2} /><circle cx={g[0] + 13} cy={-g[1] - 4.5} r={3.5} fill="var(--accent)" /></g>; })()}
        {(anim.props ?? []).filter((p) => p.t === 'bar').map((p, i) => <PropShape key={i} p={p} />)}
        {pose.ball && <g><circle cx={pose.ball[0]} cy={-pose.ball[1]} r={6.5} fill="#f4f4f4" stroke="#222" strokeWidth={1} /><path d={`M${pose.ball[0] - 2.5},${-pose.ball[1] - 1} l2.5,-2 l2.5,2 l-1,3 h-3 z`} fill="#222" /></g>}
      </svg>
      <figcaption className="small muted">
        <span className="anim-step">
          {frames.length > 1 && <span className="anim-dots">{frames.map((_, i) => <i key={i} className={i === idx ? 'on' : ''} />)}</span>}
          {label ? <b style={{ color: 'var(--text)' }}>{label}</b> : <span>&nbsp;</span>}
        </span>
        {still == null && <span className="anim-hint">{paused ? 'Pausiert' : 'Tippen = Pause'}</span>}
      </figcaption>
      {legend && (motion || (anim.guides ?? []).length > 0) && (
        <div className="anim-legend small muted">
          {motion && !hasArrow && <span><svg width="18" height="8"><path d="M1,4 L13,4" stroke="var(--anim-arrow)" strokeWidth="2.5" /><path d="M12,0 L18,4 L12,8 Z" fill="var(--anim-arrow)" /></svg>Bewegungsrichtung</span>}
          {ghosts.length > 0 && <span><svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="var(--anim-ghost)" opacity="0.45" /></svg>Start-/Endposition</span>}
          {(anim.guides ?? []).length > 0 && <span><svg width="18" height="8"><path d="M1,4 L17,4" stroke="var(--anim-guide)" strokeWidth="2.2" strokeDasharray="4 3" /></svg>gerade Linie halten</span>}
        </div>
      )}
    </figure>
  );
}
