// How a simulated browser opens a real address. Two ways, the visitor can switch between them:
//   full     Chromium itself draws the page, in a guest over the Viewport (src/sim/Guests.svelte);
//   period   the document is fetched, stripped to markup and drawn with the abilities of the browser's
//            year, like the pages of the .ice web (src/lib/web/period.ts).
import type { Sim, Tab, Page } from "./sim.svelte";
import { load, capsOf } from "./web/web.js";
import { aim, arrived, bridge, isReal, profileOf, remember, schemeAt, toReal, tryPlain } from "./web/real";
import type { Browser } from "./catalog";

export type Engine = "full" | "period";
/** Terminals draw characters and keypad phones walk from link to link with their own pointer: a guest
    would have no page area there, or no way to press anything. */
const KEYS = new Set<string>(["terminal", "wapphone", "featurephone", "j2me", "symbian", "blackberry", "kaios"]);
export const canFull = (b: Browser) => !!bridge?.chromium && !KEYS.has(b.sim.desk);
/** Browsers that know style sheets get the whole page; for older ones today's page is markup. */
export const defaultEngine = (b: Browser): Engine => (canFull(b) && capsOf(b).css ? "full" : "period");

/** The tab is loading a real page, which goes on in the background: skins need not finish it. */
export const loadsItself = (t: Tab) => t.req !== undefined && isReal((t.h[t.i] ?? "").replace(/^view-source:/, ""));

/** Load the real address the tab stands on; after "view-source:", its markup. */
export async function openReal(sim: Sim, t: Tab) {
  const source = t.h[t.i].startsWith("view-source:"), url = t.h[t.i].replace(/^view-source:/, "");
  const n = (t.req = (t.req ?? 0) + 1), full = sim.engine === "full" && !source;
  t.busy = true;
  t.progress = 0.1;
  if (!schemeAt(t)) aim(t, url);
  if (full) {
    // The Viewport shows the guest of a live page; Guests.svelte sends it where the tab's history points.
    if (!t.page?.live) t.page = { title: t.title, html: "", kind: "page", live: true };
    t.wait = true;
    t.ask = n;
    return;
  }
  // The guest of the page before must not walk on meanwhile; the cleaned copy of its page stays on show.
  t.wait = false;
  t.ask = null;
  // A stand-in that asked for this load must not ask again after Stop.
  if (t.page?.live || t.page?.stub) t.page = { ...t.page, live: false, stub: false };
  const href = toReal(url, schemeAt(t));
  const r = href ? await bridge!.fetch(profileOf(sim.b), href) : { error: "ERR_INVALID_URL" };
  if (t.req !== n) return;
  if (r.error !== undefined) return failed(sim, t, r.error);
  const { answerPage, cutNote, esc } = await import("./web/period");
  if (t.req !== n) return;
  const [at, scheme] = arrived(r.url, /#.*/.exec(url)?.[0]);
  if (!source) { t.h[t.i] = at; aim(t, at, scheme); }
  show(sim, t, source
    ? { title: "view-source:" + at, html: `<pre class="vsrc">${esc(r.body)}</pre>${cutNote(r, sim.t.bind(sim))}`, kind: "page" }
    : answerPage(r, !!sim.caps.img, sim.t.bind(sim)));
}

function show(sim: Sim, t: Tab, page: Page) {
  t.page = page;
  t.title = page.title;
  t.busy = false;
  t.progress = 1;
  if (page.kind !== "error" && isReal(t.h[t.i])) { remember(sim.b, t.h[t.i], page); visited(sim, t); }
}
const visited = (sim: Sim, t: Tab) => {
  const url = t.h[t.i];
  sim.visits = [...sim.visits.filter((v) => v.url !== url), { url, title: t.title || url, at: Date.now() }].slice(-200);
};

/** The guest arrived somewhere: a redirect, a link, a step in its history, an address changed by a script. */
export function moved(sim: Sim, t: Tab, href: string, index: number) {
  if (!t.page?.live) return;
  const [url, scheme] = arrived(href), hi = (t.hi ??= []);
  if (t.wait || hi[t.i] === index) t.h[t.i] = url;
  else {
    const known = hi.findIndex((x, k) => x === index && t.h[k] === url);
    if (known >= 0) t.i = known;
    else { t.h = [...t.h.slice(0, t.i + 1), url]; hi.length = t.h.length - 1; t.i++; }
  }
  aim(t, url, scheme);
  t.wait = false;
  hi[t.i] = index;
  if (t.busy) t.progress = Math.max(t.progress, 0.5);
}

/** The copy of a guest's page that reader modes, assistants, previews and "Save as" of the skins read.
    A guest without scripts cannot be asked for its document (`from` is null): it is fetched once more. */
export async function copied(sim: Sim, t: Tab, from: Promise<string> | null) {
  const url = t.h[t.i], href = toReal(url, schemeAt(t)), n = (t.copy = (t.copy ?? 0) + 1);
  if (!href) return;
  const html = await (from ?? bridge!.fetch(profileOf(sim.b), href).then((r) => (r.error === undefined && r.type === "text/html" ? r.body : ""))).catch(() => "");
  const { periodPage } = await import("./web/period");
  if (!t.page?.live || t.h[t.i] !== url || t.copy !== n) return;
  if (html.length > 4e6) { t.page.html = `<p>${sim.t("Страница слишком велика, чтобы сделать её копию.", "This page is too large to make a copy of it.")}</p>`; visited(sim, t); return; }
  t.page.html = periodPage(html, { base: href, images: false }).html;
  remember(sim.b, url, { title: t.title, html: t.page.html });
  visited(sim, t);
}

/** No answer. The browser shows its own error page, as it does for a wrong .ice address. */
export function failed(sim: Sim, t: Tab, error: string) {
  const url = t.h[t.i].replace(/^view-source:/, "");
  t.wait = false;
  if (tryPlain(t, url, error)) { void openReal(sim, t); return; }
  show(sim, t, load(url, { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim, failed: error }) as Page);
}
