import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import TrainingTabs from './TrainingTabs';
import videos from '../../../content/videos.json';
import picks from '../../../content/playlistPicks.json';
import VideoEmbed from '../../ui/VideoEmbed';
import { db } from '../../db/db';
import { parseYouTube } from '../../engine/youtube';

type Cat = { category: string; videos: { id: string; title: string | null }[] };
export interface MyVideo { id: string; start?: number; title: string; category: string; addedAt: string }
const MY = 'myVideos';
const PLAYLIST = '__playlist';
const MINE = '__mine';
const PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLD1wLiCIfVNvJl1X2YHMpQKC81N2uXgK0';
const search = (t: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t)}`;

export default function Videos() {
  const cats = videos as Cat[];
  const mine = useLiveQuery(async () => ((await db.settings.get(MY))?.value as MyVideo[] | undefined) ?? [], []);
  const [cat, setCat] = useState(cats[1]?.category ?? cats[0].category);
  const [form, setForm] = useState<{ link: string; title: string; category: string } | null>(null);
  if (!mine) return null;
  const save = (list: MyVideo[]) => db.settings.put({ key: MY, value: list });
  const parsed = form ? parseYouTube(form.link) : null;
  const current = cats.find((c) => c.category === cat);
  const mineByTitle = new Map(mine.map((v) => [v.title, v]));
  const groups = [...new Set(picks.picks.map((p) => p.category))];

  const addForm = form && (
    <div className="card">
      <h2>Video hinzufügen</h2>
      <p className="small muted" style={{ marginTop: 0 }}>In YouTube beim Video auf Teilen → Link kopieren, dann hier einfügen.</p>
      <label>YouTube-Link</label>
      <input value={form.link} placeholder="https://youtu.be/…" onChange={(e) => setForm({ ...form, link: e.target.value })} />
      {form.link && !parsed && <p className="small" style={{ color: 'var(--warn)' }}>Das ist kein Link zu einem einzelnen YouTube-Video.</p>}
      <label>Titel</label>
      <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <label>Kategorie</label>
      <input value={form.category} list="video-cats" onChange={(e) => setForm({ ...form, category: e.target.value })} />
      <datalist id="video-cats">{[...new Set([...groups, ...cats.map((c) => c.category)])].map((c) => <option key={c} value={c} />)}</datalist>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn primary" disabled={!parsed || !form.title.trim()} onClick={async () => { await save([...mine.filter((v) => v.title !== form.title.trim()), { ...parsed!, title: form.title.trim(), category: form.category.trim() || 'Sonstiges', addedAt: new Date().toISOString() }]); setForm(null); }}>Speichern</button>
        <button className="btn" onClick={() => setForm(null)}>Abbrechen</button>
      </div>
    </div>
  );

  return (
    <>
      <TrainingTabs />
      <p className="small muted">Videos werden erst beim Antippen geladen und brauchen Internet.</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        <button className={`chip ${cat === PLAYLIST ? 'on' : ''}`} onClick={() => setCat(PLAYLIST)}>Aus deiner Playlist ({picks.picks.length})</button>
        <button className={`chip ${cat === MINE ? 'on' : ''}`} onClick={() => setCat(MINE)}>Meine Videos ({mine.length})</button>
        {cats.map((c) => <button key={c.category} className={`chip ${c.category === cat ? 'on' : ''}`} onClick={() => setCat(c.category)}>{c.category} ({c.videos.length})</button>)}
      </div>

      {cat === MINE && (
        <>
          {addForm ?? <button className="btn primary block" style={{ marginBottom: 12 }} onClick={() => setForm({ link: '', title: '', category: 'Sonstiges' })}>Video per Link hinzufügen</button>}
          {mine.length === 0 && <p className="small muted">Noch keine eigenen Videos. Sie bleiben auf diesem Gerät und im Backup.</p>}
          {[...new Set(mine.map((v) => v.category))].map((c) => (
            <div key={c}>
              <h3 className="small" style={{ margin: '8px 0' }}>{c}</h3>
              {mine.filter((v) => v.category === c).map((v) => (
                <div key={v.id + v.title}>
                  <VideoEmbed id={v.id} start={v.start} title={v.title} />
                  <button className="linkbtn small" style={{ marginTop: -8, marginBottom: 12 }} onClick={() => save(mine.filter((x) => x !== v))}>Entfernen</button>
                </div>
              ))}
            </div>
          ))}
        </>
      )}

      {cat === PLAYLIST && (
        <>
          <div className="notice small" style={{ marginBottom: 12 }}>{picks.note} <a href={PLAYLIST_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Playlist öffnen</a></div>
          {addForm}
          {groups.map((g) => (
            <div className="card" key={g}>
              <h2>{g}</h2>
              <ul className="list">{picks.picks.filter((p) => p.category === g).map((p) => {
                const saved = mineByTitle.get(p.title);
                return (
                  <li key={p.title} style={{ display: 'block' }}>
                    <b className="small">{p.title}</b>
                    <div className="small muted">{p.why}</div>
                    {saved ? <div style={{ marginTop: 8 }}><VideoEmbed id={saved.id} start={saved.start} title={saved.title} /></div> : (
                      <div className="row small" style={{ gap: 14, marginTop: 4 }}>
                        <a href={search(p.title)} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Auf YouTube suchen</a>
                        <button className="linkbtn small" onClick={() => { setForm({ link: '', title: p.title, category: p.category }); window.scrollTo(0, 0); }}>Link einfügen</button>
                      </div>
                    )}
                  </li>
                );
              })}</ul>
            </div>
          ))}
          <div className="card">
            <h2>Schon in der App</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>{picks.alreadyIn.map((t) => <li key={t} className="small">{t}</li>)}</ul>
          </div>
          <div className="card">
            <h2>Nicht übernommen</h2>
            {picks.skipped.map((s) => (
              <div key={s.why} style={{ marginBottom: 8 }}>
                <div className="small"><b>{s.why}</b></div>
                <div className="small muted">{s.titles.join(' · ')}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {current && (
        <>
          {current.videos.map((v, i) => <VideoEmbed key={v.id} id={v.id} title={v.title ?? `${current.category} – Video ${i + 1}`} />)}
          {cat === 'Core' && <p className="small muted">Fünf Übungen aus dem ersten Video (Kapitelmarken) stecken als eigene Übungen mit Animation im Plan „Core-Zirkel (aus Sascha-Huber-Video)“. Die anderen Core-Videos haben keine Kapitelmarken, deshalb habe ich ihre Übungen nicht einzeln übernommen.</p>}
        </>
      )}
    </>
  );
}
