import { describe, it, expect } from 'vitest';
import muscleGroups from '../content/muscleGroups.json';
import { parseYouTube } from '../src/engine/youtube';
import picks from '../content/playlistPicks.json';
import plans from '../content/plans.json';

describe('YouTube-Links', () => {
  it('liest geteilte Links', () => {
    expect(parseYouTube('https://youtu.be/kic4EeXOfNw?si=abc')).toEqual({ id: 'kic4EeXOfNw', start: undefined });
    expect(parseYouTube('https://www.youtube.com/watch?v=kic4EeXOfNw&list=PLx&t=90')).toEqual({ id: 'kic4EeXOfNw', start: 90 });
    expect(parseYouTube('https://m.youtube.com/watch?v=kic4EeXOfNw&t=1m30s')?.start).toBe(90);
    expect(parseYouTube('https://youtube.com/shorts/kic4EeXOfNw')?.id).toBe('kic4EeXOfNw');
    expect(parseYouTube('youtube.com/watch?v=kic4EeXOfNw')?.id).toBe('kic4EeXOfNw');
    expect(parseYouTube('https://example.com/watch?v=kic4EeXOfNw')).toBeNull();
    expect(parseYouTube('https://youtube.com/playlist?list=PLD1wLiCIfVNvJl1X2YHMpQKC81N2uXgK0')).toBeNull();
  });
  it('Playlist-Auswahl hat Titel, Kategorie und Begründung', () => {
    for (const p of picks.picks) { expect(p.title.length).toBeGreaterThan(5); expect(p.category).toBeTruthy(); expect(p.why).toBeTruthy(); }
  });
  it('alle 46 Playlist-Videos sind eingeordnet, Plan-Bezüge existieren', () => {
    expect(picks.picks.length).toBe(46);
    expect(new Set(picks.picks.map((p) => p.n)).size).toBe(46);
    const ids = new Set((plans as { id: string }[]).map((p) => p.id));
    const contexts = /^(phase:(break|prep)|symptom:\w+|mobility|motivation|nutrition|running|sitting|vacation)$/;
    const muscles = new Set((muscleGroups as { id: string }[]).map((m) => `muscle:${m.id}`));
    for (const p of picks.picks) {
      expect(picks.order).toContain(p.category);
      for (const u of p.use) expect(ids.has(u) || contexts.test(u) || muscles.has(u)).toBe(true);
      if (/[а-яА-Я]/.test(p.title)) expect((p as { titleDe?: string }).titleDe).toBeTruthy();
    }
  });
});
