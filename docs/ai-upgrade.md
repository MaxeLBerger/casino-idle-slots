# KI-Upgrade: Protokoll

Dieses Dokument hält fest, was der Lauf getan hat, damit der nächste Lauf nur den Unterschied macht.
Der Plan steht in [playbook-upgrade.md](playbook-upgrade.md), die Messwerte in `docs/baseline/`.

## Lauf 1

- **Datum**: 2026-12-14 bis 2026-12-17
- **Modell**: Claude Sonnet 5.5 (Steuerung und Worker); Opus für die größten Schritte (Spielstand, Komponenten, Automat, Karte)
- **Ausgangsstand**: Commit `63f0a59`, Messwerte eingefroren in `docs/baseline/2026-12-14/`
- **Umfang**: Audit (Code, Tests/CI/Git, Produkt, UI, Wettbewerb), dann Playbook mit 27 Schritten. Umgesetzt wurden die Schritte 01 bis 26b als gestapelte PRs (siehe unten). Nichts ist gemergt, nichts wurde auf `main` gepusht.
- **Leitregel**: nichts wird schlechter als jetzt. Bei UI zuerst Designsystem, dann Seite für Seite; für die wichtigsten Seiten gab es Mockups A/B/C, gewählt wurde überall A (`docs/mockups/`).

## Ergebnis gegen die Ausgangsmessung

| Kennzahl | vorher | nachher |
|---|---|---|
| Tests (Vitest) | 0 | 243 |
| Playwright-E2E | 0 | 14 |
| CSS roh / gzip | 552.733 / 88.245 B | 132.930 / 21.404 B |
| JS roh gesamt | 758.164 B | 726.999 B |
| JS gzip gesamt (alle Chunks) | 230.878 B | 235.550 B (mehr Chunks durch Code-Splitting; die Erstladung ist kleiner, siehe Schritt 16 und 12) |
| Hauptchunk | 507 kB | 483 kB (keine 500-kB-Warnung) |
| npm audit | 21 | 8 moderate |
| axe kritisch / schwer (390 px) | 1 / 176 | 0 / 0 |
| Touch-Ziele unter 44 px (390 px) | 286 von 501 | 0 von 527 |
| Textknoten unter 12 px (390 px) | viele | 0 |
| hartcodierte Farben (erreichbar) | 313 | 8 (Konfetti) |
| verify:logic | 120/120 | 121/121 |

Gemessen auf dem Stand von PR 26b (Browser-Audit `summary.mjs` bei 390 und 1440 px). Ladezeiten und Frame-Zeiten wurden wegen der Rechnerlast nicht neu bestimmt: bei Gelegenheit auf einem ruhigen Rechner mit `tools/audit/perf.mjs` messen. Auch der 320-px-Durchlauf der Zustandsbilder ist nicht komplett.

## Umgesetzt (gestapelte PRs, Reihenfolge = Mergereihenfolge)

01 Messwerkzeuge (#29), 02 CI-Gate (#46), 03 Schnellfixes (#47), 04 Audit-Fix (#48), 05 Testfundament (#49), 06 Charakterisierung (#50), 07 Spielstand-Sicherheit (#51), 08 GameProvider (#52), 09 Automat-Inhalt (#53), 10 Tagesaufgabe (#54), 11 Texte (#59), 12 Liefergewicht (#60), 13 toter Code (#61), 14 Doku (#62), 15 strenges TypeScript (#64), 16 Code-Splitting (#65), 17 Spielstand-Format, Export/Import, Tab-Schutz (#66), 18 Layoutfehler (#67), 19 Tastatur und Barrierefreiheit (#70), 20 Icons freigestellt (#71), 21 Design-Tokens (#72), 22 Spiel-Komponenten (#74), 23 Automat nach Mockup A (#75), 24 Stadtkarte nach Mockup A (#77), 25 VIP Lounge nach Mockup A (#79), 26a Personal/Upgrades/Shop (#81), 26b restliche Seiten (#82).

Die PRs bauen aufeinander auf. Mergen in Nummernfolge, je mit Merge-Commit, den Branch danach löschen. Jeder Merge auf `main` veröffentlicht das Spiel.

## Offene Punkte

- **Entscheidungen E1 bis E16** liegen als Issues (#30 bis #45); E16 (Mockups) ist entschieden. E4 (Notgroschen bei 0 Coins, #33) ist offen: ohne Entscheidung bleibt der Automat bei 0 Coins wie bisher.
- **Folgearbeiten als Issues**: #55, #56, #63, #68, #69 und weitere (Walzensymbole freistellen, Rang-Icons, `formatNumber`, `reap-browsers.mjs`).
- **Nicht gemessen**: Ladezeiten und Frame-Zeiten auf ruhigem Rechner, echtes Handy, echter Screenreader, echtes Supabase (nur Tests mit Attrappe).
- **Bekannte Grenzen**: ein Browser-Tab mit alter App-Version kennt die Tab-Sperre nicht und kann einen Import überschreiben (es erscheint eine Warnung); Schritt 25 scrollt im Bereit-Zustand bei 390x844; die Anzeige der Gewinnserie im Automaten ist entfallen.
- **Nächster Lauf**: nur Unterschiede gegen `docs/baseline/aktuell/` messen (`node tools/audit/compare.mjs docs/baseline/aktuell .audit-out`), Playbook-Abschnitt 5 und die offenen Issues durchgehen.
