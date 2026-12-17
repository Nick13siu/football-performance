import { useState } from 'react';
import TrainingTabs from './TrainingTabs';
import videos from '../../../content/videos.json';
import VideoEmbed from '../../ui/VideoEmbed';

type Cat = { category: string; videos: { id: string; title: string | null }[] };

export default function Videos() {
  const cats = videos as Cat[];
  const [cat, setCat] = useState(cats[1]?.category ?? cats[0].category);
  const current = cats.find((c) => c.category === cat)!;
  return (
    <>
      <TrainingTabs />
      <p className="small muted">Deine Videos aus „Trainingsplan 3.0“. Sie werden erst beim Antippen geladen und brauchen Internet.</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {cats.map((c) => <button key={c.category} className={`chip ${c.category === cat ? 'on' : ''}`} onClick={() => setCat(c.category)}>{c.category} ({c.videos.length})</button>)}
      </div>
      {current.videos.map((v, i) => <VideoEmbed key={v.id} id={v.id} title={v.title ?? `${current.category} – Video ${i + 1}`} />)}
      {cat === 'Core' && <p className="small muted">Fünf Übungen aus dem ersten Video (Kapitelmarken) stecken als eigene Übungen mit Animation im Plan „Core-Zirkel (aus Sascha-Huber-Video)“. Die anderen Core-Videos haben keine Kapitelmarken, deshalb habe ich ihre Übungen nicht einzeln übernommen.</p>}
    </>
  );
}
