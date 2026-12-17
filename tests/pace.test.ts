import { describe, expect, it } from 'vitest';
import { equivalentTime, fmtPace, parseTime, vdot, zonesFromRace } from '../src/engine/pace';

describe('Pace-Modell', () => {
  it('VDOT wächst mit schnellerer Zeit', () => {
    expect(vdot(10000, 40 * 60)).toBeGreaterThan(vdot(10000, 45 * 60));
  });
  it('gleichwertige Zeit trifft den Ausgangslauf', () => {
    const v = vdot(12300, 3247);
    expect(Math.abs(equivalentTime(v, 12300) - 3247)).toBeLessThan(1);
  });
  it('Zonen sind sinnvoll geordnet', () => {
    const z = zonesFromRace(12300, 12.3 * 264);
    const mid = (r: [number, number] | null) => (r![0] + r![1]) / 2;
    expect(mid(z.zones.R)).toBeLessThan(mid(z.zones.I));
    expect(mid(z.zones.I)).toBeLessThan(mid(z.zones.T));
    expect(mid(z.zones.T)).toBeLessThan(mid(z.zones.HM));
    expect(mid(z.zones.HM)).toBeLessThan(mid(z.zones.M));
    expect(mid(z.zones.M)).toBeLessThan(z.zones.E![0]);
  });
  it('formatiert und parst', () => {
    expect(fmtPace(264)).toBe('4:24');
    expect(parseTime('54:07')).toBe(3247);
    expect(parseTime('1:38:20')).toBe(5900);
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('5407')).toBe(3247);
    expect(parseTime('13500')).toBe(5700);
    expect(parseTime('54,07')).toBe(3247);
  });
});

import { snackSituation } from '../src/engine/snack';
import type { DayContext } from '../src/engine/dayContext';
describe('Snack-Auswahl', () => {
  const base: DayContext = { date: '2026-12-17', eventsToday: [] };
  it('Spieltag → vor dem Anstoß', () => expect(snackSituation({ ...base, matchdayTag: 'MD' })).toBe('pre_match'));
  it('Tag nach dem Spiel → Erholung', () => expect(snackSituation({ ...base, matchdayTag: 'MD+1' })).toBe('post'));
  it('freier Tag → Ruhetag', () => expect(snackSituation(base)).toBe('rest'));
});
