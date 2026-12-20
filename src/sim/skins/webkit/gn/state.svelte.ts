// What GNOME Web remembers: installed web apps, bookmark tags, preferences, downloads.
import type { Sim } from "$lib/sim.svelte";

export interface WebApp { name: string; url: string; color: string }
export interface GnFile { name: string; url: string; kb: number; at: number }
export interface GnPrefs { home: "top" | "blank" | "floe"; engine: string; restore: boolean; ads: boolean; sugg: boolean; zoom: number; ask: boolean; homeBtn: boolean }
export const ENGINES = ["DuckDuckGo", "Google", "Bing", "Startpage"];

export class GnStore {
  apps = $state<WebApp[]>([]);
  tags = $state<Record<string, string[]>>({});
  files = $state<GnFile[]>([]);
  hidden = $state<string[]>([]);
  perms = $state<Record<string, "ask" | "allow" | "deny">>({});
  prefs = $state<GnPrefs>({ home: "top", engine: "DuckDuckGo", restore: false, ads: true, sugg: true, zoom: 100, ask: false, homeBtn: false });
  private sim: Sim;
  constructor(sim: Sim) {
    this.sim = sim;
    this.apps = sim.getState("apps", []);
    this.tags = sim.getState("tags", { "home.ice/": ["fav"] });
    this.files = sim.getState("files", []);
    this.hidden = sim.getState("hidden", []);
    this.perms = sim.getState("perms", {});
    this.prefs = { ...this.prefs, ...sim.getState<Partial<GnPrefs>>("prefs", {}) };
  }
  save() { for (const k of ["apps", "tags", "files", "hidden", "perms", "prefs"] as const) this.sim.setState(k, $state.snapshot(this[k])); }
  set(p: Partial<GnPrefs>) { this.prefs = { ...this.prefs, ...p }; this.save(); }
  tag(url: string, t: string) { const l = this.tags[url] ?? []; this.tags = { ...this.tags, [url]: l.includes(t) ? l.filter((x) => x !== t) : [...l, t] }; this.save(); }
}
