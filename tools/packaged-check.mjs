// Opens the app that `npm run app:dist` packed, as a visitor gets it, and visits a page of its own server in it.
//   npm run app:dist && npm run app:dist-test       (on a machine without a screen: xvfb-run -a ...)
// tools/live-check.mjs checks every browser; this one checks what only packing can break.
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";

const arm = process.arch === "arm64";
const exe = {
  darwin: `release/mac${arm ? "-arm64" : ""}/Browser Iceberg.app/Contents/MacOS/Browser Iceberg`,
  win32: "release/win-unpacked/Browser Iceberg.exe",
  linux: "release/linux-unpacked/browser-iceberg",
}[process.platform];
if (!existsSync(exe)) { console.log(`FAIL  no ${exe}: run npm run app:dist first`); process.exit(1); }

const agents = {};
const server = http.createServer((q, r) => { agents[q.url] = q.headers["user-agent"]; r.setHeader("Content-Type", "text/html"); r.end(`<title>packed</title>page ${q.url}`); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const web = `http://127.0.0.1:${server.address().port}`;

const home = mkdtempSync(path.join(os.tmpdir(), "iceberg-packed-"));
const root = process.getuid?.() === 0 ? ["--no-sandbox"] : []; // Chromium refuses to run as root with its sandbox
const app = spawn(exe, [...root, "--remote-debugging-port=0", `--user-data-dir=${home}`], { stdio: ["ignore", "ignore", "pipe"] });
let err = "";
app.stderr.on("data", (d) => (err += d));

const until = async (what, fn, ms = 30000) => {
  for (const end = Date.now() + ms; ;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() > end || app.exitCode !== null) throw new Error(`${what}\n${err.slice(-1500)}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};
let code = 0;
try {
  const port = await until("no answer from the app", () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(err)?.[1]);
  const targets = () => fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const page = await until("the site did not open", async () => (await targets()).find((t) => t.url.startsWith("iceberg://app/")));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const js = (expression) => new Promise((ok, no) => {
    const n = ++id;
    const late = setTimeout(() => no(new Error(`no answer to ${expression.slice(0, 80)}`)), 30000);
    ws.addEventListener("close", () => { clearTimeout(late); no(new Error(`the app closed\n${err.slice(-1500)}`)); }, { once: true });
    const hear = (m) => { const a = JSON.parse(m.data); if (a.id !== n) return; clearTimeout(late); ws.removeEventListener("message", hear); a.result?.exceptionDetails ? no(new Error(a.result.exceptionDetails.exception?.description)) : ok(a.result?.result?.value); };
    ws.addEventListener("message", hear);
    ws.send(JSON.stringify({ id: n, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  await until("no bridge", () => js("!!window.iceberg && !iceberg.test"));
  const old = await js(`iceberg.fetch("persist:desktop.netscape", "${web}/old").then((r) => r.body ?? r.error)`);
  if (old !== "<title>packed</title>page /old") throw new Error(`the old way got ${old}`);
  const video = await js(`new Promise((done) => { const v = document.createElement("video"); v.muted = true; v.onplaying = () => done("plays"); v.onerror = () => done(v.error.message); v.src = "/video.mp4"; v.play().catch(() => {}); })`);
  if (video !== "plays") throw new Error(`the video of the iceberg: ${video}`);
  await js("location.hash = '#/run/chrome'");
  await until("Chrome did not start", () => js("!!document.querySelector('.shell input')"));
  await until("no page in Chrome", async () => {
    await js(`(() => { const i = document.querySelector('.shell input'); i.focus(); i.value = '${web}/new'; i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); i.form?.requestSubmit(); })()`);
    await new Promise((r) => setTimeout(r, 1000));
    return (await targets()).some((t) => t.type === "webview" && t.url === `${web}/new`);
  });
  const told = Object.values(agents).find((a) => /iceberg|electron/i.test(a));
  if (told || !agents["/new"]) throw new Error(`user agent: ${told}`);
  console.log(`ok    ${exe} opens the real web both ways; user agent ${agents["/new"]}`);
} catch (e) { code = 1; console.log(`FAIL  ${e.message}`); }
app.kill();
await Promise.race([new Promise((r) => app.on("exit", r)), new Promise((r) => setTimeout(r, 5000))]);
server.close();
try { rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows lets go of the files later */ }
process.exit(code);
