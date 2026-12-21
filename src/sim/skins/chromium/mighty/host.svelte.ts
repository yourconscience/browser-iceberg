// The Mighty host: the computer in a data center that runs the browser, and the stream between it
// and the Mac. Everything here is simulated: latency, jitter and bandwidth are generated from the
// chosen region and Wi-Fi band, never measured. What the controls do follows Mighty's help centre
// (Debug menu, Reset Host, server locations, local connection, Option+Tab reminders).
import type { Sim } from "$lib/sim.svelte";

export type Pair = [string, string];
export interface Region { id: string; n: Pair; ms: number }

/** Server regions listed on mightyapp.com/download (April 2022). Latencies are made up for a Mac in San Francisco. */
export const REGIONS: Region[] = [
  { id: "usw", n: ["Запад США", "US West"], ms: 12 },
  { id: "uscn", n: ["Центр США, север", "US Central - North"], ms: 41 },
  { id: "uscs", n: ["Центр США, юг", "US Central - South"], ms: 38 },
  { id: "use", n: ["Восток США", "US East"], ms: 68 },
  { id: "eu", n: ["Европа", "Europe"], ms: 142 },
];
/** Targets from "Tips on improving your Internet connection with Mighty" (October 2021). */
export const TARGET = { ms: 20, jitter: 10, mbps: 80 };

export interface Settings {
  region: string;
  band: "5" | "2.4";
  local: { on: boolean; sites: string; intranet: boolean; fallback: boolean };
  optTabNudges: boolean;
  ports: string;
  setupDone: boolean;
  calendar: boolean;
  docs: boolean;
  cancelled: boolean;
}
const DEFAULTS: Settings = {
  region: "usw", band: "5", local: { on: false, sites: "", intranet: true, fallback: false }, optTabNudges: true, ports: "",
  setupDone: false, calendar: false, docs: false, cancelled: false,
};

/** Mighty's own windows inside the browser window (MiSheets.svelte). */
export type Sheet = "speed" | "reset" | "region" | "local" | "billing" | "setup" | null;

export type Busy = { kind: "reset" | "move" | "glitch"; left: number; total: number } | null;

export class Host {
  readonly sim: Sim;
  s = $state<Settings>(DEFAULTS);
  ms = $state(12);
  jitter = $state(3);
  mbps = $state(240);
  busy = $state<Busy>(null);
  /** A stuck block of the video stream that only "Remove Graphical Glitches" clears. */
  glitch = $state(false);
  logs = $state<string[]>([]);
  private tick: ReturnType<typeof setInterval> | undefined;
  private navs = 0;

  constructor(sim: Sim) {
    this.sim = sim;
    const saved = sim.getState<Partial<Settings>>("mighty.host", {});
    this.s = { ...DEFAULTS, ...saved, local: { ...DEFAULTS.local, ...(saved.local || {}) } };
    this.sample();
    this.tick = setInterval(() => this.sample(), 1500);
    this.log("Connected to host in " + this.region.n[1]);
  }
  destroy() { clearInterval(this.tick); }

  t(ru: string, en: string) { return this.sim.t(ru, en); }
  get region() { return REGIONS.find((r) => r.id === this.s.region) ?? REGIONS[0]; }
  save(patch: Partial<Settings>) { this.s = { ...this.s, ...patch }; this.sim.setState("mighty.host", this.s); }
  log(line: string) {
    const d = new Date();
    d.setFullYear(this.sim.year);
    this.logs = [...this.logs.slice(-40), `${d.toISOString().slice(0, 19).replace("T", " ")}  ${line}`];
  }

  /** New simulated readings: the region's distance, plus noise; 2.4 GHz Wi-Fi adds delay and a lot of jitter. */
  sample() {
    const slow = this.s.band === "2.4";
    const j = slow ? 14 + Math.random() * 18 : 1.5 + Math.random() * 4;
    this.jitter = Math.round(j);
    this.ms = Math.round(this.region.ms + (slow ? 22 : 0) + (Math.random() - 0.3) * j);
    this.mbps = Math.round(slow ? 35 + Math.random() * 40 : 190 + Math.random() * 140);
  }
  get quality(): "good" | "fair" | "poor" { return this.ms <= TARGET.ms && this.jitter <= TARGET.jitter ? "good" : this.ms <= 80 && this.jitter <= 25 ? "fair" : "poor"; }

  /** A page loads: count it; now and then a block of the stream gets stuck. */
  navigated() {
    this.navs++;
    if (!this.glitch && !this.busy && (this.navs === 5 || (this.navs > 5 && Math.random() < 0.12))) { this.glitch = true; this.log("Renderer: frame corruption detected"); }
  }

  /** Overlay with a countdown; the work happens when it ends. */
  private run(kind: "reset" | "move" | "glitch", secs: number, done: () => void) {
    this.busy = { kind, left: secs, total: secs };
    const id = setInterval(() => {
      if (!this.busy) { clearInterval(id); return; }
      this.busy = { ...this.busy, left: this.busy.left - 1 };
      if (this.busy.left <= 0) { clearInterval(id); this.busy = null; done(); }
    }, 1000);
  }
  resetHost(reason: string) {
    this.log("Reset host requested: " + reason);
    this.run("reset", 6, () => { this.glitch = false; this.sample(); this.sim.reload(); this.log("Host reset; tabs restored"); });
  }
  removeGlitches() {
    this.log("Remove graphical glitches");
    this.run("glitch", 5, () => { this.glitch = false; this.log("Graphical glitches removed"); });
  }
  moveTo(region: string) {
    const r = REGIONS.find((x) => x.id === region);
    if (!r || r.id === this.s.region) return;
    this.log("Migrating to " + r.n[1]);
    this.run("move", 4, () => { this.save({ region }); this.sample(); this.sim.reload(); this.log("Connected to host in " + r.n[1]); });
  }

  /** Sites that load through the Mac's own connection (Settings > Local Connection Settings). */
  isLocal(url: string) {
    const L = this.s.local;
    if (!L.on || !url || url === "newtab" || url.startsWith("about:")) return false;
    const host = url.split(/[/?]/)[0].toLowerCase();
    if (L.intranet && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    return L.sites.split(",").map((x) => x.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/\/.*$/, "")).filter(Boolean).some((d) => host === d || host.endsWith("." + d));
  }
}
