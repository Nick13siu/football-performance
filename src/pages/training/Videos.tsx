import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import TrainingTabs from './TrainingTabs';
import videos from '../../../content/videos.json';
import { useSearchParams } from 'react-router-dom';
import VideoEmbed from '../../ui/VideoEmbed';
import { db } from '../../db/db';
import { parseYouTube } from '../../engine/youtube';
import { PickRow, MY_VIDEOS, PICKS, type MyVideo } from '../../ui/PlaylistPicks';
import { VIDEO_AREAS, pickArea, textArea, type VideoArea } from '../../engine/videoAreas';

type Cat = { category: string; videos: { id: string; title: string | null }[] };
const MY = MY_VIDEOS;
const PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLD1wLiCIfVNvJl1X2YHMpQKC81N2uXgK0';

export default function Videos() {
  const cats = videos as Cat[];
  const mine = useLiveQuery(async () => ((await db.settings.get(MY))?.value as MyVideo[] | undefined) ?? [], []);
  const [params] = useSearchParams();
  const focusPick = PICKS.find((p) => `pick-${p.n}` === params.get('focus'));
  const [area, setArea] = useState<VideoArea>(focusPick ? pickArea(focusPick) : 'upper');
  // Sprung zu einem Video (z. B. aus DIY): passenden Bereich öffnen, auch wenn die Seite schon offen ist.
  useEffect(() => { if (focusPick) setArea(pickArea(focusPick)); }, [focusPick]);
  const [form, setForm] = useState<{ link: string; title: string; category: string } | null>(null);
  if (!mine) return null;
  const save = (list: MyVideo[]) => db.settings.put({ key: MY, value: list });
  const parsed = form ? parseYouTube(form.link) : null;
  // Eigene Videos, die nur der gespeicherte Link eines Playlist-Videos sind, stehen schon beim Playlist-Eintrag.
  const pickTitles = new Set(PICKS.map((p) => p.title));
  const own = mine.filter((v) => !pickTitles.has(v.title));
  const count = (a: VideoArea) => PICKS.filter((p) => pickArea(p) === a).length + own.filter((v) => textArea(v.category) === a).length + cats.filter((c) => textArea(c.category) === a).reduce((n, c) => n + c.videos.length, 0);
  const areaPicks = PICKS.filter((p) => pickArea(p) === area);
  const areaOwn = own.filter((v) => textArea(v.category) === area);
  const areaCats = cats.filter((c) => textArea(c.category) === area);

  const addForm = form && (
    <div className="card">
      <h2>Video hinzufügen</h2>
      <label>YouTube-Link</label>
      <input value={form.link} placeholder="https://youtu.be/…" onChange={(e) => setForm({ ...form, link: e.target.value })} />
      {form.link && !parsed && <p className="small" style={{ color: 'var(--warn)' }}>Das ist kein Link zu einem einzelnen YouTube-Video.</p>}
      <label>Titel</label>
      <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <label>Bereich</label>
      <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{VIDEO_AREAS.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}</select>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn primary" disabled={!parsed || !form.title.trim()} onClick={async () => { await save([...mine.filter((v) => v.title !== form.title.trim()), { ...parsed!, title: form.title.trim(), category: form.category, addedAt: new Date().toISOString() }]); setForm(null); }}>Speichern</button>
        <button className="btn" onClick={() => setForm(null)}>Abbrechen</button>
      </div>
    </div>
  );

  return (
    <>
      <TrainingTabs />
      <div className="video-areas">{VIDEO_AREAS.map((a) => (
        <button key={a.id} className={`video-area ${a.id === area ? 'on' : ''}`} onClick={() => setArea(a.id)}><span aria-hidden="true">{a.icon}</span>{a.name}<small>{count(a.id)}</small></button>
      ))}</div>

      {areaPicks.length > 0 && (
        <div className="card">
          <h2>Playlist <span className="small muted" style={{ fontWeight: 400 }}>({areaPicks.length})</span></h2>
          <ul className="list">{areaPicks.map((p) => <PickRow key={p.n} pick={p} mine={mine} />)}</ul>
        </div>
      )}

      {areaOwn.length > 0 && <h3 className="small muted" style={{ margin: '12px 4px 8px' }}>MEINE VIDEOS</h3>}
      {areaOwn.map((v) => (
        <div key={v.id + v.title}>
          <VideoEmbed id={v.id} start={v.start} title={v.title} />
          <button className="linkbtn small" style={{ marginTop: -8, marginBottom: 12 }} onClick={() => save(mine.filter((x) => x !== v))}>Entfernen</button>
        </div>
      ))}

      {areaCats.map((c) => (
        <div key={c.category}>
          <h3 className="small muted" style={{ margin: '12px 4px 8px' }}>{c.category.toUpperCase()}</h3>
          {c.videos.map((v, i) => <VideoEmbed key={v.id} id={v.id} title={v.title ?? `${c.category} – Video ${i + 1}`} />)}
        </div>
      ))}

      {addForm ?? <button className="btn block" style={{ margin: '4px 0 12px' }} onClick={() => setForm({ link: '', title: '', category: VIDEO_AREAS.find((a) => a.id === area)!.name })}>＋ Eigenes Video</button>}
      <p className="small muted" style={{ textAlign: 'center' }}><a href={PLAYLIST_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Playlist auf YouTube öffnen</a></p>
    </>
  );
}
