import { describe, expect, it } from 'vitest';
import { parseActivityFile } from '../src/engine/activityFile';

const tcx = `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-12-17T16:00:00.000Z</Id>
<Lap StartTime="2026-12-17T16:00:00.000Z"><TotalTimeSeconds>1500.0</TotalTimeSeconds><DistanceMeters>5000.0</DistanceMeters><AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm></Lap>
<Lap StartTime="2026-12-17T16:25:00.000Z"><TotalTimeSeconds>900.0</TotalTimeSeconds><DistanceMeters>3000.0</DistanceMeters><AverageHeartRateBpm><Value>160</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>178</Value></MaximumHeartRateBpm></Lap>
</Activity></Activities></TrainingCenterDatabase>`;

const gpx = `<gpx><trk><type>running</type><trkseg>
<trkpt lat="53.6000" lon="9.9000"><time>2026-12-17T16:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
<trkpt lat="53.6090" lon="9.9000"><time>2026-12-17T16:05:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>150</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
</trkseg></trk></gpx>`;

describe('Lauf-Datei einlesen', () => {
  it('TCX: Runden summiert, Puls nach Zeit gewichtet', () => {
    const a = parseActivityFile(tcx);
    expect(a).toMatchObject({ minutes: 40, km: 8, maxHr: 178, sport: 'Running' });
    // (150 × 1500 + 160 × 900) / 2400 = 153,75 -> 154
    expect(a.avgHr).toBe(154);
  });
  it('GPX: Strecke aus Koordinaten, Dauer aus Zeitstempeln', () => {
    const a = parseActivityFile(gpx);
    expect(a.minutes).toBe(5);
    // 0,009° Breite ≈ 1,0 km
    expect(a.km).toBeCloseTo(1.0, 1);
    expect(a.avgHr).toBe(145);
  });
  it('unbekanntes Format', () => { expect(() => parseActivityFile('hallo')).toThrow(/TCX oder GPX/); });
});
