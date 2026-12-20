import { useState } from 'react';
import { db } from '../db/db';
import { BUDGET_KINDS, type Phase, type Budget } from '../engine/phase';
import { dayKey, workoutKind, type Pin, type Pins } from '../engine/weekPlan';
import { bumpOrder, choiceScope, LUST, neglected, NEGLECT_DAYS, longTermGoals, summarize, variantSetup, VARIANT, type Lust, type VariantId, type VariantSetup } from '../engine/weekOptions';
import { activeChoice, computeWeekPlan, type WeekChoice as Choice, type WeekPlanData } from './useWeekPlan';
import { setPrefs, type TrainingPrefs } from './useTrainingPrefs';
import { savePins } from './weekPins';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const dm = (d: Date) => `${WD[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`;
const kindName = (k: string) => BUDGET_KINDS.find((x) => x.id === k)?.short ?? k;
const IDS: VariantId[] = ['compact', 'balanced', 'goal'];

/** Drei Wochenvorschläge: Nick entscheidet, die App verteilt (Abstände, Ampel, Orte, Material, Videos). */
export default function WeekChoice({ data, prefs, phase, base, planOk }: { data: WeekPlanData; prefs: TrainingPrefs; phase: Phase; base: Budget; planOk?: (id: string) => boolean }) {
  const now = new Date();
  const todayKey = dayKey(now);
  const chosen = activeChoice(data.weekChoice, todayKey);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const { to } = choiceScope(now);
  const toKey = dayKey(to);
  const lust = prefs.lust ?? [];
  const goals = longTermGoals(data.runGoal, data.testGoals, phase);
  const logged = data.workouts.filter((w) => w.finishedAt).map((w) => ({ at: w.finishedAt!, kind: workoutKind(w, data.workoutKinds) }));
  const open14 = neglected(logged, base, goals, now);
  const nk = open14.map((n) => n.kind);
  const toggle = (l: Lust) => setPrefs({ lust: lust.includes(l) ? lust.filter((x) => x !== l) : [...lust, l] });

  if (chosen && !open) {
    return (
      <div className="card" id="choice" style={{ padding: '12px 16px' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <span className="small">Deine Wahl bis {dm(new Date(chosen.to + 'T12:00'))}: <b>{VARIANT[chosen.variant].name}</b></span>
          <button className="linkbtn" style={{ color: 'var(--accent)' }} onClick={() => setOpen(true)}>Neu wählen</button>
        </div>
      </div>
    );
  }

  const pinsBase: Pins = Object.fromEntries(Object.entries(data.pins).filter(([k]) => k < todayKey || k > toKey));
  const build = (id: VariantId, setup: VariantSetup) => {
    const r = computeWeekPlan(data, prefs, phase, setup.budget, planOk, pinsBase, { maxSessionMin: setup.maxSessionMin, videoFirst: setup.videoFirst });
    const days = r.days.filter((d) => d.key <= toKey);
    return { id, setup, days, sum: summarize(days, goals), note: '' };
  };
  type Opt = ReturnType<typeof build>;
  const sig = (o: Opt) => o.days.map((d) => d.sessions.map((s) => s.planId).join('+')).join('|');
  const options: Opt[] = [];
  for (const id of IDS) {
    let o = build(id, variantSetup(id, base, lust, goals, nk));
    // Ziel-Fokus passt nicht in den Kalender (z. B. 2. Speed-Einheit ohne 48 h Abstand)? Dann eine Einheit fürs nächste Ziel/Lust.
    if (id === 'goal' && options.some((x) => sig(x) === sig(o))) {
      for (const k of bumpOrder(lust, goals)) {
        const b = { ...o.setup.budget, [k]: Math.min(3, o.setup.budget[k] + 1) };
        const alt = build(id, { ...o.setup, budget: b });
        if (!options.some((x) => sig(x) === sig(alt))) {
          const g = goals[0]?.kind;
          o = { ...alt, note: g && k !== g ? `Mehr ${kindName(g)} passt diese Woche nicht in den Kalender, stattdessen +1 ${kindName(k)}.` : '' };
          break;
        }
      }
    }
    options.push(o);
  }
  // Gleiche Vorschläge nicht doppelt zeigen
  const shown = options.filter((o, i) => options.findIndex((x) => sig(x) === sig(o)) === i);

  const choose = async (o: Opt) => {
    const pins: Pins = { ...pinsBase };
    for (const d of o.days) {
      const s = d.sessions.find((x) => !x.done);
      if (d.sessions.some((x) => x.done)) continue;
      if (s) pins[d.key] = { planId: s.planId, sessionKey: s.sessionKey, kind: s.kind, title: s.title, minutes: s.minutes } as Pin;
      else if (!d.fixed || d.fixed.planId === 'recovery') pins[d.key] = 'none';
    }
    await savePins(pins, todayKey);
    const c: Choice = { variant: o.id, from: todayKey, to: toKey, budget: o.setup.budget, maxSessionMin: o.setup.maxSessionMin, videoFirst: o.setup.videoFirst };
    await db.settings.put({ key: 'weekChoice', value: c });
    setOpen(false);
    setMsg(`${VARIANT[o.id].name} übernommen. Einzelne Tage kannst du unten tauschen.`);
  };
  const reset = async () => {
    await savePins(pinsBase, todayKey);
    await db.settings.delete('weekChoice');
    setOpen(false);
    setMsg('Zurück zur automatischen Planung.');
  };

  return (
    <div className="card" id="choice">
      <h2>Deine Woche bis {dm(to)}: wähl einen Vorschlag</h2>
      <div className="small muted" style={{ marginBottom: 6 }}>Ziel: {goals.map((g) => g.label).join(' · ')}</div>
      {open14.length > 0 && <div className="chips" style={{ marginBottom: 6 }}>{open14.map((n) => <span key={n.kind} className="chip on" title="Taucht in jedem Vorschlag auf">{kindName(n.kind)} · {n.never ? 'noch nie geloggt' : `${n.days} Tage offen`}</span>)}</div>}
      <details style={{ marginBottom: 10 }} open={lust.length > 0}>
        <summary className="small" style={{ cursor: 'pointer' }}>Anpassen ▾ <span className="muted">(optionaler Schwerpunkt{lust.length ? `: ${lust.map((l) => LUST.find((x) => x.id === l)?.label).join(', ')}` : ''})</span></summary>
        <div className="small muted" style={{ margin: '6px 0 4px' }}>Setzt einen Akzent, lässt aber nichts Wichtiges weg.</div>
        <div className="chips">{LUST.map((l) => <button key={l.id} className={`chip ${lust.includes(l.id) ? 'on' : ''}`} onClick={() => toggle(l.id)}>{l.label}</button>)}</div>
      </details>
      {shown.map((o) => (
        <div key={o.id} className="choice-opt">
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <span><b>{VARIANT[o.id].name}</b><br /><span className="small muted">{o.sum.sessions} Einheit{o.sum.sessions === 1 ? '' : 'en'} · ca. {o.sum.minutes} Min{o.sum.videos ? ` · ${o.sum.videos} Video${o.sum.videos === 1 ? '' : 's'}` : ''}</span></span>
            <button className="btn primary" style={{ minHeight: 40 }} onClick={() => choose(o)}>Nehmen</button>
          </div>
          <ul className="choice-days">{o.days.filter((d) => d.sessions.length).map((d) => d.sessions.map((s, i) => (
            <li key={d.key + i}><span className="muted">{dm(d.date)}{d.place ? ` · ${d.place}` : ''}</span> {s.done ? '✓ ' : s.planId.startsWith('video:') ? '▶ ' : ''}{s.title} · {s.minutes} Min</li>
          )))}{o.days.every((d) => !d.sessions.length) && <li className="muted">Keine Zusatzeinheit (Kalender voll oder Ruhewoche)</li>}</ul>
          {o.note && <div className="small muted">{o.note}</div>}
          {(() => { const miss = nk.filter((k) => !o.sum.byKind[k]); return miss.length ? <div className="small muted">Bleibt offen: {miss.map(kindName).join(', ')}</div> : null; })()}
          <div className="small muted">{o.sum.goals.map((g) => `${g.label}: ${g.n ? `${g.n}×` : '–'}`).join(' · ')}</div>
        </div>
      ))}
      {msg && <div className="notice small" style={{ marginTop: 8 }}>{msg}</div>}
      <details className="small muted" style={{ marginTop: 8 }}><summary>Wie entstehen die Vorschläge?</summary>
        Kompakt: 2 Einheiten bis 25 Min (3, wenn ein Bereich offen ist), zuerst dein Ziel, dann offene Bereiche, dann dein Schwerpunkt; Oberkörper und Rumpf bevorzugt als Video. Ausgewogen: dein Wochenbudget der Phase. Ziel-Fokus: eine Einheit mehr für dein Ziel (und für deinen Schwerpunkt). Offen = ein Bereich aus deinem Phasenbudget oder Ziel wurde seit {NEGLECT_DAYS} Tagen nicht geloggt; er steht dann in jedem Vorschlag. Der Schwerpunkt verdrängt nie Ziel oder offene Bereiche. Verteilt werden alle nach denselben Regeln: Abstände zu Spiel und Beinen, Ampel, Ort und Material, Zeit pro Wochentag. Die Anzahl der Einheiten ist eine Planungsregel der App.
        {chosen && <><br /><button className="linkbtn" style={{ color: 'var(--accent)', marginTop: 6 }} onClick={reset}>Wahl aufheben (zurück zur Automatik)</button></>}
      </details>
    </div>
  );
}
