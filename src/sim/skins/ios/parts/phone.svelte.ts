// What an iPhone and the browser on it share: the Home Screen, web clips, notes, the status bar
// colour, the on-screen keyboard. The desktop (src/sim/desktops/ios.svelte) and the skins find the
// same Phone through phoneOf(sim). Also the helpers every iPhone skin uses: tab sets, gestures.
import type { Sim, Tab } from "$lib/sim.svelte";
import { BROWSERS, type Browser } from "$lib/catalog";
import { load } from "$lib/web/web.js";
import { makeTab, hostOf } from "$sim/skins/webkit/wk.svelte";

export interface Clip { url: string; title: string; by: string }
export interface Note { id: number; text: string; url?: string; at: number }

const read = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export class Phone {
  /** The Home Screen is showing (the browser is in the background). */
  home = $state(false);
  /** Icons added with "Add to Home Screen", shared by all browsers of the phone. */
  clips = $state<Clip[]>(read("ios.clips", []));
  notes = $state<Note[]>(read("ios.notes", []));
  /** The browser links outside a browser open in. */
  defaultBrowser = $state<string>(read("ios.default", "safari-ios"));
  wallpaper = $state<string>(read("ios.wall", "ice"));
  /** Status bar ink: light = white text. null follows the theme. */
  tint = $state<"light" | "dark" | null>(null);
  /** Height of the on-screen keyboard, 0 when it is away. */
  kb = $state(0);
  /** A short message in the Dynamic Island. */
  island = $state<{ icon: string; text: string } | null>(null);
  /** Set by a skin that has its own page in the Settings app. */
  settings = $state<(() => void) | null>(null);
  /** iPhone OS 1: a tap on the status bar goes to the top of the page; the skin sets it. */
  toTop: (() => void) | null = null;
  /** iPhone OS 1: the buttons under the phone stand in for a pinch, 1 = spread, -1 = pinch. */
  pinch: ((d: 1 | -1) => void) | null = null;
  private t: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly sim: Sim) {}
  addClip(url: string, title: string) {
    this.clips = [...this.clips.filter((c) => c.url !== url || c.by !== this.sim.b.id), { url, title, by: this.sim.b.id }];
    write("ios.clips", this.clips);
  }
  removeClip(i: number) { this.clips = this.clips.filter((_, j) => j !== i); write("ios.clips", this.clips); }
  addNote(text: string, url?: string) { this.notes = [{ id: Date.now(), text, url, at: Date.now() }, ...this.notes]; this.saveNotes(); return this.notes[0].id; }
  saveNotes() { write("ios.notes", $state.snapshot(this.notes)); }
  setDefault(id: string) { this.defaultBrowser = id; write("ios.default", id); }
  setWall(w: string) { this.wallpaper = w; write("ios.wall", w); }
  say(icon: string, text: string, ms = 1900) { this.island = { icon, text }; clearTimeout(this.t); this.t = setTimeout(() => (this.island = null), ms); }

  /** Open an address in one of the phone's browsers: this one, or another through the site. */
  openIn(id: string, url: string) {
    if (id === this.sim.b.id) { this.home = false; if (this.sim.page?.kind === "newtab") this.sim.go(url); else this.sim.newTab(url); return; }
    write("ios.pending", { id, url });
    location.hash = "#/run/" + id;
  }
  /** The address another app asked this browser to open, once. */
  takePending(): string | null {
    const p = read<{ id: string; url: string } | null>("ios.pending", null);
    if (!p || p.id !== this.sim.b.id) return null;
    try { localStorage.removeItem("ios.pending"); } catch { /* ignore */ }
    return p.url;
  }
}

const phones = new WeakMap<Sim, Phone>();
export function phoneOf(sim: Sim): Phone {
  let p = phones.get(sim);
  if (!p) phones.set(sim, (p = new Phone(sim)));
  return p;
}

/** The browsers installed on this phone, and every other browser of the mobile iceberg. */
export const PHONE_APPS: Browser[] = BROWSERS.filter((b) => b.sim.desk === "ios").sort((a, b) => b.bracket - a.bracket || a.born - b.born);
export const OTHER_PHONES: Browser[] = BROWSERS.filter((b) => b.form === "mobile" && b.sim.desk !== "ios").sort((a, b) => b.bracket - a.bracket || a.born - b.born);

