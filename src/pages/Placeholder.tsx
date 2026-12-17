export default function Placeholder({ title, step }: { title: string; step: string }) {
  return <div className="card"><h2>{title}</h2><p className="muted small">Wird in {step} gebaut. Das Grundgerüst (Navigation, Datenbank, Kalender) steht bereits.</p></div>;
}
