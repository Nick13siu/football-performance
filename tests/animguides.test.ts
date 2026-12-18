import { describe, expect, it } from 'vitest';
import { ANIMS } from '../src/ui/anim/library';
import { framesOf, motionSummary, solve } from '../src/ui/anim/engine';

describe('Animations-Hilfen', () => {
  it('Laufzyklen bekommen keinen Pfeil und kein Geisterbild', () => {
    for (const id of ['easy_run', 'a_skip', 'pop_skip', 'straight_leg_bound']) expect(motionSummary(ANIMS[id]), id).toBeNull();
  });
  it('Kraftübungen zeigen einen Pfeil, der vom Körper weg versetzt ist', () => {
    for (const id of ['pushup', 'pullup', 'goblet_squat', 'db_row', 'band_dislocate', 'nordic']) {
      const m = motionSummary(ANIMS[id]);
      expect(m, id).not.toBeNull();
      expect(Math.hypot(...m!.away), id).toBeCloseTo(1, 5);
    }
  });
  it('Pfeil-Vorgabe wird beachtet', () => {
    const m = motionSummary(ANIMS.goblet_squat)!;
    const s0 = solve(framesOf(ANIMS.goblet_squat)[0]);
    expect(m.from).toEqual(s0.hip);
  });
  it('Katze-Kuh: Rücken einmal rund (nach oben), einmal hohl (nach unten)', () => {
    const [cat, cow] = framesOf(ANIMS.cat_cow).map((p) => solve(p));
    const mid = (s: typeof cat) => (s.hip[1] + s.shoulder[1]) / 2;
    expect(cat.spineCtl![1]).toBeGreaterThan(mid(cat) + 5);
    expect(cow.spineCtl![1]).toBeLessThan(mid(cow) - 5);
  });
  it('Hilfslinien verweisen nur auf vorhandene Übungen', () => {
    const withGuides = Object.entries(ANIMS).filter(([, a]) => a.guides?.length).map(([id]) => id);
    expect(withGuides).toContain('plank');
    expect(withGuides.length).toBeGreaterThanOrEqual(10);
  });
});
