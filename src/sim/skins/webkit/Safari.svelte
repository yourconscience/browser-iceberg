<!--
  Safari 26 on macOS Tahoe (and iOS 26 Safari on phones): Liquid Glass toolbar with the Smart
  Search field and its page menu, Separate or Compact tab layout, sidebar with Tab Groups,
  Bookmarks and Reading List, customisable Start Page with a Privacy Report, Reader, Highlights,
  Hide Distracting Items, share menu, tab overview and Settings.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import Icon from "$lib/Icon.svelte";
  import { printPage, savePage, copySelection, type Menu } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkLights from "./WkLights.svelte";
  import WkDockTile from "./WkDockTile.svelte";
  import WkThumb from "./WkThumb.svelte";
  import WkReader from "./WkReader.svelte";
  import SafariStart, { type StartCfg, type ReadItem } from "./SafariStart.svelte";
  import SafariSettings, { type SafariCfg, SAFARI_DEFAULTS } from "./SafariSettings.svelte";
  import { MacWin, shortcuts, below, tileOf, hostOf, readerOf, factsOf, summaryOf, privacyStats, suggest, copyText, makeTab, TILES } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  // ---------- persistent state ----------
  // svelte-ignore state_referenced_locally
  let cfg = $state<SafariCfg>({ ...SAFARI_DEFAULTS, ...sim.getState<Partial<SafariCfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let start = $state<StartCfg>(sim.getState<StartCfg>("start", { fav: true, freq: true, privacy: true, reading: true, closed: true, bg: "none" }));
  // svelte-ignore state_referenced_locally
  let reading = $state<ReadItem[]>(sim.getState<ReadItem[]>("reading", []));
  // svelte-ignore state_referenced_locally
  let freq = $state<Record<string, { n: number; title: string }>>(sim.getState("freq", {}));
  // svelte-ignore state_referenced_locally
  let groups = $state<{ name: string; urls: string[] }[]>(sim.getState("groups", [{ name: T("Поездка на льдину", "Floe trip"), urls: ["news.ice/", "wiki.ice/safari", "penguin.ice/"] }]));
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  $effect(() => sim.setState("start", $state.snapshot(start)));
  $effect(() => sim.setState("reading", $state.snapshot(reading)));
  $effect(() => sim.setState("freq", $state.snapshot(freq)));
  $effect(() => sim.setState("groups", $state.snapshot(groups)));

  const urlFor = (k: "start" | "home" | "empty") => (k === "start" ? "newtab" : k === "home" ? cfg.home : "about:blank");
  // svelte-ignore state_referenced_locally
  sim.start = urlFor(cfg.newWin);
  // svelte-ignore state_referenced_locally
  sim.homeUrl = cfg.home;
  $effect(() => { sim.homeUrl = cfg.home; if (sim.tabs.length) sim.start = urlFor(cfg.newTab); });

  // ---------- window and panels ----------
  const win = new MacWin();
  let root = $state<HTMLDivElement>();
  let pageEl = $state<HTMLDivElement>();
  let urlInput = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let open = $state<string | null>(null);
  let menuStyle = $state("");
  let sidebar = $state(false);
  let sideView = $state<"groups" | "bookmarks" | "reading">("groups");
  let overview = $state(false);
  let reader = $state(false);
  let finding = $state(false);
  let settings = $state<string | null>(null);
  let report = $state<"sites" | "trackers" | null>(null);
  let priv = $state(false);
  let privVisits: typeof sim.visits = [];
  let group = $state(-1);
  let winTabs = $state<string[]>([]);
  let editing = $state(false);
  let addr = $state("");
  let sel = $state(0);
  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let hiding = $state(false);
  let hiddenN = $state(0);
  let more = $state(false);
  let dragFrom = -1;

  const isStart = $derived(sim.page?.kind === "newtab");
  const art = $derived(sim.page && !isStart ? readerOf(sim.page.html) : null);
  const facts = $derived(sim.page && !isStart ? factsOf(sim.page.html) : []);
  const highlight = $derived(facts.length > 0);
  const showTabs = $derived(cfg.layout === "separate" && (sim.tabs.length > 1 || cfg.alwaysTabs));
  const sugs = $derived(editing && cfg.suggestions && addr && addr !== sim.displayUrl(true) ? suggest(sim, addr, 7, true) : []);
  const favs = $derived(sim.bookmarks.length ? sim.bookmarks : TILES.slice(0, 6).map(([url, ru, en]) => ({ url, title: T(ru, en) })));
  const stats = $derived(privacyStats(sim));
  const shown = $derived(cfg.fullUrl ? sim.displayUrl(false).replace(/\/$/, "") : hostOf(sim.url).replace(/^www\./, ""));
  const titleOf = (t: (typeof sim.tabs)[number]) => (t.page?.kind === "newtab" ? T("Начальная страница", "Start Page") : t.busy && !t.title ? T("Загрузка...", "Loading...") : t.title || hostOf(t.h[t.i] ?? "") || T("Начальная страница", "Start Page"));

  // Lazy tabs (groups) load when selected; zoom and Reader follow per-site settings.
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  $effect(() => {
    const p = sim.page, u = sim.url;
    untrack(() => {
      hiding = false; hiddenN = 0;
      if (!p || p.kind !== "page" || u.startsWith("about:") || u.startsWith("view-source:")) { reader = false; return; }
      const h = hostOf(u);
      freq[u] = { n: (freq[u]?.n ?? 0) + 1, title: p.title };
      reader = !!cfg.readerSites[h] && !!readerOf(p.html);
      const z = cfg.zoomSites[h];
      if (z && z !== sim.zoom) sim.setZoom(z);
    });
  });
  $effect(() => { if (!editing) addr = isStart ? "" : shown; });

  function flash(msg: string) { toast = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast = ""), 1800); }
  function pop(name: string, e: Event, align: "left" | "right" | "center" = "left") {
    if (open === name) { open = null; return; }
    menuStyle = below(e.currentTarget as Element, root ?? null, align);
    open = name;
  }
  function focusUrl() { if (compact) { editing = true; queueMicrotask(() => urlInput?.focus()); return; } urlInput?.focus(); urlInput?.select(); }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    const s = sugs[sel];
    const target = s && sel > 0 ? s.url : addr;
    if (s && s.kind === "tab" && sel > 0) { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (i >= 0) sim.switchTab(i); }
    else if (target.trim()) sim.go(target);
    editing = false; urlInput?.blur();
  }
  function urlKey(e: KeyboardEvent) {
    if (!sugs.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % sugs.length; }
    if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + sugs.length) % sugs.length; }
  }
  function openFind() { finding = true; queueMicrotask(() => { findInput?.focus(); findInput?.select(); }); }
  function addReading(url = sim.url, title = sim.tab?.title ?? url) {
    if (!url || url === "newtab") return;
    if (!reading.some((r) => r.url === url)) reading = [{ url, title, at: Date.now(), read: false }, ...reading];
    flash(T("Добавлено в список для чтения", "Added to Reading List"));
  }
  function bookmark() {
    if (!sim.url || isStart) return;
    const was = sim.isBookmarked();
    sim.toggleBookmark();
    flash(was ? T("Закладка удалена", "Bookmark removed") : T("Добавлено в Избранное", "Added to Favorites"));
  }
  function copyLink() { copyText(sim.displayUrl(false)); flash(T("Ссылка скопирована", "Link copied")); }
  function togglePrivate() {
    if (!priv) { privVisits = [...sim.visits]; priv = true; group = -1; flash(T("Частный доступ включён: история не сохраняется", "Private Browsing: history is not kept")); }
    else { sim.visits = privVisits; priv = false; flash(T("Частный доступ выключен", "Private Browsing off")); }
  }
  function switchGroup(g: number) {
    if (g === group) return;
    const urls = sim.tabs.map((t) => t.h[t.i]).filter(Boolean);
    if (group === -1) winTabs = urls; else groups[group].urls = urls;
    const next = g === -1 ? winTabs : groups[g].urls;
    group = g;
    sim.tabs = (next.length ? next : ["newtab"]).map((u) => makeTab(u));
    sim.ti = 0;
  }
  function newGroup(withTabs: boolean) {
    sim.prompt(T("Название группы вкладок", "Tab Group name"), T("Без названия", "Untitled"), (name) => {
      const urls = withTabs ? sim.tabs.map((t) => t.h[t.i]).filter((u) => u && u !== "newtab") : [];
      groups = [...groups, { name: name || T("Без названия", "Untitled"), urls }];
      if (withTabs) { group = groups.length - 1; winTabs = []; } else switchGroup(groups.length - 1);
      sidebar = true;
    }, { title: T("Новая группа вкладок", "New Tab Group") });
  }
  function deleteGroup(i: number) {
    sim.confirm(T(`Удалить группу «${groups[i].name}»?`, `Delete the tab group "${groups[i].name}"?`), () => {
      if (group === i) switchGroup(-1);
      else if (group > i) group--;
      groups = groups.filter((_, j) => j !== i);
    }, { title: "Safari" });
  }

  // Hide Distracting Items: pick blocks on the page, they dissolve away until the page reloads.
  $effect(() => {
    if (!hiding || !pageEl) return;
    const host = pageEl;
    let cur: HTMLElement | null = null;
    const pick = (t: EventTarget | null) => {
      const el = (t as Element)?.closest?.("p, li, h1, h2, h3, table, form, img, ul, ol, dl, marquee, center, hr, pre, .floe-h, .gz-now, .infobox, .mq-static") as HTMLElement | null;
      return el && host.querySelector(".pr")?.contains(el) ? el : null;
    };
    const over = (e: Event) => { cur?.classList.remove("sf-hl"); cur = pick(e.target); cur?.classList.add("sf-hl"); };
    const click = (e: Event) => {
      const el = pick(e.target);
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      el.classList.remove("sf-hl");
      const a = el.animate([{ opacity: 1, filter: "blur(0)", transform: "scale(1)" }, { opacity: 0, filter: "blur(8px)", transform: "scale(.94)" }], { duration: 420, easing: "ease-in" });
      a.onfinish = () => { el.style.display = "none"; };
      hiddenN++;
    };
    host.addEventListener("pointerover", over, true);
    host.addEventListener("click", click, true);
    return () => { cur?.classList.remove("sf-hl"); host.removeEventListener("pointerover", over, true); host.removeEventListener("click", click, true); };
  });

  // ---------- menus ----------
  const pageMenu = $derived<WkItem[]>([
    ...(highlight ? [
      { label: T("Главное", "Highlights"), header: true },
      ...facts.slice(0, 3).map(([k, v]) => ({ label: `${k}: ${v}`, icon: "sparkle", act: () => { reader = true; } })),
      { label: "", sep: true },
    ] : []),
    { label: T("Масштаб", "Zoom"), row: [
      { label: T("Уменьшить", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() },
      { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) },
      { label: T("Увеличить", "Zoom In"), icon: "plus", act: () => sim.zoomIn() },
    ] },
    { label: "", sep: true },
    { label: reader ? T("Скрыть Reader", "Hide Reader") : T("Показать Reader", "Show Reader"), icon: "article", key: "⇧⌘R", disabled: !art && !reader, act: () => (reader = !reader) },
    { label: sim.pageLang ? T("Показать оригинал", "View Original") : sim.lang === "ru" ? "Перевести на английский" : "Translate to Russian", icon: "translate", disabled: isStart, act: () => sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru") },
    { label: T("Скрыть отвлекающие объекты...", "Hide Distracting Items..."), icon: "eye-slash", disabled: isStart || reader, act: () => (hiding = true) },
    ...(hiddenN ? [{ label: T("Показать скрытые объекты", "Show Hidden Items"), icon: "eye", act: () => sim.reload() }] : []),
    { label: T("Найти...", "Find..."), icon: "magnifying-glass", key: "⌘F", disabled: isStart, act: openFind },
    { label: "", sep: true },
    { label: T("Настройки для веб-сайта...", "Website Settings..."), icon: "gear", act: () => (settings = "websites") },
    { label: sim.isBookmarked() ? T("Удалить закладку", "Remove Bookmark") : T("Добавить в Избранное", "Add to Favorites"), icon: "star", key: "⌘D", disabled: isStart, act: bookmark },
    { label: T("Добавить в список для чтения", "Add to Reading List"), icon: "book-open-text", key: "⇧⌘D", disabled: isStart, act: () => addReading() },
    { label: T("Напечатать...", "Print..."), icon: "printer", key: "⌘P", disabled: isStart, act: () => printPage(sim) },
    ...(cfg.dev ? [{ label: T("Показать исходный код", "Show Page Source"), icon: "code", key: "⌥⌘U", disabled: isStart, act: () => sim.newTab("view-source:" + sim.url) }] : []),
  ]);
  const shareMenu = $derived<WkItem[]>([
    { label: T("Скопировать ссылку", "Copy Link"), icon: "link", act: copyLink },
    { label: T("Добавить в список для чтения", "Add to Reading List"), icon: "book-open-text", act: () => addReading() },
    { label: sim.isBookmarked() ? T("Удалить из Избранного", "Remove from Favorites") : T("Добавить в Избранное", "Add to Favorites"), icon: "star", act: bookmark },
    { label: "", sep: true },
    { label: T("Сохранить как...", "Save As..."), icon: "download-simple", act: () => savePage(sim) },
  ]);
  const groupMenu = $derived<WkItem[]>([
    { label: T("Новая пустая группа вкладок", "New Empty Tab Group"), act: () => newGroup(false) },
    { label: T(`Новая группа с вкладками (${sim.tabs.length})`, `New Tab Group with ${sim.tabs.length} Tabs`), act: () => newGroup(true) },
    { label: "", sep: true },
    { label: T("Частный доступ", "Private"), icon: "eye-slash", checked: priv, act: togglePrivate },
    { label: T(`Вкладки (${group === -1 ? sim.tabs.length : winTabs.length || 1})`, `${group === -1 ? sim.tabs.length : winTabs.length || 1} Tabs`), checked: group === -1 && !priv, act: () => switchGroup(-1) },
    ...groups.map((g, i) => ({ label: g.name, checked: group === i, act: () => switchGroup(i) })),
  ]);
  const tabMenu = (i: number): WkItem[] => [
    { label: T("Новая вкладка", "New Tab"), act: () => sim.newTab() },
    { label: T("Дублировать", "Duplicate Tab"), act: () => sim.duplicateTab(i) },
    { label: sim.tabs[i]?.pinned ? T("Открепить вкладку", "Unpin Tab") : T("Закрепить вкладку", "Pin Tab"), act: () => { const t = sim.tabs[i]; t.pinned = !t.pinned; if (t.pinned) sim.moveTab(i, 0); } },
    { label: "", sep: true },
    { label: T("Закрыть вкладку", "Close Tab"), act: () => sim.closeTab(i) },
    { label: T("Закрыть другие вкладки", "Close Other Tabs"), disabled: sim.tabs.length < 2, act: () => { const keep = sim.tabs[i]; for (let j = sim.tabs.length - 1; j >= 0; j--) if (sim.tabs[j] !== keep) sim.closeTab(j); } },
  ];
  let tabMenuAt = $state(-1);

  // macOS menu bar menus, for a desktop that shows the frontmost app's menus.
  const appMenus = $derived<Menu[]>([
    { label: "Safari", items: [
      { label: T("О Safari", "About Safari"), act: () => sim.go("about:") },
      { label: T("Настройки...", "Settings..."), key: "⌘,", act: () => (settings = "general") },
      { label: T("Очистить историю...", "Clear History..."), act: () => sim.confirm(T("Очистить всю историю?", "Clear all history?"), () => (sim.visits = [])) },
      { label: "", sep: true },
      { label: T("Завершить Safari", "Quit Safari"), key: "⌘Q", act: () => sim.exit() },
    ] },
    { label: T("Файл", "File"), items: [
      { label: T("Новая вкладка", "New Tab"), key: "⌘T", act: () => sim.newTab() },
      { label: T("Новое частное окно", "New Private Window"), key: "⇧⌘N", act: () => { if (!priv) togglePrivate(); } },
      { label: T("Открыть адрес...", "Open Location..."), key: "⌘L", act: focusUrl },
      { label: T("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => sim.closeTab() },
      { label: "", sep: true },
      { label: T("Сохранить как...", "Save As..."), key: "⌘S", act: () => savePage(sim) },
      { label: T("Напечатать...", "Print..."), key: "⌘P", act: () => printPage(sim) },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Скопировать", "Copy"), key: "⌘C", act: copySelection },
      { label: T("Выбрать все", "Select All"), key: "⌘A", act: () => sim.selectAll() },
      { label: T("Найти...", "Find..."), key: "⌘F", act: openFind },
    ] },
    { label: T("Вид", "View"), items: [
      { label: cfg.favBar ? T("Скрыть панель Избранного", "Hide Favorites Bar") : T("Показать панель Избранного", "Show Favorites Bar"), key: "⇧⌘B", act: () => (cfg.favBar = !cfg.favBar) },
      { label: T("Всегда показывать панель вкладок", "Always Show Tab Bar"), checked: cfg.alwaysTabs, act: () => (cfg.alwaysTabs = !cfg.alwaysTabs) },
      { label: cfg.status ? T("Скрыть строку состояния", "Hide Status Bar") : T("Показать строку состояния", "Show Status Bar"), key: "⌘/", act: () => (cfg.status = !cfg.status) },
      { label: sidebar ? T("Скрыть боковое меню", "Hide Sidebar") : T("Показать боковое меню", "Show Sidebar"), key: "⇧⌘L", act: () => (sidebar = !sidebar) },
      { label: T("Показать все вкладки", "Show All Tabs"), key: "⇧⌘\\", act: () => (overview = true) },
      { label: "", sep: true },
      { label: T("Обновить страницу", "Reload Page"), key: "⌘R", act: () => sim.reload() },
      { label: T("Показать Reader", "Show Reader"), key: "⇧⌘R", disabled: !art, act: () => (reader = !reader) },
      { label: T("Фактический размер", "Actual Size"), key: "⌘0", act: () => sim.setZoom(1) },
      { label: T("Увеличить", "Zoom In"), key: "⌘+", act: () => sim.zoomIn() },
      { label: T("Уменьшить", "Zoom Out"), key: "⌘-", act: () => sim.zoomOut() },
    ] },
    { label: T("История", "History"), items: [
      { label: T("Назад", "Back"), key: "⌘[", disabled: !sim.canBack, act: () => sim.back() },
      { label: T("Вперёд", "Forward"), key: "⌘]", disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: T("Домой", "Home"), key: "⇧⌘H", act: () => sim.home() },
      { label: T("Открыть последнюю закрытую вкладку", "Reopen Last Closed Tab"), key: "⇧⌘T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
      ...(sim.visits.length ? [{ label: "", sep: true }, ...[...sim.visits].reverse().slice(0, 10).map((v) => ({ label: v.title, act: () => sim.go(v.url) }))] : []),
    ] },
    { label: T("Закладки", "Bookmarks"), items: [
      { label: T("Добавить в Избранное", "Add Bookmark..."), key: "⌘D", act: bookmark },
      { label: T("Добавить в список для чтения", "Add to Reading List"), key: "⇧⌘D", act: () => addReading() },
      { label: T("Показать закладки", "Show Bookmarks"), key: "⌃⌘1", act: () => { sidebar = true; sideView = "bookmarks"; } },
      { label: T("Показать список для чтения", "Show Reading List"), key: "⌃⌘2", act: () => { sidebar = true; sideView = "reading"; } },
      { label: "", sep: true },
      ...sim.bookmarks.map((x) => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: T("Справка", "Help"), items: [
      { label: T("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/safari") },
      { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);
  $effect(() => { (sim as unknown as { appMenus: Menu[] }).appMenus = appMenus; });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.key === "Escape") {
      if (hiding) { hiding = false; return true; }
      if (open) { open = null; return true; }
      if (overview) { overview = false; return true; }
      if (settings) { settings = null; return true; }
      if (report) { report = null; return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (editing) { editing = false; urlInput?.blur(); return true; }
      if (win.full) { win.full = false; return true; }
      return false;
    }
    return shortcuts(sim, {
      focusUrl, find: openFind,
      extra: {
        "mod+shift+l": () => (sidebar = !sidebar),
        "mod+shift+\\": () => (overview = !overview),
        "mod+shift+|": () => (overview = !overview),
        "mod+shift+r": () => { if (art || reader) reader = !reader; },
        "mod+shift+b": () => (cfg.favBar = !cfg.favBar),
        "mod+shift+d": () => addReading(),
        "mod+shift+n": () => togglePrivate(),
        "mod+,": () => (settings = "general"),
        "mod+/": () => (cfg.status = !cfg.status),
        "mod+d": bookmark,
      },
    })(e);
  };

  function fav(url: string, title?: string) { return tileOf(url, title); }
</script>

{#snippet favicon(url: string, title?: string)}
  {@const f = fav(url, title)}
  {#if url === "newtab" || !url}<span class="fi fi-start"><Icon name="star" size="10px" /></span>{:else}<span class="fi" style:--c={f.color}>{f.letter}</span>{/if}
{/snippet}

{#snippet pageArea()}
  <div class="page" bind:this={pageEl} class:hiding>
    {#if isStart}
      <SafariStart {sim} bind:cfg={start} bind:reading {freq} tracking={cfg.tracking} {compact} onprivacy={() => (report = "sites")} onopen={(u) => sim.go(u)} />
    {:else if reader && art}
      <WkReader {sim} variant="safari" onexit={() => (reader = false)} />
    {:else}
      <Viewport {sim} ua="modern" />
    {/if}
    {#if hiding}
      <div class="hide-bar"><Icon name="cursor-click" size="16px" /><span>{T("Нажимайте на объекты, которые хотите скрыть.", "Click items on the page to hide them.")}{#if hiddenN} {T(`Скрыто: ${hiddenN}`, `Hidden: ${hiddenN}`)}{/if}</span><button onclick={() => (hiding = false)}>{T("Готово", "Done")}</button></div>
    {/if}
    {#if cfg.status && sim.status && !compact}<div class="status">{sim.status}</div>{/if}
  </div>
{/snippet}

{#snippet ssf(inTab: boolean)}
  <form class="ssf" class:in-tab={inTab} class:editing class:priv onsubmit={submit} role="search">
    <button type="button" class="ssf-pm" class:hl={highlight} data-wkm-anchor onclick={(e) => pop("page", e)} aria-label={T("Меню страницы", "Page menu")} title={highlight ? T("Главное", "Highlights") : T("Меню страницы", "Page menu")} disabled={isStart} class:gone={isStart && !inTab}>
      <Icon name={highlight ? "sparkle" : reader ? "book-open-text" : "article"} size="15px" />
    </button>
    <input bind:this={urlInput} bind:value={addr} class:centered={!editing} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Поиск или адрес сайта", "Search or enter website name")}
      placeholder={priv ? T("Частный доступ", "Private Browsing") : T("Поиск или имя сайта", "Search or enter website name")}
      onfocus={(e) => { editing = true; addr = isStart ? "" : sim.displayUrl(true); sel = 0; queueMicrotask(() => (e.target as HTMLInputElement).select()); }}
      onblur={() => setTimeout(() => (editing = false), 150)}
      oninput={() => (sel = 0)} onkeydown={urlKey} />
    {#if sim.tab?.busy}
      <button type="button" class="ssf-r" onclick={() => sim.stop()} aria-label={T("Остановить", "Stop")}><Icon name="x" size="13px" /></button>
    {:else if !isStart}
      <button type="button" class="ssf-r" onclick={() => sim.reload()} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="14px" /></button>
    {/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{(sim.tab.progress * 100).toFixed(1)}%"></i>{/if}
    {#if editing && sugs.length}
      <div class="sugs" role="listbox">
        {#each sugs as s, i (s.kind + s.url)}
          {#if i === 1 || (i === 0 && s.kind === "search")}<div class="sg-h">{T("Поиск в Ледорубе", "Icepick Search")}</div>{/if}
          {#if i === 2}<div class="sg-h">{T("Закладки и история", "Bookmarks and History")}</div>{/if}
          {#if i === 0 && s.kind !== "search"}<div class="sg-h">{T("Лучшее совпадение", "Top Hit")}</div>{/if}
          <button type="button" role="option" aria-selected={sel === i} class:on={sel === i} onpointerdown={(e) => { e.preventDefault(); sel = i; if (s.kind === "tab") { const j = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (j >= 0) sim.switchTab(j); } else sim.go(s.url); editing = false; urlInput?.blur(); }}>
            {#if s.kind === "search"}<Icon name="magnifying-glass" size="14px" />{:else}{@render favicon(s.url, s.title)}{/if}
            <span class="sg-t">{s.title}</span>
            {#if s.kind === "tab"}<small>{T("Перейти на вкладку", "Switch to Tab")}</small>{:else if s.kind !== "search"}<small>{hostOf(s.url)}</small>{/if}
          </button>
        {/each}
      </div>
    {:else if editing && cfg.showFavs && !addr}
      <div class="sugs favpop">
        <div class="sg-h">{T("Избранное", "Favorites")}</div>
        <div class="fp-grid">
          {#each favs.slice(0, 8) as f (f.url)}
            {@const t = fav(f.url, f.title)}
            <button type="button" onpointerdown={(e) => { e.preventDefault(); sim.go(f.url); editing = false; urlInput?.blur(); }}><span class="fp-i" style:--c={t.color}>{t.letter}</span><span>{f.title}</span></button>
          {/each}
        </div>
      </div>
    {/if}
  </form>
{/snippet}

{#snippet sidebarPanel()}
  <aside class="side" aria-label={T("Боковое меню", "Sidebar")}>
    <div class="side-top">
      {#if !compact}<WkLights {sim} {win} />{/if}
      <span class="sp"></span>
      <button class="tbb" onclick={() => (sidebar = false)} aria-label={T("Скрыть боковое меню", "Hide Sidebar")}><Icon name="sidebar-simple" size="17px" /></button>
    </div>
    {#if sideView === "groups"}
      <nav class="side-list">
        <button class="sl" class:on={priv} onclick={togglePrivate}><Icon name="eye-slash" size="16px" /><span>{T("Частный доступ", "Private")}</span></button>
        <button class="sl" class:on={group === -1 && !priv} onclick={() => switchGroup(-1)}><Icon name="tabs" size="16px" /><span>{T(`Вкладки: ${group === -1 ? sim.tabs.length : Math.max(1, winTabs.length)}`, `${group === -1 ? sim.tabs.length : Math.max(1, winTabs.length)} Tabs`)}</span></button>
        <div class="sl-h"><span>{T("Группы вкладок", "Tab Groups")}</span><button data-wkm-anchor onclick={(e) => pop("newgroup", e)} aria-label={T("Новая группа вкладок", "New Tab Group")}><Icon name="plus" size="13px" /></button></div>
        {#each groups as g, i (i)}
          <div class="sl-row">
            <button class="sl" class:on={group === i} onclick={() => switchGroup(i)}><Icon name="squares-four" size="16px" /><span>{g.name}</span><small>{group === i ? sim.tabs.length : g.urls.length}</small></button>
            <button class="sl-x" onclick={() => deleteGroup(i)} aria-label={T("Удалить группу", "Delete Tab Group")}><Icon name="trash-simple" size="13px" /></button>
          </div>
        {/each}
      </nav>
      <div class="side-foot">
        <button class="sl" onclick={() => (sideView = "bookmarks")}><Icon name="book-open" size="16px" /><span>{T("Закладки", "Bookmarks")}</span><Icon name="caret-right" size="12px" /></button>
        <button class="sl" onclick={() => (sideView = "reading")}><Icon name="book-open-text" size="16px" /><span>{T("Список для чтения", "Reading List")}</span><small>{reading.filter((r) => !r.read).length || ""}</small></button>
      </div>
    {:else}
      <button class="side-back" onclick={() => (sideView = "groups")}><Icon name="caret-left" size="13px" /> {T("Группы вкладок", "Tab Groups")}</button>
      <h3 class="side-h">{sideView === "bookmarks" ? T("Закладки", "Bookmarks") : T("Список для чтения", "Reading List")}</h3>
      <nav class="side-list">
        {#if sideView === "bookmarks"}
          <div class="sl-h"><span>{T("Избранное", "Favorites")}</span></div>
          {#each sim.bookmarks as bm (bm.url)}
            <div class="sl-row">
              <button class="sl" class:on={bm.url === sim.url} onclick={() => sim.go(bm.url)}>{@render favicon(bm.url, bm.title)}<span>{bm.title}</span></button>
              <button class="sl-x" onclick={() => sim.toggleBookmark(bm.url)} aria-label={T("Удалить", "Delete")}><Icon name="x" size="12px" /></button>
            </div>
          {:else}<p class="side-empty">{T("Закладок нет.", "No bookmarks.")}</p>{/each}
        {:else}
          {#each reading as r (r.url)}
            <div class="sl-row">
              <button class="sl tall" class:dim={r.read} onclick={() => { r.read = true; sim.go(r.url); }}>{@render favicon(r.url, r.title)}<span><b>{r.title}</b><small>{hostOf(r.url)}</small></span></button>
              <button class="sl-x" onclick={() => (reading = reading.filter((x) => x !== r))} aria-label={T("Удалить", "Delete")}><Icon name="x" size="12px" /></button>
            </div>
          {:else}<p class="side-empty">{T("Добавляйте страницы через меню страницы или «Поделиться».", "Add pages from the page menu or the Share menu.")}</p>{/each}
        {/if}
      </nav>
    {/if}
  </aside>
{/snippet}

{#snippet overviewPanel()}
  <div class="ov" role="dialog" aria-label={T("Обзор вкладок", "Tab Overview")}>
    <div class="ov-head">
      <b>{priv ? T("Частный доступ", "Private") : group >= 0 ? groups[group].name : T(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} Tabs`)}</b>
      <span class="sp"></span>
      <button class="tbb" onclick={() => { sim.newTab(); overview = false; }} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="17px" /></button>
      <button class="ov-done" onclick={() => (overview = false)}>{T("Готово", "Done")}</button>
    </div>
    <div class="ov-grid">
      {#each sim.tabs as t, i (t.id)}
        <div class="ov-card" class:on={i === sim.ti}>
          <div class="ov-t">{@render favicon(t.h[t.i], t.title)}<span>{titleOf(t)}</span><button onclick={() => sim.closeTab(i)} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="11px" /></button></div>
          <button class="ov-pv" onclick={() => { sim.switchTab(i); overview = false; }} aria-label={titleOf(t)}><WkThumb {sim} tab={t} scale={compact ? 0.22 : 0.3} /></button>
        </div>
      {/each}
    </div>
  </div>
{/snippet}

{#snippet reportPanel()}
  <div class="rp-scrim" role="presentation">
    <div class="rp" role="dialog" aria-label={T("Отчёт о конфиденциальности", "Privacy Report")}>
      <div class="rp-top"><button class="set-x" onclick={() => (report = null)} aria-label={T("Закрыть", "Close")}></button><b>{T("Отчёт о конфиденциальности", "Privacy Report")}</b></div>
      <div class="rp-sum">
        <div class="rp-big"><b>{cfg.tracking ? stats.blocked : 0}</b><span>{T("трекеров не смогли составить ваш профиль", "trackers prevented from profiling you")}</span></div>
        <div class="rp-big"><b>{stats.pct}%</b><span>{T("сайтов связались с трекерами", "of websites contacted trackers")}</span></div>
        {#if stats.trackers[0]}<p>{T(`Самый частый трекер: ${stats.trackers[0].dom}, на сайтах: ${stats.trackers[0].sites.length}.`, `Most contacted tracker: ${stats.trackers[0].dom}, on ${stats.trackers[0].sites.length} websites.`)}</p>{/if}
        {#if !cfg.tracking}<p class="warn">{T("Предотвращение перекрёстного отслеживания выключено в настройках.", "Prevent cross-site tracking is off in Settings.")} <button onclick={() => (cfg.tracking = true)}>{T("Включить", "Turn On")}</button></p>{/if}
      </div>
      <div class="seg" role="tablist">
        <button role="tab" aria-selected={report === "sites"} class:on={report === "sites"} onclick={() => (report = "sites")}>{T("Веб-сайты", "Websites")}</button>
        <button role="tab" aria-selected={report === "trackers"} class:on={report === "trackers"} onclick={() => (report = "trackers")}>{T("Трекеры", "Trackers")}</button>
      </div>
      <div class="rp-list">
        {#if report === "sites"}
          {#each stats.sites as s (s.host)}<details><summary><span>{s.host}</span><b>{s.trackers.length}</b></summary>{#each s.trackers as d (d)}<p>{d}</p>{:else}<p>{T("Трекеров нет", "No trackers")}</p>{/each}</details>{:else}<p class="note">{T("Откройте несколько сайтов, и здесь появится отчёт.", "Visit a few websites and the report appears here.")}</p>{/each}
        {:else}
          {#each stats.trackers as t (t.dom)}<details><summary><span>{t.dom} <small>{t.name}</small></span><b>{t.sites.length}</b></summary>{#each t.sites as h (h)}<p>{h}</p>{/each}</details>{:else}<p class="note">{T("Трекеров не встречалось.", "No trackers seen yet.")}</p>{/each}
        {/if}
      </div>
    </div>
  </div>
{/snippet}

{#snippet findBar()}
  <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
    <div class="find-f"><Icon name="magnifying-glass" size="13px" /><input bind:this={findInput} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find on page")} aria-label={T("Найти", "Find")} />
      {#if sim.find?.q}<small>{sim.find.count ? T(`${sim.find.index + 1} из ${sim.find.count}`, `${sim.find.index + 1} of ${sim.find.count}`) : T("Не найдено", "Not found")}</small>{/if}</div>
    <div class="grp"><button type="button" class="tbb" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-left" size="14px" /></button><button type="button" class="tbb" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-right" size="14px" /></button></div>
    <button type="button" class="find-done" onclick={() => { finding = false; sim.find = null; }}>{T("Готово", "Done")}</button>
  </form>
{/snippet}

<div class="sf" class:compact class:full={win.full} data-dark={sim.dark || priv} bind:this={root}>
  {#if !compact}
    <div class="win" class:min={win.min} class:full={win.full} class:priv class:with-side={sidebar}>
      {#if sidebar}{@render sidebarPanel()}{/if}
      <div class="main">
        <div class="tb" class:compact-tabs={cfg.layout === "compact"}>
          {#if !sidebar}
            <WkLights {sim} {win} />
            <div class="grp side-btn">
              <button class="tbb" onclick={() => (sidebar = true)} aria-label={T("Показать боковое меню", "Show Sidebar")} title={T("Показать боковое меню", "Show Sidebar")}><Icon name="sidebar-simple" size="17px" /></button>
              <button class="tbb chev" data-wkm-anchor onclick={(e) => pop("groups", e)} aria-label={T("Группы вкладок", "Tab Groups")}><Icon name="caret-down" size="11px" /></button>
            </div>
          {/if}
          <div class="grp">
            <button class="tbb" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")} title={T("Назад", "Back")}><Icon name="caret-left" size="17px" /></button>
            <button class="tbb" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")} title={T("Вперёд", "Forward")}><Icon name="caret-right" size="17px" /></button>
          </div>
          {#if cfg.layout === "compact"}
            <div class="ctabs" role="tablist">
              {#each sim.tabs as t, i (t.id)}
                {#if i === sim.ti}
                  <div class="ctab-on">{@render ssf(true)}</div>
                {:else}
                  <div class="ctab" role="tab" tabindex="0" aria-selected="false" onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)} title={titleOf(t)}>
                    {@render favicon(t.h[t.i], t.title)}<span>{titleOf(t)}</span>
                    <button class="tx" onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="10px" /></button>
                  </div>
                {/if}
              {/each}
            </div>
          {:else}
            <span class="sp"></span>
            {@render ssf(false)}
            <span class="sp"></span>
          {/if}
          <div class="grp">
            <button class="tbb" data-wkm-anchor onclick={(e) => pop("share", e, "right")} disabled={isStart} aria-label={T("Поделиться", "Share")} title={T("Поделиться", "Share")}><Icon name="export" size="17px" /></button>
            <button class="tbb" onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New Tab")} title={T("Новая вкладка", "New Tab")}><Icon name="plus" size="17px" /></button>
            <button class="tbb" onclick={() => (overview = !overview)} aria-label={T("Обзор вкладок", "Tab Overview")} title={T("Обзор вкладок", "Tab Overview")}><Icon name="squares-four" size="17px" /></button>
          </div>
        </div>
        {#if cfg.favBar}
          <div class="favbar">
            {#each sim.bookmarks as bm (bm.url)}<button onclick={() => sim.go(bm.url)}>{@render favicon(bm.url, bm.title)}<span>{bm.title}</span></button>{/each}
          </div>
        {/if}
        {#if showTabs}
          <div class="tabs" role="tablist">
            {#each sim.tabs as t, i (t.id)}
              <div class="tab" class:on={i === sim.ti} class:pin={t.pinned} role="tab" tabindex="0" aria-selected={i === sim.ti} draggable="true"
                onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)}
                oncontextmenu={(e) => { e.preventDefault(); tabMenuAt = i; pop("tab", e); }}
                ondragstart={() => (dragFrom = i)} ondragover={(e) => e.preventDefault()} ondrop={() => { sim.moveTab(dragFrom, i); dragFrom = -1; }} title={titleOf(t)}>
                {#if !t.pinned}<button class="tx" onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="10px" /></button>{/if}
                {#if t.busy}<span class="spin"></span>{:else}{@render favicon(t.h[t.i], t.title)}{/if}
                {#if !t.pinned}<span class="tt">{titleOf(t)}</span>{/if}
              </div>
            {/each}
          </div>
        {/if}
        {#if finding}{@render findBar()}{/if}
        {@render pageArea()}
        {#if overview}{@render overviewPanel()}{/if}
      </div>
      {#if settings}<SafariSettings {sim} bind:cfg bind:pane={settings} onclose={() => (settings = null)} {compact} />{/if}
      {#if report}{@render reportPanel()}{/if}
      {#if open === "page"}<WkMenu items={pageMenu} variant="mac" style={menuStyle} onclose={() => (open = null)} label={T("Меню страницы", "Page menu")} />{/if}
      {#if open === "share"}<WkMenu items={shareMenu} variant="mac" style={menuStyle} onclose={() => (open = null)} label={T("Поделиться", "Share")} />{/if}
      {#if open === "groups"}<WkMenu items={groupMenu} variant="mac" style={menuStyle} onclose={() => (open = null)} label={T("Группы вкладок", "Tab Groups")} />{/if}
      {#if open === "newgroup"}<WkMenu items={groupMenu.slice(0, 2)} variant="mac" style={menuStyle} onclose={() => (open = null)} />{/if}
      {#if open === "tab" && tabMenuAt >= 0}<WkMenu items={tabMenu(tabMenuAt)} variant="mac" style={menuStyle} onclose={() => (open = null)} />{/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
    <WkDockTile {sim} {b} {win} />
  {:else}
    <!-- iOS 26 Safari: page edge to edge, a floating glass bar at the bottom -->
    <div class="ios" class:priv>
      {#if finding}{@render findBar()}{/if}
      {@render pageArea()}
      {#if editing}
        <div class="ios-edit">
          {@render ssf(false)}
          <button class="ios-cancel" onclick={() => { editing = false; urlInput?.blur(); }}>{T("Отменить", "Cancel")}</button>
        </div>
      {:else}
        {#if sim.tab?.busy}<i class="ios-prog" style:width="{(sim.tab.progress * 100).toFixed(1)}%"></i>{/if}
        <div class="ios-bar">
          <button class="glass circ" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="caret-left" size="20px" /></button>
          <div class="glass cap">
            <button class="cap-pm" class:hl={highlight} data-wkm-anchor onclick={(e) => pop("page", e)} disabled={isStart} aria-label={T("Меню страницы", "Page menu")}><Icon name={highlight ? "sparkle" : "article"} size="17px" /></button>
            <button class="cap-url" onclick={focusUrl}>{isStart ? T("Поиск или сайт", "Search or enter website") : shown}</button>
            <button class="cap-pm" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} disabled={isStart} aria-label={T("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} size="16px" /></button>
          </div>
          <button class="glass circ" onclick={() => (more = true)} aria-label={T("Ещё", "More")}><Icon name="dots-three" size="22px" /></button>
        </div>
      {/if}
      {#if more}
        <div class="sheet-scrim" role="presentation" onclick={() => (more = false)}></div>
        <div class="sheet" role="dialog" aria-label={T("Ещё", "More")}>
          <div class="sh-row">
            <button onclick={() => { more = false; sim.fwd(); }} disabled={!sim.canFwd}><Icon name="caret-right" size="20px" /><span>{T("Вперёд", "Forward")}</span></button>
            <button onclick={() => { more = false; copyLink(); }} disabled={isStart}><Icon name="export" size="20px" /><span>{T("Поделиться", "Share")}</span></button>
            <button onclick={() => { more = false; bookmark(); }} disabled={isStart}><Icon name="star" size="20px" /><span>{sim.isBookmarked() ? T("В Избранном", "Favorited") : T("Избранное", "Favorite")}</span></button>
            <button onclick={() => { more = false; overview = true; }}><Icon name="squares-four" size="20px" /><span>{T("Вкладки", "Tabs")}</span></button>
          </div>
          <div class="sh-list">
            <button onclick={() => { more = false; sim.newTab(); }}><Icon name="plus" size="18px" />{T("Новая вкладка", "New Tab")}</button>
            <button onclick={() => { more = false; addReading(); }} disabled={isStart}><Icon name="book-open-text" size="18px" />{T("Добавить в список для чтения", "Add to Reading List")}</button>
            <button onclick={() => { more = false; openFind(); }} disabled={isStart}><Icon name="magnifying-glass" size="18px" />{T("Найти на странице", "Find on Page")}</button>
            <button onclick={() => { more = false; reader = !reader; }} disabled={!art && !reader}><Icon name="article" size="18px" />{reader ? T("Скрыть Reader", "Hide Reader") : T("Показать Reader", "Show Reader")}</button>
            <button onclick={() => { more = false; sidebar = true; sideView = "bookmarks"; }}><Icon name="book-open" size="18px" />{T("Закладки", "Bookmarks")}</button>
            <button onclick={() => { more = false; sidebar = true; sideView = "reading"; }}><Icon name="book-open-text" size="18px" />{T("Список для чтения", "Reading List")}</button>
            <button onclick={() => { more = false; togglePrivate(); }}><Icon name="eye-slash" size="18px" />{priv ? T("Выйти из частного доступа", "Leave Private Browsing") : T("Частный доступ", "Private Browsing")}</button>
            <button onclick={() => { more = false; settings = "general"; }}><Icon name="gear" size="18px" />{T("Настройки", "Settings")}</button>
          </div>
        </div>
      {/if}
      {#if sidebar}
        <div class="sheet-scrim" role="presentation" onclick={() => (sidebar = false)}></div>
        <div class="sheet tall">{@render sidebarPanel()}</div>
      {/if}
      {#if overview}
        <div class="ios-ov">
          {@render overviewPanel()}
        </div>
      {/if}
      {#if settings}<SafariSettings {sim} bind:cfg bind:pane={settings} onclose={() => (settings = null)} {compact} />{/if}
      {#if report}{@render reportPanel()}{/if}
      {#if open === "page"}<WkMenu items={pageMenu} variant="mac" style="left:12px;right:12px;bottom:92px;max-width:none" onclose={() => (open = null)} />{/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
  {/if}
</div>

<style>
  .sf { --ink: #1d1d1f; --dim: #86868b; --glass: rgba(255, 255, 255, .72); --glass-b: rgba(255, 255, 255, .55); --bar: rgba(246, 246, 247, .82); --line: rgba(0, 0, 0, .1); --field: rgba(255, 255, 255, .9); --slot: rgba(0, 0, 0, .06); --acc: #0a84ff; --side: rgba(236, 236, 240, .82);
    position: relative; width: 100%; height: 100%; color: var(--ink); font: 13px/1.25 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  .sf[data-dark="true"] { --ink: #f2f2f7; --dim: #98989d; --glass: rgba(70, 70, 74, .62); --glass-b: rgba(255, 255, 255, .08); --bar: rgba(38, 38, 40, .84); --line: rgba(255, 255, 255, .1); --field: rgba(255, 255, 255, .1); --slot: rgba(0, 0, 0, .28); --side: rgba(40, 40, 44, .84); }
  .win { position: absolute; inset: 0; display: flex; overflow: hidden; border-radius: 16px; background: var(--bar); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s, border-radius .2s; transform-origin: 50% 100%; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 900; border-radius: 0; }
  .main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .sp { flex: 1; min-width: 6px; }
  /* toolbar */
  .tb { height: 52px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 14px; background: var(--bar); backdrop-filter: blur(30px) saturate(1.6); position: relative; z-index: 4; }
  .with-side .tb { padding-left: 10px; }
  .grp { display: flex; align-items: center; height: 34px; padding: 0 2px; border-radius: 999px; background: var(--glass); box-shadow: 0 0 0 .5px var(--line), 0 1px 3px rgba(0, 0, 0, .06), inset 0 1px 0 var(--glass-b); flex: none; }
  .tbb { width: 34px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; color: var(--ink); cursor: default; }
  .tbb:hover:not(:disabled) { background: rgba(127, 127, 127, .14); }
  .tbb:disabled { opacity: .32; }
  .tbb.chev { width: 20px; margin-left: -6px; }
  /* smart search field */
  .ssf { position: relative; flex: 0 1 620px; min-width: 200px; height: 36px; display: flex; align-items: center; gap: 2px; padding: 0 4px; border-radius: 999px; background: var(--field); box-shadow: 0 0 0 .5px var(--line), 0 1px 3px rgba(0, 0, 0, .06); }
  .ssf.editing { box-shadow: 0 0 0 3px color-mix(in srgb, var(--acc) 45%, transparent); }
  .ssf.priv { background: #3a3a3c; color: #fff; }
  .ssf input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: 13.5px/1 inherit; font-family: inherit; padding: 0 6px; }
  .ssf input.centered { text-align: center; }
  .ssf input::placeholder { color: var(--dim); text-align: center; }
  .ssf-pm, .ssf-r { width: 28px; height: 28px; flex: none; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--dim); cursor: default; }
  .ssf-pm:hover:not(:disabled), .ssf-r:hover { background: rgba(127, 127, 127, .15); color: var(--ink); }
  .ssf-pm.hl { color: #a259ff; }
  .ssf-pm:disabled { opacity: .35; }
  .ssf-pm.gone { visibility: hidden; }
  .prog { position: absolute; left: 14px; bottom: 1px; height: 2.5px; border-radius: 2px; background: var(--acc); max-width: calc(100% - 28px); transition: width .2s; }
  .sugs { position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 30; padding: 6px; border-radius: 14px; background: var(--bar); backdrop-filter: blur(30px) saturate(1.8); box-shadow: 0 0 0 .5px var(--line), 0 18px 40px -10px rgba(0, 0, 0, .35); color: var(--ink); text-align: left; }
  .sugs > button { width: 100%; display: flex; align-items: center; gap: 10px; height: 30px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: inherit; font: inherit; text-align: left; cursor: default; }
  .sugs > button.on { background: var(--acc); color: #fff; }
  .sugs > button.on small { color: rgba(255, 255, 255, .8); }
  .sg-t { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sugs small { color: var(--dim); }
  .sg-h { font-size: 11px; font-weight: 600; color: var(--dim); padding: 6px 10px 3px; }
  .fp-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 4px; }
  .fp-grid button { display: grid; justify-items: center; gap: 5px; padding: 8px 4px; border: 0; border-radius: 10px; background: none; color: inherit; font: 11px/1.2 inherit; font-family: inherit; cursor: pointer; }
  .fp-grid button:hover { background: rgba(127, 127, 127, .12); }
  .fp-grid span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fp-i { width: 44px; height: 44px; border-radius: 11px; display: grid; place-items: center; background: var(--field); color: var(--c); font: 700 20px/1 inherit; font-family: inherit; box-shadow: 0 0 0 .5px var(--line), 0 1px 2px rgba(0, 0, 0, .1); }
  /* favicons */
  .fi { width: 16px; height: 16px; flex: none; border-radius: 4px; display: grid; place-items: center; background: var(--c); color: #fff; font: 700 9.5px/1 -apple-system, Inter, sans-serif; }
  .fi-start { background: #8e8e93; }
  /* compact tab layout */
  .ctabs { flex: 1; min-width: 0; display: flex; gap: 6px; align-items: center; height: 36px; }
  .ctab-on { flex: 3 1 360px; min-width: 200px; display: flex; }
  .ctab-on .ssf { flex: 1; }
  .ctab { position: relative; flex: 1 1 140px; min-width: 40px; height: 32px; display: flex; align-items: center; gap: 7px; padding: 0 10px; border-radius: 999px; background: var(--slot); cursor: default; overflow: hidden; }
  .ctab span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dim); }
  .ctab:hover { background: rgba(127, 127, 127, .18); }
  /* separate tab bar: sunken slot with pill tabs */
  .tabs { flex: none; display: flex; gap: 3px; margin: 0 10px 8px; padding: 3px; border-radius: 999px; background: var(--slot); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .08); }
  .tab { position: relative; flex: 1 1 0; min-width: 0; height: 28px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 0 28px; border-radius: 999px; color: var(--dim); cursor: default; }
  .tab.pin { flex: 0 0 44px; padding: 0; }
  .tab:hover:not(.on) { background: rgba(127, 127, 127, .12); }
  .tab.on { background: var(--field); color: var(--ink); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 .5px var(--line); }
  .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx { position: absolute; left: 6px; width: 18px; height: 18px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--dim); opacity: 0; cursor: default; }
  .ctab .tx { left: auto; right: 6px; }
  .tab:hover .tx, .tab.on .tx, .ctab:hover .tx { opacity: 1; }
  .tx:hover { background: rgba(127, 127, 127, .25); }
  .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(127, 127, 127, .3); border-top-color: var(--acc); animation: spin .8s linear infinite; flex: none; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .favbar { flex: none; display: flex; gap: 2px; padding: 0 12px 6px; overflow: hidden; }
  .favbar button { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px; border: 0; border-radius: 6px; background: none; color: var(--ink); font: 12px/1 inherit; font-family: inherit; white-space: nowrap; cursor: default; }
  .favbar button:hover { background: rgba(127, 127, 127, .14); }
  /* page */
  .page { position: relative; flex: 1; min-height: 0; background: #fff; }
  .sf[data-dark="true"] .page { background: #1e1e1e; }
  .hiding :global(.sf-hl) { outline: 2px solid var(--acc); outline-offset: 2px; border-radius: 4px; background: color-mix(in srgb, var(--acc) 10%, transparent); cursor: crosshair; }
  .hide-bar { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); z-index: 6; display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 14px; border-radius: 999px; background: var(--bar); color: var(--ink); backdrop-filter: blur(20px); box-shadow: 0 0 0 .5px var(--line), 0 10px 26px -8px rgba(0, 0, 0, .4); white-space: nowrap; max-width: calc(100% - 20px); }
  .hide-bar span { overflow: hidden; text-overflow: ellipsis; }
  .hide-bar button, .find-done, .ov-done { height: 26px; padding: 0 14px; border: 0; border-radius: 999px; background: var(--acc); color: #fff; font: 500 13px/1 inherit; font-family: inherit; cursor: pointer; }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 3px 10px; background: var(--bar); color: var(--ink); font-size: 12px; border-top-right-radius: 6px; box-shadow: 0 0 0 .5px var(--line); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; z-index: 3; }
  /* find banner */
  .find { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 6px 12px; background: var(--bar); border-bottom: 1px solid var(--line); position: relative; z-index: 3; }
  .find-f { display: flex; align-items: center; gap: 6px; height: 28px; width: min(320px, 60%); padding: 0 10px; border-radius: 8px; background: var(--field); box-shadow: 0 0 0 .5px var(--line); color: var(--dim); }
  .find-f input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); font: inherit; }
  .find-f small { white-space: nowrap; }
  /* sidebar */
  .side { flex: none; width: 260px; display: flex; flex-direction: column; margin: 8px 0 8px 8px; border-radius: 14px; background: var(--side); backdrop-filter: blur(30px) saturate(1.6); box-shadow: 0 0 0 .5px var(--line), 0 6px 20px -8px rgba(0, 0, 0, .25); overflow: hidden; animation: slide .22s ease-out; }
  @keyframes slide { from { transform: translateX(-30px); opacity: 0; } }
  .side-top { height: 44px; display: flex; align-items: center; gap: 6px; padding: 0 6px 0 10px; flex: none; }
  .side-list { flex: 1; overflow: auto; padding: 0 8px; display: flex; flex-direction: column; gap: 1px; }
  .sl { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: none; color: var(--ink); font: inherit; text-align: left; cursor: default; }
  .sl span:not(.fi) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sl small { color: var(--dim); }
  .sl:hover { background: rgba(127, 127, 127, .12); }
  .sl.on { background: rgba(127, 127, 127, .22); }
  .sl.tall { min-height: 44px; }
  .sl.tall span:not(.fi) { display: grid; }
  .sl.tall b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
  .sl.dim { opacity: .6; }
  .sl-row { position: relative; display: flex; }
  .sl-x { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 22px; height: 22px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--dim); opacity: 0; cursor: default; }
  .sl-row:hover .sl-x { opacity: 1; }
  .sl-x:hover { background: rgba(127, 127, 127, .2); }
  .sl-h { display: flex; align-items: center; justify-content: space-between; padding: 12px 8px 4px; font-size: 11px; font-weight: 600; color: var(--dim); }
  .sl-h button { width: 22px; height: 22px; border: 0; border-radius: 6px; background: none; color: var(--dim); display: grid; place-items: center; cursor: default; }
  .sl-h button:hover { background: rgba(127, 127, 127, .15); }
  .side-foot { padding: 8px; border-top: 1px solid var(--line); display: grid; gap: 1px; }
  .side-back { margin: 0 8px; align-self: flex-start; display: flex; align-items: center; gap: 4px; border: 0; background: none; color: var(--acc); font: inherit; padding: 4px; cursor: pointer; }
  .side-h { margin: 6px 16px 6px; font-size: 17px; }
  .side-empty { color: var(--dim); padding: 8px; margin: 0; font-size: 12px; }
  /* tab overview */
  .ov { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bar); backdrop-filter: blur(40px); animation: fade .2s ease-out; }
  @keyframes fade { from { opacity: 0; transform: scale(1.02); } }
  .ov-head { height: 52px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px; }
  .ov-head b { font-size: 15px; }
  .ov-grid { flex: 1; overflow: auto; padding: 8px 24px 30px; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 22px; align-content: start; }
  .ov-card { display: grid; gap: 6px; }
  .ov-t { display: flex; align-items: center; gap: 6px; font-size: 12px; min-width: 0; }
  .ov-t span:not(.fi) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ov-t button { width: 20px; height: 20px; border: 0; border-radius: 50%; background: rgba(127, 127, 127, .18); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .ov-pv { aspect-ratio: 4 / 3; border: 0; padding: 0; border-radius: 12px; overflow: hidden; cursor: pointer; box-shadow: 0 0 0 .5px var(--line), 0 6px 18px -8px rgba(0, 0, 0, .35); background: #fff; }
  .ov-card.on .ov-pv { box-shadow: 0 0 0 3px var(--acc), 0 6px 18px -8px rgba(0, 0, 0, .35); }
  .ov-pv:hover { transform: translateY(-2px); }
  /* privacy report */
  .rp-scrim { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0, 0, 0, .12); }
  .rp { width: min(560px, 94%); max-height: 86%; display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--bar); color: var(--ink); backdrop-filter: blur(40px); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .25), 0 30px 70px -20px rgba(0, 0, 0, .55); }
  .rp-top { position: relative; height: 34px; display: grid; place-items: center; }
  .set-x { position: absolute; left: 12px; top: 11px; width: 13px; height: 13px; border-radius: 50%; border: 0; background: #ff5f57; cursor: pointer; }
  .rp-sum { padding: 6px 22px 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; }
  .rp-sum p { grid-column: 1 / -1; margin: 0; color: var(--dim); }
  .rp-sum .warn { color: #d9480f; }
  .rp-sum .warn button { margin-left: 6px; border: 0; border-radius: 6px; padding: 2px 10px; background: var(--acc); color: #fff; font: inherit; cursor: pointer; }
  .rp-big { display: grid; gap: 2px; padding: 12px 14px; border-radius: 12px; background: var(--field); box-shadow: 0 0 0 .5px var(--line); }
  .rp-big b { font: 700 30px/1 inherit; font-family: inherit; }
  .rp-big span { color: var(--dim); font-size: 12px; }
  .seg { display: grid; grid-template-columns: 1fr 1fr; margin: 0 22px; padding: 2px; border-radius: 8px; background: var(--slot); }
  .seg button { height: 24px; border: 0; border-radius: 6px; background: none; color: var(--ink); font: inherit; cursor: pointer; }
  .seg button.on { background: var(--field); box-shadow: 0 1px 2px rgba(0, 0, 0, .15); }
  .rp-list { overflow: auto; padding: 10px 22px 20px; }
  .rp-list details { border-bottom: 1px solid var(--line); }
  .rp-list summary { display: flex; justify-content: space-between; padding: 8px 0; cursor: pointer; }
  .rp-list summary small { color: var(--dim); }
  .rp-list p { margin: 0 0 6px 16px; color: var(--dim); }
  .note { color: var(--dim); }
  .toast { position: absolute; top: 66px; left: 50%; transform: translateX(-50%); z-index: 90; padding: 8px 16px; border-radius: 999px; background: rgba(30, 30, 32, .85); color: #fff; backdrop-filter: blur(12px); font-weight: 500; animation: fade .2s; white-space: nowrap; }
  .main :global(.dlg) { --dlg-accent: #0a84ff; }
  /* ---------- iOS 26 ---------- */
  .ios { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bar); }
  .ios .page { padding-bottom: 0; }
  .ios-bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 10; display: flex; align-items: center; gap: 8px; padding: 10px 12px calc(14px + env(safe-area-inset-bottom)); background: linear-gradient(transparent, color-mix(in srgb, var(--bar) 70%, transparent) 40%); }
  .glass { background: var(--glass); backdrop-filter: blur(24px) saturate(1.8); box-shadow: 0 0 0 .5px var(--line), 0 8px 24px -8px rgba(0, 0, 0, .35), inset 0 1px 0 var(--glass-b); color: var(--ink); }
  .circ { width: 48px; height: 48px; flex: none; border: 0; border-radius: 50%; display: grid; place-items: center; }
  .circ:disabled { opacity: .5; }
  .cap { flex: 1; min-width: 0; height: 48px; display: flex; align-items: center; border-radius: 999px; padding: 0 4px; }
  .cap-pm { width: 40px; height: 40px; flex: none; border: 0; border-radius: 50%; display: grid; place-items: center; background: none; color: var(--ink); }
  .cap-pm.hl { color: #a259ff; }
  .cap-pm:disabled { opacity: .35; }
  .cap-url { flex: 1; min-width: 0; height: 40px; border: 0; background: none; color: var(--ink); font: 500 15px/1 inherit; font-family: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ios-prog { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--acc); z-index: 11; }
  .ios-edit { position: absolute; left: 0; right: 0; bottom: 0; z-index: 12; display: flex; align-items: center; gap: 8px; padding: 10px 12px 16px; background: var(--bar); backdrop-filter: blur(20px); box-shadow: 0 -1px 0 var(--line); }
  .ios-edit .ssf { flex: 1; min-width: 0; height: 44px; }
  .ios-edit .ssf input { font-size: 16px; text-align: left; }
  .ios-edit .sugs { top: auto; bottom: calc(100% + 10px); }
  .ios-edit .sugs > button { height: 42px; }
  .ios-cancel { border: 0; background: none; color: var(--acc); font: 16px/1 inherit; font-family: inherit; padding: 0 4px; min-height: 40px; }
  .sheet-scrim { position: absolute; inset: 0; z-index: 30; background: rgba(0, 0, 0, .25); }
  .sheet { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 31; padding: 14px; border-radius: 28px; background: var(--bar); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--line), 0 20px 50px -10px rgba(0, 0, 0, .45); display: grid; gap: 12px; animation: up .25s cubic-bezier(.2, .9, .3, 1); }
  .sheet.tall { top: 60px; padding: 0; overflow: hidden; display: flex; }
  .sheet.tall .side { width: 100%; margin: 0; border-radius: 0; box-shadow: none; animation: none; }
  @keyframes up { from { transform: translateY(40px); opacity: 0; } }
  .sh-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .sh-row button { display: grid; justify-items: center; gap: 4px; padding: 10px 4px; border: 0; border-radius: 16px; background: var(--field); color: var(--ink); font: 11px/1.2 inherit; font-family: inherit; }
  .sh-row button:disabled, .sh-list button:disabled { opacity: .4; }
  .sh-list { display: grid; border-radius: 16px; background: var(--field); overflow: hidden; }
  .sh-list button { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 14px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--ink); font: 15px/1.2 inherit; font-family: inherit; text-align: left; }
  .ios-ov { position: absolute; inset: 0; z-index: 25; }
  .ios-ov .ov-grid { grid-template-columns: 1fr 1fr; gap: 14px; padding: 8px 14px 30px; }
  .ios-ov .ov-pv { aspect-ratio: 3 / 4; }
  .ios .toast { top: 18px; }
  .compact .ssf { min-width: 0; }
  @media (pointer: coarse) { .tbb { width: 40px; height: 40px; } }
</style>
