"""Layout audit at phone size (390x844): page chrome that scrolls sideways, and controls pushed off
the screen that no scrolling can reach.
Usage: python3 tools/audit-layout.py <base-url> id [id ...]
Needs the Aside CLI. Prints one line per finding."""
import json, os, subprocess, sys, tempfile

JS = r"""
const BASE = __BASE__, IDS = __IDS__;
const pg = await openTab(BASE, { waitUntil: 'stable' });
await pg.setViewportSize({ width: 390, height: 844 });
for (const id of IDS) {
  try {
    await pg.goto(BASE + '?l=' + id + '#/run/' + id, { waitUntil: 'load' });
    const r = await pg.evaluate((id) => new Promise((ok) => {
      const t0 = performance.now(); let n = -1, same = 0;
      const look = () => {
        const scr = document.querySelector('.shell .scr'), W = innerWidth, H = innerHeight, out = [];
        const name = (e) => e.tagName.toLowerCase() + '.' + String(e.className?.baseVal ?? e.className).replace(/svelte-\S+/g, '').trim().replace(/\s+/g, '.') + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30) + '"';
        const scroller = (e, axis) => { for (let p = e.parentElement; p && p !== scr; p = p.parentElement) { const o = getComputedStyle(p)[axis]; if (/auto|scroll/.test(o)) return p; } return null; };
        for (const e of scr.querySelectorAll('*')) {
          const r = e.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue;
          const cs = getComputedStyle(e);
          if (/auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2 && r.height > 160 && !e.closest('.vp')) out.push('SIDEWAYS ' + name(e).slice(0, 70) + ' by ' + (e.scrollWidth - e.clientWidth));
          if (/^(BUTTON|INPUT|A|SELECT)$/.test(e.tagName) && !e.closest('.vp, [inert], [aria-hidden=true]')) {
            if ((r.top >= H - 4 || r.bottom <= 4) && !scroller(e, 'overflowY')) out.push('OFF-Y ' + name(e) + ' top ' + Math.round(r.top));
            if ((r.left >= W - 4 || r.right <= 4) && !scroller(e, 'overflowX')) out.push('OFF-X ' + name(e) + ' left ' + Math.round(r.left));
          }
        }
        return out;
      };
      const i = setInterval(() => {
        const s = document.querySelector('.shell .scr');
        const c = s && location.hash === '#/run/' + id ? s.getElementsByTagName('*').length : 0;
        same = c > 12 && c === n && !document.querySelector('.boot') ? same + 1 : 0; n = c;
        if (same >= 8 || performance.now() - t0 > 9000) { clearInterval(i); ok(s ? look() : ['NO SCREEN']); }
      }, 80);
    }), id);
    console.log('LAYOUT ' + JSON.stringify([id, r.length, r.slice(0, 6)]));
  } catch (e) { console.log('LAYOUT ' + JSON.stringify([id, -1, [String(e).slice(0, 160)]])); }
}
await closeTab(pg);
"""
base, ids = sys.argv[1], sys.argv[2:]
bad = 0
for k in range(0, len(ids), 12):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(JS.replace("__BASE__", json.dumps(base)).replace("__IDS__", json.dumps(ids[k:k + 12])))
    p = subprocess.run(["aside", "repl", "--agent", "other", "--title", "Browser iceberg layout", "--file", f.name], capture_output=True, text=True, timeout=600)
    os.unlink(f.name)
    got = [json.loads(l[7:]) for l in p.stdout.splitlines() if l.startswith("LAYOUT ")]
    if len(got) < len(ids[k:k + 12]):
        print("INCOMPLETE", ids[k:k + 12], (p.stdout + p.stderr)[-300:])
    for i, n, r in got:
        if n:
            bad += 1
            print(i, n, *("\n    " + x for x in r), flush=True)
print(f"{len(ids)} checked, {bad} with findings")
