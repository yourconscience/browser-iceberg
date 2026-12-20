// Addresses of Konqueror: it opens files, manual pages, the trash and disks, not only the web.
// The simulation engine keeps such places as "about:" pages (it knows only the .ice web), so this
// file translates between what the location bar shows and what the history stores.
import type { Sim } from "$lib/sim.svelte";
import { KdeFs, HOME } from "./fs.svelte";

const KIO = /^(man|trash|media|system|settings|fish|bookmarks):/i;

/** Web Shortcuts of Konqueror: prefix, name, what it opens. */
export const SHORTCUTS: [string, [string, string], (q: string) => string][] = [
  ["gg", ["Ледоруб", "Icepick"], (q) => "search.ice/?q=" + encodeURIComponent(q)],
  ["wp", ["Энциклопедия браузеров", "Browser encyclopedia"], (q) => "wiki.ice/" + q.trim().toLowerCase().replace(/\s+/g, "")],
];

export function toInternal(input: string, fs: KdeFs): string {
  const s = input.trim();
  if (/^(~|\/)/.test(s) || /^file:/i.test(s)) return "about:file:" + fs.norm(s);
  if (/^#\w+$/.test(s)) return "about:man:" + s.slice(1);
  if (KIO.test(s)) return "about:" + s;
  const m = s.match(/^(\w\w):\s*(\S.*)$/);
  const w = m && SHORTCUTS.find((x) => x[0] === m[1].toLowerCase());
  return w ? w[2](m![2]) : s;
}
export function toShown(url: string, fs: KdeFs): string {
  if (url.startsWith("about:file:")) return "file:" + fs.real(url.slice(11));
  if (url.startsWith("about:") && KIO.test(url.slice(6))) return url.slice(6);
  if (!url || url.startsWith("about:") || url === "newtab") return url;
  return url.startsWith("view-source:") ? url : "http://" + url;
}
/** The folder or file behind an address, or null for the web. */
export const pathOf = (url: string) => (url.startsWith("about:file:") ? url.slice(11) : null);

export function placeTitle(url: string, fs: KdeFs, sim: Sim): string | null {
  const p = pathOf(url);
  if (p !== null) { const r = fs.real(p); return r === "/" ? "/" : r === HOME ? sim.t("Личная папка", "Home Folder") : r.split("/").pop()!; }
  if (url === "about:konqueror") return "Konqueror";
  if (url.startsWith("about:konqueror/")) return sim.t("Советы Konqueror", "Konqueror Tips");
  if (url.startsWith("about:man:")) return url.length > 10 ? url.slice(6) : sim.t("Справочные страницы", "UNIX Manual Index");
  if (url.startsWith("about:trash:")) return sim.t("Корзина", "Trash");
  if (url.startsWith("about:media:") || url.startsWith("about:system:")) return sim.t("Диски", "Storage Media");
  if (url.startsWith("about:settings:")) return sim.t("Настройки", "Settings");
  if (url.startsWith("about:bookmarks:")) return sim.t("Закладки", "Bookmarks");
  if (url.startsWith("about:fish:")) return url.slice(6);
  return null;
}
