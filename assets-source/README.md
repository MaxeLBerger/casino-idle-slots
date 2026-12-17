# Bildquellen

Originale in voller Größe, die nicht ausgeliefert werden. Für `scripts/cutout-buildings.mjs`
die Gebäude vorübergehend nach `public/assets/buildings/` kopieren; die Ergebnisse danach
als WebP (höchstens 512 px) unter `public/assets/buildings/cutout/` ablegen.

`favicon.png` ist das Original (1024 px). `public/favicon.png` (256 px, 256 Farben) und
`public/apple-touch-icon.png` (180 px) sind daraus verkleinert; `verify:assets` begrenzt beide auf 60 KB.

`icons/<ordner>/` enthält die Icons mit schwarzem Hintergrund. `scripts/cutout-icons.py` erzeugt daraus die freigestellten WebP in `public/assets/<ordner>/`.
