#!/usr/bin/env python3
"""Gemini Enhancer icon — purple gradient, sparkle accent."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT_MASTER = ROOT / "icons/icon-master-512.png"
ICONS = ROOT / "icons"

DEEP = (45, 28, 82)
VIOLET = (118, 82, 210)
INK = (248, 245, 255)
SPARK = (255, 210, 120)
SPARK_CORE = (255, 235, 190)


def gradient(size: int) -> np.ndarray:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, np.newaxis]
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)[np.newaxis, :]
    t = (x * 0.35 + y * 0.65)
    a = np.array(DEEP, dtype=np.float32)
    b = np.array(VIOLET, dtype=np.float32)
    return ((1.0 - t)[..., np.newaxis] * a + t[..., np.newaxis] * b).astype(np.uint8)


def dist_map(size: int, cx: float, cy: float) -> np.ndarray:
    yy, xx = np.ogrid[:size, :size]
    return np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)


def star_points(cx, cy, r_outer, r_inner, n=4):
    pts = []
    for i in range(n * 2):
        angle = math.pi / 2 + i * math.pi / n
        r = r_outer if i % 2 == 0 else r_inner
        pts.append((cx + math.cos(angle) * r, cy - math.sin(angle) * r))
    return pts


def draw_icon(size: int = 512) -> Image.Image:
    cx, cy = size * 0.5, size * 0.48
    s = size / 512.0
    rgb = gradient(size)
    img = Image.fromarray(rgb)
    draw = ImageDraw.Draw(img)

    # Chat bubble
    bx0, by0 = cx - 118 * s, cy - 72 * s
    bx1, by1 = cx + 118 * s, cy + 52 * s
    draw.rounded_rectangle((bx0, by0, bx1, by1), radius=28 * s, fill=INK)
    tail = [
        (cx - 22 * s, by1 - 2),
        (cx - 52 * s, by1 + 36 * s),
        (cx + 8 * s, by1 - 2),
    ]
    draw.polygon(tail, fill=INK)

    # Sparkle (enhance)
    for i, frac in enumerate((0.62, 0.48, 0.34)):
        w = 120 * s * frac
        y = cy - 20 * s + i * 22 * s
        draw.rounded_rectangle(
            (cx - w / 2, y - 5 * s, cx + w / 2, y + 5 * s),
            radius=5 * s,
            fill=(210, 198, 235) if i else (90, 62, 150),
        )

    rgb = np.array(img)
    spark_cx, spark_cy = cx + 92 * s, cy - 86 * s
    mask = dist_map(size, spark_cx, spark_cy) <= 20 * s
    rgb[mask] = SPARK
    inner = dist_map(size, spark_cx, spark_cy) <= 10 * s
    rgb[inner] = SPARK_CORE

    img = Image.fromarray(rgb, "RGB")
    draw = ImageDraw.Draw(img)
    draw.polygon(
        star_points(spark_cx, spark_cy - 2 * s, 12 * s, 5 * s, n=4),
        fill=(140, 90, 50),
    )
    return img


def export_all(master: Image.Image) -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    master.save(OUT_MASTER, optimize=True)
    for px, name in ((128, "icon128.png"), (48, "icon48.png"), (16, "icon16.png")):
        master.resize((px, px), Image.Resampling.LANCZOS).save(ICONS / name, optimize=True)
        print("wrote", (ICONS / name).relative_to(ROOT.parent))


def main() -> None:
    export_all(draw_icon(512))


if __name__ == "__main__":
    main()