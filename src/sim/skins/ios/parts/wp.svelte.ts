// What a Windows Phone 8 and Internet Explorer on it share: the Start screen and its pinned pages,
// the theme and accent colour, the keyboard. Found by both through wpOf(sim).
import type { Sim } from "$lib/sim.svelte";

export interface Pin { url: string; title: string }
/** The accent colours of Windows Phone 8: name in Russian, in English, value. */
export const ACCENTS: [string, string, string][] = [
  ["лайм", "lime", "#a4c400"], ["зелёный", "green", "#60a917"], ["изумруд", "emerald", "#008a00"], ["бирюза", "teal", "#00aba9"], ["голубой", "cyan", "#1ba1e2"],
  ["кобальт", "cobalt", "#0050ef"], ["индиго", "indigo", "#6a00ff"], ["фиалка", "violet", "#aa00ff"], ["розовый", "pink", "#f472d0"], ["маджента", "magenta", "#d80073"],
  ["малина", "crimson", "#a20025"], ["красный", "red", "#e51400"], ["оранжевый", "orange", "#fa6800"], ["янтарь", "amber", "#f0a30a"], ["жёлтый", "yellow", "#e3c800"],
  ["коричневый", "brown", "#825a2c"], ["олива", "olive", "#6d8764"], ["сталь", "steel", "#647687"], ["лиловый", "mauve", "#76608a"], ["беж", "taupe", "#87794e"],
];
const read = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export class WinPhone {
  /** The Start screen is showing. */
  start = $state(false);
  pins = $state<Pin[]>(read("wp.pins", []));
  accent = $state<string>(read("wp.accent", "#1ba1e2"));
  /** null follows the theme of the site, as if it were the phone's own. */
  theme = $state<"dark" | "light" | null>(read("wp.theme", null));
  kb = $state(0);
  constructor(private sim: Sim) {}
  get dark() { return this.theme ? this.theme === "dark" : this.sim.dark; }
  pin(url: string, title: string) { this.pins = [...this.pins.filter((p) => p.url !== url), { url, title }]; write("wp.pins", this.pins); }
  unpin(url: string) { this.pins = this.pins.filter((p) => p.url !== url); write("wp.pins", this.pins); }
  setAccent(c: string) { this.accent = c; write("wp.accent", c); }
  setTheme(t: "dark" | "light") { this.theme = t; write("wp.theme", t); }
  open(url: string) { this.start = false; if (this.sim.url === "about:blank") this.sim.go(url); else if (this.sim.tabs.length < 6) this.sim.newTab(url); else this.sim.go(url); }
}
const all = new WeakMap<Sim, WinPhone>();
export function wpOf(sim: Sim): WinPhone {
  let p = all.get(sim);
  if (!p) all.set(sim, (p = new WinPhone(sim)));
  return p;
}
