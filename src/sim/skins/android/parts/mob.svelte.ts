// The Android kit: one Mob per running skin keeps what every mobile browser has on top of the Sim
// engine: full-screen views and bottom sheets with a back stack, the menu, the tab switcher and tab
// groups, find, reader, desktop site, private tabs, downloads, reading list, snackbars, page effects.
import type { Sim, Tab } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import { Persist } from "$sim/skins/distinct/store.svelte";
import { chromeKeys, download, hostOf, fav, PAGES, type Dl } from "$sim/skins/distinct/kit";
import { phone } from "./phone.svelte";
import "./android.css";

export { Persist } from "$sim/skins/distinct/store.svelte";
export { phone } from "./phone.svelte";
export type Pair = [string, string];
export interface ReadItem { url: string; title: string; read: boolean; at: number }
export interface TGroup { id: number; name: string; color: string }
export interface Snack { text: string; label?: string; act?: () => void }
/** An entry of a menu: a row, a separator, or a checkbox row. */
export interface AItem { icon?: string; label?: string; act?: () => void; disabled?: boolean; on?: boolean; check?: boolean; sep?: boolean; sub?: string; badge?: string | number; img?: string }

export const GCOLORS = ["#5f6368", "#1a73e8", "#d93025", "#e37400", "#188038", "#d01884", "#8430ce", "#007b83"];

/** Private tabs live beside the normal ones: each side keeps its tabs while the other is shown. */
export class Priv {
  on = $state(false);
  private sim: Sim;
  private normal: { tabs: Tab[]; ti: number; visits: Sim["visits"]; closed: Sim["closed"] } | null = null;
  private stash = $state<{ tabs: Tab[]; ti: number } | null>(null);
  constructor(sim: Sim) { this.sim = sim; }
  /** Private tabs waiting behind the normal ones. */
  get waiting() { return this.on ? 0 : (this.stash?.tabs.length ?? 0); }
  /** How many normal tabs there are, whichever side is shown. */
  get normals() { return this.on ? (this.normal?.tabs.length ?? 1) : this.sim.tabs.length; }
  enter(fresh = true) {
    const s = this.sim;
    if (this.on) { if (fresh) s.newTab("newtab"); return; }
    this.normal = { tabs: s.tabs, ti: s.ti, visits: [...s.visits], closed: [...s.closed] };
    s.find = null;
    s.closed = [];
    const had = this.stash;
    this.stash = null;
    this.on = true;
    if (had) { s.tabs = had.tabs; s.ti = had.ti; if (fresh) s.newTab("newtab"); }
    else { s.tabs = []; s.ti = 0; s.boot("newtab"); }
  }
  /** Back to the normal tabs; the private ones wait unless dropped. */
  exit(drop = false) {
    const s = this.sim, v = this.normal;
    if (!this.on || !v) { if (drop) this.stash = null; return; }
    this.stash = drop ? null : { tabs: s.tabs, ti: s.ti };
    s.find = null;
    s.tabs = v.tabs; s.ti = Math.min(v.ti, v.tabs.length - 1); s.visits = v.visits; s.closed = v.closed;
    this.normal = null;
    this.on = false;
  }
}

interface Opts<S> {
  set: S;
  /** The interface is Russian unless switched (Yandex). */
  ruUi?: boolean;
  /** Scheme shown for internal addresses. */
  scheme?: string;
  /** Start page when the browser opens. */
  start?: string;
  /** Extra keys of the skin, checked first. */
  keys?: (e: KeyboardEvent, typing: boolean) => boolean;
  /** Skin overlays: close the topmost one and return true, before the common ones. */
  closeFirst?: () => boolean;
}

