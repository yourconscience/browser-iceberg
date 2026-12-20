// Copies of pages for thumbnails and saved pages, without loading them in a tab.
import { load } from "$lib/web/web.js";
import type { Page, Sim } from "$lib/sim.svelte";

const cache = new Map<string, Page>();
/** The page at this address as the browser would render it. The 1997 page's visitor counter does not move. */
export function peek(sim: Sim, url: string): Page {
  const key = sim.b.id + sim.lang + sim.caps.img + url;
  const hit = cache.get(key);
  if (hit) return hit;
  let n: string | null = null;
  try { n = localStorage.getItem("ice.counter"); } catch { /* private mode */ }
  const p = load(url, { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as Page;
  try { if (n !== null) localStorage.setItem("ice.counter", n); else localStorage.removeItem("ice.counter"); } catch { /* private mode */ }
  cache.set(key, p);
  return p;
}
export const pageClass = (sim: Sim, ua: string) => ["pr", "ua-" + ua, ...Object.keys(sim.caps).filter((k) => sim.caps[k]).map((k) => "f-" + k)].join(" ");

/** Name of a site for lists: home.ice. */
export const host = (url: string) => url.replace(/\/$/, "");
export const ago = (sim: Sim, at: number) => {
  const m = Math.round((Date.now() - at) / 60000);
  return m < 1 ? sim.t("только что", "just now") : m < 60 ? sim.t(`${m} мин назад`, `${m} min ago`) : sim.t(`${Math.round(m / 60)} ч назад`, `${Math.round(m / 60)} h ago`);
};
