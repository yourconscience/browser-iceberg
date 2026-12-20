// The "AI" of the AI browsers, done honestly: no model, only reading. Answers are assembled from
// the open pages (headings, paragraphs, links, infobox rows) and from the .ice search index, and
// every sentence carries a citation that points back to where it came from.
import type { Page, Tab } from "$lib/sim.svelte";
import { BROWSERS, ENGINES, engineById, byId, nameOf, years, field, parentsOf, childrenOf, KINDS, type Browser, type Lang } from "$lib/catalog";

export interface Cite {
  n: number;
  url: string;
  title: string;
  /** Text to find on the page (a single text run of the source), for the "show me" jump. */
  quote?: string;
  /** Open tab this came from, if any. */
  tab?: number;
}
export interface Seg { t: string; c?: number[]; href?: string; b?: boolean }
export type Block =
  | { k: "p"; segs: Seg[] }
  | { k: "h"; t: string }
  | { k: "ul" | "ol"; items: { segs: Seg[]; lvl?: number }[] }
  | { k: "table"; head: string[]; rows: Seg[][] }
  | { k: "links"; items: { t: string; href: string; ext?: boolean; c?: number }[] };
export interface Answer {
  blocks: Block[];
  cites: Cite[];
  /** How the answer was made, said plainly. */
  how: string;
  follow?: string[];
}

type L = (ru: string, en: string) => string;
const mkL = (lang: Lang): L => (ru, en) => (lang === "ru" ? ru : en);

// ---------- words ----------
const STOP = new Set((
  "the a an and or of to in on for is are was were be been it its this that these those what which who whom whose when where why how do does did can could would should will about with from by as at into than then there their they them you your me my we our us page pages tab tabs please tell show give list find any all some more most me i " +
  "и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее её мне было вот от меня еще ещё нет о из ему когда даже ну ли если уже или ни быть был него до вас нибудь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам без чего раз тоже себе под будет тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех можно при об хоть после над больше тот через эти нас про всего них какая много три эту моя свою этой перед это эта страница странице страницы страницу вкладка вкладке вкладки вкладок расскажи покажи скажи какие каких мои мои"
).split(/\s+/));

export function words(s: string): string[] {
  return (s.toLowerCase().replace(/ё/g, "е").match(/[\p{L}\p{N}]+/gu) || []).filter((w) => (w.length > 2 || /^\d+$/.test(w)) && !STOP.has(w));
}
/** A crude stem, good enough to match "engines" with "engine" and "браузеры" with "браузеров". */
const key = (w: string) => (w.length >= 6 ? w.slice(0, 5) : w);
function overlap(q: string[], text: string): number {
  const have = new Set(words(text).map(key));
  let n = 0;
  for (const w of new Set(q.map(key))) if (have.has(w)) n++;
  return n;
}
export function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+(?=[\p{Lu}«"“(\d])/u).map((s) => s.trim()).filter((s) => s.length > 1);
}
const clip = (s: string, n = 160) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "..." : s);

// ---------- reading a page ----------
export interface Para { text: string; head: string; segs: string[] }
export interface Doc {
  url: string;
  title: string;
  tab?: number;
  heads: { lvl: number; text: string }[];
  paras: Para[];
  links: { t: string; href: string; ext: boolean }[];
  facts: [string, string][];
  words: number;
  forms: number;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
function textRuns(el: Element): string[] {
  const out: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === 3) { const t = norm(n.textContent || ""); if (t.length >= 4) out.push(t); return; }
    if (n.nodeType === 1 && /^(UL|OL|SCRIPT|STYLE)$/.test((n as Element).tagName)) return;
    n.childNodes.forEach(walk);
  };
  walk(el);
  return out;
}
function ownText(el: Element): string {
  if (!el.querySelector("ul,ol")) return norm(el.textContent || "");
  const c = el.cloneNode(true) as Element;
  c.querySelectorAll("ul,ol").forEach((x) => x.remove());
  return norm(c.textContent || "");
}

