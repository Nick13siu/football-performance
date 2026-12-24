import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Exercise } from '../../db/types';
import { DIY_KINDS, DIY_SLOTS, DIY_TITLE, DIY_VIDEO_KINDS, diyItem, isDiyKind, pushHeavy, slotExercises, videoSlots, type DiyKind, type DiyPick, type DiySelection, type DiySlot } from '../../engine/diy';
import { startWorkout } from '../../db/workouts';
import ExerciseAnim from '../../ui/anim/ExerciseAnim';
import { animFor } from '../../ui/anim/library';
import { PICKS, pickMinutes, pickTitle, type Pick } from '../../ui/PlaylistPicks';
import { useEquipment, useLoadContext } from '../../ui/useTraining';
import { useWeekMode } from '../../ui/useWeekMode';
import { useOnline } from '../../ui/VideoEmbed';
import { gearTag, videoGearOk } from '../../ui/videoRules';
import TrainingTabs from './TrainingTabs';

const KEY = 'diySelection';
type Saved = Partial<Record<DiyKind, DiySelection>>;
const TITLE = DIY_TITLE;
const SHORT: Record<DiyKind, string> = { upper: 'Oberkörper', legs: 'Beine', core: 'Rumpf', speed: 'Speed', prehab: 'Schutz', zone2: 'Cardio' };
const SEASON_NOTE: Partial<Record<DiyKind, string>> = { legs: 'Saison: ohne Sprünge.', speed: 'Saison: nur Technik und leichte Antritte.', zone2: 'Saison: ohne harte Intervalle.' };
const ago = (iso?: string) => { if (!iso) return 'neu'; const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5); return d <= 0 ? 'zuletzt heute' : `zuletzt vor ${d} ${d === 1 ? 'Tag' : 'Tagen'}`; };

/** Videos für einen Bereich: passende Art, Muskel, Material am Ort; Beine in der Saison ohne harte Videos. */
function slotVideos(kind: DiyKind, slot: DiySlot, have: Set<string> | undefined, season: boolean): Pick[] {
  const kinds = DIY_VIDEO_KINDS[kind];
  return PICKS.filter((p) => p.kind && kinds.includes(p.kind) && pickMinutes(p) && videoSlots(kind, p.use).includes(slot.id) && videoGearOk(p, have) && !(season && p.hard)
    && !(kind === 'upper' && p.use.includes('muscle:legs')))
    .sort((a, b) => (pickMinutes(a) ?? 0) - (pickMinutes(b) ?? 0));
}