export class Mob<S extends object = Record<string, never>> {
  readonly sim: Sim;
  /** The Sim as the interface language sees it: kit functions get their texts through it. */
  readonly ui: Sim;
  readonly scheme: string;
  set: Persist<S>;
  lang: Persist<"ru" | "en" | null>;
  dls: Persist<Dl[]>;
  reading: Persist<ReadItem[]>;
  priv: Priv;
  /** Full-screen views on top of each other: "settings", "settings/privacy", "history"... */
  stack = $state<string[]>([]);
  sheet = $state<string | null>(null);
  menu = $state(false);
  tabs = $state(false);
  /** The address bar is being edited; the text it starts with. */
  edit = $state<string | null>(null);
  findOpen = $state(false);
  reader = $state<{ id: number; url: string } | null>(null);
  listen = $state(false);
  snack = $state<Snack | null>(null);
  /** The link under a long press. */
  ctx = $state<{ href: string; text: string } | null>(null);
  /** Toolbars that hide while the page scrolls down. */
  bar = $state(true);
  groups = $state<TGroup[]>([]);
  tg = $state<Record<number, number>>({});
  private desk = $state<Record<number, boolean>>({});
  private ruUi: boolean;
  private o: Opts<S>;
  private snackTimer: ReturnType<typeof setTimeout> | undefined;
  private gid = 1;

  constructor(sim: Sim, o: Opts<S>) {
    this.sim = sim;
    this.o = o;
    this.ruUi = !!o.ruUi;
    this.scheme = o.scheme ?? "chrome";
    this.set = new Persist<S>(sim, "set", o.set);
    this.lang = new Persist<"ru" | "en" | null>(sim, "ui", null);
    this.dls = new Persist<Dl[]>(sim, "downloads", []);
    this.reading = new Persist<ReadItem[]>(sim, "reading", []);
    this.priv = new Priv(sim);
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.ui = new Proxy(sim, {
      get(s, p) {
        if (p === "t") return (ru: string, en: string) => self.t(ru, en);
        if (p === "lang") return self.ru ? "ru" : "en";
        const v = Reflect.get(s, p, s);
        return typeof v === "function" ? v.bind(s) : v;
      },
      set(s, p, v) { return Reflect.set(s, p, v, s); },
    });
    sim.start = phone.take() ?? o.start ?? "newtab";
    sim.homeUrl = o.start ?? "newtab";
    const keys = chromeKeys(sim, {
      find: () => this.find(), focusUrl: () => this.focus(), history: () => this.open("history"), downloads: () => this.open("downloads"),
      bookmarks: () => this.open("bookmarks"), priv: () => this.private(), save: () => this.save(), escape: () => this.close(),
      extra: (e, typing) => (e.key === "GoBack" ? this.back() : (o.keys?.(e, typing) ?? false)),
    });
    sim.onKey = keys;
  }

  get ru() { return this.lang.v ? this.lang.v === "ru" : this.ruUi ? true : this.sim.lang === "ru"; }
  t(ru: string, en: string) { return this.ru ? ru : en; }
  tt(p: Pair) { return this.ru ? p[0] : p[1]; }

  // ---------- where we are ----------
  get url() { return this.sim.url; }
  get ntp() { return this.sim.url === "newtab" || !this.sim.url; }
  get host() { return hostOf(this.sim.url); }
  /** A real page of the web is open (not the new tab page, an error or source code). */
  get web() { const p = this.sim.page; return !!p && p.kind !== "newtab" && p.kind !== "error" && !this.sim.url.startsWith("view-source:") && !this.ntp; }
  /** Any page that can be found in, saved, shared. */
  get page() { return !this.ntp && !!this.sim.page; }
  get view(): string | null { return this.stack[this.stack.length - 1] ?? null; }
  addr(url = this.sim.url) { return url === "newtab" ? "" : url.startsWith("view-source:") ? "view-source:" + display(url.slice(12), true) : display(url, true); }
  tabUrl(t: Tab) { return t.h[t.i] ?? ""; }
  title(t: Tab = this.sim.tab) {
    if (!t) return "";
    const u = this.tabUrl(t);
    if (u === "newtab" || !u) return this.t("Новая вкладка", "New tab");
    return t.title || (t.busy ? this.t("Загрузка...", "Loading...") : this.addr(u));
  }
  fav(url: string) { return fav(url, this.ru ? "ru" : "en"); }
  pageName(url: string) {
    const p = PAGES.find((x) => x[0] === url);
    return p ? this.t(p[1], p[2]) : this.sim.visits.find((v) => v.url === url)?.title ?? this.sim.bookmarks.find((v) => v.url === url)?.title ?? display(url, true);
  }
  /** Most visited pages first, then the sites of the .ice web. */
  top(n = 8) {
    const c = new Map<string, number>();
    for (const v of this.sim.visits) if (!v.url.startsWith("search.ice/?") && !v.url.startsWith("view-source:")) c.set(v.url, (c.get(v.url) ?? 0) + 1);
    const seen = [...c.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u);
    return [...new Set([...seen.slice(0, 3), ...PAGES.map((p) => p[0])])].slice(0, n).map((url) => ({ url, title: this.pageName(url) }));
  }

