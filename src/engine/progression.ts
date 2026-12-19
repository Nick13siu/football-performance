import type { Exercise, SetLog } from '../db/types';

/**
 * Progression (doppelte Progression):
 * 1. Wiederholungen innerhalb der Zielspanne steigern.
 * 2. Schaffst du in allen Sätzen 1 Wdh. mehr als die Obergrenze, das Gewicht erhöhen.
 *    ACSM 2009: Last um 2–10 % erhöhen, wenn die aktuelle Last 1–2 Wdh. über dem Ziel geschafft wird.
 * Ohne Gewicht (Körpergewicht, Zeit): nächste Stufe aus der Steigerungsliste der Übung.
 * Schwellen für "senken" sind eine Planungsregel der App.
 */
export interface Range { min: number; max: number; unit: 'reps' | 's' }

export function parseRange(text: string): Range | null {
  const unit: Range['unit'] = /\d\s*s\b/.test(text) ? 's' : 'reps';
  if (/m\b|Min|Lauf|km|Kontakte|Sprünge|Schritte|×/.test(text)) return null;
  const m = text.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (m) return { min: Number(m[1]), max: Number(m[2]), unit };
  const one = text.match(/^\s*(\d+)/);
  return one ? { min: Number(one[1]), max: Number(one[1]), unit } : null;
}

export type SuggestionKind = 'start' | 'increase' | 'hold' | 'reduce' | 'next' | 'maxed';
export interface Suggestion { kind: SuggestionKind; weightKg?: number; target: string; text: string; sources: string[]; /** Ein Satz: Was war ➔ was heute, mit Nutzen. */ short?: string }

const LEGS = ['quads', 'glutes', 'hamstrings', 'calves', 'adductors', 'hip_flexors', 'legs'];
const CORE = ['abs', 'core'];
/** Wofür die Steigerung gut ist (Zweck der Übung, Formulierung der App). */
export function benefit(ex: Exercise): string {
  if (ex.primary.some((m) => LEGS.includes(m))) return 'für mehr Kraft im Antritt und Zweikampf';
  if (ex.primary.some((m) => CORE.includes(m))) return 'für mehr Stabilität im Zweikampf';
  return 'für mehr Kraft im Zweikampf';
}

const fmtKg = (n: number) => `${String(Math.round(n * 10) / 10).replace('.', ',')} kg`;

export interface SuggestOpts {
  /** Tage seit der letzten Einheit dieser Übung. */
  daysSince?: number;
  /** Ältere Einheiten dieser Übung (neueste zuerst, ohne die letzte). */
  earlier?: SetLog[][];
}

/** Wiedereinstieg nach mehr als 14 Tagen Pause (Planungsregel der App). */
export const COMEBACK_DAYS = 14;

/** Fortschritts-Kennzahl einer Einheit: schwerstes Gewicht, dann Summe der Wdh./Sekunden. */
function score(sets: SetLog[]): number {
  const w = Math.max(0, ...sets.map((l) => l.weightKg ?? 0));
  return w * 10000 + sets.reduce((a, l) => a + (l.reps ?? l.seconds ?? 0), 0);
}
/** Drei Einheiten in Folge nicht besser als die davor. */
export function isPlateau(last: SetLog[], earlier: SetLog[][] = []): boolean {
  if (earlier.length < 3 || !last.length) return false;
  const recent = [last, earlier[0], earlier[1]].map(score);
  return Math.max(...recent) <= score(earlier[2]);
}
const PLATEAU = ' Seit 3 Einheiten kein Fortschritt: Reiz wechseln, z. B. 3 s langsam absenken, Pause auf 2 Min. verlängern oder eine Woche mit weniger Sätzen. Planungsregel der App.';

export function suggest(ex: Exercise, repsText: string, last: SetLog[], stepKg = 2, method?: string, maxKg = Infinity, opts: SuggestOpts = {}): Suggestion | null {
  const base = suggestBase(ex, repsText, last, stepKg, method, maxKg);
  if (!base || base.kind === 'start') return base;
  if (opts.daysSince !== undefined && opts.daysSince > COMEBACK_DAYS) {
    const w = base.weightKg !== undefined ? Math.max(...last.filter((l) => l.done).map((l) => l.weightKg ?? 0)) : undefined;
    const back = w ? Math.max(0, Math.round((w * 0.8) / stepKg) * stepKg) : undefined;
    return { kind: 'reduce', weightKg: back, target: base.target, sources: [],
      short: `Du warst ${opts.daysSince} Tage raus ➔ heute bewusst ${back !== undefined && w ? `${fmtKg(back)} (−20 %)` : 'leichter'}, damit du ohne Rückschlag wieder reinkommst.`,
      text: `Wiedereinstieg nach ${opts.daysSince} Tagen Pause: ${back !== undefined && w ? `etwa 20 % leichter (${fmtKg(back)} statt ${fmtKg(w)}), ` : ''}1 Satz weniger und mit 2–3 Wdh. Reserve. Nächstes Mal geht es normal weiter. Planungsregel der App.` };
  }
  if (base.kind !== 'increase' && base.kind !== 'next' && isPlateau(last, opts.earlier)) return { ...base, short: 'Seit 3 Einheiten kein Fortschritt ➔ heute den Reiz wechseln: 3 s langsam absenken oder längere Pause.', text: base.text + PLATEAU };
  return base;
}

