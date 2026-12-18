import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { CheckIn, Complaint, Illness } from '../db/types';
import { antibioticsBlock, assessReadiness, COMPLAINT_LABEL, dateKey, LEVEL_LABEL, type Readiness } from '../engine/readiness';
import { loadAntibiotics, saveAntibiotics } from '../ui/readinessData';
import { dailyTip } from '../engine/tips';
import symptoms from '../../content/symptoms.json';
import SourceLine from '../ui/SourceLine';
import TeamLoadPrompt from '../ui/TeamLoadPrompt';
import { garminDay, useGarmin } from '../garmin/sync';
import { GarminDays } from '../ui/GarminCard';
import type { GarminDay } from '../garmin/extract';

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
const COMPLAINT_TO_SYMPTOM: Partial<Record<Complaint, string>> = { back: 'back', knee: 'knee', ankle: 'ankle', groin: 'groin', hamstring: 'hamstring', head: 'head' };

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

function YesNo({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
      <span style={{ fontWeight: 600 }}>{label}</span>
      <div className="seg" style={{ width: 150, flexShrink: 0 }}>
        <button type="button" className={!value ? 'active' : ''} onClick={() => onChange(false)}>Nein</button>
        <button type="button" className={value ? 'active' : ''} onClick={() => onChange(true)}>Ja</button>
      </div>
    </div>
  );
}

const QUICK = SCALES.filter((s) => s.key === 'fatigue' || s.key === 'soreness' || s.key === 'wellbeing');
const MORE = SCALES.filter((s) => s.key === 'sleepQuality' || s.key === 'load');

