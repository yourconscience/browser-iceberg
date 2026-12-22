// The desktop app: the same site, plus the real web inside the simulated browsers (docs/LIVE-WEB.md).
// This process owns everything that touches the network. The page asks through the four calls in
// preload.cjs; a real page runs in a <webview> guest that has no way back to the page or to Node.
import { app, BrowserWindow, ipcMain, Menu, nativeTheme, net, protocol, session } from "electron";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, "..", "dist");
/** Set to the address of `npm run dev` to work on the page with hot reload. */
const dev = app.isPackaged ? undefined : process.argv.find((a) => a.startsWith("--dev="))?.slice(6);
/** tools/live-check.mjs drives the page through window.sim. */
const test = !app.isPackaged && !!process.env.ICEBERG_TEST;
const home = dev ?? "iceberg://app/index.html";
const homeOrigin = new URL(home).host;

protocol.registerSchemesAsPrivileged([{ scheme: "iceberg", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// ---------- the site's own files ----------
/** Scripts only from the app itself: a second wall behind the sanitizer of src/lib/web/period.ts. */
function policy() {
  // A checkout on Windows may end lines with CRLF; Chromium turns them into LF before it takes the hash.
  const html = readFileSync(path.join(dist, "index.html"), "utf8").replace(/\r\n?/g, "\n");
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  return ["default-src 'self' data: blob:", `script-src 'self' ${inline.join(" ")}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https: http:",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join("; ");
}
function serveSite() {
  const csp = policy();
  protocol.handle("iceberg", async (req) => {
    const url = new URL(req.url), file = path.normalize(path.join(dist, decodeURIComponent(url.pathname)));
    if (url.host !== "app" || !file.startsWith(dist + path.sep)) return new Response("", { status: 404 });
    const res = await net.fetch(pathToFileURL(file).href, { headers: req.headers }).catch(() => new Response("", { status: 404 }));
    if (!file.endsWith(".html")) return res;
    const headers = new Headers(res.headers);
    headers.set("Content-Security-Policy", csp);
    return new Response(res.body, { status: res.status, headers });
  });
}

/** The pictures of period pages are the only thing the site itself loads from the web. All simulated
    browsers share this session, so nothing in it may know the visitor: no cookies, no cache from the last run. */
function anonymousPictures() {
  const web = { urls: ["http://*/*", "https://*/*"] }, ses = session.defaultSession;
  const without = (headers, re) => Object.fromEntries(Object.entries(headers ?? {}).filter(([k]) => !re.test(k)));
  ses.webRequest.onBeforeSendHeaders(web, (d, done) => done({ requestHeaders: without(d.requestHeaders, /^(cookie|referer)$/i) }));
  ses.webRequest.onHeadersReceived(web, (d, done) => done({ responseHeaders: without(d.responseHeaders, /^set-cookie$/i) }));
  void ses.clearCache();
}

// ---------- one profile per simulated browser ----------
const PROFILE = /^(persist:)?(desktop|mobile)\.[a-z0-9-]{1,40}$/;
/** What a page may do without a question. Camera, microphone, location, notifications and the rest
    are refused: there is no prompt in the simulated browsers to ask with yet. */
const ALLOWED = new Set(["fullscreen", "clipboard-sanitized-write"]);
const ready = new Set();
function profile(name) {
  const ses = session.fromPartition(name);
  if (ready.has(name)) return ses;
  ready.add(name);
  const major = process.versions.chrome.split(".")[0];
  // The reduced strings of Chrome itself: https://www.chromium.org/updates/ua-reduction/
  ses.setUserAgent(/(^|:)mobile\./.test(name)
    ? `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Mobile Safari/537.36`
    : app.userAgentFallback);
  ses.setPermissionRequestHandler((_wc, permission, done) => done(ALLOWED.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED.has(permission));
  return ses;
}
const isWeb = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };

// ---------- the window ----------
let win = null;
const tell = (m) => { if (win && !win.isDestroyed()) win.webContents.send("guest", m); };
/** Tab of the page -> the history of its guest, so a tab that was put away comes back with it. */
const kept = new Map();
/** Tab of the page -> its guest. */
const guestOf = new Map();
/** Tab of the page -> the last go(): its number, and the history entry it steps to, until it is there. */
const asked = new Map();
/** The tab whose guest is being made: Electron creates it right after "will-attach-webview", in the same turn. */
let making = null;
app.on("web-contents-created", (_e, c) => { if (making !== null && c.getType() === "webview") { watch(c, making); making = null; } });

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, backgroundColor: "#0b1622", title: "The Browser Iceberg", autoHideMenuBar: true,
    webPreferences: { preload: path.join(here, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: true, additionalArguments: test ? ["--iceberg-test"] : [] },
  });
  const wc = win.webContents;
  // The window only ever shows the site. Links out of it (sources on the cards) go to the system browser.
  const outside = (url) => { if (isWeb(url)) import("electron").then(({ shell }) => shell.openExternal(url)); };
  wc.setWindowOpenHandler(({ url }) => { outside(url); return { action: "deny" }; });
  wc.on("will-navigate", (e, url) => { if (new URL(url).host !== homeOrigin) { e.preventDefault(); outside(url); } });
  wc.on("did-start-navigation", (d) => { if (d.isMainFrame && !d.isSameDocument) { kept.clear(); guestOf.clear(); asked.clear(); } });

  wc.on("will-attach-webview", (e, prefs, params) => {
    const tab = /^about:blank#(\d+)$/.exec(params.src)?.[1];
    if (!tab || !PROFILE.test(params.partition ?? "")) { e.preventDefault(); return; }
    profile(params.partition);
    delete prefs.preload;
    Object.assign(prefs, { nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false, contextIsolation: true, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, webviewTag: false });
    // The guest starts empty: go() gives it an address, or the history the tab had before.
    params.src = "";
    making = +tab;
  });
  wc.on("did-attach-webview", (_e, guest) => { for (const [tab, g] of guestOf) if (g === guest) tell({ type: "attached", tab }); });
  win.on("closed", () => { win = null; });
  void win.loadURL(home);
}

/** Keys a browser keeps for itself even when the page has the focus. */
const isShortcut = (i) => {
  const mod = process.platform === "darwin" ? i.meta : i.control;
  if (/^F([1356]|1[12])$/.test(i.key)) return true;
  if (i.alt && /^Arrow(Left|Right)$/.test(i.key)) return true;
  return mod && (/^[tnwlrdfghjkpu0-9+=-]$/i.test(i.key) || i.key === "Tab");
};
function watch(guest, tab) {
  guestOf.set(tab, guest);
  const say = (m) => { if (guestOf.get(tab) === guest) tell({ ...m, tab }); };
  const moved = (url) => {
    const nav = guest.navigationHistory;
    if (guestOf.get(tab) === guest) kept.set(tab, { entries: nav.getAllEntries(), index: nav.getActiveIndex() });
    // Two quick steps back: the first may still arrive after the second was asked for. It is not the answer.
    const ask = asked.get(tab), index = nav.getActiveIndex();
    if (!ask || (ask.step != null && ask.step !== index)) return;
    ask.step = null;
    if (isWeb(url)) say({ type: "moved", url, index, n: ask.n });
  };
  guest.on("did-navigate", (_e, url) => moved(url));
  guest.on("did-navigate-in-page", (_e, url, main) => { if (main) moved(url); });
  // Stopped or done: whatever arrives from now on was started by the page.
  guest.on("did-stop-loading", () => { const ask = asked.get(tab); if (ask) ask.step = null; });
  // A page may not lead the guest to files, to the app's own scheme or to another program.
  guest.on("will-navigate", (e, url) => { if (!isWeb(url)) e.preventDefault(); });
  guest.setWindowOpenHandler(({ url }) => { if (isWeb(url)) say({ type: "open", url }); return { action: "deny" }; });
  guest.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown" || !isShortcut(i)) return;
    e.preventDefault();
    say({ type: "key", key: i.key, code: i.code, ctrlKey: i.control, altKey: i.alt, shiftKey: i.shift, metaKey: i.meta });
  });
  guest.on("destroyed", () => { if (guestOf.get(tab) === guest) guestOf.delete(tab); });
}

// ---------- what the page may ask for ----------
/** Only the site itself may ask, never a guest or a frame. */
function handle(name, fn) {
  ipcMain.handle(name, (e, ...a) => {
    if (!win || e.sender !== win.webContents || e.senderFrame !== win.webContents.mainFrame || new URL(e.senderFrame.url).host !== homeOrigin) throw new Error("not allowed");
    return fn(...a);
  });
}

/** Send a guest to an address: back into its own history when that entry is there, else a new load. */
handle("go", async ({ tab, url, index, n }) => {
  const guest = guestOf.get(tab);
  if (!guest || guest.isDestroyed() || !isWeb(url)) return;
  const nav = guest.navigationHistory, fresh = !guest.getURL(), old = kept.get(tab);
  // A load that fails or is replaced by the next one is reported by the guest's own events.
  const quiet = (p) => p.catch(() => {});
  const step = (fresh ? old?.entries[index] : nav.getEntryAtIndex(index ?? -1))?.url === url;
  asked.set(tab, { n, step: step ? index : null });
  if (fresh && step) return void quiet(nav.restore({ entries: old.entries, index }));
  if (step) return void (index === nav.getActiveIndex() ? guest.reload() : nav.goToIndex(index));
  void quiet(guest.loadURL(url));
});
/** A <webview> cannot be stopped from the page before its first document is there. */
handle("stop", (tab) => { const g = guestOf.get(tab); if (g && !g.isDestroyed()) g.stop(); });
handle("forget", (tab) => { kept.delete(tab); asked.delete(tab); });

const MAX = 5e6;
/** The document alone, for browsers older than today's web: decoded text, nothing executed. */
handle("fetch", async (name, url) => {
  if (!PROFILE.test(name) || !isWeb(url)) return { error: "ERR_BLOCKED" };
  try {
    const res = await profile(name).fetch(url, { headers: { Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" }, signal: AbortSignal.timeout(20000) });
    const kind = res.headers.get("content-type") ?? "", type = kind.split(";")[0].trim().toLowerCase() || "text/html";
    const out = { url: res.url || url, status: res.status, type, body: "", cut: false };
    if (!/^text\/|xml$|json$/.test(type)) { await res.body?.cancel(); return out; }
    const parts = [];
    let size = 0;
    for await (const c of res.body ?? []) { parts.push(c); size += c.length; if (size > MAX) { out.cut = true; break; } }
    const bytes = Buffer.concat(parts).subarray(0, MAX); // the last chunk may be of any size
    const charset = /charset=["']?([\w-]+)/i.exec(kind)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString("latin1"))?.[1] ?? "utf-8";
    let decoder;
    try { decoder = new TextDecoder(charset); } catch { decoder = new TextDecoder(); }
    out.body = decoder.decode(bytes);
    return out;
  } catch (e) {
    return { error: /ERR_[A-Z_]+/.exec(String(e?.message))?.[0] ?? (e?.name === "TimeoutError" ? "ERR_TIMED_OUT" : "ERR_FAILED") };
  }
});
handle("theme", (t) => { if (["system", "light", "dark"].includes(t)) nativeTheme.themeSource = t; });

// ---------- start ----------
// Sites see the Chromium that really renders them, without the names of the wrapper.
app.userAgentFallback = app.userAgentFallback.replace(/ (Electron|browser-iceberg)\/\S+/gi, "").replace(/Chrome\/(\d+)[\d.]*/, "Chrome/$1.0.0.0");
void app.whenReady().then(() => {
  if (!dev) serveSite();
  anonymousPictures();
  // Only what the system needs (copy and paste on a Mac, quit). Ctrl+R, Ctrl+W and the zoom keys belong to the simulated browsers.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : [{ label: "File", submenu: [{ role: "quit" }] }]),
    { role: "editMenu" },
    { label: "View", submenu: [{ role: "togglefullscreen" }, ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }])] },
  ]));
  createWindow();
  app.on("activate", () => { if (!win) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
