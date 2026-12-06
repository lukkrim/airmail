"""Draws the app icons (home screen, favicon) into public/icons/.

The game's paper plane (the PLANE_ART stamp drawing in src/ui/theme.js) on
cream card stock, with an airmail-stripe border on the regular icons. The
"maskable" icon has no border and keeps the plane inside the middle 70%, since
Android crops it to a circle or squircle.

    python3 scripts/assets/make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'public' / 'icons'
CARD = (246, 239, 223)
RED = (196, 38, 46)
BLUE = (31, 79, 156)
INK = (35, 42, 59)
SS = 4  # drawn this many times bigger, then scaled down (smooth edges)

# the plane, in the stamp art's 48 × 36 box
PLANE = [
    ([(0, 20), (48, 0), (22, 36)], (255, 255, 255)),
    ([(22, 36), (48, 0), (26, 26)], (238, 241, 247)),
    ([(22, 36), (26, 26), (20, 30)], (217, 223, 233)),
]


def draw(size, border=True, plane_frac=0.62):
    S = size * SS
    im = Image.new('RGB', (S, S), CARD)
    d = ImageDraw.Draw(im)
    if border:
        band = int(S * 0.085)
        step = int(S * 0.11)
        for i in range(-S, 2 * S, step):  # diagonal red and blue stripes
            col = RED if (i // step) % 2 == 0 else BLUE
            d.polygon([(i, 0), (i + step * 0.55, 0), (i + step * 0.55 - S, S), (i - S, S)], fill=col)
        d.rectangle([band, band, S - band, S - band], fill=CARD)
    # plane, centred, a little up and rotated by the art itself
    w = S * plane_frac
    k = w / 48
    ox = (S - 48 * k) / 2 + S * 0.03
    oy = (S - 36 * k) / 2 - S * 0.02
    pt = lambda p: (ox + p[0] * k, oy + p[1] * k)
    # the dashed red flight line behind it: a gentle curve in three dashes
    def curve(t):  # quadratic from (-8, 30) through (0, 37) to (12, 33)
        x = (1 - t) ** 2 * -8 + 2 * (1 - t) * t * 0 + t * t * 12
        y = (1 - t) ** 2 * 30 + 2 * (1 - t) * t * 39 + t * t * 33
        return pt((x, y))
    wid = max(2, int(k * 1.5))
    for a0 in (0.0, 0.36, 0.72):
        seg = [curve(a0 + i * 0.22 / 6) for i in range(7)]
        d.line(seg, fill=RED, width=wid, joint='curve')
        for q in (seg[0], seg[-1]):
            d.ellipse([q[0] - wid / 2, q[1] - wid / 2, q[0] + wid / 2, q[1] + wid / 2], fill=RED)
    for poly, fill in PLANE:
        d.polygon([pt(p) for p in poly], fill=fill)
        d.line([pt(p) for p in poly + [poly[0]]], fill=INK, width=max(2, int(k * 1.3)), joint='curve')
    return im.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for s in (192, 512):
        draw(s).save(OUT / f'icon-{s}.png', optimize=True)
        draw(s, border=False, plane_frac=0.5).save(OUT / f'maskable-{s}.png', optimize=True)
    draw(180).save(OUT / 'apple-touch-icon.png', optimize=True)
    draw(64, border=True, plane_frac=0.7).save(OUT / 'favicon-64.png', optimize=True)
    print('icons written to', OUT)


if __name__ == '__main__':
    main()
