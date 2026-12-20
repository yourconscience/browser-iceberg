// A small navigator outside the tab strip: Arc's Peek and Little Arc load pages of the .ice web
// with their own short history, then hand the address to a real tab when asked.
import type { Sim, Page } from "$lib/sim.svelte";
import { normalize } from "$lib/sim.svelte";
import { load } from "$lib/web/web.js";

/** Load a page of the .ice web the way the sim would, without touching any tab. */
export function loadPage(sim: Sim, url: string): Page {
  const ctx = { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim };
  return load(url, ctx) as Page;
}

export class MiniNav {
  h = $state<string[]>([]);
  i = $state(-1);
  page = $state<Page | null>(null);
  busy = $state(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private sim: Sim) {}
  get url() { return this.h[this.i] ?? ""; }
  get canBack() { return this.i > 0; }
  go(input: string) {
    const u = normalize(input);
    if (!u) return;
    this.h = [...this.h.slice(0, this.i + 1), u];
    this.i = this.h.length - 1;
    this.fetch();
  }
  back() { if (this.i > 0) { this.i--; this.fetch(); } }
  reset() { clearTimeout(this.timer); this.h = []; this.i = -1; this.page = null; this.busy = false; }
  private fetch() {
    clearTimeout(this.timer);
    this.busy = true;
    const u = this.url;
    this.timer = setTimeout(() => { this.page = loadPage(this.sim, u); this.busy = false; }, 120 + Math.random() * 140);
  }
}
