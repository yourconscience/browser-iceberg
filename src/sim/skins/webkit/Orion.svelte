<!--
  Kagi Orion on macOS: a Safari-like slim toolbar with the content blocker shield, Page Tweak,
  extension buttons from the Chrome and Firefox stores, Standard, Compact or Vertical tabs,
  Focus Mode, Low Power Mode that suspends background tabs, page summaries and Reader.
  On phones: Orion for iOS with the address bar and toolbar at the bottom.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { printPage, savePage, type Menu } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkLights from "./WkLights.svelte";
  import WkDockTile from "./WkDockTile.svelte";
  import WkThumb from "./WkThumb.svelte";
  import WkReader from "./WkReader.svelte";
  import { MacWin, shortcuts, below, tileOf, hostOf, readerOf, summaryOf, trackersFor, suggest, copyText, TILES } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  interface Cfg { layout: "standard" | "compact" | "vertical"; lowPower: boolean; search: boolean; ext: Record<string, boolean>; off: Record<string, boolean>; autoSide: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ layout: "standard", lowPower: false, search: true, ext: { dark: true, words: true }, off: {}, autoSide: false, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  // svelte-ignore state_referenced_locally
  let blockedTotal = $state<number>(sim.getState("blocked", 0));
  $effect(() => sim.setState("blocked", blockedTotal));
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";

  const win = new MacWin();
  let root = $state<HTMLDivElement>();
  let urlInput = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let open = $state<string | null>(null);
  let menuStyle = $state("");
  let editing = $state(false);
  let addr = $state("");
  let sel = $state(0);
  let reader = $state(false);
  let finding = $state(false);
  let overview = $state(false);
  let focus = $state(false);
  let reveal = $state(false);
  let side = $state(true);
  let darkPage = $state(false);
  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let suspended = $state<number[]>([]);
  let hoverTab = $state(-1);
  let hoverStyle = $state("");

  const isStart = $derived(sim.page?.kind === "newtab");
  const art = $derived(sim.page && !isStart ? readerOf(sim.page.html) : null);
  const host = $derived(hostOf(sim.url));
  const blockOn = $derived(!cfg.off[host]);
  const trackers = $derived(isStart ? [] : trackersFor(sim.url));
  const sugs = $derived(editing && addr && addr !== sim.displayUrl(true) ? suggest(sim, addr, 6, true) : []);
  const favs = $derived(sim.bookmarks.length ? sim.bookmarks : TILES.slice(0, 6).map(([url, ru, en]) => ({ url, title: T(ru, en) })));
  const words = $derived(sim.page && !isStart ? (new DOMParser().parseFromString(sim.page.html, "text/html").body.textContent ?? "").trim().split(/\s+/).filter(Boolean).length : 0);
  const memOf = (t: Tab) => (suspended.includes(t.id) || !t.page ? 4 : Math.round(24 + t.page.html.length / 900));
  const mem = $derived(sim.tabs.reduce((n, t) => n + memOf(t), 38));
  const titleOf = (t: Tab) => (t.page?.kind === "newtab" ? T("Новая вкладка", "New Tab") : t.busy && !t.title ? T("Загрузка...", "Loading...") : t.title || hostOf(t.h[t.i] ?? ""));
  const vertical = $derived(cfg.layout === "vertical" && !compact);

  $effect(() => { if (!editing) addr = isStart ? "" : sim.displayUrl(true); });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => { suspended = suspended.filter((x) => x !== t.id); sim.load(); }); });
  // Count what the blocker stopped, once per page load.
  $effect(() => { const p = sim.page; if (p && p.kind === "page") untrack(() => { reader = false; if (blockOn) blockedTotal += trackersFor(sim.url).length; }); });
  // Low Power Mode: a tab left in the background for a few seconds is suspended and freed.
  $effect(() => {
    if (!cfg.lowPower) { suspended = []; return; }
    const cur = sim.tab?.id;
    const id = setTimeout(() => untrack(() => {
      for (const t of sim.tabs) if (t.id !== cur && t.page && !t.pinned && !suspended.includes(t.id)) { t.page = null; suspended = [...suspended, t.id]; }
    }), 2500);
    return () => clearTimeout(id);
  });

  function flash(m: string) { toast = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast = ""), 1800); }
  function pop(name: string, e: Event, align: "left" | "right" = "left") {
    if (open === name) { open = null; return; }
    menuStyle = below(e.currentTarget as Element, root ?? null, align);
    open = name;
  }
  function focusUrl() { urlInput?.focus(); urlInput?.select(); }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    const s = sugs[sel];
    if (s && sel > 0 && s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (i >= 0) sim.switchTab(i); }
    else sim.go(s && sel > 0 ? s.url : addr);
    editing = false; urlInput?.blur();
  }
  function urlKey(e: KeyboardEvent) {
    if (!sugs.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % sugs.length; }
    if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + sugs.length) % sugs.length; }
  }
  function openFind() { finding = true; queueMicrotask(() => findInput?.focus()); }
  function bookmark() { if (isStart) return; const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Закладка удалена", "Bookmark removed") : T("Добавлено в закладки", "Bookmarked")); }

  const moreMenu = $derived<WkItem[]>([
    { label: T(`Память: ${mem} МБ, вкладок: ${sim.tabs.length}`, `Memory: ${mem} MB for ${sim.tabs.length} tabs`), header: true },
    { label: T("Новая вкладка", "New Tab"), icon: "plus", key: "⌘T", act: () => sim.newTab() },
    { label: T("Кратко о странице", "Summarize Page"), icon: "sparkle", disabled: isStart || !art, act: () => (open = "summary") },
    { label: reader ? T("Выйти из режима чтения", "Exit Reader") : T("Режим чтения", "Reader View"), icon: "article", disabled: !art && !reader, act: () => (reader = !reader) },
    { label: T("Режим фокуса", "Focus Mode"), icon: "frame-corners", checked: focus, act: () => { focus = !focus; if (focus) flash(T("Наведите на верхний край, чтобы увидеть панель", "Hover the top edge to show the toolbar")); } },
    { label: "", sep: true },
    { label: T("Масштаб", "Zoom"), row: [
      { label: T("Уменьшить", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() },
      { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) },
      { label: T("Увеличить", "Zoom In"), icon: "plus", act: () => sim.zoomIn() },
    ] },
    { label: T("Найти на странице...", "Find on Page..."), icon: "magnifying-glass", key: "⌘F", disabled: isStart, act: openFind },
    { label: T("Скопировать ссылку", "Copy Link"), icon: "link", disabled: isStart, act: () => { copyText(sim.displayUrl(false)); flash(T("Ссылка скопирована", "Link copied")); } },
    { label: T("Сохранить страницу...", "Save Page As..."), icon: "download-simple", disabled: isStart, act: () => savePage(sim) },
    { label: T("Напечатать...", "Print..."), icon: "printer", disabled: isStart, act: () => printPage(sim) },
    { label: "", sep: true },
    { label: T("Расположение вкладок", "Tab Layout"), icon: "tabs", items: [
      { label: T("Стандартное", "Standard"), checked: cfg.layout === "standard", act: () => (cfg.layout = "standard") },
      { label: T("Компактное", "Compact"), checked: cfg.layout === "compact", act: () => (cfg.layout = "compact") },
      { label: T("Вертикальные вкладки", "Vertical Tabs"), checked: cfg.layout === "vertical", act: () => { cfg.layout = "vertical"; side = true; } },
    ] },
    { label: T("Режим энергосбережения", "Low Power Mode"), icon: "leaf", checked: cfg.lowPower, act: () => { cfg.lowPower = !cfg.lowPower; flash(cfg.lowPower ? T("Фоновые вкладки будут усыпляться", "Background tabs will be suspended") : T("Энергосбережение выключено", "Low Power Mode off")); } },
    { label: T("Расширения...", "Extensions..."), icon: "puzzle-piece", act: () => (open = "ext") },
    { label: T("Поле поиска на новой вкладке", "Search box on New Tab"), icon: "magnifying-glass", checked: cfg.search, act: () => (cfg.search = !cfg.search) },
    { label: "", sep: true },
    { label: T("Об Orion", "About Orion"), icon: "info", act: () => sim.go("about:") },
  ]);
  const tweakMenu = $derived<WkItem[]>([
    { label: host || T("Новая вкладка", "New Tab"), header: true },
    { label: T("Размер текста", "Text Size"), row: [
      { label: "A-", act: () => sim.zoomOut() },
      { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) },
      { label: "A+", act: () => sim.zoomIn() },
    ] },
    { label: "", sep: true },
    { label: T("Блокировщик рекламы и трекеров", "Content Blocker"), icon: "shield-check", checked: blockOn, disabled: isStart, act: () => (cfg.off = { ...cfg.off, [host]: blockOn }) },
    { label: T("Картинки", "Images"), icon: "image", checked: sim.caps.img === 1, act: () => sim.setCap("img", sim.caps.img !== 1) },
    { label: "JavaScript", icon: "code", checked: sim.caps.js === 1, act: () => sim.setCap("js", sim.caps.js !== 1) },
    { label: T("Тёмная тема для сайта", "Dark Mode for this site"), icon: "moon", checked: darkPage, act: () => (darkPage = !darkPage) },
  ]);
  const appMenus = $derived<Menu[]>([
    { label: "Orion", items: [{ label: T("Об Orion", "About Orion"), act: () => sim.go("about:") }, { label: T("Завершить Orion", "Quit Orion"), key: "⌘Q", act: () => sim.exit() }] },
    { label: T("Файл", "File"), items: [{ label: T("Новая вкладка", "New Tab"), key: "⌘T", act: () => sim.newTab() }, { label: T("Новое окно фокуса", "New Focus Window"), act: () => (focus = true) }, { label: T("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => sim.closeTab() }] },
    { label: T("Вид", "View"), items: moreMenu.filter((m) => !m.row && !m.header && !m.items) },
  ]);
  $effect(() => { (sim as unknown as { appMenus: Menu[] }).appMenus = appMenus; });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (open) { open = null; return true; }
      if (overview) { overview = false; return true; }
      if (focus) { focus = false; return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (win.full) { win.full = false; return true; }
      return false;
    }
    return shortcuts(sim, { focusUrl, find: openFind, extra: { "mod+shift+r": () => { if (art || reader) reader = !reader; }, "mod+shift+\\": () => (overview = !overview), "mod+d": bookmark, "mod+shift+l": () => (side = !side) } })(e);
  };
</script>

{#snippet favicon(url: string, title?: string)}
  {@const f = tileOf(url, title)}
  {#if url === "newtab" || !url}<span class="fi fi-new"><Icon name="plus" size="9px" /></span>{:else}<span class="fi" style:--c={f.color}>{f.letter}</span>{/if}
{/snippet}

{#snippet tabItem(t: Tab, i: number, kind: string)}
  <div class="tab {kind}" class:on={i === sim.ti} class:zz={suspended.includes(t.id)} role="tab" tabindex="0" aria-selected={i === sim.ti}
    onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)}
    onpointerenter={(e) => { hoverTab = i; hoverStyle = below(e.currentTarget, root ?? null, "left", 4); }} onpointerleave={() => (hoverTab = -1)}>
    {#if t.busy}<span class="spin"></span>{:else}{@render favicon(t.h[t.i], t.title)}{/if}
    <span class="tt">{titleOf(t)}</span>
    {#if suspended.includes(t.id)}<Icon name="moon" size="11px" />{/if}
    <button class="tx" onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="10px" /></button>
  </div>
{/snippet}

{#snippet field()}
  <form class="url" class:editing onsubmit={submit} role="search">
    {#if !isStart}<button type="button" class="u-ic" onclick={bookmark} aria-label={sim.isBookmarked() ? T("Удалить закладку", "Remove Bookmark") : T("Добавить закладку", "Add Bookmark")}><Icon name="star" size="13px" /></button>{/if}
    <input bind:this={urlInput} bind:value={addr} class:centered={!editing} spellcheck="false" autocomplete="off" aria-label={T("Адрес", "Address")} placeholder={T("Поиск или адрес", "Search or enter address")}
      onfocus={(e) => { editing = true; addr = isStart ? "" : sim.displayUrl(true); sel = 0; queueMicrotask(() => (e.target as HTMLInputElement).select()); }}
      onblur={() => setTimeout(() => (editing = false), 150)} oninput={() => (sel = 0)} onkeydown={urlKey} />
    {#if art}<button type="button" class="u-ic" class:on={reader} onclick={() => (reader = !reader)} aria-label={T("Режим чтения", "Reader View")}><Icon name="article" size="14px" /></button>{/if}
    {#if !isStart}<button type="button" class="u-ic" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} size="13px" /></button>{/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{(sim.tab.progress * 100).toFixed(1)}%"></i>{/if}
    {#if sugs.length}
      <div class="sugs" role="listbox">
        {#each sugs as s, i (s.kind + s.url)}
          <button type="button" role="option" aria-selected={sel === i} class:on={sel === i} onpointerdown={(e) => { e.preventDefault(); if (s.kind === "tab") { const j = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (j >= 0) sim.switchTab(j); } else sim.go(s.url); editing = false; urlInput?.blur(); }}>
            {#if s.kind === "search"}<Icon name="magnifying-glass" size="13px" />{:else}{@render favicon(s.url, s.title)}{/if}
            <span class="sg-t">{s.title}</span><small>{s.kind === "tab" ? T("Перейти на вкладку", "Switch to tab") : s.kind === "search" ? T("Поиск", "Search") : hostOf(s.url)}</small>
          </button>
        {/each}
      </div>
    {/if}
  </form>
{/snippet}

{#snippet toolbar()}
  <div class="tb">
    {#if !compact}<WkLights {sim} {win} size={13} />{/if}
    <button class="tbb" onclick={() => (cfg.layout === "vertical" ? (side = !side) : (overview = !overview))} aria-label={T("Вкладки", "Tabs")} title={T("Боковая панель вкладок", "Tab sidebar")}><Icon name="sidebar-simple" size="16px" /></button>
    {#if !compact}
      <button class="tbb" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="caret-left" size="16px" /></button>
      <button class="tbb" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="caret-right" size="16px" /></button>
    {/if}
    <button class="tbb shield" class:off={!blockOn} data-wkm-anchor onclick={(e) => pop("shield", e)} aria-label={T("Заблокированные запросы", "Blocked requests")} title={T("Заблокированные запросы", "Blocked requests")}>
      <Icon name={blockOn ? "shield-check" : "shield-slash"} size="16px" />{#if blockOn && trackers.length}<i>{trackers.length}</i>{/if}
    </button>
    <button class="tbb aa" data-wkm-anchor onclick={(e) => pop("tweak", e)} aria-label="Page Tweak" title="Page Tweak">A<small>A</small></button>
    {#if cfg.layout === "compact" && !compact}
      <div class="ctabs">
        {#each sim.tabs as t, i (t.id)}
          {#if i === sim.ti}<div class="ctab-on">{@render field()}</div>{:else}{@render tabItem(t, i, "ct")}{/if}
        {/each}
      </div>
    {:else}
      <span class="sp"></span>{@render field()}<span class="sp"></span>
    {/if}
    <button class="tbb" onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New Tab")} title={T("Новая вкладка", "New Tab")}><Icon name="plus" size="16px" /></button>
    {#if !compact}
      {#if cfg.ext.dark}<button class="tbb ext" class:on={darkPage} onclick={() => (darkPage = !darkPage)} aria-label="Dark Mode" title="Dark Mode"><Icon name="moon" size="15px" /></button>{/if}
      {#if cfg.ext.words}<button class="tbb ext" data-wkm-anchor onclick={(e) => pop("words", e, "right")} disabled={isStart} aria-label="Word Counter" title="Word Counter"><Icon name="text-t" size="15px" /></button>{/if}
      <button class="tbb" data-wkm-anchor onclick={(e) => pop("ext", e, "right")} aria-label={T("Расширения", "Extensions")} title={T("Расширения", "Extensions")}><Icon name="puzzle-piece" size="15px" /></button>
      <button class="tbb" data-wkm-anchor onclick={(e) => pop("share", e, "right")} disabled={isStart} aria-label={T("Поделиться", "Share")}><Icon name="export" size="16px" /></button>
      <button class="tbb" onclick={() => (overview = !overview)} aria-label={T("Обзор вкладок", "Tab Overview")}><Icon name="squares-four" size="16px" /></button>
    {/if}
    <button class="tbb" data-wkm-anchor onclick={(e) => pop("more", e, "right")} aria-label={T("Ещё", "More")} title={T("Ещё", "More")}><Icon name="dots-three" size="18px" /></button>
  </div>
{/snippet}

{#snippet pagePane()}
  <div class="page" class:dark-ext={darkPage && !isStart}>
    {#if isStart}
      <div class="nt">
        {@html mark(b, "nt-mk")}
        {#if cfg.search}
          <form class="nt-s" onsubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("q") as HTMLInputElement).value; if (v.trim()) sim.go(v); }}>
            <Icon name="magnifying-glass" size="16px" /><input name="q" placeholder={T("Искать в Ледорубе или ввести адрес", "Search Icepick or enter address")} aria-label={T("Поиск", "Search")} />
          </form>
        {/if}
        <div class="nt-grid">
          {#each favs as f (f.url)}
            {@const t = tileOf(f.url, f.title)}
            <button onclick={() => sim.go(f.url)}><span class="nt-i" style:--c={t.color}>{t.letter}</span><span>{f.title}</span></button>
          {/each}
        </div>
        <p class="nt-note"><Icon name="shield-check" size="14px" /> {T(`Блокировщик остановил запросов: ${blockedTotal}. Телеметрии нет.`, `Requests blocked so far: ${blockedTotal}. Zero telemetry.`)}</p>
      </div>
    {:else if reader && art}
      <WkReader {sim} variant="orion" onexit={() => (reader = false)} />
    {:else}
      <Viewport {sim} ua="modern" />
    {/if}
  </div>
{/snippet}

<div class="or" class:compact data-dark={sim.dark} bind:this={root}>
  {#if !compact}
    <div class="win" class:min={win.min} class:full={win.full} class:focus>
      {#if vertical && side}
        <aside class="vt" aria-label={T("Вкладки", "Tabs")}>
          <div class="vt-top"><WkLights {sim} {win} size={13} /><span class="sp"></span><button class="tbb" onclick={() => (side = false)} aria-label={T("Скрыть боковую панель", "Hide sidebar")}><Icon name="caret-double-left" size="14px" /></button></div>
          <div class="vt-list" role="tablist">{#each sim.tabs as t, i (t.id)}{@render tabItem(t, i, "vtab")}{/each}</div>
          <button class="vt-new" onclick={() => sim.newTab()}><Icon name="plus" size="14px" /> {T("Новая вкладка", "New Tab")}</button>
        </aside>
      {/if}
      <div class="main">
        {#if focus}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="hot" onpointerenter={() => (reveal = true)}></div>
        {/if}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="chrome" class:hidden={focus && !reveal} class:float={focus} onpointerleave={() => (reveal = false)}>
          {@render toolbar()}
          {#if cfg.layout === "standard"}
            <div class="tabs" role="tablist">{#each sim.tabs as t, i (t.id)}{@render tabItem(t, i, "ht")}{/each}</div>
          {/if}
          {#if focus}<button class="focus-x" onclick={() => (focus = false)}>{T("Выйти из режима фокуса", "Exit Focus Mode")}</button>{/if}
        </div>
        {#if finding}
          <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
            <Icon name="magnifying-glass" size="13px" /><input bind:this={findInput} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find on page")} aria-label={T("Найти", "Find")} />
            <small>{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1}/${sim.find.count}` : T("нет", "none")) : ""}</small>
            <button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="13px" /></button>
            <button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="13px" /></button>
            <button type="button" onclick={() => { finding = false; sim.find = null; }}>{T("Готово", "Done")}</button>
          </form>
        {/if}
        {#if vertical && !side}<button class="side-open" onclick={() => (side = true)} aria-label={T("Показать вкладки", "Show tabs")}><Icon name="caret-double-right" size="14px" /></button>{/if}
        {@render pagePane()}
        {#if overview}
          <div class="ov" role="dialog" aria-label={T("Обзор вкладок", "Tab Overview")}>
            <div class="ov-h"><b>{T(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}</b><span class="sp"></span><button class="tbb" onclick={() => { sim.newTab(); overview = false; }} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="16px" /></button><button class="done" onclick={() => (overview = false)}>{T("Готово", "Done")}</button></div>
            <div class="ov-g">
              {#each sim.tabs as t, i (t.id)}
                <div class="ov-c" class:on={i === sim.ti}>
                  <button class="ov-p" onclick={() => { sim.switchTab(i); overview = false; }} aria-label={titleOf(t)}><WkThumb {sim} tab={t} /></button>
                  <div class="ov-t">{@render favicon(t.h[t.i], t.title)}<span>{titleOf(t)}</span><button onclick={() => sim.closeTab(i)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="10px" /></button></div>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
      {#if open === "more"}<WkMenu items={moreMenu} variant="mac" style={menuStyle} onclose={() => (open = null)} />{/if}
      {#if open === "tweak"}<WkMenu items={tweakMenu} variant="mac" style={menuStyle} onclose={() => (open = null)} label="Page Tweak" />{/if}
      {#if open === "share"}<WkMenu items={[
        { label: T("Скопировать ссылку", "Copy Link"), icon: "link", act: () => { copyText(sim.displayUrl(false)); flash(T("Ссылка скопирована", "Link copied")); } },
        { label: sim.isBookmarked() ? T("Удалить закладку", "Remove Bookmark") : T("Добавить закладку", "Add Bookmark"), icon: "star", act: bookmark },
        { label: T("Сохранить страницу...", "Save Page As..."), icon: "download-simple", act: () => savePage(sim) },
      ]} variant="mac" style={menuStyle} onclose={() => (open = null)} />{/if}
      {#if open === "shield"}
        <div class="pop" style={menuStyle} role="dialog" aria-label={T("Блокировщик", "Content blocker")}>
          <div class="pop-h"><Icon name="shield-check" size="18px" /><b>{host || T("Новая вкладка", "New Tab")}</b></div>
          {#if isStart}<p class="dim">{T("На этой странице нечего блокировать.", "Nothing to block on this page.")}</p>
          {:else if blockOn}
            <p>{T(`Заблокировано запросов: ${trackers.length}`, `${trackers.length} requests blocked`)}</p>
            <ul>{#each trackers as [d, n] (d)}<li><span>{d}</span><small>{n}</small></li>{:else}<li class="dim">{T("Трекеров нет", "No trackers")}</li>{/each}</ul>
          {:else}<p class="dim">{T("Блокировщик выключен для этого сайта.", "The blocker is off for this site.")}</p>{/if}
          {#if !isStart}<label class="sw"><input type="checkbox" checked={blockOn} onchange={() => (cfg.off = { ...cfg.off, [host]: blockOn })} /> {T("Блокировать рекламу и трекеры", "Block ads and trackers")}</label>{/if}
          <p class="dim small">{T(`Всего заблокировано: ${blockedTotal}`, `Total blocked: ${blockedTotal}`)}</p>
        </div>
      {/if}
      {#if open === "ext"}
        <div class="pop" style={menuStyle} role="dialog" aria-label={T("Расширения", "Extensions")}>
          <div class="pop-h"><Icon name="puzzle-piece" size="18px" /><b>{T("Расширения", "Extensions")}</b></div>
          <label class="ex"><span class="ex-i"><Icon name="moon" size="16px" /></span><span><b>Dark Mode</b><small>Firefox Add-ons</small></span><input type="checkbox" bind:checked={cfg.ext.dark} /></label>
          <label class="ex"><span class="ex-i"><Icon name="text-t" size="16px" /></span><span><b>Word Counter</b><small>Chrome Web Store</small></span><input type="checkbox" bind:checked={cfg.ext.words} /></label>
          <p class="dim small">{T("Orion запускает расширения Chrome и Firefox на движке WebKit.", "Orion runs Chrome and Firefox extensions on WebKit.")}</p>
        </div>
      {/if}
      {#if open === "words"}
        <div class="pop" style={menuStyle} role="dialog" aria-label="Word Counter">
          <div class="pop-h"><Icon name="text-t" size="18px" /><b>Word Counter</b></div>
          <p class="big">{words}</p><p class="dim">{T(`слов, около ${Math.max(1, Math.round(words / 200))} мин чтения`, `words, about ${Math.max(1, Math.round(words / 200))} min to read`)}</p>
        </div>
      {/if}
      {#if open === "summary"}
        <div class="pop wide" style="top:52px;right:12px" role="dialog" aria-label={T("Кратко", "Summary")}>
          <div class="pop-h"><Icon name="sparkle" size="18px" /><b>{T("Кратко о странице", "Page summary")}</b><span class="sp"></span><button class="tbb" onclick={() => (open = null)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="12px" /></button></div>
          <ul class="sum">{#each summaryOf(sim.page?.html ?? "", 4) as s, i (i)}<li>{s}</li>{/each}</ul>
          <p class="dim small">{T("Ключевые предложения взяты из текста страницы.", "Key sentences taken from the page text.")}</p>
        </div>
      {/if}
      {#if hoverTab >= 0 && sim.tabs[hoverTab] && !open}
        {@const t = sim.tabs[hoverTab]}
        <div class="tip" style={hoverStyle}><b>{titleOf(t)}</b><span>{hostOf(t.h[t.i] ?? "") || T("Новая вкладка", "New Tab")}</span><span class="mem">{suspended.includes(t.id) ? T("Усыплена, 4 МБ", "Suspended, 4 MB") : T(`Память: ${memOf(t)} МБ`, `Memory: ${memOf(t)} MB`)}</span></div>
      {/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
    <WkDockTile {sim} {b} {win} />
  {:else}
    <!-- Orion for iPhone: page first, address bar and toolbar at the bottom -->
    <div class="ios">
      {@render pagePane()}
      <div class="ios-bottom">
        {@render field()}
        <div class="ios-tb">
          <button onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="caret-left" size="22px" /></button>
          <button onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="caret-right" size="22px" /></button>
          <button class="shield" data-wkm-anchor onclick={(e) => pop("shield-m", e)} aria-label={T("Блокировщик", "Blocker")}><Icon name="shield-check" size="20px" />{#if trackers.length && blockOn}<i>{trackers.length}</i>{/if}</button>
          <button onclick={() => (overview = !overview)} aria-label={T("Вкладки", "Tabs")}><span class="tabs-n">{sim.tabs.length}</span></button>
          <button data-wkm-anchor onclick={(e) => pop("more-m", e)} aria-label={T("Ещё", "More")}><Icon name="dots-three" size="22px" /></button>
        </div>
      </div>
      {#if overview}
        <div class="ov" role="dialog" aria-label={T("Вкладки", "Tabs")}>
          <div class="ov-h"><b>{T(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}</b><span class="sp"></span><button class="tbb" onclick={() => { sim.newTab(); overview = false; }} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="18px" /></button><button class="done" onclick={() => (overview = false)}>{T("Готово", "Done")}</button></div>
          <div class="ov-g">
            {#each sim.tabs as t, i (t.id)}
              <div class="ov-c" class:on={i === sim.ti}>
                <button class="ov-p" onclick={() => { sim.switchTab(i); overview = false; }} aria-label={titleOf(t)}><WkThumb {sim} tab={t} scale={0.22} /></button>
                <div class="ov-t">{@render favicon(t.h[t.i], t.title)}<span>{titleOf(t)}</span><button onclick={() => sim.closeTab(i)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="12px" /></button></div>
              </div>
            {/each}
          </div>
        </div>
      {/if}
      {#if open === "more-m"}<WkMenu items={moreMenu.filter((m) => !m.items)} variant="mac" style="left:10px;right:10px;bottom:118px;max-width:none" onclose={() => (open = null)} />{/if}
      {#if open === "shield-m"}<WkMenu items={[{ label: T(`Заблокировано: ${blockOn ? trackers.length : 0}`, `Blocked: ${blockOn ? trackers.length : 0}`), header: true }, ...trackers.map(([d]) => ({ label: d, icon: "prohibit", disabled: true })), { label: "", sep: true }, ...tweakMenu.slice(3)]} variant="mac" style="left:10px;right:10px;bottom:118px;max-width:none" onclose={() => (open = null)} />{/if}
      {#if open === "summary"}
        <div class="pop wide" style="left:10px;right:10px;bottom:118px" role="dialog" aria-label={T("Кратко", "Summary")}>
          <div class="pop-h"><Icon name="sparkle" size="18px" /><b>{T("Кратко о странице", "Page summary")}</b><span class="sp"></span><button class="tbb" onclick={() => (open = null)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="12px" /></button></div>
          <ul class="sum">{#each summaryOf(sim.page?.html ?? "", 3) as s, i (i)}<li>{s}</li>{/each}</ul>
        </div>
      {/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
  {/if}
</div>

<style>
  .or { --ink: #1d1d1f; --dim: #8a8a8e; --bar: #f2f2f4; --tabbar: #e6e6ea; --tab: #fbfbfc; --line: rgba(0, 0, 0, .1); --field: #fff; --acc: #5e5ce6; --hov: rgba(0, 0, 0, .06);
    position: relative; width: 100%; height: 100%; color: var(--ink); font: 13px/1.25 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; }
  .or[data-dark="true"] { --ink: #ececf0; --dim: #9b9ba3; --bar: #2a2a2e; --tabbar: #222226; --tab: #38383d; --line: rgba(255, 255, 255, .09); --field: #1c1c20; --hov: rgba(255, 255, 255, .08); }
  .win { position: absolute; inset: 0; display: flex; overflow: hidden; border-radius: 14px; background: var(--bar); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; transform-origin: 50% 100%; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 900; border-radius: 0; }
  .main { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .sp { flex: 1; min-width: 4px; }
  .chrome { flex: none; background: var(--bar); position: relative; z-index: 5; transition: transform .2s; }
  .chrome.float { position: absolute; left: 0; right: 0; top: 0; box-shadow: 0 8px 24px -10px rgba(0, 0, 0, .4); }
  .chrome.hidden { transform: translateY(-100%); }
  .hot { position: absolute; left: 0; right: 0; top: 0; height: 8px; z-index: 6; }
  .focus-x { position: absolute; right: 12px; bottom: -30px; height: 24px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--acc); color: #fff; font: 500 12px/1 inherit; font-family: inherit; cursor: pointer; }
  .tb { height: 44px; display: flex; align-items: center; gap: 2px; padding: 0 8px 0 12px; }
  .tbb { position: relative; height: 28px; min-width: 28px; padding: 0 5px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: var(--ink); cursor: default; flex: none; }
  .tbb:hover:not(:disabled) { background: var(--hov); }
  .tbb:disabled { opacity: .3; }
  .tbb.ext.on { color: var(--acc); }
  .tbb.aa { display: inline-flex; align-items: baseline; justify-content: center; align-content: center; font-size: 14px; font-weight: 600; line-height: 28px; } .aa small { font-size: 10px; }
  .shield { color: #2f9e5b; } .shield.off { color: var(--dim); }
  .shield i { position: absolute; right: -1px; top: 0; min-width: 13px; height: 13px; padding: 0 3px; border-radius: 7px; background: var(--acc); color: #fff; font: 700 9px/13px inherit; font-family: inherit; font-style: normal; }
  .url { position: relative; flex: 0 1 560px; min-width: 160px; height: 30px; display: flex; align-items: center; padding: 0 4px; border-radius: 8px; background: var(--field); box-shadow: 0 0 0 .5px var(--line); }
  .url.editing { box-shadow: 0 0 0 3px color-mix(in srgb, var(--acc) 40%, transparent); }
  .url input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; color: inherit; font: 13px/1 inherit; font-family: inherit; padding: 0 6px; }
  .url input.centered { text-align: center; }
  .url input::placeholder { color: var(--dim); text-align: center; }
  .u-ic { width: 24px; height: 24px; border: 0; border-radius: 5px; background: none; color: var(--dim); display: grid; place-items: center; flex: none; cursor: default; }
  .u-ic:hover, .u-ic.on { color: var(--acc); background: var(--hov); }
  .prog { position: absolute; left: 6px; bottom: 1px; height: 2px; background: var(--acc); border-radius: 2px; max-width: calc(100% - 12px); }
  .sugs { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 30; padding: 5px; border-radius: 10px; background: var(--field); box-shadow: 0 0 0 .5px var(--line), 0 14px 34px -10px rgba(0, 0, 0, .35); }
  .sugs button { width: 100%; display: flex; align-items: center; gap: 9px; height: 28px; padding: 0 8px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; cursor: default; }
  .sugs button.on { background: var(--acc); color: #fff; }
  .sugs small { color: var(--dim); } .sugs button.on small { color: #fff; }
  .sg-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fi { width: 16px; height: 16px; flex: none; border-radius: 4px; display: grid; place-items: center; background: var(--c); color: #fff; font: 700 9.5px/1 -apple-system, Inter, sans-serif; }
  .fi-new { background: var(--dim); }
  .tabs { display: flex; gap: 1px; height: 30px; background: var(--tabbar); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .tab { position: relative; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 0 26px 0 10px; color: var(--dim); cursor: default; }
  .tab.ht { flex: 1 1 0; justify-content: center; }
  .tab.ht.on { background: var(--tab); color: var(--ink); }
  .tab.ht:hover:not(.on) { background: var(--hov); }
  .tab.zz { opacity: .6; }
  .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx { position: absolute; right: 5px; width: 16px; height: 16px; border: 0; border-radius: 4px; display: grid; place-items: center; background: none; color: var(--dim); opacity: 0; cursor: default; }
  .tab:hover .tx, .tab.on .tx { opacity: 1; }
  .tx:hover { background: var(--hov); color: var(--ink); }
  .ctabs { flex: 1; min-width: 0; display: flex; gap: 4px; align-items: center; margin: 0 4px; }
  .ctab-on { flex: 3 1 300px; display: flex; min-width: 160px; } .ctab-on .url { flex: 1; }
  .tab.ct { flex: 1 1 120px; height: 28px; border-radius: 7px; background: var(--hov); }
  .tab.ct:hover { background: color-mix(in srgb, var(--ink) 12%, transparent); }
  .vt { width: 230px; flex: none; display: flex; flex-direction: column; background: var(--tabbar); border-right: 1px solid var(--line); }
  .vt-top { height: 44px; display: flex; align-items: center; padding: 0 6px 0 12px; }
  .vt-list { flex: 1; overflow: auto; padding: 4px 8px; display: grid; gap: 2px; align-content: start; }
  .tab.vtab { height: 30px; border-radius: 7px; }
  .tab.vtab.on { background: var(--tab); color: var(--ink); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
  .tab.vtab:hover:not(.on) { background: var(--hov); }
  .vt-new { margin: 8px; height: 30px; display: flex; align-items: center; gap: 8px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: var(--dim); font: inherit; cursor: default; }
  .vt-new:hover { background: var(--hov); color: var(--ink); }
  .side-open { position: absolute; left: 6px; top: 50%; z-index: 4; width: 22px; height: 44px; border: 0; border-radius: 6px; background: var(--bar); color: var(--dim); box-shadow: 0 0 0 .5px var(--line); cursor: pointer; display: grid; place-items: center; }
  .page { position: relative; flex: 1; min-height: 0; background: #fff; }
  .or[data-dark="true"] .page { background: #1c1c1e; }
  .page.dark-ext :global(.vp) { filter: invert(.92) hue-rotate(180deg); }
  .page.dark-ext :global(.vp img) { filter: invert(1) hue-rotate(180deg); }
  .find { flex: none; display: flex; align-items: center; gap: 6px; padding: 5px 12px; background: var(--bar); border-bottom: 1px solid var(--line); color: var(--dim); }
  .find input { flex: 0 1 260px; height: 24px; border: 0; border-radius: 6px; padding: 0 8px; background: var(--field); color: var(--ink); font: inherit; box-shadow: 0 0 0 .5px var(--line); outline: 0; }
  .find button { height: 24px; min-width: 26px; border: 0; border-radius: 6px; background: var(--hov); color: var(--ink); font: inherit; display: grid; place-items: center; padding: 0 8px; cursor: pointer; }
  .find button:disabled { opacity: .4; }
  .nt { height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 11vh 24px 40px; background: var(--bar); gap: 22px; }
  .nt :global(.nt-mk) { --s: 54px; box-shadow: 0 10px 26px -10px var(--acc); }
  .nt-s { width: min(560px, 100%); height: 42px; display: flex; align-items: center; gap: 10px; padding: 0 16px; border-radius: 12px; background: var(--field); color: var(--dim); box-shadow: 0 0 0 .5px var(--line), 0 6px 18px -10px rgba(0, 0, 0, .3); }
  .nt-s input { flex: 1; border: 0; outline: 0; background: none; color: var(--ink); font: 15px/1 inherit; font-family: inherit; }
  .nt-grid { width: min(640px, 100%); display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 16px 8px; }
  .nt-grid button { display: grid; justify-items: center; gap: 7px; border: 0; background: none; color: var(--ink); font: 12px/1.2 inherit; font-family: inherit; cursor: pointer; min-width: 0; }
  .nt-grid button span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nt-i { width: 60px; height: 60px; border-radius: 14px; display: grid; place-items: center; background: var(--field); color: var(--c); font: 700 26px/1 -apple-system, Inter, sans-serif; box-shadow: 0 0 0 .5px var(--line), 0 2px 6px rgba(0, 0, 0, .08); }
  .nt-grid button:hover .nt-i { box-shadow: 0 0 0 2px var(--acc); }
  .nt-note { display: flex; gap: 6px; align-items: center; color: var(--dim); font-size: 12px; margin: 0; }
  .ov { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--tabbar); animation: fade .18s; }
  @keyframes fade { from { opacity: 0; } }
  .ov-h { height: 48px; display: flex; align-items: center; gap: 8px; padding: 0 14px; flex: none; }
  .ov-h b { font-size: 15px; }
  .done { height: 26px; padding: 0 14px; border: 0; border-radius: 7px; background: var(--acc); color: #fff; font: 500 13px/1 inherit; font-family: inherit; cursor: pointer; }
  .ov-g { flex: 1; overflow: auto; padding: 6px 20px 30px; display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px; align-content: start; }
  .ov-c { display: grid; gap: 6px; }
  .ov-p { aspect-ratio: 4 / 3; border: 0; padding: 0; border-radius: 10px; overflow: hidden; cursor: pointer; box-shadow: 0 0 0 .5px var(--line), 0 6px 16px -8px rgba(0, 0, 0, .3); }
  .ov-c.on .ov-p { box-shadow: 0 0 0 3px var(--acc); }
  .ov-t { display: flex; align-items: center; gap: 6px; font-size: 12px; min-width: 0; }
  .ov-t span:not(.fi) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ov-t button { width: 20px; height: 20px; border: 0; border-radius: 50%; background: var(--hov); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .pop { position: absolute; z-index: 60; width: 280px; padding: 12px 14px; border-radius: 12px; background: var(--field); color: var(--ink); box-shadow: 0 0 0 .5px var(--line), 0 14px 34px -8px rgba(0, 0, 0, .35); display: grid; gap: 8px; }
  .pop.wide { width: min(420px, 90%); }
  .pop p { margin: 0; }
  .pop-h { display: flex; align-items: center; gap: 8px; }
  .pop-h :global(svg) { color: var(--acc); }
  .pop ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; max-height: 180px; overflow: auto; }
  .pop li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 8px; border-radius: 6px; background: var(--hov); }
  .pop li small { color: var(--dim); }
  .pop .sum li { display: list-item; list-style: disc inside; background: none; padding: 2px 0; line-height: 1.45; }
  .dim { color: var(--dim); } .small { font-size: 11.5px; }
  .big { font: 700 30px/1 inherit; font-family: inherit; }
  .sw, .ex { display: flex; align-items: center; gap: 10px; }
  .sw input, .ex input { accent-color: var(--acc); }
  .ex { padding: 6px 0; border-top: 1px solid var(--line); }
  .ex > span:nth-child(2) { flex: 1; display: grid; }
  .ex small { color: var(--dim); }
  .ex-i { width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: color-mix(in srgb, var(--acc) 15%, transparent); color: var(--acc); }
  .tip { position: absolute; z-index: 50; display: grid; gap: 2px; padding: 8px 10px; border-radius: 9px; background: var(--field); box-shadow: 0 0 0 .5px var(--line), 0 10px 24px -8px rgba(0, 0, 0, .35); max-width: 260px; pointer-events: none; font-size: 12px; }
  .tip b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tip span { color: var(--dim); }
  .tip .mem { color: var(--acc); font-weight: 600; }
  .spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid rgba(127, 127, 127, .3); border-top-color: var(--acc); animation: spin .8s linear infinite; flex: none; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .toast { position: absolute; top: 56px; left: 50%; transform: translateX(-50%); z-index: 90; padding: 7px 14px; border-radius: 999px; background: rgba(30, 30, 34, .88); color: #fff; white-space: nowrap; }
  .main :global(.dlg), .ios :global(.dlg) { --dlg-accent: #5e5ce6; }
  /* iOS */
  .ios { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bar); }
  .ios .page { flex: 1; }
  .ios-bottom { flex: none; padding: 8px 10px 6px; background: var(--bar); border-top: 1px solid var(--line); display: grid; gap: 6px; }
  .ios-bottom .url { flex: none; height: 42px; min-width: 0; border-radius: 12px; }
  .ios-bottom .url input { font-size: 16px; }
  .ios-bottom .sugs { top: auto; bottom: calc(100% + 6px); }
  .ios-bottom .sugs button { height: 40px; }
  .ios-tb { display: flex; justify-content: space-around; }
  .ios-tb button { position: relative; width: 48px; height: 44px; border: 0; background: none; color: var(--acc); display: grid; place-items: center; }
  .ios-tb button:disabled { opacity: .3; }
  .ios-tb .shield { color: #2f9e5b; }
  .tabs-n { width: 22px; height: 22px; border: 2px solid currentColor; border-radius: 6px; display: grid; place-items: center; font: 700 11px/1 inherit; font-family: inherit; }
  .ios .ov-g { grid-template-columns: 1fr 1fr; padding: 6px 12px 30px; gap: 12px; }
  .ios .ov-p { aspect-ratio: 3 / 4; }
  .ios .tbb { min-width: 40px; height: 40px; }
  .ios .toast { top: 20px; }
</style>
