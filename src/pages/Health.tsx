import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { CheckIn, Complaint, Illness } from '../db/types';
import { assessReadiness, COMPLAINT_LABEL, dateKey, LEVEL_LABEL, type Readiness } from '../engine/readiness';
import { dailyTip } from '../engine/tips';
import symptoms from '../../content/symptoms.json';
import SourceLine from '../ui/SourceLine';

const ILLNESS: { id: Illness; label: string }[] = [
  { id: 'none', label: 'Gesund' },
  { id: 'above', label: 'Nur Nase/Hals, kein Fieber' },
  { id: 'below', label: 'Brust, Husten, Magen-Darm oder Gliederschmerzen' },
  { id: 'fever', label: 'Fieber, Frieren oder Schüttelfrost' },
];
const SCALES: { key: 'sleepQuality' | 'fatigue' | 'soreness' | 'wellbeing' | 'load'; label: string; low: string; high: string }[] = [
  { key: 'sleepQuality', label: 'Schlafqualität', low: 'sehr schlecht', high: 'sehr gut' },
  { key: 'fatigue', label: 'Müdigkeit', low: 'frisch', high: 'sehr müde' },
  { key: 'soreness', label: 'Muskelkater', low: 'keiner', high: 'stark' },
  { key: 'wellbeing', label: 'Wohlbefinden', low: 'schlecht', high: 'sehr gut' },
  { key: 'load', label: 'Belastung gestern', low: 'keine', high: 'sehr hoch' },
];
export const LEVEL_CLASS: Record<Readiness['level'], string> = { green: 'ok', yellow: 'warn', red: 'danger', sick: 'danger' };
const ILL_TO_SYMPTOM: Record<Illness, string | undefined> = { none: undefined, above: 'cold', below: 'cough', fever: 'fever' };
const COMPLAINT_TO_SYMPTOM: Partial<Record<Complaint, string>> = { back: 'back', knee: 'knee', ankle: 'ankle', groin: 'groin', hamstring: 'hamstring' };

function Scale({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  return <div className="seg" style={{ marginBottom: 4 }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={value === n ? 'active' : ''} onClick={() => onChange(n)}>{n}</button>)}</div>;
}

export function ReadinessCard({ r, compact }: { r: Readiness; compact?: boolean }) {
  const rel = r.factors.filter((f) => f.effect !== 'ok');
  const sources = [...new Set(r.factors.flatMap((f) => f.sources))];
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>{LEVEL_LABEL[r.level]}</span>
        <span className={`pill ${LEVEL_CLASS[r.level]}`}>{r.noTraining ? 'kein Training' : `max. Intensität: ${r.maxIntensity}`}</span>
      </div>
      <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{(rel.length ? rel : r.factors).slice(0, compact ? 2 : 20).map((f, i) => <li key={i} className="small">{f.text}</li>)}</ul>
      {!compact && <SourceLine ids={sources} />}
    </>
  );
}

function CheckInForm({ initial, onDone }: { initial?: CheckIn; onDone: () => void }) {
  const [c, setC] = useState<CheckIn>(initial ?? { date: dateKey(), illness: 'none', complaints: [], sleepHours: 8, savedAt: '' });
  const set = (p: Partial<CheckIn>) => setC((o) => ({ ...o, ...p }));
  const toggle = (k: Complaint) => set({ complaints: c.complaints.includes(k) ? c.complaints.filter((x) => x !== k) : [...c.complaints, k] });
  const save = async () => { await db.checkins.put({ ...c, pain: c.complaints.length ? c.pain ?? 3 : undefined, savedAt: new Date().toISOString() }); onDone(); };
  return (
    <div className="card">
      <h2>Check-in heute</h2>
      <label>Schlafdauer: <b style={{ color: 'var(--text)' }}>{c.sleepHours} h</b></label>
      <input type="range" min={3} max={12} step={0.5} value={c.sleepHours ?? 8} onChange={(e) => set({ sleepHours: Number(e.target.value) })} aria-label="Schlafdauer in Stunden" style={{ minHeight: 32, padding: 0 }} />
      {SCALES.map((s) => (
        <div key={s.key}>
          <label>{s.label} <span className="small">(1 = {s.low}, 5 = {s.high})</span></label>
          <Scale value={c[s.key]} onChange={(v) => set({ [s.key]: v })} />
        </div>
      ))}
      <label>Krankheitszeichen</label>
      <div className="chips" style={{ flexWrap: 'wrap' }}>{ILLNESS.map((o) => <button key={o.id} type="button" className={`chip ${c.illness === o.id ? 'on' : ''}`} onClick={() => set({ illness: o.id })}>{o.label}</button>)}</div>
      <label>Beschwerden</label>
      <div className="chips" style={{ flexWrap: 'wrap' }}>{(Object.keys(COMPLAINT_LABEL) as Complaint[]).map((k) => <button key={k} type="button" className={`chip ${c.complaints.includes(k) ? 'on' : ''}`} onClick={() => toggle(k)}>{COMPLAINT_LABEL[k]}</button>)}</div>
      {c.complaints.length > 0 && <>
        <label>Stärkster Schmerz: <b style={{ color: 'var(--text)' }}>{c.pain ?? 3}/10</b></label>
        <input type="range" min={0} max={10} value={c.pain ?? 3} onChange={(e) => set({ pain: Number(e.target.value) })} aria-label="Schmerz 0 bis 10" style={{ minHeight: 32, padding: 0 }} />
      </>}
      <button className="btn primary block" style={{ marginTop: 14 }} onClick={save}>Speichern</button>
      <p className="small muted" style={{ marginBottom: 0 }}>Bleibt nur auf diesem Gerät. Keine Diagnose: Die App zeigt nur, wie sie deine Angaben in der Trainingssteuerung berücksichtigt.</p>
    </div>
  );
}

