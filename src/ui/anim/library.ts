import type { Anim, Bend, Guide, Pose, V } from './engine';
import { BAND_ANIMS } from './band';

// Hilfen --------------------------------------------------------------------------------------
const stand = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 92], torso: 0, hands: [[3, 88], [-3, 88]], feet: [[3, 5], [-3, 5]], ...o });
const flipB = (b: Bend): Bend => (b === 'f' ? 'b' : b === 'b' ? 'f' : b);
/** Spiegeln: Figur schaut nach -x. */
const mirror = (p: Pose): Pose => ({
  ...p,
  hip: [-p.hip[0], p.hip[1]],
  torso: -p.torso,
  head: -(p.head ?? 0),
  hands: [[-p.hands[0][0], p.hands[0][1]], [-p.hands[1][0], p.hands[1][1]]],
  feet: [[-p.feet[0][0], p.feet[0][1]], [-p.feet[1][0], p.feet[1][1]]],
  toe: [180 - (p.toe?.[0] ?? 0), 180 - (p.toe?.[1] ?? 0)],
  elbow: [flipB(p.elbow?.[0] ?? 'b'), flipB(p.elbow?.[1] ?? 'b')],
  knee: [flipB(p.knee?.[0] ?? 'f'), flipB(p.knee?.[1] ?? 'f')],
  ball: p.ball ? [-p.ball[0], p.ball[1]] : undefined,
  face: p.face === -1 ? 1 : -1,
});
/** Seiten tauschen (nah ↔ fern), z. B. für Laufzyklen. */
const swap = (p: Pose): Pose => ({
  ...p,
  hands: [p.hands[1], p.hands[0]],
  feet: [p.feet[1], p.feet[0]],
  toe: p.toe ? [p.toe[1], p.toe[0]] : undefined,
  elbow: p.elbow ? [p.elbow[1], p.elbow[0]] : undefined,
  knee: p.knee ? [p.knee[1], p.knee[0]] : undefined,
});
/** Pose entlang x verschieben. */
const shift = (p: Pose, dx: number): Pose => ({ ...p, hip: [p.hip[0] + dx, p.hip[1]], hands: [[p.hands[0][0] + dx, p.hands[0][1]], [p.hands[1][0] + dx, p.hands[1][1]]], feet: [[p.feet[0][0] + dx, p.feet[0][1]], [p.feet[1][0] + dx, p.feet[1][1]]], ball: p.ball ? [p.ball[0] + dx, p.ball[1]] : undefined });
const lab = (p: Pose, label: string, hold?: number, ms?: number): Pose => ({ ...p, label, hold: hold ?? p.hold, ms: ms ?? p.ms });

// Grundpositionen --------------------------------------------------------------------------------
const BAR: V = [0, 215];
const hang: Pose = { hip: [0, 109], torso: 0, hands: [[2, 213], [-2, 213]], feet: [[-10, 26], [-14, 28]], toe: [-60, -60] };
const chinTop: Pose = { hip: [-6, 157], torso: -8, hands: [[2, 213], [-2, 213]], elbow: ['d', 'd'], feet: [[-18, 76], [-22, 78]], toe: [-60, -60] };

const pushTop: Pose = { hip: [0, 42], torso: 70, hands: [[47, 5], [45, 5]], feet: [[-82.7, 11.9], [-82.7, 11.9]], toe: [-75, -75] };
const pushBottom: Pose = { hip: [5.1, 24.2], torso: 82, hands: [[47, 5], [45, 5]], feet: [[-82.7, 11.9], [-82.7, 11.9]], toe: [-75, -75] };

const plankP: Pose = { hip: [4.9, 24.1], torso: 80.8, hands: [[81, 5], [79, 5]], elbow: ['d', 'd'], feet: [[-82, 10], [-82, 10]], toe: [-75, -75] };

// Laufen: zwei Halbschritte, Seiten werden getauscht.
// nahes Bein schwingt vor, nahe Hand geht zurück (Gegenarm).
const jogA: Pose = { hip: [0, 90], torso: 8, hands: [[-22, 114], [32, 120]], elbow: ['b', 'd'], feet: [[22, 32], [-30, 9]], knee: ['f', 'f'], toe: [-10, -35] };
const sprintA: Pose = { hip: [0, 91], torso: 20, hands: [[-14, 108], [48, 116]], elbow: ['b', 'd'], feet: [[32, 50], [-46, 12]], knee: ['f', 'f'], toe: [-10, -45] };
const run = (a: Pose, ms: number): Anim => ({ frames: [{ ...a, hold: 0, ms }, { ...swap(a), hold: 0, ms }], cycle: true });

const supineHip: V = [0, 8];

// Bibliothek --------------------------------------------------------------------------------------
const pullup: Anim = {
  props: [{ t: 'bar', x: BAR[0], y: BAR[1] }],
  frames: [lab(hang, 'Ganz aushängen', 500, 1000), lab(chinTop, 'Kinn über die Stange', 300, 1400)],
};

