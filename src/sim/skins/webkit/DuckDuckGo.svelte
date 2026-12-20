<!--
  DuckDuckGo for Mac: tabs on top with the Fire Button, an address bar with the Privacy Dashboard
  shield and the "Cookies managed" badge, Duck.ai, bookmarks and the More menu with Email
  Protection and Duck Player. The Fire Button really burns tabs and history, with flames.
  On phones: the iOS app with the Fire Button in the middle of the bottom toolbar.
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
  import { MacWin, shortcuts, below, tileOf, hostOf, trackersFor, privacyStats, suggest, copyText, searchHits, hash, TILES } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  interface Cfg { ai: boolean; player: "always" | "ask" | "never"; gpc: boolean; cookies: boolean; favs: boolean; prot: boolean; bmBar: boolean; bg: string; fireproof: string[]; off: string[]; emails: { a: string; on: boolean }[] }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ ai: true, player: "ask", gpc: true, cookies: true, favs: true, prot: true, bmBar: false, bg: "default", fireproof: [], off: [], emails: [], ...sim.getState<Partial<Cfg>>("cfg", {}) });
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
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
  let finding = $state(false);
  let fireScope = $state<"tab" | "window" | "all">("all");
  let burning = $state(false);
  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let badge = $state(false);
  let chat = $state(false);
  let chatLog = $state<{ me: boolean; text: string; links?: { url: string; title: string; snip: string }[] }[]>([]);
  let chatQ = $state("");
  let ntMode = $state<"search" | "ai">("search");
  let ntQ = $state("");
  let custom = $state(false);
  let settings = $state(false);
  let broken = $state(false);
  let downloads = $state<{ title: string; file: string }[]>([]);
  let playing = $state(true);
  let muted = $state(false);
  let pos = $state(0);
  let theater = $state(false);
  let showTabs = $state(false);

  const isStart = $derived(sim.page?.kind === "newtab");
  const isPlayer = $derived(sim.url === "about:duckplayer");
  const host = $derived(hostOf(sim.url));
  const protOn = $derived(!cfg.off.includes(host));
  const trackers = $derived(isStart || isPlayer ? [] : trackersFor(sim.url));
  const stats = $derived(privacyStats(sim));
  const sugs = $derived(editing && addr && addr !== sim.displayUrl(true) ? suggest(sim, addr, 6, true) : []);
  const favs = $derived(sim.bookmarks.length ? sim.bookmarks : TILES.slice(0, 6).map(([url, ru, en]) => ({ url, title: T(ru, en) })));
  const sites = $derived([...new Set(sim.visits.map((v) => hostOf(v.url)))]);
  const titleOf = (t: Tab) => (t.h[t.i] === "about:duckplayer" ? "Duck Player" : t.page?.kind === "newtab" ? T("Новая вкладка", "New Tab") : t.busy && !t.title ? T("Загрузка...", "Loading...") : t.title || hostOf(t.h[t.i] ?? ""));
  const BGS: [string, string][] = [["default", ""], ["sky", "linear-gradient(170deg, #d4ecff, #f6fbff)"], ["peach", "linear-gradient(170deg, #ffe1d2, #fff5ef)"], ["mint", "linear-gradient(170deg, #d3f5e4, #f2fff8)"], ["night", "linear-gradient(170deg, #1d2440, #31264d)"]];

  $effect(() => { if (!editing) addr = isStart ? "" : isPlayer ? "duck://player" : sim.displayUrl(true); });
  // "Cookies managed": consent pop-ups on sites that have them are answered for you.
  $effect(() => {
    const p = sim.page;
    if (!p || p.kind !== "page") return;
    untrack(() => {
      if (cfg.cookies && (host === "news.ice" || host === "penguin.ice")) { badge = true; setTimeout(() => (badge = false), 2600); }
    });
  });
  // Duck Player's clock
  $effect(() => {
    if (!isPlayer || !playing) return;
    const id = setInterval(() => (pos = (pos + 0.25) % 214), 250);
    return () => clearInterval(id);
  });

  function flash(m: string) { toast = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast = ""), 2000); }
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
    else go(s && sel > 0 ? s.url : addr);
    editing = false; urlInput?.blur();
  }
  function go(v: string) { if (/^duck:\/\/player/i.test(v.trim())) sim.go("about:duckplayer"); else if (v.trim()) sim.go(v); }
  function urlKey(e: KeyboardEvent) {
    if (!sugs.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % sugs.length; }
    if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + sugs.length) % sugs.length; }
  }
  function openFind() { finding = true; queueMicrotask(() => findInput?.focus()); }
  function bookmark() { if (isStart) return; const was = sim.isBookmarked(); sim.toggleBookmark(sim.url, isPlayer ? "Duck Player" : undefined); flash(was ? T("Закладка удалена", "Bookmark removed") : T("Закладка добавлена", "Bookmark added")); }

  // ---------- the Fire Button ----------
  function burn() {
    open = null;
    burning = true;
    const scope = fireScope;
    setTimeout(() => {
      const keep = (u: string) => cfg.fireproof.includes(hostOf(u));
      if (scope === "tab") {
        const urls = sim.tab?.h ?? [];
        sim.visits = sim.visits.filter((v) => !urls.includes(v.url) || keep(v.url));
        sim.closeTab();
        sim.closed = sim.closed.slice(0, -1);
      } else {
        sim.visits = scope === "all" ? sim.visits.filter((v) => keep(v.url)) : sim.visits.filter((v) => keep(v.url) || !sim.tabs.some((t) => t.h.includes(v.url)));
        sim.closed = [];
        sim.tabs = [];
        sim.boot("newtab");
        chatLog = [];
      }
      sim.find = null;
      burning = false;
      flash(scope === "tab" ? T("Вкладка сожжена", "Tab burned") : T("Вкладки закрыты, данные стёрты", "Tabs closed and data cleared"));
    }, 1300);
  }

  // ---------- Duck.ai: answers come from the Floe's own search index ----------
  function ask(q: string) {
    const text = q.trim();
    if (!text) return;
    chat = true;
    const hits = searchHits(sim, text).slice(0, 3);
    chatLog = [...chatLog, { me: true, text }, hits.length
      ? { me: false, text: T("Вот что нашлось на Льдине:", "Here is what I found on the Floe:"), links: hits }
      : { me: false, text: T("На Льдине об этом ничего нет. Попробуйте название браузера или год.", "Nothing about that on the Floe. Try a browser name or a year.") }];
    chatQ = "";
  }
  function newEmail() {
    const w1 = ["frosty", "polar", "drifting", "quiet", "brave", "snowy", "arctic"], w2 = ["walrus", "puffin", "floe", "narwhal", "seal", "orca", "berg"];
    const n = hash(String(Date.now()));
    const a = `${w1[n % w1.length]}-${w2[(n >> 3) % w2.length]}-${n % 97}@duck.ice`;
    cfg.emails = [{ a, on: true }, ...cfg.emails];
    copyText(a);
    flash(T(`Адрес ${a} скопирован`, `${a} copied`));
  }
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const moreMenu = $derived<WkItem[]>([
    { label: T("Новая вкладка", "New Tab"), icon: "plus", key: "⌘T", act: () => sim.newTab() },
    { label: T("Новое окно Fire", "New Fire Window"), icon: "fire", act: () => { fireScope = "window"; burn(); } },
    { label: "", sep: true },
    { label: T("Масштаб", "Zoom"), row: [
      { label: T("Уменьшить", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() },
      { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) },
      { label: T("Увеличить", "Zoom In"), icon: "plus", act: () => sim.zoomIn() },
    ] },
    { label: T("Закладки", "Bookmarks"), icon: "bookmark-simple", items: [
      { label: sim.isBookmarked() ? T("Удалить закладку", "Remove Bookmark") : T("Добавить закладку", "Bookmark This Page"), key: "⌘D", disabled: isStart, act: bookmark },
      { label: cfg.bmBar ? T("Скрыть панель закладок", "Hide Bookmarks Bar") : T("Показать панель закладок", "Show Bookmarks Bar"), act: () => (cfg.bmBar = !cfg.bmBar) },
      { label: "", sep: true },
      ...sim.bookmarks.map((x) => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: T("Загрузки", "Downloads"), icon: "download-simple", note: downloads.length ? String(downloads.length) : "", act: () => (open = "downloads") },
    { label: T("Найти на странице", "Find in Page"), icon: "magnifying-glass", key: "⌘F", disabled: isStart, act: openFind },
    { label: T("Напечатать...", "Print..."), icon: "printer", disabled: isStart, act: () => printPage(sim) },
    { label: T("Сохранить как...", "Save As..."), icon: "floppy-disk", disabled: isStart, act: () => { savePage(sim); downloads = [{ title: sim.tab?.title ?? "", file: sim.url.replace(/[^a-z0-9.]+/gi, "_") + ".html" }, ...downloads]; } },
    { label: "", sep: true },
    { label: "Duck Player", icon: "play", act: () => sim.go("about:duckplayer") },
    { label: T("Защита почты", "Email Protection"), icon: "envelope-simple", items: [
      { label: T("Создать личный адрес Duck", "Generate Private Duck Address"), act: newEmail },
      { label: T("Управление защитой почты...", "Manage Email Protection..."), act: () => (open = "email") },
    ] },
    ...(cfg.ai ? [{ label: "Duck.ai", icon: "chat-circle", act: () => (chat = !chat) }] : []),
    { label: "", sep: true },
    { label: T("Настройки", "Settings"), icon: "gear", key: "⌘,", act: () => (settings = true) },
    { label: T("О DuckDuckGo", "About DuckDuckGo"), icon: "info", act: () => sim.go("about:") },
  ]);
  const appMenus = $derived<Menu[]>([
    { label: "DuckDuckGo", items: [{ label: T("О DuckDuckGo", "About DuckDuckGo"), act: () => sim.go("about:") }, { label: T("Настройки...", "Settings..."), act: () => (settings = true) }, { label: T("Завершить", "Quit DuckDuckGo"), key: "⌘Q", act: () => sim.exit() }] },
    { label: T("Файл", "File"), items: [{ label: T("Новая вкладка", "New Tab"), key: "⌘T", act: () => sim.newTab() }, { label: T("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => sim.closeTab() }, { label: T("Сжечь вкладки и данные...", "Fire Button..."), act: () => (open = "fire") }] },
  ]);
  $effect(() => { (sim as unknown as { appMenus: Menu[] }).appMenus = appMenus; });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (open) { open = null; return true; }
      if (settings) { settings = false; return true; }
      if (chat) { chat = false; return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (theater) { theater = false; return true; }
      return false;
    }
    return shortcuts(sim, { focusUrl, find: openFind, extra: { "mod+d": bookmark, "mod+,": () => (settings = true) } })(e);
  };
</script>

{#snippet favicon(url: string, title?: string)}
  {@const f = tileOf(url, title)}
  {#if url === "newtab" || !url}<span class="fi fi-dax">{@html mark(b, "fi-mk")}</span>{:else if url === "about:duckplayer"}<span class="fi" style:--c="#de5833"><Icon name="play" size="9px" /></span>{:else}<span class="fi" style:--c={f.color}>{f.letter}</span>{/if}
{/snippet}

{#snippet shield(big = false)}
  <Icon name={!protOn ? "shield-slash" : trackers.length ? "shield-check" : "shield"} size={big ? "22px" : "16px"} />
{/snippet}

{#snippet address()}
  <form class="addr" class:editing onsubmit={submit} role="search">
    <button type="button" class="a-shield" class:ok={protOn && trackers.length > 0} class:off={!protOn} data-wkm-anchor onclick={(e) => pop("dash", e)} disabled={isStart} aria-label={T("Панель конфиденциальности", "Privacy Dashboard")} title={T("Панель конфиденциальности", "Privacy Dashboard")}>{@render shield()}</button>
    {#if badge}<span class="badge"><Icon name="check-circle" size="13px" /> {T("Cookie обработаны", "Cookies Managed")}</span>{/if}
    <input bind:this={urlInput} bind:value={addr} spellcheck="false" autocomplete="off" aria-label={T("Адрес", "Address")} placeholder={T("Поиск в DuckDuckGo или ввести адрес", "Search or enter address")} class:hidden-b={badge}
      onfocus={(e) => { editing = true; addr = isStart ? "" : isPlayer ? "duck://player" : sim.displayUrl(true); sel = 0; queueMicrotask(() => (e.target as HTMLInputElement).select()); }}
      onblur={() => setTimeout(() => (editing = false), 150)} oninput={() => (sel = 0)} onkeydown={urlKey} />
    {#if !isStart}<button type="button" class="a-ic" class:on={sim.isBookmarked()} onclick={bookmark} aria-label={T("Закладка", "Bookmark")}><Icon name="star" size="14px" /></button>{/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{(sim.tab.progress * 100).toFixed(1)}%"></i>{/if}
    {#if sugs.length}
      <div class="sugs" role="listbox">
        {#each sugs as s, i (s.kind + s.url)}
          <button type="button" role="option" aria-selected={sel === i} class:on={sel === i} onpointerdown={(e) => { e.preventDefault(); if (s.kind === "tab") { const j = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (j >= 0) sim.switchTab(j); } else go(s.url); editing = false; urlInput?.blur(); }}>
            {#if s.kind === "search"}<Icon name="magnifying-glass" size="13px" />{:else}{@render favicon(s.url, s.title)}{/if}
            <span class="sg-t">{s.title}</span><small>{s.kind === "tab" ? T("Перейти на вкладку", "Switch to Tab") : s.kind === "search" ? "" : hostOf(s.url)}</small>
          </button>
        {/each}
      </div>
    {/if}
  </form>
{/snippet}

{#snippet newTabPage()}
  <div class="nt" style:background={BGS.find((x) => x[0] === cfg.bg)?.[1] || null} class:night={cfg.bg === "night"}>
    <div class="nt-col">
      {@html mark(b, "nt-mk")}
      <form class="nt-s" onsubmit={(e) => { e.preventDefault(); if (ntMode === "ai") { ask(ntQ); ntQ = ""; } else go(ntQ); }}>
        {#if cfg.ai}
          <div class="nt-seg" role="tablist">
            <button type="button" role="tab" aria-selected={ntMode === "search"} class:on={ntMode === "search"} onclick={() => (ntMode = "search")}><Icon name="magnifying-glass" size="13px" /> {T("Поиск", "Search")}</button>
            <button type="button" role="tab" aria-selected={ntMode === "ai"} class:on={ntMode === "ai"} onclick={() => (ntMode = "ai")}><Icon name="chat-circle" size="13px" /> Duck.ai</button>
          </div>
        {/if}
        <div class="nt-in"><input bind:value={ntQ} placeholder={ntMode === "ai" ? T("Спросите что-нибудь", "Ask anything privately") : T("Искать без отслеживания", "Search without being tracked")} aria-label={T("Поиск", "Search")} /><button aria-label={T("Искать", "Search")}><Icon name="arrow-right" size="16px" /></button></div>
      </form>
      {#if cfg.favs}
        <section>
          <h3>{T("Избранное", "Favorites")}</h3>
          <div class="nt-favs">
            {#each favs as f (f.url)}
              {@const t = tileOf(f.url, f.title)}
              <button onclick={() => sim.go(f.url)}><span class="nt-i" style:--c={t.color}>{t.letter}</span><span>{f.title}</span></button>
            {/each}
          </div>
        </section>
      {/if}
      {#if cfg.prot}
        <section class="prot">
          <h3><Icon name="shield-check" size="16px" /> {T("Защита", "Protections")}</h3>
          <p class="prot-n"><b>{stats.blocked}</b> {T("попыток слежки заблокировано", "tracking attempts blocked")}</p>
          {#each stats.sites.slice(0, 5) as s (s.host)}
            <div class="act"><span class="fi" style:--c={tileOf(s.host + "/").color}>{tileOf(s.host + "/").letter}</span><span>{s.host}</span><small>{s.trackers.length ? T(`заблокировано: ${s.trackers.length}`, `${s.trackers.length} blocked`) : T("трекеров нет", "no trackers found")}</small></div>
          {:else}<p class="dim">{T("Откройте сайт, и здесь появится, что мы заблокировали.", "Visit a site and you'll see what we blocked here.")}</p>{/each}
        </section>
      {/if}
    </div>
    <button class="nt-cust" data-wkm-anchor onclick={() => (custom = !custom)} aria-label={T("Настроить", "Customize")}><Icon name="paint-brush" size="15px" /> {T("Настроить", "Customize")}</button>
    {#if custom}
      <div class="nt-pop" role="dialog" aria-label={T("Настроить", "Customize")}>
        <b>{T("Фон", "Background")}</b>
        <div class="bgs">{#each BGS as [id, css] (id)}<button class:on={cfg.bg === id} style:background={css || "var(--bg)"} onclick={() => (cfg.bg = id)} aria-label={id}></button>{/each}</div>
        <label><input type="checkbox" bind:checked={cfg.favs} /> {T("Избранное", "Favorites")}</label>
        <label><input type="checkbox" bind:checked={cfg.prot} /> {T("Отчёт о защите", "Protections report")}</label>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet player()}
  <div class="dp" class:theater>
    <div class="dp-h"><span class="dp-logo"><Icon name="play" size="14px" /></span><b>Duck Player</b>
      <label class="dp-sw">{T("Открывать видео в Duck Player", "Open videos in Duck Player")}
        <select bind:value={cfg.player}><option value="always">{T("Всегда", "Always")}</option><option value="ask">{T("Спрашивать", "Ask")}</option><option value="never">{T("Никогда", "Never")}</option></select></label>
    </div>
    <div class="dp-v">
      <svg viewBox="0 0 640 360" class:paused={!playing} aria-label={T("Видео: откол айсберга", "Video: an iceberg calving")}>
        <defs><linearGradient id="dps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd6f5" /><stop offset="1" stop-color="#e8f6fd" /></linearGradient><linearGradient id="dpw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7fb6" /><stop offset="1" stop-color="#062c48" /></linearGradient></defs>
        <rect width="640" height="230" fill="url(#dps)" /><rect y="228" width="640" height="132" fill="url(#dpw)" />
        <g class="cloud"><ellipse cx="120" cy="70" rx="60" ry="16" fill="#fff" opacity=".8" /><ellipse cx="470" cy="50" rx="80" ry="18" fill="#fff" opacity=".7" /></g>
        <path d="M180 230 L260 90 L300 130 L350 70 L440 230Z" fill="#fff" /><path d="M300 130 L350 70 L370 230 L330 230Z" fill="#d6edf8" />
        <g class="chunk"><path d="M405 230 L432 150 L460 230Z" fill="#eaf6fc" /></g>
        <path d="M180 230 L440 230 L410 300 L210 310Z" fill="#7cc3e2" opacity=".55" />
        <g class="wave"><path d="M0 250 Q40 242 80 250 T160 250 T240 250 T320 250 T400 250 T480 250 T560 250 T640 250 T720 250" stroke="#bfe6f8" stroke-width="2" fill="none" opacity=".6" /></g>
        <g class="peng"><ellipse cx="230" cy="222" rx="6" ry="9" fill="#151a24" /><ellipse cx="230" cy="224" rx="3.5" ry="6" fill="#fff" /></g>
      </svg>
      {#if !playing}<button class="dp-big" onclick={() => (playing = true)} aria-label={T("Воспроизвести", "Play")}><Icon name="play" size="34px" /></button>{/if}
      <div class="dp-ctl">
        <button onclick={() => (playing = !playing)} aria-label={playing ? T("Пауза", "Pause") : T("Воспроизвести", "Play")}><Icon name={playing ? "pause" : "play"} size="18px" /></button>
        <input type="range" min="0" max="214" step="1" bind:value={pos} aria-label={T("Позиция", "Position")} />
        <span>{fmt(pos)} / 3:34</span>
        <button onclick={() => (muted = !muted)} aria-label={muted ? T("Включить звук", "Unmute") : T("Выключить звук", "Mute")}><Icon name={muted ? "speaker-slash" : "speaker-high"} size="18px" /></button>
        <button onclick={() => (theater = !theater)} aria-label={T("Широкий режим", "Theater mode")}><Icon name={theater ? "corners-in" : "corners-out"} size="18px" /></button>
      </div>
    </div>
    <h2>{T("Как откалывается айсберг: съёмка с соседней льдины", "How an iceberg calves: filmed from the next floe")}</h2>
    <p class="dim">{T("Канал «Пингвин ТВ» · 1997", "Penguin TV · 1997")}</p>
    <div class="dp-info"><Icon name="shield-check" size="18px" /><p>{T("Duck Player показывает видео без персональной рекламы, и просмотр не попадает в ваши рекомендации.", "Duck Player shows videos without personalised ads, and what you watch doesn't feed your recommendations.")}</p></div>
  </div>
{/snippet}

{#snippet pageArea()}
  <div class="page">
    {#if isStart}{@render newTabPage()}{:else if isPlayer}{@render player()}{:else}<Viewport {sim} ua="modern" />{/if}
    {#if sim.status && !compact}<div class="status">{sim.status}</div>{/if}
  </div>
{/snippet}

{#snippet panels()}
  {#if open === "dash"}
    <div class="pop dash" style={menuStyle} role="dialog" aria-label={T("Панель конфиденциальности", "Privacy Dashboard")}>
      <div class="d-head">{@render favicon(sim.url)}<b>{host}</b></div>
      <div class="d-big" class:off={!protOn}>{@render shield(true)}<p>{protOn ? T("Защита на этом сайте ВКЛЮЧЕНА", "Protections are ON for this site") : T("Защита на этом сайте ВЫКЛЮЧЕНА", "Protections are OFF for this site")}</p>
        <label class="tgl"><input type="checkbox" checked={protOn} onchange={() => (cfg.off = protOn ? [...cfg.off, host] : cfg.off.filter((h) => h !== host))} /><i></i></label></div>
      <details open={trackers.length > 0}><summary>{protOn ? T(`Заблокировано попыток слежки: ${trackers.length}`, `${trackers.length} tracking attempts blocked`) : T(`Загружено трекеров: ${trackers.length}`, `${trackers.length} trackers loaded`)}</summary>
        {#each trackers as [d, n] (d)}<p class="trk"><b>{n}</b><span>{d}</span></p>{:else}<p class="dim">{T("Мы не нашли на этой странице трекеров.", "We didn't find any trackers on this page.")}</p>{/each}
      </details>
      <p class="d-row"><Icon name="check-circle" size="14px" /> {host === "news.ice" || host === "penguin.ice" ? (cfg.cookies ? T("Всплывающее окно cookie обработано", "Cookie pop-up was managed") : T("Обработка окон cookie выключена", "Cookie pop-up management is off")) : T("Окон cookie не найдено", "No cookie pop-ups found")}</p>
      {#if cfg.gpc}<p class="d-row"><Icon name="check-circle" size="14px" /> {T("Сайту отправлен сигнал Global Privacy Control", "Global Privacy Control sent to this site")}</p>{/if}
      {#if broken}<p class="d-ok">{T("Спасибо! Отчёт анонимный и сохранён в этой симуляции.", "Thanks! The report is anonymous and kept in this simulation.")}</p>
      {:else}<button class="link" onclick={() => (broken = true)}>{T("Сайт не работает? Сообщите нам", "Website not working? Let us know")}</button>{/if}
    </div>
  {/if}
  {#if open === "fire"}
    <div class="pop fire" style={menuStyle} role="dialog" aria-label={T("Закрыть вкладки и стереть данные", "Close Tabs and Clear Data")}>
      <div class="f-ic"><Icon name="fire" size="28px" /></div>
      <b>{T("Закрыть вкладки и стереть данные", "Close Tabs and Clear Data")}</b>
      <div class="f-opts" role="radiogroup">
        {#each [["tab", T("Текущая вкладка", "Current Tab")], ["window", T("Текущее окно", "Current Window")], ["all", T("Все данные", "All Data")]] as [k, l] (k)}
          <label><input type="radio" name="fire" value={k} bind:group={fireScope} /> {l}</label>
        {/each}
      </div>
      <details><summary>{T(`Сайтов будет стёрто: ${sites.filter((s) => !cfg.fireproof.includes(s)).length}`, `${sites.filter((s) => !cfg.fireproof.includes(s)).length} sites will be cleared`)}</summary>
        {#each sites as s (s)}<label class="fp"><span>{s}</span><span class="fp-t"><input type="checkbox" checked={cfg.fireproof.includes(s)} onchange={() => (cfg.fireproof = cfg.fireproof.includes(s) ? cfg.fireproof.filter((x) => x !== s) : [...cfg.fireproof, s])} /> {T("Огнеупорный", "Fireproof")}</span></label>{:else}<p class="dim">{T("Истории пока нет.", "No history yet.")}</p>{/each}
      </details>
      <div class="f-btns"><button onclick={() => (open = null)}>{T("Отмена", "Cancel")}</button><button class="burn" onclick={burn}>{T("Сжечь", "Burn")}</button></div>
    </div>
  {/if}
  {#if open === "bm"}
    <div class="pop" style={menuStyle} role="dialog" aria-label={T("Закладки", "Bookmarks")}>
      <b>{T("Закладки", "Bookmarks")}</b>
      {#each sim.bookmarks as x (x.url)}<div class="bm"><button onclick={() => { open = null; sim.go(x.url); }}>{@render favicon(x.url, x.title)}<span>{x.title}</span></button><button class="x" onclick={() => sim.toggleBookmark(x.url)} aria-label={T("Удалить", "Delete")}><Icon name="x" size="11px" /></button></div>{:else}<p class="dim">{T("Закладок нет.", "No bookmarks.")}</p>{/each}
      <button class="link" disabled={isStart} onclick={bookmark}>{sim.isBookmarked() ? T("Удалить эту страницу", "Remove this page") : T("Добавить эту страницу", "Bookmark this page")}</button>
    </div>
  {/if}
  {#if open === "downloads"}
    <div class="pop" style={menuStyle || "top:84px;right:12px"} role="dialog" aria-label={T("Загрузки", "Downloads")}>
      <b>{T("Загрузки", "Downloads")}</b>
      {#each downloads as d, i (i)}<div class="dl"><Icon name="file-text" size="18px" /><span><b>{d.file}</b><small>{d.title}</small></span></div>{:else}<p class="dim">{T("Загрузок нет. Сохраните страницу через меню.", "No downloads. Save a page from the menu.")}</p>{/each}
      {#if downloads.length}<button class="link" onclick={() => (downloads = [])}>{T("Очистить", "Clear")}</button>{/if}
    </div>
  {/if}
  {#if open === "email"}
    <div class="pop" style="top:84px;right:12px" role="dialog" aria-label={T("Защита почты", "Email Protection")}>
      <b><Icon name="envelope-simple" size="16px" /> {T("Защита почты", "Email Protection")}</b>
      <p class="dim">{T("Личные адреса Duck пересылают письма во входящие, вырезав трекеры.", "Private Duck Addresses forward mail to your inbox with trackers removed.")}</p>
      {#each cfg.emails as em (em.a)}<label class="fp"><span class:dim={!em.on}>{em.a}</span><span class="fp-t"><input type="checkbox" bind:checked={em.on} /> {em.on ? T("Активен", "Active") : T("Отключён", "Deactivated")}</span></label>{/each}
      <button class="primary" onclick={newEmail}>{T("Создать личный адрес Duck", "Generate Private Duck Address")}</button>
    </div>
  {/if}
{/snippet}

{#snippet chatPanel()}
  <aside class="chat" aria-label="Duck.ai">
    <div class="ch-h"><Icon name="chat-circle" size="16px" /><b>Duck.ai</b><span class="sp"></span><button class="tbb" onclick={() => (chatLog = [])} aria-label={T("Новый чат", "New chat")} title={T("Новый чат", "New chat")}><Icon name="note-pencil" size="15px" /></button><button class="tbb" onclick={() => (chat = false)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="14px" /></button></div>
    <div class="ch-log">
      {#if !chatLog.length}<p class="dim">{T("Чаты приватны: они не сохраняются и не используются для обучения. Здесь ответы собираются из поиска по Льдине.", "Chats are private: not saved, not used for training. Here, answers come from searching the Floe.")}</p>{/if}
      {#each chatLog as m, i (i)}
        <div class="msg" class:me={m.me}><p>{m.text}</p>{#if m.links}{#each m.links as l (l.url)}<button class="ch-link" onclick={() => sim.go(l.url)}><b>{l.title}</b><small>{l.snip}</small></button>{/each}{/if}</div>
      {/each}
    </div>
    <form class="ch-in" onsubmit={(e) => { e.preventDefault(); ask(chatQ); }}><input bind:value={chatQ} placeholder={T("Спросите о браузерах", "Ask about browsers")} aria-label={T("Вопрос", "Question")} /><button aria-label={T("Отправить", "Send")}><Icon name="arrow-up" size="15px" /></button></form>
  </aside>
{/snippet}

{#snippet settingsPanel()}
  <div class="set-scrim" role="presentation">
    <div class="set" role="dialog" aria-label={T("Настройки", "Settings")}>
      <div class="set-h"><b>{T("Настройки", "Settings")}</b><span class="sp"></span><button class="tbb" onclick={() => (settings = false)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="15px" /></button></div>
      <div class="set-b">
        <h4>{T("Защита конфиденциальности", "Privacy Protections")}</h4>
        <label><input type="checkbox" bind:checked={cfg.gpc} /> Global Privacy Control (GPC)</label>
        <label><input type="checkbox" bind:checked={cfg.cookies} /> {T("Обрабатывать всплывающие окна cookie", "Manage cookie pop-ups")}</label>
        <h4>{T("Огнеупорные сайты", "Fireproof Sites")}</h4>
        {#each cfg.fireproof as s (s)}<div class="fp"><span>{s}</span><button class="link" onclick={() => (cfg.fireproof = cfg.fireproof.filter((x) => x !== s))}>{T("Удалить", "Remove")}</button></div>{:else}<p class="dim">{T("Нет. Отметьте сайт в окне Fire Button.", "None. Mark a site in the Fire Button window.")}</p>{/each}
        <h4>Duck Player</h4>
        <label><select bind:value={cfg.player}><option value="always">{T("Всегда открывать", "Always open")}</option><option value="ask">{T("Спрашивать", "Ask every time")}</option><option value="never">{T("Никогда", "Never")}</option></select></label>
        <h4>Duck.ai</h4>
        <label><input type="checkbox" bind:checked={cfg.ai} /> {T("Показывать Duck.ai", "Show Duck.ai")}</label>
        <h4>{T("Внешний вид", "Appearance")}</h4>
        <label><input type="checkbox" bind:checked={cfg.bmBar} /> {T("Панель закладок", "Bookmarks bar")}</label>
        <p class="dim">{T("Тема следует за системой.", "The theme follows the system.")}</p>
      </div>
    </div>
  </div>
{/snippet}

<div class="ddg" class:compact data-dark={sim.dark} bind:this={root}>
  {#if !compact}
    <div class="win" class:min={win.min} class:full={win.full}>
      <div class="tabbar">
        <WkLights {sim} {win} size={13} />
        <div class="tabs" role="tablist">
          {#each sim.tabs as t, i (t.id)}
            <div class="tab" class:on={i === sim.ti} role="tab" tabindex="0" aria-selected={i === sim.ti} onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)} title={titleOf(t)}>
              {#if t.busy}<span class="spin"></span>{:else}{@render favicon(t.h[t.i], t.title)}{/if}<span class="tt">{titleOf(t)}</span>
              <button class="tx" onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="10px" /></button>
            </div>
          {/each}
          <button class="tnew" onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="14px" /></button>
        </div>
        <button class="firebtn" data-wkm-anchor onclick={(e) => pop("fire", e, "right")} aria-label="Fire Button" title={T("Закрыть вкладки и стереть данные", "Close tabs and clear data")}><Icon name="fire" size="17px" /></button>
      </div>
      <div class="nav">
        <button class="tbb" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="arrow-left" size="16px" /></button>
        <button class="tbb" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="arrow-right" size="16px" /></button>
        <button class="tbb" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} size="16px" /></button>
        {@render address()}
        {#if cfg.ai}<button class="tbb" class:on={chat} onclick={() => (chat = !chat)} aria-label="Duck.ai" title="Duck.ai"><Icon name="chat-circle" size="17px" /></button>{/if}
        <button class="tbb" data-wkm-anchor onclick={(e) => pop("bm", e, "right")} aria-label={T("Закладки", "Bookmarks")} title={T("Закладки", "Bookmarks")}><Icon name="bookmarks-simple" size="17px" /></button>
        <button class="tbb" data-wkm-anchor onclick={(e) => pop("downloads", e, "right")} aria-label={T("Загрузки", "Downloads")} title={T("Загрузки", "Downloads")}><Icon name="download-simple" size="17px" /></button>
        <button class="tbb" data-wkm-anchor onclick={(e) => pop("more", e, "right")} aria-label={T("Ещё", "More")} title={T("Ещё", "More")}><Icon name="dots-three-vertical" size="17px" /></button>
      </div>
      {#if cfg.bmBar}<div class="bmbar">{#each sim.bookmarks as x (x.url)}<button onclick={() => sim.go(x.url)}>{@render favicon(x.url, x.title)}<span>{x.title}</span></button>{/each}</div>{/if}
      {#if finding}
        <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
          <input bind:this={findInput} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти", "Find")} />
          <small>{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1}/${sim.find.count}` : "0/0") : ""}</small>
          <button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="13px" /></button>
          <button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="13px" /></button>
          <button type="button" onclick={() => { finding = false; sim.find = null; }} aria-label={T("Закрыть", "Close")}><Icon name="x" size="13px" /></button>
        </form>
      {/if}
      <div class="body">{@render pageArea()}{#if chat}{@render chatPanel()}{/if}</div>
      {@render panels()}
      {#if open === "more"}<WkMenu items={moreMenu} variant="ddg" style={menuStyle} onclose={() => (open = null)} />{/if}
      {#if settings}{@render settingsPanel()}{/if}
      {#if burning}<div class="flames" aria-hidden="true">{#each Array(14) as _, i (i)}<i style:--x="{(i * 7.3) % 100}%" style:--d="{(i % 5) * 0.08}s" style:--s={0.7 + (i % 4) * 0.25}></i>{/each}</div>{/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
    <WkDockTile {sim} {b} {win} />
  {:else}
    <!-- DuckDuckGo for iPhone -->
    <div class="ios">
      <div class="ios-top">{@render address()}</div>
      {#if finding}
        <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
          <input bind:this={findInput} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти", "Find")} />
          <small>{sim.find?.count ? `${sim.find.index + 1}/${sim.find.count}` : ""}</small>
          <button type="button" onclick={() => sim.findStep(1)} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="16px" /></button>
          <button type="button" onclick={() => { finding = false; sim.find = null; }} aria-label={T("Закрыть", "Close")}><Icon name="x" size="16px" /></button>
        </form>
      {/if}
      <div class="body">{@render pageArea()}{#if chat}{@render chatPanel()}{/if}</div>
      <div class="ios-tb">
        <button onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="arrow-left" size="22px" /></button>
        <button onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="arrow-right" size="22px" /></button>
        <button class="firebtn" onclick={() => (open = "fire")} aria-label="Fire Button"><Icon name="fire" size="24px" /></button>
        <button onclick={() => (showTabs = true)} aria-label={T("Вкладки", "Tabs")}><span class="tabs-n">{sim.tabs.length}</span></button>
        <button onclick={() => (open = "more")} aria-label={T("Меню", "Menu")}><Icon name="list" size="22px" /></button>
      </div>
      {#if open === "fire"}<div class="sheet-scrim" role="presentation" onclick={() => (open = null)}></div>{/if}
      {#if open === "fire" || open === "dash" || open === "bm" || open === "email" || open === "downloads"}
        {#if open === "dash"}<div class="sheet-scrim" role="presentation" onclick={() => (open = null)}></div>{/if}
        <div class="ios-sheet">{@render panels()}</div>
      {/if}
      {#if open === "more"}<WkMenu items={moreMenu.filter((m) => !m.items).concat([{ label: T("Закладки", "Bookmarks"), icon: "bookmark-simple", act: () => (open = "bm") }])} variant="ddg" style="left:10px;right:10px;bottom:70px;max-width:none" onclose={() => (open = null)} />{/if}
      {#if showTabs}
        <div class="tsw" role="dialog" aria-label={T("Вкладки", "Tabs")}>
          <div class="tsw-h"><button class="link" onclick={() => { sim.newTab(); showTabs = false; }}><Icon name="plus" size="18px" /> {T("Новая", "New")}</button><b>{T(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} Tabs`)}</b><button class="link" onclick={() => (showTabs = false)}>{T("Готово", "Done")}</button></div>
          <div class="tsw-g">
            {#each sim.tabs as t, i (t.id)}
              <div class="tsw-c" class:on={i === sim.ti}>
                <button class="tsw-p" onclick={() => { sim.switchTab(i); showTabs = false; }}>{@render favicon(t.h[t.i], t.title)}<span>{titleOf(t)}</span><small>{hostOf(t.h[t.i] ?? "")}</small></button>
                <button class="x" onclick={() => sim.closeTab(i)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="12px" /></button>
              </div>
            {/each}
          </div>
        </div>
      {/if}
      {#if settings}{@render settingsPanel()}{/if}
      {#if burning}<div class="flames" aria-hidden="true">{#each Array(10) as _, i (i)}<i style:--x="{(i * 10.7) % 100}%" style:--d="{(i % 5) * 0.08}s" style:--s={0.7 + (i % 4) * 0.25}></i>{/each}</div>{/if}
      {#if toast}<div class="toast" role="status">{toast}</div>{/if}
      <Dialog {sim} variant="modern" />
    </div>
  {/if}
</div>

<style>
  .ddg { --ink: #222; --dim: #777; --tabbar: #e5e5e5; --nav: #fff; --tab: #fff; --line: rgba(0, 0, 0, .1); --field: #f2f2f2; --bg: #fafafa; --card: #fff; --acc: #3969ef; --duck: #de5833; --hov: rgba(0, 0, 0, .06);
    position: relative; width: 100%; height: 100%; color: var(--ink); font: 13px/1.3 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; }
  .ddg[data-dark="true"] { --ink: #eee; --dim: #a0a0a0; --tabbar: #1d1d1d; --nav: #333; --tab: #333; --line: rgba(255, 255, 255, .1); --field: #262626; --bg: #2a2a2a; --card: #333; --acc: #7295f6; --hov: rgba(255, 255, 255, .08); }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--nav); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; transform-origin: 50% 100%; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 900; border-radius: 0; }
  .sp { flex: 1; }
  .tabbar { height: 38px; flex: none; display: flex; align-items: flex-end; gap: 8px; padding: 0 8px 0 12px; background: var(--tabbar); }
  .tabbar > :global(.lights) { align-self: center; margin-right: 8px; }
  .tabs { flex: 1; min-width: 0; display: flex; align-items: flex-end; height: 100%; }
  .tab { position: relative; flex: 0 1 220px; min-width: 60px; height: 32px; display: flex; align-items: center; gap: 7px; padding: 0 26px 0 12px; border-radius: 8px 8px 0 0; color: var(--ink); cursor: default; }
  .tab:not(.on) + .tab:not(.on)::before { content: ""; position: absolute; left: 0; top: 9px; bottom: 9px; width: 1px; background: var(--line); }
  .tab:hover:not(.on) { background: var(--hov); }
  .tab.on { background: var(--nav); }
  .tt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx { position: absolute; right: 6px; width: 18px; height: 18px; border: 0; border-radius: 4px; display: grid; place-items: center; background: none; color: var(--dim); opacity: 0; cursor: default; }
  .tab:hover .tx, .tab.on .tx { opacity: 1; }
  .tx:hover { background: var(--hov); }
  .tnew { width: 28px; height: 28px; margin: 0 0 2px 4px; border: 0; border-radius: 6px; background: none; color: var(--ink); display: grid; place-items: center; cursor: default; }
  .tnew:hover { background: var(--hov); }
  .firebtn { align-self: center; width: 30px; height: 28px; border: 0; border-radius: 6px; background: none; color: var(--ink); display: grid; place-items: center; cursor: default; }
  .firebtn:hover { background: color-mix(in srgb, var(--duck) 18%, transparent); color: var(--duck); }
  .nav { height: 44px; flex: none; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: var(--nav); border-bottom: 1px solid var(--line); }
  .tbb { height: 30px; min-width: 30px; border: 0; border-radius: 6px; background: none; color: var(--ink); display: grid; place-items: center; cursor: default; flex: none; }
  .tbb:hover:not(:disabled), .tbb.on { background: var(--hov); }
  .tbb:disabled { opacity: .3; }
  .addr { position: relative; flex: 1; min-width: 0; height: 32px; margin: 0 6px; display: flex; align-items: center; gap: 2px; padding: 0 4px; border-radius: 8px; background: var(--field); }
  .addr.editing { background: var(--nav); box-shadow: 0 0 0 2px var(--acc); }
  .addr input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; color: inherit; font: 13px/1 inherit; font-family: inherit; padding: 0 6px; }
  .addr input.hidden-b { opacity: 0; }
  .a-shield { height: 26px; min-width: 26px; border: 0; border-radius: 6px; background: none; color: var(--dim); display: grid; place-items: center; flex: none; cursor: default; }
  .a-shield.ok { color: #21a336; }
  .a-shield.off { color: #e5332a; }
  .a-shield:hover:not(:disabled) { background: var(--hov); }
  .a-shield:disabled { opacity: .5; }
  .a-ic { width: 26px; height: 26px; border: 0; border-radius: 6px; background: none; color: var(--dim); display: grid; place-items: center; cursor: default; }
  .a-ic.on { color: var(--acc); }
  .badge { position: absolute; left: 34px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; background: #21a336; color: #fff; font-weight: 600; font-size: 12px; white-space: nowrap; animation: badge 2.6s ease both; }
  @keyframes badge { 0% { clip-path: inset(0 100% 0 0 round 999px); } 15%, 80% { clip-path: inset(0 0 0 0 round 999px); opacity: 1; } 100% { opacity: 0; } }
  .prog { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--acc); border-radius: 2px; }
  .sugs { position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 30; padding: 5px; border-radius: 10px; background: var(--card); box-shadow: 0 0 0 .5px var(--line), 0 14px 34px -10px rgba(0, 0, 0, .35); }
  .sugs button { width: 100%; display: flex; align-items: center; gap: 9px; height: 28px; padding: 0 8px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; cursor: default; }
  .sugs button.on { background: var(--acc); color: #fff; }
  .sugs small { color: var(--dim); } .sugs button.on small { color: #fff; }
  .sg-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fi { width: 16px; height: 16px; flex: none; border-radius: 4px; display: grid; place-items: center; background: var(--c); color: #fff; font: 700 9.5px/1 -apple-system, Inter, sans-serif; }
  .fi-dax { background: none; }
  .fi-dax :global(.fi-mk) { --s: 16px; }
  .bmbar { flex: none; display: flex; gap: 2px; padding: 3px 10px; background: var(--nav); border-bottom: 1px solid var(--line); }
  .bmbar button { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px; border: 0; border-radius: 6px; background: none; color: var(--ink); font: 12px/1 inherit; font-family: inherit; cursor: default; }
  .bmbar button:hover { background: var(--hov); }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .page { position: relative; flex: 1; min-width: 0; background: #fff; }
  .ddg[data-dark="true"] .page { background: #1c1c1c; }
  .status { position: absolute; left: 6px; bottom: 6px; max-width: 60%; padding: 3px 8px; border-radius: 6px; background: var(--card); box-shadow: 0 0 0 .5px var(--line), 0 2px 6px rgba(0, 0, 0, .15); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; z-index: 3; }
  .find { flex: none; display: flex; align-items: center; gap: 6px; padding: 5px 10px; background: var(--nav); border-bottom: 1px solid var(--line); color: var(--dim); }
  .find input { flex: 0 1 260px; height: 26px; border: 0; border-radius: 6px; padding: 0 8px; background: var(--field); color: var(--ink); font: inherit; outline: 0; }
  .find button { height: 26px; min-width: 26px; border: 0; border-radius: 6px; background: var(--hov); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .find button:disabled { opacity: .4; }
  /* new tab */
  .nt { position: relative; height: 100%; overflow: auto; background: var(--bg); }
  .nt.night { color: #fff; --dim: #c8c8d8; }
  .nt-col { max-width: 620px; margin: 0 auto; padding: 9vh 20px 60px; display: grid; gap: 26px; justify-items: center; }
  .nt :global(.nt-mk) { --s: 76px; box-shadow: 0 10px 30px -12px var(--duck); }
  .nt-s { width: 100%; display: grid; gap: 8px; justify-items: center; }
  .nt-seg { display: inline-flex; padding: 3px; border-radius: 999px; background: var(--hov); }
  .nt-seg button { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 14px; border: 0; border-radius: 999px; background: none; color: inherit; font: 500 13px/1 inherit; font-family: inherit; cursor: pointer; }
  .nt-seg button.on { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgba(0, 0, 0, .15); }
  .nt-in { width: 100%; height: 48px; display: flex; align-items: center; padding: 0 6px 0 18px; border-radius: 999px; background: var(--card); box-shadow: 0 0 0 1px var(--line), 0 6px 18px -10px rgba(0, 0, 0, .3); }
  .nt-in input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); font: 15px/1 inherit; font-family: inherit; }
  .nt-in button { width: 38px; height: 38px; border: 0; border-radius: 50%; background: var(--duck); color: #fff; display: grid; place-items: center; cursor: pointer; }
  section { width: 100%; }
  h3 { display: flex; align-items: center; gap: 6px; margin: 0 0 12px; font-size: 14px; }
  .nt-favs { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 14px 6px; }
  .nt-favs button { display: grid; justify-items: center; gap: 6px; border: 0; background: none; color: inherit; font: 12px/1.2 inherit; font-family: inherit; cursor: pointer; min-width: 0; }
  .nt-favs button span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nt-i { width: 56px; height: 56px; border-radius: 12px; display: grid; place-items: center; background: var(--card); color: var(--c); font: 700 24px/1 -apple-system, Inter, sans-serif; box-shadow: 0 0 0 1px var(--line); }
  .nt-favs button:hover .nt-i { box-shadow: 0 0 0 2px var(--acc); }
  .prot { padding: 16px 18px; border-radius: 14px; background: var(--card); color: var(--ink); box-shadow: 0 0 0 1px var(--line); }
  .prot h3 :global(svg) { color: #21a336; }
  .prot-n { margin: 0 0 10px; } .prot-n b { font-size: 22px; }
  .act { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--line); }
  .act span:not(.fi) { flex: 1; }
  .act small { color: var(--dim); }
  .nt-cust { position: absolute; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--card); color: var(--ink); box-shadow: 0 0 0 1px var(--line); font: inherit; cursor: pointer; }
  .nt-pop { position: absolute; right: 16px; bottom: 54px; width: 240px; padding: 12px; border-radius: 12px; background: var(--card); color: var(--ink); box-shadow: 0 0 0 1px var(--line), 0 12px 30px -8px rgba(0, 0, 0, .35); display: grid; gap: 8px; z-index: 4; }
  .nt-pop label { display: flex; gap: 8px; align-items: center; }
  .bgs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .bgs button { aspect-ratio: 1; border-radius: 8px; border: 0; box-shadow: inset 0 0 0 1px var(--line); cursor: pointer; }
  .bgs button.on { box-shadow: 0 0 0 2px var(--acc); }
  .dim { color: var(--dim); }
  /* popovers */
  .pop { position: absolute; z-index: 60; width: 300px; max-height: 70%; overflow: auto; padding: 14px; border-radius: 12px; background: var(--card); color: var(--ink); box-shadow: 0 0 0 .5px var(--line), 0 14px 34px -8px rgba(0, 0, 0, .35); display: grid; gap: 10px; }
  .pop p { margin: 0; }
  .d-head { display: flex; align-items: center; gap: 8px; font-size: 14px; }
  .d-big { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, #21a336 12%, transparent); color: #1a7f2b; }
  .d-big.off { background: color-mix(in srgb, #e5332a 12%, transparent); color: #c42a22; }
  .d-big p { font-weight: 600; }
  .tgl { position: relative; width: 36px; height: 20px; }
  .tgl input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; z-index: 1; }
  .tgl i { position: absolute; inset: 0; border-radius: 999px; background: #bbb; transition: background .15s; }
  .tgl i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; }
  .tgl input:checked + i { background: #21a336; }
  .tgl input:checked + i::after { transform: translateX(16px); }
  details summary { cursor: pointer; font-weight: 500; }
  .trk { display: flex; gap: 8px; padding: 4px 0 0 14px; } .trk span { color: var(--dim); }
  .d-row { display: flex; gap: 6px; align-items: center; color: var(--dim); }
  .d-row :global(svg) { color: #21a336; }
  .d-ok { color: #21a336; }
  .link { border: 0; background: none; color: var(--acc); font: inherit; padding: 0; text-align: left; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
  .link:disabled { opacity: .4; }
  .fire { justify-items: center; text-align: center; }
  .f-ic { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--duck) 15%, transparent); color: var(--duck); }
  .f-opts { width: 100%; display: grid; gap: 6px; text-align: left; }
  .f-opts label { display: flex; gap: 8px; align-items: center; padding: 6px 10px; border-radius: 8px; background: var(--hov); }
  .fire details { width: 100%; text-align: left; }
  .fp { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 4px 0; }
  .fp-t { display: flex; gap: 4px; align-items: center; color: var(--dim); font-size: 12px; }
  .f-btns { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .f-btns button, .primary { height: 32px; border: 0; border-radius: 8px; background: var(--hov); color: var(--ink); font: 500 13px/1 inherit; font-family: inherit; cursor: pointer; }
  .f-btns .burn { background: var(--duck); color: #fff; }
  .primary { background: var(--acc); color: #fff; padding: 0 14px; }
  .bm { display: flex; align-items: center; }
  .bm button:first-child { flex: 1; display: flex; gap: 8px; align-items: center; height: 28px; padding: 0 6px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .bm button:first-child:hover { background: var(--hov); }
  .x { width: 22px; height: 22px; border: 0; border-radius: 50%; background: none; color: var(--dim); display: grid; place-items: center; cursor: pointer; }
  .dl { display: flex; gap: 8px; align-items: center; } .dl span { display: grid; min-width: 0; } .dl small { color: var(--dim); }
  /* Duck.ai */
  .chat { width: 320px; flex: none; display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); }
  .ch-h { height: 40px; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 12px; border-bottom: 1px solid var(--line); }
  .ch-log { flex: 1; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
  .ch-log > p { margin: 0; font-size: 12px; }
  .msg { align-self: flex-start; max-width: 92%; padding: 8px 12px; border-radius: 14px; background: var(--card); box-shadow: 0 0 0 1px var(--line); display: grid; gap: 6px; }
  .msg p { margin: 0; }
  .msg.me { align-self: flex-end; background: var(--acc); color: #fff; box-shadow: none; }
  .ch-link { display: grid; text-align: left; gap: 2px; padding: 6px 8px; border: 0; border-radius: 8px; background: var(--hov); color: inherit; font: inherit; cursor: pointer; }
  .ch-link small { color: var(--dim); }
  .ch-in { display: flex; gap: 6px; padding: 10px; border-top: 1px solid var(--line); }
  .ch-in input { flex: 1; min-width: 0; height: 34px; border: 0; border-radius: 999px; padding: 0 14px; background: var(--card); color: var(--ink); box-shadow: 0 0 0 1px var(--line); font: inherit; outline: 0; }
  .ch-in button { width: 34px; height: 34px; border: 0; border-radius: 50%; background: var(--duck); color: #fff; display: grid; place-items: center; cursor: pointer; }
  /* Duck Player */
  .dp { height: 100%; overflow: auto; padding: 18px 24px 40px; background: var(--bg); color: var(--ink); display: grid; gap: 10px; align-content: start; max-width: 1000px; margin: 0 auto; }
  .dp.theater { max-width: none; }
  .dp-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .dp-logo { width: 24px; height: 24px; border-radius: 6px; background: var(--duck); color: #fff; display: grid; place-items: center; }
  .dp-sw { margin-left: auto; display: flex; align-items: center; gap: 8px; color: var(--dim); }
  .dp-sw select { font: inherit; border-radius: 6px; padding: 2px 6px; }
  .dp-v { position: relative; border-radius: 12px; overflow: hidden; background: #000; aspect-ratio: 16 / 9; }
  .dp-v svg { width: 100%; height: 100%; display: block; }
  .dp-v .cloud { animation: drift 30s linear infinite; }
  .dp-v .chunk { transform-origin: 432px 230px; animation: calve 9s ease-in infinite; }
  .dp-v .wave { animation: wave 3s linear infinite; }
  .dp-v .peng { animation: waddle 1.2s ease-in-out infinite alternate; }
  .dp-v svg.paused * { animation-play-state: paused !important; }
  @keyframes drift { to { transform: translateX(-120px); } }
  @keyframes calve { 0%, 40% { transform: none; } 70% { transform: rotate(18deg) translate(10px, 6px); } 100% { transform: rotate(40deg) translate(30px, 60px); opacity: 0; } }
  @keyframes wave { to { transform: translateX(-80px); } }
  @keyframes waddle { to { transform: translateX(16px); } }
  .dp-big { position: absolute; inset: 0; margin: auto; width: 72px; height: 72px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .55); color: #fff; display: grid; place-items: center; cursor: pointer; }
  .dp-ctl { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: linear-gradient(transparent, rgba(0, 0, 0, .7)); color: #fff; }
  .dp-ctl button { width: 32px; height: 32px; border: 0; background: none; color: #fff; display: grid; place-items: center; cursor: pointer; }
  .dp-ctl input { flex: 1; accent-color: var(--duck); }
  .dp-ctl span { font-variant-numeric: tabular-nums; font-size: 12px; }
  .dp h2 { margin: 6px 0 0; font-size: 18px; }
  .dp p { margin: 0; }
  .dp-info { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; background: var(--card); box-shadow: 0 0 0 1px var(--line); }
  .dp-info :global(svg) { color: #21a336; flex: none; }
  /* settings */
  .set-scrim { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0, 0, 0, .2); }
  .set { width: min(460px, 94%); max-height: 86%; display: flex; flex-direction: column; border-radius: 14px; overflow: hidden; background: var(--card); color: var(--ink); box-shadow: 0 30px 70px -20px rgba(0, 0, 0, .5); }
  .set-h { height: 44px; display: flex; align-items: center; padding: 0 8px 0 16px; border-bottom: 1px solid var(--line); }
  .set-b { padding: 6px 18px 18px; overflow: auto; display: grid; gap: 8px; }
  .set-b h4 { margin: 10px 0 0; }
  .set-b label { display: flex; gap: 8px; align-items: center; }
  .set-b p { margin: 0; }
  /* flames */
  .flames { position: absolute; inset: 0; z-index: 95; pointer-events: none; overflow: hidden; animation: scorch 1.3s ease-in both; }
  @keyframes scorch { 0% { background: transparent; } 60% { background: rgba(255, 120, 30, .25); } 100% { background: rgba(255, 255, 255, 0); } }
  .flames i { position: absolute; left: var(--x); bottom: -40%; width: calc(160px * var(--s)); height: calc(320px * var(--s)); margin-left: -80px; border-radius: 50% 50% 45% 45% / 60% 60% 40% 40%;
    background: radial-gradient(60% 50% at 50% 70%, #fff6a8, #ffb21e 35%, #ff5a1f 60%, rgba(222, 88, 51, 0) 75%); filter: blur(6px); animation: rise 1.25s cubic-bezier(.3, .6, .4, 1) var(--d) both; mix-blend-mode: screen; }
  @keyframes rise { 0% { transform: translateY(0) scale(.6); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(-150%) scale(1.3); opacity: 0; } }
  .toast { position: absolute; top: 92px; left: 50%; transform: translateX(-50%); z-index: 96; padding: 8px 16px; border-radius: 999px; background: rgba(30, 30, 30, .9); color: #fff; white-space: nowrap; }
  .spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid rgba(127, 127, 127, .3); border-top-color: var(--duck); animation: spin .8s linear infinite; flex: none; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .win :global(.dlg), .ios :global(.dlg) { --dlg-accent: #3969ef; }
  /* iOS */
  .ios { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--nav); }
  .ios-top { flex: none; padding: 8px 10px; background: var(--nav); border-bottom: 1px solid var(--line); }
  .ios-top .addr { margin: 0; height: 40px; border-radius: 10px; }
  .ios-top .addr input { font-size: 16px; }
  .ios-top .sugs button { height: 40px; }
  .ios .chat { position: absolute; inset: 0; width: auto; z-index: 5; }
  .ios-tb { flex: none; display: flex; justify-content: space-around; align-items: center; padding: 4px 6px 8px; background: var(--nav); border-top: 1px solid var(--line); }
  .ios-tb button { width: 52px; height: 44px; border: 0; background: none; color: var(--ink); display: grid; place-items: center; }
  .ios-tb button:disabled { opacity: .3; }
  .ios-tb .firebtn { width: 56px; height: 44px; border-radius: 12px; background: color-mix(in srgb, var(--duck) 14%, transparent); color: var(--duck); align-self: center; }
  .tabs-n { width: 22px; height: 22px; border: 2px solid currentColor; border-radius: 6px; display: grid; place-items: center; font: 700 11px/1 inherit; font-family: inherit; }
  .sheet-scrim { position: absolute; inset: 0; z-index: 55; background: rgba(0, 0, 0, .3); }
  .ios-sheet .pop { left: 10px !important; right: 10px !important; top: auto !important; bottom: 70px; width: auto; }
  .tsw { position: absolute; inset: 0; z-index: 40; display: flex; flex-direction: column; background: var(--bg); }
  .tsw-h { height: 52px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; border-bottom: 1px solid var(--line); }
  .tsw-h .link { min-height: 40px; }
  .tsw-g { flex: 1; overflow: auto; padding: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-content: start; }
  .tsw-c { position: relative; border-radius: 14px; background: var(--card); box-shadow: 0 0 0 1px var(--line); }
  .tsw-c.on { box-shadow: 0 0 0 2px var(--duck); }
  .tsw-p { width: 100%; min-height: 110px; display: grid; justify-items: start; align-content: start; gap: 6px; padding: 12px; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
  .tsw-p span:not(.fi) { font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .tsw-p small { color: var(--dim); }
  .tsw-c .x { position: absolute; right: 6px; top: 6px; width: 30px; height: 30px; }
  .ios .toast { top: 70px; }
</style>
