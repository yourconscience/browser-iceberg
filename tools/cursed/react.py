# /// script
# dependencies = ["numpy", "pillow", "opencv-python-headless"]
# ///
"""Reaction pictures: one per depth, each worse than the last."""
import io, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
R = np.random.default_rng(7); N = 640
F = lambda p, s: ImageFont.truetype(p, s)
MONO, ARIAL, VGA = "/System/Library/Fonts/Menlo.ttc", "/System/Library/Fonts/Supplemental/Arial.ttf", "../../public/fonts/ui"
def raw(s): a = np.fromfile(f"p{s}.raw", "f4").reshape(N, N, 4); return a[..., :3], a[..., 3]
def tone(c): return np.clip(c / (1 + c * .2), 0, 1) ** (1 / 2.2)
def jpg(a, q, sub=2):
    b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).save(b, "JPEG", quality=q, subsampling=sub); return np.asarray(Image.open(b)).astype("f4") / 255
def noise(a, s): return a + R.normal(0, s, a.shape[:2] + (1,)) if s else a
def fry(a, n=3):
    for i in range(n):
        g = cv2.GaussianBlur(a, (0, 0), 2.2); a = np.clip(a + (a - g) * 1.6, 0, 1); a = np.clip((a - .5) * 1.35 + .52, 0, 1); m = a.mean(-1, keepdims=True); a = np.clip(m + (a - m) * 1.5, 0, 1); a = a * np.array([1.08, .97, .8]); a = jpg(a, 14 + 3 * i)
    return a
def flare(a, x, y, r, col):
    yy, xx = np.mgrid[:N, :N].astype("f4"); d = np.hypot(xx - x, yy - y); g = np.exp(-(d / r) ** 2) * 1.6 + np.exp(-d / (r * 1.7)) * .7 + np.exp(-np.abs(yy - y) / (r * .07)) * np.exp(-np.abs(xx - x) / (r * 4.4)) * .9 + np.exp(-np.abs(xx - x) / (r * .07)) * np.exp(-np.abs(yy - y) / (r * 2.2)) * .6
    return a + g[..., None] * np.array(col)
def r0(): return jpg(np.clip(tone(raw(0)[0]) * 1.04, 0, 1), 88)
def r1(): a = tone(raw(1)[0]); return jpg(cv2.resize(cv2.resize(a, (300, 300), interpolation=cv2.INTER_AREA), (N, N), interpolation=cv2.INTER_LINEAR), 45)
def r2():
    a = fry(tone(raw(2)[0]) * np.array([1.12, 1, .86]), 3); b = cv2.GaussianBlur((a[..., 0] * 0).astype("f4"), (0, 0), 1)
    for x, y in EYES[2]: a = flare(a, x, y, 46, (1.5, .16, .05)); a = flare(a, x, y, 15, (1, 1, .9))
    return jpg(np.clip(a, 0, 1), 12)
def r3(): a = tone(raw(3)[0]); m = a.mean(-1, keepdims=True); a = m + (a - m) * .45; a = cv2.resize(cv2.resize(a, (220, 220), interpolation=cv2.INTER_AREA), (N, N), interpolation=cv2.INTER_NEAREST); return jpg(a * np.array([.8, .88, 1]) * .86, 20)
def r4():
    c, al = raw(4); l = np.clip(c.mean(-1) * .62, 0, 1) ** .8; l = cv2.resize(cv2.resize(l, (320, 320), interpolation=cv2.INTER_AREA), (N, N)); yy, xx = np.mgrid[:N, :N] / N - .5; v = np.clip(1.25 - 2.5 * (xx ** 2 + yy ** 2), 0, 1)
    l = l * v * .62 + .04; g = np.stack([l * .28, l * 1.0, l * .32], -1)
    for x, y in EYES[4]: g = flare(g, x, y, 11, (.9, 1.3, .9))
    g = noise(g, .055) * (.86 + .14 * (np.arange(N) % 4 < 2))[:, None, None]; im = Image.fromarray((np.clip(g, 0, 1) * 255).astype("u1")); d = ImageDraw.Draw(im); f = F(MONO, 30); d.text((24, 20), "CAM 04", (190, 255, 190), f); d.text((24, N - 56), "03:33:33 AM", (190, 255, 190), f); d.ellipse((N - 122, 26, N - 100, 48), fill=(220, 255, 220)); d.text((N - 88, 20), "REC", (190, 255, 190), f)
    return jpg(np.asarray(im) / 255, 34)
def r5():
    c, al = raw(5); l = tone(c).mean(-1) * (al > .4); l = np.where(al > .4, np.clip(l, .16, 1), 0); cw, ch = 10, 20; f = F(MONO, 17); g = cv2.resize(l.astype("f4"), (N // cw, N // ch), interpolation=cv2.INTER_AREA); g = np.clip((g - .05) * 1.12, 0, 1); S = " .:-=+*#%@"
    im = Image.new("RGB", (N, N), (3, 3, 3)); d = ImageDraw.Draw(im)
    for y in range(N // ch):
        for x in range(N // cw): k = int(round(g[y, x] * (len(S) - 1))); d.text((x * cw, y * ch), S[k], (int(150 + 60 * g[y, x]),) * 3, f)
    a = np.asarray(im) / 255
    for y0, h, s in ((170, 26, 34), (196, 12, -52), (395, 34, 18), (520, 9, -80)): a[y0:y0 + h] = np.roll(a[y0:y0 + h], s, 1)
    return a
def r6():
    c, al = raw(6); a = tone(c * .055); yy, xx = np.mgrid[:N, :N]
    for x, y in EYES[6]: d = np.hypot(xx - x, yy - y); a = a + (np.exp(-(d / 7) ** 2) * .62 + np.exp(-d / 26) * .1)[..., None] * np.array([1, .94, .88])
    a = np.clip(noise(a, .018), 0, 1); im = Image.fromarray((a * 255).astype("u1")); d = ImageDraw.Draw(im); d.text((N / 2, N - 62), "0x000007C6", (64, 60, 60), F(MONO, 34), anchor="mm"); return np.asarray(im) / 255
def r7(): # only for the video
    c, al = raw(7); a = tone(c); a = fry(a, 2)
    for x, y in EYES[7]: a = flare(a, x, y, 16, (1.4, .1, .05))
    return np.clip(noise(a, .06), 0, 1)
# eye centres in the 640 picture, found from the picture itself: white balls with a dark middle
EYES = {2: [(243, 227), (347, 227)], 4: [(240, 204), (296, 214)], 6: [(251, 257), (389, 257)], 7: [(264, 257), (376, 257)]}
if __name__ == "__main__":
    import json, os
    if os.path.exists("eyes.json"): EYES.update({int(k): v for k, v in json.load(open("eyes.json")).items()})
    out = [f() for f in (r0, r1, r2, r3, r4, r5, r6, r7)]
    for i, a in enumerate(out): Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).save(f"r{i}.png")
    t = [cv2.resize(np.clip(a, 0, 1).astype("f4"), (400, 400), interpolation=cv2.INTER_AREA) for a in out]; Image.fromarray((np.vstack([np.hstack(t[:4]), np.hstack(t[4:])]) * 255).astype("u1")).save("react.png")
    b = [cv2.resize(np.clip(tone(raw(i)[0]), 0, 1).astype("f4"), (640, 640)) for i in (2, 4, 6, 7)]; Image.fromarray((np.hstack(b) * 255).astype("u1")).save("eyes.png")