const cache = new WeakMap<Page, Omit<Doc, "url" | "tab">>();
export function readPage(page: Page | null, url: string, tab?: number): Doc | null {
  if (!page || page.kind === "newtab") return null;
  let d = cache.get(page);
  if (!d) {
    const dom = new DOMParser().parseFromString(`<!doctype html><body>${page.html}</body>`, "text/html");
    dom.body.querySelectorAll("br").forEach((x) => x.replaceWith(" "));
    const heads: Doc["heads"] = [];
    const paras: Para[] = [];
    const facts: [string, string][] = [];
    let head = page.title;
    dom.body.querySelectorAll("h1,h2,h3,h4,p,li,dt,tr,pre").forEach((el) => {
      const tag = el.tagName;
      if (/^H\d$/.test(tag)) {
        const t = norm(el.textContent || "");
        if (t) { heads.push({ lvl: +tag[1], text: t }); head = t; }
        return;
      }
      if (tag === "TR") {
        const th = el.querySelector("th"), td = el.querySelector("td");
        if (th && td) { facts.push([norm(th.textContent || ""), norm(td.textContent || "")]); return; }
        const cells = [...el.querySelectorAll("td")].map((c) => norm(c.textContent || "")).filter(Boolean);
        if (cells.length) paras.push({ text: cells.join(" · "), head, segs: textRuns(el) });
        return;
      }
      if (el.closest("li") && tag === "P") return;
      if (tag === "DT") {
        const dd = el.nextElementSibling?.tagName === "DD" ? el.nextElementSibling : null;
        const t = norm(el.textContent || "") + (dd ? ": " + norm(dd.textContent || "") : "");
        paras.push({ text: t, head, segs: [...textRuns(el), ...(dd ? textRuns(dd) : [])] });
        return;
      }
      const t = tag === "LI" ? ownText(el) : norm(el.textContent || "");
      if (t.length > 1) paras.push({ text: tag === "PRE" ? clip(t, 400) : t, head, segs: textRuns(el) });
    });
    const links = [...dom.body.querySelectorAll("a[href]")].map((a) => ({ t: norm(a.textContent || "") || a.getAttribute("href")!, href: a.getAttribute("href")!, ext: /^https?:/.test(a.getAttribute("href")!) }));
    d = { title: page.title, heads, paras, links, facts, words: paras.reduce((n, p) => n + p.text.split(" ").length, 0), forms: dom.body.querySelectorAll("form").length };
    cache.set(page, d);
  }
  return { ...d, url, tab };
}

export const docsOfTabs = (tabs: Tab[]) => tabs.map((t) => readPage(t.page, t.h[t.i] ?? "", t.id)).filter((d): d is Doc => !!d);

/** A piece of the sentence that is one text run on the page, so find-in-page can land on it. */
function anchor(sentence: string, segs: string[]): string {
  const s = sentence.toLowerCase();
  const head = s.split(" ").slice(0, 4).join(" ");
  for (const g of segs) {
    const i = g.toLowerCase().indexOf(head);
    if (i >= 0) return cut(g.slice(i));
  }
  let best = "";
  for (const g of segs) if (s.includes(g.toLowerCase()) && g.length > best.length) best = g;
  if (best) return cut(best);
  for (const g of segs) { const k = g.toLowerCase(); if (s.includes(k.slice(0, 24))) return cut(g.slice(0, 24)); }
  return cut(sentence);
}
const cut = (s: string, n = 64) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, ""));

// ---------- building answers ----------
class Build {
  blocks: Block[] = [];
  cites: Cite[] = [];
  constructor(private byPage = false) {}
  cite(c: Omit<Cite, "n">): number {
    const i = this.cites.findIndex((x) => x.url === c.url && x.tab === c.tab && (this.byPage || x.quote === c.quote));
    if (i >= 0) return i + 1;
    this.cites.push({ ...c, n: this.cites.length + 1 });
    return this.cites.length;
  }
  p(...segs: Seg[]) { this.blocks.push({ k: "p", segs }); }
  done(how: string, follow?: string[]): Answer { return { blocks: this.blocks, cites: this.cites, how, follow }; }
}

