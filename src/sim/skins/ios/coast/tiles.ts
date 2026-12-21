// Opera Coast kept each site as a square tile made from the site's own home screen icon. The .ice
// sites have no icons, so each gets a plain one here: its colour and a word in its own lettering.
// Encyclopedia articles about a browser use that browser's monogram.
import { byId } from "$lib/catalog";
import { hash, hostOf } from "$sim/skins/webkit/wk.svelte";

export interface Tile { url: string; ru: string; en: string }
export interface Art { bg: string; fg: string; text: string; font: string; size: number; browser?: string }

const ART: Record<string, [string, string, string, string, string, number]> = {
  // host: background, ink, Russian word, English word, font, size
  "home.ice": ["linear-gradient(160deg, #3aa0d8, #1d5f8f)", "#fff", "Льдина", "Floe", "600 italic {s}px Georgia, serif", 22],
  "wiki.ice": ["#f6f6f2", "#111", "Wiki", "Wiki", "400 {s}px 'Times New Roman', serif", 26],
  "news.ice": ["#151515", "#f4f1e8", "Ведом.", "Gazette", "700 italic {s}px Georgia, serif", 18],
  "tv.ice": ["#c4302b", "#fff", "ТВ", "TV", "800 {s}px 'Helvetica Neue', Arial, sans-serif", 30],
  "search.ice": ["#e8f1f8", "#1d6f9f", "Ледоруб", "Icepick", "700 italic {s}px Georgia, serif", 16],
  "penguin.ice": ["#000080", "#ffff66", "Пингвин", "Penguin", "700 {s}px 'Comic Sans MS', 'Comic Neue', cursive", 15],
  "test.ice": ["linear-gradient(160deg, #ff8a5c, #ff5a1f)", "#fff", "Тест", "Test", "800 {s}px 'Helvetica Neue', Arial, sans-serif", 22],
  "w3.ice": ["#fff", "#000", "W3", "W3", "700 {s}px 'Times New Roman', serif", 30],
};

export function artOf(url: string, ru: boolean): Art {
  const h = hostOf(url);
  const path = url.slice(h.length).replace(/^\//, "");
  if (h === "wiki.ice" && path === "tree") return { bg: "linear-gradient(160deg, #3f8f4a, #1f5a2a)", fg: "#fff", text: ru ? "Древо" : "Tree", font: "700 20px Georgia, serif", size: 20 };
  if (h === "wiki.ice" && path && byId[path]) return { bg: "#fff", fg: "#000", text: "", font: "", size: 0, browser: path };
  const a = ART[h];
  if (a) return { bg: a[0], fg: a[1], text: ru ? a[2] : a[3], font: a[4].replace("{s}", String(a[5])), size: a[5] };
  const n = hash(h);
  return { bg: `hsl(${n % 360} 45% 42%)`, fg: "#fff", text: (h[0] || "?").toUpperCase(), font: "700 30px 'Helvetica Neue', Arial, sans-serif", size: 30 };
}

/** The first home screen pages of a fresh Coast. */
export const HOME: Tile[] = [
  { url: "home.ice/", ru: "Льдина", en: "The Floe" },
  { url: "wiki.ice/", ru: "Энциклопедия", en: "Encyclopedia" },
  { url: "news.ice/", ru: "Ледовые ведомости", en: "The Ice Gazette" },
  { url: "tv.ice/", ru: "Льдина ТВ", en: "Floe TV" },
  { url: "search.ice/", ru: "Ледоруб", en: "Icepick" },
  { url: "penguin.ice/", ru: "Страничка Пингвина", en: "Penguin's Home Page" },
  { url: "wiki.ice/tree", ru: "Древо браузеров", en: "Family tree" },
  { url: "test.ice/", ru: "Тест рендеринга", en: "Rendering test" },
  { url: "w3.ice/", ru: "World Wide Web", en: "World Wide Web" },
  { url: "wiki.ice/coast", ru: "Opera Coast", en: "Opera Coast" },
  { url: "wiki.ice/operamini", ru: "Opera Mini", en: "Opera Mini" },
  { url: "wiki.ice/safari-ios", ru: "Safari", en: "Safari" },
];

/** "Stuff we like": what Coast suggested before you typed. */
export const LIKE: Tile[] = [
  { url: "tv.ice/watch?v=aurora", ru: "Северное сияние над льдиной", en: "Northern lights over the floe" },
  { url: "penguin.ice/", ru: "Страничка Пингвина", en: "Penguin's Home Page" },
  { url: "wiki.ice/tree", ru: "Древо браузеров", en: "Family tree" },
  { url: "news.ice/", ru: "Ледовые ведомости", en: "The Ice Gazette" },
  { url: "w3.ice/", ru: "Первый сайт в истории", en: "The first website" },
  { url: "wiki.ice/skyfire", ru: "Skyfire", en: "Skyfire" },
];

/** Wallpapers: a night city in black and white (the one Coast shipped with was a photo of one), and three more. */
export const WALLS: [string, string, string][] = [
  ["Город", "City", "linear-gradient(180deg, rgba(0,0,0,.15), rgba(0,0,0,.55)), repeating-linear-gradient(90deg, #2b2b2b 0 14px, #3a3a3a 14px 16px, #1d1d1d 16px 30px, #444 30px 31px), linear-gradient(170deg, #9a9a9a, #303030 55%, #0c0c0c)"],
  ["Лёд", "Ice", "linear-gradient(180deg, rgba(0,0,0,.1), rgba(0,0,0,.45)), radial-gradient(90% 60% at 30% 20%, #cfeefa, #5ba7cf 45%, #12405e)"],
  ["Ночь", "Night", "radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1px 1px at 40% 60%, #fff, transparent), linear-gradient(180deg, #050914, #1a2546 60%, #3b2d4f)"],
  ["Песок", "Dunes", "linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.45)), linear-gradient(160deg, #f2c98a, #c98a4b 50%, #5b3a22)"],
];
