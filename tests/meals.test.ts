import { describe, it, expect } from 'vitest';
import { buildTimeline } from '../src/engine/matchday';
import { matchDayMeals, mealName } from '../src/engine/dayNutrition';

const meal = (kickoff: string, extra = {}) => buildTimeline({ kickoff, date: '2026-12-20', home: true, ...extra } as never).find((s) => s.key === 'meal')!;

describe('Mahlzeiten passen zur Tageszeit', () => {
  it('Anstoß 11 Uhr: Frühstück ohne Nudeln und Reis', () => {
    const m = meal('11:00');
    expect(m.title).toContain('Frühstück');
    expect(m.text).not.toMatch(/Nudeln|Reis/);
    expect(m.text).toMatch(/Haferflocken|Brötchen|Toast/);
  });
  it('Anstoß 15 Uhr: Mittagessen mit Nudeln', () => {
    const m = meal('15:00');
    expect(m.title).toContain('Mittagessen');
    expect(m.text).toMatch(/Nudeln/);
  });
  it('Anstoß 19:30: Mahlzeit am Nachmittag, danach Abendessen', () => {
    expect(meal('19:30').title).toContain('Nachmittag');
    const shake = buildTimeline({ kickoff: '19:30', date: '2026-12-20', home: true } as never).find((s) => s.key === 'shake')!;
    expect(shake.text).toContain('Abendessen');
  });
  it('Turnier 9 Uhr: sehr früh, Hinweis auf kleineres Frühstück', () => {
    const m = meal('09:00');
    expect(m.title).toContain('Frühstück');
    expect(m.text).toContain('Sehr früh');
  });
  it('Ernährungsseite am Spieltag: keine Nudeln zum Frühstück, Reihenfolge stimmt', () => {
    const early = matchDayMeals(new Date('2026-12-20T11:00'));
    expect(early[0]).toMatch(/^Frühstück gegen 07:30/);
    expect(early[0]).not.toMatch(/Nudeln|Reis/);
    expect(early.at(-1)).toContain('Mittagessen');
    const late = matchDayMeals(new Date('2026-12-20T15:00'));
    expect(late[0]).toMatch(/^Frühstück: /);
    expect(late[1]).toMatch(/^Mittagessen gegen 11:30/);
    expect(mealName(new Date('2026-12-20T18:00'))).toBe('Abendessen');
  });
});