export type Op = "summary" | "outline" | "links" | "compare" | "facts" | "ask";
export function intents(q: string): Op[] {
  const s = q.toLowerCase();
  const ops: Op[] = [];
  if (/summar|tl;?dr|overview|gist|кратк|резюм|о ч[её]м|перескаж|суть|what('s| is) (this|it) about/.test(s)) ops.push("summary");
  if (/outline|structure|heading|section|contents|оглавл|структур|заголов|раздел/.test(s)) ops.push("outline");
  if (/\blinks?\b|ссылк|where can i go|куда можно/.test(s)) ops.push("links");
  if (/compar|сравн|differ|разниц|\bvs\.?\b|против/.test(s)) ops.push("compare");
  if (/\bfacts?\b|факт|infobox|карточк/.test(s)) ops.push("facts");
  return ops.length ? ops : ["ask"];
}

const FACT_WORDS: [RegExp, RegExp][] = [
  [/engine|render|движ/, /engine|движок/i],
  [/who made|maker|made by|company|developer|author|создал|создател|разработ|кто сделал|компани/, /made by|создатель/i],
  [/when|year|born|released|died|годы|когда|год|вышел|появил/, /years|годы/i],
  [/platform|\bos\b|windows|mac|linux|android|платформ|систем/, /platforms|платформы/i],
];

/** Answer a chat message about one or more open pages. */
export function respond(q: string, docs: Doc[], lang: Lang, force?: Op[]): Answer {
  const L = mkL(lang);
  if (!docs.length) return answerIndex(q, lang);
  const ops = force ?? intents(q);
  const B = new Build();
  const many = docs.length > 1;
  const hows: string[] = [];
  for (const op of ops) {
    if (op === "compare") {
      if (docs.length < 2) {
        B.p({ t: L("Чтобы сравнить, нужно хотя бы две вкладки в контексте. Добавьте вторую через @.", "To compare I need at least two tabs in the context. Add another one with @.") });
      } else { compare(B, docs, L); hows.push(L("таблица из адресов, заголовков и строк инфобоксов", "a table from addresses, headings and infobox rows")); }
      continue;
    }
    for (const d of docs) {
      if (many) B.blocks.push({ k: "h", t: d.title });
      if (op === "summary") { summary(B, d, L); hows.push(L("заголовки страницы и первое предложение под каждым", "the page's headings and the first sentence under each")); }
      else if (op === "outline") { outline(B, d, L); hows.push(L("заголовки страницы по порядку", "the page's headings in order")); }
      else if (op === "links") { linkList(B, d, L); hows.push(L("все ссылки страницы", "every link on the page")); }
      else if (op === "facts") { factList(B, d, L); hows.push(L("строки таблиц страницы", "the table rows of the page")); }
    }
    if (op === "ask") { ask(B, q, docs, lang, L); hows.push(L("предложения, у которых больше всего общих слов с вопросом", "the sentences that share the most words with your question")); }
  }
  return B.done(L("Без нейросети: собрано из ", "No model involved: built from ") + [...new Set(hows)].join("; ") + ".");
}

function para(B: Build, d: Doc, p: Para, s = p.text): Seg {
  return { t: s, c: [B.cite({ url: d.url, title: d.title, quote: anchor(s, p.segs), tab: d.tab })] };
}

function summary(B: Build, d: Doc, L: L) {
  const h1 = d.heads.find((h) => h.lvl === 1)?.text ?? d.title;
  const secs = d.heads.filter((h) => h.lvl > 1);
  B.p({ t: L(`Страница «${h1}»: `, `“${h1}”: `), b: true }, { t: secs.length ? L(`${secs.length} разд. (${secs.slice(0, 6).map((h) => h.text).join(", ")}), ${d.links.length} ссылок, около ${d.words} слов.`, `${secs.length} section${secs.length === 1 ? "" : "s"} (${secs.slice(0, 6).map((h) => h.text).join(", ")}), ${d.links.length} links, about ${d.words} words.`) : L(`${d.links.length} ссылок, около ${d.words} слов.`, `${d.links.length} links, about ${d.words} words.`) });
  // The first real sentence: breadcrumbs and captions do not say what a page is about.
  const lead = d.paras.find((p) => p.head === h1 && p.text.length > 24) ?? d.paras.find((p) => p.text.length > 40) ?? d.paras[0];
  if (lead) B.p(para(B, d, lead, clip(sentences(lead.text)[0] ?? lead.text, 220)));
  const items: { segs: Seg[] }[] = [];
  for (const h of secs.slice(0, 6)) {
    const p = d.paras.find((x) => x.head === h.text);
    if (!p) continue;
    const s = clip(sentences(p.text)[0] ?? p.text, 180);
    items.push({ segs: [{ t: h.text + ": ", b: true }, para(B, d, p, s)] });
  }
  if (items.length) B.blocks.push({ k: "ul", items });
}

function outline(B: Build, d: Doc, L: L) {
  if (!d.heads.length) { B.p({ t: L("На странице нет заголовков.", "The page has no headings.") }); return; }
  B.blocks.push({ k: "ol", items: d.heads.slice(0, 30).map((h) => ({ lvl: h.lvl, segs: [{ t: h.text, c: [B.cite({ url: d.url, title: d.title, quote: cut(h.text), tab: d.tab })] }] })) });
}

function linkList(B: Build, d: Doc, L: L) {
  const inside = d.links.filter((l) => !l.ext), out = d.links.filter((l) => l.ext);
  const uniq = (ls: Doc["links"]) => ls.filter((l, i) => ls.findIndex((x) => x.href === l.href) === i);
  B.p({ t: L(`${d.links.length} ссылок: ${inside.length} внутри сети .ice, ${out.length} наружу.`, `${d.links.length} links: ${inside.length} inside the .ice web, ${out.length} going outside.`) });
  const show = uniq(inside).slice(0, 24);
  if (show.length) B.blocks.push({ k: "links", items: show.map((l) => ({ t: l.t, href: l.href, c: B.cite({ url: d.url, title: d.title, quote: cut(l.t), tab: d.tab }) })) });
  if (uniq(inside).length > show.length) B.p({ t: L(`И ещё ${uniq(inside).length - show.length}.`, `And ${uniq(inside).length - show.length} more.`) });
  if (out.length) B.blocks.push({ k: "links", items: uniq(out).map((l) => ({ t: l.t, href: l.href, ext: true })) });
}

function factList(B: Build, d: Doc, L: L) {
  if (!d.facts.length) { B.p({ t: L("На странице нет таблицы с фактами.", "The page has no table of facts.") }); return; }
  B.blocks.push({ k: "ul", items: d.facts.map(([k, v]) => ({ segs: [{ t: k + ": ", b: true }, { t: v, c: [B.cite({ url: d.url, title: d.title, quote: cut(v), tab: d.tab })] }] })) });
}

function ask(B: Build, q: string, docs: Doc[], lang: Lang, L: L) {
  const qw = words(q);
  if (!qw.length) { B.p({ t: L("Спросите о чём-то, что есть на странице: например, «кто сделал» или «что такое Blink».", "Ask about something on the page: for example “who made it” or “what is Blink”.") }); return; }
  const lq = q.toLowerCase();
  const facts: Seg[][] = [];
  for (const d of docs) for (const [rq, rk] of FACT_WORDS) {
    if (!rq.test(lq)) continue;
    const f = d.facts.find(([k]) => rk.test(k));
    if (f) facts.push([{ t: (docs.length > 1 ? d.title + ", " : "") + f[0] + ": ", b: true }, { t: f[1], c: [B.cite({ url: d.url, title: d.title, quote: cut(f[1]), tab: d.tab })] }]);
  }
  const scored: { s: number; o: number; d: Doc; p: Para; t: string }[] = [];
  let o = 0;
  for (const d of docs) for (const p of d.paras) for (const t of sentences(p.text)) {
    const s = overlap(qw, t) + (overlap(qw, p.head) ? 0.5 : 0);
    if (s >= 1) scored.push({ s, o: o++, d, p, t });
  }
  scored.sort((a, b) => b.s - a.s || a.o - b.o);
  const top = scored.slice(0, 3).sort((a, b) => a.o - b.o);
  if (facts.length) B.blocks.push({ k: "ul", items: facts.map((segs) => ({ segs })) });
  if (top.length) {
    B.p({ t: facts.length ? L("И что говорит текст:", "And what the text says:") : L("Вот что об этом на странице:", "Here is what the page says:") });
    B.blocks.push({ k: "ul", items: top.map((x) => ({ segs: [para(B, x.d, x.p, clip(x.t, 260))] })) });
    return;
  }
  if (facts.length) return;
  const w = qw.slice(0, 4).join(", ");
  B.p({ t: docs.length > 1 ? L(`В этих вкладках нет ничего про «${w}».`, `None of these tabs mention “${w}”.`) : L(`На странице «${docs[0].title}» нет ничего про «${w}».`, `Nothing on “${docs[0].title}” mentions “${w}”.`) });
  const hits = searchIx(q, lang, 3);
  if (hits.length) {
    B.p({ t: L("Зато это есть в поиске по сети .ice:", "These pages of the .ice web do:") });
    B.blocks.push({ k: "links", items: hits.map((h) => ({ t: h.title, href: h.url })) });
  }
}

function compare(B: Build, docs: Doc[], L: L) {
  const cols = docs.slice(0, 4);
  const cs = cols.map((d) => B.cite({ url: d.url, title: d.title, quote: cut(d.heads[0]?.text ?? d.title), tab: d.tab }));
  const keys: string[] = [];
  for (const d of cols) for (const [k] of d.facts) if (!keys.includes(k)) keys.push(k);
  const rows: Seg[][] = [
    [{ t: L("Адрес", "Address") }, ...cols.map((d) => ({ t: d.url.replace(/\/$/, "") }))],
    ...keys.map((k) => [{ t: k, b: true } as Seg, ...cols.map((d) => ({ t: d.facts.find(([x]) => x === k)?.[1] ?? "·" }))]),
    [{ t: L("Разделов", "Sections") }, ...cols.map((d) => ({ t: String(d.heads.filter((h) => h.lvl > 1).length) }))],
    [{ t: L("Ссылок", "Links") }, ...cols.map((d) => ({ t: String(d.links.length) }))],
    [{ t: L("Слов", "Words") }, ...cols.map((d) => ({ t: "~" + d.words }))],
  ];
  B.blocks.push({ k: "table", head: ["", ...cols.map((d, i) => `${d.title} [${cs[i]}]`)], rows });
  const same: string[] = [], diff: string[] = [];
  for (const k of keys) {
    const vs = cols.map((d) => d.facts.find(([x]) => x === k)?.[1]);
    if (vs.some((v) => !v)) continue;
    (vs.every((v) => v === vs[0]) ? same : diff).push(vs.every((v) => v === vs[0]) ? `${k}: ${vs[0]}` : k);
  }
  if (same.length) B.p({ t: L("Общее: ", "In common: "), b: true }, { t: same.join("; ") + "." });
  if (diff.length) B.p({ t: L("Различается: ", "Different: "), b: true }, { t: diff.join(", ") + "." });
  if (!keys.length) {
    const shared = cols.map((d) => new Set(d.links.filter((l) => !l.ext).map((l) => l.href)));
    const both = [...shared[0]].filter((h) => shared.slice(1).every((s) => s.has(h)));
    B.p({ t: L(`Общих ссылок: ${both.length}.`, `Links they share: ${both.length}.`) });
  }
}

// ---------- the .ice search index ----------
export interface IxDoc { url: string; title: string; lead: string; sents: string[]; facts: [string, string][]; hay: string; b?: Browser; engine?: string }
const ixCache: Partial<Record<Lang, IxDoc[]>> = {};
export function index(lang: Lang): IxDoc[] {
  if (ixCache[lang]) return ixCache[lang]!;
  const L = mkL(lang);
  const site = (url: string, title: string, lead: string, extra: string): IxDoc => ({ url, title, lead, sents: [lead], facts: [], hay: (title + " " + lead + " " + extra).toLowerCase() });
  const docs: IxDoc[] = [
    site("home.ice/", L("Льдина: стартовая страница", "The Floe: start page"), L("Стартовая страница маленькой вымышленной сети .ice со ссылками на все её сайты.", "The start page of the tiny fictional .ice network, linking to all of its sites."), "floe льдина home start portal портал"),
    site("wiki.ice/", L("Энциклопедия браузеров", "Browser encyclopedia"), L(`Все ${BROWSERS.length} браузеров айсберга, сгруппированные по движкам.`, `All ${BROWSERS.length} browsers on the iceberg, grouped by engine.`), "wiki encyclopedia энциклопедия list список engines движки"),
    site("wiki.ice/tree", L("Древо браузеров", "Browser family tree"), L("Кто от кого произошёл: движки, форки, наследники.", "Who descends from whom: engines, forks and heirs."), "tree древо family семья lineage родословная fork форк"),
    site("news.ice/", L("Ледовые ведомости", "The Ice Gazette"), L("Хроника браузеров по годам, с 1989 года.", "A chronicle of browsers by year, since 1989."), "news новости gazette газета history история years годы chronicle хроника"),
    site("test.ice/", L("Тест рендеринга", "Rendering test"), L("Таблица, которая показывает, что умеет браузер: картинки, формы, CSS, JavaScript, эмодзи.", "A table showing what the browser can do: images, forms, CSS, JavaScript, emoji."), "test тест render рендеринг css javascript png emoji blink marquee"),
    site("penguin.ice/", L("Страничка Пингвина", "Penguin's Home Page"), L("Личная страница 1997 года с гостевой книгой и счётчиком посетителей.", "A 1997 personal home page with a guestbook and a visitor counter."), "penguin пингвин guestbook гостевая geocities 1997 counter счётчик"),
    site("w3.ice/", "World Wide Web", L("Памятная копия первого сайта в истории, info.cern.ch.", "A memorial copy of the first website in history, info.cern.ch."), "w3 www cern церн first первый hypertext гипертекст berners-lee"),
  ];
  // Engines: what the catalogue knows about each line. The encyclopedia lists its browsers by engine.
  for (const e of ENGINES) {
    const on = BROWSERS.filter((b) => b.engines.some((x) => x.id === e.id));
    if (!on.length) continue;
    const name = lang === "ru" ? e.nameRu : e.name, par = e.parent && engineById[e.parent.id];
    const sents = [
      L(`${name}: движок на айсберге, ${e.from}${e.to ? `-${e.to}` : " и до сих пор"}.`, `${name} is an engine on the iceberg, ${e.from}${e.to ? `-${e.to}` : " to this day"}.`),
      ...(par ? [L(`Отделился от ${par.nameRu} в ${e.parent!.year} году.`, `It branched off ${par.name} in ${e.parent!.year}.`)] : []),
      ...(e.note ? [e.note[lang]] : []),
      L(`Браузеров на нём: ${on.length}, среди них ${on.slice(0, 5).map((b) => nameOf(b, lang)).join(", ")}.`, `${on.length} browser${on.length === 1 ? " uses" : "s use"} it, among them ${on.slice(0, 5).map((b) => nameOf(b, lang)).join(", ")}.`),
    ];
    docs.push({ url: "wiki.ice/", title: name, lead: sents[0], sents, facts: [], hay: (e.name + " " + e.nameRu + " engine движок " + sents.join(" ")).toLowerCase(), engine: e.id });
  }
  for (const b of BROWSERS) {
    const t = b[lang];
    const facts: [string, string][] = [[L("Годы", "Years"), years(b)], [L("Движок", "Engine"), field(b, "eng", lang)], [L("Создатель", "Made by"), field(b, "by", lang)], [L("Платформы", "Platforms"), field(b, "os", lang)]];
    const sents = [t.h, ...t.s.flatMap(sentences), ...t.f];
    docs.push({ url: "wiki.ice/" + b.id, title: `${nameOf(b, lang)} (${years(b)})`, lead: t.h, sents, facts, b,
      hay: [nameOf(b, "ru"), nameOf(b, "en"), ...sents, ...facts.map((f) => f[1])].join(" ").toLowerCase() });
  }
  return (ixCache[lang] = docs);
}

/** Browsers named in a query, in the order they are named; a longer name wins over a shorter one inside it. */
export function namesIn(q: string): Browser[] {
  let s = " " + q.toLowerCase().replace(/[^\p{L}\p{N}.+]+/gu, " ") + " ";
  const all = BROWSERS.flatMap((b) => [...new Set([b.name, b.nameEn ?? b.name, b.id])].map((n) => ({ b, n: n.toLowerCase() }))).filter((x) => x.n.length >= 3 || x.n === "ie").sort((a, b) => b.n.length - a.n.length);
  const at = new Map<Browser, number>();
  for (const { b, n } of all) {
    const i = s.indexOf(" " + n + " ");
    if (i < 0) continue;
    if (!at.has(b)) at.set(b, i);
    s = s.slice(0, i) + " ".repeat(n.length + 1) + s.slice(i + n.length + 1);
  }
  return [...at].sort((a, b) => a[1] - b[1]).map(([b]) => b);
}

export function searchIx(q: string, lang: Lang, n = 6): IxDoc[] {
  const qw = words(q);
  const named = new Set(namesIn(q).map((b) => b.id));
  if (!qw.length && !named.size) return [];
  const docs = index(lang);
  return docs.map((d) => {
    const tw = new Set(words(d.title).map(key)), hw = new Set(words(d.hay).map(key));
    let s = 0, m = 0;
    for (const w of new Set(qw.map(key))) { if (tw.has(w)) { s += 3; m++; } else if (hw.has(w)) { s += 1; m++; } }
    if (d.b && named.has(d.b.id)) s += 12;
    if (m && m === new Set(qw.map(key)).size) s += 2;
    return { d, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || (b.d.b?.bracket ?? 0) - (a.d.b?.bracket ?? 0)).slice(0, n).map((x) => x.d);
}

function bestSents(d: IxDoc, qw: string[], k: number, skip: string[] = []): string[] {
  return d.sents.map((t, o) => ({ t, o, s: overlap(qw, t) })).filter((x) => x.s > 0 && !skip.includes(x.t)).sort((a, b) => b.s - a.s || a.o - b.o).slice(0, k).map((x) => x.t);
}

/** The answer-engine page: a question answered from the .ice index, with numbered sources. */
export function answerIndex(q: string, lang: Lang, deep = false): Answer {
  const L = mkL(lang);
  const B = new Build(true);
  const qw = words(q);
  const named = namesIn(q);
  const lq = q.toLowerCase();
  const how = L("Без нейросети: предложения взяты из найденных страниц сети .ice как есть, номера ведут к источникам.", "No model involved: the sentences are quoted as-is from pages found in the .ice index; the numbers lead to the sources.");
  const src = (d: IxDoc, quote?: string) => B.cite({ url: d.url, title: d.title, quote: quote ? cut(quote) : cut(d.lead) });
  const ix = index(lang);
  const docOf = (b: Browser) => ix.find((d) => d.b?.id === b.id)!;

  if (named.length >= 2 && /compar|сравн|differ|разниц|\bvs\.?\b|против| or | или /.test(lq)) {
    const bs = named.slice(0, 4), ds = bs.map(docOf), ns = ds.map((d) => src(d));
    B.p({ t: L("Сравнение по энциклопедии сети .ice:", "A comparison from the .ice encyclopedia:") });
    B.blocks.push({ k: "table", head: ["", ...bs.map((b, i) => `${nameOf(b, lang)} [${ns[i]}]`)], rows: ds[0].facts.map(([k], r) => [{ t: k, b: true } as Seg, ...ds.map((d) => ({ t: d.facts[r][1] }))]) });
    ds.forEach((d, i) => B.p({ t: nameOf(bs[i], lang) + ": ", b: true }, { t: d.lead, c: [ns[i]] }));
    const rel = bs.flatMap((a) => parentsOf(a.id).filter((p) => bs.some((b) => b.id === p.b.id)).map((p) => L(`${nameOf(a, lang)} происходит от ${nameOf(p.b, lang)} (${KINDS[p.kind].ru}).`, `${nameOf(a, lang)} descends from ${nameOf(p.b, lang)} (${KINDS[p.kind].en}).`)));
    if (rel.length) B.p({ t: rel.join(" ") });
    return B.done(how, bs.map((b) => L(`Кто потомки ${nameOf(b, lang)}?`, `What came after ${nameOf(b, lang)}?`)));
  }

  if (named.length && /parent|child|fork|descend|heir|successor|family|lineage|came (after|before)|предок|потом|форк|родител|наслед|родослов|произош/.test(lq)) {
    const b = named[0], d = docOf(b), n = src(d);
    const ps = parentsOf(b.id), cs = childrenOf(b.id);
    B.p({ t: nameOf(b, lang) + ": ", b: true }, { t: d.lead, c: [n] });
    B.p({ t: ps.length ? L("Происходит от: ", "Descends from: ") : L("Родителей на айсберге нет: самостоятельная ветка.", "No parents on the iceberg: a branch of its own."), b: !!ps.length });
    if (ps.length) B.blocks.push({ k: "ul", items: ps.map((p) => ({ segs: [{ t: nameOf(p.b, lang), href: "wiki.ice/" + p.b.id }, { t: ` (${KINDS[p.kind][lang]})`, c: [src(docOf(p.b))] }] })) });
    if (cs.length) {
      B.p({ t: L("Потомки на айсберге: ", "Children on the iceberg: "), b: true });
      B.blocks.push({ k: "ul", items: cs.map((c) => ({ segs: [{ t: nameOf(c.b, lang), href: "wiki.ice/" + c.b.id }, { t: ` (${KINDS[c.kind][lang]})`, c: [src(docOf(c.b))] }] })) });
    } else B.p({ t: L("Потомков на айсберге нет.", "No children on the iceberg.") });
    const tree = ix.find((x) => x.url === "wiki.ice/tree")!;
    B.p({ t: L("Всё древо: ", "The whole tree: ") }, { t: tree.title, href: tree.url, c: [src(tree)] });
    return B.done(how, cs.slice(0, 2).map((c) => L(`Расскажи про ${nameOf(c.b, lang)}`, `Tell me about ${nameOf(c.b, lang)}`)));
  }

  const hits = searchIx(q, lang, deep ? 6 : 4);
  if (!hits.length) {
    B.p({ t: qw.length ? L(`В индексе сети .ice нет страниц про «${qw.join(" ")}».`, `The .ice index has no pages about “${qw.join(" ")}”.`) : L("Задайте вопрос словами: например, «кто сделал Netscape».", "Ask in words: for example “who made Netscape”.") });
    B.p({ t: L(`В индексе ${BROWSERS.length} статей о браузерах (движки, годы, создатели), новости по годам и страничка Пингвина.`, `The index holds ${BROWSERS.length} browser articles (engines, years, makers), news by year and Penguin's home page.`) });
    return B.done(how, [L("Кто сделал Netscape?", "Who made Netscape?"), L("Сравни Arc и Dia", "Compare Arc and Dia"), L("Что такое Blink?", "What is Blink?")]);
  }
  const [top, ...rest] = hits;
  const n1 = src(top);
  const more = top.engine ? top.sents.slice(1) : bestSents(top, qw, deep ? 3 : 2, [top.lead]);
  B.p({ t: top.lead, c: [n1] }, ...more.map((t) => ({ t: " " + t, c: [B.cite({ url: top.url, title: top.title })] })));
  if (top.b) {
    const want = FACT_WORDS.filter(([rq]) => rq.test(lq)).map(([, rk]) => rk);
    const fs = want.length ? top.facts.filter(([k]) => want.some((rk) => rk.test(k))) : top.facts;
    B.blocks.push({ k: "ul", items: fs.map(([k, v]) => ({ segs: [{ t: k + ": ", b: true }, { t: v, c: [n1] }] })) });
  }
  const others = rest.slice(0, deep ? 5 : 2).map((d) => ({ d, s: bestSents(d, qw, 1)[0] ?? d.lead }));
  if (others.length) {
    B.blocks.push({ k: "h", t: L("Ещё по теме", "Also relevant") });
    B.blocks.push({ k: "ul", items: others.map(({ d, s }) => ({ segs: [{ t: d.title + ": ", b: true, href: d.url }, { t: s, c: [src(d, s)] }] })) });
  }
  const follow: string[] = [];
  const bs = hits.filter((d) => d.b).map((d) => d.b!);
  if (bs[0]) follow.push(L(`Кто родители и потомки ${nameOf(bs[0], lang)}?`, `Who came before and after ${nameOf(bs[0], lang)}?`));
  if (bs[1]) follow.push(L(`Сравни ${nameOf(bs[0], lang)} и ${nameOf(bs[1], lang)}`, `Compare ${nameOf(bs[0], lang)} and ${nameOf(bs[1], lang)}`));
  if (bs[0]) follow.push(L(`Какой движок у ${nameOf(bs[0], lang)}?`, `What engine does ${nameOf(bs[0], lang)} use?`));
  return B.done(how, follow);
}

/** Ten blue links: the index hits, like a classic results page. */
export const searchLinks = (q: string, lang: Lang) => searchIx(q, lang, 10);

/** News of the .ice Gazette that mention the query's words or years. */
export function newsFor(q: string, lang: Lang): { y: number; t: string; url: string }[] {
  const qw = words(q);
  const named = new Set(namesIn(q).map((b) => b.id));
  const out: { y: number; t: string; url: string }[] = [];
  for (const b of BROWSERS) {
    const hit = named.has(b.id) || qw.some((w) => /^\d{4}$/.test(w) && (b.born === +w || b.died === +w)) || (qw.length > 0 && overlap(qw, nameOf(b, lang)) > 0);
    if (!hit) continue;
    out.push({ y: b.born, t: (lang === "ru" ? "Выходит " : "Release: ") + nameOf(b, lang), url: "wiki.ice/" + b.id });
    if (b.died) out.push({ y: b.died, t: (lang === "ru" ? "Конец пути: " : "End of the road: ") + nameOf(b, lang), url: "wiki.ice/" + b.id });
  }
  return out.sort((a, b) => a.y - b.y).slice(0, 12);
}

export const browserById = (id: string) => byId[id];
