export type EventType =
  | 'club_training' | 'match' | 'strength' | 'explosive'
  | 'mobility' | 'recovery' | 'exam' | 'other';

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
  /** Eigene Termine: wie stark die Beine belastet werden (z. B. Schulsport, Volkslauf). */
  legLoad?: Load;
  cancelled?: boolean;
  /** Vergangener Termin, den SpielerPlus nicht mehr liefert (nur dieses Gerät, wird nicht abgeglichen). */
  gone?: boolean;
  /** Grund, warum die App den Termin ignoriert (Vereinspause oder eigene Absage). */
  skipReason?: string;
  importedAt?: string;
}

/** Eigene Ergänzungen zu importierten Terminen. Originaldaten bleiben unverändert. */
export interface EventOverride {
  id?: number;
  eventId: number;
  typeOverride?: EventType;
  /** Von dir abgesagt (z. B. Spiel entfällt, Training fällt aus), SpielerPlus bleibt unverändert. */
  cancelled?: boolean;
  rpe?: number;
  notes?: string;
  /** Erwartete Intensität eines Vereinstrainings aus dem Wochen-Briefing, bis die echte Anstrengung eingetragen ist. */
  expected?: Expected;
}
export type Expected = 'light' | 'normal' | 'hard';

export interface Equipment { id: string; name: string; available: boolean; }
export interface MuscleGroup { id: string; name: string; region: 'upper' | 'lower' | 'core'; }