export const ANIMS: Record<string, Anim> = {
  pullup,
  chinup: pullup,
  cluster_pullup: pullup,
  band_assisted_pullup: { ...pullup, band: [[BAR, 'f0']] },
  dead_hang: { props: pullup.props, frames: [lab(hang, 'Aktiv hängen, Schultern leicht nach unten', 1500, 900), lab({ ...hang, hip: [0, 110.5] }, 'ruhig atmen', 1500, 900)] },
  scapular_pullup: {
    props: pullup.props,
    frames: [lab({ ...hang, hip: [0, 108] }, 'Schultern locker oben', 300, 800), lab({ ...hang, hip: [0, 114] }, 'Schulterblätter runter, Arme bleiben lang', 800, 800)],
  },
  negative_pullup: {
    props: [{ t: 'bar', x: 0, y: 215 }, { t: 'box', x: -45, y: 0, w: 40, h: 45, label: 'Box' }],
    cycle: true,
    frames: [
      lab({ hip: [-22, 128], torso: 0, hands: [[2, 213], [-2, 213]], elbow: ['d', 'd'], feet: [[-22, 50], [-28, 50]] }, 'Von der Box hochsteigen', 400, 700),
      lab(chinTop, 'Oben halten', 900, 3200),
      lab(hang, '3–5 s langsam ablassen', 400, 900),
    ],
  },
  hanging_knee_raise: {
    props: pullup.props,
    frames: [lab(hang, 'Aushängen', 400, 1000), lab({ hip: [4, 114], torso: -6, hands: [[2, 213], [-2, 213]], feet: [[42, 74], [40, 76]], knee: ['u', 'u'], toe: [-60, -60] }, 'Knie zur Brust, Becken einrollen', 400, 1200)],
  },
  db_row: {
    props: [{ t: 'box', x: -28, y: 0, w: 60, h: 45, label: 'Bank' }],
    arrow: 'hand',
    db: ['h0'],
    frames: [
      lab({ hip: [-5, 85], torso: 78, hands: [[46, 42], [52, 47]], feet: [[-14, 5], [-22, 49]], knee: ['f', 'f'], toe: [0, 180] }, 'Arm lang, Rücken gerade', 300, 900),
      lab({ hip: [-5, 85], torso: 78, hands: [[26, 84], [52, 47]], elbow: ['u', 'b'], feet: [[-14, 5], [-22, 49]], knee: ['f', 'f'], toe: [0, 180] }, 'Ellbogen zur Hüfte ziehen', 500, 1200),
    ],
  },
  pushup: { frames: [lab(pushTop, 'Körper in einer Linie', 300, 1300), lab(pushBottom, 'Brust knapp über den Boden', 200, 900)] },
  close_pushup: { frames: [lab(pushTop, 'Hände unter der Brust', 300, 1300), lab(pushBottom, 'Ellbogen eng am Körper', 200, 900)] },
  deficit_pushup: {
    db: [[47, 7]],
    frames: [
      lab({ ...pushTop, hip: [0, 44], hands: [[47, 9], [45, 9]] }, 'Griffe auf den Hanteln', 300, 1300),
      lab({ hip: [4.8, 21.1], torso: 84, hands: [[47, 9], [45, 9]], feet: pushTop.feet, toe: pushTop.toe }, 'Tiefer als beim normalen Liegestütz', 200, 900),
    ],
  },
  feet_elevated_pushup: {
    props: [{ t: 'box', x: -105, y: 0, w: 38, h: 45, label: 'Box' }],
    frames: [
      lab({ hip: [2.8, 57.4], torso: 86.5, hands: [[50, 7], [48, 7]], feet: [[-85, 52], [-85, 52]], toe: [-60, -60] }, 'Füße auf der Box', 300, 1300),
      lab({ hip: [2.7, 44.3], torso: 95, hands: [[50, 7], [48, 7]], feet: [[-85, 52], [-85, 52]], toe: [-60, -60] }, 'Kontrolliert absenken', 200, 900),
    ],
  },
  plyo_pushup: {
    frames: [
      lab(pushBottom, 'Kontrolliert absenken', 150, 250),
      lab({ ...pushTop, hip: [0, 50], hands: [[47, 18], [45, 18]] }, 'Explosiv abdrücken', 80, 300),
      lab(pushTop, 'Weich landen', 300, 900),
    ],
    cycle: true,
  },
  mountain_climber: {
    cycle: true,
    frames: [
      { ...pushTop, feet: [[-25, 22], [-82.7, 11.9]], knee: ['d', 'f'], label: 'Knie zur Brust, Hüfte tief', hold: 0, ms: 280 },
      { ...pushTop, feet: [[-82.7, 11.9], [-25, 22]], knee: ['f', 'd'], label: 'Beine zügig wechseln', hold: 0, ms: 280 },
    ],
  },
  db_floor_press: {
    db: ['h0', 'h1'],
    frames: [
      lab({ hip: supineHip, torso: 90, hands: [[50, 63], [48, 63]], feet: [[-38, 6], [-40, 6]], knee: ['u', 'u'], toe: [0, 0] }, 'Hanteln über der Brust', 300, 1400),
      lab({ hip: supineHip, torso: 90, hands: [[50, 30], [48, 30]], elbow: ['b', 'b'], feet: [[-38, 6], [-40, 6]], knee: ['u', 'u'], toe: [0, 0] }, 'Oberarme berühren den Boden', 300, 900),
    ],
  },
  db_shoulder_press: {
    db: ['h0', 'h1'],
    frames: [
      lab(stand({ hands: [[14, 150], [10, 150]], elbow: ['d', 'd'] }), 'Hanteln auf Schulterhöhe', 300, 900),
      lab(stand({ hands: [[3, 196], [-1, 196]] }), 'Nach oben drücken, Bauch fest', 300, 1300),
    ],
  },
  push_press: {
    db: ['h0', 'h1'],
    cycle: true,
    frames: [
      lab(stand({ hands: [[14, 150], [10, 150]], elbow: ['d', 'd'] }), 'Start', 400, 350),
      lab(stand({ hip: [-4, 80], hands: [[10, 138], [6, 138]], elbow: ['d', 'd'], feet: [[3, 5], [-3, 5]] }), 'Kurzer Dip', 0, 250),
      lab(stand({ hip: [0, 97], hands: [[3, 200], [-1, 200]], toe: [-30, -30], feet: [[1, 10], [-5, 10]] }), 'Explosiv strecken und stoßen', 300, 1000),
    ],
  },
  pike_pushup: {
    frames: [
      lab({ hip: [0, 92], torso: 135, hands: [[40, 5], [38, 5]], feet: [[-30, 10], [-32, 10]], toe: [-70, -70] }, 'Hüfte hoch (umgekehrtes V)', 300, 1300),
      lab({ hip: [8, 88], torso: 152, hands: [[40, 5], [38, 5]], elbow: ['b', 'b'], feet: [[-30, 10], [-32, 10]], toe: [-70, -70] }, 'Kopf vor die Hände senken', 200, 900),
    ],
  },
  db_lateral_raise: {
    front: true, db: ['h0', 'h1'],
    frames: [
      lab(stand({ hands: [[19, 88], [-19, 88]], elbow: ['u', 'u'], feet: [[10, 5], [-10, 5]] }), 'Arme leicht gebeugt', 300, 1000),
      lab(stand({ hands: [[68, 138], [-68, 138]], elbow: ['u', 'u'], feet: [[10, 5], [-10, 5]] }), 'Bis Schulterhöhe, nicht höher', 300, 1400),
    ],
  },
  db_curl: {
    db: ['h0', 'h1'],
    frames: [
      lab(stand({ hands: [[3, 88], [-1, 88]] }), 'Arme lang', 300, 1000),
      lab(stand({ hands: [[12, 136], [8, 136]], elbow: ['d', 'd'] }), 'Ellbogen bleiben am Körper', 300, 1400),
    ],
  },
  db_overhead_ext: {
    db: ['h0'],
    frames: [
      lab(stand({ hands: [[4, 197], [4, 197]] }), 'Hantel über dem Kopf', 300, 1400),
      lab(stand({ hands: [[-10, 158], [-10, 158]], elbow: ['u', 'u'] }), 'Ellbogen zeigen nach vorne-oben', 300, 1000),
    ],
  },
  farmer_carry: {
    db: ['h0', 'h1'], cycle: true,
    frames: [
      { ...stand({ hands: [[4, 88], [-2, 88]], feet: [[18, 5], [-18, 8]], toe: [10, -30] }), hip: [0, 90], label: 'Aufrecht, Schultern unten', hold: 0, ms: 450 },
      { ...stand({ hands: [[4, 88], [-2, 88]], feet: [[-18, 8], [18, 5]], toe: [-30, 10] }), hip: [0, 90], label: 'Kurze, ruhige Schritte', hold: 0, ms: 450 },
    ],
  },
  plank: { frames: [lab(plankP, 'Ellbogen unter den Schultern', 1200, 1200), lab({ ...plankP, hip: [4.9, 25] }, 'Gesäß und Bauch fest, ruhig atmen', 1200, 1200)] },
  long_lever_plank: {
    frames: [
      lab({ ...plankP, hands: [[92, 5], [90, 5]] }, 'Ellbogen weiter vorne', 300, 1200),
      lab({ hip: [13, 24], torso: 80.8, hands: [[92, 5], [90, 5]], elbow: ['d', 'd'], feet: [[-74, 10], [-74, 10]], toe: [-75, -75] }, 'Über die Zehen nach vorne schaukeln', 300, 1200),
    ],
  },
  side_plank: {
    ik: 'authored',
    frames: [
      lab({ hip: [6, 8], torso: 66, hands: [[80, 5], [22, 32]], elbow: ['d', 'u'], feet: [[-81, 6], [-81, 10]], toe: [10, 10] }, 'Seitlich auf dem Unterarm', 300, 1000),
      lab({ hip: [4.9, 24.1], torso: 80.8, hands: [[81, 5], [56, 87]], elbow: ['d', 'b'], feet: [[-82, 6], [-82, 10]], toe: [10, 10] }, 'Hüfte hoch, Körper in Linie', 1200, 1000),
    ],
  },
  side_plank_crunch: {
    ik: 'authored',
    frames: [
      lab({ hip: [4.9, 24.1], torso: 80.8, hands: [[81, 5], [62, 46]], elbow: ['d', 'b'], feet: [[-82, 6], [-82, 10]], knee: ['f', 'u'], toe: [10, 10] }, 'Seitstütz, obere Hand am Kopf', 200, 900),
      lab({ hip: [4.9, 24.1], torso: 78, hands: [[81, 5], [58, 44]], elbow: ['d', 'b'], feet: [[-82, 6], [-8, 30]], knee: ['f', 'u'], toe: [10, 10] }, 'Oberer Ellbogen und Knie zusammen', 200, 900),
    ],
  },
  dead_bug: {
    frames: [
      lab({ hip: supineHip, torso: 90, hands: [[50, 63], [48, 63]], feet: [[-44, 52], [-46, 52]], knee: ['u', 'u'], toe: [180, 180] }, 'Arme hoch, Hüfte und Knie 90°', 300, 1400),
      lab({ hip: supineHip, torso: 90, hands: [[104, 14], [48, 63]], elbow: ['u', 'b'], feet: [[-44, 52], [-86, 16]], knee: ['u', 'u'], toe: [180, 180] }, 'Gegenarm und Gegenbein lang, Rücken bleibt am Boden', 400, 1400),
    ],
  },
  hollow_hold: {
    frames: [
      lab({ hip: supineHip, torso: 82, head: 10, hands: [[2, 12], [0, 12]], elbow: ['u', 'u'], feet: [[-86, 24], [-86, 24]], toe: [180, 180] }, 'Beine knapp über dem Boden halten', 1500, 900),
      lab({ hip: supineHip, torso: 82, head: 10, hands: [[2, 12], [0, 12]], elbow: ['u', 'u'], feet: [[-86, 22], [-86, 22]], toe: [180, 180] }, 'Unterer Rücken am Boden', 1500, 900),
    ],
  },
  flutter_kick: {
    cycle: true,
    frames: [
      { hip: supineHip, torso: 84, head: 8, hands: [[1, 6], [-1, 6]], elbow: ['u', 'u'], feet: [[-84, 34], [-86, 14]], toe: [180, 180], label: 'Beine im Wechsel klein auf und ab', hold: 0, ms: 300 },
      { hip: supineHip, torso: 84, head: 8, hands: [[1, 6], [-1, 6]], elbow: ['u', 'u'], feet: [[-86, 14], [-84, 34]], toe: [180, 180], label: 'Unterer Rücken bleibt am Boden', hold: 0, ms: 300 },
    ],
  },
  toe_touch: {
    frames: [
      lab({ hip: supineHip, torso: 90, hands: [[60, 60], [58, 60]], feet: [[6, 94], [4, 94]], toe: [0, 0] }, 'Beine senkrecht', 200, 800),
      lab({ hip: supineHip, torso: 68, head: 15, hands: [[10, 86], [8, 86]], feet: [[6, 94], [4, 94]], toe: [0, 0] }, 'Schulterblätter abheben, Richtung Zehen', 200, 800),
    ],
  },
  copenhagen: {
    ik: 'authored',
    props: [{ t: 'table', x: -112, y: 42, w: 50 }],
    frames: [
      lab({ hip: [-2, 16], torso: 82, hands: [[74, 5], [8, 42]], elbow: ['d', 'u'], feet: [[-85, 47], [-80, 6]], toe: [90, 90], fore: { legs: [false, true] } }, 'Oberes Bein auf der Box', 300, 1100),
      lab({ hip: [2.5, 37.5], torso: 96.2, hands: [[80, 5], [8, 52]], elbow: ['d', 'u'], feet: [[-85, 47], [-84, 33]], toe: [90, 90], fore: { legs: [false, true] } }, 'Hüfte hoch, unteres Bein zur Box', 900, 1100),
    ],
  },
  bss: {
    props: [{ t: 'box', x: -78, y: 0, w: 36, h: 45, label: 'Box' }],
    db: ['h0', 'h1'],
    frames: [
      lab({ hip: [12, 88], torso: 10, hands: [[22, 84], [18, 84]], feet: [[40, 5], [-52, 52]], knee: ['f', 'd'], toe: [0, 180] }, 'Hinterer Fuß auf der Box', 300, 1300),
      lab({ hip: [6, 50], torso: 16, hands: [[22, 46], [18, 46]], feet: [[40, 5], [-52, 52]], knee: ['f', 'd'], toe: [0, 180] }, 'Gerade nach unten, vorderes Knie über dem Fuß', 300, 1000),
    ],
  },
  goblet_squat: {
    db: ['h0'],
    frames: [
      lab(stand({ hands: [[16, 124], [16, 124]], elbow: ['d', 'd'], feet: [[5, 5], [1, 5]] }), 'Hantel vor der Brust', 300, 1300),
      lab({ hip: [-24, 46], torso: 36, hands: [[19, 82], [19, 82]], elbow: ['d', 'd'], feet: [[5, 5], [1, 5]] }, 'Tief, Brust aufrecht, Knie nach außen', 300, 1000),
    ],
  },
  reverse_lunge: {
    db: ['h0', 'h1'],
    frames: [
      lab(stand({ feet: [[12, 5], [8, 5]], hip: [8, 92], hands: [[10, 88], [6, 88]] }), 'Aufrecht stehen', 300, 1100),
      lab({ hip: [-6, 50], torso: 5, hands: [[0, -3 + 50 - 1], [-4, 46]], feet: [[12, 5], [-60, 10]], knee: ['f', 'd'], toe: [0, -40] }, 'Großer Schritt zurück, hinteres Knie Richtung Boden', 300, 1100),
    ],
  },
  sl_rdl: {
    db: ['h0'],
    frames: [
      lab(stand({ feet: [[3, 5], [-10, 9]], toe: [0, -30] }), 'Auf einem Bein, Knie locker', 300, 1300),
      lab({ hip: [-8, 88], torso: 80, hands: [[42, 44], [36, 46]], feet: [[5, 5], [-94, 73]], toe: [0, -90] }, 'Hüfte nach hinten, Oberkörper und Bein in Linie', 300, 1300),
    ],
  },
  db_rdl: {
    db: ['h0', 'h1'],
    frames: [
      lab(stand({ hands: [[6, 88], [2, 88]] }), 'Hanteln vor den Oberschenkeln', 300, 1300),
      lab({ hip: [-20, 86], torso: 70, hands: [[28, 50], [24, 50]], feet: [[3, 5], [-3, 5]] }, 'Hüfte nach hinten, Rücken gerade', 300, 1100),
    ],
  },
  nordic: {
    props: [{ t: 'anchor', x: -52, y: 12 }, { t: 'mat', x: -10, w: 30 }],
    frames: [
      lab({ hip: [0, 49], torso: 0, hands: [[16, 88], [14, 88]], elbow: ['d', 'd'], feet: [[-44, 6], [-44, 6]], knee: ['d', 'd'], toe: [180, 180] }, 'Fersen fixiert, Körper gerade', 400, 2800),
      lab({ hip: [38.1, 27], torso: 60, hands: [[112, 28], [110, 28]], elbow: ['d', 'd'], feet: [[-44, 6], [-44, 6]], knee: ['d', 'd'], toe: [180, 180] }, 'So langsam wie möglich nach vorne', 300, 1200),
    ],
  },
  sl_hip_thrust: {
    props: [{ t: 'box', x: -45, y: 0, w: 40, h: 40, label: 'Box' }],
    frames: [
      lab({ hip: [30, 15], torso: -49, hands: [[-60, 43], [-58, 43]], elbow: ['u', 'u'], feet: [[75, 5], [66, 52]], knee: ['u', 'u'], toe: [0, 30] }, 'Schultern an der Box', 300, 1100),
      lab({ hip: [45, 46], torso: -90, hands: [[-60, 43], [-58, 43]], elbow: ['u', 'u'], feet: [[75, 5], [88, 78]], knee: ['u', 'u'], toe: [0, 30] }, 'Hüfte strecken, Gesäß fest', 600, 1100),
    ],
  },
  step_up: {
    props: [{ t: 'box', x: 18, y: 0, w: 42, h: 40, label: 'Box' }],
    frames: [
      lab({ hip: [0, 86], torso: 15, hands: [[4, 82], [-2, 82]], feet: [[36, 45], [-6, 5]], toe: [0, 0] }, 'Ganzen Fuß auf die Box', 300, 1200),
      lab({ hip: [34, 132], torso: 4, hands: [[37, 128], [31, 128]], feet: [[36, 45], [30, 60]], toe: [0, -30] }, 'Über das obere Bein hochdrücken', 300, 1100),
    ],
  },
  sl_calf_raise: {
    props: [{ t: 'box', x: -10, y: 0, w: 40, h: 35 }, { t: 'wall', x: 34, h: 170 }],
    frames: [
      lab({ hip: [-17, 114], torso: 0, hands: [[32, 140], [-14, 112]], feet: [[-16, 29], [-38, 70]], knee: ['f', 'f'], toe: [30, 0] }, 'Ferse tief', 300, 1100),
      lab({ hip: [-15, 129], torso: 0, hands: [[32, 154], [-12, 127]], feet: [[-13.9, 44.7], [-36, 85]], knee: ['f', 'f'], toe: [-45, 0] }, 'Ganz hoch auf den Ballen, oben halten', 600, 1400),
    ],
  },
  box_jump: {
    props: [{ t: 'box', x: 14, y: 0, w: 46, h: 50, label: 'Box' }],
    cycle: true,
    frames: [
      lab({ ...stand({ hip: [-40, 92], feet: [[-37, 5], [-43, 5]], hands: [[-37, 88], [-43, 88]] }) }, 'Hüftbreit vor der Box', 300, 450),
      lab({ hip: [-52, 62], torso: 40, hands: [[-74, 92], [-78, 92]], feet: [[-37, 5], [-43, 5]] }, 'Arme zurück, kurz ausholen', 0, 300),
      lab({ hip: [-6, 128], torso: 15, hands: [[25, 160], [21, 160]], feet: [[6, 74], [2, 74]], toe: [-30, -30] }, 'Explosiv abspringen', 0, 320),
      lab({ hip: [24, 100], torso: 35, hands: [[60, 120], [56, 120]], feet: [[38, 55], [34, 55]] }, 'Leise und tief auf der Box landen', 700, 600),
    ],
  },
  squat_jump: {
    cycle: true,
    frames: [
      lab({ hip: [-18, 62], torso: 30, hands: [[44, 98], [40, 98]], elbow: ['d', 'd'], feet: [[3, 5], [-3, 5]] }, 'Halbe Hocke, 2 s halten', 1600, 280),
      lab({ hip: [0, 126], torso: 0, hands: [[10, 178], [6, 178]], feet: [[3, 40], [-3, 40]], toe: [-70, -70] }, 'Ohne Ausholen explosiv hoch', 0, 320),
      lab({ hip: [-14, 70], torso: 25, hands: [[24, 108], [20, 108]], elbow: ['d', 'd'], feet: [[3, 5], [-3, 5]] }, 'Weich landen', 500, 600),
    ],
  },
  broad_jump: {
    cycle: true,
    frames: [
      lab({ hip: [-58, 62], torso: 42, hands: [[-82, 95], [-86, 95]], feet: [[-42, 5], [-48, 5]] }, 'Arme ausholen', 400, 320),
      lab({ hip: [8, 112], torso: 25, hands: [[46, 150], [42, 150]], feet: [[36, 70], [32, 70]], toe: [0, 0] }, 'Nach vorne-oben springen', 0, 380),
      lab({ hip: [56, 58], torso: 38, hands: [[100, 85], [96, 85]], feet: [[78, 5], [72, 5]] }, 'Landung halten (Knie über den Füßen)', 900, 500),
    ],
  },
  lateral_bound: {
    front: true, cycle: true,
    frames: [
      lab({ hip: [-46, 82], torso: -6, hands: [[-24, 112], [-80, 112]], feet: [[-60, 34], [-52, 5]], toe: [0, 0] }, 'Auf dem äußeren Bein stabil landen', 700, 380),
      lab({ hip: [0, 118], torso: 0, hands: [[22, 140], [-22, 140]], feet: [[18, 40], [-18, 40]], knee: ['f', 'f'], toe: [0, 0] }, 'Seitlich explosiv abdrücken', 0, 380),
      lab({ hip: [46, 82], torso: 6, hands: [[80, 112], [24, 112]], feet: [[52, 5], [60, 34]], toe: [0, 0] }, 'Andere Seite: 1 s halten', 700, 380),
      lab({ hip: [0, 118], torso: 0, hands: [[22, 140], [-22, 140]], feet: [[18, 40], [-18, 40]], knee: ['f', 'f'], toe: [0, 0] }, 'Seitlich explosiv abdrücken', 0, 380),
    ],
  },
  pogo: {
    frames: [
      { ...stand({ hip: [0, 93], hands: [[8, 92], [4, 92]], elbow: ['d', 'd'] }), label: 'Knie fast gestreckt', hold: 0, ms: 200 },
      { ...stand({ hip: [0, 108], hands: [[8, 107], [4, 107]], elbow: ['d', 'd'], feet: [[3, 20], [-3, 20]], toe: [-45, -45] }), label: 'Aus dem Sprunggelenk federn', hold: 0, ms: 200 },
    ],
  },
  a_skip: {
    cycle: true,
    frames: [
      { hip: [0, 95], torso: 0, hands: [[-22, 118], [26, 124]], elbow: ['b', 'd'], feet: [[34, 52], [0, 8]], knee: ['u', 'f'], toe: [0, -30], label: 'Knie bis Hüfthöhe', hold: 60, ms: 330 },
      { hip: [0, 95], torso: 0, hands: [[26, 124], [-22, 118]], elbow: ['d', 'b'], feet: [[0, 8], [34, 52]], knee: ['f', 'u'], toe: [-30, 0], label: 'Aktiv unter dem Körper aufsetzen', hold: 60, ms: 330 },
    ],
  },
  bounds: {
    cycle: true,
    frames: [
      { hip: [0, 104], torso: 12, hands: [[-22, 122], [44, 132]], elbow: ['b', 'd'], feet: [[38, 62], [-62, 40]], knee: ['u', 'f'], toe: [0, -40], label: 'Schwungknie kräftig nach vorne-oben', hold: 0, ms: 420 },
      { hip: [0, 104], torso: 12, hands: [[44, 132], [-22, 122]], elbow: ['d', 'b'], feet: [[-62, 40], [38, 62]], knee: ['f', 'u'], toe: [-40, 0], label: 'Weite Sprünge, kurzer Bodenkontakt', hold: 0, ms: 420 },
    ],
  },
  half_kneeling_start: {
    props: [{ t: 'cone', x: 110 }],
    frames: [
      lab({ hip: [-6, 48], torso: 20, hands: [[-10, 70], [26, 96]], elbow: ['d', 'd'], feet: [[24, 5], [-46, 8]], knee: ['f', 'd'], toe: [0, 180] }, 'Halbkniestand, leicht nach vorne', 900, 350),
      lab({ ...sprintA, hip: [36, 90], hands: [[22, 106], [84, 114]], feet: [[68, 50], [-10, 12]] }, 'Explosiv antreten', 600, 700),
    ],
  },
  lunge_start: {
    props: [{ t: 'cone', x: 110 }],
    frames: [
      lab({ hip: [-6, 64], torso: 32, hands: [[-24, 86], [36, 100]], elbow: ['d', 'd'], feet: [[26, 5], [-56, 8]], knee: ['f', 'f'], toe: [0, -30] }, 'Tiefer Ausfallschritt, Gewicht vorne', 900, 350),
      lab({ ...sprintA, hip: [36, 90], hands: [[22, 106], [84, 114]], feet: [[68, 50], [-10, 12]] }, 'Explosiv antreten', 600, 700),
    ],
  },
  sl_hops: {
    cycle: true,
    frames: [
      lab({ hip: [-40, 86], torso: 12, hands: [[-30, 100], [-16, 112]], elbow: ['d', 'd'], feet: [[-37, 5], [-62, 45]], knee: ['f', 'f'], toe: [0, 0] }, 'Auf einem Bein', 150, 300),
      lab({ hip: [0, 102], torso: 12, hands: [[16, 120], [4, 125]], elbow: ['d', 'd'], feet: [[8, 30], [-24, 60]], knee: ['f', 'f'], toe: [-30, 0] }, 'Flach und schnell nach vorne', 0, 300),
      lab({ hip: [40, 86], torso: 12, hands: [[50, 100], [64, 112]], elbow: ['d', 'd'], feet: [[43, 5], [18, 45]], knee: ['f', 'f'], toe: [0, 0] }, 'Kurzer Bodenkontakt', 150, 300),
    ],
  },
  sprint_10: { ...run(sprintA, 300), props: [{ t: 'cone', x: 70 }] },
  rsa_sprints: run(sprintA, 300),
  strides: run({ ...sprintA, torso: 14 }, 330),
  cod_505: {
    props: [{ t: 'cone', x: 64 }],
    frames: [
      { ...sprintA, hip: [-10, 91], hands: [[-24, 108], [38, 116]], feet: [[22, 50], [-56, 12]], label: '5 m antreten', hold: 0, ms: 500 },
      lab({ hip: [34, 62], torso: -12, hands: [[50, 90], [20, 95]], elbow: ['d', 'd'], feet: [[66, 5], [16, 5]], toe: [0, 0] }, 'Tief abbremsen', 250, 260),
      { ...mirror({ ...sprintA, hip: [-30, 91], feet: [[2, 50], [-76, 12]], hands: [[-44, 108], [18, 116]] }), label: '180° wenden, zurück beschleunigen', hold: 300, ms: 500 },
    ],
    cycle: true,
  },
  easy_run: run(jogA, 380),
  long_run: run(jogA, 400),
  tempo_run: run({ ...jogA, torso: 10, feet: [[26, 36], [-34, 9]] }, 340),
  int_4x4: run({ ...jogA, torso: 12, feet: [[28, 40], [-38, 9]] }, 320),
  int_15_15: run({ ...sprintA, torso: 16 }, 300),
  fartlek: run(jogA, 360),
  rebounder_react: {
    props: [{ t: 'net', x: 120 }],
    cycle: true,
    frames: [
      lab({ ...stand(), hip: [0, 92], feet: [[-14, 12], [8, 5]], toe: [0, 0], hands: [[-14, 96], [18, 100]], ball: [22, 7] }, 'Ball anspielen', 200, 200),
      lab({ ...stand(), hip: [4, 91], torso: 4, feet: [[30, 14], [8, 5]], toe: [-10, 0], hands: [[-14, 96], [22, 100]], ball: [70, 18] }, 'Fest gegen das Netz', 0, 500),
      lab({ ...stand(), hip: [4, 92], feet: [[8, 5], [-4, 5]], hands: [[-14, 96], [22, 100]], ball: [116, 28] }, 'Aufmerksam bleiben', 0, 500),
      lab({ ...stand(), hip: [2, 90], torso: 6, feet: [[24, 12], [-6, 5]], toe: [20, 0], hands: [[-14, 96], [22, 100]], ball: [26, 10] }, 'Erster Kontakt weg vom Netz', 200, 400),
      lab({ ...mirror({ ...jogA, hip: [-10, 90], feet: [[12, 32], [-40, 9]], hands: [[-32, 114], [22, 120]] }), ball: [-46, 6] }, 'Mitnehmen und antreten', 300, 500),
    ],
  },
  fpro_technique: {
    frames: [
      lab({ ...stand(), feet: [[20, 18], [-3, 5]], toe: [10, 0], hands: [[-16, 100], [18, 100]], ball: [26, 26] }, 'Ball mit dem Spann führen', 0, 450),
      lab({ ...stand(), feet: [[22, 30], [-3, 5]], toe: [20, 0], hands: [[-16, 100], [18, 100]], ball: [26, 80] }, 'Leicht, kontrolliert, beidfüßig', 0, 450),
    ],
  },
  peloton_recovery: {
    props: [{ t: 'bike' }],
    cycle: true,
    frames: Array.from({ length: 8 }, (_, k) => {
      const a = (-Math.PI / 2) + (k * Math.PI) / 4;
      const b = a + Math.PI;
      return { hip: [-6, 96] as V, torso: 52, hands: [[47, 99], [45, 99]] as [V, V], elbow: ['d', 'd'] as [Bend, Bend], feet: [[20 + 17 * Math.cos(-a), 36 + 17 * Math.sin(-a)], [20 + 17 * Math.cos(-b), 36 + 17 * Math.sin(-b)]] as [V, V], toe: [-15, -15] as [number, number], label: 'Locker treten, Puls niedrig', hold: 0, ms: 160 };
    }),
  },
  inverted_row: {
    props: [{ t: 'table', x: 8, y: 75, w: 70 }],
    frames: [
      // Rückenlage, Kopf nach +x: Blick nach oben = gespiegelte Seite (face -1). Griff an der Tischkante (x = 78).
      lab({ hip: [48.4, 15.7], torso: 82.8, hands: [[78, 73], [76, 73]], feet: [[-36, 5], [-36, 5]], toe: [90, 90], face: -1 }, 'Körper gerade, Arme lang', 300, 1300),
      lab({ hip: [46.1, 40.2], torso: 66.7, hands: [[78, 73], [76, 73]], feet: [[-36, 5], [-36, 5]], toe: [90, 90], face: -1 }, 'Brust zur Tischkante ziehen', 500, 1100),
    ],
  },
  tuck_jump: {
    cycle: true,
    frames: [
      lab({ hip: [-10, 74], torso: 25, hands: [[-24, 88], [-28, 88]], feet: [[3, 5], [-3, 5]] }, 'Kurz ausholen', 0, 300),
      lab({ hip: [0, 136], torso: 8, hands: [[30, 132], [26, 132]], elbow: ['d', 'd'], feet: [[12, 96], [8, 96]], knee: ['u', 'u'], toe: [-40, -40] }, 'Knie schnell zur Brust', 0, 320),
      lab({ hip: [-10, 78], torso: 22, hands: [[22, 110], [18, 110]], elbow: ['d', 'd'], feet: [[3, 5], [-3, 5]] }, 'Weich landen, sofort weiter', 0, 300),
    ],
  },
  // Bandübungen
  band_pull_apart: {
    front: true,
    band: [['h0', 'h1']],
    frames: [
      lab(stand({ hands: [[22, 136], [-22, 136]], fore: { arms: [true, true] }, feet: [[10, 5], [-10, 5]] }), 'Arme vor der Brust, Band leicht gespannt', 300, 1000),
      lab(stand({ hands: [[69, 140], [-69, 140]], fore: { arms: [true, true] }, feet: [[10, 5], [-10, 5]] }), 'Auseinanderziehen, Schulterblätter zusammen', 600, 1100),
    ],
  },
  band_face_pull: {
    props: [{ t: 'anchor', x: 112, y: 158 }],
    band: [['h0', [112, 158]], ['h1', [112, 158]]],
    frames: [
      lab(stand({ hip: [-4, 92], hands: [[48, 150], [46, 150]] }), 'Arme vorne, Band gespannt', 300, 1000),
      lab(stand({ hip: [-4, 92], hands: [[8, 162], [6, 162]], elbow: ['u', 'u'] }), 'Zum Gesicht ziehen, Ellbogen hoch und außen', 600, 1100),
    ],
  },
  band_row: {
    props: [{ t: 'anchor', x: 112, y: 112 }],
    band: [['h0', [112, 112]], ['h1', [112, 112]]],
    frames: [
      lab(stand({ hip: [-6, 90], torso: 6, hands: [[50, 116], [48, 116]], feet: [[-3, 5], [-9, 5]] }), 'Arme lang, aufrecht', 300, 1000),
      lab(stand({ hip: [-6, 90], torso: 6, hands: [[6, 110], [4, 110]], elbow: ['b', 'b'], feet: [[-3, 5], [-9, 5]] }), 'Ellbogen nach hinten, Schulterblätter zusammen', 600, 1100),
    ],
  },
  band_lateral_walk: {
    front: true,
    band: [['f0', 'f1']],
    frames: [
      lab(stand({ hip: [0, 84], torso: 0, hands: [[24, 112], [-24, 112]], elbow: ['d', 'd'], feet: [[14, 5], [-14, 5]] }), 'Leicht gebeugt, Band über den Knöcheln', 200, 700),
      lab(stand({ hip: [10, 84], torso: 0, hands: [[34, 112], [-14, 112]], elbow: ['d', 'd'], feet: [[42, 5], [-14, 5]] }), 'Seitlich schrittweise, Knie bleiben außen', 200, 700),
    ],
  },
  // ---- Lauftechnik ----
  ankling: {
    cycle: true,
    frames: [
      { hip: [0, 93], torso: 2, hands: [[-12, 100], [16, 106]], elbow: ['b', 'd'], feet: [[8, 14], [-4, 5]], toe: [-20, 0], label: 'Kleine schnelle Kontakte über den Vorfuß', hold: 0, ms: 180 },
      { ...swap({ hip: [0, 93], torso: 2, hands: [[-12, 100], [16, 106]], elbow: ['b', 'd'], feet: [[8, 14], [-4, 5]], toe: [-20, 0] }), label: 'Fuß aktiv unter dem Körper aufsetzen', hold: 0, ms: 180 },
    ],
  },
  b_skip: (() => {
    const up: Pose = { hip: [0, 95], torso: 0, hands: [[-22, 118], [26, 124]], elbow: ['b', 'd'], feet: [[34, 52], [0, 8]], knee: ['u', 'f'], toe: [0, -30] };
    const ext: Pose = { ...up, feet: [[66, 66], [0, 10]], knee: ['u', 'f'] };
    const paw: Pose = { ...up, hands: [[-6, 112], [10, 116]], feet: [[14, 8], [-10, 14]], knee: ['f', 'f'], toe: [-10, -20] };
    return {
      cycle: true,
      frames: [
        lab(up, 'Knie hoch', 0, 220), lab(ext, 'Unterschenkel auspendeln', 0, 220), lab(paw, 'Aktiv zurückziehen, unter dem Körper aufsetzen', 0, 220),
        lab(swap(up), 'Knie hoch', 0, 220), lab(swap(ext), 'Unterschenkel auspendeln', 0, 220), lab(swap(paw), 'Aktiv zurückziehen, unter dem Körper aufsetzen', 0, 220),
      ],
    };
  })(),
  butt_kick: (() => {
    const a: Pose = { hip: [0, 92], torso: 4, hands: [[-14, 108], [20, 112]], elbow: ['b', 'd'], feet: [[-10, 58], [2, 6]], knee: ['f', 'f'], toe: [-100, 0] };
    return { cycle: true, frames: [lab(a, 'Ferse schnell unter das Gesäß', 0, 200), lab(swap(a), 'Knie zeigt nach unten', 0, 200)] };
  })(),
  high_knee_run: (() => {
    const a: Pose = { hip: [0, 96], torso: 4, hands: [[-22, 118], [28, 126]], elbow: ['b', 'd'], feet: [[36, 56], [0, 10]], knee: ['u', 'f'], toe: [0, -40] };
    return { cycle: true, frames: [lab(a, 'Knie schnell bis Hüfthöhe', 0, 200), lab(swap(a), 'Kurze Kontakte, Arme kräftig', 0, 200)] };
  })(),
  wall_drill: (() => {
    const b: Pose = { hip: [60, 68], torso: 45, hands: [[139, 116], [139, 120]], feet: [[72, 34], [0, 10]], knee: ['f', 'f'], toe: [-20, -45] };
    return { props: [{ t: 'wall', x: 140, h: 170 }], cycle: true, frames: [lab(b, 'Körper schräg in einer Linie, Knie nach vorne-oben', 250, 260), lab(swap(b), 'Beine explosiv wechseln', 250, 260)] };
  })(),
  // ---- Laufkraft ----
  soleus_raise: {
    props: [{ t: 'wall', x: 44, h: 170 }],
    frames: [
      lab({ hip: [-10, 76], torso: 8, hands: [[42, 118], [42, 122]], feet: [[3, 5], [-3, 5]], toe: [0, 0] }, 'Knie gebeugt halten', 300, 1100),
      lab({ hip: [-8, 88], torso: 8, hands: [[42, 128], [42, 132]], feet: [[3, 16], [-3, 16]], toe: [-45, -45] }, 'Ferse hoch, Knie bleibt gebeugt', 700, 1300),
    ],
  },
  step_down: {
    props: [{ t: 'box', x: -40, y: 0, w: 40, h: 30, label: 'Box' }],
    frames: [
      lab({ hip: [-14, 122], torso: 4, hands: [[16, 126], [12, 126]], feet: [[14, 50], [-14, 35]], knee: ['f', 'f'], toe: [-20, 0] }, 'Auf einem Bein an der Kante', 300, 2600),
      lab({ hip: [-24, 82], torso: 25, hands: [[30, 110], [26, 110]], feet: [[14, 8], [-14, 35]], knee: ['f', 'f'], toe: [-10, 0] }, '3 s ablassen, Ferse tippt nur an', 200, 1100),
    ],
  },
  band_knee_drive: {
    props: [{ t: 'anchor', x: -80, y: 10 }],
    band: [['f0', [-80, 10]]],
    frames: [
      lab({ hip: [0, 92], torso: 0, hands: [[18, 112], [-18, 108]], elbow: ['d', 'b'], feet: [[-22, 14], [0, 5]], toe: [-30, 0] }, 'Band am Knöchel, aufrecht', 200, 450),
      lab({ hip: [0, 93], torso: 0, hands: [[-18, 108], [20, 116]], elbow: ['b', 'd'], feet: [[30, 50], [0, 5]], toe: [0, 0] }, 'Knie explosiv nach vorne-oben', 300, 1000),
    ],
  },
  // ---- Schnelligkeit ----
  cmj: {
    cycle: true,
    frames: [
      lab(stand(), 'Hüftbreit stehen', 300, 300),
      lab({ hip: [-14, 70], torso: 30, hands: [[-30, 86], [-34, 86]], feet: [[3, 5], [-3, 5]] }, 'Schnell ausholen, Arme zurück', 0, 260),
      lab({ hip: [0, 126], torso: 0, hands: [[8, 180], [4, 180]], feet: [[3, 40], [-3, 40]], toe: [-70, -70] }, 'Ohne Pause explosiv hoch', 0, 360),
      lab({ hip: [-12, 74], torso: 24, hands: [[24, 110], [20, 110]], elbow: ['d', 'd'], feet: [[3, 5], [-3, 5]] }, 'Weich landen', 600, 500),
    ],
  },
  line_hops: (() => {
    const land = (x: number): Pose => ({ hip: [x, 93], torso: 4, hands: [[x + 10, 102], [x + 6, 102]], elbow: ['d', 'd'], feet: [[x + 2, 5], [x - 2, 5]], toe: [0, 0] });
    const air: Pose = { hip: [0, 101], torso: 4, hands: [[10, 110], [6, 110]], elbow: ['d', 'd'], feet: [[2, 14], [-2, 14]], toe: [-45, -45] };
    return { props: [{ t: 'mark', x: 0 }], cycle: true, frames: [lab(land(-12), 'Nur Vorfuß, Knie fast gestreckt', 0, 150), lab(air, 'Klein und schnell über die Linie', 0, 150), lab(land(12), 'Nur Vorfuß, Knie fast gestreckt', 0, 150), lab(air, 'Klein und schnell über die Linie', 0, 150)] };
  })(),
  drop_jump: {
    props: [{ t: 'box', x: -70, y: 0, w: 40, h: 40, label: 'Box' }],
    cycle: true,
    frames: [
      lab({ hip: [-48, 127], torso: 0, hands: [[-44, 123], [-50, 123]], feet: [[-46, 40], [-50, 40]] }, 'Auf der Box', 400, 350),
      lab({ hip: [-22, 112], torso: 0, hands: [[-6, 130], [-26, 124]], feet: [[-14, 30], [-32, 42]], toe: [-30, -10] }, 'Heruntersteigen, nicht springen', 0, 250),
      lab({ hip: [-6, 78], torso: 16, hands: [[-26, 92], [-30, 92]], feet: [[0, 5], [-4, 5]], toe: [0, 0] }, 'Kurz landen …', 0, 200),
      lab({ hip: [2, 130], torso: 0, hands: [[10, 180], [6, 180]], feet: [[3, 44], [-1, 44]], toe: [-70, -70] }, '… und sofort explosiv hoch', 0, 360),
      lab({ hip: [0, 76], torso: 22, hands: [[30, 110], [26, 110]], elbow: ['d', 'd'], feet: [[3, 5], [-1, 5]] }, 'Weich landen, volle Pause', 700, 900),
    ],
  },
  repeated_broad_jump: {
    cycle: true,
    frames: [
      lab({ hip: [-58, 62], torso: 42, hands: [[-82, 95], [-86, 95]], feet: [[-42, 5], [-48, 5]] }, 'Ausholen', 200, 320),
      lab({ hip: [8, 112], torso: 25, hands: [[46, 150], [42, 150]], feet: [[36, 70], [32, 70]], toe: [0, 0] }, 'Weit nach vorne-oben', 0, 380),
      lab({ hip: [56, 58], torso: 38, hands: [[30, 90], [26, 90]], feet: [[78, 5], [72, 5]] }, 'Landen und sofort weiter', 0, 400),
    ],
  },
  flying_sprint: { ...run(sprintA, 280), frames: run(sprintA, 280).frames.map((f) => ({ ...f, label: 'Anlauf steigern, zwischen den Hütchen maximal' })), props: [{ t: 'cone', x: -60 }, { t: 'cone', x: 60 }] },
  // ---- Prävention ----
  ankle_balance: {
    props: [{ t: 'mat', x: -30, w: 60 }],
    frames: [
      lab({ hip: [0, 92], torso: 0, hands: [[34, 124], [-30, 124]], elbow: ['d', 'd'], feet: [[2, 5], [-24, 48]], toe: [0, -60] }, 'Auf einem Bein, Knie leicht gebeugt', 1200, 900),
      lab({ hip: [2, 91], torso: -2, hands: [[30, 128], [-34, 120]], elbow: ['d', 'd'], feet: [[2, 5], [-22, 48]], toe: [0, -60] }, 'Ruhig halten, Fuß bleibt flach', 1200, 900),
    ],
  },
  ankle_balance_ball: {
    props: [{ t: 'net', x: 120 }],
    cycle: true,
    frames: [
      lab({ hip: [0, 92], torso: 4, hands: [[28, 118], [-26, 118]], elbow: ['d', 'd'], feet: [[0, 5], [-16, 22]], toe: [0, -10], ball: [30, 7] }, 'Auf einem Bein, Ball vor dem Fuß', 200, 250),
      lab({ hip: [0, 92], torso: 4, hands: [[28, 118], [-26, 118]], elbow: ['d', 'd'], feet: [[0, 5], [28, 14]], toe: [0, 0], ball: [40, 8] }, 'Mit dem freien Fuß spielen', 0, 450),
      lab({ hip: [0, 92], torso: 4, hands: [[28, 118], [-26, 118]], elbow: ['d', 'd'], feet: [[0, 5], [18, 16]], toe: [0, 0], ball: [112, 20] }, 'Standbein bleibt ruhig', 0, 450),
      lab({ hip: [0, 92], torso: 4, hands: [[28, 118], [-26, 118]], elbow: ['d', 'd'], feet: [[0, 5], [14, 14]], toe: [0, 0], ball: [32, 8] }, 'Zurückkommenden Ball annehmen', 300, 400),
    ],
  },
  tibialis_raise: {
    props: [{ t: 'wall', x: -40, h: 170 }],
    frames: [
      lab({ hip: [-24, 88], torso: -6, hands: [[-22, 88], [-26, 88]], feet: [[0, 5], [-4, 5]], toe: [0, 0] }, 'Rücken an der Wand, Beine gestreckt', 300, 900),
      lab({ hip: [-24, 88], torso: -6, hands: [[-22, 88], [-26, 88]], feet: [[0, 5], [-4, 5]], toe: [40, 40] }, 'Fußspitzen hoch, Fersen bleiben unten', 600, 1000),
    ],
  },
  // ---- Regeneration ----
  roll_calves: {
    props: [{ t: 'mat', x: -60, w: 160 }, { t: 'roller', x: 58, r: 8 }],
    frames: [
      lab({ hip: [0, 12], torso: -40, hands: [[-44, 5], [-46, 5]], feet: [[86, 16], [84, 26]], knee: ['u', 'u'], toe: [90, 90] }, 'Rolle unter der Wade, Gesäß anheben', 300, 2000),
      lab({ hip: [-22, 12], torso: -40, hands: [[-44, 5], [-46, 5]], feet: [[64, 16], [62, 26]], knee: ['u', 'u'], toe: [90, 90] }, 'Langsam bis zur Achillessehne', 300, 2000),
    ],
  },
  roll_hamstrings: {
    props: [{ t: 'mat', x: -60, w: 170 }, { t: 'roller', x: 28, r: 8 }],
    frames: [
      lab({ hip: [8, 18], torso: -45, hands: [[-40, 5], [-42, 5]], feet: [[94, 10], [92, 10]], knee: ['u', 'u'], toe: [90, 90] }, 'Rolle unter dem Oberschenkel, Gesäß hoch', 300, 2000),
      lab({ hip: [-14, 18], torso: -45, hands: [[-40, 5], [-42, 5]], feet: [[72, 10], [70, 10]], knee: ['u', 'u'], toe: [90, 90] }, 'Langsam bis knapp über die Kniekehle', 300, 2000),
    ],
  },
  roll_quads: {
    props: [{ t: 'mat', x: -110, w: 220 }, { t: 'roller', x: -20, r: 8 }],
    frames: [
      lab({ hip: [-12, 22], torso: 78, hands: [[64, 5], [62, 5]], elbow: ['d', 'd'], feet: [[-98, 12], [-98, 12]], toe: [-75, -75] }, 'Unterarmstütz, Rolle nah an der Hüfte', 300, 2200),
      lab({ hip: [24, 22], torso: 78, hands: [[100, 5], [98, 5]], elbow: ['d', 'd'], feet: [[-62, 12], [-62, 12]], toe: [-75, -75] }, 'Langsam bis knapp über das Knie', 300, 2200),
    ],
  },
  roll_upper_back: {
    props: [{ t: 'mat', x: -90, w: 150 }, { t: 'roller', x: -30, r: 10 }],
    frames: [
      lab({ hip: [0, 14], torso: -75, head: 20, hands: [[-58, 44], [-60, 44]], elbow: ['u', 'u'], feet: [[38, 5], [36, 5]], knee: ['u', 'u'], toe: [0, 0] }, 'Rolle quer unter dem oberen Rücken', 300, 1800),
      lab({ hip: [-12, 14], torso: -75, head: 20, hands: [[-70, 44], [-72, 44]], elbow: ['u', 'u'], feet: [[38, 5], [36, 5]], knee: ['u', 'u'], toe: [0, 0] }, 'Nur bis zum unteren Rippenrand', 300, 1800),
    ],
  },
  roll_glutes_ball: {
    props: [{ t: 'mat', x: -60, w: 140 }, { t: 'roller', x: 0, r: 6, ball: true }],
    frames: [
      lab({ hip: [0, 18], torso: -40, hands: [[-40, 5], [-42, 5]], feet: [[36, 40], [60, 5]], knee: ['u', 'u'], toe: [0, 0] }, 'Ball unter einer Gesäßhälfte, Bein überschlagen', 600, 1400),
      lab({ hip: [-6, 18], torso: -40, hands: [[-40, 5], [-42, 5]], feet: [[36, 40], [60, 5]], knee: ['u', 'u'], toe: [0, 0] }, 'Kleine Bewegungen, empfindliche Stellen kurz halten', 600, 1400),
    ],
  },
  massage_gun: {
    props: [{ t: 'mat', x: -30, w: 130 }],
    gun: 'h0',
    frames: [
      lab({ hip: [0, 8], torso: 20, hands: [[22, 26], [34, 22]], elbow: ['d', 'd'], feet: [[86, 5], [84, 5]], knee: ['u', 'u'], toe: [90, 90] }, 'Gerät flach auf den Muskel, niedrige Stufe', 0, 1500),
      lab({ hip: [0, 8], torso: 20, hands: [[46, 22], [34, 22]], elbow: ['d', 'd'], feet: [[86, 5], [84, 5]], knee: ['u', 'u'], toe: [90, 90] }, 'Langsam gleiten, nicht auf Knochen oder Gelenke', 0, 1500),
    ],
  },
  // ---- Mobility ----
  worlds_greatest_stretch: {
    props: [{ t: 'mat', x: -80, w: 150 }],
    cycle: true,
    frames: [
      lab({ hip: [0, 36], torso: 65, hands: [[46, 5], [50, 5]], feet: [[40, 5], [-80, 11]], knee: ['f', 'd'], toe: [0, -50] }, 'Ausfallschritt, Hände am Boden', 700, 1000),
      lab({ hip: [0, 36], torso: 65, hands: [[46, 5], [50, 108]], feet: [[40, 5], [-80, 11]], knee: ['f', 'd'], toe: [0, -50] }, 'Arm zur Decke drehen, Blick folgt', 1200, 1000),
      lab({ hip: [-30, 60], torso: 100, hands: [[44, 5], [46, 5]], feet: [[40, 5], [-80, 11]], knee: ['f', 'd'], toe: [40, -50] }, 'Hüfte zurück, vorderes Bein strecken', 1200, 1000),
    ],
  },
  hip_90_90: {
    front: true,
    props: [{ t: 'mat', x: -60, w: 120 }],
    frames: [
      lab({ hip: [0, 14], torso: 0, hands: [[30, 10], [-30, 10]], elbow: ['d', 'd'], feet: [[40, 6], [-40, 6]], toe: [0, 180] }, 'Vorne und hinten je 90° gebeugt, aufrecht', 1200, 1100),
      lab({ hip: [0, 16], torso: 0, hands: [[30, 12], [-30, 12]], elbow: ['d', 'd'], feet: [[40, 6], [-40, 6]], toe: [0, 180] }, 'Aufrecht nach vorne lehnen, dann Knie zur anderen Seite drehen', 1200, 1100),
    ],
  },
  hip_flexor_stretch: {
    props: [{ t: 'mat', x: -70, w: 130 }],
    frames: [
      lab({ hip: [0, 48], torso: 0, hands: [[8, 56], [4, 56]], feet: [[38, 5], [-48, 6]], knee: ['f', 'd'], toe: [0, 180] }, 'Halbkniestand, Becken aufrichten', 800, 1200),
      lab({ hip: [12, 46], torso: -4, hands: [[18, 52], [10, 150]], feet: [[38, 5], [-48, 6]], knee: ['f', 'd'], toe: [0, 180] }, 'Hüfte leicht vor, Arm nach oben', 1500, 1200),
    ],
  },
  ankle_rocker: {
    props: [{ t: 'mat', x: -70, w: 120 }],
    frames: [
      lab({ hip: [-6, 48], torso: 10, hands: [[30, 56], [26, 56]], feet: [[30, 5], [-50, 6]], knee: ['f', 'd'], toe: [0, 180] }, 'Halbkniestand, vorderer Fuß flach', 500, 1000),
      lab({ hip: [6, 46], torso: 16, hands: [[40, 52], [36, 52]], feet: [[30, 5], [-50, 6]], knee: ['f', 'd'], toe: [0, 180] }, 'Knie über die Zehen, Ferse bleibt unten', 1200, 1000),
    ],
  },
  // ---- Mobility nach Region ----
  neck_mobility: {
    frames: [
      lab(stand({ feet: [[3, 5], [-3, 5]] }), 'Aufrecht, Schultern locker', 300, 1200),
      lab(stand({ head: 40, feet: [[3, 5], [-3, 5]] }), 'Kinn langsam Richtung Brust', 1000, 1400),
      lab(stand({ head: -18, feet: [[3, 5], [-3, 5]] }), 'Zurück, Blick leicht nach oben; danach zur Seite neigen und drehen', 1000, 1400),
    ],
    cycle: true,
  },
  thoracic_rotation: {
    props: [{ t: 'mat', x: -70, w: 140 }],
    frames: [
      lab({ hip: [-6, 54], torso: 86, head: 10, hands: [[44, 5], [20, 72]], elbow: ['d', 'u'], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180] }, 'Vierfüßler, Hand am Hinterkopf', 300, 1100),
      lab({ hip: [-6, 54], torso: 80, head: -30, hands: [[44, 5], [10, 118]], elbow: ['d', 'u'], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180] }, 'Ellbogen zur Decke aufdrehen, Blick folgt', 900, 1300),
    ],
  },
  cat_cow: {
    props: [{ t: 'mat', x: -70, w: 140 }],
    frames: [
      lab({ hip: [-6, 56], torso: 84, head: 40, hands: [[44, 5], [44, 5]], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180], spine: 9 }, 'Ausatmen: Rücken rund, Kinn zur Brust', 600, 1500),
      lab({ hip: [-6, 52], torso: 94, head: -35, hands: [[44, 5], [44, 5]], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180], spine: -7 }, 'Einatmen: Brust nach vorne, Blick hoch', 600, 1500),
    ],
  },
  childs_pose: {
    props: [{ t: 'mat', x: -70, w: 150 }],
    frames: [
      lab({ hip: [-6, 54], torso: 86, head: 10, hands: [[44, 5], [44, 5]], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180] }, 'Vierfüßler, Knie etwas auseinander', 300, 1400),
      lab({ hip: [-36, 22], torso: 98, head: 0, hands: [[66, 6], [64, 6]], feet: [[-38, 4], [-38, 4]], knee: ['f', 'f'], toe: [180, 180] }, 'Gesäß zu den Fersen, lang nach vorne greifen', 2000, 1600),
    ],
  },
  leg_swing_front: {
    props: [{ t: 'wall', x: -10, h: 150 }],
    cycle: false,
    frames: [
      lab(stand({ hands: [[4, 88], [-8, 120]], elbow: ['d', 'd'], feet: [[58, 32], [0, 5]], toe: [60, 0] }), 'Bein locker nach vorne pendeln', 0, 650),
      lab(stand({ hands: [[4, 88], [-8, 120]], elbow: ['d', 'd'], feet: [[-44, 20], [0, 5]], toe: [-30, 0] }), 'Und zurück, Oberkörper bleibt aufrecht', 0, 650),
    ],
  },
  leg_swing_side: {
    front: true,
    frames: [
      lab(stand({ hands: [[30, 120], [-30, 120]], elbow: ['d', 'd'], feet: [[52, 26], [-10, 5]] }), 'Bein seitlich nach außen', 0, 650),
      lab(stand({ hands: [[30, 120], [-30, 120]], elbow: ['d', 'd'], feet: [[-34, 14], [-10, 5]] }), 'Vor dem Standbein vorbei', 0, 650),
    ],
  },
  quad_stretch: {
    frames: [
      lab(stand({ feet: [[2, 5], [-2, 5]] }), 'Aufrecht stehen', 300, 900),
      lab(stand({ hands: [[-16, 94], [6, 92]], elbow: ['d', 'd'], feet: [[-14, 90], [0, 5]], knee: ['f', 'f'], toe: [90, 0] }), 'Fuß zum Gesäß, Knie zeigt nach unten', 2000, 1100),
    ],
  },
  hamstring_stretch: {
    props: [{ t: 'box', x: 40, y: 0, w: 34, h: 34 }],
    frames: [
      lab({ hip: [-6, 92], torso: 6, hands: [[6, 92], [2, 92]], feet: [[58, 38], [-10, 5]], toe: [90, 0] }, 'Ferse auf die Erhöhung, Zehen hoch', 300, 1100),
      lab({ hip: [-12, 90], torso: 55, hands: [[30, 66], [28, 66]], feet: [[58, 38], [-10, 5]], toe: [90, 0] }, 'Gerader Rücken, aus der Hüfte nach vorne', 2000, 1300),
    ],
  },
  calf_stretch_wall: {
    props: [{ t: 'wall', x: 64, h: 160 }],
    frames: [
      lab({ hip: [-4, 86], torso: 14, hands: [[62, 122], [62, 122]], feet: [[22, 5], [-30, 5]], knee: ['f', 'f'], toe: [0, 0] }, 'Hände an die Wand, Bein weit zurück', 300, 1100),
      lab({ hip: [6, 84], torso: 24, hands: [[62, 120], [62, 120]], feet: [[22, 5], [-30, 5]], knee: ['f', 'f'], toe: [0, 0] }, 'Hüfte zur Wand, hintere Ferse bleibt unten', 2000, 1200),
    ],
  },
  adductor_rockback: {
    props: [{ t: 'mat', x: -80, w: 150 }],
    frames: [
      lab({ hip: [-4, 54], torso: 86, head: 10, hands: [[46, 5], [46, 5]], feet: [[-52, 5], [2, 5]], knee: ['d', 'f'], toe: [180, 0], fore: { legs: [false, true] } }, 'Vierfüßler, ein Bein seitlich gestreckt', 300, 1200),
      lab({ hip: [-26, 40], torso: 76, head: 10, hands: [[46, 5], [46, 5]], feet: [[-52, 5], [2, 5]], knee: ['d', 'f'], toe: [180, 0], fore: { legs: [false, true] } }, 'Gesäß nach hinten schieben, Rücken lang', 1000, 1300),
    ],
  },
  band_dislocate: {
    band: [['h0', 'h1']],
    frames: [
      lab(stand({ hands: [[40, 110], [38, 110]], feet: [[4, 5], [-4, 5]] }), 'Arme gestreckt vor dem Körper', 200, 1000),
      lab(stand({ hands: [[8, 195], [6, 195]], feet: [[4, 5], [-4, 5]] }), 'Gestreckt über den Kopf', 0, 1000),
      lab(stand({ hands: [[-40, 112], [-42, 112]], feet: [[4, 5], [-4, 5]] }), 'Hinter den Körper, Ellbogen bleiben gestreckt', 400, 1000),
    ],
  },
  // ---- aus deinem Video ----
  pop_skip: (() => {
    const a: Pose = { hip: [0, 97], torso: 0, hands: [[-18, 114], [22, 120]], elbow: ['b', 'd'], feet: [[22, 40], [0, 12]], knee: ['u', 'f'], toe: [0, -40] };
    return { cycle: true, frames: [lab(a, 'Federnd abdrücken, Knie kurz hoch', 0, 230), lab(swap(a), 'Kurze Kontakte unter dem Körper', 0, 230)] };
  })(),
  straight_leg_bound: (() => {
    const a: Pose = { hip: [0, 95], torso: 2, hands: [[-24, 116], [34, 124]], elbow: ['b', 'd'], feet: [[60, 40], [-8, 10]], knee: ['u', 'f'], toe: [10, -30] };
    return { cycle: true, frames: [lab(a, 'Gestrecktes Bein nach vorne pendeln', 0, 240), lab(swap(a), 'Aktiv zurück auf den Vorfuß ziehen', 0, 240)] };
  })(),
  sprinter_jump: {
    cycle: true,
    frames: [
      lab({ hip: [-6, 74], torso: 20, hands: [[-20, 96], [26, 106]], elbow: ['b', 'd'], feet: [[22, 5], [-44, 8]], toe: [0, -40] }, 'Ausfallschritt', 300, 300),
      lab({ hip: [0, 120], torso: 0, hands: [[30, 150], [-22, 128]], elbow: ['d', 'b'], feet: [[4, 34], [30, 78]], toe: [-70, 0] }, 'Explosiv hoch, hinteres Knie zur Hüfte', 100, 350),
      lab({ hip: [0, 80], torso: 12, hands: [[-12, 100], [24, 106]], elbow: ['b', 'd'], feet: [[4, 5], [24, 46]], toe: [0, 0] }, 'Weich auf dem Sprungbein landen', 400, 500),
    ],
  },
  split_jump: (() => {
    const a: Pose = { hip: [0, 50], torso: 4, hands: [[-16, 74], [22, 84]], elbow: ['b', 'd'], feet: [[38, 5], [-50, 8]], knee: ['f', 'd'], toe: [0, -50] };
    const air: Pose = { hip: [0, 118], torso: 0, hands: [[10, 128], [-6, 126]], elbow: ['d', 'd'], feet: [[8, 34], [-8, 34]], toe: [-60, -60] };
    return { cycle: true, frames: [lab(a, 'Tiefer Ausfallschritt', 100, 280), lab(air, 'Explosiv hoch, Beine wechseln', 0, 280), lab(swap(a), 'Weich landen, sofort weiter', 100, 280), lab(air, 'Explosiv hoch, Beine wechseln', 0, 280)] };
  })(),
  jumps_to_sprint: (() => {
    const land = (x: number): Pose => ({ hip: [x, 90], torso: 8, hands: [[x + 12, 104], [x + 8, 104]], elbow: ['d', 'd'], feet: [[x + 2, 5], [x - 2, 5]], toe: [0, 0] });
    const air = (x: number): Pose => ({ hip: [x, 104], torso: 6, hands: [[x + 12, 118], [x + 8, 118]], elbow: ['d', 'd'], feet: [[x + 2, 20], [x - 2, 20]], toe: [-45, -45] });
    return {
      props: [{ t: 'mark', x: -45 }, { t: 'mark', x: -15 }, { t: 'mark', x: 15 }],
      cycle: true,
      frames: [
        lab(land(-60), 'Schnelle beidbeinige Sprünge', 200, 160), lab(air(-45), 'Schnelle beidbeinige Sprünge', 0, 160), lab(land(-30), 'Boden ist heiß', 0, 160),
        lab(air(-15), 'Boden ist heiß', 0, 160), lab(land(0), 'Boden ist heiß', 0, 160), lab(air(15), 'Boden ist heiß', 0, 160),
        lab(land(30), 'Aus dem letzten Kontakt nach vorne fallen', 0, 220),
        lab(shift(sprintA, 70), 'Maximal sprinten', 0, 250), lab(shift(swap(sprintA), 110), 'Maximal sprinten', 300, 700),
      ],
    };
  })(),
  cone_sprint_backpedal: {
    props: [{ t: 'cone', x: -40 }, { t: 'cone', x: 70 }],
    cycle: true,
    frames: [
      lab(shift(sprintA, -20), 'Nach vorne sprinten', 0, 300),
      lab(shift(swap(sprintA), 20), 'Nach vorne sprinten', 0, 300),
      lab({ hip: [44, 64], torso: -8, hands: [[60, 92], [30, 96]], elbow: ['d', 'd'], feet: [[66, 5], [30, 5]], toe: [0, 0] }, 'Tief abbremsen', 200, 350),
      lab({ hip: [20, 84], torso: 12, hands: [[30, 104], [10, 100]], elbow: ['d', 'd'], feet: [[34, 12], [6, 5]], toe: [-20, 0] }, 'Rückwärts: kleine schnelle Schritte', 0, 260),
      lab({ hip: [-10, 84], torso: 12, hands: [[0, 100], [-20, 104]], elbow: ['d', 'd'], feet: [[-20, 5], [4, 12]], toe: [0, -20] }, 'Brust leicht vor', 0, 260),
      lab({ hip: [-34, 84], torso: 12, hands: [[-24, 104], [-44, 100]], elbow: ['d', 'd'], feet: [[-20, 12], [-48, 5]], toe: [-20, 0] }, 'Brust leicht vor', 200, 300),
    ],
  },
};

