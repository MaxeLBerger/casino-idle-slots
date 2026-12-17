"""
Stellt die schwarzen Hintergründe der Icons frei (echter Alphakanal).

Verfahren wie bei den Gebäuden: Nur der mit dem Bildrand zusammenhängende,
fast schwarze Bereich wird transparent, dunkle Flächen im Motiv bleiben deckend.
Danach wird der Rand um 1 px zurückgenommen (kein dunkler Saum auf hellem Grund)
und leicht weichgezeichnet.

Aufruf (aus dem Repo-Root, braucht Pillow, numpy, scipy):
    python scripts/cutout-icons.py            # alle Icons aus ICON_FILES
    python scripts/cutout-icons.py ranks      # nur ein Ordner

Quelle ist immer assets-source/icons/<ordner>/<name>.webp (die Originale mit
schwarzem Grund). Fehlt sie, wird sie beim ersten Lauf aus public/assets kopiert.
Ergebnis: public/assets/<ordner>/<name>.webp mit Alpha.
"""
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
THRESHOLD = 36  # größter Farbkanal, bis zu dem ein Randpixel als Hintergrund gilt

# Einzelne Icons mit dunklem Motiv (schwarzer Anzug) brauchen eine engere Schwelle.
THRESHOLD_OVERRIDES = {'ui_worker_elegant.webp': 12}

# Ordner -> Dateien. Flächige Bedienfelder (tooltip_panel, notification_toast,
# toggle_on) bleiben absichtlich draußen: sie sind kein Icon, sondern ein Kasten.
ICON_FILES = {
    'ranks': None,  # None = alle Dateien im Ordner
    'ui_items': None,
    'slots': ['jackpot.webp', 'scatter_galaxy_chip.webp', 'bonus_vault_door.webp'],  # als Erfolgs-Icons genutzt
    'actions': ['action_spin_button.webp', 'action_autospintoggle.webp', 'action_loading_spinner.webp'],
}


def cut(src: Path, dst: Path, threshold: int = THRESHOLD) -> float:
    rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.uint8)
    dark = rgb.max(axis=2) <= threshold
    labels, _ = ndimage.label(dark)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    bg = np.isin(labels, border[border > 0])
    fg = ndimage.binary_erosion(~bg, iterations=1)
    alpha = ndimage.gaussian_filter(fg.astype(np.float32), 0.6)
    alpha = np.clip((alpha - 0.15) / 0.7, 0, 1)
    out = np.dstack([rgb, (alpha * 255).round().astype(np.uint8)])
    Image.fromarray(out).save(dst, 'WEBP', quality=80, alpha_quality=80, method=6)
    return float(bg.mean())


def main() -> None:
    only = sys.argv[1] if len(sys.argv) > 1 else None
    for folder, names in ICON_FILES.items():
        if only and only != folder:
            continue
        live = ROOT / 'public' / 'assets' / folder
        keep = ROOT / 'assets-source' / 'icons' / folder
        keep.mkdir(parents=True, exist_ok=True)
        for f in sorted(live.glob('*.webp')) if names is None else [live / n for n in names]:
            orig = keep / f.name
            if not orig.exists():
                shutil.copy2(f, orig)
            share = cut(orig, f, THRESHOLD_OVERRIDES.get(f.name, THRESHOLD))
            print(f'{folder}/{f.name}: {share:.0%} transparent, {f.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
