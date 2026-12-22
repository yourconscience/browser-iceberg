// The engine every simulated browser runs on: tabs, history, loading with period latency,
// bookmarks, find, zoom, dialogs. Skins only draw it and call its methods.
import { load, normalize, display, capsOf } from "./web/web.js";
import { aim, bridge, isReal, LIVE, realSearch, typedScheme } from "./web/real";
import { canFull, defaultEngine, openReal, type Engine } from "./live";
import type { Browser } from "./catalog";
import { prefs } from "./prefs.svelte";
import { play, type SoundName } from "./audio";

export interface Page { title: string; html: string; kind?: "page" | "newtab" | "error"; js?: string;
  /** Desktop app only: a real page, drawn by a guest over the Viewport; html is a cleaned copy of it. */
  live?: boolean;
  /** Desktop app only: a stand-in for a real page that load() of web.js was asked for; shown in a tab, the page is loaded. */
  stub?: boolean }
export interface Tab {
  id: number;
  h: string[];
  i: number;
  title: string;
  busy: boolean;
  /** 0..1 while loading. */
  progress: number;
  page: Page | null;
  pinned: boolean;
  muted: boolean;
  /** Desktop app only: number of the last load or stop, number of the last load a guest has to make (null:
      it has none to make any more), whether that guest has yet to arrive, and the guest's own history
      index for each entry of h; the full address of each entry; number of the last copy taken. */
  req?: number;
  ask?: number | null;
  sc?: string[];
  copy?: number;
  wait?: boolean;
  hi?: (number | null)[];
}
export interface Visit { url: string; title: string; at: number }
export interface Bookmark { url: string; title: string }
export interface DialogButton { label: string; primary?: boolean; act?: () => void }
export interface DialogSpec {
  title?: string;
  text: string;
  icon?: "info" | "warn" | "error" | "question";
  buttons?: DialogButton[];
  /** A text field; its value goes to onSubmit when the primary button is pressed. */
  input?: { label: string; value: string; onSubmit: (v: string) => void };
}

const SEED: [string, string, string][] = [
  ["home.ice/", "Льдина", "The Floe"], ["wiki.ice/", "Энциклопедия", "Encyclopedia"], ["news.ice/", "Ледовые ведомости", "The Ice Gazette"],
  ["test.ice/", "Тест рендеринга", "Rendering test"], ["wiki.ice/tree", "Древо браузеров", "Family tree"], ["penguin.ice/", "Страничка Пингвина", "Penguin's Home Page"],
];

let nextTabId = 1;
let modemPlayed = false;

export class Sim {
  readonly b: Browser;
  tabs = $state<Tab[]>([]);
  ti = $state(0);
  /** Page zoom, 1 = 100%. */
  zoom = $state(1);
  /** Find in page: the viewport fills count; index is the current match. */
  find = $state<{ q: string; count: number; index: number } | null>(null);
  dialog = $state<DialogSpec | null>(null);
  visits = $state<Visit[]>([]);
  bookmarks = $state<Bookmark[]>([]);
  /** Capability switches the user flipped, e.g. { img: 0 } for "Auto Load Images" off. */
  capsOverride = $state<Record<string, number>>({});
  /** "Translate page": load pages in this language instead of the site's. null = no translation. */
  pageLang = $state<"ru" | "en" | null>(null);
  /** Desktop app only: what draws real pages. */
  engine = $state<Engine>("full");
  /** Desktop app only: the one Viewport that holds the guests; a skin may mount several. */
  stage = $state.raw<object | null>(null);
  /** Desktop app only: the guest of the current tab, for the calls that must reach it. */
  guest: { stop(): void; selectAll(): void } | null = null;
  /** Status bar text, e.g. the address of the hovered link. Empty = the skin's default. */
  status = $state("");
  /** Recently closed tabs, newest last. */
  closed = $state<{ h: string[]; i: number; sc?: string[] }[]>([]);
  /** Start page and home page; a skin may set them before the first navigation. */
  start = "home.ice/";
  homeUrl = "home.ice/";
  /** Set by the shell: leave the simulation (File > Close, the window's close box). */
  exit: () => void = () => {};
  /** Set by the shell: open this browser's card (Help > About this browser on the iceberg). */
  info: () => void = () => {};
  /** Set by the viewport: select all text of the page. */
  selectAll: () => void = () => {};
  /** A skin's own key handling; return true when the key was used. */
  onKey: ((e: KeyboardEvent, typing: boolean) => boolean) | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private pending: ReturnType<typeof setTimeout> | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;

