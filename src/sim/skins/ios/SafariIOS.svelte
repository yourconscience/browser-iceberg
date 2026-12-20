<!--
  Safari on iOS 26. The Liquid Glass tab bar in its three layouts (Compact, Bottom, Top), which folds
  into a small pill while you scroll; the page menu and the "..." menu; swiping the bar between tabs
  or up to the tab overview; Private tabs and tab groups; Start Page; Reader; share sheet; find.
-->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import WkReader from "$sim/skins/webkit/WkReader.svelte";
  import { BACKGROUNDS } from "$sim/skins/webkit/SafariStart.svelte";
  import { hostOf, readerOf, factsOf, summaryOf, privacyStats, suggest, shortcuts, copyText, TILES } from "$sim/skins/webkit/wk.svelte";
  import { searchIx } from "$sim/skins/ai/shared/brain";
  import { phoneOf, TabSets, seedBehind, drag, hold } from "./parts/phone.svelte";
  import IosPage from "./parts/IosPage.svelte";
  import IosDeck from "./parts/IosDeck.svelte";
  import IosSheet from "./parts/IosSheet.svelte";
  import IosMenu, { type IosItem } from "./parts/IosMenu.svelte";
  import IosAlert from "./parts/IosAlert.svelte";
  import IosShare from "./parts/IosShare.svelte";
  import IosMarks, { type ReadItem } from "./parts/IosMarks.svelte";
  import IosPrefs, { type PrefGroup } from "./parts/IosPrefs.svelte";
  import IosFav from "./parts/IosFav.svelte";
  import SafariStartIos, { START, type StartCfg } from "./parts/SafariStartIos.svelte";
  import SafariTabs from "./parts/SafariTabs.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const sets = new TabSets(sim);
  // svelte-ignore state_referenced_locally
  onDestroy(seedBehind(sim, ["news.ice/", "wiki.ice/safari-ios"]));

  // ---------- kept between visits ----------
  interface Cfg { layout: "compact" | "bottom" | "top"; tracking: boolean; sugg: boolean; landscape: boolean; reader: string[]; desktop: string[]; zoom: Record<string, number> }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ layout: "compact", tracking: true, sugg: true, landscape: true, reader: [], desktop: [], zoom: {}, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let start = $state<StartCfg>({ ...START, ...sim.getState<Partial<StartCfg>>("start", {}) });
  // svelte-ignore state_referenced_locally
  let reading = $state<ReadItem[]>(sim.getState<ReadItem[]>("reading", [{ url: "wiki.ice/www", title: T("WorldWideWeb: первый браузер", "WorldWideWeb: the first browser"), at: Date.now(), read: false }]));
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  $effect(() => sim.setState("start", $state.snapshot(start)));
  $effect(() => sim.setState("reading", $state.snapshot(reading)));

  // ---------- what is open ----------
  type Sheet = "share" | "marks" | "reading" | "history" | "start" | "settings" | "privacy";
  let sheet = $state<Sheet | null>(null);
  let menu = $state<"page" | "more" | "back" | "fwd" | "addr" | null>(null);
  let favMenu = $state<string | null>(null);
  let overview = $state(false);
  let editing = $state(false);
  let q = $state("");
  let finding = $state(false);
  let fq = $state("");
  let reader = $state(false);
  let min = $state(false);
  let hiding = $state(false);
  let hidden = $state(0);
  let toast = $state<{ m: string; act?: { label: string; run: () => void } } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let pageEl = $state<HTMLDivElement>();
  let deck = $state<ReturnType<typeof IosDeck>>();

  phone.settings = () => (sheet = "settings");
  const isStart = $derived(sim.page ? sim.page.kind === "newtab" : sim.url === "newtab");
  const dark = $derived(sim.dark || sets.priv);
  const host = $derived(hostOf(sim.url));
  const art = $derived(sim.page && !isStart ? readerOf(sim.page.html) : null);
  const facts = $derived(sim.page && !isStart ? factsOf(sim.page.html) : []);
  const desktop = $derived(cfg.desktop.includes(host));
  const stats = $derived(privacyStats(sim));
  const sugs = $derived(editing && q.trim() ? suggest(sim, q, 7, true) : []);
  // Siri Suggested Websites: pages of the .ice index that match what is typed.
  const siri = $derived(editing && cfg.sugg && q.trim().length > 1 ? searchIx(q, sim.lang, 5).filter((d) => !sugs.some((s) => s.url === d.url)).slice(0, 4) : []);
  const favs = $derived([...sim.bookmarks, ...TILES.filter(([u]) => !sim.bookmarks.some((b) => b.url === u)).map(([url, ru, en]) => ({ url, title: T(ru, en) }))].slice(0, 8));
  const top = $derived(cfg.layout === "top");
  const full = $derived(cfg.layout !== "compact");
  const folded = $derived(min && !editing && !finding && !isStart && !reader);
  const barH = $derived(finding ? "62px" : full ? (top ? "54px" : "108px") : "58px");
  const pageTop = $derived(top && !folded ? "calc(var(--ios-top) + 52px)" : "var(--ios-top)");
  const pageBottom = $derived(`calc(var(--ios-bottom) + ${barH})`);

  $effect(() => { phone.tint = overview || editing || sheet || (isStart && start.bg === "none") ? (dark ? "light" : null) : !reader && host === "penguin.ice" ? "light" : dark ? "light" : null; return () => { phone.tint = null; }; });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  // Each site keeps its own Reader and zoom choices; a new page unfolds the bar.
  $effect(() => {
    const p = sim.page, u = sim.url;
    untrack(() => {
      min = false; hiding = false; hidden = 0;
      const h = hostOf(u);
      reader = !!p && p.kind === "page" && cfg.reader.includes(h) && !!readerOf(p.html);
      const z = cfg.zoom[h] ?? 1;
      if (z !== sim.zoom) sim.setZoom(z);
    });
  });

  function flash(m: string, act?: { label: string; run: () => void }) { toast = { m, act }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), act ? 4200 : 1900); }
  function edit() { menu = null; q = isStart ? "" : sim.displayUrl(true); editing = true; setTimeout(() => { input?.focus(); input?.select(); }, 30); }
  function done() { editing = false; input?.blur(); }
  function go(u: string) { done(); if (u.trim()) sim.go(u); }
  function openFind() { menu = null; sheet = null; reader = false; finding = true; fq = ""; setTimeout(() => findInput?.focus(), 60); }
  function endFind() { finding = false; sim.find = null; }
  function addReading(url = sim.url, title = sim.tab?.title ?? url) {
    if (reading.some((r) => r.url === url)) { flash(T("Уже в списке для чтения", "Already in Reading List")); return; }
    reading = [{ url, title, at: Date.now(), read: false }, ...reading];
    flash(T("Добавлено в список для чтения", "Added to Reading List"), { label: T("Открыть", "View"), run: () => (sheet = "reading") });
  }
  function bookmark() { const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Удалено из Избранного", "Removed from Favorites") : T("Добавлено в Избранное", "Added to Favorites")); }
  function setZoom(z: number) { const v = Math.round(Math.min(3, Math.max(0.5, z)) * 100) / 100; cfg.zoom[host] = v; sim.setZoom(v); }
  const flip = (k: "reader" | "desktop") => (cfg[k] = cfg[k].includes(host) ? cfg[k].filter((h) => h !== host) : [...cfg[k], host]);
  const swipe = { move: (d: number, a: "x" | "y") => { if (a === "x") deck?.move(d); }, end: (d: number, a: "x" | "y", v: number) => { if (a === "x") deck?.end(d, v); else if (d < -24 || v < -0.4) { menu = null; overview = true; } } };

  // Hide Distracting Items: tap a block and it dissolves until the page is loaded again.
  function pick(e: MouseEvent) {
    if (!hiding) return;
    const el = (e.target as Element).closest<HTMLElement>("p, li, h1, h2, h3, table, form, img, ul, dl, marquee, hr, .floe-h, .gz-now, .infobox");
    e.preventDefault(); e.stopPropagation();
    if (!el || !pageEl?.querySelector(".pr")?.contains(el)) return;
    el.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(10px)", transform: "scale(.94)" }], { duration: 420 }).onfinish = () => (el.style.display = "none");
    hidden++;
  }

  // ---------- menus ----------
  const pageMenu = $derived<IosItem[]>([
    ...(facts.length ? [{ label: T("Главное", "Highlights"), header: true }, ...facts.slice(0, 2).map(([k, v]) => ({ label: v, note: k, icon: "sparkle", act: () => { reader = !!art; } })), { label: "", sep: true }] : []),
    { label: "", row: [
      { label: T("Мельче", "Smaller"), icon: "minus", keep: true, disabled: sim.zoom <= 0.5, act: () => setZoom(sim.zoom - (sim.zoom > 1 ? 0.25 : 0.15)) },
      { label: Math.round(sim.zoom * 100) + "%", keep: true, act: () => setZoom(1) },
      { label: T("Крупнее", "Larger"), icon: "plus", keep: true, disabled: sim.zoom >= 3, act: () => setZoom(sim.zoom + (sim.zoom < 1 ? 0.15 : 0.25)) },
    ] },
    { label: "", sep: true },
    { label: reader ? T("Скрыть Reader", "Hide Reader") : T("Показать Reader", "Show Reader"), icon: "article", disabled: !art, act: () => (reader = !reader) },
    { label: sim.pageLang ? T("Показать оригинал", "Show Original") : T("Перевести на английский", "Translate to Russian"), icon: "translate", act: () => sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru") },
    { label: hidden ? T("Показать скрытые объекты", "Show Hidden Items") : T("Скрыть отвлекающие объекты", "Hide Distracting Items"), icon: hidden ? "eye" : "eye-slash", disabled: reader, act: () => { if (hidden) sim.reload(); else hiding = true; } },
    { label: T("Найти на странице", "Find on Page"), icon: "magnifying-glass", act: openFind },
    { label: "", sep: true },
    { label: desktop ? T("Запросить мобильный сайт", "Request Mobile Website") : T("Запросить настольный сайт", "Request Desktop Website"), icon: desktop ? "device-mobile" : "desktop", act: () => flip("desktop") },
    { label: T("Настройки сайта", "Website Settings"), icon: "gear", items: [
      { label: T("Всегда открывать Reader", "Use Reader Automatically"), checked: cfg.reader.includes(host), act: () => { flip("reader"); reader = cfg.reader.includes(host) && !!art; } },
      { label: T("Всегда настольный сайт", "Always Request Desktop Website"), checked: desktop, act: () => flip("desktop") },
      { label: T("Сбросить масштаб", "Reset Zoom"), icon: "arrow-counter-clockwise", disabled: sim.zoom === 1, act: () => setZoom(1) },
    ] },
    { label: T("Отчёт о конфиденциальности", "Privacy Report"), icon: "shield-check", act: () => (sheet = "privacy") },
  ]);
  const moreMenu = $derived<IosItem[]>([
    { label: "", row: [
      { label: T("Поделиться", "Share"), icon: "export", note: T("Поделиться", "Share"), disabled: isStart, act: () => (sheet = "share") },
      { label: T("Закладки", "Bookmarks"), icon: "book-open", note: T("Закладки", "Bookmarks"), act: () => (sheet = "marks") },
      { label: T("Все вкладки", "All Tabs"), icon: "copy", note: T("Вкладки", "All Tabs"), act: () => (overview = true) },
    ] },
    { label: "", sep: true },
    { label: sim.isBookmarked() ? T("Удалить из Избранного", "Remove from Favorites") : T("Добавить в Избранное", "Add to Favorites"), icon: "star", disabled: isStart, act: bookmark },
    { label: T("Добавить в список для чтения", "Add to Reading List"), icon: "book-open-text", disabled: isStart, act: () => addReading() },
    { label: "", sep: true },
    { label: T("Новая вкладка", "New Tab"), icon: "plus", act: () => sim.newTab() },
    { label: sets.priv ? T("Обычные вкладки", "Leave Private Browsing") : T("Новая частная вкладка", "New Private Tab"), icon: "lock-simple", act: () => (sets.priv ? sets.toMain() : sets.toPrivate()) },
    { label: T("Закрыть вкладку", "Close Tab"), icon: "x", act: () => sim.closeTab() },
    { label: "", sep: true },
    { label: T("Настройки Safari", "Safari Settings"), icon: "gear", act: () => (sheet = "settings") },
  ]);
  const jump = (dir: -1 | 1): IosItem[] => {
    const t = sim.tab;
    if (!t) return [];
    const list = t.h.map((u, i) => ({ u, i })).filter(({ i }) => (dir < 0 ? i < t.i : i > t.i));
    if (dir < 0) list.reverse();
    return list.slice(0, 8).map(({ u, i }) => ({ label: u === "newtab" ? T("Начальная страница", "Start Page") : sim.visits.find((v) => v.url === u)?.title ?? u, icon: "clock", act: () => { t.i = i; sim.load(); } }));
  };
  const addrMenu = $derived<IosItem[]>([
    { label: "", row: [
      { label: T("Предыдущая вкладка", "Previous Tab"), icon: "caret-left", disabled: sim.ti === 0, act: () => deck?.slide(1) },
      { label: T("Следующая вкладка", "Next Tab"), icon: "caret-right", disabled: sim.ti >= sim.tabs.length - 1, act: () => deck?.slide(-1) },
    ] },
    { label: "", sep: true },
    { label: T("Скопировать ссылку", "Copy Link"), icon: "copy", disabled: isStart, act: () => { copyText("http://" + sim.url); flash(T("Ссылка скопирована", "Link copied")); } },
    { label: T("Переместить в группу", "Move to Tab Group"), icon: "squares-four", items: [
      ...sets.groups.map(({ s, i }) => ({ label: s.name, icon: "squares-four", act: () => { sets.move(sim.ti, i); flash(T("Вкладка перемещена", "Tab moved")); } })),
      { label: T("Новая группа", "New Tab Group"), icon: "plus", act: () => sim.prompt(T("Название", "Name"), "", (v) => { const i = sets.addGroup(v || T("Новая группа", "New Group"), isStart ? [] : [sim.url]); sets.to(i); }, { title: T("Новая группа вкладок", "New Tab Group") }) },
    ] },
    { label: T("Закрыть вкладку", "Close Tab"), icon: "x", danger: true, act: () => sim.closeTab() },
  ]);

  const prefsGroups = $derived<PrefGroup[]>([
    { h: T("Вкладки", "Tabs"), f: T("Компактная: одна строка с меню по бокам. Внизу: адрес и панель кнопок под страницей. Вверху: адрес над страницей.", "Compact: one line with buttons on both sides. Bottom: the address and a toolbar below the page. Top: the address above the page."), rows: ([["compact", T("Компактная", "Compact")], ["bottom", T("Внизу", "Bottom")], ["top", T("Вверху", "Top")]] as const).map(([k, label]) => ({ k: "pick" as const, label, on: cfg.layout === k, act: () => (cfg.layout = k) })) },
    { h: T("Поиск", "Search"), rows: [{ k: "val", label: T("Поисковая машина", "Search Engine"), value: T("Ледоруб", "Icepick") }, { k: "switch", label: T("Предложения Safari", "Safari Suggestions"), on: cfg.sugg, set: (v) => (cfg.sugg = v) }] },
    { h: T("Конфиденциальность и безопасность", "Privacy & Security"), rows: [{ k: "switch", label: T("Без перекрёстного отслеживания", "Prevent Cross-Site Tracking"), on: cfg.tracking, set: (v) => (cfg.tracking = v) }, { k: "switch", label: T("Загружать изображения", "Load Images"), on: sim.caps.img === 1, set: (v) => sim.setCap("img", v) }, { k: "btn", label: T("Отчёт о конфиденциальности", "Privacy Report"), icon: "shield-check", act: () => (sheet = "privacy") }] },
    ...(cfg.reader.length || cfg.desktop.length ? [{ h: T("Настройки для сайтов", "Settings for Websites"), rows: [...cfg.reader.map((h) => ({ k: "del" as const, label: `Reader: ${h}`, act: () => (cfg.reader = cfg.reader.filter((x) => x !== h)) })), ...cfg.desktop.map((h) => ({ k: "del" as const, label: T("Настольный: ", "Desktop: ") + h, act: () => (cfg.desktop = cfg.desktop.filter((x) => x !== h)) }))] }] : []),
    { h: T("История и данные", "History and Website Data"), rows: [{ k: "btn", label: T("Очистить историю и данные", "Clear History and Website Data"), danger: true, disabled: !sim.visits.length && !sim.closed.length, act: () => sim.confirm(T("Будут удалены история, закрытые вкладки и настройки сайтов.", "This removes history, recently closed tabs and website settings."), () => { sim.visits = []; sim.closed = []; cfg.reader = []; cfg.desktop = []; cfg.zoom = {}; flash(T("История очищена", "History cleared")); }, { title: T("Очистить историю?", "Clear History?") }) }] },
  ]);
  const startRows = $derived<[Exclude<keyof StartCfg, "bg">, string][]>([["fav", T("Избранное", "Favorites")], ["sugg", T("Предложения", "Suggestions")], ["freq", T("Часто посещаемые", "Frequently Visited")], ["privacy", T("Отчёт о конфиденциальности", "Privacy Report")], ["reading", T("Список для чтения", "Reading List")], ["closed", T("Недавно закрытые вкладки", "Recently Closed Tabs")]]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (favMenu) favMenu = null; else if (menu) menu = null; else if (hiding) hiding = false; else if (editing) done(); else if (finding) endFind(); else if (sheet) sheet = null; else if (overview) overview = false; else if (reader) reader = false; else return false;
      return true;
    }
    return shortcuts(sim, { focusUrl: edit, find: openFind, extra: { "mod+shift+\\": () => (overview = !overview), "mod+shift+d": () => addReading(), "mod+shift+r": () => { if (art) reader = !reader; } } })(e);
  };
</script>

{#snippet addr()}
  <div class="addr i26-glass" class:folded class:wide={full} use:drag={swipe}>
    {#if !folded && !isStart}<button class="pm" class:on={reader || facts.length > 0} onclick={() => (menu = "page")} aria-label={T("Меню страницы", "Page menu")}><Icon name={reader ? "book-open-text" : facts.length ? "sparkle" : "article"} size="20px" /></button>{/if}
    <button class="dom" use:hold={() => (menu = "addr")} onclick={() => (folded ? (min = false) : edit())} aria-label={isStart ? T("Поиск или имя сайта", "Search or enter website name") : folded ? T("Показать панель", "Show the bar") : T("Адрес", "Address") + ": " + host}>
      {#if isStart}<span class="ph"><Icon name="magnifying-glass" size="17px" /> {T("Поиск или имя сайта", "Search or enter website")}</span>{:else}{#if sets.priv}<Icon name="lock-simple" size="13px" />{/if}{host || sim.url}{/if}
    </button>
    {#if !folded && !isStart}
      {#if sim.tab?.busy}<button class="rl" onclick={() => sim.stop()} aria-label={T("Остановить", "Stop")}><Icon name="x" size="19px" /></button>
      {:else}<button class="rl" onclick={() => sim.reload()} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="19px" /></button>{/if}
    {/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{sim.tab.progress * 100}%"></i>{/if}
  </div>
{/snippet}

<div class="sf i26" class:dark data-dark={dark}>
  <IosDeck {sim} {dark} bind:this={deck} onnew={() => { if (!isStart) sim.newTab(); }}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="page" class:hiding bind:this={pageEl} onclickcapture={pick}>
      {#if isStart}
        <SafariStartIos {sim} cfg={start} priv={sets.priv} {reading} tracking={cfg.tracking} bottom={pageBottom} onopen={go} onedit={() => (sheet = "start")} onprivacy={() => (sheet = "privacy")} onreading={() => (sheet = "reading")} onfav={(u) => (favMenu = u)} />
      {:else if reader && art}
        <div class="rdw"><WkReader {sim} onexit={() => (reader = false)} /></div>
      {:else}
        <IosPage {sim} top={pageTop} bottom={pageBottom} {desktop} dark={sim.dark} ondir={(d) => (min = d)} />
      {/if}
    </div>
  </IosDeck>

  {#if editing}
    <div class="sug" class:top>
      {#if sugs.length && cfg.sugg}
        <div class="i26-list">
          {#each sugs as s (s.kind + s.url)}
            <button class="i26-row" onclick={() => { if (s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); done(); if (i >= 0) sim.switchTab(i); } else go(s.url); }}>
              {#if s.kind === "search"}<span class="mg"><Icon name="magnifying-glass" size="19px" /></span>{:else}<IosFav url={s.url} size={32} />{/if}
              <span class="grow">{s.title}<small>{s.kind === "search" ? T("Поиск в Ледорубе", "Search Icepick") : s.kind === "tab" ? T("Перейти на вкладку", "Switch to Tab") : hostOf(s.url)}</small></span><span class="chev"><Icon name="arrow-up" size="16px" /></span>
            </button>
          {/each}
        </div>
        {#if siri.length}
          <p class="i26-h">{T("Предложенные сайты", "Suggested Websites")}</p>
          <div class="i26-list">{#each siri as d (d.url)}<button class="i26-row" onclick={() => go(d.url)}><IosFav url={d.url} size={32} /><span class="grow">{d.title}<small>{d.lead}</small></span></button>{/each}</div>
        {/if}
      {:else}
        <h2>{T("Избранное", "Favorites")}</h2>
        <div class="fav">{#each favs as f (f.url)}<button onclick={() => go(f.url)}><IosFav url={f.url} size={60} r={0.26} /><span>{f.title}</span></button>{/each}</div>
        {#if sim.visits.length}<h2>{T("Недавнее", "Recent")}</h2><div class="i26-list z">{#each [...sim.visits].reverse().slice(0, 4) as v (v.url)}<button class="i26-row" onclick={() => go(v.url)}><IosFav url={v.url} size={30} /><span class="grow">{v.title}<small>{v.url}</small></span></button>{/each}</div>{/if}
      {/if}
    </div>
    <form class="ed" class:top onsubmit={(e) => { e.preventDefault(); go(q); }} role="search">
      <label class="i26-glass"><Icon name="magnifying-glass" size="18px" /><input bind:this={input} bind:value={q} inputmode="url" enterkeyhint="go" placeholder={T("Поиск или имя сайта", "Search or enter website")} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Адрес", "Address")} />{#if q}<button type="button" class="clr" onclick={() => { q = ""; input?.focus(); }} aria-label={T("Стереть", "Clear text")}><Icon name="x-circle" size="20px" /></button>{/if}</label>
      <button type="button" class="i26-glass i26-round" onclick={done} aria-label={T("Отмена", "Cancel")}><Icon name="x" size="21px" /></button>
    </form>
  {:else if finding}
    <form class="ed" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
      <label class="i26-glass"><Icon name="magnifying-glass" size="18px" /><input bind:this={findInput} bind:value={fq} oninput={() => sim.findIn(fq)} placeholder={T("Найти на странице", "Find on page")} autocomplete="off" spellcheck="false" /><small>{sim.find ? (sim.find.count ? `${sim.find.index + 1} / ${sim.find.count}` : "0") : ""}</small></label>
      <div class="i26-glass ud"><button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="19px" /></button><button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="19px" /></button></div>
      <button type="button" class="i26-round i26-blue" onclick={endFind} aria-label={T("Готово", "Done")}><Icon name="check" size="21px" /></button>
    </form>
  {:else if hiding}
    <div class="hb i26-glass"><span>{hidden ? T(`Скрыто объектов: ${hidden}`, `${hidden} hidden`) : T("Нажмите на объект, чтобы скрыть", "Tap an item to hide it")}</span><button class="i26-blue" onclick={() => (hiding = false)}>{T("Готово", "Done")}</button></div>
  {:else if !full}
    <div class="bar" class:folded>
      {#if !folded}
        {#if sim.canBack || sim.canFwd}
          <div class="nav i26-glass"><button use:hold={() => (menu = "back")} onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="caret-left" size="23px" /></button>{#if sim.canFwd}<button use:hold={() => (menu = "fwd")} onclick={() => sim.fwd()} aria-label={T("Вперёд", "Forward")}><Icon name="caret-right" size="23px" /></button>{/if}</div>
        {:else}<button class="i26-glass i26-round" onclick={() => (sheet = "marks")} aria-label={T("Закладки", "Bookmarks")}><Icon name="book-open" size="22px" /></button>{/if}
      {/if}
      {@render addr()}
      {#if !folded}<button class="i26-glass i26-round" onclick={() => (menu = "more")} aria-label={T("Ещё", "More")}><Icon name="dots-three" size="27px" /></button>{/if}
    </div>
  {:else}
    {#if top}<div class="topbar" class:folded>{@render addr()}</div>{/if}
    <div class="two" class:folded>
      {#if !top}{@render addr()}{/if}
      {#if !folded}
        <div class="tb i26-glass">
          <button use:hold={() => (menu = "back")} onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="caret-left" size="24px" /></button>
          <button use:hold={() => (menu = "fwd")} onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="caret-right" size="24px" /></button>
          <button onclick={() => (sheet = "share")} disabled={isStart} aria-label={T("Поделиться", "Share")}><Icon name="export" size="24px" /></button>
          <button onclick={() => (sheet = "marks")} aria-label={T("Закладки", "Bookmarks")}><Icon name="book-open" size="24px" /></button>
          <button use:hold={() => (menu = "more")} onclick={() => (overview = true)} aria-label={T("Вкладки", "Tabs")}><Icon name="copy" size="24px" /></button>
        </div>
      {/if}
    </div>
  {/if}

  {#if overview}<SafariTabs {sim} {sets} onclose={() => (overview = false)} {flash} />{/if}

  {#if menu === "page"}<IosMenu items={pageMenu} at={top ? "top:calc(var(--ios-top) + 54px);left:14px" : `bottom:calc(var(--ios-bottom) + ${full ? 112 : 58}px);left:${full ? 14 : 60}px`} origin={top ? "top left" : "bottom left"} width={296} onclose={() => (menu = null)} />
  {:else if menu === "more"}<IosMenu items={moreMenu} at="bottom:calc(var(--ios-bottom) + 58px);right:18px" width={300} onclose={() => (menu = null)} />
  {:else if menu === "addr"}<IosMenu items={addrMenu} at={top ? "top:calc(var(--ios-top) + 54px);left:50px" : "bottom:calc(var(--ios-bottom) + 60px);left:60px"} origin={top ? "top" : "bottom"} width={280} onclose={() => (menu = null)} />
  {:else if menu === "back" || menu === "fwd"}<IosMenu items={jump(menu === "back" ? -1 : 1)} at="bottom:calc(var(--ios-bottom) + 58px);left:18px" origin="bottom left" width={300} onclose={() => (menu = null)} />{/if}
  {#if favMenu}
    {@const u = favMenu}
    <IosMenu items={[{ label: T("Открыть в новой вкладке", "Open in New Tab"), icon: "plus", act: () => sim.newTab(u) }, { label: T("Скопировать ссылку", "Copy Link"), icon: "copy", act: () => { copyText("http://" + u); flash(T("Ссылка скопирована", "Link copied")); } }, { label: "", sep: true }, { label: sim.isBookmarked(u) ? T("Удалить", "Delete") : T("Добавить в Избранное", "Add to Favorites"), icon: sim.isBookmarked(u) ? "trash" : "star", danger: sim.isBookmarked(u), act: () => sim.toggleBookmark(u, TILES.find((t) => t[0] === u)?.[sim.lang === "ru" ? 1 : 2] ?? u) }]} at="top:30%;left:60px" origin="center" width={280} onclose={() => (favMenu = null)} />
  {/if}

  {#if sheet === "share"}
    <IosShare {sim} onclose={() => (sheet = null)} {flash} onfind={openFind} extra={[{ label: T("Добавить в список для чтения", "Add to Reading List"), icon: "book-open-text", act: () => { sheet = null; addReading(); } }]} />
  {:else if sheet === "marks" || sheet === "reading" || sheet === "history"}
    <IosMarks {sim} view={sheet} {reading} onread={(r) => (reading = r)} onopen={(u) => sim.go(u)} onclose={() => (sheet = null)} />
  {:else if sheet === "start"}
    <IosSheet title={T("Начальная страница", "Customize Start Page")} onclose={() => (sheet = null)}>
      <IosPrefs groups={[{ rows: startRows.map(([k, label]) => ({ k: "switch", label, on: start[k], set: (v) => (start[k] = v) })) }]} />
      <p class="i26-h">{T("Фоновое изображение", "Background Image")}</p>
      <div class="bgs">{#each BACKGROUNDS as [id, css] (id)}<button class:on={start.bg === id} style:background={css || "var(--c-cell)"} onclick={() => (start.bg = id)} aria-label={id} aria-pressed={start.bg === id}>{#if !css}<Icon name="prohibit" size="24px" />{/if}</button>{/each}</div>
    </IosSheet>
  {:else if sheet === "settings"}
    <IosSheet full title="Safari" onclose={() => (sheet = null)}><IosPrefs groups={prefsGroups} /></IosSheet>
  {:else if sheet === "privacy"}
    <IosSheet full title={T("Отчёт о конфиденциальности", "Privacy Report")} onclose={() => (sheet = null)}>
      <div class="big"><div><b>{cfg.tracking ? stats.blocked : 0}</b>{T("трекеров не составили ваш профиль", "trackers prevented from profiling you")}</div><div><b>{stats.pct}%</b>{T("сайтов обращались к трекерам", "of websites contacted trackers")}</div></div>
      {#if stats.sites.length}
        <p class="i26-h">{T("Сайты", "Websites")}</p>
        <div class="i26-list">{#each stats.sites as s (s.host)}<div class="i26-row"><IosFav url={s.host + "/"} size={30} /><span class="grow">{s.host}<small>{s.trackers.join(", ") || T("трекеров нет", "no trackers")}</small></span><span class="val">{s.trackers.length}</span></div>{/each}</div>
      {:else}<p class="i26-f ctr">{T("Откройте несколько сайтов, и здесь появится список трекеров, которые на них встретились.", "Visit a few websites and the trackers found there will be listed here.")}</p>{/if}
      {#if summaryOf(sim.page?.html ?? "", 1).length && !isStart}<p class="i26-f">{T("Открытая страница: ", "Current page: ")}{host}</p>{/if}
    </IosSheet>
  {/if}
  {#if toast}<div class="toast i26-glass" role="status"><span>{toast.m}</span>{#if toast.act}<button onclick={() => { const a = toast?.act; toast = null; a?.run(); }}>{toast.act.label}</button>{/if}</div>{/if}
  <IosAlert {sim} />
</div>

<style>
  .sf { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--c-bg); }
  .page { position: absolute; inset: 0; } .page.hiding { cursor: crosshair; } .page.hiding :global(.pr *:hover) { outline: 2px solid var(--c-blue); outline-offset: 2px; }
  .rdw { position: absolute; inset: 0; } .rdw :global(.rd-scroll) { padding: calc(var(--ios-top) + 58px) 22px calc(var(--ios-bottom) + 90px) !important; scrollbar-width: none; } .rdw :global(.rd-tools) { top: calc(var(--ios-top) + 4px); } .rdw :global(.rd-b) { width: 44px; height: 44px; border-radius: 50%; } .rdw :global(.rd-fmt) { top: 52px; border-radius: 24px; padding: 14px; } .rdw :global(.rd-fonts button), .rdw :global(.rd-sz button) { min-height: 42px; }
  .bar { position: absolute; z-index: 20; left: 20px; right: 20px; bottom: var(--ios-bottom); display: flex; align-items: center; justify-content: center; gap: 8px; }
  .nav { display: flex; border-radius: 99px; } .nav button { width: 44px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .nav button:only-child { width: 48px; } .nav button:disabled { color: var(--c-ink3); }
  .addr { position: relative; flex: 1; min-width: 0; height: 48px; display: flex; align-items: center; border-radius: 99px; overflow: hidden; transition: height .25s, flex .25s; } .addr.wide { flex: none; }
  .addr button { border: 0; background: none; padding: 0; } .pm, .rl { flex: none; width: 44px; height: 48px; display: grid; place-items: center; } .pm.on { color: var(--c-blue) !important; }
  .dom { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; justify-content: center; gap: 5px; font-weight: 500 !important; overflow: hidden; white-space: nowrap; } .ph { display: flex; align-items: center; gap: 7px; color: var(--c-ink2); font-weight: 400; }
  .addr.folded { flex: 0 0 auto; height: 40px; min-width: 120px; padding: 0 6px; } .addr.folded .dom { padding: 0 16px; font-size: 13px !important; }
  .prog { position: absolute; left: 0; bottom: 0; height: 2.5px; background: var(--c-blue); transition: width .12s; }
  .topbar { position: absolute; z-index: 20; top: var(--ios-top); left: 14px; right: 14px; display: grid; } .topbar.folded { justify-content: center; top: calc(var(--ios-top) - 4px); }
  .two { position: absolute; z-index: 20; left: 14px; right: 14px; bottom: var(--ios-bottom); display: grid; gap: 8px; } .two.folded { justify-content: center; }
  .tb { display: flex; justify-content: space-between; padding: 0 8px; border-radius: 99px; } .tb button { width: 56px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .tb button:disabled { color: var(--c-ink3); }
  .ed { position: absolute; z-index: 26; left: 12px; right: 12px; bottom: max(calc(var(--kb) + 8px), var(--ios-bottom)); display: flex; align-items: center; gap: 8px; transition: bottom .28s cubic-bezier(.2, .9, .25, 1); } .ed.top { bottom: auto; top: var(--ios-top); }
  .ed label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 6px 0 16px; border-radius: 99px; background: var(--g-solid); } .ed input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; outline: 0 !important; } .ed small { padding-right: 10px; color: var(--c-ink2); font-size: 14px; white-space: nowrap; }
  .clr { width: 40px; height: 40px; padding: 0; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; } .ud { display: flex; border-radius: 99px; } .ud button { width: 44px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .ud button:disabled { color: var(--c-ink3); }
  .sug { position: absolute; inset: 0; z-index: 24; overflow: auto; scrollbar-width: none; padding: calc(var(--ios-top) + 14px) 0 calc(var(--kb) + 80px); background: var(--c-group); animation: f .2s; } .sug.top { padding-top: calc(var(--ios-top) + 64px); } @keyframes f { from { opacity: 0; } }
  .sug h2 { margin: 6px 22px 14px; font: 700 22px/1.2 var(--ios-font); } .fav { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 6px; margin: 0 18px 24px; } .fav button { display: grid; justify-items: center; gap: 6px; min-width: 0; border: 0; padding: 0; background: none; } .fav span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mg { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 9px; background: var(--c-fill); } .sug .grow { white-space: nowrap; }
  .hb { position: absolute; z-index: 26; left: 20px; right: 20px; bottom: var(--ios-bottom); display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 52px; padding: 4px 4px 4px 20px; border-radius: 99px; font-size: 15px; } .hb button { min-height: 44px; padding: 0 18px; border: 0; border-radius: 99px; font-weight: 600; }
  .bgs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 0 16px 12px; } .bgs button { height: 84px; border: 0; border-radius: 20px; display: grid; place-items: center; color: var(--c-ink2); } .bgs button.on { box-shadow: 0 0 0 2px var(--c-group), 0 0 0 5px var(--c-blue); }
  .big { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0 16px 22px; } .big div { padding: 16px; border-radius: 26px; background: var(--c-cell); font-size: 14px; line-height: 1.3; color: var(--c-ink2); } .big b { display: block; font-size: 38px; line-height: 1.1; color: var(--c-ink); } .ctr { margin-top: 30px; text-align: center; }
  .toast { position: absolute; z-index: 80; left: 50%; bottom: calc(var(--ios-bottom) + 70px); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; min-height: 46px; max-width: 88%; padding: 4px 20px; border-radius: 99px; background: var(--g-solid); font-size: 15px; font-weight: 500; animation: up .3s cubic-bezier(.2, 1.1, .4, 1); } .toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .toast button { min-height: 44px; border: 0; background: none; color: var(--c-blue) !important; font-weight: 600; white-space: nowrap; } @keyframes up { from { transform: translate(-50%, 30px); opacity: 0; } }
</style>
