// Shared helpers of the WebKit and independent-engine skins: the start tiles, a deterministic
// tracker model for privacy reports, reader extraction, search, window state and shortcuts.
import type { Sim, Tab } from "$lib/sim.svelte";
import { load } from "$lib/web/web.js";

/** Pages of the .ice web that start pages offer as favourites: url, ru, en, tile colour. */
export const TILES: [string, string, string, string][] = [
  ["home.ice/", "Льдина", "The Floe", "#2f8fce"],
  ["wiki.ice/", "Энциклопедия", "Encyclopedia", "#5b5f6b"],
  ["news.ice/", "Ведомости", "Ice Gazette", "#c2412c"],
  ["test.ice/", "Тест", "Render test", "#2a9d6f"],
  ["penguin.ice/", "Пингвин", "Penguin", "#1b2a6b"],
  ["w3.ice/", "W3", "W3", "#111111"],
  ["wiki.ice/tree", "Древо", "Family tree", "#8a5a2b"],
  ["search.ice/", "Ледоруб", "Icepick", "#1d6f9f"],
];

export const hostOf = (url: string) => (url || "").replace(/^view-source:/, "").split("/")[0].split("?")[0];

/** Simple string hash, stable across runs. */
export function hash(s: string) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}

/** Fictional third-party trackers of the .ice web, with the companies behind them. */
export const TRACKERS: [string, string][] = [
  ["pixel.floe-ads.ice", "Floe Ads"],
  ["metrics.seal.ice", "Seal Metrics"],
  ["beacon.walrus.ice", "Walrus Beacon"],
  ["cdn.adberg.ice", "Adberg"],
  ["fp.orca.ice", "Orca Fingerprint"],
  ["share.puffin.ice", "Puffin Social"],
  ["tag.narwhal.ice", "Narwhal Tag Manager"],
];
const PER_HOST: Record<string, number> = { "news.ice": 4, "penguin.ice": 2, "search.ice": 1, "home.ice": 1, "w3.ice": 0, "wiki.ice": 0, "test.ice": 1 };

/** Trackers the page at url tries to load: deterministic, so every report agrees. */
export function trackersFor(url: string): [string, string][] {
  if (!url || url === "newtab" || url.startsWith("about:")) return [];
  const h = hostOf(url);
  const base = PER_HOST[h] ?? 0;
  const n = base + (base && hash(url) % 3 === 0 ? 1 : 0);
  const start = hash(h) % TRACKERS.length;
  return Array.from({ length: n }, (_, i) => TRACKERS[(start + i * 3) % TRACKERS.length]);
}

/** Everything a privacy report needs, from the browser's own visit list. */
export function privacyStats(sim: Sim) {
  const sites = new Map<string, Set<string>>();
  const byTracker = new Map<string, { name: string; sites: Set<string> }>();
  for (const v of sim.visits) {
    const h = hostOf(v.url);
    const set = sites.get(h) ?? new Set<string>();
    for (const [dom, name] of trackersFor(v.url)) {
      set.add(dom);
      const t = byTracker.get(dom) ?? { name, sites: new Set<string>() };
      t.sites.add(h);
      byTracker.set(dom, t);
    }
    sites.set(h, set);
  }
  const blocked = sim.visits.reduce((n, v) => n + trackersFor(v.url).length, 0);
  const withTrackers = [...sites.values()].filter((s) => s.size).length;
  return {
    blocked,
    sites: [...sites.entries()].map(([h, s]) => ({ host: h, trackers: [...s] })).sort((a, b) => b.trackers.length - a.trackers.length),
    trackers: [...byTracker.entries()].map(([dom, t]) => ({ dom, name: t.name, sites: [...t.sites] })).sort((a, b) => b.sites.length - a.sites.length),
    pct: sites.size ? Math.round((withTrackers / sites.size) * 100) : 0,
    siteCount: sites.size,
  };
}

const parse = (html: string) => new DOMParser().parseFromString(`<div id="r">${html}</div>`, "text/html").getElementById("r")!;

