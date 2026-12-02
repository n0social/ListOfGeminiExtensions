#!/usr/bin/env python3
"""Export extension + Chrome Web Store icons from a square master PNG/JPEG."""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageFilter

REPO = Path(__file__).resolve().parents[2]
DEFAULT_MASTER = REPO / "store-assets/icons/icon-master-512.png"
STORE_DIR = REPO / "store-assets/icons"
EXT_DIR = REPO / "extension/icons"


def load_master(path: Path, size: int = 512) -> Image.Image:
    img = Image.open(path).convert("RGBA")
    if img.size != (size, size):
        img = img.resize((size, size), Image.Resampling.LANCZOS)
    return img


def export_sizes(master: Image.Image) -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    EXT_DIR.mkdir(parents=True, exist_ok=True)

    master.save(STORE_DIR / "icon-master-512.png", optimize=True)
    master.save(STORE_DIR / "chrome-store-icon-512.png", optimize=True)

    targets = {
        128: [
            STORE_DIR / "chrome-store-icon-128.png",
            EXT_DIR / "icon128.png",
        ],
        48: [EXT_DIR / "icon48.png"],
        16: [EXT_DIR / "icon16.png"],
    }

    for px, paths in targets.items():
        frame = master.resize((px, px), Image.Resampling.LANCZOS)
        if px <= 24:
            frame = frame.filter(ImageFilter.SHARPEN)
        for path in paths:
            frame.save(path, optimize=True)
            print("wrote", path.relative_to(REPO))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "master",
        nargs="?",
        type=Path,
        default=DEFAULT_MASTER,
        help="Square master image (default: store-assets/icons/icon-master-512.png)",
    )
    args = parser.parse_args()
    if not args.master.is_file():
        raise SystemExit(f"Master not found: {args.master}")
    export_sizes(load_master(args.master))
    print("Done.")


if __name__ == "__main__":
    main()