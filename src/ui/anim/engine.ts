// Strichfiguren-Animationen: Seitenansicht, Blick nach +x, Boden bei y = 0, y zeigt nach oben.
// Posen werden über Zielpunkte (Hüfte, Hände, Fußgelenke) beschrieben; Ellbogen und Knie
// berechnet eine 2-Gelenk-Inverse-Kinematik. So bleiben Gliedmaßen immer gleich lang.

export type V = [number, number];
/** Beugerichtung eines Gelenks in Weltkoordinaten: vorne (+x), hinten (-x), oben, unten. */
export type Bend = 'f' | 'b' | 'u' | 'd';

export interface Pose {
  hip: V;
  /** Neigung des Oberkörpers in Grad aus der Senkrechten; + = nach vorne (+x). 90 = waagerecht nach vorne. */
  torso: number;
  /** Kopfneigung relativ zum Oberkörper in Grad (+ = Kinn Richtung Brust/vorne). */
  head?: number;
  /** Handgelenke: [nahe Seite, ferne Seite]. */
  hands: [V, V];
  /** Fußgelenke: [nah, fern]. */
  feet: [V, V];
  /** Fußrichtung in Grad (0 = Zehen nach vorne/+x, 90 = nach oben). */
  toe?: [number, number];
  elbow?: [Bend, Bend];
  knee?: [Bend, Bend];
  ball?: V;
  label?: string;
  /** Haltezeit dieser Position in ms. */
  hold?: number;
  /** Übergangszeit zur nächsten Position in ms. */
  ms?: number;
}

export type Attach = 'h0' | 'h1' | 'f0' | 'f1' | V;

export type Prop =
  | { t: 'bar'; x: number; y: number }
  | { t: 'box'; x: number; y: number; w: number; h: number; label?: string }
  | { t: 'table'; x: number; y: number; w: number }
  | { t: 'net'; x: number }
  | { t: 'cone'; x: number }
  | { t: 'wall'; x: number; h?: number }
  | { t: 'anchor'; x: number; y: number }
  | { t: 'bike' }
  | { t: 'mat'; x: number; w: number }
  | { t: 'arrow'; from: V; to: V }
  | { t: 'roller'; x: number; r: number; ball?: boolean }
  | { t: 'mark'; x: number };

export interface Anim {
  frames: Pose[];
  /** Frontansicht: Schultern und Hüfte in der Breite versetzt (nah = rechts im Bild). */
  front?: boolean;
  props?: Prop[];
  /** Kurzhanteln an diesen Punkten. */
  db?: Attach[];
  /** Massagepistole an diesem Punkt. */
  gun?: Attach;
  /** Gummiband zwischen zwei Punkten. */
  band?: [Attach, Attach][];
  /** true: A→B→C→A, sonst Pendeln A→B→A. */
  cycle?: boolean;
  /** Bewegung entlang x zeigen (Strecke in Einheiten pro Zyklus, wiederholt). */
  note?: string;
}

export const L = { torso: 50, neck: 7, headR: 9, upper: 28, fore: 27, thigh: 44, shin: 44, foot: 13 };

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
const mul = (a: V, s: number): V => [a[0] * s, a[1] * s];
const len = (a: V) => Math.hypot(a[0], a[1]);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Richtung bei Neigung `deg` aus der Senkrechten (+ = nach +x). */
export const dirFromVertical = (deg: number): V => [Math.sin(rad(deg)), Math.cos(rad(deg))];

