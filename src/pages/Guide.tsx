import { Link } from 'react-router-dom';

type Sec = { title: string; to?: string; items: string[] };
const SECTIONS: Sec[] = [
  { title: '1. Einmal einrichten (10 Minuten)', to: '/settings', items: [
    'iPhone: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach die App immer über dieses Icon öffnen. Safari und das Icon haben getrennte Speicher, Daten aus dem einen siehst du im anderen nicht.',
    'Einstellungen (Zahnrad oben rechts) → SpielerPlus: Kalender-Passwort eingeben. Spiele und Trainings kommen dann automatisch, die Liste wird etwa alle 2 Stunden aktualisiert.',
    'Einstellungen → Profil: Position, Körpergewicht und Größe. Das Gewicht braucht der Spieltag für die Trinkmenge.',
    'Einstellungen → Equipment: an- oder abschalten, was du hast, auch deine Fußballschuhe. Die App zeigt nur Übungen, die mit deinem Equipment gehen.',
    'Einstellungen → Vorbelastungen: frühere Beschwerden. Sie bleiben im Hintergrund und lösen erst wieder Hinweise aus, wenn du im Check-in Beschwerden im selben Bereich meldest.',
    'Training → Laufen → Pace-Basis: z. B. deinen Köhlbrandbrückenlauf eintragen, dann zeigt die App deine Tempobereiche.',
    'Einstellungen → „Dauerhaften Speicher anfordern“ und ab und zu „Backup exportieren“.',
  ] },
  { title: 'Aktualisieren', items: [
    'Auf einer Seite ganz oben nach unten ziehen und loslassen: Die App holt neue Termine, sucht eine neue App-Version und lädt neu. Während eines laufenden Trainings ist das abgeschaltet.',
    'Am PC: Einstellungen → „Jetzt aktualisieren“.',
    'Laptop und iPhone haben getrennte Speicher. Einstellungen → „Laptop und iPhone abgleichen“ verbindet sie: einmal einen GitHub-Token einfügen (auf beiden Geräten derselbe) und auf beiden Geräten dasselbe Kalender-Passwort eintragen.',
    'Gibt es eine neue Version, erscheint oben ein Banner „Neue Version verfügbar – Tippen zum Aktualisieren“. Die aktuelle Versionsnummer steht ganz unten in den Einstellungen. Hängt die App an einer alten Version: dort „Cache leeren“. Deine Daten bleiben dabei erhalten.',
  ] },
  { title: 'Name und Icon auf dem Home-Bildschirm', items: [
    'iOS übernimmt Name und Icon nur beim Hinzufügen. Ein Update ändert beides nicht.',
    'So bekommst du den neuen Namen und das neue Icon: 1. In der App: Einstellungen → „Backup exportieren“. 2. App-Icon löschen (dabei löscht iOS die Daten dieser Home-Bildschirm-App). 3. Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Den Namen kannst du dort auch selbst ändern. 4. Neue App öffnen → Einstellungen → „Backup laden“ und Kalender-Passwort eingeben.',
  ] },
  { title: '2. Jeden Tag (1–2 Minuten)', to: '/health', items: [
    'Morgens: Gesundheit → Check-in in etwa 30 Sekunden: Schlafdauer, Müdigkeit, Muskelkater, Wohlbefinden, dann „Krank?“ und „Beschwerden?“ mit Nein oder Ja. Nur bei Ja klappen die Details auf. Schlafqualität, Belastung gestern, Sitzen und Ruhepuls stehen unter „Mehr Angaben“. Nach einem Schlag auf den Kopf bei Beschwerden „Kopfstoß“ wählen.',
    'Die Glocke oben rechts zeigt mit einer roten Zahl, was noch offen ist. Antippen führt direkt zur richtigen Stelle.',
    'Was noch offen ist, zeigt die Glocke. Unter Training → Woche → „Dein Wochenziel“ wählst du, wie viel Zeit du heute hast, und bekommst passende kurze Einheiten.',
    'Cockpit: oben eine Tageskarte mit Ampel aus dem Check-in, MD-Tag, der Einheit für heute und einem Satz Begründung. „Warum? ▾“ klappt Grund, Essen und Quellen auf. Darunter Snack und Mobility als Kacheln und eine Zeile mit Wochenziel und nächstem Termin.',
    'Empfehlung antippen → Plan ansehen → Einheit starten. Sätze, Wiederholungen und Gewicht eintragen, am Ende abschließen. Die App rechnet die Einheit in die nächsten 48 Stunden ein.',
    'Läufe, FPRO-Einheiten, Peloton oder sonstigen Sport (z. B. Schulsport): Training → Nachtragen. Garmin-Aktivitäten stehen dort oben unter „Neu von Garmin“, sobald die Schnittstelle eingerichtet ist (Einstellungen → Garmin Connect). Sonst als TCX- oder GPX-Datei.',
    'Hast du gestern noch Sport gemacht, ohne ihn einzutragen? Im Check-in unter „Mehr Angaben“ → „Nachtragen“.',
  ] },
  { title: 'Cockpit', to: '/', items: [
    'Die Ampel bei Plänen: grün passt, gelb mit Einschränkung, rot heute lieber nicht. Darunter steht immer der Grund (Spielnähe, Vereinstraining, letzte Einheiten, Check-in).',
    'MD = Spieltag, MD-1 = Tag davor, MD+1 = Tag danach.',
  ] },
  { title: 'Training', to: '/training', items: [
    'Übungen: Körperregion → Muskel → Übung mit Animation (antippen zum Pausieren), Ausführungshinweise, häufige Fehler, Dosierung, Quellen.',
    'Zwei Wohnorte: Unter Einstellungen → Zwei Wohnorte die Wochentage und das Material je Ort eintragen. Dann plant die App an jedem Tag nur, was dort geht. Fehlt Material, schlägt sie ein Video aus deiner Playlist vor (Material aus dem Transkript geprüft). Videos erscheinen im Wochenplaner auch als Alternative zu jeder Einheit; „✓ Gemacht“ zählt fürs Wochenbudget.',
    'Tageskarte im Cockpit: nutzt denselben Plan wie die Woche. Beim Krafttraining steht der Gewichtsvorschlag als Chip, z. B. „↑ 14 kg · zuletzt 3×13“. Antippen zeigt den Grund. Im Workout klappt „ⓘ So geht’s“ Animation und Ausführung auf.',
    'Woche: Plan für die nächsten 10 Tage. Spieltag, Tag danach (Regeneration) und Tag davor (Aktivierung) sind fest. Sonntagabend oder Montag im Wochen-Briefing je Vereinstraining Leicht, Normal oder Hart wählen (20 Sekunden). Dann verteilt die App dein Wochenbudget. Feste Wochentrainings (jede Woche gleich): Oberkörper Druck, Oberkörper Zug, Beine leicht, Rumpf, Prehab. Jede Einheit = Video aus deiner Playlist als Basis plus 1–3 Zusatzübungen, als 15, 30 oder 45 Min (Standard 30) und im Urlaub als Band-Version. Routinen stehen immer da: Vereinstag Pre-Training-Routine (8 Min), Spieltag Pre-Match-Routine (FIFA 11+ Teil 1 + 3). Coach-Stufe beim Video: RPE 6 oder leichter → nächstes Mal eine Stufe schwerer, RPE 9 oder mehr → eine zurück (Planungsregel der App). Saison: kein Sprint und keine Sprünge. Ferien (Pause, Vorbereitung oder Schalter „Ferien / spielfreie Woche“): Kontrast, Sprint und Sprünge nur mit 48 h bis zum Spiel und ohne Vereinstraining am selben oder nächsten Tag. Push-Anstöße an Schultagen frühestens 14 Uhr. Budget, Zeit pro Wochentag und Kapazitätsgrenze unter „Planung einstellen“. Gestrichelt = geplant, durchgezogen = erledigt. „Heute mit morgen tauschen“ prüft sofort die Ampel für beide Tage.',
    'Gewicht: Bei Kurzhantel-Übungen schlägt die App das Gewicht aus deinem letzten Training vor. Schaffst du in allen Sätzen 1–2 Wiederholungen mehr als das Ziel, geht es um einen Schritt hoch (Standard 2 kg, unter Einstellungen → Training änderbar). Über deiner schwersten Hantel (Standard 13 kg) schlägt sie mehr Wiederholungen, einen Satz mehr oder langsameres Absenken vor.',
    'Woche → „Andere Wochen-Vorschläge“ (eingeklappt): drei Vorschläge. Unter „Anpassen ▾“ kannst du optional einen Schwerpunkt setzen (Speed, Beine, Oberkörper, Rumpf, Ausdauer, Videos); er verdrängt nie Ziel oder offene Bereiche. Wurde ein Bereich aus deinem Phasenbudget seit 14 Tagen nicht geloggt, steht er als Chip (z. B. „Beine · 15 Tage offen“) und in jedem Vorschlag (Planungsregel der App). Wähle: Kompakt (2 kurze Einheiten, Videos bevorzugt, max. 25 Min), Ausgewogen (Budget der Phase) oder Ziel-Fokus (eine Einheit mehr für dein Ziel). Dein langfristiges Ziel aus Tests & Ziele (sonst der Schwerpunkt der Phase) ist in jedem Vorschlag dabei. Orte, Material und Videos zählen überall. „Nehmen“ legt die Tage fest; einzelne Tage kannst du danach tauschen. Die Wahl gilt bis Sonntag, danach wählst du neu.',
    'Pläne: Kernpläne oben, Filter Kraft, Speed, Schutz, Ausdauer, ≤15 Min. „Ohne Verein“ und „Mehr“ sind eingeklappt. Am Plan wählst du 15, 30 oder 45 Min: erst fallen optionale Übungen weg, dann Sätze. Bei Gelb fallen Sprünge, Sprints, IK und Kontrast weg (−30 % Sätze), bei Rot nur Mobility. Fehlt Material am Ort, kommt eine Übung mit Band oder Körpergewicht. Im Training: „Andere Übung“ tauscht mit einem Tipp.',
    'Laufen: Fußball-Laufplan, Halbmarathon (12 Wochen) und Marathon (16 Wochen) mit deinen Pace-Zonen.',
    'Nach jedem Vereinstraining oder Spiel fragt das Cockpit: Minuten und Anstrengung (1–10). Daraus entsteht deine Wochenbelastung unter Verlauf. Nach weniger als 30 Spielminuten schlägt die App am Tag danach ein Ausgleichstraining vor.',
    'Beim Krafttraining kannst du pro Satz RIR eintragen (Wiederholungen in Reserve, 0 = am Limit). Bei RIR 0 steigert die App das Gewicht nicht.',
    'Tests & Ziele (unter Training → Verlauf): alle 4–6 Wochen testen, Ergebnisse eintragen, Ziele setzen und den Verlauf als Diagramm sehen. Dort stellst du auch die Trainingsphase und dein Laufziel ein.',
    'Videos: Sascha-Huber- und andere Videos, laden erst beim Antippen. „Deine Playlist“ zeigt alle 46 Videos aus deiner YouTube-Playlist mit Einordnung, Inhalt und Material (aus Transkript und Beschreibung geprüft). Mit „Link einfügen“ (in YouTube: Teilen → Link kopieren) spielst du sie direkt in der App ab. Unter „Meine Videos“ kannst du jedes YouTube-Video hinzufügen.',
    'Terra-Band: Unter Training → Nach Material → „Mit Terra-Band“ stehen alle Band-Übungen (auch die vom Fokky-Poster). Auf jeder Muskelseite filtert „Nur Band“. Viele Übungen brauchen einen Befestigungspunkt: Band mit Knoten in der Tür einklemmen (Tür zu dir hin schließen) oder um einen Pfosten legen.',
    'Verlauf: alle Einheiten und Bestwerte.',
    'Während der Einheit: Pausentimer piept und vibriert, darunter ein Intervall-Timer (z. B. EMOM). Der Bildschirm bleibt an. Zwickt Knie oder Sprunggelenk oder fehlt ein Gerät, tippst du bei der Übung auf den Tausch-Knopf und wählst eine schonendere Alternative.',
  ] },
  { title: 'Ernährung', to: '/nutrition', items: [
    'Genau ein Snack pro Tag, passend zum Tag (Spieltag, Tag davor, Trainingstag, Ruhetag). Rezepte antippen für Zutaten, Mengen, Zubereitung und Alternativen. Unter „Meine Rezepte“ legst du eigene Rezepte an, z. B. aus deinen Kochbüchern.',
    'Meine Rezepte: Rezept aus deinem Kochbuch fotografieren, die App liest Titel, Zutaten und Schritte selbst (beim ersten Mal etwa 15 MB Download, danach offline). Prüf das Ergebnis kurz, Brüche und Spalten liest die Erkennung nicht immer richtig. Alternative: Text im Foto lange drücken (Live Text), kopieren und unter „Oder Text einfügen“ einsetzen.',
    'Deine Routinen (Shake, isotonisches Getränk) und eine Einordnung deiner Nahrungsergänzung mit Höchstmengen.',
    'Während Spiel und Lauf: Mengen für Datteln, Gummibärchen, Gel oder isotonisches Getränk in der Halbzeit, Rote-Bete-Saft vor dem Spiel, Gels beim Laufen. Zählt nicht als Snack des Tages.',
  ] },
  { title: 'Mobility', to: '/mobility', items: ['Nach Situation: vor dem Training, Aktivierung vor dem Spiel, Cool-down, Ruhetag, allgemein (viel Sitzen). Die App wählt die passende automatisch.', 'Nach Körperregion: Nacken bis Ganzkörper, jede Übung als dynamisch, statisch, Mobility, Aktivierung, neuromuskulär oder Rollen markiert.', 'Dazu Blackroll, Massagepistole und die Sprunggelenk-Programme.'] },
  { title: 'Gesundheit', to: '/health', items: [
    'Check-in und Regenerationsstatus mit Begründung und Quellen, Verlauf der letzten 7 Tage. Optional Ruhepuls von der Uhr: ab 5 Messungen vergleicht die App mit deinem 14-Tage-Schnitt.',
    'Antibiotika-Schalter: Solange er an ist, sperrt die App jedes Training. Beim Ausschalten zählt sie deine Ruhetage (3–5) herunter.',
    'Beschwerden & Krankheit: 10 Themen mit möglichen Ursachen, Alltag, Regeneration, Training, rezeptfreien Mitteln laut Quelle, wann zum Arzt und Warnzeichen.',
    'Tipp des Tages passend zur Jahreszeit.',
  ] },
  { title: 'Spieltag', to: '/matchday', items: [
    'Anstoß kommt aus dem Kalender. Ergänze Treffpunkt, Anfahrt, Heim/Auswärts, Platz, Wetter und Energielevel.',
    'Die App baut den Ablauf: Hauptmahlzeit, Trinken, Losfahren, Snack, Beschwerden-Check, Aktivierung, FIFA 11+ (Teil 1 und 3), Halbzeit, Auslaufen, Shake, Nachtrinken.',
    'Platz und Schuhe: welche deiner Schuhe passen.',
    'Hallenturnier: Art „Turnier“ wählen, Anzahl und Länge der Spiele eintragen. Sitzt du auf der Bank, den Haken setzen: dann kommt ein Ablauf zum Warmbleiben und für die Einwechslung.',
    'Fährst du früh los, rückt die Hauptmahlzeit nach vorn und der Snack wird zum Snack unterwegs.',
    '„Ablauf in den Kalender“ erstellt eine Kalenderdatei mit Erinnerung zu jedem Schritt.',
    'Packliste: passt sich an Platz, Wetter und Auswärtsspiel an. Unter „Eigene Dinge bearbeiten“ legst du fest, was du immer oder nur bei Hitze, Kälte, Nässe oder auswärts mitnimmst.',
  ] },
  { title: 'Kalender', to: '/calendar', items: [
    'Kalender-Symbol oben rechts. Termine aus SpielerPlus siehst du hier. Wenn ein Termin falsch erkannt wurde (z. B. Spiel statt Training), den Typ direkt ändern.',
    'Eigene Termine (z. B. Läufe, Schulsport, Klausuren) mit „Termin hinzufügen“. Bei Schulsport oder Volkslauf die Beinbelastung wählen, dann zählt der Termin in der 48-h-Regel.',
    'Winterpause oder Trainingsausfall: unten im Kalender „Vereinspause“ mit Zeitraum anlegen. Trainings darin gelten als ausgefallen, Spiele nur, wenn du „Auch Spiele“ anhakst. Einzelne Termine schaltest du mit „Fällt aus“ ab. Ein abgesagtes Spiel kannst du auf der Startseite mit „Spiel entfällt?“ streichen.',
    'GitHub schaltet die automatische Kalender-Aktualisierung in öffentlichen Repos ab, wenn 60 Tage lang nichts am Repo passiert. Solange ich an der App arbeite, passiert das nicht. Falls neue Termine einmal ausbleiben: GitHub → Repo → Actions → Workflow wieder aktivieren.',
  ] },
  { title: 'Daten und Quellen', to: '/sources', items: [
    'Alles bleibt auf deinem Gerät. Ein neues Gerät oder ein anderer Browser startet leer: dort das Backup laden und das Kalender-Passwort eingeben.',
    'Backup: Einstellungen → Backup exportieren öffnet auf dem iPhone das Teilen-Menü, dort „In Dateien sichern“ (z. B. iCloud). Das Cockpit erinnert nach 30 Tagen.',
    'Urlaubsmodus (Einstellungen): Zeitraum und mitgenommenes Equipment, dann passen Wochenplan und Empfehlung dazu. Bei Skiurlaub den Haken setzen: Skitage zählen dann als starke Beinbelastung, Zusatzeinheiten nur Oberkörper, Core und Mobility.',
    'Push-Erinnerungen (Einstellungen): einmal aktivieren, den angezeigten Text als GitHub-Secret PUSH_CONFIG speichern.',
    'Alle Studien und Quellen mit Evidenzstufe findest du unter Quellen. „Planungsregel der App“ bedeutet: eigene Festlegung ohne direkte Studie.',
    'Alle Funktionen auf einen Blick: Einstellungen → Funktionsübersicht.',
  ] },
];

export default function Guide() {
  return (
    <>
      <div className="card">
        <h2>So nutzt du ELEVENX</h2>
        <p className="small" style={{ margin: 0 }}>Deine persönliche Fußball-App: Training, Laufen, Ernährung, Mobility, Gesundheit und Spieltag, gesteuert über deinen SpielerPlus-Kalender und deinen täglichen Check-in.</p>
      </div>
      {SECTIONS.map((s) => (
        <div className="card" key={s.title}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>{s.title}</h2>
            {s.to && <Link to={s.to} className="small" style={{ textDecoration: 'underline' }}>öffnen</Link>}
          </div>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{s.items.map((x, i) => <li key={i} className="small" style={{ marginBottom: 4 }}>{x}</li>)}</ul>
        </div>
      ))}
    </>
  );
}
