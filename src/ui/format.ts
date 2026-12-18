import type { EventType } from '../db/types';
export const TYPE_LABEL: Record<EventType, string> = {
  club_training: 'Vereinstraining', match: 'Spiel', strength: 'Krafttraining', explosive: 'Explosivkraft',
  mobility: 'Mobility', recovery: 'Regeneration', exam: 'Klausur/Prüfung', other: 'Sonstiges',
};
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
export const fmtDateTime = (iso: string) => `${fmtDay(iso)}, ${fmtTime(iso)} Uhr`;
export function countdown(iso: string, now = new Date()) {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return 'läuft / vorbei';
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d} T ${h} Std` : `${h} Std ${Math.floor((ms % 3600000) / 60000)} Min`;
}
