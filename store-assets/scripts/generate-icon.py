#!/usr/bin/env python3
"""Render AiRemover extension icon (edge-to-edge gradient, vector shapes)."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "store-assets/icons/icon-master-512.png"

NAVY = (15, 40, 72)
TEAL = (32, 130, 145)
INK = (245, 248, 252)
LINE_MID = (220, 234, 242)
LINE_DIM = (200, 218, 228)
CORAL = (232, 106, 95)
CORAL_RING = (190, 72, 64)


def diagonal_gradient(size: int) -> np.ndarray:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, np.newaxis]
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)[np.newaxis, :]
    t = (x + y) * 0.5
    top = np.array(NAVY, dtype=np.float32)
    bottom = np.array(TEAL, dtype=np.float32)
    return ((1.0 - t)[..., np.newaxis] * top + t[..., np.newaxis] * bottom).astype(np.uint8)


def dist_map(size: int, cx: float, cy: float) -> np.ndarray:
    yy, xx = np.ogrid[:size, :size]
    return np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)


def capsule_mask(
    size: int,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    radius: float,
) -> np.ndarray:
    """Filled rounded capsule between two points."""
    yy, xx = np.ogrid[:size, :size]
    dx, dy = x1 - x0, y1 - y0
    length_sq = dx * dx + dy * dy
    if length_sq < 1e-6:
        return dist_map(size, x0, y0) <= radius
    t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / length_sq, 0.0, 1.0)
    px = x0 + t * dx
    py = y0 + t * dy
    return (xx - px) ** 2 + (yy - py) ** 2 <= radius**2


def paint_mask(rgb: np.ndarray, mask: np.ndarray, color: tuple[int, int, int]) -> None:
    rgb[mask] = color


def draw_icon(size: int = 512) -> Image.Image:
    cx, cy = size * 0.5, size * 0.46
    rgb = diagonal_gradient(size)
    s = size / 512.0
    outer_r = 120 * s
    inner_r = 88 * s
    dist = dist_map(size, cx, cy)

    ring = (dist <= outer_r) & (dist >= inner_r)
    paint_mask(rgb, ring, INK)

    img = Image.fromarray(rgb)
    draw = ImageDraw.Draw(img)
    bar_h = 16 * s
    gaps = 26 * s
    widths = (0.56, 0.42, 0.30)
    y_start = cy - gaps
    for i, frac in enumerate(widths):
        w = inner_r * 2 * frac
        x0 = cx - w / 2
        y = y_start + i * gaps
        color = INK if i == 0 else (LINE_MID if i == 1 else LINE_DIM)
        draw.rounded_rectangle(
            (x0, y - bar_h / 2, x0 + w, y + bar_h / 2),
            radius=bar_h / 2,
            fill=color,
        )

    rgb = np.array(img)

    angle = math.radians(44)
    hx = cx + math.cos(angle) * (outer_r - 1)
    hy = cy + math.sin(angle) * (outer_r - 1)
    ex = cx + math.cos(angle) * (outer_r + 58 * s)
    ey = cy + math.sin(angle) * (outer_r + 58 * s)
    handle = capsule_mask(size, hx, hy, ex, ey, 12 * s)
    paint_mask(rgb, handle, INK)

    badge_r = 16 * s
    bx, by = ex, ey
    badge = dist_map(size, bx, by) <= badge_r
    paint_mask(rgb, badge, CORAL)

    ring_badge = (dist_map(size, bx, by) <= badge_r) & (dist_map(size, bx, by) >= badge_r - 3 * s)
    paint_mask(rgb, ring_badge, CORAL_RING)

    # Slash through badge (without-AI hint)
    slash = capsule_mask(size, bx - 9 * s, by + 9 * s, bx + 9 * s, by - 9 * s, 2.5 * s)
    slash &= badge
    paint_mask(rgb, slash, INK)

    return Image.fromarray(rgb, mode="RGB")


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    icon = draw_icon(512)
    icon.save(OUT, optimize=True)
    print("wrote", OUT.relative_to(REPO))


if __name__ == "__main__":
    main()