// ---------- tabs ----------
/** A tab made in the background with its page already there, so previews are never blank. */
export function seedTab(sim: Sim, url: string): Tab {
  const t = makeTab(url);
  const page = load(url, { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as Tab["page"];
  t.page = page; t.title = page?.title ?? url; t.progress = 1;
  return t;
}

export interface TabSet { name: string; kind: "main" | "private" | "group"; tabs: Tab[]; ti: number; color?: string }
/** Normal tabs, private tabs and tab groups: the sim holds the current set, the others wait here. */
export class TabSets {
  list = $state<TabSet[]>([]);
  cur = $state(0);
  private kept: Sim["visits"] | null = null;
  constructor(private sim: Sim, priv = "Private") {
    this.list = [{ name: "", kind: "main", tabs: [], ti: 0 }, { name: priv, kind: "private", tabs: [], ti: 0 }];
  }
  get set() { return this.list[this.cur]; }
  get priv() { return this.set.kind === "private"; }
  get groups() { return this.list.map((s, i) => ({ s, i })).filter((x) => x.s.kind === "group"); }
  tabsOf(i: number): Tab[] { return i === this.cur ? this.sim.tabs : this.list[i].tabs; }
  to(i: number) {
    if (i === this.cur || !this.list[i]) return;
    const from = this.set;
    from.tabs = this.sim.tabs; from.ti = this.sim.ti;
    const next = this.list[i];
    if (next.kind === "private") this.kept = [...this.sim.visits];
    else if (from.kind === "private" && this.kept) { this.sim.visits = this.kept; this.kept = null; }
    this.cur = i;
    this.sim.stop();
    this.sim.find = null;
    this.sim.tabs = next.tabs.length ? next.tabs : [seedTab(this.sim, this.sim.start)];
    this.sim.ti = Math.min(next.ti, this.sim.tabs.length - 1);
    next.tabs = [];
  }
  toPrivate() { this.to(this.list.findIndex((s) => s.kind === "private")); }
  toMain() { this.to(0); }
  /** New group from addresses; returns its index. */
  addGroup(name: string, urls: string[] = [], color?: string) {
    this.list = [...this.list, { name, kind: "group", tabs: urls.map((u) => seedTab(this.sim, u)), ti: 0, color }];
    return this.list.length - 1;
  }
  removeGroup(i: number) {
    if (this.list[i]?.kind !== "group") return;
    if (this.cur === i) this.toMain();
    this.list = this.list.filter((_, j) => j !== i);
    if (this.cur > i) this.cur--;
  }
  /** Move a tab of the current set to another one. */
  move(tabIndex: number, to: number) {
    const t = this.sim.tabs[tabIndex];
    if (!t || to === this.cur) return;
    this.list[to].tabs = [...this.list[to].tabs, t];
    this.sim.closeTab(tabIndex);
    this.sim.closed = this.sim.closed.slice(0, -1);
  }
}

/** Put tabs behind the first one, once the sim has booted. */
export function seedBehind(sim: Sim, urls: string[]) {
  const id = setInterval(() => {
    if (!sim.tabs.length || sim.tab?.busy) return;
    clearInterval(id);
    if (sim.tabs.length > 1) return;
    const cur = sim.tabs[0];
    sim.tabs = [...urls.map((u) => seedTab(sim, u)), cur];
    sim.ti = sim.tabs.length - 1;
  }, 60);
  return () => clearInterval(id);
}

/** "Suggested" pages: things on the .ice web this browser has not opened yet. */
export function suggestions(sim: Sim, n = 4) {
  const pool: [string, string, string, string, string][] = [
    ["news.ice/", "Ледовые ведомости", "The Ice Gazette", "Хроника браузеров по годам", "A browser chronicle by year"],
    ["wiki.ice/tree", "Древо браузеров", "Browser family tree", "Кто от кого произошёл", "Who descends from whom"],
    ["wiki.ice/" + sim.b.id, "Статья об этом браузере", "An article about this browser", "Энциклопедия", "Encyclopedia"],
    ["penguin.ice/", "Страничка Пингвина", "Penguin's Home Page", "Домашняя страница 1997 года", "A home page from 1997"],
    ["test.ice/", "Тест рендеринга", "Rendering test", "Что умеет этот браузер", "What this browser can do"],
    ["w3.ice/", "Проект W3", "The W3 project", "Первый сайт в истории", "The first website in history"],
  ];
  const seen = new Set(sim.visits.map((v) => v.url));
  return pool.filter((p) => !seen.has(p[0])).slice(0, n).map(([url, ru, en, dru, den]) => ({ url, title: sim.t(ru, en), sub: sim.t(dru, den), host: hostOf(url) }));
}

// ---------- gestures ----------
/** Press and hold (or right click) on a control, next to its normal tap. */
export function hold(node: HTMLElement, fn: (e: Event) => void) {
  let cb = fn, t: ReturnType<typeof setTimeout> | undefined, x = 0, y = 0, fired = false;
  const down = (e: PointerEvent) => { if (e.button) return; fired = false; x = e.clientX; y = e.clientY; t = setTimeout(() => { fired = true; cb(e); }, 480); };
  const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) clearTimeout(t); };
  const up = () => clearTimeout(t);
  const click = (e: Event) => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } };
  const ctx = (e: Event) => { e.preventDefault(); clearTimeout(t); if (!fired) { fired = false; cb(e); } };
  node.addEventListener("pointerdown", down); node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up);
  node.addEventListener("click", click, true); node.addEventListener("contextmenu", ctx);
  return {
    update(f: typeof fn) { cb = f; },
    destroy() {
      clearTimeout(t);
      node.removeEventListener("pointerdown", down); node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up); node.removeEventListener("pointercancel", up);
      node.removeEventListener("click", click, true); node.removeEventListener("contextmenu", ctx);
    },
  };
}

