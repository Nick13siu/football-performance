import { useState } from 'react';
import { db } from '../db/db';
import type { EventType, Load } from '../db/types';
import { useCalendar } from '../ui/useCalendar';
import { fmtTime, TYPE_LABEL } from '../ui/format';
import { effectiveType } from '../engine/dayContext';
import ClubBreakCard from '../ui/ClubBreakCard';
import { setEventSkipped } from '../ui/loadEvents';

const startOfWeek = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export default function Calendar() {
  const data = useCalendar();
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  if (!data) return null;
  const monday = startOfWeek(new Date()); monday.setDate(monday.getDate() + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d; });
  const todayStr = new Date().toDateString();
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <button className="btn" onClick={() => setOffset(offset - 1)}>‹</button>
        <div className="small muted">{days[0].toLocaleDateString('de-DE')} – {days[6].toLocaleDateString('de-DE')}</div>
        <button className="btn" onClick={() => setOffset(offset + 1)}>›</button>
      </div>
      <div className="card">
        {days.map((d) => {
          const evs = data.events.filter((e) => new Date(e.start).toDateString() === d.toDateString()).sort((a, b) => a.start.localeCompare(b.start));
          return (
            <div key={d.toISOString()} className={`day ${d.toDateString() === todayStr ? 'today' : ''}`}>
              <div className="date"><span className="small muted">{d.toLocaleDateString('de-DE', { weekday: 'short' })}</span><b>{d.getDate()}</b></div>
              <div style={{ flex: 1 }}>
                {evs.length === 0 && <div className="muted small" style={{ paddingTop: 10 }}>frei</div>}
                {evs.map((e) => {
                  const t = effectiveType(e, data.overrides);
                  return (
                    <div key={e.id} className={`ev ${t} ${e.cancelled ? 'cancelled' : ''}`}>
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <strong className="small">{e.title}</strong>
                        <span className="small muted">{fmtTime(e.start)}–{fmtTime(e.end)}</span>
                      </div>
                      <div className="row small muted" style={{ justifyContent: 'space-between' }}>
                        <span>{e.source === 'manual' ? 'manuell' : 'SpielerPlus'}{e.cancelled ? ` · ${e.skipReason ?? 'abgesagt'}` : ''}{e.homeAway ? ` · ${e.homeAway === 'home' ? 'Heim' : 'Auswärts'}` : ''}</span>
                        <select style={{ width: 'auto', minHeight: 32, padding: '2px 6px' }} value={t} onChange={(ev) => setType(e.id!, e.source, ev.target.value as EventType)}>
                          {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </div>
                      {e.source !== 'manual' && (!e.cancelled || e.skipReason === 'von dir abgesagt') && <button className="small muted" style={{ background: 'none', border: 0, padding: '4px 0', color: 'var(--muted)' }} onClick={() => setEventSkipped(e.id!, !e.cancelled)}>{e.cancelled ? 'Findet doch statt' : 'Fällt aus'}</button>}
                      {e.source === 'manual' && <button className="small muted" style={{ background: 'none', border: 0, padding: '4px 0', color: 'var(--danger)' }} onClick={() => db.events.delete(e.id!)}>Löschen</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {adding ? <AddEvent onDone={() => setAdding(false)} /> : <button className="btn primary block" onClick={() => setAdding(true)}>Termin hinzufügen</button>}
      <div style={{ height: 12 }} />
      <ClubBreakCard />
    </>
  );
}

async function setType(eventId: number, source: string, type: EventType) {
  if (source === 'manual') { await db.events.update(eventId, { type }); return; }
  // Importierte Termine bleiben unverändert; Korrektur landet in eventOverrides.
  const existing = await db.eventOverrides.where('eventId').equals(eventId).first();
  if (existing) await db.eventOverrides.update(existing.id!, { typeOverride: type });
  else await db.eventOverrides.add({ eventId, typeOverride: type });
}

function AddEvent({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ title: '', type: 'club_training' as EventType, date: new Date().toISOString().slice(0, 10), time: '19:00', duration: 90, legLoad: 'none' as Load });
  const save = async () => {
    const start = new Date(`${f.date}T${f.time}`);
    const end = new Date(start.getTime() + f.duration * 60000);
    await db.events.add({ source: 'manual', type: f.type, title: f.title || TYPE_LABEL[f.type], start: start.toISOString(), end: end.toISOString(), legLoad: ['other', 'strength', 'explosive'].includes(f.type) && f.legLoad !== 'none' ? f.legLoad : undefined });
    onDone();
  };
  return (
    <div className="card">
      <h2>Neuer Termin</h2>
      <label>Art</label>
      <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as EventType })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label>Titel (optional)</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="grid2">
        <div><label>Datum</label><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        <div><label>Beginn</label><input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></div>
      </div>
      <label>Dauer (Minuten)</label><input type="number" inputMode="numeric" value={f.duration} onChange={(e) => setF({ ...f, duration: Number(e.target.value) })} />
      {['other', 'strength', 'explosive'].includes(f.type) && <>
        <label>Beinbelastung (z. B. Schulsport, Volkslauf, Kicken)</label>
        <div className="chips">{([['none', 'keine'], ['low', 'leicht'], ['medium', 'mittel'], ['high', 'stark']] as const).map(([v, l]) => <button key={v} className={`chip ${f.legLoad === v ? 'on' : ''}`} onClick={() => setF({ ...f, legLoad: v })}>{l}</button>)}</div>
      </>}
      {f.type === 'exam' && <p className="small muted">Am Vorabend empfiehlt die App dann keine harte Einheit, nur kurze Mobility.</p>}
      <div className="row" style={{ marginTop: 12 }}><button className="btn primary" onClick={save}>Speichern</button><button className="btn" onClick={onDone}>Abbrechen</button></div>
    </div>
  );
}