Object.assign(ANIMS, BAND_ANIMS);
// 20.12.: neue Pläne (Peloton, Abbremsen)
const relabel = (a: Anim, label: string, ms?: number): Anim => ({ ...a, frames: a.frames.map((f) => ({ ...f, label, ms: ms ?? f.ms })) });
ANIMS.peloton_zone2 = relabel(ANIMS.peloton_recovery, 'Zone 2: gleichmäßig, Sätze sprechen möglich');
ANIMS.peloton_4x4 = relabel(ANIMS.peloton_recovery, '4 Min hart, 3 Min locker', 120);
ANIMS.peloton_15_15 = relabel(ANIMS.peloton_recovery, '15 s schnell, 15 s locker', 100);
ANIMS.decel_stick = {
  props: [{ t: 'cone', x: 64 }],
  frames: [
    { ...ANIMS.cod_505.frames[0], label: 'Zügig antreten', hold: 0, ms: 500 },
    { ...ANIMS.cod_505.frames[1], label: 'In 2–3 Schritten tief abbremsen', hold: 0, ms: 260 },
    { ...ANIMS.cod_505.frames[1], label: 'Stopp: 2 s still halten', hold: 900, ms: 200 },
  ],
  cycle: true,
};

// 23.12.: Übungen für den Trainingspläne-Umbau (Rucksack, Ab-Roller, Knie-Isometrie)
ANIMS.weighted_pullup = { ...pullup, frames: [lab(hang, 'Rucksack eng, ganz aushängen', 500, 1100), lab(chinTop, 'Kinn über die Stange', 300, 1600)] };
ANIMS.weighted_pushup = { frames: [lab(pushTop, 'Rucksack oben auf dem Rücken', 300, 1400), lab(pushBottom, 'Brust knapp über den Boden', 200, 1000)], guides: [{ a: 'ankle0', b: 'shoulder' }] };
ANIMS.spanish_squat = {
  props: [{ t: 'anchor', x: 74, y: 50 }],
  band: [[[74, 50], [10, 49]]],
  frames: [
    lab(stand({ hip: [-4, 92], torso: -4, hands: [[24, 104], [22, 104]], feet: [[10, 5], [6, 5]] }), 'Band in den Kniekehlen, nach hinten lehnen', 300, 1000),
    lab({ hip: [-30, 50], torso: -6, hands: [[20, 100], [18, 100]], feet: [[10, 5], [6, 5]] }, 'Schienbeine senkrecht, halten', 1500, 1100),
  ],
};
ANIMS.wall_sit = {
  props: [{ t: 'wall', x: -42, h: 170 }],
  arrow: 'hip',
  frames: [
    lab({ hip: [-32, 74], torso: 0, hands: [[-22, 80], [-24, 80]], feet: [[12, 5], [8, 5]] }, 'Rücken an der Wand, nach unten gleiten', 300, 1000),
    lab({ hip: [-32, 50], torso: 0, hands: [[-20, 56], [-22, 56]], feet: [[12, 5], [8, 5]] }, 'Knie ca. 90°, halten', 1500, 1000),
  ],
};
ANIMS.ab_wheel = {
  props: [{ t: 'mat', x: -70, w: 200 }],
  db: ['h0'],
  frames: [
    lab({ hip: [-4, 50], torso: 70, hands: [[46, 14], [44, 14]], feet: [[-50, 8], [-50, 8]], knee: ['d', 'd'], toe: [180, 180] }, 'Kniend, Roller unter den Schultern', 300, 1400),
    lab({ hip: [20, 32], torso: 82, hands: [[116, 14], [114, 14]], feet: [[-50, 8], [-50, 8]], knee: ['d', 'd'], toe: [180, 180] }, 'Nur so weit, wie der Rücken gerade bleibt', 300, 1400),
  ],
};
// 24.12.: Ab-Roller-Varianten als Core-Ergänzung (Nick)
ANIMS.ab_wheel_oblique = { ...ANIMS.ab_wheel, frames: [lab(ANIMS.ab_wheel.frames[0], 'Kniend, Roller vor dem Körper', 300, 1200), lab(ANIMS.ab_wheel.frames[1], 'Schräg rechts, dann schräg links', 300, 1400)] };
ANIMS.ab_wheel_pause = { ...ANIMS.ab_wheel, frames: [lab(ANIMS.ab_wheel.frames[0], 'Kniend, Bauch fest', 300, 1400), lab(ANIMS.ab_wheel.frames[1], 'Vorne 2 s halten', 2000, 1400)] };
ANIMS.band_iso_hold = {
  band: [['f0', 'h0'], ['f0', 'h1']],
  frames: [
    lab({ hip: [-20, 74], torso: 28, hands: [[10, 64], [8, 64]], feet: [[4, 5], [0, 5]] }, 'Auf dem Band stehen, kurz greifen', 300, 1000),
    lab({ hip: [-19, 76], torso: 26, hands: [[10, 66], [8, 66]], feet: [[4, 5], [0, 5]] }, 'Maximal gegen das Band, 3–5 s', 1800, 600),
  ],
};

