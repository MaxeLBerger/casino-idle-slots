# Mockup-Varianten (UI-Audit, Stand 63f0a59)

Statische Entwürfe bei 390x844, gebaut aus den echten Assets in `public/assets`. Je Seite drei Richtungen A, B, C; `*-vergleich.png` zeigt sie nebeneinander. Bezüge in Klammern: Befunde aus dem UI-Audit.

## Automat

**A: Kabinett mit Bedienpult** (`automat-a.png`)
- Optik: eine geschlossene Automaten-Front mit Lichterkette, 3x3 Walzen, Gewinnlinie in Cyan; kleine Gewinne stehen als Zeile unter den Walzen statt als Overlay (H5), Gewinnplan als immer sichtbare Symbolleiste statt 20-px-Aufklapper (M3).
- Bewegung: Walzen wie heute, Gewinnzeile zählt hoch, Pult unten fest im Daumenbereich (Einsatz-Stepper, runder Drehknopf 112 px, Auto-Schalter); kein Layout-Sprung.
- Dateien: `SlotCasinoScreen.tsx`, `SlotReels.tsx`, `Paytable.tsx`, `SpinResultOverlay.tsx` (nur noch Jackpots), `index.css`.

**B: Bühne mit Notgroschen** (`automat-b.png`, Zustand 0 Coins)
- Optik: Hintergrundbild des Automaten vollflächig, eine Gewinnlinie mit großen Symbolen in einer Glasfläche, Automatenwechsel mit Pfeilen im Kopf; bei 0 Coins eine Karte mit Ausweg (Notgroschen, Personal) statt Sackgasse (H2).
- Bewegung: Hintergrund blendet beim Wechsel über, Walzen landen nacheinander; Drehknopf bleibt sichtbar, aber gesperrt mit Grund (`aria-disabled`, H4).
- Dateien: `SlotCasinoScreen.tsx`, `SlotReels.tsx`, `useSlotMachine.ts` (Notgroschen, Balance-Entscheidung), `lib/progression.ts`, `game.constants.ts`.

**C: Automaten-Leiste und Ergebnis-Sheet** (`automat-c.png`, Zustand Ultra-Jackpot)
- Optik: Leiste aller sechs Automaten mit Symbol und Sperrgrund ("ab 10 Prestige"), darunter die Walzen; Jackpots erscheinen als Bottom-Sheet mit Schließen-Knopf, Einsammeln und freigestelltem Symbol (H5, M8).
- Bewegung: Sheet fährt per Framer Motion von unten ein, Gewinnreihe pulsiert; Enter sammelt ein, Escape schließt, Fokus liegt auf "Einsammeln".
- Dateien: `SlotCasinoScreen.tsx`, `SpinResultOverlay.tsx` (Radix Dialog als Sheet), neue Komponente für die Automaten-Leiste, `slot.constants.ts` (nur lesen).

## Stadtkarte

**A: Zweizeilige Kopfleiste und Navigation unten** (`karte-a.png`)
- Optik: Zeile 1 Avatar, Level und XP, Zeile 2 alle Währungen mit vollen Werten und Einkommen pro Sekunde (M1); Navigation als Leiste unten mit 5 Zielen, Ziel-Karte als schmale Leiste darüber; ein dunkler, gebündelter Toast unter der Kopfleiste (H6).
- Bewegung: Toast gleitet unter der Kopfleiste ein und bündelt mehrere Erfolge; Gebäude ruhig, nur "Prestige bereit" pulsiert einmal.
- Dateien: `TopBar.tsx`, `MainLayout.tsx`, neue `BottomNav.tsx`, `CasinoCityMapScreen.tsx` (Schilder 12 px), `main.tsx` (Toaster).

**B: Immersive Karte mit Detail-Popover** (`karte-b.png`, gesperrtes Gebäude angetippt)
- Optik: nur Level-Ring, Coins, Diamanten und Menü schweben über der Karte; Ziel, Einkommen und Schnellzugriffe in einem Bottom-Sheet; Antippen eines gesperrten Gebäudes zeigt Bedingung, Fortschritt und Weg dorthin (N2, M16).
- Bewegung: Popover skaliert vom Gebäude aus auf, Sheet lässt sich hochziehen; Kamera zoomt leicht auf das gewählte Gebäude.
- Dateien: `CasinoCityMapScreen.tsx`, `TopBar.tsx` (kompakte Variante nur auf der Karte), neue `BuildingPopover.tsx`, `map.constants.ts` (deutsche Texte).

