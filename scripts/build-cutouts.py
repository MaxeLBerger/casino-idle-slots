"""
Baut die Walzensymbole, Personal-Porträts und Avatare aus den freigestellten Vorlagen.

Aufruf (aus dem Repo-Root, braucht Pillow):
    python scripts/build-cutouts.py

Vorlagen: assets-source/icons/slots/<automat>/, assets-source/icons/staff/ und
assets-source/icons/avatars/ (640 px, echtes Alpha). Sie wurden mit rembg freigestellt (Modell `isnet-general-use`, schwierige Bilder mit
`birefnet-general`): Kante und Farbe allein (cutout-icons.py) fressen hier dunkle Flächen im
Motiv an, was auf den hellen Walzen sofort auffällt. Neue Bilder genauso vorbereiten.

Ergebnis: public/assets/slots/<automat>/ (zugeschnitten, längste Kante 220 px),
public/assets/staff/ (320 x 320) und public/assets/avatars/ (448 x 448), beide mit gleich großen
Köpfen und unten bündig.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets-source' / 'icons'
TARGET = ROOT / 'public' / 'assets'
SYMBOL_SIZE = 220
STAFF_SIZE = 320
AVATAR_SIZE = 448
# Kopfhöhe im fertigen Porträt, Anteil an der Kantenlänge.
HEAD_HEIGHT = 0.5375
# Anteil des Kopfs an der Höhe der Vorlage, damit alle Köpfe gleich groß werden.
HEAD_SHARE = {
    'cashier': 0.51, 'host': 0.55, 'security': 0.38, 'analyst': 0.51,
    'vip_concierge': 0.55, 'marketing': 0.47, 'technician': 0.55, 'manager': 0.51,
}
AVATAR_HEAD_SHARE = {
    'dealer': 0.54, 'female': 0.53, 'high_roller': 0.56, 'male': 0.565, 'security': 0.465, 'vip_host': 0.53,
}


def bounds(image: Image.Image):
    return image.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()


def save(image: Image.Image, path: Path) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, 'WEBP', quality=84, alpha_quality=85, method=6)
    return path.stat().st_size


def symbol(source: Path, target: Path) -> int:
    image = Image.open(source).convert('RGBA')
    image = image.crop(bounds(image))
    image.thumbnail((SYMBOL_SIZE, SYMBOL_SIZE), Image.LANCZOS)
    return save(image, target)


def portrait(source: Path, target: Path, size: int, head_share: float) -> int:
    image = Image.open(source).convert('RGBA')
    scale = HEAD_HEIGHT * size / (head_share * image.height)
    image = image.crop(bounds(image))
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.paste(image, ((size - image.width) // 2, max(6, size - image.height)))
    return save(canvas, target)


def main() -> None:
    total = 0
    for source in sorted((SOURCE / 'slots').glob('*/*.webp')):
        total += symbol(source, TARGET / 'slots' / source.parent.name / source.name)
    for source in sorted((SOURCE / 'staff').glob('*.webp')):
        share = HEAD_SHARE[source.stem.removeprefix('staff_')]
        total += portrait(source, TARGET / 'staff' / source.name, STAFF_SIZE, share)
    for source in sorted((SOURCE / 'avatars').glob('*.webp')):
        share = AVATAR_HEAD_SHARE[source.stem.removeprefix('avatar_')]
        total += portrait(source, TARGET / 'avatars' / source.name, AVATAR_SIZE, share)
    print(f'fertig, zusammen {total // 1024} KB')


if __name__ == '__main__':
    main()
