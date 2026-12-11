#!/usr/bin/env python3
"""Export Chrome Web Store icons from gemini-bulk-delete/icon-master-512.png."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

EXT = Path(__file__).resolve().parents[1]
REPO = EXT.parent
MASTER = EXT / "icons/icon-master-512.png"
STORE = REPO / "store-assets/icons"
BG = (15, 16, 22)


def flatten(rgb_a: Image.Image) -> Image.Image:
    if rgb_a.mode != "RGBA":
        return rgb_a.convert("RGB")
    base = Image.new("RGB", rgb_a.size, BG)
    base.paste(rgb_a, mask=rgb_a.split()[3])
    return base


def main() -> None:
    if not MASTER.is_file():
        raise SystemExit(f"Missing {MASTER}; run: python3 gemini-bulk-delete/scripts/generate-icon.py")

    master = Image.open(MASTER).convert("RGBA")
    if master.size != (512, 512):
        master = master.resize((512, 512), Image.Resampling.LANCZOS)

    STORE.mkdir(parents=True, exist_ok=True)
    names = (
        "gemini-bulk-delete-store-512.png",
        "gemini-bulk-delete-store-icon-128x128.png",
        "gemini-bulk-delete-store-128.png",
    )
    master.save(STORE / names[0], optimize=True)
    frame128 = master.resize((128, 128), Image.Resampling.LANCZOS)
    flat = flatten(frame128)
    flat.save(STORE / names[1], optimize=True)
    flat.save(STORE / names[2], optimize=True)
    for n in names:
        print("wrote", (STORE / n).relative_to(REPO))


if __name__ == "__main__":
    main()