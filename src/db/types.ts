export type EventType =
  | 'club_training' | 'match' | 'strength' | 'explosive'
  | 'mobility' | 'recovery' | 'other';

export type EventSource = 'spielerplus' | 'ics_file' | 'manual';

export interface CalendarEvent {
  id?: number;
  source: EventSource;
  externalUid?: string;      // UID aus ICS, Schlüssel für Abgleich
  contentHash?: string;      // erkennt Änderungen bei erneutem Import
  type: EventType;
  title: string;
  start: string;             // ISO
  end: string;               // ISO
  location?: string;
  description?: string;
  opponent?: string;
  homeAway?: 'home' | 'away';
  cancelled?: boolean;
  importedAt?: string;
}

/** Eigene Ergänzungen zu importierten Terminen. Originaldaten bleiben unverändert. */
export interface EventOverride {
  id?: number;
  eventId: number;
  typeOverride?: EventType;
  rpe?: number;
  notes?: string;
}

export interface Equipment { id: string; name: string; available: boolean; }
export interface MuscleGroup { id: string; name: string; region: 'upper' | 'lower' | 'core'; }

export interface Profile {
  id: 'me';
  name: string;
  level: string;
  position?: string;
  goals: string[];
}

export interface SyncStatus {
  id: 'spielerplus';
  url?: string;
  lastAttempt?: string;
  lastSuccess?: string;
  lastError?: string;
  importedCount: number;
  /** Zeitpunkt, zu dem GitHub die Daten bei SpielerPlus abgeholt hat. */
  dataTime?: string;
}

export interface Setting { key: string; value: unknown; }
