import type { CheckIn, Complaint } from '../db/types';

/**
 * Regenerationsstatus aus dem täglichen Check-in. Läuft lokal, transparent, ohne Diagnose.
 * Quellen: Krankheitsregel (mayo_illness, nhs_fever), Schlaf (walsh2021sleep), Selbstangaben (saw2016monitoring),
 * Muskelkater (cheung2003doms). Die Schwellen (z. B. „ab 4 von 5“) sind eigene Festlegungen (heuristic).
 */
export type ReadinessLevel = 'green' | 'yellow' | 'red' | 'sick';
export interface ReadinessFactor { text: string; effect: 'ok' | 'caution' | 'avoid'; sources: string[]; }
export interface Readiness {
  level: ReadinessLevel;
  factors: ReadinessFactor[];
  noTraining: boolean;
  maxIntensity: 'hoch' | 'mittel' | 'niedrig';
  avoidLegHeavy: boolean;
  avoidImpact: boolean;
  returnAfterIllness: boolean;
  complaints: Complaint[];
}

export const LEVEL_LABEL: Record<ReadinessLevel, string> = { green: 'Bereit', yellow: 'Eingeschränkt', red: 'Nur leicht', sick: 'Krank: Pause' };
export const COMPLAINT_LABEL: Record<Complaint, string> = { back: 'Rücken', knee: 'Knie', ankle: 'Sprunggelenk', groin: 'Leiste/Adduktoren', hamstring: 'Oberschenkel hinten', head: 'Kopfstoß', other: 'Sonstiges' };
const LOWER: Complaint[] = ['knee', 'ankle', 'groin', 'hamstring'];

export function dateKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const isSick = (c?: CheckIn) => !!c && (c.illness === 'fever' || c.illness === 'below');

export interface Antibiotics { active: boolean; endedOn?: string; restDays: number }

const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T12:00').getTime() - new Date(a + 'T12:00').getTime()) / 864e5);

/** Ruhepuls-Abweichung gegenüber dem Schnitt der letzten 14 Tage (mind. 5 Werte). */
export function restingHrDelta(today: CheckIn, previous: CheckIn[]): { avg: number; delta: number } | null {
  if (today.restingHr == null) return null;
  const vals = previous.filter((c) => c.restingHr != null && daysBetween(c.date, today.date) <= 14 && daysBetween(c.date, today.date) > 0).map((c) => c.restingHr!);
  if (vals.length < 5) return null;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { avg, delta: today.restingHr - avg };
}

/** Antibiotika-Regel (Nicks eigene Festlegung): während der Einnahme und restDays Tage danach kein Training. */
export function antibioticsBlock(ab: Antibiotics | undefined, todayKey: string): { blocked: boolean; daysLeft: number; text: string } | null {
  if (!ab) return null;
  if (ab.active) return { blocked: true, daysLeft: ab.restDays, text: `Antibiotika aktiv: kein Training, auch kein leichtes. Nach der letzten Einnahme noch ${ab.restDays} Ruhetage.` };
  if (!ab.endedOn) return null;
  const since = daysBetween(ab.endedOn, todayKey);
  const left = ab.restDays - since;
  if (left > 0) return { blocked: true, daysLeft: left, text: `Antibiotika beendet am ${new Date(ab.endedOn + 'T12:00').toLocaleDateString('de-DE')}: noch ${left} ${left === 1 ? 'Ruhetag' : 'Ruhetage'}, danach schrittweise einsteigen.` };
  if (left > -3) return { blocked: false, daysLeft: 0, text: 'Antibiotika-Pause vorbei: diese Tage nur locker bis mittel einsteigen.' };
  return null;
}

