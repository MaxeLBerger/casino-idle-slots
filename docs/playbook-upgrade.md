# Playbook: Upgrade Casino Idle Slots

Stand: 2026-12-14, Ausgangscommit `63f0a59` (origin/main). Grundlage: sechs Audits (Code, Laufzeit und Ökonomie, Repo und Abhängigkeiten, Tests/CI/Git, Werkzeuge und Doku, UI) plus eigene Gegenprüfung im Code.

## 0. Spielregeln

- **Leitregel: nichts wird schlechter als jetzt.** Jeder PR misst gegen die Baseline (Abschnitt 2). Verschlechtert sich eine Kennzahl, wird das im PR begründet oder der PR geht nicht durch.
- **Jeder Merge auf `main` veröffentlicht das Spiel** (`deploy.yml`, GitHub Pages, `https://maximilianhaak.de/casino-idle-slots/`), auch reine Doku-PRs. Das Repo ist öffentlich.
- Ein Schritt = ein PR = ein Worker. Reihenfolge einhalten; parallel nur, wo "parallel zu" steht.
- Vor dem Umbau von Code ohne Tests: Charakterisierungstests, die das heutige Verhalten festnageln (Schritt 06).
- Keine Major-Upgrades von Abhängigkeiten, solange Schritt 05 und 06 nicht gemergt sind. Keine Historienumschreibung, kein Löschen von Daten oder Branches. Nicht mehr aktuelle Dokumente werden nach `docs/archiv/` verschoben, nicht gelöscht.
- `supabase-schema.sql` wird in keinem Schritt angefasst.
- Das Spiel ruft zur Laufzeit kein KI-Modell auf (geprüft: keine SDKs, Keys oder Modell-IDs im Code). Eine Modellmessung entfällt.
- Ein sicherheitsrelevanter Punkt wird außerhalb des Repos gemeldet.
- Projektregeln aus `CLAUDE.md` gelten weiter, insbesondere: "User Reverts" (kein AnimatedCounter, keine motion-Buttons in der TopBar, kein AnimatePresence/PageTransition), keine Emojis für Spielelemente, Ökonomie-Invariante (kein Upgrade multipliziert Slot-Gewinne), UI-Text Deutsch, Assets nur über `getAssetPath`/`AssetImage`.
- Browserläufe: Playwright mit `--workers=2`, Einzeltests mit `--workers=1`; headless-Browser mit Wegwerf-Profil und Aufräumen per Profilname (`tools/audit/lib.mjs` macht das bereits).

## 1. Befunde nach Gewicht (zusammengeführt)

Quelle: C = code.md, P = perf-ambition.md, R = repo-deps.md, T = tests-ci-git.md, W = tools-docs.md, U = ui.md.

| # | Befund | Quelle | Gewicht | Wohin |
|---|---|---|---|---|
| 1 | Push auf `main` veröffentlicht ohne Lint/verify | C Q4, T C1 | hoch | Schritt 02 |
| 2 | Kaputter oder nicht ladbarer Spielstand wird sofort mit Standardstand überschrieben (im Browser nachgestellt) | C P2, P A1, T T2 | hoch | Schritt 07 |
| 3 | Persistenz, GameProvider, Game-Loop, Spin-Ablauf ohne jeden Test | T T1/T4, C R0 | hoch | Schritt 05, 06 |
| 4 | Diamanten-Shop hebt die Auszahlungsquote über 100 % (Classic Einsatz 10: ca. 144 %, mit Glücksbringer 20 bis über 600 %) | C G1 | hoch | Entscheidung E1 |
| 5 | Gesamter Inhalt in ca. 34 min erreichbar; höhere Prestige-Stufen geben weniger Punkte je Coin; Prestige zählt Brutto-Gewinne | P B2/B3/B4 | hoch | Entscheidung E2, E3 |
| 6 | Automaten außer Classic zeigen beim Öffnen Wörter ("cherry", "bell") statt Symbole | U H1 (im Code bestätigt: `useSlotMachine.ts:34`) | hoch | Schritt 09 |
| 7 | Sackgasse bei 0 Coins ohne Personal | U H2, P B5 | hoch | Entscheidung E4 |
| 8 | Prestige-Dialog läuft bei 390/320 px seitlich aus, Bestätigen-Knopf abgeschnitten | U H3 | hoch | Schritt 18 |
| 9 | `.env.example` nach README kopiert: leere Seite (ungültige Supabase-URL) und Entwicklungsbuild (`NODE_ENV=development`, Hauptchunk 1.047 kB statt 507 kB) | R B1/B2 | hoch | Schritt 03 |
| 10 | CSS 553 kB statt ca. 180 kB (Tailwind dreifach, 60 ungenutzte Radix-Farbskalen); Favicon 639 kB (15 % von `dist`) | C T2, P D1/D2, R B5/B10, U M15 | hoch | Schritt 12 |
| 11 | 21 npm-Schwachstellen (1 kritisch, 13 hoch), fast alle ohne Versionssprung behebbar | R B4, T C3 | hoch | Schritt 04 |
| 12 | Doku, die als verbindlich verlinkt ist, widerspricht dem Code (Prestige-Multiplikator auf Spins, Upgrades als Gewinnmultiplikator); README kaputt (falsche URL, defekte Codeblöcke, NUL-Bytes) | W 1/2/3, R B7, T G5 | hoch | Schritt 14 |
| 13 | Erfolge beim Laden verwerfen den Offline-Ertrag (getestet: Dialog +9.900, Stand 50) | C G4 | mittel | Schritt 08 |
| 14 | Erfolgsmeldung von Käufen (`success` im State-Updater gesetzt) ist nicht garantiert; Ton und Prestige-Toast können ausbleiben | C G2, T T4, P "positiv geprüft" | mittel | Schritt 08 |
| 15 | Auto-Spin ist gespeichert und startet nach Reload oder Rückkehr ungefragt | C G6 (im Code bestätigt) | mittel | Schritt 09 |
| 16 | Offener Tab nach Standby zahlt ungedeckelt 100 % statt 4 h zu 50 % | C G5, P B1, T T3 | mittel | Entscheidung E5 |
| 17 | Tagesaufgabe: Seed aus Zeichensumme, eine Aufgabe kommt nie, oft gleiche Folgetage; Tageswechsel UTC; erster Spin des Tages zählt nicht | C G7, P B6, T T5 | mittel | Schritt 10 |
| 18 | "Willkommen zurück" bei jedem Reload; "Neues Spiel" lässt Offline-Dialog stehen | U H7, C G8 | mittel | Schritt 08 |
| 19 | Fokusverlust nach Spin und Navigation; Gewinn-Overlay nicht per Tastatur schließbar; fehlende Namen (axe: 108 + 43 Knoten) | U H4/H5/M4 | mittel | Schritt 19 |
| 20 | Erfolgs-Toasts überdecken die Kopfleiste, helles Fremd-Theme, schon auf dem Titelbild | U H6 | mittel | Schritt 18 |
| 21 | 57 % der Touch-Ziele unter 44 px, 26 % der Texte unter 12 px | U M3/M6 | mittel | Schritt 22, 26 |
| 22 | Kein Designsystem: 313 hartcodierte Farben gegen 217 Token-Verwendungen, 5 Screen-Kopf-Varianten, 3 Button-Welten | U M11/M10 | mittel | Schritt 21, 22 |
| 23 | Schwarze Kästen hinter Icons (Ränge, Tagesaufgabe, Gewinn-Overlay) | U M8/H5 | mittel | Schritt 20 |
| 24 | 39 % von `src/` unerreichbar (46 Dateien, 6.707 Zeilen), 25 ungenutzte Abhängigkeiten | C T1, R B8 | mittel | Schritt 13, #23 |
| 25 | Kein Export/Import, Versionsfeld ungelesen, zwei Tabs überschreiben sich | P A2, C P1/R2 | mittel | Schritt 17 |
| 26 | Level-Ups und Diamantfunde unsichtbar; großer Gewinn auf den ersten drei Automaten praktisch nie; Jackpot-Klänge nie aufgerufen; Konfetti vertauscht | P C1/C2 | mittel | Schritt 09, Entscheidung E6 |
| 27 | Supabase-Pfad nicht funktionsfähig (fehlende Spalten, kein Login-Knopf, Login-Serie, Doppelzählung) | C P3 | mittel (hoch bei Aktivierung) | #18 kommentieren |
| 28 | `strict` aus, Supabase-Client `any`, `scripts/` nicht typgeprüft, kein typgestütztes Lint | C Q1/Q2, T T6 | mittel | Schritt 15 |
| 29 | Kein Code-Splitting (Hauptchunk 507 kB, Vite-Warnung) | C T3, P D3, R B9 | niedrig | Schritt 16 |
| 30 | Google Fonts von fremdem Server (renderblockierend, Datenschutz) | P D4, R, U N8 | niedrig | Schritt 12 |
| 31 | `prefers-reduced-motion` nur teilweise; zweiter AudioContext ohne `resume()` | P E2/E3, U M7 | niedrig | Schritt 19, 09 |
| 32 | Kleinere Anzeigefehler: Diamanten-Knopf öffnet Coins-Tab, Zahlen mit Dezimalpunkt, Gewinnplan zeigt Ziel- statt geprüfter Quote, Prestige-Dialog verschweigt Personal-Reset, Level-Dialog-Text | C G3/G8, U M2/M12/M13 | niedrig | Schritt 11 |
| 33 | Werkzeug-Ballast: `tsx` per npx ungepinnt, `kill`-Skript nur Linux und falscher Port, `ws` fehlt für `cutout-buildings.mjs`, Solver mit eigener Konfig-Kopie, Dependabot täglich ungruppiert | R B11-B15, T T6, W 13 | niedrig | Schritt 02, 03 |
| 34 | MCP-Server teilweise defekt, nirgends in CI | W 4, R B12 | niedrig | Entscheidung E11 |
| 35 | Einige Repo-Einstellungen nachziehen (wird dem Inhaber direkt gemeldet); LICENSE/SECURITY.md sind Vorlagentexte | T, W 6 | niedrig | Entscheidung E13 |

