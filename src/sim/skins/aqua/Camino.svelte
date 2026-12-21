<!--
  Camino 1.5 on Mac OS X 10.4 (2007): Gecko in a Cocoa window. The unified grey toolbar with round
  Back, Forward, Reload and Stop, the Location field with the feed icon, the Search field and its
  engines, the Bookmark Bar, tabs that appear with the second page, the status bar. What Camino was
  known for works: annoyance blocking (pop-ups with a notice bar and exceptions, ads, Flash behind a
  play button), the Bookmark Manager inside the tab with the Top Ten List and Address Book, session
  restore after an unexpected quit, feed detection and tab jumpback. Menus live in the Mac's menu
  bar (desktops/aqua.svelte). Drawn after period screenshots; pictures made for this site.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Page } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { SEP, savePage, printPage, copySelection, type Menu, type MenuItem } from "$sim/parts/menus";
  import { adFor } from "$sim/skins/gecko/gecko.svelte";
  import { aqua, cmd, isCmd, hostOf, isWeb } from "./aqua.svelte";
  import { CM, POPUP_SITES, FLASH_SITES, FEED_SITES, flashHtml, swfBody } from "./camino";
  import AquaWin from "./parts/AquaWin.svelte";
  import AquaMenu from "./parts/AquaMenu.svelte";
  import AquaPanel from "./parts/AquaPanel.svelte";
  import CmBookmarks, { type Coll, type Imported } from "./parts/CmBookmarks.svelte";
  import CmPrefs, { type CmCfg } from "./parts/CmPrefs.svelte";
  import "./aqua.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  // ---------- settings ----------
  const DEF: CmCfg = { home: "home.ice/", newTab: "blank", remember: false, engine: "icepick", background: false, single: false, js: true, plugins: true, popups: true, ads: false, flash: false, allow: [], toolbar: true, bmbar: true, status: true, labels: true };
  // svelte-ignore state_referenced_locally
  let cfg = $state<CmCfg>({ ...DEF, ...sim.getState("cfg", {}) });
  function set(p: Partial<CmCfg>, reload = false) { Object.assign(cfg, p); sim.setState("cfg", $state.snapshot(cfg)); sim.homeUrl = cfg.home; if (reload) sim.reload(); }
  // svelte-ignore state_referenced_locally
  sim.start = cfg.home;
  // svelte-ignore state_referenced_locally
  sim.homeUrl = cfg.home;
  // svelte-ignore state_referenced_locally
  if (!cfg.js) sim.capsOverride = { js: 0 };
  const newTabUrl = () => (cfg.newTab === "home" ? cfg.home : "about:blank");

  // ---------- bookmarks: Bar or Menu, visits for the Top Ten List, imported collections ----------
  // svelte-ignore state_referenced_locally
  let where = $state<Record<string, "bar" | "menu">>(sim.getState("where", Object.fromEntries(sim.bookmarks.map((x) => [x.url, "bar"]))));
  // svelte-ignore state_referenced_locally
  let counts = $state<Record<string, number>>(sim.getState("counts", {}));
  // svelte-ignore state_referenced_locally
  let imports = $state<Imported[]>(sim.getState("imports", []));
  $effect(() => { sim.setState("where", $state.snapshot(where)); });
  $effect(() => { sim.setState("counts", $state.snapshot(counts)); });
  $effect(() => { sim.setState("imports", $state.snapshot(imports)); });
  const barItems = $derived(sim.bookmarks.filter((x) => (where[x.url] ?? "menu") === "bar"));
  const menuItems = $derived(sim.bookmarks.filter((x) => (where[x.url] ?? "menu") === "menu"));
  let coll = $state<Coll>("bar");

  // ---------- session: remembered on quit, offered back after an unexpected one ----------
  // svelte-ignore state_referenced_locally
  const last = sim.getState<{ urls: string[]; ti: number } | null>("session", null);
  // svelte-ignore state_referenced_locally
  const crashed = sim.getState<string>("quit", "clean") === "dirty";
  let restoreAsk = $state(false);
  // svelte-ignore state_referenced_locally
  sim.setState("quit", "dirty");
  let booted = false;
  $effect(() => {
    if (booted || !sim.tabs.length) return;
    booted = true;
    if (last?.urls?.length) { if (cfg.remember) restore(); else if (crashed) restoreAsk = true; }
  });
  function restore() {
    restoreAsk = false;
    if (!last) return;
    last.urls.forEach((u, i) => (i === 0 ? sim.go(u) : sim.newTab(u)));
    sim.switchTab(Math.min(last.ti, sim.tabs.length - 1));
  }
  $effect(() => { const urls = sim.tabs.map((t) => t.h[t.i]).filter((u): u is string => !!u); if (booted && urls.length) sim.setState("session", { urls, ti: sim.ti }); });
  function quit() { sim.setState("quit", "clean"); sim.exit(); }

  // ---------- what pages do in Camino: ads, Flash, pop-ups, feeds ----------
  // A page Camino has dressed carries a mark (the tab keeps its own proxy of the object, so a
  // WeakSet of the objects would not recognise it).
  type Dressed = Page & { cmDone?: boolean };
  $effect(() => {
    const tab = sim.tab, p = sim.page as Dressed | null, url = sim.url;
    if (!tab || !p || tab.busy || p.cmDone || !isWeb(url)) return;
    const host = hostOf(url);
    let html = p.html;
    if (cfg.plugins && FLASH_SITES.includes(host)) {
      const f = flashHtml(host, cfg.flash, T), i = html.indexOf("</h1>");
      html = i >= 0 ? html.slice(0, i + 5) + f + html.slice(i + 5) : f + html;
    }
    const ad = cfg.ads ? null : adFor(url, sim.lang);
    if (ad) html = `<div class="cm-ad">${ad}</div>` + html;
    const np: Dressed = { ...p, html, cmDone: true };
    tab.page = np;
    if (sim.isBookmarked(url)) counts[url] = (counts[url] ?? 0) + 1;
    if (POPUP_SITES.includes(host)) {
      if (cfg.popups && !cfg.allow.includes(host)) blocked = { host, url };
      else openPopup(host, url);
    } else blocked = null;
  });
  let blocked = $state<{ host: string; url: string } | null>(null);
  let popup = $state<{ host: string; html: string } | null>(null);
  let popRect = $state({ x: 760, y: 170, w: 300, h: 190 });
  function openPopup(host: string, url: string) {
    const ad = adFor(url, sim.lang) ?? "";
    if (cfg.single) { openInTab("search.ice/?q=" + encodeURIComponent(host.replace(".ice", "")), false); return; }
    popup = { host, html: ad };
  }
  function allowSite(host: string, url: string) { if (!cfg.allow.includes(host)) set({ allow: [...cfg.allow, host] }); blocked = null; openPopup(host, url); }
  const feedHere = $derived(isWeb(sim.url) && FEED_SITES.includes(hostOf(sim.url)) && !sim.tab?.busy);
  let feed = $state<{ title: string; items: { t: string; u: string }[] } | null>(null);
  let feedRect = $state({ x: 470, y: 110, w: 420, h: 400 });
  function openFeed() {
    const d = new DOMParser().parseFromString(sim.page?.html ?? "", "text/html");
    const items = [...d.querySelectorAll("li")].map((li) => ({ t: (li.textContent ?? "").trim(), u: li.querySelector("a")?.getAttribute("href") ?? "" })).filter((x) => x.t).slice(0, 30);
    feed = { title: sim.tab?.title ?? "", items };
  }
  // A click on the Flash placeholder starts the animation; ⌘-click on a link opens a tab.
  function pageClick(e: MouseEvent) {
    const el = e.target as Element;
    const play = el.closest(".cm-swf-play");
    if (play) { const box = play.closest(".cm-swf") as HTMLElement; box.innerHTML = `<span class="cm-swf-run">${swfBody(box.dataset.host ?? "", T)}</span>`; return; }
    const ad = el.closest(".cm-ad");
    if (ad) { e.preventDefault(); openInTab("search.ice/?q=" + encodeURIComponent((ad.querySelector("i")?.textContent ?? "").replace(".ice", "")), false); return; }
    const a = el.closest(".vp a[href]") as HTMLAnchorElement | null;
    if (a && (e.metaKey || e.ctrlKey || e.button === 1) && !/^https?:/.test(a.getAttribute("href")!)) { e.preventDefault(); e.stopPropagation(); openInTab(a.getAttribute("href")!, true); }
  }

  // ---------- tabs, with jumpback ----------
  const opener = new Map<number, number>();
  function openInTab(url: string, fromLink: boolean) {
    const from = sim.tab?.id, back = sim.ti;
    sim.newTab(url);
    if (fromLink && from !== undefined) opener.set(sim.tab.id, from);
    if (fromLink && cfg.background) sim.switchTab(back);
  }
  function closeTab(i = sim.ti) {
    const t = sim.tabs[i];
    if (!t) return;
    if (sim.tabs.length === 1) { quit(); return; }
    const op = opener.get(t.id), wasCur = i === sim.ti;
    opener.delete(t.id);
    sim.closeTab(i);
    if (wasCur && op !== undefined) { const k = sim.tabs.findIndex((x) => x.id === op); if (k >= 0) sim.switchTab(k); }
  }
  const titleOf = (t: (typeof sim.tabs)[number]) => { const u = t.h[t.i] ?? ""; return u === "about:bookmarks" ? T("Закладки", "Bookmarks") : u === "about:blank" ? T("Без названия", "Untitled") : t.busy && !t.title ? T("Загрузка...", "Loading...") : t.title || display(u, false); };

  // ---------- location and search ----------
  let loc = $state("");
  let typing = $state(false);
  let locEl = $state<HTMLInputElement>();
  $effect(() => { const u = sim.url; if (!typing) loc = u === "about:blank" ? "" : display(u, false); });
  const sugg = $derived(typing && loc.trim() ? [...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()].filter((v) => (v.url + " " + v.title).toLowerCase().includes(loc.trim().replace(/^https?:\/\//, "").toLowerCase())).slice(0, 6) : []);
  function go(e?: Event) { e?.preventDefault(); typing = false; if (loc.trim()) sim.go(loc.trim()); locEl?.blur(); }
  let sq = $state("");
  const ENGINES = $derived([["icepick", T("Ледоруб", "Icepick")], ["wiki", T("Энциклопедия", "Encyclopedia")], ["gazette", T("Ледовые ведомости", "Ice Gazette")]] as [CmCfg["engine"], string][]);
  function search(e?: Event, q = sq) {
    e?.preventDefault();
    const s = q.trim();
    if (!s) return;
    if (cfg.engine === "wiki") { const hit = BROWSERS.find((x) => [nameOf(x, "ru"), nameOf(x, "en")].some((n) => n.toLowerCase() === s.toLowerCase())); sim.go(hit ? "wiki.ice/" + hit.id : "search.ice/?q=" + encodeURIComponent(s + " " + T("браузер", "browser"))); }
    else if (cfg.engine === "gazette") { sim.go("news.ice/"); sim.later(() => sim.findIn(s), b.sim.lat * 1.5 + 200); }
    else sim.go("search.ice/?q=" + encodeURIComponent(s));
  }

  // ---------- menus, panels, sheets ----------
  let pm = $state<{ items: MenuItem[]; x: number; y: number } | null>(null);
  let root = $state<HTMLDivElement>();
  function popAt(e: MouseEvent, items: MenuItem[], below = true) {
    e.preventDefault();
    const r = root!.getBoundingClientRect(), k = r.width / root!.offsetWidth || 1;
    const t = (e.currentTarget as HTMLElement).getBoundingClientRect();
    pm = below && e.type === "click" ? { items, x: (t.left - r.left) / k, y: (t.bottom - r.top) / k } : { items, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  let prefsOpen = $state(false);
  let aboutOpen = $state(false);
  let dlOpen = $state(false);
  let findOpen = $state(false);
  let fq = $state("");
  let findRect = $state({ x: 420, y: 90, w: 380, h: 120 });
  let dlRect = $state({ x: 560, y: 120, w: 380, h: 260 });
  let aboutRect = $state({ x: 480, y: 140, w: 300, h: 250 });
  let downloads = $state<{ name: string; url: string; at: number }[]>([]);
  let addSheet = $state<{ title: string; url: string; to: "bar" | "menu" } | null>(null);
  let importOpen = $state(false);
  function addBookmark(url = sim.url, title = sim.tab?.title || url) { if (!url || !isWeb(url)) return; addSheet = { title, url, to: "menu" }; }
  function commitAdd() {
    const a = addSheet;
    if (!a) return;
    if (sim.isBookmarked(a.url)) sim.toggleBookmark(a.url);
    sim.toggleBookmark(a.url, a.title.trim() || a.url);
    where[a.url] = a.to;
    addSheet = null;
  }
  function save() { savePage(sim); downloads = [...downloads, { name: (sim.tab?.title || "page").replace(/[\\/:*?"<>|]/g, " ").trim() + ".html", url: sim.url, at: Date.now() }]; dlOpen = true; }
  function importFrom(id: string, label: string) {
    let items: { url: string; title: string }[] = [];
    try { items = JSON.parse(localStorage.getItem(`sim.${id}.bookmarks`) || "null") ?? []; } catch { items = []; }
    if (!items.length) items = [{ url: "home.ice/", title: T("Льдина", "The Floe") }, { url: "wiki.ice/" + id, title: label }];
    imports = [...imports, { name: T("Импорт из ", "Imported from ") + label, items }];
    importOpen = false;
    coll = `imp:${imports.length - 1}`;
    sim.go("about:bookmarks");
  }
  const showBookmarks = (c: Coll = "bar") => { coll = c; if (sim.url !== "about:bookmarks") sim.go("about:bookmarks"); };
  let tbMode = $state<"both" | "icon" | "text">("both");
  const tbItems = (): MenuItem[] => [
    { label: T("Значок и текст", "Icon & Text"), checked: tbMode === "both", act: () => (tbMode = "both") },
    { label: T("Только значок", "Icon Only"), checked: tbMode === "icon", act: () => (tbMode = "icon") },
    { label: T("Только текст", "Text Only"), checked: tbMode === "text", act: () => (tbMode = "text") },
    SEP, { label: T("Скрыть панель инструментов", "Hide Toolbar"), act: () => set({ toolbar: false }) },
  ];
  function histMenu(dir: -1 | 1): MenuItem[] {
    const t = sim.tab;
    if (!t) return [];
    const idx = dir < 0 ? t.h.map((_, i) => i).slice(0, t.i).reverse() : t.h.map((_, i) => i).slice(t.i + 1);
    return idx.slice(0, 12).map((i) => ({ label: sim.visits.find((v) => v.url === t.h[i])?.title || display(t.h[i], false), act: () => { t.i = i; sim.load(); } }));
  }
  let hold: ReturnType<typeof setTimeout> | undefined;
  function holdStart(e: PointerEvent, dir: -1 | 1) { const tgt = e.currentTarget as HTMLElement; hold = setTimeout(() => { const r = tgt.getBoundingClientRect(); popAt({ preventDefault() {}, type: "click", currentTarget: tgt, clientX: r.left, clientY: r.bottom } as unknown as MouseEvent, histMenu(dir)); }, 450); }

  const app = $derived<MenuItem[]>([
    { label: T("О программе Camino", "About Camino"), act: () => (aboutOpen = true) },
    SEP,
    { label: T("Настройки...", "Preferences..."), key: cmd(","), act: () => (prefsOpen = true) },
    SEP,
    { label: T("Скрыть Camino", "Hide Camino"), key: cmd("H"), act: () => (aqua.hidden = true) },
    { label: T("Показать все", "Show All"), disabled: !aqua.hidden && !aqua.min, act: () => aqua.show() },
    SEP,
    { label: T("Завершить Camino", "Quit Camino"), key: cmd("Q"), act: quit },
  ]);
  const menus = $derived<Menu[]>([
    { label: T("Файл", "File"), items: [
      { label: T("Новая вкладка", "New Tab"), key: cmd("T"), act: () => sim.newTab(newTabUrl()) },
      { label: T("Открыть адрес...", "Open Location..."), key: cmd("L"), act: () => locEl?.select() },
      SEP,
      { label: T("Закрыть окно", "Close Window"), key: cmd("W", { shift: true }), act: quit },
      { label: T("Закрыть вкладку", "Close Tab"), key: cmd("W"), act: () => closeTab() },
      { label: T("Сохранить как...", "Save As..."), key: cmd("S"), disabled: !isWeb(sim.url), act: save },
      SEP,
      { label: T("Импорт закладок...", "Import Bookmarks..."), act: () => (importOpen = true) },
      SEP,
      { label: T("Напечатать...", "Print..."), key: cmd("P"), disabled: !isWeb(sim.url), act: () => printPage(sim) },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Отменить", "Undo"), key: cmd("Z"), disabled: true },
      SEP,
      { label: T("Копировать", "Copy"), key: cmd("C"), act: copySelection },
      { label: T("Выделить все", "Select All"), key: cmd("A"), act: () => sim.selectAll() },
      SEP,
      { label: T("Найти...", "Find..."), key: cmd("F"), act: () => (findOpen = true) },
      { label: T("Найти далее", "Find Again"), key: cmd("G"), disabled: !sim.find?.count, act: () => sim.findStep(1) },
      { label: T("Найти выделенное", "Use Selection for Find"), key: cmd("E"), act: () => { const s = getSelection()?.toString().trim(); if (s) { fq = s; sim.findIn(s); findOpen = true; } } },
    ] },
    { label: T("Вид", "View"), items: [
      { label: cfg.toolbar ? T("Скрыть панель инструментов", "Hide Toolbar") : T("Показать панель инструментов", "Show Toolbar"), act: () => set({ toolbar: !cfg.toolbar }) },
      { label: cfg.bmbar ? T("Скрыть панель закладок", "Hide Bookmark Bar") : T("Показать панель закладок", "Show Bookmark Bar"), act: () => set({ bmbar: !cfg.bmbar }) },
      { label: cfg.status ? T("Скрыть строку состояния", "Hide Status Bar") : T("Показать строку состояния", "Show Status Bar"), act: () => set({ status: !cfg.status }) },
      SEP,
      { label: T("Остановить", "Stop"), key: cmd("."), disabled: !sim.tab?.busy, act: () => sim.stop() },
      { label: T("Обновить", "Reload Page"), key: cmd("R"), act: () => sim.reload() },
      SEP,
      { label: T("Крупнее текст", "Make Text Bigger"), key: cmd("+"), act: () => sim.zoomIn() },
      { label: T("Мельче текст", "Make Text Smaller"), key: cmd("−"), act: () => sim.zoomOut() },
      { label: T("Обычный текст", "Make Text Normal"), key: cmd("0"), disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
      SEP,
      { label: T("Исходный код страницы", "View Page Source"), key: cmd("U"), disabled: !isWeb(sim.url), act: () => openInTab("view-source:" + sim.url, false) },
    ] },
    { label: T("История", "History"), items: [
      { label: T("Назад", "Back"), key: cmd("["), disabled: !sim.canBack, act: () => sim.back() },
      { label: T("Вперёд", "Forward"), key: cmd("]"), disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: T("Домой", "Home"), key: cmd("H", { shift: true }), act: () => sim.home() },
      { label: T("Показать историю", "Show History"), key: cmd("Y"), act: () => showBookmarks("history") },
      SEP,
      ...[...sim.visits].reverse().slice(0, 12).map((v): MenuItem => ({ label: v.title || display(v.url, false), act: () => sim.go(v.url) })),
      ...(sim.closed.length ? [SEP, { label: T("Вернуть закрытую вкладку", "Reopen Closed Tab"), act: () => sim.reopenClosed() }] : []),
    ] },
    { label: T("Закладки", "Bookmarks"), items: [
      { label: T("Показать менеджер закладок", "Show Bookmark Manager"), key: cmd("B"), act: () => showBookmarks() },
      { label: T("Добавить закладку...", "Bookmark Current Page..."), key: cmd("D"), disabled: !isWeb(sim.url), act: () => addBookmark() },
      SEP,
      { label: T("Панель закладок", "Bookmark Bar"), items: barItems.length ? barItems.map((x) => ({ label: x.title, act: () => sim.go(x.url) })) : [{ label: T("Пусто", "Empty"), disabled: true }] },
      { label: T("Десятка лучших", "Top Ten List"), items: (() => { const top = sim.bookmarks.filter((x) => counts[x.url]).sort((a, c) => counts[c.url] - counts[a.url]).slice(0, 10); return top.length ? top.map((x) => ({ label: x.title, act: () => sim.go(x.url) })) : [{ label: T("Пусто", "Empty"), disabled: true }]; })() },
      SEP,
      ...menuItems.map((x): MenuItem => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: T("Окно", "Window"), items: [
      { label: T("Убрать в Dock", "Minimize"), key: cmd("M"), act: () => (aqua.min = true) },
      { label: T("Изменить масштаб", "Zoom"), act: () => (aqua.zoomed = !aqua.zoomed) },
      SEP,
      { label: T("Следующая вкладка", "Select Next Tab"), key: cmd("}"), disabled: sim.tabs.length < 2, act: () => sim.switchTab((sim.ti + 1) % sim.tabs.length) },
      { label: T("Предыдущая вкладка", "Select Previous Tab"), key: cmd("{"), disabled: sim.tabs.length < 2, act: () => sim.switchTab((sim.ti - 1 + sim.tabs.length) % sim.tabs.length) },
      SEP,
      { label: T("Загрузки", "Downloads"), key: cmd("L", { alt: true }), act: () => (dlOpen = true) },
      SEP,
      ...sim.tabs.map((t, i): MenuItem => ({ label: titleOf(t), checked: i === sim.ti, act: () => sim.switchTab(i) })),
    ] },
    { label: T("Справка", "Help"), items: [
      { label: T("Справка Camino", "Camino Help"), act: () => sim.go("wiki.ice/camino") },
      { label: T("Древо браузеров", "Browser family tree"), act: () => sim.go("wiki.ice/tree") },
      SEP,
      { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);
  $effect(() => { aqua.app = app; aqua.menus = menus; });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    if (e.key === "Escape") {
      if (pm) { pm = null; return true; }
      if (addSheet) { addSheet = null; return true; }
      if (findOpen) { findOpen = false; return true; }
      if (prefsOpen || aboutOpen || dlOpen || feed || importOpen) { prefsOpen = aboutOpen = dlOpen = importOpen = false; feed = null; return true; }
      if (popup) { popup = null; return true; }
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (!isCmd(e)) return false;
    const k = e.key.toLowerCase();
    if (/^[1-9]$/.test(k) && barItems[+k - 1]) { sim.go(barItems[+k - 1].url); return true; }
    if (typingNow && ["a", "c", "v", "x", "z"].includes(k)) return false;
    const map: Record<string, () => void> = e.shiftKey ? { w: quit, h: () => sim.home(), "{": () => sim.switchTab((sim.ti - 1 + sim.tabs.length) % sim.tabs.length), "}": () => sim.switchTab((sim.ti + 1) % sim.tabs.length), "[": () => sim.switchTab((sim.ti - 1 + sim.tabs.length) % sim.tabs.length), "]": () => sim.switchTab((sim.ti + 1) % sim.tabs.length) }
      : { t: () => sim.newTab(newTabUrl()), w: () => closeTab(), l: () => locEl?.select(), r: () => sim.reload(), ".": () => sim.stop(), "[": () => sim.back(), "]": () => sim.fwd(), b: () => showBookmarks(), y: () => showBookmarks("history"), d: () => addBookmark(), f: () => (findOpen = true), g: () => sim.findStep(1), ",": () => (prefsOpen = true), q: quit, m: () => (aqua.min = true), h: () => (aqua.hidden = true), "=": () => sim.zoomIn(), "+": () => sim.zoomIn(), "-": () => sim.zoomOut(), "0": () => sim.setZoom(1), u: () => isWeb(sim.url) && openInTab("view-source:" + sim.url, false), p: () => printPage(sim), s: () => isWeb(sim.url) && save() };
    if (map[k]) { map[k](); return true; }
    return false;
  };

  const status = $derived(sim.status || (sim.tab?.busy ? `${T("Загрузка", "Loading")} «${display(sim.url, false)}»...` : sim.page ? T("Готово", "Done") : ""));
  const winTitle = $derived(sim.tab ? titleOf(sim.tab) : "Camino");
</script>

{#snippet tb(id: string, icon: string, label: string, act: () => void, dis = false, extra?: (e: PointerEvent) => void)}
  <button class="tbb" disabled={dis} aria-label={label} title={label} onclick={act} onpointerdown={(e) => extra?.(e)} onpointerup={() => clearTimeout(hold)} onpointerleave={() => clearTimeout(hold)} oncontextmenu={(e) => { if (id === "back" || id === "fwd") popAt(e, histMenu(id === "back" ? -1 : 1), false); }}>
    {#if tbMode !== "text"}<span class="ti">{@html icon}</span>{/if}{#if (tbMode !== "icon" && !compact) || tbMode === "text"}<span class="tl">{label}</span>{/if}
  </button>
{/snippet}

<div class="cm aq" class:compact class:graphite={aqua.graphite} bind:this={root}>
  <AquaWin title={winTitle} look="unified" {compact} toolbarShown={cfg.toolbar} onclose={quit} ontoolbar={() => set({ toolbar: !cfg.toolbar })} closeLabel={T("Закрыть окно", "Close Window")}>
    {#snippet toolbar()}
      <div class="bar mode-{tbMode}" role="toolbar" aria-label={T("Панель инструментов", "Toolbar")} tabindex="-1" oncontextmenu={(e) => { if (!(e.target as Element).closest("input, .tbb")) popAt(e, tbItems(), false); }}>
        {@render tb("back", CM.back, T("Назад", "Back"), () => sim.back(), !sim.canBack, (e) => holdStart(e, -1))}
        {@render tb("fwd", CM.fwd, T("Вперёд", "Forward"), () => sim.fwd(), !sim.canFwd, (e) => holdStart(e, 1))}
        {#if !compact || !sim.tab?.busy}{@render tb("reload", CM.reload, T("Обновить", "Reload"), () => sim.reload(), !sim.url)}{/if}
        {#if !compact || sim.tab?.busy}{@render tb("stop", CM.stop, T("Стоп", "Stop"), () => sim.stop(), !sim.tab?.busy)}{/if}
        <form class="locw" onsubmit={go}>
          <div class="loc"><span class="fav">{@html CM.globe}</span>
            <input bind:this={locEl} class="li" bind:value={loc} oninput={() => (typing = true)} onfocus={(e) => e.currentTarget.select()} onblur={() => setTimeout(() => (typing = false), 150)} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} />
            {#if feedHere}<button type="button" class="feed" title={T("На этой странице есть лента", "This page has a feed")} aria-label={T("Лента новостей", "Feed")} onclick={openFeed}>{@html CM.feed}</button>{/if}
            {#if sugg.length}<div class="sug" role="listbox">{#each sugg as v (v.url)}<button type="button" role="option" aria-selected="false" onpointerdown={(e) => e.preventDefault()} onclick={() => { typing = false; sim.go(v.url); }}><span>{v.title}</span><small>{display(v.url, false)}</small></button>{/each}</div>{/if}
          </div>
          {#if tbMode !== "icon" && !compact}<span class="tl">{T("Адрес", "Location")}</span>{/if}
        </form>
        {#if !compact}
          <form class="srw" onsubmit={search}>
            <div class="srch"><button type="button" class="eng" aria-label={T("Поисковая система", "Search engine")} onclick={(e) => popAt(e, ENGINES.map(([k, l]) => ({ label: l, checked: cfg.engine === k, act: () => set({ engine: k }) })))}><svg viewBox="0 0 16 12" aria-hidden="true"><circle cx="5" cy="5" r="3.6" fill="none" stroke="#444" stroke-width="1.4" /><path d="M7.6 7.6l3 3" stroke="#444" stroke-width="1.6" /><path d="M11.5 5h4l-2 2.5z" fill="#444" /></svg></button>
              <input bind:value={sq} placeholder={ENGINES.find((x) => x[0] === cfg.engine)?.[1]} aria-label={T("Поиск", "Search")} spellcheck="false" />{#if sq}<button type="button" class="clr" aria-label={T("Очистить", "Clear")} onclick={() => (sq = "")}>×</button>{/if}</div>
            {#if tbMode !== "icon"}<span class="tl">{T("Поиск", "Search")}</span>{/if}
          </form>
        {/if}
        {@render tb("bm", CM.book, T("Закладки", "Bookmarks"), () => (sim.url === "about:bookmarks" ? sim.back() : showBookmarks()))}
      </div>
    {/snippet}

    {#if cfg.bmbar && !compact}
      <div class="bmb" role="toolbar" aria-label={T("Панель закладок", "Bookmark Bar")}>
        {#each barItems as x, i (x.url)}<button title={display(x.url, false) + (i < 9 ? `  (${cmd(String(i + 1))})` : "")} onclick={(e) => ((e.metaKey || e.ctrlKey) ? openInTab(x.url, true) : sim.go(x.url))} oncontextmenu={(e) => popAt(e, [{ label: T("Открыть в новой вкладке", "Open in New Tab"), act: () => openInTab(x.url, true) }, { label: T("Перенести в меню закладок", "Move to Bookmark Menu"), act: () => (where[x.url] = "menu") }, SEP, { label: T("Удалить", "Delete"), act: () => sim.toggleBookmark(x.url) }], false)}>{@html CM.globe}<span>{x.title}</span></button>{:else}<span class="mut">{T("Перетащите сюда ссылку или нажмите", "Drop links here or press")} {cmd("D")}</span>{/each}
      </div>
    {/if}

    {#if sim.tabs.length > 1}
      <div class="tabs" role="tablist">
        <div class="ts">{#each sim.tabs as t, i (t.id)}<div class="tab" class:on={i === sim.ti} role="tab" aria-selected={i === sim.ti} tabindex="-1" onclick={() => sim.switchTab(i)} onkeydown={(e) => { if (e.key === "Enter") sim.switchTab(i); }} onauxclick={(e) => { if (e.button === 1) closeTab(i); }}>
          <button class="tx" aria-label={T("Закрыть вкладку", "Close Tab")} title={T("Закрыть вкладку", "Close Tab")} onclick={(e) => { e.stopPropagation(); closeTab(i); }}>×</button>
          {#if t.busy}<span class="spin"></span>{:else}<span class="tf">{@html CM.globe}</span>{/if}<span class="tt">{titleOf(t)}</span></div>{/each}</div>
        <button class="ovf" aria-label={T("Все вкладки", "All tabs")} title={T("Все вкладки", "All tabs")} onclick={(e) => popAt(e, sim.tabs.map((t, i) => ({ label: titleOf(t), checked: i === sim.ti, act: () => sim.switchTab(i) })))}>»</button>
      </div>
    {/if}

    {#if blocked}
      <div class="pop" role="status">
        <span>{T(`Camino не дал сайту ${blocked.host} открыть всплывающее окно.`, `Camino has prevented ${blocked.host} from opening a pop-up window.`)}</span>
        <button class="aq-btn" onclick={() => blocked && allowSite(blocked.host, blocked.url)}>{T("Всегда разрешать для этого сайта", "Always Allow Pop-ups from This Site")}</button>
        <button class="aq-btn" onclick={() => { if (blocked) openPopup(blocked.host, blocked.url); blocked = null; }}>{T("Открыть окно", "Open Blocked Pop-up")}</button>
        <button class="px" aria-label={T("Закрыть", "Close")} onclick={() => (blocked = null)}>×</button>
      </div>
    {/if}

    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="page aq-sb" onclickcapture={pageClick} onauxclick={pageClick} oncontextmenu={(e) => {
      const el = e.target as Element, a = el.closest(".vp a[href]") as HTMLAnchorElement | null, sel = getSelection()?.toString().trim() ?? "";
      if (!el.closest(".vp") || el.closest("input, textarea")) return;
      const href = a?.getAttribute("href");
      popAt(e, href && !/^https?:/.test(href) ? [
        { label: T("Открыть ссылку в новой вкладке", "Open Link in New Tab"), act: () => openInTab(href, true) },
        { label: T("Добавить ссылку в закладки...", "Bookmark This Link..."), act: () => addBookmark(normalize(href) ?? href, a?.textContent?.trim() || href) },
        { label: T("Скопировать адрес ссылки", "Copy Link Location"), act: () => navigator.clipboard?.writeText(display(normalize(href) ?? href, false)).catch(() => {}) },
      ] : [
        ...(sel ? [{ label: T(`Искать «${sel.slice(0, 24)}»`, `Search for "${sel.slice(0, 24)}"`), act: () => search(undefined, sel) }, { label: T("Копировать", "Copy"), act: copySelection }, SEP] : []),
        { label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, SEP,
        { label: T("Добавить в закладки...", "Bookmark This Page..."), disabled: !isWeb(sim.url), act: () => addBookmark() }, { label: T("Исходный код", "View Page Source"), disabled: !isWeb(sim.url), act: () => openInTab("view-source:" + sim.url, false) },
      ], false);
    }}>
      {#if sim.url === "about:bookmarks"}
        <CmBookmarks {sim} {compact} bind:coll {where} {counts} {imports} onopen={(u, tab) => (tab ? openInTab(u, true) : sim.go(u))} onadd={(to) => { sim.prompt(T("Адрес закладки", "Bookmark location"), "", (v) => { const u = normalize(v); if (u) { if (!sim.isBookmarked(u)) sim.toggleBookmark(u, display(u, false)); where[u] = to; } }, { title: T("Новая закладка", "New Bookmark") }); }}
          onmove={(u, to) => (where[u] = to)} onclearhistory={() => sim.confirm(T("Очистить всю историю?", "Clear all history?"), () => (sim.visits = []), { title: T("Очистить историю", "Clear History") })} />
      {:else}
        <Viewport {sim} ua="modern" class="aq-sb" />
      {/if}
    </div>

    {#if cfg.status && !compact}
      <div class="stb" role="status"><span class="st">{status}</span>{#if sim.tab?.busy}<span class="prg"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}</div>
    {/if}

    {#if restoreAsk}
      <div class="sheet" role="alertdialog" aria-label={T("Восстановить страницы", "Restore pages")}>
        <span class="si">{@html mark(b)}</span>
        <div><b>{T("Camino был закрыт неожиданно.", "Camino quit unexpectedly.")}</b><p>{T(`Открыть страницы, которые были открыты в прошлый раз (${last?.urls.length ?? 0})?`, `Would you like to restore the pages that were open last time (${last?.urls.length ?? 0})?`)}</p>
          <div class="sb"><button class="aq-btn" onclick={() => (restoreAsk = false)}>{T("Не восстанавливать", "Don't Restore")}</button><button class="aq-btn def" onclick={restore}>{T("Восстановить", "Restore")}</button></div></div>
      </div>
    {/if}
    {#if addSheet}
      <form class="sheet add" onsubmit={(e) => { e.preventDefault(); commitAdd(); }} aria-label={T("Добавить закладку", "Add Bookmark")}>
        <div class="full"><b>{T("Добавить закладку", "Add Bookmark")}</b>
          <label>{T("Название:", "Title:")} <input class="aq-field" bind:value={addSheet.title} /></label>
          <label>{T("Где:", "Create in:")} <select class="aq-pop" bind:value={addSheet.to}><option value="bar">{T("Панель закладок", "Bookmark Bar")}</option><option value="menu">{T("Меню закладок", "Bookmark Menu")}</option></select></label>
          <div class="sb"><button type="button" class="aq-btn" onclick={() => (addSheet = null)}>{T("Отменить", "Cancel")}</button><button type="submit" class="aq-btn def">{T("Добавить", "Add")}</button></div></div>
      </form>
    {/if}
    {#if importOpen}
      <div class="sheet" role="dialog" aria-label={T("Импорт закладок", "Import Bookmarks")}>
        <div class="full"><b>{T("Импортировать закладки из:", "Import bookmarks from:")}</b>
          <div class="imp">{#each [["icab", "iCab"], ["safari", "Safari"], ["firefox", "Firefox"], ["seamonkey", "SeaMonkey"]] as [id, l] (id)}<button class="aq-btn" onclick={() => importFrom(id, l)}>{l}</button>{/each}</div>
          <div class="sb"><button class="aq-btn" onclick={() => (importOpen = false)}>{T("Отменить", "Cancel")}</button></div></div>
      </div>
    {/if}
  </AquaWin>

  {#if popup}
    <AquaPanel title={popup.host} rect={popRect} {compact} z={360} done={T("Закрыть", "Close")} onclose={() => (popup = null)}>
      <button class="popad" onclick={() => { const h = popup?.host ?? ""; popup = null; openInTab("search.ice/?q=" + encodeURIComponent(h.replace(".ice", "")), false); }}>{@html popup.html}</button>
    </AquaPanel>
  {/if}
  {#if feed}
    <AquaPanel title={T("Лента: ", "Feed: ") + feed.title} rect={feedRect} {compact} z={350} done={T("Готово", "Done")} onclose={() => (feed = null)}>
      <div class="fd aq-sb">{#each feed.items as it, i (i)}<button disabled={!it.u} onclick={() => { if (it.u) { sim.go(it.u); feed = null; } }}><span class="dot"></span>{it.t}</button>{/each}</div>
    </AquaPanel>
  {/if}
  {#if findOpen}
    <AquaPanel title={T("Найти", "Find")} rect={findRect} {compact} utility z={355} done={T("Готово", "Done")} onclose={() => (findOpen = false)}>
      <form class="find" onsubmit={(e) => { e.preventDefault(); if (sim.find?.q === fq) sim.findStep(1); else sim.findIn(fq); }}>
        <!-- svelte-ignore a11y_autofocus -->
        <input class="aq-field" bind:value={fq} autofocus aria-label={T("Найти", "Find")} />
        <span class="mut">{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1} / ${sim.find.count}` : T("Не найдено", "Not found")) : ""}</span>
        <div class="sb"><button type="button" class="aq-btn" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}>{T("Назад", "Previous")}</button><button type="submit" class="aq-btn def">{T("Далее", "Next")}</button></div>
      </form>
    </AquaPanel>
  {/if}
  {#if dlOpen}
    <AquaPanel title={T("Загрузки", "Downloads")} rect={dlRect} {compact} z={345} done={T("Готово", "Done")} onclose={() => (dlOpen = false)}>
      <div class="dl aq-sb">{#each downloads as d, i (d.at + i)}<div class="dli"><span class="dic">{@html CM.globe}</span><span><b>{d.name}</b><small>{T("Готово", "Done")} · {display(d.url, false)}</small></span></div>{:else}<p class="mut">{T("Загрузок нет. Сохраните страницу командой «Сохранить как».", "No downloads. Save a page with Save As.")}</p>{/each}</div>
      <div class="dlf"><button class="aq-btn" disabled={!downloads.length} onclick={() => (downloads = [])}>{T("Очистить", "Clean Up")}</button></div>
    </AquaPanel>
  {/if}
  {#if aboutOpen}
    <AquaPanel title={T("О программе Camino", "About Camino")} rect={aboutRect} {compact} z={365} done={T("Готово", "Done")} onclose={() => (aboutOpen = false)}>
      <div class="about"><span class="big">{@html mark(b)}</span><b>Camino</b><span>{T("Версия 1.5 (Gecko 1.8.1)", "Version 1.5 (Gecko 1.8.1)")}</span><span class="mut">caminobrowser.org</span><button class="aq-btn" onclick={() => { aboutOpen = false; sim.info(); }}>{T("Карточка на айсберге", "Card on the iceberg")}</button></div>
    </AquaPanel>
  {/if}
  {#if prefsOpen}<CmPrefs {sim} {cfg} {compact} onset={set} onclose={() => (prefsOpen = false)} />{/if}
  {#if pm}<AquaMenu items={pm.items} x={pm.x} y={pm.y} onclose={() => (pm = null)} />{/if}
  <Dialog {sim} variant="modern" title="Camino" />
</div>

<style>
  .cm { position: relative; width: 100%; height: 100%; --dlg-font: 13px/1.4 "Lucida Grande", Geneva, sans-serif; --dlg-accent: #3a7be0; }
  .bar { display: flex; align-items: flex-end; gap: 2px; padding: 2px 8px 4px; user-select: none; }
  .tbb { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 50px; padding: 0 2px; border: 0; background: none; cursor: default; }
  .tbb .ti { width: 28px; height: 28px; display: block; } .tbb .ti :global(svg) { width: 100%; height: 100%; display: block; }
  .tbb:active:not(:disabled) .ti { filter: brightness(.8); }
  .tbb:disabled .ti { filter: grayscale(1) opacity(.45); }
  .tl { font-size: 11px; color: #222; text-shadow: 0 1px rgba(255, 255, 255, .6); white-space: nowrap; }
  .tbb:disabled .tl { color: #888; }
  .mode-text .tbb { min-width: 0; padding: 3px 6px; border: 1px solid rgba(0, 0, 0, .3); border-radius: 10px; background: linear-gradient(#fff, #e4e4e4); }
  .locw, .srw { display: flex; flex-direction: column; align-items: center; gap: 1px; }
  .locw { flex: 1; min-width: 0; margin: 0 6px; }
  .loc { position: relative; width: 100%; height: 22px; display: flex; align-items: center; background: #fff; border: 1px solid #8e8e8e; border-top-color: #5e5e5e; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .25); margin-bottom: 4px; }
  .mode-icon .loc { margin-bottom: 4px; }
  .fav { width: 16px; height: 16px; margin: 0 3px 0 4px; flex: none; } .fav :global(svg) { width: 16px; height: 16px; display: block; }
  .li { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; padding: 0 4px 0 0; font: 13px/1 var(--aq-font); background: transparent; }
  .feed { width: 18px; height: 18px; flex: none; padding: 0; margin-right: 3px; border: 0; background: none; cursor: default; } .feed :global(svg) { width: 16px; height: 16px; display: block; }
  .sug { position: absolute; left: -1px; right: -1px; top: 100%; z-index: 60; background: #fff; border: 1px solid #8e8e8e; box-shadow: 0 4px 12px rgba(0, 0, 0, .3); display: flex; flex-direction: column; }
  .sug button { display: flex; justify-content: space-between; gap: 10px; padding: 3px 8px; border: 0; background: none; font: 12px/1.3 var(--aq-font); text-align: left; cursor: default; }
  .sug button:hover { background: var(--aq-sel); color: #fff; } .sug small { color: #888; white-space: nowrap; } .sug button:hover small { color: #e6eeff; }
  .srw { width: 210px; flex: none; margin-right: 6px; }
  .srch { width: 100%; height: 22px; display: flex; align-items: center; border: 1px solid #8e8e8e; border-radius: 11px; background: #fff; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .25); margin-bottom: 4px; }
  .eng { width: 26px; height: 20px; flex: none; padding: 0 0 0 5px; border: 0; background: none; cursor: default; } .eng svg { width: 16px; height: 12px; }
  .srch input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: 12px/1 var(--aq-font); }
  .clr { width: 16px; height: 16px; margin-right: 4px; padding: 0; border: 0; border-radius: 50%; background: #9a9a9a; color: #fff; font: 700 12px/16px var(--aq-font); cursor: default; }
  .bmb { flex: none; display: flex; align-items: center; gap: 2px; height: 22px; padding: 0 6px; background: linear-gradient(#ececec, #dedede); border-bottom: 1px solid #9a9a9a; overflow: hidden; }
  .bmb button { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; gap: 4px; height: 18px; padding: 0 6px; border: 0; border-radius: 9px; background: none; font: 11px/1 var(--aq-font); cursor: default; }
  .bmb button:hover { background: rgba(0, 0, 0, .12); } .bmb button :global(svg) { width: 14px; height: 14px; flex: none; } .bmb span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 160px; }
  .bmb .mut { font-size: 11px; }
  .tabs { flex: none; display: flex; align-items: flex-end; height: 24px; padding: 0 0 0 6px; background: linear-gradient(#d8d8d8, #c6c6c6); border-bottom: 1px solid #8a8a8a; }
  .ts { flex: 1; min-width: 0; display: flex; overflow: hidden; }
  .tab { flex: 0 1 200px; min-width: 70px; height: 21px; display: flex; align-items: center; gap: 4px; padding: 0 8px 0 4px; margin-right: -1px; border: 1px solid #8a8a8a; border-bottom: 0; border-radius: 4px 4px 0 0; background: linear-gradient(#e2e2e2, #cdcdcd); font: 11px/1 var(--aq-font); cursor: default; }
  .tab.on { height: 23px; background: linear-gradient(#fafafa, #ececec); position: relative; z-index: 1; margin-bottom: -1px; }
  .tx { width: 14px; height: 14px; flex: none; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .18); color: #fff; font: 700 11px/14px var(--aq-font); cursor: default; }
  .tx:hover { background: #d83a2a; }
  .tf { width: 14px; height: 14px; flex: none; } .tf :global(svg) { width: 14px; height: 14px; display: block; }
  .tt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spin { width: 12px; height: 12px; flex: none; border-radius: 50%; border: 2px solid rgba(0, 0, 0, .15); border-top-color: #555; animation: sp 1s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .ovf { width: 24px; height: 22px; flex: none; border: 0; background: none; font: 700 13px/1 var(--aq-font); cursor: default; }
  .pop { flex: none; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 4px 10px; background: linear-gradient(#fff8c4, #f3e48f); border-bottom: 1px solid #b9a743; font-size: 12px; }
  .pop span { flex: 1; min-width: 200px; } .pop .aq-btn { height: 19px; font-size: 11px; padding: 0 10px; min-width: 0; }
  .px { width: 18px; height: 18px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .25); color: #fff; font: 700 13px/18px var(--aq-font); padding: 0; cursor: default; }
  .page { flex: 1; min-height: 0; position: relative; background: #fff; }
  .page :global(.vp) { position: absolute; inset: 0; height: auto; }
  .stb { flex: none; display: flex; align-items: center; gap: 10px; height: 17px; padding: 0 10px; background: linear-gradient(#e6e6e6, #cfcfcf); border-top: 1px solid #9a9a9a; font-size: 11px; color: #222; }
  .st { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .prg { width: 120px; height: 9px; border: 1px solid #7a7a7a; border-radius: 5px; background: #fff; overflow: hidden; } .prg i { display: block; height: 100%; background: var(--aq-gel); }
  .sheet { position: absolute; top: 0; left: 50%; transform: translateX(-50%); z-index: 70; width: min(460px, 100%); display: flex; gap: 12px; padding: 16px 18px; background: #ececec; border: 1px solid #8a8a8a; border-top: 0; border-radius: 0 0 6px 6px; box-shadow: 0 8px 22px rgba(0, 0, 0, .45); animation: drop .2s ease-out; }
  @keyframes drop { from { transform: translate(-50%, -100%); } }
  .sheet p { margin: 6px 0 0; } .sheet .si :global(.mk) { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; background: var(--mk-bg); color: var(--mk-fg); font: 700 20px/1 Georgia, serif; }
  .sheet .full { flex: 1; display: flex; flex-direction: column; gap: 10px; } .sheet label { display: flex; align-items: center; gap: 8px; } .sheet label input { flex: 1; }
  .sb { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
  .imp { display: flex; gap: 8px; flex-wrap: wrap; }
  .popad { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; margin: 0; padding: 12px; border: 0; cursor: pointer; text-align: center; background: repeating-linear-gradient(45deg, #ffef5c 0 12px, #ffe23a 12px 24px); font: 13px/1.3 Verdana, sans-serif; color: #111; }
  .popad :global(b) { font-size: 16px; color: #c4001a; } .popad :global(i) { color: #0033aa; text-decoration: underline; }
  .fd { flex: 1; overflow: auto; background: #fff; }
  .fd button { width: 100%; display: flex; gap: 8px; align-items: baseline; padding: 6px 12px; border: 0; border-bottom: 1px solid #eee; background: none; text-align: left; font: 12px/1.4 var(--aq-font); cursor: default; }
  .fd button:hover:not(:disabled) { background: #e8f0fe; } .dot { width: 7px; height: 7px; border-radius: 50%; background: #3a7be0; flex: none; }
  .find { flex: 1; display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; } .find .sb { margin-top: 0; }
  .dl { flex: 1; overflow: auto; background: #fff; }
  .dli { display: flex; gap: 10px; align-items: center; padding: 6px 10px; border-bottom: 1px solid #eee; } .dli span { display: flex; flex-direction: column; } .dli small { color: #666; font-size: 11px; }
  .dic :global(svg) { width: 28px; height: 28px; display: block; }
  .dl .mut { padding: 14px; }
  .dlf { flex: none; display: flex; justify-content: flex-end; padding: 6px 10px; }
  .about { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 12px; text-align: center; }
  .about .big :global(.mk) { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: var(--mk-bg); color: var(--mk-fg); font: 700 26px/1 Georgia, serif; box-shadow: 0 3px 8px rgba(0, 0, 0, .35); }
  /* what Camino adds to pages */
  .cm :global(.cm-ad) { display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; margin: -14px -18px 12px; padding: 8px 12px; background: repeating-linear-gradient(45deg, #fff3a3 0 10px, #ffe96b 10px 20px); border-bottom: 2px solid #e0b400; font: 13px/1.3 Verdana, sans-serif; cursor: pointer; color: #222; }
  .cm :global(.cm-ad b) { color: #b00020; } .cm :global(.cm-ad i) { color: #0033aa; text-decoration: underline; }
  .cm :global(.cm-swf) { position: relative; width: 300px; max-width: 100%; height: 80px; margin: 8px 0; overflow: hidden; border: 1px solid #456; background: linear-gradient(#183a66, #4a86c8); color: #fff; font: 700 14px/1.2 Verdana, sans-serif; }
  .cm :global(.cm-swf-play) { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: 0; background: #d9d9d9 repeating-linear-gradient(45deg, rgba(0, 0, 0, .04) 0 6px, transparent 6px 12px); color: #333; font: 11px/1 Verdana, sans-serif; cursor: pointer; }
  .cm :global(.cm-swf-play svg) { width: 36px; height: 36px; }
  .cm :global(.cm-swf-run) { position: absolute; inset: 0; display: flex; align-items: flex-end; padding: 8px 10px; }
  .cm :global(.cm-swf-run b) { position: relative; z-index: 1; text-shadow: 0 1px 2px #000; }
  .cm :global(.cm-snow) { position: absolute; inset: 0; background-image: radial-gradient(circle, #fff 1.5px, transparent 2px), radial-gradient(circle, rgba(255, 255, 255, .7) 1px, transparent 1.5px); background-size: 24px 24px, 14px 14px; animation: cm-snow 3s linear infinite; }
  .cm :global(.cm-peng) { position: absolute; right: 18px; bottom: 6px; width: 26px; height: 34px; border-radius: 50% 50% 45% 45%; background: radial-gradient(ellipse at 50% 65%, #fff 38%, transparent 40%), #111; animation: cm-hop .8s ease-in-out infinite alternate; }
  @keyframes cm-snow { to { background-position: 0 24px, 7px 28px; } }
  @keyframes cm-hop { to { transform: translateY(-8px) rotate(6deg); } }
  /* compact */
  .compact .bar { padding: 4px 4px; gap: 0; align-items: center; } .compact .tbb { min-width: 40px; min-height: 44px; justify-content: center; } .compact .locw { margin: 0 4px; } .compact .loc { height: 36px; margin-bottom: 0; } .compact .li { font-size: 15px; }
  .compact .tabs { height: 44px; } .compact .ts { overflow-x: auto; scrollbar-width: none; } .compact .tab { flex: none; width: 150px; height: 40px; } .compact .tx { width: 26px; height: 26px; } .compact .ovf { width: 44px; height: 44px; }
  .compact .pop .aq-btn { height: 36px; } .compact .px { width: 36px; height: 36px; }
  .compact .sheet { width: 100%; flex-direction: column; }
  .compact :global(.cm-swf) { width: 100%; }
</style>
