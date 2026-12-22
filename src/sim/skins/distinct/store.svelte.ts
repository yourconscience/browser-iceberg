// Reactive state helpers for the distinct skins.
import { untrack } from "svelte";
import type { Sim } from "$lib/sim.svelte";
import { finishLoad } from "./kit";
import { loadsItself } from "$lib/live";

/** A value kept per browser with sim.setState; assign .v to change and save it. */
export class Persist<T> {
  #v: T = $state() as T;
  private sim: Sim;
  private key: string;
  constructor(sim: Sim, key: string, def: T) {
    this.sim = sim;
    this.key = key;
    const got = sim.getState<T>(key, def);
    this.#v = (def && typeof def === "object" && !Array.isArray(def) && got && typeof got === "object" ? { ...def, ...got } : got) as T;
  }
  get v() { return this.#v; }
  set v(x: T) { this.#v = x; this.sim.setState(this.key, $state.snapshot(x)); }
  /** Merge a patch into an object value. */
  patch(p: Partial<T>) { this.v = { ...this.#v, ...p } as T; }
}

/**
 * The Windows 11 window. The desktop owns its frame: the caption buttons send it "simwindow" events
 * (minimize, maximize, restore), so the taskbar and the skin never disagree about the window.
 */
export class WinState {
  max = $state(true);
  /** Any element of the skin; DxCaption sets it. */
  el: HTMLElement | null = null;
  private send(what: string) { this.el?.dispatchEvent(new CustomEvent("simwindow", { detail: what, bubbles: true })); }
  minimize() { this.send("minimize"); }
  toggleMax() { this.max = !this.max; this.send("maximize"); }
}

/**
 * A private window (Edge InPrivate, Brave private and Tor, Opera, Vivaldi, Whale secret mode).
 * The simulation has one window, so the private one takes its place: the normal tabs, history and
 * closed tabs are put aside and come back when the private window closes; nothing it visits stays.
 */
export class Incognito {
  on = $state(false);
  tor = $state(false);
  private sim: Sim;
  private saved: { tabs: Sim["tabs"]; ti: number; visits: Sim["visits"]; closed: Sim["closed"] } | null = null;
  constructor(sim: Sim) { this.sim = sim; }
  enter(tor = false) {
    const s = this.sim;
    if (this.on && this.tor === tor) { s.newTab(); return; }
    if (!this.on) this.saved = { tabs: s.tabs, ti: s.ti, visits: [...s.visits], closed: [...s.closed] };
    s.find = null;
    s.tabs = [];
    s.closed = [];
    s.boot("newtab");
    this.on = true;
    this.tor = tor;
  }
  exit() {
    const s = this.sim, v = this.saved;
    if (!this.on || !v) return;
    s.find = null;
    s.tabs = v.tabs;
    s.ti = Math.min(v.ti, v.tabs.length - 1);
    s.visits = v.visits;
    s.closed = v.closed;
    this.saved = null;
    this.on = false;
    this.tor = false;
  }
}

/** Call once in a skin: finishes loads that lost the engine's only timer, and forgets a hovered link on navigation. */
export function tidyTabs(sim: Sim) {
  $effect(() => { const stuck = sim.tabs.filter((t, i) => t.busy && i !== sim.ti && !loadsItself(t)).map((t) => t.id); untrack(() => stuck.forEach((id) => finishLoad(sim, id))); });
  $effect(() => { sim.page; untrack(() => (sim.status = "")); });
}
