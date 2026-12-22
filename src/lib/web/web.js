// The tiny fictional web every simulated browser can visit. Pages are plain HTML; what a
// browser can show is decided by its capabilities (caps) when the page is rendered.
import { BROWSERS, ENGINES, LINEAGE, byId, nameOf, field, years, EVENTS, KINDS, EXTERNAL, descendants, engineOf } from "../catalog";
import { market } from "./market.js";
import { LIVE, fromLink, isReal, recall, schemeOf } from "./real";

// v1 shapes: [[id, kind]]
const parentsOf = (id) => LINEAGE[id] || [];
const childrenOf = (id) => BROWSERS.filter((b) => (LINEAGE[b.id] || []).some(([p]) => p === id)).map((b) => [b.id, LINEAGE[b.id].find(([p]) => p === id)[1]]);

const BASE = { img: 0, forms: 0, tables: 0, font: 0, blink: 0, marquee: 0, js: 0, css: 0, png: 0, css3: 0, webfont: 0, emoji: 0, uni: 0, dark: 0 };
const ALL = { img: 1, forms: 1, tables: 1, font: 1, blink: 0, marquee: 1, js: 1, css: 1, png: 1, css3: 1, webfont: 1, emoji: 1, uni: 1, dark: 1 };
const CAPS = {
  modern: ALL,
  y2014: { ...ALL, dark: 0, emoji: 0 },
  y2012: { ...ALL, dark: 0, emoji: 0, blink: 1 },
  y2008: { ...ALL, dark: 0, emoji: 0, css3: 0, webfont: 0, blink: 1 },
  y2006: { ...ALL, dark: 0, emoji: 0, css3: 0, webfont: 0 },
  ie6: { ...ALL, dark: 0, emoji: 0, css3: 0, png: 0 },
  nn3: { ...BASE, img: 1, forms: 1, tables: 1, font: 1, blink: 1, js: 1, uni: 1 },
  y1996: { ...BASE, img: 1, forms: 1, tables: 1, font: 1 },
  webtv: { ...BASE, img: 1, forms: 1, tables: 1, font: 1, marquee: 1, js: 1 },
  arachne: { ...BASE, img: 1, forms: 1, tables: 1, font: 1 },
  mini: { ...ALL, js: 0, css3: 0, webfont: 0, dark: 0, emoji: 0 },
  y1993: { ...BASE, img: 1, forms: 1 },
  y1992: { ...BASE, img: 1 },
  y1990: { ...BASE },
  text: { ...BASE, forms: 1, uni: 1 },
};
const OVERRIDE = {
  netsurf: { js: 0, marquee: 0 }, amaya: { js: 0 }, cello: { forms: 0 },
  erwise: { img: 0 }, links: { tables: 1 }, linemode: { forms: 0, uni: 0 }, hotjava: { img: 1 },
};
export function capsOf(b) {
  return { ...BASE, ...CAPS[b.caps], ...(OVERRIDE[b.id] || {}) };
}

// ---------- URLs ----------
export const HOSTS = ["home.ice", "w3.ice", "penguin.ice", "search.ice", "news.ice", "wiki.ice", "test.ice", "market.ice"];
/** Sites a running skin serves by itself while it is open (Beaker's hyperdrives, Mighty's meeting room).
 * @type {Record<string, (ctx: any, path: string, q: Record<string, string>) => ({ title: string, html: string, kind: string } | null)>} */
export const LOCAL = {};