/** @param today Check-in von heute  @param previous Check-ins der letzten 14 Tage (ohne heute) */
export function assessReadiness(today: CheckIn | undefined, previous: CheckIn[] = [], history: string[] = [], antibiotics?: Antibiotics): Readiness | undefined {
  if (!today) return undefined;
  const recent = previous.filter((c) => daysBetween(c.date, today.date) <= 3);
  const f: ReadinessFactor[] = [];
  const r: Readiness = { level: 'green', factors: f, noTraining: false, maxIntensity: 'hoch', avoidLegHeavy: false, avoidImpact: false, returnAfterIllness: false, complaints: today.complaints };
  const cap = (m: 'mittel' | 'niedrig') => { if (m === 'niedrig' || r.maxIntensity === 'hoch') r.maxIntensity = m; };

  if (isSick(today)) {
    r.noTraining = true;
    f.push({ effect: 'avoid', text: today.illness === 'fever'
      ? 'Fieber oder Frieren/Schüttelfrost: heute kein Training und kein Spiel. Ausruhen und viel trinken.'
      : 'Beschwerden unterhalb des Halses (Brust, starker Husten, Magen-Darm, Gliederschmerzen): heute kein Training.', sources: ['mayo_illness', 'nhs_fever'] });
  } else if (today.illness === 'above') {
    cap('niedrig'); r.avoidImpact = true;
    f.push({ effect: 'caution', text: 'Nur Beschwerden oberhalb des Halses ohne Fieber: höchstens locker, Intensität und Dauer senken.', sources: ['mayo_illness'] });
  } else if (recent.some(isSick)) {
    r.returnAfterIllness = true; cap('mittel');
    f.push({ effect: 'caution', text: 'In den letzten Tagen krank: schrittweise einsteigen, noch keine hochintensive Einheit. Die Dauer der Stufen ist eine Planungsregel der App.', sources: ['mayo_illness', 'heuristic'] });
  }

  // Kopfstoß / Verdacht auf Gehirnerschütterung (Konsens Amsterdam 2022): raus, ärztlich abklären, stufenweise zurück.
  if (today.complaints.includes('head')) {
    r.noTraining = true;
    f.push({ effect: 'avoid', text: 'Kopfstoß oder Verdacht auf Gehirnerschütterung: heute kein Training und kein Spiel, ärztlich abklären lassen. Danach Rückkehr in 6 Stufen, je mindestens 24 h. Warnzeichen unter Beschwerden → Kopfstoß.', sources: ['patricios2023concussion', 'crt6'] });
  } else {
    const lastHead = previous.filter((c) => c.complaints?.includes('head')).map((c) => c.date).sort().pop();
    if (lastHead && daysBetween(lastHead, today.date) <= 14) {
      cap('niedrig'); r.avoidImpact = true; r.avoidLegHeavy = true;
      f.push({ effect: 'caution', text: `Kopfstoß vor ${daysBetween(lastHead, today.date)} Tagen: nur Stufe für Stufe zurück (Alltag, lockeres Rad, Laufen allein, Training ohne Zweikampf, volles Training, Spiel). Volles Training erst ohne Beschwerden und mit ärztlicher Freigabe.`, sources: ['patricios2023concussion'] });
    }
  }

  // Schlafschuld über 3 Nächte (Planungsregel der App, gestützt auf walsh2021sleep und milewski2014sleep).
  const nights = [today, ...[...recent].sort((a, b) => b.date.localeCompare(a.date))].filter((c) => c.sleepHours !== undefined).slice(0, 3);
  if (nights.length === 3 && (today.sleepHours ?? 0) >= 7) {
    const avg = nights.reduce((a, c) => a + (c.sleepHours ?? 0), 0) / 3;
    if (avg < 7) { cap('mittel'); f.push({ effect: 'caution', text: `Die letzten 3 Nächte im Schnitt ${avg.toFixed(1).replace('.', ',')} h Schlaf. Dauerhaft zu wenig Schlaf hängt mit mehr Verletzungen zusammen. Heute keine Ausbelastung, früher ins Bett.`, sources: ['walsh2021sleep', 'milewski2014sleep', 'heuristic'] }); }
  }

  const ab = antibioticsBlock(antibiotics, today.date);
  if (ab?.blocked) {
    r.noTraining = true;
    f.push({ effect: 'avoid', text: `${ab.text} Diese Regel hast du selbst festgelegt; bei Fragen zur Belastung während der Einnahme Ärztin oder Arzt fragen.`, sources: ['heuristic'] });
  } else if (ab) {
    r.returnAfterIllness = true; cap('mittel');
    f.push({ effect: 'caution', text: ab.text, sources: ['heuristic'] });
  }

  const hr = restingHrDelta(today, previous);
  if (hr && hr.delta >= 7) {
    cap(hr.delta >= 10 ? 'niedrig' : 'mittel'); if (hr.delta >= 10) r.avoidImpact = true;
    f.push({ effect: 'caution', text: `Ruhepuls ${today.restingHr} statt im Schnitt ${Math.round(hr.avg)} (+${Math.round(hr.delta)}). Ein erhöhter Ruhepuls kann ein frühes Zeichen für eine Infektion oder Überlastung sein: heute vorsichtig, morgen erneut messen.`, sources: ['mishra2020rhr', 'heuristic'] });
  }

  if (today.sleepHours !== undefined && today.sleepHours < 7) {
    cap('mittel');
    f.push({ effect: 'caution', text: `${today.sleepHours} h Schlaf. Weniger als 7 h gilt (gewohnheitsmäßig) als Risikofaktor. Heute keine Ausbelastung.`, sources: ['walsh2021sleep', 'heuristic'] });
  }
  if (today.sleepQuality !== undefined && today.sleepQuality <= 2) {
    cap('mittel');
    f.push({ effect: 'caution', text: 'Schlecht geschlafen: hohe Intensität heute vorsichtig dosieren.', sources: ['walsh2021sleep', 'heuristic'] });
  }
  if (today.fatigue !== undefined && today.fatigue >= 4) {
    cap('mittel');
    f.push({ effect: 'caution', text: 'Hohe Müdigkeit angegeben. Selbstangaben bilden die Trainingsreaktion gut ab.', sources: ['saw2016monitoring', 'heuristic'] });
  }
  if (today.wellbeing !== undefined && today.wellbeing <= 2) {
    cap('mittel');
    f.push({ effect: 'caution', text: 'Wohlbefinden niedrig: Belastung heute eher senken.', sources: ['saw2016monitoring', 'heuristic'] });
  }
  if (today.soreness !== undefined && today.soreness >= 4) {
    r.avoidLegHeavy = true; r.avoidImpact = true; cap('mittel');
    f.push({ effect: 'caution', text: 'Starker Muskelkater: 1–2 Tage Intensität und Dauer senken oder andere Körperteile trainieren. Keine schweren Bein- oder Sprungeinheiten.', sources: ['cheung2003doms'] });
  }
  if (today.load !== undefined && today.load >= 5) {
    r.avoidLegHeavy = true;
    f.push({ effect: 'caution', text: 'Gestern sehr hohe Belastung: heute keine schwere Beineinheit.', sources: ['heuristic'] });
  }
  const pain = today.pain ?? 0;
  const body = today.complaints.filter((c) => c !== 'head');
  if (body.length) {
    const names = body.map((c) => COMPLAINT_LABEL[c]).join(', ');
    const lower = today.complaints.some((c) => LOWER.includes(c));
    if (lower) { r.avoidImpact = true; if (pain >= 4) r.avoidLegHeavy = true; }
    if (today.complaints.includes('back')) r.avoidLegHeavy = true;
    f.push({ effect: pain >= 6 ? 'avoid' : 'caution', text: `Beschwerden: ${names}${pain ? ` (Schmerz ${pain}/10)` : ''}. Übungen, die schmerzen, weglassen. Warnzeichen im Bereich Beschwerden prüfen.`, sources: ['heuristic'] });
    if (pain >= 6) cap('niedrig');
    const again = today.complaints.filter((c) => history.includes(c));
    if (again.length) f.push({ effect: 'caution', text: `Im Bereich ${again.map((c) => COMPLAINT_LABEL[c]).join(', ')} hattest du früher schon Beschwerden. Lieber früh ärztlich oder physiotherapeutisch abklären als durchspielen.${again.includes('hamstring') ? ' Eine frühere Verletzung hinten am Oberschenkel erhöht das Risiko für eine neue deutlich.' : ''}`, sources: again.includes('hamstring') ? ['green2020hamstring'] : ['heuristic'] });
  }

  const cautions = f.filter((x) => x.effect !== 'ok').length;
  if (r.noTraining) r.level = 'sick';
  else if (pain >= 6 || today.illness === 'above' || cautions >= 3) { r.level = 'red'; cap('niedrig'); r.avoidLegHeavy = true; r.avoidImpact = true; }
  else if (cautions >= 1) r.level = 'yellow';
  if (r.level === 'red' && cautions >= 3 && !f.some((x) => x.text.startsWith('Mehrere'))) f.push({ effect: 'caution', text: 'Mehrere Warnsignale zusammen: heute nur Regeneration oder lockere Bewegung.', sources: ['heuristic'] });
  if (!f.length) f.push({ effect: 'ok', text: 'Keine Einschränkung aus deinem Check-in.', sources: [] });
  return r;
}
