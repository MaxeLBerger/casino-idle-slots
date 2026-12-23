"""
Baut die Raumbilder in den Köpfen der Nebenscreens.

Aufruf (aus dem Repo-Root, braucht Pillow):
    python scripts/build-scenes.py

Vorlagen: assets-source/scenes/<raum>.webp (1280 px breit).
Ergebnis: public/assets/scenes/<raum>.webp (beschnitten, 1100 px breit).
Welcher Teil auf schmalen und breiten Bildschirmen zu sehen ist, steht in
src/constants/scene.constants.ts.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets-source' / 'scenes'
TARGET = ROOT / 'public' / 'assets' / 'scenes'
WIDTH = 1100
# Ausschnitt der Vorlage: links, oben, rechts, unten.
CROPS = {
    'achievements': (0, 0, 1280, 620),
    'boutique': (120, 0, 1160, 800),
    'event': (0, 60, 1280, 680),
    'lounge': (0, 0, 1280, 640),
    'shop': (0, 0, 1280, 620),
    'staff': (0, 20, 1280, 640),
    'stats': (0, 60, 1280, 690),
    'workshop': (56, 60, 1224, 640),
}


def main() -> None:
    TARGET.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, crop in CROPS.items():
        image = Image.open(SOURCE / f'{name}.webp').convert('RGB').crop(crop)
        image = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
        path = TARGET / f'{name}.webp'
        image.save(path, 'WEBP', quality=72, method=6)
        total += path.stat().st_size
        print(f'{name}: {image.width} x {image.height}, {path.stat().st_size // 1024} KB')
    print(f'zusammen {total // 1024} KB')


if __name__ == '__main__':
    main()
