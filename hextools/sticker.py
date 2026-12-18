#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.15"
# dependencies = [
#     "matplotlib>=3.11",
#     "pyfonts>=1.4",
#     "resvg-py>=0.5",
# ]
#
# [tool.uv]
# exclude-newer = "2026-12-18T00:00:00Z"
# ///
"""Render the einbuergerungstest hex sticker to ``docs/images/logo.png``.

The layout reproduces what R's ``hexSticker::sticker()`` drew (ggplot2 with
showtext), so every constant below is one of its arguments or defaults:
a 43.9 x 50.8 mm canvas at 600 dpi, a hexagon of radius 1 centred on (1, 1)
in data units, and text sized in ggplot2 millimetres.
"""

import io
import math
from itertools import accumulate
from pathlib import Path

import matplotlib as mpl
import matplotlib.pyplot as plt
from matplotlib.font_manager import findfont, get_font
from matplotlib.ft2font import LoadFlags
from matplotlib.patches import PathPatch, RegularPolygon
from matplotlib.path import Path as GlyphPath
from matplotlib.textpath import text_to_path
from matplotlib.transforms import Affine2D
from pyfonts import load_font, load_google_font
from resvg_py import svg_to_bytes
lazy from matplotlib.font_manager import FontProperties

HERE = Path(__file__).parent
OUTPUT = HERE.parent / "docs" / "images" / "logo.png"
ALLER_URL = (
    "https://raw.githubusercontent.com/GuangchuangYu/hexSticker/"
    "579314eed7e94335ef1c2393038985bee4186527/inst/fonts/Aller/Aller_Rg.ttf"
)

DPI = 600
WIDTH, HEIGHT = 43.9 / 25.4, 50.8 / 25.4  # inches
GG_PT = 72.27 / 25.4  # ggplot2's points per millimetre
# hexSticker's 1.2 mm border, as R line widths (1/96 inch) in points.
BORDER = 1.2 * GG_PT * 72 / 96
# Axis limits extend 1.068 radii from the centre (hexSticker's theme).
MARGIN = 1.02 + 1.2 * 0.04
# A plot.margin of -0.2 lines (14.4 pt each) pushes the panel past the left
# and bottom edges of the canvas, so the sticker sits slightly off-centre.
BLEED = 0.2 * 14.4 / 72
PANEL_HEIGHT = HEIGHT + BLEED
PANEL_WIDTH = PANEL_HEIGHT * math.sqrt(3) / 2
PX_PER_UNIT = PANEL_HEIGHT * DPI / (2 * MARGIN)


def label(
    text: str,
    font: FontProperties,
    size: float,
    xy: tuple[float, float],
    angle: float = 0,
    flags: LoadFlags = LoadFlags.FORCE_AUTOHINT,
) -> GlyphPath:
    """Return unkerned glyph outlines for *text*, centred on *xy*.

    showtext renders a ggplot2 ``size`` in millimetres at 96 dpi. FreeType
    rounds that size to whole pixels, and showtext places each glyph at its
    whole-pixel advance at the rounded size, but centres the string on the sum
    of the hinted advances at the exact size and vertically on the height of
    "M". *flags* picks how the advances are hinted: matplotlib's FreeType
    autohinter reproduces showtext's advances at title sizes, while small text
    matches better with plain rounded advances (``LoadFlags.NO_AUTOHINT``).
    Drawing outlines rather than text keeps matplotlib's own hinting and
    ink-box alignment out of the result. The path is in data units, rotated by
    *angle* degrees around *xy*.
    """
    em_px = size * GG_PT * 96 / 72
    ft = get_font(findfont(font))
    ft.set_size(em_px, 72)
    width = sum(ft.load_char(ord(c)).horiAdvance for c in text) / 64 / em_px  # ems
    cap_height = ft.load_char(ord("M"), LoadFlags.NO_SCALE).bbox[3] / ft.units_per_EM
    ft.set_size(round(em_px), 72)
    advances = [ft.load_char(ord(c), flags).horiAdvance / 64 / em_px for c in text]
    scale = text_to_path.FONT_SCALE  # path units per em
    glyphs = []
    for char, origin in zip(text, accumulate(advances, initial=0), strict=False):
        verts, codes = text_to_path.get_text_path(font, char)
        shift = Affine2D().translate(origin * scale, 0)
        glyphs.append(shift.transform_path(GlyphPath(verts, codes)))
    to_data = (
        Affine2D()
        .translate(-width / 2 * scale, -cap_height / 2 * scale)
        .scale(em_px / PX_PER_UNIT / scale)
        .rotate_deg(angle)
        .translate(*xy)
    )
    return to_data.transform_path(GlyphPath.make_compound_path(*glyphs))


def hexagon(facecolor: str, edgecolor: str, zorder: float = 1) -> RegularPolygon:
    """Return hexSticker's pointy-top hexagon of radius 1 around (1, 1)."""
    return RegularPolygon(
        (1, 1),
        6,
        radius=1,
        facecolor=facecolor,
        edgecolor=edgecolor,
        linewidth=BORDER,
        joinstyle="round",
        zorder=zorder,
    )


def main() -> None:
    """Draw the sticker and save it as a transparent PNG."""
    mpl.use("agg")
    fig = plt.figure(figsize=(WIDTH, HEIGHT), dpi=DPI)
    left = (WIDTH - BLEED - PANEL_WIDTH) / 2
    ax = fig.add_axes(
        (
            left / WIDTH,
            -BLEED / HEIGHT,
            PANEL_WIDTH / WIDTH,
            PANEL_HEIGHT / HEIGHT,
        )
    )
    ax.set_xlim(1 - math.sqrt(3) / 2 * MARGIN, 1 + math.sqrt(3) / 2 * MARGIN)
    ax.set_ylim(1 - MARGIN, 1 + MARGIN)
    ax.set_axis_off()

    ax.add_patch(hexagon("white", "none"))
    # The artwork fills a 1.3-unit-wide box centred on (1, 0.83). magick read
    # the SVG at 192 dpi, twice its 96-dpi size, so rasterise it the same way.
    png = svg_to_bytes(svg_path=str(HERE / "data.svg"), zoom=192 / 96)
    image = plt.imread(io.BytesIO(png))
    width = 1.3
    height = width * image.shape[0] / image.shape[1]
    ax.imshow(
        image,
        extent=(1 - width / 2, 1 + width / 2, 0.83 - height / 2, 0.83 + height / 2),
        aspect="auto",
        zorder=1.5,
    )
    ax.add_patch(hexagon("none", "#14584d", zorder=2))

    title = label("einbuergerungstest", load_google_font("Rubik"), 24, (1, 1.42))
    ax.add_patch(PathPatch(title, color="#201d18", linewidth=0))
    # Centre the URL on the lower-right edge, inset from the border by
    # hexSticker's default URL distance.
    edge = math.pi / 6
    inset = 0.08 * math.cos(edge)
    xy = (1 + math.sqrt(3) / 4 - inset * math.sin(edge), 0.25 + inset * math.cos(edge))
    url = label(
        "indrapatil.com/einbuergerungstest",
        load_font(ALLER_URL),
        8,
        xy,
        angle=30,
        flags=LoadFlags.NO_AUTOHINT,
    )
    ax.add_patch(PathPatch(url, color="#BEBEBE", linewidth=0))  # R's "grey"
    fig.savefig(OUTPUT, dpi=DPI, transparent=True)


if __name__ == "__main__":
    main()
