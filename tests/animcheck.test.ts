import { expect, it } from 'vitest';
import { ANIMS } from '../src/ui/anim/library';
import { solve, timeline, L, type V, type Anim } from '../src/ui/anim/engine';

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
const len = (a: V) => Math.hypot(a[0], a[1]);
const cross = (a: V, b: V) => (a[0] * b[1] - a[1] * b[0]) / (len(a) * len(b) || 1);

function check(id: string, anim: Anim) {
  const tl = timeline(anim);
  const N = 240;
  const issues: Record<string, number> = {};
  const add = (k: string) => { issues[k] = (issues[k] ?? 0) + 1; };
  let prev: ReturnType<typeof solve> | null = null;
  const chir = [0, 0]; // Verstöße bei Blick +x / -x
  const chirDetail: [Record<string, number>, Record<string, number>] = [{}, {}];
  for (let k = 0; k < N; k++) {
    const p = tl.at((tl.total * k) / N);
    const s = solve(p, anim.front, anim.ik === 'authored');
    for (const i of [0, 1]) {
      const dh = len(sub(p.hands[i], s.armRoot[i])) - (L.upper + L.fore);
      if (dh > 4) add(`hand${i} unerreichbar (+${dh.toFixed(0)})`);
      if (!anim.front) {
        const df = len(sub(p.feet[i], s.legRoot[i])) - (L.thigh + L.shin);
        if (df > 4) add(`fuss${i} unerreichbar (+${df.toFixed(0)})`);
      }
      for (const [n, pt] of [['knie', s.knee[i]], ['ellbogen', s.elbow[i]], ['hand', s.hand[i]], ['zeh', s.toe[i]], ['fuss', s.ankle[i]]] as const) if (pt[1] < -3) add(`${n}${i} unter Boden`);
      if (!anim.front) {
        const kc = cross(sub(s.knee[i], s.legRoot[i]), sub(s.ankle[i], s.knee[i]));
        const ec = cross(sub(s.elbow[i], s.armRoot[i]), sub(s.hand[i], s.elbow[i]));
        // Blick +x: Knie-Kreuz <= 0, Ellbogen-Kreuz >= 0
        if (kc > 0.2) { chir[0]++; chirDetail[0][`knie${i} überstreckt`] = (chirDetail[0][`knie${i} überstreckt`] ?? 0) + 1; }
        if (ec < -0.2) { chir[0]++; chirDetail[0][`ellbogen${i} überstreckt`] = (chirDetail[0][`ellbogen${i} überstreckt`] ?? 0) + 1; }
        if (kc < -0.2) { chir[1]++; chirDetail[1][`knie${i} überstreckt`] = (chirDetail[1][`knie${i} überstreckt`] ?? 0) + 1; }
        if (ec > 0.2) { chir[1]++; chirDetail[1][`ellbogen${i} überstreckt`] = (chirDetail[1][`ellbogen${i} überstreckt`] ?? 0) + 1; }
      }
    }
    if (s.head[1] < L.headR - 3) add('kopf im Boden');
    if (prev) {
      const step = Math.max(...[0, 1].flatMap((i) => [len(sub(s.knee[i], prev!.knee[i])), len(sub(s.elbow[i], prev!.elbow[i]))]));
      const base = Math.max(len(sub(s.hip, prev.hip)), ...[0, 1].flatMap((i) => [len(sub(s.hand[i], prev!.hand[i])), len(sub(s.ankle[i], prev!.ankle[i]))]));
      if (step > 10 && step > 3 * base + 4) add(`sprung ${step.toFixed(0)}`);
    }
    prev = s;
  }
  const best = chir[0] <= chir[1] ? 0 : 1;
  for (const [k, v] of Object.entries(chirDetail[best])) if (v > 2) issues[k] = v;
  return issues;
}

// Bekannte Ausnahmen: Drehung um 180° (Seitenwechsel), Seitstütz in Frontalansicht, gestreckte Arme, die ihr Ziel knapp nicht erreichen.
const ALLOWED = new Set(['side_plank', 'side_plank_crunch', 'toe_touch', 'copenhagen', 'broad_jump', 'repeated_broad_jump', 'cod_505', 'rebounder_react', 'thoracic_rotation']);

it('Animationen: keine überstreckten Gelenke, Sprünge, Gliedmaßen im Boden', () => {
  const out: string[] = [];
  const seen = new Set<Anim>();
  for (const [id, a] of Object.entries(ANIMS)) {
    if (seen.has(a)) continue; seen.add(a);
    const iss = check(id, a);
    const keys = Object.keys(iss);
    if (keys.length) out.push(`${id}: ${keys.map((k) => `${k}×${iss[k]}`).join(', ')}`);
  }
  expect(out.filter((l) => !ALLOWED.has(l.split(':')[0]))).toEqual([]);
});
