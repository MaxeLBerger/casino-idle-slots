"""
Setzt das Stadtbild der Karte zusammen: das gemalte Original plus den Turm der
Emerald Suite, der im Gemälde fehlt.

Aufruf (aus dem Repo-Root, braucht Pillow, numpy, scipy):
    python scripts/compose-city.py

Quellen:  assets-source/city/city_original.webp, assets-source/city/emerald_tower.webp
Ergebnis: public/assets/buildings/city.webp       (die Karte)
          public/assets/buildings/city_blur.webp  (kleine, unscharfe Fassung für breite Bildschirme)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets-source' / 'city'
TARGET = ROOT / 'public' / 'assets' / 'buildings'

# Turm im Gemälde (1600 x 2848): Mitte, Spitze und Höhe in Pixeln.
TOWER_CENTER_X = 800
TOWER_TOP = 268
TOWER_HEIGHT = 1010
# Ab hier (Anteil der Turmhöhe) geht der Fuß in den Dunst hinter dem Drachen über.
FADE_FROM, FADE_TO = 0.55, 0.92
# Vordergrund, der vor dem Turm bleiben muss (Dach des Drachentempels, Schild "SLOTS").
FRONT_FROM_Y = 930


def tower() -> Image.Image:
    rgb = np.asarray(Image.open(SOURCE / 'emerald_tower.webp').convert('RGB')).astype(np.float32)
    value = ndimage.gaussian_filter(rgb.max(axis=2), 1)
    labels, _ = ndimage.label(value < 26)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    solid = ~np.isin(labels, border[border > 0])
    solid = ndimage.binary_erosion(ndimage.binary_fill_holes(solid), iterations=2)
    parts, _ = ndimage.label(solid)
    solid = parts == np.bincount(parts.ravel())[1:].argmax() + 1
    alpha = ndimage.gaussian_filter(solid.astype(np.float32), 1)
    image = Image.fromarray(np.dstack([rgb, alpha * 255]).round().astype(np.uint8))
    image = image.crop(Image.fromarray(solid).getbbox())
    return image.resize((round(image.width * TOWER_HEIGHT / image.height), TOWER_HEIGHT), Image.LANCZOS)


def main() -> None:
    city = Image.open(SOURCE / 'city_original.webp').convert('RGB')
    building = np.asarray(tower()).astype(np.float32)
    height, width = building.shape[:2]
    x, y = TOWER_CENTER_X - width // 2, TOWER_TOP

    base = np.asarray(city).astype(np.float32)
    area = base[y:y + height, x:x + width]
    rows = np.linspace(0, 1, height)[:, None]

    # Weiter hinten in der Stadt: etwas dunkler und violett wie die Luft dazwischen.
    haze = np.array([58, 28, 104], np.float32)
    distance = (0.10 + 0.55 * np.clip((rows - 0.35) / 0.6, 0, 1))[..., None]
    colour = building[..., :3] * 0.9 * (1 - distance) + haze * distance

    # Neon: grüne Stellen kräftiger, dazu ein weicher Lichthof (wie Türkis beim Sapphire Room).
    neon = np.clip((building[..., 1] - building[..., [0, 2]].max(axis=2) - 25) / 70, 0, 1) * (building[..., 3] / 255)
    halo = ndimage.gaussian_filter(neon, 7) * 1.5 + ndimage.gaussian_filter(neon, 2)
    light = (neon * 0.75 + np.clip(halo, 0, 1) * 0.55)[..., None] * np.array([40, 255, 150], np.float32)
    colour = 255 - (255 - colour) * (1 - light * (1 - distance) / 255)

    alpha = building[..., 3] / 255
    alpha *= 1 - np.clip((rows - FADE_FROM) / (FADE_TO - FADE_FROM), 0, 1) ** 1.4

    # Der Nachthimmel hat wenig Zeichnung, Dach und Schild viel: alles unterhalb von FRONT_FROM_Y,
    # was nicht Himmel ist, bleibt vor dem Turm.
    luma = area.max(axis=2)
    detail = ndimage.maximum_filter(luma, 5) - ndimage.minimum_filter(luma, 5)
    front = ndimage.binary_closing(detail > 34, iterations=6)
    front[:max(0, FRONT_FROM_Y - y)] = False
    front = ndimage.binary_fill_holes(front)
    alpha *= 1 - ndimage.gaussian_filter(front.astype(np.float32), 1.2)

    # Grüner Schein im Dunst um die Spitze.
    glow_y, glow_x = np.mgrid[0:base.shape[0], 0:base.shape[1]]
    glow = np.exp(-(((glow_x - TOWER_CENTER_X) / 190) ** 2 + ((glow_y - (TOWER_TOP + 190)) / 240) ** 2))
    base += (glow * 0.22)[..., None] * np.array([40, 230, 130], np.float32) * (1 - base / 255)

    area = base[y:y + height, x:x + width]
    base[y:y + height, x:x + width] = area * (1 - alpha[..., None]) + colour * alpha[..., None]
    result = Image.fromarray(base.clip(0, 255).astype(np.uint8))

    result.resize((1200, 2136), Image.LANCZOS).save(TARGET / 'city.webp', 'WEBP', quality=82, method=6)
    result.resize((150, 267), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5)).save(
        TARGET / 'city_blur.webp', 'WEBP', quality=60, method=6)
    for name in ('city.webp', 'city_blur.webp'):
        print(name, (TARGET / name).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
