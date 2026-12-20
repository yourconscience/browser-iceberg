<!--
  Dia (The Browser Company), macOS, 2026. A calm Chromium window in a tinted frame: tabs on top or in
  a sidebar, a "host / title" breadcrumb, one prompt box that is the address field, the search and
  the chat at once, and a chat beside every page that reads the tabs you mention with @.
-->
<script lang="ts">
  import "./shared/ai.css";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, Thread, urlOf, isSite, hostOf, inner } from "./shared/base.svelte";
  import { namesIn, readPage } from "./shared/brain";
  import AiTabs from "./shared/AiTabs.svelte";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiComposer from "./shared/AiComposer.svelte";
  import AiMessages from "./shared/AiMessages.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiPageView from "./shared/AiPageView.svelte";
  import AiSelect from "./shared/AiSelect.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import AiSwitcher from "./shared/AiSwitcher.svelte";
  import DiaMark from "./dia/DiaMark.svelte";
  import DiaBrief from "./dia/DiaBrief.svelte";
  import DiaSkills from "./dia/DiaSkills.svelte";
  import { builtin, TINTS, type DiaSkill } from "./dia/skills";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = {
    newtab: ["Новая вкладка", "New Tab", "circle-half"], chat: ["Чат", "Chat", "chat-teardrop-text"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "bookmarks-simple"],
    downloads: ["Загрузки", "Downloads", "download-simple"], extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Персонализация", "Personalization", "user-circle"], skills: ["Навыки", "Skills", "lightning"], brief: ["Утренняя сводка", "Morning Brief", "newspaper"],
  };

  // ---------- what Dia remembers ----------
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let tint = $state(g("tint", "rose"));
  let side = $state(g("side", false));
  let long = $state(g("long", false));
  let who = $state(g("who", ""));
  let own = $state<DiaSkill[]>(g("skills", []));
  let favs = $state<string[]>(g("favs", ["wiki.ice/", "news.ice/", "penguin.ice/"]));
  $effect(() => { sim.setState("tint", tint); sim.setState("side", side); sim.setState("long", long); sim.setState("who", who); });
  $effect(() => { sim.setState("skills", $state.snapshot(own)); sim.setState("favs", $state.snapshot(favs)); });
  const th = $derived(TINTS.find((x) => x.id === tint) ?? TINTS[0]);
  const look = $derived(sim.dark
    ? `--fa:hsl(${th.h} 24% 22%);--fb:hsl(${th.h} 20% 15%);--ai-acc:hsl(${th.h} 62% 74%);--ai-acc-ink:#17151a;--ai-user-bg:hsl(${th.h} 26% 28%);--wash:hsl(${th.h} 18% 15%)`
    : `--fa:${th.a};--fb:${th.b};--ai-acc:${th.acc};--ai-acc-ink:#fff;--ai-user-bg:${th.a};--wash:${th.b}`);
  const builtins = $derived(builtin(t));
  const skills = $derived<DiaSkill[]>([...builtins, ...own]);

  // ---------- chat beside the page: one thread per tab ----------
  let chat = $state(false);
  let sheet = $state(false);
  let byTab = $state<Record<number, string>>({});
  let ctx = $state<number[]>([]);
  let quote = $state("");
  let text = $state("");
  let seesPage = $state(true);
  const tabId = $derived(sim.tab?.id ?? 0);
  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const pane = $derived(base.thread(byTab[tabId] ?? ""));
  const open = $derived(compact ? sheet : chat);
  function showChat(on = true) { if (compact) sheet = on; else chat = on; }

  function paneThread(): Thread {
    const have = base.thread(byTab[tabId] ?? "");
    if (have) return have;
    const n = base.start("");
    byTab[tabId] = n.id;
    return n;
  }
  function sidekick(q: string) {
    const ids = [...(seesPage && site ? [tabId] : []), ...ctx.filter((x) => x !== tabId)];
    const full = quote ? `${q} ${quote}` : q;
    const shown = quote ? `“${quote}”\n${q}` : q;
    quote = "";
    base.ask(paneThread(), full, { docs: base.docs(ids), ctx: base.titles(ids), deep: long, show: shown });
    ctx = [];
  }
  function runSkill(s: DiaSkill, rest = "", where: "pane" | "tab" = "pane") {
    const here = isSite(url) ? [tabId] : sim.tabs.filter((x) => isSite(urlOf(x))).slice(-1).map((x) => x.id);
    const ids = s.scope === "all" ? sim.tabs.filter((x) => isSite(urlOf(x))).map((x) => x.id) : ctx.length ? ctx : here;
    const docs = base.docs(ids), q = [s.own ? s.text : s.name, rest].filter(Boolean).join(" ");
    const go = (thread: Thread) => {
      if (docs.length || s.own) base.ask(thread, q, { docs, ops: s.ops, skill: s.name, ctx: base.titles(ids), show: rest || (s.own ? s.text : ""), deep: long });
      else base.ask(thread, t("Что есть в энциклопедии браузеров?", "What is in the browser encyclopedia?"), { skill: s.name, show: "" });
    };
    ctx = [];
    if (where === "pane" && site) { showChat(); go(paneThread()); } else newChat(s.name, go);
  }
  function newChat(title: string, go: (x: Thread) => void) {
    const n = base.start(title);
    if (sim.url === "newtab" || inner(sim.url) === "chat") sim.go(n.url); else sim.newTab(n.url);
    go(n);
  }
  function askTab(q: string) {
    const docs = base.docs(ctx), names = base.titles(ctx);
    ctx = [];
    newChat(q, (n) => base.ask(n, q, { docs, ctx: names, deep: long }));
  }
  const openTh = $derived(base.openThread);
  function followUp(q: string) { if (openTh) { const docs = base.docs(ctx), names = base.titles(ctx); ctx = []; base.ask(openTh, q, { docs, ctx: names, deep: long }); } }
  let draft = $state<DiaSkill | null>(null);
  function keepSkill(q: string) {
    draft = { id: "u" + Date.now().toString(36), name: q.toLowerCase().split(/\s+/).slice(0, 2).join("-").replace(/[^\p{L}\d-]/gu, ""), text: q.replace(/^“[^”]*”\n/, ""), scope: "tab", own: true, icon: "lightning" };
    sheet = false;
    base.openInner("skills");
  }

  // ---------- the prompt: address, search or chat ----------
  type Mode = "auto" | "chat" | "search";
  let mode = $state<Mode>("auto");
  let prompt = $state("");
  let cmd = $state(false);
  const kind = $derived.by<"go" | "chat" | "search">(() => {
    const q = prompt.trim();
    const n = q ? normalize(q) : null;
    if (n && !n.startsWith("search.ice/?q=")) return "go";
    if (mode !== "auto") return mode;
    return q.split(/\s+/).length > 2 || /[?]$/.test(q) || /^(who|what|when|why|how|where|which|compare|кто|что|когда|почему|как|где|какой|какая|сравни)(\s|$)/i.test(q) || namesIn(q).length > 1 ? "chat" : "search";
  });
  const kindLabel = $derived({ go: t("Открыть", "Go"), chat: t("Чат", "Chat"), search: t("Поиск", "Search") }[kind]);
  const cycle = () => (mode = mode === "auto" ? "chat" : mode === "chat" ? "search" : "auto");
  const modeName = $derived({ auto: t("Авто", "Auto"), chat: t("Чат", "Chat"), search: t("Поиск", "Search") }[mode]);
  function submit(q: string) {
    cmd = false;
    if (ctx.length) return askTab(q);
    const n = normalize(q)!;
    if (kindOf(q) === "chat") askTab(q); else sim.go(n.startsWith("search.ice/?q=") ? "search.ice/?q=" + encodeURIComponent(q) : n);
  }
  function kindOf(q: string) { prompt = q; const k = kind; prompt = ""; return k; }
  const rows = $derived(prompt.trim() && !prompt.startsWith("/") && !/@\S*$/.test(prompt) ? base.rows(prompt, { ask: (q) => { cmd = false; askTab(q); }, askLabel: t("Спросить в чате", "Ask in chat"), askFirst: kind === "chat", go: (u) => { cmd = false; sim.go(u); }, sw: (i) => { cmd = false; sim.switchTab(i); } }).slice(0, 7) : []);
  function command() { prompt = ""; ctx = []; cmd = true; }

  // ---------- split view ----------
  let split = $state<{ a: number; b: number } | null>(null);
  const halves = $derived(split ? [split.a, split.b].map((id) => sim.tabs.find((x) => x.id === id)).filter((x): x is Tab => !!x) : []);
  const inSplit = $derived(halves.length === 2 && halves.includes(sim.tab));
  $effect(() => { if (split && halves.length < 2) split = null; });
  function splitWith(id?: number) {
    const a = tabId;
    if (!id) { const other = sim.tabs.find((x) => x.id !== a && isSite(urlOf(x))); if (other) id = other.id; else { sim.newTab("wiki.ice/"); id = sim.tab.id; } }
    split = { a, b: id };
  }

  let focus = $state(false);
  let over = $state(false);
  let stage = $state<HTMLElement>();

  // ---------- menus ----------
  const tabMenu = (i: number, e: MouseEvent) => {
    const x = sim.tabs[i];
    base.popAt(e, base.tabItems(i, [
      { label: t("Группа", "Tab Group"), icon: "folder", sub: base.groupItems(x) },
      ...(inSplit ? [{ label: t("Убрать Split View", "Close Split View"), icon: "columns", act: () => (split = null) }] : [{ label: t("Открыть рядом", "Open in Split View"), icon: "columns", disabled: x.id === tabId, act: () => splitWith(x.id) }]),
      { label: favs.includes(urlOf(x)) ? t("Убрать из избранного", "Remove from Favorites") : t("В избранное", "Add to Favorites"), icon: "star", disabled: !isSite(urlOf(x)), act: () => { const u = urlOf(x); favs = favs.includes(u) ? favs.filter((y) => y !== u) : [...favs, u].slice(-6); } },
    ]));
  };
  const mainMenu = $derived<AItem[]>([
    { label: t("Новый чат", "New Chat"), icon: "chat-teardrop-text", act: () => sim.newTab() },
    { label: t("Утренняя сводка", "Morning Brief"), icon: "newspaper", act: () => base.openInner("brief") },
    { label: t("Навыки", "Skills"), icon: "lightning", act: () => base.openInner("skills") },
    { sep: true },
    { label: t("Вкладки сбоку", "Show Tabs in Sidebar"), icon: "sidebar-simple", checked: side, act: () => { side = !side; focus = false; } },
    { label: t("Режим фокуса", "Focus Mode"), icon: "eye-slash", checked: focus, act: () => (focus = !focus) },
    { label: inSplit ? t("Убрать Split View", "Close Split View") : "Split View", icon: "columns", act: () => (inSplit ? (split = null) : splitWith()) },
    { label: t("Собрать вкладки по сайтам", "Group Tabs by Site"), icon: "folder", act: () => base.groupBySite() },
    { sep: true },
    { label: t("Страница", "Page"), icon: "file-text", sub: [
      { label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site, act: () => base.find() },
      { label: t("Сохранить страницу", "Save Page"), icon: "download-simple", disabled: !site, act: () => base.save() },
      { label: t("Печать...", "Print..."), icon: "printer", disabled: !site, act: () => printPage(sim) },
      { label: t("Крупнее", "Zoom In"), icon: "magnifying-glass-plus", act: () => sim.zoomIn() },
      { label: t("Мельче", "Zoom Out"), icon: "magnifying-glass-minus", act: () => sim.zoomOut() },
      { label: t("Исходный код", "View Source"), icon: "code", disabled: !site, act: () => sim.newTab("view-source:" + sim.url) },
    ] },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") },
    { label: t("Закладки", "Bookmarks"), icon: "bookmarks-simple", act: () => base.openInner("bookmarks") },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") },
    { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => base.openInner("extensions") },
    { sep: true },
    { label: t("Персонализация", "Personalization"), icon: "user-circle", act: () => base.openInner("settings") },
    { label: t("Dia на айсберге", "Dia on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const recent = $derived<AItem[]>([
    { label: t("Открытые вкладки", "Open tabs"), disabled: true },
    ...sim.tabs.map((x, i) => ({ label: base.title(x).slice(0, 40), icon: "browser", checked: i === sim.ti, act: () => sim.switchTab(i) })),
    ...(sim.closed.length ? [{ sep: true }, { label: t("Недавно закрытые", "Recently closed"), disabled: true }, { label: t("Вернуть последнюю", "Reopen Last Tab"), icon: "arrow-counter-clockwise", act: () => sim.reopenClosed() }] : []),
  ]);
  const chats = $derived<AItem[]>([
    { label: t("Новый чат", "New Chat"), icon: "plus", act: () => { delete byTab[tabId]; } },
    ...(base.threads.some((x) => x.msgs.length) ? [{ sep: true }, ...[...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 9).map((x) => ({ label: (x.title || t("Чат", "Chat")).slice(0, 38), icon: "chat-teardrop-text", checked: x === pane, act: () => { byTab[tabId] = x.id; } }))] : []),
  ]);
  const settings = $derived<SetSection[]>([
    { id: "look", icon: "palette", title: t("Вид", "Look"), items: [
      { k: "swatch", label: t("Цвет окна", "Window colour"), text: t("Окрашивает рамку, вкладки и ваши сообщения.", "Tints the frame, the tabs and your messages."), value: tint, opts: TINTS.map((x) => [x.id, `linear-gradient(135deg, ${x.a}, ${x.acc})`, t(x.ru, x.en)]), set: (v) => (tint = v) },
      ...(compact ? [] : [{ k: "pick", label: t("Где вкладки", "Where tabs go"), value: side ? "side" : "top", opts: [["top", t("Сверху", "On top")], ["side", t("Сбоку", "Sidebar")]], set: (v: string) => (side = v === "side") },
      { k: "toggle", label: t("Режим фокуса", "Focus Mode"), text: t("Прячет вкладки, остаётся только страница.", "Hides the tabs and leaves just the page."), on: focus, set: (v: boolean) => (focus = v) }] as SetSection["items"]),
    ] },
    { id: "chat", icon: "chat-teardrop-text", title: t("Чат", "Chat"), items: [
      { k: "pick", label: t("Ответы", "Answers"), text: t("Подробные берут больше страниц и показывают список источников.", "Detailed ones use more pages and list their sources."), value: long ? "long" : "short", opts: [["short", t("Краткие", "Concise")], ["long", t("Подробные", "Detailed")]], set: (v) => (long = v === "long") },
      { k: "pick", label: t("Что делает Enter в новой вкладке", "What Enter does in a new tab"), value: mode, opts: [["auto", t("Авто", "Auto")], ["chat", t("Чат", "Chat")], ["search", t("Поиск", "Search")]], set: (v) => (mode = v as Mode) },
      { k: "btn", label: t("Как вас называть", "What to call you"), text: who ? t(`Сейчас: ${who}`, `Now: ${who}`) : t("Имя появится на новой вкладке.", "The name shows up on the new tab."), btn: t("Изменить", "Change"), act: () => sim.prompt(t("Имя", "Name"), who, (v) => (who = v.trim().slice(0, 24)), { title: t("Как вас называть", "What to call you") }) },
      { k: "btn", label: t("Чаты", "Chats"), text: t(`Сохранено: ${base.threads.length}. Хранятся только в этом браузере.`, `Saved: ${base.threads.length}. Kept only in this browser.`), btn: t("Удалить все", "Delete all"), danger: true, disabled: !base.threads.length, act: () => sim.confirm(t("Удалить все чаты?", "Delete all chats?"), () => { base.threads = []; byTab = {}; base.keep(); }, { title: "Dia" }) },
    ] },
    { id: "skills", icon: "lightning", title: t("Навыки", "Skills"), items: [
      { k: "list", label: t("Ваши навыки", "Your skills"), rows: own.map((s) => ({ t: "/" + s.name, s: s.text, btn: t("Удалить", "Delete"), act: () => (own = own.filter((x) => x.id !== s.id)) })), none: t("Своих навыков пока нет.", "You have no skills of your own yet.") },
      { k: "btn", label: t("Все навыки", "All skills"), btn: t("Открыть", "Open"), act: () => base.openInner("skills") },
    ] },
    { id: "ctx", icon: "eye", title: t("Доступ к страницам", "Page access"), items: [
      { k: "toggle", label: t("Чат видит открытую страницу", "Chat sees the open page"), text: t("Если выключить, чат отвечает только из поиска и добавленных вкладок.", "When off, chat answers only from search and the tabs you add."), on: seesPage, set: (v) => (seesPage = v) },
      { k: "list", label: t("Закрытые для чата сайты", "Sites closed to chat"), rows: [...new Set([...base.blocked, ...sim.tabs.map(urlOf).filter(isSite).map(hostOf), "penguin.ice"])].map((h) => ({ t: h, s: base.blocked.includes(h) ? t("Чат не читает этот сайт", "Chat does not read this site") : t("Чат может читать", "Chat may read it"), btn: base.blocked.includes(h) ? t("Разрешить", "Allow") : t("Закрыть", "Block"), act: () => (base.blocked = base.blocked.includes(h) ? base.blocked.filter((y) => y !== h) : [...base.blocked, h]) })), none: "" },
    ] },
  ]);

  base.keys({
    omni: command,
    esc: () => { if (cmd) { cmd = false; return true; } if (over) { over = false; return true; } if (open) { showChat(false); return true; } if (focus) { focus = false; return true; } return false; },
    extra: (e) => {
      if (e.code === "KeyE") { showChat(!open); return true; }
      if (e.code === "KeyS") { if (e.shiftKey) side = !side; else focus = !focus; return true; }
      return false;
    },
  });
  const hello = $derived.by(() => { const h = new Date().getHours(); const w = h < 5 ? t("Доброй ночи", "Good night") : h < 12 ? t("Доброе утро", "Good morning") : h < 18 ? t("Добрый день", "Good afternoon") : t("Добрый вечер", "Good evening"); return who ? `${w}, ${who}` : w; });
  const crumbs = $derived.by<[string, string]>(() => {
    if (site) return [hostOf(url), sim.tab?.title ?? ""];
    if (url.startsWith("view-source:")) return ["view-source", display(url.slice(12), true)];
    return ["Dia", base.title(sim.tab)];
  });
  const starters = $derived(readPage(sim.page, url)?.facts.length ? ["summarize", "facts", "outline", "links"] : ["summarize", "outline", "links"]);
</script>

{#snippet favicons()}
  {#each favs as u (u)}
    {@const i = sim.tabs.findIndex((x) => urlOf(x) === u)}
    <button class="fav" class:on={i >= 0 && i === sim.ti} onclick={() => (i >= 0 ? sim.switchTab(i) : sim.newTab(u))} title={hostOf(u)} aria-label={hostOf(u)}><AiFavicon url={u} size={16} /></button>
  {/each}
{/snippet}

{#snippet bar(fs: boolean)}
  <div class="bar">
    {#if focus || (side && fs)}<button class="ib" onclick={() => { if (focus) focus = false; else side = false; }} title={focus ? t("Показать вкладки", "Show tabs") : t("Вкладки сверху", "Tabs on top")} aria-label={focus ? t("Показать вкладки", "Show tabs") : t("Вкладки сверху", "Tabs on top")}><Icon name="sidebar-simple" /></button>{/if}
    <button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>
    <button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="caret-right" /></button>
    <button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
    <button class="crumb" onclick={command} title={t("Адрес и поиск (⌘L)", "Address and search (⌘L)")}><b>{crumbs[0]}</b><i>/</i><span>{crumbs[1]}</span></button>
    {#if site}
      <button class="ib" class:lit={sim.isBookmarked()} onclick={() => base.bookmark()} aria-pressed={sim.isBookmarked()} title={t("В закладки (⌘D)", "Bookmark (⌘D)")} aria-label={t("Закладка", "Bookmark")}><Icon name="bookmark-simple" /></button>
      <button class="ib" onclick={() => base.copyUrl()} title={t("Скопировать ссылку", "Copy link")} aria-label={t("Скопировать ссылку", "Copy link")}><Icon name="export" /></button>
      <button class="pill" class:on={chat} onclick={() => showChat(!chat)} aria-pressed={chat} title={t("Спросить о странице (⌘E)", "Ask about this page (⌘E)")}><DiaMark size={17} busy={pane?.busy} />{t("Чат", "Chat")}</button>
    {:else}
      <button class="pill flat" onclick={() => base.openInner(inner(url) === "settings" ? "skills" : "settings")}><Icon name={inner(url) === "settings" ? "lightning" : "user-circle"} />{inner(url) === "settings" ? t("Навыки", "Skills") : t("Персонализация", "Personalization")}</button>
    {/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}
  </div>
{/snippet}

{#snippet modeBtn()}
  {#if prompt.trim()}<span class="kind" data-k={kind}>{kindLabel}</span>{/if}
  <button type="button" class="mode" onclick={cycle} title={t("Что делать с запросом", "What to do with the text")}><Icon name={mode === "search" ? "magnifying-glass" : mode === "chat" ? "chat-teardrop-text" : "shuffle"} />{modeName}</button>
{/snippet}

{#snippet box()}
  <AiComposer {base} bind:value={prompt} bind:ctx placeholder={t("Спросите что угодно или введите адрес", "Ask anything or enter a URL")} {skills} onsend={submit} onskill={(s, r) => { cmd = false; runSkill(s as DiaSkill, r, "tab"); }} onnewskill={() => { cmd = false; base.openInner("skills"); draft = { id: "u" + Date.now().toString(36), name: "", text: "", scope: "tab", own: true }; }} focus={!compact} up={false} {rows} right={modeBtn} plusLabel={t("Добавить вкладки", "Add tabs")} />
{/snippet}

{#snippet newtab()}
  <div class="nt">
    <div class="nt-c">
      <DiaMark size={58} />
      <h1>{hello}</h1>
      <div class="nt-box">{@render box()}</div>
      {#if !prompt}
        <div class="sg">
          <button onclick={() => base.openInner("brief", false)}><Icon name="newspaper" />{t("Утренняя сводка", "Morning Brief")}</button>
          <button onclick={() => askTab(t("Сравни Arc и Dia", "Compare Arc and Dia"))}><Icon name="columns" />{t("Сравни Arc и Dia", "Compare Arc and Dia")}</button>
          <button onclick={() => askTab(t("Кто сделал Netscape?", "Who made Netscape?"))}><Icon name="question" />{t("Кто сделал Netscape?", "Who made Netscape?")}</button>
          <button onclick={() => base.openInner("skills", false)}><Icon name="lightning" />{t("Навыки", "Skills")}</button>
        </div>
        {#if base.threads.some((x) => x.msgs.length)}
          <div class="past"><h2>{t("Недавние чаты", "Recent chats")}</h2>
            {#each [...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 4) as x (x.id)}<div class="pr"><button onclick={() => sim.go(x.url)}><Icon name="chat-teardrop-text" /><span>{x.title}</span></button><button class="px" onclick={() => base.drop(x)} aria-label={t(`Удалить чат «${x.title}»`, `Delete chat “${x.title}”`)}><Icon name="x" /></button></div>{/each}
          </div>
        {/if}
      {/if}
    </div>
  </div>
{/snippet}

{#snippet thread()}
  {#if openTh}
    <div class="full">
      <div class="scroll"><div class="col"><AiMessages msgs={openTh.msgs} oncite={base.cite} onlink={base.link} onfollow={followUp} oncopy={(a) => base.copyAnswer(a)} onkeep={keepSkill} sources={long} {avatar} /></div></div>
      <div class="dock"><AiComposer {base} bind:value={text} bind:ctx placeholder={t("Задайте ещё вопрос...", "Ask another question...")} {skills} onsend={followUp} onskill={(s, r) => { const ids = sim.tabs.filter((x) => isSite(urlOf(x))).map((x) => x.id); base.ask(openTh!, (s as DiaSkill).own ? s.text : s.name, { docs: base.docs(ids), ops: (s as DiaSkill).ops, skill: s.name, ctx: base.titles(ids), show: r || ((s as DiaSkill).own ? s.text : "") }); }} focus={!compact} /></div>
    </div>
  {:else}
    <div class="full none"><DiaMark size={44} /><p>{t("Этот чат удалён.", "This chat was deleted.")}</p><button class="pill flat" onclick={() => sim.go("newtab")}>{t("Начать новый", "Start a new one")}</button></div>
  {/if}
{/snippet}
{#snippet avatar()}<DiaMark size={18} />{/snippet}

{#snippet panel()}
  <aside class="chat" aria-label={t("Чат", "Chat")}>
    <header>
      <button class="ttl" onclick={(e) => base.popFrom(e, chats)}><span>{pane?.title || t("Новый чат", "New chat")}</span><Icon name="caret-down" size="11px" /></button>
      <button class="ib" onclick={() => { delete byTab[tabId]; text = ""; quote = ""; base.say(t("Новый чат", "New chat")); }} aria-label={t("Новый чат", "New chat")} title={t("Новый чат", "New chat")}><Icon name="note-pencil" /></button>
      <button class="ib" disabled={!pane?.msgs.length} onclick={() => { if (pane) { sheet = false; sim.newTab(pane.url); } }} aria-label={t("Открыть чат во вкладке", "Open chat in a tab")} title={t("Открыть чат во вкладке", "Open chat in a tab")}><Icon name="arrows-out" /></button>
      <button class="ib" onclick={() => showChat(false)} aria-label={t("Закрыть чат", "Close chat")}><Icon name="x" /></button>
    </header>
    <div class="scroll">
      {#if pane?.msgs.length}<AiMessages msgs={pane.msgs} oncite={base.cite} onlink={base.link} onfollow={sidekick} oncopy={(a) => base.copyAnswer(a)} onkeep={keepSkill} sources={long} />
      {:else}
        <div class="hi"><DiaMark size={40} /><p>{site ? t("Спросите про эту страницу", "Ask about this page") : t("Спросите что-нибудь", "Ask something")}</p>
          {#each starters as n (n)}{@const s = builtins.find((x) => x.name === n)!}<button onclick={() => runSkill(s)}><Icon name={s.icon!} /><b>/{s.name}</b><span>{s.text}</span></button>{/each}
          {#if sim.tabs.filter((x) => isSite(urlOf(x))).length > 1}{@const s = builtins.find((x) => x.name === "compare")!}<button onclick={() => runSkill(s)}><Icon name="columns" /><b>/compare</b><span>{s.text}</span></button>{/if}
        </div>
      {/if}
    </div>
    <div class="in">
      {#if quote}<div class="quote"><Icon name="arrow-bend-up-right" /><span>{quote}</span><button onclick={() => (quote = "")} aria-label={t("Убрать цитату", "Remove quote")}><Icon name="x" size="11px" /></button></div>{/if}
      {#if site}<button class="see" class:off={!seesPage} onclick={() => (seesPage = !seesPage)} aria-pressed={seesPage} title={t("Читать ли эту страницу", "Whether to read this page")}><AiFavicon {url} size={14} /><span>{sim.tab?.title}</span><Icon name={seesPage ? "eye" : "eye-slash"} /></button>{/if}
      <AiComposer {base} bind:value={text} bind:ctx placeholder={t("Вопрос, @ вкладка или / навык", "Ask, @ a tab or / a skill")} {skills} onsend={sidekick} onskill={(s, r) => runSkill(s as DiaSkill, r)} onnewskill={() => { sheet = false; base.openInner("skills"); draft = { id: "u" + Date.now().toString(36), name: "", text: "", scope: "tab", own: true }; }} focus={!compact} />
    </div>
  </aside>
{/snippet}

{#snippet content()}
  {@const v = base.view}
  {@const p = inner(url)}
  {#if v === "newtab"}{@render newtab()}
  {:else if v === "inner"}
    {#if p === "chat"}{@render thread()}
    {:else if p === "brief"}<DiaBrief {base} onask={askTab} />
    {:else if p === "skills"}<DiaSkills {base} {builtins} bind:own bind:draft onrun={(s) => runSkill(s, "", "tab")} />
    {:else if p === "settings"}<AiSettings title={t("Персонализация", "Personalization")} sections={settings} />
    {:else}<AiPages {base} page={p as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet view()}
  <div class="view" bind:this={stage}>
    {#if inSplit}
      <div class="halves">
        {#each halves as x (x.id)}
          <div class="half" class:on={x === sim.tab}>
            <div class="hd"><AiFavicon url={urlOf(x)} size={14} /><span>{base.title(x)}</span><button onclick={() => { const other = halves.find((y) => y !== x)!; split = null; sim.switchTab(sim.tabs.indexOf(other)); }} aria-label={t(`Убрать из Split View: ${base.title(x)}`, `Remove from Split View: ${base.title(x)}`)}><Icon name="x" /></button></div>
            {#if x === sim.tab}{@render content()}{:else if isSite(urlOf(x))}<AiPageView {sim} page={x.page} onfocus={() => sim.switchTab(sim.tabs.indexOf(x))} onlink={(u) => { sim.switchTab(sim.tabs.indexOf(x)); sim.go(u); }} />{:else}<button class="wake" onclick={() => sim.switchTab(sim.tabs.indexOf(x))}><DiaMark size={40} />{base.title(x)}</button>{/if}
          </div>
        {/each}
      </div>
    {:else}{@render content()}{/if}
    {#if base.finding}<AiFind {base} />{/if}
    {#if site}<AiSelect box={stage} acts={[{ icon: "chat-teardrop-text", label: t("Спросить", "Ask"), act: (x) => { quote = x; showChat(); } }, { icon: "magnifying-glass", label: t("Искать", "Search"), act: (x) => sim.newTab("search.ice/?q=" + encodeURIComponent(x.slice(0, 80))) }]} />{/if}
    {#if sim.status && !compact}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

<div class="dia {base.extClass}" class:dark={sim.dark} class:compact class:side={side && !compact && !focus} style={look} bind:this={base.root}>
  {#if compact}
    <div class="ph">
      <div class="ph-v">{@render view()}</div>
      <nav class="pb">
        <button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>
        <button class="pb-u" onclick={command}>{#if sim.tab?.busy}<i class="prog" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}{#if base.icon(url) && url !== "newtab"}<Icon name={base.icon(url)!} />{:else}<AiFavicon {url} size={15} busy={sim.tab?.busy} fallback="magnifying-glass" />{/if}<span>{site ? hostOf(url) : url === "newtab" ? t("Спросить или найти", "Ask or search") : base.title(sim.tab)}</span></button>
        <button class="pb-c" onclick={() => (site ? (sheet = true) : sim.newTab())} aria-label={site ? t("Чат о странице", "Chat about this page") : t("Новая вкладка", "New tab")}>{#if site}<DiaMark size={24} busy={pane?.busy} />{:else}<Icon name="plus" />{/if}</button>
        <button class="ib" onclick={() => (over = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `Tabs: ${sim.tabs.length}`)}><span class="cnt">{sim.tabs.length}</span></button>
        <button class="ib" onclick={(e) => base.popFrom(e, mainMenu.filter((x) => x.icon !== "sidebar-simple" && x.icon !== "eye-slash" && x.icon !== "columns"), true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button>
      </nav>
      {#if sheet}<div class="scrim" role="presentation" onclick={() => (sheet = false)}></div><div class="sheet">{@render panel()}</div>{/if}
      {#if over}<AiSwitcher {base} onclose={() => (over = false)} />{/if}
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      {#if side && !focus}
        <aside class="sb">
          <div class="sb-t"><WkLights {sim} win={base.win} size={12} /><button class="prof" onclick={(e) => base.popFrom(e, mainMenu)}>{who || t("Личное", "Personal")}<Icon name="caret-down" size="10px" /></button><button class="ib" onclick={(e) => base.popFrom(e, recent)} aria-label={t("Список вкладок", "Tab list")}><Icon name="caret-down" /></button></div>
          <div class="sb-f">{@render favicons()}</div>
          <div class="sb-l"><AiTabs {base} vertical groups onctx={tabMenu} /></div>
          <button class="files" onclick={() => base.openInner("downloads")}><Icon name="tray" />{t("Файлы", "Files")}</button>
        </aside>
      {:else if !focus}
        <div class="strip">
          <WkLights {sim} win={base.win} size={12} />
          <div class="profile"><button class="prof" onclick={(e) => base.popFrom(e, mainMenu)}>{who || t("Личное", "Personal")}<Icon name="caret-down" size="10px" /></button>{@render favicons()}</div>
          <AiTabs {base} groups onctx={tabMenu} />
          <button class="ib" onclick={() => base.openInner("downloads")} title={t("Файлы", "Files")} aria-label={t("Файлы", "Files")}><Icon name="tray" /></button>
          <button class="ib" onclick={(e) => base.popFrom(e, recent, true)} title={t("Вкладки", "Tabs")} aria-label={t("Список вкладок", "Tab list")}><Icon name="caret-down" /></button>
        </div>
      {/if}
      <main class="page" class:bare={focus}>
        {@render bar(true)}
        <div class="body">{@render view()}{#if chat && (site || pane) && inner(url) !== "chat"}{@render panel()}{/if}</div>
      </main>
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}

  {#if cmd}<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) cmd = false; }}><div class="cmd">{#if site}<button class="now" onclick={() => { base.copyUrl(); cmd = false; }}><AiFavicon {url} size={16} /><span>{display(url, false)}</span><Icon name="copy" /></button>{/if}{@render box()}</div></div>{/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Dia" />
</div>

<style>
  .dia { --ai-ink: #1c1a1e; --ai-muted: #85808a; --ai-line: rgba(30, 20, 40, .1); --ai-hov: rgba(60, 40, 70, .065); --ai-chip: rgba(60, 40, 70, .07); --ai-card: rgba(60, 40, 70, .04); --ai-pop: #fff; --ai-page: #fff; --ai-user-ink: #1c1a1e; --ai-bub-r: 20px;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Onest", system-ui, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; }
  .dark { --ai-ink: #f1eef3; --ai-muted: #9c96a2; --ai-line: rgba(255, 255, 255, .11); --ai-hov: rgba(255, 255, 255, .07); --ai-chip: rgba(255, 255, 255, .1); --ai-card: rgba(255, 255, 255, .045); --ai-pop: #2a282d; --ai-page: #1c1b1e; --ai-user-ink: #fff; --dlg-bg: #2a282d; --dlg-ink: #f1eef3; --am-bg: rgba(42, 40, 45, .95); --am-ink: #f1eef3; }
  .dia { --dlg-accent: var(--ai-acc); --am-hi: var(--ai-acc); }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 14px; background: linear-gradient(180deg, var(--fa), var(--fb) 70%); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .3), 0 24px 60px -18px rgba(0, 0, 0, .45); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .side .win { flex-direction: row; }

  .strip { flex: none; height: 44px; display: flex; align-items: center; gap: 7px; padding: 0 8px 0 13px; }
  .strip { --tb-h: 32px; --tb-r: 10px; --tb-on: var(--ai-page); --tb-shadow: 0 1px 2px rgba(0, 0, 0, .08); --tb-hov: rgba(255, 255, 255, .35); }
  .dark .strip, .dark .sb { --tb-hov: rgba(255, 255, 255, .09); --tb-on: hsl(0 0% 100% / .16); }
  .strip :global(.lights) { margin-right: 4px; }
  .profile { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 4px 0 3px; border-radius: 10px; background: rgba(0, 0, 0, .055); }
  .dark .profile { background: rgba(255, 255, 255, .08); }
  .prof { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px; border: 0; border-radius: 8px; background: none; font-weight: 600; cursor: pointer; }
  .prof:hover { background: rgba(0, 0, 0, .07); }
  .fav { width: 28px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 8px; background: none; cursor: pointer; }
  .fav:hover, .fav.on { background: rgba(255, 255, 255, .55); } .dark .fav:hover, .dark .fav.on { background: rgba(255, 255, 255, .14); }
  .ib { width: 30px; height: 30px; display: grid; place-items: center; flex: none; border: 0; border-radius: 9px; background: none; font-size: 15px; cursor: pointer; }
  .ib:hover:not(:disabled) { background: var(--ai-hov); } .ib:disabled { opacity: .3; cursor: default; } .ib.lit { color: var(--ai-acc); }

  .sb { flex: none; width: 236px; display: flex; flex-direction: column; padding: 0 8px 8px; --tb-vh: 34px; --tb-r: 10px; --tb-on: rgba(255, 255, 255, .85); --tb-shadow: 0 1px 2px rgba(0, 0, 0, .08); --tb-hov: rgba(255, 255, 255, .35); }
  .sb-t { height: 46px; display: flex; align-items: center; gap: 4px; padding-left: 5px; } .sb-t .prof { margin-left: 6px; flex: 1; justify-content: flex-start; }
  .sb-f { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; } .sb-f .fav { width: auto; height: 38px; border-radius: 10px; background: rgba(0, 0, 0, .05); } .dark .sb-f .fav { background: rgba(255, 255, 255, .07); } .sb-f .fav.on { background: var(--tb-on); }
  .sb-l { flex: 1; overflow: auto; scrollbar-width: none; }
  .files { display: flex; align-items: center; gap: 9px; height: 34px; padding: 0 12px; border: 0; border-radius: 10px; background: none; text-align: left; opacity: .75; cursor: pointer; } .files:hover { background: rgba(255, 255, 255, .35); }

  .page { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; margin: 0 4px 4px; border-radius: 11px; overflow: hidden; background: var(--ai-page); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .14); }
  .side .page { margin: 4px 4px 4px 0; } .page.bare { margin: 4px; }
  .bar { position: relative; flex: none; height: 42px; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: color-mix(in srgb, var(--wash) 42%, var(--ai-page)); }
  .crumb { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 9px; margin: 0 4px; border: 0; border-radius: 9px; background: none; text-align: left; cursor: text; } .crumb:hover { background: var(--ai-hov); }
  .crumb b { font-weight: 600; white-space: nowrap; } .crumb i { font-style: normal; color: var(--ai-muted); opacity: .6; } .crumb span { color: var(--ai-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 13px 0 10px; margin-left: 5px; border: 0; border-radius: 10px; background: var(--ai-user-bg); font-weight: 600; cursor: pointer; white-space: nowrap; } .pill:hover { filter: brightness(.97); } .pill.on { background: var(--ai-acc); color: var(--ai-acc-ink); } .pill.flat { background: var(--ai-chip); font-weight: 500; }
  .prog { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--ai-acc); transition: width .2s; }
  .body { flex: 1; min-height: 0; display: flex; }
  .view { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; }
  .blank { height: 100%; background: var(--ai-page); }
  .status { position: absolute; left: 8px; bottom: 8px; max-width: 60%; padding: 4px 10px; border-radius: 8px; background: var(--ai-pop); color: var(--ai-muted); font-size: 11.5px; box-shadow: 0 0 0 1px var(--ai-line), 0 3px 10px rgba(0, 0, 0, .12); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
  .halves { height: 100%; display: flex; gap: 1px; background: var(--ai-line); }
  .half { flex: 1; min-width: 0; display: flex; flex-direction: column; background: var(--ai-page); } .half > :global(:last-child) { flex: 1; min-height: 0; height: auto; }
  .hd { flex: none; display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 5px 0 12px; color: var(--ai-muted); } .half.on .hd { color: var(--ai-ink); box-shadow: inset 0 -2px 0 var(--ai-acc); } .hd span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .hd button { width: 24px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 7px; background: none; cursor: pointer; } .hd button:hover { background: var(--ai-hov); }
  .wake { display: grid; place-content: center; justify-items: center; gap: 12px; border: 0; background: var(--wash); cursor: pointer; }

  /* new tab */
  .nt { height: 100%; overflow: auto; display: grid; justify-items: center; background: linear-gradient(180deg, color-mix(in srgb, var(--wash) 42%, var(--ai-page)), var(--ai-page) 62%); }
  .nt-c { width: min(640px, 100% - 40px); padding: max(60px, 15vh) 0 50px; display: flex; flex-direction: column; align-items: center; }
  .nt h1 { margin: 10px 0 26px; font-size: 25px; font-weight: 600; letter-spacing: -.02em; }
  .nt-box { width: 100%; } .nt-box, .cmd { --cp-r: 22px; --cp-pad: 12px; --cp-tp: 6px 8px 12px; --cp-s: 34px; font-size: 15px; --cp-sh: 0 0 0 1px var(--ai-line), 0 18px 44px -20px rgba(60, 30, 60, .38); --cp-sh-f: 0 0 0 1.5px color-mix(in srgb, var(--ai-acc) 55%, transparent), 0 22px 50px -20px rgba(60, 30, 60, .45); }
  .mode, .kind { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border: 0; border-radius: 10px; background: none; color: var(--ai-muted); font-size: 13px; } .mode { cursor: pointer; } .mode:hover { background: var(--ai-hov); color: var(--ai-ink); }
  .kind { height: 26px; background: var(--ai-user-bg); color: var(--ai-user-ink); font-weight: 600; }
  .sg { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 18px; } .sg button { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 14px; border: 0; border-radius: 12px; background: var(--ai-chip); cursor: pointer; } .sg button:hover { background: var(--ai-user-bg); }
  .past { width: 100%; margin-top: 34px; } .past h2 { margin: 0 0 6px 10px; font-size: 12px; font-weight: 600; color: var(--ai-muted); }
  .pr { display: flex; align-items: center; border-radius: 10px; } .pr:hover { background: var(--ai-hov); } .pr button { border: 0; background: none; cursor: pointer; } .pr button:first-child { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 10px; text-align: left; } .pr span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .px { width: 36px; height: 36px; color: var(--ai-muted); }

  /* chat */
  .full { height: 100%; display: flex; flex-direction: column; background: linear-gradient(180deg, color-mix(in srgb, var(--wash) 60%, var(--ai-page)), var(--ai-page) 70%); user-select: text; -webkit-user-select: text; font-size: 14.5px; }
  .full.none { align-items: center; justify-content: center; gap: 12px; }
  .scroll { flex: 1; min-height: 0; overflow: auto; } .col { max-width: 700px; margin: 0 auto; padding: 26px 22px 30px; }
  .dock { width: min(700px, 100% - 32px); margin: 0 auto 18px; --cp-r: 20px; --cp-sh: 0 0 0 1px var(--ai-line), 0 14px 34px -20px rgba(60, 30, 60, .5); }
  .chat { flex: none; width: min(384px, 44%); display: flex; flex-direction: column; border-left: 1px solid var(--ai-line); background: linear-gradient(180deg, color-mix(in srgb, var(--wash) 55%, var(--ai-page)), var(--ai-page) 60%); animation: ch .22s cubic-bezier(.2, .9, .3, 1); }
  @keyframes ch { from { margin-right: -60px; opacity: 0; } }
  .chat header { flex: none; display: flex; align-items: center; gap: 2px; padding: 7px 8px 4px 8px; } .ttl { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 8px; border: 0; border-radius: 9px; background: none; font-weight: 600; text-align: left; cursor: pointer; } .ttl:hover { background: var(--ai-hov); } .ttl span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .chat .scroll { padding: 12px 16px; user-select: text; -webkit-user-select: text; font-size: 13.5px; }
  .hi { display: grid; justify-items: center; gap: 7px; padding-top: 38px; } .hi p { margin: 4px 0 14px; font-size: 16px; font-weight: 600; }
  .hi button { width: 100%; display: grid; grid-template-columns: 20px 1fr; gap: 2px 10px; align-items: center; padding: 11px 13px; border: 0; border-radius: 14px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); text-align: left; cursor: pointer; } .hi button:hover { box-shadow: 0 0 0 1.5px var(--ai-acc); } .hi button span { grid-column: 2; color: var(--ai-muted); font-size: 12.5px; }
  .in { flex: none; padding: 6px 10px 10px; --cp-r: 16px; }
  .see { max-width: 100%; display: inline-flex; align-items: center; gap: 7px; height: 28px; padding: 0 10px; margin: 0 0 6px 2px; border: 0; border-radius: 9px; background: var(--ai-chip); font-size: 12px; cursor: pointer; } .see span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .see.off { opacity: .6; text-decoration: line-through; }
  .quote { display: flex; gap: 8px; align-items: flex-start; padding: 8px 8px 8px 10px; margin-bottom: 6px; border-radius: 12px; background: var(--ai-user-bg); font-size: 12.5px; } .quote span { flex: 1; max-height: 52px; overflow: hidden; } .quote button { width: 22px; height: 22px; display: grid; place-items: center; border: 0; background: none; cursor: pointer; }

  .veil { position: absolute; inset: 0; z-index: 48; background: rgba(40, 25, 45, .16); animation: ve .14s; } @keyframes ve { from { opacity: 0; } }
  .cmd { width: min(640px, 100% - 32px); margin: 96px auto 0; } .now { display: flex; align-items: center; gap: 9px; max-width: 100%; height: 34px; padding: 0 13px; margin: 0 0 8px; border: 0; border-radius: 11px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line); font-size: 13px; cursor: pointer; } .now span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .toast { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 90; padding: 10px 18px; border-radius: 14px; background: #221f26; color: #fff; font-weight: 550; box-shadow: 0 12px 32px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }

  /* phone */
  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--fb); } .ph-v { flex: 1; min-height: 0; display: flex; }
  .pb { flex: none; display: flex; align-items: center; gap: 4px; padding: 8px 8px calc(8px + env(safe-area-inset-bottom)); background: linear-gradient(180deg, var(--fb), var(--fa)); }
  .compact .ib { width: 42px; height: 42px; font-size: 20px; }
  .pb-u { position: relative; flex: 1; min-width: 0; height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 12px; border: 0; border-radius: 15px; background: var(--ai-pop); font-size: 15px; font-weight: 550; overflow: hidden; } .pb-u span:last-child { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .pb-c { width: 46px; height: 44px; flex: none; display: grid; place-items: center; border: 0; border-radius: 15px; background: var(--ai-pop); font-size: 19px; }
  .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 7px; font-size: 12px; font-weight: 700; }
  .scrim { position: absolute; inset: 0; z-index: 54; background: rgba(0, 0, 0, .35); } .sheet { position: absolute; z-index: 55; left: 0; right: 0; bottom: 0; height: 82%; display: flex; border-radius: 24px 24px 0 0; overflow: hidden; background: var(--ai-page); animation: up .24s cubic-bezier(.2, .9, .3, 1); } @keyframes up { from { transform: translateY(40%); opacity: .4; } }
  .sheet .chat { width: 100%; border: 0; animation: none; } .compact .chat .scroll { font-size: 15px; } .compact .in { padding-bottom: calc(10px + env(safe-area-inset-bottom)); } .compact .see { height: 40px; }
  .compact .nt-c { padding-top: 13vh; } .compact .sg button { min-height: 42px; } .compact .halves { flex-direction: column; } .compact .px { width: 42px; height: 42px; } .compact .toast { bottom: 84px; } .compact .cmd { margin-top: 26px; } .compact .mode { height: 40px; }
  @media (prefers-reduced-motion: reduce) { .chat, .sheet, .veil { animation: none; } .win { transition: none; } }
</style>
