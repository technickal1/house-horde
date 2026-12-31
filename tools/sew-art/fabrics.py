"""The twelve fabrics of Sew Many, one for each number: a base color, a second color and a weave of its own.
Neighbors in the list differ most, because they are on the board together. Used by build.py."""
import numpy as np

BASE = ['#fa7aac', '#0d1d6d', '#faf62a', '#0c787c', '#9afafa', '#80110c', '#a18ffa', '#1f1824', '#ceac0c', '#e5fad8', '#b9216a', '#81830c']
MARK = ['#ffffff', '#cfd8ff', '#b56a00', '#bff0e4', '#1f5f8f', '#ffd9a8', '#4b2f9a', '#e8e4d0', '#6b2c00', '#b03a3a', '#ffc2e4', '#2f3508']
NAMES = ['dots', 'stripes', 'gingham', 'crosses', 'zigzag', 'plaid', 'diamonds', 'stars', 'waves', 'grid', 'scales', 'triangles']


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def pattern(k, n=768):
    """How much of the second color is at each spot, 0 to 1."""
    y, x = np.mgrid[0:n, 0:n] / n
    def cells(c, odd=True):  # centers on a grid, every other row pushed half a step
        v = y * c; row = np.floor(v); u = x * c + (0.5 * (row % 2) if odd else 0)
        return u - np.floor(u) - .5, v - row - .5
    u, v = cells(6)
    if k == 0: return (np.hypot(u, v) < .25) * 1.
    if k == 1: return ((x * 8) % 1 < .3) * 1.
    if k == 2: return ((x * 6) % 1 < .5) * .5 + ((y * 6) % 1 < .5) * .5
    if k == 3: return ((abs(u) < .1) & (abs(v) < .3) | (abs(v) < .1) & (abs(u) < .3)) * 1.
    if k == 4: return ((y * 6 + abs((x * 5) % 1 - .5) * 1.4) % 1 < .34) * 1.
    if k == 5: return np.maximum(((x * 4) % 1 < .16) | ((x * 4 + .7) % 1 < .06), ((y * 4) % 1 < .16) | ((y * 4 + .7) % 1 < .06)) * .85
    if k == 6: return (abs(u) + abs(v) * .8 < .34) * 1.
    if k == 7:
        a, r = np.arctan2(v, u), np.hypot(u, v); w = abs(((a - np.pi / 2) / (2 * np.pi / 5)) % 1 - .5) * 2
        return (r < .17 + .2 * w ** 1.6) * 1.
    if k == 8: return ((y * 6 + .22 * np.sin(x * 2 * np.pi * 4)) % 1 < .36) * 1.
    if k == 9: return (((x * 7) % 1 < .14) | ((y * 7) % 1 < .14)) * 1.
    if k == 10:
        u, v = cells(5); r = np.hypot(u, v + .5); return ((abs(r - .5) < .07) | (abs(r - .24) < .06)) * 1.
    return ((v > -.3) & (v < .3) & (abs(u) < (v + .3) * .55)) * 1.


def cloth(k, n=768):
    """The printed cloth with its threads showing."""
    m = pattern(k, n)[..., None]; c = rgb(BASE[k]) * (1 - m) + rgb(MARK[k]) * m
    y, x = np.mgrid[0:n, 0:n]; t = .5 + .25 * np.sin(x * 2 * np.pi / 6) * np.sign(np.sin(y * np.pi / 6)) + .25 * np.sin(y * 2 * np.pi / 6)
    return np.clip(c * (.9 + .16 * t[..., None]), 0, 1)
