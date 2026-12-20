<!--
  Microsoft Edge, late 2026 (Edge 149+): rounder Copilot-style look, tabs on top or vertical, the
  Copilot "Chat" pane, Immersive Reader, Translate, split screen, favorites, InPrivate, the new tab
  page with a Copilot compose box and a feed of .ice news. Collections and the sidebar are gone:
  Microsoft removed both in Edge 149 (June 2026).
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field } from "$lib/catalog";
  import { display, normalize } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import DxTabs from "./DxTabs.svelte";
  import DxOmni from "./DxOmni.svelte";
  import DxPop from "./DxPop.svelte";
  import DxMenu from "./DxMenu.svelte";
  import DxFind from "./DxFind.svelte";
  import DxCaption from "./DxCaption.svelte";
  import DxAssistant from "./DxAssistant.svelte";
  import DxReader from "./DxReader.svelte";
  import DxTile from "./DxTile.svelte";
  import DxSettings from "./DxSettings.svelte";
  import DxLists from "./DxLists.svelte";
  import DxMobile from "./DxMobile.svelte";
  import { Persist, WinState, Incognito, tidyTabs } from "./store.svelte";
  import { chromeKeys, internalOf, fav, iceNews, download, hostOf, hash, tabTitle, SEP, PAGES, type MItem, type SSection, type MAction, type AskKind, type Dl, type Group } from "./kit";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";

  const NAMES: Record<string, [string, string]> = { settings: ["Настройки", "Settings"], history: ["Журнал", "History"], downloads: ["Загрузки", "Downloads"], favorites: ["Избранное", "Favorites"] };
  const KNOWN = Object.keys(NAMES);
  const L = (ru: string, en: string) => sim.t(ru, en);

  // svelte-ignore state_referenced_locally
  const p = new Persist(sim, "prefs", {
    theme: "system" as "system" | "light" | "dark", vertical: false, vnarrow: false, favBar: "newtab" as "always" | "never" | "newtab",
    home: false, chatBtn: true, splitBtn: true, favBtn: true, dlAuto: true, translate: true, tracking: "balanced" as "basic" | "balanced" | "strict", dnt: false,
    ntpCopilot: true, ntpLinks: true, ntpBg: true, ntpFeed: true, homeUrl: "newtab",
  });
  // svelte-ignore state_referenced_locally
  const quick = new Persist<string[]>(sim, "quick", ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "wiki.ice/tree", "penguin.ice/"]);
  // svelte-ignore state_referenced_locally
  const dls = new Persist<Dl[]>(sim, "downloads", []);
  // svelte-ignore state_referenced_locally
  const priv = new Incognito(sim);
  const win = new WinState();
  // svelte-ignore state_referenced_locally
  tidyTabs(sim);
  $effect(() => { sim.homeUrl = p.v.homeUrl; });

  const dark = $derived(priv.on || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  let fly = $state<string | null>(null);
  let pane = $state<"copilot" | null>(null);
  let findOpen = $state(false);
  let reader = $state<{ id: number; url: string } | null>(null);
  let split = $state<{ a: number; b: number } | null>(null);
  let section = $state("privacy");
  let ask = $state<{ kind: AskKind; text: string; id: number } | null>(null);
  let feedKind = $state<"all" | "born" | "event" | "end">("all");
  let tabQ = $state("");
  let favName = $state("");
  let msheet = $state<string | null>(null);
  let omni = $state<ReturnType<typeof DxOmni>>();
  let mobile = $state<ReturnType<typeof DxMobile>>();

  const internal = $derived(internalOf(sim.url, KNOWN));
  $effect(() => { const n = internal; if (n?.startsWith("settings/")) section = n.slice(9); });
  const readerOn = $derived(!!reader && reader.id === sim.tab?.id && reader.url === sim.url);
  const readable = $derived(!!sim.page && sim.page.kind !== "newtab" && sim.page.kind !== "error" && !internal && !sim.url.startsWith("view-source:") && !sim.tab?.busy);
  const isNtp = $derived(sim.url === "newtab");
  const favBar = $derived(!compact && (p.v.favBar === "always" || (p.v.favBar === "newtab" && isNtp)));
  const splitIdx = $derived(split ? [sim.tabs.findIndex((t) => t.id === split!.a), sim.tabs.findIndex((t) => t.id === split!.b)] : null);
  const splitOn = $derived(!!splitIdx && splitIdx[0] >= 0 && splitIdx[1] >= 0 && splitIdx.includes(sim.ti));
  $effect(() => { if (split && splitIdx && (splitIdx[0] < 0 || splitIdx[1] < 0)) split = null; });
  const fv = $derived(fav(sim.url, sim.lang));
  const pageLang = $derived(sim.pageLang ?? sim.lang);
  const blocked = $derived(p.v.tracking === "basic" ? 2 : p.v.tracking === "strict" ? 9 : 5);

  function closeAll() {
    const was = !!fly || findOpen || !!msheet || !!mobile?.closeAll();
    fly = null; msheet = null;
    if (findOpen) { findOpen = false; sim.find = null; }
    return was;
  }
  function openFind() { closeAll(); findOpen = true; }
  function save() {
    const d = download(sim);
    if (!d) return;
    dls.v = [...dls.v, d];
    if (p.v.dlAuto) { if (compact) msheet = "downloads"; else fly = "downloads"; }
  }
  function toggleReader() { reader = readerOn ? null : { id: sim.tab.id, url: sim.url }; fly = null; }
  function toggleSplit() {
    fly = null;
    if (splitOn) { split = null; return; }
    const a = sim.tab.id, at = sim.ti;
    sim.newTab();
    sim.moveTab(sim.ti, at + 1);
    split = { a, b: sim.tab.id };
  }
  function openInternal(n: string) { fly = null; msheet = null; if (sim.url === "newtab" || internal) sim.go("about:" + n); else sim.newTab("about:" + n); }
  function chat(kind?: AskKind, text?: string) {
    if (compact) msheet = "copilot"; else pane = "copilot";
    if (kind) ask = { kind, text: text ?? "", id: Date.now() };
  }
  function star() {
    if (!sim.isBookmarked()) sim.toggleBookmark();
    favName = sim.bookmarks.find((x) => x.url === sim.url)?.title ?? "";
    fly = fly === "star" ? null : "star";
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = chromeKeys(sim, {
    find: openFind,
    focusUrl: () => (compact ? mobile?.focusUrl() : omni?.focus()),
    history: () => (compact ? (msheet = "history") : (fly = "history")),
    downloads: () => (compact ? (msheet = "downloads") : (fly = "downloads")),
    bookmarks: () => (compact ? (msheet = "favorites") : (fly = "favorites")),
    priv: () => priv.enter(),
    save,
    escape: closeAll,
    extra: (e) => {
      if (e.key === "F9") { if (readable || readerOn) toggleReader(); return true; }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "u" && readable) { toggleReader(); return true; }
      if (e.altKey && e.key.toLowerCase() === "f") { fly = fly === "menu" ? null : "menu"; return true; }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === ".") { chat(); return true; }
      return false;
    },
  });

  const bind = (k: string) => ({ get: () => fly === k, set: (v: boolean) => { fly = v ? k : fly === k ? null : fly; } });
  const bMenu = bind("menu"), bFav = bind("favorites"), bHist = bind("history"), bDl = bind("downloads"), bTabs = bind("tabs"), bSite = bind("site"), bTr = bind("translate"), bStar = bind("star"), bProf = bind("profile"), bNtp = bind("ntp");

  const menu = $derived<MItem[]>([
    { icon: "browser", label: L("Новая вкладка", "New tab"), key: "Ctrl+T", act: () => sim.newTab() },
    { icon: "app-window", label: L("Новое окно", "New window"), key: "Ctrl+N", act: () => (priv.on ? priv.exit() : sim.newTab()) },
    { icon: "detective", label: L("Новое окно InPrivate", "New InPrivate window"), key: "Ctrl+Shift+N", act: () => priv.enter() },
    SEP,
    { zoom: true, label: L("Масштаб", "Zoom") },
    SEP,
    { icon: "star", label: L("Избранное", "Favorites"), key: "Ctrl+Shift+O", act: () => (fly = "favorites") },
    { icon: "clock-counter-clockwise", label: L("Журнал", "History"), key: "Ctrl+H", act: () => (fly = "history") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), key: "Ctrl+J", act: () => (fly = "downloads") },
    SEP,
    { icon: "printer", label: L("Печать", "Print"), key: "Ctrl+P", act: () => printPage(sim) },
    { icon: "columns", label: splitOn ? L("Закрыть разделение экрана", "Exit split screen") : L("Разделение экрана", "Split screen"), act: toggleSplit },
    { icon: "magnifying-glass", label: L("Найти на странице", "Find on page"), key: "Ctrl+F", act: openFind },
    { icon: "book-open-text", label: L("Иммерсивное средство чтения", "Immersive reader"), key: "F9", act: toggleReader, disabled: !readable && !readerOn },
    { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести страницу", "Translate page"), act: () => sim.translate(sim.pageLang ? null : pageLang === "ru" ? "en" : "ru"), disabled: !readable },
    { icon: "wrench", label: L("Другие инструменты", "More tools"), items: [
      { icon: "floppy-disk", label: L("Сохранить страницу как", "Save page as"), key: "Ctrl+S", act: save, disabled: !readable },
      { icon: "code", label: L("Исходный код страницы", "View page source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url), disabled: !readable },
      { icon: "sparkle", label: L("Спросить Copilot об этой странице", "Ask Copilot about this page"), act: () => chat("summary", L("Кратко о странице", "Summarize this page")) },
    ] },
    SEP,
    { icon: "gear-six", label: L("Параметры", "Settings"), act: () => openInternal("settings") },
    { icon: "question", label: L("Справка и отзывы", "Help and feedback"), items: [
      { icon: "info", label: L("О программе Microsoft Edge", "About Microsoft Edge"), act: () => openInternal("settings/about") },
      { icon: "book-open", label: L("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/edge") },
      { icon: "iceberg", label: L("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
    { icon: "x", label: priv.on ? L("Закрыть окно InPrivate", "Close InPrivate window") : L("Закрыть Microsoft Edge", "Close Microsoft Edge"), act: () => (priv.on ? priv.exit() : sim.exit()) },
  ]);

  const sections = $derived<SSection[]>([
    { id: "privacy", label: L("Конфиденциальность, поиск и службы", "Privacy, search, and services"), icon: "shield-check", rows: [
      { kind: "choice", style: "cards", label: L("Предотвращение отслеживания", "Tracking prevention"), desc: L("Сайты используют трекеры, чтобы собирать данные о вас. Edge их блокирует.", "Websites use trackers to collect info about your browsing. Edge blocks them."), get: () => p.v.tracking, set: (v) => p.patch({ tracking: v as typeof p.v.tracking }),
        options: [{ v: "basic", label: L("Базовая", "Basic"), preview: "linear-gradient(135deg,#d9e8f7,#f4f8fc)" }, { v: "balanced", label: L("Уравновешенная", "Balanced"), preview: "linear-gradient(135deg,#9cc8f0,#e3f0fb)" }, { v: "strict", label: L("Строгая", "Strict"), preview: "linear-gradient(135deg,#3f8fd8,#a9d1f5)" }] },
      { kind: "toggle", label: L("Отправлять запросы «Не отслеживать»", "Send “Do Not Track” requests"), get: () => p.v.dnt, set: (v) => p.patch({ dnt: v }) },
      { kind: "button", label: L("Удалить данные о просмотре", "Clear browsing data now"), desc: L(`В журнале ${sim.visits.length} записей`, `${sim.visits.length} items in history`), button: L("Выбрать, что удалить", "Choose what to clear"), act: () => sim.confirm(L("Удалить журнал браузера?", "Clear browsing history?"), () => (sim.visits = []), { title: L("Удалить данные о просмотре", "Clear browsing data") }) },
    ] },
    { id: "appearance", label: L("Внешний вид", "Appearance"), icon: "paint-brush", rows: [
      { kind: "choice", style: "cards", label: L("Общий вид", "Overall appearance"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as typeof p.v.theme }),
        options: [{ v: "system", label: L("Как в системе", "System default"), preview: "linear-gradient(135deg,#f3f3f3 50%,#202020 50%)" }, { v: "light", label: L("Светлая", "Light"), preview: "#f3f3f3" }, { v: "dark", label: L("Тёмная", "Dark"), preview: "#202020" }] },
      { kind: "toggle", label: L("Вертикальные вкладки", "Vertical tabs"), desc: L("Вкладки в панели слева", "Show tabs in a pane on the left"), get: () => p.v.vertical, set: (v) => p.patch({ vertical: v }) },
      { kind: "choice", style: "select", label: L("Панель избранного", "Show favorites bar"), get: () => p.v.favBar, set: (v) => p.patch({ favBar: v as typeof p.v.favBar }), options: [{ v: "always", label: L("Всегда", "Always") }, { v: "never", label: L("Никогда", "Never") }, { v: "newtab", label: L("Только на новых вкладках", "Only on new tabs") }] },
      { kind: "toggle", label: L("Кнопка «Домой»", "Home button"), get: () => p.v.home, set: (v) => p.patch({ home: v }) },
      { kind: "toggle", label: L("Кнопка «Разделение экрана»", "Split screen button"), get: () => p.v.splitBtn, set: (v) => p.patch({ splitBtn: v }) },
      { kind: "toggle", label: L("Кнопка «Избранное»", "Favorites button"), get: () => p.v.favBtn, set: (v) => p.patch({ favBtn: v }) },
      { kind: "toggle", label: L("Кнопка Copilot", "Copilot button"), get: () => p.v.chatBtn, set: (v) => p.patch({ chatBtn: v }) },
    ] },
    { id: "start", label: L("Пуск, главная и новые вкладки", "Start, home, and new tabs"), icon: "house-line", rows: [
      { kind: "choice", label: L("Кнопка «Домой» открывает", "Home button opens"), get: () => p.v.homeUrl, set: (v) => p.patch({ homeUrl: v }), options: [{ v: "newtab", label: L("Страницу новой вкладки", "New tab page") }, { v: "home.ice/", label: "home.ice" }] },
      { kind: "toggle", label: L("Режим Copilot на новой вкладке", "Copilot Mode on new tabs"), desc: L("Поле Copilot вместо поиска", "A Copilot compose box instead of the search box"), get: () => p.v.ntpCopilot, set: (v) => p.patch({ ntpCopilot: v }) },
      { kind: "toggle", label: L("Быстрые ссылки", "Quick links"), get: () => p.v.ntpLinks, set: (v) => p.patch({ ntpLinks: v }) },
      { kind: "toggle", label: L("Фоновое изображение", "Background image"), get: () => p.v.ntpBg, set: (v) => p.patch({ ntpBg: v }) },
      { kind: "toggle", label: L("Лента новостей", "Content feed"), get: () => p.v.ntpFeed, set: (v) => p.patch({ ntpFeed: v }) },
    ] },
    { id: "downloads", label: L("Скачанные файлы", "Downloads"), icon: "download-simple", rows: [
      { kind: "info", label: L("Расположение", "Location"), desc: L("Папка загрузок вашего настоящего браузера", "The downloads folder of your real browser") },
      { kind: "toggle", label: L("Показывать меню загрузок при скачивании", "Show downloads menu when a download starts"), get: () => p.v.dlAuto, set: (v) => p.patch({ dlAuto: v }) },
      { kind: "button", label: L("Скачанные файлы", "Downloads"), desc: L(`Файлов: ${dls.v.length}`, `${dls.v.length} files`), button: L("Открыть", "Open"), act: () => sim.go("about:downloads") },
    ] },
    { id: "languages", label: L("Языки", "Languages"), icon: "translate", rows: [
      { kind: "choice", style: "select", label: L("Язык интерфейса Microsoft Edge", "Microsoft Edge display language"), get: () => prefs.lang, set: (v) => prefs.setLang(v as "ru" | "en"), options: [{ v: "ru", label: "Русский" }, { v: "en", label: "English" }] },
      { kind: "toggle", label: L("Предлагать перевод страниц не на моём языке", "Offer to translate pages that aren't in a language I read"), get: () => p.v.translate, set: (v) => p.patch({ translate: v }) },
    ] },
    { id: "accessibility", label: L("Специальные возможности", "Accessibility"), icon: "eye", rows: [
      { kind: "choice", style: "select", label: L("Масштаб страницы", "Page zoom"), get: () => String(Math.round(sim.zoom * 100)), set: (v) => sim.setZoom(+v / 100), options: ["50", "75", "90", "100", "110", "125", "150", "175", "200"].map((z) => ({ v: z, label: z + "%" })) },
    ] },
    { id: "about", label: L("О программе Microsoft Edge", "About Microsoft Edge"), icon: "info", rows: [
      { kind: "info", label: "Microsoft Edge", desc: `${L("Движок", "Engine")}: ${field(b, "eng", sim.lang)}. ${L("Создатель", "Made by")}: ${field(b, "by", sim.lang)}.` },
      { kind: "button", label: L("Статья в энциклопедии", "Encyclopedia article"), button: L("Открыть", "Open"), act: () => sim.go("wiki.ice/edge") },
      { kind: "button", label: L("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: L("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);

  const news = $derived(iceNews(sim, 36).filter((n) => feedKind === "all" || n.kind === feedKind));
  const hour = new Date().getHours();
  const greet = $derived(hour < 5 ? L("Доброй ночи", "Good night") : hour < 12 ? L("Доброе утро", "Good morning") : hour < 18 ? L("Добрый день", "Good afternoon") : L("Добрый вечер", "Good evening"));
  let compose = $state("");
  function submitCompose(e: Event) {
    e.preventDefault();
    const t = compose.trim();
    if (!t) return;
    compose = "";
    const n = normalize(t);
    if (n && !n.startsWith("search.ice/?q=")) { sim.go(t); return; }
    sim.go("search.ice/?q=" + encodeURIComponent(t));
    if (p.v.ntpCopilot) chat("ask", t);
  }
  const PROMPTS: [string, string, string, AskKind][] = [
    ["news.ice/", "Что нового в Ледовых ведомостях?", "What's new in the Ice Gazette?", "summary"],
    ["wiki.ice/edge", "Кратко: история Edge", "Summarize the story of Edge", "summary"],
    ["wiki.ice/tree", "План древа браузеров", "Outline the browser family tree", "outline"],
    ["test.ice/", "Что умеет этот браузер?", "What can this browser do?", "summary"],
  ];
  const mobileBar = $derived<MAction[]>([
    { icon: "arrow-left", label: L("Назад", "Back"), act: () => sim.back(), disabled: !sim.canBack },
    { icon: "arrow-right", label: L("Вперёд", "Forward"), act: () => sim.fwd(), disabled: !sim.canFwd },
    { icon: "plus", label: L("Новая вкладка", "New tab"), act: () => sim.newTab(), big: true },
    { icon: "tabs", label: L("Вкладки", "Tabs"), kind: "tabs" },
    { icon: "list", label: L("Меню", "Menu"), kind: "menu" },
  ]);
  const mobileMenu = $derived<MAction[]>([
    { icon: "sparkle", label: "Copilot", act: () => chat() },
    { icon: "star", label: L("Избранное", "Favorites"), act: () => (msheet = "favorites") },
    { icon: "clock-counter-clockwise", label: L("Журнал", "History"), act: () => (msheet = "history") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), act: () => (msheet = "downloads") },
    { icon: sim.isBookmarked() ? "check" : "plus-circle", label: sim.isBookmarked() ? L("В избранном", "In favorites") : L("В избранное", "Add to favorites"), act: () => sim.toggleBookmark(), disabled: !readable, on: sim.isBookmarked() },
    { icon: "magnifying-glass", label: L("Найти на странице", "Find on page"), act: openFind, disabled: !readable },
    { icon: "book-open-text", label: L("Чтение", "Reader"), act: toggleReader, disabled: !readable && !readerOn, on: readerOn },
    { icon: "translate", label: sim.pageLang ? L("Оригинал", "Original") : L("Перевести", "Translate"), act: () => sim.translate(sim.pageLang ? null : pageLang === "ru" ? "en" : "ru"), disabled: !readable, on: !!sim.pageLang },
    { icon: "detective", label: priv.on ? L("Выйти из InPrivate", "Leave InPrivate") : "InPrivate", act: () => (priv.on ? priv.exit() : priv.enter()), on: priv.on },
    { icon: "floppy-disk", label: L("Сохранить", "Save page"), act: save, disabled: !readable },
    { icon: "gear-six", label: L("Параметры", "Settings"), act: () => openInternal("settings") },
    { icon: "sign-out", label: L("Закрыть Edge", "Close Edge"), act: () => sim.exit() },
  ]);
  const groupOf = (i: number): Group | null => (split && (sim.tabs[i]?.id === split.a || sim.tabs[i]?.id === split.b) ? { id: "split", color: "var(--k-acc)" } : null);
  const markHtml = $derived(mark(b, "e-mk"));
</script>

<div class="edge dx" class:dark class:priv={priv.on} class:compact data-theme={dark ? "dark" : "light"}>
  {#if compact}
    <DxMobile bind:this={mobile} {sim} scheme="edge" internals={NAMES} placeholder={L("Поиск или адрес", "Search or enter address")} page={pageArea} bar={mobileBar} menu={mobileMenu}
      sheet={sheetBody} sheetOpen={!!msheet} onsheetclose={() => (msheet = null)} shown={readerOn ? "read://" + display(sim.url, true) : null}>
      {#snippet urlLead()}<span class="m-lead">{#if priv.on}<Icon name="detective" />{:else if fv}<span class="fl" style:background={fv.color}>{fv.letter}</span>{:else}<Icon name="magnifying-glass" />{/if}</span>{/snippet}
      {#snippet urlTrail()}<button type="button" class="m-chat" aria-label="Copilot" onclick={() => chat()}><Icon name="sparkle" /></button>{/snippet}
      {#snippet menuHead()}
        <div class="m-zoom"><span>{L("Масштаб", "Zoom")}</span><button onclick={() => sim.zoomOut()} aria-label={L("Уменьшить", "Zoom out")}><Icon name="minus" /></button><b>{Math.round(sim.zoom * 100)}%</b><button onclick={() => sim.zoomIn()} aria-label={L("Увеличить", "Zoom in")}><Icon name="plus" /></button></div>
      {/snippet}
    </DxMobile>
    {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} class="m-find" />{/if}
  {:else}
    <div class="win">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <header class="tb" ondblclick={(e) => { if ((e.target as HTMLElement).closest(".tb") === e.currentTarget && !(e.target as HTMLElement).closest("button, .tab")) win.toggleMax(); }}>
        {#if priv.on}<span class="ipill"><Icon name="detective" />InPrivate</span>{/if}
        <DxPop bind:open={bProf.get, bProf.set} align="left" label={L("Профиль", "Profile")}>
          {#snippet trigger()}<button class="tb-b prof" aria-label={L("Профиль", "Profile")} title={L("Личный профиль", "Personal profile")} onclick={() => (fly = fly === "profile" ? null : "profile")}><span class="av">{L("Л", "P")}</span></button>{/snippet}
          <div class="profc">
            <div class="pc-h"><span class="av big">{L("Л", "P")}</span><div><b>{L("Личный", "Personal")}</b><small>{L("Локальный профиль на этом устройстве", "Local profile on this device")}</small></div></div>
            <p class="pc-s">{L(`Избранное: ${sim.bookmarks.length} · Журнал: ${sim.visits.length} · Загрузки: ${dls.v.length}`, `Favorites: ${sim.bookmarks.length} · History: ${sim.visits.length} · Downloads: ${dls.v.length}`)}</p>
            <div class="pc-b">
              <button onclick={() => openInternal("settings")}><Icon name="gear-six" />{L("Параметры профиля", "Profile settings")}</button>
              <button onclick={() => { fly = null; priv.enter(); }}><Icon name="detective" />{L("Окно InPrivate", "InPrivate window")}</button>
            </div>
          </div>
        </DxPop>
        <DxPop bind:open={bTabs.get, bTabs.set} align="left" label={L("Меню действий с вкладками", "Tab actions menu")}>
          {#snippet trigger()}<button class="tb-b" aria-label={L("Меню действий с вкладками", "Tab actions menu")} title={L("Меню действий с вкладками", "Tab actions menu")} onclick={() => (fly = fly === "tabs" ? null : "tabs")}><Icon name="tabs" /></button>{/snippet}
          <div class="tabact">
            <button class="ta-row" onclick={() => { p.patch({ vertical: !p.v.vertical }); fly = null; }}><Icon name="sidebar" />{p.v.vertical ? L("Выключить вертикальные вкладки", "Turn off vertical tabs") : L("Включить вертикальные вкладки", "Turn on vertical tabs")}<kbd>Ctrl+Shift+,</kbd></button>
            <button class="ta-row" disabled={sim.tabs.every((t) => sim.isBookmarked(t.h[t.i]))} onclick={() => { sim.tabs.forEach((t, i) => { const u = t.h[t.i]; if (u && u !== "newtab" && !u.startsWith("about:") && !sim.isBookmarked(u)) sim.toggleBookmark(u, tabTitle(sim, i, NAMES)); }); fly = null; }}><Icon name="star" />{L("Добавить все вкладки в избранное", "Add all tabs to favorites")}</button>
            <label class="ta-q"><Icon name="magnifying-glass" /><input bind:value={tabQ} placeholder={L("Поиск вкладок", "Search tabs")} aria-label={L("Поиск вкладок", "Search tabs")} /></label>
            <div class="ta-h">{L("Открытые вкладки", "Open tabs")}</div>
            {#each sim.tabs as t, i (t.id)}
              {#if !tabQ || tabTitle(sim, i, NAMES).toLowerCase().includes(tabQ.toLowerCase())}
                <button class="ta-row" class:on={i === sim.ti} onclick={() => { sim.switchTab(i); fly = null; }}><Icon name="browser" /><span>{tabTitle(sim, i, NAMES)}</span></button>
              {/if}
            {/each}
            {#if sim.closed.length}
              <div class="ta-h">{L("Недавно закрытые", "Recently closed")}</div>
              <button class="ta-row" onclick={() => { sim.reopenClosed(); fly = null; }}><Icon name="arrow-counter-clockwise" /><span>{display(sim.closed[sim.closed.length - 1].h[sim.closed[sim.closed.length - 1].i] ?? "", true) || L("Новая вкладка", "New tab")}</span><kbd>Ctrl+Shift+T</kbd></button>
            {/if}
          </div>
        </DxPop>
        {#if p.v.vertical}
          <div class="tb-title">{sim.tab ? tabTitle(sim, sim.ti, NAMES) : ""}</div>
        {:else}
          <DxTabs {sim} names={NAMES} {groupOf} class="e-tabs" />
        {/if}
        <DxCaption {sim} {win} onclose={() => (priv.on ? priv.exit() : sim.exit())} />
      </header>

      <div class="tool">
        <button class="tb-b" aria-label={L("Назад", "Back")} title={L("Назад (Alt+стрелка влево)", "Back (Alt+Left arrow)")} disabled={!sim.canBack} onclick={() => sim.back()}><Icon name="arrow-left" /></button>
        <button class="tb-b" aria-label={L("Вперёд", "Forward")} title={L("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => sim.fwd()}><Icon name="arrow-right" /></button>
        {#if sim.tab?.busy}
          <button class="tb-b" aria-label={L("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" /></button>
        {:else}
          <button class="tb-b" aria-label={L("Обновить", "Refresh")} title={L("Обновить (Ctrl+R)", "Refresh (Ctrl+R)")} onclick={() => sim.reload()}><Icon name="arrow-clockwise" /></button>
        {/if}
        {#if p.v.home}<button class="tb-b" aria-label={L("Домой", "Home")} onclick={() => sim.home()}><Icon name="house" /></button>{/if}
        <DxOmni bind:this={omni} {sim} scheme="edge" internals={NAMES} placeholder={L("Поиск или введите веб-адрес", "Search or enter web address")} class="e-om" shown={readerOn ? "read://" + display(sim.url, true) : null}>
          {#snippet lead()}
            <DxPop bind:open={bSite.get, bSite.set} align="left" label={L("Сведения о сайте", "Site information")}>
              {#snippet trigger()}
                <button type="button" class="om-b" aria-label={L("Просмотр сведений о сайте", "View site information")} onclick={() => (fly = fly === "site" ? null : "site")}>
                  {#if internal || isNtp}{@html markHtml}{:else if readerOn}<Icon name="book-open-text" />{:else}<Icon name="lock-simple" />{/if}
                </button>
              {/snippet}
              <div class="site">
                {#if internal || isNtp}
                  <b>{L("Вы просматриваете защищённую страницу Microsoft Edge", "You're viewing a secure Microsoft Edge page")}</b>
                {:else}
                  <b>{hostOf(sim.url) || display(sim.url, true)}</b>
                  <p class="ok"><Icon name="lock-simple" />{L("Подключение защищено", "Connection is secure")}</p>
                  <div class="row"><Icon name="shield-check" /><span>{L(`Предотвращение отслеживания: ${p.v.tracking === "basic" ? "базовое" : p.v.tracking === "strict" ? "строгое" : "уравновешенное"}`, `Tracking prevention: ${p.v.tracking}`)}<small>{L(`Заблокировано трекеров: ${blocked}`, `Trackers blocked: ${blocked}`)}</small></span></div>
                  <button class="lnk" onclick={() => { section = "privacy"; openInternal("settings/privacy"); }}>{L("Разрешения для этого сайта", "Permissions for this site")}</button>
                {/if}
              </div>
            </DxPop>
          {/snippet}
          {#snippet trail()}
            {#if readable || readerOn}
              <button type="button" class="om-b" class:act={readerOn} aria-pressed={readerOn} aria-label={L("Иммерсивное средство чтения (F9)", "Enter Immersive Reader (F9)")} title={L("Иммерсивное средство чтения (F9)", "Immersive Reader (F9)")} onclick={toggleReader}><Icon name="book-open-text" /></button>
            {/if}
            {#if p.v.translate && readable}
              <DxPop bind:open={bTr.get, bTr.set} align="right" label={L("Перевод", "Translate")}>
                {#snippet trigger()}<button type="button" class="om-b" class:act={!!sim.pageLang} aria-label={L("Перевести страницу", "Translate this page")} title={L("Перевести страницу", "Translate this page")} onclick={() => (fly = fly === "translate" ? null : "translate")}><Icon name="translate" /></button>{/snippet}
                <div class="tr">
                  <b>{sim.pageLang ? L("Страница переведена", "This page has been translated") : L("Перевести страницу?", "Translate page?")}</b>
                  <div class="tr-l"><span>{L("С языка", "From")}</span><b>{pageLang === "ru" ? (sim.pageLang ? "English" : "Русский") : sim.pageLang ? "Русский" : "English"}</b></div>
                  <div class="tr-l"><span>{L("На язык", "To")}</span><b>{pageLang === "ru" ? "Русский" : "English"}</b></div>
                  {#if !sim.pageLang}<p class="tr-n">{L("Перевод: ", "Translates to ")}<b>{pageLang === "ru" ? "English" : "Русский"}</b></p>{/if}
                  <div class="tr-f">
                    {#if sim.pageLang}
                      <button class="pri" onclick={() => { sim.translate(null); fly = null; }}>{L("Показать оригинал", "Show original")}</button>
                    {:else}
                      <button onclick={() => (fly = null)}>{L("Не сейчас", "Not now")}</button>
                      <button class="pri" onclick={() => { sim.translate(pageLang === "ru" ? "en" : "ru"); fly = null; }}>{L("Перевести", "Translate")}</button>
                    {/if}
                  </div>
                </div>
              </DxPop>
            {/if}
            {#if !internal && !isNtp}
              <DxPop bind:open={bStar.get, bStar.set} align="right" label={L("Избранное", "Favorite")}>
                {#snippet trigger()}<button type="button" class="om-b" class:starred={sim.isBookmarked()} aria-label={sim.isBookmarked() ? L("Изменить избранное", "Edit favorite") : L("Добавить в избранное (Ctrl+D)", "Add this page to favorites (Ctrl+D)")} onclick={star}><Icon name="star" /></button>{/snippet}
                <form class="favd" onsubmit={(e) => { e.preventDefault(); if (favName.trim()) { sim.toggleBookmark(); sim.toggleBookmark(sim.url, favName.trim()); } fly = null; }}>
                  <b>{L("Добавлено в избранное", "Favorite added")}</b>
                  <label>{L("Название", "Name")}<input bind:value={favName} /></label>
                  <label>{L("Папка", "Folder")}<select disabled><option>{L("Панель избранного", "Favorites bar")}</option></select></label>
                  <div class="tr-f"><button type="button" onclick={() => { sim.toggleBookmark(); fly = null; }}>{L("Удалить", "Remove")}</button><button class="pri">{L("Готово", "Done")}</button></div>
                </form>
              </DxPop>
            {/if}
          {/snippet}
        </DxOmni>
        {#if p.v.splitBtn}<button class="tb-b" class:act={splitOn} aria-pressed={splitOn} aria-label={L("Разделение экрана", "Split screen")} title={L("Разделение экрана", "Split screen")} onclick={toggleSplit}><Icon name="columns" /></button>{/if}
        {#if p.v.favBtn}
          <DxPop bind:open={bFav.get, bFav.set} label={L("Избранное", "Favorites")}>
            {#snippet trigger()}<button class="tb-b" aria-label={L("Избранное", "Favorites")} title={L("Избранное (Ctrl+Shift+O)", "Favorites (Ctrl+Shift+O)")} onclick={() => (fly = fly === "favorites" ? null : "favorites")}><Icon name="bookmarks-simple" /></button>{/snippet}
            <div class="flyl"><DxLists {sim} mode="bookmarks" title={L("Избранное", "Favorites")} onopen={() => (fly = null)} /></div>
          </DxPop>
        {/if}
        <DxPop bind:open={bHist.get, bHist.set} label={L("Журнал", "History")}>
          {#snippet trigger()}{#if fly === "history"}<button class="tb-b act" aria-label={L("Журнал", "History")} onclick={() => (fly = null)}><Icon name="clock-counter-clockwise" /></button>{/if}{/snippet}
          <div class="flyl"><DxLists {sim} mode="history" onopen={() => (fly = null)} /></div>
        </DxPop>
        {#if dls.v.length || fly === "downloads"}
          <DxPop bind:open={bDl.get, bDl.set} label={L("Загрузки", "Downloads")}>
            {#snippet trigger()}<button class="tb-b" class:act={fly === "downloads"} aria-label={L("Загрузки", "Downloads")} title={L("Загрузки (Ctrl+J)", "Downloads (Ctrl+J)")} onclick={() => (fly = fly === "downloads" ? null : "downloads")}><Icon name="download-simple" /></button>{/snippet}
            <div class="flyl"><DxLists {sim} mode="downloads" dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => (fly = null)} /></div>
          </DxPop>
        {/if}
        <DxPop bind:open={bMenu.get, bMenu.set} label={L("Настройки и прочее", "Settings and more")}>
          {#snippet trigger()}<button class="tb-b" class:act={fly === "menu"} aria-label={L("Настройки и прочее (Alt+F)", "Settings and more (Alt+F)")} title={L("Настройки и прочее (Alt+F)", "Settings and more (Alt+F)")} onclick={() => (fly = fly === "menu" ? null : "menu")}><Icon name="dots-three" /></button>{/snippet}
          <DxMenu items={menu} {sim} onclose={() => (fly = null)} />
        </DxPop>
        {#if p.v.chatBtn}
          <button class="chat" class:act={pane === "copilot"} aria-pressed={pane === "copilot"} title="Copilot (Ctrl+Shift+.)" onclick={() => (pane = pane ? null : "copilot")}><span class="cg"><Icon name="sparkle" /></span><span>{L("Чат", "Chat")}</span></button>
        {/if}
      </div>

      {#if favBar}
        <nav class="favbar" aria-label={L("Панель избранного", "Favorites bar")}>
          {#each sim.bookmarks as bm (bm.url)}
            {@const f = fav(bm.url, sim.lang)}
            <button onclick={() => sim.go(bm.url)} title={display(bm.url, true)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}<span>{bm.title}</span></button>
          {/each}
          {#if !sim.bookmarks.length}<span class="fb-empty">{L("Для быстрого доступа поместите избранное сюда, на панель избранного.", "For quick access, place your favorites here on the favorites bar.")}</span>{/if}
        </nav>
      {/if}

      <div class="main">
        {#if p.v.vertical}
          <aside class="vt" class:narrow={p.v.vnarrow}>
            <div class="vt-h">
              <button class="tb-b" aria-label={p.v.vnarrow ? L("Развернуть панель", "Expand pane") : L("Свернуть панель", "Collapse pane")} onclick={() => p.patch({ vnarrow: !p.v.vnarrow })}><Icon name={p.v.vnarrow ? "caret-double-right" : "caret-double-left"} /></button>
            </div>
            <DxTabs {sim} names={NAMES} vertical narrow={p.v.vnarrow} {groupOf} class="e-vtabs" closeAlways />
          </aside>
        {/if}
        <div class="content">
          {#if splitOn && splitIdx}
            <div class="split">
              {#each splitIdx as idx, k (k)}
                <div class="sp-pane" class:on={idx === sim.ti}>
                  <div class="sp-h">
                    <span>{tabTitle(sim, idx, NAMES)}</span>
                    <button aria-label={L("Закрыть эту часть", "Close this side")} title={L("Закрыть", "Close")} onclick={() => { const keep = k === 0 ? split!.b : split!.a; split = null; sim.switchTab(sim.tabs.findIndex((t) => t.id === keep)); }}><Icon name="x" /></button>
                  </div>
                  <div class="sp-b">
                    {#if idx === sim.ti}{@render pageArea()}{:else}<DxTile {sim} i={idx} onpick={(href) => { sim.switchTab(idx); if (href) sim.go(href); }} special={tileOwn} />{/if}
                  </div>
                </div>
              {/each}
            </div>
          {:else}
            {@render pageArea()}
          {/if}
          {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} />{/if}
          {#if sim.tab?.busy}<div class="prog" style:transform="scaleX({sim.tab.progress})"></div>{/if}
          {#if sim.status}<div class="st">{sim.status}</div>{/if}
        </div>
        {#if pane === "copilot"}
          <aside class="pane"><DxAssistant {sim} name="Copilot" internal={internal ? `edge://${internal}` : null} queue={ask} greeting={L("Я Copilot в Edge. Читаю открытую страницу и отвечаю по её тексту: кратко, планом, ссылками, цитатами.", "I'm Copilot in Edge. I read the page you have open and answer from its text: summaries, outlines, links and quotes.")} onclose={() => (pane = null)} placeholder={L("Спросите Copilot", "Message Copilot")} glyph={cglyph} /></aside>
        {/if}
      </div>
    </div>
  {/if}
  <Dialog {sim} variant="modern" />
</div>

{#snippet cglyph()}<span class="cgl"><Icon name="sparkle" /></span>{/snippet}

{#snippet tileOwn(i: number)}
  <div class="tile-own"><span>{@html markHtml}</span><b>{tabTitle(sim, i, NAMES)}</b></div>
{/snippet}

{#snippet sheetBody()}
  {#if msheet === "copilot"}
    <DxAssistant {sim} name="Copilot" internal={internal ? `edge://${internal}` : null} queue={ask} greeting={L("Я читаю открытую страницу и отвечаю по её тексту.", "I read the open page and answer from its text.")} onclose={() => (msheet = null)} glyph={cglyph} />
  {:else if msheet === "favorites"}
    <DxLists {sim} mode="bookmarks" title={L("Избранное", "Favorites")} onopen={() => (msheet = null)} />
  {:else if msheet === "history"}
    <DxLists {sim} mode="history" onopen={() => (msheet = null)} />
  {:else if msheet === "downloads"}
    <DxLists {sim} mode="downloads" dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => (msheet = null)} />
  {/if}
{/snippet}

{#snippet pageArea()}
  {#if readerOn}
    <DxReader {sim} name={L("Иммерсивное средство чтения", "Immersive Reader")} onexit={() => (reader = null)} />
  {:else if internal?.startsWith("settings")}
    <DxSettings {sim} title={L("Параметры", "Settings")} {sections} bind:section class="e-set">
      {#snippet top()}
        {#if section === "about"}<div class="about-c">{@html mark(b, "e-mk-big")}<div><b>Microsoft Edge</b><small>{L("Работает на движке Blink (Chromium)", "Runs on the Blink (Chromium) engine")}</small></div></div>{/if}
      {/snippet}
    </DxSettings>
  {:else if internal === "history" || internal === "downloads" || internal === "favorites"}
    <div class="ipage"><DxLists {sim} page mode={internal === "favorites" ? "bookmarks" : internal} title={sim.t(...NAMES[internal])} dls={dls.v} ondls={(v) => (dls.v = v)} /></div>
  {:else if isNtp && priv.on}
    <div class="inp">
      <div class="inp-c">
        <span class="inp-i"><Icon name="detective" /></span>
        <h1>{L("Просмотр InPrivate", "Browse InPrivate")}</h1>
        <p>{L("Когда вы закроете все окна InPrivate, Edge удалит журнал, файлы cookie и данные сайтов, открытых в этом окне. Избранное и загрузки останутся.", "When you close all InPrivate windows, Edge deletes the browsing history, cookies and site data from this window. Favorites and downloads stay.")}</p>
        <form class="inp-s" onsubmit={(e) => { e.preventDefault(); const t = compose.trim(); if (t) { compose = ""; sim.go(t); } }}><Icon name="magnifying-glass" /><input bind:value={compose} placeholder={L("Поиск в Интернете", "Search the web")} aria-label={L("Поиск", "Search")} /></form>
        <button class="inp-x" onclick={() => priv.exit()}>{L("Закрыть окно InPrivate", "Close InPrivate window")}</button>
      </div>
    </div>
  {:else if isNtp}
    {@render ntp()}
  {:else}
    <Viewport {sim} ua="modern" />
  {/if}
{/snippet}

{#snippet ntp()}
  <div class="ntp" class:img={p.v.ntpBg} class:cm={p.v.ntpCopilot}>
    {#if p.v.ntpBg}<div class="ntp-bg" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>{/if}
    <div class="ntp-top">
      <span class="wx"><Icon name="cloud" /><b>−4°</b><span>{L("Льдина: снег", "The Floe: snow")}</span></span>
      <span class="sp"></span>
      <DxPop bind:open={bNtp.get, bNtp.set} label={L("Параметры страницы", "Page settings")}>
        {#snippet trigger()}<button class="ntp-gear" aria-label={L("Параметры страницы", "Page settings")} title={L("Параметры страницы", "Page settings")} onclick={() => (fly = fly === "ntp" ? null : "ntp")}><Icon name="gear-six" /></button>{/snippet}
        <div class="ntps">
          <b>{L("Параметры страницы", "Page settings")}</b>
          {#each [["ntpCopilot", L("Режим Copilot", "Copilot Mode")], ["ntpLinks", L("Быстрые ссылки", "Quick links")], ["ntpBg", L("Фоновое изображение", "Background")], ["ntpFeed", L("Лента новостей", "Content feed")]] as [k, lab] (k)}
            {@const on = p.v[k as "ntpCopilot"]}
            <button class="ntps-r" role="switch" aria-checked={on} onclick={() => p.patch({ [k]: !on } as Partial<typeof p.v>)}><span>{lab}</span><i class="sw" class:on></i></button>
          {/each}
        </div>
      </DxPop>
    </div>
    <div class="ntp-hero">
      {#if p.v.ntpCopilot}
        <h1>{greet}</h1>
        <form class="cmp" onsubmit={submitCompose}>
          <span class="cmp-g"><Icon name="sparkle" /></span>
          <input bind:value={compose} placeholder={L("Спросите Copilot или введите адрес", "Message Copilot or enter a web address")} aria-label={L("Спросите Copilot", "Message Copilot")} />
          <button class="cmp-s" aria-label={L("Отправить", "Send")} disabled={!compose.trim()}><Icon name="arrow-up" /></button>
        </form>
        <div class="prompts">
          {#each PROMPTS as [u, ru, en, k] (u)}<button onclick={() => { sim.go(u); chat(k, L(ru, en)); }}><Icon name="sparkle" />{L(ru, en)}</button>{/each}
        </div>
      {:else}
        <form class="srch" onsubmit={submitCompose}>
          <Icon name="magnifying-glass" />
          <input bind:value={compose} placeholder={L("Поиск в Интернете", "Search the web")} aria-label={L("Поиск в Интернете", "Search the web")} />
        </form>
      {/if}
    </div>
    {#if p.v.ntpLinks}
      <div class="ql">
        {#each quick.v as u (u)}
          {@const f = fav(u, sim.lang)}
          {@const pg = PAGES.find((x) => x[0] === u)}
          <div class="q">
            <button class="q-b" onclick={() => sim.go(u)}><span class="q-i" style:background={f?.color ?? "#777"}>{f?.letter ?? "?"}</span><span>{pg ? L(pg[1], pg[2]) : display(u, true)}</span></button>
            <button class="q-x" aria-label={L("Удалить", "Remove")} onclick={() => (quick.v = quick.v.filter((x) => x !== u))}><Icon name="x" /></button>
          </div>
        {/each}
        {#if quick.v.length < 8}
          <div class="q"><button class="q-b" onclick={() => sim.prompt(L("Адрес сайта", "Site address"), "", (v) => { const n = normalize(v); if (n && !quick.v.includes(n)) quick.v = [...quick.v, n]; }, { title: L("Добавить сайт", "Add a site") })}><span class="q-i add"><Icon name="plus" /></span><span>{L("Добавить", "Add")}</span></button></div>
        {/if}
      </div>
    {/if}
    {#if p.v.ntpFeed}
      <section class="feed">
        <div class="fd-tabs" role="tablist">
          {#each [["all", L("Для вас", "For you")], ["born", L("Выпуски", "Releases")], ["event", L("Хроника", "Chronicle")], ["end", L("Прощания", "Farewells")]] as [k, lab] (k)}
            <button role="tab" aria-selected={feedKind === k} class:on={feedKind === k} onclick={() => (feedKind = k as typeof feedKind)}>{lab}</button>
          {/each}
        </div>
        <div class="cards">
          {#each news as n, i (n.href + n.title)}
            <button class="card" class:big={i === 0} onclick={() => sim.go(n.href)}>
              <span class="thumb" style:background={n.b ? n.b.mk[0] : `hsl(${hash(n.title) % 360} 55% 45%)`}>
                {#if n.b}<b style:color={n.b.mk[1]}>{n.b.mk[2]}</b>{:else}<Icon name="newspaper" size="34px" />{/if}
              </span>
              <span class="c-src">{n.kind === "event" ? L("Ледовые ведомости", "The Ice Gazette") : L("Энциклопедия", "Encyclopedia")} · {n.y}</span>
              <span class="c-t">{n.title}</span>
              {#if i === 0 && n.text}<span class="c-d">{n.text}</span>{/if}
            </button>
          {/each}
        </div>
      </section>
    {/if}
  </div>
{/snippet}

<style>
  .edge { position: relative; width: 100%; height: 100%; color: var(--k-ink);
    --k-ink: #1b1b1b; --k-mut: #616161; --k-line: rgba(0, 0, 0, .09); --k-hi: rgba(0, 0, 0, .055); --k-sel: rgba(0, 0, 0, .07); --k-acc: #0f6cbd; --k-acc-ink: #fff;
    --k-bg: #fbfbfb; --k-field: #fff; --k-pop: #ffffff; --k-pop-line: rgba(0, 0, 0, .08); --k-r: 10px; --k-r-lg: 18px; --k-shadow: 0 18px 44px -14px rgba(0, 0, 0, .3), 0 2px 6px rgba(0, 0, 0, .06);
    --frame: #eef0f3; --tab-on: #ffffff; --card: #ffffff; --dlg-accent: #0f6cbd; --tab-ink: #1b1b1b; }
  .edge.dark { --k-ink: #f3f3f3; --k-mut: #a8a8a8; --k-line: rgba(255, 255, 255, .1); --k-hi: rgba(255, 255, 255, .07); --k-sel: rgba(255, 255, 255, .09); --k-acc: #4ca6ff; --k-acc-ink: #0a2540;
    --k-bg: #272727; --k-field: #2f2f2f; --k-pop: #2c2c2c; --k-pop-line: rgba(255, 255, 255, .08); --frame: #1c1c1c; --tab-on: #2f2f2f; --card: #262626; --tab-ink: #f3f3f3; --dlg-accent: #4ca6ff; }
  .edge.priv { --frame: #1a1a1a; --tab-on: #333; }
  .edge :global(.dlg-modern) { border-radius: 18px; }
  .edge.dark :global(.dlg) { --dlg-bg: #2c2c2c; --dlg-ink: #f3f3f3; }

  .win { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--frame); overflow: hidden; transition: inset .18s ease, border-radius .18s, transform .25s ease, opacity .25s; }

  .tb { display: flex; align-items: stretch; height: 42px; padding-left: 6px; gap: 2px; user-select: none; }
  .tb > :global(.pop-host) { align-self: center; }
  .tb-b { width: 36px; height: 34px; display: grid; place-items: center; flex: none; border: 0; border-radius: var(--k-r); background: transparent; font-size: 18px; cursor: default; }
  .tb-b:hover:not(:disabled), .tb-b.act { background: var(--k-hi); }
  .tb-b:disabled { opacity: .35; }
  .tb .tb-b { width: 34px; height: 32px; font-size: 16px; }
  .av { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, #2b88d8, #0f6cbd); color: #fff; font: 600 11px/1 var(--dx-win); }
  .av.big { width: 44px; height: 44px; font-size: 18px; }
  .ipill { align-self: center; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; margin-right: 4px; border-radius: 999px; background: #0f6cbd; color: #fff; font-size: 12px; font-weight: 600; }
  .tb-title { flex: 1; min-width: 0; align-self: center; padding: 0 10px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--k-mut); }
  .edge :global(.e-tabs) { --tab-h: 34px; --tab-w: 240px; --tab-fs: 12px; padding: 0 4px; gap: 2px; align-self: flex-end; margin-bottom: 0; }
  .edge :global(.e-tabs .tab) { border-radius: 10px 10px 0 0; margin-top: 4px; }
  .edge :global(.e-tabs .tab:not(.on):hover) { background: var(--k-hi); border-radius: 10px; height: 30px; margin-bottom: 4px; }
  .edge :global(.e-tabs .tab.on) { background: var(--tab-on); box-shadow: 0 0 0 1px var(--k-line); clip-path: inset(-2px -2px 0 -2px); }
  .edge :global(.e-tabs .tab.on::before), .edge :global(.e-tabs .tab.on::after) { content: ""; position: absolute; bottom: 0; width: 10px; height: 10px; background: radial-gradient(circle at var(--cx) 0, transparent 9.5px, var(--tab-on) 10px); }
  .edge :global(.e-tabs .tab.on::before) { left: -10px; --cx: 0; }
  .edge :global(.e-tabs .tab.on::after) { right: -10px; --cx: 100%; }
  .edge :global(.e-tabs .tab:not(.on):not(:hover) + .tab:not(.on):not(:hover)::before) { content: ""; position: absolute; left: -1px; top: 9px; bottom: 9px; width: 1px; background: var(--k-line); }
  .edge :global(.e-tabs .tnew) { align-self: center; margin: 0 0 0 4px; width: 32px; height: 30px; }
  .edge :global(.e-tabs .grp) { padding: 0 2px; box-shadow: inset 0 -2px 0 var(--k-acc); }

  .tool { display: flex; align-items: center; gap: 2px; height: 46px; padding: 0 8px; background: var(--tab-on); }
  .edge :global(.e-om) { --om-h: 34px; --om-bg: var(--frame); --om-bg-hover: color-mix(in srgb, var(--frame) 80%, var(--k-ink) 6%); --om-r: 999px; margin: 0 6px; }
  .om-b { width: 30px; height: 28px; display: grid; place-items: center; flex: none; border: 0; border-radius: 999px; background: transparent; font-size: 16px; cursor: default; }
  .om-b:hover, .om-b.act { background: var(--k-hi); }
  .om-b.act { color: var(--k-acc); }
  .om-b.starred { color: var(--k-acc); }
  .om-b :global(.e-mk) { --s: 16px; font-size: 8px; }
  .chat { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px 0 6px; margin-left: 4px; border: 1px solid var(--k-line); border-radius: 999px; background: var(--k-pop); font-size: 13px; font-weight: 600; cursor: default; }
  .chat:hover, .chat.act { background: var(--k-hi); }
  .cg, .cgl { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; color: #fff; font-size: 14px; background: conic-gradient(from 200deg, #2cc9ff, #4f6bff, #b54ff0, #ff6aa1, #ffb84d, #2cc9ff); }
  .cgl { width: 100%; height: 100%; border-radius: inherit; font-size: inherit; }

  .favbar { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 10px; background: var(--tab-on); overflow: hidden; }
  .favbar button { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; font-size: 12px; white-space: nowrap; cursor: default; }
  .favbar button:hover { background: var(--k-hi); }
  .fb-empty { font-size: 12px; color: var(--k-mut); padding-left: 6px; }
  .fl { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }

  .main { flex: 1; min-height: 0; display: flex; background: var(--tab-on); padding: 0 6px 6px; gap: 6px; }
  .content { position: relative; flex: 1; min-width: 0; border-radius: 12px; overflow: hidden; background: var(--card); box-shadow: 0 0 0 1px var(--k-line); container-type: inline-size; }
  .prog { position: absolute; left: 0; right: 0; top: 0; height: 2px; background: var(--k-acc); transform-origin: left; transition: transform .2s; z-index: 5; }
  .st { position: absolute; left: 6px; bottom: 6px; z-index: 5; max-width: 60%; padding: 3px 8px; border-radius: 6px; background: var(--k-pop); border: 1px solid var(--k-line); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .vt { width: 260px; flex: none; display: flex; flex-direction: column; min-height: 0; }
  .vt.narrow { width: 48px; }
  .vt-h { display: flex; padding: 2px 4px 6px; }
  .edge :global(.e-vtabs) { --tab-h: 38px; gap: 2px; }
  .edge :global(.e-vtabs .tab) { border-radius: 10px; padding-left: 12px; }
  .edge :global(.e-vtabs .tab:hover) { background: var(--k-hi); }
  .edge :global(.e-vtabs .tab.on) { background: var(--card); box-shadow: 0 0 0 1px var(--k-line), 0 1px 3px rgba(0, 0, 0, .06); }
  .edge :global(.e-vtabs .tnew) { height: 38px; border-radius: 10px; }
  .edge :global(.e-vtabs .grp) { gap: 2px; padding: 2px; border-radius: 12px; box-shadow: inset 0 0 0 1.5px var(--k-acc); }
  .pane { width: 380px; flex: none; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px var(--k-line); background: var(--card); animation: dx-slide-l .18s ease-out; --as-grad: conic-gradient(from 200deg, #2cc9ff, #4f6bff, #b54ff0, #ff6aa1, #ffb84d, #2cc9ff); --as-acc: #4f6bff; --as-me: #4f6bff; }

  .split { display: flex; height: 100%; gap: 6px; background: var(--tab-on); }
  .sp-pane { flex: 1; min-width: 0; display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px var(--k-line); background: var(--card); }
  .sp-pane.on { box-shadow: 0 0 0 2px var(--k-acc); }
  .sp-h { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 4px 0 12px; font-size: 12px; color: var(--k-mut); border-bottom: 1px solid var(--k-line); }
  .sp-h span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sp-h button { width: 26px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; cursor: default; }
  .sp-h button:hover { background: var(--k-hi); }
  .sp-b { flex: 1; min-height: 0; position: relative; }
  .tile-own { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--k-mut); background: var(--card); }
  .tile-own :global(.e-mk) { --s: 48px; }

  /* popovers */
  .profc { width: 320px; padding: 16px; }
  .pc-h { display: flex; align-items: center; gap: 12px; }
  .pc-h div { display: flex; flex-direction: column; }
  .pc-h small, .pc-s { color: var(--k-mut); font-size: 12px; }
  .pc-b { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; }
  .pc-b button, .ta-row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; font-size: 13px; cursor: default; }
  .pc-b button:hover, .ta-row:hover:not(:disabled) { background: var(--k-hi); }
  .tabact { width: 330px; padding: 6px; max-height: 70vh; overflow: auto; }
  .ta-row span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ta-row.on { background: var(--k-sel); }
  .ta-row:disabled { opacity: .4; }
  .ta-row kbd { margin-left: auto; font: 11px var(--dx-win); color: var(--k-mut); }
  .ta-q { display: flex; align-items: center; gap: 8px; margin: 6px 4px; padding: 0 10px; height: 34px; border-radius: 999px; background: var(--k-field); border: 1px solid var(--k-line); }
  .ta-q input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; }
  .ta-h { padding: 8px 10px 4px; font-size: 12px; font-weight: 600; color: var(--k-mut); }
  .site, .tr, .favd { width: 320px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .site .ok { display: flex; align-items: center; gap: 8px; margin: 0; color: #0e7a0d; }
  .dark .site .ok { color: #6ccb5f; }
  .site .row { display: flex; gap: 10px; align-items: flex-start; }
  .site .row span { display: flex; flex-direction: column; }
  .site small { color: var(--k-mut); }
  .lnk { align-self: flex-start; border: 0; background: transparent; color: var(--k-acc); padding: 0; cursor: pointer; font-size: 13px; }
  .tr-l { display: flex; justify-content: space-between; padding: 8px 12px; border-radius: var(--k-r); background: var(--k-field); border: 1px solid var(--k-line); }
  .tr-l span, .tr-n { color: var(--k-mut); margin: 0; }
  .tr-f { display: flex; justify-content: flex-end; gap: 8px; }
  .tr-f button { height: 32px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--k-line); background: var(--k-field); cursor: pointer; }
  .tr-f .pri { background: var(--k-acc); color: var(--k-acc-ink); border-color: transparent; }
  .favd label { display: grid; gap: 4px; font-size: 12px; color: var(--k-mut); }
  .favd input, .favd select { height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--k-line); background: var(--k-field); color: var(--k-ink); font: inherit; font-size: 13px; }
  .flyl { width: 360px; height: min(520px, 70vh); border-radius: inherit; overflow: hidden; }
  .flyl :global(.ls) { background: transparent; }

  /* pages */
  .ipage { height: 100%; overflow: auto; background: var(--frame); }
  .edge :global(.e-set) { --st-bg: var(--frame); --st-card: var(--card); --st-card-r: 16px; --st-nav-on: var(--card); --st-sw-on: var(--k-acc); }
  .about-c { max-width: 760px; display: flex; align-items: center; gap: 16px; padding: 18px; margin-bottom: 16px; border-radius: 16px; background: var(--card); border: 1px solid var(--k-line); }
  .about-c div { display: flex; flex-direction: column; }
  .about-c small { color: var(--k-mut); }
  .about-c :global(.e-mk-big) { --s: 52px; }
  .inp { height: 100%; overflow: auto; display: grid; place-items: center; background: #1f1f1f; color: #f3f3f3; }
  .inp-c { max-width: 620px; padding: 32px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; }
  .inp-i { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: #0f6cbd; font-size: 34px; }
  .inp h1 { font-size: 28px; font-weight: 600; margin: 0; }
  .inp p { margin: 0; color: #c8c8c8; line-height: 1.5; }
  .inp-s { display: flex; align-items: center; gap: 10px; width: 100%; height: 48px; padding: 0 18px; border-radius: 999px; background: #2f2f2f; border: 1px solid #444; }
  .inp-s input { flex: 1; border: 0; outline: 0; background: transparent; color: #fff; font: inherit; font-size: 15px; }
  .inp-x { border: 1px solid #555; background: transparent; color: #fff; border-radius: 999px; padding: 8px 18px; cursor: pointer; }

  /* new tab page */
  .ntp { position: relative; height: 100%; overflow: auto; background: var(--frame); color: var(--k-ink); }
  .ntp-bg { position: absolute; inset: 0 0 auto; height: 100%; max-height: 760px; overflow: hidden; pointer-events: none;
    background: linear-gradient(180deg, #7cc0e8 0%, #b9e0f4 46%, #e6f4fb 58%, #2f7fae 58.5%, #154e75 80%, #0c3350 100%); }
  .dark .ntp-bg { background: linear-gradient(180deg, #0d1b2e 0%, #1e3b5c 46%, #4b6f93 58%, #0f2c45 58.5%, #08192a 100%); }
  .ntp-bg i { position: absolute; display: block; }
  .ntp-bg .b1 { left: 14%; bottom: 42%; width: 38%; height: 30%; background: linear-gradient(160deg, #fff, #d4ecf7 60%, #a9d4ea); clip-path: polygon(0 100%, 22% 38%, 34% 52%, 50% 6%, 66% 44%, 78% 30%, 100% 100%); }
  .ntp-bg .b2 { left: 14%; top: 58%; width: 38%; height: 22%; background: linear-gradient(180deg, rgba(160, 215, 238, .75), rgba(30, 110, 160, .1)); clip-path: polygon(0 0, 100% 0, 80% 70%, 30% 100%); }
  .ntp-bg .b3 { right: 10%; bottom: 42%; width: 18%; height: 12%; background: linear-gradient(160deg, #fff, #cfe8f5); clip-path: polygon(0 100%, 30% 20%, 55% 45%, 75% 0, 100% 100%); }
  .ntp-bg .b4 { inset: 0; background: linear-gradient(180deg, transparent 60%, var(--frame) 100%); }
  .dark .ntp-bg .b1, .dark .ntp-bg .b3 { filter: brightness(.55) saturate(.8); }
  .ntp-top { position: relative; display: flex; align-items: center; padding: 14px 18px; }
  .wx { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; background: color-mix(in srgb, var(--k-pop) 82%, transparent); backdrop-filter: blur(10px); font-size: 13px; }
  .sp { flex: 1; }
  .ntp-gear { width: 36px; height: 36px; border-radius: 50%; border: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--k-pop) 82%, transparent); backdrop-filter: blur(10px); font-size: 18px; cursor: default; }
  .ntps { width: 280px; padding: 14px; display: flex; flex-direction: column; gap: 4px; }
  .ntps b { margin-bottom: 6px; }
  .ntps-r { display: flex; align-items: center; justify-content: space-between; padding: 8px 6px; border: 0; background: transparent; border-radius: 8px; cursor: default; font-size: 13px; }
  .ntps-r:hover { background: var(--k-hi); }
  .sw { width: 36px; height: 20px; border-radius: 999px; border: 1px solid var(--k-mut); position: relative; }
  .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 12px; height: 12px; border-radius: 50%; background: var(--k-mut); transition: transform .15s; }
  .sw.on { background: var(--k-acc); border-color: var(--k-acc); }
  .sw.on::after { transform: translateX(16px); background: #fff; }
  .ntp-hero { position: relative; display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 7vh 20px 26px; }
  .ntp-hero h1 { margin: 0; font: 600 34px/1.15 var(--dx-win); letter-spacing: -.01em; color: #0b2235; text-shadow: 0 1px 12px rgba(255, 255, 255, .6); }
  .dark .ntp-hero h1, .ntp:not(.img) .ntp-hero h1 { color: var(--k-ink); text-shadow: none; }
  .cmp, .srch { display: flex; align-items: center; gap: 10px; width: min(680px, 100%); min-height: 56px; padding: 6px 8px 6px 10px; border-radius: 28px; background: var(--k-pop); box-shadow: 0 14px 40px -14px rgba(0, 0, 0, .35), 0 0 0 1px var(--k-line); }
  .srch { padding-left: 20px; font-size: 18px; color: var(--k-mut); }
  .cmp input, .srch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; font-size: 16px; }
  .cmp-g { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border-radius: 50%; color: #fff; background: conic-gradient(from 200deg, #2cc9ff, #4f6bff, #b54ff0, #ff6aa1, #ffb84d, #2cc9ff); font-size: 18px; }
  .cmp-s { width: 40px; height: 40px; flex: none; border-radius: 50%; border: 0; background: #1b1b1b; color: #fff; display: grid; place-items: center; font-size: 18px; cursor: pointer; }
  .dark .cmp-s { background: #f3f3f3; color: #1b1b1b; }
  .cmp-s:disabled { opacity: .25; cursor: default; }
  .prompts { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 720px; }
  .prompts button { display: flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px; border: 0; background: color-mix(in srgb, var(--k-pop) 88%, transparent); backdrop-filter: blur(10px); box-shadow: 0 0 0 1px var(--k-line); font-size: 13px; cursor: pointer; }
  .prompts button:hover { background: var(--k-pop); }
  .prompts :global(.ic) { color: #4f6bff; }
  .ql { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding: 4px 20px 26px; max-width: 820px; margin: 0 auto; }
  .q { position: relative; }
  .q-b { width: 92px; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 4px 10px; border: 0; border-radius: 16px; background: color-mix(in srgb, var(--k-pop) 78%, transparent); backdrop-filter: blur(10px); font-size: 12px; cursor: pointer; }
  .q-b > span:last-child { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .q-b:hover { background: var(--k-pop); }
  .q-i { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: #fff; font: 700 18px/1 var(--font-d, system-ui); }
  .q-i.add { background: var(--k-hi); color: var(--k-ink); font-size: 20px; }
  .q-x { position: absolute; top: 2px; right: 2px; width: 22px; height: 22px; border-radius: 50%; border: 0; display: none; place-items: center; background: var(--k-pop); box-shadow: 0 0 0 1px var(--k-line); font-size: 11px; cursor: pointer; }
  .q:hover .q-x { display: grid; }
  .feed { position: relative; max-width: 1080px; margin: 0 auto; padding: 0 20px 40px; }
  .fd-tabs { display: flex; gap: 4px; padding: 6px; margin-bottom: 12px; border-radius: 999px; background: color-mix(in srgb, var(--k-pop) 90%, transparent); backdrop-filter: blur(10px); width: max-content; max-width: 100%; overflow-x: auto; box-shadow: 0 0 0 1px var(--k-line); }
  .fd-tabs button { padding: 6px 14px; border: 0; border-radius: 999px; background: transparent; font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer; color: var(--k-mut); }
  .fd-tabs button.on { background: var(--k-ink); color: var(--k-pop); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 0 0 14px; border: 0; border-radius: 18px; overflow: hidden; background: var(--k-pop); box-shadow: 0 0 0 1px var(--k-line), 0 6px 18px -12px rgba(0, 0, 0, .25); text-align: left; cursor: pointer; transition: transform .15s; }
  .card:hover { transform: translateY(-2px); }
  .card.big { grid-column: span 2; grid-row: span 2; }
  .thumb { height: 128px; display: grid; place-items: center; color: #fff; }
  .card.big .thumb { height: 260px; }
  .thumb b { font: 800 46px/1 var(--font-d, system-ui); text-shadow: 0 4px 18px rgba(0, 0, 0, .25); }
  .card.big .thumb b { font-size: 96px; }
  .c-src { padding: 4px 14px 0; font-size: 11.5px; color: var(--k-mut); }
  .c-t { padding: 0 14px; font-size: 14.5px; font-weight: 600; line-height: 1.35; }
  .card.big .c-t { font-size: 20px; }
  .c-d { padding: 0 14px; font-size: 13px; color: var(--k-mut); line-height: 1.45; }
  @container (max-width: 640px) { .card.big { grid-column: auto; grid-row: auto; } .card.big .thumb { height: 150px; } .ntp-hero h1 { font-size: 26px; } }

  /* phone */
  .compact { --k-r: 12px; }
  .compact :global(.mo) { --mo-bg: var(--frame); }
  .compact :global(.mo-om) { --om-bg: var(--k-field); --om-line: var(--k-line); }
  .m-lead { width: 28px; display: grid; place-items: center; color: var(--k-mut); font-size: 18px; }
  .m-chat { width: 36px; height: 36px; display: grid; place-items: center; flex: none; border: 0; border-radius: 50%; color: #fff; background: conic-gradient(from 200deg, #2cc9ff, #4f6bff, #b54ff0, #ff6aa1, #ffb84d, #2cc9ff); font-size: 17px; }
  .m-zoom { display: flex; align-items: center; gap: 8px; padding: 4px 6px 12px; }
  .m-zoom span { flex: 1; }
  .m-zoom button { width: 44px; height: 40px; border-radius: 12px; border: 1px solid var(--k-line); background: transparent; display: grid; place-items: center; font-size: 18px; }
  .m-zoom b { min-width: 54px; text-align: center; }
  .compact :global(.m-find) { top: 64px; }
  .compact .ntp-hero { padding-top: 3vh; }
  .compact .cmp { min-height: 52px; }
  .compact .ql { padding-bottom: 18px; }
  .compact .q-b { width: 76px; }
  .compact .feed { padding: 0 12px 24px; }
  .compact .cards { grid-template-columns: 1fr; }
  .compact .card.big .thumb { height: 170px; }
</style>
