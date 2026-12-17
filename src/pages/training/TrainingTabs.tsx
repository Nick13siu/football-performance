import { NavLink } from 'react-router-dom';
export default function TrainingTabs() {
  return (
    <div className="seg many">
      <NavLink to="/training" end>Übungen</NavLink>
      <NavLink to="/training/week">Woche</NavLink>
      <NavLink to="/training/plans">Pläne</NavLink>
      <NavLink to="/training/run">Laufen</NavLink>
      <NavLink to="/training/videos">Videos</NavLink>
      <NavLink to="/training/history">Verlauf</NavLink>
    </div>
  );
}
