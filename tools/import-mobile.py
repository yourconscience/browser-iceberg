"""Build src/data/mobile.json: the mobile catalogue. Facts and texts come from research/mobile.json;
skins, devices and monograms are decided here. Entries not researched yet get a provisional stub
(flag "provisional": true), so skins can be built before the research lands."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "research/mobile.json"
d = json.loads(src.read_text()) if src.exists() else {"added": [], "existing": {}, "engines": [], "notes": []}
found = {a["id"]: a for a in d["added"]}

# id: name, skin, desk, device screen, sim year, caps preset, latency, engine, stub year, mobileOf, mark[bg, fg, letters, shape]
T = {
    "safari-ios": ("Safari (iPhone)", "SafariIOS", "ios", [402, 874], 2026, "modern", 120, "webkit", 2007, "safari", ["#1b87f5", "#fff", "S", "c"]),
    "chrome-android": ("Chrome (Android)", "ChromiumAndroid", "android", [412, 892], 2026, "modern", 120, "blink", 2012, "chrome", ["conic-gradient(from 30deg,#d93025 0 120deg,#f9ab00 0 240deg,#1e8e3e 0)", "#fff", "C", "c"]),
    "chrome-ios": ("Chrome (iPhone)", "ChromeIOS", "ios", [402, 874], 2026, "modern", 120, "webkit", 2012, "chrome", ["#4285f4", "#fff", "Ci", "c"]),
    "firefox-android": ("Firefox (Android)", "FirefoxAndroid", "android", [412, 892], 2026, "modern", 120, "gecko", 2011, "firefox", ["linear-gradient(135deg,#ffbd4f,#ff3750 60%,#9059ff)", "#fff", "F", "c"]),
    "edge-mobile": ("Microsoft Edge (Android)", "EdgeMobile", "android", [412, 892], 2026, "modern", 120, "blink", 2017, "edge", ["linear-gradient(135deg,#0c59a4,#39c2b0)", "#fff", "e", "c"]),
    "opera-android": ("Opera (Android)", "OperaAndroid", "android", [412, 892], 2026, "modern", 120, "blink", 2013, "opera", ["#fa1e32", "#fff", "O", "c"]),
    "yandex-mobile": ("Яндекс Браузер (Android)", "YandexMobile", "android", [412, 892], 2026, "modern", 120, "blink", 2013, "yandex", ["#fc3f1d", "#fff", "Я", "c"]),
    "brave-mobile": ("Brave (Android)", "BraveMobile", "android", [412, 892], 2026, "modern", 120, "blink", 2016, "brave", ["#fb542b", "#fff", "B", "s"]),
    "duckduckgo-mobile": ("DuckDuckGo (iPhone)", "DuckDuckGoMobile", "ios", [402, 874], 2026, "modern", 120, "webkit", 2018, "duckduckgo", ["#de5833", "#fff", "D", "c"]),
    "arc-search": ("Arc Search", "ArcSearch", "ios", [402, 874], 2026, "modern", 120, "webkit", 2024, "arc", ["linear-gradient(135deg,#ff6b6b,#5b6cff)", "#fff", "As", "c"]),
    "upbrowser": ("UP.Browser", "UpBrowser", "wapphone", [96, 65], 1999, "text", 1500, "wap", 1997, None, ["#5c6b3c", "#fff", "UP", "s"]),
    "netfront": ("NetFront", "NetFront", "featurephone", [240, 320], 2004, "y1996", 900, "netfront", 1995, None, ["#004c97", "#fff", "NF", "s"]),
    "pocketie": ("Pocket Internet Explorer", "PocketIE", "pocketpc", [240, 320], 2003, "y1996", 700, "trident", 1996, "ie", ["#2b7bd6", "#fff", "pe", "c"]),
    "opera-mobile": ("Opera Mobile", "OperaMobile", "pocketpc", [240, 320], 2006, "y2006", 600, "presto", 2000, "presto", ["#cc0f16", "#fff", "Om", "c"]),
    "s60browser": ("Nokia S60 Web Browser", "S60", "symbian", [240, 320], 2007, "y2006", 700, "webkit", 2005, None, ["#124191", "#fff", "S60", "s"]),
    "blackberry": ("BlackBerry Browser", "BlackBerry", "blackberry", [320, 240], 2007, "y1996", 900, "own-mobile", 2002, None, ["#1a1a1a", "#fff", "BB", "s"]),
    "safari-2007": ("Safari (iPhone OS 1)", "SafariIphone1", "iphone1", [320, 480], 2007, "y2008", 900, "webkit", 2007, "safari", ["#6b8fb8", "#fff", "S1", "c"]),
    "android-browser": ("Android Browser", "AndroidBrowser", "androidg1", [320, 480], 2008, "y2008", 800, "webkit", 2008, None, ["#a4c639", "#1c2b00", "AB", "c"]),
    "iemobile": ("Internet Explorer Mobile", "IEMobile", "winphone", [480, 800], 2012, "y2012", 300, "trident", 2010, "ie", ["#1ba1e2", "#fff", "iM", "s"]),
    "dolphin": ("Dolphin Browser", "Dolphin", "android", [360, 640], 2012, "y2012", 350, "webkit", 2010, None, ["#4ba82e", "#fff", "Do", "c"]),
    "puffin": ("Puffin", "Puffin", "android", [360, 640], 2014, "y2014", 300, "proxy", 2010, None, ["#1e73be", "#fff", "Pu", "c"]),
    "kaios": ("KaiOS Browser", "KaiOS", "kaios", [240, 320], 2019, "y2014", 500, "gecko", 2017, None, ["#6f3cff", "#fff", "Kai", "s"]),
    "skyfire": ("Skyfire", "Skyfire", "androidg1", [320, 480], 2010, "y2008", 650, "proxy", 2008, None, ["linear-gradient(135deg,#ff9a2e,#e4471b)", "#fff", "Sf", "c"]),
    "coast": ("Opera Coast", "Coast", "ios7", [320, 568], 2014, "y2014", 260, "webkit", 2013, None, ["linear-gradient(160deg,#3d4652,#0e1116)", "#fff", "Co", "s"]),
    "lens": ("Lens", "Lens", "ios", [402, 874], 2026, "modern", 120, "webkit", 2026, None, ["linear-gradient(160deg,#ffffff,#eceff7)", "#7d8cf5", "Le", "s"]),
}

out = []
for i, (name, skin, desk, screen, year, caps, lat, engine, stub, of, mk) in T.items():
    a = found.get(i)
    if a:
        e = dict(a)
        if e.get("engine") in (None, "own"): e["engine"] = engine
    else:
        todo = {"h": name, "s": [name], "f": []}
        e = {"id": i, "name": name, "born": str(stub), "died": None, "status": "alive", "engine": engine, "engineName": engine,
             "parents": [{"id": of, "kind": "fork"}] if of else [], "maker": "", "os": "", "bracket": 1, "ru": todo, "en": todo, "sources": [], "provisional": True}
    e["mobileOf"] = of
    e["sim"] = {"skin": skin, "desk": desk, "ver": e.get("simVer") or name, "year": e.get("simYear") or year, "caps": caps, "lat": lat, "device": screen}
    e["mk"] = mk
    e.pop("ui", None)  # notes for drawing the skin, not for the page
    out.append(e)

# Which browsers' cards tell each platform fact (research "notes", matched by a word in the English text).
NOTES = {
    "On the iPhone": ["safari-ios", "duckduckgo-mobile", "arc-search", "lens"],
    "iOS 27.2": ["chrome-ios"],
    "WAP": ["upbrowser"],
    "Android 4.4": ["android-browser", "dolphin"],
    "January 2009": ["chrome-android", "safari-2007"],
    "Opera Mini": ["operamini", "ucbrowser", "puffin", "skyfire"],
}
notes = []
for n in d.get("notes", []):
    ids = next((v for k, v in NOTES.items() if k in n["en"]), [])
    if not ids: print("note without browsers:", n["en"][:80])
    notes.append({**n, "for": ids})

known = set(T)
extra = [i for i in found if i not in known]
(ROOT / "src/data/mobile.json").write_text(json.dumps({"engines": d.get("engines", []), "notes": notes, "existing": d.get("existing", {}), "added": out}, ensure_ascii=False, indent=1) + "\n")
print(f"mobile {len(out)}, researched {len(found) - len(extra)}, ignored {extra}")
