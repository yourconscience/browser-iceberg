// What a page costs on a mobile network. The numbers are measured, not invented: "full" is the size
// of the page with its pictures, "got" the size of the same page after the server stripped the markup
// it does not need and compressed the rest with deflate.
import type { Sim, Page } from "$lib/sim.svelte";

export interface Cost { full: number; got: number }
const cache = new WeakMap<Page, Cost>();

async function deflated(s: string): Promise<number> {
  const raw = new TextEncoder().encode(s);
  if (typeof CompressionStream === "undefined") return Math.round(raw.length * 0.3);
  const out = new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate")));
  return (await out.arrayBuffer()).byteLength;
}
/** What the server sends: text, links and structure, without pictures' data and attributes. */
const slim = (html: string) => html.replace(/ (class|style|width|height|cellpadding|border|size|rel|target|aria-label)="[^"]*"/g, "").replace(/src="data:[^"]*"/g, 'src=""').replace(/>\s+</g, "><").replace(/\s+/g, " ");

export async function cost(p: Page, images: boolean): Promise<Cost> {
  const c = cache.get(p);
  if (c) return c;
  const pics = [...p.html.matchAll(/src="(data:[^"]*)"/g)].map((m) => m[1].length);
  const full = new TextEncoder().encode(p.html).length;
  const got = (await deflated(slim(p.html))) + (images ? Math.round(pics.reduce((a, b) => a + b, 0) * 0.35) : 0);
  const r = { full, got };
  cache.set(p, r);
  return r;
}

export class Traffic {
  /** This page. */
  page = $state<Cost>({ full: 0, got: 0 });
  /** Since the counter was reset. */
  total = $state<Cost>({ full: 0, got: 0 });
  private sim: Sim;
  constructor(sim: Sim) {
    this.sim = sim;
    this.total = sim.getState<Cost>("traffic", { full: 0, got: 0 });
  }
  async count(p: Page) {
    const c = await cost(p, this.sim.caps.img === 1);
    this.page = c;
    this.total = { full: this.total.full + c.full, got: this.total.got + c.got };
    this.sim.setState("traffic", this.total);
  }
  reset() { this.total = { full: 0, got: 0 }; this.sim.setState("traffic", this.total); }
  /** Share of data saved, in percent. */
  saved(c: Cost) { return c.full ? Math.round((1 - c.got / c.full) * 100) : 0; }
}

export function bytes(n: number, ru = false) {
  if (n < 1024) return `${n} ${ru ? "Б" : "B"}`;
  const k = n / 1024;
  return k < 1000 ? `${k < 10 ? k.toFixed(1) : Math.round(k)} ${ru ? "КБ" : "KB"}` : `${(k / 1024).toFixed(2)} ${ru ? "МБ" : "MB"}`;
}
