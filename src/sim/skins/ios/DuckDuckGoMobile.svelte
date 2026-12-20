<!--
  DuckDuckGo for iPhone. The address bar (top by default, or bottom) with the Privacy Dashboard shield
  and Duck.ai; five buttons below with the flame in the middle. The Fire Button asks what to delete,
  plays one of three animations drawn on a canvas and really wipes the tabs, history, site data and
  chats of this browser, except Fireproof sites. Fire Tabs are a second set burned on their own.
  Duck.ai is honest: answers are quoted from the .ice index and the open page.
-->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import { hostOf, suggest, shortcuts, trackersFor, privacyStats, copyText, TILES } from "$sim/skins/webkit/wk.svelte";
  import { answerIndex, readPage, respond, searchIx, type Answer } from "$sim/skins/ai/shared/brain";
  import { showCite } from "$sim/skins/ai/shared/util";
  import AiAnswer from "$sim/skins/ai/shared/AiAnswer.svelte";
  import { phoneOf, TabSets, seedBehind, drag, hold } from "./parts/phone.svelte";
  import IosPage from "./parts/IosPage.svelte";
  import IosDeck from "./parts/IosDeck.svelte";
  import IosSheet from "./parts/IosSheet.svelte";
  import IosMenu, { type IosItem } from "./parts/IosMenu.svelte";
  import IosAlert from "./parts/IosAlert.svelte";
  import IosShare from "./parts/IosShare.svelte";
  import IosMarks from "./parts/IosMarks.svelte";
  import IosPrefs, { type PrefGroup } from "./parts/IosPrefs.svelte";
  import IosFav from "./parts/IosFav.svelte";
  import IosThumb from "./parts/IosThumb.svelte";
  import DuckFire, { type Flame } from "./parts/DuckFire.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const sets = new TabSets(sim, "Fire");
  // svelte-ignore state_referenced_locally
  onDestroy(seedBehind(sim, ["news.ice/", "wiki.ice/duckduckgo-mobile"]));

  interface Cfg { bar: "top" | "bottom"; flame: Flame; ai: boolean; fullUrl: boolean; fireproof: string[]; off: string[]; desktop: string[]; burned: number; gpc: boolean; cookies: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ bar: "top", flame: "inferno", ai: true, fullUrl: false, fireproof: [], off: [], desktop: [], burned: 0, gpc: true, cookies: true, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  // svelte-ignore state_referenced_locally
  let chats = $state<{ q: string; a: Answer }[]>([]);

  type Sheet = "fire" | "dash" | "share" | "marks" | "settings" | "fireproof" | "link";
  let sheet = $state<Sheet | null>(null);
  let menu = $state<"main" | "addr" | "back" | number | null>(null);
  let tabs = $state(false);
  let ai = $state(false);
  let aiQ = $state("");
  let editing = $state(false);
  let mode = $state<"search" | "ai">("search");
  let q = $state("");
  let finding = $state(false);
  let fq = $state("");
  let min = $state(false);
  let burning = $state<(() => void) | null>(null);
  let what = $state({ tabs: true, data: true, chats: true });
  let badge = $state<string | null>(null);
  let badgeT: ReturnType<typeof setTimeout> | undefined;
  let toast = $state<{ m: string; act?: { label: string; run: () => void } } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let chatEl = $state<HTMLDivElement>();
  let deck = $state<ReturnType<typeof IosDeck>>();

  phone.settings = () => (sheet = "settings");
  const isStart = $derived(sim.page ? sim.page.kind === "newtab" : sim.url === "newtab");
  const dark = $derived(sim.dark);
  const host = $derived(hostOf(sim.url));
  const bottom = $derived(cfg.bar === "bottom");
  const on = $derived(!cfg.off.includes(host));
  const trackers = $derived(isStart ? [] : trackersFor(sim.url));
  const stats = $derived(privacyStats(sim));
  const desktop = $derived(cfg.desktop.includes(host));
  const folded = $derived(min && !isStart && !editing && !finding);
  const sugs = $derived(editing && q.trim() ? suggest(sim, q, 6, true) : []);
  const ix = $derived(editing && q.trim().length > 1 ? searchIx(q, sim.lang, 4).filter((d) => !sugs.some((s) => s.url === d.url)) : []);
  const favs = $derived([...sim.bookmarks, ...TILES.filter(([u]) => !sim.bookmarks.some((x) => x.url === u)).map(([url, ru, en]) => ({ url, title: T(ru, en) }))].slice(0, 8));
  const title = (t: Tab) => (t.page?.kind === "newtab" ? T("Новая вкладка", "New Tab") : t.title || hostOf(t.h[t.i] ?? ""));
  const clean = $derived(sim.url.split("?")[0]);

  $effect(() => { phone.tint = burning ? "light" : null; return () => { phone.tint = null; }; });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  // After a page loads the address bar says for a moment what was stopped.
  $effect(() => {
    const p = sim.page;
    untrack(() => {
      min = false; badge = null; clearTimeout(badgeT);
      if (!p || p.kind !== "page" || !on) return;
      const n = trackers.length;
      badge = n ? T(`Заблокировано трекеров: ${n}`, n === 1 ? "1 tracker blocked" : `${n} trackers blocked`) : cfg.cookies && host === "home.ice" ? T("Cookie обработаны", "Cookies Managed") : null;
      if (badge) badgeT = setTimeout(() => (badge = null), 2400);
    });
  });

  function flash(m: string, act?: { label: string; run: () => void }) { toast = { m, act }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), act ? 4200 : 2000); }
  function edit(m: "search" | "ai" = "search") { menu = null; mode = cfg.ai ? m : "search"; q = isStart || m === "ai" ? "" : sim.displayUrl(true); editing = true; setTimeout(() => { input?.focus(); input?.select(); }, 30); }
  function done() { editing = false; input?.blur(); }
  function go(u: string) { done(); if (u.trim()) sim.go(u); }
  function submit() { if (mode === "ai") { const s = q; done(); openAi(s); } else go(q); }
  function openFind() { sheet = null; menu = null; finding = true; fq = ""; setTimeout(() => findInput?.focus(), 60); }
  function endFind() { finding = false; sim.find = null; }
  function bookmark() { const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Закладка удалена", "Bookmark deleted") : T("Закладка добавлена", "Bookmark added"), was ? { label: T("Вернуть", "Undo"), run: () => sim.toggleBookmark() } : undefined); }
  function openAi(s = "") { ai = true; if (s.trim()) ask(s); }
  function ask(s: string) {
    const t = s.trim();
    if (!t) return;
    const d = !isStart && /стран|page|this|здесь|эт[аоу]/i.test(t) ? readPage(sim.page, sim.url, sim.tab?.id) : null;
    chats = [...chats, { q: t, a: d ? respond(t, [d], sim.lang) : answerIndex(t, sim.lang) }];
    aiQ = "";
    setTimeout(() => chatEl?.lastElementChild?.scrollIntoView({ block: "start", behavior: "smooth" }), 40);
  }

  // ---------- the Fire Button ----------
  const keep = (u: string) => cfg.fireproof.includes(hostOf(u));
  function burn(scope: "all" | "tab" | "fire") {
    sheet = null; tabs = false; menu = null; endFind(); done();
    const work = () => {
      const n = scope === "tab" ? 1 : sim.tabs.length;
      if (scope === "tab") {
        const urls = sim.tab?.h ?? [];
        sim.visits = sim.visits.filter((v) => !urls.includes(v.url) || keep(v.url));
        sim.closeTab();
        sim.closed = sim.closed.slice(0, -1);
      } else if (scope === "fire") {
        // Fire Tabs go with everything they knew; normal tabs wait where they were.
        sim.stop(); sim.tabs = []; sim.closed = []; sets.toMain(); sets.list[1].tabs = [];
      } else {
        if (what.data) { sim.visits = sim.visits.filter((v) => keep(v.url)); sim.closed = []; cfg.desktop = []; }
        if (what.chats) chats = [];
        if (what.tabs) { sim.stop(); if (sets.priv) { sim.tabs = []; sets.toMain(); } sets.list[1].tabs = []; sim.tabs = []; sim.boot("newtab"); sim.closed = []; }
      }
      cfg.burned += n;
    };
    const end = () => { burning = null; flash(scope === "tab" ? T("Вкладка и её данные удалены", "Tab and its data deleted") : scope === "fire" ? T("Огненные вкладки сожжены", "Fire Tabs burned") : T("Выбранное удалено", "Everything you chose is gone")); };
    if (cfg.flame === "none" || prefs.reducedMotion) { work(); end(); return; }
    sim.sound("whoosh");
    burning = end;
    setTimeout(work, 700); // the screen is fully covered by then
  }
  const swipe = { move: (d: number, a: "x" | "y") => { if (a === "x") deck?.move(d); }, end: (d: number, a: "x" | "y", v: number) => { if (a === "x") deck?.end(d, v); else if (Math.abs(d) > 30) tabs = true; } };

  const mainMenu = $derived<IosItem[]>([
    { label: "", row: [
      { label: T("Новая вкладка", "New Tab"), icon: "plus", note: T("Вкладка", "New Tab"), act: () => { sets.toMain(); sim.newTab(); } },
      ...(cfg.ai ? [{ label: T("Новый чат", "New Chat"), icon: "chat-circle-dots", note: "Duck.ai", act: () => openAi() }] : []),
      { label: T("Поделиться", "Share"), icon: "export", note: T("Поделиться", "Share"), disabled: isStart, act: () => (sheet = "share") },
    ] },
    { label: "", sep: true },
    { label: T("Новая огненная вкладка", "New Fire Tab"), icon: "fire", act: () => { if (sets.priv) sim.newTab(); else sets.toPrivate(); } },
    { label: sim.isBookmarked() ? T("Удалить закладку", "Delete Bookmark") : T("Добавить закладку", "Add Bookmark"), icon: "bookmark-simple", disabled: isStart, act: bookmark },
    { label: T("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: isStart, act: openFind },
    { label: T("Чистая ссылка...", "Copy Clean Link..."), icon: "link", disabled: isStart, act: () => (sheet = "link") },
    { label: T("Масштаб текста", "Text Zoom"), icon: "text-aa", disabled: isStart, items: [0.8, 1, 1.25, 1.5, 2].map((z) => ({ label: Math.round(z * 100) + "%", checked: sim.zoom === z, act: () => sim.setZoom(z) })) },
    { label: desktop ? T("Мобильная версия", "Mobile Site") : T("Версия для компьютера", "Desktop Site"), icon: desktop ? "device-mobile" : "desktop", disabled: isStart, act: () => (cfg.desktop = desktop ? cfg.desktop.filter((h) => h !== host) : [...cfg.desktop, host]) },
    { label: cfg.fireproof.includes(host) ? T("Снять огнезащиту", "Remove Fireproofing") : T("Сделать огнеупорным", "Fireproof This Site"), icon: "fingerprint", disabled: isStart, act: fireproof },
    { label: on ? T("Выключить защиту", "Disable Privacy Protection") : T("Включить защиту", "Enable Privacy Protection"), icon: on ? "shield-slash" : "shield-check", disabled: isStart, act: toggleProt },
    { label: "", sep: true },
    { label: T("Закладки", "Bookmarks"), icon: "bookmarks", act: () => (sheet = "marks") },
    { label: T("Настройки", "Settings"), icon: "gear", act: () => (sheet = "settings") },
  ]);
  function fireproof() { const was = cfg.fireproof.includes(host); cfg.fireproof = was ? cfg.fireproof.filter((h) => h !== host) : [...cfg.fireproof, host]; flash(was ? T(`${host} больше не огнеупорный`, `${host} is no longer Fireproof`) : T(`${host} переживёт огонь`, `${host} is now Fireproof`)); }
  function toggleProt() { cfg.off = on ? [...cfg.off, host] : cfg.off.filter((h) => h !== host); flash(cfg.off.includes(host) ? T(`Защита выключена на ${host}`, `Protections disabled for ${host}`) : T(`Защита включена на ${host}`, `Protections enabled for ${host}`)); }
  const addrMenu = $derived<IosItem[]>([
    { label: bottom ? T("Адресная строка вверху", "Move Address Bar to Top") : T("Адресная строка внизу", "Move Address Bar to Bottom"), icon: bottom ? "arrow-up" : "arrow-down", act: () => (cfg.bar = bottom ? "top" : "bottom") },
    { label: T("Скопировать", "Copy"), icon: "copy", disabled: isStart, act: () => { copyText("http://" + sim.url); flash(T("Ссылка скопирована", "URL copied")); } },
    { label: "", row: [{ label: T("Предыдущая вкладка", "Previous Tab"), icon: "caret-left", disabled: sim.ti === 0, act: () => deck?.slide(1) }, { label: T("Следующая вкладка", "Next Tab"), icon: "caret-right", disabled: sim.ti >= sim.tabs.length - 1, act: () => deck?.slide(-1) }] },
  ]);
  const backMenu = $derived<IosItem[]>(sim.tab ? sim.tab.h.slice(0, sim.tab.i).map((u, i) => ({ label: u === "newtab" ? T("Новая вкладка", "New Tab") : u, icon: "clock", act: () => { sim.tab.i = i; sim.load(); } })).reverse().slice(0, 8) : []);
  const cardMenu = (i: number): IosItem[] => [
    { label: T("Закладка", "Bookmark Tab"), icon: "bookmark-simple", disabled: sim.tabs[i]?.h[sim.tabs[i].i] === "newtab", act: () => { const t = sim.tabs[i]; sim.toggleBookmark(t.h[t.i], title(t)); flash(T("Закладки обновлены", "Bookmarks updated")); } },
    { label: T("Закрыть другие вкладки", "Close Other Tabs"), icon: "x-square", danger: true, disabled: sim.tabs.length < 2, act: () => { const id = sim.tabs[i].id; for (let j = sim.tabs.length - 1; j >= 0; j--) if (sim.tabs[j].id !== id) sim.closeTab(j); } },
    { label: T("Закрыть вкладку", "Close Tab"), icon: "x", danger: true, act: () => sim.closeTab(i) },
  ];
  const FL = $derived<[Flame, string][]>([["inferno", T("Пламя", "Inferno")], ["airstream", T("Поток воздуха", "Airstream")], ["whirlpool", T("Водоворот", "Whirlpool")], ["none", T("Без анимации", "None")]]);
  const prefGroups = $derived<PrefGroup[]>([
    { h: T("Защита", "Privacy Protections"), rows: [{ k: "val", label: T("Веб-трекеры", "Web Tracking Protection"), value: T("Вкл.", "On") }, { k: "switch", label: T("Окна про cookie", "Cookie Pop-Up Protection"), on: cfg.cookies, set: (v) => (cfg.cookies = v) }, { k: "switch", label: T("Сигнал «не продавать данные» (GPC)", "Global Privacy Control"), on: cfg.gpc, set: (v) => (cfg.gpc = v) }] },
    { h: T("Внешний вид", "Appearance"), rows: [{ k: "pick", label: T("Адресная строка вверху", "Address Bar: Top"), on: !bottom, act: () => (cfg.bar = "top") }, { k: "pick", label: T("Адресная строка внизу", "Address Bar: Bottom"), on: bottom, act: () => (cfg.bar = "bottom") }, { k: "switch", label: T("Полный адрес сайта", "Show Full Site Address"), on: cfg.fullUrl, set: (v) => (cfg.fullUrl = v) }] },
    { h: T("Анимация кнопки Fire", "Fire Button Animation"), rows: FL.map(([k, label]) => ({ k: "pick", label, on: cfg.flame === k, act: () => { cfg.flame = k; if (k !== "none" && !prefs.reducedMotion) { sheet = null; burning = () => { burning = null; sheet = "settings"; }; } } })) },
    { h: T("Функции ИИ", "AI Features"), f: T("Без ИИ исчезают кнопка Duck.ai, переключатель в адресной строке и чаты.", "Without AI the Duck.ai button, the toggle in the address bar and the chats are gone."), rows: [{ k: "switch", label: "Duck.ai", on: cfg.ai, set: (v) => { cfg.ai = v; if (!v) { ai = false; chats = []; } } }, { k: "btn", label: T("DuckDuckGo без ИИ", "Use DuckDuckGo Without AI"), disabled: !cfg.ai, act: () => { cfg.ai = false; ai = false; chats = []; flash(T("Все функции ИИ убраны", "All AI features are off")); } }] },
    { h: T("Огнеупорные сайты", "Fireproof Sites"), f: T("Кнопка Fire не стирает историю этих сайтов.", "The Fire Button keeps the history of these sites."), rows: cfg.fireproof.length ? cfg.fireproof.map((h) => ({ k: "del", label: h, act: () => (cfg.fireproof = cfg.fireproof.filter((x) => x !== h)) })) : [{ k: "val", label: T("Таких сайтов нет", "No sites yet"), value: "0" }] },
    { rows: [{ k: "val", label: T("Сожжено вкладок", "Tabs burned so far"), value: String(cfg.burned) }] },
  ]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (menu !== null) menu = null; else if (editing) done(); else if (finding) endFind(); else if (sheet) sheet = null; else if (ai) ai = false; else if (tabs) tabs = false; else return false;
      return true;
    }
    return shortcuts(sim, { focusUrl: () => edit(), find: openFind, extra: { "mod+d": () => { if (!isStart) bookmark(); }, "mod+shift+Backspace": () => (sheet = "fire") } })(e);
  };
</script>

{#snippet omni()}
  <div class="omni" class:folded use:drag={swipe}>
    {#if !folded}
      {#if isStart}<span class="oi dim"><Icon name="magnifying-glass" size="19px" /></span>{:else}<button class="oi" class:off={!on} class:hit={on && trackers.length > 0} onclick={() => (sheet = "dash")} aria-label={T("Панель конфиденциальности", "Privacy Dashboard")}><Icon name={!on ? "shield-slash" : trackers.length ? "shield-check" : "shield"} size="21px" /></button>{/if}
    {/if}
    <button class="ot" use:hold={() => (menu = "addr")} onclick={() => (folded ? (min = false) : edit())} aria-label={isStart ? T("Поиск или адрес", "Search or enter address") : T("Адрес", "Address") + ": " + host}>
      {#if badge && !folded}<span class="bdg">{badge}</span>{:else if isStart}<span class="ph">{T("Поиск или адрес", "Search or enter address")}</span>{:else}{cfg.fullUrl ? sim.displayUrl(true) : host}{/if}
    </button>
    {#if !folded}
      {#if !isStart}{#if sim.tab?.busy}<button class="oi" onclick={() => sim.stop()} aria-label={T("Остановить", "Stop")}><Icon name="x" size="19px" /></button>{:else}<button class="oi" onclick={() => sim.reload()} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="19px" /></button>{/if}{/if}
      {#if cfg.ai}<button class="oi" onclick={() => openAi()} aria-label="Duck.ai"><Icon name="chat-circle-dots" size="21px" /></button>{/if}
    {/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{sim.tab.progress * 100}%"></i>{/if}
  </div>
{/snippet}

<div class="dd i26" class:dark class:fire={sets.priv}>
  <div class="top" class:bare={bottom} class:folded>{#if !bottom}{@render omni()}{/if}</div>
  <div class="mid">
    <IosDeck {sim} {dark} bind:this={deck}>
      {#if isStart}
        <div class="nt">
          <div class="duck">{#if sets.priv}<span class="fl"><Icon name="fire" size="54px" /></span>{:else}<span class="mkk" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span>{/if}</div>
          <h2>{sets.priv ? T("Огненная вкладка", "Fire Tab") : "DuckDuckGo"}</h2>
          {#if sets.priv}<p>{T("Живёт отдельно от обычных вкладок и сгорает вместе со своими данными.", "Kept apart from normal tabs and burned together with its data.")}</p><button class="pill" onclick={() => burn("fire")}><Icon name="fire" size="19px" /> {T("Сжечь и выйти", "Burn and Leave")}</button><button class="pill flat" onclick={() => sets.toMain()}>{T("К обычным вкладкам", "Back to normal tabs")}</button>{/if}
          <div class="fav">{#each favs as f (f.url)}<button onclick={() => sim.go(f.url)}><IosFav url={f.url} size={64} r={0.2} /><span>{f.title}</span></button>{/each}</div>
          {#if !sets.priv}<button class="stat" onclick={() => (sheet = "dash")}><Icon name="shield-check" size="26px" /><span><b>{T(`Остановлено трекеров: ${stats.blocked}`, `${stats.blocked} tracking ${stats.blocked === 1 ? "attempt" : "attempts"} blocked`)}</b><small>{stats.trackers.length ? stats.trackers.slice(0, 3).map((t) => t.name).join(", ") : T("Откройте сайт, и счёт пойдёт", "Open a site to start the count")}</small></span></button>{/if}
        </div>
      {:else}
        <IosPage {sim} top="0px" bottom="16px" {desktop} {dark} ondir={(d) => (min = d)} />
      {/if}
    </IosDeck>
  </div>
  <div class="bot" class:folded={folded && !finding}>
    {#if finding}
      <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><label><Icon name="magnifying-glass" size="18px" /><input bind:this={findInput} bind:value={fq} oninput={() => sim.findIn(fq)} placeholder={T("Найти на странице", "Find in page")} autocomplete="off" spellcheck="false" /><small>{sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small></label><button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="20px" /></button><button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="20px" /></button><button type="button" onclick={endFind} aria-label={T("Закрыть поиск", "Close find")}><Icon name="x" size="20px" /></button></form>
    {:else}
      {#if bottom}<div class="ob">{@render omni()}</div>{/if}
      {#if !folded}
        <div class="tbs">
          <button use:hold={() => (menu = "back")} onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="arrow-left" size="24px" /></button>
          <button onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="arrow-right" size="24px" /></button>
          <button class="flame" onclick={() => (sheet = "fire")} aria-label={T("Кнопка Fire", "Fire Button")}><Icon name="fire" size="29px" /></button>
          <button onclick={() => (tabs = true)} aria-label={T("Вкладки", "Tabs") + ": " + sim.tabs.length}><span class="sq">{sim.tabs.length}</span></button>
          <button onclick={() => (menu = "main")} aria-label={T("Меню", "Browsing Menu")}><Icon name="list" size="25px" /></button>
        </div>
      {/if}
    {/if}
  </div>

  {#if editing}
    <div class="ed" class:low={bottom}>
      <div class="box">
        {#if cfg.ai}<div class="sw" role="tablist"><button role="tab" aria-selected={mode === "search"} onclick={() => { mode = "search"; input?.focus(); }}><Icon name="magnifying-glass" size="17px" /> {T("Поиск", "Search")}</button><button role="tab" aria-selected={mode === "ai"} onclick={() => { mode = "ai"; input?.focus(); }}><Icon name="chat-circle-dots" size="17px" /> Duck.ai</button></div>{/if}
        <form onsubmit={(e) => { e.preventDefault(); submit(); }} role="search"><label><input bind:this={input} bind:value={q} inputmode={mode === "ai" ? "text" : "url"} enterkeyhint="go" placeholder={mode === "ai" ? T("Спросите что угодно", "Ask privately") : T("Поиск или адрес", "Search or enter address")} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={mode === "ai" ? "Duck.ai" : T("Адрес", "Address")} />{#if q}<button type="button" onclick={() => { q = ""; input?.focus(); }} aria-label={T("Стереть", "Clear text")}><Icon name="x-circle" size="20px" /></button>{/if}<button class="snd" disabled={!q.trim()} aria-label={mode === "ai" ? T("Спросить", "Ask") : T("Перейти", "Go")}><Icon name="arrow-up" size="19px" /></button></label><button type="button" class="cn" onclick={done} aria-label={T("Отмена", "Cancel")}><Icon name="x" size="22px" /></button></form>
      </div>
      <div class="sl">
        {#if mode === "ai"}
          {#each [T("Что такое Gecko?", "What is Gecko?"), T("Кто сделал DuckDuckGo?", "Who made DuckDuckGo?"), T("Сравни Firefox и Safari", "Compare Firefox and Safari")] as s (s)}<button class="r" onclick={() => { done(); openAi(s); }}><span class="ri"><Icon name="chat-circle-dots" size="20px" /></span><span>{s}</span></button>{/each}
          <p>{T("Ответы собираются из страниц сети .ice с номерами источников.", "Answers are put together from pages of the .ice web, with numbered sources.")}</p>
        {:else if q.trim()}
          {#each sugs as s (s.kind + s.url)}<button class="r" onclick={() => { if (s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); done(); if (i >= 0) sim.switchTab(i); } else go(s.url); }}>{#if s.kind === "search"}<span class="ri"><Icon name="magnifying-glass" size="20px" /></span>{:else}<IosFav url={s.url} size={32} />{/if}<span><b>{s.title}</b>{#if s.kind !== "search"}<small>{s.kind === "tab" ? T("Перейти на вкладку", "Switch to Tab") : s.url}</small>{/if}</span></button>{/each}
          {#each ix as d (d.url)}<button class="r" onclick={() => go(d.url)}><IosFav url={d.url} size={32} /><span><b>{d.title}</b><small>{d.lead}</small></span></button>{/each}
          {#if cfg.ai}<button class="r" onclick={() => { const s = q; done(); openAi(s); }}><span class="ri"><Icon name="chat-circle-dots" size="20px" /></span><span><b>{q}</b><small>{T("Спросить Duck.ai", "Ask Duck.ai")}</small></span></button>{/if}
        {:else}
          <div class="fav">{#each favs as f (f.url)}<button onclick={() => go(f.url)}><IosFav url={f.url} size={58} r={0.2} /><span>{f.title}</span></button>{/each}</div>
        {/if}
      </div>
    </div>
  {/if}

  {#if ai}
    <div class="chat">
      <header><button onclick={() => (ai = false)} aria-label={T("Закрыть чат", "Close chat")}><Icon name="x" size="22px" /></button><b>Duck.ai</b><button onclick={() => (chats = [])} disabled={!chats.length} aria-label={T("Сжечь чат", "Burn chat")}><Icon name="fire" size="23px" /></button></header>
      <div class="cl" bind:this={chatEl}>
        {#if !chats.length}<div class="hi"><Icon name="chat-circle-dots" size="46px" /><h2>{T("Спросите что-нибудь", "Ask me anything")}</h2><p>{T("Модели здесь нет: ответы цитируют страницы сети .ice.", "There is no model here: answers quote pages of the .ice web.")}</p></div>{/if}
        {#each chats as c, i (i)}<div class="tn"><p class="me">{c.q}</p><AiAnswer a={c.a} oncite={(x) => { ai = false; showCite(sim, x); }} onlink={(u) => { ai = false; sim.go(u); }} onfollow={ask} /></div>{/each}
      </div>
      <form onsubmit={(e) => { e.preventDefault(); ask(aiQ); }}>{#if !isStart}<button type="button" class="ctx" onclick={() => ask(T("Перескажи эту страницу", "Summarise this page"))}><Icon name="file-text" size="18px" /> {T("Перескажи эту страницу", "Summarise this page")}</button>{/if}<label><input bind:value={aiQ} placeholder={T("Спросите что угодно", "Ask anything privately")} autocomplete="off" aria-label={T("Сообщение", "Message")} /><button class="snd" disabled={!aiQ.trim()} aria-label={T("Отправить", "Send")}><Icon name="arrow-up" size="19px" /></button></label></form>
    </div>
  {/if}

  {#if tabs}
    <div class="tv" role="dialog" aria-label={T("Вкладки", "Tabs")}>
      <header><button onclick={() => (sheet = "fire")} aria-label={T("Сжечь вкладки", "Burn tabs")} class="fl"><Icon name="fire" size="26px" /></button><div class="sw" role="tablist"><button role="tab" aria-selected={!sets.priv} onclick={() => sets.toMain()}>{T("Вкладки", "Tabs")} · {sets.tabsOf(0).length}</button><button role="tab" aria-selected={sets.priv} onclick={() => sets.toPrivate()}><Icon name="fire" size="16px" /> {T("Огненные", "Fire Tabs")}</button></div><button class="ok" onclick={() => (tabs = false)}>{T("Готово", "Done")}</button></header>
      <div class="gr">{#each sim.tabs as t, i (t.id)}<div class="cd" class:on={i === sim.ti}><div class="ct"><IosFav url={t.h[t.i]} size={18} /><b>{title(t)}</b><button onclick={() => sim.closeTab(i)} aria-label={T("Закрыть вкладку", "Close tab") + ": " + title(t)}><Icon name="x" size="16px" /></button></div><button class="pv" use:hold={() => (menu = i)} onclick={() => { sim.switchTab(i); tabs = false; }} aria-label={title(t)}><IosThumb {sim} tab={t} {dark} accent="#de5833" /></button></div>{/each}</div>
      <footer>{#if cfg.ai}<button onclick={() => { tabs = false; openAi(); }} aria-label="Duck.ai"><Icon name="chat-circle-dots" size="25px" /></button>{:else}<button onclick={() => (sheet = "marks")} aria-label={T("Закладки", "Bookmarks")}><Icon name="bookmarks" size="24px" /></button>{/if}<button class="add" onclick={() => { sim.newTab(); tabs = false; }} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="27px" /></button></footer>
    </div>
  {/if}

  {#if menu === "main"}<IosMenu items={mainMenu} at={`bottom:calc(var(--ios-bottom) + ${bottom ? 104 : 52}px);right:10px`} width={306} onclose={() => (menu = null)} />
  {:else if menu === "addr"}<IosMenu items={addrMenu} at={bottom ? "bottom:calc(var(--ios-bottom) + 108px);left:50px" : "top:calc(var(--ios-top) + 52px);left:50px"} origin={bottom ? "bottom" : "top"} width={296} onclose={() => (menu = null)} />
  {:else if menu === "back"}<IosMenu items={backMenu} at="bottom:calc(var(--ios-bottom) + 56px);left:10px" origin="bottom left" width={290} onclose={() => (menu = null)} />
  {:else if typeof menu === "number"}<IosMenu items={cardMenu(menu)} at="top:30%;left:60px" origin="center" width={280} onclose={() => (menu = null)} />{/if}

  {#if sheet === "fire"}
    <IosSheet label={T("Кнопка Fire", "Fire Button")} title={T("Что удалить?", "Choose What To Delete")} onclose={() => (sheet = null)}>
      <div class="fs"><span class="big"><Icon name="fire" size="58px" /></span>
        <div class="i26-list">{#each [["tabs", T("Вкладки", "Tabs"), T(`Открыто: ${sim.tabs.length}`, `${sim.tabs.length} open`)], ["data", T("Cookie и данные сайтов", "Cookies and Site Data"), T(`История и данные, сайтов: ${stats.siteCount}`, `History and data from ${stats.siteCount} ${stats.siteCount === 1 ? "site" : "sites"}`)], ...(cfg.ai ? [["chats", T("Чаты Duck.ai", "Duck.ai Chats"), T(`Вопросов: ${chats.length}`, `${chats.length} ${chats.length === 1 ? "question" : "questions"}`)]] : [])] as [k, l, n] (k)}<div class="i26-row"><span class="grow">{l}<small>{n}</small></span><button class="i26-sw" role="switch" aria-checked={what[k as keyof typeof what]} aria-label={l} onclick={() => (what[k as keyof typeof what] = !what[k as keyof typeof what])}></button></div>{/each}</div>
        {#if cfg.fireproof.length}<p class="i26-f">{T("Огнеупорные сайты останутся: ", "Fireproof sites are kept: ")}{cfg.fireproof.join(", ")}</p>{/if}
        <button class="go" disabled={!what.tabs && !what.data && !(what.chats && cfg.ai)} onclick={() => burn("all")}><Icon name="fire" size="21px" /> {T("Удалить", "Delete")}</button>
        <button class="go alt" onclick={() => burn("tab")}>{T("Только эту вкладку", "Delete This Tab Only")}</button>
      </div>
    </IosSheet>
  {:else if sheet === "dash"}
    <IosSheet full title={T("Конфиденциальность", "Privacy Dashboard")} onclose={() => (sheet = null)}>
      {#if isStart}
        <div class="dh ok"><Icon name="shield-check" size="54px" /><h2>{T(`Остановлено: ${stats.blocked}`, `${stats.blocked} blocked`)}</h2><p>{T("За всё время с последней очистки.", "Since the last time you cleared your data.")}</p></div>
        {#if stats.trackers.length}<p class="i26-h">{T("Компании", "Companies")}</p><div class="i26-list">{#each stats.trackers as t (t.dom)}<div class="i26-row"><span class="co">{t.name[0]}</span><span class="grow">{t.name}<small>{t.sites.join(", ")}</small></span></div>{/each}</div>{/if}
      {:else}
        <div class="dh" class:ok={on} class:bad={!on}><Icon name={on ? "shield-check" : "shield-slash"} size="54px" /><h2>{host}</h2><p>{!on ? T("Защита выключена: запросы трекеров не блокируются.", "Protections are off: tracker requests are not blocked.") : trackers.length ? T(`Мы не дали загрузиться запросам: ${trackers.length}.`, `We blocked ${trackers.length} ${trackers.length === 1 ? "company" : "companies"} from loading tracking requests.`) : T("Запросов от трекеров на этой странице нет.", "We didn't find any tracking requests on this page.")}</p></div>
        <div class="i26-list"><div class="i26-row"><span class="grow">{on ? T("Защита ВКЛЮЧЕНА для этого сайта", "Protections are ON for this site") : T("Защита ВЫКЛЮЧЕНА для этого сайта", "Protections are OFF for this site")}</span><button class="i26-sw" role="switch" aria-checked={on} aria-label={T("Защита на сайте", "Site protections")} onclick={toggleProt}></button></div></div>
        {#if trackers.length}<p class="i26-h">{on ? T("Заблокированные запросы", "Blocked requests") : T("Загруженные запросы", "Requests allowed to load")}</p><div class="i26-list">{#each trackers as [dom, name] (dom)}<div class="i26-row"><span class="co" class:no={!on}>{name[0]}</span><span class="grow">{name}<small>{dom}</small></span></div>{/each}</div>{/if}
        <div class="i26-list"><div class="i26-row"><Icon name="globe" size="22px" /><span class="grow">{T("Адрес страницы", "Page address")}<small>{sim.url}</small></span></div><div class="i26-row"><Icon name="check-circle" size="22px" /><span class="grow">{T("Окно про cookie", "Cookie pop-up")}<small>{cfg.cookies ? T("Если появится, мы ответим за вас", "If one appears, we answer it for you") : T("Обработка выключена в настройках", "Handling is off in Settings")}</small></span></div></div>
        <div class="i26-list"><button class="i26-row" onclick={fireproof}><span class="grow">{cfg.fireproof.includes(host) ? T("Снять огнезащиту", "Remove Fireproofing") : T("Сделать огнеупорным", "Fireproof This Site")}</span><Icon name="fingerprint" size="22px" /></button></div>
      {/if}
    </IosSheet>
  {:else if sheet === "link"}
    <IosSheet title={T("Чистая ссылка", "Copy Clean Link")} onclose={() => (sheet = null)}>
      <div class="i26-list"><div class="i26-row"><span class="grow">{T("Было", "Before")}<small class="wr">http://{clean}?{clean !== sim.url ? sim.url.slice(clean.length + 1) + "&" : ""}utm_source=floe&amp;fbclid=IwAR0x7k</small></span></div><div class="i26-row"><span class="grow">{T("Стало", "After")}<small class="wr okc">http://{sim.url}</small></span></div></div>
      <div class="fs"><button class="go" onclick={() => { copyText("http://" + sim.url); sheet = null; flash(T("Чистая ссылка скопирована", "Clean link copied")); }}><Icon name="copy" size="20px" /> {T("Скопировать", "Copy")}</button></div>
    </IosSheet>
  {:else if sheet === "share"}<IosShare {sim} onclose={() => (sheet = null)} {flash} onfind={openFind} />
  {:else if sheet === "marks"}<IosMarks {sim} view="marks" views={["marks", "history"]} reading={[]} onread={() => {}} onopen={(u) => { tabs = false; sim.go(u); }} onclose={() => (sheet = null)} />
  {:else if sheet === "settings"}<IosSheet full title={T("Настройки", "Settings")} onclose={() => (sheet = null)}><IosPrefs groups={prefGroups} /></IosSheet>{/if}
  {#if toast}<div class="toast" class:hi={bottom} role="status"><span>{toast.m}</span>{#if toast.act}<button onclick={() => { const a = toast?.act; toast = null; a?.run(); }}>{toast.act.label}</button>{/if}</div>{/if}
  {#if burning}<DuckFire kind={cfg.flame} onend={burning} />{/if}
  <IosAlert {sim} />
</div>

<style>
  .dd { --c-blue: #3969ef; --d-bar: #f4f4f6; --d-box: #fff; --d-bg: #fafafa; position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; background: var(--d-bar); }
  .dd.dark { --c-blue: #7295f6; --d-bar: #1f1f23; --d-box: #37373d; --d-bg: #161618; } .dd.fire { --d-bar: #ffe9df; } .dd.dark.fire { --d-bar: #33201a; }
  .top { position: relative; z-index: 5; flex: none; padding: calc(var(--ios-top) - 2px) 10px 8px; background: var(--d-bar); box-shadow: 0 .5px 0 var(--c-sep); } .top.bare, .top.folded { padding-bottom: 2px; }
  .omni { position: relative; display: flex; align-items: center; height: 46px; border-radius: 16px; background: var(--d-box); box-shadow: 0 1px 4px rgba(0, 0, 0, .1), 0 0 0 .5px var(--c-sep); overflow: hidden; } .omni.folded { height: 24px; background: none; box-shadow: none; }
  .omni button { border: 0; background: none; padding: 0; } .oi { flex: none; width: 42px; height: 46px; display: grid; place-items: center; } .oi.dim { color: var(--c-ink2); } .oi.hit { color: #21a35a !important; } .oi.off { color: var(--c-red) !important; } .ot { flex: 1; min-width: 0; height: 100%; text-align: left; font-size: 16px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .folded .ot { text-align: center; font-size: 13px !important; color: var(--c-ink2) !important; } .ph { color: var(--c-ink2); } .bdg { color: #21a35a; font-weight: 600; font-size: 15px; animation: sl .3s; } @keyframes sl { from { opacity: 0; transform: translateX(-14px); } } .bdg { display: inline-block; }
  .prog { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, #3969ef, #de5833); transition: width .12s; }
  .mid { position: relative; flex: 1; min-height: 0; }
  .bot { position: relative; z-index: 5; flex: none; padding-bottom: calc(var(--ios-bottom) - 6px); background: var(--d-bar); box-shadow: 0 -.5px 0 var(--c-sep); } .bot.folded { padding-bottom: 14px; } .ob { padding: 8px 10px 0; } .bot.folded .ob { padding-top: 2px; }
  .tbs { display: flex; justify-content: space-between; padding: 4px 12px 0; } .tbs button { width: 60px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .tbs button:disabled { color: var(--c-ink3); } .flame { color: #de5833 !important; } .sq { min-width: 24px; height: 24px; padding: 0 3px; border: 2px solid currentColor; border-radius: 6px; display: grid; place-items: center; font: 700 12px/1 var(--ios-font); }
  .nt { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; padding: 40px 22px 24px; background: var(--d-bg); text-align: center; } .duck { display: grid; place-items: center; } .mkk { width: 104px; height: 104px; border-radius: 50%; display: grid; place-items: center; font: 800 54px/1 "Onest", var(--ios-font); box-shadow: 0 14px 34px -10px rgba(222, 88, 51, .6); } .nt h2 { margin: 14px 0 26px; font: 700 26px/1.1 "Onest", var(--ios-font); letter-spacing: -.03em; } .nt p { margin: -14px 20px 18px; color: var(--c-ink2); font-size: 15px; } .fl { color: #de5833 !important; }
  .pill { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; max-width: 280px; min-height: 48px; margin: 0 auto 10px; border: 0; border-radius: 14px; background: #de5833; color: #fff !important; font-weight: 600 !important; } .pill.flat { background: none; color: var(--c-blue) !important; margin-bottom: 22px; }
  .fav { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px 8px; } .fav button { display: grid; justify-items: center; gap: 7px; min-width: 0; padding: 0; border: 0; background: none; } .fav button:active { opacity: .6; } .fav span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stat { display: flex; align-items: center; gap: 14px; width: 100%; margin-top: 32px; padding: 16px; border: 0; border-radius: 18px; background: var(--d-box); box-shadow: 0 1px 4px rgba(0, 0, 0, .08); text-align: left; color: #21a35a !important; } .stat span { min-width: 0; color: var(--c-ink); } .stat b { font-weight: 600; font-size: 15px; } .stat small { display: block; font-size: 13px; color: var(--c-ink2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .find { display: flex; align-items: center; gap: 2px; padding: 8px 8px 2px; margin-bottom: max(0px, calc(var(--kb) - 20px)); } .find label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; border-radius: 14px; background: var(--d-box); } .find input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; outline: 0 !important; font-size: 16px; } .find small { color: var(--c-ink2); } .find button { min-width: 42px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .find button:disabled { color: var(--c-ink3); }
  .ed { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; padding: calc(var(--ios-top) - 2px) 0 max(var(--kb), var(--ios-bottom)); background: var(--d-bar); transition: padding .25s; animation: f .16s; } @keyframes f { from { opacity: 0; } } .ed.low { flex-direction: column-reverse; } .box { flex: none; padding: 0 10px 8px; } .ed.low .box { padding-top: 8px; }
  .sw { display: flex; padding: 3px; border-radius: 99px; background: var(--c-fill); } .sw button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 12px; border: 0; border-radius: 99px; background: none; font-size: 15px !important; white-space: nowrap; } .sw [aria-selected="true"] { background: var(--d-box); box-shadow: 0 1px 4px rgba(0, 0, 0, .14); font-weight: 600 !important; } .box .sw { width: 230px; margin: 0 auto 10px; }
  .ed form { display: flex; align-items: center; gap: 4px; } .ed label, .chat label { flex: 1; min-width: 0; display: flex; align-items: center; height: 50px; padding: 0 6px 0 16px; border-radius: 16px; background: var(--d-box); box-shadow: 0 0 0 2px var(--c-blue); } .ed input, .chat input { flex: 1; min-width: 0; height: 100%; border: 0; background: none; color: inherit; outline: 0 !important; } .ed label button, .cn { width: 40px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .cn { width: 44px; } .snd { flex: none; width: 38px !important; height: 38px !important; border: 0; border-radius: 50%; background: var(--c-blue) !important; color: #fff !important; display: grid; place-items: center; padding: 0; } .snd:disabled { opacity: .35; }
  .sl { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: 6px 0; } .sl p { margin: 12px 18px; font-size: 13px; color: var(--c-ink2); } .sl .fav { padding: 12px 18px; } .r { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 58px; padding: 6px 18px; border: 0; background: none; text-align: left; } .r:active { background: var(--c-fill2); } .ri { flex: none; width: 32px; display: grid; place-items: center; color: var(--c-ink2); } .r span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .r b { font-weight: 500; } .r small { display: block; font-size: 13px; color: var(--c-ink2); overflow: hidden; text-overflow: ellipsis; }
  .chat { position: absolute; inset: 0; z-index: 24; display: flex; flex-direction: column; padding: calc(var(--ios-top) - 4px) 0 max(calc(var(--kb) + 8px), calc(var(--ios-bottom) + 4px)); background: var(--d-bg); animation: up .3s cubic-bezier(.2, .9, .25, 1); } @keyframes up { from { transform: translateY(40px); opacity: 0; } } .chat header { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; } .chat header button { width: 46px; height: 46px; border: 0; background: none; display: grid; place-items: center; } .chat header button:last-child { color: #de5833 !important; } .chat header button:disabled { color: var(--c-ink3) !important; }
  .cl { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: 0 18px 12px; font-size: 16px; user-select: text; -webkit-user-select: text; --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-card: var(--d-box); --ai-muted: var(--c-ink2); } .hi { margin-top: 22%; text-align: center; color: #de5833; } .hi h2 { margin: 10px 0 8px; font: 700 24px/1.2 var(--ios-font); color: var(--c-ink); } .hi p { margin: 0 20px; color: var(--c-ink2); font-size: 15px; } .me { width: fit-content; max-width: 85%; margin: 16px 0 12px auto; padding: 10px 16px; border-radius: 20px 20px 6px 20px; background: var(--c-blue); color: #fff; } .chat form { flex: none; padding: 8px 12px 0; display: grid; gap: 8px; } .ctx { justify-self: start; display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 14px; border: 0; border-radius: 99px; background: var(--c-fill); font-size: 14px !important; }
  .tv { position: absolute; inset: 0; z-index: 22; display: flex; flex-direction: column; padding-top: calc(var(--ios-top) - 2px); background: var(--d-bar); animation: f .18s; } .tv header { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 0 10px 10px; } .tv header > button { min-width: 50px; height: 46px; padding: 0 4px; border: 0; background: none; display: grid; place-items: center; } .tv .sw button { font-size: 14px !important; } .ok { color: var(--c-blue) !important; font-weight: 600 !important; }
  .gr { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; display: grid; grid-template-columns: 1fr 1fr; align-content: start; gap: 14px; padding: 4px 14px 20px; } .cd { min-width: 0; border-radius: 14px; background: var(--d-box); overflow: hidden; box-shadow: 0 2px 10px rgba(0, 0, 0, .1); animation: in .22s; } @keyframes in { from { transform: scale(.94); opacity: 0; } } .cd.on { box-shadow: 0 0 0 2.5px var(--c-blue); } .ct { display: flex; align-items: center; gap: 7px; height: 42px; padding-left: 10px; } .ct b { flex: 1; min-width: 0; font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ct button { width: 42px; height: 42px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .pv { display: block; width: 100%; height: 180px; padding: 0; border: 0; }
  .tv footer { flex: none; display: flex; justify-content: space-between; padding: 6px 18px calc(var(--ios-bottom) + 2px); } .tv footer button { width: 52px; height: 48px; border: 0; background: none; display: grid; place-items: center; } .tv footer .add { border-radius: 50%; width: 50px; height: 50px; background: var(--c-blue); color: #fff !important; }
  .fs { display: grid; justify-items: stretch; padding: 0 0 8px; } .big { justify-self: center; margin: -2px 0 14px; color: #de5833; animation: fl 1.1s infinite alternate ease-in-out; } @keyframes fl { to { transform: scale(1.1) rotate(-3deg); color: #ff9a3c; } } .go { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; margin: 0 16px 10px; border: 0; border-radius: 16px; background: #de3a2b; color: #fff !important; font-weight: 600 !important; } .go:disabled { opacity: .4; } .go.alt { background: var(--c-cell); color: var(--c-red) !important; }
  .dh { display: grid; justify-items: center; gap: 4px; margin: 4px 26px 22px; text-align: center; } .dh.ok { color: #21a35a !important; } .dh.bad { color: var(--c-red); } .dh h2 { margin: 6px 0 2px; font: 700 23px/1.2 var(--ios-font); color: var(--c-ink); } .dh p { margin: 0; color: var(--c-ink2); font-size: 15px; } .co { flex: none; width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: #21a35a; color: #fff; font-weight: 700; } .co.no { background: var(--c-red); } .wr { white-space: normal !important; overflow-wrap: anywhere; } .okc { color: #21a35a !important; }
  .toast { position: absolute; z-index: 80; left: 14px; right: 14px; bottom: calc(var(--ios-bottom) + 62px); display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 2px 10px 2px 18px; border-radius: 14px; background: #2b2b2f; color: #fff; font-size: 15px; animation: up .25s; } .toast.hi { bottom: calc(var(--ios-bottom) + 116px); } .toast button { min-height: 44px; padding: 0 10px; border: 0; background: none; color: #8fabf9 !important; font-weight: 600 !important; }
</style>
