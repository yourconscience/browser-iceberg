// OS-level state shared by the retro desktops (NeXTSTEP, CDE, Windows 95/XP/7) and the skins inside
// them: where the browser window is (maximized, minimized, hidden), which application is active,
// the extra windows the OS or the browser opened (Notepad, Run, folders, mail), desktop shortcuts.
// One simulation runs at a time; each desktop calls os.reset() when it mounts.
import { prefs } from "$lib/prefs.svelte";

export type OsKind = "next" | "motif" | "w95" | "xp" | "w7";
export interface Rect { x: number; y: number; w: number; h: number }
export interface Aux {
  id: number;
  /** What the window shows, e.g. "notepad", "run", "folder", "mail". */
  kind: string;
  title: string;
  data?: any;
  rect: Rect;
  min: boolean;
  z: number;
  /** Who draws it: the desktop or the skin. */
  owner: "desk" | "skin";
  icon?: string;
}
export interface Shortcut { title: string; url: string }

let auxId = 1;

class Os {
  kind = $state<OsKind>("w95");
  /** The browser's own window. */
  max = $state(true);
  min = $state(false);
  rect = $state<Rect>({ x: 40, y: 30, w: 640, h: 480 });
  /** NeXTSTEP: the application is hidden (Hide); its windows and menus are gone until reactivated. */
  hidden = $state(false);
  /** The application that owns the keyboard and the menu: "app" is the browser. */
  active = $state("app");
  appZ = $state(1);
  wins = $state<Aux[]>([]);
  /** Desktop shortcuts made by the browser (IE: File > Send > Shortcut to Desktop). */
  shortcuts = $state<Shortcut[]>([]);
  /** Files saved by the browser (Save As), shown in My Documents. */
  files = $state<Shortcut[]>([]);
  /** A request from the desktop to the skin, e.g. "options" (open Internet Options). */
  ask = $state<string | null>(null);
  /** CDE: the workspace shown (1..4) and whether the browser occupies all of them. */
  ws = $state(1);
  allWs = $state(false);
  private top = 1;

  reset(kind: OsKind) {
    this.kind = kind;
    this.max = true;
    this.min = false;
    this.hidden = false;
    this.active = "app";
    this.wins = [];
    this.ask = null;
    this.ws = 1;
    this.allWs = false;
    this.top = 1;
    this.appZ = 1;
  }
  get appFront() { return this.wins.every((w) => w.min || w.z < this.appZ); }
  raiseApp() { this.min = false; this.hidden = false; this.active = "app"; this.appZ = ++this.top; }
  /** Open an auxiliary window; an open window of the same kind and key is raised instead. */
  open(kind: string, title: string, rect: Rect, o: { data?: any; owner?: "desk" | "skin"; key?: string; icon?: string } = {}) {
    const same = this.wins.find((w) => w.kind === kind && (o.key === undefined || w.data?.key === o.key));
    if (same && o.key !== "*") {
      same.min = false;
      same.z = ++this.top;
      if (o.data) same.data = { ...same.data, ...o.data };
      same.title = title;
      return same.id;
    }
    const id = auxId++;
    this.wins.push({ id, kind, title, rect: { ...rect }, min: false, z: ++this.top, owner: o.owner ?? "desk", data: { ...(o.data ?? {}), key: o.key }, icon: o.icon });
    return id;
  }
  close(id: number) { this.wins = this.wins.filter((w) => w.id !== id); }
  raise(id: number) { const w = this.wins.find((x) => x.id === id); if (w) { w.min = false; w.z = ++this.top; } }
  win(id: number) { return this.wins.find((w) => w.id === id); }
  isFront(id: number) {
    const w = this.win(id);
    if (!w || w.min) return false;
    return w.z > this.appZ && this.wins.every((x) => x === w || x.min || x.z < w.z);
  }
}

export const os = new Os();

/** Move a window by its title bar. The screen may be scaled, so pointer deltas are divided by it. */
export function dragBy(e: PointerEvent, rect: Rect, opts: { bounds?: { w: number; h: number }; onmove?: () => void } = {}) {
  if (e.button !== 0) return;
  const el = e.currentTarget as HTMLElement;
  if ((e.target as HTMLElement).closest("button, input, a, [data-nodrag]")) return;
  const scr = el.closest(".scr") as HTMLElement | null;
  const s = scr ? scr.getBoundingClientRect().width / scr.offsetWidth || 1 : 1;
  const x0 = e.clientX, y0 = e.clientY, rx = rect.x, ry = rect.y;
  el.setPointerCapture(e.pointerId);
  const move = (ev: PointerEvent) => {
    let x = rx + (ev.clientX - x0) / s, y = ry + (ev.clientY - y0) / s;
    if (opts.bounds) {
      x = Math.min(Math.max(x, 40 - rect.w), opts.bounds.w - 40);
      y = Math.min(Math.max(y, 0), opts.bounds.h - 24);
    }
    rect.x = Math.round(x); rect.y = Math.round(y);
    opts.onmove?.();
  };
  const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
}

/** Resize a window from its bottom-right corner. */
export function resizeBy(e: PointerEvent, rect: Rect, min = { w: 200, h: 120 }) {
  if (e.button !== 0) return;
  e.stopPropagation();
  const el = e.currentTarget as HTMLElement;
  const scr = el.closest(".scr") as HTMLElement | null;
  const s = scr ? scr.getBoundingClientRect().width / scr.offsetWidth || 1 : 1;
  const x0 = e.clientX, y0 = e.clientY, w0 = rect.w, h0 = rect.h;
  el.setPointerCapture(e.pointerId);
  const move = (ev: PointerEvent) => {
    rect.w = Math.round(Math.max(min.w, w0 + (ev.clientX - x0) / s));
    rect.h = Math.round(Math.max(min.h, h0 + (ev.clientY - y0) / s));
  };
  const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
}

/** Today's date and time, moved into the simulated year (the weekday follows that year). */
export function simNow(year: number) {
  const n = new Date();
  return new Date(year, n.getMonth(), n.getDate(), n.getHours(), n.getMinutes(), n.getSeconds());
}

const pad = (n: number) => String(n).padStart(2, "0");
/** "10:23 PM" in English, "22:23" in Russian. */
export function clock(d: Date, lang = prefs.lang) {
  if (lang === "ru") return `${d.getHours()}:${pad(d.getMinutes())}`;
  const h = d.getHours() % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${d.getHours() < 12 ? "AM" : "PM"}`;
}
export function dateShort(d: Date, lang = prefs.lang) {
  return lang === "ru" ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}
export function dateLong(d: Date, lang = prefs.lang) {
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

/** A ticking clock for the desktops: re-reads the time every 15 seconds. */
export function ticker(year: number) {
  let now = $state(simNow(year));
  $effect(() => {
    const t = setInterval(() => (now = simNow(year)), 15000);
    return () => clearInterval(t);
  });
  return { get now() { return now; } };
}

/** Start another browser of the iceberg (a launcher entry on a desktop). */
export function launch(id: string) { location.hash = `#/run/${id}`; }

/** True for a pointerdown that happened outside every element matching the selector. */
export function outside(e: Event, ...els: (HTMLElement | undefined | null)[]) {
  const t = e.target as Node;
  return els.every((el) => !el || !el.contains(t));
}