  // ---------- views, sheets, back ----------
  open(view: string) { this.menu = false; this.sheet = null; this.tabs = false; this.edit = null; if (this.view !== view) this.stack = [...this.stack, view]; }
  pop() { this.stack = this.stack.slice(0, -1); }
  show(sheet: string) { this.menu = false; this.edit = null; this.sheet = sheet; }
  /** Leave every panel and look at the page. */
  clear() { this.menu = false; this.sheet = null; this.tabs = false; this.edit = null; this.stack = []; this.ctx = null; }
  /** Close the topmost overlay. */
  close(): boolean {
    if (this.sim.dialog) return false;
    if (this.ctx) { this.ctx = null; return true; }
    if (this.o.closeFirst?.()) return true;
    if (this.menu) { this.menu = false; return true; }
    if (this.sheet) { this.sheet = null; return true; }
    if (this.edit !== null) { this.edit = null; return true; }
    if (this.stack.length) { this.pop(); return true; }
    if (this.tabs) { this.tabs = false; return true; }
    if (this.findOpen) { this.findOpen = false; this.sim.find = null; return true; }
    if (this.readerOn) { this.reader = null; return true; }
    return false;
  }
  /** The Back key or gesture: a dialog, an overlay, the page history. false = leave the app. */
  back(): boolean {
    if (this.sim.dialog) { this.sim.closeDialog(); return true; }
    if (this.close()) return true;
    if (this.sim.canBack) { this.sim.back(); return true; }
    if (this.priv.on && this.sim.tabs.length < 2) { this.priv.exit(true); return true; }
    return false;
  }
  focus(text?: string) { this.menu = false; this.sheet = null; this.tabs = false; this.stack = []; this.edit = text ?? ""; }
  go(url: string) { this.clear(); this.sim.go(url); }
  say(text: string, label?: string, act?: () => void) {
    this.snack = { text, label, act };
    clearTimeout(this.snackTimer);
    this.snackTimer = this.sim.later(() => (this.snack = null), label ? 5200 : 2800);
  }

  // ---------- tabs ----------
  newTab(url = "newtab", group?: number) {
    const g = group;
    this.clear();
    this.sim.newTab(url);
    if (g !== undefined) this.tg = { ...this.tg, [this.sim.tab.id]: g };
  }
  /** Open a link behind the current page. */
  behind(url: string, group?: number) {
    const i = this.sim.ti;
    this.sim.newTab(url);
    const id = this.sim.tab.id, n = this.sim.tabs.length - 1;
    if (group !== undefined) this.tg = { ...this.tg, [id]: group };
    this.sim.switchTab(i);
    this.say(this.t("Открыто в новой вкладке", "Opened in a new tab"), this.t("Перейти", "Switch"), () => this.sim.switchTab(n));
  }
  shut(i: number) {
    const name = this.title(this.sim.tabs[i]);
    this.sim.closeTab(i);
    this.say(this.t(`Закрыто: ${name}`, `Closed ${name}`), this.t("Вернуть", "Undo"), () => this.sim.reopenClosed());
  }
  closeAll() {
    const n = this.sim.tabs.length;
    for (let i = this.sim.tabs.length - 1; i > 0; i--) this.sim.closeTab(i);
    this.sim.closeTab(0);
    this.tg = {}; this.groups = [];
    this.say(this.t(`Закрыто вкладок: ${n}`, `${n} tabs closed`), this.t("Вернуть", "Undo"), () => { for (let i = 0; i < n; i++) this.sim.reopenClosed(); });
  }
  groupOf(t: Tab | undefined) { const g = t && this.tg[t.id]; return g ? this.groups.find((x) => x.id === g) : undefined; }
  tabsIn(g: number) { return this.sim.tabs.map((t, i) => ({ t, i })).filter((x) => this.tg[x.t.id] === g); }
  makeGroup(ids: number[], name = "") {
    const g: TGroup = { id: this.gid++, name: name || this.t(`Группа ${this.groups.length + 1}`, `Group ${this.groups.length + 1}`), color: GCOLORS[(this.groups.length + 1) % GCOLORS.length] };
    this.groups = [...this.groups, g];
    const tg = { ...this.tg };
    for (const id of ids) tg[id] = g.id;
    this.tg = tg;
    this.tidy();
    return g;
  }
  setGroup(id: number, g: number | null) { const tg = { ...this.tg }; if (g === null) delete tg[id]; else tg[id] = g; this.tg = tg; this.tidy(); }
  editGroup(g: number, p: Partial<TGroup>) { this.groups = this.groups.map((x) => (x.id === g ? { ...x, ...p } : x)); }
  ungroup(g: number) { const tg = { ...this.tg }; for (const k in tg) if (tg[k] === g) delete tg[k]; this.tg = tg; this.tidy(); }
  closeGroup(g: number) { for (const x of this.tabsIn(g).reverse()) this.sim.closeTab(x.i); this.tidy(); }
  private tidy() { const used = new Set(this.sim.tabs.map((t) => this.tg[t.id])); this.groups = this.groups.filter((g) => used.has(g.id)); }
  /** Show the private tabs; fresh = with a new one. */
  private(fresh = true) { this.clear(); this.reader = null; this.findOpen = false; this.listen = false; this.priv.enter(fresh); }
  normal(drop = false) { this.clear(); this.reader = null; this.findOpen = false; this.listen = false; this.priv.exit(drop); }