export default function Health() {
  const key = dateKey();
  const data = useLiveQuery(async () => {
    const from = new Date(); from.setDate(from.getDate() - 6);
    const list = await db.checkins.where('date').between(dateKey(from), key, true, true).toArray();
    return { list, today: list.find((c) => c.date === key) };
  }, [key]);
  const [editing, setEditing] = useState(false);
  if (!data) return null;
  const prev = data.list.filter((c) => c.date !== key && c.date >= dateKey(new Date(Date.now() - 3 * 86400000)));
  const r = assessReadiness(data.today, prev);
  const tip = dailyTip();
  const linked = data.today ? [ILL_TO_SYMPTOM[data.today.illness], ...data.today.complaints.map((k) => COMPLAINT_TO_SYMPTOM[k])].filter(Boolean) as string[] : [];
  return (
    <>
      <div className="card">
        <h2>Tipp des Tages</h2>
        <b>{tip.title}</b>
        <p className="small" style={{ margin: '4px 0 0' }}>{tip.text}</p>
        <SourceLine ids={tip.sources} />
      </div>
      {(!data.today || editing)
        ? <CheckInForm key={data.today?.savedAt ?? 'new'} initial={data.today} onDone={() => setEditing(false)} />
        : r && <div className="card">
            <h2>Regenerationsstatus heute</h2>
            <ReadinessCard r={r} />
            {linked.length > 0 && <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 10 }}>{linked.map((id) => <Link key={id} className="pill" to={`/health/${id}`}>{symptoms.items.find((s) => s.id === id)?.title} →</Link>)}</div>}
            <div className="grid2" style={{ marginTop: 12 }}>
              <button className="btn" onClick={() => setEditing(true)}>Ändern</button>
              <Link className="btn" to="/">Zur Empfehlung</Link>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>Wie die Stufen entstehen: Jede Angabe außerhalb des Normalbereichs ist ein Warnsignal (z. B. unter 7 h Schlaf, Müdigkeit ab 4/5). Ab 3 Signalen, bei Schmerz ab 6/10 oder Erkältung: nur leicht. Bei Fieber oder Beschwerden unterhalb des Halses: Pause. Die Schwellen sind eigene Festlegungen der App.</p>
          </div>}
      {data.list.length > 0 && (
        <div className="card">
          <h2>Letzte 7 Tage</h2>
          <ul className="list">{[...data.list].reverse().map((c) => {
            const d3 = new Date(c.date + 'T12:00'); d3.setDate(d3.getDate() - 3);
            const rr = assessReadiness(c, data.list.filter((x) => x.date < c.date && x.date >= dateKey(d3)))!;
            return <li key={c.date}><span className="small">{new Date(c.date + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
              <span className="small muted">{c.sleepHours ?? '–'} h · Müdigk. {c.fatigue ?? '–'} · Kater {c.soreness ?? '–'} <span className={`pill ${LEVEL_CLASS[rr.level]}`}>{LEVEL_LABEL[rr.level]}</span></span></li>;
          })}</ul>
        </div>
      )}
      <div className="card">
        <h2>Beschwerden & Krankheit</h2>
        <p className="small muted" style={{ marginTop: 0 }}>{symptoms.disclaimer}</p>
        <div className="grid2">{symptoms.items.map((s) => <Link key={s.id} className="tile" to={`/health/${s.id}`}><b>{s.title}</b><span>{s.kind === 'illness' ? 'Krankheit' : 'Beschwerden'}</span></Link>)}</div>
      </div>
      <EmergencyCard />
    </>
  );
}

export function EmergencyCard() {
  return (
    <div className="card">
      <h2>Notfall</h2>
      <ul className="list">{symptoms.emergency.map((e) => <li key={e.number}><span><b><a href={`tel:${e.number}`}>{e.number}</a></b> {e.label}<br /><span className="small muted">{e.when}</span></span></li>)}</ul>
      <SourceLine ids={['kbv_116117']} />
    </div>
  );
}