// Technik-Hilfen: Pfeil auf den Punkt, um den es geht, und gestrichelte Linien für die Körperhaltung.
const BODY_LINE: Guide = { a: 'ankle0', b: 'shoulder' };
const HIP_LINE: Guide = { a: 'knee0', b: 'shoulder' };
const patch = (ids: string[], add: Partial<Anim>) => ids.forEach((id) => { if (ANIMS[id]) ANIMS[id] = { ...ANIMS[id], ...add }; });
patch(['plank', 'long_lever_plank', 'pushup', 'band_pushup', 'close_pushup', 'deficit_pushup', 'feet_elevated_pushup', 'plyo_pushup', 'side_plank', 'inverted_row'], { guides: [BODY_LINE] });
patch(['sl_hip_thrust'], { guides: [HIP_LINE] });
patch(['goblet_squat', 'bss', 'step_down', 'childs_pose', 'soleus_raise'], { arrow: 'hip' });

// Handtuch und Bauchlage (Nick, 25.12.)
ANIMS.towel_row = { ...ANIMS.band_row, frames: ANIMS.band_row.frames.map((f, i) => ({ ...f, label: i === 0 ? 'Handtuch um den Pfosten, Arme lang' : 'Brust zu den Händen ziehen' })) };
ANIMS.towel_pull_apart = { ...ANIMS.band_pull_apart, frames: ANIMS.band_pull_apart.frames.map((f, i) => ({ ...f, label: i === 0 ? 'Handtuch straff vor der Brust' : 'Kräftig auseinanderziehen, 5 s halten', hold: i === 0 ? 300 : 1500 })) };
ANIMS.towel_pulldown_iso = { front: true, band: [['h0', 'h1']], frames: [
  lab(stand({ hands: [[30, 196], [-30, 196]], fore: { arms: [true, true] }, feet: [[10, 5], [-10, 5]] }), 'Handtuch straff über dem Kopf', 300, 1000),
  lab(stand({ hands: [[46, 158], [-46, 158]], elbow: ['d', 'd'], fore: { arms: [true, true] }, feet: [[10, 5], [-10, 5]] }), 'Auseinanderziehen, Ellbogen nach unten, 5 s', 1500, 1100),
] };
ANIMS.prone_ytw = { frames: [
  lab({ hip: supineHip, torso: 90, hands: [[100, 10], [98, 10]], feet: [[-86, 5], [-86, 5]], toe: [0, 0], face: -1 }, 'Bauchlage, Arme als Y nach vorne', 300, 1100),
  lab({ hip: supineHip, torso: 90, hands: [[98, 22], [96, 22]], feet: [[-86, 5], [-86, 5]], toe: [0, 0], face: -1 }, 'Arme anheben, 2 s halten (Y, T, W)', 900, 1100),
] };

