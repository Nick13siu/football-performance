import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import md from '../../content/matchday.json';
import { buildTimeline, type MatchInput } from '../engine/matchday';
import { dateKey, COMPLAINT_LABEL } from '../engine/readiness';
import { useEquipment, useLoadContext } from '../ui/useTraining';
import { rehydration } from '../engine/dayNutrition';
import SourceLine from '../ui/SourceLine';
import PackingCard from '../ui/PackingCard';
import { timelineIcs } from '../engine/packing';

async function shareIcs(steps: { key: string; at: Date; title: string; text: string }[], date?: string) {
  const name = `elevenx-spieltag-${date ?? 'heute'}.ics`;
  const file = new File([timelineIcs(steps)], name, { type: 'text/calendar' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Spieltag-Ablauf' }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const KEY = 'matchdayInput';
const BOOT_LABEL: Record<string, string> = { boots_sg: 'SG (Schraubstollen)', boots_mg: 'Multiground', boots_tf: 'Tausendfüßler', boots_fg: 'FG (feste Nocken)', boots_ag: 'AG (Kunstrasen)', boots_in: 'Hallenschuhe (IN)' };
const hhmm = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export default function Matchday() {
  const saved = useLiveQuery(async () => (await db.settings.get(KEY))?.value as MatchInput | undefined ?? null, []);
  const lc = useLoadContext();
  const owned = useEquipment();
  const profile = useLiveQuery(() => db.profile.get('me'), []);
  if (saved === undefined || !lc || !owned) return null;
  const next = lc.ctx.day.nextMatch;
  const nextDate = next ? dateKey(new Date(next.start)) : undefined;
  // Vorbelegung aus dem Kalender, solange für dieses Spiel noch nichts gespeichert ist.
  const fromCal: MatchInput | undefined = next ? { kickoff: hhmm(new Date(next.start)), date: nextDate } : undefined;
  const input: MatchInput = saved && (!nextDate || saved.date === nextDate || (saved.date ?? '') > dateKey())
    ? saved
    : { ...(saved ?? {}), meet: undefined, ...(fromCal ?? { kickoff: '15:00', date: dateKey() }) };
  const set = (p: Partial<MatchInput>) => db.settings.put({ key: KEY, value: { ...input, ...p } });
  const steps = buildTimeline({ ...input, weightKg: input.weightKg ?? profile?.bodyWeightKg });
  const surface = md.surfaces.find((s) => s.id === input.surface);
  const weather = md.weather.find((w) => w.id === (input.weather ?? 'normal'));
  const isToday = input.date === dateKey();
  const rd = isToday ? lc.readiness : undefined;

  return (
    <>
      <div className="card">
        <h2>Dein Spiel</h2>
        {next && <p className="small muted" style={{ marginTop: 0 }}>Aus dem Kalender: {next.title}, {new Date(next.start).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>}
        <div className="grid2">
          <div><label>Datum</label><input type="date" value={input.date ?? ''} onChange={(e) => set({ date: e.target.value })} /></div>
          <div><label>Anstoß</label><input type="time" value={input.kickoff} onChange={(e) => set({ kickoff: e.target.value || '15:00' })} /></div>
          <div><label>Treffpunkt (optional)</label><input type="time" value={input.meet ?? ''} onChange={(e) => set({ meet: e.target.value || undefined })} /></div>
          <div><label>Anfahrt (Min)</label><input type="number" inputMode="numeric" min={0} value={input.travelMin ?? ''} onChange={(e) => set({ travelMin: e.target.value ? Number(e.target.value) : undefined })} /></div>
        </div>
        <label>Art</label>
        <div className="seg"><button className={!input.tournament ? 'active' : ''} onClick={() => set({ tournament: undefined })}>Spiel</button><button className={input.tournament ? 'active' : ''} onClick={() => set({ tournament: input.tournament ?? { games: 4, gameMin: 12 }, surface: input.surface ?? 'indoor' })}>Turnier</button></div>
        {input.tournament && <div className="grid2">
          <div><label>Spiele</label><input type="number" inputMode="numeric" min={1} max={10} value={input.tournament.games} onChange={(e) => set({ tournament: { ...input.tournament!, games: Number(e.target.value) || 1 } })} /></div>
          <div><label>Min pro Spiel</label><input type="number" inputMode="numeric" min={5} max={45} value={input.tournament.gameMin} onChange={(e) => set({ tournament: { ...input.tournament!, gameMin: Number(e.target.value) || 12 } })} /></div>
          <div><label>Ende (ca., optional)</label><input type="time" value={input.tournament.end ?? ''} onChange={(e) => set({ tournament: { ...input.tournament!, end: e.target.value || undefined } })} /></div>
        </div>}
        {!input.tournament && <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!input.bench} onChange={(e) => set({ bench: e.target.checked })} />Ich sitze voraussichtlich auf der Bank</label>}
        <label>Spielort</label>
        <div className="seg"><button className={input.home ? 'active' : ''} onClick={() => set({ home: true })}>Heim</button><button className={input.home === false ? 'active' : ''} onClick={() => set({ home: false })}>Auswärts</button></div>
        <label>Platz</label>
        <div className="chips" style={{ flexWrap: 'wrap' }}>{md.surfaces.map((s) => <button key={s.id} className={`chip ${input.surface === s.id ? 'on' : ''}`} onClick={() => set({ surface: s.id })}>{s.label}</button>)}</div>
        <label>Wetter</label>
        <div className="seg">{md.weather.map((w) => <button key={w.id} className={(input.weather ?? 'normal') === w.id ? 'active' : ''} onClick={() => set({ weather: w.id as MatchInput['weather'] })}>{w.label}</button>)}</div>
        <label>Energielevel (1 leer, 5 voll)</label>
        <div className="seg">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={input.energy === n ? 'active' : ''} onClick={() => set({ energy: n })}>{n}</button>)}</div>
        <p className="small muted" style={{ marginBottom: 0 }}>{profile?.bodyWeightKg ? `Trinkmenge gerechnet mit ${profile.bodyWeightKg} kg (Einstellungen).` : 'Trag in den Einstellungen dein Gewicht ein, dann rechnet die App die Trinkmenge aus.'}</p>
      </div>

      <div className="card">
        <h2>Beschwerden-Check vor dem Spiel</h2>
        {rd?.noTraining && <div className="notice error" style={{ marginBottom: 10 }}><b>Laut Check-in krank: nicht spielen.</b> Gib dem Trainer früh Bescheid. Gesundheit geht vor.</div>}
        {rd && rd.complaints.length > 0 && <div className="notice" style={{ marginBottom: 10 }}>Beschwerden laut Check-in: {rd.complaints.map((c) => COMPLAINT_LABEL[c]).join(', ')}. Lass dich nicht „fit machen“, wenn eine Verletzung dahinterstecken kann. Im Zweifel ärztlich oder physiotherapeutisch abklären.</div>}
        {isToday && !rd && <p className="small" style={{ marginTop: 0 }}><Link to="/health" style={{ textDecoration: 'underline' }}>Check-in für heute machen</Link>, dann berücksichtigt die App Schlaf, Krankheitszeichen und Beschwerden.</p>}
        <p className="small" style={{ margin: '0 0 6px' }}>Nur wenn du alles mit Ja beantworten kannst, spielen:</p>
        <ol className="steps">{md.readyCheck.map((q, i) => <li key={i}>{q}</li>)}</ol>
        <p className="small muted" style={{ marginBottom: 0 }}>Bei einem Nein: dem Trainer sagen, nicht spielen und die Beschwerde im Gesundheitsbereich nachlesen. Diese Prüffragen sind eine Regel der App, keine Untersuchung.</p>
        <Link className="btn" style={{ marginTop: 10 }} to="/health">Beschwerden und Warnzeichen</Link>
      </div>

      <div className="card">
        <h2>Ablauf {input.date ? new Date(input.date + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</h2>
        {input.energy !== undefined && input.energy <= 2 && <div className="notice" style={{ marginBottom: 10 }}>Energielevel niedrig. Prüf, ob du am Vortag genug Kohlenhydrate gegessen und genug geschlafen hast. Fühlst du dich krank, mach den Check-in.</div>}
        <ul className="list">{steps.map((st) => (
          <li key={st.key} style={{ alignItems: 'flex-start' }}>
            <b style={{ width: 52, flexShrink: 0, color: st.key === 'kickoff' ? 'var(--accent)' : undefined }}>{hhmm(st.at)}</b>
            <div style={{ flex: 1 }}>
              <b className="small">{st.title}</b>
              <div className="small muted">{st.text}</div>
              {st.link && <Link to={st.link.to} className="small" style={{ textDecoration: 'underline' }}>{st.link.label}</Link>}
            </div>
          </li>
        ))}</ul>
        <SourceLine ids={[...new Set(steps.flatMap((s) => s.sources))]} />
        <button className="btn" style={{ marginTop: 10 }} onClick={() => shareIcs(steps, input.date)}>Ablauf in den Kalender (mit Erinnerungen)</button>
        <p className="small muted" style={{ margin: '6px 0 0' }}>Erstellt eine Kalenderdatei: jeder Schritt als kurzer Termin mit Erinnerung zur Uhrzeit. Ändert sich der Anstoß, die Datei neu erstellen und die alten Termine löschen.</p>
      </div>

      <PackingCard ctx={{ surface: input.surface, weather: input.weather ?? 'normal', home: input.home }} date={input.date ?? dateKey()} bootLabel={(() => { const b = (surface as { prefer?: string[] } | undefined)?.prefer?.find((x) => owned.has(x)); return b ? BOOT_LABEL[b] : undefined; })()} />

      <div className="card">
        <h2>Platz und Schuhe</h2>
        {surface
          ? <>{(() => { const mine = (surface as { prefer?: string[] }).prefer?.find((b) => owned.has(b)); return mine ? <div className="notice" style={{ marginBottom: 8 }}>Von deinen Schuhen: <b>{BOOT_LABEL[mine]}</b></div> : null; })()}<b>Allgemein: {surface.boot}</b><p className="small" style={{ margin: '4px 0 0' }}>{surface.text}</p><SourceLine ids={surface.sources} /></>
          : <p className="small muted" style={{ margin: 0 }}>Wähle oben den Platz, dann zeigt die App die passende Sohle laut Herstellerangaben.</p>}
      </div>

      <SweatCheck />

      {weather && weather.tips.length > 0 && (
        <div className="card">
          <h2>Wetter: {weather.label}</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{weather.tips.map((t, i) => <li key={i} className="small">{t}</li>)}</ul>
          <SourceLine ids={weather.sources} />
        </div>
      )}

      <div className="card">
        <h2>FIFA 11+ vor dem Spiel</h2>
        <p className="small" style={{ marginTop: 0 }}>{md.fifa.note}</p>
        {md.fifa.parts.map((p) => (
          <div key={p.title} style={{ marginBottom: 10 }}>
            <b className="small">{p.title} (ca. {p.minutes} Min)</b> <span className="small muted">{p.dose}</span>
            <ol className="steps" style={{ marginTop: 4 }}>{p.items.map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
        ))}
        <p className="small muted" style={{ margin: 0 }}>Der Effekt ist für das ganze Programm mit Teil 2 an Trainingstagen belegt (Verletzungen etwa −30 bis −39 %). Für die verkürzte Spieltagsversion allein gibt es diesen Nachweis nicht.</p>
        <SourceLine ids={md.fifa.sources.concat(['sadigursky2017fifa'])} />
      </div>
    </>
  );
}

function SweatCheck() {
  const [b, setB] = useState('');
  const [a, setA] = useState('');
  const [d, setD] = useState('');
  const [mins, setMins] = useState('');
  const n = (x: string) => Number(x.replace(',', '.'));
  const ok = n(b) > 30 && n(a) > 30 && n(b) >= n(a);
  const r = ok ? rehydration(n(b), n(a), d ? n(d) : 0) : null;
  const f = (x: number, k = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: k, minimumFractionDigits: k });
  return (
    <div className="card">
      <h2>Schweißverlust-Check</h2>
      <p className="small" style={{ marginTop: 0 }}>Vor und nach dem Spiel oder Training wiegen (gleiche Kleidung, abgetrocknet).</p>
      <div className="grid2">
        <div><label>Vorher (kg)</label><input inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} /></div>
        <div><label>Nachher (kg)</label><input inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} /></div>
      </div>
      <div className="grid2">
        <div><label>Getrunken (Liter, optional)</label><input inputMode="decimal" value={d} onChange={(e) => setD(e.target.value)} /></div>
        <div><label>Dauer (Min, optional)</label><input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} /></div>
      </div>
      {r && <div className="notice small" style={{ marginTop: 10 }}>
        Verlust {f(r.lossKg)} kg ({f(r.pct)} % deines Gewichts){d ? `, geschwitzt etwa ${f(r.sweatL)} l` : ''}.<br />
        {d && n(mins) > 10 && <>Deine Schweißrate: etwa <b>{f(r.sweatL / (n(mins) / 60))} l pro Stunde</b> ((Gewichtsverlust + Getrunkenes) ÷ Stunden). Einmal im Winter und einmal im Sommer messen, dann weißt du, wie viel du pro Stunde trinken solltest.<br /></>}
        <b>Nachtrinken: etwa {f(r.drinkL)} l</b> in den nächsten 2–4 Stunden ({f(r.lossKg)} kg × 1,5 l), am besten mit etwas Natrium (0,46–1,15 g pro Liter, z. B. isotonisches Getränk oder salzige Mahlzeit dazu).
        {r.pct >= 2 && <><br />Mehr als 2 % verloren: beim nächsten Spiel mehr trinken. Etwa 2 % Verlust verschlechtern die Leistung in der Hitze (Racinais 2015).</>}
      </div>}
      <SourceLine ids={['abreu2021nutrition', 'racinais2015heat']} />
    </div>
  );
}
