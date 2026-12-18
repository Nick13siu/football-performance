import { describe, it, expect } from 'vitest';
import md from '../content/matchday.json';
import sources from '../content/sources.json';
import { buildTimeline } from '../src/engine/matchday';

const src = new Set(sources.map((s) => s.id));
const t = (d: Date) => d.toTimeString().slice(0, 5);

describe('Spieltag', () => {
  it('Ablauf ab Anstoß 15:00 mit Treffpunkt und Anfahrt', () => {
    const steps = buildTimeline({ kickoff: '15:00', date: '2026-12-20', meet: '13:30', travelMin: 30, home: false, weightKg: 75 });
    const at = (k: string) => t(steps.find((s) => s.key === k)!.at);
    expect(at('meal')).toBe('11:30');
    expect(at('snack')).toBe('13:30');
    expect(at('leave')).toBe('12:50');
    expect(at('warmup')).toBe('14:25');
    expect(steps.find((s) => s.key === 'meal')!.text).toContain('halber Teller Beilage');
    expect(steps.map((s) => s.text).join(' ')).not.toMatch(/g\/kg|g pro kg|Kohlenhydrate pro kg|\d+–\d+ g\b/);
    expect(steps.find((s) => s.key === 'snack')!.title).toBe('Snack unterwegs');
    expect(steps.find((s) => s.key === 'drink')!.text).toContain('375–525 ml');
    for (let i = 1; i < steps.length; i++) expect(steps[i].at >= steps[i - 1].at).toBe(true);
  });
  it('frühe Abfahrt zieht die Hauptmahlzeit nach vorne', () => {
    const steps = buildTimeline({ kickoff: '15:00', date: '2026-12-20', meet: '12:30', travelMin: 60, home: false });
    const at = (k: string) => t(steps.find((s) => s.key === k)!.at);
    expect(at('leave')).toBe('11:20');
    expect(at('meal')).toBe('10:20');
    expect(steps.find((s) => s.key === 'meal')!.text).toContain('Früher als sonst');
  });
  it('ohne Gewicht keine Grammzahlen erfunden', () => {
    const steps = buildTimeline({ kickoff: '11:00', date: '2026-12-20' });
    expect(steps.find((s) => s.key === 'meal')!.text).not.toMatch(/\d+–\d+ g\./);
    expect(steps.some((s) => s.key === 'leave')).toBe(false);
  });
  it('alle Quellen existieren', () => {
    const ids = [...md.surfaces.flatMap((s) => s.sources), ...md.weather.flatMap((w) => w.sources), ...md.fifa.sources,
      ...buildTimeline({ kickoff: '15:00', meet: '13:30', travelMin: 20 }).flatMap((s) => s.sources)];
    ids.forEach((id) => expect(src.has(id), id).toBe(true));
  });
});

describe('Turnier, Bank und Abendspiel', () => {
  it('Turnier: Zwischen-den-Spielen-Schritt, keine Halbzeit', () => {
    const st = buildTimeline({ kickoff: '10:00', date: '2027-01-02', tournament: { games: 4, gameMin: 12, end: '15:00' } });
    expect(st.some((s) => s.key === 'between')).toBe(true);
    expect(st.some((s) => s.key === 'half')).toBe(false);
    expect(st.find((s) => s.key === 'cooldown')!.at.getHours()).toBe(15);
  });
  it('Bank: Einwechsel-Schritte', () => {
    const st = buildTimeline({ kickoff: '15:00', date: '2027-01-10', bench: true });
    expect(st.some((s) => s.key === 'subin')).toBe(true);
  });
  it('Abendspiel: Koffein-Hinweis und spätes Essen', () => {
    const st = buildTimeline({ kickoff: '19:30', date: '2027-01-10' });
    expect(st.find((s) => s.key === 'kickoff')!.text).toContain('Koffein');
    expect(st.find((s) => s.key === 'shake')!.text).toContain('5-Minuten-Essen');
    expect(buildTimeline({ kickoff: '15:00', date: '2027-01-10' }).find((s) => s.key === 'kickoff')!.text).not.toContain('Koffein');
  });
});