Laufzeit ist kein Problem: 0 Long Tasks im Leerlauf, Spin p95 3 ms je Frame (Desktop). Ein Store-Umbau "für Performance" lohnt erst nach Messung auf einem echten Handy (#25).

## 2. Baseline

### 2.1 Gemessene Werte (Commit `63f0a59`)

**Checks**

| Kennzahl | Wert |
|---|---|
| `npm run check` | grün, 0 Fehler, 0 Warnungen (ESLint über 133 Dateien) |
| `npm run build` | grün, 1 Warnung (Chunk über 500 kB) |
| `npm run verify:logic` | 120/120 |
| `npm run verify:assets` | 139 Pfade, alle unter 400 KB (prüft nur `public/assets`) |
| `tsc --strict` / `--noUncheckedIndexedAccess` | 42 / 46 Fehler (31 der 42 sind lucide-Tiefimporte in `components/ui`) |
| typgestütztes ESLint (ohne `components/ui`) | 136 no-unsafe-assignment, 128 no-unsafe-member-access, 9 no-floating-promises, 3 no-misused-promises |
| `npm audit` / `--omit=dev` | 21 (1 kritisch, 13 hoch, 5 mittel, 2 niedrig) / 9 (7 hoch, 2 mittel) |
| knip | 46 bis 48 ungenutzte Dateien (je nach Konfiguration), 25 dependencies, 2 devDependencies, 69 Exporte |
| Zeiten (stark lastabhängig, 3x messen) | `npm ci` 39 s, `check` 56 s, `build` 16 bis 37 s, `verify:logic` 7 s |

**Build (`dist`, gzip Stufe 9, Bytes)**

| Datei | roh | gzip |
|---|---|---|
| index-*.css | 552.733 | 88.245 |
| index-*.js (Hauptchunk) | 507.406 | 154.387 |
| ui-vendor-*.js | 160.635 | 52.480 |
| phosphor-icons-*.js | 78.329 | 19.804 |
| react-vendor-*.js | 11.794 | 4.207 |
| JS gesamt | 758.164 | 230.878 |
| `favicon.png` (1024x1024) | 638.799 | |
| 119 WebP | 2.177.190 | |
| `dist` gesamt | 4.128.095 in 126 Dateien | |

**Laden und Laufzeit (Produktions-Build, 390 px, headless Edge)**

| Kennzahl | ungedrosselt | gedrosselt (CPU 4x, 1,6 Mbit/s, 150 ms) |
|---|---|---|
| Startknopf sichtbar | 490 ms | 2.361 ms |
| FCP / LCP | 500 / 612 ms | 2.264 / 2.464 ms |
| CLS | 0,001 | 0,001 |
| Long Tasks beim Laden | 0 | 2 (max. 106 ms) |
| Erstladung | 11 Requests, 1.148 kB | 11 Requests, 524 kB |
| nach Stadtkarte / mit einem Spin | 27 Req. 1.964 kB / 35 Req. 2.072 kB | gleich |
| 10 s Leerlauf Karte | 0 Long Tasks | 0 |
| Konsole | 0 Fehler, 1 Warnung (Demo-Modus) | gleich |
| React-Renders (Desktop) | Karte ca. 166/s, Automat im Leerlauf ca. 159/s; DOM 202 bzw. 132 Elemente | |
| Fremde Hosts | fonts.googleapis.com, fonts.gstatic.com | |

**UI (47 Zustände je Viewport, summiert)**

| Kennzahl | 390x844 | 1440x900 | 320x640 |
|---|---|---|---|
| axe critical / serious / moderate | 1 / 176 / 28 | 1 / 189 / 28 | 1 / 165 / 28 |
| davon color-contrast (Untergrenze) | 22 | 35 | 13 |
| Touch-Ziele unter 44 px | 286 von 501 | | |
| Textknoten unter 12 px | 386 von 1.492, kleinste 9 px | | |
| horizontaler Dokument-Überlauf | 0 Seiten | | |
| Zustände ohne h1 / ohne `main` | 17 / 6 | | |
| Farben im erreichbaren Code | 313 hartcodiert (Hex, rgb, Palettenklassen, white/black) gegen 217 Token-Klassen; 29 freie `text-[Npx]` | | |

**Ökonomie (Simulation mit den echten Modulen, nur Idle, optimale Käufe)**

| Ereignis | Zeit |
|---|---|
| erstes Prestige möglich (10.000 im Lauf) | 7,8 min |
| 50 PP (Golden Dragon) / 100 PP | 32 / 34 min |
| Prestige-Punkte je 10k Einnahmen bei 10k / 100k / 1M Lauf | 1,00 / 0,50 / 0,20 |
| Slot-RTP (verify:logic) | Classic 93,76 %, Golden Dragon 98,72 % |
| effektive Quote inkl. Diamantfund und Shop-Kurs, Classic Einsatz 10 | ca. 144 % |

### 2.2 So wird nachgemessen und verglichen

Die Messskripte liegen heute nur im Scratchpad und sind nicht dauerhaft. **Schritt 01 übernimmt sie ins Repo.** Danach gilt für jeden PR:

1. Baseline-Stand bereitstellen (einmalig je Rechner): `git worktree add ../cis-baseline 63f0a59`, dort `npm ci` und `npm run build`. Die Baseline-Werte selbst liegen versioniert in `docs/baseline/2026-12-14/` (eingefroren) und `docs/baseline/aktuell/` (Ratsche, siehe unten).
2. Im PR-Branch: `npm ci`, `npm run check`, `npm run build`, `npm run verify:logic`, `npm run verify:assets`, `npm test` (ab Schritt 05).
3. Build-Größen: `node tools/audit/measure-build.mjs dist > .audit-out/build.json`.
4. UI und Laden (lokal, Windows, Edge): Dev-Server `npx vite --port 5311 --strictPort --host 127.0.0.1` und Preview `npx vite preview --port 5312 --strictPort --host 127.0.0.1` starten, dann in `tools/audit` nacheinander (nie parallel): `node shots.mjs`, `node summary.mjs`, `node keyboard.mjs`, `node probes.mjs`, `node probes2.mjs`, `node perf.mjs`, `node static-metrics.mjs ../..`. Ausgabe nach `.audit-out/` (gitignored). Server danach beenden.
5. Vergleich: `node tools/audit/compare.mjs docs/baseline/aktuell .audit-out`. Exit 1 bei Verschlechterung. Toleranzen: Größen +1 %, Zählwerte (axe, Touch-Ziele, Schrift unter 12 px, Überlauf, Konsolenfehler) 0, Zeiten Median aus 3 Läufen +10 %.
6. Sichtvergleich bei CSS- oder UI-Änderungen: Screenshots derselben Zustände im Baseline-Worktree und im Branch erzeugen, dann `node tools/audit/diff-screens.mjs <dirA> <dirB>`. Pixelabweichung je Zustand im PR nennen; bei "ohne sichtbare Änderung" geplanten Schritten über 0,5 % je Zustand begründen.
7. Ratsche: Verbessert ein PR eine Kennzahl, schreibt er den neuen Wert nach `docs/baseline/aktuell/`. Damit kann ein späterer PR nicht unbemerkt zurückfallen.
8. Im PR-Text ein Block "Messung" mit Vorher/Nachher der berührten Kennzahlen.

Screenshots werden nicht committet (32 MB, öffentliches Repo); sie sind aus `63f0a59` jederzeit reproduzierbar.

## 3. Schritte

Format je Schritt: Inhalt, Dateien, Prüfkriterium, Abhängigkeit, Risiko, Größe (S unter 0,5 Tag, M bis 2 Tage, L mehr), Modell.

### Phase A: Sicherheitsnetz

**01 Messwerkzeuge und Baseline ins Repo**
- Scratchpad-Skripte (`ui-tools/*.mjs`) nach `tools/audit/` mit eigener `package.json` und Lockfile (playwright, @axe-core/playwright, pixelmatch, pngjs). Nicht in die Root-Abhängigkeiten. `AUDIT`-Standard auf `<repo>/.audit-out` umstellen. Dazu neu: `measure-build.mjs` (aus `audit/measure.mjs`, JSON-Ausgabe), `sim-economy.ts` (aus `audit/sim.ts`, Lauf mit tsx), `compare.mjs`, `diff-screens.mjs`, kurze `tools/audit/README.md` mit dem Ablauf aus 2.2.
- Baseline-Dateien aus dem Scratchpad `audit/` nach `docs/baseline/2026-12-14/` und `docs/baseline/aktuell/`: `summary.json`, `perf.json`, `static.json`, `probes.json`, `probes2.json`, `keyboard.json`, dazu neu erzeugt `build.json` und `sim.txt`. **Keine** Audit-Berichte (`*.md`), Logs oder `audit.json` übernehmen.
- `.gitignore`: `.audit-out/`. ESLint und knip ignorieren `tools/audit` bzw. führen es als Einstieg.
- Dateien: `tools/audit/**`, `docs/baseline/**`, `.gitignore`, `eslint.config.js`.
- Prüfkriterium: Lauf gegen `63f0a59` reproduziert die Baseline (axe-Summen und Bytes identisch, Zeiten im Toleranzband); `compare.mjs` meldet 0 Regressionen.
- Risiko niedrig. Größe S. Modell Sonnet.

**02 CI- und Deploy-Gate**
- `deploy.yml`: vor dem Upload `npm run check`, `verify:logic`, `verify:assets` (später `npm test`, Smoke). Besser: `ci.yml` per `workflow_call` wiederverwenden und `deploy` mit `needs` daran hängen.
- Rechte: `pages: write` und `id-token: write` nur im `deploy`-Job, `build` nur `contents: read`. `timeout-minutes` je Job, `concurrency` in `ci.yml`.
- `ci.yml` läuft zusätzlich bei `push` auf `main`. Build-Größen-Wächter: `measure-build.mjs` plus `compare.mjs` nur für `build.json` (läuft unter Linux).
- `tsx` als gepinnte devDependency, `verify:logic` ruft `tsx scripts/verify-logic.ts` (kein npx-Download).
- Optional im selben PR: Actions-Majors anheben und auf SHA pinnen (Closes #27), wenn die Läufe grün sind.
- Dateien: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `package.json`, `package-lock.json`.
- Prüfkriterium: Testcommit mit absichtlich rotem `verify:logic` auf einem Branch: Workflow rot, kein Deploy-Job. `verify:logic` läuft nach `npm ci` ohne Netz.
- Abhängig von 01. Risiko niedrig. Größe S. Modell Sonnet.

**03 Repo-Schnellfixes ohne Verhaltensänderung im Spiel**
- `.env.example`: `NODE_ENV` entfernen, Supabase-Werte leer bzw. auskommentiert, ungenutzte Flags streichen. `src/lib/supabase.ts`: Client nur bei gültiger `https://`-URL, sonst Demo-Modus.
- `"engines": {"node": ">=22.12"}`, `.nvmrc` (22), README-Angabe angleichen.
- Skripte `kill` und `optimize` entfernen. `ws` als devDependency (für `scripts/cutout-buildings.mjs`). `scripts/solve-rtp.mjs` liest Gewichte und Multiplikatoren aus `slot.constants.ts` (über tsx), Ausgabe unverändert.
- `.github/dependabot.yml`: wöchentlich, Gruppen (radix, eslint, tailwind, vite), Ökosystem `github-actions` dazu, `devcontainers` raus. `.gitignore`: `.env*` plus `!.env.example`.
- Dateien: `.env.example`, `src/lib/supabase.ts`, `package.json`, `package-lock.json`, `.nvmrc`, `scripts/solve-rtp.mjs`, `.github/dependabot.yml`, `.gitignore`, `README.md` (nur Node-Zeile).
- Prüfkriterium: frischer Klon, `cp .env.example .env`, `npm run dev`: Startbildschirm erscheint, Konsole ohne Fehler; `npm run build` mit und ohne diese `.env` gleiche Chunkgrößen (unter 1 % Abweichung); `npm run verify:rtp` liefert dieselbe Tabelle wie vorher.
- Abhängig von 02. Risiko niedrig. Größe S. Modell Haiku.

**04 npm-Schwachstellen ohne Versionssprung**
- `npm audit fix` ohne `--force`, Lockfile committen. Danach prüfen, ob `react-vendor` leer wird (in der Gegenprobe 0 kB); dann `manualChunks` in `vite.config.ts` anpassen, sodass die Chunk-Aufteilung erhalten bleibt.
- Dateien: `package-lock.json`, ggf. `vite.config.ts`.
- Prüfkriterium: `npm audit` 0 kritisch, 0 hoch (Gegenprobe ergab 7 mittel); Build-Vergleich ohne Regression außer bewusst dokumentierter Chunk-Verschiebung.
- Abhängig von 02, parallel zu 03. Risiko niedrig. Größe S. Modell Haiku.

**05 Testfundament**
- Vitest (nutzt Alias und Vite-Konfiguration), `jsdom`, `@testing-library/react`; `npm test` und `npm run test:watch`. `verify-logic.ts` bleibt vorerst unverändert und läuft weiter.
- Playwright-Smoke (`@playwright/test`, eine Datei `e2e/smoke.spec.ts`, `--workers=2`) gegen `vite preview` mit `NODE_ENV=production`: Start, keine 404 auf Assets (Basispfad), ein Spin, Personal einstellen, Reload und Stand noch da, Breite 320 px ohne horizontalen Überlauf.
- Beides in `ci.yml` (Playwright-Browser im CI cachen). `tsconfig` für `scripts/` und Tests, damit `verify-logic.ts` typgeprüft wird.
- Dateien: `package.json`, `package-lock.json`, `vitest.config.ts` oder `vite.config.ts`, `playwright.config.ts`, `e2e/**`, `src/test/setup.ts`, `tsconfig*.json`, `.github/workflows/ci.yml`, `CLAUDE.md` (Abschnitt Commands).
- Prüfkriterium: CI wird rot, wenn testweise ein Bild per rohem `<img src="/assets/...">` eingebaut oder die Gutschrift im Spin-Hook entfernt wird.
- Abhängig von 02. Risiko niedrig. Größe M. Modell Sonnet.

**06 Charakterisierungstests (Ist-Verhalten festnageln)**
- Persistenz: Rundlauf localStorage über alle Felder von `DEFAULT_GAME_STATE`, `mergeWithDefaults` mit Alt-Fixtures (Worker als Array, fehlende Unterfelder), defektes JSON, unbekannte Version, Debounce 1 s mit Max-Wait 5 s, Flush bei `pagehide`. Supabase-Mapping (`saveToSupabase`/`loadFromSupabase`) als Rundlauf mit gemocktem Client: ein neues `GameState`-Feld ohne Mapping macht den Test rot.
- GameProvider (jsdom): `hireWorker`, `upgradeWorker`, `buyUpgrade`, `handlePrestige`, `claimDailyReward` ändern den State wie erwartet; Sitzungsstart mit Offline-Ertrag; Erfolgs-Auswertung.
- `useGameLoop` mit Fake-Timern: Bruchteil-Übertrag, Offline-Formel, Zeitsprung.
- `useSlotMachine` mit injiziertem Zufall (`vi.spyOn(Math, 'random')`): Einsatzabzug, Gutschrift nach Landung, Jackpot-Zweig, Auto-Spin-Batch.
- Tests, die einen bekannten Fehler festhalten (z. B. Zeitsprung zahlt 100 %, Erfolge verwerfen Offline-Ertrag, Auto-Spin startet nach Remount), tragen den Kommentar `// IST: wird in Schritt NN geändert` und werden im Fix-PR umgedreht.
- Dateien: `src/**/*.test.ts(x)`, `src/test/fixtures/**`. Kein Produktcode, außer Zufall im Diamantfund injizierbar machen (ohne Verhaltensänderung).
- Prüfkriterium: alle Tests grün auf dem heutigen Code; Abdeckung der Dateien `persistence.ts`, `GameContext.tsx`, `useGameLoop.ts`, `useSlotMachine.ts` je mindestens 70 % Zeilen.
- Abhängig von 05. Risiko niedrig. Größe M. Modell Sonnet.

### Phase B: Fehler beheben, die keine Entscheidung brauchen

**07 Spielstand-Sicherheit**
- "Kein Stand" und "Laden fehlgeschlagen" unterscheiden (localStorage und Supabase). Bei Fehler: Rohtext unter `casino-idle-slots:v1:corrupt` sichern, nicht speichern, Spieler per Hinweis informieren. Zusätzlich rotierende Sicherung des letzten gültigen Stands. Beim Laden Zahlen auf endlich und nicht negativ prüfen.
- Schreibfehler (Quota) als Toast melden statt nur `console.error`. Speicherwünsche während eines laufenden Requests nachholen statt verwerfen (`isSavingRef`).
- Dateien: `src/lib/persistence.ts`, `src/contexts/GameContext.tsx` (Hinweis), Tests.
- Prüfkriterium: Test mit defektem JSON: Rohwert bleibt als Backup erhalten, kein Überschreiben; gemockter 500er löst keinen Upsert aus; Charakterisierungstests weiter grün.
- Abhängig von 06. Risiko mittel (Speicherpfad). Größe S. Modell Opus.

**08 GameProvider-Fehler**
- Erfolgs-Auswertung als funktionaler Updater (`prev => evaluateAchievements(prev).state`), Toasts aus dem Ergebnis (Befund 13).
- Kauf-Erfolg vorab aus dem aktuellen State (Ref) mit den reinen Funktionen berechnen, dann setzen (Befund 14). Achtung `PrestigeDialog.tsx:73-75` ruft zusätzlich `onOpenChange(false)`; danach darf nur einmal zurücknavigiert werden.
- "Neues Spiel" leert `offlineEarnings`. "Willkommen zurück" erst ab 5 min Abwesenheit, darunter still gutschreiben.
- Dateien: `src/contexts/GameContext.tsx`, `src/features/prestige/PrestigeDialog.tsx`, Tests.
- Prüfkriterium: umgedrehte IST-Tests grün (Offline 9.900 plus Erfolgsprämie; zweimal `buyUpgrade` liefert zweimal `true`); Reload nach 10 s ohne Dialog, nach 1 h mit.
- Abhängig von 06, parallel zu 07. Risiko niedrig. Größe S. Modell Sonnet.

**09 Automat-Fehler und Rückmeldung**
- Walzen beim Automatenwechsel: vorheriges Symbol nur übernehmen, wenn `config.symbols` es enthält (`useSlotMachine.ts:34`).
- Auto-Spin nicht mehr persistieren (lokaler UI-State) oder beim Unmount zurücksetzen; Schleife wartet auf das Ende eines laufenden Spins statt Runden leer zu verbrauchen. Effekt-Abhängigkeiten nicht um `coins` erweitern (CLAUDE.md).
- Rückmeldung: Toast und Klang bei Level-Up und Diamantfund (`grantXp` liefert `levelsGained`/`diamondsGained`); `playJackpotSound`/`playMegaWinSound` an die Stufen anschließen; Konfetti-Mengen von mega und jackpot tauschen. Ein gemeinsamer AudioContext mit `resume()` bei erster Nutzeraktion (heute zwei, `achievements.ts:295`).
- Dateien: `src/hooks/useSlotMachine.ts`, `src/features/slot-machine/**`, `src/lib/sounds.ts`, `src/lib/achievements.ts`, `src/types/game.types.ts` (falls Flag wandert), `src/lib/persistence.ts` nur falls Feld entfällt, Tests.
- Prüfkriterium: auf allen 6 Automaten 0 Text-`span` in `.reel-window` vor dem ersten Spin (Probe in `tools/audit/probes.mjs`); Verlassen und Zurückkehren startet keinen Spin; `new AudioContext` genau einmal im Code; jeder Level-Up erzeugt eine Meldung.
- Abhängig von 06. Risiko niedrig. Größe M. Modell Sonnet.

**10 Tagesaufgabe**
- Echter Hash bzw. Tagesnummer mit Mischung, lokales Datum statt UTC, Rollover vor dem Zählen des Spins, Rollover auch im laufenden Tab nach Mitternacht.
- Login-Serie beim Umstieg auf Lokalzeit nicht reißen lassen: "gestern" einmalig nach UTC oder lokal akzeptieren.
- Tests mit fester Systemzeit (`vi.setSystemTime`), auch für die bisher zeitabhängigen Checks in `verify-logic.ts`.
- Dateien: `src/lib/achievements.ts`, `src/lib/progression.ts`, `src/hooks/useSlotMachine.ts`, `scripts/verify-logic.ts`, Tests.
- Prüfkriterium: über 2027 jede Aufgabe an mindestens 10 % der Tage, alle Typen innerhalb von 14 Tagen, höchstens 2 gleiche Folgetage; erster Spin eines Tages zählt; Serie bleibt beim Umstieg erhalten.
- Abhängig von 06. Risiko niedrig. Größe S. Modell Sonnet.

**11 Texte und Anzeigen**
- Prestige-Dialog nennt "Personal: alle entlassen". Diamanten-Knopf öffnet Diamanten-Tab (`params.shopTab` lesen). Eine Zahlenformatierung (`WorkersPanel.tsx:10` auf `lib/utils.ts`, kein Dezimalpunkt sichtbar). Gewinnplan zeigt geprüfte Quote (93,76 statt 94,0). Level-Dialog ohne festen Titel "High Roller" und mit den echten Belohnungen. Versionsanzeige aus `package.json`. Englische Gebäudebeschreibungen auf Deutsch. Entwicklertext "Verbinde Supabase ..." durch neutralen Spielertext ersetzen.
- Nicht hier: Echtgeld-Pakete (E10), Musik-Schalter (#24), Bestenliste (#18/#23).
- Dateien: `src/features/prestige/PrestigeDialog.tsx`, `src/components/layout/TopBar.tsx`, `src/features/shop/MainShopScreen.tsx`, `src/features/workers/WorkersPanel.tsx`, `src/features/slot-machine/Paytable.tsx`, `src/features/settings/SettingsScreen.tsx`, `src/constants/map.constants.ts`, `src/features/social/SocialHubScreen.tsx`.
- Prüfkriterium: Sichtprüfung je Punkt mit Screenshot; `git grep -n "Verbinde Supabase"` leer; keine Dezimalpunkte in sichtbarem Text der Zustände aus `shots.mjs`.
- Abhängig von 05. Risiko niedrig. Größe S. Modell Haiku.

### Phase C: Auslieferung und Aufräumen

**12 Liefergewicht und Schriften**
- Favicon auf 256 px plus `apple-touch-icon` 180 px; `verify:assets` prüft ganz `public/` (Grenze 60 KB für Icons).
- Ein CSS-Einstieg: `main.tsx` importiert nur `main.css`; `tailwindcss` und `tw-animate-css` je einmal; doppelten `<link>` in `index.html:13` prüfen. Radix-Farbimporte bis auf slate, blue, violet streichen (diese drei werden in `theme.css:180` ff. auf Tokens gemappt).
- Orbitron und Inter selbst hosten (woff2 in `public/fonts/` oder `@fontsource/*`), nur genutzte Schnitte, `font-display: swap`.
- Dateien: `public/favicon*.png`, `index.html`, `src/main.tsx`, `src/main.css`, `src/index.css`, `src/styles/theme.css`, `scripts/verify-assets.mjs`, `package.json`.
- Prüfkriterium: CSS höchstens 190 kB roh und 30 kB gzip (heute 553/88); Favicon unter 60 KB; Erstladung unter 450 kB; keine Anfrage an fonts.googleapis.com; `diff-screens.mjs` gegen Baseline je Zustand unter 0,5 % (Kaskadenreihenfolge ändert sich, deshalb Pflicht).
- Abhängig von 01, 05. Risiko mittel. Größe S. Modell Sonnet.

**13 Toter Code und ungenutzte Abhängigkeiten (außerhalb #23)**
- Löschen: die ca. 30 unbenutzten `src/components/ui/*`, nicht geroutete `features/prestige/PrestigeScreen.tsx`, `features/upgrades/UpgradesScreen.tsx`, `features/workers/WorkersHQScreen.tsx`, `constants/map.constants.new.ts`, `constants/index.ts`, `hooks/use-mobile.ts`, tote Exporte und Felder ohne Wirkung im Code (nicht im Spielstand-Format). Die zwei unreferenzierten Assets (`ranks/rank_diamond_1.webp`, `ui_items/ui_worker_banker.webp`) nach Prüfung auf dynamische Pfade.
- Abhängigkeiten ohne Import entfernen (u. a. recharts, react-hook-form, date-fns, next-themes, 13 Radix-Pakete, `@vitejs/plugin-react`, `terser`, `@tailwindcss/postcss`); Build-Pakete nach `devDependencies`. `tailwind.config.js`, `theme.json`, `runtime.config.json` nur entfernen, wenn Build und Sichtvergleich identisch.
- Nicht anfassen: alles, was #23 behandelt (`src/components/*`, `components/Map/`, `*.new.tsx`), Bestenliste, `spinHistory`.
- `knip.json` mit Einstiegen (`scripts/*`, `tools/audit/*`, Tests) und `npx knip` in CI.
- Dateien: `src/components/ui/**`, die genannten Dateien, `package.json`, `package-lock.json`, `knip.json`, `.github/workflows/ci.yml`.
- Prüfkriterium: knip 0 Dateien und 0 Abhängigkeiten außerhalb der #23-Liste; Build-Größen nicht größer; Sichtvergleich unverändert.
- Abhängig von 06, 12. Risiko niedrig. Größe M. Modell Sonnet.

**14 Doku berichtigen und archivieren**
- README neu (Deutsch, UTF-8 ohne NUL-Bytes, Live-URL `/casino-idle-slots/`, Befehle, Hinweis "Spielstand nur lokal im Browser" solange #18 offen, Verweis auf CLAUDE.md und DEPLOYMENT.md).
- `.github/copilot-instructions.md` auf eine Kurzfassung mit den harten Regeln (Invariante, Verify-Befehle, Asset-Pfade, Schema, Deutsch, Push veröffentlicht), Verweis auf CLAUDE.md.
- Nach `docs/archiv/` verschieben, mit Kopfzeile "veraltet, nicht maßgeblich": `PRD.md`, `PRESTIGE_SYSTEM.md`, `ARCHITECTURE.md`, `.github/instructions/memory.instructions.md`, beide `.github/agents/*`, `SPARK_MIGRATION.md`, `BACKEND_RECOMMENDATION.md`, `CODE_REVIEW.md`, `PRESTIGE_ENHANCEMENTS_SUMMARY.md`, `GITHUB_SYNC.md`, `REDESIGN_TODO.md`, `Umbau_todo.md`, `TECHNICAL_ASSET_GUIDE.md`, `ASSET_REQUIREMENTS_*.md`, `CHATGPT_CONTEXT_PROMPT.md`, `GENERATED_PROMPTS_FULL.md`, `asset_prompting/` (außer `art_config.json`), leeres `SUPABASE_SETUP.md`. Die Notizdateien, `SECURITY.md` und `LICENSE` nicht anfassen (E12, E13).
- CLAUDE.md berichtigen (Closes #28): Deploy über `deploy.yml`, Basis `/casino-idle-slots/`, 120 Assertions, `*.new.*` sind eingecheckt, Verweise auf archivierte Dateien raus, PNG-zu-WebP-Schritt beim Cutout-Skript. Bildvorlage `art_config.json`: echte Transparenz statt schwarzer Hintergrund.
- Dateien: `README.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `docs/archiv/**`, die genannten Dateien.
- Prüfkriterium: `git grep -nE "CasinoIdleSlots/|spin winnings|win multipliers|100 spins|3% jackpot" -- "*.md" ":!docs/archiv"` leer; keine toten Links; README rendert Codeblöcke auf GitHub; höchstens 5 Markdown-Dateien in der Wurzel.
- Abhängig von 05 (Befehle in CLAUDE.md). Parallel zu Phase B möglich. Risiko niedrig. Größe M. Modell Sonnet.

**15 TypeScript strict und typgestütztes Lint**
- `strict: true` (ca. 11 echte Fehler nach Schritt 13), danach `noUncheckedIndexedAccess` (46). `supabase: SupabaseClient | null` statt `null as any`; Persistenz konkret auf `GameState` statt `Record<string, any>`.
- ESLint `recommendedTypeChecked` mit `no-floating-promises` und `no-misused-promises` als Fehler; `no-unused-vars` als Fehler.
- Dateien: `tsconfig*.json`, `eslint.config.js`, betroffene `src/**`.
- Prüfkriterium: `npm run check` grün mit beiden Flags; alle Tests und Smoke grün; Build-Größen unverändert.
- Abhängig von 13. Risiko niedrig. Größe M. Modell Sonnet.

**16 Code-Splitting**
- `React.lazy` für Nebenscreens (Shop, Community, Statistik, Einstellungen, Erfolge, Avatar, StoryIntro) mit schlichtem Fallback, ohne Seitenübergänge (User Reverts). Supabase nur bei Backend-Modus dynamisch importieren. `LazyMotion` mit `m` prüfen.
- Dateien: `src/components/layout/ScreenRouter.tsx`, `src/lib/supabase.ts`, `src/lib/persistence.ts`, `vite.config.ts`.
- Prüfkriterium: keine 500-kB-Warnung; Start-JS unter 180 kB gzip (heute 231); Smoke unter Basispfad grün; Startknopf-Zeit nicht schlechter.
- Abhängig von 15. Risiko niedrig. Größe S. Modell Sonnet.

### Phase D: Spielstand v2

**17 Versioniertes Speicherformat, Export/Import, Tab-Schutz**
- Mapping `GameState` zu Speicherform als reine Funktionen (ein `StorageAdapter`), `version` wird gelesen, Migrationskette ab v1, Validierung beim Laden (zod oder handgeschrieben). Export/Import (Datei und Textcode) in den Einstellungen. `navigator.storage.persist()`.
- Zwei Tabs: Web Locks (Fallback BroadcastChannel); nur der führende Tab speichert, der andere zeigt "Spiel läuft in einem anderen Tab". Lock-Freigabe bei Absturz testen.
- Speicherformat v1 bleibt lesbar; Fixtures aus Schritt 06 sind Pflicht.
- Dateien: `src/lib/persistence.ts` (aufgeteilt in `src/lib/storage/**`), `src/features/settings/SettingsScreen.tsx`, `src/types/game.types.ts`, Tests, `CLAUDE.md` (Abschnitt Persistenz).
- Prüfkriterium: Export, Zurücksetzen, Import ergibt identischen Zustand; alle v1-Fixtures laden; Kauf in Tab A bleibt nach Reload erhalten, während Tab B offen ist (Playwright, `--workers=1`).
- Abhängig von 07, 15. Risiko mittel. Größe M. Modell Opus.

### Phase E: UI

Reihenfolge: erst echte Fehler und Barrierefreiheit (18 bis 20, unabhängig von Mockups), dann Designsystem (21, 22), dann die drei Hauptseiten nach Mockup-Wahl (23 bis 25), dann die übrigen Seiten (26). Jede UI-PR: Screenshots 390/320/1440 vorher und nachher, `compare.mjs` ohne Regression.

**18 Layoutfehler**
- Prestige-Dialog: Knöpfe unter `sm` untereinander, `min-w-0`. Einstellungen: Screen-Kopf wie Erfolge/Statistik. Toaster dunkel im Spiel-Theme, unter der Kopfleiste oder unten, mehrere Erfolge zu einer Meldung bündeln, erst nach dem Titelbild. Abgeschnittene Badges "Bestes Angebot"/"Beliebt".
- Dateien: `src/features/prestige/PrestigeDialog.tsx`, `src/features/settings/SettingsScreen.tsx`, `src/main.tsx`, `src/contexts/GameContext.tsx` (Bündelung), `src/features/shop/MainShopScreen.tsx`.
- Prüfkriterium: `dialog.scrollWidth <= clientWidth` bei 320 px; kein Toast überlappt die Kopfleiste; höchstens 1 Toast gleichzeitig; keine Überschneidung im Einstellungskopf bei 320 px.
- Abhängig von 08 (Toasts kommen dann aus einem Ergebnis). Risiko niedrig. Größe S. Modell Sonnet.

**19 Tastatur, Screenreader, Bewegung**
- Drehknopf `aria-disabled` statt `disabled`; nach Screenwechsel Überschrift oder Zurück-Knopf fokussieren. Gewinn-Overlay als Dialog mit Escape/Enter, Fokus und Live-Ansage. Zugängliche Namen für Währungsknöpfe (mit Wert), Fortschrittsbalken, Slider, Kategorie-Auswahl. Einheitlicher `focus-visible`-Ring 2 bis 3 px. h1 je Screen, `main` auf Titelbild und Intro, `document.title` je Screen.
- `<MotionConfig reducedMotion="user">`, CSS-Regel für `animate-*` bei reduzierter Bewegung, Intro ohne Tippeffekt, Konfetti aus.
- `AssetImage`-Fallback setzen; Tipp auf gesperrtes Gebäude erklärt die Bedingung.
- Dateien: `src/features/slot-machine/**`, `src/components/layout/**`, `src/components/ui/button.tsx`, `src/index.css`, `src/App.tsx`, `src/features/map/CasinoCityMapScreen.tsx`, `src/features/onboarding/**`, `src/components/ui/asset-image.tsx`.
- Prüfkriterium: axe critical 0, serious ohne color-contrast 0 auf allen 47 Zuständen; Fokus nach Spin auf dem Drehknopf, nach Navigation nie `body` (`keyboard.mjs`); mit reduce 0 Endlos-Animationen (`probes.mjs`).
- Abhängig von 18. Risiko niedrig. Größe M. Modell Sonnet.

**20 Icons freistellen**
- Prestige-Ränge, Tagesaufgaben-Icon, Münze im Gewinn-Overlay und weitere `icon-blend`-Fälle mit sichtbarem Kasten als echte Alpha-WebP (Vorgehen wie `scripts/cutout-buildings.mjs`, Quellen nach `assets-source/`). `icon-blend` dort entfernen.
- Dateien: `public/assets/ranks/**`, `public/assets/**` (betroffene Icons), `assets-source/**`, Konstanten in `src/constants/economy.constants.ts`, `ui.constants.ts`, `scripts/`.
- Prüfkriterium: in den Zuständen 24, 40, 41, 71 kein dunkles Rechteck (Sichtprüfung plus Alphakanal-Check im Skript); `verify:assets` grün, alle Icons unter 400 KB.
- Parallel zu 19. Risiko niedrig. Größe M. Modell Sonnet.

**21 Designsystem 1: Tokens und Schriftskala (ohne sichtbare Änderung)**
- Semantische Tokens in `theme.css`/`index.css`: Fläche, Fläche erhöht, Rand, Text, Text gedämpft, Gold, Coins, Prestige, Diamant, Erfolg, Gefahr, Fokus. Werte exakt aus dem heutigen Erscheinungsbild. Hartcodierte Farben in erreichbarem Code auf Tokens umstellen (Spitzenreiter `CasinoCityMapScreen.tsx`, `WorkersPanel.tsx`, `StoryIntro.tsx`). Zweites helles `:root`-Schema aus `theme.css` entfernen. Schriftskala als Tokens (Untergrenze 12 px wird erst in 23 bis 26 angewendet).
- Dateien: `src/styles/theme.css`, `src/index.css`, `src/main.css`, erreichbare `src/features/**`, `src/components/layout/**`.
- Prüfkriterium: hartcodierte Farbverwendungen unter 40 (heute 313, `static-metrics.mjs`); `diff-screens.mjs` je Zustand unter 0,5 %.
- Abhängig von 12, 13. Risiko niedrig. Größe M. Modell Sonnet.

**22 Designsystem 2: Spiel-Komponenten**
- Zusammenführen auf die heute dominante Variante, keine neue Gestaltungsrichtung: `ScreenShell` mit einem Screen-Kopf (Zurück, Titel, optional Aktion), `GameButton` (primär Gold, sekundär Violett, Ghost), `GameCard` statt `card.tsx`-Basisstil (behebt erzwungene Spalten und Leerraum), `Chip`, `CurrencyPill`, `GameDialog` (ersetzt `confirm`/`alert`). Mindestmaß 44 px zentral in diesen Komponenten und in `tabs.tsx`, `dialog.tsx`.
- Neue Komponenten in `src/components/game/`, eine Übersichtsseite nur im Dev-Build (nicht geroutet in Produktion) oder Storybook-frei als `docs/design-system.md` mit Screenshots.
- Dateien: `src/components/game/**`, `src/components/ui/{button,tabs,dialog,card}.tsx`, Aufrufer in `src/features/**`.
- Prüfkriterium: Touch-Ziele unter 44 px auf 390 px: 0 (heute 286); Guthaben im Shop und Login-Serie einzeilig; nur noch eine Screen-Kopf-Implementierung (`git grep`); axe nicht schlechter.
- Abhängig von 21. Risiko mittel (viele Aufrufer). Größe L. Modell Opus.

**23 Automat neu (nach Mockup-Wahl, `docs/mockups/automat-{a,b,c}.png`)**
- Umsetzung der gewählten Variante mit den Komponenten aus 22: Walzen, Einsatz, Drehen, Gewinnfeier, Leerstand bei 0 Coins (Verhalten aus E4), Desktop-Fläche nutzen (heute breite leere Seiten, freie Gewinnlinien-Stummel).
- Dateien: `src/features/slot-machine/**`, ggf. `src/index.css` (Walzen-Animationen, `REEL_LAND_MS` passend halten).
- Prüfkriterium: Screenshots 390/320/1440 entsprechen der Variante; Schrift unter 12 px im Automaten 0; Spin p95 unter 16 ms je Frame (Desktop) und keine neuen Long Tasks; Smoke grün.
- Abhängig von 22 und E16. Risiko mittel. Größe M. Modell Opus.

**24 Stadtkarte mit HUD neu (nach Mockup-Wahl, `docs/mockups/karte-{a,b,c}.png`)**
- Kopfleiste ohne abgeschnittene Währungen bei 320 px mit Maximalwerten (zweizeilig oder kompakt, Navigation ggf. nach unten); Ziel-Karte und Einkommens-Pill verdecken kein Gebäude; Schilder mindestens 12 px; Platz für Toasts; Desktop-Komposition statt 470-px-Säule. Isometrie, Tiefenbänder und Overlay-Schicht aus CLAUDE.md bleiben.
- Dateien: `src/features/map/**`, `src/components/layout/TopBar.tsx`, `src/components/layout/MainLayout.tsx`, `src/constants/map.constants.ts`.
- Prüfkriterium: `overlaps` leer in allen Karten-Zuständen; TopBar `scrollWidth == clientWidth` bei 320 px; React-Renders auf der Karte nicht über Baseline (ca. 166/s); kein CSS-`transform` auf `motion.*`-Elementen mit x/y/scale.
- Abhängig von 22 und E16. Risiko mittel. Größe L. Modell Opus.

**25 VIP Lounge als eigener Screen (nach Mockup-Wahl, `docs/mockups/prestige-{a,b,c}.png`)**
- Der Screen `PRESTIGE_LOUNGE` rendert heute einen Dialog-Wrapper (`ScreenRouter.tsx`). Neu: eigener Screen unter `src/features/prestige/` mit zwei Zuständen (Weg dorthin / bereit), Bestätigung als `GameDialog`, freigestellte Rang-Icons aus 20. Logik bleibt bei `handlePrestige`/`applyPrestige` (eine Implementierung).
- Dateien: `src/features/prestige/**`, `src/components/layout/ScreenRouter.tsx`.
- Prüfkriterium: gesperrt ohne Nullwerte ("+0", "1.00x nach 1.00x") und ohne Scroll bei 390x844; bereit: Bestätigen sichtbar bei 320 px; Prestige-Charakterisierungstests grün.
- Abhängig von 20, 22 und E16. Risiko niedrig. Größe M. Modell Sonnet.

**26 Übrige Seiten auf das Designsystem (zwei PRs)**
- 26a: Personal, Upgrades, Shop. 26b: Erfolge, Statistik, Einstellungen, Community, Start, Intro. Je Seite `ScreenShell`, Komponenten aus 22, Schrift mindestens 12 px, Kontrast mindestens 4,5:1 (gesperrtes Personal ohne doppelte Abdunklung, Weiß auf Cyan ersetzen), Desktop einheitlich zentriert. Weicht eine Seite vom Muster ab, vorher zwei kurze Richtungen vorlegen.
- Dateien: `src/features/{workers,upgrades,shop}/**` bzw. `src/features/{achievements,settings,social,start,onboarding,challenges}/**`, `src/components/layout/ScreenRouter.tsx` (Wrapper nach `features/` verschieben).
- Prüfkriterium: nach 26b Textknoten unter 12 px 0, axe color-contrast 0 (wo axe misst), Touch-Ziele unter 44 px 0; keine Regression in `compare.mjs`.
- Abhängig von 22, nach 23 bis 25 (Stil der Wahl übernehmen). Risiko niedrig. Größe je M. Modell Sonnet.

### Abschluss

**27 Volle Prüfung und Protokoll**
- `npm run check`, `npm run build`, `verify:logic`, `verify:assets`, Tests, Smoke und `compare.mjs` gegen die Baseline auf dem gemergten Stand. Danach `docs/ai-upgrade.md`: Datum, Modell, Umfang, Verweis auf dieses Playbook, offene Punkte.
- Offene Entscheidungen und die Punkte aus Abschnitt 5 werden als Issues abgelegt.
- Dateien: `docs/ai-upgrade.md`. Risiko niedrig. Größe S. Modell Sonnet.

Kein Worker merged. Schritte, die aufeinander aufbauen, werden als gestapelte Branches geöffnet (Basis ist der Branch des Vorgängers), bis der Inhaber den Vorgänger gemergt hat.

## 4. Entscheidungen

Jede Entscheidung, die nicht sofort fällt, wird als Issue mit dem genannten Titel abgelegt.

| ID | Frage | Optionen | Empfehlung | Issue-Titel |
|---|---|---|---|---|
| E1 | Diamanten verletzen die Ökonomie-Invariante (Befund 4) | a) Coins-Pakete am aktuellen CPS ausrichten; b) Fundchance an den Einsatz koppeln; c) Kurs senken und Fundchance deckeln | b plus Prüfung `RTP + Fundchance x Coins je Diamant / Mindesteinsatz < 100 %` für alle Automaten, Einsätze, Stufen als Assertion in `verify-logic.ts` | Diamantfund und Shop-Kurs an die Auszahlungsquote binden |
| E2 | Spieltempo (Befund 5) | a) so lassen; b) Zielkurve: erstes Prestige 20 bis 30 min, Golden Dragon nach mehreren Tagen, Punkte ~ Wurzel der Lauf-Einnahmen; c) nur Prestige-Schwelle je Stufe anheben | b, mit `sim-economy.ts` als CI-Assertion ("Zeit bis 5 / 50 PP"); Bestandsspielstände behalten ihre Punkte | Prestige-Kurve auf eine Zieldauer auslegen |
| E3 | Prestige zählt Brutto; Trostpreis unter Einsatz klingt wie Gewinn | a) Netto `max(0, win - bet)` zählen und Rückzahlung unter Einsatz neutral zeigen; b) Slot-Einnahmen gedämpft werten; c) so lassen | a | Prestige-Fortschritt aus Netto-Gewinnen berechnen |
| E4 | Ausweg bei 0 Coins | a) Notgroschen (z. B. 100 Coins, höchstens alle 10 min, nur ohne Personal und unter Mindesteinsatz); b) Gratis-Spin mit Wartezeit; c) kleines Grundeinkommen | a, plus Knopf zum Personal | Ausweg bei leerem Guthaben anbieten |
| E5 | Offener Tab nach Standby (Befund 16) | a) Lücken über 60 s wie Offline-Zeit (Deckel und Satz der Nachtschicht), Willkommen-Dialog; b) voll zählen, aber deckeln; c) so lassen | a | Lange Tick-Lücken wie Offline-Zeit abrechnen |
| E6 | Schwelle "Großer Gewinn" | a) je Automat relativ zum Paytable (höchster Dreier = groß); b) fest 20x lassen | a | Gewinnstufen je Automat aus dem Gewinnplan ableiten |
| E7 | Supabase im Live-Build (#18) | a) Pfad, Auth und Bestenliste entfernen (ca. 600 Zeilen, 1 große Abhängigkeit); b) fertigstellen (Schema-Migration nur mit Freigabe, Login-UI, Mängel aus Befund 27) | a, solange kein Cloud-Wunsch besteht | #18 (vorhanden) |
| E8 | Unbenutzte Komponenten, Bestenliste, Spin-Verlauf (#23) | löschen oder anbinden; `spinHistory` (bis 200 Einträge, ca. 40 KB im Stand) kürzen oder anzeigen | löschen; `spinHistory` auf 20 kürzen, falls nicht angezeigt | #23 (vorhanden) |
| E9 | Schalter "Musik" ohne Wirkung (#24) | ausblenden bis Musik existiert; Musik bauen | ausblenden | #24 (vorhanden) |
| E10 | Echtgeld-Pakete in USD führen zu `alert()` | a) entfernen; b) als "bald" markieren; c) echtes Bezahlsystem | a (kein Zahlungsweg, rechtlich heikel) | Echtgeld-Angebote aus dem Shop entfernen |
| E11 | MCP-Server `packages/casino-mcp-server` (teils defekt) | a) samt `.vscode/mcp.json`, `scripts/query-mcp.mjs`, `mcp:*`, `workspaces` entfernen; b) reparieren und in CI bauen | a | MCP-Server entfernen oder reparieren |
| E12 | Zwei Notizdateien in der Wurzel (wird dem Inhaber direkt vorgelegt) | behalten oder aus dem Baum nehmen | direkt klären | (keins) |
| E13 | LICENSE ("Copyright GitHub, Inc.") und SECURITY.md (GitHub-Richtlinie) | Rechteinhaber eintragen; MIT nur für Code, Grafiken separat; SECURITY.md mit "Private vulnerability reporting" | so | Lizenz und Sicherheitsrichtlinie auf den Inhaber umstellen |
| E14 | PWA | a) `vite-plugin-pwa` mit Manifest, Precache, Update-Hinweis (Scope `/casino-idle-slots/`); b) nicht | a, nach Schritt 12 und 16 | Spiel als PWA installierbar und offline startbar machen |
| E15 | Formatter | Prettier mit einmaligem Formatierungs-Commit; kein Formatter | Prettier, aber erst wenn keine offenen Branches mehr existieren (Merge-Konflikte) | Prettier einführen und einmalig formatieren |
| E16 | Mockup-Wahl je Seite | A, B oder C je Seite | Automat A (dazu die Karte bei 0 Coins aus B und das Jackpot-Blatt aus C), Karte A (dazu das Popover aus B), Prestige B. Bilder: `docs/mockups/*-vergleich.png`. **Entschieden 2026-12-17: überall A** (Automat A, Karte A, Prestige A mit "Gedrückt halten", das auch per Tastatur geht), ohne Elemente aus B oder C; der Ausweg bei 0 Coins bleibt bei E4 (#33, offen) | (keins, direkte Antwort) |

## 5. Als Issue (nicht als Schritt)

Vor dem Anlegen `gh issue list --state open --search "<Stichwort>"`. Offen sind #18, #23, #24, #25, #27, #28.

**I1 Spielzustand in einen externen Store mit synchronen Aktionen überführen**
- Kontext: Audit 2026-12-14; GameContext übergibt bei jedem Render ein neues Objekt, alle Verbraucher rendern mit (ca. 160 Renders/s), Nebenwirkungen in State-Updatern.
- Ist: messbar, aber 0 Long Tasks auf dem Desktop. Soll: erst nach Handy-Messung (#25) entscheiden; dann reiner Reducer, `useSyncExternalStore` oder zustand, Persistenz, Erfolge, Töne als Abonnenten, Speicherformat unverändert.
- Akzeptanz: Messung auf Mittelklasse-Handy liegt vor; Charakterisierungstests grün; Renders je Sekunde halbiert. Warum nicht jetzt: hohes Risiko bei geringem Nutzen.

**I2 Einsatz und Gewinn beim Schließen während eines Spins nicht verlieren**
- Kontext: `useSlotMachine.ts:125, 131-152`. Ist: Einsatz sofort abgebucht, Ergebnis erst nach Animation ausgewertet. Soll: Ergebnis vorab ermitteln und als "offener Spin" speichern oder beim Laden nachbuchen; Regel "Gutschrift nach Landung" (CLAUDE.md) bleibt sichtbar erhalten.
- Akzeptanz: Test schließt den Tab mitten im Spin, nach Reload ist Einsatz oder Gewinn verbucht.

**I3 Endgame nach dem letzten Haus ergänzen**
- Kontext: Zielkette in `src/lib/goals.ts` endet bei "Alle Häuser gehören dir". Ist: nach ca. 34 min nichts mehr zu tun. Soll: Prestige-Perks und neue Ziele. Akzeptanz: Ziele über das letzte Haus hinaus, in `sim-economy.ts` abgedeckt. Abhängig von E2.

**I4 Major-Upgrades von Vite, ESLint, TypeScript und framer-motion einzeln prüfen**
- Kontext: `npm outdated` nennt 13 Majors (u. a. vite 8, eslint 10, typescript 7, framer-motion 15, @vitejs/plugin-react 6). Soll: je Paket ein PR nach Schritt 06, mit Baseline-Vergleich. Akzeptanz: Tests, Smoke, `compare.mjs` grün je Upgrade.

**I5** entfällt: Repo-Einstellungen werden dem Inhaber direkt gemeldet.

**I6 Gemergte und überholte Branches nach Freigabe aufräumen**
- Ist: 5 gemergte Remote-Branches, 3 überholte Dependabot-Branches, lokales `main` auf Stand 2025-11-29. Soll: Liste prüfen, Freigabe einholen, dann löschen; Branches in Worktrees ausgenommen. Akzeptanz: `git ls-remote --heads origin` zeigt nur `main` und offene PR-Branches.

**Kommentare an vorhandenen Issues statt neuer Issues**
- #18: Funktionsmängel des Supabase-Pfads (Befund 27, Punkte: fehlende Spalten gegenüber dem Mapping, kein Login-Aufrufer und damit kein Speichern, `last_login_date` als TIMESTAMPTZ reißt die Serie, Bestenliste zählt den laufenden Lauf doppelt, verworfene Speicherwünsche); README-Versprechen "Cloud Sync".
- #23: Liste aus Schritt 13 als "nicht Teil von #23, wird dort erledigt" vermerken.
- #24: Empfehlung E9.
- #25: zweiter AudioContext ohne `resume()` (bis Schritt 09), Long-Task-Messung als Voraussetzung für I1.
- #27: SHA-Pinning und Rechte je Job (Schritt 02).
- #28: zusätzliche Abweichungen (Schritt 14), wird dort geschlossen.

## 6. Kostenschätzung

Grundlage: die sechs Audit-Agenten (Sonnet) brauchten je 150k bis 350k Tokens. Daraus: S ca. 60k bis 180k, M ca. 200k bis 350k, L ca. 400k bis 600k je Worker; Haiku-Schritte am unteren Rand. Dazu je PR eine Prüfung durch die steuernde Sitzung (Diff lesen, Checks, Messung) mit ca. 50k. Ein Worker je Schritt.

| Schritt | Größe | Modell | Tokens (ca.) |
|---|---|---|---|
| 01 Messwerkzeuge | S | Sonnet | 150k |
| 02 CI-Gate | S | Sonnet | 120k |
| 03 Repo-Schnellfixes | S | Haiku | 80k |
| 04 npm audit fix | S | Haiku | 60k |
| 05 Testfundament | M | Sonnet | 250k |
| 06 Charakterisierung | M | Sonnet | 300k |
| 07 Spielstand-Sicherheit | S | Opus | 180k |
| 08 GameProvider | S | Sonnet | 180k |
| 09 Automat | M | Sonnet | 220k |
| 10 Tagesaufgabe | S | Sonnet | 120k |
| 11 Texte | S | Haiku | 100k |
| 12 Liefergewicht | S | Sonnet | 200k |
| 13 Toter Code | M | Sonnet | 250k |
| 14 Doku | M | Sonnet | 250k |
| 15 strict | M | Sonnet | 300k |
| 16 Code-Splitting | S | Sonnet | 150k |
| 17 Spielstand v2 | M | Opus | 350k |
| 18 Layoutfehler | S | Sonnet | 180k |
| 19 Tastatur/Bewegung | M | Sonnet | 300k |
| 20 Icons | M | Sonnet | 250k |
| 21 Tokens | M | Sonnet | 300k |
| 22 Komponenten | L | Opus | 450k |
| 23 Automat neu | M | Opus | 300k |
| 24 Karte/HUD neu | L | Opus | 450k |
| 25 VIP Lounge | M | Sonnet | 300k |
| 26a, 26b Restseiten | 2x M | Sonnet | 600k |

Summen (28 Worker): **Haiku ca. 0,24 M**, **Sonnet ca. 4,4 M**, **Opus ca. 1,7 M** Tokens. Prüfungen der steuernden Sitzung: 28 x ca. 50k = ca. 1,4 M (Modell der steuernden Sitzung). Streuung realistisch plus/minus 50 %. Entscheidungen E1 bis E6 kosten nach Freigabe je weitere 100k bis 300k (Sonnet, Ökonomie-Schritte eher Opus). Geldbeträge sind hier bewusst nicht angegeben: Kosten = Tokens je Modell mal aktuellem Listenpreis (überwiegend gecachter Input).

## 7. Was angefasst wird

- `.github/workflows/`, `.github/dependabot.yml`, `.github/copilot-instructions.md`, `.github/instructions/`, `.github/agents/` (verschoben)
- `package.json`, `package-lock.json`, `.nvmrc`, `.env.example`, `.gitignore`, `knip.json`, `tsconfig*.json`, `eslint.config.js`, `vite.config.ts`, `vitest`- und `playwright`-Konfiguration, `index.html`
- `tools/audit/` (neu), `docs/baseline/` (neu), `docs/archiv/` (neu), `docs/design-system.md` (neu), `e2e/` (neu), `src/test/` (neu)
- `scripts/verify-logic.ts`, `scripts/verify-assets.mjs`, `scripts/solve-rtp.mjs`
- `src/lib/` (persistence, supabase, sounds, achievements, progression, neu `storage/`), `src/contexts/GameContext.tsx`, `src/hooks/useSlotMachine.ts`, `src/hooks/game/useGameLoop.ts` (nur Tests, Änderung erst nach E5)
- `src/styles/theme.css`, `src/main.css`, `src/index.css`, `src/main.tsx`, `src/App.tsx`
- `src/components/ui/` (Löschungen, button/tabs/dialog/card), `src/components/game/` (neu), `src/components/layout/` (TopBar, ScreenRouter, MainLayout)
- `src/features/` (slot-machine, map, prestige, workers, upgrades, shop, settings, social, achievements, challenges, start, onboarding), `src/constants/` (map, economy, ui)
- `public/favicon*.png`, `public/fonts/` (neu), `public/assets/` (freigestellte Icons, 2 unreferenzierte Dateien), `assets-source/`
- `README.md`, `CLAUDE.md` und die in Schritt 14 genannten Altdokumente (verschoben, nicht gelöscht)
- Nicht angefasst: `supabase-schema.sql`, Git-Historie, Branches, Notizdateien, `LICENSE`/`SECURITY.md` (bis Entscheidung), `packages/casino-mcp-server` (bis E11), alles aus #23

## 8. Widersprüche zwischen den Audits (aufgelöst)

- **Kauf-Erfolgsmeldung:** code.md: in jsdom 0 von 11 Käufen melden Erfolg; perf-ambition.md: im Browser 10 von 10 mit Ton. Beides stimmt: Ob React den Updater sofort ausführt, hängt davon ab, ob schon ein Update ansteht. Das Muster ist nicht garantiert und wird in Schritt 08 ersetzt.
- **Radix-Farben:** perf-ambition.md fand keine Verwendung; `theme.css:180` ff. mappt slate, blue und violet auf Tokens. Diese drei bleiben (Ziel 190 kB statt 174 kB).
- **Größenangaben:** ui.md nennt 540 kB CSS und 624 kB Favicon (KiB), die anderen 553 kB und 639 kB (kB). Gleiche Dateien.
- **knip:** 46 gegen 48 ungenutzte Dateien, unterschiedliche Einstiege.
- **Start-JS-Ziel:** 130 kB (repo-deps) gegen 180 kB gzip (perf-ambition). Schritt 16 nimmt 180 kB als ersten Schritt.
- **Store-Umbau:** code.md empfiehlt ihn (R1), perf-ambition.md rät ab. Entscheidung: kein Schritt, Issue I1 mit Handy-Messung als Voraussetzung.
- **Tab-Lücke:** "keine Entscheidung nötig" (perf-ambition) gegen "Ökonomie-Entscheidung" (tests-ci-git). Weil Spieler danach weniger bekommen, ist es Entscheidung E5.
- **CLAUDE.md** nennt `update-portfolio.yml`, Pfad `/CasinoIdleSlots/`, 109 Assertions und `*.new.*` als uncommitted; alles veraltet (Schritt 14, #28).
