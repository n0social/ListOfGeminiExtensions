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

# Gemini-adjacent palette (readable at 16px; not official Google artwork)
GEMINI_BG_TOP = (19, 19, 20)  # ~#131314
GEMINI_BG_BOT = (36, 42, 88)  # deep blue-violet
GEMINI_BLUE = (66, 133, 244)  # #4285F4
GEMINI_VIOLET = (155, 114, 242)  # #9B72F2
GEMINI_TEAL = (52, 168, 170)  # accent sparkle edge
PANEL_LEFT = (241, 243, 247)
PANEL_RIGHT_TOP = (72, 92, 180)
PANEL_RIGHT_BOT = (110, 75, 185)
FRAME = (90, 110, 200)
LINK = GEMINI_BLUE
LINK_MUTED = (140, 170, 235)
INK = (255, 255, 255)
SPARK_CORE = (255, 255, 255)
SPARK_GLOW = (200, 185, 255)
COMPOSER = (48, 52, 72)


def gradient(size: int) -> np.ndarray:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)
    yy, xx = np.meshgrid(y, x, indexing="ij")
    t = xx * 0.25 + yy * 0.75
    a = np.array(GEMINI_BG_TOP, dtype=np.float32)
    b = np.array(GEMINI_BG_BOT, dtype=np.float32)
    return ((1.0 - t)[..., np.newaxis] * a + t[..., np.newaxis] * b).astype(np.uint8)


def panel_right_gradient(w: int, h: int) -> Image.Image:
    y = np.linspace(0.0, 1.0, h, dtype=np.float32)
    a = np.array(PANEL_RIGHT_TOP, dtype=np.float32)
    b = np.array(PANEL_RIGHT_BOT, dtype=np.float32)
    rows = ((1.0 - y)[..., np.newaxis] * a + y[..., np.newaxis] * b).astype(np.uint8)
    rows = np.tile(rows, (w, 1, 1)).transpose(1, 0, 2)
    return Image.fromarray(rows, mode="RGB")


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
        fill=(22, 24, 38),
        outline=FRAME,
        width=max(1, int(2 * s)),
    )

    split = 0.58
    ix0, iy0 = pad + 22 * s, pad + 22 * s
    ix1, iy1 = size - pad - 22 * s, size - pad - 22 * s
    mid = ix0 + (ix1 - ix0) * split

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

    rx0, ry0 = int(mid + 6 * s), int(iy0)
    rx1, ry1 = int(ix1), int(iy1)
    panel = panel_right_gradient(rx1 - rx0, ry1 - ry0)
    mask = Image.new("L", (rx1 - rx0, ry1 - ry0), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, rx1 - rx0 - 1, ry1 - ry0 - 1),
        radius=int(16 * s),
        fill=255,
    )
    img.paste(panel, (rx0, ry0), mask)

    ax = (mid + ix1) / 2
    ay = (iy0 + iy1) / 2 - 12 * s
    outer = 50 * s
    draw.ellipse(
        (ax - outer, ay - outer, ax + outer, ay + outer),
        fill=(58, 72, 148),
        outline=GEMINI_VIOLET,
        width=max(2, int(3 * s)),
    )
    inner_glow = star_polygon(ax, ay, 26 * s, 11 * s)
    draw.polygon(inner_glow, fill=SPARK_GLOW)
    draw.polygon(star_polygon(ax, ay, 22 * s, 9 * s), fill=SPARK_CORE)
    draw.line(
        [(ax - 16 * s, ay + 40 * s), (ax + 16 * s, ay + 40 * s)],
        fill=COMPOSER,
        width=max(2, int(4 * s)),
    )

    draw.line(
        [(mid, iy0 + 8 * s), (mid, iy1 - 8 * s)],
        fill=GEMINI_TEAL,
        width=max(1, int(2 * s)),
    )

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
    master.resize((128, 128), Image.Resampling.LANCZOS).save(
        STORE / "insearch-chat-store-128.png",
        optimize=True,
    )
    master.save(STORE / "insearch-chat-store-512.png", optimize=True)
    print("wrote store-assets/insearch-chat-store-*.png")


def main() -> None:
    export_all(draw_icon(512))


if __name__ == "__main__":
    main()