export interface Profile {
  id: 'me';
  name: string;
  level: string;
  position?: string;
  bodyWeightKg?: number;
  heightCm?: number;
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

export type Load = 'none' | 'low' | 'medium' | 'high';
export type MethodKey = 'h' | 'i' | 'e' | 'p' | 'c' | 'r' | 'm';
export type Evidence = 'gut' | 'moderat' | 'begrenzt';

export interface Dose { sets: string; reps: string; rest: string; intensity: string; }

export interface Exercise {
  id: string;
  name: string;
  primary: string[];
  secondary: string[];
  equipment: string[];
  methods: Partial<Record<MethodKey, Dose>>;
  difficulty: 1 | 2 | 3;
  legLoad: Load;
  impact: 'none' | 'low' | 'high';
  goal: string;
  steps: string[];
  mistakes: string[];
  cues: string[];
  progression: string[];
  sources: string[];
  evidence: Evidence;
  unit: 'reps' | 'time' | 'distance' | 'run';
  media?: { type: 'image' | 'video'; src: string };
  /** Video mit Zeitstempel (z. B. Kapitel aus einem YouTube-Video). */
  video?: { id: string; start?: number; title: string };
  /** Standard-Pace-Zone für Laufformen. */
  zone?: 'E' | 'M' | 'HM' | 'T' | 'I' | 'R' | 'MAX';
}

/** Block eines Planpunkts: Belastungsvorlage (src/engine/loadPresets.ts) oder Aufwärmen/Ausdauer/Mobility. */
export type ItemLoad = 'hyp' | 'ik' | 'contrast' | 'plyo' | 'sprint' | 'ke' | 'iso' | 'warmup' | 'endurance' | 'mobility';
export interface PlanItem {
  exerciseId: string; sets: number; reps: string; rest: string; note?: string;
  load?: ItemLoad;
  /** Fällt bei wenig Zeit zuerst weg. */
  optional?: boolean;
  /** Bodenkontakte pro Satz, wenn die Wdh. sie nicht direkt angeben. */
  contacts?: number;
}
export interface PlanSession { key: string; name: string; legLoad?: Load; items: PlanItem[]; /** Dauer dieser Einheit, wenn sie von der Plan-Dauer abweicht. */ durationMin?: number; /** Video aus der Playlist als Grundlage (Nick, 24.12.), Übungen ergänzen es. */ video?: number }
export interface Plan {
  id: string;
  name: string;
  method: 'hypertrophy' | 'explosive' | 'core' | 'recovery' | 'endurance' | 'prevention';
  goal: string;
  durationMin: number;
  intensity: 'niedrig' | 'mittel' | 'hoch';
  legLoad: Load;
  impact: 'none' | 'low' | 'high';
  recovery: string;
  sources: string[];
  sessions: PlanSession[];
  /** Optionale Mitmach-Videos (YouTube-IDs aus content/videos.json). */
  videos?: string[];
  /** Filter-Chip auf der Plan-Seite. */
  category?: 'kraft' | 'speed' | 'schutz' | 'ausdauer';
  /** Eingeklappte Gruppe: ohne Verein oder weitere Pläne. */
  group?: 'offseason' | 'more';
  /** Zusammengelegt: bleibt für den Verlauf, wird nicht mehr angezeigt. */
  hidden?: boolean;
  mergedInto?: string;
  /** Von Nick am 24.12. aussortiert: nicht mehr auf der Pläne-Seite, Planer darf ihn weiter nutzen. */
  archived?: boolean;
  /** Grund, warum die Belastungsvorlagen hier nicht gelten. */
  presetExempt?: string;
  /** Verwandte Pläne, direkt verlinkt (z. B. Klimmzug-Stufen bei Oberkörper Aufbau). */
  related?: string[];
  /** Baukasten: Seite #/training/diy/<diy> statt Planseite. */
  diy?: 'upper' | 'legs' | 'core' | 'speed' | 'prehab' | 'zone2';
  /** Einheiten sind feste Versionen nach Dauer (15/30/45, U = Urlaub). */
  versions?: boolean;
  /** Festes Wochentraining (jede Woche gleich). */
  weekly?: boolean;
  /** Ergänzungsplan: nicht durch die Wochentrainings abgedeckt. */
  extra?: boolean;
  /** Videos aus der Playlist als Alternative je Einheit (n = Nummer in playlistPicks; sessions fehlt = alle). */
  videoPicks?: { n: number; sessions?: string[]; label?: string }[];
}

export interface Source {
  id: string; authors: string; title: string; journal: string; year: number;
  doi?: string; url?: string; type: string; supports: string; evidence: Evidence;
}

export interface Workout {
  id?: number;
  planId?: string;
  sessionKey?: string;
  title: string;
  target?: string;      // Vorgabe, z. B. aus dem Laufplan
  /** Angepasste Planpunkte (Zeit, Ampel, Ort), falls abweichend vom Plan. */
  items?: PlanItem[];
  /** Videos als Basis (DIY-Rahmen, Nick 24.12.). */
  videos?: number[];
  startedAt: string;
  finishedAt?: string;
  durationMin?: number;
  rpe?: number;          // Session-RPE 1–10
  notes?: string;
  legLoad: Load;
  impact: 'none' | 'low' | 'high';
}

export interface SetLog {
  id?: number;
  workoutId: number;
  exerciseId: string;
  setIndex: number;
  reps?: number;
  weightKg?: number;
  seconds?: number;
  meters?: number;
  rir?: number;
  done: boolean;
}

export interface RunItem { exerciseId: string; label: string; amount: string; intensity: string; note?: string; zone?: 'E' | 'M' | 'HM' | 'T' | 'I' | 'R' | 'MAX'; }
export interface RunPlan {
  id: string; name: string; prerequisites: string; principles: string[];
  sources: string[]; evidence: Evidence;
  weeks: { n: number; focus: string; runs: RunItem[] }[];
}

/** Täglicher Check-in. Bleibt nur auf dem Gerät (IndexedDB), geht nie ins Repo. */
export type Illness = 'none' | 'above' | 'below' | 'fever';
export type Complaint = 'back' | 'knee' | 'ankle' | 'groin' | 'hamstring' | 'head' | 'other';
export interface CheckIn {
  date: string;            // lokales Datum YYYY-MM-DD
  sleepHours?: number;
  sleepQuality?: number;   // 1 sehr schlecht … 5 sehr gut
  fatigue?: number;        // 1 frisch … 5 sehr müde
  soreness?: number;       // 1 kein … 5 starker Muskelkater
  wellbeing?: number;      // 1 schlecht … 5 sehr gut
  load?: number;           // Belastung gestern: 1 keine … 5 sehr hoch
  illness: Illness;
  complaints: Complaint[];
  pain?: number;           // stärkster Schmerz 0–10
  restingHr?: number;      // Ruhepuls morgens (optional, z. B. von der Uhr)
  /** Heute voraussichtlich viel sitzen (Schule, Lernen). */
  sitting?: boolean;
  savedAt: string;
}

/** Ergebnis eines Leistungstests (nur lokal). value: Sekunden, cm, Wdh. oder kg je nach Test. */
export interface TestResult { id?: number; testId: string; date: string; value: number; left?: number; right?: number; note?: string }

/** Belastung nach Vereinstraining oder Spiel (nur lokal): Minuten × Anstrengung = Session-RPE-Last (Foster 2001). */
export interface TeamLoad { eventId: number; date: string; kind: 'match' | 'club_training'; minutes: number; rpe: number; savedAt: string }

/** Eigenes Rezept (nur auf dem Gerät gespeichert, im Backup enthalten). */
export interface MyRecipe {
  id?: number;
  title: string;
  /** Wofür: Snack-Situationen (pre_match, md_minus_1, post, pre_training, rest) und/oder 'meal' (Hauptmahlzeit). */
  tags: string[];
  servings?: number;
  prepMin?: number;
  /** Je Zeile eine Zutat mit Menge, z. B. "100 g Haferflocken" oder "1 Banane". */
  ingredients: string[];
  steps: string[];
  notes?: string;
  /** Herkunft, z. B. Buchtitel und Seite. */
  source?: string;
  /** Foto als verkleinertes JPEG (data-URL), damit es im Backup mitkommt. */
  photo?: string;
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}
