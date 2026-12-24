import type { CalendarEvent, CheckIn, Expected, Workout } from '../db/types';
import { shortTitle } from '../ui/videoRules';
import type { LoadContext } from './rules';
import type { PlanDay, PlannedSession } from './weekPlan';

/**
 * Coach-Karte im Cockpit: drei kurze Sätze (Was & Wann, Warum, Ernährung).
 * Formulierungen sind Planungsregeln der App; Ernährung nach Abreu 2021 (Spieltag, auf Trainingstage übertragen),
 * ohne Grammangaben (Nicks Wunsch vom 18.12.).
 */
export interface Briefing {
  /** Kopfzeile der Karte: was heute dran ist, ganz knapp. */
  head: string;
  /** Ein Satz, höchstens 10 Wörter: warum (Nicks Regel vom 20.12.). */
  reason: string;
  what: string; why: string; food: string; sources: string[]; session?: PlannedSession; fixedPlan?: { planId?: string; sessionKey?: string } }

export interface BriefingInput {
  now: Date;
  day: PlanDay;
  ctx: LoadContext;
  checkin?: CheckIn;
  /** Stunden seit der letzten harten Beinbelastung (Spiel, schwere Beineinheit, hartes Teamtraining). */
  hoursSinceHardLegs?: number;
}

const hm = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const weekday = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'long' });
const minus = (iso: string, h: number) => new Date(new Date(iso).getTime() - h * 3600e3);

export function hoursSinceHardLegs(now: Date, events: CalendarEvent[], workouts: Workout[], expected: Map<number, Expected>, typeOf: (e: CalendarEvent) => string): number | undefined {
  const t = now.getTime();
  const times: number[] = [];
  for (const e of events) {
    if (e.cancelled) continue;
    const ty = typeOf(e);
    const hard = ty === 'match' || (ty === 'club_training' && e.id != null && expected.get(e.id) === 'hard');
    if (!hard) continue;
    const end = new Date(e.end || e.start).getTime();
    if (end <= t) times.push(end);
  }
  for (const w of workouts) if (w.finishedAt && w.legLoad === 'high') { const f = new Date(w.finishedAt).getTime(); if (f <= t) times.push(f); }
  if (!times.length) return undefined;
  return Math.floor((t - Math.max(...times)) / 3600e3);
}

const REASON: Record<PlannedSession['kind'], string> = {
  speed: 'Beine frisch ➔ heute Antritt trainieren.',
  legs: 'Genug Abstand zum Spiel ➔ Kraft für die Beine.',
  upper: 'Beine erholen sich ➔ heute Oberkörper.',
  zone2: 'Lockere Grundlage, schont die Beine.',
  core: 'Stabiler Rumpf für Zweikampf, kostet kaum Erholung.',
  prehab: 'Knie, Knöchel und Leiste robust halten.',
  mobility: 'Locker bleiben ohne neue Ermüdung.',
} as Record<PlannedSession['kind'], string>;

const sleptWell = (c?: CheckIn) => !!c && ((c.sleepHours ?? 0) >= 8 || (c.sleepQuality ?? 0) >= 4);

function whyFor(s: PlannedSession, inp: BriefingInput): string {
  const { ctx, day, hoursSinceHardLegs: h } = inp;
  const dtm = ctx.day.daysToMatch;
  const match = ctx.day.nextMatch;
  const toMatch = match && dtm !== undefined ? `bis zum Spiel am ${weekday(match.start)}` : 'bis zum nächsten Spiel';
  const fresh = h !== undefined && h >= 48 ? `Deine Beine sind seit ${h >= 72 ? 'über 72' : 'über 48'} h ohne harte Belastung${sleptWell(inp.checkin) ? ' und dein Schlaf war gut' : ''}` : sleptWell(inp.checkin) ? 'Dein Schlaf war gut' : '';
  switch (s.kind) {
    case 'speed':
      return `${fresh ? `${fresh}. ` : ''}Schnelligkeit trainierst du am besten ausgeruht, so setzt du den vollen Reiz für deinen Antritt und hast ${toMatch} genug Puffer.`;
    case 'legs':
      return `${dtm !== undefined && dtm >= 3 ? `Noch ${dtm} Tage bis zum Spiel: ` : ''}Kraft für die Beine macht dich stärker im Antritt und im Zweikampf, und bis zum Spiel sind die Beine wieder frisch.`;
    case 'upper':
      return `Oberkörper belastet deine Beine nicht: Du wirst robuster im Zweikampf, während sich die Beine${day.club ? ' fürs Teamtraining' : ''} erholen.`;
    case 'zone2':
      return 'Lockere Ausdauer im Wechsel mit den harten Tagen: Sie baut deine Grundlage auf, ohne die Beine zu ermüden.';
    case 'core':
      return 'Ein stabiler Rumpf hilft dir im Zweikampf und bei Richtungswechseln, und die Einheit kostet kaum Erholung.';
    case 'prehab':
      return '15 Minuten für Knie, Knöchel und Leiste, kurz und ohne große Ermüdung.';
    default:
      return 'Beweglichkeit und Durchblutung ohne neue Ermüdung: So bleibst du locker für die nächste harte Einheit.';
  }
}

