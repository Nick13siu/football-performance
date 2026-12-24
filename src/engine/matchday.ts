/**
 * Spieltags-Ablauf ab Anstoß. Mengen aus dem Ernährungskonsens (abreu2021nutrition),
 * Aufwärmen nach FIFA 11+ (fifa11_manual). Uhrzeiten, die der Konsens nicht festlegt, sind App-Vorschläge (heuristic).
 */
import { carbMealExample, mealName, preMatchMeal } from './dayNutrition';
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
  /** Bank: Einwechselspieler-Ablauf. */
  bench?: boolean;
  /** Turnier (z. B. Halle): mehrere kurze Spiele. */
  tournament?: { games: number; gameMin: number; end?: string };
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
  const pre = preMatchMeal(ko);
  const mealAt = leave && add(leave, -60) < pre.at ? add(leave, -60) : pre.at;
  const mealTitle = mealAt.getTime() === pre.at.getTime() ? pre.name : mealName(mealAt);
  const snackOnRoad = !!leave && leave < add(ko, -90);
  const early = mealAt.getHours() < 7;
  s('meal', mealAt, `Hauptmahlzeit: ${mealTitle}`, `Leicht verdaulich und kohlenhydratreich, dazu etwas mageres Eiweiß, wenig Fett und wenig Rohkost. Zum Beispiel: ${carbMealExample(mealAt, mealTitle)}${early ? ' Sehr früh? Wenn so früh nichts reingeht, etwas später ein kleineres Frühstück und den Snack davor etwas größer (App-Vorschlag).' : ''}${mealAt < add(ko, -210) ? ' Früher als sonst, weil du früh losfährst.' : ' 3–4 h vor Anstoß ist ein App-Vorschlag; der Konsens nennt keinen festen Zeitpunkt.'}`, ['abreu2021nutrition', 'athletesplate', 'heuristic']);
  s('drink', add(ko, -150), 'Trinken in kleinen Portionen', `In den 2–3 h vor dem Spiel 5–7 ml pro kg Körpergewicht, verteilt.${ml(5, 7)} Beim Aufwärmen weiter trinken.`, ['abreu2021nutrition']);
  if (leave) s('leave', leave, input.home ? 'Losfahren (Heimspiel)' : 'Losfahren (Auswärtsspiel)', `Anfahrt ${travel} Min plus 10 Min Puffer. Tasche: siehe Packliste weiter unten.`, ['heuristic']);
  s('snack', add(ko, -90), snackOnRoad ? 'Snack unterwegs' : 'Snack vor dem Spiel', `1–2 h vor Anstoß etwas Schnelles, z. B. 1 Banane, 2 Reiswaffeln mit Honig oder ein Müsliriegel.${snackOnRoad ? ' Pack ihn ein und iss ihn auf der Fahrt.' : ''} Das ist dein Snack des Tages.`, ['abreu2021nutrition'], { to: '/nutrition', label: 'Snack-Ideen' });
  if (meet) s('meet', meet, 'Treffpunkt', 'Ab hier gilt der Ablauf des Teams.', []);
  s('check', arrive, 'Beschwerden-Check', 'Kurz durchgehen, ob du schmerzfrei sprinten, stoppen und schießen kannst (siehe unten). Gesundheit geht vor: Bei Warnzeichen nicht spielen und dem Trainer Bescheid geben.', ['heuristic']);
  s('activate', add(ko, -45), 'Eigene Aktivierung (5 Min)', 'Locker einlaufen und ein paar Übungen aus dem Lauf-ABC (Skippings, Anfersen), dazu Hüftmobilität. Danach Team-Aufwärmen.', ['heuristic'], { to: '/training/plan/running_technique', label: 'Lauf-ABC' });
  s('warmup', add(ko, -35), 'Aufwärmen: FIFA 11+ Teil 1 und 3', 'Vor Spielen laut Handbuch nur die Laufübungen: Teil 1 (ca. 8 Min) zu Beginn, Teil 3 (ca. 2 Min) am Ende. Wenn das Team ein eigenes Programm hat, gilt das.', ['fifa11_manual']);
  const late = ko.getHours() >= 17;
  const caffeine = late ? ' Abendspiel: ab dem Nachmittag lieber ohne Koffein (Cola, Energydrink, Kaffee, Koffein-Gel), damit du danach schlafen kannst.' : '';
  let end: Date;
  if (input.tournament) {
    const t = input.tournament;
    const games = Math.max(1, Math.min(10, t.games || 1));
    end = t.end ? parseKickoff({ ...input, kickoff: t.end }, base) : add(ko, games * ((t.gameMin || 12) + 30));
    s('kickoff', ko, 'Erstes Spiel', `Turnier mit ${games} Spielen à ${t.gameMin || 12} Min. Im Spiel und dazwischen dein isotonisches Getränk.${caffeine}`, ['abreu2021nutrition']);
    s('between', add(ko, (t.gameMin || 12) + 5), 'Zwischen den Spielen', 'Nach jedem Spiel: ein paar Schlucke trinken, eine kleine Portion essen (½ Banane, 1 Reiswaffel, ein paar Datteln oder Gummibärchen), Jacke an und warm bleiben. 5 Min vor dem nächsten Spiel 2–3 kurze Antritte und Richtungswechsel. Bei langen Pausen (über 1 h) etwas mehr essen, z. B. ein belegtes Brötchen.', ['abreu2021nutrition', 'heuristic']);
  } else {
    end = add(ko, 105);
    s('kickoff', ko, 'Anstoß', `Im Spiel: dein isotonisches Getränk (auf dem Etikett 6–8 % Kohlenhydrate).${caffeine}`, ['abreu2021nutrition']);
    s('half', add(ko, 45), 'Halbzeit', `${input.bench ? 'Mit aufs Feld und mitmachen, wenn sich die Ersatzspieler warm machen. ' : ''}Wasser oder isotonisches Getränk. Wenn du magst, eine Halbzeit-Portion Datteln, Gummibärchen oder 1 Gel (Mengen unter Ernährung → Während Spiel und Lauf). Bei Kälte Jacke an.`, ['abreu2021nutrition']);
    if (input.bench) {
      s('bench', add(ko, 60), 'Auf der Bank: warm bleiben', 'Jacke an. In der 2. Halbzeit etwa alle 10–15 Min 2–3 Min locker bewegen (Traben, Skippings, Hüftkreisen).', ['hills2018substitutes', 'heuristic']);
      s('subin', add(ko, 65), 'Wenn du eingewechselt wirst', '3–5 Min Aktivierung an der Seitenlinie: locker laufen, Ausfallschritte, Beinpendel, dann 2–3 kurze Antritte über 10–15 m. Ein paar Schlucke isotonisches Getränk. Sofort ins Tempo kommen, du bist frischer als die anderen.', ['hills2018substitutes', 'heuristic']);
    }
  }
  s('cooldown', end, 'Abpfiff: Auslaufen', '5–10 Min locker auslaufen und leichte Mobility. Blackroll lieber am Abend oder am Tag danach.', ['heuristic'], { to: '/mobility', label: 'Mobility' });
  s('shake', add(end, 15), 'Proteinshake und etwas Kohlenhydratreiches', `Dein Proteinshake, dazu z. B. 1 Banane oder ein belegtes Brötchen. Danach ${mealName(add(end, 60)) === 'Frühstück' ? 'eine normale Mahlzeit' : `ein ${mealName(add(end, 60)) === 'Mahlzeit am Nachmittag' ? 'Essen am Nachmittag' : mealName(add(end, 60))}`} mit einer großen Portion Beilage (Nudeln, Reis, Kartoffeln).${end.getHours() >= 20 || end.getHours() < 4 ? ' Spät zu Hause? 5-Minuten-Essen: 2–3 Scheiben Brot mit Käse, Ei oder Putenaufschnitt und ein Glas Milch, oder eine Portion Haferflocken mit Milch und Banane.' : ''}`, ['abreu2021nutrition', 'athletesplate']);
  s('rehydrate', add(end, 30), 'Nachtrinken', 'Pro kg Gewichtsverlust etwa 1,5 l, am besten innerhalb von 2–4 h. Dafür vor und nach dem Spiel wiegen.', ['abreu2021nutrition']);
  return steps.sort((a, b) => a.at.getTime() - b.at.getTime());
}
