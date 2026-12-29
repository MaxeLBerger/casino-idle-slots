# Casino Idle Slots: Kurzregeln für Copilot

Ausführlich und verbindlich ist [CLAUDE.md](../CLAUDE.md). Alles unter `docs/archiv/` ist veraltet und nicht maßgeblich.

- **Ökonomie-Invariante:** Kein Upgrade multipliziert Slot-Gewinne. Balancewerte liegen in `src/constants/**`; wer Gewinnpläne ändert, rechnet die Auszahlungsquote neu (`npm run verify:rtp`, geprüft in `verify:logic`).
- **Prüfen:** `npm run check`, `npm run knip`, `npm test`, `npm run build`, `npm run verify:logic`, `npm run verify:assets`, `npm run test:e2e`.
- **Assets:** Bildpfade nur über `AssetImage` oder `getAssetPath()`. Die Seite liegt unter `/casino-idle-slots/`. Keine Emojis für Spielelemente.
- **Datenbank:** `supabase-schema.sql` nie ohne ausdrückliche Erlaubnis ändern.
- **Spielstand:** Ein unlesbarer Stand wird nie automatisch überschrieben oder gelöscht.
- **Sprache:** Texte in der Oberfläche sind Deutsch.
- **Layout:** ab 320 px Breite, Touch-Ziele mindestens 44 px.
- **Veröffentlichung:** Jeder Push auf `main` veröffentlicht das Spiel.