function foodFor(inp: BriefingInput): { text: string; sources: string[] } {
  const { ctx, day } = inp;
  const tag = ctx.day.matchdayTag;
  const shake = 'nimm deinen Shake für direkt danach mit';
  if (tag === 'MD' && day.match) {
    return { text: `Hauptmahlzeit gegen ${hm(minus(day.match.start, 3.5))} Uhr (z. B. Nudeln mit Tomatensoße und Hähnchen), 1–2 h vor Anstoß nur noch eine Banane oder Toast mit Honig.`, sources: ['abreu2021nutrition'] };
  }
  if (tag === 'MD-1' || tag === 'MD-2') return { text: 'Speicher füllen: zu jeder Mahlzeit eine große Portion Beilage (Nudeln, Reis, Kartoffeln), Fettiges und viel Rohkost eher sparsam.', sources: ['abreu2021nutrition'] };
  if (tag === 'MD+1' || tag === 'MD+2') return { text: 'Auffüllen und reparieren: zu jeder Mahlzeit Eiweiß (Quark, Eier, Hähnchen) und eine große Portion Beilage, dazu über den Tag verteilt genug trinken.', sources: ['abreu2021nutrition'] };
  if (day.club) {
    const meal = minus(day.club.start, 3.5);
    const mealText = meal.getHours() >= 10 ? `Gegen ${hm(meal)} Uhr eine Mahlzeit mit Beilage (Reis, Nudeln), ` : '';
    return { text: `${mealText}1–2 h vor dem Training höchstens noch eine Banane – und ${shake}.`, sources: ['abreu2021nutrition', 'heuristic'] };
  }
  if (day.sessions.some((s) => !s.done && s.kind !== 'mobility')) return { text: `Normal essen mit Beilage, Gemüse und Eiweiß – und ${shake}.`, sources: ['heuristic'] };
  return { text: 'Ruhetag: viel Gemüse und Obst, Eiweiß zu jeder Mahlzeit.', sources: ['abreu2021nutrition'] };
}

