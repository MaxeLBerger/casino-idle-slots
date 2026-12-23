# Bildquellen

Originale in voller Größe, die nicht ausgeliefert werden. Für `scripts/cutout-buildings.mjs`
die Gebäude vorübergehend nach `public/assets/buildings/` kopieren; die Ergebnisse danach
als WebP (höchstens 512 px) unter `public/assets/buildings/cutout/` ablegen.

`favicon.png` ist das Original (1024 px). `public/favicon.png` (256 px, 256 Farben) und
`public/apple-touch-icon.png` (180 px) sind daraus verkleinert; `verify:assets` begrenzt beide auf 60 KB.

`icons/<ordner>/` enthält die Icons mit schwarzem Hintergrund. `scripts/cutout-icons.py` erzeugt daraus die freigestellten WebP in `public/assets/<ordner>/`.

`icons/slots/<automat>/`, `icons/staff/` und `icons/avatars/` sind freigestellte Vorlagen (640 px) der
Walzensymbole, Personal-Porträts und Avatare. `scripts/build-cutouts.py` erzeugt daraus die Ordner
`slots/<automat>/`, `staff/` und `avatars/` in `public/assets/`.

`scenes/` enthält die Raumbilder der Nebenscreens (1280 px). `scripts/build-scenes.py` schneidet sie zu
und legt sie in `public/assets/scenes/` ab.

`city/` enthält das Gemälde der Stadt und den Turm der Emerald Suite. `scripts/compose-city.py` setzt
beides zu `public/assets/buildings/city.webp` und `city_blur.webp` zusammen.

`ui_prestige.webp` und `ui_upgrade_menu.webp` in `public/assets/ui_items/` sind nach dem Freistellen
zusätzlich auf den Inhalt beschnitten, damit sie in der Leiste unten so groß wirken wie die anderen.
