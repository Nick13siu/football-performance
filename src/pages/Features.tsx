import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import symptoms from '../../content/symptoms.json';
import tips from '../../content/tips.json';
import recipes from '../../content/snackRecipes.json';
import videos from '../../content/videos.json';
import runPlans from '../../content/runPlans.json';
import mobility from '../../content/mobility.json';
import supplements from '../../content/supplements.json';
import fuel from '../../content/fuel.json';
import testsContent from '../../content/tests.json';

/** Funktionsübersicht: was die App kann, mit Zahlen direkt aus den Inhalten. */
export default function Features() {
  const c = useLiveQuery(async () => ({ ex: await db.exercises.count(), plans: await db.plans.count(), src: await db.sources.count() }));
  if (!c) return null;
  const areas: { title: string; to: string; items: string[] }[] = [
    { title: 'Kalender und Steuerung', to: '/calendar', items: [
      'SpielerPlus-Termine automatisch über GitHub (verschlüsselt, etwa alle 2 Stunden), ICS-Datei-Import, eigene Termine.',
      'Spieltag-Logik MD-4 bis MD+2: Ampel für jeden Plan mit Begründung, Empfehlung für heute.',
      'Täglicher Check-in fließt in die Empfehlung ein (grün, gelb, rot, krank), optional mit Ruhepuls.',
      'Nach Vereinstraining und Spiel: Minuten und Anstrengung eintragen. Daraus Wochenbelastung (Session-RPE) und Ausgleichstraining nach wenig Einsatzzeit.',
      'Urlaubsmodus (auch Skiurlaub: Skitage zählen als starke Beinbelastung) und Push-Erinnerungen (Check-in, Spieltag, Belastung, Backup).',
      'Vereinspause (z. B. Winterpause): Trainings im Zeitraum gelten als ausgefallen, Spiele auf Wunsch auch. Einzelne Termine mit „Fällt aus“ abschalten, Spiel absagen mit einem Tippen auf der Startseite.',
      'Eigene Termine mit Beinbelastung (Schulsport, Volkslauf) zählen in der 48-h-Regel. Klausuren als eigener Termintyp: am Abend davor keine harte Einheit.',
      'Englische Woche, Rückkehr nach mindestens 14 Tagen Pause und starke Beinbelastung am nächsten Tag werden in der Ampel berücksichtigt.',
      'Glocke oben rechts: offene Aufgaben (Check-in, Bewertungen, Profil, Tests, FIFA 11+ Teil 2, Wochenziel, Backup), empfangene Push-Mitteilungen und Neuigkeiten der App. Jeder Eintrag führt direkt an die richtige Stelle.',
      'Cockpit: „Noch zu erledigen“, Wochenziel mit Serie und Vorschläge nach Zeitbudget (10–45 Min), auch passende Videos aus deiner Playlist. Push: Anstoß an freien Tagen, Testtage, Wochenrückblick.',
      'Abgleich zwischen Laptop und iPhone (Einstellungen → Laptop und iPhone abgleichen): verschlüsselt über einen geheimen GitHub-Gist, automatisch beim Öffnen und nach Änderungen.',
      'Update-Banner „Neue Version verfügbar“ und Versionsnummer unter Einstellungen, damit du nie unbemerkt mit einer alten Version trainierst.',
      'Vorbereitung erkennt die App automatisch: die ersten 5 Wochen nach einer Pause von mindestens 14 Tagen. Dein Rhythmus: Winterpause, Januar Vorbereitung, Saisonende meist Ende Mai, Sommerpause, etwa 1 Monat Vorbereitung.',
    ] },
    { title: 'Training', to: '/training', items: [
      `${c.ex} Übungen, jede mit Animation, Ausführungshinweisen, Fehlern, Dosierung und Quellen.`,
      `${c.plans} Pläne, z. B. Kraft, Core-Zirkel, Klimmzüge, Lauf-ABC, Laufkraft, Schnelligkeit S1–S3, Agility, Sprunggelenk, Blackroll.`,
      `${runPlans.length} Laufpläne (Halbmarathon 12 Wochen, Marathon 16 Wochen) plus Fußball-Laufplan, Pace-Zonen aus deiner Bestzeit.`,
      'Zwei Wohnorte mit eigenem Material und Wochentagen; Pläne nur, wo das Material da ist, sonst Video aus der Playlist. Videos als Alternative je Einheit im Wochenplaner.',
      'Wochenplaner: Wochen-Briefing (Intensität je Vereinstraining), Wochenbudget nach Art mit Voreinstellung je Phase, Verteilung nach Priorität (Speed → Beine → Oberkörper → Zone 2), Kapazitätsgrenze der Teamwoche, Zeit pro Wochentag, 10 Tage Vorschau, Tausch heute/morgen mit Ampel, geplant gegen erledigt.',
      'Belastungsgefüge je Übung (Umfang, Pause, Intensität, Gewicht, Tempo, Häufigkeit) und Gewichtsvorschlag aus deinem letzten Training (Steigerungsregel nach ACSM 2009).',
      `${videos.length} Videos (offline mit Hinweis statt leerem Fenster), Trainingsprotokoll mit Verlauf und Bestwerten, Nachtragen von Läufen, FPRO, Peloton und sonstigem Sport.`,
      'Im Training: Pausentimer mit Ton und Vibration, Intervall-Timer (z. B. EMOM), Bildschirm bleibt an. Übung tauschen, wenn Knie/Sprunggelenk zwicken oder keine Geräte da sind.',
      'Garmin Connect über die offizielle Personal API (Abruf alle 2 Stunden über GitHub, verschlüsselt): Schlaf und Ruhepuls landen im Check-in, neue Aktivitäten erscheinen zum Übernehmen oder Ignorieren. Ohne Schnittstelle: TCX- oder GPX-Datei.',
      'Nach mehr als 14 Tagen Pause schlägt die App bei einer Übung etwa 20 % weniger Gewicht vor; nach 3 Einheiten ohne Fortschritt einen Reizwechsel. Laufpläne machen nach einer Pause dort weiter, wo du aufgehört hast.',
      'FIFA 11+ Teil 2 als 12-Minuten-Block mit Wochenzähler (2× pro Woche).',
      'Alle 46 Videos aus deiner YouTube-Playlist in 10 Gruppen (russische Titel übersetzt), mit Minuten und Hinweis „hart“. Sie erscheinen auch in Plänen, bei Beschwerden, Mobility, Laufen, Urlaub, Essen und in Pause und Vorbereitung. Eigene Videos per Link hinzufügen (bleiben auf dem Gerät und im Backup).',
    ] },
    { title: 'Tests, Ziele und Phasen', to: '/progress', items: [
      `${testsContent.items.length} Tests (Sprint, Standweitsprung, Klimmzüge, Liegestütze, Unterarmstütz, 5 km, Körpergewicht) mit Ablauf, Zielen und Diagrammen.`,
      'Trainingsphase (Vorbereitung, Saison, Pause) automatisch aus dem Kalender oder von Hand, mit passenden Wochenwerten.',
      'Laufziel mit Zielpace und Modellprognose aus deiner Pace-Basis. Gewichtsverlauf je Übung als Diagramm.',
      'Links/Rechts-Tests (einbeiniger Weitsprung, Wadenheben) mit Seitenverhältnis.',
    ] },
    { title: 'Ernährung', to: '/nutrition', items: [
      `Ein Snack pro Tag passend zum Tag, ${recipes.length} Rezepte mit Lebensmittel-Mengen (Nährwerte eingeklappt).`,
      `Während Spiel und Lauf: ${fuel.match.items.length} Optionen für die Halbzeit, ${fuel.match.popular.items.length} verbreitete, nicht eigens geprüfte Snacks, Rote-Bete-Saft vor dem Spiel, Gels beim Laufen.`,
      'Teller-Regel je Tag (Athlete\'s Plate): Spiel rund ums Wochenende halber Teller Beilage, Trainingstag je ein Drittel, Ruhetag halber Teller Gemüse/Obst, mit Beispiel-Tag; Schweißverlust-Check am Spieltag.',
      'Meine Rezepte: eigene Rezepte mit Mengen, Schritten, Quelle und Foto anlegen, nach Anlass markieren, Favoriten, Import/Export als Datei; bleiben auf dem Gerät und im Backup.',
      'Rezept aus Foto: Texterkennung auf dem Gerät füllt Titel, Zutaten und Schritte vor (beim ersten Mal etwa 15 MB Download). Alternativ Text mit Live Text kopieren und einfügen.',
      `Routinen (Shake, isotonisches Getränk) und ${supplements.items.length} Einordnungen zur Nahrungsergänzung.`,
    ] },
    { title: 'Mobility', to: '/mobility', items: [
      `${mobility.situations.length} Situationen (vor Training, vor Spiel, Cool-down, Ruhetag, allgemein) und ${mobility.regions.length} Körperregionen.`,
    ] },
    { title: 'Gesundheit', to: '/health', items: [
      'Check-in, Regenerationsstatus mit Gründen, 7-Tage-Verlauf, Ruhepuls-Abweichung, Antibiotika-Schalter mit Ruhetagen.',
      `${symptoms.items.length} Beschwerden-Themen mit Warnzeichen, rezeptfreien Mitteln laut Quelle und wann zum Arzt.`,
      `${tips.tips.length} Tagestipps nach Jahreszeit. Vorbelastungen nur lokal im Hintergrund.`,
      'Kopfstoß im Check-in: Sperre und Rückkehr in 6 Stufen nach dem Konsens 2022. Schlafschuld über 3 Nächte. „Viel sitzen“ schaltet eine kurze Hüft- und BWS-Routine vor.',
      'Kurzbericht für Arzt oder Physio (Krankheitstage, Beschwerden, Trainingsumfang). Jahresbilanz unter Tests & Ziele.',
    ] },
    { title: 'Spieltag', to: '/matchday', items: [
      'Ablauf ab Anstoß mit Uhrzeiten, Lebensmittel-Mengen statt Gramm, Trinkmenge nach Körpergewicht, FIFA 11+, Platz und passende Schuhe, Hitze- und Kälte-Hinweise.',
      'Frühe Abfahrt verschiebt Mahlzeit und Snack nach vorn. Ablauf als Kalenderdatei mit Erinnerungen. Packliste nach Platz, Wetter und Auswärtsspiel mit eigenen Dingen zum Abhaken.',
      'Platz „Halle“ für Hallenturniere mit Hallenschuhen.',
      'Turnier-Modus (mehrere kurze Spiele, Essen und Trinken dazwischen), Bank-Modus mit Einwechsel-Aktivierung, Koffein-Hinweis bei Abendspielen, 5-Minuten-Essen nach späten Spielen, Schweißrate pro Stunde.',
    ] },
    { title: 'Daten', to: '/sources', items: [
      `${c.src} geprüfte Quellen mit Evidenzstufe. Alle persönlichen Daten bleiben auf dem Gerät, Backup als Datei.`,
      'Nach unten ziehen lädt Termine und eine neue App-Version.',
    ] },
  ];
  return (
    <>
      {areas.map((a) => (
        <div className="card" key={a.title}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>{a.title}</h2>
            <Link to={a.to} className="small" style={{ textDecoration: 'underline' }}>öffnen</Link>
          </div>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{a.items.map((x) => <li key={x} className="small" style={{ marginBottom: 4 }}>{x}</li>)}</ul>
        </div>
      ))}
      <div className="card">
        <h2>Stand</h2>
        <p className="small" style={{ margin: 0 }}>Alle Punkte aus deinem ursprünglichen Auftrag sind eingebaut. Neue Wünsche kommen hier dazu.</p>
      </div>
    </>
  );
}
