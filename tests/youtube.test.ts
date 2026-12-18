import { describe, it, expect } from 'vitest';
import { parseYouTube } from '../src/engine/youtube';
import picks from '../content/playlistPicks.json';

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
});
