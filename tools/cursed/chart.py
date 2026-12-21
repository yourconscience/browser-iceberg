# /// script
# dependencies = ["numpy", "pillow", "opencv-python-headless"]
# ///
"""The iceberg chart as one picture. `uv run chart.py` writes the four share pictures for the site; labels.json holds the page's own labels."""
import json, os, re, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W_ = os.path.dirname(os.path.abspath(__file__)); ART = W_ + "/"; sys.path.insert(0, ART)
from photo import sky, water, put
SUP = "/System/Library/Fonts/Supplemental/"; _f = {}
def F(s, n="Verdana.ttf"): return _f.setdefault((s, n), ImageFont.truetype(SUP + n, s))
LABELS = json.load(open(W_ + "/labels.json"))
for _v in LABELS.values():  # Verdana has no Chinese: drop a name in brackets that needs it
    for _t in _v["tiers"]:
        for _it in _t["items"]: _it[1] = re.sub(r" \([^)]*[\u4e00-\u9fff][^)]*\)", "", _it[1])
LINE = ["#a04fa2", "#a04fa2", "#8a408d", "#6c3070", "#4f2253", "#331537", "#1c0b1f"]
TX = [("#000000", "#000000"), ("#ffffff", "#ffffff"), ("#ffffff", "#ff5247"), ("#ff4a3e", "#ff4a3e"), ("#fb3a30", "#fb3a30"), ("#ea2e25", "#d42a22"), ("#d0231b", "#b01d17")]
REACT = [Image.open(f"{ART}r{i}.png").convert("RGB") for i in range(7)]
def six(i, n): return i + (7 - n if i > 2 else 0)  # the phones have one tier fewer
def wrap(t, f, w):
    out, cur = [], ""
    for x in t.split():
        if cur and f.getlength(cur + " " + x) > w: out.append(cur); cur = x
        else: cur = (cur + " " + x).strip()
    return out + [cur]
def zalgo(d, x, y, t, f, fill, rng):
    s = f.size
    for ch in t:
        w = f.getlength(ch)
        if ch.strip():
            for _ in range(rng.integers(2, 5)): d.text((x + w * rng.uniform(.1, .6), y - s * rng.uniform(.28, .75)), rng.choice(list("ˆ˜¯˘˙¨˚ˇ´`")), fill, F(int(s * rng.uniform(.5, .8))))
            for _ in range(rng.integers(1, 4)): d.text((x + w * rng.uniform(.1, .6), y + s * rng.uniform(.45, 1.05)), rng.choice(list("¸˛¯˙ˆ˜")), fill, F(int(s * rng.uniform(.5, .8))))
        x += w
def scatter(items, box, size, lore, seed, fit=True):
    """Like the page: rows, evenly spread, every label pushed a little out of line. Returns [(x, y, lines, font, is_lore, item)]"""
    rng = np.random.default_rng(seed); x0, y0, x1, y1 = box; W, H = x1 - x0, y1 - y0
    for k in (1, .93, .86, .8, .74, .68, .62, .56, .5):
        r2 = np.random.default_rng(seed + 1); rows, row, used = [], [], 0
        for it in items:
            L = it[0] == "l"; f = F(max(9, int((r2.uniform(*lore) if L else r2.uniform(*size)) * k))); ls = wrap(it[1], f, W * (.3 if L else .9)); w = max(f.getlength(a) for a in ls); h = len(ls) * f.size * 1.16
            if row and used + w + 22 > W: rows.append(row); row, used = [], 0
            row.append((ls, f, L, w, h, it)); used += w + 22
        rows.append(row); need = sum(max(c[4] for c in r) for r in rows) + 10 * len(rows)
        if need < H * .9: break
    out, gap = [], (H - sum(max(c[4] for c in r) for r in rows)) / (len(rows) + .4); y = y0 + gap * .7
    for r in rows:
        h = max(c[4] for c in r); g = (W - sum(c[3] for c in r)) / (len(r) + .3); x = x0 + g * rng.uniform(.3, .9)
        for ls, f, L, w, hh, it in r: out.append((x, y + (h - hh) / 2 + rng.uniform(-.3, .3) * min(gap, 40), ls, f, L, it)); x += w + g * rng.uniform(.8, 1.08)
        y += h + gap
    return out