/** 2-Gelenk-IK: liefert Mittelgelenk und (ggf. auf Reichweite gekürzten) Endpunkt. */
export function ik(root: V, target: V, l1: number, l2: number, bend: Bend): { mid: V; end: V } {
  let d = sub(target, root);
  let dist = len(d);
  if (dist < 1e-6) { d = [0, -1]; dist = 1e-6; }
  const maxR = l1 + l2 - 0.01;
  const minR = Math.abs(l1 - l2) + 0.01;
  const r = Math.min(maxR, Math.max(minR, dist));
  const u: V = mul(d, 1 / dist);
  const end = add(root, mul(u, r));
  const a = (l1 * l1 - l2 * l2 + r * r) / (2 * r);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p1: V = [-u[1], u[0]];
  const p2: V = [u[1], -u[0]];
  const pick = (p: V) => (bend === 'f' ? p[0] : bend === 'b' ? -p[0] : bend === 'u' ? p[1] : -p[1]);
  let perp = pick(p1) >= pick(p2) ? p1 : p2;
  // Wenn beide Kandidaten gleich gut sind (Richtung senkrecht zur Wunschachse), Ersatzachse nutzen.
  if (Math.abs(pick(p1) - pick(p2)) < 1e-3) {
    const alt = (p: V) => (bend === 'f' || bend === 'b' ? p[1] * -1 : p[0]);
    perp = alt(p1) >= alt(p2) ? p1 : p2;
  }
  const mid = add(add(root, mul(u, a)), mul(perp, h));
  return { mid, end };
}

export interface Skeleton {
  hip: V; shoulder: V; neck: V; head: V;
  armRoot: [V, V]; legRoot: [V, V];
  elbow: [V, V]; hand: [V, V];
  knee: [V, V]; ankle: [V, V]; toe: [V, V];
}

export function solve(p: Pose, front = false): Skeleton {
  const td = dirFromVertical(p.torso);
  const shoulder = add(p.hip, mul(td, L.torso));
  const hd = dirFromVertical(p.torso + (p.head ?? 0));
  const neck = add(shoulder, mul(hd, L.neck));
  const head = add(neck, mul(hd, L.headR));
  const eb = p.elbow ?? ['b', 'b'];
  const kb = p.knee ?? ['f', 'f'];
  const sw = front ? 15 : 0;
  const hw = front ? 9 : 0;
  const armRoot: [V, V] = [add(shoulder, [sw, 0]), add(shoulder, [-sw, 0])];
  const legRoot: [V, V] = [add(p.hip, [hw, 0]), add(p.hip, [-hw, 0])];
  const arms = [0, 1].map((i) => ik(armRoot[i], p.hands[i], L.upper, L.fore, eb[i]));
  // Frontansicht: Knie beugen sich zum Betrachter hin, daher gerade (verkürzte) Beine zeichnen.
  const straight = (root: V, target: V, l: number) => {
    const d = sub(target, root);
    const r = Math.min(len(d), l - 0.01);
    const u: V = len(d) > 1e-6 ? mul(d, 1 / len(d)) : [0, -1];
    const end = add(root, mul(u, r));
    return { mid: add(root, mul(u, r / 2)), end };
  };
  const legs = [0, 1].map((i) => (front ? straight(legRoot[i], p.feet[i], L.thigh + L.shin) : ik(legRoot[i], p.feet[i], L.thigh, L.shin, kb[i])));
  const toeAng = p.toe ?? [0, 0];
  const toe = [0, 1].map((i) => add(legs[i].end, [Math.cos(rad(toeAng[i])) * L.foot, Math.sin(rad(toeAng[i])) * L.foot] as V)) as [V, V];
  return {
    hip: p.hip, shoulder, neck, head, armRoot, legRoot,
    elbow: [arms[0].mid, arms[1].mid], hand: [arms[0].end, arms[1].end],
    knee: [legs[0].mid, legs[1].mid], ankle: [legs[0].end, legs[1].end], toe,
  };
}

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

export function blend(a: Pose, b: Pose, t: number): Pose {
  const e = ease(t);
  return {
    hip: lerpV(a.hip, b.hip, e),
    torso: lerp(a.torso, b.torso, e),
    head: lerp(a.head ?? 0, b.head ?? 0, e),
    hands: [lerpV(a.hands[0], b.hands[0], e), lerpV(a.hands[1], b.hands[1], e)],
    feet: [lerpV(a.feet[0], b.feet[0], e), lerpV(a.feet[1], b.feet[1], e)],
    toe: [lerp(a.toe?.[0] ?? 0, b.toe?.[0] ?? 0, e), lerp(a.toe?.[1] ?? 0, b.toe?.[1] ?? 0, e)],
    elbow: e < 0.5 ? a.elbow : b.elbow,
    knee: e < 0.5 ? a.knee : b.knee,
    ball: a.ball && b.ball ? lerpV(a.ball, b.ball, e) : (e < 0.5 ? a.ball : b.ball),
    label: e < 0.5 ? a.label : b.label,
  };
}

