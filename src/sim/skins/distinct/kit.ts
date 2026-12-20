// Shared logic of the distinct Chromium skins: favicons of the .ice web, internal pages
// (edge://settings and friends ride on about: URLs so they live in tab history), the honest page
// assistant (Copilot, Aria, Leo), the .ice news feed, bilingual translation, latency, shortcuts.
import type { Sim } from "$lib/sim.svelte";
import { display, normalize } from "$lib/sim.svelte";
import { BROWSERS, EVENTS, nameOf, type Browser } from "$lib/catalog";
import { load } from "$lib/web/web.js";
import { prefs } from "$lib/prefs.svelte";
import { savePage, printPage, copySelection } from "$sim/parts/menus";
import "./distinct.css";

// ---------- sites ----------
const SITES: Record<string, [string, string, string]> = {
  "home.ice": ["#1d6f9f", "Л", "F"],
  "wiki.ice": ["#4b5563", "Э", "W"],
  "news.ice": ["#8a4b14", "В", "G"],
  "test.ice": ["#ff5a1f", "Т", "T"],
  "penguin.ice": ["#1b1b8f", "П", "P"],
  "search.ice": ["#0e7c86", "Л", "I"],
  "w3.ice": ["#222", "W", "W"],
};
export const hostOf = (url: string) => (!url || url === "newtab" || url.startsWith("about:") || url.startsWith("view-source:") ? "" : url.split("/")[0]);
export function fav(url: string, lang: string): { letter: string; color: string } | null {
  const s = SITES[hostOf(url)];
  return s ? { color: s[0], letter: lang === "ru" ? s[1] : s[2] } : null;
}
/** The accent colour of a site, for "accent from page" themes. */
export const siteColor = (url: string) => SITES[hostOf(url)]?.[0] ?? null;

export const PAGES: [string, string, string][] = [
  ["home.ice/", "Льдина", "The Floe"], ["wiki.ice/", "Энциклопедия", "Encyclopedia"], ["news.ice/", "Ледовые ведомости", "The Ice Gazette"],
  ["test.ice/", "Тест рендеринга", "Rendering test"], ["wiki.ice/tree", "Древо браузеров", "Family tree"], ["penguin.ice/", "Страничка Пингвина", "Penguin's Home Page"],
  ["search.ice/", "Ледоруб: поиск", "Icepick search"], ["w3.ice/", "Проект W3", "The W3 project"],
];

