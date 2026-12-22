// Drives the desktop app through every simulated browser on a small web of its own: no outside network.
//   npm run build && npm run app:test [-- ids...]       (on a machine without a screen: xvfb-run -a ...)
// Run by Node it starts a few copies of Electron, each with a share of the browsers; run by Electron it is one share.
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
if (!process.versions.electron) {
  const electron = (await import("electron")).default, n = Math.min(4, os.availableParallelism()), ids = process.argv.slice(2);
  const home = mkdtempSync(path.join(os.tmpdir(), "iceberg-check-"));
  const root = process.getuid?.() === 0 ? ["--no-sandbox"] : []; // Chromium refuses to run as root with its sandbox
  const codes = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done) => {
    const p = spawn(electron, [...root, self, `--share=${i}/${n}`, ...ids], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ICEBERG_TEST: "1", ICEBERG_HOME: path.join(home, String(i)) } });
    p.stdout.on("data", (d) => process.stdout.write(d));
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("exit", (c) => { if (c) console.log(`share ${i} ended with ${c}${c > 1 ? "\n" + err.slice(-1500) : ""}`); done(c ?? 1); });
  })));
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  process.exit(codes.some(Boolean) ? 1 : 0);
}

const { app, BrowserWindow, webContents } = await import("electron");
// How many times longer to wait for things: the machines of GitHub are at times several times slower than a desk.
const patience = Number(process.env.ICEBERG_PATIENCE) || 1;
const deadline = setTimeout(() => { console.log("FAIL  out of time"); app.exit(1); }, 100000 * patience);
const [share, shares] = process.argv.find((a) => a.startsWith("--share=")).slice(8).split("/").map(Number);
const only = process.argv.slice(process.argv.findIndex((a) => a.startsWith("--share=")) + 1).filter((a) => !a.startsWith("-"));

// ---------- the web of the check ----------
const EVIL = `<img src=x onerror="window.pwned=1"><script>window.pwned=2</script><svg onload="window.pwned=3"></svg><a id=j href="https://javascript:1/%0awindow.pwned=4">j</a>
  <a id=k href="javascript:window.pwned=5">k</a><form action="javascript:window.pwned=6"><button id=f>f</button></form><math><mtext><table><mglyph><style><img src=x onerror="window.pwned=7"></style></mglyph></table></mtext></math>
  <div class="hud shown" style="position:fixed;inset:0">over</div><iframe title=t srcdoc="<script>top.pwned=8</script>"></iframe>`;