  constructor(b: Browser) {
    this.b = b;
    this.bookmarks = this.readBookmarks();
    if (LIVE) this.engine = canFull(b) ? this.getState<Engine>("engine", defaultEngine(b)) : "period";
  }
  /** Draw real pages with Chromium or with the abilities of the browser's year. */
  setEngine(e: Engine) {
    this.engine = e;
    this.setState("engine", e);
    if (isReal(this.url)) this.reload();
  }

  get lang() { return prefs.lang; }
  get dark() { return prefs.dark; }
  get year() { return this.b.sim.year; }
  /** Address bars without http:// and with modern behaviour from 2010 on. */
  get modern() { return this.b.sim.year >= 2010; }
  get tab(): Tab { return this.tabs[this.ti]; }
  get url(): string { const t = this.tab; return t ? t.h[t.i] ?? "" : ""; }
  get page(): Page | null { return this.tab?.page ?? null; }
  get caps(): Record<string, number> { return { ...capsOf(this.b), ...this.capsOverride }; }
  get canBack() { return !!this.tab && this.tab.i > 0; }
  get canFwd() { return !!this.tab && this.tab.i < this.tab.h.length - 1; }
  /** The address as this browser would show it. */
  displayUrl(modern = this.modern) { return display(this.url, modern); }
  t(ru: string, en: string) { return prefs.lang === "ru" ? ru : en; }

