/**
 * Spieltags-Ablauf ab Anstoß. Mengen aus dem Ernährungskonsens (abreu2021nutrition),
 * Aufwärmen nach FIFA 11+ (fifa11_manual). Uhrzeiten, die der Konsens nicht festlegt, sind App-Vorschläge (heuristic).
 */
export interface MatchInput {
  kickoff: string;          // HH:MM
  date?: string;            // YYYY-MM-DD
  home?: boolean;
  travelMin?: number;       // Anfahrt in Minuten
  meet?: string;            // Treffpunkt HH:MM
  surface?: string;
  weather?: 'normal' | 'cold' | 'hot';
  energy?: number;          // 1 leer … 5 voll
  weightKg?: number;        // nur lokal, für die Trinkmenge
}
export interface Step { at: Date; title: string; text: string; sources: string[]; link?: { to: string; label: string }; key: string; }

const round5 = (n: number) => Math.round(n / 5) * 5;
const add = (d: Date, min: number) => new Date(d.getTime() + min * 60000);
export function parseKickoff(input: MatchInput, base = new Date()): Date {
  const [h, m] = input.kickoff.split(':').map(Number);
  const d = input.date ? new Date(`${input.date}T00:00`) : new Date(base);
  d.setHours(h, m, 0, 0);
  return d;
}

export function buildTimeline(input: MatchInput, base = new Date()): Step[] {
  const ko = parseKickoff(input, base);
  const w = input.weightKg && input.weightKg > 30 && input.weightKg < 150 ? input.weightKg : undefined;
  const ml = (lo: number, hi: number) => (w ? ` Bei ${w} kg etwa ${round5(lo * w)}–${round5(hi * w)} ml.` : '');
  const steps: Step[] = [];
  const s = (key: string, at: Date, title: string, text: string, sources: string[], link?: Step['link']) => steps.push({ key, at, title, text, sources, link });

  const meet = input.meet ? parseKickoff({ ...input, kickoff: input.meet }, base) : undefined;
  const travel = input.travelMin ?? (input.home ? 15 : undefined);
  const arrive = meet ?? add(ko, -75);
  const leave = travel !== undefined ? add(arrive, -travel - 10) : undefined;

  // Frühe Abfahrt: Hauptmahlzeit mindestens 1 h vor dem Losfahren, Snack dann unterwegs (Planungsregel der App).
  const mealAt = leave && add(leave, -60) < add(ko, -210) ? add(leave, -60) : add(ko, -210);
  const snackOnRoad = !!leave && leave < add(ko, -90);
  s('meal', mealAt, 'Hauptmahlzeit', `Leicht verdaulich und kohlenhydratreich: ein halber Teller Beilage (Nudeln, Reis, Kartoffeln oder helles Brot), dazu etwas mageres Eiweiß, wenig Fett und wenig Rohkost. Zum Beispiel ein großer Teller Nudeln mit Tomatensoße und etwas Hähnchen.${mealAt < add(ko, -210) ? ' Früher als sonst, weil du früh losfährst.' : ' 3–4 h vor Anstoß ist ein App-Vorschlag; der Konsens nennt keinen festen Zeitpunkt.'}`, ['abreu2021nutrition', 'athletesplate', 'heuristic']);
  s('drink', add(ko, -150), 'Trinken in kleinen Portionen', `In den 2–3 h vor dem Spiel 5–7 ml pro kg Körpergewicht, verteilt.${ml(5, 7)} Beim Aufwärmen weiter trinken.`, ['abreu2021nutrition']);
  if (leave) s('leave', leave, input.home ? 'Losfahren (Heimspiel)' : 'Losfahren (Auswärtsspiel)', `Anfahrt ${travel} Min plus 10 Min Puffer. Tasche: siehe Packliste weiter unten.`, ['heuristic']);
  s('snack', add(ko, -90), snackOnRoad ? 'Snack unterwegs' : 'Snack vor dem Spiel', `1–2 h vor Anstoß etwas Schnelles, z. B. 1 Banane, 2 Reiswaffeln mit Honig oder ein Müsliriegel.${snackOnRoad ? ' Pack ihn ein und iss ihn auf der Fahrt.' : ''} Das ist dein Snack des Tages.`, ['abreu2021nutrition'], { to: '/nutrition', label: 'Snack-Ideen' });
  if (meet) s('meet', meet, 'Treffpunkt', 'Ab hier gilt der Ablauf des Teams.', []);
  s('check', arrive, 'Beschwerden-Check', 'Kurz durchgehen, ob du schmerzfrei sprinten, stoppen und schießen kannst (siehe unten). Gesundheit geht vor: Bei Warnzeichen nicht spielen und dem Trainer Bescheid geben.', ['heuristic']);
  s('activate', add(ko, -45), 'Eigene Aktivierung (5 Min)', 'Locker einlaufen und ein paar Übungen aus dem Lauf-ABC (Skippings, Anfersen), dazu Hüftmobilität. Danach Team-Aufwärmen.', ['heuristic'], { to: '/training/plan/running_technique', label: 'Lauf-ABC' });
  s('warmup', add(ko, -35), 'Aufwärmen: FIFA 11+ Teil 1 und 3', 'Vor Spielen laut Handbuch nur die Laufübungen: Teil 1 (ca. 8 Min) zu Beginn, Teil 3 (ca. 2 Min) am Ende. Wenn das Team ein eigenes Programm hat, gilt das.', ['fifa11_manual']);
  s('kickoff', ko, 'Anstoß', 'Im Spiel: dein isotonisches Getränk (auf dem Etikett 6–8 % Kohlenhydrate).', ['abreu2021nutrition']);
  s('half', add(ko, 45), 'Halbzeit', 'Wasser oder isotonisches Getränk. Wenn du magst, eine Halbzeit-Portion Datteln, Gummibärchen oder 1 Gel (Mengen unter Ernährung → Während Spiel und Lauf). Bei Kälte Jacke an.', ['abreu2021nutrition']);
  const end = add(ko, 105);
  s('cooldown', end, 'Abpfiff: Auslaufen', '5–10 Min locker auslaufen und leichte Mobility. Blackroll lieber am Abend oder am Tag danach.', ['heuristic'], { to: '/mobility', label: 'Mobility' });
  s('shake', add(end, 15), 'Proteinshake und etwas Kohlenhydratreiches', 'Dein Proteinshake, dazu z. B. 1 Banane oder ein belegtes Brötchen. Danach eine normale Mahlzeit nach Teller-Regel (halber Teller Beilage).', ['abreu2021nutrition', 'athletesplate']);
  s('rehydrate', add(end, 30), 'Nachtrinken', 'Pro kg Gewichtsverlust etwa 1,5 l, am besten innerhalb von 2–4 h. Dafür vor und nach dem Spiel wiegen.', ['abreu2021nutrition']);
  return steps.sort((a, b) => a.at.getTime() - b.at.getTime());
}
