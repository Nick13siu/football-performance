/** Videos nach Bereichen (Nick, 24.12.: Playlist und eigene Videos komplett in Kategorien aufteilen). */
export type VideoArea = 'upper' | 'legs' | 'cardio' | 'speed' | 'full' | 'mobility' | 'more';
export const VIDEO_AREAS: { id: VideoArea; name: string; icon: string }[] = [
  { id: 'upper', name: 'Oberkörper & Rumpf', icon: '💪' },
  { id: 'legs', name: 'Beine & Knie', icon: '🦵' },
  { id: 'cardio', name: 'Cardio & HIIT', icon: '🔥' },
  { id: 'speed', name: 'Speed & Explosiv', icon: '⚡' },
  { id: 'full', name: 'Ganzkörper', icon: '🏋️' },
  { id: 'mobility', name: 'Mobility', icon: '🧘' },
  { id: 'more', name: 'Motivation & Mehr', icon: '✨' },
];

const KIND_AREA: Record<string, VideoArea> = { upper: 'upper', legs: 'legs', core: 'upper', zone2: 'cardio', speed: 'speed', mobility: 'mobility' };

/** Playlist-Video: nach Planer-Art, sonst nach Verwendung (Klimmzüge → Oberkörper, Laufen → Cardio, Beine → Beine). */
export function pickArea(p: { kind?: string; use: string[]; area?: string }): VideoArea {
  if (p.area && VIDEO_AREAS.some((a) => a.id === p.area)) return p.area as VideoArea;
  if (p.kind && KIND_AREA[p.kind]) return KIND_AREA[p.kind];
  if (p.use.includes('pullup_program') || p.use.includes('muscle:back')) return 'upper';
  if (p.use.includes('running')) return 'cardio';
  if (p.use.includes('muscle:legs')) return 'legs';
  return 'more';
}

/** Freie Kategorie (eigene Videos, kuratierte Liste) per Stichwort einem Bereich zuordnen. */
export function textArea(category: string): VideoArea {
  const c = category.toLowerCase();
  if (/core|rumpf|bauch|abs/.test(c)) return 'upper';
  if (/ober|brust|rücken|schulter|bizeps|trizeps|push|pull|klimm|arm/.test(c)) return 'upper';
  if (/bein|leg|squat|kniebeuge/.test(c)) return 'legs';
  if (/lauf|run|cardio|hiit|peloton|zone|ausdauer|muay|box/.test(c)) return 'cardio';
  if (/ganzkörper|full/.test(c)) return 'full';
  if (/speed|schnell|sprint|plyo|sprung|aufwärm|athletik/.test(c)) return 'speed';
  if (/mobil|dehn|stretch|yoga|regener|stabil/.test(c)) return 'mobility';
  return 'more';
}
