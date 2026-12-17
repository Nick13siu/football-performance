# Football Performance (PWA)

Persönlicher Performance-Coach für Fußball. Stand: Schritt 4 (Grundgerüst, Datenbank, Kalender, SpielerPlus-ICS).

## Starten
```
npm install
npm run dev      # Entwicklung
npm test         # Unit-Tests (Vitest)
npm run build    # Produktions-Build in dist/
```

## Struktur
- `content/` Inhalte als JSON (Equipment, Muskelgruppen; später Übungen, Pläne, Snacks, Quellen)
- `src/db/` Dexie-Datenbank (IndexedDB), Seed, Backup
- `src/calendar/` ICS-Parser und Abgleich (SpielerPlus-Abo, Datei-Import)
- `src/engine/` Regel-Engine (Spielnähe MD±n; später Belastung, Progression)
- `src/pages/` Bildschirme, `src/ui/` gemeinsame UI-Teile
- `tests/` Tests; `tests/fixture.ics` ist synthetisch, kein echter SpielerPlus-Export
