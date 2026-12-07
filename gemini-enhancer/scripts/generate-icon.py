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

# Gemini-forward (blue + multicolor sparkle; not official Google artwork)
GEMINI_BG_TOP = (19, 19, 20)
GEMINI_BG_BOT = (26, 44, 92)
GEMINI_BLUE = (66, 133, 244)
GEMINI_BLUE_DEEP = (25, 103, 210)
GEMINI_CYAN = (46, 191, 220)
GEMINI_VIOLET = (155, 114, 242)
GEMINI_CORAL = (234, 67, 53)
GEMINI_AMBER = (251, 188, 4)
PANEL_LEFT = (241, 243, 247)
PANEL_RIGHT_TOP = (88, 150, 255)
PANEL_RIGHT_BOT = (41, 98, 210)
FRAME = (100, 165, 255)
LINK = GEMINI_BLUE
LINK_MUTED = (140, 180, 250)
STAR_COLORS = (GEMINI_BLUE, GEMINI_CYAN, GEMINI_VIOLET, GEMINI_CORAL)
COMPOSER = (32, 48, 80)


def gradient(size: int) -> np.ndarray:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)
    yy, xx = np.meshgrid(y, x, indexing="ij")
    t = xx * 0.2 + yy * 0.8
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


def star_arm_polygon(
    cx: float, cy: float, r_outer: float, r_inner: float, arm_index: int, n: int = 4
):
    """One point of an n-point star, for per-arm fills."""
    base = -math.pi / 2 + arm_index * (2 * math.pi / n)
    half = math.pi / n
    return [
        (cx, cy),
        (cx + math.cos(base - half) * r_inner, cy + math.sin(base - half) * r_inner),
        (cx + math.cos(base) * r_outer, cy + math.sin(base) * r_outer),
        (cx + math.cos(base + half) * r_inner, cy + math.sin(base + half) * r_inner),
    ]


def draw_gemini_sparkle(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float) -> None:
    r_outer = 28 * s
    r_inner = 11 * s
    draw.ellipse(
        (cx - 34 * s, cy - 34 * s, cx + 34 * s, cy + 34 * s),
        fill=(18, 32, 68),
        outline=GEMINI_BLUE,
        width=max(2, int(3 * s)),
    )
    for i, color in enumerate(STAR_COLORS):
        draw.polygon(star_arm_polygon(cx, cy, r_outer, r_inner, i), fill=color)
    draw.polygon(star_arm_polygon(cx, cy, r_outer * 0.55, r_inner * 0.55, 0), fill=(255, 255, 255))


def draw_icon(size: int = 512) -> Image.Image:
    s = size / 512.0
    img = Image.fromarray(gradient(size))
    draw = ImageDraw.Draw(img)

    pad = 48 * s
    draw.rounded_rectangle(
        (pad, pad, size - pad, size - pad),
        radius=52 * s,
        fill=(20, 26, 46),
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
    ay = (iy0 + iy1) / 2 - 10 * s
    draw_gemini_sparkle(draw, ax, ay, s)
    draw.line(
        [(ax - 16 * s, ay + 44 * s), (ax + 16 * s, ay + 44 * s)],
        fill=COMPOSER,
        width=max(2, int(4 * s)),
    )

    draw.line(
        [(mid, iy0 + 8 * s), (mid, iy1 - 8 * s)],
        fill=GEMINI_AMBER,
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
    store128 = master.resize((128, 128), Image.Resampling.LANCZOS)
    store128.save(STORE / "insearch-chat-store-128.png", optimize=True)
    store128.save(STORE / "insearch-chat-store-icon-128x128.png", optimize=True)
    master.save(STORE / "insearch-chat-store-512.png", optimize=True)
    print("wrote store-assets/insearch-chat-store-*.png")


def main() -> None:
    export_all(draw_icon(512))


if __name__ == "__main__":
    main()