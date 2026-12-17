# Designsystem: Spiel-Komponenten

Stand: Playbook Schritt 22. Die Farben und Schriftstufen dazu stehen als Tokens in
[src/styles/theme.css](../src/styles/theme.css) und [src/index.css](../src/index.css) (Schritt 21).
Diese Seite ersetzt eine Übersichtsseite im Spiel: sie wird nicht geroutet und landet nicht im Build.
Die Bilder sind bei 390 px aufgenommen (Dev-Server, Spielstand `mid` aus `tools/audit/lib.mjs`).

Alle Bausteine liegen in [src/components/game/](../src/components/game/) und halten zentral
**mindestens 44 x 44 px Trefferfläche**. Wer eine Fläche antippbar macht, nimmt einen dieser
Bausteine statt eines eigenen `<button>` mit Tailwind-Klassen.

| Baustein | Datei | Wofür |
|---|---|---|
| `ScreenShell`, `ScreenHeader` | `ScreenShell.tsx` | Rahmen und Kopf jedes Screens |
| `GameButton` | `GameButton.tsx` | jeder Knopf (Gold, Violett, Ghost, Outline, Gefahr) |
| `GameCard` | `GameCard.tsx` | Fläche für zusammengehörige Inhalte |
| `Chip` | `Chip.tsx` | runde Auswahl (Einsatz) und Nebenknöpfe |
| `CurrencyPill` | `CurrencyPill.tsx` | Währung mit Symbol und Wert |
| `GameDialog`, `ConfirmDialog` | `GameDialog.tsx` | Dialoge; ersetzt `window.confirm` und `alert` |

Tests: [game-components.test.tsx](../src/components/game/game-components.test.tsx).

## ScreenShell und ScreenHeader

![Screen-Kopf der Upgrades: Zurück, Symbol, Titel und Guthaben als Aktion](design-system/screen-header.png)

```tsx
<ScreenShell>
  <ScreenHeader
    title="Upgrades"
    icon={<AssetImage src={UI_ICON_ASSETS.upgradeMenu} alt="" className="w-6 h-6" />}
    subtitle="Optional, eine Zeile"
    action={<CurrencyPill currency="coins" value={gameState.coins} />}
  />
  ...
</ScreenShell>
```

- `ScreenShell` ist der eigene Scroll-Container des Screens (`h-full overflow-y-auto`, siehe
  `MainLayout`: `<main>` scrollt nicht selbst). `width="default"` ist die zentrierte Lesespalte
  (`max-w-2xl`), `width="full"` die volle Breite, `bare` lässt den Innenabstand weg (Automat mit
  eigenem Hintergrund).
- `ScreenHeader` ist die **einzige** Kopf-Implementierung (`git grep "<h1" -- src` zeigt sonst nur
  Titelbild, Intro und unsichtbare Überschriften). Der Titel wird zur `h1`;
  `useScreenFocus` fokussiert sie nach jedem Screenwechsel und setzt daraus `document.title`.
  Ohne `title` bleibt nur Zurück und Aktion, die `h1` steht dann im Inhalt.
- Zurück ruft `goBack()`, `onBack` ersetzt das. `compactBack` zeigt nur den Pfeil als 44-px-Quadrat
  (Name bleibt "Zurück"), `align="center"` setzt den Titel mittig zwischen Zurück und Aktion. Beides
  nutzt der Automat (Schritt 23, Mockup A: Name des Automaten als Titel, Guthaben als Aktion).
- Unter 390 px wird der Titel `text-xl`, unter 360 px fällt das Symbol weg, damit lange Titel
  ("Einstellungen") neben "Zurück" passen.

## GameButton

![Knöpfe in den Einstellungen: Violett, Outline und Gefahr](design-system/buttons.png)

| `variant` | Einsatz |
|---|---|
| `gold` (Standard) | Hauptaktion: Kaufen, Einsammeln, Bestätigen |
| `violet` | zweite Aktion: Sichern, Laden |
| `ghost` | leise Aktion, Zurück |
| `outline` | Abbrechen, gesperrt |
| `danger` | Unumkehrbares: Zurücksetzen, Ersetzen |

`size`: `md` (44 px, Standard), `lg` (48 px), `icon` (44 x 44). Ohne `type` ist der Knopf
`type="button"`. `asChild` gibt die Klassen an ein Kind weiter (z. B. einen Link).
Den Fokusring zeichnet die globale `:focus-visible`-Regel in `index.css` (Schritt 19).

Die alte shadcn-Schnittstelle `components/ui/button.tsx` gibt es nur noch für Komponenten ohne
Screen (und den Prestige-Dialog bis Schritt 25); sie zeichnet über `GameButton`, `sm` und `lg`
werden dort ebenfalls 44 px.

## GameCard

```tsx
<GameCard className="bg-card/70 flex items-center gap-3">...</GameCard>
```