  later(fn: () => void, ms: number) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
    this.timers.add(id);
    return id;
  }

  /** Open the first tab. Called by the shell once the skin is mounted. */
  boot(url = this.start) {
    if (this.tabs.length) return;
    this.tabs = [this.blank()];
    this.ti = 0;
    this.go(url);
  }

  private blank(): Tab {
    return { id: nextTabId++, h: [], i: -1, title: "", busy: false, progress: 0, page: null, pinned: false, muted: false };
  }

  go(input: string) {
    const src = /^view-source:/i.test(input.trim());
    const typed = LIVE ? typedScheme(src ? input.trim().slice(12) : input) : undefined;
    const n = realSearch(normalize(src ? input.trim().slice(12) : input) ?? "", this.engine === "period");
    const u = n && src ? "view-source:" + n : n;
    if (!u || !this.tab) return;
    const t = this.tab;
    t.h = [...t.h.slice(0, t.i + 1), u];
    t.i = t.h.length - 1;
    if (isReal(n!)) aim(t, n!, typed);
    this.load();
  }
  back() { if (this.canBack) { this.tab.i--; this.load(); } }
  fwd() { if (this.canFwd) { this.tab.i++; this.load(); } }
  reload() { if (this.url) this.load(); }
  home() { this.go(this.homeUrl); }
  stop() {
    if (this.pending) clearTimeout(this.pending);
    this.stopTicker();
    const t = this.tab;
    // A guest that was not sent off yet stays where it is.
    if (LIVE && t) { t.req = (t.req ?? 0) + 1; if (t.wait) t.ask = null; this.guest?.stop(); }
    if (t?.busy) { t.busy = false; t.progress = 0; if (!t.page) t.title = this.t("Остановлено", "Stopped"); }
  }

  newTab(url = this.start) {
    this.tabs.push(this.blank());
    this.ti = this.tabs.length - 1;
    this.go(url);
  }
  closeTab(i = this.ti) {
    const t = this.tabs[i];
    if (!t) return;
    if (t.h.length) this.closed.push({ h: t.h, i: t.i, sc: t.sc });
    if (LIVE) void bridge!.forget(t.id);
    if (this.tabs.length === 1) { this.tabs = [this.blank()]; this.ti = 0; this.go(this.start); return; }
    this.tabs.splice(i, 1);
    if (this.ti > i || this.ti >= this.tabs.length) this.ti = Math.max(0, this.ti - 1);
  }
  reopenClosed() {
    const c = this.closed.pop();
    if (!c) return;
    const t = this.blank();
    t.h = c.h; t.i = c.i; t.sc = c.sc;
    this.tabs.push(t);
    this.ti = this.tabs.length - 1;
    this.load();
  }
  switchTab(i: number) { if (i >= 0 && i < this.tabs.length) this.ti = i; }
  moveTab(from: number, to: number) {
    if (from === to || !this.tabs[from] || to < 0 || to >= this.tabs.length) return;
    const cur = this.tabs[this.ti];
    const [t] = this.tabs.splice(from, 1);
    this.tabs.splice(to, 0, t);
    this.ti = this.tabs.indexOf(cur);
  }
  duplicateTab(i = this.ti) {
    const s = this.tabs[i];
    if (!s) return;
    const t = this.blank();
    t.h = [...s.h]; t.i = s.i; t.page = s.page && { ...s.page }; t.title = s.title; t.sc = s.sc;
    this.tabs.splice(i + 1, 0, t);
    this.ti = i + 1;
  }

  /** Fetch the current URL of the current tab with this era's latency. */
  load() {
    const t = this.tab, url = this.url;
    if (!t || !url) return;
    if (this.pending) clearTimeout(this.pending);
    this.find = null;
    if (isReal(url.replace(/^view-source:/, ""))) { this.stopTicker(); t.busy = false; if (this.year < 2008) play("nav"); this.anonymous(() => void openReal(this, t)); return; }
    if (LIVE) { t.req = (t.req ?? 0) + 1; t.wait = false; }
    t.busy = true;
    t.progress = 0.02;
    let ms = prefs.reducedMotion ? 0 : this.b.sim.lat * (0.7 + Math.random() * 0.6);
    if (this.year < 2000 && !modemPlayed && prefs.sound && !prefs.reducedMotion) {
      modemPlayed = true;
      play("modem");
      ms += 3800;
    } else if (this.year < 2008) play("nav");
    this.startTicker(t, ms);
    this.pending = this.later(() => {
      const ctx = { b: this.b, lang: this.pageLang ?? prefs.lang, caps: this.caps, sim: this.b.sim };
      let page = load(url.replace(/^view-source:/, ""), ctx) as Page;
      if (url.startsWith("view-source:")) {
        const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
        page = { title: url, html: `<pre class="vsrc">${esc(page.html.trim())}</pre>`, kind: "page" };
      }
      t.page = page;
      t.title = page.title;
      t.busy = false;
      t.progress = 1;
      this.stopTicker();
      if (page.kind !== "newtab" && !url.startsWith("about:")) {
        this.visits = [...this.visits.filter((v) => v.url !== url), { url, title: page.title, at: Date.now() }].slice(-200);
      }
      if (page.kind === "error") play("error");
    }, ms);
  }
  private told = false;
  /** Tor Browser on the iceberg is a drawing: on the real web it would hide nobody. Say so before the first page. */
  private anonymous(open: () => void) {
    if (this.b.id !== "tor" || this.told) return open();
    this.confirm(this.t(
      "Это макет Tor Browser. Настоящие страницы откроются с вашего обычного адреса, не через сеть Tor: сайты и провайдер вас увидят. Открыть?",
      "This is a mock-up of Tor Browser. Real pages will load from your own address, not through the Tor network: sites and your provider can see you. Open anyway?",
    ), () => { this.told = true; open(); }, { icon: "warn", title: this.t("Без анонимности", "Not anonymous") });
  }
  private startTicker(t: Tab, ms: number) {
    this.stopTicker();
    if (!ms) return;
    const start = performance.now();
    this.ticker = setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / ms);
      t.progress = Math.max(t.progress, 0.02 + 0.9 * (1 - Math.pow(1 - k, 2)));
    }, 60);
  }
  private stopTicker() { if (this.ticker) clearInterval(this.ticker); this.ticker = null; }

  // ---------- bookmarks (kept per browser) ----------
  private key(k: string) { return `sim.${this.b.id}.${k}`; }
  private readBookmarks(): Bookmark[] {
    try {
      const raw = localStorage.getItem(this.key("bookmarks"));
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return SEED.slice(0, 4).map(([url, ru, en]) => ({ url, title: prefs.lang === "ru" ? ru : en }));
  }
  private saveBookmarks() { try { localStorage.setItem(this.key("bookmarks"), JSON.stringify(this.bookmarks)); } catch { /* ignore */ } }
  isBookmarked(url = this.url) { return this.bookmarks.some((b) => b.url === url); }
  toggleBookmark(url = this.url, title = this.tab?.title || url) {
    if (!url || url === "newtab") return;
    this.bookmarks = this.isBookmarked(url) ? this.bookmarks.filter((b) => b.url !== url) : [...this.bookmarks, { url, title }];
    this.saveBookmarks();
  }
  /** Per-browser state a skin wants to keep between visits (workspaces, panels, counters). */
  getState<T>(k: string, d: T): T { try { const v = localStorage.getItem(this.key(k)); return v ? JSON.parse(v) : d; } catch { return d; } }
  setState<T>(k: string, v: T) { try { localStorage.setItem(this.key(k), JSON.stringify(v)); } catch { /* ignore */ } }

  // ---------- view ----------
  setZoom(z: number) { this.zoom = Math.round(Math.min(3, Math.max(0.3, z)) * 100) / 100; }
  zoomIn() { this.setZoom(this.zoom + (this.zoom < 1 ? 0.1 : 0.25)); }
  zoomOut() { this.setZoom(this.zoom - (this.zoom <= 1 ? 0.1 : 0.25)); }
  findIn(q: string) { this.find = q ? { q, count: 0, index: 0 } : null; }
  findStep(d: 1 | -1) { if (this.find && this.find.count) this.find.index = (this.find.index + d + this.find.count) % this.find.count; }
  /** Translate the page into the other site language (Edge, Yandex, Whale...) or back. */
  translate(to: "ru" | "en" | null) { this.pageLang = to; this.reload(); }
  /** Flip a capability (e.g. img) and reload, like Netscape's "Auto Load Images". */
  setCap(k: string, on: boolean) { this.capsOverride = { ...this.capsOverride, [k]: on ? 1 : 0 }; this.reload(); }

  // ---------- dialogs ----------
  alert(text: string, o: Partial<DialogSpec> = {}) {
    this.dialog = { text, icon: "info", buttons: [{ label: "OK", primary: true }], ...o };
  }
  confirm(text: string, onYes: () => void, o: Partial<DialogSpec> = {}) {
    this.dialog = { text, icon: "question", buttons: [{ label: "OK", primary: true, act: onYes }, { label: this.t("Отмена", "Cancel") }], ...o };
  }
  prompt(label: string, value: string, onSubmit: (v: string) => void, o: Partial<DialogSpec> = {}) {
    this.dialog = { text: "", input: { label, value, onSubmit }, buttons: [{ label: "OK", primary: true }, { label: this.t("Отмена", "Cancel") }], ...o };
  }
  /** Open-location prompt with this browser's wording. */
  openLocation() { this.prompt(this.t("Адрес", "Location"), this.displayUrl(false), (v) => this.go(v), { title: this.t("Открыть", "Open Location") }); }
  closeDialog(btn?: DialogButton) {
    const d = this.dialog;
    this.dialog = null;
    if (!btn) return;
    if (btn.primary && d?.input) d.input.onSubmit(d.input.value);
    btn.act?.();
  }

  sound(name: SoundName) { play(name); }

  destroy() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.stopTicker();
    if (LIVE) for (const t of this.tabs) void bridge!.forget(t.id);
  }
}

export { normalize, display };
