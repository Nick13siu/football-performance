import { NavLink } from 'react-router-dom';
export default function TrainingTabs() {
  return (
    <div className="seg">
      <NavLink to="/training" end>Körperregion</NavLink>
      <NavLink to="/training/plans">Pläne</NavLink>
      <NavLink to="/training/run">Laufen</NavLink>
      <NavLink to="/training/videos">Videos</NavLink>
      <NavLink to="/training/history">Verlauf</NavLink>
    </div>
  );
}
