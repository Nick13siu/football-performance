import { Link, useParams } from 'react-router-dom';
import symptoms from '../../content/symptoms.json';
import SourceLine from '../ui/SourceLine';
import { EmergencyCard } from './Health';

const STATUS: Record<string, { label: string; cls: string }> = {
  pause: { label: 'Training pausieren', cls: 'danger' },
  reduce: { label: 'Nur leicht', cls: 'warn' },
  adapt: { label: 'Training anpassen', cls: 'warn' },
};

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <div className="card"><h2>{title}</h2><ul style={{ margin: 0, paddingLeft: 18 }}>{items.map((x, i) => <li key={i} className="small" style={{ marginBottom: 4 }}>{x}</li>)}</ul></div>;
}

export default function SymptomDetail() {
  const { id } = useParams();
  const s = symptoms.items.find((x) => x.id === id);
  if (!s) return <div className="card"><p>Nicht gefunden.</p><Link to="/health">Zurück</Link></div>;
  const st = STATUS[s.training.status];
  return (
    <>
      <Link to="/health" className="small muted">← Gesundheit</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <h2>{s.kind === 'illness' ? 'Krankheit' : 'Beschwerden'}</h2>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{s.title}</div>
        <p className="small" style={{ marginBottom: 0 }}>{s.causes}</p>
      </div>
      {s.urgent.length > 0 && (
        <div className="notice error" style={{ marginBottom: 12 }}>
          <b>Sofort ärztliche Hilfe holen (116117, bei Lebensgefahr 112), wenn:</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{s.urgent.map((x, i) => <li key={i} className="small">{x}</li>)}</ul>
        </div>
      )}
      <div className="card">
        <h2>Training</h2>
        <span className={`pill ${st.cls}`}>{st.label}</span>
        <p className="small" style={{ marginBottom: 0 }}>{s.training.text}</p>
        {'plan' in s && s.plan && <Link className="btn" style={{ marginTop: 10 }} to={`/training/plan/${s.plan}`}>Passendes Programm ansehen</Link>}
      </div>
      <Section title="Im Alltag" items={s.everyday} />
      <Section title="Regeneration" items={s.recovery} />
      <Section title="Ärztlich abklären, wenn" items={s.doctor} />
      <div className="card">
        <p className="small muted" style={{ marginTop: 0 }}>{symptoms.disclaimer} Außerhalb der Sprechzeiten: 116117.</p>
        <SourceLine ids={s.sources} />
      </div>
      <EmergencyCard />
    </>
  );
}
