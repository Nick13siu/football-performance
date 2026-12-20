import type { Anim, Pose, V } from './engine';

// Übungen mit Widerstandsband (Terra-Band). Auswahl nach dem Poster „Training mit Widerstandsbändern“ (Fokky), das Nick fotografiert hat.
// Gleiche Konventionen wie library.ts: Seitenansicht, Blick nach +x, Boden y = 0.

const stand = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 92], torso: 0, hands: [[3, 88], [-3, 88]], feet: [[3, 5], [-3, 5]], ...o });
const lab = (p: Pose, label: string, hold?: number, ms?: number): Pose => ({ ...p, label, hold: hold ?? p.hold, ms: ms ?? p.ms });
const FOOT: V = [4, 5];
const both = (a: V | 'f0' | 'f1'): [V | 'f0' | 'f1' | 'h0' | 'h1', V | 'h0' | 'h1'][] => [[a, 'h0'], [a, 'h1']];

const pushTop: Pose = { hip: [0, 42], torso: 70, hands: [[47, 5], [45, 5]], feet: [[-82.7, 11.9], [-82.7, 11.9]], toe: [-75, -75] };
const pushBottom: Pose = { hip: [5.1, 24.2], torso: 82, hands: [[47, 5], [45, 5]], feet: [[-82.7, 11.9], [-82.7, 11.9]], toe: [-75, -75] };

// Rückenlage, Kopf nach -x, Füße nach +x
const supine = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 8], torso: -90, hands: [[-56, 18], [-54, 18]], elbow: ['u', 'u'], feet: [[40, 6], [38, 6]], knee: ['u', 'u'], toe: [0, 0], ...o });
// Sitzen auf dem Boden, Beine nach vorne
const seated = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 10], torso: -5, hands: [[30, 40], [28, 40]], feet: [[85, 8], [83, 8]], knee: ['u', 'u'], toe: [90, 90], ...o });
// Vierfüßlerstand
const quad: Pose = { hip: [-6, 56], torso: 84, hands: [[44, 5], [44, 5]], feet: [[-50, 5], [-50, 5]], knee: ['d', 'd'], toe: [180, 180] };
// Vorgebeugt (Hüfte gebeugt, Rücken gerade)
const hinge = (o: Partial<Pose> = {}): Pose => ({ hip: [-20, 86], torso: 70, hands: [[30, 52], [28, 52]], feet: [[3, 5], [-3, 5]], ...o });