export function normalize(input) {
  let s = String(input || "").trim();
  if (!s) return null;
  if (/^(about|newtab):/i.test(s) || s === "newtab") return s.toLowerCase();
  if (/\s/.test(s) || (!/[./]/.test(s) && !isReal(s))) return "search.ice/?q=" + encodeURIComponent(s);
  s = s.replace(/^[a-z]+:\/\//i, "");
  if (!isReal(s)) s = s.replace(/^www\./i, "");
  const i = s.search(/[/?#]/);
  const host = (i < 0 ? s : s.slice(0, i)).toLowerCase();
  const path = i < 0 ? "/" : (s[i] === "/" ? "" : "/") + s.slice(i);
  if (!host.includes(".") && !isReal(host)) return "search.ice/?q=" + encodeURIComponent(s);
  return host + path;
}

export function display(url, modern) {
  if (!url || url.startsWith("about:") || url === "newtab") return url === "newtab" ? "" : url || "";
  return modern ? url.replace(/\/$/, "") : (isReal(url) ? schemeOf(url) + "//" : "http://") + url;
}

function parse(url) {
  const i = url.indexOf("/");
  const host = i < 0 ? url : url.slice(0, i);
  const rest = i < 0 ? "/" : url.slice(i);
  const [path, qs] = rest.split("?");
  const q = Object.fromEntries(new URLSearchParams(qs || ""));
  return { host, path, q };
}

// ---------- small images (inline SVG) ----------
const svg = (w, h, body) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const IMG = {
  berg: svg(48, 48, `<rect width="48" height="48" fill="#cfeaf6"/><rect y="26" width="48" height="22" fill="#1d6f9f"/><path d="M8 26 L20 8 L27 15 L32 10 L41 26Z" fill="#fff" stroke="#7fb6d3"/><path d="M8 26 L41 26 L35 42 L14 44Z" fill="#9fd6ef" opacity=".85"/>`),
  build: svg(120, 40, `<rect width="120" height="40" fill="#ffd400"/><g stroke="#111" stroke-width="7">${Array.from({ length: 10 }, (_, k) => `<line x1="${k * 14 - 10}" y1="44" x2="${k * 14 + 14}" y2="-4"/>`).join("")}</g><rect x="8" y="10" width="104" height="20" fill="#ffd400" stroke="#111" stroke-width="2"/><text x="60" y="24" font-family="Arial,Helvetica,sans-serif" font-weight="bold" font-size="10" text-anchor="middle" fill="#111">UNDER CONSTRUCTION</text>`),
  penguin: svg(64, 64, `<ellipse cx="32" cy="38" rx="18" ry="22" fill="#151a24"/><ellipse cx="32" cy="42" rx="11" ry="16" fill="#fff"/><circle cx="32" cy="18" r="12" fill="#151a24"/><circle cx="27" cy="16" r="3" fill="#fff"/><circle cx="37" cy="16" r="3" fill="#fff"/><circle cx="27.5" cy="16.5" r="1.4"/><circle cx="36.5" cy="16.5" r="1.4"/><path d="M28 22 L36 22 L32 27Z" fill="#ff9f1a"/><ellipse cx="24" cy="61" rx="6" ry="2.5" fill="#ff9f1a"/><ellipse cx="40" cy="61" rx="6" ry="2.5" fill="#ff9f1a"/>`),
  ice: svg(320, 140, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9e4f7"/><stop offset="1" stop-color="#eaf7fd"/></linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c88b8"/><stop offset="1" stop-color="#0b3553"/></linearGradient></defs><rect width="320" height="90" fill="url(#s)"/><rect y="88" width="320" height="52" fill="url(#w)"/><path d="M90 90 L130 40 L150 58 L170 30 L215 90Z" fill="#fff"/><path d="M150 58 L170 30 L180 90 L160 90Z" fill="#d5ecf6"/><path d="M90 90 L215 90 L195 128 L110 134Z" fill="#7cc3e2" opacity=".6"/>`),
  png: svg(48, 48, `<circle cx="24" cy="24" r="20" fill="#2bb673" fill-opacity=".75"/><circle cx="24" cy="24" r="9" fill="#fff" fill-opacity=".9"/>`),
};

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// CP1251 bytes read as Latin-1: how Russian text looked in a browser without the right charset.
function mojibake(s) {
  return [...s].map((ch) => {
    const c = ch.charCodeAt(0);
    if (c >= 0x410 && c <= 0x44f) return String.fromCharCode(c - 0x410 + 0xc0);
    if (c === 0x401) return "\u00a8";
    if (c === 0x451) return "\u00b8";
    return ch;
  }).join("");
}

// ---------- pages ----------
/** Sites a skin serves itself while it runs (Flock's social web): host -> (ctx, path, q, url) => page or null. */
export const skinHosts = {};

export function load(url, ctx) {
  if (isReal(url) && !ctx.failed) return standIn(url, ctx);
  const page = open(url, ctx);
  // In the desktop app the way out of the .ice web stays inside the simulated browser.
  return LIVE ? { ...page, html: page.html.replace(/href="(https?:\/\/[^"]*)"/g, (_, u) => `href="${fromLink(u).replace(/^https?:\/\//, "")}"`) } : page;
}
/** A real page takes the network, and load() must answer at once: the copy this browser has, or a word about it. */
function standIn(url, { b, lang }) {
  const copy = recall(b, url);
  return { kind: "page", stub: true, title: copy?.title ?? url.split(/[/?#]/)[0],
    html: copy?.html ?? `<p>${lang === "ru" ? "Откройте эту страницу во вкладке, чтобы она появилась здесь." : "Open this page in a tab to see it here."}</p>` };
}
function open(url, ctx) {
  const { lang } = ctx;
  const L = (ru, en) => (lang === "ru" ? ru : en);
  ctx.L = L;
  if (url === "newtab") return { title: L("Новая вкладка", "New Tab"), html: newtab(ctx), kind: "newtab" };
  if (url === "about:blank") return { title: "about:blank", html: "", kind: "page" };
  if (url.startsWith("about:")) return { title: "about:", html: about(ctx), kind: "page" };
  const { host, path, q } = parse(url);
  if (host === "tv.ice") return tv(ctx, path, q) || error(ctx, host + path, "404");
  if (host === "market.ice") return market(ctx, path, q, { esc, store }) || error(ctx, host + path, "404");
  const P = { "home.ice": home, "w3.ice": w3, "penguin.ice": penguin, "search.ice": search, "news.ice": news, "wiki.ice": wiki, "test.ice": test }[host] ?? LOCAL[host];
  if (!P && skinHosts[host]) return skinHosts[host](ctx, path, q, url) || error(ctx, host + path, "404");
  if (!P) return error(ctx, host, "dns");
  const r = P(ctx, path, q);
  return r || error(ctx, host + path, "404");
}

function home(c) {
  const { L, b, lang } = c;
  const v = c.sim;
  const sec = [
    ["wiki.ice/", L("Энциклопедия браузеров", "Browser encyclopedia"), L(`Все ${BROWSERS.length} браузеров айсберга, от первого до последнего.`, `All ${BROWSERS.length} browsers on the iceberg, first to last.`)],
    ["wiki.ice/tree", L("Древо браузеров", "The browser family tree"), L("Кто от кого произошёл: движки, форки, наследники.", "Who descends from whom: engines, forks, heirs.")],
    ["news.ice/", L("Ледовые ведомости", "The Ice Gazette"), L("Новости браузеров по годам, с 1989-го.", "Browser news by year since 1989.")],
    ["test.ice/", L("Тест рендеринга", "Rendering test"), L("Что умеет браузер, в котором вы сейчас.", "What the browser you are in can do.")],
    ["penguin.ice/", L("Страничка Пингвина", "Penguin's Home Page"), L("Личная страница 1997 года, с гостевой книгой.", "A 1997 personal page with a guestbook.")],
    ["w3.ice/", L("Проект W3", "The W3 project"), L("Как выглядел веб в 1991 году.", "What the web looked like in 1991.")],
  ];
  // In the desktop app: a door to the real web. These work in the oldest browsers of the iceberg too.
  const out = LIVE ? [
    ["info.cern.ch/", L("Первый сайт в мире", "The first website"), "info.cern.ch"],
    ["wiby.me/", "Wiby", L("Поиск по старому вебу.", "A search engine for the classic web.")],
    ["lite.cnn.com/", "CNN Lite", L("Новости без картинок и скриптов.", "News without pictures and scripts.")],
    ["en.wikipedia.org/wiki/Web_browser", "Wikipedia", L("Статья о браузерах.", "The article on web browsers.")],
  ] : [];
  return { title: L("Льдина: стартовая страница", "The Floe: start page"), html: `
<div class="site floe">
<div class="floe-h"><img src="${IMG.berg}" width="48" height="48" alt="[${L("Льдина", "Floe")}]"><div><h1>${L("Льдина", "The Floe")}</h1><p class="floe-tag">${L("Маленький вымышленный интернет", "A tiny fictional internet")}</p></div></div>
<p>${L("Вы смотрите эту страницу через", "You are viewing this page in")} <b>${esc(v.ver)}</b>, ${v.year}. ${L("Всё, что здесь есть, работает и в самых старых браузерах, просто выглядит по-разному.", "Everything here works even in the oldest browsers; it just looks different.")}</p>
<form class="floe-search" action="search.ice/"><input name="q" size="26" aria-label="${L("Запрос", "Query")}"> <input type="submit" value="${L("Найти", "Search")}"></form>
<table class="floe-grid" cellpadding="6">${sec.map(([u, t, d]) => `<tr><td><a href="${u}"><b>${t}</b></a></td><td>${d}</td></tr>`).join("")}</table>
${out.length ? `<h2>${L("Настоящий интернет", "The real web")}</h2><ul>${out.map(([u, t, d]) => `<li><a href="${u}"><b>${t}</b></a>: ${d}</li>`).join("")}</ul>` : ""}<hr><p class="small">${L("Сайты в этой сети вымышленные. Истории браузеров настоящие.", "The sites on this network are fictional. The browser stories are real.")} <a href="about:">about:</a></p>
</div>` };
}

function w3(c) {
  const { L } = c;
  return { title: "The World Wide Web project", html: `
<div class="site w3">
<h1>World Wide Web</h1>
<p>${L("«WorldWideWeb (W3) это глобальная гипермедийная инициатива по поиску информации, цель которой дать всеобщий доступ к огромной вселенной документов». Так начиналась первая страница в истории, которая жила по адресу info.cern.ch.", "“The WorldWideWeb (W3) is a wide-area hypermedia information retrieval initiative aiming to give universal access to a large universe of documents.” So began the first web page in history, at info.cern.ch.")}</p>
<p>${L("Здесь, на льдине, хранится её памятная копия. Всё, что вам нужно знать о проекте, лежит по ссылкам:", "This floe keeps a memorial copy. Everything you need to know about the project is linked from here:")}</p>
<dl>
<dt><a href="wiki.ice/www">${L("Что такое гипертекст", "What is hypertext")}</a></dt><dd>${L("Первый браузер, он же редактор.", "The first browser, which was also an editor.")}</dd>
<dt><a href="wiki.ice/linemode">${L("Line Mode Browser", "Line Mode Browser")}</a></dt><dd>${L("Веб для любого терминала.", "The web for any terminal.")}</dd>
<dt><a href="wiki.ice/">${L("Программы", "Software products")}</a></dt><dd>${L("Список браузеров для разных платформ.", "A list of browsers for different platforms.")}</dd>
<dt><a href="news.ice/">${L("История", "History")}</a></dt><dd>${L("Хроника проекта.", "A chronicle of the project.")}</dd>
<dt><a href="home.ice/">${L("Льдина", "The Floe")}</a></dt><dd>${L("Стартовая страница этой сети.", "This network's start page.")}</dd>
</dl>
</div>` };
}

function penguin(c, path, q) {
  const { L, caps } = c;
  let book = store.get("ice.guestbook", null) || [
    [L("Морж", "Walrus"), L("Классная страница! Заходи ко мне на льдину номер 7.", "Cool page! Drop by my floe, number 7."), "02.03.1997"],
    [L("Тюлень", "Seal"), L("А где картинки? У меня Lynx...", "Where are the pictures? I'm on Lynx..."), "28.02.1997"],
  ];
  if (q.n || q.m) {
    const d = new Date();
    book = [[(q.n || "?").slice(0, 40), (q.m || "").slice(0, 300), `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.1997`], ...book].slice(0, 20);
    store.set("ice.guestbook", book);
  }
  const visits = store.get("ice.counter", 4180) + 1;
  store.set("ice.counter", visits);
  return { title: L("Страничка Пингвина", "Penguin's Home Page"), html: `
<div class="site gc">
<marquee scrollamount="4">*** ${L("Добро пожаловать на самую холодную страничку в сети!!!", "Welcome to the coolest home page on the net!!!")} ***</marquee>
<center>
<h1><img src="${IMG.penguin}" width="64" height="64" alt="[${L("пингвин", "penguin")}]"> ${L("Страничка Пингвина", "Penguin's Home Page")}</h1>
<p><img src="${IMG.build}" width="120" height="40" alt="[UNDER CONSTRUCTION]"></p>
<p><font color="#ff66cc">${L("Страница строится! Заходите почаще!", "This page is under construction! Come back often!")}</font></p>
</center>
<p>${L("Привет! Меня зовут Пингвин. Я живу на льдине, выхожу в интернет через модем 33.6 и очень не люблю, когда кто-то снимает трубку во время загрузки.", "Hi! I'm Penguin. I live on an ice floe, get online with a 33.6 modem and really hate it when someone picks up the phone during a download.")}</p>
<h2>${L("Мои любимые браузеры", "My favourite browsers")}</h2>
<ul>
<li><a href="wiki.ice/netscape">Netscape Navigator</a> <span class="blink">${L("ЛУЧШИЙ!", "THE BEST!")}</span></li>
<li><a href="wiki.ice/mosaic">NCSA Mosaic</a> (${L("старичок", "the old-timer")})</li>
<li><a href="wiki.ice/ie">Internet Explorer</a> (${L("ну такое", "meh")})</li>
<li><a href="wiki.ice/lynx">Lynx</a> (${L("для хакеров", "for hackers")})</li>
</ul>
<h2>${L("Гостевая книга", "Guestbook")} <span class="blink new">NEW!</span></h2>
${caps.forms ? `<form action="penguin.ice/"><table><tr><td>${L("Имя", "Name")}:</td><td><input name="n" size="20"></td></tr><tr><td>${L("Сообщение", "Message")}:</td><td><input name="m" size="34"></td></tr><tr><td></td><td><input type="submit" value="${L("Записаться", "Sign")}"></td></tr></table></form>` : `<p>[${L("здесь была форма, но ваш браузер не умеет формы", "a form is here, but your browser cannot do forms")}]</p>`}
<dl class="book">${book.map(([n, m, d]) => `<dt><b>${esc(n)}</b> <small>${esc(d)}</small></dt><dd>${esc(m)}</dd>`).join("")}</dl>
<hr>
<center>
<p>${L("Вы посетитель номер", "You are visitor number")} <span class="counter">${String(visits).padStart(6, "0")}</span></p>
<p>[ <a href="w3.ice/">&lt;&lt; ${L("Пред.", "Prev")}</a> | <b>${L("Ледяное кольцо", "Ice Ring")}</b> | <a href="news.ice/">${L("След.", "Next")} &gt;&gt;</a> ]</p>
<p class="small">${L("Лучше всего смотреть в Netscape Navigator 3.0 при разрешении 800x600", "Best viewed in Netscape Navigator 3.0 at 800x600")}<br>${L("Последнее обновление: 14.02.1997", "Last updated: 14.02.1997")}</p>
</center>
</div>` };
}

function searchIndex(lang) {
  return BROWSERS.map((b) => {
    const t = b[lang];
    return { url: "wiki.ice/" + b.id, title: nameOf(b, lang) + " (" + years(b) + ")", text: [nameOf(b, "ru"), nameOf(b, "en"), t.h, ...t.s, ...t.f, field(b, "by", lang), field(b, "eng", lang)].join(" ") , snip: t.h };
  });
}

function search(c, path, q) {
  const { L, lang } = c;
  const query = (q.q || "").trim();
  const form = `<form action="search.ice/" class="ip-form"><input name="q" size="30" value="${esc(query)}" aria-label="${L("Запрос", "Query")}"> <input type="submit" value="${L("Искать", "Search")}"></form>`;
  if (!query) {
    return { title: L("Ледоруб: поиск", "Icepick: search"), html: `<div class="site ip"><h1 class="ip-logo">${L("Ледоруб", "Icepick")}</h1><p>${L("Поиск по всей Льдине.", "Search the whole Floe.")}</p>${form}<p class="small">${L("Попробуйте: netscape, 1993, движок, Opera", "Try: netscape, 1993, engine, Opera")}</p></div>` };
  }
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const pages = [
    { url: "home.ice/", title: L("Льдина: стартовая страница", "The Floe: start page"), text: "льдина floe home start портал portal", snip: L("Стартовая страница сети.", "The network's start page.") },
    { url: "news.ice/", title: L("Ледовые ведомости", "The Ice Gazette"), text: "новости news история history годы years", snip: L("История браузеров по годам.", "Browser history by year.") },
    { url: "test.ice/", title: L("Тест рендеринга", "Rendering test"), text: "тест test css png blink marquee javascript emoji", snip: L("Что умеет ваш браузер.", "What your browser can do.") },
    { url: "penguin.ice/", title: L("Страничка Пингвина", "Penguin's Home Page"), text: "пингвин penguin гостевая guestbook geocities 1997", snip: L("Личная страница 1997 года.", "A 1997 personal page.") },
    { url: "market.ice/", title: L("Ледяной рынок", "Floe Market"), text: "магазин shop market рынок корзина cart buy купить netscape", snip: L("Магазин с корзиной и оплатой.", "A shop with a cart and checkout.") },
    { url: "w3.ice/", title: "World Wide Web", text: "w3 www cern церн первый сайт first site hypertext гипертекст", snip: L("Памятная копия первого сайта.", "A memorial copy of the first website.") },
    ...searchIndex(lang),
  ];
  const hits = pages.map((p) => {
    const hay = (p.title + " " + p.text).toLowerCase();
    let s = 0;
    for (const w of words) { if (!hay.includes(w)) return null; s += p.title.toLowerCase().includes(w) ? 3 : 1; }
    return [s, p];
  }).filter(Boolean).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  return { title: `${query}: ${L("Ледоруб", "Icepick")}`, html: `
<div class="site ip"><h1 class="ip-logo small-logo">${L("Ледоруб", "Icepick")}</h1>${form}
<p class="small">${L("Найдено", "Results")}: ${hits.length}</p>
${hits.length ? `<ol class="hits">${hits.map((h) => `<li><a href="${h.url}">${esc(h.title)}</a><br>${esc(h.snip)}<br><span class="hit-url">http://${h.url}</span></li>`).join("")}</ol>` : `<p>${L("Ничего не нашлось. Попробуйте другое слово.", "Nothing found. Try another word.")}</p>`}
</div>` };
}

function news(c) {
  const { L, lang, sim } = c;
  const items = [
    ...EVENTS.map(([y, ru, en]) => ({ y, t: lang === "ru" ? ru : en })),
    ...BROWSERS.map((b) => ({ y: b.y[0], t: `${L("Выходит", "Release:")} <a href="wiki.ice/${b.id}">${esc(nameOf(b, lang))}</a>. ${esc(b[lang].h)}` })),
    ...BROWSERS.filter((b) => b.y[1]).map((b) => ({ y: b.y[1], t: `${L("Конец пути", "End of the road")}: <a href="wiki.ice/${b.id}">${esc(nameOf(b, lang))}</a>.` })),
  ].sort((a, b) => a.y - b.y);
  const groups = [];
  for (const it of items) { const g = groups[groups.length - 1]; if (g && g.y === it.y) g.list.push(it.t); else groups.push({ y: it.y, list: [it.t] }); }
  const now = groups.filter((g) => g.y <= sim.year).pop();
  return { title: L("Ледовые ведомости", "The Ice Gazette"), html: `
<div class="site gz">
<h1>${L("Ледовые ведомости", "The Ice Gazette")}</h1>
<p class="gz-sub">${L("Хроника браузеров с 1989 года", "A browser chronicle since 1989")}</p>
${now ? `<div class="gz-now"><h2>${L("Свежий номер", "Today's issue")}: ${now.y}</h2><ul>${now.list.map((t) => `<li>${t}</li>`).join("")}</ul></div>` : ""}
<h2>${L("Архив", "Archive")}</h2>
${groups.map((g) => `<h3>${g.y}${g.y > sim.year ? ` <small>(${L("из будущего", "from the future")})</small>` : ""}</h3><ul>${g.list.map((t) => `<li>${t}</li>`).join("")}</ul>`).join("")}
</div>` };
}

function wiki(c, path) {
  const { L, lang } = c;
  const id = path.replace(/^\/|\/$/g, "");
  if (id === "tree") return tree(c);
  if (!id) {
    return { title: L("Энциклопедия браузеров", "Browser encyclopedia"), html: `
<div class="site wk"><h1>${L("Энциклопедия браузеров", "Browser encyclopedia")}</h1>
<p>${L("Все браузеры айсберга по движкам, на которых они работают сейчас или работали в конце.", "Every browser on the iceberg, by the engine it runs on now or ran on at the end.")}</p>
${ENGINES.map((e) => [e, BROWSERS.filter((b) => engineOf(b).id === e.id)]).filter(([, list]) => list.length).map(([e, list]) => `<h2>${esc(lang === "ru" ? e.nameRu : e.name)}</h2><ul>${list.map((b) => `<li><a href="wiki.ice/${b.id}">${esc(nameOf(b, lang))}</a> (${years(b)})</li>`).join("")}</ul>`).join("")}
</div>` };
  }
  const b = byId[id];
  if (!b) return null;
  const t = b[lang];
  const ref = lang === "ru"
    ? `https://ru.wikipedia.org/w/index.php?search=${encodeURIComponent(nameOf(b, "ru") + " браузер")}`
    : `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(b.wiki)}&go=Go`;
  return { title: `${nameOf(b, lang)}: ${L("Энциклопедия", "Encyclopedia")}`, html: `
<div class="site wk"><p class="small"><a href="wiki.ice/">${L("Энциклопедия", "Encyclopedia")}</a> &gt; ${esc(lang === "ru" ? engineOf(b).nameRu : engineOf(b).name)}</p>
<h1>${esc(nameOf(b, lang))}</h1>
<table class="infobox" border="1" cellpadding="4">
<tr><th>${L("Годы", "Years")}</th><td>${years(b)}</td></tr>
<tr><th>${L("Движок", "Engine")}</th><td>${esc(field(b, "eng", lang))}</td></tr>
<tr><th>${L("Создатель", "Made by")}</th><td>${esc(field(b, "by", lang))}</td></tr>
<tr><th>${L("Платформы", "Platforms")}</th><td>${esc(field(b, "os", lang))}</td></tr>
</table>
<p><b>${esc(t.h)}</b></p>
${t.s.map((p) => `<p>${esc(p)}</p>`).join("")}
<h2>${L("Интересно", "Did you know")}</h2>
<ul>${t.f.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
${family(c, b)}
<p class="small"><a href="${ref}" target="_blank" rel="noopener">${L("Статья в Википедии", "Wikipedia article")}</a> (${L("откроется в настоящем браузере", "opens in your real browser")})</p>
</div>` };
}

const link = (id, lang) => `<a href="wiki.ice/${id}">${esc(nameOf(byId[id], lang))}</a>`;
const kind = (k, lang) => KINDS[k][lang];

function family(c, b) {
  const { L, lang } = c;
  const ps = parentsOf(b.id), cs = childrenOf(b.id), ext = EXTERNAL[b.id] || [];
  if (!ps.length && !cs.length && !ext.length) return `<h2>${L("Родословная", "Family")}</h2><p>${L("Ни родителей, ни потомков на айсберге: самостоятельная ветка.", "No parents or children on the iceberg: a branch of its own.")} <a href="wiki.ice/tree">${L("Всё древо", "The whole tree")}</a></p>`;
  const all = descendants(b.id).size;
  return `<h2>${L("Родословная", "Family")}</h2>
${ps.length ? `<p><b>${L("Родители", "Parents")}:</b> ${ps.map(([p, k]) => `${link(p, lang)} (${kind(k, lang)})`).join(", ")}</p>` : ""}
${cs.length ? `<p><b>${L("Потомки", "Children")}:</b> ${cs.map(([ch, k]) => `${link(ch, lang)} (${kind(k, lang)})`).join(", ")}</p>` : ""}
${ext.length ? `<p><b>${L("Не на айсберге", "Not on the iceberg")}:</b> ${ext.map(esc).join(", ")}</p>` : ""}
${all > cs.length ? `<p>${L("Всего потомков на айсберге", "Descendants on the iceberg")}: ${all}</p>` : ""}
<p><a href="wiki.ice/tree">${L("Всё древо браузеров", "The whole family tree")}</a></p>`;
}

// Every browser placed under its first parent; roots are browsers with no parent.
function tree(c) {
  const { L, lang } = c;
  const kids = (id) => BROWSERS.filter((b) => parentsOf(b.id)[0]?.[0] === id);
  const node = (b) => {
    const p = parentsOf(b.id), k = p[0] ? ` <small>(${kind(p[0][1], lang)})</small>` : "";
    const more = p.slice(1).map(([q, kk]) => `${link(q, lang)} (${kind(kk, lang)})`);
    const ch = kids(b.id);
    return `<li>${link(b.id, lang)} ${years(b)}${k}${more.length ? ` <small>${L("ещё", "also")}: ${more.join(", ")}</small>` : ""}${ch.length ? `<ul>${ch.map(node).join("")}</ul>` : ""}</li>`;
  };
  const roots = BROWSERS.filter((b) => !parentsOf(b.id).length).sort((a, b) => descendants(b.id).size - descendants(a.id).size || a.y[0] - b.y[0]);
  return { title: L("Древо браузеров", "Browser family tree"), html: `
<div class="site wk tree"><p class="small"><a href="wiki.ice/">${L("Энциклопедия", "Encyclopedia")}</a></p>
<h1>${L("Древо браузеров", "Browser family tree")}</h1>
<p>${L("Каждый браузер стоит под главным родителем. В скобках вид связи: движок, код, форк, преемник, те же люди или идеи. Остальные родители указаны после слова «ещё».", "Each browser sits under its main parent. In brackets is the kind of link: engine, code, fork, successor, same people or ideas. Other parents follow “also”.")}</p>
<ul>${roots.map(node).join("")}</ul>
</div>` };
}

function test(c) {
  const { L, caps, lang } = c;
  const yes = `<b class="ok">${L("да", "yes")}</b>`, no = `<b class="no">${L("нет", "no")}</b>`;
  const ru = L("Привет, мир", "Привет, мир");
  const rows = [
    [L("Гиперссылки", "Hyperlinks"), `<a href="test.ice/">${L("это ссылка", "this is a link")}</a>`, 1],
    [L("Картинки в тексте", "Inline images"), `<img src="${IMG.berg}" width="32" height="32" alt="[IMG]">`, caps.img],
    [L("Формы", "Forms"), caps.forms ? `<input size="10" value="${L("текст", "text")}" aria-label="demo">` : "[FORM]", caps.forms],
    [L("Таблицы", "Tables"), `<table border="1" cellpadding="2"><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr></table>`, caps.tables],
    [L("Цвет и шрифт (&lt;font&gt;)", "Colour and face (&lt;font&gt;)"), `<font color="#cc0000" face="Arial">${L("красный текст", "red text")}</font>`, caps.font],
    ["&lt;blink&gt;", `<span class="blink">${L("мигаю", "blinking")}</span>`, caps.blink],
    ["&lt;marquee&gt;", `<marquee scrollamount="3" style="width:9em">${L("бегущая строка", "scrolling text")}</marquee>`, caps.marquee],
    ["JavaScript", `<span data-clock>${L("(не выполняется)", "(not running)")}</span>`, caps.js],
    ["CSS", `<span class="t-css">${L("оформлено стилями", "styled with CSS")}</span>`, caps.css],
    [L("Прозрачность PNG", "PNG transparency"), `<span class="t-png"><img src="${IMG.png}" width="32" height="32" alt="[PNG]"></span>`, caps.png],
    [L("Скругления и тени", "Rounded corners, shadows"), `<span class="t-css3">${L("кнопка", "button")}</span>`, caps.css3],
    [L("Веб-шрифты", "Web fonts"), `<span class="t-font">Unbounded</span>`, caps.webfont],
    [L("Эмодзи", "Emoji"), caps.emoji ? "🧊🐧" : "\u25a1\u25a1", caps.emoji],
    [L("Кириллица", "Cyrillic"), caps.uni ? ru : mojibake(ru), caps.uni],
    [L("Тёмная тема", "Dark mode"), caps.dark ? L("следует за системой", "follows the system") : L("только светлая", "light only"), caps.dark],
  ];
  return { title: L("Тест рендеринга", "Rendering test"), js: "clock", html: `
<div class="site tst"><h1>${L("Тест рендеринга", "Rendering test")}</h1>
<p>${L("Одна и та же страница в разных браузерах. Результат зависит от года и движка.", "The same page in different browsers. The result depends on the year and the engine.")}</p>
<table border="1" cellpadding="6" class="tst-t"><tr><th>${L("Что проверяем", "Feature")}</th><th>${L("Пример", "Sample")}</th><th>${L("Есть?", "Works?")}</th></tr>
${rows.map(([n, d, ok]) => `<tr><td>${n}</td><td>${d}</td><td>${ok ? yes : no}</td></tr>`).join("")}
</table>
<p class="small">${L("Итого", "Score")}: ${rows.filter((r) => r[2]).length} / ${rows.length}</p>
</div>` };
}

function about(c) {
  const { L, b, lang, sim } = c;
  return `<div class="site ab"><h1>${esc(sim.ver)}</h1><p>${esc(nameOf(b, lang))}, ${years(b)}</p>
<p>${L("Движок", "Engine")}: ${esc(field(b, "eng", lang))}<br>${L("Создатель", "Made by")}: ${esc(field(b, "by", lang))}</p>
<p>${L("Это симуляция интерфейса для «Айсберга браузеров». Внутри работает вымышленная сеть .ice.", "This is a recreation of the interface for the Browser Iceberg. Inside runs the fictional .ice network.")}</p>
<p><a href="wiki.ice/${b.id}">${L("Подробнее в энциклопедии", "More in the encyclopedia")}</a></p></div>`;
}

function error(c, where, kind) {
  const { L, sim, b } = c;
  const real = !LIVE && kind === "dns" && !/\.ice$/.test(where.split("/")[0]);
  const host = esc(where.split("/")[0]);
  const y = sim.year;
  let head, body;
  if (b.sim.desk === "terminal") { head = "Alert!"; body = L(`Не удаётся открыть документ: ${host}`, `Unable to access document: ${host}`); }
  else if (y < 1996) { head = kind === "dns" ? "Error" : "Error 404"; body = kind === "dns" ? L(`Не удалось найти хост ${host}.`, `Could not find host ${host}.`) : L("Не найдено: файл не существует или защищён от чтения.", "Not found: file doesn't exist or is read-protected."); }
  else if (y < 2005) { head = L("Не удаётся отобразить страницу", "The page cannot be displayed"); body = L(`Сервер ${host} не найден. Проверьте, правильно ли набран адрес.`, `The server ${host} could not be found. Check that the address is spelled correctly.`); }
  else if (c.failed && !/NAME_NOT_RESOLVED/.test(c.failed)) { head = L("Не удаётся получить доступ к сайту", "This site can't be reached"); body = L(`Сайт ${host} не ответил.`, `${host} did not answer.`); }
  else { head = L("Не удаётся получить доступ к сайту", "This site can't be reached"); body = L(`Не удалось найти IP-адрес сервера ${host}.`, `${host}'s server IP address could not be found.`); }
  return { title: head, kind: "error", html: `<div class="site err"><h1>${head}</h1><p>${body}</p>${c.failed ? `<p><small>${esc(c.failed)}</small></p>` : ""}${real ? `<p>${L("В этой симуляции нет настоящего интернета, только сеть .ice.", "There is no real internet in this simulation, only the .ice network.")} <a href="https://${host}/" target="_blank" rel="noopener">${L(`Открыть ${host} по-настоящему`, `Open ${host} for real`)}</a></p>` : ""}<p><a href="home.ice/">${L("На стартовую", "Go to the start page")}</a> · <a href="wiki.ice/">${L("Энциклопедия", "Encyclopedia")}</a></p></div>` };
}

// ---------- new tab pages of modern browsers ----------
const TILES = [["home.ice/", "Льдина", "Floe"], ["wiki.ice/", "Энциклопедия", "Wiki"], ["news.ice/", "Ведомости", "Gazette"], ["test.ice/", "Тест", "Test"], ["penguin.ice/", "Пингвин", "Penguin"], ["w3.ice/", "W3", "W3"]];
function newtab(c) {
  const { L, b, lang } = c;
  const v = b.ui.v || b.ui.app;
  const tiles = `<div class="nt-tiles">${TILES.map(([u, ru, en]) => `<a class="nt-tile" href="${u}"><span class="nt-ic">${(lang === "ru" ? ru : en).slice(0, 1)}</span><span>${lang === "ru" ? ru : en}</span></a>`).join("")}</div>`;
  const box = (ph) => `<form class="nt-search" action="search.ice/"><input name="q" placeholder="${ph}" aria-label="${ph}"></form>`;
  const searchPh = L("Искать в Ледорубе или ввести адрес", "Search Icepick or type a URL");
  const blocked = store.get("ice.brave", 0);
  const greet = {
    chrome: `<div class="nt-brand">Ледоруб</div>${box(searchPh)}${tiles}`,
    edge: `${box(L("Поиск в Интернете", "Search the web"))}${tiles}<p class="nt-cap">${L("Фото дня: айсберг у берегов Гренландии", "Photo of the day: an iceberg off Greenland")}</p>`,
    brave: `<div class="nt-stats"><div><b>${blocked}</b><span>${L("трекеров и рекламы заблокировано", "trackers and ads blocked")}</span></div><div><b>${Math.round(blocked * 0.05 * 10) / 10} ${L("с", "s")}</b><span>${L("времени сэкономлено", "time saved")}</span></div></div>${box(searchPh)}${tiles}`,
    yandex: `${box(L("Найдётся всё", "Find anything"))}<div class="nt-alice"><span class="nt-orb"></span>${L("Алиса в симуляции не разговаривает, но плитки работают", "Alice is quiet in this simulation, but the tiles work")}</div>${tiles}`,
    opera: `${box(searchPh)}${tiles}`,
    vivaldi: `${box(searchPh)}${tiles}`,
    firefox: `<div class="nt-brand ff">Firefox</div>${box(searchPh)}${tiles}`,
    tor: `<div class="nt-onion"><span class="nt-orb"></span><h2>${L("Исследуйте приватно", "Explore privately")}</h2><p>${L("Вы подключены к сети Tor (понарошку).", "You are connected to the Tor network (pretend).")}</p></div>${box(L("Поиск в Ледорубе", "Search with Icepick"))}`,
    safari: `<h3 class="nt-h">${L("Избранное", "Favourites")}</h3>${tiles}<h3 class="nt-h">${L("Отчёт о конфиденциальности", "Privacy Report")}</h3><p class="nt-cap">${L("Safari не дал трекерам составить ваш профиль.", "Safari prevented trackers from profiling you.")}</p>`,
    arc: `<div class="nt-arc"><p>${L("В Arc нет привычной новой вкладки: нажмите на адрес в боковой панели и введите запрос.", "Arc has no classic new tab: click the address in the sidebar and type.")}</p>${box(searchPh)}${tiles}</div>`,
    ladybird: `<div class="nt-lb"><h2>Ladybird</h2>${box(searchPh)}${tiles}</div>`,
    amigo: `${box(L("Поиск Mail.Ru", "Mail.Ru search").replace("Mail.Ru", L("Ледоруба", "Icepick")))}${tiles}`,
    opera12: `<h2 class="nt-h">Speed Dial</h2>${tiles}`,
    dia: `<div class="nt-dia"><h2>${L("Чем помочь?", "How can I help?")}</h2>${box(L("Спросите или введите адрес", "Ask anything or type a URL"))}${tiles}</div>`,
    zen: `<div class="nt-lb">${box(searchPh)}${tiles}</div>`,
    qute: `<pre class="nt-qute">${L("o  открыть адрес\nf  подсказки для ссылок\nH  назад   L  вперёд\nr  обновить\n:  команда", "o  open a URL\nf  link hints\nH  back   L  forward\nr  reload\n:  command")}</pre>${tiles}`,
  }[v] || `${box(searchPh)}${tiles}`;
  return `<div class="nt nt-${v}">${greet}</div>`;
}

export function bumpBrave() { store.set("ice.brave", store.get("ice.brave", 0) + 3 + Math.floor(Math.random() * 9)); }

// ---------- tv.ice: a video site of 2010 whose player needs the Flash plugin ----------
// Browsers that cannot run Flash show the plugin box; Skyfire finds [data-swf] and converts the video.
export const TV = [
  { id: "calving", ru: "Айсберг откалывается от ледника", en: "An iceberg calves off a glacier", len: 42, by: ["Нерпа", "Ringed Seal"], views: 48210 },
  { id: "penguin", ru: "Пингвин танцует под модем", en: "Penguin dances to a dial-up modem", len: 65, by: ["Пингвин", "Penguin"], views: 131877 },
  { id: "race", ru: "Морж против улитки: гонка загрузок", en: "Walrus vs snail: a download race", len: 58, by: ["Морж", "Walrus"], views: 9120 },
  { id: "aurora", ru: "Северное сияние над льдиной", en: "Northern lights over the floe", len: 90, by: ["Нарвал", "Narwhal"], views: 27654 },
  { id: "w3", ru: "Как выглядела первая веб-страница", en: "What the first web page looked like", len: 75, by: ["Тюлень", "Seal"], views: 15302 },
];
export const tvLen = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export function tvThumb(id) {
  const w = 160, h = 120;
  const S = {
    calving: `<rect width="160" height="70" fill="#a9d6ee"/><rect y="70" width="160" height="50" fill="#1f6d9a"/><path d="M0 70V28l26-6 18 10 20-14 22 8v44z" fill="#f4fbff" stroke="#9cc8de"/><path d="M92 70l10-26 14 6-4 20z" fill="#dff2fb"/><path d="M96 82h20M88 92h34" stroke="#cfeaf8" stroke-width="2"/>`,
    penguin: `<rect width="160" height="120" fill="#ffd34d"/><circle cx="80" cy="62" r="44" fill="#ff8a3d"/><ellipse cx="80" cy="74" rx="20" ry="26" fill="#151a24"/><ellipse cx="80" cy="79" rx="12" ry="18" fill="#fff"/><circle cx="80" cy="46" r="13" fill="#151a24"/><circle cx="75" cy="44" r="3" fill="#fff"/><circle cx="85" cy="44" r="3" fill="#fff"/><path d="M76 51h8l-4 5z" fill="#ff9f1a"/><path d="M58 70l-12-14M102 70l12-14" stroke="#151a24" stroke-width="6" stroke-linecap="round"/>`,
    race: `<rect width="160" height="120" fill="#e9f1e3"/><rect x="14" y="88" width="132" height="10" rx="5" fill="#c9d6c0"/><rect x="14" y="88" width="94" height="10" rx="5" fill="#4fa34a"/><ellipse cx="54" cy="58" rx="30" ry="20" fill="#8a5a3c"/><path d="M40 70v10M50 72v10" stroke="#f2ead8" stroke-width="4"/><circle cx="118" cy="66" r="12" fill="#c58f3d"/><path d="M106 76h26" stroke="#7d6b4e" stroke-width="5" stroke-linecap="round"/>`,
    aurora: `<rect width="160" height="120" fill="#06122a"/><path d="M0 60C30 20 60 70 90 30s50 10 70-10v40C130 70 100 40 70 70S20 50 0 90z" fill="#3ff2a0" opacity=".55"/><path d="M0 40C40 10 70 50 110 20s40 0 50-10v20C130 40 100 30 70 50S20 40 0 60z" fill="#8a7dff" opacity=".45"/><rect y="96" width="160" height="24" fill="#dfe9f5"/>`,
    w3: `<rect width="160" height="120" fill="#fff"/><text x="12" y="28" font-family="Times New Roman, serif" font-size="16" font-weight="bold">World Wide Web</text><path d="M12 44h120M12 56h96M12 68h128M12 80h80M12 92h110" stroke="#0000ee" stroke-width="3"/>`,
  };
  return svg(w, h, S[id] || S.calving);
}
const PLUG = svg(40, 40, `<path d="M8 12h8a4 4 0 1 1 8 0h8v8a4 4 0 1 0 0 8v8H8v-8a4 4 0 1 1 0-8z" fill="#9aa3ad"/>`);
function tv(c, path, q) {
  const { L } = c;
  const name = L("Льдина ТВ", "Floe TV");
  const head = `<p class="tv-top"><a href="tv.ice/"><b>${name}</b></a> <span class="small">${L("видео со всех льдин", "videos from every floe")}</span></p>`;
  const card = (v) => `<li class="tv-card"><a href="tv.ice/watch?v=${v.id}"><img src="${tvThumb(v.id)}" width="120" height="90" alt="[${esc(L(v.ru, v.en))}]"></a><div><a href="tv.ice/watch?v=${v.id}"><b>${esc(L(v.ru, v.en))}</b></a><br><span class="small">${tvLen(v.len)} &middot; ${esc(L(...v.by))} &middot; ${v.views.toLocaleString(L("ru-RU", "en-US"))} ${L("просмотров", "views")}</span></div></li>`;
  if (path === "/" || path === "") {
    return { title: name, html: `<div class="site tv">${head}<h1>${L("Популярное", "Most popular")}</h1><ul class="tv-list">${[...TV].sort((a, b) => b.views - a.views).map(card).join("")}</ul><p class="small">${L("Плеер сайта сделан на Flash.", "The site's player is built with Flash.")}</p></div>` };
  }
  if (path !== "/watch") return null;
  const v = TV.find((x) => x.id === q.v);
  if (!v) return null;
  const more = TV.filter((x) => x !== v);
  return { title: `${L(v.ru, v.en)}: ${name}`, html: `<div class="site tv">${head}<h1>${esc(L(v.ru, v.en))}</h1>
<div class="tv-swf" data-swf="${v.id}" data-len="${v.len}"><img src="${tvThumb(v.id)}" width="320" height="240" alt=""><span class="tv-plug"><img src="${PLUG}" width="40" height="40" alt="[${L("плагин", "plug-in")}]"><span>${L("Для этого видео нужен Flash Player.", "You need Flash Player to watch this video.")}</span></span></div>
<p class="small">${tvLen(v.len)} &middot; ${L("загрузил", "uploaded by")} ${esc(L(...v.by))} &middot; ${v.views.toLocaleString(L("ru-RU", "en-US"))} ${L("просмотров", "views")}</p>
<h2>${L("Ещё видео", "More videos")}</h2><ul class="tv-list">${more.map(card).join("")}</ul></div>` };
}