export function coachBriefing(inp: BriefingInput): Briefing {
  const { ctx, day } = inp;
  const rd = ctx.readiness;
  const food = foodFor(inp);
  const club = day.club ? `${hm(new Date(day.club.start))} Uhr` : undefined;
  const sources = new Set<string>(['heuristic', ...food.sources]);
  const cautionShort = rd?.level === 'yellow' ? 'Check-in gelb ➔ Umfang etwas runter.' : rd?.level === 'red' ? 'Check-in rot ➔ heute nur locker.' : '';
  const done = (head: string, reason: string, w: string, why: string, extra: Partial<Briefing> = {}): Briefing => ({ head, reason, what: w, why, food: food.text, sources: [...sources], ...extra });

  if (rd?.noTraining) {
    return done(ctx.day.daysToMatch === 0 ? 'Nicht spielen' : 'Kein Training', 'Krank laut Check-in ➔ erst auskurieren.', ctx.day.daysToMatch === 0 ? 'Nicht spielen und dem Trainer früh Bescheid geben.' : 'Kein Training, auskurieren.',
      'Laut Check-in bist du krank. Ausruhen geht vor, danach steigst du schrittweise wieder ein.');
  }
  if (ctx.day.daysToMatch === 0 && day.match) {
    return done(`Spiel · Anstoß ${hm(new Date(day.match.start))}`, 'Heute zählt nur das Spiel.', `Spiel, Anstoß ${hm(new Date(day.match.start))} Uhr. Aufwärmen nach deinem Spieltag-Ablauf, keine Zusatzeinheit.`,
      'Alles, was du heute machst, soll dich frisch und voller Energie an den Anstoß bringen.');
  }
  const caution = rd?.level === 'yellow' ? ' Dein Check-in zeigt Einschränkungen: Umfang etwas runter, nicht bis zur Ausbelastung.' : rd?.level === 'red' ? ' Dein Check-in zeigt deutliche Warnsignale: heute nur locker.' : '';
  const comeback = ctx.returnAfterBreakDays ? ` Nach ${ctx.returnAfterBreakDays} Tagen Pause: dosiert einsteigen.` : '';

  if (day.fixed) {
    const f = day.fixed;
    if (ctx.day.daysSinceMatch === 1 && f.planId === 'recovery') {
      const min = ctx.lastMatchMinutes;
      const what = f.text.match(/z\. B\. ([^.]+?)\./)?.[1];
      return done(`Regeneration${what ? ` · ${what}` : ''}`, cautionShort || (min != null ? `${min} Spielminuten gestern ➔ heute erholen.` : 'Nach dem Spiel ➔ heute erholen.'), `Regeneration${what ? ` mit ${what}` : ''}. Oberkörper nur, wenn du dich frisch fühlst.`,
        `Nach ${min != null ? `deinen ${min} Spielminuten` : 'dem Spiel'} gestern braucht dein Körper Erholung: Durchblutung statt neuer Reiz, damit du zum nächsten Training wieder spritzig bist.${caution}`,
        { fixedPlan: { planId: f.planId, sessionKey: f.sessionKey } });
    }
    if (ctx.day.daysToMatch === 1) {
      return done(`${f.title}${club ? ` · Abschluss ${club}` : ''}`, 'Morgen Spiel ➔ heute Energie sparen.', `Höchstens ${f.title}${club ? `, dazu Abschlusstraining um ${club}` : ''}.`,
        'Morgen ist Spiel: Heute sparst du Energie, leichte Aktivierung hält dich beweglich.', { fixedPlan: { planId: f.planId, sessionKey: f.sessionKey } });
    }
    return done(f.title, cautionShort || 'Wenig Einsatzzeit ➔ Ausgleich für deine Fitness.', `${f.title}. ${f.text}`, `Gestern wenig Einsatzzeit: Der Ausgleichsreiz sorgt dafür, dass deine Fitness nicht leidet.${caution}`, { fixedPlan: { planId: f.planId, sessionKey: f.sessionKey } });
  }

  const open = day.sessions.filter((s) => !s.done);
  if (open.length) {
    const s = open[0];
    const when = day.club ? (s.planId === 'speed_pre_training' || s.kind === 'prehab' ? ` (direkt vor deinem Teamtraining um ${club})` : `, dazu Teamtraining um ${club}`) : '';
    const more = open[1] ? ` Danach noch: ${open[1].title}.` : '';
    const vid = s.planId.startsWith('video:');
    return done(`${vid ? shortTitle(s.title) : `${s.title} · ${s.minutes} Min`}${day.club && s.planId === 'speed_pre_training' ? ` · vor ${hm(new Date(day.club.start))}` : ''}`, cautionShort || (ctx.returnAfterBreakDays ? 'Nach der Pause ➔ dosiert einsteigen.' : REASON[s.kind] ?? REASON.mobility), `${vid ? s.title : `${s.title}, ${s.minutes} Min`}${when}.${more}`, `${whyFor(s, inp)}${caution}${comeback}`, { session: s });
  }
  if (day.sessions.length) return done('Alles erledigt ✓', 'Gut gemacht ➔ jetzt erholen.', `Erledigt: ${day.sessions.map((s) => s.title).join(', ')}. Gut gemacht.`, 'Jetzt zählt die Erholung, damit du für die nächste Einheit wieder frisch bist.');
  if (day.club) {
    const near = ctx.day.daysToMatch !== undefined && ctx.day.daysToMatch <= 2;
    const pre = day.pre;
    return done(`Teamtraining · ${club}`, cautionShort || (pre ? `Vorher optional ${pre.minutes} Min Aktivierung.` : 'Teamtraining reicht heute als Belastung.'), `Nur Teamtraining um ${club}${pre ? `, vorher optional ${pre.title} (${pre.minutes} Min)` : ', keine Zusatzeinheit'}.`, `Das Teamtraining ist heute deine Belastung${near ? ', so kurz vor dem Spiel braucht es nicht mehr' : ''}.${caution}${comeback}`,
      pre ? { fixedPlan: { planId: pre.planId, sessionKey: pre.sessionKey } } : {});
  }
  return done('Ruhetag', 'Erholung holt dir die Frische zurück.', 'Ruhetag, keine Einheit geplant.', 'Erholung gehört zum Training: Heute holst du dir die Frische für die nächsten Einheiten.');
}