export const BAND_ANIMS: Record<string, Anim> = {
  band_thruster: {
    band: both(FOOT),
    arrow: 'hand',
    frames: [
      lab({ hip: [-24, 46], torso: 36, hands: [[16, 94], [14, 94]], elbow: ['d', 'd'], feet: [[5, 5], [1, 5]] }, 'Band unter den Füßen, tief in die Hocke, Hände an den Schultern', 200, 1100),
      lab(stand({ hands: [[3, 196], [-1, 196]], feet: [[5, 5], [1, 5]] }), 'In einem Zug hochdrücken: Beine strecken, Arme über den Kopf', 300, 1200),
    ],
  },
  band_curl: {
    band: both(FOOT),
    frames: [
      lab(stand({ hands: [[3, 88], [-1, 88]] }), 'Band unter den Füßen, Arme lang', 300, 1000),
      lab(stand({ hands: [[12, 136], [8, 136]], elbow: ['d', 'd'] }), 'Hochziehen, Ellbogen bleiben am Körper', 300, 1400),
    ],
  },
  band_pallof_press: {
    // Anker seitlich (in der Tiefe, daher in Körpermitte gezeichnet)
    props: [{ t: 'anchor', x: -2, y: 132 }],
    band: both([-2, 132]),
    arrow: 'hand',
    frames: [
      lab(stand({ hands: [[16, 132], [14, 132]], elbow: ['b', 'b'], feet: [[10, 5], [-10, 5]] }), 'Band seitlich auf Brusthöhe, Hände an der Brust', 300, 1000),
      lab(stand({ hands: [[52, 134], [50, 134]], feet: [[10, 5], [-10, 5]] }), 'Gerade nach vorne drücken, 2 s halten, nicht mitdrehen', 700, 1200),
    ],
  },
  band_chest_press: {
    props: [{ t: 'anchor', x: -70, y: 136 }],
    band: both([-70, 136]),
    frames: [
      lab(stand({ hands: [[16, 136], [14, 136]], elbow: ['b', 'b'], feet: [[18, 5], [-20, 5]] }), 'Band hinter dir auf Brusthöhe, Schrittstellung', 300, 1000),
      lab(stand({ hands: [[52, 140], [50, 140]], feet: [[18, 5], [-20, 5]] }), 'Nach vorne drücken, Bauch fest', 300, 1200),
    ],
  },
  band_chest_fly: {
    front: true,
    props: [{ t: 'anchor', x: 100, y: 138 }, { t: 'anchor', x: -100, y: 138 }],
    band: [[[100, 138], 'h0'], [[-100, 138], 'h1']],
    frames: [
      lab(stand({ hands: [[66, 138], [-66, 138]], fore: { arms: [true, true] }, feet: [[12, 5], [-12, 5]] }), 'Band hinter dir, Arme offen, Ellbogen leicht gebeugt', 300, 1000),
      lab(stand({ hands: [[12, 140], [-12, 140]], fore: { arms: [true, true] }, feet: [[12, 5], [-12, 5]] }), 'In einem Bogen vor der Brust zusammenführen', 300, 1300),
    ],
  },
  band_pushup: {
    frames: [
      lab(pushTop, 'Band über dem oberen Rücken, Enden unter den Händen', 300, 1300),
      lab(pushBottom, 'Brust knapp über den Boden, gegen das Band hochdrücken', 200, 900),
    ],
  },
  band_single_arm_pulldown: {
    front: true,
    band: [['h0', 'h1']],
    frames: [
      lab(stand({ hands: [[22, 196], [-22, 196]], elbow: ['d', 'b'], feet: [[10, 5], [-10, 5]] }), 'Band gespannt über dem Kopf', 300, 900),
      lab(stand({ hands: [[54, 150], [-22, 196]], elbow: ['d', 'b'], feet: [[10, 5], [-10, 5]] }), 'Einen Ellbogen seitlich nach unten ziehen, anderer Arm bleibt oben', 400, 1200),
    ],
  },
  band_lat_pull_hinged: {
    props: [{ t: 'anchor', x: 110, y: 40 }],
    band: both([110, 40]),
    arrow: 'hand',
    frames: [
      lab(hinge({ hands: [[76, 84], [74, 84]] }), 'Vorgebeugt, Rücken gerade, Arme lang zum Band', 300, 1000),
      lab(hinge({ hands: [[2, 90], [0, 90]], elbow: ['u', 'u'] }), 'Ellbogen zu den Hüften ziehen', 400, 1200),
    ],
  },
  band_triceps_pushdown: {
    props: [{ t: 'anchor', x: 46, y: 205 }],
    band: both([46, 205]),
    frames: [
      lab(stand({ torso: 10, hands: [[22, 126], [20, 126]], elbow: ['b', 'b'] }), 'Band oben befestigt, Ellbogen am Körper', 300, 900),
      lab(stand({ torso: 10, hands: [[14, 92], [12, 92]] }), 'Unterarme nach unten strecken, Oberarme bleiben ruhig', 300, 1200),
    ],
  },
  band_triceps_kickback: {
    band: [['f0', 'h0']],
    frames: [
      lab({ hip: [-12, 88], torso: 60, hands: [[26, 82], [24, 82]], elbow: ['u', 'u'], feet: [[22, 5], [-22, 5]] }, 'Vorgebeugt, Band unter dem vorderen Fuß, Oberarm am Körper', 300, 900),
      lab({ hip: [-12, 88], torso: 60, hands: [[-18, 100], [-20, 100]], feet: [[22, 5], [-22, 5]] }, 'Unterarm nach hinten strecken', 400, 1200),
    ],
  },
  band_overhead_ext: {
    band: [['f1', 'h0']],
    frames: [
      lab(stand({ hands: [[-12, 158], [-12, 158]], elbow: ['u', 'u'], feet: [[12, 5], [-16, 5]] }), 'Band unter dem hinteren Fuß, Hände hinter dem Kopf', 300, 1000),
      lab(stand({ hands: [[4, 197], [2, 197]], feet: [[12, 5], [-16, 5]] }), 'Nach oben strecken, Ellbogen zeigen nach vorne', 300, 1300),
    ],
  },
  band_straight_arm_pulldown: {
    props: [{ t: 'anchor', x: 92, y: 192 }],
    band: both([92, 192]),
    frames: [
      lab(stand({ hip: [-4, 92], torso: 15, hands: [[50, 176], [48, 176]] }), 'Band oben vor dir, Arme gestreckt', 300, 1000),
      lab(stand({ hip: [-4, 92], torso: 15, hands: [[16, 92], [14, 92]] }), 'Gestreckte Arme zu den Oberschenkeln ziehen', 400, 1200),
    ],
  },
  band_shoulder_press: {
    band: both(FOOT),
    frames: [
      lab(stand({ hands: [[14, 150], [10, 150]], elbow: ['d', 'd'] }), 'Band unter den Füßen, Hände auf Schulterhöhe', 300, 900),
      lab(stand({ hands: [[3, 196], [-1, 196]] }), 'Nach oben drücken, Bauch fest', 300, 1300),
    ],
  },
  band_upright_row: {
    front: true,
    band: both([0, 5]),
    frames: [
      lab(stand({ hands: [[8, 90], [-8, 90]], elbow: ['f', 'b'], feet: [[10, 5], [-10, 5]] }), 'Band unter den Füßen, Hände eng', 300, 900),
      lab(stand({ hands: [[10, 136], [-10, 136]], elbow: ['f', 'b'], feet: [[10, 5], [-10, 5]] }), 'Ellbogen seitlich bis Brusthöhe, nicht höher', 300, 1200),
    ],
  },
  band_external_rotation: {
    front: true,
    props: [{ t: 'anchor', x: -100, y: 116 }],
    band: [[[-100, 116], 'h0']],
    frames: [
      lab(stand({ hands: [[20, 116], [-19, 88]], elbow: ['b', 'u'], feet: [[10, 5], [-10, 5]] }), 'Ellbogen 90° am Körper, Unterarm vor dem Bauch', 300, 900),
      lab(stand({ hands: [[48, 116], [-19, 88]], elbow: ['b', 'u'], feet: [[10, 5], [-10, 5]] }), 'Unterarm nach außen drehen, Ellbogen bleibt am Körper', 400, 1200),
    ],
  },
  band_front_lateral_raise: {
    front: true,
    band: [[[10, 5], 'h0'], [[-10, 5], 'h1']],
    frames: [
      lab(stand({ hands: [[19, 88], [-19, 88]], elbow: ['u', 'u'], feet: [[10, 5], [-10, 5]] }), 'Band unter den Füßen, Arme leicht gebeugt', 300, 1000),
      lab(stand({ hands: [[68, 138], [-68, 138]], elbow: ['u', 'u'], feet: [[10, 5], [-10, 5]] }), 'Seitlich (oder nach vorne) bis Schulterhöhe', 300, 1400),
    ],
  },
  band_kneeling_crunch: {
    props: [{ t: 'anchor', x: 50, y: 175 }, { t: 'mat', x: -60, w: 140 }],
    band: both([50, 175]),
    frames: [
      lab({ hip: [0, 50], torso: 5, hands: [[12, 110], [10, 110]], elbow: ['d', 'd'], feet: [[-42, 6], [-44, 6]], knee: ['d', 'd'], toe: [180, 180] }, 'Kniend, Band oben vor dir, Hände am Kopf', 300, 1000),
      lab({ hip: [-6, 48], torso: 62, head: 15, hands: [[44, 78], [42, 78]], elbow: ['d', 'd'], feet: [[-42, 6], [-44, 6]], knee: ['d', 'd'], toe: [180, 180], spine: 6 }, 'Rumpf einrollen, Ellbogen Richtung Knie', 400, 1200),
    ],
  },
  band_crunch: {
    props: [{ t: 'anchor', x: -120, y: 10 }, { t: 'mat', x: -90, w: 150 }],
    band: [[[-120, 10], 'h0']],
    frames: [
      lab(supine(), 'Band hinter dem Kopf, Hände am Kopf', 300, 900),
      lab(supine({ torso: -66, head: -15, hands: [[-44, 38], [-42, 38]] }), 'Schulterblätter abheben, unterer Rücken bleibt am Boden', 300, 1100),
    ],
  },
  band_reverse_woodchop: {
    front: true,
    props: [{ t: 'anchor', x: -100, y: 12 }],
    band: both([-100, 12]),
    arrow: 'hand',
    frames: [
      lab({ hip: [0, 80], torso: -12, hands: [[-30, 88], [-40, 80]], fore: { arms: [true, true] }, feet: [[24, 5], [-24, 5]] }, 'Band unten seitlich, leicht in die Knie, Hände bei der Hüfte', 300, 1000),
      lab({ hip: [0, 90], torso: 6, hands: [[40, 186], [26, 178]], fore: { arms: [true, true] }, feet: [[24, 5], [-24, 5]] }, 'Diagonal nach oben ziehen, Rumpf dreht mit', 300, 1200),
    ],
  },
  band_twist: {
    front: true,
    props: [{ t: 'anchor', x: -110, y: 128 }],
    band: both([-110, 128]),
    frames: [
      lab(stand({ hands: [[-26, 128], [-30, 128]], fore: { arms: [true, true] }, feet: [[12, 5], [-12, 5]] }), 'Band seitlich auf Brusthöhe, Arme gestreckt', 300, 900),
      lab(stand({ hands: [[38, 128], [34, 128]], fore: { arms: [true, true] }, feet: [[12, 5], [-12, 5]] }), 'Oberkörper vom Band wegdrehen, Hüfte bleibt ruhig', 400, 1200),
    ],
  },
  band_russian_twist: {
    props: [{ t: 'mat', x: -50, w: 140 }],
    band: [['f0', 'h0'], ['f1', 'h1']],
    frames: [
      lab({ hip: [0, 12], torso: -35, hands: [[6, 62], [4, 62]], elbow: ['d', 'd'], feet: [[48, 22], [46, 22]], knee: ['u', 'u'], toe: [0, 0] }, 'Zurückgelehnt sitzen, Band um die Füße', 200, 900),
      lab({ hip: [0, 12], torso: -35, hands: [[-14, 24], [-16, 24]], elbow: ['d', 'd'], feet: [[48, 22], [46, 22]], knee: ['u', 'u'], toe: [0, 0] }, 'Rumpf zur Seite drehen, Hände neben die Hüfte, dann andere Seite', 200, 900),
    ],
  },
  band_bicycle: {
    props: [{ t: 'mat', x: -90, w: 170 }],
    band: [['f0', 'f1']],
    cycle: true,
    frames: [
      { ...supine({ torso: -72, head: -12, hands: [[-50, 34], [-48, 34]], feet: [[30, 46], [76, 24]], toe: [0, 0] }), label: 'Band um die Füße, Knie zur Brust, Gegenellbogen dazu', hold: 100, ms: 600 },
      { ...supine({ torso: -72, head: -12, hands: [[-50, 34], [-48, 34]], feet: [[76, 24], [30, 46]], toe: [0, 0] }), label: 'Seiten wechseln, Band bleibt gespannt', hold: 100, ms: 600 },
    ],
  },
  band_reverse_crunch: {
    props: [{ t: 'anchor', x: 130, y: 10 }, { t: 'mat', x: -90, w: 170 }],
    band: [[[130, 10], 'f0'], [[130, 10], 'f1']],
    frames: [
      lab(supine({ hands: [[4, 6], [2, 6]], feet: [[72, 42], [70, 42]] }), 'Band vor den Füßen befestigt, Beine schräg nach oben', 300, 900),
      lab(supine({ hip: [0, 12], hands: [[4, 6], [2, 6]], feet: [[16, 52], [14, 52]] }), 'Knie zur Brust ziehen, Becken leicht abheben', 300, 1100),
    ],
  },
  band_situp: {
    props: [{ t: 'anchor', x: -120, y: 10 }, { t: 'mat', x: -90, w: 150 }],
    band: both([-120, 10]),
    frames: [
      lab(supine({ hands: [[-26, 30], [-28, 30]] }), 'Band hinter dir, Band in den Händen', 300, 900),
      lab(supine({ torso: -15, hands: [[34, 60], [32, 60]] }), 'Kontrolliert aufrichten, Arme Richtung Knie', 300, 1300),
    ],
  },
  band_side_bend: {
    front: true,
    band: [['f0', 'h0']],
    frames: [
      lab(stand({ hands: [[19, 88], [-19, 88]], feet: [[10, 5], [-10, 5]] }), 'Auf dem Band stehen, Ende in einer Hand', 300, 900),
      lab(stand({ torso: -16, hands: [[8, 98], [-36, 92]], feet: [[10, 5], [-10, 5]] }), 'Zur anderen Seite neigen, nicht nach vorne kippen', 400, 1200),
    ],
  },
  band_seated_row: {
    props: [{ t: 'mat', x: -40, w: 150 }],
    band: [['f0', 'h0'], ['f1', 'h1']],
    arrow: 'hand',
    frames: [
      lab(seated({ hands: [[44, 50], [42, 50]] }), 'Band um die Füße, aufrecht sitzen, Arme lang', 300, 1000),
      lab(seated({ hands: [[8, 46], [6, 46]], elbow: ['b', 'b'] }), 'Ellbogen nach hinten, Schulterblätter zusammen', 400, 1200),
    ],
  },
  band_bent_over_raise: {
    band: [['f0', 'h0'], ['f1', 'h1']],
    frames: [
      lab(hinge({ hands: [[30, 52], [28, 52]], fore: { arms: [true, true] } }), 'Vorgebeugt, Band unter den Füßen, Arme hängen', 300, 900),
      lab(hinge({ hands: [[27, 103], [27, 103]], fore: { arms: [true, true] } }), 'Arme seitlich bis Schulterhöhe heben (zeigen aus dem Bild)', 400, 1200),
    ],
  },
  band_donkey_kick: {
    props: [{ t: 'mat', x: -90, w: 160 }],
    band: [['h0', 'f0']],
    frames: [
      lab(quad, 'Vierfüßler, Band um Fuß und Hände', 300, 900),
      lab({ ...quad, feet: [[-80, 66], [-50, 5]], knee: ['d', 'd'], toe: [180, 180] }, 'Bein nach hinten-oben strecken, kein Hohlkreuz', 400, 1100),
    ],
  },
  band_hamstring_curl: {
    props: [{ t: 'anchor', x: -130, y: 8 }, { t: 'mat', x: -100, w: 180 }],
    band: [[[-130, 8], 'f0']],
    ik: 'authored',
    frames: [
      lab({ hip: [0, 12], torso: 68, head: 10, hands: [[72, 5], [70, 5]], elbow: ['d', 'd'], feet: [[-87, 10], [-87, 10]], knee: ['d', 'd'], toe: [180, 180] }, 'Bauchlage, Band an der Ferse, hinten befestigt', 300, 700),
      lab({ hip: [0, 12], torso: 68, head: 10, hands: [[72, 5], [70, 5]], elbow: ['d', 'd'], feet: [[-70, 36], [-87, 10]], knee: ['d', 'd'], toe: [180, 180] }, 'Ferse Richtung Gesäß ziehen', 0, 500),
      lab({ hip: [0, 12], torso: 68, head: 10, hands: [[72, 5], [70, 5]], elbow: ['d', 'd'], feet: [[-40, 52], [-87, 10]], knee: ['d', 'd'], toe: [180, 180] }, 'Ferse Richtung Gesäß ziehen, Hüfte bleibt am Boden', 400, 500),
    ],
  },
  band_hip_abduction: {
    front: true,
    band: [['f0', 'f1']],
    frames: [
      lab(stand({ hands: [[24, 98], [-24, 98]], elbow: ['d', 'd'], feet: [[10, 5], [-10, 5]] }), 'Band um die Knöchel, aufrecht', 300, 800),
      lab(stand({ hands: [[24, 98], [-24, 98]], elbow: ['d', 'd'], feet: [[44, 16], [-10, 5]] }), 'Bein seitlich abspreizen, Oberkörper bleibt gerade', 400, 1000),
    ],
  },
  band_hip_adduction: {
    front: true,
    props: [{ t: 'anchor', x: 110, y: 10 }],
    band: [[[110, 10], 'f0']],
    frames: [
      lab(stand({ hands: [[24, 98], [-24, 98]], elbow: ['d', 'd'], feet: [[38, 12], [-10, 5]] }), 'Band seitlich am inneren Knöchel', 300, 800),
      lab(stand({ hands: [[24, 98], [-24, 98]], elbow: ['d', 'd'], feet: [[-4, 10], [-10, 5]] }), 'Bein zur Mitte ziehen, vor das Standbein', 400, 1000),
    ],
  },
  band_standing_kickback: {
    props: [{ t: 'anchor', x: 70, y: 8 }],
    band: [[[70, 8], 'f0']],
    frames: [
      lab(stand({ torso: 8, hands: [[16, 98], [12, 98]], elbow: ['d', 'd'], feet: [[4, 8], [-2, 5]] }), 'Band vorne unten befestigt, am Knöchel', 300, 800),
      lab(stand({ torso: 12, hands: [[18, 98], [14, 98]], elbow: ['d', 'd'], feet: [[-52, 22], [-2, 5]], toe: [-60, 0] }), 'Bein gestreckt nach hinten, Gesäß anspannen', 400, 1000),
    ],
  },
  band_calf_press: {
    props: [{ t: 'mat', x: -40, w: 150 }],
    band: [['f0', 'h0']],
    frames: [
      lab(seated({ torso: -10, hands: [[22, 54], [20, 54]], elbow: ['d', 'd'], feet: [[86, 8], [84, 8]], toe: [90, 90] }), 'Sitzen, Band um den Vorfuß, Zehen hoch', 300, 900),
      lab(seated({ torso: -10, hands: [[22, 54], [20, 54]], elbow: ['d', 'd'], feet: [[86, 8], [84, 8]], toe: [20, 90] }), 'Fußspitze gegen das Band strecken', 400, 1000),
    ],
  },
  band_pull_through: {
    props: [{ t: 'anchor', x: -90, y: 12 }],
    band: both([-90, 12]),
    arrow: 'hip',
    frames: [
      lab(hinge({ hands: [[16, 52], [14, 52]], feet: [[8, 5], [0, 5]] }), 'Band hinten unten, zwischen den Beinen, Hüfte nach hinten', 300, 1000),
      lab(stand({ hands: [[8, 88], [6, 88]], feet: [[8, 5], [0, 5]] }), 'Hüfte nach vorne strecken, Gesäß fest', 400, 1100),
    ],
  },
  band_lunge: {
    band: [['f0', 'h0']],
    arrow: 'hip',
    frames: [
      lab({ hip: [-4, 84], torso: 0, hands: [[10, 138], [6, 138]], elbow: ['d', 'd'], feet: [[30, 5], [-40, 10]], knee: ['f', 'd'], toe: [0, -40] }, 'Band unter dem vorderen Fuß, Hände an den Schultern', 300, 1000),
      lab({ hip: [-4, 50], torso: 2, hands: [[10, 104], [6, 104]], elbow: ['d', 'd'], feet: [[30, 5], [-40, 10]], knee: ['f', 'd'], toe: [0, -40] }, 'Gerade nach unten, hinteres Knie Richtung Boden', 300, 1100),
    ],
  },
};