function suggestBase(ex: Exercise, repsText: string, last: SetLog[], stepKg: number, method?: string, maxKg = Infinity): Suggestion | null {
  if (ex.unit === 'run' || ex.unit === 'distance') return null;
  const r = parseRange(repsText);
  if (!r) return null;
  const unitWord = r.unit === 's' ? 's' : 'Wdh.';
  const span = r.min === r.max ? `${r.max} ${unitWord}` : `${r.min}–${r.max} ${unitWord}`;
  const usesWeight = ex.equipment.includes('dumbbells');
  const explosive = method === 'e';
  const done = last.filter((l) => l.done);
  if (done.length === 0) {
    return usesWeight
      ? { kind: 'start', target: span, sources: ['zourdos2016rir'], short: `Erste Einheit ➔ Startgewicht finden, bei dem ${r.max} ${unitWord} mit 2–3 Wdh. Reserve klappen.`, text: `Startgewicht finden: so wählen, dass du ${r.max} ${unitWord} mit noch 2–3 Wdh. Reserve schaffst${Number.isFinite(maxKg) ? ` (höchstens ${fmtKg(maxKg)})` : ''}. Das Gewicht trägst du ein, ab dann rechnet die App weiter.` }
      : { kind: 'start', target: span, sources: [], short: `Erste Einheit ➔ ${span} sauber, dann steigert die App.`, text: `Ziel: ${span} sauber. Danach schlägt die App die Steigerung vor.` };
  }
  const val = (l: SetLog) => (r.unit === 's' ? l.seconds : l.reps) ?? 0;
  const weights = done.map((l) => l.weightKg).filter((w): w is number => w != null && w > 0);
  if (weights.length > 0) {
    const w = Math.max(...weights);
    const top = done.filter((l) => l.weightKg === w);
    const vals = top.map(val);
    if (explosive) return { kind: 'hold', weightKg: w, target: span, sources: [], short: `Schnellkraft ➔ ${fmtKg(w)} halten, jede Wdh. so schnell wie möglich.`, text: `${fmtKg(w)}: Bei Schnellkraft zählt die Geschwindigkeit. Gewicht halten, solange jede Wdh. explosiv bleibt.` };
    const rirs = top.map((l) => l.rir).filter((x): x is number => x != null);
    if (rirs.some((x) => x === 0) && !explosive && !vals.some((v) => v < r.min - 1)) {
      return { kind: 'hold', weightKg: w, target: span, sources: ['zourdos2016rir'], short: `Letztes Mal am Limit ➔ heute ${fmtKg(w)} mit 1–2 Wdh. Reserve, damit du sauber und frisch bleibst.`, text: `Letztes Mal mit ${fmtKg(w)} mindestens ein Satz am Limit (RIR 0): heute nicht steigern, gleiches Gewicht mit 1–2 Wdh. Reserve. Planungsregel der App.` };
    }
    if (vals.every((v) => v >= r.max + 1) && w >= maxKg) {
      // Höchstgewicht erreicht: über Wiederholungen, Volumen und Tempo weiter steigern.
      const cap = Math.max(r.max + 4, 20);
      const strength = method === 'i';
      return { kind: 'maxed', weightKg: w, target: `${r.min}–${cap} ${unitWord}`, sources: ['schoenfeld2017load', 'schoenfeld2017volume'], short: `Schwerstes Gewicht erreicht ➔ heute mehr Wdh. bis ${cap} statt mehr Gewicht, ${benefit(ex)}.`,
        text: `Du bist bei deinem schwersten Gewicht (${fmtKg(w)}). Weiter geht es ohne mehr Gewicht: 1. mehr Wdh. bis ${cap}, jeder Satz bis 1–2 Wdh. vor der Ermüdung, 2. einen Satz mehr, 3. langsamer absenken (3–4 s) oder einbeinig/einarmig. Muskelaufbau ist mit leichteren Lasten ähnlich, wenn die Sätze nahe an die Ermüdung gehen (Schoenfeld 2017).${strength ? ` Für Maximalkraft sind schwere Lasten aber besser, mit ${fmtKg(w)} ist der Effekt hier begrenzt.` : ''} Obergrenze ${cap} und Tempo sind Planungsregeln der App.` };
    }
    if (vals.every((v) => v >= r.max + 1)) {
      const next = Math.min(w + stepKg, maxKg);
      const pct = Math.round(((next - w) / w) * 100);
      const big = pct > 10 ? ` Der Sprung ist ${pct} % (mehr als 10 %), deshalb am unteren Ende der Spanne (${r.min}) starten.` : '';
      return { kind: 'increase', weightKg: next, target: span, sources: ['acsm2009progression'], short: `Letztes Mal ${top.length}×${Math.min(...vals)}+ mit ${fmtKg(w)} sauber geschafft ➔ heute ${fmtKg(next)} ${benefit(ex)}!`, text: `Letztes Mal alle Sätze mit ${fmtKg(w)} über ${r.max} ${unitWord}: heute ${fmtKg(next)} (+${fmtKg(next - w)}).${big}${next >= maxKg ? ' Das ist dein schwerstes Gewicht.' : ''}` };
    }
    if (vals.some((v) => v < r.min - 1)) return { kind: 'reduce', weightKg: Math.max(0, w - stepKg), target: span, sources: [], short: `Letztes Mal unter ${r.min} ${unitWord} ➔ heute ${fmtKg(Math.max(0, w - stepKg))}: saubere Wiederholungen bringen dich weiter als Gewicht.`, text: `Letztes Mal deutlich unter ${r.min} ${unitWord} mit ${fmtKg(w)}: heute ${fmtKg(Math.max(0, w - stepKg))} und sauber in die Spanne kommen (Planungsregel der App).` };
    return { kind: 'hold', weightKg: w, target: span, sources: ['acsm2009progression'], short: `Letztes Mal ${vals.join(', ')} mit ${fmtKg(w)} ➔ heute 1 ${unitWord} mehr pro Satz, ab ${r.max + 1} in allen Sätzen geht das Gewicht hoch.`, text: `Gleiches Gewicht (${fmtKg(w)}), in jedem Satz 1 ${unitWord} mehr als letztes Mal. Ab ${r.max + 1} ${unitWord} in allen Sätzen geht es hoch.` };
  }
  const vals = done.map(val);
  if (vals.every((v) => v >= r.max + 1) && !explosive) {
    const idx = ex.progression.findIndex((p) => p.toLowerCase().startsWith(ex.name.toLowerCase().split(' (')[0]));
    const nextStep = ex.progression[idx >= 0 ? idx + 1 : 0];
    return { kind: 'next', target: span, sources: [], short: `Obergrenze in allen Sätzen geschafft ➔ heute die schwerere Variante ${benefit(ex)}!`, text: nextStep && idx >= 0 ? `Obergrenze in allen Sätzen geschafft: nächste Stufe „${nextStep}“${usesWeight ? ' oder mit Kurzhantel' : ''}.` : `Obergrenze in allen Sätzen geschafft: schwerere Variante wählen (siehe Steigerung) oder Zusatzgewicht.` };
  }
  return { kind: 'hold', target: span, sources: [], short: `Letztes Mal ${vals.join(', ')} ${unitWord} ➔ heute 1 ${r.unit === 's' ? 'bis 5 s' : 'Wdh.'} mehr pro Satz ${benefit(ex)}.`, text: `Letztes Mal ${vals.join(', ')} ${unitWord}: heute in jedem Satz 1 ${r.unit === 's' ? '–5 s' : 'Wdh.'} mehr, bis ${r.max + 1} ${unitWord} in allen Sätzen klappen.` };
}

