"""Builds assets/contours.svg: a seamless tile of flowing lines for the page background.

The height is a gentle slope plus smooth random hills (low-pass filtered noise, so it
wraps at the edges). Tracing it with marching squares gives evenly spaced lines that run
across the page and bend, fold and loop around the hills, a cross between a racing line
and a survey map. Every fifth line is a thicker "index" line, and the hilltops get a
small crosshair mark that echoes the GRID cursor.

Usage:  python source/build_contours.py [seed]
Change the seed for a different landscape. Only numpy is needed.
"""
import math
import sys
from pathlib import Path

import numpy as np

SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 7
TILE = 1600          # px, the tile is TILE x TILE
N = 320              # samples per side (5 px per cell)
LINES = 26           # lines per tile from top to bottom
BEND = 4.2           # how far the hills push the lines, in line spacings
OUT = Path(__file__).resolve().parent.parent / "assets" / "contours.svg"

rng = np.random.default_rng(SEED)


def hills():
    """Periodic smooth noise with std 1: white noise, Gaussian low-pass in frequency space."""
    f = np.fft.fftfreq(N)
    kx, ky = np.meshgrid(f, f)
    k2 = kx ** 2 + ky ** 2
    out = np.zeros((N, N))
    for sigma, weight in ((0.009, 1.0), (0.02, 0.2)):
        noise = rng.standard_normal((N, N))
        spec = np.fft.fft2(noise) * np.exp(-k2 / (2 * sigma ** 2))
        layer = np.real(np.fft.ifft2(spec))
        out += weight * layer / layer.std()
    return out / out.std()


def march(F, level, rise):
    """Marching squares on the wrapped field. Returns polylines in tile pixels.
    `rise` is how much F grows from the top row to the same row one tile lower."""
    E = np.vstack([F, F[:1] + rise])
    E = np.hstack([E, E[:, :1]])           # (N+1, N+1), wraps so lines meet across tiles
    s = TILE / N
    tl, tr, br, bl = E[:-1, :-1], E[:-1, 1:], E[1:, 1:], E[1:, :-1]
    lo = np.minimum.reduce([tl, tr, br, bl])
    hi = np.maximum.reduce([tl, tr, br, bl])
    cells = np.argwhere((lo < level) & (hi > level))

    def pt(key):
        kind, i, j = key
        if kind == "h":                       # edge between (i, j) and (i, j+1)
            a, b = E[i, j], E[i, j + 1]
            t = (level - a) / (b - a)
            return ((j + t) * s, i * s)
        a, b = E[i, j], E[i + 1, j]           # edge between (i, j) and (i+1, j)
        t = (level - a) / (b - a)
        return (j * s, (i + t) * s)

    links = {}

    def link(a, b):
        links.setdefault(a, []).append(b)
        links.setdefault(b, []).append(a)

    for i, j in cells:
        c = [E[i, j] > level, E[i, j + 1] > level, E[i + 1, j + 1] > level, E[i + 1, j] > level]
        top, right, bottom, left = ("h", i, j), ("v", i, j + 1), ("h", i + 1, j), ("v", i, j)
        case = c[0] * 8 + c[1] * 4 + c[2] * 2 + c[3]
        if case in (0, 15):
            continue
        if case in (5, 10):                   # saddle: decide by the centre value
            centre = (E[i, j] + E[i, j + 1] + E[i + 1, j + 1] + E[i + 1, j]) / 4 > level
            if (case == 5) == centre:
                link(top, left); link(bottom, right)
            else:
                link(top, right); link(bottom, left)
            continue
        table = {
            1: (left, bottom), 14: (left, bottom), 2: (bottom, right), 13: (bottom, right),
            3: (left, right), 12: (left, right), 4: (top, right), 11: (top, right),
            6: (top, bottom), 9: (top, bottom), 7: (top, left), 8: (top, left),
        }
        link(*table[case])

    seen, lines = set(), []
    for start in links:
        if start in seen:
            continue
        # walk to one end of an open chain (a closed loop just comes back to start)
        prev, cur = None, start
        while True:
            nbrs = links[cur]
            if len(nbrs) == 1 and (prev is None or nbrs[0] == prev):
                break
            nxt = nbrs[0] if nbrs[0] != prev else nbrs[1]
            if nxt == start:
                break
            prev, cur = cur, nxt
        # then collect the whole chain from that end
        chain, prev = [cur], None
        seen.add(cur)
        while True:
            nxt = next((n for n in links[chain[-1]] if n != prev and n not in seen), None)
            if nxt is None:
                break
            prev = chain[-1]
            chain.append(nxt)
            seen.add(nxt)
        closed = len(chain) > 2 and chain[0] in links[chain[-1]]
        p = [pt(k) for k in chain]
        if closed:
            p.append(p[0])
        if len(p) > 3:
            lines.append(p)
    return lines


def chaikin(p, rounds=2):
    closed = p[0] == p[-1]
    for _ in range(rounds):
        q = [p[0]] if not closed else []
        for a, b in zip(p, p[1:]):
            q.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            q.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        q.append(q[0] if closed else p[-1])
        p = q
    return p


def rdp(p, eps):
    if len(p) < 3:
        return p
    (x1, y1), (x2, y2) = p[0], p[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-9
    d = [abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm for x, y in p[1:-1]]
    k = int(np.argmax(d)) + 1
    if d[k - 1] > eps:
        return rdp(p[: k + 1], eps)[:-1] + rdp(p[k:], eps)
    return [p[0], p[-1]]


def path(p):
    return "M" + " ".join(f"{x:.1f} {y:.1f}" for x, y in p)


def peaks(F, count=4, gap=260):
    """Highest points, kept at least `gap` px apart (wrapping)."""
    s = TILE / N
    order = np.argsort(F, axis=None)[::-1]
    found = []
    for idx in order:
        i, j = divmod(int(idx), N)
        x, y = j * s, i * s
        ok = all(min(abs(x - a), TILE - abs(x - a)) ** 2 + min(abs(y - b), TILE - abs(y - b)) ** 2 > gap ** 2 for a, b in found)
        if ok:
            found.append((x, y))
        if len(found) == count:
            break
    return found


def main():
    H = hills()
    y = np.arange(N)[:, None] / N * LINES
    F = y + BEND * H
    thin, thick = [], []
    for m in range(math.floor(F.min()), math.ceil(F.max()) + 1):
        for line in march(F, m + 0.5, LINES):
            d = path(rdp(chaikin(line, 3), 0.3))
            (thick if m % 5 == 0 else thin).append(d)
    marks = []
    for x, y in peaks(H):
        x, y = round(x, 1), round(y, 1)
        marks.append(f'<circle cx="{x}" cy="{y}" r="9"/><path d="M{x - 15} {y}h9M{x + 6} {y}h9M{x} {y - 15}v9M{x} {y + 6}v9"/>')
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {TILE} {TILE}" width="{TILE}" height="{TILE}">'
        f'<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">'
        f'<path stroke-width="1" d="{" ".join(thin)}"/>'
        f'<path stroke-width="1.8" d="{" ".join(thick)}"/>'
        f'<g stroke-width="1.4">{"".join(marks)}</g>'
        f"</g></svg>"
    )
    OUT.write_text(svg, encoding="utf-8")
    print(f"{OUT}  {len(svg) / 1024:.0f} KB  thin={len(thin)} thick={len(thick)} marks={len(marks)}")


if __name__ == "__main__":
    main()
