import { Navigate } from 'react-router-dom';
import { recommendedKind } from '../../engine/diy';
import { useComputedWeek } from '../../ui/useWeekPlan';

/** /training/diy ohne Bereich: Bereich aus der heutigen Wochenplanung (Kalender-Belastung). */
export default function DiyAuto() {
  const cw = useComputedWeek();
  if (!cw) return null;
  return <Navigate to={`/training/diy/${recommendedKind(cw.days[0])}`} replace />;
}
