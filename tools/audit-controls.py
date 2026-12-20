"""Dead-control audit: opens each simulation in Aside, clicks every enabled control of the skin and
reports controls after which nothing visible changed (DOM, focus, selection, URL).
Usage: python3 tools/audit-controls.py <base-url> <out.json> [id ...]
Needs the Aside CLI. Results are candidates for review, not proof: a control may legitimately do
nothing in the state the audit reached (e.g. "Forward" with no history is expected to be disabled)."""
import json, subprocess, sys, tempfile, os

base, out = sys.argv[1], sys.argv[2]
ids = sys.argv[3:]
if not ids:
    import re
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    keep = re.search(r"const KEEP[^=]*= \{(.*?)\n\};", open(os.path.join(root, "src/lib/catalog.ts")).read(), re.S).group(1)
    ids = re.findall(r"^  ([a-z0-9]+): \{", keep, re.M) + [a["id"] for a in json.load(open(os.path.join(root, "src/data/added.json")))] + [a["id"] for a in json.load(open(os.path.join(root, "src/data/mobile.json")))["added"]]

JS = r"""
const BASE = __BASE__, ID = __ID__;
const pg = await openTab(BASE + '#/run/' + ID, { waitUntil: 'stable' });
await pg.setViewportSize({ width: 1440, height: 900 });
// Ready when the skin has drawn itself and any boot animation is over.
await pg.evaluate(() => new Promise((ok) => {
  const t0 = performance.now(); let n = -1, same = 0;
  const i = setInterval(() => {
    const c = document.querySelectorAll('.shell .scr button, .shell .scr input').length;
    same = c && c === n ? same + 1 : 0; n = c;
    if (same >= 8 || performance.now() - t0 > 12000) { clearInterval(i); ok(); }
  }, 100);
}));
// One batch of clicks; state lives on window so several short batches add up.
const batch = (ID) => pg.evaluate(async (ID) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const A = (window.__aud ??= { seen: new Set(), ok: 0, dead: [], exits: [], done: false });
  const here = () => location.hash.includes('/run/' + ID);
  const label = (el) => (el.getAttribute('aria-label') || el.title || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 60);
  const isExit = (l) => /^(close( window)?|quit|exit|закрыть|выход)( [a-z])?$/i.test(l);
  const end = performance.now() + 18000;
  while (performance.now() < end) {
    if (!here()) { location.hash = '#/run/' + ID; await wait(2600); }
    const root = document.querySelector('.shell .scr');
    if (!root) { await wait(600); if (!document.querySelector('.shell .scr')) break; continue; }
    const fresh = [...root.querySelectorAll('button, [role=menuitem], [role=tab], [role=button], summary, select, input[type=checkbox], input[type=radio]')]
      // Already chosen tabs, radios and toggles in a group do nothing when chosen again, like the real ones.
      .filter((e) => !['aria-selected', 'aria-checked', 'aria-current'].some((a) => ['true', 'page'].includes(e.getAttribute(a))) && !(e.type === 'radio' && e.checked) && e.tagName !== 'SELECT' && !/(^| )(on|sel|active|cur|boom|open)( |$)/.test(String(e.className)))
      .filter((e) => !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e.offsetParent !== null && !e.closest('.vp'))
      .map((e) => ({ e, l: label(e) })).map((x) => ({ ...x, k: x.l + '@' + String(x.e.className).replace(/svelte-\S+/g, '').trim() }))
      .filter((x) => !A.seen.has(x.k));
    const next = fresh.find((x) => !isExit(x.l)) || fresh[0];
    // Nothing new on screen: the last click may have hidden the toolbars, so start afresh once or twice.
    if (!next && (A.re = (A.re || 0) + 1) < 3) { location.hash = '#/'; await wait(1500); continue; }
    if (!next || A.seen.size > 160) { A.done = true; break; }
    A.seen.add(next.k);
    const where = [next.e.parentElement, next.e.parentElement?.parentElement, next.e.closest('[class*=win], aside, [role=dialog]')].map((x) => String(x?.className || x?.tagName || '').replace(/svelte-\S+/g, '').trim()).join(' < ').slice(0, 90);
    let muts = 0;
    const mo = new MutationObserver((l) => { muts += l.length; });
    mo.observe(document.querySelector('.shell'), { subtree: true, childList: true, attributes: true, characterData: true });
    const fields = () => [...document.querySelectorAll('.shell input, .shell textarea')].map((x) => x.value + x.checked).join('|');
    const f0 = document.activeElement, s0 = String(getSelection()), v0 = fields();
    try { next.e.click(); } catch (err) { A.dead.push(next.k + ' (threw ' + err + ')'); mo.disconnect(); continue; }
    await wait(260);
    mo.disconnect();
    if (!here()) A.exits.push(next.k);
    else if (muts || document.activeElement !== f0 || String(getSelection()) !== s0 || fields() !== v0) A.ok++;
    else A.dead.push(next.k + ' in ' + where);
  }
  return { id: ID, fallback: !!document.querySelector('[data-fallback]'), total: A.seen.size, ok: A.ok, dead: A.dead, exits: A.exits, done: A.done };
}, ID);
let res;
for (let i = 0; i < 4; i++) { res = await batch(ID); if (res.done) break; }
res.errors = (await pg.console.logs()).filter((l) => /TypeError|ReferenceError|effect_|each_key|Uncaught/.test(l.message)).map((l) => l.message.slice(0, 160)).slice(0, 5);
console.log('AUDIT ' + JSON.stringify(res));
await closeTab(pg);
"""

results = []
if os.path.exists(out):
    results = json.load(open(out))
done = {r["id"] for r in results}
for i in ids:
    if i in done:
        continue
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(JS.replace("__BASE__", json.dumps(base)).replace("__ID__", json.dumps(i)))
        path = f.name
    p = subprocess.run(["aside", "repl", "--agent", "other", "--title", "Browser iceberg audit", "--file", path], capture_output=True, text=True, timeout=300)
    os.unlink(path)
    line = next((l for l in p.stdout.splitlines() if l.startswith("AUDIT ")), None)
    r = json.loads(line[6:]) if line else {"id": i, "error": (p.stdout + p.stderr)[-500:]}
    results.append(r)
    json.dump(results, open(out, "w"), ensure_ascii=False, indent=1)
    print(i, "fallback" if r.get("fallback") else "", f"{len(r.get('dead', []))} dead of {r.get('total')}", "" if r.get("done") else "(not finished)", r.get("error", "")[-160:], r.get("errors") or "", flush=True)
