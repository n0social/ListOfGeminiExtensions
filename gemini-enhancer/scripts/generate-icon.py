#!/usr/bin/env python3
"""Insearch Chat — split SERP + AI Mode storefront icon (procedural, no AI art)."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT_MASTER = ROOT / "icons/icon-master-512.png"
ICONS = ROOT / "icons"
STORE = ROOT.parent / "store-assets/icons"

# Indigo split — readable at 16px
BG_TOP = (32, 22, 58)
BG_BOT = (72, 48, 138)
PANEL_LEFT = (238, 242, 248)
PANEL_RIGHT = (108, 76, 198)
LINK = (26, 78, 218)
LINK_MUTED = (120, 168, 240)
INK = (255, 255, 255)
SPARK = (255, 214, 130)
SPARK_LINE = (55, 38, 95)


def gradient(size: int) -> np.ndarray:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)
    yy, xx = np.meshgrid(y, x, indexing="ij")
    t = xx * 0.35 + yy * 0.65
    a = np.array(BG_TOP, dtype=np.float32)
    b = np.array(BG_BOT, dtype=np.float32)
    return ((1.0 - t)[..., np.newaxis] * a + t[..., np.newaxis] * b).astype(np.uint8)


def star_polygon(cx: float, cy: float, r_outer: float, r_inner: float, n: int = 4):
    pts = []
    for i in range(n * 2):
        ang = -math.pi / 2 + i * math.pi / n
        r = r_outer if i % 2 == 0 else r_inner
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


def draw_icon(size: int = 512) -> Image.Image:
    s = size / 512.0
    img = Image.fromarray(gradient(size))
    draw = ImageDraw.Draw(img)

    pad = 48 * s
    draw.rounded_rectangle(
        (pad, pad, size - pad, size - pad),
        radius=52 * s,
        fill=(28, 20, 50),
        outline=(120, 100, 160),
        width=max(1, int(2 * s)),
    )

    split = 0.58
    ix0, iy0 = pad + 22 * s, pad + 22 * s
    ix1, iy1 = size - pad - 22 * s, size - pad - 22 * s
    mid = ix0 + (ix1 - ix0) * split

    # Left — web results
    draw.rounded_rectangle((ix0, iy0, mid - 6 * s, iy1), radius=16 * s, fill=PANEL_LEFT)
    for i, (w, color) in enumerate(
        ((0.82, LINK), (0.64, LINK_MUTED), (0.48, LINK_MUTED), (0.36, LINK))
    ):
        y = iy0 + 52 * s + i * 28 * s
        wpx = (mid - ix0 - 36 * s) * w
        draw.rounded_rectangle(
            (ix0 + 18 * s, y, ix0 + 18 * s + wpx, y + 8 * s),
            radius=4 * s,
            fill=color,
        )

    # Right — AI panel
    draw.rounded_rectangle((mid + 6 * s, iy0, ix1, iy1), radius=16 * s, fill=PANEL_RIGHT)
    ax = (mid + ix1) / 2
    ay = (iy0 + iy1) / 2 - 8 * s
    draw.ellipse(
        (ax - 46 * s, ay - 46 * s, ax + 46 * s, ay + 46 * s),
        fill=(88, 58, 168),
        outline=INK,
        width=max(2, int(3 * s)),
    )
    draw.polygon(star_polygon(ax, ay, 22 * s, 9 * s), fill=SPARK)
    draw.line(
        [(ax - 14 * s, ay + 38 * s), (ax + 14 * s, ay + 38 * s)],
        fill=SPARK_LINE,
        width=max(2, int(4 * s)),
    )

    # Subtle divider glow
    draw.line([(mid, iy0 + 8 * s), (mid, iy1 - 8 * s)], fill=(180, 170, 210), width=max(1, int(2 * s)))

    return img


def export_all(master: Image.Image) -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    STORE.mkdir(parents=True, exist_ok=True)
    master.save(OUT_MASTER, optimize=True)
    sizes = (
        (128, "icon128.png"),
        (48, "icon48.png"),
        (16, "icon16.png"),
    )
    for px, name in sizes:
        master.resize((px, px), Image.Resampling.LANCZOS).save(ICONS / name, optimize=True)
        print("wrote", (ICONS / name).relative_to(ROOT.parent))
    # Chrome Web Store / marketing
    master.resize((128, 128), Image.Resampling.LANCZOS).save(
        STORE / "insearch-chat-store-128.png", optimize=True
    )
    master.save(STORE / "insearch-chat-store-512.png", optimize=True)
    print("wrote store-assets/insearch-chat-store-*.png")


def main() -> None:
    export_all(draw_icon(512))


if __name__ == "__main__":
    main()