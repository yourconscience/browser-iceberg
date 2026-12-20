# /// script
# dependencies = ["numpy", "pillow", "opencv-python-headless"]
# ///
"""Layers of the photo: sky with clouds and the sea's far edge, the tip, the ice below. Also water() for pictures made here."""
import numpy as np, cv2
from PIL import Image
def oct_noise(w, h, fx, fy, o, seed):
    r = np.random.default_rng(seed); a = np.zeros((h, w), "f4"); k = .5
    for i in range(o): a += k * cv2.resize(r.random((max(2, int(fy * 2 ** i)) + 2, max(2, int(fx * 2 ** i)) + 2)).astype("f4"), (w, h), interpolation=cv2.INTER_CUBIC); k *= .5
    return a / (1 - .5 ** o)
def sm(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def ramp(h, stops): y = np.linspace(0, 1, h); return np.stack([np.interp(y, [s[0] for s in stops], [s[1][c] / 255 for s in stops]) for c in range(3)], -1)
def tone(c): return np.clip(c / (1 + c * .25), 0, 1) ** (1 / 2.2)
def sky(w, h, sea=.055):
    H = int(h * (1 - sea)); a = np.broadcast_to(ramp(H, [(0, (16, 82, 178)), (.5, (44, 130, 220)), (.86, (128, 190, 240)), (1, (186, 220, 246))])[:, None], (H, w, 3)).copy()
    n = oct_noise(w, H, 2.4, 5, 7, 3); n2 = oct_noise(w, H, 1.6, 2.4, 3, 8); yy, xx = np.mgrid[:H, :w].astype("f4"); dx = (n2 - .5) * w * .22; mx = xx + dx; my = yy + (xx - w / 2) * -.16 + dx * .25
    n = cv2.remap(n, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); c = sm(.49, .74, n) * sm(.36, .6, n2) * .85
    a = a * (1 - c[..., None]) + np.array([.96, .98, 1]) * c[..., None]
    s = h - H; r = oct_noise(w, s, 34, 5, 4, 5); d = np.linspace(0, 1, s)[:, None]; b = np.stack([.1 + .12 * (1 - d) + (r - .5) * .22, .28 + .16 * (1 - d) + (r - .5) * .34, .5 + .14 * (1 - d) + (r - .5) * .4], -1); out = np.vstack([a, np.clip(b, 0, 1)]); return np.clip(out, 0, 1)
STOPS = [(0, (10, 86, 176)), (.07, (9, 68, 150)), (.2, (6, 48, 112)), (.38, (4, 27, 72)), (.56, (2, 13, 38)), (.74, (1, 4, 14)), (.88, (0, 1, 4)), (1, (0, 0, 0))]
def water(w, h):
    a = np.broadcast_to(ramp(h, STOPS)[:, None], (h, w, 3)).copy(); y = np.linspace(0, 1, h)[:, None]; x = np.linspace(0, 1, w)[None]
    sh = oct_noise(w, 4, 9, 1, 3, 12)[1][None]; a += (np.clip(sh - .45, 0, 1) * np.exp(-y * 7) * .3)[..., None] * np.array([.35, .75, 1]); a *= (1 - .5 * np.abs(x * 2 - 1) ** 2.4)[..., None]
    band = int(min(h * .05, 110)); r = oct_noise(w, band, 30, 4, 4, 9); d = np.linspace(0, 1, band)[:, None] ** .7; k = (1 - d) * (.62 + .38 * sm(.4, .65, r)); a[:band] = a[:band] * (1 - k[..., None]) + np.stack([r * .03, r * .12, r * .26], -1) * k[..., None]
    return np.clip(a, 0, 1)
def layer(f, w, h, boost=1.0):
    a = np.fromfile(f, "f4").reshape(h, w, 4); return np.dstack([np.clip(tone(a[..., :3] * boost), 0, 1), a[..., 3]])
def whole(l):
    n, m, st, _ = cv2.connectedComponentsWithStats((l[..., 3] > .5).astype("u1"), connectivity=4); k = 1 + st[1:, 4].argmax(); keep = cv2.dilate((m == k).astype("u1"), np.ones((5, 5), "u1")); l[..., 3] *= keep; return l
def over(bg, l): k = l[..., 3:]; return bg * (1 - k) + l[..., :3] * k
def put(bg, l, x, y, w, h):
    l = cv2.resize(l.astype("f4"), (w, h), interpolation=cv2.INTER_AREA if w < l.shape[1] else cv2.INTER_CUBIC); x0, y0 = max(0, x), max(0, y); x1, y1 = min(bg.shape[1], x + w), min(bg.shape[0], y + h); bg[y0:y1, x0:x1] = over(bg[y0:y1, x0:x1], np.clip(l[y0 - y:y1 - y, x0 - x:x1 - x], 0, 1))
if __name__ == "__main__":
    tip, ice = layer("tip.raw", 3000, 1500, .92), layer("ice.raw", 2700, 3780)
    # the tip's layer ends 0.2 below the water: cut it there, 1.9 of 2.1 is above
    cut = round(1500 * 1.9 / 2.1); tip = whole(tip[:cut]); ice = whole(ice); np.save("tip.npy", tip.astype("f2")); np.save("ice.npy", ice.astype("f2")); np.save("long.npy", whole(layer("long.raw", 2400, 5280)).astype("f2"))
    W = 1200; a = sky(W, 560); put(a, tip, 0, 560 - round(W * 1.9 / 4.2), W, round(W * 1.9 / 4.2)); b = water(W, 2000); put(b, ice, 0, 0, W, 1560)
    Image.fromarray((np.vstack([a, b]) * 255).astype("u1")).save("photo.png")
