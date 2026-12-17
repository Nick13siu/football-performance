import tipsData from '../../content/tips.json';

export interface Tip { id: string; season: 'winter' | 'summer' | 'all'; title: string; text: string; sources: string[]; }
export type Season = 'winter' | 'summer' | 'transition';

export function seasonOf(d: Date): Season {
  const m = d.getMonth() + 1;
  if (tipsData.seasons.winter.includes(m)) return 'winter';
  if (tipsData.seasons.summer.includes(m)) return 'summer';
  return 'transition';
}

/** Ein Tipp pro Tag: Jahreszeit-Tipps plus ganzjährige, rotierend nach Tag im Jahr. */
export function dailyTip(d = new Date()): Tip {
  const season = seasonOf(d);
  const pool = (tipsData.tips as Tip[]).filter((t) => t.season === 'all' || t.season === season);
  const start = new Date(d.getFullYear(), 0, 0);
  const day = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86400000);
  return pool[day % pool.length];
}