def build(key, W, heads, col, line=6, size=(21, 33), lore=(16, 20), cap=20, faces=True, seed=4, mark=None, ice=None, skip=(), berg="ice"):
    D = LABELS[key]["tiers"]; n = len(D); top = np.concatenate([[0], np.cumsum(heads)]).astype(int); H = int(top[-1]); wl = W - col
    a = np.zeros((H, W, 3), "f4"); w0 = int(top[1]); a[:w0] = sky(W, w0); a[w0:] = water(W, H - w0)
    ow = int(W * 1.08); x = (wl - ow) // 2 + int(col * .12); th = round(ow * 1.9 / 4.2); tip = np.load(ART + "tip.npy").astype("f4"); ic = np.load(ART + berg + ".npy").astype("f4")
    put(a, tip, x, w0 - th, ow, th); ih = ice or int(top[n - 1] - w0 + 10); lay = ic; b = a[w0:]; put(b, lay, x, 0, ow, ih)
    yy = np.linspace(0, 1, H - w0)[:, None, None]; dark = np.interp(yy, [0, .22, .62, .84, 1], [0, 0, .6, .9, .97]); b[:] = b * (1 - dark) + np.array([0, .004, .03]) * dark * (1 - dark) * 2
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype("u1")); rng = np.random.default_rng(9); pos = []
    sh, tx = Image.new("L", im.size, 0), Image.new("RGBA", im.size, (0, 0, 0, 0)); ds, dt = ImageDraw.Draw(sh), ImageDraw.Draw(tx); lt = Image.new("L", im.size, 0); dl = ImageDraw.Draw(lt)
    if berg == "long": tx_ = TX[:5] + [("#ff463a", "#ff463a"), ("#ff3d31", "#f23429")]
    else: tx_ = TX
    for i, t in enumerate(D):
        c = tx_[six(i, n)]; m = int(W * .022); P = scatter([x for x in t["items"] if x[1] not in skip], (m, int(top[i]) + (int(heads[0] * .05) if i == 0 else 8), wl - m, int(top[i + 1]) - (int(heads[0] * .07) if i == 0 else 8)), size, lore, seed + i)
        for k, (X, Y, ls, f, L, it) in enumerate(P):
            last = i == n - 1 and not L and it[2] in ("www", "netfront"); pos.append((i, X, Y, max(f.getlength(q) for q in ls), len(ls) * f.size * 1.16, it))
            for j, q in enumerate(ls):
                xy = (X, Y + j * f.size * 1.16); (dl if i == 0 else ds).text(xy, q, 255, f, stroke_width=max(1, f.size // 11)); dt.text(xy, q, c[1] if L else c[0], f)
                if last: zalgo(dt, *xy, q, f, c[0], rng)
            if last: dt.text((X, Y + f.size * 1.75), f"({t['cap']})", c[0], F(int(f.size * .72)))
    for l, col_, g in ((sh, (0, 0, 0), .9), (lt, (255, 255, 255), .5)):
        bl = np.asarray(l.filter(ImageFilter.GaussianBlur(size[0] / 9))).astype("f4") / 255; bl = np.clip(bl * 1.5, 0, 1) * g; im = Image.composite(Image.new("RGB", im.size, col_), im, Image.fromarray((bl * 255).astype("u1")))
    im.paste(tx, (0, 0), tx); d = ImageDraw.Draw(im, "RGBA")
    for i, t in enumerate(D):
        y0, y1, s = int(top[i]), int(top[i + 1]), six(i, n); d.rectangle((wl, y0, W, y1), (255, 255, 255) if i == 0 else (0, 0, 0, 170)); iw = W - wl - line
        if faces: im.paste(REACT[s].resize((iw, iw), Image.LANCZOS), (wl + line, y0))
        y = y0 + iw + cap * .7; c = tx_[s][0]
        for q in wrap(t["cap"], F(cap), iw - cap * 1.1): d.text((wl + line + cap * .6, y), q, c, F(cap)); y += cap * 1.22
        d.text((wl + line + cap * .6, y + cap * .15), t["sub"].split(",")[0] if key.endswith("en") and "," not in t["sub"][:3] else t["sub"].rsplit(", ", 1)[0], c, F(int(cap * .78)))
        ln = LINE[s]; d.rectangle((wl, y0, wl + line - 1, y1), ln)
        if i: d.rectangle((0, y0 - line // 2, W, y0 + line - line // 2 - 1), ln)
    if mark: d.text((W // 60, H - cap * 1.6), mark, "#7d1611", F(int(cap * .86)))
    return im, top, pos
if __name__ == "__main__":
    O = W_ + "/../../public/cursed/"
    for mode in ("desktop", "mobile"):
        for lang in ("en", "ru"):
            hs = [520, 352, 372, 340, 430, 340, 340] if mode == "desktop" else [520, 352, 352, 340, 340, 340]
            im, _, _ = build(f"{mode}-{lang}", 1200, hs, 236, mark="browsers.gamrevinu.com"); p = f"{O}{mode}-{lang}.jpg"; im.save(p, quality=84, subsampling=0, optimize=True); print(p.split("/")[-1], im.size, os.path.getsize(p) // 1024, "KB")