  // ---------- page tools ----------
  find() { this.menu = false; this.sheet = null; this.reader = null; this.bar = true; this.findOpen = true; }
  get readerOn() { return !!this.reader && this.reader.id === this.sim.tab?.id && this.reader.url === this.sim.url; }
  toggleReader() { this.menu = false; this.sheet = null; this.reader = this.readerOn || !this.sim.tab ? null : { id: this.sim.tab.id, url: this.sim.url }; }
  get desktop() { return !!this.sim.tab && !!this.desk[this.sim.tab.id]; }
  toggleDesktop() { const id = this.sim.tab.id; this.desk = { ...this.desk, [id]: !this.desk[id] }; this.menu = false; this.sheet = null; if (this.page) this.sim.reload(); }
  save() {
    this.menu = false;
    const d = download(this.sim);
    if (!d) return;
    this.dls.v = [...this.dls.v, d];
    this.say(this.t(`Скачано: ${d.file}`, `Downloaded ${d.file}`), this.t("Открыть", "Open"), () => this.open("downloads"));
  }
  bookmark() {
    this.menu = false;
    const on = this.sim.isBookmarked();
    this.sim.toggleBookmark();
    this.say(on ? this.t("Закладка удалена", "Bookmark removed") : this.t("Закладка сохранена", "Bookmarked"), on ? this.t("Вернуть", "Undo") : this.t("Закладки", "Bookmarks"), on ? () => this.sim.toggleBookmark() : () => this.open("bookmarks"));
  }
  later(url = this.sim.url, title = this.title()) {
    this.menu = false; this.sheet = null;
    if (!this.reading.v.some((r) => r.url === url)) this.reading.v = [...this.reading.v, { url, title, read: false, at: Date.now() }];
    this.say(this.t("Добавлено в список для чтения", "Added to reading list"), this.t("Список", "View"), () => this.open("reading"));
  }
  copy(text: string, said = this.t("Ссылка скопирована", "Link copied")) {
    void navigator.clipboard?.writeText(text).catch(() => {});
    this.say(said);
  }
  link(url = this.sim.url) { return "https://" + url.replace(/^view-source:/, ""); }
  pin(title = this.title(), url = this.sim.url) {
    this.menu = false; this.sheet = null;
    const ok = phone.pin({ title, url, b: this.sim.b.id });
    this.say(ok ? this.t("Значок добавлен на главный экран", "Added to the Home screen") : this.t("Значок уже на главном экране", "Already on the Home screen"), this.t("Показать", "Show"), () => phone.goHome());
  }
  setCap(k: string, on: boolean) {
    if ((this.sim.caps[k] === 1) === on) return;
    this.sim.capsOverride = { ...this.sim.capsOverride, [k]: on ? 1 : 0 };
    if (this.page && !this.sim.tab?.busy) this.sim.reload();
  }
}