export default function Diy() {
  const { kind: k = 'upper' } = useParams();
  const kind: DiyKind = isDiyKind(k) ? k : 'upper';
  const nav = useNavigate();
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const plan = useLiveQuery(() => db.plans.get(`diy_${kind}`), [kind]);
  const saved = useLiveQuery(async () => ((await db.settings.get(KEY))?.value as Saved | undefined) ?? {}, []);
  const lc = useLoadContext();
  const eq = useEquipment();
  const wm = useWeekMode();
  const online = useOnline();
  const last = useLiveQuery(async () => {
    const done = new Map((await db.workouts.toArray()).filter((w) => w.finishedAt && w.id != null).map((w) => [w.id!, w.finishedAt!]));
    const m = new Map<string, string>();
    for (const l of await db.setLogs.toArray()) { const at = done.get(l.workoutId); if (at && (!m.has(l.exerciseId) || m.get(l.exerciseId)! < at)) m.set(l.exerciseId, at); }
    return m;
  }, []);
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<'ex' | 'video'>('ex');
  if (!exercises || !saved || !lc || !eq || !wm || !last) return null;
  const have = lc.home ? new Set(lc.home.equipment) : eq;
  const season = wm.mode === 'season';
  const sel: DiySelection = saved[kind] ?? {};
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const slots = DIY_SLOTS[kind];
  // Bereiche, die ein gewähltes Video schon abdeckt
  const coveredBy = new Map<string, Pick>();
  for (const s of slots) { const p = sel[s.id]; if (p?.type === 'video') { const v = PICKS.find((x) => x.n === p.n); if (v) for (const id of videoSlots(kind, v.use)) if (id !== s.id && !sel[id]) coveredBy.set(id, v); } }
  const save = (slotId: string, pick: DiyPick | undefined) => db.settings.put({ key: KEY, value: { ...saved, [kind]: { ...sel, [slotId]: pick } } });
  const chosenEx = slots.map((s) => sel[s.id]).filter((p): p is { type: 'ex'; id: string } => p?.type === 'ex').map((p) => exById.get(p.id)).filter((e): e is Exercise => !!e);
  const chosenVideos = slots.map((s) => sel[s.id]).filter((p): p is { type: 'video'; n: number } => p?.type === 'video').map((p) => PICKS.find((x) => x.n === p.n)).filter((v): v is Pick => !!v);
  const heavy = kind === 'upper' && pushHeavy(sel, new Set(coveredBy.keys()));
  const start = async () => {
    if (!plan || !chosenEx.length) return;
    nav(`/training/workout/${await startWorkout({ plan, sessionKey: 'A', items: chosenEx.map((e) => diyItem(kind, e)), title: TITLE[kind] })}`);
  };
  /** Coach-Vorschlag: je Pflichtbereich die Übung, die am längsten her ist (Abwechslung), nur Material vor Ort. */
  const coach = () => {
    const next: DiySelection = { ...sel };
    for (const s of slots) {
      if (s.optional) continue;
      const list = slotExercises(kind, s, exercises, have, wm.mode);
      const best = [...list].sort((a, b) => (last.get(a.id) ?? '').localeCompare(last.get(b.id) ?? ''))[0];
      if (best) next[s.id] = { type: 'ex', id: best.id };
    }
    return db.settings.put({ key: KEY, value: { ...saved, [kind]: next } });
  };
  const label = (s: DiySlot) => {
    const p = sel[s.id];
    if (p?.type === 'ex') { const e = exById.get(p.id); const it = e && diyItem(kind, e); return e ? `${e.name} · ${it!.sets} × ${it!.reps}` : 'wählen'; }
    if (p?.type === 'video') { const v = PICKS.find((x) => x.n === p.n); return v ? `▶ ${pickTitle(v)} · ${pickMinutes(v)} Min` : 'wählen'; }
    const c = coveredBy.get(s.id);
    return c ? `durch Video abgedeckt` : s.optional ? 'optional' : 'wählen';
  };

  return (
    <>
      <TrainingTabs />
      <div className="chips" style={{ marginBottom: 8, gap: 6, flexWrap: 'wrap', overflow: 'visible' }}>{DIY_KINDS.map((x) => <Link key={x} to={`/training/diy/${x}`} replace className={`chip ${x === kind ? 'on' : ''}`}>{SHORT[x]}</Link>)}</div>
      <h2 style={{ margin: '0 4px 8px' }}>{TITLE[kind]}</h2>
      {season && SEASON_NOTE[kind] && <p className="small muted" style={{ margin: '0 4px 8px' }}>{SEASON_NOTE[kind]}</p>}
      <button className="btn block" style={{ marginBottom: 10 }} onClick={coach}>Coach-Vorschlag</button>
      {lc.home && <p className="small muted" style={{ margin: '0 4px 8px' }}>📍 {lc.home.name}: nur Material vor Ort.</p>}
      {slots.map((s) => {
        const isOpen = open === s.id;
        const exs = isOpen ? slotExercises(kind, s, exercises, have, wm.mode) : [];
        const vids = isOpen ? slotVideos(kind, s, have, season) : [];
        const cur = sel[s.id];
        return (
          <div key={s.id} className="card" style={{ padding: '12px 16px' }}>
            <button className="linklike" style={{ width: '100%', textAlign: 'left' }} onClick={() => { setOpen(isOpen ? null : s.id); setTab('ex'); }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b>{s.name}</b><span className="small muted">{isOpen ? '▴' : '▾'}</span></div>
              <div className={`small ${cur ? '' : 'muted'}`} style={{ marginTop: 2 }}>{label(s)}</div>
            </button>
            {isOpen && <>
              <div className="chips" style={{ margin: '10px 0 6px' }}>
                <button className={`chip ${tab === 'ex' ? 'on' : ''}`} onClick={() => setTab('ex')}>Übungen {exs.length}</button>
                {DIY_VIDEO_KINDS[kind].length > 0 && <button className={`chip ${tab === 'video' ? 'on' : ''}`} onClick={() => setTab('video')}>Videos {vids.length}</button>}
                {cur && <button className="chip" onClick={() => save(s.id, undefined)}>Leeren</button>}
              </div>
              {tab === 'ex' && (exs.length ? <ul className="list">{exs.map((e) => {
                const it = diyItem(kind, e); const a = animFor(e.id); const on = cur?.type === 'ex' && cur.id === e.id;
                return (
                  <li key={e.id} style={{ alignItems: 'center', gap: 8 }}>
                    <div className="anim-mini" style={{ width: 64, flexShrink: 0 }}>{a ? <ExerciseAnim anim={a} height={56} /> : null}</div>
                    <div style={{ flex: 1 }}><Link to={`/training/exercise/${e.id}`} className="small"><b>{e.name}</b></Link>
                      <div className="small muted">{it.sets} × {it.reps} · {ago(last.get(e.id))} · {e.equipment.filter((q) => q !== 'bodyweight' && q !== 'mat').map((q) => ({ dumbbells: 'Kurzhanteln', pullup_bar: 'Stange', band: 'Band', plyobox: 'Box', backpack: 'Rucksack', ab_roller: 'Ab-Roller', rebounder: 'Rebounder', peloton: 'Peloton', blackroll: 'Blackroll', pitch: 'Platz' } as Record<string, string>)[q] ?? q).join(', ') || 'ohne Gerät'}</div></div>
                    <button className={`btn ${on ? 'primary' : ''}`} onClick={() => { save(s.id, { type: 'ex', id: e.id }); setOpen(null); }}>{on ? '✓' : 'Nehmen'}</button>
                  </li>
                );
              })}</ul> : <p className="small muted">Keine Übung mit dem Material vor Ort.</p>)}
              {tab === 'video' && (vids.length ? <ul className="list">{vids.map((v) => {
                const also = videoSlots(kind, v.use).filter((id) => id !== s.id).map((id) => slots.find((x) => x.id === id)!.name.split(' /')[0].split(' (')[0]);
                const on = cur?.type === 'video' && cur.n === v.n;
                return (
                  <li key={v.n} style={{ alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <Link to={`/training/videos?focus=pick-${v.n}`} className="small"><b>▶ {pickTitle(v)}</b></Link>
                      <div className="small muted">{pickMinutes(v)} Min · {gearTag(v)}{!online ? ' · offline' : ''}</div>
                      {also.length > 0 && <span className="pill" style={{ marginTop: 4 }}>deckt auch: {also.join(', ')}</span>}
                    </div>
                    <button className={`btn ${on ? 'primary' : ''}`} onClick={() => { save(s.id, { type: 'video', n: v.n }); setOpen(null); }}>{on ? '✓' : 'Nehmen'}</button>
                  </li>
                );
              })}</ul> : <p className="small muted">Kein passendes Video mit dem Material vor Ort.</p>)}
              {tab === 'video' && !online && <p className="small muted" style={{ marginBottom: 0 }}>Offline: Videos laden nicht, nimm eine Übung.</p>}
            </>}
          </div>
        );
      })}
      {heavy && <div className="notice small">Mehr Druck als Zug: Rücken oder hintere Schulter ergänzen.</div>}
      {chosenVideos.length > 0 && <div className="card small">{chosenVideos.map((v) => <div key={v.n}><Link to={`/training/videos?focus=pick-${v.n}`} style={{ textDecoration: 'underline' }}>▶ {pickTitle(v)}</Link> · {pickMinutes(v)} Min</div>)}</div>}
      <button className="btn block primary" disabled={!chosenEx.length} onClick={start}>{chosenEx.length ? `Training starten (${chosenEx.length} ${chosenEx.length === 1 ? "Übung" : "Übungen"})` : 'Erst Übungen wählen'}</button>
    </>
  );
}
