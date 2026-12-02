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


def flatten_opaque(rgb_a: Image.Image, background: tuple[int, int, int] = (24, 42, 62)) -> Image.Image:
    """Chrome Web Store store icon: 128×128 RGB (no transparency)."""
    if rgb_a.mode != "RGBA":
        return rgb_a.convert("RGB")
    base = Image.new("RGB", rgb_a.size, background)
    base.paste(rgb_a, mask=rgb_a.split()[3])
    return base


def save_store_icon_128(frame_rgba: Image.Image, path: Path) -> None:
    if frame_rgba.size != (128, 128):
        raise ValueError(f"store icon must be 128×128, got {frame_rgba.size}")
    store_rgb = flatten_opaque(frame_rgba)
    assert store_rgb.size == (128, 128)
    store_rgb.save(path, format="PNG", optimize=True)
    # Fail the build if dimensions drift after save.
    with Image.open(path) as check:
        if check.size != (128, 128):
            raise ValueError(f"written store icon is {check.size}, expected 128×128")


def export_sizes(master: Image.Image) -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    EXT_DIR.mkdir(parents=True, exist_ok=True)

    master.save(STORE_DIR / "icon-master-512.png", optimize=True)
    master.save(STORE_DIR / "chrome-store-icon-512.png", optimize=True)

    frame_128 = master.resize((128, 128), Image.Resampling.LANCZOS)
    store_paths = [
        STORE_DIR / "chrome-store-icon-128.png",
        STORE_DIR / "store-icon-128x128.png",
    ]
    for path in store_paths:
        save_store_icon_128(frame_128, path)
        print("wrote", path.relative_to(REPO), "(128×128 RGB, Web Store)")

    frame_128.save(EXT_DIR / "icon128.png", optimize=True)
    print("wrote", (EXT_DIR / "icon128.png").relative_to(REPO))

    for px, paths in [(48, [EXT_DIR / "icon48.png"]), (16, [EXT_DIR / "icon16.png"])]:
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