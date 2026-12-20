// State of the Opera 12 skin: settings, Speed Dial, notes, downloads, private tabs, mouse gestures.
import type { Sim } from "$lib/sim.svelte";
import { display } from "$lib/sim.svelte";
import { capsOf, load } from "$lib/web/web.js";
import { savePage } from "$sim/parts/menus";
import { os } from "./os.svelte";

export interface OpOpt {
  startup: "dial" | "home" | "blank"; home: string; place: "top" | "bottom" | "left" | "right"; menuBar: boolean; status: boolean; addr: boolean; homeBtn: boolean; thumbs: boolean; fullUrl: boolean; gestures: boolean; hints: boolean; images: boolean; js: boolean; underline: boolean;
  scheme: string; dialBg: string; dialCols: number; dialZoom: number; engine: "ice" | "wiki";
}
export const OP_DEF: OpOpt = { startup: "dial", home: "home.ice/", place: "top", menuBar: false, status: true, addr: true, homeBtn: false, thumbs: true, fullUrl: false, gestures: true, hints: true, images: true, js: true, underline: true, scheme: "", dialBg: "grey", dialCols: 4, dialZoom: 100, engine: "ice" };
export interface Note { id: number; text: string; url?: string }
export interface Dial { url: string; title: string }
export type PanelId = "bookmarks" | "mail" | "notes" | "downloads" | "history" | "links" | "info";

export class Op {
  sim: Sim;
  opt = $state<OpOpt>({ ...OP_DEF });
  dials = $state<Dial[]>([]);
  notes = $state<Note[]>([]);
  downloads = $state<{ name: string; url: string; kb: number }[]>([]);
  priv = $state<number[]>([]);
  panel = $state<PanelId | "">("");
  turbo = $state(false);
  fly = $state(false);
  toast = $state("");
  private toastT: ReturnType<typeof setTimeout> | undefined;
  constructor(sim: Sim) {
    this.sim = sim;
    this.opt = { ...OP_DEF, ...sim.getState("opts", {}) };
    this.dials = sim.getState("dials", [
      { url: "home.ice/", title: sim.t("Льдина", "The Floe") }, { url: "wiki.ice/", title: sim.t("Энциклопедия", "Encyclopedia") }, { url: "news.ice/", title: sim.t("Ледовые ведомости", "The Ice Gazette") },
      { url: "wiki.ice/tree", title: sim.t("Древо браузеров", "Family tree") }, { url: "penguin.ice/", title: sim.t("Страничка Пингвина", "Penguin's Home Page") }, { url: "test.ice/", title: sim.t("Тест рендеринга", "Rendering test") }, { url: "wiki.ice/presto", title: "Opera 12" },
    ]);
    this.notes = sim.getState("notes", [{ id: 1, text: sim.t("Жесты мышью: зажмите правую кнопку и ведите влево (назад), вправо (вперёд), вниз (новая вкладка), вниз и вправо (закрыть вкладку).", "Mouse gestures: hold the right button and move left (back), right (forward), down (new tab), down and right (close tab).") }]);
    this.turbo = sim.getState("turbo", false);
    this.engine();
  }
  engine() {
    const o = this.opt;
    this.sim.homeUrl = o.home;
    this.sim.start = "newtab";
    this.sim.capsOverride = { ...(o.images ? {} : { img: 0 }), ...(o.js ? {} : { js: 0 }) };
  }
  set<K extends keyof OpOpt>(k: K, v: OpOpt[K]) {
    this.opt[k] = v;
    this.sim.setState("opts", $state.snapshot(this.opt));
    if (k === "images" || k === "js") { this.engine(); this.sim.reload(); }
    if (k === "home") this.sim.homeUrl = v as string;
  }
  saveDials() { this.sim.setState("dials", $state.snapshot(this.dials)); }
  saveNotes() { this.sim.setState("notes", $state.snapshot(this.notes)); }
  addNote(text: string, url?: string) { const id = Date.now(); this.notes.unshift({ id, text, url }); this.saveNotes(); return id; }
  say(m: string) { this.toast = m; clearTimeout(this.toastT); this.toastT = setTimeout(() => (this.toast = ""), 2600); }
  setTurbo(on: boolean) { this.turbo = on; this.sim.setState("turbo", on); this.say(on ? this.sim.t("Opera Turbo включён: рисунки сжимаются", "Opera Turbo is on: images are compressed") : this.sim.t("Opera Turbo выключен", "Opera Turbo is off")); }
  save() {
    const s = this.sim;
    savePage(s);
    const name = (s.tab?.title || s.url).replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 60) + ".html";
    this.downloads.unshift({ name, url: s.url, kb: Math.max(1, Math.round((s.page?.html.length ?? 0) / 1024)) });
    if (!os.files.some((f) => f.url === s.url)) os.files.push({ title: name, url: s.url });
    this.panel = "downloads";
  }
  /** The address field: words search with the chosen engine, everything else is an address. */
  go(v: string) {
    const x = v.trim();
    if (!x) return;
    if (this.opt.engine === "wiki" && /^[a-z0-9-]+$/i.test(x)) return this.sim.go("wiki.ice/" + x.toLowerCase());
    this.sim.go(x);
  }
  privateTab() { this.sim.newTab("newtab"); this.priv.push(this.sim.tab.id); }
  isPriv(id = this.sim.tab?.id) { return this.priv.includes(id); }
  title(i: number) { const t = this.sim.tabs[i]; return !t ? "" : t.h[t.i] === "newtab" ? (this.isPriv(t.id) ? this.sim.t("Приватная вкладка", "Private Tab") : this.sim.t("Экспресс-панель", "Speed Dial")) : t.title || display(t.h[t.i] ?? "", true); }
  private shots = new Map<string, string>();
  /** A live thumbnail: the page itself, drawn small. Penguin's visitor counter is left alone. */
  shot(url: string) {
    const key = url + this.sim.lang;
    if (!this.shots.has(key)) {
      const c = localStorage.getItem("ice.counter");
      const p = load(url, { b: this.sim.b, lang: this.sim.lang, caps: capsOf(this.sim.b), sim: this.sim.b.sim }) as { html: string };
      if (c === null) localStorage.removeItem("ice.counter"); else localStorage.setItem("ice.counter", c);
      this.shots.set(key, p.html.slice(0, 9000));
    }
    return this.shots.get(key)!;
  }
}
export const GESTURES: Record<string, [string, string]> = { L: ["Назад", "Back"], R: ["Вперёд", "Forward"], D: ["Новая вкладка", "New tab"], DR: ["Закрыть вкладку", "Close tab"], U: ["Остановить", "Stop"], UD: ["Обновить", "Reload"], DU: ["Дублировать вкладку", "Duplicate tab"] };
export const DIAL_BG: [string, string, string, string][] = [
  ["grey", "Серый", "Grey", "linear-gradient(#e9ecef, #c9ced4)"], ["red", "Красный лёд", "Red ice", "radial-gradient(90% 90% at 50% 0, #8a2030, #2a0c14)"], ["sea", "Море", "Sea", "linear-gradient(#a9dbf1 0 46%, #2a85b5 46%, #0d3e60)"], ["dark", "Графит", "Graphite", "linear-gradient(#3b4048, #1b1e23)"],
];
