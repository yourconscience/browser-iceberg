// Small helpers the AI skins share: jumping to a citation, chat messages, toasts.
import type { Sim } from "$lib/sim.svelte";
import type { Answer, Cite } from "./brain";
import type { Run } from "./agent.svelte";

export interface Msg {
  id: number;
  who: "me" | "ai";
  text?: string;
  a?: Answer;
  run?: Run;
  /** Tabs or skill the message was sent with. */
  ctx?: string[];
  skill?: string;
  /** Still working: what is being done. */
  wait?: string;
  /** A goal the assistant offers to carry out itself; the skin draws the buttons. */
  offer?: string;
}
let mid = 1;
export const msg = (m: Omit<Msg, "id">): Msg => ({ id: mid++, ...m });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function settled(sim: Sim) {
  for (let k = 0; k < 200 && sim.tab?.busy; k++) await wait(50);
  await wait(90);
}

/** Highlight a quote on the current page with find-in-page, shortening it until it is found. */
export async function findQuote(sim: Sim, quote: string) {
  const tries = [quote, quote.split(" ").slice(0, 5).join(" "), quote.split(" ").slice(0, 3).join(" ")].filter((q, i, a) => q && a.indexOf(q) === i);
  for (const q of tries) {
    sim.findIn(q);
    await wait(80);
    if (sim.find?.count) return true;
  }
  sim.find = null;
  return false;
}

/** Go to where a citation came from: its tab (or open its page), then highlight the quote. */
export async function showCite(sim: Sim, c: Cite, open?: (url: string) => void) {
  if (c.tab != null) {
    const i = sim.tabs.findIndex((t) => t.id === c.tab);
    if (i >= 0) { if (i !== sim.ti) sim.switchTab(i); }
    else (open ?? ((u: string) => sim.go(u)))(c.url);
  } else if (c.url !== sim.url) (open ?? ((u: string) => sim.go(u)))(c.url);
  await settled(sim);
  if (c.quote) await findQuote(sim, c.quote);
}

export function copyText(text: string) {
  navigator.clipboard?.writeText(text).catch(() => {});
}

/** A download of real local data (Atlas export, Arc "save page"). */
export function download(name: string, text: string, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** An answer as plain text with its sources, for copying and exporting. */
export function plain(a: Answer): string {
  const seg = (ss: { t: string; c?: number[] }[]) => ss.map((s) => s.t + (s.c?.length ? " [" + s.c.join(", ") + "]" : "")).join("");
  const out = a.blocks.map((b) => {
    if (b.k === "p") return seg(b.segs);
    if (b.k === "h") return "## " + b.t;
    if (b.k === "ul" || b.k === "ol") return b.items.map((it, i) => "  ".repeat(Math.max(0, (it.lvl ?? 1) - 1)) + (b.k === "ol" && !it.lvl ? `${i + 1}. ` : "- ") + seg(it.segs)).join("\n");
    if (b.k === "table") return [`| ${b.head.join(" | ")} |`, `|${b.head.map(() => "---").join("|")}|`, ...b.rows.map((r) => `| ${r.map((c) => c.t).join(" | ")} |`)].join("\n");
    if (b.k === "links") return b.items.map((l) => `- ${l.t}: ${l.href}`).join("\n");
    return "";
  });
  const src = a.cites.map((c) => `[${c.n}] ${c.title}: http://${c.url}`);
  return [...out, ...(src.length ? [src.join("\n")] : []), a.how].join("\n\n");
}

/** The .pr element of the active page inside a container. */
export const pageEl = (box: HTMLElement | undefined | null) => (box?.querySelector(".vp .pr") as HTMLElement | null) ?? null;

export function ago(ms: number, lang: "ru" | "en") {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return lang === "ru" ? `${s} с` : `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return lang === "ru" ? `${m} мин` : `${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return lang === "ru" ? `${h} ч` : `${h} h`;
  return lang === "ru" ? `${Math.round(h / 24)} дн` : `${Math.round(h / 24)} d`;
}
