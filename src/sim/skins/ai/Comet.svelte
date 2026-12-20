<!--
  Comet (Perplexity), macOS, 2026. An ordinary Chromium window (tabs, address bar, bookmarks bar)
  whose search is an answer engine with numbered sources and whose Assistant, docked on the right,
  reads the tabs or takes control of them: the page glows and a cursor does the work.
-->
<script lang="ts">
  import "./shared/ai.css";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, urlOf, isSite, hostOf, inner, isGoal, type Thread } from "./shared/base.svelte";
  import AiTabs from "./shared/AiTabs.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiComposer from "./shared/AiComposer.svelte";
  import AiCursor from "./shared/AiCursor.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiSelect from "./shared/AiSelect.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import AiSwitcher from "./shared/AiSwitcher.svelte";
  import { ago } from "./shared/util";
  import CometMark from "./comet/CometMark.svelte";
  import CometHome from "./comet/CometHome.svelte";
  import CometAnswer from "./comet/CometAnswer.svelte";
  import CometShortcuts from "./comet/CometShortcuts.svelte";
  import { builtin, type Shortcut } from "./comet/shortcuts";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = {
    newtab: ["Новая вкладка", "New Tab", "star-four"], chat: ["Ответ", "Answer", "star-four"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"],
    extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"], shortcuts: ["Шорткаты", "Shortcuts", "lightning"],
  };

  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let widgets = $state<string[]>(g("widgets", ["clock", "action", "chart", "gazette"]));
  let own = $state<Shortcut[]>(g("shortcuts", []));
  let bmBar = $state(g("bmbar", true));
  let engine = $state<"pplx" | "icepick">(g("engine", "pplx"));
  $effect(() => { sim.setState("widgets", $state.snapshot(widgets)); sim.setState("shortcuts", $state.snapshot(own)); sim.setState("bmbar", bmBar); sim.setState("engine", engine); });
  const builtins = $derived(builtin(t));
  const shortcuts = $derived<Shortcut[]>([...own, ...builtins]);

  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const openTh = $derived(base.openThread);

  // ---------- the assistant: one conversation that stays while tabs change ----------
  let side = $state(false);
  let sideId = $state("");
  let ctx = $state<number[]>([]);
  let nctx = $state<number[]>([]);
  let ask = $state(""), home = $state(""), follow = $state("");
  let readsPage = $state(true);
  const sth = $derived(base.thread(sideId));
  const working = $derived(base.agent.busy);
  function sideThread(): Thread { const have = base.thread(sideId); if (have) return have; const n = base.start(""); sideId = n.id; return n; }

  async function act(goal: string) {
    if (!compact) side = true;
    await base.act(sideThread(), goal);
    if (compact) side = true;
  }
  function assist(q: string) {
    if (isGoal(q)) { if (compact) side = false; act(q); return; }
    const ids = [...(readsPage && site ? [sim.tab.id] : []), ...ctx.filter((x) => x !== sim.tab.id)];
    base.ask(sideThread(), q, { docs: base.docs(ids), ctx: base.titles(ids) });
    ctx = [];
  }
  function runShortcut(s: Shortcut, rest = "") {
    const q = [s.text, rest].filter(Boolean).join(" ");
    if (s.mode === "do") { if (compact) side = false; act(q); return; }
    const sites = sim.tabs.filter((x) => isSite(urlOf(x)));
    const ids = s.mode === "all" ? sites.map((x) => x.id) : ctx.length ? ctx : site ? [sim.tab.id] : sites.slice(-1).map((x) => x.id);
    ctx = [];
    side = true;
    const docs = base.docs(ids);
    base.ask(sideThread(), docs.length || s.own ? q : t("Что есть в энциклопедии браузеров?", "What is in the browser encyclopedia?"), { docs, ops: docs.length ? s.ops : undefined, skill: s.name, show: q, ctx: base.titles(ids) });
  }
  function summarize() { runShortcut(builtins[0]); }

  // ---------- the answer engine ----------
  type Mode = "search" | "research" | "do";
  let mode = $state<Mode>("search");
  const modes = $derived<[Mode, string, string, string][]>([["search", "magnifying-glass", t("Поиск", "Search"), t("Быстрый ответ с источниками", "A quick answer with sources")], ["research", "atom", t("Исследование", "Research"), t("Больше страниц, длиннее ответ", "More pages, a longer answer")], ["do", "cursor-click", t("Управление", "Take control"), t("Ассистент сам пройдёт по страницам", "The Assistant walks the pages itself")]]);
  function answer(q: string, deep = mode === "research", ids: number[] = []) {
    const th = base.start(q);
    if (url === "newtab" || inner(url) === "chat") sim.go(th.url); else sim.newTab(th.url);
    base.ask(th, q, { deep, docs: base.docs(ids), ctx: base.titles(ids) });
  }
  function fromHome(q: string) {
    const ids = nctx;
    nctx = [];
    const n = normalize(q);
    if (mode !== "do" && n && !n.startsWith("search.ice/?q=") && !ids.length) sim.go(n);
    else if (mode === "do" || isGoal(q)) act(q);
    else answer(q, mode === "research", ids);
  }
  function rewrite(th: Thread, q: string, deep: boolean, at: number) {
    const i = th.msgs.findIndex((m) => m.id === at), me = th.msgs[i - 1];
    const ids = sim.tabs.filter((x) => me?.ctx?.includes(base.title(x))).map((x) => x.id);
    th.msgs.splice(i - 1, 2);
    base.ask(th, q, { deep, docs: base.docs(ids), ctx: me?.ctx, ops: !deep && ids.length ? ["ask"] : undefined });
  }
  function typed(q: string) {
    const n = normalize(q);
    if (n && !n.startsWith("search.ice/?q=")) sim.go(n);
    else if (engine === "icepick") sim.go("search.ice/?q=" + encodeURIComponent(q));
    else answer(q, false);
  }
  const rowsOf = (q: string) => base.rows(q, { ask: (x) => answer(x, false), askLabel: t("Спросить Perplexity", "Ask Perplexity"), askIcon: "star-four", askFirst: engine === "pplx", go: (u) => sim.go(u) });
  const homeRows = $derived(home.trim() && !home.startsWith("/") && !/@\S*$/.test(home) ? base.rows(home, { ask: fromHome, askLabel: modes.find((m) => m[0] === mode)![2], askIcon: modes.find((m) => m[0] === mode)![1], go: (u) => sim.go(u) }).slice(0, 6) : []);
  let omni = $state<{ focus: () => void }>();
  const shown = $derived(site ? sim.displayUrl(true) : openTh ? openTh.title : url === "newtab" ? "" : url.startsWith("view-source:") ? url : "comet://" + inner(url));

  let editing = $state(false), over = $state(false), library = $state(false);
  let stage = $state<HTMLElement>();
  let draft = $state<Shortcut | null>(null);
  const newShortcut = () => { draft = { id: "c" + Date.now().toString(36), name: "", text: "", mode: "read", own: true, icon: "lightning" }; if (compact) side = false; base.openInner("shortcuts"); };

  const tabMenu = (i: number, e: MouseEvent) => base.popAt(e, base.tabItems(i, [{ label: t("Спросить об этой вкладке", "Ask about this tab"), icon: "star-four", disabled: !isSite(urlOf(sim.tabs[i])), act: () => { ctx = [...new Set([...ctx, sim.tabs[i].id])]; side = true; } }, { label: t("Группа", "Tab Group"), icon: "folder", sub: base.groupItems(sim.tabs[i]) }]));
  const mainMenu = $derived<AItem[]>([
    { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => sim.newTab() },
    { label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { sep: true },
    { label: t("Библиотека ответов", "Library"), icon: "stack", act: () => (library = true) },
    { label: t("Шорткаты", "Shortcuts"), icon: "lightning", act: () => base.openInner("shortcuts") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") },
    { label: t("Закладки", "Bookmarks"), icon: "star", sub: [
      { label: t("Панель закладок", "Bookmarks Bar"), checked: bmBar, act: () => (bmBar = !bmBar) }, { label: t("Все закладки", "All Bookmarks"), icon: "folder-open", act: () => base.openInner("bookmarks") }, { sep: true },
      ...sim.bookmarks.slice(0, 8).map((x) => ({ label: x.title, icon: "globe-simple", act: () => sim.newTab(x.url) })) ].filter((x) => !compact || x.label !== t("Панель закладок", "Bookmarks Bar")) },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") },
    { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => base.openInner("extensions") },
    { sep: true },
    { label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site, act: () => base.find() },
    { label: t("Сохранить страницу", "Save Page"), icon: "floppy-disk", disabled: !site, act: () => base.save() },
    { label: t("Печать...", "Print..."), icon: "printer", disabled: !site, act: () => printPage(sim) },
    { label: t(`Масштаб: ${Math.round(sim.zoom * 100)}%`, `Zoom: ${Math.round(sim.zoom * 100)}%`), icon: "magnifying-glass-plus", sub: [{ label: t("Крупнее", "Zoom In"), icon: "plus", act: () => sim.zoomIn() }, { label: t("Мельче", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() }, { label: "100%", icon: "circle", checked: sim.zoom === 1, act: () => sim.setZoom(1) }] },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => base.openInner("settings") },
    { label: t("Comet на айсберге", "Comet on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const extMenu = $derived<AItem[]>([...base.extList.map((x) => ({ label: x.name, icon: x.icon, checked: x.on, act: () => base.toggleExt(x.id) })), { sep: true }, { label: t("Управление расширениями", "Manage Extensions"), icon: "gear-six", act: () => base.openInner("extensions") }]);
  const sideMenu = $derived<AItem[]>([{ label: t("Новый разговор", "New Thread"), icon: "plus", act: () => (sideId = "") }, ...[...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 8).map((x) => ({ label: (x.title || "...").slice(0, 36), icon: "star-four", checked: x.id === sideId, act: () => (sideId = x.id) }))]);

  const settings = $derived<SetSection[]>([
    { id: "asst", icon: "cursor-click", title: t("Ассистент", "Assistant"), items: [
      { k: "toggle", label: t("Читать открытую вкладку", "Read the open tab"), text: t("Без этого ассистент видит только вкладки, добавленные через @.", "Without this the Assistant sees only tabs you add with @."), on: readsPage, set: (v) => (readsPage = v) },
      { k: "list", label: t("Где ассистенту нельзя работать", "Where the Assistant may not go"), text: t("В закрытом домене он не читает страницы и останавливается, если задача ведёт туда.", "It does not read pages of a blocked domain and stops when a task leads there."), rows: ["wiki.ice", "news.ice", "penguin.ice", "search.ice"].map((h) => ({ t: h, s: base.blocked.includes(h) ? t("Закрыт", "Blocked") : t("Открыт", "Allowed"), btn: base.blocked.includes(h) ? t("Открыть", "Allow") : t("Закрыть", "Block"), act: () => (base.blocked = base.blocked.includes(h) ? base.blocked.filter((y) => y !== h) : [...base.blocked, h]) })), none: "" },
      { k: "list", label: t("Журнал действий", "Action log"), text: t("Каждый шаг ассистента в браузере.", "Every step the Assistant took in the browser."), rows: [...base.log].reverse().slice(0, 8).map((x) => ({ t: x.goal, s: `${ago(Date.now() - x.at, sim.lang)} ${t("назад", "ago")} · ${x.steps.join(" → ")}` })), none: t("Ассистент ещё ничего не делал.", "The Assistant has not done anything yet.") },
      { k: "btn", label: t("Показать, как это работает", "Show how it works"), btn: t("Запустить пример", "Run a demo"), disabled: working, act: () => act(t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook")) },
    ] },
    { id: "search", icon: "magnifying-glass", title: t("Поиск", "Search"), items: [
      { k: "pick", label: t("Поиск в адресной строке", "Address bar search"), text: t("Perplexity отвечает текстом со ссылками, Ледоруб показывает список страниц.", "Perplexity answers in prose with sources, Icepick lists pages."), value: engine, opts: [["pplx", "Perplexity"], ["icepick", t("Ледоруб", "Icepick")]], set: (v) => (engine = v as "pplx") },
      { k: "btn", label: t("Библиотека", "Library"), text: t(`Ответов сохранено: ${base.threads.length}`, `Threads kept: ${base.threads.length}`), btn: t("Удалить все", "Delete all"), danger: true, disabled: !base.threads.length, act: () => sim.confirm(t("Удалить все ответы?", "Delete all threads?"), () => { base.threads = []; sideId = ""; base.keep(); }, { title: "Comet" }) },
    ] },
    { id: "look", icon: "squares-four", title: t("Новая вкладка", "New tab"), items: [
      ...(compact ? [] : [{ k: "toggle", label: t("Панель закладок", "Bookmarks bar"), on: bmBar, set: (v: boolean) => (bmBar = v) }] as SetSection["items"]),
      { k: "btn", label: t("Виджеты", "Widgets"), text: t(`Показано: ${widgets.length}`, `Shown: ${widgets.length}`), btn: t("Настроить", "Edit"), act: () => { editing = true; sim.newTab(); } },
    ] },
  ]);

  base.keys({
    omni: () => omni?.focus(),
    esc: () => { if (library) { library = false; return true; } if (over) { over = false; return true; } if (editing) { editing = false; return true; } if (side && !working) { side = false; return true; } return false; },
    extra: (e) => { if (e.code === "KeyJ" || (e.code === "KeyA" && e.altKey)) { side = !side; return true; } if (e.code === "KeyB" && e.shiftKey) { bmBar = !bmBar; return true; } return false; },
  });
  const tips = $derived<[string, string][]>([["cursor-click", t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook")], ["cursor-click", t("Найди статью про Netscape", "Find the article on Netscape")], ["cursor-click", t("Сравни Firefox и Chrome", "Open and compare Firefox and Chrome")]]);
</script>

{#snippet modeBar()}
  <div class="modes" role="radiogroup" aria-label={t("Режим", "Mode")}>{#each modes as [id, ic, l, d] (id)}<button type="button" role="radio" aria-checked={mode === id} class:on={mode === id} onclick={() => (mode = id)} title={`${l}: ${d}`} aria-label={l}><Icon name={ic} />{#if mode === id}<span>{l}</span>{/if}</button>{/each}</div>
{/snippet}
{#snippet homeBox()}
  <div class="hb"><AiComposer {base} bind:value={home} bind:ctx={nctx} placeholder={mode === "do" ? t("Что сделать в браузере?", "What should I do in the browser?") : t("Спросите что угодно. @ для вкладок, / для шорткатов", "Ask anything. Type @ for mentions and / for shortcuts")} skills={shortcuts} skillsLabel={t("Шорткаты", "Shortcuts")} onsend={fromHome} onskill={(s, r) => runShortcut(s as Shortcut, r)} onnewskill={newShortcut} up={false} focus={!compact} rows={homeRows} left={modeBar} sendIcon="arrow-right" /></div>
{/snippet}

{#snippet panel()}
  <aside class="as" aria-label={t("Ассистент", "Assistant")}>
    <header><button class="at" onclick={(e) => base.popFrom(e, sideMenu)}><CometMark size={17} busy={working || sth?.busy} /><b>{t("Ассистент", "Assistant")}</b><Icon name="caret-down" size="11px" /></button>
      <button class="ib" disabled={!sth} onclick={() => (sideId = "")} title={t("Новый разговор", "New thread")} aria-label={t("Новый разговор", "New thread")}><Icon name="plus" /></button>
      <button class="ib" disabled={!sth?.msgs.length || working} onclick={() => { if (compact) side = false; sim.newTab(sth!.url); }} title={t("Открыть во вкладке", "Open in a tab")} aria-label={t("Открыть во вкладке", "Open in a tab")}><Icon name="arrow-square-out" /></button>
      <button class="ib" onclick={() => (side = false)} aria-label={t("Закрыть ассистента", "Close Assistant")}><Icon name="x" /></button></header>
    <div class="asc">
      {#if sth?.msgs.length}<CometAnswer {base} th={sth} small onask={assist} onrewrite={(q, d, at) => rewrite(sth!, q, d, at)} />
      {:else}
        <div class="tip"><svg viewBox="0 0 300 260" aria-hidden="true"><g fill="none" stroke="currentColor"><path d="M150 0v260M0 130h300M0 0l300 260M300 0 0 260M60 0v78l90 52 90-52V0M60 260v-78l90-52 90 52v78M0 60h60M240 60h60M0 200h60M240 200h60" /></g></svg><CometMark size={44} /></div>
        <div class="tl">{#if site}<button onclick={summarize}><Icon name="article" />{t("Кратко изложить страницу", "Summarize this page")}</button>{/if}{#each tips as [ic, q] (q)}<button onclick={() => assist(q)}><Icon name={ic} />{q}</button>{/each}</div>
      {/if}
    </div>
    <div class="in">
      {#if site}<button class="tabchip" class:off={!readsPage} aria-pressed={readsPage} onclick={() => (readsPage = !readsPage)} title={t("Читать эту вкладку", "Read this tab")}><AiFavicon {url} size={15} /><span>{sim.tab?.title}</span><Icon name={readsPage ? "eye" : "eye-slash"} /></button>{/if}
      <AiComposer {base} bind:value={ask} bind:ctx placeholder={t("Спросите или поручите...", "Ask anything or hand over a task...")} skills={shortcuts} skillsLabel={t("Шорткаты", "Shortcuts")} onsend={assist} onskill={(s, r) => runShortcut(s as Shortcut, r)} onnewskill={newShortcut} busy={working} onstop={() => base.agent.stop()} sendIcon="arrow-up" />
    </div>
  </aside>
{/snippet}

{#snippet content()}
  {@const v = base.view}{@const p = inner(url)}
  {#if v === "newtab"}
    <CometHome {base} box={homeBox} cards={shortcuts} bind:widgets bind:editing busyTyping={!!home.trim()} onshortcut={runShortcut} ondemo={() => act(t("Найди статью про Netscape", "Find the encyclopedia article on Netscape"))} onassistant={() => (side = true)} />
  {:else if v === "inner"}
    {#if p === "chat"}
      <div class="full">{#if openTh}<div class="sc"><div class="col"><CometAnswer {base} th={openTh} onask={(q) => base.ask(openTh!, q)} onrewrite={(q, d, at) => rewrite(openTh!, q, d, at)} /></div></div>
        <div class="dk"><AiComposer {base} bind:value={follow} bind:ctx={nctx} placeholder={t("Уточните...", "Ask a follow-up")} skills={shortcuts} skillsLabel={t("Шорткаты", "Shortcuts")} onsend={(q) => { const ids = nctx; nctx = []; if (isGoal(q)) act(q); else base.ask(openTh!, q, { docs: base.docs(ids), ctx: base.titles(ids) }); }} onskill={(s, r) => runShortcut(s as Shortcut, r)} focus={!compact} /></div>
      {:else}<div class="gone"><CometMark size={40} /><p>{t("Этот ответ удалён из библиотеки.", "This thread was deleted from the library.")}</p><button class="chip" onclick={() => sim.go("newtab")}>{t("Новый вопрос", "Ask something new")}</button></div>{/if}</div>
    {:else if p === "shortcuts"}<CometShortcuts {base} {builtins} bind:own bind:draft onrun={(s) => runShortcut(s)} />
    {:else if p === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />
    {:else}<AiPages {base} page={p as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet stageView()}
  <div class="stage" class:ctrl={working} bind:this={stage}>
    {@render content()}
    {#if working}{#if !base.agent.away}<div class="glow" aria-hidden="true"></div>{/if}<div class="pill" role="status"><CometMark size={15} busy /><span>{base.agent.away ? t("Ассистент ждёт в своей вкладке", "The Assistant is waiting in its tab") : base.agent.cur.say || t("Ассистент управляет браузером", "The Assistant is using your browser")}</span>{#if base.agent.away}<button onclick={() => base.agent.comeBack()}>{t("Вернуться", "Go there")}</button>{/if}<button onclick={() => base.agent.stop()}>{t("Стоп", "Stop")}</button></div>{/if}
    {#if base.finding}<AiFind {base} />{/if}
    {#if site && !working}<AiSelect box={stage} acts={[{ icon: "star-four", label: t("Спросить ассистента", "Ask Assistant"), act: (x) => { side = true; base.ask(sideThread(), t(`Что известно про «${x}»?`, `What about “${x}”?`), { docs: base.docs([sim.tab.id]), ctx: base.titles([sim.tab.id]) }); } }, { icon: "magnifying-glass", label: "Perplexity", act: (x) => answer(x, false) }]} />{/if}
    {#if sim.status && !compact && !working}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

{#snippet lib()}
  <aside class="lib" aria-label={t("Библиотека", "Library")}><header><b>{t("Библиотека", "Library")}</b><button class="ib" onclick={() => (library = false)} aria-label={t("Закрыть библиотеку", "Close library")}><Icon name="x" /></button></header>
    <button class="nw" onclick={() => { library = false; if (url !== "newtab") sim.newTab(); }}><Icon name="plus" />{t("Новый вопрос", "New Thread")}</button>
    {#each [...base.threads].filter((x) => x.msgs.length).reverse() as x (x.id)}<div class="li"><button onclick={() => { library = false; sim.newTab(x.url); }}><b>{x.title}</b><small>{ago(Date.now() - x.at, sim.lang)} {t("назад", "ago")}</small></button><button class="ib" onclick={() => base.drop(x)} aria-label={t(`Удалить «${x.title}»`, `Delete “${x.title}”`)}><Icon name="trash" /></button></div>
    {:else}<p>{t("Здесь копятся ваши вопросы. Например:", "Your questions collect here. For example:")}</p>{#each [t("Кто сделал Netscape?", "Who made Netscape?"), t("Что такое Blink?", "What is Blink?"), t("Сравни Safari и Chrome", "Compare Safari and Chrome")] as q (q)}<button class="nw" onclick={() => { library = false; answer(q, false); }}><Icon name="star-four" />{q}</button>{/each}{/each}
  </aside>
{/snippet}

{#snippet lead()}<button type="button" class="ob" onclick={(e) => base.popFrom(e, [{ label: site ? hostOf(url) : "Comet", disabled: true }, { label: base.blocked.includes(hostOf(url)) ? t("Разрешить ассистенту читать сайт", "Let the Assistant read this site") : t("Закрыть сайт для ассистента", "Block this site for the Assistant"), icon: "eye-slash", disabled: !site, act: () => { const h = hostOf(url); base.blocked = base.blocked.includes(h) ? base.blocked.filter((y) => y !== h) : [...base.blocked, h]; base.say(base.blocked.includes(h) ? t("Ассистент не видит этот сайт", "The Assistant cannot see this site") : t("Ассистент видит этот сайт", "The Assistant can see this site")); } }, { label: t("Скопировать ссылку", "Copy Link"), icon: "link", disabled: !site, act: () => base.copyUrl() }, { label: t("Настройки ассистента", "Assistant Settings"), icon: "gear-six", act: () => base.openInner("settings") }])} aria-label={t("О сайте", "Site information")}><Icon name={site ? (base.blocked.includes(hostOf(url)) ? "eye-slash" : "sliders-horizontal") : "star-four"} /></button>{/snippet}
{#snippet trail()}{#if site}<button type="button" class="ob" class:lit={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} onclick={() => base.bookmark()} aria-label={t("Закладка", "Bookmark")} title={t("Закладка (⌘D)", "Bookmark (⌘D)")}><Icon name="star" /></button>{/if}{/snippet}
{#snippet omnibox()}<AiOmni bind:this={omni} {shown} edit={site ? sim.displayUrl(false) : openTh ? openTh.title : ""} placeholder={t("Спросите или введите адрес...", "Ask anything or navigate...")} label={t("Адрес и поиск", "Address and search")} rows={rowsOf} onsubmit={typed} {lead} {trail} progress={sim.tab?.busy ? sim.tab.progress : null} />{/snippet}

<div class="cm {base.extClass}" class:dark={sim.dark} class:compact bind:this={base.root}>
  {#if compact}
    <div class="ph">
      {@render stageView()}
      <nav class="pb">
        <div class="r1">{@render omnibox()}<button class="asb" class:on={side} onclick={() => (side = true)} aria-label={t("Ассистент", "Assistant")}><CometMark size={22} busy={working || sth?.busy} /></button></div>
        <div class="r2"><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button><button class="ib" onclick={() => sim.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><button class="ib" onclick={() => (over = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `Tabs: ${sim.tabs.length}`)}><span class="cnt">{sim.tabs.length}</span></button><button class="ib" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button></div>
      </nav>
      {#if side}<div class="sheet">{@render panel()}</div>{/if}
      {#if library}<div class="sheet">{@render lib()}</div>{/if}
      {#if over}<AiSwitcher {base} onclose={() => (over = false)} />{/if}
      <AiCursor agent={base.agent} color={sim.dark ? "#20b8cd" : "#20808d"} quiet />
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="strip"><WkLights {sim} win={base.win} size={12} /><AiTabs {base} groups onctx={tabMenu} /></div>
      <div class="tool">
        <button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
        {@render omnibox()}
        <button class="ib" onclick={(e) => base.popFrom(e, extMenu, true)} title={t("Расширения", "Extensions")} aria-label={t("Расширения", "Extensions")}><Icon name="puzzle-piece" /></button>
        <button class="tbt" disabled={!site || working} onclick={summarize} title={t("Кратко изложить страницу", "Summarize this page")}><Icon name="list-dashes" />{t("Кратко", "Summarize")}</button>
        <button class="tbt asst" class:on={side} aria-pressed={side} onclick={() => (side = !side)} title={t("Ассистент (⌘J)", "Assistant (⌘J)")}><CometMark size={15} busy={working} />{t("Ассистент", "Assistant")}</button>
        <button class="ava" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню Comet", "Comet menu")} title={t("Меню", "Menu")}><Icon name="user" /></button>
      </div>
      {#if bmBar}<div class="bms"><button class="ib sm" onclick={() => base.openInner("bookmarks")} aria-label={t("Все закладки", "All bookmarks")}><Icon name="dots-nine" /></button>{#each sim.bookmarks.slice(0, 9) as x (x.url)}<button onclick={() => sim.go(x.url)} title={x.title}><AiFavicon url={x.url} size={14} /><span>{x.title}</span></button>{/each}</div>{/if}
      <div class="body">
        {#if base.view !== "page" && base.view !== "blank"}
          <nav class="rail"><button class="lg" onclick={() => (library = !library)} aria-label={t("Библиотека ответов", "Library")} title={t("Библиотека", "Library")}><Icon name="star-four" size="22px" /></button><button class="ib" onclick={() => { if (url !== "newtab") sim.newTab(); home = ""; mode = "search"; base.root?.querySelector<HTMLElement>(".hb textarea")?.focus(); }} aria-label={t("Новый вопрос", "New question")} title={t("Новый вопрос", "New question")}><Icon name="plus" /></button><button class="ib" onclick={() => sim.newTab("news.ice/")} aria-label={t("Что нового: газета", "Discover: the Gazette")} title={t("Что нового", "Discover")}><Icon name="compass" /></button><button class="ib" onclick={() => base.openInner("shortcuts")} aria-label={t("Шорткаты", "Shortcuts")} title={t("Шорткаты", "Shortcuts")}><Icon name="lightning" /></button><span class="sp"></span><button class="ib" onclick={() => base.openInner("history")} aria-label={t("История", "History")} title={t("История", "History")}><Icon name="clock-counter-clockwise" /></button><button class="ib" onclick={() => base.openInner("settings")} aria-label={t("Настройки", "Settings")} title={t("Настройки", "Settings")}><Icon name="gear-six" /></button></nav>
          {#if library}{@render lib()}{/if}
        {/if}
        {@render stageView()}
        {#if side}{@render panel()}{/if}
      </div>
      <AiCursor agent={base.agent} color={sim.dark ? "#1fa3b5" : "#20808d"} />
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Comet" />
</div>

<style>
  .cm { --ai-ink: #13343b; --ai-muted: #64757a; --ai-acc: #20808d; --ai-acc-ink: #fff; --ai-line: #dfe0d8; --ai-hov: rgba(19, 52, 59, .06); --ai-chip: #e6e7de; --ai-chip-ink: #3c565c; --ai-card: #f2f2ec; --ai-pop: #fefefc; --ai-page: #fcfcf9; --strip: #ebebe4; --ai-h1: 450 28px/1.15 inherit; --dlg-accent: #20808d; --am-hi: #20808d;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.4 "Inter", -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .dark { --ai-ink: #e8e8e6; --ai-muted: #8d9191; --ai-acc: #20b8cd; --ai-acc-ink: #06262b; --ai-line: #343636; --ai-hov: rgba(255, 255, 255, .07); --ai-chip: #313434; --ai-chip-ink: #c9cccc; --ai-card: #222424; --ai-pop: #202222; --ai-page: #191a1a; --strip: #101111; --dlg-bg: #202222; --dlg-ink: #e8e8e6; --am-bg: rgba(32, 34, 34, .96); --am-ink: #e8e8e6; --dlg-accent: #1b8a99; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--ai-page); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .strip { flex: none; height: 38px; display: flex; align-items: flex-end; gap: 12px; padding: 0 10px 0 13px; background: var(--strip); --tb-h: 32px; --tb-gap: 1px; --tb-w: 224px; --tb-r: 8px 8px 0 0; --tb-on: var(--ai-page); --tb-hov: rgba(127, 135, 130, .16); } .strip :global(.lights) { align-self: center; } .strip :global(.tb) { align-items: flex-end; } .strip :global(.tb-new) { margin: 0 4px 3px; border-radius: 8px; } .strip :global(.tb-g) { border-radius: 8px 8px 0 0; height: 32px; }
  .tool { flex: none; display: flex; align-items: center; gap: 3px; height: 44px; padding: 0 9px; background: var(--ai-page); --om-h: 32px; --om-r: 8px; --om-bg: var(--ai-card); --om-sh: inset 0 0 0 1px var(--ai-line); } .tool :global(.aio) { margin: 0 6px; font-size: 13.5px; }
  .ib { width: 31px; height: 31px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: none; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--ai-hov); } .ib:disabled { opacity: .3; cursor: default; }
  .ob { width: 25px; height: 25px; flex: none; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--ai-muted); cursor: pointer; } .ob:hover { background: var(--ai-hov); color: var(--ai-ink); } .ob.lit { color: var(--ai-acc); background: var(--ai-hov); }
  .tbt { display: inline-flex; align-items: center; gap: 7px; height: 31px; padding: 0 11px; border: 0; border-radius: 8px; background: none; font-weight: 500; cursor: pointer; white-space: nowrap; } .tbt:hover:not(:disabled) { background: var(--ai-hov); } .tbt:disabled { opacity: .4; cursor: default; } .asst { box-shadow: inset 0 0 0 1px var(--ai-line); } .asst.on { background: var(--ai-acc); color: var(--ai-acc-ink); box-shadow: none; } .asst.on:hover { background: var(--ai-acc); filter: brightness(1.05); }
  .ava { width: 28px; height: 28px; margin-left: 5px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ai-ink); color: var(--ai-page); font-size: 15px; cursor: pointer; flex: none; }
  .bms { flex: none; display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 9px 3px; background: var(--ai-page); border-bottom: 1px solid var(--ai-line); overflow: hidden; } .bms button:not(.ib) { display: inline-flex; align-items: center; gap: 7px; height: 26px; padding: 0 8px; max-width: 170px; border: 0; border-radius: 7px; background: none; font-size: 12px; cursor: pointer; } .bms button:hover { background: var(--ai-hov); } .bms span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ib.sm { width: 26px; height: 26px; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .rail { flex: none; width: 50px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 0; } .rail .ib { width: 34px; height: 34px; color: var(--ai-muted); font-size: 18px; } .rail .ib:hover { color: var(--ai-ink); } .lg { width: 38px; height: 38px; display: grid; place-items: center; margin-bottom: 8px; border: 0; border-radius: 10px; background: none; color: var(--ai-acc); cursor: pointer; } .lg:hover { background: var(--ai-hov); } .sp { flex: 1; }
  .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; } .blank { height: 100%; background: var(--ai-page); }
  .glow { position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 0 3px var(--ai-acc), inset 0 0 46px color-mix(in srgb, var(--ai-acc) 60%, transparent); animation: gl 1.8s ease-in-out infinite; } @keyframes gl { 50% { opacity: .55; } }
  .pill { position: absolute; z-index: 31; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: calc(100% - 24px); height: 44px; padding: 0 6px 0 15px; border-radius: 12px; background: #0f2b31; color: #fff; box-shadow: 0 14px 34px -10px rgba(0, 0, 0, .6); } .pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pill button { height: 32px; padding: 0 15px; border: 0; border-radius: 8px; background: #fff; color: #0f2b31; font-weight: 600; cursor: pointer; flex: none; }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 4px 10px; border-radius: 0 7px 0 0; background: var(--ai-card); color: var(--ai-muted); box-shadow: 0 0 0 1px var(--ai-line); font-size: 11.5px; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .hb { --cp-r: 12px; --cp-pad: 11px; --cp-tp: 6px 6px 20px; --cp-s: 34px; --cp-sr: 9px; font-size: 15.5px; --cp-sh: 0 0 0 1px var(--ai-line), 0 4px 14px -8px rgba(20, 50, 60, .25); --cp-sh-f: 0 0 0 1px color-mix(in srgb, var(--ai-acc) 60%, transparent), 0 8px 26px -12px rgba(20, 80, 90, .4); margin-bottom: 4px; }
  .modes { display: inline-flex; gap: 2px; margin: 0 4px; padding: 2px; border-radius: 9px; background: var(--ai-card); } .modes button { display: inline-flex; align-items: center; gap: 7px; min-width: 34px; height: 29px; justify-content: center; padding: 0 8px; border: 0; border-radius: 7px; background: none; color: var(--ai-muted); font-size: 13px; font-weight: 500; cursor: pointer; } .modes .on { background: var(--ai-pop); color: var(--ai-acc); box-shadow: inset 0 0 0 1px var(--ai-acc); }
  .full { height: 100%; display: flex; flex-direction: column; background: var(--ai-page); user-select: text; -webkit-user-select: text; } .sc { flex: 1; min-height: 0; overflow: auto; } .col { max-width: 740px; margin: 0 auto; padding: 38px 24px 40px; } .dk { width: min(740px, 100% - 32px); margin: 0 auto 18px; --cp-r: 12px; --cp-sr: 9px; font-size: 15px; --cp-sh: 0 0 0 1px var(--ai-line), 0 12px 30px -16px rgba(20, 50, 60, .45); }
  .gone { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--ai-muted); } .chip { min-height: 38px; padding: 0 16px; border: 1px solid var(--ai-line); border-radius: 999px; background: var(--ai-pop); cursor: pointer; }

  .as { flex: none; width: min(392px, 46%); display: flex; flex-direction: column; border-left: 1px solid var(--ai-line); background: var(--ai-page); animation: in .2s ease-out; } @keyframes in { from { margin-right: -50px; opacity: 0; } }
  .as header { flex: none; display: flex; align-items: center; gap: 2px; height: 46px; padding: 0 9px 0 8px; border-bottom: 1px solid var(--ai-line); } .at { display: inline-flex; align-items: center; gap: 9px; height: 33px; padding: 0 9px; margin-right: auto; border: 0; border-radius: 8px; background: none; font-size: 14.5px; cursor: pointer; } .at:hover { background: var(--ai-hov); } .at b { font-weight: 600; }
  .asc { position: relative; flex: 1; min-height: 0; overflow: auto; padding: 16px; display: flex; flex-direction: column; user-select: text; -webkit-user-select: text; } .asc > :global(.ca) { width: 100%; }
  .tip { position: relative; flex: 1; min-height: 190px; display: grid; place-items: center; color: var(--ai-line); } .tip svg:first-child { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .8; } .tip :global(svg:last-child) { position: relative; padding: 14px; box-sizing: content-box; background: var(--ai-page); border-radius: 50%; color: var(--ai-chip); }
  .tl { display: grid; gap: 7px; margin-top: 14px; } .tl button { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 8px 12px; border: 1px solid var(--ai-line); border-radius: 10px; background: var(--ai-pop); text-align: left; cursor: pointer; } .tl button :global(svg) { color: var(--ai-acc); } .tl button:hover { border-color: var(--ai-acc); }
  .in { flex: none; padding: 8px 12px 12px; --cp-r: 11px; --cp-sr: 8px; } .tabchip { width: 100%; display: flex; align-items: center; gap: 8px; height: 37px; padding: 0 12px 6px; margin-bottom: -7px; border: 0; border-radius: 11px 11px 0 0; background: var(--ai-card); box-shadow: inset 0 0 0 1px var(--ai-line); color: var(--ai-muted); font-size: 12px; text-align: left; cursor: pointer; } .tabchip span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tabchip.off span { text-decoration: line-through; opacity: .7; }
  .lib { position: relative; z-index: 6; flex: none; width: 262px; overflow: auto; display: flex; flex-direction: column; gap: 3px; padding: 10px; border-right: 1px solid var(--ai-line); background: var(--ai-card); } .lib header { display: flex; align-items: center; justify-content: space-between; padding: 0 4px 6px 8px; font-size: 15px; } .nw { display: flex; align-items: center; gap: 9px; min-height: 38px; padding: 0 11px; border: 1px solid var(--ai-line); border-radius: 9px; background: var(--ai-pop); text-align: left; cursor: pointer; } .nw:hover { border-color: var(--ai-acc); } .lib p { margin: 12px 8px 6px; color: var(--ai-muted); } .li { display: flex; align-items: center; border-radius: 9px; } .li:hover { background: var(--ai-hov); } .li > button:first-child { flex: 1; min-width: 0; display: grid; gap: 1px; padding: 8px 11px; border: 0; background: none; text-align: left; cursor: pointer; } .li b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .li small { color: var(--ai-muted); }
  .toast { position: absolute; left: 50%; top: 92px; transform: translateX(-50%); z-index: 90; padding: 10px 17px; border-radius: 9px; background: #13343b; color: #fff; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }

  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--ai-page); } .pb { flex: none; display: grid; gap: 4px; padding: 9px 12px calc(4px + env(safe-area-inset-bottom)); background: var(--ai-page); border-top: 1px solid var(--ai-line); --om-h: 46px; --om-r: 14px; --om-bg: var(--ai-card); font-size: 16px; } .r1 { display: flex; gap: 8px; } .asb { width: 46px; height: 46px; flex: none; display: grid; place-items: center; border: 0; border-radius: 14px; background: var(--ai-acc); color: var(--ai-acc-ink); } .r2 { display: flex; justify-content: space-between; } .compact .ib { width: 46px; height: 42px; font-size: 21px; } .compact .ob { width: 38px; height: 38px; }
  .pb :global(.aio-d) { top: auto; bottom: calc(100% + 10px); right: -54px; max-height: 50vh; }
  .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font-size: 12px; font-weight: 700; }
  .sheet { position: absolute; inset: 0; z-index: 55; display: flex; background: var(--ai-page); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } } .sheet .as, .sheet .lib { width: 100%; border: 0; animation: none; background: var(--ai-page); } .sheet .in { padding-bottom: calc(12px + env(safe-area-inset-bottom)); } .sheet .tl button { min-height: 48px; font-size: 15px; } .compact .at { height: 42px; } .compact .modes button { min-width: 40px; height: 36px; } .compact .tabchip { height: 46px; } .compact .li > button:first-child { min-height: 52px; } .compact .toast { top: 20px; }
  @media (prefers-reduced-motion: reduce) { .glow, .as, .sheet { animation: none; } .win { transition: none; } }
</style>