// ---------- internal pages ----------
/** about:settings, about:history... The skin renders them itself; the address bar shows scheme://name. */
export function internalOf(url: string, known: readonly string[]): string | null {
  if (!url.startsWith("about:")) return null;
  const name = url.slice(6);
  const base = name.split(/[/#]/)[0];
  return known.includes(base) ? name : null;
}
/** Turn what the user typed (edge://settings, chrome://history) into an about: URL, or null. */
export function typedInternal(input: string, known: readonly string[]): string | null {
  const m = input.trim().toLowerCase().match(/^(?:[a-z-]+):\/\/([a-z-]+)(\/[a-z-/]*)?$/);
  if (!m || /^https?$/.test(input.split(":")[0])) return null;
  return known.includes(m[1]) ? "about:" + m[1] + (m[2] && m[2] !== "/" ? m[2] : "") : null;
}
export function shownUrl(sim: Sim, scheme: string, known: readonly string[]) {
  const u = sim.url;
  const n = internalOf(u, known);
  if (n) return `${scheme}://${n}`;
  if (u === "newtab") return "";
  if (u.startsWith("view-source:")) return "view-source:" + display(u.slice(12), true);
  return display(u, true);
}
/** Navigate to what was typed, honouring the browser's own scheme. */
export function goTyped(sim: Sim, input: string, known: readonly string[]) {
  const t = input.trim();
  if (!t) return;
  const i = typedInternal(t, known);
  sim.go(i ?? t);
}

// ---------- reading a page ----------
export interface Outline {
  title: string;
  heads: { level: number; text: string }[];
  blocks: { tag: string; text: string }[];
  links: { text: string; href: string }[];
  sentences: string[];
}
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export function readHtml(html: string, title = ""): Outline {
  const doc = new DOMParser().parseFromString(`<div id="r">${html}</div>`, "text/html");
  const root = doc.getElementById("r")!;
  root.querySelectorAll("script, style, form, marquee").forEach((n) => n.remove());
  const heads = [...root.querySelectorAll("h1, h2, h3")].map((h) => ({ level: +h.tagName[1], text: clean(h.textContent || "") })).filter((h) => h.text);
  const blocks = [...root.querySelectorAll("h1, h2, h3, p, li, dt, dd, td, pre")]
    .filter((n) => !n.querySelector("p, li, h1, h2, h3, table, ul, dl"))
    .map((n) => ({ tag: n.tagName.toLowerCase(), text: clean(n.textContent || "") }))
    .filter((b) => b.text.length > 1);
  const seen = new Set<string>();
  const links = [...root.querySelectorAll("a[href]")]
    .map((a) => ({ text: clean(a.textContent || ""), href: a.getAttribute("href") || "" }))
    .filter((l) => l.text && l.href && !seen.has(l.href) && seen.add(l.href));
  const sentences = blocks.filter((b) => b.tag !== "h1" && b.tag !== "h2" && b.tag !== "h3")
    .flatMap((b) => b.text.split(/(?<=[.!?…])\s+(?=[A-ZА-ЯЁ«“"])/))
    .map(clean).filter((s) => s.length > 12);
  return { title: title || heads[0]?.text || "", heads, blocks, links, sentences };
}
export const readPage = (sim: Sim) => readHtml(sim.page?.html ?? "", sim.tab?.title ?? "");

// ---------- the honest assistant ----------
export interface Reply {
  text: string;
  bullets?: string[];
  links?: { text: string; href: string }[];
  quotes?: string[];
  /** A button under the answer that does something in the browser. */
  act?: { label: string; run: () => void };
}
export type AskKind = "summary" | "outline" | "links" | "ask" | "translate";
const STOP = new Set("the a an and or of to in on for is are was were be it this that what who how why when where which with from about does did do can you your page me my i какой какая какие что кто как зачем почему когда где это эта этот на в во и или о об про для из у ли же мне меня страница странице страницы есть был была были".split(" "));

export function assist(sim: Sim, kind: AskKind, q = "", internal: string | null = null): Reply {
  const L = (ru: string, en: string) => sim.t(ru, en);
  const p = sim.page;
  if (internal) return { text: L(`Это служебная страница браузера (${internal}). Откройте сайт, и я прочитаю его.`, `This is one of the browser's own pages (${internal}). Open a site and I will read it.`) };
  if (!p || p.kind === "newtab") {
    return { text: L("Это новая вкладка. Откройте страницу, и я перескажу её, составлю план или найду ответ в тексте.", "This is a new tab. Open a page and I can summarise it, outline it or find answers in its text."),
      links: PAGES.slice(0, 4).map(([u, ru, en]) => ({ text: L(ru, en), href: u })) };
  }
  if (p.kind === "error") return { text: L("Страница не загрузилась, читать нечего. Проверьте адрес.", "The page did not load, so there is nothing to read. Check the address.") };
  const o = readPage(sim);
  const ql = q.toLowerCase();
  if (kind === "ask") {
    if (/(о чём|о чем|кратк|перескаж|summar|about|tl;?dr)/.test(ql)) kind = "summary";
    else if (/(план|оглавлен|структур|outline|contents|sections|headings)/.test(ql)) kind = "outline";
    else if (/(ссылк|links?\b|куда)/.test(ql)) kind = "links";
    else if (/(перев|translat)/.test(ql)) kind = "translate";
  }
  if (kind === "summary") {
    const subs = o.heads.slice(1, 7).map((h) => h.text);
    const lead = o.sentences.slice(0, 3);
    return {
      text: L(`«${o.title}». ${o.blocks.length} абзацев, ${o.heads.length} заголовков, ${o.links.length} ссылок. Главное из текста:`, `“${o.title}”. ${o.blocks.length} blocks of text, ${o.heads.length} headings, ${o.links.length} links. The key lines, quoted:`),
      quotes: lead.length ? lead : undefined,
      bullets: subs.length ? subs.map((s) => L("Раздел: ", "Section: ") + s) : undefined,
    };
  }
  if (kind === "outline") {
    if (!o.heads.length) return { text: L("На странице нет заголовков. Первые строки:", "The page has no headings. Its first lines:"), quotes: o.sentences.slice(0, 3) };
    return { text: L("План страницы по заголовкам:", "The page outline, from its headings:"), bullets: o.heads.map((h) => "\u2003".repeat(h.level - 1) + h.text) };
  }
  if (kind === "links") {
    if (!o.links.length) return { text: L("Ссылок на странице нет.", "There are no links on this page.") };
    return { text: L(`Ссылки на странице (${o.links.length}). Нажмите, чтобы перейти:`, `Links on this page (${o.links.length}). Click one to go there:`), links: o.links.slice(0, 14) };
  }
  if (kind === "translate") {
    const to = (sim.pageLang ?? sim.lang) === "ru" ? "en" : "ru";
    return {
      text: L(`Страница сейчас на ${to === "en" ? "русском" : "английском"}. Могу перевести её целиком.`, `The page is in ${to === "en" ? "Russian" : "English"} now. I can translate all of it.`),
      act: { label: to === "en" ? L("Перевести на английский", "Translate to English") : L("Перевести на русский", "Translate to Russian"), run: () => sim.translate(sim.pageLang ? null : to) },
    };
  }
  const words = ql.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w));
  if (!words.length) return assist(sim, "summary", "", null);
  const stem = (w: string) => w.slice(0, Math.max(4, Math.ceil(w.length * 0.7)));
  const stems = words.map(stem);
  const scored = o.sentences
    .map((s) => { const l = s.toLowerCase(); return { s, n: stems.filter((w) => l.includes(w)).length }; })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
  const linkHits = o.links.filter((l) => stems.some((w) => l.text.toLowerCase().includes(w))).slice(0, 5);
  if (!scored.length && !linkHits.length) {
    return { text: L(`На этой странице нет слов «${words.join(", ")}». Могу поискать по всей сети .ice.`, `This page does not mention “${words.join(", ")}”. I can search the whole .ice network.`),
      act: { label: L("Искать в Ледорубе", "Search Icepick"), run: () => sim.go("search.ice/?q=" + encodeURIComponent(q)) } };
  }
  return {
    text: scored.length ? L("Вот что сказано на странице:", "Here is what the page says:") : L("В тексте этого нет, но есть ссылки:", "The text does not say, but there are links:"),
    quotes: scored.length ? scored.map((x) => x.s) : undefined,
    links: linkHits.length ? linkHits : undefined,
  };
}

// ---------- the .ice news feed ----------
export interface News { y: number; title: string; text: string; href: string; b?: Browser; kind: "event" | "born" | "end" }
export function iceNews(sim: Sim, max = 40): News[] {
  const lang = sim.lang;
  const L = (ru: string, en: string) => (lang === "ru" ? ru : en);
  const items: News[] = [
    ...EVENTS.map(([y, ru, en]) => ({ y, title: L(ru, en), text: L("Хроника", "Chronicle"), href: "news.ice/", kind: "event" as const })),
    ...BROWSERS.map((b) => ({ y: b.born, title: `${nameOf(b, lang)}: ${b[lang].h}`, text: b[lang].s[0] ?? "", href: "wiki.ice/" + b.id, b, kind: "born" as const })),
    ...BROWSERS.filter((b) => b.died).map((b) => ({ y: b.died!, title: L(`Конец пути: ${nameOf(b, lang)}`, `End of the road: ${nameOf(b, lang)}`), text: b[lang].h, href: "wiki.ice/" + b.id, b, kind: "end" as const })),
  ];
  return items.filter((n) => n.y <= sim.year).sort((a, b) => b.y - a.y || a.title.localeCompare(b.title)).slice(0, max);
}

// ---------- translation: the .ice pages exist in both languages ----------
const BLOCK_SEL = "h1, h2, h3, p, li, dt, dd";
function blocksOf(html: string) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return [...doc.querySelectorAll(BLOCK_SEL)].filter((n) => !n.querySelector("p, li, h1, h2, h3, ul, dl")).map((n) => clean(n.textContent || ""));
}
/** Pairs of [shown text, the same block in the other language], read from both versions of the page. */
export function bilingual(sim: Sim): { from: "ru" | "en"; to: "ru" | "en"; pairs: [string, string][] } {
  const from = (sim.pageLang ?? sim.lang) as "ru" | "en";
  const to = from === "ru" ? "en" : "ru";
  const url = sim.url;
  if (!url || url === "newtab" || url.startsWith("about:") || url.startsWith("view-source:") || /^penguin\.ice\/\?/.test(url)) return { from, to, pairs: [] };
  const ctx = (lang: string) => ({ b: sim.b, lang, caps: sim.caps, sim: sim.b.sim });
  try {
    const a = blocksOf((load(url, ctx(from)) as { html: string }).html);
    const b = blocksOf((load(url, ctx(to)) as { html: string }).html);
    const pairs: [string, string][] = [];
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] && b[i]) pairs.push([a[i], b[i]]);
    return { from, to, pairs };
  } catch { return { from, to, pairs: [] }; }
}
const DICT: [string, string][] = [
  ["браузер", "browser"], ["браузеры", "browsers"], ["движок", "engine"], ["страница", "page"], ["вкладка", "tab"], ["вкладки", "tabs"],
  ["закладка", "bookmark"], ["поиск", "search"], ["новости", "news"], ["история", "history"], ["льдина", "floe"], ["айсберг", "iceberg"],
  ["пингвин", "penguin"], ["морж", "walrus"], ["тюлень", "seal"], ["лёд", "ice"], ["лед", "ice"], ["снег", "snow"], ["сеть", "network"],
  ["окно", "window"], ["адрес", "address"], ["ссылка", "link"], ["картинка", "picture"], ["привет", "hello"], ["спасибо", "thank you"],
  ["да", "yes"], ["нет", "no"], ["год", "year"], ["годы", "years"], ["энциклопедия", "encyclopedia"], ["древо", "tree"], ["семья", "family"],
  ["форк", "fork"], ["код", "code"], ["тест", "test"], ["шрифт", "font"], ["цвет", "colour"], ["тёмный", "dark"], ["светлый", "light"],
  ["перевод", "translation"], ["перевести", "translate"], ["почта", "mail"], ["календарь", "calendar"], ["заметка", "note"], ["заметки", "notes"],
  ["загрузки", "downloads"], ["настройки", "settings"], ["игра", "game"], ["игры", "games"], ["музыка", "music"], ["друг", "friend"],
  ["мир", "world"], ["утро", "morning"], ["вечер", "evening"], ["ночь", "night"], ["зима", "winter"], ["море", "sea"], ["рыба", "fish"],
  ["быстрый", "fast"], ["медленный", "slow"], ["старый", "old"], ["новый", "new"], ["первый", "first"], ["последний", "last"],
];
/** Translate free text honestly: a whole block of the open page, else word by word from a small dictionary. */
export function translateText(sim: Sim, text: string): { out: string; how: "page" | "dict" | "none"; to: "ru" | "en" } {
  const t = clean(text);
  const isRu = /[а-яё]/i.test(t);
  const to = isRu ? "en" : "ru";
  if (!t) return { out: "", how: "none", to };
  const bi = bilingual(sim);
  const low = t.toLowerCase();
  for (const [a, b] of bi.pairs) {
    if (a.toLowerCase() === low || (low.length > 18 && a.toLowerCase().includes(low))) return { out: b, how: "page", to };
    if (b.toLowerCase() === low || (low.length > 18 && b.toLowerCase().includes(low))) return { out: a, how: "page", to };
  }
  let hit = 0;
  const out = t.split(/(\s+|[.,!?;:])/).map((w) => {
    const k = w.toLowerCase();
    const p = DICT.find(([ru, en]) => (isRu ? ru : en) === k);
    if (!p) return w;
    hit++;
    const r = isRu ? p[1] : p[0];
    return w[0] && w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? r[0].toUpperCase() + r.slice(1) : r;
  }).join("");
  return { out, how: hit ? "dict" : "none", to };
}

// ---------- latency (network limiter, Tor) ----------
const baseLat = new WeakMap<object, number>();
/** Raise or restore the page latency of this browser; ms = null restores the catalogue value. */
export function setLatency(sim: Sim, ms: number | null) {
  const spec = sim.b.sim as { lat: number };
  if (!baseLat.has(spec)) baseLat.set(spec, spec.lat);
  spec.lat = ms ?? baseLat.get(spec)!;
}
export const baseLatency = (sim: Sim) => baseLat.get(sim.b.sim) ?? sim.b.sim.lat;

// ---------- downloads ----------
export interface Dl { title: string; url: string; file: string; at: number; kb: number }
export function makeDl(sim: Sim): Dl {
  const html = sim.page?.html ?? "";
  return { title: sim.tab?.title || sim.url, url: sim.url, file: (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html", at: Date.now(), kb: Math.max(1, Math.round(html.length / 1024)) };
}
/** Save the page for real (an .html file) and return the entry for the downloads list. */
export function download(sim: Sim): Dl | null {
  if (!sim.page || sim.page.kind === "newtab" || sim.url.startsWith("about:")) return null;
  savePage(sim);
  return makeDl(sim);
}

// ---------- helpers ----------
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const fmtTime = (t: number, lang: string) => new Date(t).toLocaleTimeString(lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" });
export const fmtDay = (t: number, lang: string) => new Date(t).toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
export function tabTitle(sim: Sim, i: number, names: Record<string, [string, string]>) {
  const t = sim.tabs[i];
  if (!t) return "";
  const u = t.h[t.i] ?? "";
  if (u.startsWith("about:")) {
    const n = names[u.slice(6).split(/[/#]/)[0]];
    if (n) return sim.t(n[0], n[1]);
  }
  if (t.busy && !t.title) return sim.t("Загрузка...", "Loading...");
  return t.title || (u === "newtab" ? sim.t("Новая вкладка", "New tab") : display(u, true));
}

// ---------- omnibox suggestions ----------
export interface Sugg { kind: "go" | "search" | "history" | "bookmark" | "page" | "internal"; text: string; sub?: string; url: string }
export function suggest(sim: Sim, q: string, scheme: string, internals: Record<string, [string, string]>): Sugg[] {
  const s = q.trim();
  if (!s) return [];
  const low = s.toLowerCase();
  const out: Sugg[] = [];
  const n = normalize(s);
  const typed = typedInternal(s, Object.keys(internals));
  if (typed) out.push({ kind: "internal", text: `${scheme}://${typed.slice(6)}`, url: typed });
  else if (n && !n.startsWith("search.ice/?q=")) out.push({ kind: "go", text: display(n, true), url: n });
  out.push({ kind: "search", text: s, sub: sim.t("Поиск в Ледорубе", "Icepick search"), url: "search.ice/?q=" + encodeURIComponent(s) });
  const seen = new Set(out.map((o) => o.url));
  const add = (x: Sugg) => { if (!seen.has(x.url) && out.length < 8) { seen.add(x.url); out.push(x); } };
  for (const v of [...sim.visits].reverse()) if (v.title.toLowerCase().includes(low) || v.url.includes(low)) add({ kind: "history", text: v.title, sub: display(v.url, true), url: v.url });
  for (const b of sim.bookmarks) if (b.title.toLowerCase().includes(low) || b.url.includes(low)) add({ kind: "bookmark", text: b.title, sub: display(b.url, true), url: b.url });
  for (const [u, ru, en] of PAGES) if (ru.toLowerCase().includes(low) || en.toLowerCase().includes(low) || u.includes(low)) add({ kind: "page", text: sim.t(ru, en), sub: display(u, true), url: u });
  for (const b of BROWSERS) if (nameOf(b, "ru").toLowerCase().includes(low) || nameOf(b, "en").toLowerCase().includes(low)) add({ kind: "page", text: `${nameOf(b, sim.lang)}: ${sim.t("Энциклопедия", "Encyclopedia")}`, sub: "wiki.ice/" + b.id, url: "wiki.ice/" + b.id });
  for (const [k, [ru, en]] of Object.entries(internals)) if (k.includes(low) || ru.toLowerCase().includes(low) || en.toLowerCase().includes(low)) add({ kind: "internal", text: sim.t(ru, en), sub: `${scheme}://${k}`, url: "about:" + k });
  return out;
}

// ---------- keyboard ----------
export interface KeyHooks {
  find: () => void;
  focusUrl: () => void;
  history?: () => void;
  downloads?: () => void;
  bookmarks?: () => void;
  priv?: (tor: boolean) => void;
  save?: () => void;
  /** Escape: close the skin's own popups first; return true when something closed. */
  escape?: () => boolean;
  /** Skin-specific keys, checked first. */
  extra?: (e: KeyboardEvent, typing: boolean) => boolean;
}
export function chromeKeys(sim: Sim, h: KeyHooks) {
  return (e: KeyboardEvent, typing: boolean): boolean => {
    if (h.extra?.(e, typing)) return true;
    if (e.key === "Escape") return h.escape?.() ?? false;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "F6" || (e.altKey && k === "d") || (mod && k === "l")) { h.focusUrl(); return true; }
    if (e.key === "F5" || (mod && k === "r")) { sim.reload(); return true; }
    if (e.key === "F3") { sim.findStep(e.shiftKey ? -1 : 1); return true; }
    if (e.altKey && e.shiftKey && k === "n" && h.priv) { h.priv(true); return true; }
    if (e.altKey && k === "home") { sim.home(); return true; }
    if (!mod) return false;
    if (k === "t" && e.shiftKey) { sim.reopenClosed(); return true; }
    if (k === "n" && e.shiftKey && h.priv) { h.priv(false); return true; }
    if (k === "t" || k === "n") { sim.newTab(); return true; }
    if (k === "w" || k === "F4") { sim.closeTab(); return true; }
    if (k === "f" || k === "g") { if (k === "g" && sim.find) sim.findStep(e.shiftKey ? -1 : 1); else h.find(); return true; }
    if (k === "d") { sim.toggleBookmark(); return true; }
    if (k === "h" && h.history) { h.history(); return true; }
    if (k === "j" && h.downloads) { h.downloads(); return true; }
    if (k === "o" && e.shiftKey && h.bookmarks) { h.bookmarks(); return true; }
    if (e.key === "Tab" || k === "PageDown" || k === "PageUp") {
      const d = e.shiftKey || k === "PageUp" ? -1 : 1;
      sim.switchTab((sim.ti + d + sim.tabs.length) % sim.tabs.length);
      return true;
    }
    if (/^[1-8]$/.test(k)) { sim.switchTab(Math.min(+k - 1, sim.tabs.length - 1)); return true; }
    if (k === "9") { sim.switchTab(sim.tabs.length - 1); return true; }
    if (k === "=" || k === "+") { sim.zoomIn(); return true; }
    if (k === "-") { sim.zoomOut(); return true; }
    if (k === "0") { sim.setZoom(1); return true; }
    if (k === "p") { printPage(sim); return true; }
    if (k === "s") { (h.save ?? (() => savePage(sim)))(); return true; }
    if (k === "u") { if (sim.url && !sim.url.startsWith("about:") && sim.url !== "newtab") sim.newTab("view-source:" + sim.url); return true; }
    if (k === "a" && !typing) { sim.selectAll(); return true; }
    if (k === "c" && !typing) { copySelection(); return false; }
    return false;
  };
}

// ---------- menus ----------
export interface MItem {
  label?: string;
  icon?: string;
  key?: string;
  act?: () => void;
  checked?: boolean;
  disabled?: boolean;
  sep?: boolean;
  items?: MItem[];
  /** The zoom row of Chromium menus: - 100% + and full screen. */
  zoom?: boolean;
  /** A small heading inside the menu. */
  head?: boolean;
}
export const SEP: MItem = { sep: true };
export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
/** A run of tabs drawn together: an Opera tab island, a Vivaldi stack. */
export interface Group { id: string; color: string; label?: string; collapsed?: boolean }
/** Someone to talk to in a messenger panel; replies[0] is their first message. */
export interface Contact { id: string; name: string; color: string; status: string; replies: string[] }
export function floeContacts(sim: Sim, kind: "a" | "b" = "a"): Contact[] {
  const L = (ru: string, en: string) => sim.t(ru, en);
  const all: Contact[] = [
    { id: "walrus", name: L("Морж", "Walrus"), color: "#5b7083", status: L("в сети", "online"), replies: [
      L("Привет! Видел новую страничку Пингвина?", "Hi! Have you seen Penguin's new page?"),
      L("Ага. Там опять гостевая книга, расписывайся!", "Yep. There's a guestbook again, go sign it!"),
      L("Кстати, в энциклопедии на wiki.ice есть весь род Opera.", "By the way, wiki.ice has the whole Opera family."),
      L("Ладно, мне пора на лунку. Пиши!", "Right, off to the ice hole. Write to me!"),
    ] },
    { id: "seal", name: L("Тюлень", "Seal"), color: "#3f8fbf", status: L("был недавно", "last seen recently"), replies: [
      L("Ты тест рендеринга проходил? У меня 15 из 15.", "Did you take the rendering test? I got 15 out of 15."),
      L("Попробуй открыть test.ice в старом браузере, будет смешно.", "Try test.ice in an old browser, it's funny."),
      L("Я на Lynx сидел до прошлой зимы, честно.", "I was on Lynx until last winter, honestly."),
    ] },
    { id: "penguin", name: L("Пингвин", "Penguin"), color: "#1b1b8f", status: L("модем занят", "modem busy"), replies: [
      L("Не звони, я в интернете!!!", "Don't call, I'm online!!!"),
      L("Страница строится, заходи почаще.", "The page is under construction, come back often."),
      L("Счётчик посетителей опять вырос, ура.", "The visitor counter went up again, hooray."),
    ] },
    { id: "gull", name: L("Чайка", "Gull"), color: "#c0392b", status: L("в сети", "online"), replies: [
      L("Свежий номер Ледовых ведомостей вышел.", "A fresh issue of the Ice Gazette is out."),
      L("Там хроника браузеров с 1989 года.", "It has a browser chronicle since 1989."),
      L("Скинь ссылку, если найдёшь что-то интересное.", "Send me a link if you find something good."),
    ] },
  ];
  return kind === "a" ? all : [all[3], all[1], all[0]];
}

// ---------- settings pages ----------
export type SRow =
  | { kind: "toggle"; label: string; desc?: string; get: () => boolean; set: (v: boolean) => void }
  | { kind: "choice"; label: string; desc?: string; style?: "radio" | "select" | "swatch" | "cards"; options: { v: string; label: string; color?: string; preview?: string }[]; get: () => string; set: (v: string) => void }
  | { kind: "range"; label: string; desc?: string; min: number; max: number; step: number; get: () => number; set: (v: number) => void; fmt: (v: number) => string }
  | { kind: "button"; label: string; desc?: string; button: string; act: () => void; danger?: boolean }
  | { kind: "color"; label: string; desc?: string; get: () => string; set: (v: string) => void }
  | { kind: "info"; label: string; desc?: string };
export interface SSection { id: string; label: string; icon: string; intro?: string; rows: SRow[] }

// ---------- phones ----------
/** A button of the mobile bottom bar or of the mobile menu sheet. */
export interface MAction { icon: string; label: string; act?: () => void; on?: boolean; disabled?: boolean; badge?: string | number; kind?: "tabs" | "menu"; big?: boolean }

// ---------- tabs: groups, background tabs, link menus ----------
/** Put these tabs next to each other, after the first of them, so a group reads as one block. */
export function gather(sim: Sim, ids: number[]) {
  const first = sim.tabs.findIndex((t) => ids.includes(t.id));
  let at = first;
  for (const id of ids) {
    const i = sim.tabs.findIndex((t) => t.id === id);
    if (i < 0 || i === first) continue;
    at = sim.tabs.findIndex((t) => t.id === sim.tabs[first].id) + 1;
    while (at < sim.tabs.length && ids.includes(sim.tabs[at].id) && sim.tabs[at].id !== id) at++;
    if (i !== at) sim.moveTab(i, i < at ? at - 1 : at);
  }
}
// The engine keeps one timer for all tabs, so a second load cancels the first. Tabs in the background
// are therefore loaded here, each with its own timer.
const loading = new Set<number>();
export function finishLoad(sim: Sim, id: number) {
  const t = sim.tabs.find((x) => x.id === id);
  if (!t || loading.has(id)) return;
  const url = t.h[t.i];
  if (!url) return;
  loading.add(id);
  t.busy = true;
  t.progress = Math.max(t.progress, 0.2);
  sim.later(() => {
    loading.delete(id);
    const x = sim.tabs.find((y) => y.id === id);
    if (!x?.busy) return;
    if (x.h[x.i] !== url) { if (x.id !== sim.tab?.id) finishLoad(sim, id); return; }
    const src = url.startsWith("view-source:");
    const page = load(src ? url.slice(12) : url, { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim }) as NonNullable<typeof x.page>;
    x.page = src ? { title: url, html: `<pre class="vsrc">${page.html.trim().replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>`, kind: "page" } : page;
    x.title = x.page.title;
    x.busy = false;
    x.progress = 1;
    if (page.kind !== "newtab" && !url.startsWith("about:")) sim.visits = [...sim.visits.filter((v) => v.url !== url), { url, title: x.title, at: Date.now() }].slice(-200);
  }, prefs.reducedMotion ? 0 : sim.b.sim.lat * (0.7 + Math.random() * 0.6));
}
/** Open an address in a new tab behind the current one, next to it. Returns the new tab's id. */
export function openBehind(sim: Sim, url: string): number {
  const cur = sim.tab.id;
  sim.duplicateTab(); // the only way to a blank tab that does not start a load of its own
  const t = sim.tab;
  Object.assign(t, { h: [url], i: 0, page: null, title: "", busy: false, progress: 0 });
  sim.switchTab(sim.tabs.findIndex((x) => x.id === cur));
  finishLoad(sim, t.id);
  return t.id;
}
/** Load an address in a tab that stays in the background (linked split views). */
export function loadIn(sim: Sim, id: number, href: string) {
  const t = sim.tabs.find((x) => x.id === id), url = normalize(href);
  if (!t || !url) return;
  t.h = [...t.h.slice(0, t.i + 1), url];
  t.i = t.h.length - 1;
  finishLoad(sim, id);
}
/** The .ice link under a mouse event, or null. */
export function linkAt(e: Event): string | null {
  const h = (e.target as Element).closest?.("a[href]")?.getAttribute("href");
  return h && !/^https?:/.test(h) ? normalize(h) : null;
}
export const pageName = (sim: Sim, url: string) => { const p = PAGES.find((x) => x[0] === url), b = url.startsWith("wiki.ice/") ? BROWSERS.find((x) => x.id === url.slice(9)) : null; return p ? sim.t(p[1], p[2]) : b ? nameOf(b, sim.lang) : display(url, true); };
export interface Ctx { x: number; y: number; items: MItem[] }
/** The page's own right-click menu; extra items (split view, AI) come from the skin. */
export function pageMenu(sim: Sim, e: MouseEvent, extra: { link?: (href: string) => MItem[]; page?: MItem[]; sel?: (text: string) => MItem[]; save?: () => void }): Ctx {
  const L = (ru: string, en: string) => sim.t(ru, en);
  const href = linkAt(e), text = getSelection()?.toString().trim() ?? "";
  const items: MItem[] = [];
  if (href) items.push(
    { icon: "plus", label: L("Открыть ссылку в новой вкладке", "Open link in new tab"), act: () => openBehind(sim, href) },
    ...(extra.link?.(href) ?? []),
    { icon: "copy", label: L("Копировать адрес ссылки", "Copy link address"), act: () => void navigator.clipboard?.writeText(display(href, true)).catch(() => {}) },
    SEP,
  );
  if (text) items.push(
    { icon: "copy", label: L("Копировать", "Copy"), key: "Ctrl+C", act: copySelection },
    { icon: "magnifying-glass", label: L(`Искать «${text.slice(0, 24)}»`, `Search for “${text.slice(0, 24)}”`), act: () => sim.newTab("search.ice/?q=" + encodeURIComponent(text)) },
    ...(extra.sel?.(text) ?? []),
    SEP,
  );
  items.push(
    { icon: "arrow-left", label: L("Назад", "Back"), key: "Alt+←", act: () => sim.back(), disabled: !sim.canBack },
    { icon: "arrow-right", label: L("Вперёд", "Forward"), key: "Alt+→", act: () => sim.fwd(), disabled: !sim.canFwd },
    { icon: "arrow-clockwise", label: L("Обновить", "Reload"), key: "Ctrl+R", act: () => sim.reload() },
    SEP,
    ...(extra.page ?? []),
    { icon: "floppy-disk", label: L("Сохранить как", "Save as"), key: "Ctrl+S", act: extra.save ?? (() => savePage(sim)) },
    { icon: "printer", label: L("Печать", "Print"), key: "Ctrl+P", act: () => printPage(sim) },
    { icon: "selection-all", label: L("Выделить всё", "Select all"), key: "Ctrl+A", act: () => sim.selectAll() },
    { icon: "code", label: L("Исходный код страницы", "View page source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url) },
  );
  return { x: e.clientX, y: e.clientY, items };
}
