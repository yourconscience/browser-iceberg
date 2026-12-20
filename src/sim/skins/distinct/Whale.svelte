<!--
  Naver Whale, 2026: the sidebar on the right edge (quick search, Papago, toolbox, scrapbook, Whale ON,
  mobile pages you add), the linked Dual tab, page capture, quick search on selected text, secret
  windows, and a new tab with a wallpaper, a clock and favorites.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field } from "$lib/catalog";
  import { display, normalize } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage, copySelection } from "$sim/parts/menus";
  import DxTabs from "./DxTabs.svelte";
  import DxOmni from "./DxOmni.svelte";
  import DxPop from "./DxPop.svelte";
  import DxMenu from "./DxMenu.svelte";
  import DxCtx from "./DxCtx.svelte";
  import DxFind from "./DxFind.svelte";
  import DxCaption from "./DxCaption.svelte";
  import DxSettings from "./DxSettings.svelte";
  import DxLists from "./DxLists.svelte";
  import DxMobile from "./DxMobile.svelte";
  import DxDial, { type Tile } from "./DxDial.svelte";
  import DxTiles from "./DxTiles.svelte";
  import DxSelect from "./DxSelect.svelte";
  import DxCapture from "./DxCapture.svelte";
  import DxWeb from "./DxWeb.svelte";
  import WhTools from "./WhTools.svelte";
  import WhOn from "./WhOn.svelte";
  import { Persist, WinState, Incognito, tidyTabs } from "./store.svelte";
  import { chromeKeys, internalOf, fav, iceNews, download, hostOf, tabTitle, gather, openBehind, loadIn, pageMenu, pageName, translateText, suggest, SEP, type MItem, type SSection, type MAction, type Dl, type Ctx } from "./kit";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  const L = (ru: string, en: string) => sim.t(ru, en);
  const NAMES: Record<string, [string, string]> = { settings: ["Настройки", "Settings"], history: ["История", "History"], downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"], on: ["Whale ON", "Whale ON"] };
  const KNOWN = Object.keys(NAMES);
  type Scrap = { id: number; url: string; title: string; text: string; at: number };
  // svelte-ignore state_referenced_locally
  const p = new Persist(sim, "prefs", { mode: "system" as "system" | "light" | "dark", skin: "#00b8f0", wall: "floe", side: true, left: false, pin: true, hidden: [] as string[], pages: ["news.ice/", "penguin.ice/"], bmBar: true, quick: true, linked: true, main: "clock" as "clock" | "fav" | "none", search: true, weather: true, news: true });
  // svelte-ignore state_referenced_locally
  const dial = new Persist<Tile[]>(sim, "dial", ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "wiki.ice/tree", "penguin.ice/"].map((url) => ({ url })));
  // svelte-ignore state_referenced_locally
  const scraps = new Persist<Scrap[]>(sim, "scraps", []);
  // svelte-ignore state_referenced_locally
  const dls = new Persist<Dl[]>(sim, "downloads", []);
  // svelte-ignore state_referenced_locally
  const priv = new Incognito(sim);
  const win = new WinState();
  // svelte-ignore state_referenced_locally
  tidyTabs(sim);

  const dark = $derived(priv.on || (p.v.mode === "system" ? sim.dark : p.v.mode === "dark"));
  let fly = $state<string | null>(null);
  let panel = $state<string | null>(null);
  let findOpen = $state(false);
  let shoot = $state<"area" | "view" | "full" | null>(null);
  let ctx = $state<Ctx | null>(null);
  let section = $state("basic");
  let msheet = $state<string | null>(null);
  let instant = $state("");
  let qs = $state("");
  let trText = $state("");
  let ntab = $state<"wall" | "skin" | "widget" | null>(null);
  let sel = $state<number[]>([]);
  let quickOpen = $state(false);
  let omni = $state<ReturnType<typeof DxOmni>>();
  let mobile = $state<ReturnType<typeof DxMobile>>();
  let q = $state("");

  const internal = $derived(internalOf(sim.url, KNOWN));
  $effect(() => { const n = internal; if (n?.startsWith("settings/")) section = n.slice(9); });
  const isNtp = $derived(sim.url === "newtab");
  const web = $derived(!!sim.page && sim.page.kind !== "newtab" && sim.page.kind !== "error" && !internal && !sim.url.startsWith("view-source:"));
  const readable = $derived(web && !sim.tab?.busy);
  const fv = $derived(fav(sim.url, sim.lang));
  const markHtml = $derived(mark(b, "w-mk"));

  // ---------- Dual tab: two pages in one tab, the left one can drive the right one ----------
  let dual = $state<{ l: number; r: number } | null>(null);
  let kept = "";
  const idx = (id: number) => sim.tabs.findIndex((t) => t.id === id);
  const inDual = $derived(!!dual && [dual.l, dual.r].includes(sim.tab?.id));
  $effect(() => { const d = dual; if (d && (idx(d.l) < 0 || idx(d.r) < 0)) untrack(() => (dual = null)); });
  const items = $derived(sim.tabs.flatMap((t, i) => { const d = dual; if (!d || (t.id !== d.l && t.id !== d.r)) return [i]; if (t.id === d.r) return []; return [sim.tab?.id === d.r ? idx(d.r) : i]; }));
  function openDual(href?: string, other?: number) {
    fly = null;
    if (inDual && dual) { if (href) loadIn(sim, dual.r, href); return; }
    const l = sim.tab.id, r = other ?? openBehind(sim, href ?? (kept || "newtab"));
    gather(sim, [l, r]);
    sim.switchTab(idx(l));
    dual = { l, r };
    sel = [];
  }
  function closeDual(keepBoth = false) {
    const d = dual;
    if (!d) return;
    const t = sim.tabs[idx(d.r)];
    kept = t?.h[t.i] ?? "";
    dual = null;
    sim.switchTab(idx(d.l));
    if (!keepBoth && idx(d.r) >= 0) sim.closeTab(idx(d.r));
  }
  function swapDual() { if (dual) { const { l, r } = dual; dual = { l: r, r: l }; gather(sim, [r, l]); if (idx(r) > idx(l)) sim.moveTab(idx(r), idx(l)); } }
  const route = (id: number, href: string) => { if (!p.v.linked || id !== dual?.l) return false; loadIn(sim, dual.r, href); return true; };

  // ---------- actions ----------
  function closeAll() {
    const was = !!fly || findOpen || !!msheet || !!shoot || !!ctx || !!ntab || !!mobile?.closeAll();
    fly = null; msheet = null; shoot = null; ctx = null; ntab = null;
    if (findOpen) { findOpen = false; sim.find = null; }
    return was;
  }
  function openFind() { closeAll(); findOpen = true; }
  function openInternal(n: string) { fly = null; msheet = null; if (isNtp || internal) sim.go("about:" + n); else sim.newTab("about:" + n); }
  function side(id: string) { if (compact) { msheet = id; return; } if (!p.v.side) p.patch({ side: true }); panel = panel === id ? null : id; }
  function show(id: string) { if (compact) msheet = id; else { if (!p.v.side) p.patch({ side: true }); panel = id; } }
  function addDl(d: Dl) { dls.v = [...dls.v, d]; if (compact) msheet = "downloads"; else fly = "downloads"; }
  function save() { const d = download(sim); if (d) addDl(d); }
  function translate() { sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru"); fly = null; }
  function quickSearch(text: string) { qs = text; show("quick"); }
  function papago(text: string) { trText = text; show("papago"); }
  function scrap(text = "") { scraps.v = [{ id: Date.now(), url: sim.url, title: sim.tab.title, text: text.slice(0, 300), at: Date.now() }, ...scraps.v]; show("scrap"); }
  function addPage(v: string) { const n = normalize(v); if (!n || n.startsWith("search.ice/?")) { sim.alert(L("Введите адрес сайта, например wiki.ice", "Enter a site address, for example wiki.ice"), { title: L("Добавить страницу", "Add mobile page"), icon: "warn" }); return; } if (!p.v.pages.includes(n)) p.patch({ pages: [...p.v.pages, n] }); show("m:" + n); }
  const askPage = () => sim.prompt(L("Адрес мобильной страницы", "Address of the mobile page"), web ? display(sim.url, true) : "wiki.ice", addPage, { title: L("Добавить в боковую панель", "Add to sidebar") });
  function pickTab(i: number, e: MouseEvent) { const id = sim.tabs[i].id; if (e.ctrlKey || e.metaKey || e.shiftKey) { const base = sel.length ? sel : [sim.tab.id]; sel = base.includes(id) ? base.filter((x) => x !== id) : [...base, id].slice(-2); return true; } sel = []; return false; }
  function tabMenu(i: number, e: MouseEvent) {
    const t = sim.tabs[i], d = !!dual && [dual.l, dual.r].includes(t.id), other = sel.length === 2 && sel.includes(t.id) ? sel.find((x) => x !== t.id)! : t.id !== sim.tab.id ? t.id : null;
    ctx = { x: e.clientX, y: e.clientY, items: [
      { icon: "arrow-clockwise", label: L("Обновить", "Reload"), act: () => { sim.switchTab(i); sim.reload(); } }, { icon: "copy", label: L("Дублировать", "Duplicate"), act: () => sim.duplicateTab(i) }, { icon: "push-pin", label: t.pinned ? L("Открепить", "Unpin") : L("Закрепить", "Pin"), act: () => { t.pinned = !t.pinned; } }, { icon: "speaker-slash", label: t.muted ? L("Включить звук", "Unmute site") : L("Отключить звук", "Mute site"), act: () => { t.muted = !t.muted; } }, SEP,
      { icon: "square-half", label: d ? L("Показать двумя вкладками", "View Dual tab pages in two tabs") : L("Открыть в двойной вкладке", "View in Dual tab"), act: () => { if (d) closeDual(true); else if (other !== null) openDual(undefined, other); else openDual(); } },
      { icon: "sidebar", label: L("Открыть в боковой панели", "Open page in sidebar"), disabled: !hostOf(t.h[t.i] ?? ""), act: () => { instant = t.h[t.i]; show("instant"); } }, SEP,
      { icon: "x", label: L("Закрыть", "Close"), key: "Ctrl+W", act: () => sim.closeTab(i) }, { label: L("Закрыть другие вкладки", "Close other tabs"), disabled: sim.tabs.length < 2, act: () => { for (const id of sim.tabs.map((x) => x.id)) if (id !== t.id) sim.closeTab(idx(id)); } }, { icon: "arrow-counter-clockwise", label: L("Открыть закрытую вкладку", "Reopen closed tab"), key: "Ctrl+Shift+T", act: () => sim.reopenClosed(), disabled: !sim.closed.length },
    ] };
  }
  function pageCtx(e: MouseEvent) {
    if (!web || !(e.target as Element).closest(".pr")) return;
    e.preventDefault();
    ctx = pageMenu(sim, e, {
      save,
      link: (href) => [{ icon: "square-half", label: L("Открыть ссылку в двойной вкладке", "Open link in Dual tab"), act: () => openDual(href) }, { icon: "sidebar", label: L("Открыть ссылку в боковой панели", "Open link in sidebar"), act: () => { instant = href; show("instant"); } }],
      sel: (text) => [{ icon: "lightning", label: L("Быстрый поиск", "Quick search"), act: () => quickSearch(text) }, { icon: "translate", label: L("Перевести в Papago", "Translate with Papago"), act: () => papago(text) }, { icon: "scissors", label: L("В альбом вырезок", "Add to Scrapbook"), act: () => scrap(text) }],
      page: [{ icon: "sidebar", label: L("Открыть страницу в боковой панели", "Open page in sidebar"), act: () => { instant = sim.url; show("instant"); } }, { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести страницу", "Translate page"), act: translate }, { icon: "camera", label: L("Захват", "Capture"), act: () => { shoot = "area"; } }],
    });
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = chromeKeys(sim, {
    find: openFind, focusUrl: () => (compact ? mobile?.focusUrl() : omni?.focus()), history: () => openInternal("history"), downloads: () => (compact ? (msheet = "downloads") : (fly = "downloads")), bookmarks: () => side("bookmarks"), priv: () => priv.enter(), save, escape: closeAll,
    extra: (e, typing) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") { if (inDual) closeDual(); else openDual(); return true; }
      if (!typing && e.altKey && /^Digit[1-3]$/.test(e.code) && web) { shoot = (["area", "view", "full"] as const)[+e.code[5] - 1]; return true; }
      return false;
    },
  });
  const bind = (k: string) => ({ get: () => fly === k, set: (v: boolean) => { fly = v ? k : fly === k ? null : fly; } });
  const bMenu = bind("menu"), bTr = bind("tr"), bCap = bind("cap"), bDl = bind("downloads"), bSite = bind("site");
  const flip = (k: string) => (fly = fly === k ? null : k);

  // ---------- sidebar, menu, settings ----------
  const APPS = $derived([["quick", "lightning", L("Быстрый поиск", "Quick search")], ["papago", "translate", L("Перевод Papago", "Papago translation")], ["tools", "dots-nine", L("Инструменты", "Toolbox")], ["bookmarks", "star", L("Закладки", "Bookmarks")], ["scrap", "scissors", L("Альбом вырезок", "Scrapbook")], ["on", "video-camera", "Whale ON"]] as [string, string, string][]);
  const apps = $derived(APPS.filter((a) => !p.v.hidden.includes(a[0])));
  const hide = (k: string) => p.patch({ hidden: p.v.hidden.includes(k) ? p.v.hidden.filter((x) => x !== k) : [...p.v.hidden, k] });
  const capItems = $derived<MItem[]>([{ icon: "selection-all", label: L("Выделить область", "Free select"), key: "Alt+1", act: () => { shoot = "area"; }, disabled: !web }, { icon: "frame-corners", label: L("Видимая часть", "Visible part"), key: "Alt+2", act: () => { shoot = "view"; }, disabled: !web }, { icon: "file", label: L("Вся страница", "Full page"), key: "Alt+3", act: () => { shoot = "full"; }, disabled: !web }]);
  const menu = $derived<MItem[]>([
    { icon: "plus", label: L("Новая вкладка", "New tab"), key: "Ctrl+T", act: () => sim.newTab() }, { icon: "detective", label: priv.on ? L("Закрыть секретное окно", "Close secret window") : L("Новое секретное окно", "New secret window"), key: "Ctrl+Shift+N", act: () => (priv.on ? priv.exit() : priv.enter()) }, { icon: "square-half", label: inDual ? L("Закрыть двойную вкладку", "Close Dual tab") : L("Двойная вкладка", "Open Dual tab"), key: "Ctrl+Shift+S", act: () => (inDual ? closeDual() : openDual()) }, SEP,
    { zoom: true, label: L("Масштаб", "Zoom") }, SEP,
    { icon: "star", label: L("Закладки", "Bookmarks"), key: "Ctrl+Shift+O", act: () => openInternal("bookmarks") }, { icon: "clock-counter-clockwise", label: L("История", "History"), key: "Ctrl+H", act: () => openInternal("history") }, { icon: "download-simple", label: L("Загрузки", "Downloads"), key: "Ctrl+J", act: () => openInternal("downloads") }, SEP,
    { icon: "camera", label: L("Захват", "Capture"), items: capItems }, { icon: "magnifying-glass", label: L("Найти на странице", "Find in page"), key: "Ctrl+F", act: openFind }, { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести страницу", "Translate page"), act: translate, disabled: !readable }, { icon: "floppy-disk", label: L("Сохранить страницу", "Save page as"), key: "Ctrl+S", act: save, disabled: !readable }, { icon: "printer", label: L("Печать", "Print"), key: "Ctrl+P", act: () => printPage(sim) }, SEP,
    { icon: "sidebar", label: p.v.side ? L("Скрыть боковую панель", "Hide Sidebar") : L("Показать боковую панель", "Show Sidebar"), act: () => p.patch({ side: !p.v.side }) }, { icon: "video-camera", label: "Whale ON", act: () => openInternal("on") }, { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") },
    { icon: "question", label: L("Справка", "Help"), items: [{ icon: "info", label: L("О Whale", "About Whale"), act: () => openInternal("settings/about") }, { icon: "book-open", label: L("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/whale") }, { icon: "iceberg", label: L("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] }, { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const SKINS = ["#00b8f0", "#03c75a", "#3d6bff", "#8a5bd6", "#ff6b8a", "#ff8a3d", "#5b6675"];
  const WALLS = $derived([["floe", L("Льдина", "The Floe"), "linear-gradient(180deg,#8fd0f2 0%,#cfeefb 48%,#2e8fc0 48.5%,#0d4a70)"], ["night", L("Полярная ночь", "Polar night"), "radial-gradient(60% 40% at 50% 30%,#2fe0a8,transparent),linear-gradient(180deg,#06142b,#123a5a 60%,#071523 60.5%)"], ["deep", L("Глубина", "The deep"), "radial-gradient(50% 60% at 50% 0%,#5fd8f5,transparent),linear-gradient(180deg,#0a7fb0,#052a4a)"], ["dawn", L("Рассвет", "Dawn"), "radial-gradient(40% 40% at 50% 62%,#fff3c4,transparent),linear-gradient(180deg,#f9a6b0,#ffd9a0 60%,#5f87a8 60.5%,#2d4f70)"], ["plain", L("Без фона", "Plain"), dark ? "#1d2126" : "#f2f5f8"]] as [string, string, string][]);
  const tog = (label: string, get: () => boolean, set: (v: boolean) => void, desc = "") => ({ kind: "toggle" as const, label, desc, get, set });
  const sections = $derived<SSection[]>([
    { id: "basic", label: L("Основные", "Basic"), icon: "gear-six", rows: [{ kind: "choice", style: "select", label: L("Режим", "Appearance mode"), get: () => p.v.mode, set: (v) => p.patch({ mode: v as "light" }), options: [{ v: "system", label: L("Как в системе", "System") }, { v: "light", label: L("Светлый", "Light") }, { v: "dark", label: L("Тёмный", "Dark") }] }, { kind: "choice", style: "swatch", label: L("Скин", "Skin"), get: () => p.v.skin, set: (v) => p.patch({ skin: v }), options: SKINS.map((c) => ({ v: c, label: c, color: c })) }, { kind: "color", label: L("Мой цвет", "MY Color"), get: () => p.v.skin, set: (v) => p.patch({ skin: v }) }, tog(L("Панель закладок", "Show bookmarks bar"), () => p.v.bmBar, (v) => p.patch({ bmBar: v })), { kind: "choice", style: "select", label: L("Язык", "Language"), get: () => prefs.lang, set: (v) => prefs.setLang(v as "ru"), options: [{ v: "ru", label: "Русский" }, { v: "en", label: "English" }] }] },
    { id: "sidebar", label: L("Боковая панель", "Sidebar"), icon: "sidebar", rows: [tog(L("Показывать боковую панель", "Show Sidebar"), () => p.v.side, (v) => p.patch({ side: v })), { kind: "choice", label: L("Положение", "Sidebar position"), get: () => (p.v.left ? "l" : "r"), set: (v) => p.patch({ left: v === "l" }), options: [{ v: "r", label: L("Справа", "On right") }, { v: "l", label: L("Слева", "On left") }] }, tog(L("Закрепить панель", "Pin side panel"), () => p.v.pin, (v) => p.patch({ pin: v }), L("Закреплённая панель стоит рядом со страницей, а не поверх неё", "A pinned panel stays next to the page instead of covering it")), ...APPS.map(([k, , lab]) => tog(lab, () => !p.v.hidden.includes(k), () => hide(k)))] },
    { id: "tabs", label: L("Окна и вкладки", "Windows and tabs"), icon: "tabs", rows: [tog(L("Связывать двойную вкладку", "Dual tab link"), () => p.v.linked, (v) => p.patch({ linked: v }), L("Ссылки из левой половины открываются в правой", "Links clicked on the left open on the right")), { kind: "button", label: L("Двойная вкладка", "Dual tab"), button: inDual ? L("Закрыть", "Close") : L("Открыть", "Open"), act: () => (inDual ? closeDual() : openDual("wiki.ice/")) }] },
    { id: "quicks", label: L("Быстрый поиск", "Quick search"), icon: "lightning", rows: [tog(L("Значок у выделенного текста", "Quick search button on selected text"), () => p.v.quick, (v) => p.patch({ quick: v }))] },
    { id: "newtab", label: L("Новая вкладка", "New tab"), icon: "house-simple", rows: [{ kind: "choice", style: "cards", label: L("Обои", "Wallpaper"), get: () => p.v.wall, set: (v) => p.patch({ wall: v }), options: WALLS.map(([v, label, preview]) => ({ v, label, preview })) }, tog(L("Окно поиска", "Search window"), () => p.v.search, (v) => p.patch({ search: v })), tog(L("Новости", "News"), () => p.v.news, (v) => p.patch({ news: v })), tog(L("Погода", "Weather"), () => p.v.weather, (v) => p.patch({ weather: v }))] },
    { id: "privacy", label: L("Конфиденциальность", "Privacy"), icon: "shield-check", rows: [{ kind: "button", label: L("История просмотра", "Browsing data"), desc: L(`Записей: ${sim.visits.length}`, `${sim.visits.length} items`), button: L("Удалить", "Delete"), act: () => sim.confirm(L("Удалить историю просмотра?", "Delete browsing history?"), () => (sim.visits = []), { title: L("Удалить данные", "Delete browsing data") }) }] },
    { id: "about", label: L("О Whale", "About Whale"), icon: "info", rows: [{ kind: "info", label: "Naver Whale", desc: `${L("Движок", "Engine")}: ${field(b, "eng", sim.lang)}. ${L("Создатель", "Made by")}: ${field(b, "by", sim.lang)}.` }, { kind: "button", label: L("Статья в энциклопедии", "Encyclopedia article"), button: L("Открыть", "Open"), act: () => sim.go("wiki.ice/whale") }, { kind: "button", label: L("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: L("Показать", "Show"), act: () => sim.info() }] },
  ]);
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 1000); return () => clearInterval(id); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-US");
  const news = $derived(iceNews(sim, 8));
  const tr = $derived(translateText(sim, trText));
  const trRu = $derived(trText ? /[а-яё]/i.test(trText) : sim.lang === "ru");
  function search(e: Event) { e.preventDefault(); const t = q.trim(); if (t) { q = ""; sim.go(t); } }
  const hits = (text: string) => suggest(sim, text.slice(0, 40), "whale", {}).filter((s) => s.kind !== "search" && s.kind !== "go").slice(0, 3);

  const mobileBar = $derived<MAction[]>([{ icon: "arrow-left", label: L("Назад", "Back"), act: () => sim.back(), disabled: !sim.canBack }, { icon: "arrow-right", label: L("Вперёд", "Forward"), act: () => sim.fwd(), disabled: !sim.canFwd }, { icon: "house-simple", label: L("Домой", "Home"), act: () => sim.home(), on: isNtp }, { icon: "tabs", label: L("Вкладки", "Tabs"), kind: "tabs" }, { icon: "list", label: L("Меню", "Menu"), kind: "menu" }]);
  const mobileMenu = $derived<MAction[]>([
    ...APPS.map(([k, icon, label]) => ({ icon, label, act: () => (k === "on" ? openInternal("on") : side(k)) })), { icon: "clock-counter-clockwise", label: L("История", "History"), act: () => openInternal("history") }, { icon: "download-simple", label: L("Загрузки", "Downloads"), act: () => side("downloads") },
    { icon: sim.isBookmarked() ? "check" : "plus-circle", label: L("В закладки", "Bookmark"), act: () => sim.toggleBookmark(), disabled: !readable, on: sim.isBookmarked() }, { icon: "translate", label: sim.pageLang ? L("Оригинал", "Original") : L("Перевести", "Translate"), act: translate, disabled: !readable, on: !!sim.pageLang }, { icon: "magnifying-glass", label: L("Найти", "Find in page"), act: openFind, disabled: !readable }, { icon: "camera", label: L("Захват", "Capture"), act: () => { shoot = "view"; }, disabled: !web },
    { icon: "detective", label: priv.on ? L("Выйти", "Leave secret") : L("Секретно", "Secret tab"), act: () => (priv.on ? priv.exit() : priv.enter()), on: priv.on }, { icon: "moon", label: L("Тёмный режим", "Dark mode"), act: () => p.patch({ mode: dark ? "light" : "dark" }), on: dark }, { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") }, { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
</script>

<div class="wh dx" class:dark class:priv={priv.on} class:compact style:--skin={p.v.skin}>
  {#if compact}
    <DxMobile bind:this={mobile} {sim} scheme="whale" internals={NAMES} placeholder={L("Поиск или адрес", "Search or enter URL")} page={pageArea} bar={mobileBar} menu={mobileMenu} sheet={sheetBody} sheetOpen={!!msheet} onsheetclose={() => (msheet = null)}>
      {#snippet urlLead()}<span class="m-lead">{#if priv.on}<Icon name="detective" />{:else if fv}<span class="fl" style:background={fv.color}>{fv.letter}</span>{:else}<Icon name="magnifying-glass" />{/if}</span>{/snippet}
      {#snippet urlTrail()}{#if readable}<button type="button" class="m-tr" class:on={!!sim.pageLang} aria-label={L("Перевести страницу", "Translate page")} onclick={translate}><Icon name="translate" /></button>{/if}{/snippet}
    </DxMobile>
    {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} class="m-find" />{/if}
  {:else}
    <div class="win">
      <header class="tb" role="presentation" ondblclick={(e) => { if (!(e.target as HTMLElement).closest("button, .tab")) win.toggleMax(); }}>
        {#if priv.on}<span class="pp"><Icon name="detective" />{L("Секретное окно", "Secret")}</span>{/if}
        <DxTabs {sim} names={NAMES} {items} selected={sel} onpick={pickTab} onctx={tabMenu} {badge} class="w-tabs" />
        <DxCaption {sim} {win} onclose={() => (priv.on ? priv.exit() : sim.exit())} />
      </header>
      <div class="tool">
        <button class="t-b" aria-label={L("Назад", "Back")} title={L("Назад", "Back")} disabled={!sim.canBack} onclick={() => sim.back()}><Icon name="arrow-left" /></button>
        <button class="t-b" aria-label={L("Вперёд", "Forward")} title={L("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => sim.fwd()}><Icon name="arrow-right" /></button>
        {#if sim.tab?.busy}<button class="t-b" aria-label={L("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" /></button>{:else}<button class="t-b" aria-label={L("Обновить", "Reload")} title={L("Обновить", "Reload")} onclick={() => sim.reload()}><Icon name="arrow-clockwise" /></button>{/if}
        <button class="t-b" aria-label={L("Домой", "Home")} title={L("Домой", "Home")} disabled={isNtp} onclick={() => sim.home()}><Icon name="house-simple" /></button>
        <DxOmni bind:this={omni} {sim} scheme="whale" internals={NAMES} placeholder={L("Введите запрос или адрес", "Search or enter web address")} class="w-om">
          {#snippet lead()}
            <DxPop bind:open={bSite.get, bSite.set} align="left" label={L("О сайте", "Site information")}>{#snippet trigger()}<button type="button" class="om-b" aria-label={L("Сведения о сайте", "Site information")} onclick={() => flip("site")}><Icon name={web ? "lock-simple" : "magnifying-glass"} /></button>{/snippet}<div class="pb0"><b>{web ? hostOf(sim.url) : "Whale"}</b><p>{web ? L("Безопасное соединение.", "The connection is secure.") : L("Страница самого браузера.", "This page is part of the browser.")}</p><button type="button" class="txb" onclick={() => openInternal("settings/privacy")}>{L("Настройки конфиденциальности", "Privacy settings")}</button></div></DxPop>
          {/snippet}
          {#snippet trail()}
            {#if readable}
              <DxPop bind:open={bTr.get, bTr.set} label="Papago">{#snippet trigger()}<button type="button" class="om-b" class:on={!!sim.pageLang} aria-label={L("Перевести страницу (Papago)", "Translate this page (Papago)")} title={L("Перевести страницу (Papago)", "Translate this page (Papago)")} onclick={() => flip("tr")}><Icon name="translate" /></button>{/snippet}
                <div class="pb0"><b class="pg"><span class="pl">あ가</span>Papago</b><p>{sim.pageLang ? L("Страница переведена.", "This page has been translated.") : L(`Перевести страницу на ${sim.lang === "ru" ? "английский" : "русский"}?`, `Translate this page into ${sim.lang === "ru" ? "English" : "Russian"}?`)}</p><div class="row"><button type="button" class="txb" onclick={() => { fly = null; show("papago"); }}>{L("Открыть Papago", "Open Papago")}</button><button type="button" class="txb pri" onclick={translate}>{sim.pageLang ? L("Оригинал", "Show original") : L("Перевести", "Translate")}</button></div></div></DxPop>
              <button type="button" class="om-b" aria-label={L("Добавить в альбом вырезок", "Add to Scrapbook")} title={L("Добавить в альбом вырезок", "Add to Scrapbook")} onclick={() => scrap()}><Icon name="scissors" /></button>
              <button type="button" class="om-b" class:star={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} aria-label={L("Закладка", "Bookmark this page")} title={L("Закладка", "Bookmark this page")} onclick={() => sim.toggleBookmark()}><Icon name="star" /></button>
            {/if}
          {/snippet}
        </DxOmni>
        <button class="t-b" class:on={inDual} aria-pressed={inDual} aria-label={inDual ? L("Закрыть двойную вкладку", "Close Dual tab") : L("Открыть двойную вкладку", "Open Dual tab")} title={L("Двойная вкладка (Ctrl+Shift+S)", "Dual tab (Ctrl+Shift+S)")} onclick={() => (inDual ? closeDual() : openDual())}><Icon name="square-half" /></button>
        <DxPop bind:open={bCap.get, bCap.set} label={L("Захват", "Capture")}>{#snippet trigger()}<button class="t-b" class:on={fly === "cap"} aria-label={L("Захват", "Capture")} title={L("Захват", "Capture")} onclick={() => flip("cap")}><Icon name="camera" /></button>{/snippet}<DxMenu items={capItems} {sim} onclose={() => (fly = null)} /></DxPop>
        {#if dls.v.length || fly === "downloads"}<DxPop bind:open={bDl.get, bDl.set} label={L("Загрузки", "Downloads")}>{#snippet trigger()}<button class="t-b" aria-label={L("Загрузки", "Downloads")} onclick={() => flip("downloads")}><Icon name="download-simple" /></button>{/snippet}<div class="flyl"><DxLists {sim} mode="downloads" dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => (fly = null)} /></div></DxPop>{/if}
        <button class="t-b" class:on={p.v.side} aria-pressed={p.v.side} aria-label={L("Боковая панель", "Sidebar")} title={L("Боковая панель", "Sidebar")} onclick={() => p.patch({ side: !p.v.side })}><Icon name="sidebar" /></button>
        <DxPop bind:open={bMenu.get, bMenu.set} label={L("Меню", "Menu")}>{#snippet trigger()}<button class="t-b" class:on={fly === "menu"} aria-label={L("Настройка и управление Whale", "Customize and control Whale")} title={L("Меню", "Menu")} onclick={() => flip("menu")}><Icon name="dots-three" /></button>{/snippet}<DxMenu items={menu} {sim} onclose={() => (fly = null)} /></DxPop>
      </div>
      {#if p.v.bmBar}<nav class="bmb" aria-label={L("Панель закладок", "Bookmarks bar")}>{#each sim.bookmarks as m (m.url)}{@const f = fav(m.url, sim.lang)}<button onclick={() => sim.go(m.url)} title={display(m.url, true)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}{m.title}</button>{:else}<span>{L("Нажмите на звезду в адресной строке, чтобы добавить страницу сюда.", "Press the star in the address bar to add a page here.")}</span>{/each}</nav>{/if}
      <div class="mid" class:lft={p.v.left}>
        <div class="content" role="presentation" oncontextmenu={pageCtx}>
          {#if inDual && dual}
            <DxTiles {sim} names={NAMES} ids={[dual.l, dual.r]} layout="cols" area={pageArea} {special} {route} onclose={(id) => { const d = dual!; dual = null; const k = id === d.l ? d.r : d.l; sim.closeTab(idx(id)); sim.switchTab(idx(k)); }} class="w-dual">
              {#snippet head(i)}{#if dual && sim.tabs[i].id === dual.r}<button class="dl" class:on={p.v.linked} aria-pressed={p.v.linked} title={L("Ссылки слева открываются справа", "Links on the left open on the right")} onclick={() => p.patch({ linked: !p.v.linked })}><Icon name="link" />{p.v.linked ? L("Связаны", "Linked") : L("Не связаны", "Unlinked")}</button><button class="dl" aria-label={L("Поменять местами", "Swap sides")} title={L("Поменять местами", "Swap sides")} onclick={swapDual}><Icon name="arrows-clockwise" /></button><button class="dl" aria-label={L("Показать двумя вкладками", "View in two tabs")} title={L("Показать двумя вкладками", "View in two tabs")} onclick={() => closeDual(true)}><Icon name="browsers" /></button>{/if}{/snippet}
            </DxTiles>
          {:else}{@render pageArea()}{/if}
          {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} />{/if}
          {#if sim.tab?.busy}<div class="prog" style:transform="scaleX({sim.tab.progress})"></div>{/if}
          {#if sim.status}<div class="stt">{sim.status}</div>{/if}
        </div>
        {#if p.v.side}
          {#if panel}<aside class="pnl" class:float={!p.v.pin}>{@render panelBody(panel, () => (panel = null))}</aside>{/if}
          <nav class="side" aria-label={L("Боковая панель", "Sidebar")}>
            {#each apps as [k, ic, lab] (k)}<button class:on={panel === k || (k === "on" && internal === "on")} class="a-{k}" title={lab} aria-label={lab} onclick={() => (k === "on" ? openInternal("on") : side(k))} oncontextmenu={(e) => { e.preventDefault(); ctx = { x: e.clientX, y: e.clientY, items: [{ icon: "eye-slash", label: L(`Скрыть «${lab}»`, `Hide ${lab}`), act: () => { hide(k); if (panel === k) panel = null; } }, { icon: "gear-six", label: L("Настройки боковой панели", "Sidebar settings"), act: () => openInternal("settings/sidebar") }] }; }}><Icon name={ic} /></button>{/each}
            {#if instant}<button class:on={panel === "instant"} title={L("Мгновенная панель", "Instant panel")} aria-label={L("Мгновенная панель", "Instant panel")} onclick={() => side("instant")}><Icon name="device-mobile" /></button>{/if}
            <i></i>
            {#each p.v.pages as u (u)}{@const f = fav(u, sim.lang)}<button class:on={panel === "m:" + u} title={pageName(sim, u)} aria-label={L("Мобильная страница: ", "Mobile page: ") + pageName(sim, u)} onclick={() => side("m:" + u)} oncontextmenu={(e) => { e.preventDefault(); ctx = { x: e.clientX, y: e.clientY, items: [{ icon: "arrow-square-out", label: L("Открыть в новой вкладке", "Open in new tab"), act: () => sim.newTab(u) }, { icon: "trash", label: L("Убрать с панели", "Remove from sidebar"), act: () => { p.patch({ pages: p.v.pages.filter((x) => x !== u) }); if (panel === "m:" + u) panel = null; } }] }; }}><span class="fl big" style:background={f?.color ?? "#678"}>{f?.letter ?? u[0].toUpperCase()}</span></button>{/each}
            <button title={L("Добавить страницу", "Add mobile page")} aria-label={L("Добавить страницу", "Add mobile page")} onclick={askPage}><Icon name="plus" /></button><span></span>
            <button class:on={p.v.pin} aria-pressed={p.v.pin} title={L("Закрепить панель", "Pin side panel")} aria-label={L("Закрепить панель", "Pin side panel")} onclick={() => p.patch({ pin: !p.v.pin })}><Icon name="push-pin" /></button>
            <button title={L("Настроить панель", "Customize sidebar")} aria-label={L("Настроить панель", "Customize sidebar")} onclick={() => openInternal("settings/sidebar")}><Icon name="dots-three" /></button>
          </nav>
        {/if}
      </div>
    </div>
  {/if}
  <DxCtx {sim} bind:at={ctx} />
  <Dialog {sim} variant="modern" />
</div>

{#snippet badge(i: number)}{#if sim.tabs[i].muted}<span class="bg"><Icon name="speaker-slash" /></span>{/if}{#if dual && [dual.l, dual.r].includes(sim.tabs[i].id)}<span class="bg" title={L("Двойная вкладка", "Dual tab")}><Icon name="square-half" /></span>{/if}{/snippet}
{#snippet special(i: number)}<div class="own"><span>{@html markHtml}</span><b>{tabTitle(sim, i, NAMES)}</b></div>{/snippet}
{#snippet panelBody(id: string, close: () => void)}
  {#if id === "quick"}
    <section class="qk"><header><b>{L("Быстрый поиск", "Quick search")}</b><button class="t-b" aria-label={L("Закрыть", "Close")} onclick={close}><Icon name="x" /></button></header><form onsubmit={(e) => { e.preventDefault(); qs = (new FormData(e.currentTarget).get("q") as string).trim(); }}><Icon name="magnifying-glass" /><input name="q" value={qs} placeholder={L("Искать, не уходя со страницы", "Search without leaving the page")} aria-label={L("Быстрый поиск", "Quick search")} /></form><div class="qb">{#if qs}<DxWeb {sim} url={"search.ice/?q=" + encodeURIComponent(qs)} />{:else}<h4>{L("Попробуйте", "Try")}</h4>{#each [L("айсберг", "iceberg"), "Opera", "Chromium", L("пингвин", "penguin")] as w (w)}<button class="sg" onclick={() => (qs = w)}><Icon name="magnifying-glass" />{w}</button>{/each}{/if}</div></section>
  {:else if id === "papago"}
    <section class="pa"><header><b class="pg"><span class="pl">あ가</span>Papago</b><button class="t-b" aria-label={L("Закрыть", "Close")} onclick={close}><Icon name="x" /></button></header>
      <div class="lg"><span>{trRu ? "Русский" : "English"}</span><button class="t-b" aria-label={L("Перевести обратно", "Swap languages")} disabled={tr.how === "none"} onclick={() => (trText = tr.out)}><Icon name="arrows-clockwise" /></button><span>{trRu ? "English" : "Русский"}</span></div>
      <textarea bind:value={trText} placeholder={L("Введите или выделите текст", "Type or select text")} aria-label={L("Текст для перевода", "Text to translate")}></textarea>
      <div class="rs">{#if !trText.trim()}<small>{L("Papago знает всё, что есть на открытой странице, и десятки частых слов.", "Papago knows everything on the open page and dozens of common words.")}</small>{:else if tr.how === "none"}<small>{L("Этих слов нет ни на странице, ни в словаре.", "These words are neither on the page nor in the dictionary.")}</small>{:else}{tr.out}{/if}</div>
      <button class="txb" disabled={tr.how === "none" || !trText.trim()} onclick={() => { void navigator.clipboard?.writeText(tr.out).catch(() => {}); quickOpen = true; sim.later(() => (quickOpen = false), 1500); }}><Icon name={quickOpen ? "check" : "copy"} />{quickOpen ? L("Скопировано", "Copied") : L("Копировать перевод", "Copy translation")}</button><button class="txb pri" disabled={!readable} onclick={translate}>{sim.pageLang ? L("Показать оригинал страницы", "Show the original page") : L("Перевести всю страницу", "Translate the whole page")}</button></section>
  {:else if id === "tools"}<WhTools {sim} onclose={close} />
  {:else if id === "bookmarks" || id === "downloads" || id === "history"}<DxLists {sim} mode={id} dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => { if (compact) close(); }} />
  {:else if id === "scrap"}
    <section class="sc"><header><b>{L("Альбом вырезок", "Scrapbook")}</b><button class="t-b" disabled={!readable} aria-label={L("Добавить эту страницу", "Add this page")} title={L("Добавить эту страницу", "Add this page")} onclick={() => scrap(getSelection()?.toString() ?? "")}><Icon name="plus" /></button><button class="t-b" aria-label={L("Закрыть", "Close")} onclick={close}><Icon name="x" /></button></header>{#each scraps.v as s (s.id)}{@const f = fav(s.url, sim.lang)}<article><button class="sm" onclick={() => { sim.go(s.url); if (compact) close(); }}><span><b>{s.title}</b><small>{display(s.url, true)}</small></span>{#if f}<i style:background={f.color}>{f.letter}</i>{/if}</button>{#if s.text}<p>{s.text}</p>{/if}<button class="t-b" aria-label={L("Удалить вырезку", "Delete scrap")} onclick={() => (scraps.v = scraps.v.filter((x) => x.id !== s.id))}><Icon name="trash" /></button></article>{:else}<p class="em">{L("Вырезок нет. Откройте страницу и нажмите на ножницы в адресной строке.", "No scraps yet. Open a page and press the scissors in the address bar.")}</p>{/each}</section>
  {:else if id === "instant"}{#key instant}<DxWeb {sim} url={instant} onclose={() => { instant = ""; close(); }} />{/key}
  {:else if id.startsWith("m:")}{#key id}<DxWeb {sim} url={id.slice(2)} onclose={close} />{/key}{/if}
{/snippet}
{#snippet sheetBody()}{#if msheet}{@render panelBody(msheet, () => (msheet = null))}{/if}{/snippet}

{#snippet pageArea()}
  {#if internal?.startsWith("settings")}<DxSettings {sim} title={L("Настройки", "Settings")} {sections} bind:section class="w-set" />
  {:else if internal === "on"}<WhOn {sim} onleave={() => sim.go("newtab")} />
  {:else if internal === "history" || internal === "downloads" || internal === "bookmarks"}<div class="ipage"><DxLists {sim} page mode={internal} dls={dls.v} ondls={(v) => (dls.v = v)} title={sim.t(...NAMES[internal])} /></div>
  {:else if isNtp && priv.on}<div class="sec"><span><Icon name="detective" /></span><h1>{L("Секретное окно", "Secret window")}</h1><p>{L("Whale не запомнит страницы, открытые в этом окне. Закладки и загрузки сохранятся.", "Whale will not remember the pages you open in this window. Bookmarks and downloads are kept.")}</p>{@render searchBox()}<button class="txb" onclick={() => priv.exit()}>{L("Закрыть секретное окно", "Close secret window")}</button></div>
  {:else if isNtp}
    <div class="ntp w-{p.v.wall}">
      <div class="bg-w" aria-hidden="true">{#if p.v.wall !== "plain"}<i class="b1"></i><i class="b2"></i><i class="b3"></i>{/if}</div>
      <div class="nc">
        {#if p.v.main === "clock"}<div class="ck"><time>{now.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" })}</time><span>{now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</span></div>{/if}
        {#if p.v.weather}<span class="we"><Icon name="cloud" /><b>−4°</b>{L("Льдина: снег", "The Floe: snow")}</span>{/if}
        {#if p.v.search}{@render searchBox()}{/if}
        <DxDial {sim} {dial} look="icon" class="w-dial" addLabel={L("Добавить", "Add")} />
        {#if p.v.news}<section class="nw"><h2>{L("Ледовые ведомости", "The Ice Gazette")}</h2><div>{#each news as n (n.href + n.title)}<button onclick={() => sim.go(n.href)}>{#if n.b}{@html mark(n.b, "nmk")}{:else}<span class="nic"><Icon name="newspaper" /></span>{/if}<span><b>{n.title}</b><small>{n.y}</small></span></button>{/each}</div></section>{/if}
      </div>
      <button class="cog" class:on={!!ntab} aria-label={L("Настройки новой вкладки", "New tab settings")} title={L("Настройки новой вкладки", "New tab settings")} onclick={() => (ntab = ntab ? null : "wall")}><Icon name="gear-six" /></button>
      {#if ntab}<div class="nset" role="dialog" aria-label={L("Настройки новой вкладки", "New tab settings")}><nav>{#each [["wall", L("Обои", "Wallpapers")], ["skin", L("Скин", "Skin")], ["widget", L("Виджеты", "Widgets")]] as [k, lab] (k)}<button class:on={ntab === k} onclick={() => (ntab = k as "wall")}>{lab}</button>{/each}</nav>
        {#if ntab === "wall"}<div class="wl">{#each WALLS as [k, lab, bg] (k)}<button class:on={p.v.wall === k} onclick={() => p.patch({ wall: k })}><span style:background={bg}></span>{lab}</button>{/each}</div>
        {:else if ntab === "skin"}<div class="sk">{#each SKINS as c (c)}<button class:on={p.v.skin === c} style:background={c} aria-label={L("Скин ", "Skin ") + c} aria-pressed={p.v.skin === c} onclick={() => p.patch({ skin: c })}></button>{/each}<label title={L("Мой цвет", "MY Color")}><Icon name="eyedropper" /><input type="color" value={p.v.skin} oninput={(e) => p.patch({ skin: e.currentTarget.value })} aria-label={L("Мой цвет", "MY Color")} /></label></div>
        {:else}{#each [[L("Часы", "Clock"), p.v.main === "clock", () => p.patch({ main: p.v.main === "clock" ? "none" : "clock" })], [L("Окно поиска", "Search window"), p.v.search, () => p.patch({ search: !p.v.search })], [L("Погода", "Weather"), p.v.weather, () => p.patch({ weather: !p.v.weather })], [L("Новости", "News"), p.v.news, () => p.patch({ news: !p.v.news })]] as [lab, on, act] (lab)}<button class="wr" role="switch" aria-checked={on as boolean} onclick={act as () => void}><span>{lab}</span><i class:on={on as boolean}></i></button>{/each}{/if}</div>{/if}
    </div>
  {:else}
    <Viewport {sim} ua="modern" />
    <DxSelect on={p.v.quick}>{#snippet children(text, done)}{@const t = translateText(sim, text)}<div class="qp"><div class="qh"><span class="bolt"><Icon name="lightning" /></span><b>{text.slice(0, 40)}</b><button aria-label={L("Копировать", "Copy")} onclick={() => { copySelection(); done(); }}><Icon name="copy" /></button><button aria-label={L("В альбом вырезок", "Add to Scrapbook")} onclick={() => { scrap(text); done(); }}><Icon name="scissors" /></button></div>{#if t.how !== "none"}<button class="qt" onclick={() => { papago(text); done(); }}><span class="pl">あ가</span><span>{t.out}</span></button>{/if}{#each hits(text) as h (h.url)}<button class="qr" onclick={() => { done(); instant = h.url; show("instant"); }}><Icon name="file-text" /><span>{h.text}</span></button>{/each}<button class="qr go" onclick={() => { quickSearch(text.slice(0, 60)); done(); }}><Icon name="magnifying-glass" /><span>{L("Быстрый поиск", "Quick search")}</span></button></div>{/snippet}</DxSelect>
  {/if}
  {#if shoot}<DxCapture {sim} mode={shoot} onclose={() => (shoot = null)} onsaved={addDl} />{/if}
{/snippet}
{#snippet searchBox()}<form class="srch" onsubmit={search}><span class="n">N</span><input bind:value={q} placeholder={L("Введите запрос", "Enter a search term")} aria-label={L("Поиск", "Search")} /><button aria-label={L("Найти", "Search")} disabled={!q.trim()}><Icon name="magnifying-glass" /></button></form>{/snippet}

<style>
  .wh { position: relative; width: 100%; height: 100%; overflow: hidden; color: var(--k-ink); --k-ink: #1e1e23; --k-mut: #6b7380; --k-line: rgba(30, 50, 80, .13); --k-hi: rgba(30, 60, 100, .07); --k-sel: color-mix(in srgb, var(--skin) 16%, transparent); --k-acc: color-mix(in srgb, var(--skin) 82%, #003a66); --k-acc-ink: #fff; --k-bg: #fff; --k-field: #f1f4f8; --k-pop: #fff; --k-pop-line: rgba(30, 50, 80, .1); --k-r: 8px; --k-r-lg: 14px; --k-shadow: 0 18px 46px -14px rgba(20, 40, 80, .34), 0 2px 6px rgba(20, 40, 80, .07);
    --frame: color-mix(in srgb, var(--skin) 15%, #e6ebf1); --bar: #fff; --tab-ink: #1e1e23; --dlg-accent: var(--k-acc); --dlg-bg: #fff; }
  .wh.dark { --k-ink: #eef1f5; --k-mut: #9aa4b1; --k-line: rgba(255, 255, 255, .12); --k-hi: rgba(255, 255, 255, .08); --k-acc: color-mix(in srgb, var(--skin) 88%, #fff); --k-acc-ink: #06202c; --k-bg: #1f2329; --k-field: #2b3038; --k-pop: #2a2f37; --k-pop-line: rgba(255, 255, 255, .1); --frame: color-mix(in srgb, var(--skin) 12%, #15181c); --bar: #262b32; --tab-ink: #eef1f5; --dlg-bg: #2a2f37; --dlg-ink: #eef1f5; --k-shadow: 0 18px 46px -14px #000; } .wh.priv { --skin: #8a93a3 !important; --frame: #15171b; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--frame); } .tb { display: flex; align-items: stretch; height: 40px; padding-left: 8px; user-select: none; } .pp { align-self: center; display: flex; align-items: center; gap: 6px; height: 26px; margin-right: 6px; padding: 0 10px; border-radius: 999px; background: #3d4450; color: #fff; font-size: 12px; }
  .wh :global(.w-tabs) { --tab-h: 33px; --tab-w: 226px; --tnew-r: 50%; --tnew-w: 28px; --tnew-h: 28px; } .wh :global(.w-tabs .tab) { border-radius: 12px 12px 0 0; } .wh :global(.w-tabs .tab:not(.on):hover) { background: color-mix(in srgb, var(--bar) 45%, transparent); } .wh :global(.w-tabs .tab.on) { background: var(--bar); box-shadow: inset 0 2px 0 var(--skin); } .wh :global(.w-tabs .tab.sel) { background: var(--k-sel); } .wh :global(.w-tabs .tnew) { align-self: center; } .bg { flex: none; display: grid; font-size: 13px; color: var(--k-acc); }
  .tool { display: flex; align-items: center; gap: 2px; height: 42px; padding: 0 8px; background: var(--bar); } .t-b { width: 34px; height: 32px; flex: none; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; font-size: 18px; cursor: default; } .t-b:hover:not(:disabled) { background: var(--k-hi); } .t-b.on { color: var(--k-acc); } .t-b:disabled { opacity: .35; } .wh :global(.w-om) { --om-h: 32px; --om-r: 999px; --om-bg: var(--k-field); --om-ring: 0 0 0 2px var(--skin); --om-fs: 13.5px; margin: 0 6px; } .om-b { width: 30px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; font-size: 16px; cursor: default; } .om-b:hover { background: var(--k-hi); } .om-b.on { color: var(--k-acc); } .star { color: #ffb400 !important; } .star :global(svg path) { stroke: currentColor; stroke-width: 14; }
  .bmb { display: flex; align-items: center; gap: 2px; height: 30px; padding: 0 10px 3px; background: var(--bar); overflow: hidden; font-size: 12px; } .bmb button { display: flex; align-items: center; gap: 6px; height: 25px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; white-space: nowrap; font-size: 12px; cursor: default; } .bmb button:hover { background: var(--k-hi); } .bmb > span { color: var(--k-mut); } .fl { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; } .fl.big { width: 22px; height: 22px; border-radius: 7px; font-size: 12px; }
  .mid { flex: 1; min-height: 0; display: flex; position: relative; background: var(--bar); border-top: 1px solid var(--k-line); } .mid.lft { flex-direction: row-reverse; } .content { position: relative; flex: 1; min-width: 0; overflow: hidden; background: var(--k-bg); container-type: inline-size; } .wh :global(.w-dual) { --tl-r: 0; --tl-bg: var(--frame); --tl-head: var(--bar); } .prog { position: absolute; left: 0; right: 0; top: 0; height: 3px; background: var(--skin); transform-origin: left; transition: transform .2s; z-index: 5; } .stt { position: absolute; left: 0; bottom: 0; z-index: 5; max-width: 60%; padding: 3px 10px; border-radius: 0 8px 0 0; background: var(--k-pop); border: 1px solid var(--k-line); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dl { display: flex; align-items: center; gap: 5px; height: 22px; min-width: 24px; justify-content: center; padding: 0 7px; border: 0; border-radius: 6px; background: transparent; font-size: 12px; cursor: pointer; } .dl:hover { background: var(--k-hi); } .dl.on { background: var(--k-sel); color: var(--k-acc); font-weight: 600; }
  .side { width: 46px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 0; background: var(--bar); border-left: 1px solid var(--k-line); overflow-y: auto; scrollbar-width: none; } .lft .side { border-left: 0; border-right: 1px solid var(--k-line); } .side button { width: 36px; height: 36px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent; font-size: 20px; cursor: default; } .side button:hover { background: var(--k-hi); } .side button.on { background: var(--k-sel); color: var(--k-acc); } .side > i { width: 22px; height: 1px; flex: none; margin: 5px 0; background: var(--k-line); } .side > span { flex: 1; } .a-quick { color: #00b59a !important; } .a-papago { color: #3d8bff !important; } .a-on { color: #f0567a !important; }
  .pnl { width: 360px; flex: none; overflow: hidden; border-left: 1px solid var(--k-line); background: var(--k-bg); animation: dx-slide-l .16s ease-out; } .lft .pnl { border-left: 0; border-right: 1px solid var(--k-line); } .pnl.float { position: absolute; top: 0; bottom: 0; right: 46px; z-index: 18; box-shadow: var(--k-shadow); } .lft .pnl.float { right: auto; left: 46px; }
  section header { display: flex; align-items: center; min-height: 50px; padding: 0 6px 0 14px; font-size: 15px; } section header b { flex: 1; } .qk, .pa, .sc { height: 100%; display: flex; flex-direction: column; background: var(--k-bg); } .qk form { display: flex; align-items: center; gap: 8px; height: 40px; margin: 0 12px 10px; padding: 0 14px; border-radius: 999px; border: 2px solid #00b59a; } .qk input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; } .qb { flex: 1; min-height: 0; overflow: auto; } h4 { margin: 8px 16px; font-size: 12.5px; color: var(--k-mut); } .sg { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 16px; border: 0; background: transparent; text-align: left; cursor: pointer; } .sg:hover { background: var(--k-hi); }
  .pa { gap: 10px; padding: 0 12px 14px; } .pa header { margin: 0 -6px 0 -12px; } .pg { display: flex; align-items: center; gap: 8px; } .pl { flex: none; display: inline-grid; place-items: center; height: 22px; padding: 0 6px; border-radius: 7px; background: linear-gradient(120deg, #3d8bff, #00c9a7); color: #fff; font: 700 11px/1 system-ui; } .lg { display: flex; align-items: center; justify-content: space-around; padding: 4px; border-radius: 10px; background: var(--k-field); font-weight: 600; } textarea { height: 150px; padding: 12px; border: 1px solid var(--k-line); border-radius: 12px; background: var(--k-bg); color: var(--k-ink); font: 15px/1.5 var(--dx-win); outline: 0; resize: vertical; } textarea:focus { border-color: var(--skin); } .rs { flex: 1; overflow: auto; padding: 14px; border-radius: 12px; background: var(--k-sel); font-size: 15px; line-height: 1.5; white-space: pre-wrap; } .rs small { color: var(--k-mut); font-size: 13px; } .txb { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 36px; padding: 0 14px; border: 1px solid var(--k-line); border-radius: 10px; background: transparent; font-size: 13px; cursor: pointer; } .txb:hover:not(:disabled) { border-color: var(--k-acc); } .txb:disabled { opacity: .4; cursor: default; } .txb.pri { background: var(--k-acc); color: var(--k-acc-ink) !important; border-color: transparent; font-weight: 600; }
  .sc { overflow: auto; } article { position: relative; margin: 0 12px 10px; padding: 12px; border: 1px solid var(--k-line); border-radius: 14px; } .sm { width: calc(100% - 30px); display: flex; gap: 10px; padding: 0; border: 0; background: transparent; text-align: left; cursor: pointer; } .sm span { flex: 1; min-width: 0; display: flex; flex-direction: column; } .sm b, .sm small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sm small { color: var(--k-mut); } .sm i { width: 34px; height: 34px; flex: none; border-radius: 9px; display: grid; place-items: center; color: #fff; font: 700 16px/1 system-ui; } article p { margin: 10px 0 0; padding-left: 10px; border-left: 3px solid var(--skin); font-size: 13px; line-height: 1.45; } article > .t-b { position: absolute; right: 4px; top: 8px; font-size: 15px; } .em { margin: 6px 16px; color: var(--k-mut); line-height: 1.5; }
  .pb0 { width: 290px; display: flex; flex-direction: column; gap: 10px; padding: 16px; } .pb0 p { margin: 0; color: var(--k-mut); } .row { display: flex; gap: 8px; justify-content: flex-end; } .flyl { width: 350px; height: min(460px, 66vh); overflow: hidden; border-radius: inherit; } .ipage { height: 100%; overflow: auto; background: var(--k-field); } .own { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--k-mut); background: var(--k-bg); } .own :global(.w-mk) { --s: 52px; } .wh :global(.w-set) { --st-bg: var(--k-field); }
  .qp { width: 320px; padding: 6px; } .qh { display: flex; align-items: center; gap: 4px; padding: 4px; } .qh b { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .bolt { width: 24px; height: 24px; display: grid; place-items: center; margin-right: 4px; border-radius: 50%; background: #00b59a; color: #fff; } .qp button { display: flex; align-items: center; gap: 10px; min-height: 34px; padding: 0 9px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: pointer; } .qp button:hover { background: var(--k-hi); } .qt, .qr { width: 100%; } .qt { padding: 8px 9px !important; background: var(--k-sel) !important; line-height: 1.4; align-items: flex-start !important; } .qt span:last-child { max-height: 90px; overflow: auto; } .qr span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .go { color: #00a088 !important; font-weight: 600; }
  .sec { height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px; text-align: center; background: #1a1d22; color: #eef1f5; } .sec > span { width: 68px; height: 68px; display: grid; place-items: center; border-radius: 50%; background: #3d4450; font-size: 34px; } .sec h1 { margin: 0; font-size: 26px; } .sec p { margin: 0; max-width: 440px; color: #aab4c1; line-height: 1.5; }

  .ntp { position: relative; height: 100%; overflow: hidden; color: #fff; --dial-ink: #fff; --dial-shadow: 0 1px 2px rgba(0, 25, 55, .95), 0 0 10px rgba(0, 35, 75, .85); } .nc { position: relative; height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; gap: 22px; padding: 8cqh 24px 60px; } .ntp { container-type: size; } .bg-w { position: absolute; inset: 0; overflow: hidden; } .bg-w i { position: absolute; }
  .w-floe .bg-w { background: linear-gradient(180deg, #4398cb 0%, #7fc3e4 46%, #b4dcee 56%, #2e8fc0 56.4%, #125a86 80%, #083452); } .w-floe .b1 { left: 8%; bottom: 43%; width: 40%; height: 30%; background: linear-gradient(160deg, #fff, #cfeaf6 60%, #9fcfe6); clip-path: polygon(0 100%, 18% 46%, 30% 58%, 46% 4%, 62% 40%, 74% 26%, 100% 100%); } .w-floe .b2 { left: 8%; top: 57%; width: 40%; height: 24%; background: linear-gradient(180deg, rgba(150, 215, 240, .8), transparent); clip-path: polygon(0 0, 100% 0, 78% 66%, 44% 100%, 16% 48%); } .w-floe .b3 { right: 9%; bottom: 43.5%; width: 16%; height: 11%; background: linear-gradient(160deg, #fff, #c2e2f1); clip-path: polygon(0 100%, 26% 30%, 52% 52%, 72% 0, 100% 100%); }
  .w-night .bg-w { background: linear-gradient(180deg, #050f24, #103150 62%, #061320 62.3%, #04101c); } .w-night .b1, .w-night .b2 { left: -10%; right: -10%; top: 4%; height: 46%; background: linear-gradient(180deg, transparent, #2fe0a8 60%, transparent); filter: blur(26px); opacity: .6; transform: skewY(-8deg); border-radius: 50%; } .w-night .b2 { top: 12%; background: linear-gradient(180deg, transparent, #7a6bff 60%, transparent); transform: skewY(6deg); opacity: .45; } .w-night .b3 { left: 20%; bottom: 37.6%; width: 60%; height: 12%; background: #0a2135; clip-path: polygon(0 100%, 14% 40%, 28% 72%, 44% 8%, 60% 66%, 76% 30%, 100% 100%); }
  .w-deep .bg-w { background: radial-gradient(60% 60% at 50% -6%, #7fe3fb, transparent), linear-gradient(180deg, #0f8dc0, #063a63 70%, #031d36); } .w-deep .b1 { left: 24%; top: 46%; width: 46%; height: 26%; border-radius: 60% 40% 50% 50% / 70% 60% 40% 40%; background: radial-gradient(80% 90% at 60% 10%, #2f7ea6, #0b3350); box-shadow: 0 30px 80px rgba(0, 0, 0, .4); opacity: .85; } .w-deep .b2 { left: 15%; top: 47%; width: 13%; height: 15%; background: #123f5e; clip-path: polygon(100% 55%, 42% 0, 30% 40%, 0 62%, 40% 66%); } .w-deep .b3 { left: 63%; top: 57%; width: 9px; height: 9px; border-radius: 50%; background: #e9f8ff; }
  .w-dawn .bg-w { background: radial-gradient(34% 40% at 50% 60%, #fff6cf, transparent), linear-gradient(180deg, #e87f95, #ffc98e 60%, #5f87a8 60.4%, #24405e); } .w-dawn .b1 { left: 47%; top: 60%; width: 6%; height: 40%; background: linear-gradient(180deg, rgba(255, 246, 207, .8), transparent); filter: blur(6px); } .w-dawn .b3 { right: 6%; bottom: 39.6%; width: 30%; height: 14%; background: #9c6f86; clip-path: polygon(0 100%, 30% 30%, 48% 60%, 70% 0, 100% 100%); } .w-plain { color: var(--k-ink); background: var(--k-field); --dial-ink: var(--k-ink); --dial-shadow: none; }
  .ck { display: flex; flex-direction: column; align-items: center; text-shadow: 0 2px 22px rgba(0, 30, 70, .45); } .w-plain .ck { text-shadow: none; } .ck time { font: 300 84px/1 var(--dx-win); letter-spacing: -.02em; font-variant-numeric: tabular-nums; } .ck span { margin-top: 8px; font-size: 18px; } .ck span::first-letter { text-transform: uppercase; } .we { display: flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; background: rgba(0, 30, 60, .28); backdrop-filter: blur(10px); font-size: 13.5px; } .w-plain .we { background: var(--k-hi); }
  .srch { display: flex; align-items: center; gap: 12px; width: min(580px, 100%); height: 52px; flex: none; padding: 0 6px 0 16px; border: 2px solid #03c75a; border-radius: 999px; background: var(--k-pop); color: var(--k-ink); box-shadow: 0 16px 40px -18px rgba(0, 30, 60, .6); } .n { font: 900 20px/1 system-ui; color: #03c75a; } .srch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 16px; } .srch button { width: 40px; height: 38px; display: grid; place-items: center; border: 0; border-radius: 999px; background: #03c75a; color: #fff !important; font-size: 18px; cursor: pointer; } .srch button:disabled { opacity: .5; } .wh :global(.w-dial) { --dial-w: 86px; --dial-h: 56px; --dial-gap: 14px; width: min(760px, 100%); flex: none; --dial-add: rgba(255, 255, 255, .28); }
  .nw { width: min(900px, 100%); padding: 16px; border-radius: 20px; background: color-mix(in srgb, var(--k-pop) 90%, transparent); backdrop-filter: blur(20px); color: var(--k-ink); } .nw h2 { margin: 0 4px 10px; font-size: 15px; } .nw div { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 4px; } .nw button { display: flex; align-items: center; gap: 12px; padding: 8px; border: 0; border-radius: 12px; background: transparent; text-align: left; cursor: pointer; } .nw button:hover { background: var(--k-hi); } .nw button > span:last-child { min-width: 0; display: flex; flex-direction: column; } .nw b { font-size: 13.5px; font-weight: 600; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .nw small { color: var(--k-mut); } .nw :global(.nmk) { --s: 40px; } .nic { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 10px; background: var(--k-sel); color: var(--k-acc); font-size: 20px; }
  .cog { position: absolute; right: 16px; bottom: 16px; width: 42px; height: 42px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(0, 30, 60, .42); color: #fff !important; backdrop-filter: blur(10px); font-size: 20px; cursor: pointer; } .cog:hover, .cog.on { background: var(--k-acc); } .nset { position: absolute; right: 16px; bottom: 68px; width: min(330px, calc(100% - 32px)); max-height: calc(100% - 90px); overflow: auto; padding: 12px; border-radius: 18px; background: var(--k-pop); color: var(--k-ink); box-shadow: var(--k-shadow); animation: dx-up .16s; } .nset nav { display: flex; gap: 4px; margin-bottom: 12px; border-bottom: 1px solid var(--k-line); } .nset nav button { flex: 1; min-height: 38px; border: 0; background: transparent; cursor: pointer; } .nset nav .on { box-shadow: inset 0 -2px 0 var(--skin); font-weight: 700; } .wl { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .wl button { display: flex; flex-direction: column; gap: 6px; padding: 4px 4px 8px; border: 2px solid var(--k-line); border-radius: 14px; background: transparent; font-size: 12.5px; cursor: pointer; } .wl .on { border-color: var(--skin); } .wl span { height: 64px; border-radius: 9px; } .sk { display: flex; flex-wrap: wrap; gap: 12px; } .sk > * { position: relative; width: 42px; height: 42px; display: grid; place-items: center; border: 0; border-radius: 50%; cursor: pointer; } .sk label { background: var(--k-field); } .sk .on { box-shadow: 0 0 0 3px var(--k-pop), 0 0 0 5px var(--k-ink); } .sk input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  .wr { width: 100%; display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 0 6px; border: 0; background: transparent; cursor: pointer; } .wr i { position: relative; width: 40px; height: 22px; border-radius: 999px; background: color-mix(in srgb, var(--k-ink) 24%, transparent); } .wr i::after { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; } .wr i.on { background: var(--k-acc); } .wr i.on::after { transform: translateX(18px); }
  .compact :global(.mo) { --mo-bg: var(--k-bg); } .compact :global(.mo-om) { --om-bg: var(--k-field); --om-r: 999px; } .m-lead { min-width: 28px; display: grid; place-items: center; color: var(--k-mut); font-size: 18px; } .m-tr { width: 42px; height: 40px; display: grid; place-items: center; border: 0; background: transparent; font-size: 20px; color: var(--k-mut) !important; } .m-tr.on { color: var(--k-acc) !important; } .compact :global(.m-find) { top: 64px; } .compact .nc { padding: 5cqh 14px 70px; gap: 18px; } .compact .ck time { font-size: 62px; } .compact :global(.w-dial) { --dial-w: 74px; } .compact .t-b { width: 42px; height: 42px; } .compact .txb { min-height: 44px; }
</style>
