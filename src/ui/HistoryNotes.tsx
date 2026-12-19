import { Link } from 'react-router-dom';
import type { HistoryNote } from '../engine/history';

export default function HistoryNotes({ notes }: { notes: HistoryNote[] }) {
  if (notes.length === 0) return null;
  return (
    <div className="notice small" style={{ marginBottom: 12 }}>
      <b>Wegen deiner Vorbelastungen</b>
      {notes.map((n) => (
        <p key={n.flag} style={{ margin: '6px 0 0' }}>
          {n.text}
          {n.planId && !n.planId.startsWith('video:') && <> <Link to={`/training/plan/${n.planId}`} style={{ textDecoration: 'underline' }}>Zum Programm</Link></>}
        </p>
      ))}
      <p className="muted" style={{ margin: '6px 0 0' }}>Keine Diagnose. Bei Schmerzen abbrechen und abklären lassen.</p>
    </div>
  );
}
