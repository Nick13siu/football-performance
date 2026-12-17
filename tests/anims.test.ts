import { describe, expect, it } from 'vitest';
import exercises from '../content/exercises.json';
import videos from '../content/videos.json';
import { ANIMS } from '../src/ui/anim/library';
import { bounds, solve } from '../src/ui/anim/engine';

describe('Animationen', () => {
  it('jede Übung hat eine Animation', () => {
    const missing = exercises.map((e) => e.id).filter((id) => !ANIMS[id]);
    expect(missing).toEqual([]);
  });
  it('alle Posen lassen sich berechnen', () => {
    for (const [id, a] of Object.entries(ANIMS)) {
      for (const f of a.frames) {
        const s = solve(f, a.front);
        const nums = [s.hip, s.shoulder, s.head, ...s.elbow, ...s.hand, ...s.knee, ...s.ankle, ...s.toe].flat();
        expect(nums.every(Number.isFinite), id).toBe(true);
      }
      const b = bounds(a);
      expect(b.w > 0 && b.h > 0, id).toBe(true);
    }
  });
  it('Video-IDs haben das YouTube-Format', () => {
    for (const c of videos) for (const v of c.videos) expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });
});
