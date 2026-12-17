import { describe, expect, it } from 'vitest';
import tests from '../content/tests.json';
import runPlans from '../content/runPlans.json';
import sources from '../content/sources.json';

const ids = new Set(sources.map((s) => s.id));

describe('Tests, Laufpläne, Quellen', () => {
  it('jede Quelle in Tests und Laufplänen existiert', () => {
    for (const t of tests.items) for (const s of t.sources) expect(ids.has(s), `${t.id}: ${s}`).toBe(true);
    for (const p of runPlans) for (const s of p.sources) expect(ids.has(s), `${p.id}: ${s}`).toBe(true);
  });
  it('Marathonplan hat 16 Wochen und endet mit 42,2 km', () => {
    const m = runPlans.find((p) => p.id === 'm16')!;
    expect(m.weeks).toHaveLength(16);
    expect(m.weeks[15].runs.at(-1)!.amount).toBe('42,2 km');
  });
  it('jeder Test hat Ablauf und Einheit', () => {
    for (const t of tests.items) { expect(t.protocol.length).toBeGreaterThan(0); expect(t.unit).toBeTruthy(); }
  });
});