/** Einheiten einer Übung, neueste zuerst, mit Tagen seit der letzten. */
export function exerciseHistory(all: SetLog[], workoutDates: Map<number, string>, excludeWorkoutId?: number, now = new Date()) {
  const done = all.filter((l) => l.done && l.workoutId !== excludeWorkoutId);
  const ids = [...new Set(done.map((l) => l.workoutId))].sort((a, b) => (workoutDates.get(b) ?? '').localeCompare(workoutDates.get(a) ?? '') || b - a);
  const sessions = ids.map((id) => done.filter((l) => l.workoutId === id).sort((a, b) => a.setIndex - b.setIndex));
  const lastDate = ids.length ? workoutDates.get(ids[0]) : undefined;
  const daysSince = lastDate ? Math.floor((now.getTime() - new Date(lastDate).getTime()) / 864e5) : undefined;
  return { last: sessions[0] ?? [], earlier: sessions.slice(1), daysSince };
}

/** Letzte abgeschlossene Einheit einer Übung (ohne die laufende). */
export function lastSessionSets(all: SetLog[], excludeWorkoutId?: number): SetLog[] {
  const done = all.filter((l) => l.done && l.workoutId !== excludeWorkoutId);
  const last = Math.max(-1, ...done.map((l) => l.workoutId));
  return last < 0 ? [] : done.filter((l) => l.workoutId === last).sort((a, b) => a.setIndex - b.setIndex);
}
