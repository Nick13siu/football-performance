/** Offene Einträge für das Cockpit: was fehlt, damit Empfehlungen und Auswertungen funktionieren. */
export interface OpenEntry { id: string; text: string; to: string; label: string }
export interface OpenInput {
  now: Date;
  checkinToday: boolean;
  unratedTeamEvents: number;
  profile?: { bodyWeightKg?: number; heightCm?: number; position?: string };
  paceBase: boolean;
  lastTestDate?: string;
  vacation: boolean;
  /** Läuft gerade die Pause (Winter/Urlaub)? Dann keine Test-Erinnerung. */
  inBreak: boolean;
}

export function openEntries(i: OpenInput): OpenEntry[] {
  const out: OpenEntry[] = [];
  if (!i.checkinToday && i.now.getHours() >= 5) out.push({ id: 'checkin', text: 'Check-in von heute', to: '/health?focus=checkin', label: 'Check-in' });
  if (i.unratedTeamEvents > 0) out.push({ id: 'team', text: `${i.unratedTeamEvents === 1 ? 'Ein Vereinstermin ist' : `${i.unratedTeamEvents} Vereinstermine sind`} noch nicht bewertet (Minuten und Anstrengung)`, to: '/?focus=team', label: 'Bewerten' });
  const missing = [!i.profile?.bodyWeightKg && 'Gewicht', !i.profile?.heightCm && 'Größe', !i.profile?.position && 'Position'].filter(Boolean);
  if (missing.length) out.push({ id: 'profile', text: `Profil: ${missing.join(', ')} fehlt`, to: '/settings?focus=profile', label: 'Profil' });
  if (!i.paceBase) out.push({ id: 'pace', text: 'Pace-Basis (z. B. Köhlbrandbrückenlauf) für deine Lauftempos', to: '/training/run?focus=pace', label: 'Pace eintragen' });
  const testAge = i.lastTestDate ? Math.floor((i.now.getTime() - new Date(i.lastTestDate).getTime()) / 864e5) : undefined;
  if (!i.vacation && !i.inBreak && (testAge === undefined || testAge > 42)) out.push({ id: 'tests', text: testAge === undefined ? 'Noch keine Tests eingetragen (Startwert für die Vorbereitung)' : `Letzte Tests vor ${testAge} Tagen (alle 4–6 Wochen)`, to: '/progress?focus=tests', label: 'Tests' });
  return out;
}