export interface DragOpts {
  /** Called while the finger moves along the locked axis. */
  move?: (d: number, axis: "x" | "y") => void;
  end?: (d: number, axis: "x" | "y", v: number) => void;
  axis?: "x" | "y" | "both";
}
/** A finger (or mouse) drag on a control; the tap that follows a real drag is swallowed. */
export function drag(node: HTMLElement, opts: DragOpts) {
  let o = opts, id = -1, x = 0, y = 0, lx = 0, ly = 0, lt = 0, vx = 0, vy = 0, axis: "x" | "y" | null = null;
  /** The device may be drawn scaled down: turn window pixels into the phone's own. */
  let k = 1;
  const down = (e: PointerEvent) => {
    if (e.button || id !== -1) return;
    id = e.pointerId; x = lx = e.clientX; y = ly = e.clientY; lt = e.timeStamp; vx = vy = 0; axis = null;
    const r = node.getBoundingClientRect();
    k = node.offsetWidth && r.width ? node.offsetWidth / r.width : 1;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x, dy = e.clientY - y, dt = Math.max(1, e.timeStamp - lt);
    vx = (e.clientX - lx) / dt; vy = (e.clientY - ly) / dt; lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
    if (!axis) {
      if (Math.hypot(dx, dy) < 7) return;
      const a = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (o.axis && o.axis !== "both" && o.axis !== a) { id = -1; return; }
      axis = a;
      try { node.setPointerCapture(id); } catch { /* synthetic event */ }
    }
    o.move?.((axis === "x" ? dx : dy) * k, axis);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    if (!axis) return;
    o.end?.((axis === "x" ? e.clientX - x : e.clientY - y) * k, axis, (axis === "x" ? vx : vy) * k);
    axis = null;
    const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    node.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => node.removeEventListener("click", eat, true), 60);
  };
  node.style.touchAction = "none";
  node.addEventListener("pointerdown", down); node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up);
  return {
    update(n: DragOpts) { o = n; },
    destroy() { node.removeEventListener("pointerdown", down); node.removeEventListener("pointermove", move); node.removeEventListener("pointerup", up); node.removeEventListener("pointercancel", up); },
  };
}

/** Save the page the way "Save to Files" does: a file on the visitor's own device. */
export { copyText } from "$sim/skins/webkit/wk.svelte";