/** Reader view: the article's headings, paragraphs and lists, nothing else. null = not an article. */
export function readerOf(html: string): { title: string; html: string; minutes: number } | null {
  if (!html) return null;
  const root = parse(html);
  const site = root.querySelector(".site") ?? root;
  if (site.classList.contains("gc") || site.classList.contains("nt")) return null;
  const ps = site.querySelectorAll("p");
  const text = site.textContent ?? "";
  if (ps.length < 2 || text.length < 400) return null;
  site.querySelectorAll("form, input, marquee, script, style, .infobox, img, center > p:empty").forEach((e) => e.remove());
  const keep = site.querySelectorAll("h1, h2, h3, p, ul, ol, dl, blockquote, pre");
  const out: string[] = [];
  let title = "";
  keep.forEach((el) => {
    if (el.parentElement?.closest("ul, ol, dl, blockquote, pre")) return;
    if (el.tagName === "H1" && !title) { title = el.textContent?.trim() ?? ""; return; }
    if (el.tagName === "P" && !(el.textContent ?? "").trim()) return;
    out.push(el.outerHTML);
  });
  const words = text.trim().split(/\s+/).length;
  return { title, html: out.join("\n"), minutes: Math.max(1, Math.round(words / 200)) };
}

/** Facts from a wiki infobox: [label, value]. */
export function factsOf(html: string): [string, string][] {
  if (!html || !html.includes("infobox")) return [];
  const root = parse(html);
  return [...root.querySelectorAll(".infobox tr")].map((tr) => [tr.querySelector("th")?.textContent ?? "", tr.querySelector("td")?.textContent ?? ""] as [string, string]).filter(([a, b]) => a && b);
}

/** An extractive summary: the lead sentence of each paragraph, longest first, in page order. */
export function summaryOf(html: string, n = 3): string[] {
  if (!html) return [];
  const root = parse(html);
  const sents = [...root.querySelectorAll("p, li")]
    .map((p, i) => ({ i, s: ((p.textContent ?? "").trim().match(/^.+?[.!?](\s|$)/)?.[0] ?? (p.textContent ?? "")).trim() }))
    .filter((x) => x.s.length > 40 && x.s.length < 320);
  return sents.sort((a, b) => b.s.length - a.s.length).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
}

/** Headings of the current page, for outlines and tables of contents. */
export function outlineOf(html: string): string[] {
  if (!html) return [];
  return [...parse(html).querySelectorAll("h1, h2, h3")].map((h) => (h.textContent ?? "").trim()).filter(Boolean);
}