function CheckInForm({ initial, onDone, garmin }: { initial?: CheckIn; onDone: () => void; garmin?: GarminDay }) {
  const [c, setC] = useState<CheckIn>(initial ?? { date: dateKey(), illness: 'none', complaints: [], sleepHours: garmin?.sleepH ?? 8, restingHr: garmin?.restingHr, savedAt: '' });
  const fromGarmin = !initial && garmin && (garmin.sleepH != null || garmin.restingHr != null);
  const [ill, setIll] = useState(!!initial && initial.illness !== 'none');
  const [pain, setPain] = useState(!!initial && initial.complaints.length > 0);
  const [more, setMore] = useState(!!initial && (initial.sleepQuality != null || initial.load != null || !!initial.sitting || initial.restingHr != null));
  const set = (p: Partial<CheckIn>) => setC((o) => ({ ...o, ...p }));
  const toggle = (k: Complaint) => set({ complaints: c.complaints.includes(k) ? c.complaints.filter((x) => x !== k) : [...c.complaints, k] });
  const missing = QUICK.filter((s) => c[s.key] == null).length;
  const save = async () => {
    const complaints = pain ? c.complaints : [];
    await db.checkins.put({ ...c, illness: ill ? c.illness : 'none', complaints, pain: complaints.length ? c.pain ?? 3 : undefined, savedAt: new Date().toISOString() });
    onDone();
  };
  return (
    <div className="card" id="checkin">
      <h2>Check-in heute <span className="small muted" style={{ fontWeight: 400 }}>· ca. 30 Sekunden</span></h2>
      {fromGarmin && <p className="small muted" style={{ margin: '0 0 4px' }}>Von Garmin übernommen: {[garmin!.sleepH != null && `Schlaf ${String(garmin!.sleepH).replace('.', ',')} h`, garmin!.restingHr != null && `Ruhepuls ${garmin!.restingHr}`].filter(Boolean).join(', ')}. Bitte kurz prüfen.</p>}
      <label>Schlafdauer: <b style={{ color: 'var(--text)' }}>{c.sleepHours} h</b></label>
      <input type="range" min={3} max={12} step={0.5} value={c.sleepHours ?? 8} onChange={(e) => set({ sleepHours: Number(e.target.value) })} aria-label="Schlafdauer in Stunden" style={{ minHeight: 32, padding: 0 }} />
      {QUICK.map((s) => (
        <div key={s.key}>
          <label>{s.label} <span className="small">(1 = {s.low}, 5 = {s.high})</span></label>
          <Scale value={c[s.key]} onChange={(v) => set({ [s.key]: v })} />
        </div>
      ))}
      <YesNo label="Krank?" value={ill} onChange={setIll} />
      {ill && <div className="chips" style={{ flexWrap: 'wrap', marginTop: 6 }}>{ILLNESS.filter((o) => o.id !== 'none').map((o) => <button key={o.id} type="button" className={`chip ${c.illness === o.id ? 'on' : ''}`} onClick={() => set({ illness: o.id })}>{o.label}</button>)}</div>}
      {ill && c.illness === 'none' && <p className="small muted" style={{ margin: '4px 0 0' }}>Tippe an, was am ehesten passt.</p>}
      <YesNo label="Beschwerden oder Schmerzen?" value={pain} onChange={setPain} />
      {pain && <>
        <div className="chips" style={{ flexWrap: 'wrap', marginTop: 6 }}>{(Object.keys(COMPLAINT_LABEL) as Complaint[]).map((k) => <button key={k} type="button" className={`chip ${c.complaints.includes(k) ? 'on' : ''}`} onClick={() => toggle(k)}>{COMPLAINT_LABEL[k]}</button>)}</div>
        {c.complaints.length > 0 && <>
          <label>Stärkster Schmerz: <b style={{ color: 'var(--text)' }}>{c.pain ?? 3}/10</b></label>
          <input type="range" min={0} max={10} value={c.pain ?? 3} onChange={(e) => set({ pain: Number(e.target.value) })} aria-label="Schmerz 0 bis 10" style={{ minHeight: 32, padding: 0 }} />
        </>}
      </>}
      <button type="button" className="linklike small" style={{ marginTop: 12, textDecoration: 'underline' }} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Weniger Angaben' : 'Mehr Angaben (optional): Schlafqualität, Belastung gestern, Sitzen, Ruhepuls'}</button>
      {more && <>
        {MORE.map((s) => (
          <div key={s.key}>
            <label>{s.label} <span className="small">(1 = {s.low}, 5 = {s.high})</span></label>
            <Scale value={c[s.key]} onChange={(v) => set({ [s.key]: v })} />
          </div>
        ))}
        <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!c.sitting} onChange={(e) => set({ sitting: e.target.checked })} />Heute mehr als 5 h sitzen (Schule, Lernen)</label>
        <label>Ruhepuls morgens (z. B. von der Uhr)</label>
        <input type="number" inputMode="numeric" min={30} max={120} value={c.restingHr ?? ''} placeholder="Schläge pro Minute" onChange={(e) => set({ restingHr: e.target.value ? Number(e.target.value) : undefined })} />
        <div className="row small" style={{ justifyContent: 'space-between', gap: 8, marginTop: 12, padding: '10px 12px', borderRadius: 12, background: 'var(--surface-2)' }}>
          <span>Gestern noch Sport gemacht, der nicht eingetragen ist (Kicken, Peloton, Schulsport)?</span>
          <Link className="btn" style={{ minHeight: 36, flexShrink: 0 }} to="/training/log?y=1">Nachtragen</Link>
        </div>
      </>}
      <button className="btn primary block" style={{ marginTop: 14 }} onClick={save}>{missing ? `Speichern (${missing} Regler offen)` : 'Speichern'}</button>
      <p className="small muted" style={{ marginBottom: 0 }}>Bleibt nur auf diesem Gerät. Keine Diagnose: Die App zeigt nur, wie sie deine Angaben in der Trainingssteuerung berücksichtigt.</p>
    </div>
  );
}

