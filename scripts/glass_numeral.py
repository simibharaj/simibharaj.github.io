#!/usr/bin/env python3
"""Edition cover numerals, built from one fixed set of glass digits so every numeral matches.

Why this exists: numerals 01 to 07 were made as one matching set. A numeral made any other way
(a fresh image-model render, for example) comes out a different size, color strength and sharpness.
So new numerals are never rendered from scratch. They are assembled from the digits of the original
set, kept in scripts/glass/, and recolored by turning the hue only.

  python3 scripts/glass_numeral.py make 09 --left 300 --right 40   # writes work/glass-09.webp and work/glass-09-card.webp
  python3 scripts/glass_numeral.py check                           # measures every work/glass-NN.webp
  python3 scripts/glass_numeral.py sheet out.png 08 09 10          # side-by-side preview with 06 and 07

--left / --right are hue turns in degrees for the first and second digit (0 keeps the digit's own color).
check exits 1 when any numeral is outside the measured range of the original set.
"""
import os, sys, glob, argparse
import numpy as np
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIGITS = os.path.join(HERE, "glass")
WIDTH, GAP, DIGIT_H, PAD = 900, 6, 600, 5

# measured on the original set (01 to 07); a numeral outside these does not match the set
SPEC = {
    "fill_w": (0.93, 1.0),     # numeral spans the image edge to edge
    "fill_h": (0.93, 1.0),     # and top to bottom: no floor shadow, no empty margin
    "color":  (0.15, 0.34),    # pastel: mean saturation of the glass
    "sharp":  (5.0, 11.0),     # soft edges: mean edge strength inside the glass
    "bg":     (250, 255),      # pure white background
}

def _mask(a):
    return (255 - a.min(axis=2)) > 14

def trim(im):
    a = np.asarray(im.convert("RGB"))
    ys, xs = np.where(_mask(a))
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

def turn_hue(im, deg):
    if not deg:
        return im
    h, s, v = im.convert("HSV").split()
    h = h.point(lambda x: (x + int(round(deg * 255 / 360))) % 256)
    return Image.merge("HSV", (h, s, v)).convert("RGB")

def digit(d):
    """One digit from the fixed set. 8 and 9 are not in the set, so they are built from its own glass."""
    d = str(d)
    if d == "8":   # the 3, mirrored around its spine
        three = digit("3"); w, h = three.size
        right = three.crop((int(w * .46), 0, w, h))
        e = Image.new("RGB", (right.width * 2, h), (255, 255, 255))
        e.paste(ImageOps.mirror(right), (0, 0)); e.paste(right, (right.width, 0))
        return trim(e)
    if d == "9":   # the 6, turned upside down, relit so the light still comes from above
        return trim(ImageOps.flip(ImageOps.mirror(digit("6"))))
    return trim(Image.open(os.path.join(DIGITS, d + ".webp")).convert("RGB"))

def compose(number, left=0, right=0):
    parts = [turn_hue(digit(c), deg) for c, deg in zip(str(number).zfill(2), (left, right))]
    parts = [trim(p) for p in parts]
    parts = [p.resize((max(1, round(p.width * DIGIT_H / p.height)), DIGIT_H), Image.LANCZOS) for p in parts]
    can = Image.new("RGB", (sum(p.width for p in parts) + GAP * (len(parts) - 1), DIGIT_H), (255, 255, 255))
    x = 0
    for p in parts:
        can.paste(p, (x, 0)); x += p.width + GAP
    w = WIDTH - 2 * PAD; can = can.resize((w, round(can.height * w / can.width)), Image.LANCZOS)
    out = Image.new("RGB", (WIDTH, can.height + 2 * PAD), (255, 255, 255)); out.paste(can, (PAD, PAD))
    return out

CARD_W, CARD_H, CARD_NUM_H, CARD_TOP = 1000, 760, 468, 156   # the roomy version used on cards: same numeral, same height every edition

def card(numeral):
    """The numeral centered on a white 1000x760 card, always 468px tall, so every edition's card matches."""
    t = trim(numeral); t = t.resize((round(t.width * CARD_NUM_H / t.height), CARD_NUM_H), Image.LANCZOS)
    out = Image.new("RGB", (CARD_W, CARD_H), (255, 255, 255)); out.paste(t, ((CARD_W - t.width) // 2, CARD_TOP))
    return out

CARD_SPEC = dict(SPEC, fill_w=(0.55, 0.80), fill_h=(0.60, 0.63), color=(0.13, 0.34))

def measure(im):
    im = im.convert("RGB"); a = np.asarray(im).astype(np.float32); m = _mask(a.astype(np.uint8))
    ys, xs = np.where(m); H, W = m.shape
    hsv = np.asarray(im.convert("HSV")).astype(np.float32)
    g = a.mean(axis=2); gy, gx = np.gradient(g)
    corners = np.concatenate([a[:6, :6].ravel(), a[:6, -6:].ravel()])
    return {
        "fill_w": round((xs.max() - xs.min() + 1) / W, 3),
        "fill_h": round((ys.max() - ys.min() + 1) / H, 3),
        "color":  round(float((hsv[..., 1][m] / 255).mean()), 3),
        "sharp":  round(float(np.hypot(gx, gy)[m].mean()), 2),
        "bg":     round(float(corners.mean()), 1),
    }

def problems(path):
    v = measure(Image.open(path)); spec = CARD_SPEC if path.endswith("-card.webp") else SPEC
    return v, [f"{k} {v[k]} outside {lo} to {hi}" for k, (lo, hi) in spec.items() if not lo <= v[k] <= hi]

def check():
    bad = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "work", "glass-[0-9][0-9]*.webp"))):
        v, p = problems(f)
        print(("FAIL " if p else "ok   ") + os.path.basename(f), v, ("| " + "; ".join(p)) if p else "")
        bad += bool(p)
    return bad

def sheet(out, numbers, pairs):
    row = [Image.open(os.path.join(ROOT, "work", f"glass-{n}.webp")).convert("RGB") for n in ("06", "07")]
    row += [compose(n, *pairs.get(n, (0, 0))) for n in numbers]
    H = 250; row = [i.resize((round(i.width * H / i.height), H), Image.LANCZOS) for i in row]
    can = Image.new("RGB", (sum(i.width for i in row) + 16 * (len(row) + 1), H + 28), (255, 255, 255)); x = 16
    for i in row:
        can.paste(i, (x, 14)); x += i.width + 16
    can.save(out)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["make", "check", "sheet"]); ap.add_argument("args", nargs="*")
    ap.add_argument("--left", type=float, default=0); ap.add_argument("--right", type=float, default=0); ap.add_argument("--out")
    o = ap.parse_args()
    if o.cmd == "check":
        sys.exit(1 if check() else 0)
    if o.cmd == "make":
        n = o.args[0].zfill(2); out = o.out or os.path.join(ROOT, "work", f"glass-{n}.webp")
        im = compose(n, o.left, o.right); im.save(out, "WEBP", quality=90, method=6)
        outs = [out]
        if not o.out:
            outs.append(os.path.join(ROOT, "work", f"glass-{n}-card.webp")); card(im).save(outs[-1], "WEBP", quality=90, method=6)
        bad = 0
        for f in outs:
            v, p = problems(f); print(f, v, p or "matches the set"); bad += bool(p)
        sys.exit(1 if bad else 0)
    if o.cmd == "sheet":
        sheet(o.args[0], o.args[1:], {}); print(o.args[0])
