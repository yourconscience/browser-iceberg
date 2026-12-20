<!--
  Brave, 2026: Shields that really change the page (ads and a cookie wall when they are down,
  scripts and images blocked for real), per-site counters, a new tab page with stats and a
  generated landscape, Leo in the right sidebar, Rewards with private notification ads, private
  windows and private windows with Tor that turn the window purple.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field } from "$lib/catalog";
  import { display, normalize } from "$lib/sim.svelte";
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
  import DxSettings from "./DxSettings.svelte";
  import DxLists from "./DxLists.svelte";
  import DxMobile from "./DxMobile.svelte";
  import { Persist, WinState, Incognito, tidyTabs } from "./store.svelte";
  import { chromeKeys, internalOf, fav, iceNews, download, hostOf, hash, tabTitle, setLatency, baseLatency, fmtTime, SEP, PAGES, type MItem, type SSection, type MAction, type Dl } from "./kit";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";

  const NAMES: Record<string, [string, string]> = { settings: ["Настройки", "Settings"], history: ["Журнал", "History"], downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"], rewards: ["Brave Rewards", "Brave Rewards"] };
  const KNOWN = Object.keys(NAMES);
  const L = (ru: string, en: string) => sim.t(ru, en);

  type Shield = { up: boolean; ads: "standard" | "aggressive" | "allow"; https: boolean; scripts: boolean; images: boolean; fp: boolean };
  // svelte-ignore state_referenced_locally
  const p = new Persist(sim, "prefs", {
    theme: "system" as "system" | "light" | "dark", home: false, bmBar: "ntp" as "always" | "never" | "ntp", sidebar: true, leoBtn: true,
    ntpBg: true, ntpStats: true, ntpClock: true, ntpSites: true, ntpNews: true, ntpSearch: true,
    def: { up: true, ads: "standard", https: true, scripts: false, images: false, fp: true } as Shield,
  });
  // svelte-ignore state_referenced_locally
  const sites = new Persist<Record<string, Shield>>(sim, "shields", {});
  // svelte-ignore state_referenced_locally
  const stats = new Persist(sim, "stats", { blocked: 0, kb: 0 });
  // svelte-ignore state_referenced_locally
  const rw = new Persist(sim, "rewards", { on: false, ads: true, bat: 0, seen: 0, tips: [] as { host: string; bat: number; at: number }[] });
  // svelte-ignore state_referenced_locally
  const dls = new Persist<Dl[]>(sim, "downloads", []);
  // svelte-ignore state_referenced_locally
  const side = new Persist<string[]>(sim, "sidebar", []);
  // svelte-ignore state_referenced_locally
  const priv = new Incognito(sim);
  const win = new WinState();
  // svelte-ignore state_referenced_locally
  tidyTabs(sim);

  const dark = $derived(priv.on || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  let fly = $state<string | null>(null);
  let panel = $state<"leo" | "bookmarks" | "history" | "downloads" | null>(null);
  let findOpen = $state(false);
  let reader = $state<{ id: number; url: string } | null>(null);
  let advanced = $state(false);
  let custom = $state(false);
  let msheet = $state<string | null>(null);
  let pageCount = $state(0);
  let adToast = $state<{ t: string; d: string; url: string } | null>(null);
  let cookieOk = $state<string[]>([]);
  let torReady = $state(true);
  let omni = $state<ReturnType<typeof DxOmni>>();
  let mobile = $state<ReturnType<typeof DxMobile>>();
  let q = $state("");

  const internal = $derived(internalOf(sim.url, KNOWN));
  const isNtp = $derived(sim.url === "newtab");
  const web = $derived(!!sim.page && sim.page.kind !== "newtab" && sim.page.kind !== "error" && !internal && !sim.url.startsWith("view-source:"));
  const host = $derived(hostOf(sim.url));
  const sh = $derived<Shield>(sites.v[host] ?? p.v.def);
  const adsShown = $derived(web && !sim.tab?.busy && (!sh.up || sh.ads === "allow"));
  const perPage = $derived(web ? (sh.up && sh.ads !== "allow" ? 3 + (hash(sim.url) % 7) + (sh.ads === "aggressive" ? 4 : 0) : 0) : 0);
  const readerOn = $derived(!!reader && reader.id === sim.tab?.id && reader.url === sim.url);
  const fv = $derived(fav(sim.url, sim.lang));
  const bmBar = $derived(!compact && (p.v.bmBar === "always" || (p.v.bmBar === "ntp" && isNtp)));

  function setSite(patch: Partial<Shield>) { sites.v = { ...sites.v, [host]: { ...sh, ...patch } }; }

  // Shields that block scripts or images change what the page can do, for real.
  $effect(() => {
    const wantJs = sh.up && sh.scripts ? 0 : 1, wantImg = sh.up && sh.images ? 0 : 1;
    const c = sim.caps;
    if (c.js === wantJs && c.img === wantImg) return;
    sim.capsOverride = { ...sim.capsOverride, js: wantJs, img: wantImg };
    if (!sim.tab?.busy && sim.page) sim.reload();
  });
  // Count what Shields blocked on each page load; Rewards ads show up now and then.
  let lastPage: unknown = null;
  $effect(() => {
    const pg = sim.page;
    if (!pg || pg === lastPage || sim.tab?.busy) return;
    lastPage = pg;
    if (!web) return;
    pageCount++;
    if (perPage) stats.v = { blocked: stats.v.blocked + perPage, kb: stats.v.kb + perPage * 37 };
    if (rw.v.on && rw.v.ads && !priv.on && pageCount % 3 === 2) {
      const ADS: [string, string, string, string, string][] = [
        ["Льдина Экспресс", "Ice Express", "Лёд с доставкой за 5 минут. Только на льдине.", "Ice delivered in 5 minutes. Floe only.", "home.ice/"],
        ["Ледоруб", "Icepick", "Ищите без слежки: поиск по всей сети .ice.", "Search without tracking: the whole .ice network.", "search.ice/"],
        ["Ледовые ведомости", "The Ice Gazette", "Свежий номер: хроника браузеров.", "Fresh issue: the browser chronicle.", "news.ice/"],
      ];
      const a = ADS[(rw.v.seen) % ADS.length];
      adToast = { t: L(a[0], a[1]), d: L(a[2], a[3]), url: a[4] };
      rw.patch({ seen: rw.v.seen + 1, bat: Math.round((rw.v.bat + 0.01) * 1000) / 1000 });
      sim.later(() => (adToast = null), 9000);
    }
  });
  // Tor is slow: three hops for every request.
  $effect(() => {
    if (priv.tor) {
      setLatency(sim, baseLatency(sim) * 6 + 400);
      torReady = false;
      const id = sim.later(() => (torReady = true), 1800);
      return () => clearTimeout(id);
    }
    setLatency(sim, null);
  });
  $effect(() => () => setLatency(sim, null));

  function closeAll() {
    const was = !!fly || findOpen || !!msheet || custom || !!mobile?.closeAll();
    fly = null; msheet = null; custom = false;
    if (findOpen) { findOpen = false; sim.find = null; }
    return was;
  }
  function openFind() { closeAll(); findOpen = true; }
  function save() { const d = download(sim); if (d) { dls.v = [...dls.v, d]; if (compact) msheet = "downloads"; else panel = "downloads"; } }
  function openInternal(n: string) { fly = null; msheet = null; if (isNtp || internal) sim.go("about:" + n); else sim.newTab("about:" + n); }
  function togglePanel(k: typeof panel) { if (compact) { msheet = k; return; } panel = panel === k ? null : k; }
  function circuit() {
    const hops = [["Германия", "Germany"], ["Нидерланды", "Netherlands"], ["Швеция", "Sweden"], ["Финляндия", "Finland"], ["Швейцария", "Switzerland"], ["Исландия", "Iceland"], ["Канада", "Canada"]];
    const s = hash(sim.url + pageCount);
    const pick = [hops[s % 7], hops[(s >> 3) % 7], hops[(s >> 6) % 7]].map((h) => L(h[0], h[1]));
    sim.alert([L("Этот браузер", "This browser"), ...pick, hostOf(sim.url) || L("новая вкладка", "new tab")].join("\n  ↓\n"), { title: L("Цепочка Tor для этого сайта", "Tor circuit for this site"), icon: "info" });
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = chromeKeys(sim, {
    find: openFind,
    focusUrl: () => (compact ? mobile?.focusUrl() : omni?.focus()),
    history: () => openInternal("history"),
    downloads: () => openInternal("downloads"),
    bookmarks: () => togglePanel("bookmarks"),
    priv: (tor) => priv.enter(tor),
    save,
    escape: closeAll,
    extra: (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "b") { p.patch({ sidebar: !p.v.sidebar }); return true; }
      return false;
    },
  });

  const bind = (k: string) => ({ get: () => fly === k, set: (v: boolean) => { fly = v ? k : fly === k ? null : fly; } });
  const bMenu = bind("menu"), bShield = bind("shields"), bRw = bind("rewards"), bSite = bind("site"), bTor = bind("tor");

  const menu = $derived<MItem[]>([
    { icon: "browser", label: L("Новая вкладка", "New tab"), key: "Ctrl+T", act: () => sim.newTab() },
    { icon: "app-window", label: L("Новое окно", "New window"), key: "Ctrl+N", act: () => (priv.on ? priv.exit() : sim.newTab()) },
    { icon: "detective", label: L("Новое приватное окно", "New private window"), key: "Ctrl+Shift+N", act: () => priv.enter(false) },
    { icon: "globe-hemisphere-west", label: L("Новое приватное окно с Tor", "New private window with Tor"), key: "Alt+Shift+N", act: () => priv.enter(true) },
    SEP,
    { zoom: true, label: L("Масштаб", "Zoom") },
    SEP,
    { icon: "coins", label: "Brave Rewards", act: () => openInternal("rewards") },
    { icon: "sparkle", label: "Leo AI", act: () => togglePanel("leo") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), key: "Ctrl+J", act: () => openInternal("downloads") },
    { icon: "clock-counter-clockwise", label: L("Журнал", "History"), key: "Ctrl+H", act: () => openInternal("history") },
    { icon: "bookmark-simple", label: L("Закладки", "Bookmarks"), items: [
      { icon: "star", label: sim.isBookmarked() ? L("Удалить закладку", "Remove bookmark") : L("Добавить закладку", "Bookmark this tab"), key: "Ctrl+D", act: () => sim.toggleBookmark(), disabled: !web },
      { icon: "bookmarks-simple", label: L("Диспетчер закладок", "Bookmark manager"), key: "Ctrl+Shift+O", act: () => openInternal("bookmarks") },
      SEP,
      ...sim.bookmarks.map((bm) => ({ icon: "globe", label: bm.title, act: () => sim.go(bm.url) })),
    ] },
    SEP,
    { icon: "printer", label: L("Печать...", "Print..."), key: "Ctrl+P", act: () => printPage(sim), disabled: !web },
    { icon: "magnifying-glass", label: L("Найти...", "Find..."), key: "Ctrl+F", act: openFind },
    { icon: "wrench", label: L("Дополнительные инструменты", "More tools"), items: [
      { icon: "book-open-text", label: "Speedreader", act: () => (reader = readerOn ? null : { id: sim.tab.id, url: sim.url }), disabled: !web && !readerOn, checked: readerOn },
      { icon: "floppy-disk", label: L("Сохранить страницу как...", "Save page as..."), key: "Ctrl+S", act: save, disabled: !web },
      { icon: "code", label: L("Исходный код", "View source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url), disabled: !web },
    ] },
    SEP,
    { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") },
    { icon: "question", label: L("Справка", "Help"), items: [
      { icon: "info", label: L("О браузере Brave", "About Brave"), act: () => openInternal("settings/about") },
      { icon: "book-open", label: L("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/brave") },
      { icon: "iceberg", label: L("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
    { icon: "sign-out", label: priv.on ? L("Закрыть приватное окно", "Close private window") : L("Выход", "Exit"), act: () => (priv.on ? priv.exit() : sim.exit()) },
  ]);

  const shieldRows = (d: Shield, set: (x: Partial<Shield>) => void): SSection["rows"] => [
    { kind: "choice", style: "select", label: L("Блокировка трекеров и рекламы", "Trackers & ads blocking"), get: () => d.ads, set: (v) => set({ ads: v as Shield["ads"] }), options: [{ v: "aggressive", label: L("Агрессивная", "Aggressive") }, { v: "standard", label: L("Стандартная", "Standard") }, { v: "allow", label: L("Отключена", "Disabled") }] },
    { kind: "toggle", label: L("Переходить на HTTPS", "Upgrade connections to HTTPS"), get: () => d.https, set: (v) => set({ https: v }) },
    { kind: "toggle", label: L("Блокировать скрипты", "Block scripts"), desc: L("Страницы перестанут выполнять JavaScript: часы на test.ice остановятся.", "Pages stop running JavaScript: the clock on test.ice stops."), get: () => d.scripts, set: (v) => set({ scripts: v }) },
    { kind: "toggle", label: L("Блокировать изображения", "Block images"), get: () => d.images, set: (v) => set({ images: v }) },
    { kind: "toggle", label: L("Защита от фингерпринтинга", "Block fingerprinting"), get: () => d.fp, set: (v) => set({ fp: v }) },
  ];
  const sections = $derived<SSection[]>([
    { id: "appearance", label: L("Внешний вид", "Appearance"), icon: "paint-brush", rows: [
      { kind: "choice", style: "cards", label: L("Тема", "Brave colors"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as typeof p.v.theme }), options: [{ v: "system", label: L("Как в системе", "Same as device"), preview: "linear-gradient(135deg,#f3f4f8 50%,#17181c 50%)" }, { v: "light", label: L("Светлая", "Light"), preview: "#f3f4f8" }, { v: "dark", label: L("Тёмная", "Dark"), preview: "#17181c" }] },
      { kind: "toggle", label: L("Кнопка «Домой»", "Show home button"), get: () => p.v.home, set: (v) => p.patch({ home: v }) },
      { kind: "choice", style: "select", label: L("Панель закладок", "Show bookmarks bar"), get: () => p.v.bmBar, set: (v) => p.patch({ bmBar: v as typeof p.v.bmBar }), options: [{ v: "always", label: L("Всегда", "Always") }, { v: "never", label: L("Никогда", "Never") }, { v: "ntp", label: L("Только на новой вкладке", "Only on the new tab page") }] },
      { kind: "toggle", label: L("Боковая панель", "Show sidebar"), desc: "Ctrl+B", get: () => p.v.sidebar, set: (v) => p.patch({ sidebar: v }) },
      { kind: "toggle", label: L("Кнопка Leo на панели инструментов", "Show Leo button in the toolbar"), get: () => p.v.leoBtn, set: (v) => p.patch({ leoBtn: v }) },
    ] },
    { id: "shields", label: "Shields", icon: "shield-check", intro: L("Значения по умолчанию для всех сайтов. Для отдельного сайта их меняют в панели Shields.", "Defaults for every site. Change them for one site from the Shields panel."), rows: [
      ...shieldRows(p.v.def, (x) => p.patch({ def: { ...p.v.def, ...x } })),
      { kind: "button", label: L("Сайты с особыми настройками", "Sites with custom settings"), desc: Object.keys(sites.v).join(", ") || L("Нет", "None"), button: L("Сбросить", "Reset"), act: () => (sites.v = {}) },
    ] },
    { id: "newtab", label: L("Новая вкладка", "New Tab Page"), icon: "browser", rows: [
      { kind: "toggle", label: L("Фоновые изображения", "Show background images"), get: () => p.v.ntpBg, set: (v) => p.patch({ ntpBg: v }) },
      { kind: "toggle", label: L("Статистика Brave", "Show Brave Stats"), get: () => p.v.ntpStats, set: (v) => p.patch({ ntpStats: v }) },
      { kind: "toggle", label: L("Часы", "Show clock"), get: () => p.v.ntpClock, set: (v) => p.patch({ ntpClock: v }) },
      { kind: "toggle", label: L("Часто посещаемые сайты", "Show top sites"), get: () => p.v.ntpSites, set: (v) => p.patch({ ntpSites: v }) },
      { kind: "toggle", label: L("Поле поиска", "Show search widget"), get: () => p.v.ntpSearch, set: (v) => p.patch({ ntpSearch: v }) },
      { kind: "toggle", label: "Brave News", get: () => p.v.ntpNews, set: (v) => p.patch({ ntpNews: v }) },
    ] },
    { id: "privacy", label: L("Конфиденциальность", "Privacy and security"), icon: "lock-simple", rows: [
      { kind: "button", label: L("Очистить данные браузера", "Clear browsing data"), desc: L(`В журнале ${sim.visits.length} записей`, `${sim.visits.length} items in history`), button: L("Очистить", "Clear"), act: () => sim.confirm(L("Удалить журнал браузера?", "Delete browsing history?"), () => (sim.visits = [])) },
      { kind: "button", label: L("Сбросить статистику Shields", "Reset Shields stats"), desc: L(`Заблокировано: ${stats.v.blocked}`, `Blocked so far: ${stats.v.blocked}`), button: L("Сбросить", "Reset"), act: () => (stats.v = { blocked: 0, kb: 0 }) },
      { kind: "button", label: L("Приватное окно с Tor", "Private window with Tor"), button: L("Открыть", "Open"), act: () => priv.enter(true) },
    ] },
    { id: "about", label: L("О браузере Brave", "About Brave"), icon: "info", rows: [
      { kind: "info", label: "Brave", desc: `${L("Движок", "Engine")}: ${field(b, "eng", sim.lang)}. ${L("Создатель", "Made by")}: ${field(b, "by", sim.lang)}.` },
      { kind: "button", label: L("Статья в энциклопедии", "Encyclopedia article"), button: L("Открыть", "Open"), act: () => sim.go("wiki.ice/brave") },
      { kind: "button", label: L("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: L("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  let section = $state("appearance");
  $effect(() => { const n = internal; if (n?.startsWith("settings/")) section = n.slice(9); });

  // New tab page
  const top = $derived.by(() => {
    const n = new Map<string, number>();
    for (const v of sim.visits) n.set(v.url, (n.get(v.url) ?? 0) + 1);
    const seen = [...n.entries()].sort((a, c) => c[1] - a[1]).map(([u]) => u);
    return [...new Set([...seen, ...PAGES.map((x) => x[0])])].slice(0, 6);
  });
  const seed = $derived(hash(String(sim.tab?.id ?? 0)));
  const hue = $derived(seed % 360);
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 15000); return () => clearInterval(id); });
  const news = $derived(iceNews(sim, 18));
  const nameOfPage = (u: string) => { const pg = PAGES.find((x) => x[0] === u); return pg ? L(pg[1], pg[2]) : (sim.visits.find((v) => v.url === u)?.title ?? display(u, true)); };

  const mobileBar = $derived<MAction[]>([
    { icon: "house", label: L("Главная", "Home"), act: () => sim.home() },
    { icon: "bookmark-simple", label: L("Закладки", "Bookmarks"), act: () => (msheet = "bookmarks") },
    { icon: "plus", label: L("Новая вкладка", "New tab"), act: () => sim.newTab(), big: true },
    { icon: "tabs", label: L("Вкладки", "Tabs"), kind: "tabs" },
    { icon: "dots-three-vertical", label: L("Меню", "Menu"), kind: "menu" },
  ]);
  const mobileMenu = $derived<MAction[]>([
    { icon: "browser", label: L("Новая вкладка", "New tab"), act: () => sim.newTab() },
    { icon: "detective", label: priv.on ? L("Обычное окно", "Normal tabs") : L("Приватная вкладка", "Private tab"), act: () => (priv.on ? priv.exit() : priv.enter(false)), on: priv.on },
    { icon: "sparkle", label: "Leo", act: () => (msheet = "leo") },
    { icon: "shield-check", label: "Shields", act: () => (msheet = "shields") },
    { icon: "coins", label: "Rewards", act: () => openInternal("rewards") },
    { icon: "clock-counter-clockwise", label: L("Журнал", "History"), act: () => (msheet = "history") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), act: () => (msheet = "downloads") },
    { icon: "magnifying-glass", label: L("Найти", "Find in page"), act: openFind, disabled: !web },
    { icon: "book-open-text", label: "Speedreader", act: () => (reader = readerOn ? null : { id: sim.tab.id, url: sim.url }), disabled: !web && !readerOn, on: readerOn },
    { icon: "star", label: sim.isBookmarked() ? L("В закладках", "Bookmarked") : L("В закладки", "Bookmark"), act: () => sim.toggleBookmark(), disabled: !web, on: sim.isBookmarked() },
    { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") },
    { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const markHtml = $derived(mark(b, "br-mk"));
</script>

<div class="brave dx" class:dark class:priv={priv.on} class:tor={priv.tor} class:compact>
  {#if compact}
    <DxMobile bind:this={mobile} {sim} scheme="brave" internals={NAMES} placeholder={L("Поиск или адрес", "Search or type URL")} page={pageArea} bar={mobileBar} menu={mobileMenu}
      sheet={sheetBody} sheetOpen={!!msheet} onsheetclose={() => (msheet = null)}>
      {#snippet urlLead()}<span class="m-lead">{#if priv.tor}<Icon name="globe-hemisphere-west" />{:else if fv}<span class="fl" style:background={fv.color}>{fv.letter}</span>{:else}<Icon name="magnifying-glass" />{/if}</span>{/snippet}
      {#snippet urlTrail()}<button type="button" class="m-sh" class:down={web && !sh.up} aria-label="Brave Shields" onclick={() => (msheet = "shields")}><Icon name={web && !sh.up ? "shield-slash" : "shield-check"} />{#if perPage}<i>{perPage}</i>{/if}</button>{/snippet}
    </DxMobile>
    {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} class="m-find" />{/if}
  {:else}
    <div class="win">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <header class="tb" ondblclick={(e) => { if (!(e.target as HTMLElement).closest("button, .tab")) win.toggleMax(); }}>
        {#if priv.on}<span class="ppill"><Icon name={priv.tor ? "globe-hemisphere-west" : "detective"} />{priv.tor ? L("Приватное с Tor", "Private with Tor") : L("Приватное", "Private")}</span>{/if}
        <DxTabs {sim} names={NAMES} class="br-tabs" />
        <DxCaption {sim} {win} onclose={() => (priv.on ? priv.exit() : sim.exit())} />
      </header>
      <div class="tool">
        <button class="tb-b" class:act={p.v.sidebar} aria-pressed={p.v.sidebar} aria-label={L("Боковая панель (Ctrl+B)", "Sidebar (Ctrl+B)")} title={L("Боковая панель", "Sidebar")} onclick={() => p.patch({ sidebar: !p.v.sidebar })}><Icon name="sidebar-simple" /></button>
        <button class="tb-b" aria-label={L("Назад", "Back")} disabled={!sim.canBack} onclick={() => sim.back()}><Icon name="arrow-left" /></button>
        <button class="tb-b" aria-label={L("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => sim.fwd()}><Icon name="arrow-right" /></button>
        {#if sim.tab?.busy}<button class="tb-b" aria-label={L("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" /></button>
        {:else}<button class="tb-b" aria-label={L("Обновить", "Reload")} onclick={() => sim.reload()}><Icon name="arrow-clockwise" /></button>{/if}
        {#if p.v.home}<button class="tb-b" aria-label={L("Домой", "Home")} onclick={() => sim.home()}><Icon name="house" /></button>{/if}
        <button class="tb-b" class:on={sim.isBookmarked()} aria-label={sim.isBookmarked() ? L("Удалить закладку", "Remove bookmark") : L("Добавить закладку (Ctrl+D)", "Bookmark this tab (Ctrl+D)")} disabled={!web} onclick={() => sim.toggleBookmark()}><Icon name="bookmark-simple" /></button>
        <DxOmni bind:this={omni} {sim} scheme="brave" internals={NAMES} placeholder={priv.tor ? L("Поиск в приватном окне с Tor", "Search privately with Tor") : L("Ищите в Brave Search или введите адрес", "Search Brave or type a URL")} class="br-om">
          {#snippet lead()}
            <DxPop bind:open={bSite.get, bSite.set} align="left" label={L("Сведения о сайте", "Site information")}>
              {#snippet trigger()}<button type="button" class="om-b" aria-label={L("Сведения о сайте", "View site information")} onclick={() => (fly = fly === "site" ? null : "site")}>{#if internal || isNtp}{@html markHtml}{:else}<Icon name="lock-simple" />{/if}</button>{/snippet}
              <div class="site">
                {#if internal || isNtp}<b>{L("Это защищённая страница Brave", "You're viewing a secure Brave page")}</b>
                {:else}<b>{host}</b><p class="ok"><Icon name="lock-simple" />{L("Подключение защищено", "Connection is secure")}</p>
                  <p class="mut">{L(`Shields: ${sh.up ? "включены" : "выключены"}, заблокировано на странице: ${perPage}`, `Shields are ${sh.up ? "up" : "down"}, blocked on this page: ${perPage}`)}</p>{/if}
              </div>
            </DxPop>
          {/snippet}
          {#snippet trail()}
            {#if priv.tor}
              <DxPop bind:open={bTor.get, bTor.set} align="right" label="Tor">
                {#snippet trigger()}<button type="button" class="om-b tor-b" aria-label={L("Сеть Tor", "Tor network")} onclick={() => (fly = fly === "tor" ? null : "tor")}><Icon name="globe-hemisphere-west" /></button>{/snippet}
                <div class="site"><b>{torReady ? L("Подключено к Tor", "Connected to Tor") : L("Подключение к Tor...", "Connecting to Tor...")}</b>
                  <p class="mut">{L("Запросы идут через три узла, поэтому страницы грузятся медленнее.", "Requests go through three relays, so pages load more slowly.")}</p>
                  <button class="btn" onclick={() => { fly = null; circuit(); }}>{L("Цепочка для этого сайта", "Circuit for this site")}</button>
                  <button class="btn" onclick={() => { fly = null; sim.reload(); }}>{L("Новая цепочка Tor для сайта", "New Tor circuit for this site")}</button>
                </div>
              </DxPop>
            {/if}
            {#if web || readerOn}
              <button type="button" class="om-b" class:act={readerOn} aria-pressed={readerOn} title="Speedreader" aria-label="Speedreader" onclick={() => (reader = readerOn ? null : { id: sim.tab.id, url: sim.url })}><Icon name="book-open-text" /></button>
            {/if}
          {/snippet}
        </DxOmni>
        <DxPop bind:open={bShield.get, bShield.set} align="right" label="Brave Shields">
          {#snippet trigger()}
            <button class="shb" class:down={web && !sh.up} aria-label="Brave Shields" title="Brave Shields" onclick={() => { fly = fly === "shields" ? null : "shields"; advanced = false; }}>
              <Icon name={web && !sh.up ? "shield-slash" : "shield-check"} />{#if perPage}<i>{perPage}</i>{/if}
            </button>
          {/snippet}
          {@render shields()}
        </DxPop>
        <DxPop bind:open={bRw.get, bRw.set} align="right" label="Brave Rewards">
          {#snippet trigger()}<button class="rwb" aria-label="Brave Rewards" title="Brave Rewards" onclick={() => (fly = fly === "rewards" ? null : "rewards")}>{@render bat()}</button>{/snippet}
          {@render rewards()}
        </DxPop>
        <span class="sep"></span>
        {#if p.v.leoBtn}<button class="tb-b leo-b" class:act={panel === "leo"} aria-pressed={panel === "leo"} aria-label="Leo AI" title="Leo AI" onclick={() => togglePanel("leo")}><Icon name="sparkle" /></button>{/if}
        {#if dls.v.length}<button class="tb-b" class:act={panel === "downloads"} aria-label={L("Загрузки", "Downloads")} onclick={() => togglePanel("downloads")}><Icon name="download-simple" /></button>{/if}
        <DxPop bind:open={bMenu.get, bMenu.set} label={L("Меню", "Menu")}>
          {#snippet trigger()}<button class="tb-b" class:act={fly === "menu"} aria-label={L("Настройка и управление Brave", "Customize and control Brave")} onclick={() => (fly = fly === "menu" ? null : "menu")}><Icon name="list" /></button>{/snippet}
          <DxMenu items={menu} {sim} onclose={() => (fly = null)} />
        </DxPop>
      </div>
      {#if bmBar}
        <nav class="bmbar" aria-label={L("Панель закладок", "Bookmarks bar")}>
          {#each sim.bookmarks as bm (bm.url)}
            {@const f = fav(bm.url, sim.lang)}
            <button onclick={() => sim.go(bm.url)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{/if}<span>{bm.title}</span></button>
          {/each}
        </nav>
      {/if}
      <div class="main">
        <div class="content">
          {@render pageArea()}
          {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} />{/if}
          {#if sim.tab?.busy}<div class="prog" style:transform="scaleX({sim.tab.progress})"></div>{/if}
          {#if sim.status}<div class="st">{sim.status}</div>{/if}
          {#if adToast}
            <div class="adt" role="status">
              <span class="ad-l">{L("Реклама Brave", "Brave Ad")}</span>
              <button class="adt-b" onclick={() => { sim.go(adToast!.url); adToast = null; }}><b>{adToast.t}</b><span>{adToast.d}</span></button>
              <button class="adt-x" aria-label={L("Закрыть", "Close")} onclick={() => (adToast = null)}><Icon name="x" /></button>
            </div>
          {/if}
        </div>
        {#if panel}
          <aside class="panel">
            {@render panelBody(panel, () => (panel = null))}
          </aside>
        {/if}
        {#if p.v.sidebar}
          <nav class="sbar" aria-label={L("Боковая панель", "Sidebar")}>
            <button class:on={panel === "leo"} aria-label="Leo AI" title="Leo AI" onclick={() => togglePanel("leo")}><span class="leo-g"><Icon name="sparkle" /></span></button>
            <button class:on={panel === "bookmarks"} aria-label={L("Закладки", "Bookmarks")} title={L("Закладки", "Bookmarks")} onclick={() => togglePanel("bookmarks")}><Icon name="bookmark-simple" /></button>
            <button class:on={panel === "history"} aria-label={L("Журнал", "History")} title={L("Журнал", "History")} onclick={() => togglePanel("history")}><Icon name="clock-counter-clockwise" /></button>
            <button class:on={panel === "downloads"} aria-label={L("Загрузки", "Downloads")} title={L("Загрузки", "Downloads")} onclick={() => togglePanel("downloads")}><Icon name="download-simple" /></button>
            <span class="sb-sep"></span>
            {#each side.v as u (u)}
              {@const f = fav(u, sim.lang)}
              <div class="sb-site">
                <button aria-label={nameOfPage(u)} title={nameOfPage(u)} onclick={() => sim.go(u)}><span class="fl big" style:background={f?.color ?? "#777"}>{f?.letter ?? "?"}</span></button>
                <button class="sb-x" aria-label={L("Убрать с боковой панели", "Remove from sidebar")} onclick={() => (side.v = side.v.filter((x) => x !== u))}><Icon name="x" /></button>
              </div>
            {/each}
            <button aria-label={L("Добавить эту страницу на боковую панель", "Add this page to the sidebar")} title={L("Добавить эту страницу", "Add this page")} disabled={!web || side.v.includes(sim.url)} onclick={() => (side.v = [...side.v, sim.url])}><Icon name="plus" /></button>
            <span class="sp"></span>
            <button aria-label={L("Настройки", "Settings")} title={L("Настройки", "Settings")} onclick={() => openInternal("settings/appearance")}><Icon name="gear-six" /></button>
          </nav>
        {/if}
      </div>
    </div>
  {/if}
  <Dialog {sim} variant="modern" />
</div>

{#snippet bat()}
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><defs><linearGradient id="brbat" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9e1f63" /><stop offset=".55" stop-color="#ff4724" /><stop offset="1" stop-color="#ff9b2d" /></linearGradient></defs><path d="M12 3 L22 20 H2 Z" fill="url(#brbat)" /><path d="M12 9 L16.5 17 H7.5 Z" fill="#fff" opacity=".9" /></svg>
{/snippet}

{#snippet leoGlyph()}<span class="leo-gl"><Icon name="sparkle" /></span>{/snippet}

{#snippet panelBody(k: string, close: () => void)}
  {#if k === "leo"}
    <DxAssistant {sim} name="Leo AI" internal={internal ? `brave://${internal}` : null} glyph={leoGlyph} onclose={close} placeholder={L("Спросите Leo", "Ask Leo")}
      greeting={L("Привет, я Leo. Я читаю открытую страницу и отвечаю по её тексту, ничего не отправляя наружу.", "Hi, I'm Leo. I read the page you have open and answer from its text, without sending it anywhere.")} />
  {:else if k === "shields"}
    <div class="sheet-pad">{@render shields()}</div>
  {:else if k === "bookmarks"}
    <DxLists {sim} mode="bookmarks" onopen={compact ? close : undefined} />
  {:else if k === "history"}
    <DxLists {sim} mode="history" onopen={compact ? close : undefined} />
  {:else if k === "downloads"}
    <DxLists {sim} mode="downloads" dls={dls.v} ondls={(v) => (dls.v = v)} />
  {/if}
{/snippet}

{#snippet sheetBody()}{#if msheet}{@render panelBody(msheet, () => (msheet = null))}{/if}{/snippet}

{#snippet shields()}
  <div class="shp">
    <div class="shp-h">
      <span class="shp-mk">{@html markHtml}</span>
      <div><b>{web ? host : L("Новая вкладка", "New tab")}</b><small>{web ? (sh.up ? L("Shields включены", "Shields are UP") : L("Shields выключены", "Shields are DOWN")) : L("Shields работают на сайтах", "Shields work on websites")}</small></div>
      <button class="big-sw" class:on={sh.up} role="switch" aria-checked={sh.up} aria-label="Shields" disabled={!web} onclick={() => setSite({ up: !sh.up })}><i></i></button>
    </div>
    <div class="shp-n">
      <b>{perPage}</b>
      <span>{sh.up ? L("трекеров и рекламы заблокировано на этой странице", "trackers & ads blocked on this page") : L("Shields выключены: сайт показывает рекламу и следит за вами", "Shields are down: this site shows ads and tracks you")}</span>
    </div>
    {#if web}
      <button class="shp-adv" aria-expanded={advanced} onclick={() => (advanced = !advanced)}><span>{L("Расширенные настройки", "Advanced controls")}</span><Icon name={advanced ? "caret-up" : "caret-down"} /></button>
      {#if advanced}
        <div class="shp-rows">
          {#each shieldRows(sh, setSite) as r, i (i)}
            {#if r.kind === "toggle"}
              {@const on = r.get()}
              <button class="shp-r" role="switch" aria-checked={on} disabled={!sh.up} onclick={() => r.set(!on)}><span>{r.label}</span><i class="sw" class:on></i></button>
            {:else if r.kind === "choice"}
              <label class="shp-r"><span>{r.label}</span><select value={r.get()} disabled={!sh.up} onchange={(e) => r.set((e.target as HTMLSelectElement).value)}>{#each r.options as o (o.v)}<option value={o.v}>{o.label}</option>{/each}</select></label>
            {/if}
          {/each}
        </div>
      {/if}
    {/if}
    <button class="shp-g" onclick={() => openInternal("settings/shields")}><Icon name="gear-six" />{L("Глобальные настройки Shields", "Global Shields settings")}</button>
  </div>
{/snippet}

{#snippet rewards()}
  <div class="rwp">
    <div class="rw-h">{@render bat()}<b>Brave Rewards</b></div>
    {#if !rw.v.on}
      <p>{L("Смотрите приватную рекламу Brave и получайте токены. Реклама показывается уведомлениями и не следит за вами.", "Get paid in tokens for viewing private Brave Ads. They appear as notifications and don't track you.")}</p>
      <button class="pri" onclick={() => rw.patch({ on: true })}>{L("Начать пользоваться Rewards", "Start using Rewards")}</button>
    {:else}
      <div class="rw-bal"><small>{L("Баланс", "Balance")}</small><b>{rw.v.bat.toFixed(3)} <span>BAT</span></b><small>{L(`Показано объявлений: ${rw.v.seen}`, `Ads seen: ${rw.v.seen}`)}</small></div>
      <button class="shp-r" role="switch" aria-checked={rw.v.ads} onclick={() => rw.patch({ ads: !rw.v.ads })}><span>{L("Уведомления с рекламой Brave", "Brave Ads notifications")}</span><i class="sw" class:on={rw.v.ads}></i></button>
      {#if web}
        <div class="rw-site"><span class="fl" style:background={fv?.color ?? "#777"}>{fv?.letter ?? "?"}</span><div><b>{host}</b><small><Icon name="check-circle" />{L("Подтверждённый автор", "Verified creator")}</small></div>
          <button class="pri sm" disabled={rw.v.bat < 0.005} onclick={() => { const v = Math.min(rw.v.bat, 0.01); rw.patch({ bat: Math.round((rw.v.bat - v) * 1000) / 1000, tips: [...rw.v.tips, { host, bat: v, at: Date.now() }] }); sim.alert(L(`Спасибо! ${host} получил ${v.toFixed(3)} BAT.`, `Thank you! ${host} got ${v.toFixed(3)} BAT.`), { title: "Brave Rewards" }); }}>{L("Поддержать", "Contribute")}</button></div>
      {/if}
      <button class="lnk" onclick={() => openInternal("rewards")}>{L("Подробнее о Rewards", "Rewards details")}</button>
    {/if}
  </div>
{/snippet}

{#snippet pageArea()}
  {#if readerOn}
    <DxReader {sim} name="Speedreader" onexit={() => (reader = null)} />
  {:else if internal?.startsWith("settings")}
    <DxSettings {sim} title={L("Настройки", "Settings")} {sections} bind:section class="br-set" />
  {:else if internal === "rewards"}
    <div class="ipage"><div class="rwpage">
      <h1>{@render bat()} Brave Rewards</h1>
      <div class="rw-cards">
        <div class="rw-card"><small>{L("Баланс", "Balance")}</small><b>{rw.v.bat.toFixed(3)} BAT</b><span>{rw.v.on ? L("Rewards включены", "Rewards are on") : L("Rewards выключены", "Rewards are off")}</span>
          <button class="pri" onclick={() => rw.patch({ on: !rw.v.on })}>{rw.v.on ? L("Выключить Rewards", "Turn off Rewards") : L("Включить Rewards", "Turn on Rewards")}</button></div>
        <div class="rw-card"><small>{L("Реклама Brave", "Brave Ads")}</small><b>{rw.v.seen}</b><span>{L("объявлений показано", "ads seen")}</span>
          <button class="shp-r" role="switch" aria-checked={rw.v.ads} onclick={() => rw.patch({ ads: !rw.v.ads })}><span>{L("Уведомления", "Notification ads")}</span><i class="sw" class:on={rw.v.ads}></i></button></div>
      </div>
      <h2>{L("Поддержка авторов", "Contributions")}</h2>
      {#if !rw.v.tips.length}<p class="mut">{L("Пока никого. Откройте сайт и нажмите «Поддержать» в панели Rewards.", "None yet. Open a site and press Contribute in the Rewards panel.")}</p>{/if}
      <ul class="tips">{#each [...rw.v.tips].reverse() as t (t.at)}<li><b>{t.host}</b><span>{t.bat.toFixed(3)} BAT</span><small>{fmtTime(t.at, sim.lang)}</small></li>{/each}</ul>
    </div></div>
  {:else if internal === "history" || internal === "downloads" || internal === "bookmarks"}
    <div class="ipage"><DxLists {sim} page mode={internal} dls={dls.v} ondls={(v) => (dls.v = v)} /></div>
  {:else if isNtp && priv.on}
    <div class="pnt">
      <div class="pnt-c">
        <span class="pnt-i"><Icon name={priv.tor ? "globe-hemisphere-west" : "detective"} /></span>
        <h1>{priv.tor ? L("Приватное окно с Tor", "Private window with Tor") : L("Это приватное окно", "This is a private window")}</h1>
        {#if priv.tor}
          <p class="pnt-st" class:ok={torReady}>{torReady ? L("Подключено к сети Tor", "Connected to the Tor network") : L("Подключение к Tor...", "Connecting to Tor...")}</p>
          <p>{L("Tor скрывает ваш IP-адрес от сайтов: каждый запрос идёт через три узла сети. Поэтому страницы открываются медленнее.", "Tor hides your IP address from the sites you visit: every request goes through three relays. That's why pages open more slowly.")}</p>
        {:else}
          <p>{L("Brave не сохраняет журнал и файлы cookie этого окна. Закладки и загрузки останутся.", "Brave doesn't save this window's history or cookies. Bookmarks and downloads stay.")}</p>
        {/if}
        <form class="pnt-s" onsubmit={(e) => { e.preventDefault(); if (q.trim()) { sim.go(q); q = ""; } }}><Icon name="magnifying-glass" /><input bind:value={q} placeholder={L("Поиск в Brave Search", "Search Brave privately")} aria-label={L("Поиск", "Search")} /></form>
        <div class="pnt-b">
          {#if !priv.tor}<button onclick={() => priv.enter(true)}><Icon name="globe-hemisphere-west" />{L("Открыть приватное окно с Tor", "Open a private window with Tor")}</button>{/if}
          <button onclick={() => priv.exit()}><Icon name="x" />{L("Закрыть приватное окно", "Close private window")}</button>
        </div>
      </div>
    </div>
  {:else if isNtp}
    {@render ntp()}
  {:else}
    <div class="pagew">
      <Viewport {sim} ua="modern" />
      {#if adsShown}
        <div class="ad ad-b" aria-label={L("Реклама", "Advertisement")}>
          <span class="ad-l">{L("Реклама", "Ad")}</span>
          <span class="ad-img" style:background={`hsl(${hash(sim.url) % 360} 70% 55%)`}><Icon name="shopping-bag" /></span>
          <span class="ad-t"><b>{[L("Льдина Экспресс: лёд за 5 минут", "Ice Express: ice in 5 minutes"), L("Банк Моржа: 0% на новое иглу", "Walrus Bank: 0% on a new igloo"), L("Тёплые варежки со скидкой 70%", "Warm mittens, 70% off")][hash(sim.url) % 3]}</b><small>{L("Трекер: ads.floe-metrics.ice", "Tracker: ads.floe-metrics.ice")}</small></span>
        </div>
        {#if !cookieOk.includes(host)}
          <div class="ad cookie" role="dialog" aria-label={L("Файлы cookie", "Cookies")}>
            <b>{L("Мы ценим вашу приватность", "We value your privacy")}</b>
            <p>{L("Этот сайт и 214 партнёров используют cookie, чтобы показывать рекламу.", "This site and 214 partners use cookies to show you ads.")}</p>
            <div><button onclick={() => (cookieOk = [...cookieOk, host])}>{L("Принять все", "Accept all")}</button><button class="pri" onclick={() => { cookieOk = [...cookieOk, host]; setSite({ up: true }); }}>{L("Поднять Shields", "Raise Shields")}</button></div>
          </div>
        {/if}
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet ntp()}
  <div class="ntp" style:--h={hue}>
    {#if p.v.ntpBg}
      <svg class="ntp-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="br-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={`hsl(${hue} 55% 22%)`} /><stop offset=".55" stop-color={`hsl(${(hue + 40) % 360} 65% 55%)`} /><stop offset="1" stop-color={`hsl(${(hue + 70) % 360} 80% 75%)`} /></linearGradient>
          <linearGradient id="br-m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={`hsl(${(hue + 200) % 360} 30% 32%)`} /><stop offset="1" stop-color={`hsl(${(hue + 210) % 360} 35% 14%)`} /></linearGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#br-sky)" />
        <circle cx={seed % 2 ? 1120 + (seed % 260) : 180 + (seed % 240)} cy={170 + (seed % 140)} r="64" fill={`hsl(${(hue + 60) % 360} 90% 88%)`} opacity=".85" />
        <path d={`M0 ${640 + (seed % 60)} L${180 + (seed % 90)} ${470 + (seed % 70)} L380 600 L${560 + (seed % 80)} ${420 + ((seed >> 3) % 90)} L800 610 L${1010 + ((seed >> 5) % 90)} ${450 + ((seed >> 4) % 80)} L1260 590 L${1420 + ((seed >> 2) % 60)} ${500 + (seed % 50)} L1600 620 L1600 1000 L0 1000Z`} fill={`hsl(${(hue + 220) % 360} 25% 45%)`} opacity=".7" />
        <path d={`M0 760 L240 ${600 + ((seed >> 6) % 60)} L470 720 L700 ${580 + ((seed >> 7) % 70)} L930 740 L1180 ${610 + ((seed >> 8) % 60)} L1400 720 L1600 650 L1600 1000 L0 1000Z`} fill="url(#br-m1)" />
        <path d="M0 880 Q400 820 800 880 T1600 870 L1600 1000 L0 1000Z" fill={`hsl(${(hue + 210) % 360} 40% 9%)`} />
      </svg>
    {/if}
    <div class="ntp-sc">
    <div class="ntp-top">
      {#if p.v.ntpStats}
        <div class="stats">
          <div><b class="o">{stats.v.blocked}</b><span>{L("трекеров и рекламы заблокировано", "Trackers & ads blocked")}</span></div>
          <div><b>{stats.v.kb > 1024 ? (stats.v.kb / 1024).toFixed(1) : stats.v.kb}<small>{stats.v.kb > 1024 ? L(" МБ", " MB") : L(" КБ", " KB")}</small></b><span>{L("трафика сэкономлено", "Bandwidth saved")}</span></div>
          <div><b>{Math.round(stats.v.blocked * 0.05)}<small>{L(" с", " s")}</small></b><span>{L("времени сэкономлено", "Time saved")}</span></div>
        </div>
      {/if}
      <span class="sp"></span>
      {#if p.v.ntpClock}<div class="clock">{now.toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-US", { hour: "numeric", minute: "2-digit" })}</div>{/if}
    </div>
    {#if p.v.ntpSearch}
      <form class="nsrch" onsubmit={(e) => { e.preventDefault(); const t = q.trim(); if (t) { q = ""; sim.go(normalize(t) ?? t); } }}>
        <Icon name="magnifying-glass" />
        <input bind:value={q} placeholder={L("Ищите в интернете приватно", "Search the web privately")} aria-label={L("Поиск", "Search")} />
      </form>
    {/if}
    {#if p.v.ntpSites}
      <div class="sites">
        {#each top as u (u)}
          {@const f = fav(u, sim.lang)}
          <button onclick={() => sim.go(u)}><span class="si" style:background={f?.color ?? "#666"}>{f?.letter ?? "?"}</span><span>{nameOfPage(u)}</span></button>
        {/each}
      </div>
    {/if}
    <div class="ntp-foot">
      {#if p.v.ntpNews}<span class="hint"><Icon name="caret-down" />Brave News</span>{/if}
      <span class="sp"></span>
      <button class="cust" onclick={() => (custom = true)}><Icon name="gear-six" />{L("Настроить", "Customize")}</button>
    </div>
    {#if p.v.ntpNews}
      <section class="bnews">
        <h2>Brave News</h2>
        <div class="bn-grid">
          {#each news as n, i (n.href + n.title)}
            <button class="bn" class:lead={i === 0} onclick={() => sim.go(n.href)}>
              <span class="bn-img" style:background={n.b ? n.b.mk[0] : `hsl(${hash(n.title) % 360} 50% 40%)`}>{#if n.b}<b style:color={n.b.mk[1]}>{n.b.mk[2]}</b>{:else}<Icon name="newspaper" size="30px" />{/if}</span>
              <span class="bn-t">{n.title}</span>
              <span class="bn-s">{n.kind === "event" ? L("Ледовые ведомости", "The Ice Gazette") : L("Энциклопедия", "Encyclopedia")} · {n.y}</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    </div>
    {#if custom}
      <div class="cust-m" role="dialog" aria-label={L("Настройка новой вкладки", "Customize Dashboard")}>
        <header><b>{L("Настроить панель", "Customize Dashboard")}</b><button aria-label={L("Закрыть", "Close")} onclick={() => (custom = false)}><Icon name="x" /></button></header>
        {#each [["ntpBg", L("Фоновые изображения", "Background images")], ["ntpStats", L("Статистика Brave", "Brave Stats")], ["ntpClock", L("Часы", "Clock")], ["ntpSearch", L("Поиск", "Search widget")], ["ntpSites", L("Частые сайты", "Top sites")], ["ntpNews", "Brave News"]] as [k, lab] (k)}
          {@const on = p.v[k as "ntpBg"]}
          <button class="shp-r" role="switch" aria-checked={on} onclick={() => p.patch({ [k]: !on } as Partial<typeof p.v>)}><span>{lab}</span><i class="sw" class:on></i></button>
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

<style>
  .brave { position: relative; width: 100%; height: 100%; color: var(--k-ink);
    --k-ink: #1f2025; --k-mut: #696d7d; --k-line: rgba(0, 0, 0, .1); --k-hi: rgba(0, 0, 0, .06); --k-sel: rgba(76, 84, 210, .1); --k-acc: #4c54d2; --k-acc-ink: #fff;
    --k-bg: #ffffff; --k-field: #f1f2f6; --k-pop: #ffffff; --k-pop-line: rgba(0, 0, 0, .08); --k-r: 8px; --k-r-lg: 12px; --k-shadow: 0 16px 40px -12px rgba(0, 0, 0, .3);
    --frame: #e4e6ed; --tool: #ffffff; --orange: #fb542b; --dlg-accent: #4c54d2; font-family: var(--dx-win); }
  .brave.dark { --k-ink: #eceef2; --k-mut: #9a9daa; --k-line: rgba(255, 255, 255, .1); --k-hi: rgba(255, 255, 255, .08); --k-sel: rgba(140, 144, 255, .16); --k-acc: #8c90ff; --k-acc-ink: #101030;
    --k-bg: #1e1f24; --k-field: #15161a; --k-pop: #26272d; --k-pop-line: rgba(255, 255, 255, .08); --frame: #121316; --tool: #1e1f24; --dlg-accent: #8c90ff; }
  .brave.priv { --frame: #1d1238; --tool: #2a1a52; --k-field: #160d2c; --k-pop: #2d1d57; --k-bg: #241645; --k-acc: #b29dff; --k-sel: rgba(178, 157, 255, .2); }
  .brave.tor { --frame: #2a0f57; --tool: #3c1878; --k-field: #220c47; --k-pop: #3a1873; --k-bg: #2e1260; --k-acc: #d0a8ff; }
  .brave.dark :global(.dlg) { --dlg-bg: #26272d; --dlg-ink: #eceef2; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--frame); overflow: hidden; transition: inset .18s, transform .25s, opacity .25s; }
  .tb { display: flex; align-items: stretch; height: 40px; padding-left: 8px; user-select: none; }
  .ppill { align-self: center; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; margin-right: 6px; border-radius: 999px; background: rgba(255, 255, 255, .12); color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; }
  .brave :global(.br-tabs) { --tab-h: 32px; --tab-w: 230px; --tab-gap: 4px; align-self: center; padding-top: 2px; }
  .brave :global(.br-tabs .tab) { border-radius: 8px; }
  .brave :global(.br-tabs .tab:hover:not(.on)) { background: var(--k-hi); }
  .brave :global(.br-tabs .tab.on) { background: var(--tool); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 1px var(--k-line); }
  .brave :global(.br-tabs .tnew) { margin: 0 0 0 2px; }
  .priv :global(.br-tabs), .priv .tool, .priv .tb { color: #fff; }
  .tool { display: flex; align-items: center; gap: 2px; height: 44px; padding: 0 6px; background: var(--tool); border-bottom: 1px solid var(--k-line); }
  .tb-b { width: 34px; height: 32px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: transparent; font-size: 18px; cursor: default; }
  .tb-b:hover:not(:disabled), .tb-b.act { background: var(--k-hi); }
  .tb-b:disabled { opacity: .35; }
  .tb-b.on { color: var(--k-acc); }
  .leo-b { color: #a04de6; }
  .brave :global(.br-om) { --om-h: 34px; --om-r: 8px; --om-bg: var(--k-field); --om-r-open: 8px 8px 0 0; margin: 0 4px; }
  .om-b { width: 28px; height: 26px; display: grid; place-items: center; flex: none; border: 0; border-radius: 6px; background: transparent; font-size: 16px; cursor: default; }
  .om-b:hover, .om-b.act { background: var(--k-hi); }
  .om-b.act { color: var(--k-acc); }
  .om-b :global(.br-mk) { --s: 16px; font-size: 8px; }
  .tor-b { color: #c08bff; }
  .shb { position: relative; width: 36px; height: 32px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: transparent; color: var(--orange); font-size: 20px; cursor: default; }
  .shb:hover { background: var(--k-hi); }
  .shb.down { color: var(--k-mut); }
  .shb i, .m-sh i { position: absolute; right: 0; bottom: 2px; min-width: 15px; height: 14px; padding: 0 3px; border-radius: 7px; background: var(--orange); color: #fff; font: 700 9px/14px var(--dx-win); font-style: normal; }
  .rwb { width: 32px; height: 32px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: transparent; cursor: default; }
  .rwb:hover { background: var(--k-hi); }
  .sep { width: 1px; height: 20px; margin: 0 4px; background: var(--k-line); }
  .bmbar { display: flex; gap: 2px; height: 30px; padding: 0 8px; align-items: center; background: var(--tool); border-bottom: 1px solid var(--k-line); }
  .bmbar button { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; font-size: 12px; cursor: default; }
  .bmbar button:hover { background: var(--k-hi); }
  .fl { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .fl.big { width: 22px; height: 22px; border-radius: 6px; font-size: 12px; }
  .main { flex: 1; min-height: 0; display: flex; background: var(--tool); }
  .content { position: relative; flex: 1; min-width: 0; overflow: hidden; container-type: inline-size; }
  .prog { position: absolute; left: 0; right: 0; top: 0; height: 2px; background: var(--k-acc); transform-origin: left; z-index: 5; transition: transform .2s; }
  .st { position: absolute; left: 0; bottom: 0; z-index: 5; max-width: 60%; padding: 3px 8px; background: var(--k-pop); border: 1px solid var(--k-line); border-radius: 0 6px 0 0; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .panel { width: 360px; flex: none; border-left: 1px solid var(--k-line); background: var(--k-bg); animation: dx-slide-l .18s ease-out; --as-grad: linear-gradient(135deg, #ff6a3d, #c03ad6 55%, #5b3cff); --as-acc: #7b3cf0; --as-me: #7b3cf0; }
  .sbar { width: 48px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 0; border-left: 1px solid var(--k-line); background: var(--tool); }
  .sbar button { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent; font-size: 18px; cursor: default; position: relative; }
  .sbar button:hover:not(:disabled), .sbar button.on { background: var(--k-hi); }
  .sbar button.on::before { content: ""; position: absolute; right: -6px; top: 8px; bottom: 8px; width: 3px; border-radius: 2px; background: var(--k-acc); }
  .sbar button:disabled { opacity: .35; }
  .sb-sep { width: 24px; height: 1px; background: var(--k-line); margin: 4px 0; }
  .sbar .sp { flex: 1; }
  .sb-site { position: relative; }
  .sb-x { position: absolute !important; top: -4px; right: -4px; width: 18px !important; height: 18px !important; border-radius: 50% !important; background: var(--k-pop) !important; box-shadow: 0 0 0 1px var(--k-line); font-size: 10px !important; display: none !important; }
  .sb-site:hover .sb-x { display: grid !important; }
  .leo-g, .leo-gl { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 8px; color: #fff; font-size: 15px; background: linear-gradient(135deg, #ff6a3d, #c03ad6 55%, #5b3cff); }
  .leo-gl { width: 100%; height: 100%; border-radius: inherit; font-size: inherit; }

  /* panels */
  .site { width: 300px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
  .site p { margin: 0; }
  .ok { display: flex; align-items: center; gap: 6px; color: #2c8a3a; }
  .dark .ok { color: #6fd38a; }
  .mut { color: var(--k-mut); font-size: 13px; }
  .btn { height: 32px; border: 1px solid var(--k-line); border-radius: 8px; background: var(--k-field); cursor: pointer; font-size: 13px; }
  .shp { width: 340px; padding: 4px 0 8px; }
  .shp-h { display: flex; align-items: center; gap: 12px; padding: 14px 16px; }
  .shp-h div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .shp-h b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .shp-h small { color: var(--k-mut); }
  .shp-mk :global(.br-mk) { --s: 36px; }
  .big-sw { width: 52px; height: 30px; border-radius: 999px; border: 0; background: var(--k-hi); position: relative; cursor: pointer; flex: none; }
  .big-sw i { position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform .15s; }
  .big-sw.on { background: var(--orange); }
  .big-sw.on i { transform: translateX(22px); }
  .big-sw:disabled { opacity: .4; }
  .shp-n { display: flex; align-items: center; gap: 14px; margin: 0 16px; padding: 14px; border-radius: 12px; background: var(--k-field); }
  .shp-n b { font-size: 36px; font-weight: 700; color: var(--orange); min-width: 44px; text-align: center; }
  .shp-n span { font-size: 13px; line-height: 1.35; color: var(--k-mut); }
  .shp-adv { width: calc(100% - 16px); margin: 8px 8px 0; display: flex; justify-content: space-between; align-items: center; padding: 10px 8px; border: 0; background: transparent; border-radius: 8px; cursor: pointer; font-weight: 600; }
  .shp-adv:hover { background: var(--k-hi); }
  .shp-rows { padding: 0 8px; }
  .shp-r { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 8px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; font-size: 13px; text-align: left; }
  .shp-r:hover:not(:disabled) { background: var(--k-hi); }
  .shp-r:disabled { opacity: .45; }
  .shp-r select { height: 28px; border-radius: 6px; border: 1px solid var(--k-line); background: var(--k-field); color: var(--k-ink); font: inherit; }
  .sw { flex: none; width: 36px; height: 20px; border-radius: 999px; background: var(--k-hi); border: 1px solid var(--k-line); position: relative; }
  .sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .3); transition: transform .15s; }
  .sw.on { background: var(--k-acc); border-color: var(--k-acc); }
  .sw.on::after { transform: translateX(16px); }
  .shp-g { display: flex; align-items: center; gap: 8px; margin: 8px 16px 4px; padding: 6px 0; border: 0; background: transparent; color: var(--k-acc); cursor: pointer; font-size: 13px; }
  .rwp { width: 320px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .rwp p { margin: 0; color: var(--k-mut); line-height: 1.45; font-size: 13px; }
  .rw-h { display: flex; align-items: center; gap: 8px; font-size: 15px; }
  .rw-bal { display: flex; flex-direction: column; gap: 2px; padding: 14px; border-radius: 12px; background: linear-gradient(135deg, #3a1f7a, #7a2bb5 55%, #e0432f); color: #fff; }
  .rw-bal b { font-size: 28px; }
  .rw-bal b span { font-size: 14px; opacity: .8; }
  .rw-bal small { opacity: .85; }
  .rw-site { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 10px; border: 1px solid var(--k-line); }
  .rw-site div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .rw-site small { display: flex; align-items: center; gap: 4px; color: #2c8a3a; }
  .pri { height: 34px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--k-acc); color: var(--k-acc-ink); cursor: pointer; font-weight: 600; }
  .pri.sm { height: 30px; padding: 0 12px; font-size: 12px; }
  .pri:disabled { opacity: .4; cursor: default; }
  .lnk { align-self: flex-start; border: 0; background: transparent; color: var(--k-acc); cursor: pointer; padding: 0; }
  .sheet-pad .shp { width: auto; }

  /* pages */
  .pagew { position: relative; height: 100%; }
  .ad { position: absolute; z-index: 4; font-family: Arial, sans-serif; }
  .ad-b { left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 12px; padding: 10px 16px; background: #fffbe6; color: #222; border-top: 2px solid #f0c000; box-shadow: 0 -6px 20px rgba(0, 0, 0, .15); }
  .ad-l { font: 700 10px/1 Arial, sans-serif; padding: 3px 5px; border-radius: 3px; background: #f0c000; color: #000; text-transform: uppercase; }
  .ad-img { width: 44px; height: 44px; border-radius: 6px; display: grid; place-items: center; color: #fff; font-size: 24px; flex: none; }
  .ad-t { display: flex; flex-direction: column; }
  .ad-t small { color: #777; }
  .cookie { right: 16px; top: 16px; width: min(340px, calc(100% - 32px)); padding: 16px; background: #fff; color: #222; border-radius: 10px; box-shadow: 0 16px 40px rgba(0, 0, 0, .3); }
  .cookie p { margin: 6px 0 12px; font-size: 13px; color: #555; }
  .cookie div { display: flex; gap: 8px; }
  .cookie button { flex: 1; height: 34px; border-radius: 6px; border: 1px solid #ccc; background: #f5f5f5; cursor: pointer; }
  .cookie .pri { background: #fb542b; color: #fff; border: 0; border-radius: 6px; }
  .adt { position: absolute; right: 14px; bottom: 14px; z-index: 6; width: 330px; display: flex; align-items: flex-start; gap: 8px; padding: 12px; border-radius: 12px; background: var(--k-pop); box-shadow: var(--k-shadow); border: 1px solid var(--k-line); animation: dx-up .25s ease-out; }
  .adt-b { flex: 1; display: flex; flex-direction: column; gap: 2px; border: 0; background: transparent; text-align: left; cursor: pointer; }
  .adt-b span { color: var(--k-mut); font-size: 13px; }
  .adt-x { border: 0; background: transparent; cursor: pointer; }
  .ipage { height: 100%; overflow: auto; background: var(--k-field); }
  .brave :global(.br-set) { --st-bg: var(--k-field); --st-card: var(--k-pop); --st-nav-on: var(--k-sel); --st-nav-on-ink: var(--k-acc); --st-bar: transparent; }
  .rwpage { max-width: 760px; margin: 0 auto; padding: 28px 20px; }
  .rwpage h1 { display: flex; align-items: center; gap: 10px; font-size: 24px; }
  .rw-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
  .rw-card { display: flex; flex-direction: column; gap: 6px; padding: 18px; border-radius: 14px; background: var(--k-pop); border: 1px solid var(--k-line); }
  .rw-card b { font-size: 28px; }
  .rw-card span { color: var(--k-mut); margin-bottom: 8px; }
  .tips { list-style: none; padding: 0; }
  .tips li { display: flex; gap: 12px; padding: 10px 14px; border-radius: 10px; background: var(--k-pop); margin-bottom: 6px; }
  .tips span { margin-left: auto; }
  .tips small { color: var(--k-mut); }
  .pnt { height: 100%; overflow: auto; display: grid; place-items: center; background: radial-gradient(80% 70% at 50% 0%, #5b2fb5, #1b0d3d 70%); color: #fff; }
  .tor .pnt { background: radial-gradient(80% 70% at 50% 0%, #8a3ad8, #24073f 70%); }
  .pnt-c { max-width: 620px; padding: 32px 24px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; }
  .pnt-i { width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; font-size: 38px; background: rgba(255, 255, 255, .12); box-shadow: 0 0 60px -10px #b48cff; }
  .pnt h1 { margin: 0; font-size: 28px; }
  .pnt p { margin: 0; color: #d9cdf5; line-height: 1.5; }
  .pnt-st { padding: 4px 12px; border-radius: 999px; background: rgba(255, 255, 255, .1); }
  .pnt-st.ok { color: #9df0b5 !important; }
  .pnt-s { display: flex; align-items: center; gap: 10px; width: 100%; height: 48px; padding: 0 18px; border-radius: 12px; background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 255, 255, .2); }
  .pnt-s input { flex: 1; border: 0; outline: 0; background: transparent; color: #fff; font: inherit; font-size: 15px; }
  .pnt-s input::placeholder { color: #cbbdf0; }
  .pnt-b { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  .pnt-b button { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border: 1px solid rgba(255, 255, 255, .3); border-radius: 999px; background: transparent; color: #fff; cursor: pointer; }

  /* new tab */
  .ntp { container-type: inline-size; position: relative; height: 100%; overflow: hidden; color: #fff; background: hsl(var(--h) 30% 14%); font-family: var(--dx-inter); }
  .ntp-bg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
  .ntp-sc { position: absolute; inset: 0; overflow: auto; }
  .ntp-top { display: flex; align-items: flex-start; padding: 24px 28px; }
  .stats { display: flex; gap: 28px; padding: 14px 20px; border-radius: 16px; background: rgba(0, 0, 0, .25); backdrop-filter: blur(16px); }
  .stats div { display: flex; flex-direction: column; gap: 2px; }
  .stats b { font-size: 34px; font-weight: 600; line-height: 1; }
  .stats b small { font-size: 16px; font-weight: 500; }
  .stats .o { color: #ff8a5c; }
  .stats span { font-size: 12px; opacity: .85; }
  .sp { flex: 1; }
  .clock { font-size: 52px; font-weight: 300; letter-spacing: -.02em; text-shadow: 0 2px 16px rgba(0, 0, 0, .35); }
  .nsrch { display: flex; align-items: center; gap: 10px; width: min(560px, calc(100% - 40px)); height: 50px; margin: 6vh auto 26px; padding: 0 18px; border-radius: 14px; background: rgba(255, 255, 255, .94); color: #3b3e4f; box-shadow: 0 12px 40px -12px rgba(0, 0, 0, .5); font-size: 18px; }
  .nsrch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #1f2025; font: inherit; font-size: 15px; }
  .sites { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: 760px; margin: 0 auto; padding: 0 20px; }
  .sites button { width: 92px; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 4px; border: 0; border-radius: 14px; background: transparent; color: #fff; font-size: 12px; cursor: pointer; text-shadow: 0 1px 6px rgba(0, 0, 0, .5); }
  .sites button:hover { background: rgba(255, 255, 255, .12); }
  .sites button > span:last-child { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .si { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; font: 700 22px/1 var(--font-d, system-ui); box-shadow: 0 6px 18px -6px rgba(0, 0, 0, .6); }
  .ntp-foot { display: flex; align-items: center; padding: 14vh 28px 18px; }
  .hint { display: flex; align-items: center; gap: 6px; font-size: 13px; opacity: .9; }
  .cust { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; border: 0; background: rgba(0, 0, 0, .35); backdrop-filter: blur(10px); color: #fff; cursor: pointer; }
  .bnews { padding: 20px 28px 40px; background: linear-gradient(transparent, rgba(0, 0, 0, .55) 80px); }
  .bnews h2 { margin: 0 0 14px; font-size: 20px; }
  .bn-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; max-width: 1100px; }
  .bn { display: flex; flex-direction: column; gap: 6px; padding: 0 0 12px; border: 0; border-radius: 14px; overflow: hidden; background: rgba(20, 20, 28, .82); backdrop-filter: blur(12px); color: #fff; text-align: left; cursor: pointer; }
  .bn.lead { grid-column: span 2; }
  .bn-img { height: 120px; display: grid; place-items: center; }
  .bn.lead .bn-img { height: 180px; }
  .bn-img b { font: 800 44px/1 var(--font-d, system-ui); }
  .bn-t { padding: 4px 14px 0; font-weight: 600; line-height: 1.35; }
  .bn-s { padding: 0 14px; font-size: 12px; opacity: .7; }
  .cust-m { position: absolute; right: 24px; bottom: 24px; z-index: 5; width: 320px; max-width: calc(100% - 32px); padding: 8px 8px 12px; border-radius: 16px; background: var(--k-pop); color: var(--k-ink); box-shadow: var(--k-shadow); animation: dx-pop .15s; font-family: var(--dx-win); }
  .cust-m header { display: flex; justify-content: space-between; align-items: center; padding: 8px 8px 6px; }
  .cust-m header button { border: 0; background: transparent; cursor: pointer; }
  @container (max-width: 620px) { .bn.lead { grid-column: auto; } .stats { gap: 16px; padding: 10px 14px; box-sizing: border-box; max-width: 100%; } .stats div { flex: 1 1 0; min-width: 0; } .stats span { overflow-wrap: anywhere; } .stats b { font-size: 24px; } .clock { font-size: 34px; } .ntp-top { padding: 14px; flex-wrap: wrap; gap: 10px; } .bnews { padding: 16px 14px 30px; } }

  /* phone */
  .m-lead { width: 28px; display: grid; place-items: center; color: var(--k-mut); font-size: 18px; }
  .m-sh { position: relative; width: 40px; height: 40px; display: grid; place-items: center; border: 0; background: transparent; color: var(--orange); font-size: 22px; }
  .m-sh.down { color: var(--k-mut); }
  .compact :global(.mo) { --mo-bg: var(--tool); }
  .compact :global(.mo-om) { --om-r: 12px; --om-bg: var(--k-field); }
  .compact :global(.m-find) { top: 64px; }
  .compact .ntp-foot { padding-top: 6vh; }
</style>
