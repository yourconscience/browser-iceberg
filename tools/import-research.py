"""Turn research/catalog.json into the site's data: src/data/added.json and src/data/popularity.json.
Skin, desktop and monogram of each new browser are decided here; facts and texts come from research."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
d = json.loads((ROOT / "research/catalog.json").read_text())

# id: (skin, desk, monogram letters, shape, screen or None)
SKIN = {
    "operagx": ("OperaGX", "win11", "GX", "s"), "operaneon": ("OperaNeon", "macos", "Ne", "c"),
    "comet": ("Comet", "macos", "Co", "c"), "atlas": ("Atlas", "macos", "At", "c"),
    "helium": ("Helium", "macos", "He", "c"), "ungoogled": ("Chromium", "linux", "uC", "c"),
    "cromite": ("ChromiumAndroid", "android", "Cr", "c"), "supermium": ("Chromium", "win7", "Su", "c"),
    "whale": ("Whale", "win11", "W", "c"), "coccoc": ("CocCoc", "win11", "CC", "c"),
    "qqbrowser": ("QQ", "win11", "QQ", "s"), "se360": ("Se360", "win11", "360", "c"),
    "atom": ("Atom", "win11", "Ат", "c"), "kiwi": ("ChromiumAndroid", "android", "Ki", "c"),
    "duckduckgo": ("DuckDuckGo", "macos", "D", "c"), "orion": ("Orion", "macos", "O", "c"),
    "epiphany": ("Epiphany", "linux", "GW", "c"), "librewolf": ("Firefox", "linux", "LW", "c"),
    "waterfox": ("Firefox", "win11", "Wf", "c"), "floorp": ("Floorp", "win11", "Fl", "c"),
    "mullvad": ("Firefox", "win11", "Mv", "s"), "basilisk": ("Basilisk", "win11", "Bs", "c"),
    "focus": ("FirefoxFocus", "android", "Fo", "c"), "servo": ("Servo", "linux", "Sv", "s"),
    "flow": ("Flow", "linux", "Fw", "s"), "seamonkey": ("SeaMonkey", "win11", "Sm", "c"),
    # Arc's heirs share its skin (src/sim/skins/ai/arc/kin.ts says how each one differs).
    "ardia": ("Arc", "macos", "Ar", "s"), "cra": ("Arc", "macos", "C", "s"), "crest": ("Arc", "macos", "Cr", "s"),
    "nook": ("Arc", "macos", "N", "s"), "ora": ("Arc", "macos", "O", "c"),
    # Browsers for agents: each agent task runs in its own set of tabs (src/sim/skins/ai/crew/).
    "aside": ("Aside", "macos", "As", "c"), "egolite": ("EgoLite", "macos", "eg", "s"), "browseros": ("BrowserOS", "macos", "OS", "s"),
    # Chromium relatives with their own skins in chromium/ (parts in chromium/thorium, mighty, beaker).
    "thorium": ("Thorium", "win11", "Th", "c"), "mighty": ("Mighty", "macos", "M", "s"), "beaker": ("Beaker", "macos", "Bk", "s"),
    "sigmaos": ("SigmaOS", "macos", "Σ", "s"),
    # Added on 2026-12-22: three more of Arc's heirs on the shared skin (Bark replaced Radian), Strawberry with its companions.
    "dew": ("Arc", "macos", "De", "s"), "yab": ("Arc", "macos", "Ya", "c"), "bark": ("Arc", "macos", "Ba", "s"),
    "strawberry": ("Strawberry", "macos", "St", "s"),
    # The first graphical browser for X, on a workstation of 1992 under mwm. It took Zephium's place on 2026-12-22.
    "erwise": ("Erwise", "mwm", "Er", "s"),
    # Classics of the 2000s, each on the desktop of its year.
    "camino": ("Camino", "aqua", "Ca", "c"), "icab": ("ICab", "aqua", "iC", "s"), "flock": ("Flock", "winxp", "Fk", "c"),
}
# Monogram colours where the palette's accent is not the icon's colour: background, letters.
MARK = {"ora": ("linear-gradient(160deg, #3a3a3c, #0c0c0d)", "#fff"),
        "nook": ("#f2f1ea", "#17442f"), "cra": ("linear-gradient(135deg, #f2e3c4, #e8d3aa)", "#3b5bea"),
        "ardia": ("linear-gradient(170deg, #a9c6e2, #24566f)", "#fff"), "crest": ("linear-gradient(160deg, #2b4a6b, #101b2e)", "#fff"),
        "seamonkey": ("linear-gradient(160deg, #5f9bff, #15239c)", "#fff"), "egolite": ("#24479b", "#fff"),
        "thorium": ("linear-gradient(150deg, #5aa2ff, #1f4fb8)", "#fff"), "mighty": ("linear-gradient(135deg, #285de4, #c567ff 55%, #ffa34f)", "#fff"),
        "beaker": ("linear-gradient(160deg, #3a7bf0, #1f4fbf)", "#fff"),
        "sigmaos": ("linear-gradient(140deg, #ffa36c, #f0567c)", "#fff"),
        "camino": ("radial-gradient(circle at 38% 32%, #9fd0ff, #2b65c8 62%, #133a7c)", "#fff"), "icab": ("linear-gradient(160deg, #ffe066, #e2a400)", "#1b1b1b"),
        "flock": ("linear-gradient(160deg, #7db8ff, #2f6fd0 70%)", "#fff"),
        "dew": ("linear-gradient(170deg, #f6c06a, #e98a6b 55%, #8fb3d9)", "#fff"), "yab": ("linear-gradient(160deg, #8fd3ff, #2a7ae2)", "#fff"),
        "bark": ("linear-gradient(160deg, #4a3428, #231a15)", "#f3ece6"), "strawberry": ("#fff4ef", "#e8513a")}
SCREEN = {"erwise": [1152, 900], "supermium": [1366, 768], "camino": [1280, 800], "icab": [1280, 800], "flock": [1280, 800]}
ENGINE = {"own": "flow"}
# Engine history beyond the first engine, where it matters for the map.
ENGINES = {"epiphany": [["gecko", 2002], ["webkit", 2009]], "flock": [["gecko", 2005], ["blink", 2010]], "icab": [["icab", 1999], ["webkit", 2008]]}
# Browsers set in their own past (research simYear, simVer): capability preset and page latency of that year.
ERA = {"erwise": ("y1992", 700), "camino": ("y2006", 320), "icab": ("y2006", 360), "flock": ("y2008", 280)}

def fg(hexcol):
    h = hexcol.lstrip("#")
    if len(h) != 6: return "#fff"
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return "#101114" if lum > 0.6 else "#fff"

out = []
for a in d["added"]:
    sk = SKIN.get(a["id"])
    if not sk:
        sys.exit(f"no skin assignment for {a['id']}")
    skin, desk, letters, shape = sk
    pal = (a.get("ui") or {}).get("palette") or {}
    bg = pal.get("accent") or "#555"
    if not re.match(r"^#[0-9a-fA-F]{6}$", bg): bg = "#555"
    e = dict(a)
    e["engine"] = ENGINE.get(a["engine"], a["engine"])
    e["sim"] = {"skin": skin, "desk": desk, "ver": a.get("simVer") or a["name"], "year": a.get("simYear") or int((a.get("died") or "2026")[:4]), "caps": "modern"}
    if a["id"] in ERA: e["sim"]["caps"], e["sim"]["lat"] = ERA[a["id"]]
    if a["id"] in SCREEN: e["sim"]["screen"] = SCREEN[a["id"]]
    if a["id"] in ENGINES: e["engines"] = ENGINES[a["id"]]
    bg, ink = MARK.get(a["id"], (bg, fg(bg)))
    e["mk"] = [bg, ink, letters, shape]
    e.pop("ui", None)  # notes for drawing the skin, not for the page
    e.pop("doubts", None)
    out.append(e)

(ROOT / "src/data/added.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
pop = {k: {"bracket": v.get("bracket"), "evidence": v.get("evidence"), "source": v.get("source")} for k, v in d.get("existing", {}).items()}
(ROOT / "src/data/popularity.json").write_text(json.dumps(pop, ensure_ascii=False, indent=1) + "\n")
print(f"added {len(out)}, popularity {len(pop)}")
