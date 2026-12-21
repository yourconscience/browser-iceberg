<!--
  Flock 2.0 (2008), "the social web browser", on Windows XP. The Firefox 3 window in Flock's light
  theme: menu bar with the throbber, the round Back and Forward, Reload, Stop, Home, the big star
  for Favorites, the address bar with the feed and media icons, the search box; Flock's own
  toolbar (My World, People, Media, Feeds, Accounts, Web Clipboard, Blog, Uploader) followed by
  the Favorites; tabs under the toolbars with a + at the right. What Flock was known for works on
  the .ice web, with made-up social services (flock/social.svelte.ts): the People sidebar with your
  friends' updates and links dropped on a friend, the media bar of photos and videos, the blog
  editor with "Blog This", the Web Clipboard, My World as the start page, the Uploader.
-->
<script lang="ts">
  import { onDestroy } from "svelte";
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { load, skinHosts } from "$lib/web/web.js";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, savePage, printPage, copySelection, type Menu, type MenuItem } from "$sim/parts/menus";
  import RWin from "$sim/skins/retro/parts/RWin.svelte";
  import WinCascade from "$sim/skins/retro/parts/WinCascade.svelte";
  import type { Cascade } from "$sim/skins/retro/win.svelte";
  import { os, dragBy, type Rect } from "$sim/skins/retro/os.svelte";
  import { XP } from "$sim/skins/retro/glyphs";
  import "$sim/skins/retro/retro.css";
  import { Social, SOCIAL_HOSTS, SERVICES, MY_PICS, photo, type Service } from "./flock/social.svelte";
  import { type Fk, type Side, type ClipIn, DT } from "./flock/api";
  import FkSide from "./flock/FkSide.svelte";
  import FkWorld from "./flock/FkWorld.svelte";
  import FkBlog from "./flock/FkBlog.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const WORLD = "about:myworld";

  // ---------- the social web, served while Flock runs ----------
  // svelte-ignore state_referenced_locally
  const so = new Social(sim);
  type Serve = (c: unknown, p: string, q: unknown, url: string) => { title: string; html: string } | null;
  const hosts = skinHosts as Record<string, Serve>;
  for (const h of SOCIAL_HOSTS) hosts[h] = (_c, _p, _q, url) => so.page(url);
  onDestroy(() => { for (const h of SOCIAL_HOSTS) delete hosts[h]; });

  // ---------- settings ----------
  interface Cfg { home: string; newTab: "world" | "blank"; flockbar: boolean; favbar: boolean; status: boolean; side: Side | null; media: boolean; engine: "icepick" | "wiki" | "snaps" }
  const DEF: Cfg = { home: WORLD, newTab: "world", flockbar: true, favbar: true, status: true, side: null, media: false, engine: "icepick" };
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ ...DEF, ...sim.getState("cfg", {}) });
  function set(p: Partial<Cfg>) { Object.assign(cfg, p); sim.setState("cfg", $state.snapshot(cfg)); sim.homeUrl = cfg.home; }
  // svelte-ignore state_referenced_locally
  sim.start = cfg.home;
  // svelte-ignore state_referenced_locally
  sim.homeUrl = cfg.home;
  const newTabUrl = () => (cfg.newTab === "world" ? WORLD : "about:blank");

  const isWeb = (u: string) => !!u && !u.startsWith("about:") && u !== "newtab" && !u.startsWith("view-source:");
  const hostOf = (u: string) => u.replace(/^view-source:/, "").split(/[/?#]/)[0];
  const web = $derived(isWeb(sim.url));
  const FEED_HOSTS = ["news.ice", "chirp.ice", "floeblog.ice"];
  const feedHere = $derived(web && FEED_HOSTS.includes(hostOf(sim.url)) && !sim.tab?.busy ? hostOf(sim.url) + "/" : "");
  const mediaHere = $derived.by(() => { const s = web && !sim.tab?.busy ? (({ "snaps.ice": "snaps", "reel.ice": "reel" }) as Record<string, Service>)[hostOf(sim.url)] : undefined; return s && so.accounts[s] ? s : null; });

  // ---------- notices ----------
  let note = $state("");
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  function toast(msg: string) { note = msg; clearTimeout(noteTimer); noteTimer = setTimeout(() => (note = ""), 2800); }
  onDestroy(() => clearTimeout(noteTimer));

  // ---------- what the parts share ----------
  function open(url: string, tab = false) { if (tab) sim.newTab(url); else sim.go(url); if (compact && cfg.side) set({ side: null }); }
  function feed(url: string) {
    if (url === "floeblog.ice/") return so.posts.map((p) => ({ t: p.title, u: "floeblog.ice/" })).filter((x, i, a) => a.findIndex((y) => y.t === x.t) === i);
    const p = load(url, { b, lang: sim.lang, caps: sim.caps, sim: b.sim }) as { html?: string };
    const d = new DOMParser().parseFromString(p.html ?? "", "text/html");
    const out = [...d.querySelectorAll("li")].map((li) => ({ t: (li.textContent ?? "").replace(/\s+/g, " ").trim(), u: li.querySelector("a")?.getAttribute("href") ?? "" })).filter((x) => x.t && x.u);
    return out.filter((x, i) => out.findIndex((y) => y.u === x.u && y.t === x.t) === i).slice(0, 12);
  }
  let blogOpen = $state(false);
  // svelte-ignore state_referenced_locally
  const fk: Fk = {
    sim, so, open, toast, feed,
    side: (id) => set({ side: id }),
    toggle: (id) => set({ side: cfg.side === id ? null : id }),
    share(friend, c) {
      so.send(friend, c.kind === "text" ? c.text ?? c.title : c.title, c.url || undefined);
      toast(T(`Отправлено: ${so.name(friend)}`, `Sent to ${so.name(friend)}`));
      if (sim.url === `pals.ice/u/${friend}`) sim.reload();
    },
    blog(c?: ClipIn) {
      if (c) { const html = c.kind === "image" && c.img ? `<p><img src="${c.img}" alt="" width="240"></p>` : c.kind === "text" ? `<blockquote>${(c.text ?? c.title).replace(/</g, "&lt;")}</blockquote>` : ""; so.draft.html += html + (c.url ? `<p><a href="${c.url}">${(c.title || c.url).replace(/</g, "&lt;")}</a></p>` : ""); if (!so.draft.title && c.title) so.draft.title = c.title; so.save(); }
      blogOpen = true;
    },
    media(s) { if (cfg.media && stream === s) set({ media: false }); else { stream = s; set({ media: true }); } },
    subscribe(url) { if (!so.feeds.includes(url)) { so.feeds = [...so.feeds, url]; so.save(); toast(T("Вы подписались на ленту", "Subscribed to the feed")); } set({ side: "feeds" }); },
  };
  // the page as a clip, for Blog This, Add to Web Clipboard and sharing
  const pageClip = (): ClipIn => ({ kind: "link", title: sim.tab?.title || display(sim.url, false), url: sim.url });

  // ---------- media bar ----------
  let stream = $state<string>("snaps");
  let mq = $state("");
  let strip = $state<HTMLDivElement>();
  // The arrows page through the strip and grey out at its ends.
  let sx = $state(0), smax = $state(0);
  const measure = () => { if (strip) { sx = strip.scrollLeft; smax = strip.scrollWidth - strip.clientWidth; } };
  $effect(() => { void mItems.length; void cfg.media; if (strip) requestAnimationFrame(measure); });
  const connected = $derived((["snaps", "reel"] as Service[]).filter((s) => so.accounts[s]));
  const allMedia = $derived(connected.flatMap((s) => so.media(s).map((m) => ({ m, s }))));
  const mItems = $derived(stream === "search" ? allMedia.filter((x) => T(x.m.ru, x.m.en).toLowerCase().includes(mq.trim().toLowerCase())) : allMedia.filter((x) => x.s === stream));
  const needLogin = $derived(stream === "snaps" || stream === "reel" ? !so.accounts[stream] : !connected.length);
  const mediaUrl = (s: string, n: number) => `${s}.ice/${s === "reel" ? "v" : "photo"}/${n}`;

  // ---------- location, search, favorites ----------
  let loc = $state("");
  let typing = $state(false);
  let locEl = $state<HTMLInputElement>();
  let searchEl = $state<HTMLInputElement>();
  $effect(() => { const u = sim.url; if (!typing) loc = u === "about:blank" || u === WORLD ? "" : display(u, false); });
  const sugg = $derived(typing && loc.trim() ? [...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()].filter((v) => (v.url + " " + v.title).toLowerCase().includes(loc.trim().replace(/^https?:\/\//, "").toLowerCase())).slice(0, 6) : []);
  function go(e?: Event) { e?.preventDefault(); typing = false; if (loc.trim()) sim.go(loc.trim()); locEl?.blur(); }
  let sq = $state("");
  const ENGINES = $derived([["icepick", T("Ледоруб", "Icepick")], ["wiki", T("Энциклопедия", "Encyclopedia")], ["snaps", T("Snaps: фото", "Snaps photos")]] as [Cfg["engine"], string][]);
  function search(q = sq) {
    const s = q.trim();
    if (!s) return;
    if (cfg.engine === "wiki") { const hit = BROWSERS.find((x) => [nameOf(x, "ru"), nameOf(x, "en")].some((n) => n.toLowerCase() === s.toLowerCase())); sim.go(hit ? "wiki.ice/" + hit.id : "search.ice/?q=" + encodeURIComponent(s)); }
    else if (cfg.engine === "snaps") { mq = s; stream = "search"; set({ media: true }); }
    else sim.go("search.ice/?q=" + encodeURIComponent(s));
  }
  let favPop = $state<{ title: string; url: string; isNew: boolean } | null>(null);
  function star() {
    if (!web) return;
    const url = sim.url, isNew = !sim.isBookmarked(url);
    if (isNew) sim.toggleBookmark(url, sim.tab?.title || display(url, false));
    favPop = { title: sim.bookmarks.find((x) => x.url === url)?.title ?? "", url, isNew };
  }
  function favDone() {
    const f = favPop;
    favPop = null;
    if (!f || !sim.isBookmarked(f.url)) return;
    const cur = sim.bookmarks.find((x) => x.url === f.url);
    if (cur && f.title.trim() && cur.title !== f.title.trim()) { sim.toggleBookmark(f.url); sim.toggleBookmark(f.url, f.title.trim()); }
  }

  // ---------- popups: context menus, history lists ----------
  let root = $state<HTMLDivElement>();
  let ctx = $state<{ x: number; y: number; items: Cascade[] } | null>(null);
  function popAt(e: MouseEvent, items: Cascade[], below = false) {
    e.preventDefault();
    const r = root!.getBoundingClientRect(), k = r.width / root!.offsetWidth || 1;
    const t = (e.currentTarget as HTMLElement).getBoundingClientRect();
    ctx = below ? { items, x: (t.left - r.left) / k, y: (t.bottom - r.top) / k } : { items, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  $effect(() => {
    if (!ctx && !favPop) return;
    const away = (e: PointerEvent) => { const el = e.target as Element; if (!el.closest?.(".ctx")) ctx = null; if (!el.closest?.(".fav, .star")) favDone(); };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  function histItems(): Cascade[] {
    const t = sim.tab;
    if (!t) return [];
    return t.h.map((u, i) => ({ i, u })).reverse().slice(0, 14).map(({ i, u }) => ({ label: u === WORLD ? T("Мой мир", "My World") : sim.visits.find((v) => v.url === u)?.title || display(u, false), checked: i === t.i, act: () => { t.i = i; sim.load(); } }));
  }
  const friendsMenu = (c: () => ClipIn): Cascade[] => (so.friends.length ? so.friends.map((f) => ({ label: so.name(f), act: () => fk.share(f.id, c()) })) : [{ label: T("Нет подключённых друзей", "No friends connected"), disabled: true }]);
  function pageMenu(e: MouseEvent) {
    const el = e.target as Element;
    if (!el.closest(".vp") || el.closest("input, textarea")) return;
    const a = el.closest(".vp a[href]") as HTMLAnchorElement | null, img = el.closest(".vp img") as HTMLImageElement | null;
    const href = a?.getAttribute("href") ?? "", url = href && !/^https?:/.test(href) ? normalize(href) ?? href : "";
    const sel = getSelection()?.toString().trim() ?? "";
    const items: Cascade[] = [];
    if (img) {
      const c: ClipIn = { kind: "image", title: img.alt || sim.tab?.title || "", url: url || sim.url, img: img.src };
      items.push({ label: T("Добавить картинку в веб-буфер", "Add Image to Web Clipboard"), act: () => { so.clip(c); toast(T("Добавлено в веб-буфер", "Added to the Web Clipboard")); } }, { label: T("Написать о картинке в блог", "Blog This Image"), act: () => fk.blog(c) }, { label: T("Отправить картинку другу", "Send Image to Friend"), items: friendsMenu(() => c) }, { label: "", sep: true });
    }
    if (url) {
      const c: ClipIn = { kind: "link", title: a?.textContent?.trim() || display(url, false), url };
      items.push({ label: T("Открыть в новой вкладке", "Open Link in New Tab"), act: () => sim.newTab(url) }, { label: T("Копировать адрес ссылки", "Copy Link Location"), act: () => navigator.clipboard?.writeText(display(url, false)).catch(() => {}) }, { label: "", sep: true },
        { label: T("Добавить ссылку в веб-буфер", "Add Link to Web Clipboard"), act: () => { so.clip(c); toast(T("Добавлено в веб-буфер", "Added to the Web Clipboard")); } }, { label: T("Написать о ссылке в блог", "Blog This Link"), act: () => fk.blog(c) }, { label: T("Отправить ссылку другу", "Send Link to Friend"), items: friendsMenu(() => c) });
    } else if (sel) {
      const c: ClipIn = { kind: "text", title: sim.tab?.title || "", url: sim.url, text: sel };
      items.push({ label: T("Копировать", "Copy"), act: copySelection }, { label: T(`Искать «${sel.slice(0, 20)}»`, `Search for "${sel.slice(0, 20)}"`), act: () => search(sel) }, { label: "", sep: true },
        { label: T("Добавить выделенное в веб-буфер", "Add Selection to Web Clipboard"), act: () => { so.clip(c); toast(T("Добавлено в веб-буфер", "Added to the Web Clipboard")); } }, { label: T("Написать в блог", "Blog This"), bold: true, act: () => fk.blog(c) }, { label: T("Отправить другу", "Send to Friend"), items: friendsMenu(() => c) });
    } else if (!img) {
      items.push({ label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, { label: "", sep: true },
        { label: T("Добавить в избранное", "Favorite This Page"), disabled: !web, act: star }, { label: T("Написать о странице в блог", "Blog This Page"), disabled: !web, act: () => fk.blog(pageClip()) },
        { label: T("Добавить страницу в веб-буфер", "Add Page to Web Clipboard"), disabled: !web, act: () => { so.clip(pageClip()); toast(T("Добавлено в веб-буфер", "Added to the Web Clipboard")); } }, { label: T("Отправить страницу другу", "Send Page to Friend"), disabled: !web, items: friendsMenu(pageClip) }, { label: "", sep: true },
        { label: T("Выделить всё", "Select All"), act: () => sim.selectAll() }, { label: T("Исходный код страницы", "View Page Source"), disabled: !web, act: () => sim.newTab("view-source:" + sim.url) });
    }
    popAt(e, items);
  }
  // Dragging from a page carries what was dragged for the sidebars and the blog editor.
  function pageDrag(e: DragEvent) {
    const n = e.target as Node, el = (n.nodeType === 3 ? n.parentElement : n) as Element | null;
    if (!el || !e.dataTransfer) return;
    const a = el.closest("a[href]"), img = el.closest("img") as HTMLImageElement | null;
    const href = a?.getAttribute("href") ?? "", url = href && !/^https?:/.test(href) ? normalize(href) ?? href : "";
    let c: ClipIn | null = null;
    if (img) c = { kind: "image", title: img.alt || sim.tab?.title || "", url: url || sim.url, img: img.src };
    else if (url) c = { kind: "link", title: a?.textContent?.trim() || display(url, false), url };
    else { const s = getSelection()?.toString().trim(); if (s) c = { kind: "text", title: sim.tab?.title || "", url: sim.url, text: s }; }
    if (c) e.dataTransfer.setData(DT, JSON.stringify(c));
  }

  // ---------- tabs ----------
  const titleOf = (t: (typeof sim.tabs)[number]) => { const u = t.h[t.i] ?? ""; return u === WORLD ? T("Мой мир", "My World") : u === "about:blank" ? T("(Без названия)", "(Untitled)") : t.busy && !t.title ? T("Загрузка...", "Loading...") : t.title || display(u, false); };
  // My World is the browser's own page: its tab and taskbar button carry its name, and it stays on
  // screen while the next page loads, as any page would.
  type WorldPage = Page & { fkWorld?: boolean };
  $effect(() => { const n = T("Мой мир", "My World"); for (const t of sim.tabs) if ((t.h[t.i] ?? "") === WORLD && !t.busy && t.page) { if (t.title !== n) t.title = n; if (!(t.page as WorldPage).fkWorld) (t.page as WorldPage).fkWorld = true; } });
  const showWorld = $derived(sim.url === WORLD || (!!sim.tab?.busy && !!(sim.page as WorldPage | null)?.fkWorld));
  function closeTab(i = sim.ti) { if (sim.tabs.length === 1) { sim.go(newTabUrl()); return; } sim.closeTab(i); }
  const tabMenu = (i: number): Cascade[] => [
    { label: T("Новая вкладка", "New Tab"), act: () => sim.newTab(newTabUrl()) }, { label: "", sep: true },
    { label: T("Обновить вкладку", "Reload Tab"), act: () => { sim.switchTab(i); sim.reload(); } },
    { label: T("Закрыть другие вкладки", "Close Other Tabs"), disabled: sim.tabs.length < 2, act: () => { const keep = sim.tabs[i]; for (let k = sim.tabs.length - 1; k >= 0; k--) if (sim.tabs[k] !== keep) sim.closeTab(k); } },
    { label: T("Вернуть закрытую вкладку", "Undo Close Tab"), disabled: !sim.closed.length, act: () => sim.reopenClosed() }, { label: "", sep: true },
    { label: T("Закрыть вкладку", "Close Tab"), act: () => closeTab(i) },
  ];

  // ---------- windows of Flock ----------
  let upOpen = $state(false);
  let aboutOpen = $state(false);
  let optsOpen = $state(false);
  let findOpen = $state(false);
  let fq = $state("");
  let findEl = $state<HTMLInputElement>();
  const R = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
  let blogRect = $state(R(330, 70, 580, 470)), upRect = $state(R(380, 120, 470, 380)), aboutRect = $state(R(470, 190, 340, 270)), optsRect = $state(R(420, 140, 440, 330));
  const BOUNDS = { w: 1280, h: 770 };
  let pick = $state<number[]>([]);
  let upProg = $state(-1);
  function upload() {
    if (!pick.length || upProg >= 0) return;
    upProg = 0;
    const id = setInterval(() => {
      upProg = Math.min(1, upProg + 0.12);
      if (upProg >= 1) { clearInterval(id); so.upload(pick); toast(T(`Загружено фото: ${pick.length}`, `Uploaded ${pick.length} photo(s)`)); pick = []; upProg = -1; upOpen = false; sim.newTab("snaps.ice/"); }
    }, 120);
  }
  let oHome = $state(""), oNew = $state<Cfg["newTab"]>("world");
  function openOpts() { oHome = cfg.home === WORLD ? "" : display(cfg.home, false); oNew = cfg.newTab; optsOpen = true; }
  function saveOpts() { const h = oHome.trim() ? normalize(oHome.trim()) ?? WORLD : WORLD; set({ home: h, newTab: oNew }); optsOpen = false; }
  const clearData = () => sim.confirm(T("Удалить журнал посещений и список закрытых вкладок?", "Clear your browsing history and the list of closed tabs?"), () => { sim.visits = []; sim.closed = []; toast(T("Личные данные удалены", "Private data cleared")); }, { title: T("Удаление личных данных", "Clear Private Data") });

  // ---------- menus ----------
  const sideItem = (id: Side, ru: string, en: string, key?: string): MenuItem => ({ label: T(ru, en), key, checked: cfg.side === id, act: () => set({ side: cfg.side === id ? null : id }) });
  const menus = $derived<Menu[]>([
    { label: T("Файл", "File"), items: [
      { label: T("Новая вкладка", "New Tab"), key: "Ctrl+T", act: () => sim.newTab(newTabUrl()) },
      { label: T("Открыть адрес...", "Open Location..."), key: "Ctrl+L", act: () => locEl?.select() },
      SEP,
      { label: T("Новая запись в блог", "New Blog Post"), act: () => fk.blog() },
      { label: T("Загрузить фото...", "Upload Photos..."), act: () => (upOpen = true) },
      SEP,
      { label: T("Закрыть вкладку", "Close Tab"), key: "Ctrl+W", act: () => closeTab() },
      { label: T("Сохранить как...", "Save Page As..."), key: "Ctrl+S", disabled: !web, act: () => savePage(sim) },
      SEP,
      { label: T("Печать...", "Print..."), key: "Ctrl+P", disabled: !web, act: () => printPage(sim) },
      SEP,
      { label: T("Выход", "Exit"), act: () => sim.exit() },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Отменить", "Undo"), key: "Ctrl+Z", disabled: true },
      SEP,
      { label: T("Копировать", "Copy"), key: "Ctrl+C", act: copySelection },
      { label: T("Выделить всё", "Select All"), key: "Ctrl+A", act: () => sim.selectAll() },
      SEP,
      { label: T("Найти на этой странице...", "Find in This Page..."), key: "Ctrl+F", act: () => { findOpen = true; setTimeout(() => findEl?.focus()); } },
      { label: T("Найти далее", "Find Again"), key: "F3", disabled: !sim.find?.count, act: () => sim.findStep(1) },
    ] },
    { label: T("Вид", "View"), items: [
      { label: T("Панели инструментов", "Toolbars"), items: [
        { label: T("Панель Flock", "Flock Toolbar"), checked: cfg.flockbar, act: () => set({ flockbar: !cfg.flockbar }) },
        { label: T("Панель избранного", "Favorites Toolbar"), checked: cfg.favbar, act: () => set({ favbar: !cfg.favbar }) },
      ] },
      { label: T("Строка состояния", "Status Bar"), checked: cfg.status, act: () => set({ status: !cfg.status }) },
      { label: T("Боковая панель", "Sidebar"), items: [sideItem("people", "Люди", "People"), sideItem("feeds", "Ленты", "Feeds"), sideItem("clip", "Веб-буфер", "Web Clipboard"), sideItem("accounts", "Учётные записи и сервисы", "Accounts and Services"), sideItem("favs", "Избранное", "Favorites", "Ctrl+B"), sideItem("history", "Журнал", "History", "Ctrl+H")] },
      { label: T("Медиабар", "Media Bar"), checked: cfg.media, act: () => set({ media: !cfg.media }) },
      SEP,
      { label: T("Остановить", "Stop"), key: "Esc", disabled: !sim.tab?.busy, act: () => sim.stop() },
      { label: T("Обновить", "Reload"), key: "F5", act: () => sim.reload() },
      SEP,
      { label: T("Масштаб", "Zoom"), items: [
        { label: T("Увеличить", "Zoom In"), key: "Ctrl++", act: () => sim.zoomIn() },
        { label: T("Уменьшить", "Zoom Out"), key: "Ctrl+-", act: () => sim.zoomOut() },
        { label: T("Сбросить", "Reset"), key: "Ctrl+0", disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
      ] },
      SEP,
      { label: T("Исходный код страницы", "Page Source"), key: "Ctrl+U", disabled: !web, act: () => sim.newTab("view-source:" + sim.url) },
    ] },
    { label: T("Журнал", "History"), items: [
      { label: T("Назад", "Back"), key: "Alt+Left", disabled: !sim.canBack, act: () => sim.back() },
      { label: T("Вперёд", "Forward"), key: "Alt+Right", disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: T("Домой", "Home"), key: "Alt+Home", act: () => sim.home() },
      { label: T("Показать весь журнал", "Show All History"), key: "Ctrl+H", act: () => set({ side: "history" }) },
      SEP,
      { label: T("Недавно закрытые вкладки", "Recently Closed Tabs"), disabled: !sim.closed.length, items: sim.closed.length ? [{ label: T("Вернуть последнюю", "Undo Close Tab"), key: "Ctrl+Shift+T", act: () => sim.reopenClosed() }] : undefined },
      SEP,
      ...[...sim.visits].reverse().slice(0, 10).map((v): MenuItem => ({ label: v.title || display(v.url, false), act: () => sim.go(v.url) })),
    ] },
    { label: T("Избранное", "Favorites"), items: [
      { label: sim.isBookmarked() ? T("Изменить избранное...", "Edit This Favorite...") : T("Добавить в избранное", "Favorite This Page"), key: "Ctrl+D", disabled: !web, act: star },
      { label: T("Упорядочить избранное", "Organize Favorites"), key: "Ctrl+B", act: () => set({ side: "favs" }) },
      SEP,
      ...(sim.bookmarks.length ? sim.bookmarks.map((x): MenuItem => ({ label: x.title, act: () => sim.go(x.url) })) : [{ label: T("(Пусто)", "(Empty)"), disabled: true }]),
    ] },
    { label: T("Инструменты", "Tools"), items: [
      { label: T("Искать в сети", "Web Search"), key: "Ctrl+K", act: () => searchEl?.focus() },
      SEP,
      sideItem("people", "Люди", "People"),
      sideItem("clip", "Веб-буфер", "Web Clipboard"),
      sideItem("accounts", "Учётные записи и сервисы", "Accounts and Services"),
      { label: T("Редактор блога", "Blog Editor"), act: () => fk.blog() },
      { label: T("Загрузчик фото", "Photo Uploader"), act: () => (upOpen = true) },
      SEP,
      { label: T("Удалить личные данные...", "Clear Private Data..."), act: clearData },
      SEP,
      { label: T("Настройки...", "Options..."), act: openOpts },
    ] },
    { label: T("Справка", "Help"), items: [
      { label: T("Справка Flock", "Flock Help"), key: "F1", act: () => sim.newTab("wiki.ice/flock") },
      { label: T("Древо браузеров", "Browser family tree"), act: () => sim.newTab("wiki.ice/tree") },
      SEP,
      { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
      SEP,
      { label: T("О Flock", "About Flock"), act: () => (aboutOpen = true) },
    ] },
  ]);

  // ---------- keys ----------
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    if (e.key === "Escape") {
      if (ctx) { ctx = null; return true; }
      if (favPop) { favDone(); return true; }
      if (aboutOpen || optsOpen || upOpen) { aboutOpen = optsOpen = false; if (upProg < 0) upOpen = false; return true; }
      if (blogOpen) { blogOpen = false; return true; }
      if (findOpen) { findOpen = false; sim.findIn(""); return true; }
      if (compact && cfg.side) { set({ side: null }); return true; }
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (e.key === "F5") { sim.reload(); return true; }
    if (e.key === "F3") { sim.findStep(e.shiftKey ? -1 : 1); return true; }
    if (e.key === "F1") { sim.newTab("wiki.ice/flock"); return true; }
    if (e.altKey && e.key === "ArrowLeft") { sim.back(); return true; }
    if (e.altKey && e.key === "ArrowRight") { sim.fwd(); return true; }
    if (e.altKey && e.key === "Home") { sim.home(); return true; }
    if (!(e.ctrlKey || e.metaKey)) return false;
    const k = e.key.toLowerCase();
    if (typingNow && ["a", "c", "v", "x", "z"].includes(k)) return false;
    if (k === "tab") { sim.switchTab((sim.ti + (e.shiftKey ? -1 : 1) + sim.tabs.length) % sim.tabs.length); return true; }
    const map: Record<string, () => void> = e.shiftKey ? { t: () => sim.reopenClosed() } : {
      t: () => sim.newTab(newTabUrl()), w: () => closeTab(), l: () => locEl?.select(), k: () => searchEl?.focus(), d: star, r: () => sim.reload(),
      f: () => { findOpen = true; setTimeout(() => findEl?.focus()); }, h: () => set({ side: cfg.side === "history" ? null : "history" }), b: () => set({ side: cfg.side === "favs" ? null : "favs" }),
      u: () => web && sim.newTab("view-source:" + sim.url), s: () => web && savePage(sim), p: () => web && printPage(sim), "=": () => sim.zoomIn(), "+": () => sim.zoomIn(), "-": () => sim.zoomOut(), "0": () => sim.setZoom(1),
    };
    if (map[k]) { map[k](); return true; }
    return false;
  };

  const status = $derived(sim.status || (sim.tab?.busy ? `${T("Загрузка", "Transferring data from")} ${hostOf(sim.url)}...` : T("Готово", "Done")));
  const winTitle = $derived((sim.tab ? titleOf(sim.tab) : "") + " - Flock");
  const FLOCKBAR: [string, string, string, string, () => void, () => boolean][] = [
    ["world", "house", "Мой мир", "My World", () => sim.go(WORLD), () => sim.url === WORLD],
    ["people", "users", "Люди", "People", () => set({ side: cfg.side === "people" ? null : "people" }), () => cfg.side === "people"],
    ["media", "images", "Медиа", "Media", () => set({ media: !cfg.media }), () => cfg.media],
    ["feeds", "rss", "Ленты", "Feeds", () => set({ side: cfg.side === "feeds" ? null : "feeds" }), () => cfg.side === "feeds"],
    ["accounts", "plugs-connected", "Учётные записи", "Accounts", () => set({ side: cfg.side === "accounts" ? null : "accounts" }), () => cfg.side === "accounts"],
    ["clip", "clipboard-text", "Веб-буфер", "Web Clipboard", () => set({ side: cfg.side === "clip" ? null : "clip" }), () => cfg.side === "clip"],
    ["blog", "note-pencil", "Блог", "Blog", () => (blogOpen ? (blogOpen = false) : fk.blog()), () => blogOpen],
    ["upload", "upload-simple", "Загрузчик", "Uploader", () => (upOpen = !upOpen), () => upOpen],
  ];
</script>

<div class="fk xp" class:compact bind:this={root}>
  <div class="frame xp-win" class:max={os.max || compact} class:off={!os.appFront || os.active !== "app"}>
    <div class="xp-title" class:flat={os.max || compact} role="presentation" onpointerdown={(e) => { if (!os.max && !compact && !(e.target as Element).closest("button")) dragBy(e, os.rect, { bounds: BOUNDS }); }} ondblclick={() => !compact && (os.max = !os.max)}>
      <span class="ico">{@html mark(b)}</span><span class="t">{winTitle}</span>
      {#if !compact}<button class="xp-cap" aria-label={T("Свернуть", "Minimize")} onclick={() => (os.min = true)}>{@html XP.min}</button><button class="xp-cap" aria-label={os.max ? T("Восстановить", "Restore") : T("Развернуть", "Maximize")} onclick={() => (os.max = !os.max)}>{@html os.max ? XP.restore : XP.max}</button>{/if}
      <button class="xp-cap x" aria-label={T("Закрыть", "Close")} onclick={() => sim.exit()}>{@html XP.close}</button>
    </div>

    <div class="mbrow"><MenuBar {menus} class="fk-mb" /><span class="thr" class:busy={sim.tab?.busy} aria-hidden="true">{#each [0, 1, 2, 3, 4] as i (i)}<i style:--i={i}></i>{/each}</span></div>

    <div class="nav" role="toolbar" aria-label={T("Панель навигации", "Navigation Toolbar")}>
      <span class="kh">
        <button class="bk" disabled={!sim.canBack} onclick={() => sim.back()} oncontextmenu={(e) => sim.canBack && popAt(e, histItems())} title={T("Назад", "Back")} aria-label={T("Назад", "Back")}><Icon name="arrow-left" size="18px" /></button>
        {#if !compact}<button class="fw" disabled={!sim.canFwd} onclick={() => sim.fwd()} oncontextmenu={(e) => sim.canFwd && popAt(e, histItems())} title={T("Вперёд", "Forward")} aria-label={T("Вперёд", "Forward")}><Icon name="arrow-right" size="14px" /></button>
        <button class="hd" disabled={!sim.canBack && !sim.canFwd} onclick={(e) => popAt(e, histItems(), true)} title={T("Недавние страницы", "Recent pages")} aria-label={T("Недавние страницы", "Recent pages")}><Icon name="caret-down" size="9px" /></button>{/if}
      </span>
      {#if !compact || !sim.tab?.busy}<button class="nb rl" onclick={() => sim.reload()} disabled={!sim.url} title={T("Обновить", "Reload")} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="17px" /></button>{/if}
      {#if !compact || sim.tab?.busy}<button class="nb sp" onclick={() => sim.stop()} disabled={!sim.tab?.busy} title={T("Остановить", "Stop")} aria-label={T("Остановить", "Stop")}><Icon name="x" size="17px" /></button>{/if}
      {#if !compact}<button class="nb hm" onclick={() => sim.home()} title={T("Домой", "Home")} aria-label={T("Домой", "Home")}><Icon name="house" size="17px" /></button>{/if}
      <span class="starw"><button class="star" class:on={sim.isBookmarked()} disabled={!web} onclick={() => (favPop ? favDone() : star())} title={sim.isBookmarked() ? T("Изменить избранное", "Edit this favorite") : T("Добавить в избранное", "Favorite this page")} aria-label={T("Избранное", "Favorite")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.8-5.3 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1-5.3-4.9 7.1-.8z" /></svg></button>
        {#if favPop}
          <form class="fav" onsubmit={(e) => { e.preventDefault(); favDone(); }}>
            <b>{favPop.isNew ? T("Страница добавлена в избранное", "Page added to Favorites") : T("Изменить избранное", "Edit this favorite")}</b>
            <label>{T("Имя:", "Name:")} <input class="xp-field" bind:value={favPop.title} /></label>
            <span class="row"><button type="button" class="xp-btn" onclick={() => { if (favPop) sim.toggleBookmark(favPop.url); favPop = null; }}>{T("Удалить", "Remove")}</button><button type="submit" class="xp-btn def">{T("Готово", "Done")}</button></span>
          </form>
        {/if}
      </span>
      <form class="url" onsubmit={go}>
        <span class="fi">{#if sim.url === WORLD}<Icon name="house" size="14px" />{:else}<Icon name="globe" size="14px" />{/if}</span>
        <input bind:this={locEl} bind:value={loc} oninput={() => (typing = true)} onfocus={(e) => e.currentTarget.select()} onblur={() => setTimeout(() => (typing = false), 150)} placeholder={sim.url === WORLD ? T("Мой мир", "My World") : ""} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} />
        {#if mediaHere}<button type="button" class="ub md" onclick={() => mediaHere && fk.media(mediaHere)} title={T("На странице есть медиапоток: открыть в медиабаре", "This page has a media stream: show it in the media bar")} aria-label={T("Медиапоток", "Media stream")}><Icon name="images" size="14px" /></button>{/if}
        {#if feedHere}<button type="button" class="ub fd" onclick={() => fk.subscribe(feedHere)} title={so.feeds.includes(feedHere) ? T("Вы подписаны на ленту этой страницы", "You are subscribed to this page's feed") : T("Подписаться на ленту этой страницы", "Subscribe to this page's feed")} aria-label={T("Лента", "Feed")}><Icon name="rss" size="14px" /></button>{/if}
        <button type="submit" class="ub gob" disabled={!loc.trim()} title={T("Перейти", "Go")} aria-label={T("Перейти", "Go")}><Icon name="arrow-right" size="14px" /></button>
        {#if sugg.length}<div class="sug" role="listbox">{#each sugg as v (v.url)}<button type="button" role="option" aria-selected="false" onpointerdown={(e) => e.preventDefault()} onclick={() => { typing = false; sim.go(v.url); }}><span>{v.title}</span><small>{display(v.url, false)}</small></button>{/each}</div>{/if}
      </form>
      {#if !compact}
        <form class="srch" onsubmit={(e) => { e.preventDefault(); search(); }}>
          <button type="button" class="eng" onclick={(e) => popAt(e, ENGINES.map(([k, l]) => ({ label: l, checked: cfg.engine === k, act: () => set({ engine: k }) })), true)} title={T("Поисковая система", "Search engine")} aria-label={T("Поисковая система", "Search engine")}><Icon name={cfg.engine === "snaps" ? "images" : "magnifying-glass"} size="13px" /><Icon name="caret-down" size="8px" /></button>
          <input bind:this={searchEl} bind:value={sq} placeholder={ENGINES.find((x) => x[0] === cfg.engine)?.[1]} aria-label={T("Поиск", "Search")} spellcheck="false" />
          <button type="submit" class="ub" disabled={!sq.trim()} title={T("Найти", "Search")} aria-label={T("Найти", "Search")}><Icon name="magnifying-glass" size="13px" /></button>
        </form>
      {/if}
    </div>

    {#if cfg.flockbar}
      <div class="fbar" role="toolbar" aria-label={T("Панель Flock", "Flock Toolbar")}>
        {#each FLOCKBAR as [id, ic, ru, en, act, on] (id)}<button class="fb" class:on={on()} onclick={act} title={T(ru, en)} aria-label={T(ru, en)} aria-pressed={on()}><Icon name={ic} size="15px" />{#if !compact}<span>{T(ru, en)}</span>{/if}</button>{/each}
        {#if cfg.favbar && !compact}<span class="vs"></span>{#each sim.bookmarks as x (x.url)}<button class="bm" onclick={() => sim.go(x.url)} title={display(x.url, false)}><Icon name="star" size="11px" /><span>{x.title}</span></button>{/each}{/if}
      </div>
    {:else if cfg.favbar && !compact}
      <div class="fbar" role="toolbar" aria-label={T("Панель избранного", "Favorites Toolbar")}>{#each sim.bookmarks as x (x.url)}<button class="bm" onclick={() => sim.go(x.url)} title={display(x.url, false)}><Icon name="star" size="11px" /><span>{x.title}</span></button>{/each}</div>
    {/if}

    {#if cfg.media}
      <div class="mbar" role="region" aria-label={T("Медиабар", "Media bar")}>
        <div class="mh">
          <select class="xp-field" bind:value={stream} aria-label={T("Медиапоток", "Media stream")}>
            {#each ["snaps", "reel"] as s (s)}<option value={s}>{SERVICES.find((x) => x.id === s)?.name}: {s === "reel" ? T("популярное видео", "popular videos") : T("свежие фото", "recent photos")}</option>{/each}
            <option value="search">{T("Поиск по медиа", "Media search")}{mq ? `: ${mq}` : ""}</option>
          </select>
          <form onsubmit={(e) => { e.preventDefault(); stream = "search"; }}><input class="xp-field" bind:value={mq} placeholder={T("Искать фото и видео", "Search photos and videos")} aria-label={T("Искать фото и видео", "Search photos and videos")} /></form>
          <span class="sp"></span>
          <button class="mx" onclick={() => set({ media: false })} title={T("Закрыть медиабар", "Close the media bar")} aria-label={T("Закрыть медиабар", "Close the media bar")}><Icon name="x" size="12px" /></button>
        </div>
        <div class="mrow">
          <button class="ar" disabled={sx <= 0} onclick={() => strip?.scrollBy({ left: -(strip.clientWidth - 40), behavior: "smooth" })} aria-label={T("Назад", "Previous")}><Icon name="caret-left" size="14px" /></button>
          <div class="strip" bind:this={strip} onscroll={measure}>
            {#each mItems as { m, s } (s + m.n)}
              <button class="th" onclick={() => sim.go(mediaUrl(s, m.n))} title={T(m.ru, m.en) + " · " + so.name(m.owner)} draggable="true" ondragstart={(e) => e.dataTransfer?.setData(DT, JSON.stringify({ kind: "image", title: T(m.ru, m.en), url: mediaUrl(s, m.n), img: photo(m.n) }))}>
                <img src={photo(m.n)} alt={T(m.ru, m.en)} width="96" height="66" />{#if m.kind === "video"}<i class="pl"><Icon name="play" size="11px" /></i>{/if}<span>{T(m.ru, m.en)}</span>
              </button>
            {:else}
              <p class="mut">{needLogin ? (stream === "search" ? T("Подключите Snaps или Reel в «Учётных записях».", "Connect Snaps or Reel in Accounts.") : T(`Войдите в ${stream === "reel" ? "Reel" : "Snaps"} в «Учётных записях».`, `Log in to ${stream === "reel" ? "Reel" : "Snaps"} in Accounts.`)) : T("Ничего не найдено.", "Nothing found.")} {#if needLogin}<button class="xp-btn" onclick={() => set({ side: "accounts" })}>{T("Учётные записи", "Accounts")}</button>{/if}</p>
            {/each}
          </div>
          <button class="ar" disabled={sx >= smax - 1} onclick={() => strip?.scrollBy({ left: strip.clientWidth - 40, behavior: "smooth" })} aria-label={T("Вперёд", "Next")}><Icon name="caret-right" size="14px" /></button>
        </div>
      </div>
    {/if}

    <div class="tabs" role="tablist">
      <div class="ts">
        {#each sim.tabs as t, i (t.id)}
          <div class="tab" class:on={i === sim.ti} role="tab" aria-selected={i === sim.ti} tabindex="-1" onclick={() => sim.switchTab(i)} onkeydown={(e) => { if (e.key === "Enter") sim.switchTab(i); }} onauxclick={(e) => { if (e.button === 1) closeTab(i); }} oncontextmenu={(e) => popAt(e, tabMenu(i))}>
            {#if t.busy}<span class="spin"></span>{:else}<span class="tf">{#if (t.h[t.i] ?? "") === WORLD}<Icon name="house" size="13px" />{:else}<Icon name="globe" size="13px" />{/if}</span>{/if}
            <span class="tt">{titleOf(t)}</span>
            <button class="tx" onclick={(e) => { e.stopPropagation(); closeTab(i); }} title={T("Закрыть вкладку", "Close Tab")} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="10px" /></button>
          </div>
        {/each}
      </div>
      <button class="nt" onclick={() => sim.newTab(newTabUrl())} title={T("Новая вкладка", "New Tab")} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="14px" /></button>
    </div>

    <div class="main">
      {#if cfg.side}<div class="side"><FkSide {fk} side={cfg.side} {compact} /></div>{/if}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="page" oncontextmenu={pageMenu} ondragstartcapture={pageDrag}>
        {#if showWorld}<FkWorld {fk} {compact} onsearch={(q) => sim.go("search.ice/?q=" + encodeURIComponent(q))} />
        {:else}<Viewport {sim} ua="modern" class="xp-sb" />{/if}
        {#if note}<div class="note" role="status">{note}</div>{/if}
      </div>
    </div>

    {#if findOpen}
      <form class="find" onsubmit={(e) => { e.preventDefault(); if (sim.find?.q === fq) sim.findStep(1); else sim.findIn(fq); }}>
        <button type="button" class="fx" onclick={() => { findOpen = false; sim.findIn(""); }} title={T("Закрыть панель поиска", "Close find bar")} aria-label={T("Закрыть панель поиска", "Close find bar")}><Icon name="x" size="11px" /></button>
        <label>{T("Найти:", "Find:")} <input class="xp-field" bind:this={findEl} bind:value={fq} oninput={() => sim.findIn(fq)} /></label>
        <button type="button" class="xp-btn" disabled={!sim.find?.count} onclick={() => sim.findStep(1)}>{T("Далее", "Next")}</button>
        <button type="button" class="xp-btn" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}>{T("Назад", "Previous")}</button>
        <span class="fs">{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1} / ${sim.find.count}` : T("Фраза не найдена", "Phrase not found")) : ""}</span>
      </form>
    {/if}

    {#if cfg.status && !compact}
      <div class="stb" role="status"><span class="st">{status}</span>{#if sim.tab?.busy}<span class="prg"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}
        <button onclick={() => set({ side: cfg.side === "clip" ? null : "clip" })} title={T("Веб-буфер", "Web Clipboard")}><Icon name="clipboard-text" size="12px" />{so.clips.length}</button>
        <button onclick={() => set({ side: cfg.side === "people" ? null : "people" })} title={T("Друзья онлайн", "Friends online")}><Icon name="users" size="12px" />{so.friends.length}</button>
      </div>
    {/if}
  </div>

  {#if blogOpen}
    <RWin os="xp" title={(so.draft.title || T("Новая запись", "New Post")) + T(" - Редактор блога Flock", " - Flock Blog Editor")} rect={blogRect} {compact} bounds={BOUNDS} resizable z={300} onclose={() => (blogOpen = false)} cls="fkw">
      <FkBlog {fk} {compact} onclose={() => (blogOpen = false)} />
    </RWin>
  {/if}
  {#if upOpen}
    <RWin os="xp" title={T("Загрузчик фото Flock", "Flock Photo Uploader")} rect={upRect} {compact} bounds={BOUNDS} z={310} dialog onclose={() => { if (upProg < 0) upOpen = false; }} cls="fkw">
      <div class="up">
        {#if !so.accounts.snaps}
          <p>{T("Чтобы загружать фото, подключите Snaps.", "To upload photos, connect Snaps.")}</p>
          <button class="xp-btn" onclick={() => { so.accounts.snaps = true; so.save(); }}>{T("Войти в Snaps", "Log in to Snaps")}</button>
        {:else}
          <p>{T("Мои рисунки: отметьте фото и нажмите «Загрузить».", "My Pictures: select photos and press Upload.")}</p>
          <div class="pics">{#each MY_PICS as n (n)}<button class:on={pick.includes(n)} class:done={so.uploads.includes(n)} aria-pressed={pick.includes(n)} disabled={upProg >= 0} onclick={() => (pick = pick.includes(n) ? pick.filter((x) => x !== n) : [...pick, n])}><img src={photo(n)} alt="" width="96" height="66" /><span>{so.uploads.includes(n) ? T("на Snaps", "on Snaps") : `IMG_0${n - 60}.JPG`}</span></button>{/each}</div>
          {#if upProg >= 0}<span class="prg up-p"><i style:width="{Math.round(upProg * 100)}%"></i></span>{/if}
          <div class="row"><span class="mut">{T("Куда: Snaps (Морж)", "To: Snaps (Walrus)")}</span><button class="xp-btn" disabled={upProg >= 0} onclick={() => (upOpen = false)}>{T("Отмена", "Cancel")}</button><button class="xp-btn def" disabled={!pick.length || upProg >= 0} onclick={upload}>{T("Загрузить", "Upload")}</button></div>
        {/if}
      </div>
    </RWin>
  {/if}
  {#if optsOpen}
    <RWin os="xp" title={T("Настройки", "Options")} rect={optsRect} {compact} bounds={BOUNDS} z={320} dialog onclose={() => (optsOpen = false)} cls="fkw">
      <form class="op" onsubmit={(e) => { e.preventDefault(); saveOpts(); }}>
        <fieldset><legend>{T("Запуск", "Startup")}</legend>
          <label>{T("Домашняя страница:", "Home Page:")} <input class="xp-field" bind:value={oHome} placeholder={T("Мой мир", "My World")} /></label>
          <span class="row"><button type="button" class="xp-btn" disabled={!web} onclick={() => (oHome = display(sim.url, false))}>{T("Текущая страница", "Use Current Page")}</button><button type="button" class="xp-btn" onclick={() => (oHome = "")}>{T("Мой мир", "Use My World")}</button></span>
        </fieldset>
        <fieldset><legend>{T("Новые вкладки", "New tabs")}</legend>
          <label class="rd"><input type="radio" bind:group={oNew} value="world" />{T("Открывать «Мой мир»", "Open My World")}</label>
          <label class="rd"><input type="radio" bind:group={oNew} value="blank" />{T("Открывать пустую страницу", "Open a blank page")}</label>
        </fieldset>
        <span class="row end"><button type="submit" class="xp-btn def">OK</button><button type="button" class="xp-btn" onclick={() => (optsOpen = false)}>{T("Отмена", "Cancel")}</button></span>
      </form>
    </RWin>
  {/if}
  {#if aboutOpen}
    <RWin os="xp" title={T("О Flock", "About Flock")} rect={aboutRect} {compact} bounds={BOUNDS} z={330} dialog onclose={() => (aboutOpen = false)} cls="fkw">
      <div class="ab"><span class="big">{@html mark(b)}</span><b>Flock</b><span>{T("Версия", "Version")} 2.0</span><span class="mut">{T("социальный веб-браузер", "the social web browser")} · flock.com</span>
        <span class="row"><button class="xp-btn" onclick={() => { aboutOpen = false; sim.info(); }}>{T("Карточка на айсберге", "Card on the iceberg")}</button><button class="xp-btn def" onclick={() => (aboutOpen = false)}>OK</button></span></div>
    </RWin>
  {/if}
  {#if ctx}<div class="ctx"><WinCascade items={ctx.items} os="xp" {compact} x={ctx.x} y={ctx.y} onrun={() => (ctx = null)} /></div>{/if}
  <Dialog {sim} variant="classic" title="Flock" />
</div>

<style>
  .fk { position: relative; width: 100%; height: 100%; color-scheme: light; color: #000; --acc: #2f6fd0; --tool: #e9ebef; --dlg-t-bg: linear-gradient(#0997ff, #0053ee 8%, #0050ee 40%, #06f 88%, #003dd7); --dlg-t-ink: #fff; --dlg-t-pad: 6px 10px; }
  .frame { position: absolute; inset: 0; } .frame.max { padding: 0; border-radius: 0; box-shadow: none; } .frame.max .xp-title { margin: 0; }
  .ico { width: 16px; height: 16px; } .ico :global(.mk) { width: 16px; height: 16px; display: grid; place-items: center; border-radius: 50%; background: var(--mk-bg); color: var(--mk-fg); font: 700 7px/1 Tahoma, sans-serif; }
  /* menu bar with the throbber */
  .mbrow { flex: none; display: flex; align-items: stretch; background: linear-gradient(#f6f7f9, var(--tool)); border-bottom: 1px solid #d3d8df; position: relative; z-index: 12; }
  .mbrow :global(.fk-mb) { flex: 1; --mb-pad: 3px 7px; --mb-hi: #316ac5; --mb-hi-ink: #fff; --mb-dd-bg: #fff; --mb-dd-border: 1px solid #aca899; --mb-dd-shadow: 2px 3px 6px rgba(0, 0, 0, .3); --mb-font: 11px/1.3 Tahoma, sans-serif; }
  .thr { width: 26px; position: relative; flex: none; margin-right: 4px; }
  .thr i { position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px; border-radius: 50%; background: #a9b8cc; transform: rotate(calc(var(--i) * 72deg)) translateY(-6px); }
  .thr.busy i { background: var(--acc); animation: thr 1s linear infinite; animation-delay: calc(var(--i) * -.2s); } @keyframes thr { 50% { opacity: .25; } }
  /* navigation toolbar */
  .nav { flex: none; display: flex; align-items: center; gap: 3px; padding: 4px 6px; background: linear-gradient(var(--tool), #dde1e8); border-bottom: 1px solid #c3cad5; position: relative; z-index: 11; }
  .kh { display: flex; align-items: center; margin-right: 4px; }
  .bk { width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border: 1px solid #2d5aa6; border-radius: 50%; background: radial-gradient(circle at 50% 30%, #8dbcf6, #3a7ad9 60%, #2a5fb5); color: #fff; box-shadow: inset 0 1px rgba(255, 255, 255, .6), 0 1px 2px rgba(0, 0, 0, .25); position: relative; z-index: 1; cursor: default; }
  .fw { width: 30px; height: 24px; margin-left: -6px; padding: 0 0 0 6px; display: grid; place-items: center; border: 1px solid #2d5aa6; border-left: 0; background: linear-gradient(#8dbcf6, #3a7ad9); color: #fff; cursor: default; }
  .hd { width: 14px; height: 24px; padding: 0; display: grid; place-items: center; border: 1px solid #2d5aa6; border-left: 1px solid #6c9be0; border-radius: 0 12px 12px 0; background: linear-gradient(#8dbcf6, #3a7ad9); color: #fff; cursor: default; }
  .bk:disabled, .fw:disabled, .hd:disabled { background: linear-gradient(#e4e8ee, #c7ced8); border-color: #9aa6b6; color: #8e99a8; box-shadow: none; }
  .bk:hover:not(:disabled), .fw:hover:not(:disabled), .hd:hover:not(:disabled) { filter: brightness(1.1); }
  .nb { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; cursor: default; }
  .nb:hover:not(:disabled) { border-color: #9fb3cc; background: linear-gradient(#fff, #dfe8f4); } .nb:disabled { opacity: .4; }
  .rl { color: #2f8a3e; } .sp { color: #c0392b; } .hm { color: #2f6fd0; }
  .starw { position: relative; }
  .star { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; cursor: default; }
  .star svg { width: 26px; height: 26px; fill: #fff; stroke: #e0890b; stroke-width: 1.4; stroke-linejoin: round; } .star.on svg { fill: #f7a51b; filter: drop-shadow(0 1px 1px rgba(150, 80, 0, .45)); }
  .star:hover:not(:disabled) { border-color: #9fb3cc; background: linear-gradient(#fff, #dfe8f4); } .star:disabled { opacity: .45; }
  .fav { position: absolute; left: 0; top: 100%; z-index: 40; width: 280px; display: flex; flex-direction: column; gap: 8px; padding: 10px; background: #ffffe8; border: 1px solid #a5a17a; box-shadow: 2px 3px 8px rgba(0, 0, 0, .3); }
  .fav label { display: flex; align-items: center; gap: 6px; } .fav input { flex: 1; min-width: 0; }
  .row { display: flex; align-items: center; gap: 6px; justify-content: flex-end; flex-wrap: wrap; } .row .mut { flex: 1; }
  .url { flex: 1; min-width: 0; position: relative; height: 24px; display: flex; align-items: center; background: #fff; border: 1px solid #7f9db9; }
  .fi { width: 22px; display: grid; place-items: center; color: #2f6fd0; flex: none; }
  .url input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; padding: 0 2px; font: 12px/1 Tahoma, sans-serif; background: transparent; }
  .ub { width: 22px; height: 22px; flex: none; display: grid; place-items: center; padding: 0; border: 0; background: none; cursor: default; color: #35598a; } .ub:disabled { opacity: .35; }
  .ub.md { color: #2f6fd0; } .ub.fd { color: #e8762c; } .gob { color: #2f8a3e; }
  .sug { position: absolute; left: -1px; right: -1px; top: 100%; z-index: 60; display: flex; flex-direction: column; background: #fff; border: 1px solid #7f9db9; box-shadow: 2px 3px 6px rgba(0, 0, 0, .25); }
  .sug button { display: flex; justify-content: space-between; gap: 10px; padding: 3px 8px; border: 0; background: none; font: 11px/1.3 Tahoma, sans-serif; text-align: left; cursor: default; } .sug button:hover { background: #316ac5; color: #fff; } .sug small { color: #2f6fd0; } .sug button:hover small { color: #dce8ff; }
  .srch { width: 210px; flex: none; height: 24px; display: flex; align-items: center; background: #fff; border: 1px solid #7f9db9; margin-left: 4px; }
  .eng { height: 22px; display: flex; align-items: center; gap: 1px; padding: 0 3px; border: 0; border-right: 1px solid #dbe2ea; background: none; color: #35598a; cursor: default; }
  .srch input { flex: 1; min-width: 0; border: 0; outline: 0; padding: 0 4px; font: 12px/1 Tahoma, sans-serif; }
  /* Flock's toolbar and the favorites */
  .fbar { flex: none; display: flex; align-items: center; gap: 1px; height: 26px; padding: 0 4px; background: linear-gradient(#f9fafc, #e4e9f0); border-bottom: 1px solid #c3cad5; overflow: hidden; }
  .fb { flex: none; height: 22px; display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border: 1px solid transparent; border-radius: 3px; background: none; color: #12263f; font: 11px/1 Tahoma, sans-serif; cursor: default; }
  .fb :global(svg) { color: var(--acc); } .fb:hover { border-color: #9fb3cc; background: linear-gradient(#fff, #dfe8f4); } .fb.on { border-color: #7d9cc8; background: linear-gradient(#cfe0f7, #e8f0fb); }
  .vs { width: 1px; height: 16px; margin: 0 4px; background: #b7c2d0; flex: none; }
  .bm { flex: 0 1 auto; min-width: 0; height: 22px; display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border: 1px solid transparent; border-radius: 3px; background: none; font: 11px/1 Tahoma, sans-serif; cursor: default; } .bm :global(svg) { color: #e8a200; flex: none; } .bm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 140px; } .bm:hover { border-color: #9fb3cc; background: #fff; }
  /* media bar */
  .mbar { flex: none; display: flex; flex-direction: column; background: linear-gradient(#2b3340, #1b2029); color: #fff; border-bottom: 1px solid #0d1015; }
  .mh { display: flex; align-items: center; gap: 6px; padding: 3px 6px; } .mh select { max-width: 240px; height: 21px; padding: 0 2px; } .mh form input { width: 180px; height: 21px; } .mh .sp { flex: 1; }
  .mx { width: 22px; height: 22px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 3px; background: none; color: #cfd6e0; cursor: default; } .mx:hover { background: rgba(255, 255, 255, .15); }
  .mrow { display: flex; align-items: stretch; gap: 2px; padding: 0 2px 5px; }
  .ar { width: 22px; flex: none; display: grid; place-items: center; padding: 0; border: 0; border-radius: 3px; background: rgba(255, 255, 255, .08); color: #fff; cursor: default; } .ar:hover:not(:disabled) { background: rgba(255, 255, 255, .2); } .ar:disabled { color: #59616d; }
  .strip { flex: 1; min-width: 0; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; } .strip::-webkit-scrollbar { display: none; }
  .th { position: relative; flex: none; width: 100px; display: flex; flex-direction: column; gap: 2px; padding: 2px; border: 1px solid transparent; border-radius: 3px; background: none; color: #dfe5ee; font: 10px/1.2 Tahoma, sans-serif; text-align: left; cursor: pointer; }
  .th img { display: block; border: 1px solid #000; } .th span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .th:hover { border-color: #6c9be0; background: rgba(108, 155, 224, .2); }
  .pl { position: absolute; left: 40px; top: 24px; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: rgba(0, 0, 0, .6); color: #fff; }
  .mbar .mut { margin: 8px; color: #cfd6e0; display: flex; align-items: center; gap: 8px; } .mbar .xp-btn { min-width: 0; }
  /* tabs */
  .tabs { flex: none; display: flex; align-items: flex-end; height: 26px; padding: 0 4px; background: linear-gradient(#d6dce5, #c9d0db); border-bottom: 1px solid #8f9cb0; }
  .ts { flex: 1; min-width: 0; display: flex; align-items: flex-end; overflow: hidden; }
  .tab { flex: 0 1 220px; min-width: 80px; height: 22px; display: flex; align-items: center; gap: 5px; padding: 0 4px 0 7px; margin-right: 1px; border: 1px solid #8f9cb0; border-bottom: 0; border-radius: 4px 4px 0 0; background: linear-gradient(#e7ebf1, #d3d9e3); font: 11px/1 Tahoma, sans-serif; cursor: default; }
  .tab.on { height: 24px; margin-bottom: -1px; background: linear-gradient(#fff, #f3f5f8); position: relative; z-index: 1; } .tab:not(.on):hover { background: linear-gradient(#f2f5f9, #e0e5ec); }
  .tf { width: 14px; display: grid; place-items: center; color: var(--acc); flex: none; } .tt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx { width: 16px; height: 16px; flex: none; display: grid; place-items: center; padding: 0; border: 0; border-radius: 3px; background: none; color: #555; cursor: default; } .tx:hover { background: #d9463a; color: #fff; }
  .spin { width: 12px; height: 12px; flex: none; border-radius: 50%; border: 2px solid #c6d4e8; border-top-color: var(--acc); animation: sp 1s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .nt { width: 26px; height: 22px; margin-left: 4px; display: grid; place-items: center; padding: 0; border: 1px solid #3f8f33; border-radius: 4px 4px 0 0; border-bottom: 0; background: linear-gradient(#8fd673, #4fa43a); color: #fff; cursor: default; } .nt:hover { filter: brightness(1.08); }
  /* page, sidebar, find bar, status bar */
  .main { flex: 1; min-height: 0; display: flex; position: relative; background: #fff; }
  .side { width: 240px; flex: none; border-right: 1px solid #b7c2d0; }
  .page { flex: 1; min-width: 0; position: relative; }
  .page :global(.vp) { position: absolute; inset: 0; height: auto; }
  .note { position: absolute; right: 12px; bottom: 12px; z-index: 30; max-width: 70%; padding: 8px 12px; background: #ffffe1; border: 1px solid #a5a17a; box-shadow: 2px 3px 6px rgba(0, 0, 0, .25); font: 11px/1.3 Tahoma, sans-serif; animation: up .2s ease-out; } @keyframes up { from { transform: translateY(8px); opacity: 0; } }
  .find { flex: none; display: flex; align-items: center; gap: 6px; padding: 3px 6px; background: var(--tool); border-top: 1px solid #c3cad5; flex-wrap: wrap; }
  .find label { display: flex; align-items: center; gap: 4px; } .find input { width: 180px; } .find .xp-btn { min-width: 0; } .fs { color: #555; }
  .fx { width: 20px; height: 20px; display: grid; place-items: center; padding: 0; border: 0; background: none; cursor: default; } .fx:hover { background: #d9463a; color: #fff; border-radius: 3px; }
  .stb { flex: none; display: flex; align-items: center; gap: 8px; height: 22px; padding: 0 2px 0 8px; background: var(--tool); border-top: 1px solid #c3cad5; font: 11px/1 Tahoma, sans-serif; }
  .st { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .prg { width: 110px; height: 11px; border: 1px solid #7f9db9; background: #fff; flex: none; } .prg i { display: block; height: 100%; background: repeating-linear-gradient(90deg, #39c 0 8px, #6cf 8px 10px); }
  .stb button { height: 18px; display: inline-flex; align-items: center; gap: 3px; padding: 0 6px; border: 0; border-left: 1px solid #c3cad5; background: none; font: inherit; color: #35598a; cursor: default; } .stb button:hover { background: #fff; }
  /* Flock's windows */
  .up, .op, .ab { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 10px; overflow: auto; background: #ece9d8; font: 11px/1.35 Tahoma, sans-serif; }
  .up p { margin: 0; } .pics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .pics button { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px; border: 1px solid #c3cad5; background: #fff; font: inherit; cursor: default; } .pics img { width: 100%; height: auto; } .pics button.on { border-color: #316ac5; background: #c5d8f5; box-shadow: inset 0 0 0 1px #316ac5; } .pics button.done span { color: #2f8a3e; }
  .up-p { width: 100%; }
  .op fieldset { display: flex; flex-direction: column; gap: 6px; margin: 0; border: 1px solid #d0d0bf; } .op label { display: flex; align-items: center; gap: 6px; } .op label input.xp-field { flex: 1; min-width: 0; } .end { margin-top: auto; }
  .ab { align-items: center; justify-content: center; text-align: center; } .ab b { font: 700 20px/1 "Trebuchet MS", Tahoma, sans-serif; color: var(--acc); }
  .big :global(.mk) { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: var(--mk-bg); color: var(--mk-fg); font: 700 24px/1 "Trebuchet MS", Tahoma, sans-serif; box-shadow: 0 3px 8px rgba(0, 0, 0, .3); }
  .mut { color: #6b7480; }
  .ctx { position: absolute; inset: 0; z-index: 800; pointer-events: none; } .ctx > :global(*) { pointer-events: auto; }
  /* the social web's pages */
  .fk :global(.fk-site) { font: 13px/1.45 Verdana, Tahoma, sans-serif; }
  .fk :global(.fk-top) { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin: 0 0 14px; padding: 8px 14px; border-radius: 6px; background: var(--c); color: #fff; } .fk :global(.fk-top b) { font: 700 22px/1.1 Georgia, serif; } .fk :global(.fk-top span) { opacity: .85; }
  .fk :global(.fk-ava) { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 4px; color: #fff; font: 700 11px/1 Tahoma, sans-serif; vertical-align: middle; text-shadow: 0 1px 1px rgba(0, 0, 0, .4); }
  .fk :global(.fk-prof) { display: flex; align-items: center; gap: 14px; } .fk :global(.fk-prof .fk-ava) { width: 64px; height: 64px; font-size: 26px; border-radius: 8px; } .fk :global(.fk-prof h1) { margin: 0; }
  .fk :global(.fk-wall) { list-style: none; padding: 0; } .fk :global(.fk-wall li) { padding: 7px 0; border-bottom: 1px solid #e3e7ec; } .fk :global(.fk-wall small) { color: #888; }
  .fk :global(.fk-form) { display: flex; gap: 6px; flex-wrap: wrap; } .fk :global(.fk-form input[name="s"]) { flex: 1 1 200px; min-width: 0; }
  .fk :global(.fk-grid) { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
  .fk :global(.fk-th) { display: flex; flex-direction: column; gap: 4px; text-decoration: none; } .fk :global(.fk-th img) { width: 100%; height: auto; border: 1px solid #bbb; }
  .fk :global(.fk-big) { position: relative; display: inline-block; max-width: 100%; } .fk :global(.fk-big img) { max-width: 100%; height: auto; border: 1px solid #999; }
  .fk :global(.fk-video::after) { content: "▶"; position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px; display: grid; place-items: center; border-radius: 50%; background: rgba(0, 0, 0, .6); color: #fff; font-size: 24px; }
  .fk :global(.fk-post) { margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #ddd; } .fk :global(.fk-post blockquote) { margin: 6px 0 6px 10px; padding-left: 10px; border-left: 3px solid #b5c4a0; color: #444; } .fk :global(.fk-post img) { max-width: 100%; height: auto; }
  .fk :global(.fk-site .small) { font-size: 11px; color: #777; }
  /* phones */
  .compact .xp-title { height: 34px; } .compact .xp-cap { width: 34px; height: 28px; }
  .compact .mbrow :global(.fk-mb) { flex-wrap: wrap; } .compact .mbrow :global(.mb-l) { padding: 11px 7px; }
  .compact .nav { gap: 2px; padding: 3px; } .compact .bk { width: 40px; height: 40px; } .compact .nb, .compact .star { width: 40px; height: 40px; } .compact .url { height: 40px; } .compact .url input { font-size: 16px; } .compact .ub { width: 34px; height: 38px; }
  .compact .fav { left: auto; right: -120px; width: min(300px, 92vw); } .compact .fav .xp-btn, .compact .fav input { min-height: 40px; }
  .compact .fbar { height: 44px; justify-content: space-between; } .compact .fb { width: 40px; height: 40px; justify-content: center; padding: 0; }
  .compact .mh select { flex: 1; min-width: 0; height: 36px; } .compact .mh form { display: none; } .compact .mx, .compact .ar { width: 40px; min-height: 40px; }
  .compact .tabs { height: 44px; } .compact .ts { overflow-x: auto; scrollbar-width: none; } .compact .tab { flex: none; width: 150px; height: 40px; } .compact .tx { width: 32px; height: 32px; } .compact .nt { width: 44px; height: 40px; }
  .compact .side { position: absolute; inset: 0; z-index: 20; width: auto; border: 0; }
  .compact .find .xp-btn, .compact .find input, .compact .fx { min-height: 40px; } .compact .find input { width: 140px; } .compact .fx { width: 40px; }
  .compact .pics button, .compact .up .xp-btn, .compact .op .xp-btn, .compact .ab .xp-btn, .compact .op input { min-height: 40px; }
</style>
