// Workspaces shared by Zen and Floorp: named sets of tabs. The active tab decides the current
// space; switching to a space brings back the tab it had, or opens a new one there.
import { untrack } from "svelte";
import type { Gk } from "./gecko.svelte";
import type { Tab } from "$lib/sim.svelte";

export interface Space { id: string; name: string; icon: string; [k: string]: any }
/** Tabs of this "space" are shown in every space (Zen's Essentials). */
export const EVERYWHERE = "*";

export class Spaces {
  readonly gk: Gk;
  /** Tab id -> space id. */
  own = $state<Record<number, string>>({});
  private last: Record<string, number> = {};

  constructor(gk: Gk, seed: Space[]) {
    this.gk = gk;
    if (!gk.x.spaces?.length) gk.x.spaces = seed;
    if (!gk.x.spaces.some((s: Space) => s.id === gk.x.space)) gk.x.space = gk.x.spaces[0].id;
    gk.x.renameSpace = (k: number, name: string) => { if (name.trim()) { this.list[k].name = name.trim(); gk.saveX(); } };
    gk.beforeClose = (t) => this.leave(t);
    $effect(() => {
      for (const t of gk.sim.tabs) if (!this.own[t.id]) untrack(() => (this.own[t.id] = gk.x.space));
    });
    $effect(() => {
      const t = gk.sim.tab, sp = t && this.own[t.id];
      if (!sp || sp === EVERYWHERE) return;
      untrack(() => { this.last[sp] = t.id; if (gk.x.space !== sp && this.list.some((s) => s.id === sp)) gk.setX("space", sp); });
    });
  }
  get list(): Space[] { return this.gk.x.spaces; }
  get cur(): Space { return this.list.find((s) => s.id === this.gk.x.space) ?? this.list[0]; }
  /** Is this tab part of the current space? */
  show = (id: number) => (this.own[id] ?? this.cur.id) === this.cur.id;
  tabsOf(id: string): Tab[] { return this.gk.sim.tabs.filter((t) => this.own[t.id] === id); }
  focus(t: Tab) { this.gk.sim.switchTab(this.gk.sim.tabs.findIndex((x) => x.id === t.id)); }
  /** Open a tab that belongs to a space. */
  open(url: string, sp = this.cur.id) {
    this.gk.sim.newTab(url);
    const t = this.gk.sim.tab;
    this.own[t.id] = sp;
    return t;
  }
  go(id: string) {
    if (id === this.cur.id) return;
    const mine = this.tabsOf(id);
    const t = mine.find((x) => x.id === this.last[id]) ?? mine[0];
    this.gk.setX("space", id);
    if (t) this.focus(t); else this.open(this.gk.newTabUrl, id);
  }
  step(d: 1 | -1) { const i = this.list.findIndex((s) => s.id === this.cur.id); this.go(this.list[(i + d + this.list.length) % this.list.length].id); }
  add(s: Omit<Space, "id">) {
    const sp = { ...s, id: "s" + Date.now().toString(36) } as Space;
    this.gk.setX("spaces", [...this.list, sp]);
    this.go(sp.id);
    return sp;
  }
  remove(id: string) {
    if (this.list.length < 2) return;
    const to = this.list.find((s) => s.id !== id)!;
    if (this.cur.id === id) this.go(to.id);
    for (const t of this.tabsOf(id)) { const i = this.gk.sim.tabs.indexOf(t); if (i >= 0 && this.gk.sim.tabs.length > 1) this.gk.closeTab(i); }
    this.gk.setX("spaces", this.list.filter((s) => s.id !== id));
  }
  moveTab(t: Tab, id: string) {
    if (this.gk.sim.tab === t) this.leave(t);
    this.own[t.id] = id;
  }
  /** Before the active tab goes away: pick its neighbour in the same space, or open a new tab there. */
  private leave(t: Tab) {
    const sp = this.own[t.id] === EVERYWHERE ? this.cur.id : this.own[t.id] ?? this.cur.id;
    const mine = this.tabsOf(sp).filter((x) => x !== t);
    const url = t.h[t.i] ?? "";
    if (mine.length) { const k = this.gk.sim.tabs.indexOf(t); this.focus(mine.find((x) => this.gk.sim.tabs.indexOf(x) > k) ?? mine[mine.length - 1]); }
    else if (this.gk.sim.tabs.length > 1 || url !== this.gk.newTabUrl) this.open(this.gk.newTabUrl, sp);
  }
}