Rand, Radius, Fläche und `p-4`. Anders als `components/ui/card.tsx` erzwingt sie **keine Spalte
und keine 24 px Abstand** zwischen den Kindern; das hatte Leerraum in Karten erzeugt und Knöpfe
auf volle Breite gezogen. Layout und Abstände setzt der Inhalt.

## Chip

![Einsatz-Chips am Automaten, gewählt und nicht gewählt](design-system/chips.png)

Das Bild zeigt den Stand von Schritt 22. Seit Schritt 23 wählt der Automat den Einsatz mit einem
Stepper (Minus, Wert, Plus aus `GameButton`), der Chip bleibt für Auswahl- und Nebenknöpfe.

```tsx
<Chip selected={currentBet === bet} onClick={() => setBet(bet)}>{formatNumber(bet)}</Chip>
<Chip tone="danger" onClick={onNewGame}>Löschen</Chip>
```

Aussehen aus `.chip` in `index.css` (dort auch die 44 px Mindesthöhe). `selected` setzt
`aria-pressed`; ohne `selected` ist der Chip ein normaler Knopf.

## CurrencyPill

![Währungen in der Kopfleiste, jede ein 44-px-Knopf](design-system/currency.png)

```tsx
<CurrencyPill currency="coins" value={gameState.coins} onClick={() => navigateTo('UPGRADES_LAB')} />
<CurrencyPill currency="diamonds" value={gameState.diamonds} size="lg" className="flex-1" />
```

Der Wert ist immer einzeilig. Mit `onClick` ist die Pille ein Knopf mit dem Namen "48,8K Coins";
die sichtbare Pille bleibt kompakt, der Knopf darum hält die 44 px. Ohne `onClick` steht der
Währungsname unsichtbar im Text. `size="sm"` für kompakte Stellen, `lg` für Guthaben-Zeilen; `suffix`
für Zusätze wie "+198/s".

`size="hud"` ist die Kachel der Kopfleiste (Schritt 24, Mockup A): 44 px hoch, so breit wie ihr Knopf,
Werte über `formatHudNumber` (voll bis 99.999, darüber höchstens drei Ziffern mit Einheit, abgerundet).
Wird es eng, rutscht der Zusatz unter den Wert, statt überzustehen; so passen bei 320 px alle drei
Währungen auch mit Maximalwerten in eine Zeile.

## Kopfleiste und Leiste unten

`TopBar` (Avatar mit Level und XP, Währungen, Menü "Mehr") und `BottomNav` (Karte, Personal,
Upgrades, Shop, Lounge) rahmt `MainLayout` auf jedem Screen. Unter `md` ist die Kopfleiste
zweizeilig, darüber einzeilig; ihre Höhe steht als `--hud-h` in `index.css`, die Meldungen beginnen
8 px darunter. Am Automaten ist sie einzeilig ohne Coins und die Leiste unten fehlt; deren Ziele
stehen dann im Menü "Mehr". Ziele und Menüeinträge: `src/constants/navigation.constants.ts`.

## GameDialog und ConfirmDialog

![Bestätigung zum Zurücksetzen](design-system/confirm-dialog.png)

```tsx
<ConfirmDialog
  open={open}
  onOpenChange={setOpen}
  title="Fortschritt zurücksetzen?"
  description="Dein gesamter Spielstand wird gelöscht."
  confirmLabel="Zurücksetzen"
  tone="danger"
  onConfirm={resetGame}
/>
```

- Radix übernimmt Fokusfalle, Escape und die Rückgabe des Fokus an den auslösenden Knopf.
  Abbrechen steht im DOM zuerst und bekommt den Fokus; Bestätigen schließt, dann läuft `onConfirm`.
- Knöpfe stehen unter `sm` untereinander (Hauptaktion oben), ab `sm` nebeneinander rechts.
- `description` behält Zeilenumbrüche. Ohne `description` setzt der Dialog kein `aria-describedby`.
- `centered` für Begrüßung und Belohnung ("Willkommen zurück!").
- Der Schließen-Knopf aller Dialoge (`components/ui/dialog.tsx`) hat 44 x 44 px.

`window.confirm` und `alert` gibt es im Spiel nicht mehr (Zurücksetzen, Import, Wiederherstellen,
Echtgeld-Hinweis im Shop).

## 44 px in den Grundbausteinen

Auch die shadcn-Bausteine unter `components/ui/` halten das Maß, ohne ihr Aussehen zu ändern,
wo es ging:

- `tabs.tsx`: Liste und Reiter `min-h-11`.
- `switch.tsx`: Knopf 44 x 44 px, die sichtbare Schiene bleibt 32 x 18 px; negative Ränder halten
  die Zeilenhöhe.
- `slider.tsx`: Griff 44 x 44 px, sichtbar bleibt der 16-px-Punkt.
- `select.tsx`: Auslöser und Einträge `min-h-11`.
- `dialog.tsx`: Schließen 44 x 44 px an derselben Stelle.

Prüfen: `node tools/audit/shots.mjs` misst Touch-Ziele unter 44 px je Zustand (`summary.mjs`).
