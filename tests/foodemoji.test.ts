import { describe, expect, it } from 'vitest';
import snacks from '../content/snacks.json';
import { foodEmoji } from '../src/ui/foodEmoji';

describe('Lebensmittel-Bilder (Nick, 24.12.)', () => {
  it('ordnet typische Lebensmittel zu', () => {
    expect(foodEmoji('1 Banane')).toBe('🍌');
    expect(foodEmoji('Skyr mit Beeren')).toBe('🥣');
    expect(foodEmoji('Reiswaffeln mit Honig')).toBe('🍘');
    expect(foodEmoji('Rührei')).toBe('🥚');
    expect(foodEmoji('Unbekanntes')).toBe('🍽️');
  });
  it('die meisten Snack-Optionen bekommen ein Bild', () => {
    const opts = (snacks.situations as { options: string[] }[]).flatMap((s) => s.options);
    const hit = opts.filter((o) => foodEmoji(o) !== '🍽️').length;
    expect(hit / opts.length).toBeGreaterThan(0.7);
  });
});
