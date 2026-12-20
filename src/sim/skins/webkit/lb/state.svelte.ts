// What Ladybird remembers between visits: the choices of its welcome page and settings, downloads,
// crash reports and the issues reported from inside the browser.
import type { Sim } from "$lib/sim.svelte";

export type Layout = "top" | "side" | "all";
export interface LbCfg {
  welcomed: boolean; engine: string; layout: Layout; right: boolean; accent: string; theme: "system" | "light" | "dark"; sites: "system" | "light" | "dark"; bar: boolean; zoom: number;
  blocking: boolean; lists: Record<string, boolean>; off: Record<string, boolean>; startup: "welcome" | "tabs" | "home"; feedback: boolean; crash: "ask" | "never"; debug: boolean; profile: "personal" | "work"; perms: Record<string, "ask" | "allow" | "block">; ua: string;
}
export const LB_DEFAULTS: LbCfg = {
  welcomed: false, engine: "", layout: "top", right: false, accent: "system", theme: "system", sites: "system", bar: true, zoom: 100,
  blocking: false, lists: { easylist: true, easyprivacy: true, cookies: false }, off: {}, startup: "home", feedback: true, crash: "ask", debug: true, profile: "personal", perms: {}, ua: "Ladybird",
};
/** Accents: light value, dark value, name. Blue stands for the system colour. */
export const ACCENTS: Record<string, [string, string, string, string]> = {
  system: ["#0a66d0", "#3d8bff", "Система", "System"], blue: ["#0a66d0", "#3d8bff", "Синий", "Blue"], purple: ["#8a3ab9", "#b679e0", "Фиолетовый", "Purple"], pink: ["#c8307e", "#f06cae", "Розовый", "Pink"], red: ["#c62f2f", "#f0716b", "Красный", "Red"],
  orange: ["#b85c00", "#f29a3d", "Оранжевый", "Orange"], green: ["#2b7d34", "#55b85f", "Зелёный", "Green"], lavender: ["#7563d4", "#a697f2", "Лавандовый", "Lavender"], graphite: ["#5f6066", "#a3a4ab", "Графит", "Graphite"],
};
/** The search engines its welcome page offers, in alphabetical order. */
export const ENGINES = ["Bing", "Brave", "DuckDuckGo", "Ecosia", "Google", "Kagi", "Mojeek", "Startpage", "Yahoo", "Yandex"];
export interface LbFile { name: string; url: string; kb: number; at: number; text: string }
export interface LbCrash { id: number; title: string; url: string; at: number }
export interface LbIssue { url: string; kind: string; text: string; at: number }

export class LbStore {
  cfg = $state<LbCfg>({ ...LB_DEFAULTS });
  files = $state<LbFile[]>([]);
  crashes = $state<LbCrash[]>([]);
  issues = $state<LbIssue[]>([]);
  private sim: Sim;
  constructor(sim: Sim) {
    this.sim = sim;
    this.cfg = { ...LB_DEFAULTS, ...sim.getState<Partial<LbCfg>>("cfg", {}) };
    this.files = sim.getState("files", []);
    this.crashes = sim.getState("crashes", []);
    this.issues = sim.getState("issues", []);
  }
  save() {
    this.sim.setState("cfg", $state.snapshot(this.cfg));
    this.sim.setState("files", $state.snapshot(this.files));
    this.sim.setState("crashes", $state.snapshot(this.crashes));
    this.sim.setState("issues", $state.snapshot(this.issues));
  }
}
