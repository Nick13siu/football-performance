import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { DEFAULT_PERSONAL, packingList, WHEN_LABEL, type PackContext, type PackItem, type PackWhen } from '../engine/packing';

const PERSONAL = 'packingPersonal';
const CHECKED = 'packingChecked';

export default function PackingCard({ ctx, date, bootLabel }: { ctx: PackContext; date: string; bootLabel?: string }) {
  const personal = useLiveQuery(async () => ((await db.settings.get(PERSONAL))?.value as PackItem[] | undefined) ?? DEFAULT_PERSONAL, []);
  const checked = useLiveQuery(async () => {
    const v = (await db.settings.get(CHECKED))?.value as { date: string; ids: string[] } | undefined;
    return v && v.date === date ? v.ids : [];
  }, [date]);
  const [edit, setEdit] = useState(false);
  const [label, setLabel] = useState('');
  const [when, setWhen] = useState<PackWhen>('always');
  if (!personal || !checked) return null;
  const items = packingList(ctx, personal, bootLabel);
  const done = items.filter((i) => checked.includes(i.id)).length;
  const toggle = (id: string) => db.settings.put({ key: CHECKED, value: { date, ids: checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id] } });
  const savePersonal = (list: PackItem[]) => db.settings.put({ key: PERSONAL, value: list });

  return (
    <div className="card">
      <h2>Packliste <span className="small muted">{done}/{items.length}</span></h2>
      <p className="small muted" style={{ marginTop: 0 }}>Passt sich an Platz, Wetter und Heim/Auswärts oben an. Abhaken gilt nur für dieses Spiel.</p>
      <ul className="list">{items.map((i) => (
        <li key={i.id} onClick={() => toggle(i.id)} style={{ cursor: 'pointer' }}>
          <input type="checkbox" readOnly checked={checked.includes(i.id)} style={{ width: 20, height: 20, marginRight: 10 }} />
          <span className="small" style={{ flex: 1, textDecoration: checked.includes(i.id) ? 'line-through' : undefined, opacity: checked.includes(i.id) ? 0.6 : 1 }}>{i.label}</span>
          {i.when && i.when !== 'always' && <span className="small muted">{WHEN_LABEL[i.when]}</span>}
        </li>
      ))}</ul>
      <button className="linkbtn small" onClick={() => setEdit(!edit)}>{edit ? 'Fertig' : 'Eigene Dinge bearbeiten'}</button>
      {edit && (
        <div style={{ marginTop: 8 }}>
          <ul className="list">{personal.map((p) => (
            <li key={p.id}>
              <span className="small" style={{ flex: 1 }}>{p.label}</span>
              <select value={p.when ?? 'always'} onChange={(e) => savePersonal(personal.map((x) => (x.id === p.id ? { ...x, when: e.target.value as PackWhen } : x)))} style={{ width: 'auto', marginRight: 8 }}>
                {(Object.keys(WHEN_LABEL) as PackWhen[]).map((w) => <option key={w} value={w}>{WHEN_LABEL[w]}</option>)}
              </select>
              <button className="linkbtn small" onClick={() => savePersonal(personal.filter((x) => x.id !== p.id))}>Entfernen</button>
            </li>
          ))}</ul>
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <input placeholder="z. B. Kopfhörer" value={label} onChange={(e) => setLabel(e.target.value)} style={{ flex: 1 }} />
            <select value={when} onChange={(e) => setWhen(e.target.value as PackWhen)} style={{ width: 'auto' }}>
              {(Object.keys(WHEN_LABEL) as PackWhen[]).map((w) => <option key={w} value={w}>{WHEN_LABEL[w]}</option>)}
            </select>
          </div>
          <button className="btn" style={{ marginTop: 8 }} disabled={!label.trim()} onClick={() => { savePersonal([...personal, { id: `p_${Date.now()}`, label: label.trim(), when }]); setLabel(''); }}>Hinzufügen</button>
        </div>
      )}
    </div>
  );
}
