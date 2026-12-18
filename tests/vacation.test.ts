import { describe, it, expect } from 'vitest';
import { skiWorkouts, vacationPlanOk } from '../src/ui/useVacation';
import { buildLoadContext, evaluate } from '../src/engine/rules';
import plans from '../content/plans.json';
import exercises from '../content/exercises.json';
import clubBreaks from '../content/clubBreaks.json';
import type { Exercise, Plan } from '../src/db/types';

const P = plans as Plan[];
const v = { from: '2026-12-19', to: '2027-01-02', equipment: ['band', 'mat'], ski: true };

describe('Skiurlaub', () => {
  it('vergangene Skitage zählen als starke Beinbelastung', () => {
    const w = skiWorkouts(v, new Date('2026-12-21T09:00'));
    expect(w.map((x) => x.startedAt.slice(0, 10))).toEqual(['2026-12-20', '2026-12-19'].map((d) => new Date(`${d}T10:00`).toISOString().slice(0, 10)));
    expect(w.every((x) => x.legLoad === 'high')).toBe(true);
    expect(skiWorkouts({ ...v, ski: false }, new Date('2026-12-21T09:00'))).toEqual([]);
    const ctx = buildLoadContext([], w, new Date('2026-12-21T09:00'));
    expect(evaluate(P.find((p) => p.id === 'lower_explosive')!, undefined, ctx).verdict).not.toBe('ok');
  });
  it('im Skiurlaub keine Bein- oder Sprungpläne vorschlagen', () => {
    const ok = vacationPlanOk(v, P, exercises as Exercise[]);
    expect(ok('lower_explosive')).toBe(false);
    const all = { ...v, equipment: ['band', 'mat', 'dumbbells', 'pullup_bar', 'pitch', 'blackroll'] };
    const okSki = vacationPlanOk(all, P, exercises as Exercise[]);
    const ok2 = vacationPlanOk({ ...all, ski: false }, P, exercises as Exercise[]);
    expect(P.filter((p) => okSki(p.id)).length).toBeLessThan(P.filter((p) => ok2(p.id)).length);
    expect(P.some((p) => okSki(p.id))).toBe(true);
  });
  it('Winterpause ist hinterlegt', () => {
    expect(clubBreaks.some((b) => b.from <= '2026-12-24' && b.to >= '2026-12-24')).toBe(true);
  });
});
