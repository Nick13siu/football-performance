import { describe, expect, it } from 'vitest';
import picks from '../content/playlistPicks.json';
import videos from '../content/videos.json';
import { pickArea, textArea, VIDEO_AREAS } from '../src/engine/videoAreas';

describe('Videos nach Bereichen (Nick, 24.12.)', () => {
  it('jedes Playlist-Video hat genau einen Bereich', () => {
    const ids = VIDEO_AREAS.map((a) => a.id);
    for (const p of picks.picks) expect(ids).toContain(pickArea(p as never));
  });
  it('Nick 24.12.: Knie → Beine, HIIT → Cardio, Bauch/Rücken/Arme → Oberkörper', () => {
    const area = (n: number) => pickArea(picks.picks.find((p) => p.n === n) as never);
    for (const n of [6, 17, 48]) expect(area(n)).toBe('legs');
    for (const n of [10, 37, 16, 28, 41, 42]) expect(area(n)).toBe('cardio');
    for (const n of [1, 9, 25, 36, 38, 44, 35, 8]) expect(area(n)).toBe('upper');
  });
  it('Klimmzug-Videos landen bei Oberkörper, Lauf-Videos bei Cardio', () => {
    expect(pickArea({ use: ['pullup_program', 'muscle:back'] })).toBe('upper');
    expect(pickArea({ use: ['run_football', 'running'] })).toBe('cardio');
  });
  it('kuratierte Kategorien werden zugeordnet', () => {
    expect(textArea('Brust')).toBe('upper');
    expect(textArea('Core')).toBe('upper');
    expect(textArea('Beine')).toBe('legs');
    expect(textArea('HIIT')).toBe('cardio');
    expect(textArea('Schnelligkeit')).toBe('speed');
    expect(textArea('Regeneration und Dehnen')).toBe('mobility');
    expect(textArea('Motivation')).toBe('more');
    for (const c of videos) expect(VIDEO_AREAS.map((a) => a.id)).toContain(textArea(c.category));
  });
});
