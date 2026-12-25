import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Exercise } from '../../db/types';
import { DIY_KINDS, DIY_SLOTS, DIY_TITLE, DIY_VIDEO_KINDS, DURATIONS, TOP_N, MIN_PER_EXERCISE, recommendedKind, coveredSlots, diyItem, durationVideos, exercisesFor, isDiyKind, pushHeavy, seasonBlocked, slotExercises, videoSlots, type DiyKind, type DiySelection, type DiySlot, type FrameMode } from '../../engine/diy';
import { startWorkout } from '../../db/workouts';
import ExerciseAnim from '../../ui/anim/ExerciseAnim';
import { animFor } from '../../ui/anim/library';
import { PICKS, pickLabel, pickMinutes, pickShort, type Pick } from '../../ui/PlaylistPicks';
import { useEquipment, useLoadContext } from '../../ui/useTraining';
import { isVacationActive, vacationGear, useVacation } from '../../ui/useVacation';
import { useWeekMode } from '../../ui/useWeekMode';
import { useOnline } from '../../ui/VideoEmbed';
import { gearTag, videoGearOk } from '../../ui/videoRules';
import { useComputedWeek } from '../../ui/useWeekPlan';
import TrainingTabs from './TrainingTabs';

const KEY = 'diySelection';
/** Rahmen je Art: Modus und gewählte Videos (Nick, 24.12.). */
const FRAME_KEY = 'diyFrame';
type Saved = Partial<Record<DiyKind, DiySelection>>;
/** min = gewählte Dauer (Nick, 24.12.: zuerst Dauer, dann Videos, dann Ergänzungen). */
type Frame = { mode: FrameMode; videos: number[]; min?: number };
type SavedFrames = Partial<Record<DiyKind, Frame>>;
const SHORT: Record<DiyKind, string> = { upper: 'Oberkörper', legs: 'Beine', core: 'Rumpf', speed: 'Intensiv', prehab: 'Schutz', zone2: 'Laufen/Peloton' };
const EQ: Record<string, string> = { dumbbells: 'Kurzhanteln', pullup_bar: 'Stange', band: 'Band', plyobox: 'Box', backpack: 'Rucksack', ab_roller: 'Ab-Roller', rebounder: 'Rebounder', peloton: 'Peloton', blackroll: 'Blackroll', pitch: 'Platz', towel: 'Handtuch', table: 'Tisch' };
const ago = (iso?: string) => { if (!iso) return 'neu'; const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5); return d <= 0 ? 'heute' : `vor ${d} T`; };
const slotShort = (s: DiySlot) => s.name.split(' /')[0].split(' (')[0];
const linkStyle = { textAlign: 'left', color: 'inherit', textDecoration: 'none', display: 'flex', flexDirection: 'column', gap: 4 } as const;

