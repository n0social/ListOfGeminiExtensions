#!/usr/bin/env python3
"""Gemini Bulk Delete — checked checkbox icon (procedural, not official Google artwork)."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT_MASTER = ROOT / "icons/icon-master-512.png"
ICONS = ROOT / "icons"

GEMINI_BG_TOP = (15, 16, 22)
GEMINI_BG_MID = (22, 38, 78)
GEMINI_BG_BOT = (48, 38, 92)
GEMINI_BLUE = (66, 133, 244)
GEMINI_VIOLET = (155, 114, 242)
GEMINI_CYAN = (168, 199, 250)  # #a8c7fa — sidebar checkmarks
GEMINI_CHECK = (138, 180, 255)
CHECKBOX_FACE = (32, 34, 44)
BORDER_OUTER = (100, 150, 255)


def gradient_bg(size: int) -> Image.Image:
    y = np.linspace(0.0, 1.0, size, dtype=np.float32)
    x = np.linspace(0.0, 1.0, size, dtype=np.float32)
    yy, xx = np.meshgrid(y, x, indexing="ij")
    t = xx * 0.35 + yy * 0.65
    t2 = np.clip((t - 0.35) / 0.65, 0.0, 1.0)
    a = np.array(GEMINI_BG_TOP, dtype=np.float32)
    m = np.array(GEMINI_BG_MID, dtype=np.float32)
    b = np.array(GEMINI_BG_BOT, dtype=np.float32)
    top_mid = (1.0 - t2)[..., np.newaxis] * a + t2[..., np.newaxis] * m
    bot = t[..., np.newaxis] * b * 0.35 + top_mid * (1.0 - t[..., np.newaxis] * 0.2)
    return Image.fromarray(np.clip(bot, 0, 255).astype(np.uint8), mode="RGB")


def lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(int(a + (b - a) * t) for a, b in zip(c1, c2))


def draw_gemini_border(
    draw: ImageDraw.ImageDraw, box: tuple[float, float, float, float], s: float, radius: float
) -> None:
    """Blue → violet stroke with a light inner highlight (matches Gemini UI accents)."""
    x0, y0, x1, y1 = box
    w = max(2, int(7 * s))
    draw.rounded_rectangle(box, radius=radius, outline=GEMINI_VIOLET, width=w)
    inset = w * 0.55
    inner = (x0 + inset, y0 + inset, x1 - inset, y1 - inset)
    draw.rounded_rectangle(
        inner,
        radius=radius - inset,
        outline=GEMINI_BLUE,
        width=max(1, int(4 * s)),
    )
    draw.rounded_rectangle(
        inner,
        radius=radius - inset,
        outline=GEMINI_CYAN,
        width=max(1, int(2 * s)),
    )


def draw_checkmark(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    scale: float,
    width: int,
) -> None:
    """Bold check centered on (cx, cy)."""
    w = scale
    p1 = (cx - 0.42 * w, cy + 0.02 * w)
    p2 = (cx - 0.08 * w, cy + 0.38 * w)
    p3 = (cx + 0.48 * w, cy - 0.34 * w)
    draw.line([p1, p2, p3], fill=GEMINI_CYAN, width=width, joint="curve")
    draw.line([p1, p2, p3], fill=GEMINI_CHECK, width=max(1, width - max(1, width // 4)), joint="curve")


def draw_icon(size: int = 512) -> Image.Image:
    s = size / 512.0
    img = gradient_bg(size)
    draw = ImageDraw.Draw(img)

    pad = 88 * s
    box = (pad, pad, size - pad, size - pad)
    radius = 44 * s

    # Soft outer glow
    glow_pad = 14 * s
    draw.rounded_rectangle(
        (
            box[0] - glow_pad,
            box[1] - glow_pad,
            box[2] + glow_pad,
            box[3] + glow_pad,
        ),
        radius=radius + 8 * s,
        fill=None,
        outline=(BORDER_OUTER[0], BORDER_OUTER[1], BORDER_OUTER[2], 40),
        width=max(1, int(10 * s)),
    )

    draw.rounded_rectangle(box, radius=radius, fill=CHECKBOX_FACE)

    inner = (box[0] + 6 * s, box[1] + 6 * s, box[2] - 6 * s, box[3] - 6 * s)
    draw_gemini_border(draw, inner, s, radius - 6 * s)

    cx = size / 2
    cy = size / 2 + 4 * s
    draw_checkmark(draw, cx, cy, 148 * s, max(2, int(28 * s)))

    # Subtle sparkle (Gemini accent) — top-right of checkbox
    sx = box[2] - 36 * s
    sy = box[1] + 32 * s
    for i, col in enumerate((GEMINI_BLUE, GEMINI_VIOLET, GEMINI_CYAN)):
        r = (10 - i * 2) * s
        ang = -math.pi / 4 + i * 0.4
        draw.ellipse(
            (sx + math.cos(ang) * 4 * s - r, sy + math.sin(ang) * 4 * s - r,
             sx + math.cos(ang) * 4 * s + r, sy + math.sin(ang) * 4 * s + r),
            fill=col,
        )

    return img


def export_all(master: Image.Image) -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    master.save(OUT_MASTER, optimize=True)
    for px, name in ((128, "icon128.png"), (48, "icon48.png"), (16, "icon16.png")):
        resized = master.resize((px, px), Image.Resampling.LANCZOS)
        if px <= 16:
            resized = master.resize((px, px), Image.Resampling.BOX)
        resized.save(ICONS / name, optimize=True)
        print("wrote", (ICONS / name).relative_to(ROOT.parent))


def main() -> None:
    export_all(draw_icon(512))


if __name__ == "__main__":
    main()