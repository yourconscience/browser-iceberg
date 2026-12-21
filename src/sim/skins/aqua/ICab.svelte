<!--
  iCab 3 on Mac OS X 10.4 (2006), the last iCab with its own engine: pinstriped window, round grey
  buttons with labels, Source, Hotlist and Print, the Location field, and the smiley that judges the
  page's HTML (a click opens the Error Report, a double-click there shows the line in the source).
  Filters (Control-click a picture, site rules in the Filter Manager), kiosk mode (Command-K
  leaves it), the Link Manager, the Hotlist and working offline all work. Drawn after the 2005
  screenshots on icab.de; pictures made for this site.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { SEP, savePage, printPage, copySelection, findDialog, type Menu, type MenuItem } from "$sim/parts/menus";
  import { adFor } from "$sim/skins/gecko/gecko.svelte";
  import { aqua, cmd, isCmd, hostOf, isWeb } from "./aqua.svelte";
  import { IC, smiley, check, type Flavour } from "./icab";
  import { POPUP_SITES, FEED_SITES } from "./camino";
  import AquaWin from "./parts/AquaWin.svelte";
  import AquaMenu from "./parts/AquaMenu.svelte";
  import AquaPanel from "./parts/AquaPanel.svelte";
  import IcReport from "./parts/IcReport.svelte";
  import IcSource from "./parts/IcSource.svelte";
  import IcLinks from "./parts/IcLinks.svelte";
  import IcFilters, { type Filters } from "./parts/IcFilters.svelte";
  import "./aqua.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  // ---------- settings ----------
  interface Cfg { home: string; flavour: Flavour; smiley: boolean; js: boolean; popups: boolean; toolbar: boolean; bmbar: boolean; status: boolean }
  const DEF: Cfg = { home: "home.ice/", flavour: "transitional", smiley: true, js: true, popups: true, toolbar: true, bmbar: true, status: true };
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ ...DEF, ...sim.getState("cfg", {}) });
  function set(p: Partial<Cfg>, reload = false) { Object.assign(cfg, p); sim.setState("cfg", $state.snapshot(cfg)); sim.homeUrl = cfg.home; if (reload) sim.reload(); }
  // svelte-ignore state_referenced_locally
  sim.start = cfg.home;
  // svelte-ignore state_referenced_locally
  sim.homeUrl = cfg.home;
  // svelte-ignore state_referenced_locally
  let filters = $state<Filters>(sim.getState("filters", { images: [], sites: {} }));
  function setFilters(f: Filters) { filters = f; sim.setState("filters", $state.snapshot(filters)); sim.reload(); }

  // ---------- loading: offline mode, kiosk limits and site rules apply before a page loads ----------
  let offline = $state(false);
  let kioskHost = $state<string | null>(null);
  // svelte-ignore state_referenced_locally
  const baseLoad = sim.load.bind(sim);
  function drop() { const t = sim.tab; if (t && t.i > 0) { t.h.splice(t.i, 1); t.i--; } }
  // svelte-ignore state_referenced_locally
  sim.load = () => {
    const u = sim.url, h = hostOf(u);
    if (aqua.kiosk && kioskHost && isWeb(u) && h !== kioskHost) {
      drop();
      sim.alert(T(`В режиме киоска можно открывать только страницы ${kioskHost}.`, `In kiosk mode only pages on ${kioskHost} can be opened.`), { title: "iCab", icon: "warn" });
      return;
    }
    if (offline && isWeb(u) && !sim.visits.some((v) => v.url === u)) {
      sim.confirm(T("Этой страницы нет в кэше, а iCab работает без сети. Подключиться?", "This page is not in the cache and iCab is offline. Go online?"), () => { offline = false; baseLoad(); },
        { title: "iCab", icon: "question", buttons: [{ label: T("Подключиться", "Go Online"), primary: true, act: () => { offline = false; baseLoad(); } }, { label: T("Остаться без сети", "Stay Offline"), act: drop }] });
      return;
    }
    const r = filters.sites[h];
    sim.capsOverride = { ...(r?.img ? { img: 0 } : {}), ...(r?.js || !cfg.js ? { js: 0 } : {}) };
    baseLoad();
  };

  // ---------- the page as iCab got it: filtered pictures, the smiley's verdict, pop-ups ----------
  // The page as received is kept on the page itself: the checker reads it, not the filtered copy.
  type Got = Page & { icOrig?: string };
  $effect(() => {
    const tab = sim.tab, p = sim.page as Got | null, url = sim.url;
    if (!tab || !p || tab.busy || p.icOrig !== undefined) return;
    const host = hostOf(url);
    const mine = filters.images.filter((f) => f.host === host).map((f) => f.alt);
    const html = mine.length ? p.html.replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/g, (m, alt) => (mine.includes(alt) ? "" : m)) : p.html;
    const np: Got = { ...p, html, icOrig: p.html };
    tab.page = np;
    if (isWeb(url) && POPUP_SITES.includes(host)) {
      const rule = filters.sites[host];
      const block = rule ? rule.pop : cfg.popups;
      if (block) { blockedNote = T(`iCab не открыл всплывающее окно сайта ${host}.`, `iCab did not open a pop-up window from ${host}.`); setTimeout(() => (blockedNote = ""), 4000); }
      else popup = { host, html: adFor(url, sim.lang) ?? "" };
    }
  });
  const source = $derived(sim.page ? (sim.page as Got).icOrig ?? sim.page.html : "");
  const problems = $derived(isWeb(sim.url) && sim.page && sim.page.kind !== "error" ? check(source, cfg.flavour) : []);
  const valid = $derived(!problems.some((p) => p.kind === "error"));
  let blockedNote = $state("");
  let popup = $state<{ host: string; html: string } | null>(null);

  // ---------- windows ----------
  type Win = "report" | "source" | "links" | "filters" | "hotlist" | "prefs" | "about" | "kiosk" | "feed" | null;
  let win = $state<Win>(null);
  let srcLine = $state(0);
  const R = $state({
    report: { x: 330, y: 80, w: 620, h: 420 }, source: { x: 380, y: 110, w: 640, h: 440 }, links: { x: 260, y: 70, w: 760, h: 480 },
    filters: { x: 400, y: 100, w: 480, h: 380 }, hotlist: { x: 420, y: 90, w: 420, h: 400 }, prefs: { x: 400, y: 90, w: 480, h: 380 },
    about: { x: 480, y: 140, w: 320, h: 260 }, kiosk: { x: 420, y: 150, w: 440, h: 300 }, feed: { x: 460, y: 110, w: 420, h: 400 }, pop: { x: 760, y: 160, w: 300, h: 190 },
  });
  function showSource(line = 0) { srcLine = line; win = "source"; }
  let hsel = $state<string | null>(null);
  let kioskOnly = $state(false);
  function startKiosk() { kioskHost = kioskOnly && isWeb(sim.url) ? hostOf(sim.url) : null; win = null; aqua.kiosk = true; }
  function endKiosk() { aqua.kiosk = false; kioskHost = null; }
  const feedItems = $derived.by(() => {
    if (win !== "feed") return [];
    const d = new DOMParser().parseFromString(sim.page?.html ?? "", "text/html");
    return [...d.querySelectorAll("li")].map((li) => ({ t: (li.textContent ?? "").trim(), u: li.querySelector("a")?.getAttribute("href") ?? "" })).filter((x) => x.t).slice(0, 30);
  });

  // ---------- location ----------
  let loc = $state("");
  let typing = $state(false);
  let locEl = $state<HTMLInputElement>();
  $effect(() => { const u = sim.url; if (!typing) loc = display(u, false); });
  const sugg = $derived(typing && loc.trim() ? [...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()].filter((v) => v.url.includes(loc.trim().replace(/^https?:\/\//, "").toLowerCase())).slice(0, 6) : []);
  function go(e?: Event) { e?.preventDefault(); typing = false; if (loc.trim()) sim.go(loc.trim()); locEl?.blur(); }

  // ---------- menus ----------
  let pm = $state<{ items: MenuItem[]; x: number; y: number } | null>(null);
  let root = $state<HTMLDivElement>();
  function popAt(e: MouseEvent, items: MenuItem[]) {
    e.preventDefault();
    const r = root!.getBoundingClientRect(), k = r.width / root!.offsetWidth || 1;
    pm = { items, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  function context(e: MouseEvent) {
    const el = e.target as Element;
    if (!el.closest(".vp") || el.closest("input, textarea")) return;
    const img = el.closest("img") as HTMLImageElement | null, a = el.closest("a[href]") as HTMLAnchorElement | null, href = a?.getAttribute("href");
    const items: MenuItem[] = [];
    if (img) items.push({ label: T("Фильтровать эту картинку", "Filter This Image"), act: () => setFilters({ ...filters, images: [...filters.images, { alt: img.getAttribute("alt") || "[IMG]", host: hostOf(sim.url) }] }) }, SEP);
    if (href && !/^https?:/.test(href)) items.push({ label: T("Открыть в новой вкладке", "Open Link in New Tab"), act: () => sim.newTab(href) }, { label: T("Добавить ссылку в Hotlist", "Add Link to Hotlist"), act: () => { const u = normalize(href) ?? href; if (!sim.isBookmarked(u)) sim.toggleBookmark(u, a?.textContent?.trim() || u); } }, SEP);
    items.push({ label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, SEP,
      { label: T("Отчёт об ошибках", "Error Report"), disabled: !isWeb(sim.url), act: () => (win = "report") }, { label: T("Исходный код", "Source"), disabled: !isWeb(sim.url), act: () => showSource() }, { label: T("Менеджер ссылок", "Link Manager"), act: () => (win = "links") });
    popAt(e, items);
  }
  const app = $derived<MenuItem[]>([
    { label: T("О программе iCab", "About iCab"), act: () => (win = "about") },
    SEP,
    { label: T("Настройки...", "Preferences..."), key: cmd(","), act: () => (win = "prefs") },
    SEP,
    { label: T("Скрыть iCab", "Hide iCab"), key: cmd("H"), act: () => (aqua.hidden = true) },
    { label: T("Показать все", "Show All"), disabled: !aqua.hidden && !aqua.min, act: () => aqua.show() },
    SEP,
    { label: T("Завершить iCab", "Quit iCab"), key: cmd("Q"), act: () => sim.exit() },
  ]);
  const menus = $derived<Menu[]>([
    { label: T("Файл", "File"), items: [
      { label: T("Новая вкладка", "New Tab"), key: cmd("T"), act: () => sim.newTab(cfg.home) },
      { label: T("Открыть адрес...", "Open Location..."), key: cmd("L"), act: () => locEl?.select() },
      SEP,
      { label: T("Закрыть", "Close"), key: cmd("W"), act: () => (sim.tabs.length > 1 ? sim.closeTab() : sim.exit()) },
      { label: T("Сохранить как...", "Save As..."), key: cmd("S"), disabled: !isWeb(sim.url), act: () => savePage(sim) },
      SEP,
      { label: T("Работать без сети", "Work Offline"), checked: offline, act: () => (offline = !offline) },
      SEP,
      { label: T("Напечатать...", "Print..."), key: cmd("P"), disabled: !isWeb(sim.url), act: () => printPage(sim) },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Отменить", "Undo"), key: cmd("Z"), disabled: true }, SEP,
      { label: T("Копировать", "Copy"), key: cmd("C"), act: copySelection },
      { label: T("Выделить все", "Select All"), key: cmd("A"), act: () => sim.selectAll() }, SEP,
      { label: T("Найти...", "Find..."), key: cmd("F"), act: () => findDialog(sim) },
      { label: T("Найти далее", "Find Again"), key: cmd("G"), disabled: !sim.find?.count, act: () => sim.findStep(1) },
    ] },
    { label: T("Вид", "View"), items: [
      { label: T("Панель инструментов", "Toolbar"), checked: cfg.toolbar, act: () => set({ toolbar: !cfg.toolbar }) },
      { label: T("Панель закладок", "Bookmarks Bar"), checked: cfg.bmbar, act: () => set({ bmbar: !cfg.bmbar }) },
      { label: T("Строка состояния", "Status Bar"), checked: cfg.status, act: () => set({ status: !cfg.status }) },
      SEP,
      { label: T("Крупнее", "Larger Text"), key: cmd("+"), act: () => sim.zoomIn() },
      { label: T("Мельче", "Smaller Text"), key: cmd("−"), act: () => sim.zoomOut() },
      { label: T("Обычный размер", "Normal Text"), disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
      SEP,
      { label: T("Исходный код", "Source"), key: cmd("U"), disabled: !isWeb(sim.url), act: () => showSource() },
      { label: T("Отчёт об ошибках", "Error Report"), key: cmd("E", { alt: true }), disabled: !isWeb(sim.url), act: () => (win = "report") },
    ] },
    { label: T("Переход", "Go"), items: [
      { label: T("Назад", "Back"), key: cmd("["), disabled: !sim.canBack, act: () => sim.back() },
      { label: T("Вперёд", "Forward"), key: cmd("]"), disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: T("Домой", "Home"), key: cmd("H", { shift: true }), act: () => sim.home() },
      { label: T("Обновить", "Reload"), key: cmd("R"), act: () => sim.reload() },
      { label: T("Остановить", "Stop"), key: cmd("."), disabled: !sim.tab?.busy, act: () => sim.stop() },
      SEP,
      ...[...sim.visits].reverse().slice(0, 10).map((v): MenuItem => ({ label: v.title || display(v.url, false), act: () => sim.go(v.url) })),
    ] },
    { label: "Hotlist", items: [
      { label: T("Добавить в Hotlist", "Add to Hotlist"), key: cmd("D"), disabled: !isWeb(sim.url) || sim.isBookmarked(), act: () => sim.toggleBookmark() },
      { label: T("Показать Hotlist", "Show Hotlist"), key: cmd("B"), act: () => (win = "hotlist") },
      SEP,
      ...sim.bookmarks.map((x): MenuItem => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: T("Инструменты", "Tools"), items: [
      { label: T("Отчёт об ошибках", "Error Report"), disabled: !isWeb(sim.url), act: () => (win = "report") },
      { label: T("Менеджер ссылок", "Link Manager"), act: () => (win = "links") },
      { label: T("Менеджер фильтров", "Filter Manager"), act: () => (win = "filters") },
      SEP,
      { label: T("Режим киоска...", "Kiosk Mode..."), key: cmd("K"), act: () => (win = "kiosk") },
      { label: T("Работать без сети", "Work Offline"), checked: offline, act: () => (offline = !offline) },
    ] },
    { label: T("Окно", "Window"), items: [
      { label: T("Убрать в Dock", "Minimize"), key: cmd("M"), act: () => (aqua.min = true) },
      { label: T("Изменить масштаб", "Zoom"), act: () => (aqua.zoomed = !aqua.zoomed) },
      SEP,
      ...sim.tabs.map((t, i): MenuItem => ({ label: t.title || display(t.h[t.i] ?? "", false), checked: i === sim.ti, act: () => sim.switchTab(i) })),
    ] },
    { label: T("Справка", "Help"), items: [
      { label: T("Справка iCab", "iCab Help"), act: () => sim.go("wiki.ice/icab") },
      { label: T("Древо браузеров", "Browser family tree"), act: () => sim.go("wiki.ice/tree") },
      SEP,
      { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);
  $effect(() => { aqua.app = aqua.kiosk ? [] : app; aqua.menus = aqua.kiosk ? [] : menus; });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    if (e.key === "Escape") {
      if (pm) { pm = null; return true; }
      if (win) { win = null; return true; }
      if (popup) { popup = null; return true; }
      if (aqua.kiosk) return true;
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (!isCmd(e)) return false;
    const k = e.key.toLowerCase();
    if (k === "k") { if (aqua.kiosk) endKiosk(); else win = "kiosk"; return true; }
    if (aqua.kiosk) return true;
    if (typingNow && ["a", "c", "v", "x", "z"].includes(k)) return false;
    const map: Record<string, () => void> = e.shiftKey ? { h: () => sim.home() } : {
      t: () => sim.newTab(cfg.home), l: () => locEl?.select(), w: () => (sim.tabs.length > 1 ? sim.closeTab() : sim.exit()), r: () => sim.reload(), ".": () => sim.stop(), "[": () => sim.back(), "]": () => sim.fwd(),
      d: () => isWeb(sim.url) && !sim.isBookmarked() && sim.toggleBookmark(), b: () => (win = "hotlist"), f: () => findDialog(sim), g: () => sim.findStep(1), u: () => isWeb(sim.url) && showSource(), ",": () => (win = "prefs"),
      q: () => sim.exit(), m: () => (aqua.min = true), h: () => (aqua.hidden = true), "=": () => sim.zoomIn(), "+": () => sim.zoomIn(), "-": () => sim.zoomOut(), p: () => printPage(sim), s: () => isWeb(sim.url) && savePage(sim),
    };
    if (map[k]) { map[k](); return true; }
    return false;
  };

  const status = $derived(blockedNote || sim.status || (sim.tab?.busy ? `${T("Загрузка", "Loading")} ${display(sim.url, false)} (${Math.round((sim.tab.progress ?? 0) * 100)}%)` : offline ? T("Без сети", "Offline") : sim.page ? T("Готово", "Done") : ""));
  const feedHere = $derived(isWeb(sim.url) && FEED_SITES.includes(hostOf(sim.url)) && !sim.tab?.busy);
</script>

{#snippet tb(icon: string, label: string, act: () => void, dis = false)}
  <button class="tbb" disabled={dis} aria-label={label} title={label} onclick={act}><span class="ti">{@html icon}</span>{#if !compact}<span class="tl">{label}</span>{/if}</button>
{/snippet}
{#snippet smile()}
  {#if cfg.smiley}<button class="smile" title={valid ? T("HTML без ошибок", "The HTML is valid") : T(`Ошибок в HTML: ${problems.filter((p) => p.kind === "error").length}`, `HTML errors: ${problems.filter((p) => p.kind === "error").length}`)} aria-label={T("Отчёт об ошибках", "Error report")} disabled={!isWeb(sim.url) || !!sim.tab?.busy} onclick={() => (win = "report")}>{@html smiley(valid)}</button>{/if}
{/snippet}
{#snippet page()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="page aq-sb" oncontextmenu={context}><Viewport {sim} ua="modern" class="aq-sb" /></div>
{/snippet}

<div class="ic aq" class:compact class:graphite={aqua.graphite} bind:this={root}>
  {#if aqua.kiosk}
    <div class="kiosk">
      <div class="kbar">
        <button class="kb" disabled={!sim.canBack} onclick={() => sim.back()}>{@html IC.back}<span>{T("Назад", "Back")}</span></button>
        <button class="kb" disabled={!sim.canFwd} onclick={() => sim.fwd()}>{@html IC.fwd}<span>{T("Вперёд", "Forward")}</span></button>
        <button class="kb" onclick={() => sim.home()}>{@html IC.reload.replace(/<path[\s\S]*<\/svg>/, '<path d="M7 14l6-5.5 6 5.5M9 13v5.5h8V13" fill="none" stroke="#333" stroke-width="1.6"/></svg>')}<span>{T("Домой", "Home")}</span></button>
        <button class="kb" onclick={() => sim.reload()}>{@html IC.reload}<span>{T("Обновить", "Reload")}</span></button>
        <span class="kt">{sim.tab?.title ?? ""}</span>
        <button class="kk" title="⌘K" aria-label={T("Выйти из режима киоска (Command-K)", "Leave kiosk mode (Command-K)")} onclick={endKiosk}>{@html IC.key}<span>⌘K</span></button>
      </div>
      {@render page()}
    </div>
  {:else}
    <AquaWin title={sim.tab?.title || "iCab"} look="pinstripe" {compact} toolbarShown={cfg.toolbar} onclose={() => sim.exit()} ontoolbar={() => set({ toolbar: !cfg.toolbar })}>
      {#snippet toolbar()}
        <div class="bar" role="toolbar" aria-label={T("Панель инструментов", "Toolbar")}>
          {@render tb(IC.back, T("Назад", "Back"), () => sim.back(), !sim.canBack)}
          {@render tb(IC.fwd, T("Вперёд", "Forward"), () => sim.fwd(), !sim.canFwd)}
          {#if !compact || !sim.tab?.busy}{@render tb(IC.reload, T("Обновить", "Reload"), () => sim.reload(), !sim.url)}{/if}
          {#if !compact || sim.tab?.busy}{@render tb(IC.stop, T("Стоп", "Stop"), () => sim.stop(), !sim.tab?.busy)}{/if}
          {#if !compact}
            <i class="sep"></i>
            {@render tb(IC.source, T("Код", "Source"), () => showSource(), !isWeb(sim.url))}
            {@render tb(IC.hotlist, "Hotlist", () => (win = "hotlist"))}
            {@render tb(IC.print, T("Печать", "Print"), () => printPage(sim), !isWeb(sim.url))}
            <i class="sep"></i>
          {/if}
          <form class="locw" onsubmit={go}>
            <div class="loc"><span class="gl">{@html IC.globe}</span>
              <input bind:this={locEl} bind:value={loc} oninput={() => (typing = true)} onfocus={(e) => e.currentTarget.select()} onblur={() => setTimeout(() => (typing = false), 150)} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} />
              <button type="submit" class="gob" aria-label={T("Перейти", "Go")} title={T("Перейти", "Go")}>{@html IC.go}</button>
              {#if sugg.length}<div class="sug" role="listbox">{#each sugg as v (v.url)}<button type="button" role="option" aria-selected="false" onpointerdown={(e) => e.preventDefault()} onclick={() => { typing = false; sim.go(v.url); }}>{display(v.url, false)}</button>{/each}</div>{/if}
            </div>
            {#if !compact}<span class="tl">{T("Адрес", "Location")}</span>{/if}
          </form>
          {@render smile()}
        </div>
      {/snippet}

      {#if cfg.bmbar && !compact}
        <div class="bmb">{#each sim.bookmarks as x (x.url)}<button title={display(x.url, false)} onclick={() => sim.go(x.url)} oncontextmenu={(e) => popAt(e, [{ label: T("Открыть в новой вкладке", "Open in New Tab"), act: () => sim.newTab(x.url) }, { label: T("Удалить из Hotlist", "Remove from Hotlist"), act: () => sim.toggleBookmark(x.url) }])}><i></i>{x.title}</button>{/each}</div>
      {/if}
      {#if sim.tabs.length > 1}
        <div class="tabs" role="tablist">{#each sim.tabs as t, i (t.id)}<div class="tab" class:on={i === sim.ti} role="tab" aria-selected={i === sim.ti} tabindex="-1" onclick={() => sim.switchTab(i)} onkeydown={(e) => { if (e.key === "Enter") sim.switchTab(i); }}>
          <button class="tx" aria-label={T("Закрыть вкладку", "Close Tab")} onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }}>×</button><span>{t.busy ? T("Загрузка...", "Loading...") : t.title || display(t.h[t.i] ?? "", false)}</span></div>{/each}</div>
      {/if}
      {@render page()}
      {#if cfg.status && !compact}
        <div class="stb" role="status">
          <button class="net" class:off={offline} title={offline ? T("Без сети: нажмите, чтобы подключиться", "Offline: click to go online") : T("В сети: нажмите, чтобы работать без сети", "Online: click to work offline")} aria-label={T("Работать без сети", "Work Offline")} aria-pressed={offline} onclick={() => (offline = !offline)}>{@html IC.phone}</button>
          <span class="st">{status}</span>
          {#if feedHere}<button class="rss" aria-label={T("Лента", "Feed")} title={T("На странице есть лента", "This page has a feed")} onclick={() => (win = "feed")}>{@html IC.rss}</button>{/if}
        </div>
      {/if}
    </AquaWin>
  {/if}

  {#if win === "report"}<IcReport {sim} url={sim.url} {problems} flavour={cfg.flavour} {compact} rect={R.report} onflavour={(f) => set({ flavour: f })} onsource={showSource} onclose={() => (win = null)} />{/if}
  {#if win === "source"}<IcSource title={T("Код: ", "Source: ") + display(sim.url, false)} html={source} {problems} line={srcLine} {compact} rect={R.source} done={T("Готово", "Done")} onclose={() => (win = null)} />{/if}
  {#if win === "links"}<IcLinks {sim} {compact} rect={R.links} onclose={() => (win = null)} />{/if}
  {#if win === "filters"}<IcFilters {sim} {filters} host={isWeb(sim.url) ? hostOf(sim.url) : ""} {compact} rect={R.filters} onchange={setFilters} onclose={() => (win = null)} />{/if}
  {#if win === "hotlist"}
    <AquaPanel title="Hotlist" rect={R.hotlist} {compact} z={347} done={T("Готово", "Done")} onclose={() => (win = null)}>
      <div class="hl aq-list aq-sb" role="listbox" aria-label="Hotlist">{#each sim.bookmarks as x (x.url)}<button class="row" role="option" aria-selected={hsel === x.url} class:sel={hsel === x.url} onclick={() => (hsel = x.url)} ondblclick={() => sim.go(x.url)}><i class="dot"></i>{x.title}<small>{display(x.url, false)}</small></button>{:else}<p class="mut">{T("Hotlist пуст.", "The Hotlist is empty.")}</p>{/each}</div>
      <div class="hf"><button class="aq-btn" disabled={!isWeb(sim.url) || sim.isBookmarked()} onclick={() => sim.toggleBookmark()}>{T("Добавить страницу", "Add Page")}</button><button class="aq-btn" disabled={!hsel} onclick={() => { if (hsel) sim.toggleBookmark(hsel); hsel = null; }}>{T("Удалить", "Delete")}</button><button class="aq-btn def" disabled={!hsel} onclick={() => hsel && sim.go(hsel)}>{T("Открыть", "Open")}</button></div>
    </AquaPanel>
  {/if}
  {#if win === "prefs"}
    <AquaPanel title={T("Настройки iCab", "iCab Preferences")} rect={R.prefs} {compact} z={346} done={T("Готово", "Done")} onclose={() => (win = null)}>
      <div class="pf aq-sb">
        <label class="fl">{T("Домашняя страница:", "Home page:")} <input class="aq-field" value={display(cfg.home, false)} onchange={(e) => set({ home: e.currentTarget.value.trim().replace(/^https?:\/\//, "") || "home.ice/" })} /></label>
        <b>{T("Проверка HTML", "HTML check")}</b>
        <button class="aq-check radio" role="radio" aria-checked={cfg.flavour === "transitional"} onclick={() => set({ flavour: "transitional" })}><i></i>HTML 4.01 Transitional</button>
        <button class="aq-check radio" role="radio" aria-checked={cfg.flavour === "strict"} onclick={() => set({ flavour: "strict" })}><i></i>HTML 4.01 Strict</button>
        <button class="aq-check" role="checkbox" aria-checked={cfg.smiley} onclick={() => set({ smiley: !cfg.smiley })}><i></i>{T("Показывать смайлик в панели инструментов", "Show the smiley in the toolbar")}</button>
        <b>{T("Содержимое", "Content")}</b>
        <button class="aq-check" role="checkbox" aria-checked={cfg.js} onclick={() => set({ js: !cfg.js }, true)}><i></i>{T("Включить JavaScript", "Enable JavaScript")}</button>
        <button class="aq-check" role="checkbox" aria-checked={cfg.popups} onclick={() => set({ popups: !cfg.popups })}><i></i>{T("Не открывать всплывающие окна", "Prevent pop-up windows")}</button>
        <button class="aq-btn" onclick={() => (win = "filters")}>{T("Менеджер фильтров...", "Filter Manager...")}</button>
      </div>
    </AquaPanel>
  {/if}
  {#if win === "about"}
    <AquaPanel title={T("О программе iCab", "About iCab")} rect={R.about} {compact} z={365} done={T("Готово", "Done")} onclose={() => (win = null)}>
      <div class="about"><span class="big">{@html mark(b)}</span><b>iCab 3.0</b><span>{T("Такси для интернета", "The Taxi for the Internet")}</span><span class="mut">© 1999-2006 Alexander Clauss</span><button class="aq-btn" onclick={() => { win = null; sim.info(); }}>{T("Карточка на айсберге", "Card on the iceberg")}</button></div>
    </AquaPanel>
  {/if}
  {#if win === "kiosk"}
    <AquaPanel title={T("Режим киоска", "Kiosk Mode")} rect={R.kiosk} {compact} z={366} done={T("Отменить", "Cancel")} onclose={() => (win = null)}>
      <div class="ks">
        <p>{T("iCab займёт весь экран, другие программы будут недоступны.", "iCab will cover the whole screen and all other applications will be blocked.")}</p>
        <button class="aq-check radio" role="radio" aria-checked={!kioskOnly} onclick={() => (kioskOnly = false)}><i></i>{T("Разрешить все страницы", "Allow all pages")}</button>
        <button class="aq-check radio" role="radio" aria-checked={kioskOnly} disabled={!isWeb(sim.url)} onclick={() => (kioskOnly = true)}><i></i>{T("Только страницы этого сайта", "Only pages on this site")}{isWeb(sim.url) ? ` (${hostOf(sim.url)})` : ""}</button>
        <p class="red">{T("Чтобы выйти из режима киоска, нажмите Command-K.", "Use Command-K to leave the kiosk mode.")}</p>
        <div class="kf"><button class="aq-btn" onclick={() => (win = null)}>{T("Отменить", "Cancel")}</button><button class="aq-btn def" onclick={startKiosk}>{T("Начать", "Start Kiosk Mode")}</button></div>
      </div>
    </AquaPanel>
  {/if}
  {#if win === "feed"}
    <AquaPanel title={"RSS: " + (sim.tab?.title ?? "")} rect={R.feed} {compact} z={350} done={T("Готово", "Done")} onclose={() => (win = null)}>
      <div class="fd aq-sb">{#each feedItems as it, i (i)}<button disabled={!it.u} onclick={() => { if (it.u) { sim.go(it.u); win = null; } }}>{it.t}</button>{/each}</div>
    </AquaPanel>
  {/if}
  {#if popup}
    <AquaPanel title={popup.host} rect={R.pop} {compact} z={360} done={T("Закрыть", "Close")} onclose={() => (popup = null)}>
      <button class="popad" onclick={() => { const h = popup?.host ?? ""; popup = null; sim.newTab("search.ice/?q=" + encodeURIComponent(h.replace(".ice", ""))); }}>{@html popup.html}</button>
    </AquaPanel>
  {/if}
  {#if pm}<AquaMenu items={pm.items} x={pm.x} y={pm.y} onclose={() => (pm = null)} />{/if}
  <Dialog {sim} variant="modern" title="iCab" />
</div>

<style>
  .ic { position: relative; width: 100%; height: 100%; --dlg-font: 13px/1.4 "Lucida Grande", Geneva, sans-serif; --dlg-accent: #3a7be0; }
  .bar { display: flex; align-items: flex-end; gap: 2px; padding: 2px 8px 4px; user-select: none; }
  .tbb { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 50px; padding: 0 2px; border: 0; background: none; cursor: default; }
  .ti { width: 26px; height: 26px; display: block; } .ti :global(svg) { width: 100%; height: 100%; display: block; }
  .tbb:active:not(:disabled) .ti { filter: brightness(.82); }
  .tbb:disabled { opacity: .45; }
  .tl { font-size: 11px; color: #222; white-space: nowrap; }
  .sep { width: 1px; align-self: stretch; margin: 2px 8px 4px; background: repeating-linear-gradient(#8a8a8a 0 1px, transparent 1px 3px); }
  .locw { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 1px; margin: 0 4px; }
  .loc { position: relative; width: 100%; height: 24px; display: flex; align-items: center; gap: 2px; padding: 0 3px; background: #fff; border: 1px solid #7aa0de; border-radius: 12px; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .25), 0 0 0 2px rgba(120, 170, 240, .45); margin-bottom: 3px; }
  .gl, .gob { width: 18px; height: 18px; flex: none; } .gl :global(svg), .gob :global(svg) { width: 16px; height: 16px; display: block; margin: 1px; }
  .gob { padding: 0; border: 0; background: none; cursor: default; }
  .loc input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: 13px/1 var(--aq-font); }
  .sug { position: absolute; left: 10px; right: 10px; top: 100%; z-index: 60; display: flex; flex-direction: column; background: #fff; border: 1px solid #8e8e8e; box-shadow: 0 4px 12px rgba(0, 0, 0, .3); }
  .sug button { padding: 2px 8px; border: 0; background: none; text-align: left; font: 12px/1.3 var(--aq-font); cursor: default; } .sug button:hover { background: var(--aq-sel); color: #fff; }
  .smile { width: 26px; height: 26px; flex: none; align-self: center; margin: 0 4px 12px 6px; padding: 0; border: 0; background: none; cursor: default; } .smile :global(svg) { width: 100%; height: 100%; display: block; }
  .smile:disabled { opacity: .35; }
  .bmb { flex: none; display: flex; gap: 2px; align-items: center; height: 20px; padding: 0 8px; border-bottom: 1px solid #a5a5a5; overflow: hidden; background: repeating-linear-gradient(#f1f1f1 0 2px, #e9e9e9 2px 4px); }
  .bmb button { flex: none; display: flex; align-items: center; gap: 5px; padding: 0 8px; border: 0; background: none; font: 11px/1 var(--aq-font); cursor: default; white-space: nowrap; }
  .bmb button:hover { background: rgba(0, 0, 0, .1); border-radius: 8px; }
  .bmb i, .dot { width: 8px; height: 8px; flex: none; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #bfe0ff, #2d6fd2); box-shadow: 0 0 0 1px rgba(0, 0, 0, .25); }
  .tabs { flex: none; display: flex; gap: 2px; padding: 3px 6px; background: repeating-linear-gradient(#f1f1f1 0 2px, #e9e9e9 2px 4px); border-bottom: 1px solid #9a9a9a; overflow: hidden; }
  .tab { flex: 1 1 0; min-width: 60px; height: 20px; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 4px; border: 1px solid #8a8a8a; border-radius: 4px; background: linear-gradient(#fdfdfd, #e2e2e2 50%, #d6d6d6 50%, #f0f0f0); font: 11px/1 var(--aq-font); cursor: default; }
  .tab.on { background: var(--aq-gel); border-color: var(--aq-gel-line); }
  .tab span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; }
  .tx { width: 13px; height: 13px; flex: none; padding: 0; border: 1px solid #777; border-radius: 50%; background: #f4f4f4; font: 700 10px/11px var(--aq-font); color: #444; cursor: default; }
  .page { flex: 1; min-height: 0; position: relative; background: #fff; }
  .page :global(.vp) { position: absolute; inset: 0; height: auto; }
  .stb { flex: none; display: flex; align-items: center; gap: 8px; height: 18px; padding: 0 6px; background: repeating-linear-gradient(#f1f1f1 0 2px, #e9e9e9 2px 4px); border-top: 1px solid #9a9a9a; font-size: 11px; }
  .net, .rss { height: 16px; padding: 0; border: 0; background: none; cursor: default; } .net { width: 16px; } .net :global(svg) { width: 14px; height: 14px; display: block; } .net.off { opacity: .35; }
  .rss { width: 24px; } .rss :global(svg) { width: 22px; height: 12px; display: block; }
  .st { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .kiosk { position: absolute; inset: 0; display: flex; flex-direction: column; background: #fff; }
  .kbar { flex: none; display: flex; align-items: center; gap: 6px; padding: 6px 12px; background: linear-gradient(#5a5a5a, #2c2c2c); color: #fff; }
  .kb { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 64px; min-height: 52px; padding: 2px; border: 0; background: none; color: #fff; font: 12px/1 var(--aq-font); cursor: pointer; }
  .kb :global(svg) { width: 34px; height: 34px; } .kb:disabled { opacity: .35; }
  .kt { flex: 1; min-width: 0; text-align: center; font: 15px/1.2 var(--aq-font); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .kk { display: flex; align-items: center; gap: 4px; min-height: 40px; padding: 0 10px; border: 1px solid rgba(255, 255, 255, .25); border-radius: 6px; background: rgba(255, 255, 255, .08); color: #ccc; font: 11px/1 var(--aq-font); cursor: pointer; } .kk :global(svg) { width: 16px; height: 16px; }
  .hl { flex: 1; margin: 8px; } .hl .row { gap: 8px; } .hl small { margin-left: auto; color: #888; font-size: 10px; } .hl .row.sel small { color: #e3ebff; } .hl p { padding: 12px; }
  .hf, .kf { flex: none; display: flex; justify-content: flex-end; gap: 8px; padding: 6px 10px 10px; flex-wrap: wrap; }
  .pf { flex: 1; overflow: auto; padding: 14px 20px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .fl { display: flex; align-items: center; gap: 8px; width: 100%; } .fl input { flex: 1; }
  .about { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 12px; text-align: center; }
  .about .big :global(.mk) { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 12px; background: var(--mk-bg); color: var(--mk-fg); font: 700 24px/1 Georgia, serif; box-shadow: 0 3px 8px rgba(0, 0, 0, .35); }
  .ks { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px 18px; } .ks p { margin: 0; }
  .red { color: #d00; font-weight: 700; }
  .kf { align-self: stretch; padding: 6px 0 0; }
  .fd { flex: 1; overflow: auto; background: #fff; }
  .fd button { width: 100%; padding: 6px 12px; border: 0; border-bottom: 1px solid #eee; background: none; text-align: left; font: 12px/1.4 var(--aq-font); cursor: default; } .fd button:hover:not(:disabled) { background: #e8f0fe; }
  .popad { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; margin: 0; padding: 12px; border: 0; cursor: pointer; text-align: center; background: repeating-linear-gradient(45deg, #ffef5c 0 12px, #ffe23a 12px 24px); font: 13px/1.3 Verdana, sans-serif; color: #111; }
  .popad :global(b) { font-size: 16px; color: #c4001a; } .popad :global(i) { color: #0033aa; text-decoration: underline; }
  /* compact */
  .compact .bar { padding: 4px; gap: 0; align-items: center; } .compact .tbb { min-width: 40px; min-height: 44px; justify-content: center; } .compact .loc { height: 36px; margin-bottom: 0; } .compact .loc input { font-size: 15px; } .compact .gob { width: 36px; height: 36px; }
  .compact .smile { width: 40px; height: 40px; margin: 0 2px; padding: 6px; }
  .compact .tabs { overflow-x: auto; scrollbar-width: none; } .compact .tab { flex: none; width: 140px; height: 40px; } .compact .tx { width: 26px; height: 26px; }
  .compact .kb { min-width: 48px; } .compact .kb span { display: none; } .compact .kbar { padding: 4px 6px; gap: 2px; }
</style>