export default function Diy() {
  const { kind: k = 'upper' } = useParams();
  const cw = useComputedWeek();
  const kind: DiyKind = isDiyKind(k) ? k : 'upper';
  const nav = useNavigate();
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const plan = useLiveQuery(() => db.plans.get(`diy_${kind}`), [kind]);
  const saved = useLiveQuery(async () => ((await db.settings.get(KEY))?.value as Saved | undefined) ?? {}, []);
  const frames = useLiveQuery(async () => ((await db.settings.get(FRAME_KEY))?.value as SavedFrames | undefined) ?? {}, []);
  const lc = useLoadContext();
  const eq = useEquipment();
  const wm = useWeekMode();
  const online = useOnline();
  const vac = useVacation();
  const last = useLiveQuery(async () => {
    const done = new Map((await db.workouts.toArray()).filter((w) => w.finishedAt && w.id != null).map((w) => [w.id!, w.finishedAt!]));
    const m = new Map<string, string>();
    for (const l of await db.setLogs.toArray()) { const at = done.get(l.workoutId); if (at && (!m.has(l.exerciseId) || m.get(l.exerciseId)! < at)) m.set(l.exerciseId, at); }
    return m;
  }, []);
  const [sp, setSp] = useSearchParams();
  // Von der „Ich“-Figur: zum passenden Bereich scrollen.
  const slotParam = sp.get('slot');
  useEffect(() => { if (slotParam) setTimeout(() => document.getElementById(`slot-${slotParam}`)?.scrollIntoView({ block: 'start' }), 300); }, [slotParam]);
  // Aus der Woche: Einheit (Video + Übungen) in den DIY-Rahmen übernehmen, danach frei tauschbar.
  const from = sp.get('from');
  useEffect(() => {
    if (!from || !saved || !frames) return;
    (async () => {
      const [pid, key] = from.split(':');
      const pl = await db.plans.get(pid);
      const ses = pl?.sessions.find((x) => x.key === key) ?? pl?.sessions[0];
      if (ses) {
        const next: DiySelection = {};
        for (const it of ses.items) { const slot = DIY_SLOTS[kind].find((x) => x.ids.includes(it.exerciseId) && !next[x.id]); if (slot) next[slot.id] = { type: 'ex', id: it.exerciseId }; }
        const vids = ses.video != null ? [ses.video] : [];
        const v = PICKS.find((p) => p.n === ses.video);
        const sm = Number(key) || 30;
        const min = DURATIONS.reduce((a, b) => (Math.abs(b - sm) < Math.abs(a - sm) ? b : a), 30 as number);
        await db.settings.put({ key: FRAME_KEY, value: { ...frames, [kind]: { mode: vids.length ? (v && (pickMinutes(v) ?? 0) >= 25 ? 'long' : 'short') : 'none', videos: vids, min: Math.max(min, v ? pickMinutes(v) ?? 0 : 0) } } });
        await db.settings.put({ key: KEY, value: { ...saved, [kind]: next } });
      }
      sp.delete('from'); setSp(sp, { replace: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, !!saved, !!frames, kind]);
  if (!exercises || !saved || !frames || !lc || !eq || !wm || !last || vac === undefined) return null;
  // Urlaub: nur das Urlaubs-Material (wie im Wochenplan), sonst Material am Ort.
  const vacOn = isVacationActive(vac);
  const have = vacOn ? vacationGear(vac!) : lc.home ? new Set(lc.home.equipment) : eq;
  const season = wm.mode === 'season';
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const slots = DIY_SLOTS[kind];
  const hasVideos = DIY_VIDEO_KINDS[kind].length > 0;

  // Auswahl; alte Video-Auswahl je Bereich (bis 24.12.) wird zum Rahmen.
  const sel0: DiySelection = saved[kind] ?? {};
  const oldVids = Object.values(sel0).filter((p) => p?.type === 'video').map((p) => (p as { n: number }).n);
  const frame: Frame = frames[kind] ?? { mode: hasVideos ? (oldVids.length ? 'short' : 'long') : 'none', videos: oldVids };
  const sel: DiySelection = Object.fromEntries(Object.entries(sel0).filter(([, p]) => p?.type === 'ex'));
  const chosenVideos = frame.videos.map((n) => PICKS.find((p) => p.n === n)).filter((v): v is Pick => !!v);
  const covered = coveredSlots(kind, chosenVideos);
  const saveSel = (next: DiySelection) => db.settings.put({ key: KEY, value: { ...saved, [kind]: next } });
  const saveFrame = (f: Frame) => db.settings.put({ key: FRAME_KEY, value: { ...frames, [kind]: f } });
  /** Mehrere Übungen je Bereich (Nick, 25.12.): erste unter slotId, weitere unter slotId+exId. */
  const picksOf = (slotId: string) => Object.entries(sel).filter(([k, p]) => (k === slotId || k.startsWith(slotId + '+')) && p?.type === 'ex').map(([k, p]) => ({ k, id: (p as { id: string }).id }));
  const pickEx = (slotId: string, id: string) => {
    const cur = picksOf(slotId);
    const hit = cur.find((x) => x.id === id);
    const next: DiySelection = { ...sel };
    if (hit) {
      delete next[hit.k];
      // Erste Wahl entfernt: nächste rückt nach, damit der Bereich als abgedeckt zählt.
      const rest = cur.filter((x) => x.k !== hit.k);
      if (hit.k === slotId && rest.length) { delete next[rest[0].k]; next[slotId] = { type: 'ex', id: rest[0].id }; }
    } else next[next[slotId] ? `${slotId}+${id}` : slotId] = { type: 'ex', id };
    return saveSel(next);
  };
  const dur = frame.min;
  const videoMin = chosenVideos.reduce((a, v) => a + (pickMinutes(v) ?? 0), 0);
  const pickVideo = (n: number) => {
    const on = frame.videos.includes(n);
    // Beliebig viele Videos (Nick, 25.12.): die Zeit ist nur ein Richtwert.
    const videos = on ? frame.videos.filter((x) => x !== n) : [...frame.videos, n];
    return saveFrame({ ...frame, mode: videos.length ? frame.mode === 'none' ? 'short' : frame.mode : frame.mode, videos });
  };
  const setDur = (min: number) => {
    // Nur Videos, die allein länger als die neue Dauer sind, fallen raus; die Summe ist ein Richtwert.
    const videos = frame.videos.filter((n) => (pickMinutes(PICKS.find((p) => p.n === n)!) ?? 0) <= min);
    return saveFrame({ ...frame, min, videos });
  };
  const noVideo = () => saveFrame({ ...frame, mode: frame.mode === 'none' ? 'short' : 'none', videos: [] });

  const options = (s: DiySlot) => slotExercises(kind, s, exercises, have, wm.mode);
  const vidOptions = hasVideos && dur ? durationVideos(kind, PICKS.map((p) => ({ ...p, min: pickMinutes(p) })), dur, (v) => videoGearOk(v as Pick, have), season) as unknown as Pick[] : [];
  const nEx = dur ? exercisesFor(dur, videoMin) : 0;
  const chosenEx = slots.flatMap((s) => picksOf(s.id)).map((p) => exById.get(p.id)).filter((e): e is Exercise => !!e);
  const totalMin = videoMin + chosenEx.length * MIN_PER_EXERCISE;
  const heavy = kind === 'upper' && pushHeavy(sel, covered);
  const gaps = slots.filter((s) => !covered.has(s.id));
  const inVideo = slots.filter((s) => covered.has(s.id));
  const required = gaps.filter((s) => !s.optional);
  const optional = gaps.filter((s) => s.optional);
  const ready = chosenEx.length > 0 || chosenVideos.length > 0;

  const start = async () => {
    if (!plan || !ready) return;
    nav(`/training/workout/${await startWorkout({ plan, sessionKey: 'A', items: chosenEx.map((e) => diyItem(kind, e)), videos: chosenVideos.map((v) => v.n), title: DIY_TITLE[kind] })}`);
  };
  /** Coach-Vorschlag: Rahmen-Video, dann je offenen Pflichtbereich unter den wirksamsten 3 die am längsten nicht gemachte Übung. */
  const coach = async () => {
    const min = dur ?? 30;
    const vids: number[] = [];
    if (hasVideos && frame.mode !== 'none') { const v = vidOptions[0]; if (v) vids.push(v.n); }
    const vm = vids.reduce((a, n) => a + (pickMinutes(PICKS.find((p) => p.n === n)!) ?? 0), 0);
    const cov = coveredSlots(kind, vids.map((n) => PICKS.find((p) => p.n === n)!));
    const next: DiySelection = {};
    let room = exercisesFor(min, vm);
    for (const s of [...slots.filter((x) => !x.optional), ...slots.filter((x) => x.optional)]) {
      if (room <= 0 || cov.has(s.id)) continue;
      const top = options(s).filter((e) => !(season && seasonBlocked(kind, e))).slice(0, TOP_N);
      const best = [...top].sort((a, b) => (last.get(a.id) ?? '').localeCompare(last.get(b.id) ?? ''))[0];
      if (best) { next[s.id] = { type: 'ex', id: best.id }; room--; }
    }
    await saveFrame({ ...frame, min, videos: vids });
    await saveSel(next);
  };

  const exCard = (s: DiySlot, e: Exercise) => {
    const it = diyItem(kind, e); const a = animFor(e.id); const on = picksOf(s.id).some((x) => x.id === e.id);
    return (
      <li key={e.id} className={`optcard ${on ? 'on' : ''}`}>
        <button className="linklike" style={linkStyle} aria-pressed={on} onClick={() => pickEx(s.id, e.id)}>
          <div className="anim-mini">{a ? <ExerciseAnim anim={a} height={64} /> : null}</div>
          <span className="t">{on ? '✓ ' : ''}{e.name}</span>
          <span className="m">{it.sets} × {it.reps} · {ago(last.get(e.id))}</span>
          <span className="m">{e.equipment.filter((q) => q !== 'bodyweight' && q !== 'mat').map((q) => EQ[q] ?? q).join(', ') || 'ohne Gerät'}</span>
        </button>
        <Link to={`/training/exercise/${e.id}`} className="small muted" aria-label={`${e.name}: Anleitung`}>ℹ️ So geht’s</Link>
      </li>
    );
  };
  const slotBlock = (s: DiySlot) => {
    const list = options(s);
    // Alle Möglichkeiten direkt zeigen (Nick, 24.12.), wirksamste zuerst.
    const show = list;
    const curs = picksOf(s.id).map((x) => exById.get(x.id)).filter((e): e is Exercise => !!e);
    const cur = curs[0];
    // Gewählte Übungen bleiben sichtbar, auch wenn sie nicht in der Liste stehen.
    const cards = [...show, ...curs.filter((c) => !show.includes(c))];
    return (
      <div key={s.id} className="diy-slot" id={`slot-${s.id}`}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b>{s.name}</b>{cur ? <span className="pill ok">✓{curs.length > 1 ? ` ${curs.length}` : ''}</span> : null}</div>
        {list.length ? <ul className="optgrid">{cards.map((e) => exCard(s, e))}</ul> : <p className="small muted">Keine Übung mit dem Material vor Ort.</p>}
      </div>
    );
  };

  // Bereich aus der Wochenplanung (Kalender-Belastung): heutige Einheit, sonst Oberkörper inkl. Rumpf (Nick, 24.12.).
  const rec = recommendedKind(cw?.days[0]);
  const step = (n: number, t: string, extra?: React.ReactNode) => <div className="diy-step"><span className="diy-num">{n}</span><b>{t}</b>{extra}</div>;
  return (
    <>
      <TrainingTabs />
      <div className="diy-area">
        <div className="small muted">Bereich{rec === kind ? ' · heute empfohlen' : ''}</div>
        <div className="diy-area-name">{DIY_TITLE[kind].replace(' DIY', '')}</div>
        <div className="chips" style={{ gap: 6, flexWrap: 'wrap', overflow: 'visible', margin: '8px 0 0', paddingBottom: 0 }}>{DIY_KINDS.filter((x) => x !== kind).map((x) => <Link key={x} to={`/training/diy/${x}`} replace className="chip">{SHORT[x]}{x === rec ? ' ★' : ''}</Link>)}</div>
      </div>
      {(vacOn || lc.home) && <p className="small muted" style={{ margin: '0 4px 8px' }}>📍 {vacOn ? 'Urlaub' : lc.home!.name}: nur Material vor Ort.</p>}

      <div className="card" style={{ padding: '12px 16px' }}>
        {step(1, 'Wie viel Zeit?')}
        <div className="seg3">{DURATIONS.map((m) => <button key={m} className={`chip ${dur === m ? 'on' : ''}`} onClick={() => setDur(m)}>{m} Min</button>)}</div>
      </div>

      {!dur && <p className="small muted" style={{ margin: '0 4px 12px' }}>Erst Dauer wählen.</p>}
      {dur && hasVideos && (
        <div className="card" style={{ padding: '12px 16px' }}>
          {step(2, 'Videos wählen', <span className="small muted" style={{ marginLeft: 'auto' }}>{chosenVideos.length} gewählt · {videoMin} Min</span>)}
          {frame.mode !== 'none' && (vidOptions.length ? <>
            <ul className="optgrid">{(() => { const shown = vidOptions; return [...shown, ...chosenVideos.filter((v) => !shown.some((x) => x.n === v.n))]; })().map((v) => {
              const on = frame.videos.includes(v.n);
              const cov = videoSlots(kind, v.use).map((id) => slotShort(slots.find((x) => x.id === id)!));
              return (
                <li key={v.n} className={`optcard ${on ? 'on' : ''}`}>
                  <button className="linklike" style={linkStyle} aria-pressed={on} onClick={() => pickVideo(v.n)}>
                    <span className="t">{on ? '✓ ' : '▶ '}{pickShort(v)}</span>
                    <span className="m nowrap">{pickMinutes(v)} Min</span>
                    <span className="m">{cov.join(', ')}</span>
                    <span className="m">{gearTag(v)}{!online ? ' · offline' : ''}</span>
                  </button>
                  <Link to={`/training/videos?focus=pick-${v.n}`} className="small muted">▶ Ansehen</Link>
                </li>
              );
            })}</ul>
          </> : <p className="small muted">Kein Video passt in {dur} Min.</p>)}
          <button className={`chip ${frame.mode === 'none' ? 'on' : ''}`} style={{ marginTop: 8 }} onClick={noVideo}>{frame.mode === 'none' ? '✓ ' : ''}Ohne Video</button>
        </div>
      )}

      {dur && <>
        <div className="chips diy-cover" aria-label="Abdeckung">{slots.filter((s) => !s.optional || covered.has(s.id) || sel[s.id]).map((s) => {
          const by = covered.has(s.id) ? 'video' : sel[s.id] ? 'ex' : '';
          return <span key={s.id} className={`pill ${by ? 'ok' : ''}`}>{by === 'video' ? '▶ ' : by ? '✓ ' : '○ '}{slotShort(s)}</span>;
        })}</div>

        <div className="card" style={{ padding: '12px 16px' }}>
          {step(hasVideos ? 3 : 2, 'Ergänzen', <span className="small muted" style={{ marginLeft: 'auto' }}>{chosenEx.length} gewählt · ≈ {totalMin}/{dur} Min{nEx > chosenEx.length ? ` · Platz für ${nEx - chosenEx.length}` : ''}</span>)}
          <button className="btn block" style={{ margin: '4px 0 8px' }} onClick={coach}>Coach-Vorschlag</button>
          {required.length === 0 && <p className="small muted" style={{ margin: 0 }}>Alles durch Video abgedeckt.</p>}
          {required.map(slotBlock)}
          {inVideo.length > 0 && <details className="diy-opt"><summary className="small"><b>Auch im Video</b> · {inVideo.map(slotShort).join(', ')}</summary>{inVideo.map(slotBlock)}</details>}
          {optional.length > 0 && <details className="diy-opt" open={optional.some((o) => o.id === slotParam) || undefined}><summary className="small"><b>Optional</b> · {optional.map(slotShort).join(', ')}</summary>{optional.map(slotBlock)}</details>}
        </div>
      </>}
      {heavy && <div className="notice small">Mehr Druck als Zug: Rücken oder hintere Schulter ergänzen.</div>}
      {chosenVideos.length > 0 && <div className="small" style={{ margin: '0 4px 8px' }}>{chosenVideos.map((v) => <div key={v.n}>▶ {pickLabel(v)}</div>)}</div>}
      <button className="btn block primary" disabled={!ready} onClick={start}>{ready ? `Training starten${chosenEx.length ? ` (${chosenEx.length} ${chosenEx.length === 1 ? 'Übung' : 'Übungen'})` : ''}` : 'Video oder Übung wählen'}</button>
    </>
  );
}
