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
    "nook": ("Arc", "macos", "N", "s"), "ora": ("Arc", "macos", "O", "c"), "zephium": ("Arc", "macos", "Z", "s"),
}
# Monogram colours where the palette's accent is not the icon's colour: background, letters.
MARK = {"ora": ("linear-gradient(160deg, #3a3a3c, #0c0c0d)", "#fff"), "zephium": ("linear-gradient(160deg, #4a4b4f, #1b1c1f)", "#fff"),
        "nook": ("#f2f1ea", "#17442f"), "cra": ("linear-gradient(135deg, #f2e3c4, #e8d3aa)", "#3b5bea"),
        "ardia": ("linear-gradient(170deg, #a9c6e2, #24566f)", "#fff"), "crest": ("linear-gradient(160deg, #2b4a6b, #101b2e)", "#fff"),
        "seamonkey": ("linear-gradient(160deg, #5f9bff, #15239c)", "#fff")}
SCREEN = {"supermium": [1366, 768]}
ENGINE = {"own": "flow"}
# Engine history beyond the first engine, where it matters for the map.
ENGINES = {"epiphany": [["gecko", 2002], ["webkit", 2009]]}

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
    e["sim"] = {"skin": skin, "desk": desk, "ver": a["name"], "year": int((a.get("died") or "2026")[:4]), "caps": "modern"}
    if a["id"] in SCREEN: e["sim"]["screen"] = SCREEN[a["id"]]
    if a["id"] in ENGINES: e["engines"] = ENGINES[a["id"]]
    bg, ink = MARK.get(a["id"], (bg, fg(bg)))
    e["mk"] = [bg, ink, letters, shape]
    e.pop("ui", None)  # notes for drawing the skin, not for the page
    out.append(e)

(ROOT / "src/data/added.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
pop = {k: {"bracket": v.get("bracket"), "evidence": v.get("evidence"), "source": v.get("source")} for k, v in d.get("existing", {}).items()}
(ROOT / "src/data/popularity.json").write_text(json.dumps(pop, ensure_ascii=False, indent=1) + "\n")
print(f"added {len(out)}, popularity {len(pop)}")