// Navy Seal Burpee (Nick, 25.12.): Hocke, Liegestütz-Position, 3 Liegestütze, zurück, Strecksprung.
{
  const crouch: Pose = { hip: [4, 46], torso: 74, hands: [[47, 5], [45, 5]], feet: [[4, 5], [0, 5]], toe: [-10, -10] };
  ANIMS.navy_seal_burpee = { frames: [
    lab(stand(), 'Aufrecht starten', 200, 600),
    lab(crouch, 'Hände auf den Boden', 0, 500),
    lab(pushTop, 'Füße nach hinten springen', 100, 450),
    lab(pushBottom, 'Liegestütz 1', 0, 600), lab(pushTop, 'Liegestütz 1', 0, 500),
    lab(pushBottom, 'Liegestütz 2', 0, 600), lab(pushTop, 'Liegestütz 2', 0, 500),
    lab(pushBottom, 'Liegestütz 3', 0, 600), lab(pushTop, 'Liegestütz 3', 0, 500),
    lab(crouch, 'Füße nach vorne springen', 0, 450),
    lab({ hip: [0, 126], torso: 0, hands: [[10, 178], [6, 178]], feet: [[3, 40], [-3, 40]], toe: [-70, -70] }, 'Strecksprung', 100, 380),
  ] };
}

ANIMS.skater_hop = { ...ANIMS.lateral_bound, frames: ANIMS.lateral_bound.frames.map((f, i) => ({ ...f, hold: i % 2 === 0 ? 120 : 0, label: i % 2 === 0 ? 'Landen und rhythmisch weiter' : 'Seitlich abspringen' })) };

export function animFor(id: string): Anim | undefined {
  return ANIMS[id];
}
