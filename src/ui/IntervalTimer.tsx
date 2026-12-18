import { useEffect, useState } from 'react';
import { beep, unlockAudio } from './workoutTools';

/** EMOM- und Intervall-Timer: Runden × Sekunden, Ton zu Beginn jeder Runde und 3-2-1 am Ende. */
export default function IntervalTimer() {
  const [rounds, setRounds] = useState(10);
  const [secs, setSecs] = useState(60);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (start == null) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [start]);
  const elapsed = start == null ? 0 : (now - start) / 1000;
  const round = Math.floor(elapsed / secs) + 1;
  const left = Math.ceil(secs - (elapsed % secs));
  const done = start != null && round > rounds;
  useEffect(() => {
    if (start == null) return;
    if (done) { beep(600, 660); setStart(null); return; }
    if (left <= 3 && left >= 1) beep(120, 990);
  }, [left, done, start]);
  useEffect(() => { if (start != null && round > 1 && round <= rounds) beep(350, 1320); }, [round, start, rounds]);
  return (
    <div className="card">
      <h2>Intervall-Timer (EMOM)</h2>
      {start == null ? <>
        <div className="grid2">
          <div><label>Runden</label><input type="number" inputMode="numeric" min={1} value={rounds} onChange={(e) => setRounds(Math.max(1, Number(e.target.value) || 1))} /></div>
          <div><label>Sekunden je Runde</label><input type="number" inputMode="numeric" min={10} step={5} value={secs} onChange={(e) => setSecs(Math.max(10, Number(e.target.value) || 60))} /></div>
        </div>
        <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {[[10, 60, 'EMOM 10'], [8, 30, '8 × 30 s'], [6, 120, 'Sprintpausen 2 Min']].map(([r, s, l]) => <button key={String(l)} className="chip" onClick={() => { setRounds(Number(r)); setSecs(Number(s)); }}>{l}</button>)}
        </div>
        <button className="btn primary block" style={{ marginTop: 10 }} onClick={() => { unlockAudio(); beep(350, 1320); setNow(Date.now()); setStart(Date.now()); }}>Start</button>
      </> : <>
        <div style={{ fontSize: 44, fontWeight: 800, textAlign: 'center' }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</div>
        <div className="small muted" style={{ textAlign: 'center' }}>Runde {Math.min(round, rounds)} von {rounds}</div>
        <button className="btn block" style={{ marginTop: 10 }} onClick={() => setStart(null)}>Stopp</button>
      </>}
      <p className="small muted" style={{ marginBottom: 0 }}>Ton zu jeder neuen Runde, 3-2-1 vor dem Ende. Stummschalter am iPhone aus, damit du ihn hörst.</p>
    </div>
  );
}