**C: Ziele-Leiste, Karte, Weiterspielen** (`karte-c.png`)
- Optik: einzeilige Kopfleiste, darunter wischbare Karten für Ziel und Tagesaufgabe, die Karte als ruhige Übersicht ohne Sperr-Pillen; unten Schnellzugriffe und ein großer Knopf "Weiterspielen" zum zuletzt genutzten Automaten.
- Bewegung: Ziele-Leiste mit Scroll-Snap und Punkten, Karte statisch; Abzeichen (z. B. Personal "1") erscheinen mit kurzem Pop.
- Dateien: `CasinoCityMapScreen.tsx`, `TopBar.tsx`, neue `GoalRail.tsx`, `lib/goals.ts` (nur lesen), `GameState` um "zuletzt gespielt" ergänzen (`game.types.ts`, `game.constants.ts`).

## VIP Lounge / Prestige

Alle drei ersetzen den Dialog durch einen eigenen Screen (M9). Gezeigt ist der Zustand "bereit"; im gesperrten Zustand zeigt jede Variante statt Nullwerten nur den Weg dorthin (Fortschritt zu 10.000 Coins in diesem Lauf).

**A: Bühne mit Halten-Knopf** (`prestige-a.png`)
- Optik: VIP-Lounge-Gebäude als Held, eine große Zahl "+5", Multiplikator als Vorher/Nachher-Zeile, "Bleibt"/"Startet neu" kompakt, Rangleiste mit freigestellten Medaillen (M8); ohne Scroll bei 390x844.
- Bewegung: ein einziger Knopf "Gedrückt halten", der sich in rund 1,2 s füllt; ersetzt die überlaufende Zwei-Knopf-Bestätigung (H3).
- Dateien: neuer Screen in `features/prestige/PrestigeScreen.tsx`, `ScreenRouter.tsx` (Wrapper entfernen), `PrestigeDialog.tsx` (entfällt), `lib/prestige.ts` (nur lesen).

**B: Meilenstein-Pfad** (`prestige-b.png`)
- Optik: drei Kennzahlen oben, darunter ein senkrechter Pfad 3, 5, 8, 10, 15, 20, 50 mit Gebäuden; "Du landest hier" markiert den Stand nach dem Prestige; unten zwei Knöpfe untereinander, der zweite zeigt die nächste Belohnungsstufe.
- Bewegung: der Marker wandert beim Öffnen von 3 nach 8, neu freigeschaltete Knoten leuchten auf.
- Dateien: `features/prestige/PrestigeScreen.tsx`, `ScreenRouter.tsx`, `lib/prestige.ts` (`getNextMilestone`, Stufen), `game.constants.ts` (Meilensteine, nur lesen).

**C: Vorher/Nachher mit Bestätigungs-Sheet** (`prestige-c.png`, Bestätigung offen)
- Optik: zwei Spalten "Jetzt" und "Nach Prestige" mit farbigen Gewinnen und Verlusten; die Bestätigung ist ein Bottom-Sheet mit zwei Knöpfen in voller Breite untereinander (H3).
- Bewegung: Sheet fährt von unten ein, Hintergrund dunkelt ab; Fokus startet auf "Abbrechen" im sichtbaren Bereich, Escape schließt.
- Dateien: `features/prestige/PrestigeScreen.tsx`, `ScreenRouter.tsx`, `components/ui/dialog.tsx` oder neues `sheet.tsx`, `PrestigeDialog.tsx` (entfällt).

## Hinweise zur Umsetzung

- Fast alle Icons haben schwarzen Grund. In den Entwürfen sind runde Icons per Maske freigestellt und eckige per `mix-blend-mode: screen` ohne Stacking-Kontext eingesetzt; dauerhaft besser sind echt freigestellte Dateien (M8).
- Alle Bedienelemente sind mindestens 44 px hoch, Text mindestens 12 px (M3, M6).
- Quellen der Entwürfe (HTML) lagen nur im Scratchpad der Session und sind nicht Teil des Repos.