const posts = [], pics = [];
let slow = 0;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, `http://${q.headers.host}`);
  r.setHeader("Content-Type", "text/html; charset=utf-8");
  // What keeps real sites out of frames.
  r.setHeader("X-Frame-Options", "DENY");
  r.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
  if (u.pathname === "/moved") { r.writeHead(302, { Location: "/b" }); return r.end(); }
  if (u.pathname === "/cookie") { const had = q.headers.cookie ?? "none"; r.setHeader("Set-Cookie", "who=me; SameSite=Lax; Max-Age=999"); return r.end(`<title>cookie ${had}</title>`); }
  if (u.pathname === "/post") { posts.push(q.method); return r.end("<title>posted</title>"); }
  // As a tracker would do it; "Secure" passes without https on localhost alone.
  if (u.pathname === "/pic") { pics.push(q.headers.cookie ?? q.headers.referer ?? "clean"); r.setHeader("Set-Cookie", "track=me; SameSite=None; Secure; Max-Age=999"); r.setHeader("Content-Type", "image/svg+xml"); return r.end('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'); }
  if (u.pathname === "/pics") return r.end(`<title>pics</title><img src="http://localhost:${port}/pic?${u.search.slice(1)}">`);
  if (u.pathname === "/slow") { slow++; r.setHeader("Cache-Control", "no-store"); return setTimeout(() => r.end("<title>slow</title>slow"), 1500); }
  if (u.pathname === "/big") return r.end(`<title>big</title><p>start</p><pre>${"x".repeat(5.5e6)}</pre><p>the end</p>`);
  if (u.pathname === "/links") return r.end(`<title>links</title><h1 id="100%">100%</h1><a id=sec href="https://x.test/secret">https</a> <form action="https://x.test/login"><input name=u value=me></form>`);
  if (u.pathname === "/many") return r.end(`<title>many</title><a id=sec href="https://x.test/first">first</a> <form action="https://x.test/login"><input name=u value=me></form>${Array.from({ length: 6000 }, (_, i) => `<a href="https://y.test/${i}">${i}</a>`).join(" ")}`);
  if (u.pathname === "/evil") return r.end(`<title>evil</title><p>evil</p>${EVIL}`);
  const name = u.pathname.slice(1);
  if (/^(red|blue)$/.test(name)) return r.end(`<title>${name}</title><body style="background:${name}">`);
  r.end(`<!doctype html><title>Page ${name}</title><h1>Real page ${name}</h1><p>Needle and needle. ${u.search}</p><a id=next href="/b?from=${name}">next</a> <a id=blank target=_blank href="/c">blank</a>
    <form action=/find?old=1><input name=q value=ice><input type=submit name=go value=Go></form><form method=post action=/post><input type=submit value=Post></form>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

app.setPath("userData", process.env.ICEBERG_HOME);
app.commandLine.appendSwitch("host-resolver-rules", `MAP *.test:80 127.0.0.1:${port}, MAP *.test:443 127.0.0.1:${port}, MAP *.gone ~NOTFOUND, MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`);
app.commandLine.appendSwitch("no-proxy-server");
app.commandLine.appendSwitch("force-prefers-reduced-motion");
await import("../electron/main.mjs");

// ---------- helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 8000) => {
  const end = Date.now() + ms * patience;
  let last;
  for (;;) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } if (Date.now() > end) throw new Error(`${what} (last: ${JSON.stringify(last)})`); await sleep(40); }
};
let wc;
const js = (code) => wc.executeJavaScript(`(()=>{${code}})()`);
const guests = () => webContents.getAllWebContents().filter((w) => w.getType() === "webview");
const guestAt = (re) => until(`a guest at ${re}`, () => guests().find((g) => re.test(g.getURL()) && !g.isLoading()));
const state = () => js("const s=window.sim;return s&&{id:s.b.id,url:s.url,title:s.tab?.title,live:!!s.page?.live,kind:s.page?.kind,html:s.page?.html??'',busy:s.tab?.busy,back:s.canBack,fwd:s.canFwd,tabs:s.tabs.length,engine:s.engine,dialog:s.dialog?.text??null}");
const at = async (re, more = () => true) => {
  let s;
  try { return await until("", async () => { s = await state(); return s && re.test(s.url) && !s.busy && more(s) && s; }); }
  catch { throw new Error(`not at ${re}${more.length ? ` with ${more}` : ""}, but ${JSON.stringify({ ...s, html: s?.html.slice(0, 80) })} h=${await js("const t=sim.tab;return JSON.stringify([t.h,t.i,t.hi,t.wait,t.req])")}`); }
};
const noise = [];
let n = 0;
async function open(id) {
  noise.length = 0;
  await js("Object.keys(localStorage).filter(k=>/\\.engine$/.test(k)).forEach(k=>localStorage.removeItem(k))");
  await wc.loadURL(`iceberg://app/index.html?n=${++n}#/run/${id}`);
  // The terminals measure themselves inside a ResizeObserver, on the website too: the rest is told one frame later, no harm done.
  await js("window.errs=[];addEventListener('error',e=>/^ResizeObserver loop/.test(e.message)||errs.push(e.message));addEventListener('unhandledrejection',e=>errs.push(String(e.reason)));addEventListener('securitypolicyviolation',e=>errs.push('CSP '+e.violatedDirective+' '+e.blockedURI))");
  await until("the browser to start", async () => { const s = await state(); return s?.id === id && !s.busy && (s.kind || s.url); });
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---------- every browser ----------
async function browser(id) {
  await open(id);
  // Tor Browser first connects, and warns that it does not really; browsers with HTTPS-Only on ask before http.
  const press = (re) => js(`[...document.querySelectorAll('.shell button')].find(b=>${re}.test(b.textContent))?.click()`);
  if (id === "tor") { await press(/^Connect$/); await until("Tor to connect", () => js("return !/Connect to Tor|Establishing/.test(document.querySelector('.shell').textContent)")); }
  // Coast shows no page until something is opened from its home screen, behind a tour.
  if (id === "coast") { await press(/^Skip$/); await js("document.querySelector('.hs .tile').click()"); await until("Coast to show a page", () => js("return !document.querySelector('.hs')")); await at(/\.ice/); }
  await js("sim.go('http://site.test/a')");
  if (id === "tor") { const s = await until("the warning", async () => { const s = await state(); return s.dialog && s; }); ok(/Tor/.test(s.dialog), "no warning"); await js("sim.closeDialog(sim.dialog.buttons[0])"); }
  if (/^(tor|librewolf|mullvad)$/.test(id)) { await until("the HTTPS-Only page", () => js("return /HTTP/.test(document.querySelector('.shell').textContent)")); await sleep(100); await press(/Continue to HTTP/); }
  const s = await at(/^site\.test\/a$/, (s) => s.title === "Page a" && /Real page a/.test(s.html));
  if (s.live) {
    const g = await guestAt(/site\.test\/a$/);
    const scripts = await js("return !!sim.caps.js");
    if (!scripts) ok(await g.executeJavaScript("1").then(() => false, () => true), "scripts run in a browser that had none");
    else ok(await g.executeJavaScript("top===window && typeof process==='undefined' && typeof require==='undefined' && typeof iceberg==='undefined'"), "the guest is not a plain top-level page");
    const box = await js("const g=document.querySelector('.guest.on'),r=g?.getBoundingClientRect();if(!r)return null;return{w:r.width|0,h:r.height|0,seen:document.elementsFromPoint(r.x+r.width/2,r.y+r.height*.6).some(e=>e.localName==='webview')}");
    ok(box && box.w > 60 && box.h > 60, `guest box ${JSON.stringify(box)}`);
    ok(box.seen, "the guest is not on the screen");
    if (scripts) await g.executeJavaScript("document.getElementById('next').click()", true);
    else await js("sim.go('site.test/b?from=a')");
  } else await js("sim.go('site.test/b?from=a')");
  await at(/^site\.test\/b\?from=a$/, (s) => /Page b/.test(s.title));
  await js("sim.back()");
  await at(/^site\.test\/a$/, (s) => /Page a/.test(s.title) && s.fwd);
  await js("sim.fwd()");
  await at(/^site\.test\/b/, (s) => /Page b/.test(s.title) && !s.fwd);
  await js("sim.go('home.ice/')");
  await at(/^home\.ice/, (s) => !s.live);
  await js("sim.back()");
  await at(/^site\.test\/b/, (s) => /Page b/.test(s.title) && s.fwd);
  ok(await js("return /Not encrypted: http:\\/\\/site.test/.test(document.querySelector('.plain')?.textContent)"), "no warning about http");
  const errs = await js("return window.errs");
  ok(!errs.length && !noise.length, `errors: ${[...errs, ...noise].slice(0, 3).join(" | ")}`);
  return s.engine;
}

// ---------- the engine itself, on one browser of each kind ----------
const cases = {
  async "https is a guess: falls back to http, but only then"() {
    await open("chrome"); await js("sim.go('plain.test/a')"); await at(/^plain\.test\/a/, (s) => /Page a/.test(s.title));
    await js("sim.go('https://strict.test/a')"); await at(/^strict\.test/, (s) => s.kind === "error");
  },
  async "redirects, forms, new tabs"() {
    await open("chrome"); await js("sim.go('http://x.test/moved')"); await at(/^x\.test\/b$/);
    let g = await guestAt(/\/b$/);
    await g.executeJavaScript("document.getElementById('blank').click()", true);
    await until("a second tab", async () => (await state()).tabs === 2); await at(/^x\.test\/c$/);
    await js("sim.switchTab(0)"); await at(/^x\.test\/b$/);
    await g.executeJavaScript("document.querySelector('form[method=post]').requestSubmit()", true);
    await at(/^x\.test\/post$/, (s) => s.title === "posted"); ok(posts.at(-1) === "POST", "not posted");
  },
  async "history of a tab survives its guest"() {
    await open("chrome"); await js("sim.go('http://x.test/1')"); await at(/\/1$/); await js("sim.go('http://x.test/2')"); await at(/\/2$/);
    const g = await guestAt(/\/2$/); await g.executeJavaScript("history.pushState(0,'','/3');history.replaceState(0,'','/4')"); await at(/\/4$/);
    await js("sim.newTab('newtab')"); await until("the guest to go", () => g.isDestroyed());
    await js("sim.switchTab(0)"); await guestAt(/\/4$/); await js("sim.back()"); await at(/\/2$/, (s) => s.fwd); await js("sim.back()"); await at(/\/1$/);
  },
  async "Stop stops, and the next address works"() {
    const had = slow; await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/); await js("sim.go('http://x.test/slow')"); await until("the request", () => slow === had + 1);
    await js("sim.stop()"); await sleep(400); ok(slow === had + 1, "Stop loaded the page again"); ok(!(await state()).busy, "still busy");
    await js("sim.go('http://x.test/b')"); await at(/\/b$/, (s) => s.title === "Page b"); await js("sim.go('http://x.test/slow')"); await js("sim.go('http://x.test/1')"); await at(/\/1$/, (s) => s.title === "Page 1");
  },
  async "a step back that was stopped leaves the page usable"() {
    await open("chrome"); const had = slow; await js("sim.go('http://x.test/slow')"); await at(/slow$/, (s) => s.title === "slow"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a");
    const g = await guestAt(/\/a$/); await js("sim.back()"); await until("the request", () => slow === had + 2); await js("sim.stop()"); await sleep(100);
    await g.executeJavaScript("document.getElementById('next').click()", true); await at(/^x\.test\/b\?from=a$/, (s) => s.title === "Page b");
  },
  async "steps through history faster than the pages load"() {
    await open("chrome"); for (const p of [1, 2, 3, 4]) { await js(`sim.go('http://x.test/${p}')`); await at(new RegExp(`/${p}$`), (s) => s.title === `Page ${p}`); }
    for (let k = 0; k < 6; k++) {
      await js("sim.back()"); await sleep(k * 7); await js("sim.back()"); await at(/\/2$/, (s) => s.title === "Page 2" && s.fwd);
      await js("sim.fwd()"); await sleep(k * 7); await js("sim.fwd()"); await at(/\/4$/, (s) => s.title === "Page 4" && !s.fwd);
      const h = await js("return sim.tab.h.join()"); ok(h === "newtab,x.test/1,x.test/2,x.test/3,x.test/4", h);
    }
  },
  async "each browser has its own cookies"() {
    for (const [id, want] of [["chrome", "none"], ["chrome", "who=me"], ["firefox", "none"], ["netscape", "none"], ["netscape", "who=me"]]) {
      await open(id); await js("sim.go('http://c.test/cookie')"); await at(/cookie/, (s) => s.title === `cookie ${want}`);
    }
  },
  async "pictures on old pages carry no cookies from one browser to the next"() {
    for (const [i, id] of ["netscape", "netscape", "mosaic"].entries()) { await open(id); await js(`sim.go('http://x.test/pics?${i}')`); await at(/pics/, (s) => /<img/.test(s.html));
      await js("document.querySelector('.vp img').loading='eager'"); // a covered window never gets to its lazy pictures
      await until("the picture", () => pics.length > i); }
    ok(pics.every((c) => c === "clean"), `sent: ${pics.join(", ")}`);
  },
  async "find, zoom, keys and menus reach across"() {
    await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/); const g = await guestAt(/\/a$/);
    await js("sim.findIn('needle')"); await until("two matches", () => js("return sim.find?.count===2"));
    await js("sim.setZoom(1.5)"); await until("zoom", () => Math.abs(g.getZoomFactor() - 1.5) < 0.01);
    await js("window.pressed=0;document.addEventListener('pointerdown',()=>window.pressed++,true);document.querySelector('webview').focus()");
    await until("a press outside the menus", () => js("return window.pressed>0"));
    g.sendInputEvent({ type: "keyDown", keyCode: "T", modifiers: [process.platform === "darwin" ? "meta" : "control"] });
    await until("Ctrl+T to open a tab", async () => (await state()).tabs === 2);
  },
  async "a hostile page stays markup in an old browser"() {
    for (const id of ["netscape", "lynx", "ie"]) {
      await open(id); if (id === "ie") await js("sim.setEngine('period')");
      await js("sim.go('http://x.test/evil')"); await at(/evil$/, (s) => /evil/.test(s.html) && !s.live);
      const left = await js("const d=document.querySelector('.vp .pr')??document.createElement('div');d.querySelectorAll('a,button').forEach(a=>a.click());return{html:sim.page.html,bad:[...d.querySelectorAll('*')].filter(e=>/^(script|style|svg|math|iframe)$/.test(e.localName)||[...e.attributes].some(a=>/^on|^style$|^class$/.test(a.name)&&!e.matches('.real')&&!e.matches('.img-alt'))||/^\\s*javascript:/i.test(e.getAttribute('href')??e.getAttribute('action')??'')).map(e=>e.outerHTML)}");
      ok(!left.bad.length, `${id}: ${left.bad[0]}`); ok(!/onerror|onload|<script|srcdoc|"javascript:/i.test(left.html), `${id}: ${left.html.slice(0, 300)}`);
      await sleep(150); ok(!(await js("return window.pwned")), `${id}: ran ${await js("return window.pwned")}`);
      await js("sim.setEngine('full')").catch(() => {});
    }
  },
  async "forms and pictures of the old way"() {
    await open("netscape"); await js("sim.go('http://x.test/a')"); await at(/\/a$/);
    await js("document.querySelector('.vp form').requestSubmit(document.querySelector('.vp input[type=submit]'))"); await at(/^x\.test\/find\?q=ice&go=Go$/);
    await js("document.querySelectorAll('.vp form')[1].requestSubmit()"); await until("the offer to switch", async () => (await state()).dialog);
    await js("sim.closeDialog(sim.dialog.buttons[0])"); await at(/find/, (s) => s.live && s.engine === "full"); await js("sim.setEngine('period')"); await at(/find/, (s) => !s.live);
  },
  async "each tab keeps the scheme its page came with"() {
    await open("firefox"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a");
    await js("sim.newTab('https://x.test/b')"); await at(/\/b$/, (s) => s.kind === "error"); await js("sim.newTab('https://x.test/a')"); await at(/\/a$/, (s) => s.kind === "error" && s.tabs === 3);
    ok(await js("return !document.querySelector('.plain')"), "the https tab is called unencrypted");
    await js("sim.switchTab(0)"); await sleep(50); ok(await js("return /http:\\/\\/x\\.test/.test(document.querySelector('.plain')?.textContent)"), "the http tab lost its warning");
    await js("sim.reload()"); await at(/\/a$/, (s) => s.title === "Page a");
  },
  async "one address over http and over https in one tab"() {
    for (const [id, engine] of [["chrome", "full"], ["netscape", "period"]]) {
      await open(id); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a"); await js("sim.go('https://x.test/a')"); await at(/\/a$/, (s) => s.kind === "error");
      ok(await js("return !document.querySelector('.plain')"), `${id}: https is called unencrypted`);
      await js("sim.back()"); await at(/\/a$/, (s) => s.title === "Page a" && s.live === (engine === "full"));
      ok(await js("return /http:\\/\\/x\\.test/.test(document.querySelector('.plain')?.textContent)"), `${id}: no warning after Back`);
      await js("sim.fwd()"); await at(/\/a$/, (s) => s.kind === "error"); await js("sim.back()"); await at(/\/a$/, (s) => s.title === "Page a");
      await js("sim.newTab('https://x.test/b')"); await at(/\/b$/, (s) => s.kind === "error"); await js("sim.closeTab(0);sim.reopenClosed()"); await at(/\/a$/, (s) => s.title === "Page a");
    }
  },
  async "an https link never opens over http"() {
    await open("netscape");
    for (const press of ["sim.go(document.querySelector('.vp #real-sec').getAttribute('href'))", "document.querySelector('.vp #real-sec').click()", "document.querySelector('.vp form').requestSubmit()"]) {
      await js("sim.go('http://x.test/links')"); await at(/links$/, (s) => s.title === "links"); await js(press); await at(/^x\.test\/(secret|login)/, (s) => s.kind === "error");
    }
    for (const press of ["document.querySelector('.vp #real-sec').click()", "document.querySelector('.vp form').requestSubmit()"]) {
      await js("sim.go('http://x.test/many')"); await at(/many$/, (s) => s.title === "many"); await js(press); await at(/^x\.test\/(first|login)/, (s) => s.kind === "error");
    }
  },
  async "one browser never sees the pages of another"() {
    await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => /Real page a/.test(s.html));
    const [own, other] = await js("const f=b=>loadPage('x.test/a',{b,lang:'en',caps:sim.caps,sim:b.sim}).html;return[f(sim.b),f({...sim.b,id:'vivaldi'})]");
    ok(/Real page a/.test(own), "no copy for the browser itself"); ok(!/Real page a/.test(other), "the copy of Chrome shows in Vivaldi");
  },
  async "switching to the old way stops the page"() {
    await open("chrome"); await js("sim.go('http://x.test/slow')"); await at(/slow$/, (s) => s.title === "slow"); const had = slow, g = await guestAt(/slow$/);
    await js("sim.setEngine('period')"); await until("the request", () => slow === had + 1);
    await g.executeJavaScript("location.href='/b'", true).catch(() => {}); await at(/slow$/, (s) => !s.live && s.title === "slow"); await sleep(200);
    ok((await js("return sim.tab.h.join()")) === "newtab,x.test/slow", await js("return sim.tab.h.join()"));
  },
  async "Stop before the guest is there"() {
    const had = slow; await open("chrome"); await js("sim.go('http://x.test/slow');sim.stop()"); await sleep(500); ok(slow === had, "loaded after Stop");
    await js("sim.reload()"); await at(/slow$/, (s) => s.title === "slow");
  },
  async "a slow page goes on loading behind another tab"() {
    for (const id of ["firefox", "vivaldi"]) for (const engine of ["full", "period"]) {
      await open(id); await js(`sim.setEngine('${engine}')`); await js("sim.go('http://x.test/slow')"); await sleep(60); await js("sim.newTab('home.ice/')"); await at(/^home/);
      await until(`${id} ${engine}: the page behind`, () => js("const t=sim.tabs[0];return !t.busy&&t.title==='slow'"), 4000);
      await js("sim.switchTab(0)"); await at(/slow$/, (s) => s.title === "slow" && s.live === (engine === "full")); await js("sim.setEngine('full')");
    }
  },
  async "a real page opened behind loads when it is shown"() {
    await open("vivaldi"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a");
    await js("const t=sim.tab;sim.duplicateTab();const n=sim.tab;Object.assign(n,{h:['x.test/c'],i:0,page:null,title:'',busy:true});sim.switchTab(0)");
    await until("the skin to finish it", () => js("return !!sim.tabs[1].page")); await js("sim.switchTab(1)"); await at(/\/c$/, (s) => s.live && s.title === "Page c");
  },
  async "Stop holds on a tab that was opened behind"() {
    await open("vivaldi"); await js("sim.setEngine('period')"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a"); const had = slow;
    await js("sim.duplicateTab();const n=sim.tab;Object.assign(n,{h:['x.test/slow'],i:0,page:null,title:'',busy:true});sim.switchTab(0)");
    await until("the skin to finish it", () => js("return !!sim.tabs[1].page")); await js("sim.switchTab(1)"); await until("the request", () => slow === had + 1);
    await js("sim.stop()"); await sleep(100); ok(!(await state()).busy, "busy after Stop"); await sleep(2000); // a second request for one address waits for the first
    ok(slow === had + 1, "loaded again after Stop"); await js("sim.reload()"); await at(/slow$/, (s) => s.title === "slow"); await js("sim.setEngine('full')");
  },
  async "Stop holds on the first page of a tab"() {
    await open("chrome"); const had = slow; await js("sim.go('http://x.test/slow')"); await until("the request", () => slow === had + 1); await js("sim.stop()"); await sleep(2000);
    const s = await state(); ok(!s.busy && s.title !== "slow" && !guests().some((g) => /slow$/.test(g.getURL()) && g.getTitle() === "slow"), `busy: ${s.busy}, title: ${s.title}, guests: ${guests().map((g) => g.getTitle())}`);
    await js("sim.reload()"); await at(/slow$/, (x) => x.title === "slow");
    // The guest's word that it has begun may come after Stop.
    for (const ms of [0, 5, 10, 20, 30, 45, 60, 80]) {
      await js("sim.newTab('http://x.test/slow')"); await sleep(ms); await js("sim.stop()"); await sleep(250); await until(`rest when stopped after ${ms} ms`, async () => !(await state()).busy);
    }
  },
  async "a page too large to copy does not leave the copy of another"() {
    await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => /Real page a/.test(s.html)); await js("sim.go('http://x.test/big')"); await at(/big$/, (s) => s.title === "big" && !s.busy);
    await until("the copy of page a to go", () => js("return !/Real page a/.test(sim.page.html)"));
  },
  async "a refused warning of Tor Browser leaves nothing loading"() {
    await open("tor"); await until("a page", () => js("return !sim.tab.busy")); await js("sim.go('wiki.ice/');sim.go('http://x.test/a')"); await until("the warning", () => js("return !!sim.dialog"));
    await js("sim.closeDialog(sim.dialog.buttons.at(-1))"); await sleep(300); const s = await state(); ok(!s.busy && !s.live, `busy: ${s.busy}, live: ${s.live}`);
  },
  async "a copy of a tab has a page of its own"() {
    await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a" && s.html); await js("sim.duplicateTab()"); await sleep(300);
    await js("sim.go('http://x.test/b')"); await at(/\/b$/, (s) => s.title === "Page b" && /page b/i.test(s.html)); const first = await js("return sim.tabs[0].page.html");
    ok(!/page b/i.test(first), `the first tab got the page of its copy: ${first.slice(0, 200)}`);
  },
  async "a stopped reload does not blank the tab of another window"() {
    await open("chrome"); await js("sim.go('http://x.test/slow')"); await at(/slow$/, (s) => s.title === "slow" && !s.busy); const had = slow;
    await js("sim.reload()"); await until("the request", () => slow === had + 1); await js("sim.stop()"); await sleep(100);
    await js("window.away=sim.tabs;sim.tabs=[];sim.ti=0;sim.boot('home.ice/')"); await until("the guest to go", () => !guests().some((g) => /slow$/.test(g.getURL())));
    await js("sim.tabs=window.away;sim.ti=0"); await guestAt(/\/slow$/);
  },
  async "links of the .ice web keep their https"() {
    await open("chrome"); for (const l of ["en", "ru"]) { await js(`sim.go('http://${l}.wikipedia.org/x')`); await js("sim.stop()"); } await js("sim.go('wiki.ice/lynx')"); await at(/^wiki/);
    const href = await until("the link", () => js("return [...document.querySelectorAll('.vp a')].map(a=>a.getAttribute('href')).find(h=>/^(en|ru).wikipedia.org/.test(h))"));
    await js(`sim.go(${JSON.stringify(href)})`); const full = await js("return sim.tab.sc[sim.tab.i]"); await js("sim.stop()"); ok(/^https:/.test(full), full);
  },
  async "the bar names the engine of the page on show"() {
    await open("chrome"); await js("sim.go('http://x.test/a')"); await at(/\/a$/, (s) => s.title === "Page a"); await js("sim.newTab('http://x.test/b')"); await at(/\/b$/, (s) => s.title === "Page b");
    await js("sim.setEngine('period')"); await at(/\/b$/, (s) => !s.live && s.title === "Page b"); const bar = () => js("return document.querySelector('.hud .who small').textContent");
    ok(/markup only/.test(await bar()), await bar()); await js("sim.switchTab(0)"); await sleep(50); ok(/Chromium/.test(await bar()), `on a live tab: ${await bar()}`);
  },
  async "a guest in a hidden pane stays hidden"() {
    // ego lite keeps the page of every Space mounted, the hidden ones on top of the first.
    await open("egolite"); await js("sim.go('http://x.test/red')"); await at(/red$/, (s) => s.live && s.title === "red");
    const press = (re) => until(`a button ${re}`, () => js(`const b=[...document.querySelectorAll('.shell button')].find(b=>${re}.test(b.textContent.trim()||b.ariaLabel));b?.click();return !!b`));
    let step = 0, saw;
    const shows = (want) => (step++, until("", async () => {
      const box = await js("const r=document.querySelector('.stage').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height*.2),width:2,height:2}"); // above its terminal
      const [blue, , red] = (await wc.capturePage(box)).toBitmap(); saw = `r${red} b${blue} of ${JSON.stringify(box)}`; return want === "red" ? red > 200 && blue < 60 : blue > 200 && red < 60;
    }).catch(async () => { throw new Error(`step ${step}: ${want} expected, ${saw}; guests ${guests().map((g) => g.getURL())}; ${await js("return innerWidth+'x'+innerHeight+' '+[...document.querySelectorAll('.guest')].map(g=>g.className+' '+getComputedStyle(g).visibility+' '+JSON.stringify(g.getBoundingClientRect()))")}`); }));
    await shows("red"); await press(/^Spaces$/); await press(/^Spaces Overview/); await press(/^New Space$/);
    await until("its address bar", () => js("return document.querySelector('.tool input')?.value===''"));
    await js("const i=document.querySelector('.tool input');i.focus();i.value='http://x.test/blue';i.dispatchEvent(new Event('input',{bubbles:true}));i.form.requestSubmit()");
    await guestAt(/blue$/); await shows("blue"); await press(/^Spaces$/); await press(/^Space 1/); await shows("red"); await sleep(200); await shows("red");
  },
  async "addresses with odd ends"() {
    await open("netscape"); await js("sim.go('http://x.test/links#100%')"); await at(/links#100%$/, (s) => s.title === "links"); ok(!(await js("return errs.length")), await js("return errs.join()"));
    await js("sim.go('http://x.test?Token=AbC')"); await at(/^x\.test\/\?Token=AbC$/, (s) => /Token=AbC/.test(s.html));
    await js("sim.go('http://localhost:" + port + "/a')"); await at(/^localhost:\d+\/a$/, (s) => s.title === "Page a"); await js("sim.go('localhost:" + port + "')"); await at(/^localhost:\d+\/$/, (s) => s.kind === "page");
    await js("sim.go('http://x.test/big')"); await at(/big$/, (s) => /start/.test(s.html) && !/the end/.test(s.html)); ok(await js("return /5 MB/.test(sim.page.html)"), "cut without a word");
    await js("sim.go('view-source:http://x.test/big')"); await at(/^view-source:.*big$/, (s) => /start/.test(s.html)); ok(await js("return /5 MB/.test(sim.page.html)"), "source cut without a word");
  },
  async "no such site"() {
    for (const id of ["chrome", "netscape", "lynx"]) { await open(id); await js("sim.go('http://nowhere.gone/')"); await at(/^nowhere/, (s) => s.kind === "error"); }
  },
  async "a search goes to the web, the .ice web stays"() {
    await open("chrome"); await js("sim.go('two words')"); await at(/^duckduckgo\.com\/\?q=two%20words/, (s) => s.kind === "error");
    await js("sim.go('wiki.ice/')"); await at(/^wiki\.ice/, (s) => s.title === "Browser encyclopedia" && !s.live);
  },
};

// ---------- run ----------
let bad = 0;
const mine = (_x, i) => i % shares === share;
const run = async (name, fn) => { const t = Date.now(); try { const r = await fn(); console.log(`ok    ${name}${r ? ` (${r})` : ""} ${Date.now() - t} ms`); } catch (e) { bad++; console.log(`FAIL  ${name}: ${e.message}`); } };
// Not awaited: Electron holds "ready" back until this module has run to its end.
void app.whenReady().then(async () => {
while (!BrowserWindow.getAllWindows()[0]) await sleep(20);
wc = BrowserWindow.getAllWindows()[0].webContents;
wc.on("console-message", (e) => { if (e.level === "error" && !/net::ERR|Failed to load resource|ResizeObserver loop/.test(e.message)) noise.push(e.message.slice(0, 200)); });
// The windows of the shares lie on top of each other, and Chromium lets covered ones doze. The cases are about timing.
wc.setBackgroundThrottling(false);
if (!only.length) for (const [name, fn] of Object.entries(cases).filter(mine)) await run(name, fn);
wc.setBackgroundThrottling(true);
await wc.loadURL("iceberg://app/index.html?n=0#/");
const ids = only.length ? only : await until("the iceberg", async () => { const a = await js("return window.browserIds"); return a?.length && a; });
for (const id of ids.filter(mine)) await run(id, () => browser(id));
clearTimeout(deadline);
server.close();
app.exit(bad ? 1 : 0);
});
