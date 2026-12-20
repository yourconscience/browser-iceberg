// The Chromium kit: what every Chromium-family skin shares. One Cr per running skin keeps the
// browser's own state (settings, downloads, reading list, extensions, tab groups, popups) on top
// of the Sim engine, and knows the browser's internal pages (chrome://settings and friends).
import type { Sim, Tab } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import { BROWSERS, nameOf } from "$lib/catalog";

export const FONT_WIN = `"Segoe UI Variable Text", "Segoe UI", "CR Selawik", "CR Noto", system-ui, sans-serif`;
export const FONT_MAC = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "CR Inter", system-ui, sans-serif`;
export const FONT_GNOME = `"Adwaita Sans", Cantarell, "CR Adwaita", "CR Noto", system-ui, sans-serif`;

export type Pair = [string, string];

export interface CrItem {
  label?: string;
  icon?: string;
  key?: string;
  act?: () => void;
  checked?: boolean;
  disabled?: boolean;
  sep?: boolean;
  items?: CrItem[];
  /** A special row: the zoom row of Chrome's menu, or a heading. */
  kind?: "zoom" | "head";
  /** A colour dot instead of an icon (tab groups). */
  dot?: string;
}

export interface FlagDef { id: string; title: string; desc: string; opts: string[] }
export interface ExtDef { id: string; name: Pair; desc: Pair; icon: string; color: string; mv2?: boolean }
export interface Download { id: number; name: string; url: string; size: string; at: number; kind: "html" | "pdf" | "video" | "crx" }
export interface ReadItem { url: string; title: string; read: boolean; at: number }
export interface Group { id: number; name: string; color: string; collapsed: boolean }
export interface Shortcut { title: string; url: string }

export interface Fork {
  /** Scheme of internal pages in the address bar: chrome, browser, coccoc, se, qqbrowser. */
  scheme: string;
  /** Product name in menus and the About page. */
  product: string;
  /** Short name: "Chrome", "Chromium". */
  short: string;
  /** The interface is Russian by default (Yandex, Amigo). */
  ruUi?: boolean;
  /** Google account services: sign-in, sync, Safe Browsing. */
  google?: boolean;
  /** Offer page translation. */
  translate?: boolean;
  /** Internal pages this browser has. */
  pages: string[];
  flags?: FlagDef[];
  exts?: ExtDef[];
  /** Theme mode when nothing was chosen: modern browsers follow the system. */
  mode?: "device" | "light" | "dark";
  /** A browser from before dark themes: no mode switch in the settings. */
  noDark?: boolean;
  /** Closing the last tab closes the window, as in Chrome. */
  lastTabCloses?: boolean;
  /** Shortcuts on the new tab page out of the box. */
  shortcuts?: Shortcut[];
  /** Name of the default search engine. */
  engine?: Pair;
  /** Titles and icons of this browser's own internal pages. */
  own?: Record<string, { n: Pair; icon: string }>;
  /** Tab titles for addresses the skin draws itself, by host. */
  hosts?: Record<string, [string, string]>;
  /** Settings that differ from Chrome's out of the box. */
  init?: Partial<Settings>;
}

export interface Settings {
  mode: "device" | "light" | "dark";
  accent: string | null;
  homeBtn: boolean;
  homeUrl: string;
  bar: boolean;
  engine: "icepick" | "wiki";
  startup: "ntp" | "continue" | "page";
  startupUrl: string;
  translate: boolean;
  askSave: boolean;
  zoom: number;
  isDefault: boolean;
  cookies3p: boolean;
  safe: "standard" | "enhanced" | "off";
  ui: "ru" | "en" | null;
  /** Fork-specific settings. */
  x: Record<string, any>;
}

export const GROUP_COLORS: { c: string; n: Pair }[] = [
  { c: "#5f6368", n: ["Серый", "Grey"] }, { c: "#1a73e8", n: ["Синий", "Blue"] }, { c: "#d93025", n: ["Красный", "Red"] },
  { c: "#f9ab00", n: ["Жёлтый", "Yellow"] }, { c: "#188038", n: ["Зелёный", "Green"] }, { c: "#d01884", n: ["Розовый", "Pink"] },
  { c: "#a142f4", n: ["Фиолетовый", "Purple"] }, { c: "#007b83", n: ["Голубой", "Cyan"] }, { c: "#fa903e", n: ["Оранжевый", "Orange"] },
];

/** Accent colours of "Customize Chrome". */
export const ACCENTS: { c: string; n: Pair }[] = [
  { c: "#4285f4", n: ["Синий", "Blue"] }, { c: "#00897b", n: ["Бирюзовый", "Aqua"] }, { c: "#43a047", n: ["Зелёный", "Green"] },
  { c: "#c0ca33", n: ["Лайм", "Citron"] }, { c: "#f6bf26", n: ["Жёлтый", "Yellow"] }, { c: "#f4511e", n: ["Оранжевый", "Apricot"] },
  { c: "#e67c73", n: ["Розовый", "Rose"] }, { c: "#8e24aa", n: ["Фиолетовый", "Violet"] }, { c: "#5e6b7a", n: ["Серый", "Grey"] },
];

export const SITES: Shortcut[] = [
  { title: "Floe", url: "home.ice/" }, { title: "Wiki", url: "wiki.ice/" }, { title: "Gazette", url: "news.ice/" },
  { title: "Test", url: "test.ice/" }, { title: "Penguin", url: "penguin.ice/" }, { title: "W3", url: "w3.ice/" },
];
const SITE_RU: Record<string, string> = { "home.ice/": "Льдина", "wiki.ice/": "Энциклопедия", "news.ice/": "Ведомости", "test.ice/": "Тест", "penguin.ice/": "Пингвин", "w3.ice/": "W3", "wiki.ice/tree": "Древо" };
const SITE_EN: Record<string, string> = { "home.ice/": "The Floe", "wiki.ice/": "Encyclopedia", "news.ice/": "Ice Gazette", "test.ice/": "Rendering test", "penguin.ice/": "Penguin", "w3.ice/": "W3", "wiki.ice/tree": "Family tree" };
export const siteName = (url: string, ru: boolean) => (ru ? SITE_RU : SITE_EN)[url] ?? display(url, true);

/** A favicon for the .ice web: a letter on the site's colour. */
const HOST_COLORS: Record<string, [string, string]> = {
  "home.ice": ["#1d6f9f", "Л"], "wiki.ice": ["#3b3b3b", "W"], "news.ice": ["#8a3b12", "В"], "test.ice": ["#2b8a3e", "T"],
  "penguin.ice": ["#000080", "P"], "search.ice": ["#0b57d0", "Л"], "w3.ice": ["#555", "W3"],
};
export function favOf(url: string, ru: boolean): { bg: string; ch: string } | null {
  const host = url.split("/")[0];
  const h = HOST_COLORS[host];
  if (!h) return null;
  const ch = host === "home.ice" || host === "search.ice" ? (ru ? "Л" : host === "home.ice" ? "F" : "I") : host === "news.ice" ? (ru ? "В" : "G") : h[1];
  return { bg: h[0], ch };
}

/** The date of a timestamp moved into the simulated year. */
export function simDate(at: number, year: number) {
  const d = new Date(at);
  d.setFullYear(year);
  return d;
}

export const macKey = (k: string) => k.replace("Ctrl+Shift+", "⇧⌘").replace("Ctrl+", "⌘").replace("Alt+", "⌥").replace(/Del$/, "⌫");
const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

const PAGE_TITLES: Record<string, Pair> = {
  settings: ["Настройки", "Settings"], help: ["О браузере", "About"], history: ["История", "History"],
  downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"], extensions: ["Расширения", "Extensions"],
  flags: ["Experiments", "Experiments"], version: ["О версии", "About Version"],
};
const PAGE_ICONS: Record<string, string> = {
  settings: "gear-six", help: "info", history: "clock-counter-clockwise", downloads: "download-simple", bookmarks: "star",
  extensions: "puzzle-piece", flags: "magic-wand", version: "info",
};

export interface Sugg { kind: "search" | "url" | "bookmark" | "history" | "page" | "bang" | "fix"; text: string; sub?: string; go: string }

let dlId = 1;

export class Cr {
  readonly sim: Sim;
  readonly cfg: Fork;
  /** The open popup: "app", "profile", "ext", "tabs", "star", "translate", "info", "zoom", "dl", "group:<id>", "tab:<id>"... */
  pop = $state<string | null>(null);
  /** Where a context menu opened, relative to the window. */
  popAt = $state<{ x: number; y: number } | null>(null);
  panel = $state<string | null>(null);
  findOpen = $state(false);
  printing = $state(false);
  clearing = $state(false);
  note = $state<string | null>(null);
  set = $state<Settings>(null as unknown as Settings);
  downloads = $state<Download[]>([]);
  reading = $state<ReadItem[]>([]);
  /** Addresses of bookmarks kept in "Other bookmarks": they are not on the bookmarks bar. */
  other = $state<string[]>([]);
  ext = $state<Record<string, { on: boolean; pin: boolean; gone?: boolean }>>({});
  extDev = $state(false);
  groups = $state<Group[]>([]);
  tg = $state<Record<number, number>>({});
  shortcuts = $state<Shortcut[]>([]);
  profile = $state<{ name: string; color: string }>({ name: "", color: "#1a73e8" });
  flags = $state<Record<string, string>>({});
  flagsNext = $state<Record<string, string> | null>(null);
  /** Night Owl: pages dark for every site. */
  owl = $state(false);
  /** Full screen (F11): no tab strip, no toolbar, no taskbar. */
  full = $state(false);
  /** The incognito window: its own tabs, and a history that is dropped when it closes. */
  inc = $state(false);
  private stash: { tabs: Tab[]; ti: number; visits: Sim["visits"]; closed: Sim["closed"] } | null = null;
  /** The window element, for window events the desktop listens to. */
  root: HTMLElement | null = null;
  /** The link under the page context menu, and a skin's extra items for it. */
  ctxLink = $state<string | null>(null);
  ctxExtra: ((link: string | null) => CrItem[]) | null = null;
  /** A class for single tabs: Atom's incognito tabs inside the normal window. */
  tabClass: ((t: Tab) => string) | null = null;
  /** Set by the omnibox: focus it (Ctrl+L). */
  focusOmni: () => void = () => {};
  private noteTimer: ReturnType<typeof setTimeout> | undefined;
  private nextGroup = 1;

  constructor(sim: Sim, cfg: Fork) {
    this.sim = sim;
    this.cfg = cfg;
    const d = this.defaults();
    const s = sim.getState<Partial<Settings>>("cr.set", {});
    this.set = { ...d, ...s, x: { ...d.x, ...(s.x || {}) } };
    this.downloads = sim.getState<Download[]>("cr.dl", []);
    dlId = Math.max(dlId, ...this.downloads.map((x) => x.id + 1));
    this.reading = sim.getState<ReadItem[]>("cr.rl", []);
    this.other = sim.getState<string[]>("cr.other", []);
    const ext = sim.getState<Record<string, { on: boolean; pin: boolean }>>("cr.ext", {});
    for (const e of cfg.exts ?? DEMO_EXTS) this.ext[e.id] = ext[e.id] ?? { on: true, pin: e.id === "words" };
    for (const [k, v] of Object.entries(ext)) if (!this.ext[k]) this.ext[k] = v;
    this.shortcuts = sim.getState<Shortcut[]>("cr.sc", cfg.shortcuts ?? SITES.slice(0, 5).map((x) => ({ title: siteName(x.url, this.ru), url: x.url })));
    this.profile = sim.getState("cr.prof", { name: this.t("Пользователь 1", "Person 1"), color: "#1a73e8" });
    this.flags = sim.getState("cr.flags", {});
    this.owl = sim.getState("cr.owl", false);
    if (this.set.zoom !== 1) sim.setZoom(this.set.zoom);
    // Startup pages.
    if (this.set.startup === "page" && this.set.startupUrl) sim.start = this.set.startupUrl;
    if (this.set.startup === "continue") {
      const saved = sim.getState<string[]>("cr.open", []);
      if (saved.length) sim.start = saved[0];
    }
    sim.homeUrl = this.set.homeUrl || "newtab";
    this.applyPageTheme();
  }

  defaults(): Settings {
    return {
      mode: this.cfg.mode ?? "device", accent: null, homeBtn: false, homeUrl: "newtab", bar: false, engine: "icepick",
      startup: "ntp", startupUrl: "home.ice/", translate: !!this.cfg.translate, askSave: false, zoom: 1, isDefault: false,
      cookies3p: true, safe: "standard", ui: null, x: {}, ...this.cfg.init,
    };
  }

  /** The interface language: Yandex and Amigo speak Russian unless told otherwise. */
  get ru() { return this.set?.ui ? this.set.ui === "ru" : this.cfg.ruUi ? true : this.sim.lang === "ru"; }
  t(ru: string, en: string) { return this.ru ? ru : en; }
  tt(p: Pair) { return this.ru ? p[0] : p[1]; }

  get dark() { return this.inc || (this.set.mode === "device" ? this.sim.dark : this.set.mode === "dark"); }

  /** Colour variables of the chosen theme colour, for the window's style attribute. */
  get tint() {
    const a = this.set.accent;
    if (!a) return "";
    return this.dark
      ? `--cr-frame:color-mix(in srgb,${a} 26%,#151515);--cr-tool:color-mix(in srgb,${a} 14%,#252525);--cr-omni:color-mix(in srgb,${a} 10%,#1b1b1b);--cr-omni-hover:color-mix(in srgb,${a} 14%,#222);--cr-accent:color-mix(in srgb,${a} 55%,#fff);--ntp-bg:color-mix(in srgb,${a} 10%,#1f1f1f);--ip-nav-hi:color-mix(in srgb,${a} 35%,#222);--ip-accent:color-mix(in srgb,${a} 55%,#fff)`
      : `--cr-frame:color-mix(in srgb,${a} 26%,#fff);--cr-tool:color-mix(in srgb,${a} 6%,#fff);--cr-omni:color-mix(in srgb,${a} 13%,#fff);--cr-omni-hover:color-mix(in srgb,${a} 18%,#fff);--cr-accent:color-mix(in srgb,${a} 80%,#000);--ntp-bg:color-mix(in srgb,${a} 6%,#fff);--ip-nav-hi:color-mix(in srgb,${a} 25%,#fff);--ip-accent:color-mix(in srgb,${a} 80%,#000)`;
  }

  save(k: keyof Settings, v: any) {
    (this.set as any)[k] = v;
    this.sim.setState("cr.set", this.set);
    if (k === "homeUrl") this.sim.homeUrl = v || "newtab";
    if (k === "mode") this.applyPageTheme();
    if (k === "zoom") this.sim.setZoom(v);
  }
  saveX(k: string, v: any) { this.set.x[k] = v; this.sim.setState("cr.set", this.set); }
  resetSettings() {
    this.set = this.defaults();
    this.sim.setState("cr.set", this.set);
    this.sim.homeUrl = "newtab";
    this.sim.setZoom(1);
    this.applyPageTheme();
  }
  /** Light mode keeps pages light too; device and dark let pages follow the site theme. */
  applyPageTheme() {
    const o = { ...this.sim.capsOverride };
    if (this.set.mode === "light") o.dark = 0; else delete o.dark;
    this.sim.capsOverride = o;
  }

  /** A shortcut as this system writes it: Ctrl+Shift+T, or ⇧⌘T on a Mac. */
  key(k: string) { return this.sim.b.sim.desk === "macos" ? macKey(k) : k; }

  /** Tell the desktop about the window: minimize, maximize, snap-left, snap-right, fullscreen, unfullscreen. */
  win(what: string) { this.root?.dispatchEvent(new CustomEvent("simwindow", { detail: what, bubbles: true })); }
  setFull(on: boolean) { this.full = on; this.close(); this.win(on ? "fullscreen" : "unfullscreen"); }

  flash(msg: string, ms = 2600) {
    this.note = msg;
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => (this.note = null), ms);
  }
  toggle(p: string) { this.pop = this.pop === p ? null : p; this.popAt = null; }
  close() { this.pop = null; this.popAt = null; }

  // ---------- incognito ----------
  openIncognito(url = "newtab") {
    const sim = this.sim;
    this.close();
    this.panel = null;
    if (this.inc) { sim.newTab(url); return; }
    sim.stop();
    this.stash = { tabs: sim.tabs, ti: sim.ti, visits: sim.visits, closed: sim.closed };
    this.inc = true;
    sim.visits = [];
    sim.closed = [];
    sim.tabs = [];
    sim.ti = 0;
    sim.boot(url);
  }
  closeIncognito() {
    const s = this.stash, sim = this.sim;
    this.close();
    if (!s) return;
    sim.stop();
    this.inc = false;
    this.stash = null;
    sim.ti = 0;
    sim.tabs = s.tabs;
    sim.ti = s.ti;
    sim.visits = s.visits;
    sim.closed = s.closed;
    this.flash(this.t("Окно инкогнито закрыто, история удалена", "Incognito window closed, its history is gone"));
  }
  /** The window's close button: the incognito window gives way to the normal one. */
  closeWindow() { if (this.inc) this.closeIncognito(); else this.sim.exit(); }

  // ---------- internal pages ----------
  /** The internal page of a URL: about:settings -> "settings". */
  pageOf(url: string): string | null {
    if (!url.startsWith("about:")) return null;
    const id = url.slice(6).replace(/\/.*$/, "");
    return id || "help";
  }
  get page(): string | null { return this.pageOf(this.sim.url); }
  pageUrl(id: string) { return `${this.cfg.scheme}://${id === "help" ? "settings/help" : id}`; }
  pageTitle(id: string) {
    if (id === "help") return this.t(`О браузере ${this.cfg.short}`, `About ${this.cfg.short}`);
    const p = this.cfg.own?.[id]?.n ?? PAGE_TITLES[id];
    return p ? this.tt(p) : `${this.cfg.scheme}://${id}`;
  }
  pageIcon(id: string) { return this.cfg.own?.[id]?.icon ?? PAGE_ICONS[id] ?? "info"; }
  /** Open an internal page: switch to its tab if one is open, else reuse a new tab page, else a new tab. */
  open(id: string) {
    this.close();
    const url = "about:" + id;
    const i = this.sim.tabs.findIndex((t) => t.h[t.i] === url);
    if (i >= 0) { this.sim.switchTab(i); return; }
    if (this.sim.url === "newtab" || !this.sim.url) this.sim.go(url);
    else this.newTab(url);
  }
  newTab(url = "newtab") {
    this.close();
    const ntp = this.flags["custom-ntp"];
    this.sim.newTab(url === "newtab" && ntp ? ntp : url);
  }

  /** The address bar text for the current URL. */
  addr(url = this.sim.url) {
    const p = this.pageOf(url);
    if (p) return this.pageUrl(url.slice(6) === "" ? "help" : url.slice(6));
    if (url.startsWith("view-source:")) return "view-source:" + display(url.slice(12), true);
    return display(url, true);
  }
  tabUrl(t: Tab) { return t.h[t.i] ?? ""; }
  tabTitle(t: Tab) {
    const host = this.cfg.hosts?.[(this.tabUrl(t) ?? "").split(/[/?]/)[0]];
    if (host) return this.tt(host);
    const u = this.tabUrl(t);
    const p = this.pageOf(u);
    if (p) return this.pageTitle(p);
    if (u === "newtab" || !u) return this.t("Новая вкладка", "New Tab");
    if (t.busy && (!t.page || t.page.kind === "newtab")) return this.addr(u);
    return t.title || this.addr(u);
  }

  /** Address bar input: internal schemes, then the browser's own rewrites, then the Sim. */
  navigate(input: string) {
    const s = input.trim();
    if (!s) return;
    this.close();
    const m = s.match(/^([a-z0-9-]+):\/\/([a-z0-9-]*)\/?([a-z0-9-]*)/i);
    if (m && /^(chrome|browser|coccoc|se|qqbrowser|helium|atom|amigo|about|edge|opera|vivaldi|brave)$/i.test(m[1])) {
      const id = m[2].toLowerCase() === "settings" && m[3].toLowerCase() === "help" ? "help" : m[2].toLowerCase();
      this.sim.go("about:" + (id || "help"));
      return;
    }
    if (this.set.engine === "wiki" && (/\s/.test(s) || !/[./:]/.test(s))) {
      const hit = BROWSERS.find((b) => [b.id, nameOf(b, "ru"), nameOf(b, "en")].some((n) => n.toLowerCase() === s.toLowerCase()));
      this.sim.go(hit ? "wiki.ice/" + hit.id : "search.ice/?q=" + encodeURIComponent(s));
      return;
    }
    this.sim.go(s);
  }

  get engineName() {
    return this.set.engine === "wiki" ? this.t("Энциклопедия", "Encyclopedia") : this.tt(this.cfg.engine ?? ["Ледоруб", "Icepick"]);
  }

  /** Address bar suggestions from what the user typed, bookmarks, history and internal pages. */
  suggest(q: string): Sugg[] {
    const s = q.trim();
    if (!s) return [];
    const low = s.toLowerCase();
    const out: Sugg[] = [];
    const looksUrl = /^[\w-]+\.[\w.-]+(\/|$)/.test(s) || /^[a-z]+:\/\//i.test(s);
    if (looksUrl) out.push({ kind: "url", text: s, sub: "", go: s });
    out.push({ kind: "search", text: s, sub: this.t(`Поиск: ${this.engineName}`, `${this.engineName} Search`), go: looksUrl ? "search.ice/?q=" + encodeURIComponent(s) : s });
    const seen = new Set<string>();
    const add = (kind: Sugg["kind"], url: string, title: string) => {
      if (seen.has(url) || out.length > 7) return;
      seen.add(url);
      out.push({ kind, text: title || display(url, true), sub: display(url, true), go: url });
    };
    const filt = this.flags["omnibox-autocomplete-filtering"];
    if (!filt || filt.includes("bookmarks")) for (const b of this.sim.bookmarks) if ((b.title + " " + b.url).toLowerCase().includes(low)) add("bookmark", b.url, b.title);
    if (!filt) for (const v of [...this.sim.visits].reverse()) if ((v.title + " " + v.url).toLowerCase().includes(low)) add("history", v.url, v.title);
    if ((!filt || filt.includes("chrome")) && /^(chrome|browser|coccoc|se|qq|hel|atom|amigo)/i.test(low)) {
      for (const p of this.cfg.pages) {
        const u = this.pageUrl(p);
        if (u.toLowerCase().includes(low) || low.endsWith("://")) out.push({ kind: "page", text: u, sub: this.pageTitle(p), go: u });
      }
    }
    return out.slice(0, 8);
  }

  // ---------- tabs ----------
  closeTab(i = this.sim.ti) {
    const last = this.sim.tabs.length === 1;
    if (last && (this.inc || (this.cfg.lastTabCloses && this.flags["close-window-with-last-tab"] !== "never"))) {
      this.closeWindow();
      return;
    }
    this.sim.closeTab(i);
  }
  groupOf(t: Tab | undefined): Group | undefined {
    if (!t) return undefined;
    const g = this.tg[t.id];
    return g ? this.groups.find((x) => x.id === g) : undefined;
  }
  /** Put tab i into a group (a new one when gid is null) and keep the group's tabs together. */
  addToGroup(i: number, gid: number | null) {
    const t = this.sim.tabs[i];
    if (!t) return;
    if (gid === null) {
      const used = new Set(this.groups.map((g) => g.color));
      const color = GROUP_COLORS.find((c) => !used.has(c.c))?.c ?? GROUP_COLORS[this.nextGroup % GROUP_COLORS.length].c;
      gid = this.nextGroup++;
      this.groups.push({ id: gid, name: "", color, collapsed: false });
      this.tg[t.id] = gid;
      this.pop = "group:" + gid;
      return;
    }
    const last = this.sim.tabs.reduce((a, x, k) => (this.tg[x.id] === gid ? k : a), -1);
    this.tg[t.id] = gid;
    if (last >= 0) this.sim.moveTab(i, i < last ? last : last + 1);
    const g = this.groups.find((x) => x.id === gid);
    if (g) g.collapsed = false;
  }
  ungroup(t: Tab) { delete this.tg[t.id]; this.tidyGroups(); }
  tidyGroups() {
    const live = new Set(this.sim.tabs.map((t) => this.tg[t.id]).filter(Boolean));
    if (this.groups.some((g) => !live.has(g.id))) this.groups = this.groups.filter((g) => live.has(g.id));
  }
  groupTabs(gid: number) { return this.sim.tabs.map((t, i) => [t, i] as const).filter(([t]) => this.tg[t.id] === gid); }
  closeGroup(gid: number) {
    this.close();
    const idx = this.groupTabs(gid).map(([, i]) => i).reverse();
    if (idx.length === this.sim.tabs.length) this.sim.newTab(this.sim.start);
    for (const i of idx) this.sim.closeTab(i);
    this.tidyGroups();
  }
  newTabInGroup(gid: number) {
    this.close();
    this.sim.newTab("newtab");
    this.addToGroup(this.sim.ti, gid);
  }
  collapse(g: Group) {
    g.collapsed = !g.collapsed;
    if (g.collapsed && this.tg[this.sim.tab.id] === g.id) {
      const k = this.sim.tabs.findIndex((t) => this.tg[t.id] !== g.id);
      if (k >= 0) this.sim.switchTab(k);
      else { this.sim.newTab("newtab"); }
    }
  }
  /** After a drag: join the group of both neighbours, or leave a group the tab no longer touches. */
  fixGroupAfterMove(to: number) {
    const t = this.sim.tabs[to];
    if (!t) return;
    const l = this.sim.tabs[to - 1], r = this.sim.tabs[to + 1];
    const gl = l && this.tg[l.id], gr = r && this.tg[r.id];
    const mine = this.tg[t.id];
    if (gl && gl === gr) this.tg[t.id] = gl;
    else if (mine && gl !== mine && gr !== mine && this.groupTabs(mine).length > 1) delete this.tg[t.id];
    this.tidyGroups();
  }
  pin(i: number) {
    const t = this.sim.tabs[i];
    if (!t) return;
    t.pinned = !t.pinned;
    delete this.tg[t.id];
    const pinned = this.sim.tabs.filter((x) => x.pinned && x !== t).length;
    this.sim.moveTab(i, t.pinned ? pinned : Math.max(pinned, 0));
    this.tidyGroups();
  }
  closeOthers(i: number) {
    const keep = this.sim.tabs[i];
    for (let k = this.sim.tabs.length - 1; k >= 0; k--) if (this.sim.tabs[k] !== keep && !this.sim.tabs[k].pinned) this.sim.closeTab(k);
    this.sim.switchTab(this.sim.tabs.indexOf(keep));
    this.tidyGroups();
  }
  closeRight(i: number) {
    for (let k = this.sim.tabs.length - 1; k > i; k--) this.sim.closeTab(k);
    this.tidyGroups();
  }
  /** Remember open tabs for "Continue where you left off". */
  rememberTabs() {
    if (this.inc || this.set.startup !== "continue") return;
    this.sim.setState("cr.open", this.sim.tabs.map((t) => this.tabUrl(t)).filter((u) => u && !u.startsWith("view-source:")));
  }
  restoreTabs() {
    if (this.set.startup !== "continue") return;
    const saved = this.sim.getState<string[]>("cr.open", []);
    for (const u of saved.slice(1, 8)) this.sim.newTab(u);
    if (saved.length > 1) this.sim.switchTab(0);
  }

  // ---------- bookmarks, reading list, downloads ----------
  setBookmarks(list: { url: string; title: string }[]) {
    this.sim.bookmarks = list;
    this.sim.setState("bookmarks", list);
  }
  renameBookmark(url: string, title: string) {
    this.setBookmarks(this.sim.bookmarks.map((b) => (b.url === url ? { ...b, title } : b)));
  }
  bookmarkAll() {
    const have = new Set(this.sim.bookmarks.map((b) => b.url));
    const add = this.sim.tabs.map((t) => ({ url: this.tabUrl(t), title: this.tabTitle(t) })).filter((x) => x.url && x.url !== "newtab" && !x.url.startsWith("about:") && !have.has(x.url));
    this.setBookmarks([...this.sim.bookmarks, ...add]);
    this.flash(this.t(`Добавлено закладок: ${add.length}`, `Bookmarked ${add.length} tabs`));
  }
  addReading(url = this.sim.url, title = this.sim.tab?.title || url) {
    if (!url || url === "newtab" || url.startsWith("about:")) return;
    if (!this.reading.some((r) => r.url === url)) this.reading = [{ url, title, read: false, at: Date.now() }, ...this.reading];
    this.sim.setState("cr.rl", this.reading);
    this.flash(this.t("Добавлено в список для чтения", "Added to reading list"));
  }
  folderOf(url: string): "bar" | "other" { return this.other.includes(url) ? "other" : "bar"; }
  setFolder(url: string, f: string) {
    this.other = f === "other" ? [...this.other.filter((u) => u !== url), url] : this.other.filter((u) => u !== url);
    this.sim.setState("cr.other", this.other);
  }
  setReading(list: ReadItem[]) { this.reading = list; this.sim.setState("cr.rl", list); }
  addDownload(d: Omit<Download, "id" | "at">) {
    this.downloads = [{ ...d, id: dlId++, at: Date.now() }, ...this.downloads];
    this.sim.setState("cr.dl", this.downloads);
  }
  setDownloads(list: Download[]) { this.downloads = list; this.sim.setState("cr.dl", list); }

  /** Save page as: a real HTML file, listed on the downloads page. */
  savePage() {
    this.close();
    const sim = this.sim;
    if (!sim.page || sim.url === "newtab" || this.page) { this.flash(this.t("Эту страницу нельзя сохранить", "This page can't be saved")); return; }
    const base = (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html";
    const go = (name: string) => {
      const html = `<!doctype html><meta charset="utf-8"><title>${sim.tab?.title ?? ""}</title>\n${sim.page?.html ?? ""}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      this.addDownload({ name, url: sim.url, size: kb(new Blob([html]).size), kind: "html" });
      this.pop = "dl";
    };
    if (this.set.askSave) sim.prompt(this.t("Имя файла:", "File name:"), base, (v) => v.trim() && go(v.trim()), { title: this.t("Сохранить как", "Save As") });
    else go(base);
  }
  savePdf() {
    const name = (this.sim.tab?.title || "page").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) + ".pdf";
    this.addDownload({ name, url: this.sim.url, size: kb(Math.round((this.sim.page?.html.length ?? 2000) * 3.1)), kind: "pdf" });
    this.pop = "dl";
  }
  copyLink() {
    const u = "http://" + this.sim.url;
    navigator.clipboard?.writeText(u).catch(() => {});
    this.flash(this.t("Ссылка скопирована", "Link copied"));
  }

  // ---------- extensions ----------
  extOn(id: string) { const e = this.ext[id]; return !!e && e.on && !e.gone; }
  setExt(id: string, patch: Partial<{ on: boolean; pin: boolean; gone: boolean }>) {
    this.ext[id] = { ...this.ext[id], ...patch };
    const keep: Record<string, { on: boolean; pin: boolean }> = {};
    for (const [k, v] of Object.entries(this.ext)) if (!v.gone) keep[k] = { on: v.on, pin: v.pin };
    this.sim.setState("cr.ext", keep);
  }
  setOwl(on: boolean) { this.owl = on; this.sim.setState("cr.owl", on); }
  /** Word count and reading time of the current page, for the Word Counter extension. */
  words(): { words: number; mins: number; heads: number } {
    const html = this.sim.page?.html ?? "";
    const text = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");
    const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    return { words, mins: Math.max(1, Math.round(words / 200)), heads: (html.match(/<h[1-3][\s>]/g) || []).length };
  }

  // ---------- flags ----------
  setFlag(id: string, v: string) {
    const next = { ...(this.flagsNext ?? this.flags) };
    if (!v || v === "Default") delete next[id]; else next[id] = v;
    this.flagsNext = next;
  }
  flagValue(id: string) { return (this.flagsNext ?? this.flags)[id] ?? "Default"; }
  /** Relaunch: apply flags, close every tab and start again. */
  relaunch() {
    if (this.flagsNext) { this.flags = this.flagsNext; this.sim.setState("cr.flags", this.flags); this.flagsNext = null; }
    this.close();
    this.panel = null;
    const sim = this.sim;
    sim.tabs = [];
    sim.ti = 0;
    sim.boot(this.flags["custom-ntp"] || sim.start);
  }

  // ---------- profile ----------
  setProfile(p: Partial<{ name: string; color: string }>) {
    this.profile = { ...this.profile, ...p };
    this.sim.setState("cr.prof", this.profile);
  }
  setShortcuts(list: Shortcut[]) { this.shortcuts = list; this.sim.setState("cr.sc", list); }

  /** Clear browsing data: history, downloads list, closed tabs. */
  clearData(o: { history: boolean; downloads: boolean; cache: boolean }) {
    if (o.history) { this.sim.visits = []; this.sim.closed = []; }
    if (o.downloads) this.setDownloads([]);
    this.clearing = false;
    this.flash(this.t("Данные удалены", "Browsing data deleted"));
  }

  // ---------- keys ----------
  /** Chrome's keyboard shortcuts. Returns true when the key was used. */
  onKey(e: KeyboardEvent, typing: boolean, extra?: (e: KeyboardEvent, typing: boolean) => boolean): boolean {
    const sim = this.sim;
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (this.pop) { this.close(); return true; }
      if (this.printing) { this.printing = false; return true; }
      if (this.clearing) { this.clearing = false; return true; }
      if (this.findOpen) { this.findOpen = false; sim.find = null; return true; }
      if (this.full) { this.setFull(false); return true; }
      if (this.panel) { this.panel = null; return true; }
      return false;
    }
    if (extra?.(e, typing)) return true;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && e.shiftKey) {
      if (k === "t") { sim.reopenClosed(); return true; }
      if (k === "n" || k === "p") { this.openIncognito(); return true; }
      if (k === "b") { this.save("bar", !this.set.bar); return true; }
      if (k === "o") { this.open("bookmarks"); return true; }
      if (k === "a") { this.toggle("tabs"); return true; }
      if (k === "delete") { this.clearing = true; return true; }
      return false;
    }
    if (mod && !e.altKey) {
      if (k === "t") { this.newTab(); return true; }
      if (k === "w") { this.closeTab(); return true; }
      if (k === "l") { this.focusOmni(); return true; }
      if (k === ",") { this.open("settings"); return true; }
      if (k === "d") { if (!sim.isBookmarked() && sim.url !== "newtab" && !this.page) sim.toggleBookmark(); this.pop = "star"; return true; }
      if (k === "f" || k === "g") { this.findOpen = true; return true; }
      if (k === "h") { this.open("history"); return true; }
      if (k === "j") { this.open("downloads"); return true; }
      if (k === "p") { this.close(); this.printing = true; return true; }
      if (k === "s") { this.savePage(); return true; }
      if (k === "u") { if (!this.page && sim.url !== "newtab") sim.newTab("view-source:" + sim.url); return true; }
      if (k === "r") { sim.reload(); return true; }
      if (k === "=" || k === "+") { sim.zoomIn(); return true; }
      if (k === "-") { sim.zoomOut(); return true; }
      if (k === "0") { sim.setZoom(1); return true; }
      if (k === "tab") { sim.switchTab((sim.ti + (e.shiftKey ? -1 : 1) + sim.tabs.length) % sim.tabs.length); return true; }
      if (/^[1-8]$/.test(k)) { sim.switchTab(+k - 1); return true; }
      if (k === "9") { sim.switchTab(sim.tabs.length - 1); return true; }
      return false;
    }
    if (e.key === "F6" || (e.altKey && k === "d")) { this.focusOmni(); return true; }
    if (e.key === "F11") { this.setFull(!this.full); return true; }
    if (e.key === "F5") { sim.reload(); return true; }
    if (e.key === "F3") { this.findOpen = true; if (sim.find) sim.findStep(e.shiftKey ? -1 : 1); return true; }
    if (e.altKey && e.key === "Home") { sim.home(); return true; }
    if (!typing && e.key === "Backspace" && e.altKey) { sim.back(); return true; }
    return false;
  }

  /** The standard Chromium three-dot menu. Skins pass their product names and drop what they lack. */
  appMenu(o: { incognito?: boolean; extra?: CrItem[]; help?: CrItem[]; exit?: boolean } = {}): CrItem[] {
    const sim = this.sim;
    const t = (ru: string, en: string) => this.t(ru, en);
    const pageOk = !!sim.page && sim.url !== "newtab" && !this.page;
    const closed = [...sim.closed].reverse().slice(0, 6);
    const recent = [...sim.visits].reverse().slice(0, 6);
    return [
      { label: t("Новая вкладка", "New tab"), icon: "tabs", key: "Ctrl+T", act: () => this.newTab() },
      ...(o.incognito === false ? [] : [this.inc
        ? { label: t("Закрыть окно инкогнито", "Close Incognito window"), icon: "detective", act: () => this.closeIncognito() }
        : { label: t("Новое окно в режиме инкогнито", "New Incognito window"), icon: "detective", key: "Ctrl+Shift+N", act: () => this.openIncognito() }]),
      ...(o.extra ?? []),
      { sep: true },
      {
        label: t("История", "History"), icon: "clock-counter-clockwise", items: [
          { label: t("История", "History"), icon: "clock-counter-clockwise", key: "Ctrl+H", act: () => this.open("history") },
          { label: t("Открыть закрытую вкладку", "Reopen closed tab"), key: "Ctrl+Shift+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
          ...(closed.length || recent.length ? [{ sep: true }, { kind: "head" as const, label: t("Недавно закрытые", "Recently closed") }] : []),
          ...recent.map((v) => ({ label: v.title || display(v.url, true), icon: "globe", act: () => sim.go(v.url) })),
        ],
      },
      { label: t("Скачанные файлы", "Downloads"), icon: "download-simple", key: "Ctrl+J", act: () => this.open("downloads") },
      {
        label: t("Закладки и списки", "Bookmarks and lists"), icon: "star", items: [
          { label: sim.isBookmarked() ? t("Изменить закладку", "Edit bookmark") : t("Добавить вкладку в закладки...", "Bookmark this tab..."), key: "Ctrl+D", disabled: !pageOk, act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); this.pop = "star"; } },
          { label: t("Добавить все вкладки в закладки...", "Bookmark all tabs..."), key: "Ctrl+Shift+D", act: () => this.bookmarkAll() },
          { label: t("Показывать панель закладок", "Show bookmarks bar"), key: "Ctrl+Shift+B", checked: this.set.bar, act: () => this.save("bar", !this.set.bar) },
          { label: t("Диспетчер закладок", "Bookmark manager"), key: "Ctrl+Shift+O", act: () => this.open("bookmarks") },
          { label: t("Все закладки", "Show all bookmarks"), act: () => { this.close(); this.panel = "bookmarks"; } },
          { sep: true },
          { label: t("Список для чтения", "Reading list"), icon: "book-open", items: [
            { label: t("Добавить вкладку в список для чтения", "Add tab to reading list"), disabled: !pageOk, act: () => this.addReading() },
            { label: t("Показать список для чтения", "Show reading list"), act: () => { this.close(); this.panel = "reading"; } },
          ] },
          { sep: true },
          ...sim.bookmarks.slice(0, 10).map((b) => ({ label: b.title, icon: "globe", act: () => sim.go(b.url) })),
        ],
      },
      {
        label: t("Группы вкладок", "Tab groups"), icon: "squares-four", items: [
          { label: t("Создать группу вкладок", "Create new tab group"), act: () => { this.addToGroup(sim.ti, null); } },
          ...(this.groups.length ? [{ sep: true }] : []),
          ...this.groups.map((g) => ({ label: g.name || t(`${this.groupTabs(g.id).length} вкладки`, `${this.groupTabs(g.id).length} tabs`), dot: g.color, act: () => { const [, i] = this.groupTabs(g.id)[0] ?? []; if (i !== undefined) { if (g.collapsed) g.collapsed = false; sim.switchTab(i); } } })),
        ],
      },
      ...(this.cfg.pages.includes("extensions") ? [{
        label: t("Расширения", "Extensions"), icon: "puzzle-piece", items: [
          { label: t("Управление расширениями", "Manage Extensions"), act: () => this.open("extensions") },
        ],
      }] : []),
      { label: t("Удалить данные о работе в браузере...", "Delete browsing data..."), icon: "trash", key: "Ctrl+Shift+Del", act: () => { this.close(); this.clearing = true; } },
      { sep: true },
      { kind: "zoom", label: t("Масштаб", "Zoom") },
      { sep: true },
      { label: t("Печать...", "Print..."), icon: "printer", key: "Ctrl+P", disabled: !pageOk, act: () => { this.close(); this.printing = true; } },
      ...(this.set.translate ? [{ label: t("Перевести...", "Translate..."), icon: "translate", disabled: !pageOk, act: () => (this.pop = "translate") }] : []),
      {
        label: t("Поиск и редактирование", "Find and edit"), icon: "magnifying-glass", items: [
          { label: t("Найти...", "Find..."), key: "Ctrl+F", act: () => { this.close(); this.findOpen = true; } },
          { label: t("Копировать", "Copy"), key: "Ctrl+C", act: () => { const s = getSelection()?.toString(); if (s) { navigator.clipboard?.writeText(s).catch(() => {}); this.flash(t("Скопировано", "Copied")); } else this.flash(t("Сначала выделите текст", "Select some text first")); } },
          { label: t("Выделить всё", "Select all"), key: "Ctrl+A", act: () => sim.selectAll() },
        ],
      },
      {
        label: t("Сохранить и поделиться", "Cast, save, and share"), icon: "export", items: [
          { label: t("Сохранить страницу как...", "Save page as..."), key: "Ctrl+S", disabled: !pageOk, act: () => this.savePage() },
          { label: t("Копировать ссылку", "Copy link"), disabled: !pageOk, act: () => this.copyLink() },
        ],
      },
      {
        label: t("Дополнительные инструменты", "More tools"), icon: "wrench", items: [
          { label: t("Исходный код страницы", "View page source"), key: "Ctrl+U", disabled: !pageOk, act: () => sim.newTab("view-source:" + sim.url) },
          { label: t("Удалить данные о работе в браузере...", "Delete browsing data..."), act: () => { this.close(); this.clearing = true; } },
          ...(this.cfg.flags ? [{ label: "chrome://flags", act: () => this.open("flags") }] : []),
        ],
      },
      { sep: true },
      {
        label: t("Справка", "Help"), icon: "question", items: o.help ?? [
          { label: t(`О браузере ${this.cfg.product}`, `About ${this.cfg.product}`), act: () => this.open("help") },
          { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/" + sim.b.id) },
          { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
        ],
      },
      { label: t("Настройки", "Settings"), icon: "gear-six", act: () => this.open("settings") },
      ...(o.exit === false ? [] : [{ label: t("Выход", "Exit"), icon: "sign-out", act: () => sim.exit() }]),
    ];
  }

  /** Right-click menu of the page or of a link on it. */
  pageMenu(): CrItem[] {
    const sim = this.sim, t = (ru: string, en: string) => this.t(ru, en);
    const link = this.ctxLink;
    const extra = this.ctxExtra?.(link) ?? [];
    if (link && !/^https?:/.test(link)) {
      return [
        { label: t("Открыть ссылку в новой вкладке", "Open link in new tab"), act: () => { const cur = sim.ti; sim.newTab(link); sim.switchTab(cur); } },
        { label: t("Открыть ссылку в окне инкогнито", "Open link in Incognito window"), act: () => this.openIncognito(link) },
        { label: t("Копировать адрес ссылки", "Copy link address"), act: () => { navigator.clipboard?.writeText("http://" + link.replace(/^\/+/, "")).catch(() => {}); this.flash(t("Ссылка скопирована", "Link copied")); } },
        { label: t("Добавить ссылку в список для чтения", "Add link to reading list"), act: () => this.addReading(link, link) },
        ...(extra.length ? [{ sep: true }, ...extra] : []),
      ];
    }
    const other = (sim.pageLang ?? sim.lang) === "ru" ? "en" : "ru";
    return [
      ...extra, ...(extra.length ? [{ sep: true }] : []),
      { label: t("Назад", "Back"), key: "Alt+←", disabled: !sim.canBack, act: () => sim.back() },
      { label: t("Вперёд", "Forward"), key: "Alt+→", disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: t("Обновить", "Reload"), key: "Ctrl+R", act: () => sim.reload() },
      { sep: true },
      { label: t("Сохранить как...", "Save as..."), key: "Ctrl+S", act: () => this.savePage() },
      { label: t("Печать...", "Print..."), key: "Ctrl+P", act: () => (this.printing = true) },
      ...(this.set.translate ? [{ label: other === "ru" ? t("Перевести на русский", "Translate to Russian") : t("Перевести на английский", "Translate to English"), act: () => sim.translate(other === sim.lang ? null : other) }] : []),
      { label: t("Добавить в список для чтения", "Add to reading list"), act: () => this.addReading() },
      { sep: true },
      { label: t("Просмотр кода страницы", "View page source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url) },
    ];
  }

  /** Right-click menu of a tab. */
  tabMenu(i: number): CrItem[] {
    const sim = this.sim, t = (ru: string, en: string) => this.t(ru, en);
    const tab = sim.tabs[i];
    if (!tab) return [];
    const g = this.groupOf(tab);
    const others = this.groups.filter((x) => x.id !== g?.id);
    return [
      { label: t("Новая вкладка справа", "New tab to the right"), act: () => { sim.newTab("newtab"); sim.moveTab(sim.ti, i + 1); if (g) this.tg[sim.tabs[i + 1].id] = g.id; } },
      {
        label: t("Добавить вкладку в группу", "Add tab to group"), items: [
          { label: t("Новая группа", "New group"), icon: "plus", act: () => this.addToGroup(i, null) },
          ...(others.length ? [{ sep: true }] : []),
          ...others.map((x) => ({ label: x.name || t("Группа без названия", "Unnamed group"), dot: x.color, act: () => this.addToGroup(i, x.id) })),
        ],
      },
      ...(g ? [{ label: t("Удалить из группы", "Remove from group"), act: () => this.ungroup(tab) }] : []),
      { sep: true },
      { label: t("Обновить", "Reload"), key: "Ctrl+R", act: () => { sim.switchTab(i); sim.reload(); } },
      { label: t("Создать копию", "Duplicate"), act: () => sim.duplicateTab(i) },
      { label: tab.pinned ? t("Открепить", "Unpin") : t("Закрепить", "Pin"), act: () => this.pin(i) },
      { label: tab.muted ? t("Включить звук на сайте", "Unmute site") : t("Отключить звук на сайте", "Mute site"), act: () => (tab.muted = !tab.muted) },
      { sep: true },
      { label: t("Добавить в список для чтения", "Add tab to reading list"), disabled: !tab.page || this.tabUrl(tab) === "newtab", act: () => this.addReading(this.tabUrl(tab), tab.title) },
      { sep: true },
      { label: t("Закрыть", "Close"), key: "Ctrl+W", act: () => this.closeTab(i) },
      { label: t("Закрыть другие вкладки", "Close other tabs"), disabled: sim.tabs.length < 2, act: () => this.closeOthers(i) },
      { label: t("Закрыть вкладки справа", "Close tabs to the right"), disabled: i >= sim.tabs.length - 1, act: () => this.closeRight(i) },
    ];
  }
}

/** The extensions every Chromium skin ships with: two built-in demos with real effects. */
export const DEMO_EXTS: ExtDef[] = [
  { id: "owl", name: ["Ночная сова", "Night Owl"], desc: ["Тёмная тема для любого сайта: инвертирует светлые страницы.", "A dark theme for every site: inverts light pages."], icon: "moon", color: "#3f51b5" },
  { id: "words", name: ["Счётчик слов", "Word Counter"], desc: ["Показывает число слов и время чтения открытой страницы.", "Shows the word count and reading time of the open page."], icon: "text-aa", color: "#00897b" },
];

/** Extensions a user can add: "Load unpacked" and, in ungoogled-chromium, a dropped .crx. */
export const EXTRA_EXTS: ExtDef[] = [
  { id: "hello", name: ["Hello Extensions", "Hello Extensions"], desc: ["Учебное расширение: показывает приветствие во всплывающем окне.", "The tutorial extension: shows a greeting in a popup."], icon: "hand-waving", color: "#e8710a" },
  { id: "cws", name: ["chromium-web-store", "chromium-web-store"], desc: ["Возвращает установку расширений из Chrome Web Store.", "Brings back installing extensions from the Chrome Web Store."], icon: "storefront", color: "#5f6368" },
];
export const allExts = (cr: Cr) => [...(cr.cfg.exts ?? DEMO_EXTS), ...EXTRA_EXTS];