/** Zeitplan: Liste von Segmenten (Halten oder Übergang). */
export function timeline(anim: Anim): { total: number; at: (ms: number) => Pose } {
  const fr = anim.frames;
  const order = fr.length < 2 ? [0] : anim.cycle ? [...fr.keys(), 0] : [...fr.keys(), ...[...fr.keys()].reverse().slice(1)];
  type Seg = { from: number; to: number; dur: number };
  const segs: Seg[] = [];
  for (let k = 0; k < order.length - 1; k++) {
    const i = order[k];
    const j = order[k + 1];
    const hold = fr[i].hold ?? 350;
    if (hold > 0) segs.push({ from: i, to: i, dur: hold });
    segs.push({ from: i, to: j, dur: fr[i].ms ?? 900 });
  }
  if (segs.length === 0) segs.push({ from: 0, to: 0, dur: 1000 });
  const total = segs.reduce((s, x) => s + x.dur, 0);
  return {
    total,
    at(ms: number) {
      let t = ((ms % total) + total) % total;
      for (const s of segs) {
        if (t <= s.dur) return s.from === s.to ? fr[s.from] : blend(fr[s.from], fr[s.to], t / s.dur);
        t -= s.dur;
      }
      return fr[0];
    },
  };
}

export function attachPoint(a: Attach, s: Skeleton): V {
  if (Array.isArray(a)) return a;
  return a === 'h0' ? s.hand[0] : a === 'h1' ? s.hand[1] : a === 'f0' ? s.ankle[0] : s.ankle[1];
}

/** Begrenzungsrahmen über viele Zeitpunkte, damit die Ansicht nicht springt. */
export function bounds(anim: Anim): { x: number; y: number; w: number; h: number } {
  const tl = timeline(anim);
  let x0 = Infinity, x1 = -Infinity, y0 = 0, y1 = -Infinity;
  const take = (p: V, r = 0) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); };
  const steps = 48;
  for (let k = 0; k < steps; k++) {
    const pose = tl.at((tl.total * k) / steps);
    const s = solve(pose, anim.front);
    [s.hip, ...s.armRoot, ...s.legRoot, s.shoulder, s.neck, ...s.elbow, ...s.hand, ...s.knee, ...s.ankle, ...s.toe].forEach((p) => take(p, 5));
    take(s.head, L.headR + 2);
    if (pose.ball) take(pose.ball, 8);
  }
  for (const p of anim.props ?? []) {
    if (p.t === 'bar') take([p.x, p.y], 6);
    if (p.t === 'box') { take([p.x, p.y]); take([p.x + p.w, p.y + p.h]); }
    if (p.t === 'table') { take([p.x, p.y + 3]); take([p.x + p.w, 0]); }
    if (p.t === 'net') { take([p.x - 15, 0]); take([p.x + 10, 60]); }
    if (p.t === 'cone') { take([p.x - 6, 0]); take([p.x + 6, 14]); }
    if (p.t === 'wall') { take([p.x, 0]); take([p.x + 6, p.h ?? 150]); }
    if (p.t === 'anchor') { take([p.x - 6, p.y - 6]); take([p.x + 6, p.y + 6]); }
    if (p.t === 'bike') { take([-40, 0]); take([60, 105]); }
    if (p.t === 'roller') { take([p.x - p.r, 0]); take([p.x + p.r, 2 * p.r]); }
  }
  const pad = 12;
  // Mindestbreite, damit kleine Bewegungen nicht riesig wirken.
  let w = x1 - x0 + 2 * pad;
  let h = y1 - y0 + 2 * pad;
  const minW = 150, minH = 110;
  let x = x0 - pad, y = y0 - pad;
  if (w < minW) { x -= (minW - w) / 2; w = minW; }
  if (h < minH) { h = minH; }
  // Seitenverhältnis 4:3 anstreben.
  const ratio = 4 / 3;
  if (w / h < ratio) { const nw = h * ratio; x -= (nw - w) / 2; w = nw; }
  else { const nh = w / ratio; h = nh; }
  return { x, y, w, h };
}
