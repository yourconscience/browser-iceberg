// Opera GX: what the browser "uses" and what the limiters do about it. The numbers are a model fed by
// the simulation (open tabs, page sizes, page loads), so closing a tab or moving a slider really moves
// the graphs. The network limiter sets the real latency of page loads, and the hard RAM limit really
// drops background tabs: they load again when you come back to them.
import type { Sim } from "$lib/sim.svelte";
import { Persist } from "./store.svelte";
import { hash, hostOf } from "./kit";

export const NET = [64, 128, 256, 512, 1024, 5120, 25600];
export const netLabel = (kb: number, ru: boolean) => (kb < 1024 ? `${kb} ${ru ? "КБ/с" : "KB/s"}` : `${kb / 1024} ${ru ? "МБ/с" : "MB/s"}`);
/** A page of the .ice web with its scripts and pictures, in KB: what the network limiter has to carry. */
const PAGE_KB = 180;
const N = 48;

export class Gx {
  sim: Sim;
  p: Persist<{ accent: string; wall: string; anim: boolean; mod: string; shader: string; light: boolean; force: boolean; corner: boolean; sfx: boolean; keys: boolean; music: boolean; mvol: number;
    ramOn: boolean; ram: number; hard: boolean; cpuOn: boolean; cpu: number; netOn: boolean; net: number; panic: string }>;
  ramH = $state<number[]>(Array(N).fill(0));
  cpuH = $state<number[]>(Array(N).fill(0));
  netH = $state<number[]>(Array(N).fill(0));
  /** Ids of background tabs the hard limit has dropped. */
  asleep = $state<number[]>([]);
  /** Tabs on screen (split view): never dropped. */
  keep: number[] = [];
  #timer: ReturnType<typeof setInterval> | null = null;
  #k = 0;
  #seen = new Map<number, number>();

  constructor(sim: Sim) {
    this.sim = sim;
    this.p = new Persist(sim, "gx", { accent: "#fa1e4e", wall: "grid", anim: true, mod: "", shader: "", light: false, force: false, corner: true, sfx: true, keys: true, music: false, mvol: 0.4,
      ramOn: false, ram: 4, hard: false, cpuOn: false, cpu: 50, netOn: false, net: 1024, panic: "wiki.ice/" });
  }
  start() { this.tick(); this.#timer = setInterval(() => this.tick(), 900); }
  stop() { if (this.#timer) clearInterval(this.#timer); this.#timer = null; }

  /** MB a tab holds: the page, its site's scripts, and more while it is the active one. */
  tabRam(i: number) {
    const t = this.sim.tabs[i];
    if (!t || this.asleep.includes(t.id)) return 0;
    const u = t.h[t.i] ?? "";
    return Math.round(118 + (t.page?.html.length ?? 0) / 150 + (hash(hostOf(u) || u) % 190) + t.h.length * 6 + (i === this.sim.ti ? 70 : 0));
  }
  tabCpu(i: number) {
    const t = this.sim.tabs[i];
    if (!t || this.asleep.includes(t.id)) return 0;
    const v = t.busy ? 18 + (this.#k % 5) : i === this.sim.ti ? 3 + ((hash(t.title) + this.#k) % 4) : (hash(t.title) + this.#k) % 3 === 0 ? 1 : 0.4;
    return this.p.v.cpuOn && i !== this.sim.ti ? v * (this.p.v.cpu / 100) : v;
  }
  get wanted() { return 560 + this.sim.tabs.reduce((s, _, i) => s + this.tabRam(i), 0); }
  /** MB in use: a soft limit squeezes caches, a hard one drops tabs. */
  get ram() { return this.p.v.ramOn ? Math.min(this.wanted, this.p.v.ram * 1024) : this.wanted; }
  get over() { return this.p.v.ramOn && this.wanted > this.p.v.ram * 1024; }
  get cpu() { const c = 2 + this.sim.tabs.reduce((s, _, i) => s + this.tabCpu(i), 0); return Math.min(this.p.v.cpuOn ? this.p.v.cpu : 100, c); }
  /** Extra milliseconds for each page load. */
  get delay() { return (this.p.v.netOn ? (PAGE_KB / this.p.v.net) * 1000 : 0) + (this.p.v.cpuOn ? (100 - this.p.v.cpu) * 4 : 0); }

  tick() {
    this.#k++;
    this.sim.tabs.forEach((t, i) => { if (i === this.sim.ti) this.#seen.set(t.id, this.#k); });
    this.asleep = this.asleep.filter((id) => this.sim.tabs.some((t) => t.id === id));
    if (this.over && this.p.v.hard) {
      const t = this.sim.tabs.filter((x, i) => i !== this.sim.ti && !x.busy && !x.pinned && !this.keep.includes(x.id) && !this.asleep.includes(x.id)).sort((a, b) => (this.#seen.get(a.id) ?? 0) - (this.#seen.get(b.id) ?? 0))[0];
      if (t) { this.asleep = [...this.asleep, t.id]; t.page = null; }
    }
    const busy = this.sim.tabs.some((t) => t.busy);
    const net = busy ? (this.p.v.netOn ? this.p.v.net * (0.9 + (this.#k % 3) * 0.05) : 5200 + (this.#k % 5) * 900) : (this.#k % 4) * 1.5;
    const push = (a: number[], v: number) => [...a.slice(1), v];
    this.ramH = push(this.ramH[0] || this.#k > 1 ? this.ramH : Array(N).fill(this.ram), this.ram);
    this.cpuH = push(this.cpuH, this.cpu);
    this.netH = push(this.netH, net);
  }
  /** The tab came to the front: load it again if the limiter had dropped it. */
  wake() {
    const t = this.sim.tab;
    if (!t || !this.asleep.includes(t.id)) return;
    this.asleep = this.asleep.filter((x) => x !== t.id);
    this.sim.load();
  }
}

export interface Mod { id: string; ru: string; en: string; by: [string, string]; accent: string; wall: string; shader: string; track: number; about: [string, string] }
export const MODS: Mod[] = [
  { id: "classic", ru: "GX Классика", en: "GX Classic", by: ["Встроенный", "Built in"], accent: "#fa1e4e", wall: "grid", shader: "", track: 2, about: ["Красный неон, сетка до горизонта.", "Red neon and a grid to the horizon."] },
  { id: "aurora", ru: "Полярное сияние", en: "Northern Lights", by: ["Тюлень", "Seal"], accent: "#19e3b1", wall: "hex", shader: "", track: 1, about: ["Зелёный неон, соты и тихая музыка.", "Green neon, a honeycomb and quiet music."] },
  { id: "terminal", ru: "Ледовый терминал", en: "Ice Terminal", by: ["Пингвин", "Penguin"], accent: "#4dff6a", wall: "matrix", shader: "crt", track: 2, about: ["Дождь из символов и шейдер ЭЛТ на страницах.", "Raining glyphs and a CRT shader over pages."] },
  { id: "shards", ru: "Осколки", en: "Shards", by: ["Чайка", "Gull"], accent: "#8f5bff", wall: "shards", shader: "starlight", track: 0, about: ["Фиолетовые торосы и радужный шейдер.", "Violet hummocks and a rainbow shader."] },
];
export const ACCENTS = ["#fa1e4e", "#ff7a1a", "#ffc531", "#4dff6a", "#19e3b1", "#2bb7ff", "#8f5bff", "#ff3df0"];
