# Messwerkzeuge

Misst Build-Größen, UI (axe, Touch-Ziele, Schriftgrößen), Tastatur, Ladezeiten, statische Kennzahlen
und die Ökonomie. Eigene Abhängigkeiten, getrennt vom Spiel. Die Browser-Skripte laufen nur unter
Windows mit installiertem Edge; `measure-build.mjs` und `compare.mjs` laufen überall.

Baselines: `docs/baseline/2026-12-14/` (eingefroren, Commit `63f0a59`) und `docs/baseline/aktuell/` (Ratsche).

## Ablauf

Einmalig: `npm ci` in `tools/audit`. Alle Befehle mit `tools/audit/` laufen von der Repo-Wurzel.

1. Vergleichsstand (einmalig je Rechner, für Sichtvergleiche): `git worktree add ../cis-baseline 63f0a59`,
   dort `npm ci` und `npm run build`.
2. Im Branch: `npm ci`, `npm run check`, `npm run build`, `npm run verify:logic`, `npm run verify:assets`,
   `npm test` (sobald vorhanden). Danach einen alten Ordner `.audit-out/` löschen.
3. Build: `node tools/audit/measure-build.mjs dist > .audit-out/build.json` (Ordner vorher anlegen).
4. Server starten, in je eigenem Terminal:
   - `npx vite --port 5311 --strictPort --host 127.0.0.1`
   - `npx vite preview --port 5312 --strictPort --host 127.0.0.1`
5. In `tools/audit` nacheinander, nie parallel:

   ```bash
   node shots.mjs
   node summary.mjs
   node keyboard.mjs
   node probes.mjs
   node probes2.mjs
   node perf.mjs
   node static-metrics.mjs ../..
   npm run --silent sim > ../../.audit-out/sim.txt
   ```

   Danach die eigenen Server beenden.
6. Vergleich: `node tools/audit/compare.mjs docs/baseline/aktuell .audit-out` (Exit 1 bei Verschlechterung;
   `--only=build` für nur einen Teil). Toleranzen: Größen +1 %, Zählwerte 0, Zeiten +10 % (Median aus 3 Läufen).
   `sim.txt` erzeugt nur einen Hinweis.
7. Sichtvergleich bei CSS- oder UI-Änderungen: `shots.mjs` gegen beide Stände laufen lassen, dann
   `node tools/audit/diff-screens.mjs <dirA> <dirB>`. Abweichung je Zustand im PR nennen, über 0,5 % begründen.
8. Ratsche: Verbessert ein PR eine Kennzahl, kommt die neue Datei nach `docs/baseline/aktuell/`.
9. Im PR-Text ein Block "Messung" mit Vorher/Nachher der berührten Kennzahlen.

## Umgebungsvariablen

| Variable | Standard | Zweck |
|---|---|---|
| `BASE` | `http://127.0.0.1:5311/` | Dev-Server |
| `PROD` | `http://127.0.0.1:5312/casino-idle-slots/` | Preview-Build |
| `AUDIT` | `<repo>/.audit-out` | Ausgabeordner |
| `REPO` | Repo dieser Skripte | gemessener Stand für `probes2.mjs` und `static-metrics.mjs` |
| `RUNS` | `3` | Läufe je Profil in `perf.mjs` |

Screenshots werden nicht committet. `metrics.json` und `keyboard-probes.json` sind Zwischenergebnisse.

## Grenzen

- Animierte Zustände (`21-slot-dreht`, Startbild auf 320 px) weichen auch ohne Codeänderung um mehr
  als 0,5 % ab (gemessen bis 7,7 %); dort zählt die Sichtprüfung.
- Einige Zustände hängen am Datum (Tagesaufgabe, Login-Serie): kleine Abweichungen an anderen Tagen
  zuerst gegen den Vergleichsstand vom selben Tag prüfen.
- Zeiten hängen stark an der Rechnerlast: auf ruhigem Rechner messen.
