// What the parts of Flock share with the window: open pages, sidebars, notices, sharing, blogging,
// the media bar, feed items, and the drag format for links, text and pictures dropped on the
// People sidebar, the Web Clipboard or the blog editor.
import type { Sim } from "$lib/sim.svelte";
import { normalize } from "$lib/sim.svelte";
import type { Clip, Social } from "./social.svelte";

export type Side = "people" | "feeds" | "clip" | "accounts" | "favs" | "history";
export type ClipIn = Omit<Clip, "id" | "at">;
export interface Fk {
  sim: Sim;
  so: Social;
  open(url: string, tab?: boolean): void;
  side(id: Side | null): void;
  /** Open a sidebar, or close it when it is the one already open. */
  toggle(id: Side): void;
  toast(msg: string): void;
  share(friend: string, c: ClipIn): void;
  blog(c?: ClipIn): void;
  /** Show a stream in the media bar, or hide the bar when it already shows that stream. */
  media(stream: string): void;
  feed(url: string): { t: string; u: string }[];
  subscribe(url: string): void;
}

export const DT = "text/x-flock";
export function dragged(e: DragEvent): ClipIn | null {
  const dt = e.dataTransfer;
  if (!dt) return null;
  const raw = dt.getData(DT);
  if (raw) try { return JSON.parse(raw) as ClipIn; } catch { /* fall through */ }
  const t = (dt.getData("text/plain") || "").trim();
  if (!t) return null;
  if (/^[\w-]+\.ice(\/|$)/.test(t)) return { kind: "link", title: t, url: normalize(t) ?? t };
  return { kind: "text", title: t.slice(0, 60), url: "", text: t };
}
export const carries = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].some((x) => x === DT || x === "text/plain" || x === "text/uri-list");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** A clip as a piece of a blog post: a link, a quote with its source, or a picture. */
export function clipHtml(c: ClipIn) {
  const link = c.url ? `<a href="${esc(c.url)}">${esc(c.title || c.url)}</a>` : "";
  if (c.kind === "image" && c.img) return `<p><img src="${esc(c.img)}" alt="${esc(c.title)}" width="240"></p>${link ? `<p>${link}</p>` : ""}`;
  if (c.kind === "text") return `<blockquote>${esc(c.text ?? c.title)}</blockquote>${link ? `<p>${link}</p>` : ""}`;
  return `<p>${link}</p>`;
}