export default function Health() {
  const key = dateKey();
  const data = useLiveQuery(async () => {
    const from = new Date(); from.setDate(from.getDate() - 15);
    const all = await db.checkins.where('date').between(dateKey(from), key, true, true).toArray();
    const history = ((await db.settings.get('history'))?.value as string[] | undefined) ?? [];
    const d7 = new Date(); d7.setDate(d7.getDate() - 6);
    return { all, list: all.filter((c) => c.date >= dateKey(d7)), today: all.find((c) => c.date === key), history, antibiotics: await loadAntibiotics() };
  }, [key]);
  const [editing, setEditing] = useState(false);
  const garmin = useGarmin();
  if (!data || !garmin) return null;
  const prev = data.all.filter((c) => c.date !== key);
  const ab = data.antibiotics;
  const r = assessReadiness(data.today, prev, data.history, ab);
  const block = antibioticsBlock(ab, key);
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
        ? <><CheckInForm key={data.today?.savedAt ?? 'new'} initial={data.today} garmin={garminDay(garmin, key)} onDone={() => setEditing(false)} /><TeamLoadPrompt /></>
        : r && <div className="card">
            <h2>Regenerationsstatus heute</h2>
            <ReadinessCard r={r} />
            {linked.length > 0 && <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 10 }}>{linked.map((id) => <Link key={id} className="pill" to={`/health/${id}`}>{symptoms.items.find((s) => s.id === id)?.title} →</Link>)}</div>}
            <div className="grid2" style={{ marginTop: 12 }}>
              <button className="btn" onClick={() => setEditing(true)}>Ändern</button>
              <Link className="btn" to="/">Zur Empfehlung</Link>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>Wie die Stufen entstehen: Jede Angabe außerhalb des Normalbereichs ist ein Warnsignal (z. B. unter 7 h Schlaf, Müdigkeit ab 4/5). Ab 3 Signalen, bei Schmerz ab 6/10 oder Erkältung: nur leicht. Bei Fieber oder Beschwerden unterhalb des Halses: Pause. Ruhepuls mindestens 7 Schläge über deinem 14-Tage-Schnitt (ab 5 Messungen): Warnsignal, ab +10 nur leicht. Die Schwellen sind eigene Festlegungen der App.</p>
          </div>}
      {garmin.data && garmin.data.days.length > 0 && (
        <div className="card">
          <h2>Von Garmin</h2>
          <GarminDays days={garmin.data.days} />
          <p className="small muted" style={{ marginBottom: 0 }}>Der Ruhepuls fließt über den Check-in in deinen Regenerationsstatus ein. <Link to="/settings?focus=garmin" style={{ textDecoration: 'underline' }}>Garmin-Einstellungen</Link></p>
        </div>
      )}
      <div className="card">
        <h2>Antibiotika</h2>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small">Antibiotika aktiv</span>
          <button aria-label="Antibiotika aktiv" className={`switch ${ab.active ? 'on' : ''}`} onClick={() => saveAntibiotics(ab.active ? { active: false, endedOn: key } : { active: true, endedOn: undefined })} />
        </div>
        <label>Ruhetage nach der letzten Einnahme</label>
        <div className="seg">{[3, 4, 5].map((n) => <button key={n} className={ab.restDays === n ? 'active' : ''} onClick={() => saveAntibiotics({ restDays: n })}>{n}</button>)}</div>
        {block && <div className={`notice small ${block.blocked ? 'error' : ''}`}>{block.text}</div>}
        {!ab.active && ab.endedOn && <button className="linklike small" style={{ textDecoration: 'underline' }} onClick={() => saveAntibiotics({ endedOn: undefined })}>Pause zurücksetzen</button>}
        <p className="small muted" style={{ marginBottom: 0 }}>Solange der Schalter an ist, sperrt die App jedes Training. Beim Ausschalten startet der Countdown. Das ist deine eigene Regel, keine geprüfte Studie: Ob und wie du während oder nach einer Antibiotika-Einnahme trainieren kannst, klärst du am besten mit deiner Ärztin oder deinem Arzt.</p>
      </div>
      {data.list.length > 0 && (
        <div className="card">
          <h2>Letzte 7 Tage</h2>
          <ul className="list">{[...data.list].reverse().map((c) => {
            const rr = assessReadiness(c, data.all.filter((x) => x.date < c.date))!;
            return <li key={c.date}><span className="small">{new Date(c.date + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
              <span className="small muted">{c.sleepHours ?? '–'} h · Müdigk. {c.fatigue ?? '–'} · Kater {c.soreness ?? '–'}{c.restingHr ? ` · Puls ${c.restingHr}` : ''} <span className={`pill ${LEVEL_CLASS[rr.level]}`}>{LEVEL_LABEL[rr.level]}</span></span></li>;
          })}</ul>
        </div>
      )}
      <div className="card">
        <h2>Beschwerden & Krankheit</h2>
        <p className="small muted" style={{ marginTop: 0 }}>{symptoms.disclaimer}</p>
        <div className="grid2">{symptoms.items.map((s) => <Link key={s.id} className="tile" to={`/health/${s.id}`}><b>{s.title}</b><span>{s.kind === 'illness' ? 'Krankheit' : 'Beschwerden'}</span></Link>)}</div>
      </div>
      <Link to="/health/report" className="card" style={{ display: 'block' }}>
        <h2>Kurzbericht für Arzt oder Physio</h2>
        <div className="small muted">Krankheitstage, Beschwerden und Trainingsumfang der letzten Wochen auf einen Blick.</div>
      </Link>
    </>
  );
}