/** Search the .ice web the way search.ice does, returning hits instead of a page. */
export function searchHits(sim: Sim, q: string) {
  const page = load("search.ice/?q=" + encodeURIComponent(q), { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as { html: string };
  return [...parse(page.html).querySelectorAll(".hits li")].map((li) => {
    const a = li.querySelector("a")!;
    const lines = (li.innerHTML.split("<br>")[1] ?? "").replace(/<[^>]+>/g, "").trim();
    return { url: a.getAttribute("href") ?? "", title: a.textContent ?? "", snip: lines };
  });
}

export function copyText(text: string) {
  try { navigator.clipboard?.writeText(text).catch(() => fallbackCopy(text)); } catch { fallbackCopy(text); }
}
function fallbackCopy(text: string) {
  const t = Object.assign(document.createElement("textarea"), { value: text });
  document.body.append(t); t.select();
  try { document.execCommand("copy"); } catch { /* ignore */ }
  t.remove();
}

/** "mod+shift+t" style name of a key press with Ctrl or Cmd, or a function key; null otherwise. */
export function combo(e: KeyboardEvent): string | null {
  const mod = e.metaKey || e.ctrlKey;
  if (!mod && !/^F\d+$/.test(e.key)) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return [mod ? "mod" : "", e.shiftKey ? "shift" : "", e.altKey ? "alt" : "", k].filter(Boolean).join("+");
}

/** The browser shortcuts every modern skin shares; extra wins over the defaults. */
export function shortcuts(sim: Sim, o: { focusUrl?: () => void; find?: () => void; extra?: Record<string, () => void> } = {}) {
  const map: Record<string, () => void> = {
    "mod+t": () => sim.newTab(),
    "mod+w": () => sim.closeTab(),
    "mod+shift+t": () => sim.reopenClosed(),
    "mod+r": () => sim.reload(),
    F5: () => sim.reload(),
    "mod+[": () => sim.back(),
    "mod+]": () => sim.fwd(),
    "mod+=": () => sim.zoomIn(),
    "mod++": () => sim.zoomIn(),
    "mod+-": () => sim.zoomOut(),
    "mod+0": () => sim.setZoom(1),
    "mod+d": () => sim.toggleBookmark(),
    "mod+l": () => o.focusUrl?.(),
    F6: () => o.focusUrl?.(),
    "mod+f": () => o.find?.(),
    "mod+g": () => sim.findStep(1),
    "mod+shift+g": () => sim.findStep(-1),
    "mod+alt+u": () => sim.newTab("view-source:" + sim.url),
    "mod+u": () => sim.newTab("view-source:" + sim.url),
    ...(o.extra ?? {}),
  };
  for (let i = 1; i <= 9; i++) map["mod+" + i] = () => sim.switchTab(i === 9 ? sim.tabs.length - 1 : i - 1);
  return (e: KeyboardEvent) => {
    const c = combo(e);
    const f = c ? map[c] : undefined;
    if (!f) return false;
    f();
    return true;
  };
}

/** A tab made outside the Sim (tab groups, restored sessions); the skin loads it lazily. */
let tid = 100000;
export function makeTab(url: string, title = ""): Tab {
  return { id: tid++, h: [url], i: 0, title, busy: false, progress: 0, page: null, pinned: false, muted: false };
}

/** Load the current tab if it was created without a page (lazy tabs of groups and sessions). */
export function lazyLoad(sim: Sim) {
  const t = sim.tab;
  if (t && !t.page && !t.busy && t.h.length) sim.load();
}

/** macOS window state: minimized into the Dock, or full screen. */
export class MacWin {
  min = $state(false);
  full = $state(false);
}

/** Find a position for a popup below an anchor, in the coordinates of a positioned root. */
export function below(anchor: Element | null, root: Element | null, align: "left" | "right" | "center" = "left", gap = 6): string {
  if (!anchor || !root) return "top:48px;left:12px";
  let x = 0, y = 0, el = anchor as HTMLElement | null;
  while (el && el !== root) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent as HTMLElement | null; if (el && !root.contains(el)) break; }
  const a = anchor as HTMLElement;
  const top = y + a.offsetHeight + gap;
  if (align === "right") return `top:${top}px;right:${Math.max(6, (root as HTMLElement).clientWidth - x - a.offsetWidth)}px`;
  if (align === "center") return `top:${top}px;left:${x + a.offsetWidth / 2}px;transform:translateX(-50%)`;
  return `top:${top}px;left:${Math.max(6, x)}px`;
}

/** Minutes past a time, as a browser history list words it. */
export function ago(sim: Sim, at: number) {
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return sim.t("только что", "just now");
  if (m < 60) return sim.t(`${m} мин назад`, `${m} min ago`);
  return new Date(at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" });
}

/** The tile letter and colour of a url, for favourites grids and favicons. */
export function tileOf(url: string, title?: string): { letter: string; color: string } {
  const t = TILES.find(([u]) => u === url) ?? TILES.find(([u]) => hostOf(u) === hostOf(url));
  const letter = ((title || hostOf(url) || "?").replace(/^the /i, "").trim()[0] || "?").toUpperCase();
  return { letter, color: t ? t[3] : `hsl(${hash(hostOf(url)) % 360} 45% 45%)` };
}

export interface Sug { kind: "search" | "bm" | "hist" | "tab"; url: string; title: string }
/** Address bar suggestions: the top hit from bookmarks and history, then a search, then the rest. */
export function suggest(sim: Sim, q: string, n = 6, tabs = false): Sug[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const seen = new Set<string>();
  const out: Sug[] = [];
  const add = (kind: Sug["kind"], url: string, title: string) => { if (!url || url === "newtab" || seen.has(url) || out.length >= n) return; seen.add(url); out.push({ kind, url, title }); };
  const match = (u: string, t: string) => u.toLowerCase().includes(s) || t.toLowerCase().includes(s);
  if (tabs) sim.tabs.forEach((t, i) => { if (i !== sim.ti && t.h[t.i] && match(t.h[t.i], t.title)) add("tab", t.h[t.i], t.title); });
  for (const b of sim.bookmarks) if (match(b.url, b.title)) add("bm", b.url, b.title);
  for (const v of [...sim.visits].reverse()) if (match(v.url, v.title)) add("hist", v.url, v.title);
  for (const [u, ru, en] of TILES) if (match(u, ru + " " + en)) add("hist", u, sim.t(ru, en));
  const search: Sug = { kind: "search", url: q.trim(), title: q.trim() };
  return out.length ? [out[0], search, ...out.slice(1)] : [search];
}
