import { describe, it, expect } from 'vitest';
import { DEFAULT_PERSONAL, packingList, timelineIcs } from '../src/engine/packing';

describe('Packliste', () => {
  it('Zusätze nach Wetter, Platz und Auswärtsspiel', () => {
    const hot = packingList({ weather: 'hot', surface: 'grass_dry', home: true }, DEFAULT_PERSONAL).map((i) => i.label);
    expect(hot.some((l) => l.includes('Sonnencreme'))).toBe(true);
    expect(hot.some((l) => l.includes('Stollenschlüssel'))).toBe(false);
    const wetAway = packingList({ weather: 'cold', surface: 'grass_wet', home: false }, DEFAULT_PERSONAL).map((i) => i.label);
    expect(wetAway.some((l) => l.includes('Sonnencreme'))).toBe(false);
    expect(wetAway.some((l) => l.includes('Stollenschlüssel'))).toBe(true);
    expect(wetAway.some((l) => l.includes('Duschzeug'))).toBe(true);
    expect(wetAway.some((l) => l.includes('Handschuhe'))).toBe(true);
  });
  it('Kalenderdatei hat je Schritt einen Termin mit Erinnerung und gefaltete Zeilen', () => {
    const at = new Date('2026-12-20T13:00:00Z');
    const ics = timelineIcs([{ key: 'a', at, title: 'Anstoß', text: 'x'.repeat(200) }, { key: 'b', at, title: 'Snack; Banane, Riegel', text: 'y' }], new Date('2026-12-18T10:00:00Z'));
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(2);
    expect(ics.match(/BEGIN:VALARM/g)?.length).toBe(2);
    expect(ics).toContain('DTSTART:20261220T130000Z');
    expect(ics).toContain('Snack\\; Banane\\, Riegel');
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});
