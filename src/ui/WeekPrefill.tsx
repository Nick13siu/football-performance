import { useEffect } from 'react';
import { db } from '../db/db';
import type { Pins, PlanDay } from '../engine/weekPlan';
import { prefillPins, stalePrefill, type Prefill } from '../engine/weekPrefill';
import { PREFILL_KEY, replanWeek, savePins } from './weekPins';


/** Hält die Woche beim ersten Öffnen fest (Montags-Vorbefüllung) und plant nur Tage mit geänderten Terminen neu. Zeigt nichts an. */
export default function WeekPrefill({ days, pins }: { days: PlanDay[]; pins: Pins }) {
  const sig = JSON.stringify([days.map((d) => [d.key, d.club?.start, d.match?.start, d.sessions.map((s) => s.planId + s.sessionKey + (s.done ? 'x' : ''))]), pins]);
  useEffect(() => {
    let off = false;
    (async () => {
      const today = days[0]?.key; if (!today) return;
      const pf = (await db.settings.get(PREFILL_KEY))?.value as Prefill | undefined;
      if (off) return;
      if (!pf || pf.week !== days[0].weekKey) {
        const r = prefillPins(days, pins, today);
        await savePins(r.pins, today);
        await db.settings.put({ key: PREFILL_KEY, value: r.prefill });
        return;
      }
      // Termin in der Woche geändert: Vorbefüllung verwerfen, beim nächsten Durchlauf frisch vorbefüllen.
      if (stalePrefill(days, pf).length) await replanWeek(pins, today);
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return null;
}
