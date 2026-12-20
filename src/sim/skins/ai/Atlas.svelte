<!--
  ChatGPT Atlas (OpenAI), macOS, summer 2026, weeks before its retirement. A white window under a
  blue-grey tab strip; one field that asks or opens; "Ask ChatGPT" beside every page; answers with
  link and news views; agent mode that takes over the tab; browser memories and cursor chat.
-->
<script lang="ts">
  import "./shared/ai.css";
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, urlOf, isSite, hostOf, inner, isGoal, type Thread } from "./shared/base.svelte";
  import { readPage, searchLinks, newsFor } from "./shared/brain";
  import { loadPage } from "./shared/mini.svelte";
  import { ago, msg, type Msg } from "./shared/util";
  import AiTabs from "./shared/AiTabs.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiComposer from "./shared/AiComposer.svelte";
  import AiCursor from "./shared/AiCursor.svelte";
  import AiMessages from "./shared/AiMessages.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiSelect from "./shared/AiSelect.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import AiSwitcher from "./shared/AiSwitcher.svelte";
  import AtlasMark from "./atlas/AtlasMark.svelte";
  import AtlasCursorChat from "./atlas/AtlasCursorChat.svelte";
  import AtlasMemories, { type Memory } from "./atlas/AtlasMemories.svelte";
  import AtlasRetire from "./atlas/AtlasRetire.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = {
    newtab: ["Новая вкладка", "New Tab", "circle"], chat: ["Чат", "Chat", "chat-circle"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"],
    extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"], memories: ["Память браузера", "Browser memories", "brain"], retire: ["Atlas закрывается", "Atlas is retiring", "info"],
  };

  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  type Engine = "auto" | "chat" | "search";
  let engine = $state<Engine>(g("engine", "auto"));
  let memOn = $state(g("memOn", true));
  let mem = $state<Memory[]>(g("mem", []));
  let vert = $state(g("vert", false));
  let cursorOn = $state(g("cursor", true));
  let notice = $state(g("notice", true));
  $effect(() => { sim.setState("engine", engine); sim.setState("memOn", memOn); sim.setState("vert", vert); sim.setState("cursor", cursorOn); sim.setState("notice", notice); sim.setState("mem", $state.snapshot(mem)); });
  // One sentence per page, taken from the page itself.
  $effect(() => {
    const v = sim.visits[sim.visits.length - 1], page = sim.page;
    if (!v || !page || page.kind === "error" || !memOn || v.url !== sim.url || base.blocked.includes(hostOf(v.url))) return;
    untrack(() => {
      const u = v.url.split("?")[0], d = readPage(page, v.url);
      const gist = d?.paras.find((p) => p.text.length > 40)?.text ?? d?.paras[0]?.text ?? v.title;
      mem = [...mem.filter((m) => m.url !== u), { url: u, title: page.title, at: v.at, gist: gist.length > 170 ? gist.slice(0, 170).replace(/\s+\S*$/, "") + "..." : gist }].slice(-40);
    });
  });

  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const seen = $derived(site && !base.blocked.includes(hostOf(url)));
  const openTh = $derived(base.openThread);
  const working = $derived(base.agent.busy);

  // ---------- asking ----------
  let side = $state(false), sideId = $state("");
  let agentMode = $state(false), useHist = $state(false);
  let ctx = $state<number[]>([]), hctx = $state<number[]>([]);
  let text = $state(""), home = $state(""), follow = $state("");
  const sth = $derived(base.thread(sideId));
  function sideThread(): Thread { const have = base.thread(sideId); if (have) return have; const n = base.start(""); sideId = n.id; return n; }
  const memDocs = () => [...mem].reverse().filter((m) => !base.blocked.includes(hostOf(m.url))).slice(0, 5).map((m) => readPage(loadPage(sim, m.url), m.url)).filter((d) => !!d);

  /** Send a message into a thread: an answer, or (agent mode) a task, or an offer to do it. */
  function send(th: Thread, q: string, ids: number[]) {
    if (!th.title) th.title = q;
    if (agentMode) { agentMode = false; perform(th, q); return; }
    if (isGoal(q)) {
      th.msgs.push(msg({ who: "me", text: q }), msg({ who: "ai", text: t("Я могу сделать это сам. Взять управление браузером?", "I can do this for you. Would you like me to use your browser to work on this?"), offer: q }));
      base.keep();
      return;
    }
    if (useHist || /\b(what|which).*(read|visit|seen|looked)|что я (читал|смотрел|открывал)|о ч[её]м я читал|моя история/i.test(q)) {
      useHist = false;
      const docs = memDocs();
      if (!docs.length) { th.msgs.push(msg({ who: "me", text: q }), msg({ who: "ai", text: t("В памяти браузера пока нет ни одной страницы. Откройте что-нибудь и спросите снова.", "Browser memories are empty so far. Open a few pages and ask again.") })); base.keep(); return; }
      base.ask(th, q, { docs, ops: /\b(what|which)|что|о ч[её]м/i.test(q) ? ["summary"] : undefined, ctx: [t("Память браузера", "Browser memories")] });
      return;
    }
    base.ask(th, q, { docs: base.docs(ids), ctx: base.titles(ids) });
  }
  async function perform(th: Thread, goal: string, echo = true) {
    // The task runs in the tab, so its conversation moves to the side.
    sideId = th.id;
    if (!compact) side = true; else side = false;
    await base.act(th, goal, { echo });
    if (compact) side = true;
  }
  function offer(th: Thread, m: Msg, yes: boolean) { const goal = m.offer!; m.offer = undefined; if (yes) perform(th, goal, false); else { m.text = t("Хорошо, браузер остаётся у вас. Могу просто ответить.", "Okay, the browser stays with you. I can just answer instead."); base.ask(th, goal, { docs: seen ? base.docs([sim.tab.id]) : [] }); } }
  const fromSide = (q: string) => { const ids = [...(seen ? [sim.tab.id] : []), ...ctx.filter((x) => x !== sim.tab.id)]; ctx = []; send(sideThread(), q, ids); };
  function chat(q: string, ids: number[] = []) {
    const th = base.start(q);
    if (agentMode) { if (url !== "newtab" && !site) sim.newTab(); send(th, q, ids); return; }
    if (url === "newtab" || inner(url) === "chat") sim.go(th.url); else sim.newTab(th.url);
    send(th, q, ids);
  }
  function typed(q: string, ids: number[] = []) {
    const n = normalize(q);
    if (!agentMode && !ids.length && n && !n.startsWith("search.ice/?q=")) return sim.go(n);
    const words = q.trim().split(/\s+/).length;
    const search = engine === "search" || (engine === "auto" && words <= 2 && !/\?$/.test(q) && !isGoal(q));
    if (search && !agentMode && !ids.length && !useHist) sim.go("search.ice/?q=" + encodeURIComponent(q)); else chat(q, ids);
  }
  const fromHome = (q: string) => { const ids = hctx; hctx = []; typed(q, ids); };
  const summarize = () => base.ask(sideThread(), t("Кратко изложи эту страницу", "Summarize this page"), { docs: base.docs([sim.tab.id]), ops: ["summary"], ctx: base.titles([sim.tab.id]) });

  const extras = $derived([
    { icon: "cursor-click", label: t("Режим агента", "Agent mode"), on: agentMode, act: () => (agentMode = !agentMode) },
    { icon: "clock-counter-clockwise", label: t("Память и история", "Browser history"), on: useHist, act: () => (useHist = !useHist) },
  ]);
  const engines = $derived<[Engine, string, string][]>([["auto", t("Авто", "Auto"), t("Короткий запрос ищет, вопрос спрашивает", "Short queries search, questions ask")], ["chat", "ChatGPT", t("Всегда отвечает ChatGPT", "ChatGPT always answers")], ["search", t("Поиск", "Search"), t("Всегда список страниц", "Always a list of pages")]]);
  const rowsOf = (q: string, ids: number[] = []) => base.rows(q, { ask: (x) => chat(x, ids), askLabel: agentMode ? t("Поручить агенту", "Hand to the agent") : t("Спросить ChatGPT", "Ask ChatGPT"), askIcon: agentMode ? "cursor-click" : "chat-circle", askFirst: engine !== "search" && !(engine === "auto" && q.trim().split(/\s+/).length <= 2), go: (u) => sim.go(u) });
  const homeRows = $derived(home.trim() && !/@\S*$/.test(home) ? rowsOf(home, hctx).slice(0, 7) : []);

  // ---------- views of an answer ----------
  let views = $state<Record<string, "home" | "links" | "news">>({});
  const view = $derived(openTh ? views[openTh.id] ?? "home" : "home");
  const lastQ = $derived([...(openTh?.msgs ?? [])].reverse().find((m) => m.who === "me")?.text ?? "");
  const links = $derived(view === "links" ? searchLinks(lastQ, sim.lang) : []);
  const news = $derived(view === "news" ? newsFor(lastQ, sim.lang) : []);

  let bar = $state(false), over = $state(false), chatQ = $state("");
  let omni = $state<{ focus: () => void }>();
  let stage = $state<HTMLElement>();
  const barOn = $derived(bar || vert);
  const shown = $derived(site ? hostOf(url) : openTh ? "chatgpt.com" : url === "newtab" ? "" : url.startsWith("view-source:") ? url : "atlas://" + inner(url));
  const recents = $derived([...base.threads].filter((x) => x.msgs.length && (!chatQ || x.title.toLowerCase().includes(chatQ.toLowerCase()))).reverse());
  const lastMem = $derived(mem[mem.length - 1]);
  const ideas = $derived<{ icon: string; b: string; s: string; act: () => void }[]>([
    { icon: "cursor-click", b: t("Режим агента", "Agent mode"), s: t("Попросите ChatGPT выполнить задачу в браузере за вас", "Ask ChatGPT to perform complex tasks in the browser for you"), act: () => { agentMode = true; base.root?.querySelector<HTMLElement>(".nt textarea")?.focus(); } },
    ...(lastMem ? [{ icon: "brain", b: t("Продолжить чтение", "Continue reading"), s: lastMem.title, act: () => sim.go(lastMem.url) }, { icon: "clock-counter-clockwise", b: t("Что я читал", "What I have been reading"), s: t("Сводка по памяти браузера", "A digest of your browser memories"), act: () => { useHist = true; chat(t("О чём я читал?", "What have I been reading?")); } }] : []),
    { icon: "pencil-simple", b: t("Расписаться в гостевой книге", "Sign a guestbook"), s: t("Найди страничку Пингвина и оставь запись", "Find Penguin's home page and leave an entry"), act: () => { agentMode = true; chat(t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook")); } },
    { icon: "globe", b: t("Сравнить браузеры", "Compare browsers"), s: t("Safari и Chrome: годы, движки, создатели", "Safari and Chrome: years, engines, makers"), act: () => chat(t("Сравни Safari и Chrome", "Compare Safari and Chrome")) },
  ]);

  const toggleSee = () => { const h = hostOf(url); base.blocked = base.blocked.includes(h) ? base.blocked.filter((x) => x !== h) : [...base.blocked, h]; base.say(base.blocked.includes(h) ? t(`ChatGPT не видит ${h}`, `ChatGPT can't see ${h}`) : t(`ChatGPT видит ${h}`, `ChatGPT can see ${h}`)); };
  const seeMenu = $derived<AItem[]>([
    { label: t("Видит ли ChatGPT эту страницу", "ChatGPT page visibility"), disabled: true },
    { label: t("Разрешено", "Allowed"), icon: "eye", checked: seen, act: () => { if (!seen) toggleSee(); } },
    { label: t("Запрещено: без ответов и памяти", "Not allowed: no answers, no memories"), icon: "eye-slash", checked: !seen, act: () => { if (seen) toggleSee(); } },
    { sep: true },
    { label: t("Скопировать ссылку", "Copy Link"), icon: "link", act: () => base.copyUrl() },
    { label: sim.isBookmarked() ? t("Убрать закладку", "Remove Bookmark") : t("Добавить закладку", "Add Bookmark"), icon: "star", act: () => base.bookmark() },
  ]);
  const tabMenu = (i: number, e: MouseEvent) => base.popAt(e, base.tabItems(i, [{ label: t("Группа вкладок", "Tab Group"), icon: "folder", sub: base.groupItems(sim.tabs[i]) }, ...(compact ? [] : [{ label: vert ? t("Вкладки сверху", "Turn Off Vertical Tabs") : t("Вкладки сбоку", "Turn On Vertical Tabs"), icon: "sidebar-simple", act: () => (vert = !vert) }])]));
  const mainMenu = $derived<AItem[]>([
    { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => sim.newTab() },
    { label: t("Вернуть закрытую", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    ...(compact ? [] : [{ label: t("Вертикальные вкладки", "Vertical Tabs"), icon: "sidebar-simple", checked: vert, act: () => (vert = !vert) }]),
    { label: t("Сгруппировать по сайтам", "Group Tabs by Site"), icon: "folder", act: () => base.groupBySite() },
    { sep: true },
    { label: t("Память браузера", "Browser Memories"), icon: "brain", act: () => base.openInner("memories") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => base.openInner("bookmarks") },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") },
    { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => base.openInner("extensions") },
    { sep: true },
    { label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site, act: () => base.find() },
    { label: t("Сохранить страницу", "Save Page"), icon: "floppy-disk", disabled: !site, act: () => base.save() },
    { label: t("Печать...", "Print..."), icon: "printer", disabled: !site, act: () => printPage(sim) },
    { label: t("Крупнее", "Zoom In"), icon: "magnifying-glass-plus", act: () => sim.zoomIn() },
    { label: t("Мельче", "Zoom Out"), icon: "magnifying-glass-minus", act: () => sim.zoomOut() },
    { sep: true },
    { label: t("Экспорт данных", "Export Data"), icon: "export", act: () => base.openInner("retire") },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => base.openInner("settings") },
    { label: t("Atlas на айсберге", "Atlas on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const sideMenu = $derived<AItem[]>([{ label: t("Новый чат", "New Chat"), icon: "note-pencil", act: () => (sideId = "") }, { label: t("Открыть во вкладке", "Open in a Tab"), icon: "arrow-square-out", disabled: !sth?.msgs.length || working, act: () => { if (compact) side = false; sim.newTab(sth!.url); } }, ...recents.slice(0, 7).map((x) => ({ label: x.title.slice(0, 34), icon: "chat-circle", checked: x.id === sideId, act: () => (sideId = x.id) }))]);

  const settings = $derived<SetSection[]>([
    { id: "gen", icon: "gear-six", title: t("Общие", "General"), items: [
      { k: "pick", label: t("Что делает поле поиска", "What the search field does"), text: engines.find((x) => x[0] === engine)![2], value: engine, opts: engines.map(([v, l]) => [v, l]), set: (v) => (engine = v as Engine) },
      ...(compact ? [] : [{ k: "toggle", label: t("Вертикальные вкладки", "Vertical tabs"), text: t("Список вкладок в боковой панели.", "Tabs as a list in the sidebar."), on: vert, set: (v: boolean) => (vert = v) }] as SetSection["items"]),
      { k: "toggle", label: t("ChatGPT в полях ввода", "ChatGPT in text fields"), text: t("Синяя точка у поля предлагает переписать текст.", "A blue dot on a field offers to rewrite the text."), on: cursorOn, set: (v) => (cursorOn = v) },
      { k: "btn", label: t("Данные браузера", "Your browser data"), text: t("Закладки, история, память и чаты файлами.", "Bookmarks, history, memories and chats as files."), btn: t("Экспорт", "Export"), act: () => base.openInner("retire") },
    ] },
    { id: "mem", icon: "brain", title: t("Память", "Memories"), items: [
      { k: "toggle", label: t("Память браузера", "Browser memories"), text: t("Помнит по фразе с каждой открытой страницы.", "Keeps a sentence from every page you open."), on: memOn, set: (v) => (memOn = v) },
      { k: "btn", label: t(`Записей: ${mem.length}`, `Entries: ${mem.length}`), btn: t("Посмотреть", "Manage"), act: () => base.openInner("memories") },
      { k: "list", label: t("Сайты, которые ChatGPT не видит", "Sites ChatGPT can't see"), rows: base.blocked.map((h) => ({ t: h, btn: t("Показать", "Allow"), act: () => (base.blocked = base.blocked.filter((x) => x !== h)) })), none: t("Таких нет. Закрыть сайт можно глазом в адресной строке.", "None. Hide a site with the eye in the address field.") },
    ] },
    { id: "agent", icon: "cursor-click", title: t("Агент", "Agent"), items: [
      { k: "btn", label: t("Попробовать на примере", "Try an example"), text: t("Агент откроет газету и найдёт 1995 год.", "The agent opens the Gazette and finds 1995."), btn: t("Запустить", "Start"), disabled: working, act: () => { agentMode = true; send(sideThread(), t("Что писали в новостях в 1995 году?", "What was in the news in 1995?"), []); } },
      { k: "list", label: t("Последние задачи", "Recent tasks"), rows: [...base.log].reverse().slice(0, 6).map((x) => ({ t: x.goal, s: `${x.steps.length} ${t("шаг.", "steps")}, ${ago(Date.now() - x.at, sim.lang)} ${t("назад", "ago")}` })), none: t("Агент ещё не работал.", "The agent has not worked yet.") },
    ] },
  ]);

  base.keys({
    omni: () => (url === "newtab" ? base.root?.querySelector<HTMLElement>(".nt textarea")?.focus() : omni?.focus()),
    esc: () => { if (over) { over = false; return true; } if (compact && bar) { bar = false; return true; } if (side && !working) { side = false; return true; } return false; },
    extra: (e) => { if (e.code === "Period") { side = !side; return true; } if (e.code === "KeyS" && !e.shiftKey) { bar = !bar; return true; } return false; },
  });
  const seeTrail = $derived(seen ? t("ChatGPT видит страницу", "ChatGPT can see this page") : t("ChatGPT не видит страницу", "ChatGPT can't see this page"));
</script>

{#snippet avatar()}<AtlasMark size={18} />{/snippet}
{#snippet chips()}
  {#if agentMode}<button type="button" class="chip" onclick={() => (agentMode = false)} title={t("Выключить режим агента", "Turn agent mode off")}><Icon name="cursor-click" />{t("Агент", "Agent")}<Icon name="x" size="10px" /></button>{/if}
  {#if useHist}<button type="button" class="chip" onclick={() => (useHist = false)} title={t("Не использовать историю", "Do not use history")}><Icon name="clock-counter-clockwise" />{t("История", "History")}<Icon name="x" size="10px" /></button>{/if}
{/snippet}

{#snippet newtab()}
  <div class="nt"><div class="ntc">
    <button class="model" onclick={(e) => base.popFrom(e, engines.map(([v, l, d]) => ({ label: `${l}: ${d}`, checked: engine === v, act: () => (engine = v) })))}>ChatGPT <i>{engines.find((x) => x[0] === engine)![1]}</i><Icon name="caret-down" size="11px" /></button>
    <div class="sign"><AtlasMark size={44} /></div>
    <div class="pillbox"><AiComposer {base} bind:value={home} bind:ctx={hctx} placeholder={agentMode ? t("Что сделать в браузере?", "Describe a task for the agent") : t("Спросите ChatGPT или введите адрес", "Ask ChatGPT or type a URL")} onsend={fromHome} up={false} inline {extras} rows={homeRows} right={chips} focus={!compact} plusLabel={t("Добавить", "Add")} /></div>
    {#if !home.trim()}<ul>{#each ideas as x (x.b)}<li><button onclick={x.act}><Icon name={x.icon} size="17px" /><b>{x.b}</b><span>{x.s}</span></button></li>{/each}</ul>{/if}
    {#if notice}<div class="note"><Icon name="info" size="18px" /><p>{t("Atlas перестанет работать 9 августа 2026 года. Сохраните закладки и чаты.", "Atlas stops working on 9 August 2026. Save your bookmarks and chats.")}</p><button onclick={() => base.openInner("retire", false)}>{t("Подробнее", "Learn more")}</button><button class="x" onclick={() => (notice = false)} aria-label={t("Скрыть уведомление", "Dismiss notice")}><Icon name="x" /></button></div>{/if}
  </div></div>
{/snippet}

{#snippet thread()}
  {#if openTh}
    <div class="full">
      <div class="vt" role="tablist">{#each [["home", "house-simple", t("Ответ", "Answer")], ["links", "globe", t("Ссылки", "Links")], ["news", "newspaper", t("Новости", "News")]] as [v, ic, l] (v)}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (views[openTh!.id] = v as "home")} aria-label={l} title={l}><Icon name={ic} size="18px" /></button>{/each}</div>
      <div class="sc"><div class="col">
        {#if view === "home"}<AiMessages msgs={openTh.msgs} oncite={base.cite} onlink={base.link} onfollow={(q) => send(openTh!, q, [])} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} onoffer={(m, y) => offer(openTh!, m, y)} {avatar} />
        {:else if view === "links"}<h3>{lastQ}</h3>{#each links as l (l.url + l.title)}<button class="res" onclick={() => sim.newTab(l.url)}><small><AiFavicon url={l.url} size={16} />{display(l.url, true)}</small><b>{l.title}</b><span>{l.lead}</span></button>{:else}<p class="nil">{t("Нет страниц с такими словами.", "No pages with these words.")} <button onclick={() => sim.newTab("wiki.ice/")}>{t("Открыть энциклопедию", "Open the encyclopedia")}</button></p>{/each}
        {:else}<h3>{lastQ}</h3>{#each news as n, i (i)}<button class="nw" onclick={() => sim.newTab(n.url)}><i>{n.y}</i><b>{n.t}</b><AiFavicon url={n.url} size={18} /></button>{:else}<p class="nil">{t("В новостях про это ничего нет.", "Nothing in the news about this.")} <button onclick={() => sim.newTab("news.ice/")}>{t("Открыть газету", "Open the Gazette")}</button></p>{/each}{/if}
      </div></div>
      <div class="dk pillbox"><AiComposer {base} bind:value={follow} bind:ctx={hctx} placeholder={t("Спросите что-нибудь", "Ask anything")} onsend={(q) => { const ids = hctx; hctx = []; views[openTh!.id] = "home"; send(openTh!, q, ids); }} inline {extras} right={chips} focus={!compact} plusLabel={t("Добавить", "Add")} /></div>
    </div>
  {:else}<div class="gone"><AtlasMark size={40} /><p>{t("Этот чат удалён.", "This chat was deleted.")}</p><button class="chip" onclick={() => sim.go("newtab")}>{t("Новый чат", "New chat")}</button></div>{/if}
{/snippet}

{#snippet panel()}
  <aside class="sd" aria-label="ChatGPT">
    <header><b>ChatGPT</b><button class="ib" disabled={!sth} onclick={() => (sideId = "")} aria-label={t("Новый чат", "New chat")} title={t("Новый чат", "New chat")}><Icon name="note-pencil" /></button><button class="ib" onclick={(e) => base.popFrom(e, sideMenu, true)} aria-label={t("Чаты", "Chats")} title={t("Чаты", "Chats")}><Icon name="list" /></button>{#if compact}<button class="ib" onclick={() => (side = false)} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button>{/if}</header>
    <div class="sc">
      {#if sth?.msgs.length}<AiMessages msgs={sth.msgs} oncite={base.cite} onlink={base.link} onfollow={fromSide} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} onoffer={(m, y) => offer(sth!, m, y)} />
      {:else}<div class="em"><AtlasMark size={34} /><p>{site ? (seen ? t("Что узнать об этой странице?", "What would you like to know about this page?") : t("ChatGPT не видит эту страницу", "ChatGPT can't see this page")) : t("Чем помочь?", "How can I help?")}</p>
        {#if seen}<button onclick={summarize}>{t("Кратко изложи страницу", "Summarize this page")}</button><button onclick={() => fromSide(t("Кто это сделал и когда?", "Who made this and when?"))}>{t("Кто это сделал и когда?", "Who made this and when?")}</button>{:else if site}<button onclick={toggleSee}>{t("Разрешить видеть страницу", "Allow ChatGPT to see it")}</button>{/if}
        <button onclick={() => { agentMode = true; fromSide(t("Найди статью про Netscape", "Find the encyclopedia article on Netscape")); }}>{t("Агент: найди статью про Netscape", "Agent: find the article on Netscape")}</button></div>{/if}
    </div>
    <div class="in pillbox">{#if site}<div class="see" class:off={!seen}><AiFavicon {url} size={14} /><span>{seen ? sim.tab?.title : t("Страница скрыта от ChatGPT", "Page hidden from ChatGPT")}</span></div>{/if}
      <AiComposer {base} bind:value={text} bind:ctx placeholder={agentMode ? t("Задача для агента", "Task for the agent") : t("Спросите ChatGPT", "Ask ChatGPT")} onsend={fromSide} {extras} left={chips} busy={working} onstop={() => base.agent.stop()} plusLabel={t("Добавить", "Add")} /></div>
  </aside>
{/snippet}

{#snippet content()}
  {@const v = base.view}{@const p = inner(url)}
  {#if v === "newtab"}{@render newtab()}
  {:else if v === "inner"}
    {#if p === "chat"}{@render thread()}
    {:else if p === "memories"}<AtlasMemories {base} bind:on={memOn} bind:list={mem} onask={(q) => { useHist = true; chat(q); }} />
    {:else if p === "retire"}<AtlasRetire {base} {b} mem={$state.snapshot(mem)} />
    {:else if p === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />
    {:else}<AiPages {base} page={p as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet stageView()}
  <div class="stage" bind:this={stage}>
    {@render content()}
    {#if working}
      {#if !base.agent.paused && !base.agent.away}<div class="glow" aria-hidden="true"></div><button class="shield" onclick={() => base.say(t("Агент работает. Нажмите «Взять управление», чтобы вмешаться", "The agent is working. Press Take control to step in"))} aria-label={t("Страница занята агентом", "The agent is using this page")}></button>{/if}
      <div class="ctl" role="status"><AtlasMark size={18} busy={!base.agent.paused} /><span>{base.agent.away ? t("Агент ждёт в своей вкладке", "The agent is waiting in its tab") : base.agent.paused ? t("Управление у вас", "You have control") : base.agent.cur.say || t("Начинаю...", "Getting started...")}</span><button onclick={() => (base.agent.away ? base.agent.comeBack() : (base.agent.paused = !base.agent.paused))}>{base.agent.away ? t("К агенту", "Go to its tab") : base.agent.paused ? t("Вернуть агенту", "Give back control") : t("Взять управление", "Take control")}</button><button class="st" onclick={() => base.agent.stop()}>{t("Стоп", "Stop")}</button></div>
    {/if}
    {#if base.finding}<AiFind {base} />{/if}
    {#if site && !working}
      <AiSelect box={stage} acts={[{ icon: "chat-circle", label: t("Спросить ChatGPT", "Ask ChatGPT"), act: (x) => { side = true; base.ask(sideThread(), t(`Что известно про «${x}»?`, `What about “${x}”?`), { docs: seen ? base.docs([sim.tab.id]) : [], ctx: seen ? base.titles([sim.tab.id]) : [] }); } }]} />
      <AtlasCursorChat {sim} box={stage} off={!cursorOn || !seen} />
    {/if}
    {#if sim.status && !compact && !working}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

{#snippet sidebar()}
  <aside class="lb">
    {#if vert && !compact}<div class="lt"><AiTabs {base} vertical groups onctx={tabMenu} /></div><h4>{t("Чаты", "Chats")}</h4>{/if}
    <button class="li" onclick={() => { if (url !== "newtab") sim.newTab(); else base.root?.querySelector<HTMLElement>(".nt textarea")?.focus(); if (compact) bar = false; }}><Icon name="note-pencil" size="17px" />{t("Новый чат", "New chat")}</button>
    <label class="li"><Icon name="magnifying-glass" size="17px" /><input bind:value={chatQ} placeholder={t("Поиск в чатах", "Search chats")} aria-label={t("Поиск в чатах", "Search chats")} /></label>
    <button class="li" onclick={() => { base.openInner("memories"); if (compact) bar = false; }}><Icon name="brain" size="17px" />{t("Память браузера", "Browser memories")}</button>
    <button class="li" onclick={() => { agentMode = true; if (url !== "newtab") sim.newTab(); if (compact) bar = false; }}><Icon name="cursor-click" size="17px" />{t("Агент", "Agent")}</button>
    <h4>{t("Недавние", "Recents")}</h4>
    <div class="rc">{#each recents as x (x.id)}<div class="ro" class:on={openTh === x}><button onclick={() => { sim.newTab(x.url); if (compact) bar = false; }}>{x.title}</button><button class="rx" onclick={() => base.drop(x)} aria-label={t(`Удалить «${x.title}»`, `Delete “${x.title}”`)}><Icon name="x" /></button></div>{:else}<button class="li hint" onclick={() => { chatQ = ""; chat(t("Кто сделал Netscape?", "Who made Netscape?")); if (compact) bar = false; }}>{chatQ ? t("Ничего. Показать все", "Nothing. Show all") : t("Например: кто сделал Netscape?", "For example: who made Netscape?")}</button>{/each}</div>
  </aside>
{/snippet}

{#snippet trail()}{#if site}<button type="button" class="ob" class:no={!seen} onclick={(e) => base.popFrom(e, seeMenu, true)} title={seeTrail} aria-label={seeTrail}><Icon name={seen ? "eye" : "eye-slash"} /></button>{/if}{/snippet}
{#snippet omnibox()}<AiOmni bind:this={omni} {shown} edit={site ? display(url, true) : openTh ? lastQ : ""} placeholder={compact ? t("Адрес или вопрос", "Ask or type a URL") : t("Спросите ChatGPT или введите адрес", "Ask ChatGPT or type a URL")} label={t("Адрес", "Address")} rows={rowsOf} onsubmit={(q) => typed(q)} {trail} center progress={sim.tab?.busy ? sim.tab.progress : null} />{/snippet}

<div class="al {base.extClass}" class:dark={sim.dark} class:compact class:busy={working && !base.agent.paused} bind:this={base.root}>
  {#if compact}
    <div class="ph">
      <nav class="tp"><button class="ib" onclick={() => (bar = true)} aria-label={t("Чаты", "Chats")}><Icon name="sidebar-simple" /></button><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>{@render omnibox()}<button class="ib" onclick={() => (over = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `Tabs: ${sim.tabs.length}`)}><span class="cnt">{sim.tabs.length}</span></button><button class="ib" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button></nav>
      {@render stageView()}
      {#if site && !working}<button class="fab" onclick={() => (side = true)}><AtlasMark size={20} busy={sth?.busy} />{t("Спросить ChatGPT", "Ask ChatGPT")}</button>{/if}
      {#if side}<div class="scrim" role="presentation" onclick={() => (side = false)}></div><div class="sheet">{@render panel()}</div>{/if}
      {#if bar}<div class="scrim" role="presentation" onclick={() => (bar = false)}></div><div class="drawer">{@render sidebar()}</div>{/if}
      {#if over}<AiSwitcher {base} onclose={() => (over = false)} />{/if}
      <AiCursor agent={base.agent} color="#0a84ff" quiet />
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="strip"><WkLights {sim} win={base.win} size={12} />{#if vert}<span class="vtt">{base.title(sim.tab)}</span>{:else}<AiTabs {base} groups plus="start" onctx={tabMenu} />{/if}<button class="upd" onclick={() => base.openInner("retire")}>{t("Экспорт данных", "Export data")}</button><button class="ava" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню Atlas", "Atlas menu")} title={t("Меню", "Menu")}><Icon name="user" /></button></div>
      <div class="tool"><div class="l"><button class="ib" class:on={barOn} aria-pressed={barOn} onclick={() => { if (vert) { vert = false; bar = false; } else bar = !bar; }} aria-label={t("Боковая панель", "Sidebar")} title={t("Боковая панель (⌘S)", "Sidebar (⌘S)")}><Icon name="sidebar-simple" /></button><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="caret-right" /></button><button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button></div>
        {#if url !== "newtab"}{@render omnibox()}{:else}<span class="sp"></span>{/if}
        <div class="r">{#if url !== "newtab" && !openTh}<button class="askb" class:on={side} aria-pressed={side} onclick={() => (side = !side)} title={t("Спросить ChatGPT (⌘.)", "Ask ChatGPT (⌘.)")}>{#if side}<Icon name="x" />{:else}<AtlasMark size={16} busy={sth?.busy} />{/if}{t("Спросить ChatGPT", "Ask ChatGPT")}</button>{/if}</div></div>
      <div class="body">{#if barOn}{@render sidebar()}{/if}{@render stageView()}{#if side && (working || !openTh)}{@render panel()}{/if}</div>
      <AiCursor agent={base.agent} color="#0a84ff" />
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Atlas" />
</div>

<style>
  .al { --ai-ink: #0d0d0d; --ai-muted: #747474; --ai-acc: #0a84ff; --ai-acc-ink: #fff; --ai-line: rgba(13, 13, 13, .1); --ai-hov: rgba(13, 13, 13, .055); --ai-chip: #ececec; --ai-card: #f6f7f8; --ai-pop: #fff; --ai-page: #fff; --ai-user-bg: #e0f0ff; --ai-user-ink: #00284d; --ai-bub-r: 18px; --strip: #cddbec; --strip2: #dfe8f3; --dlg-accent: #0d0d0d; --am-hi: #0a84ff;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Onest", system-ui, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; }
  .dark { --ai-ink: #f3f3f3; --ai-muted: #a0a0a0; --ai-line: rgba(255, 255, 255, .11); --ai-hov: rgba(255, 255, 255, .07); --ai-chip: #383838; --ai-card: #2a2a2a; --ai-pop: #303030; --ai-page: #212121; --ai-user-bg: #12395c; --ai-user-ink: #e6f3ff; --strip: #17202a; --strip2: #1c2731; --dlg-bg: #303030; --dlg-ink: #f3f3f3; --dlg-accent: #0a84ff; --am-bg: rgba(48, 48, 48, .96); --am-ink: #f3f3f3; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 13px; background: var(--ai-page); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .32), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s, box-shadow .3s; } .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .busy .win { box-shadow: 0 0 0 2px #0a84ff, 0 0 60px rgba(10, 132, 255, .55); }
  .strip { flex: none; height: 40px; display: flex; align-items: flex-end; gap: 8px; padding: 0 10px 0 13px; background: linear-gradient(90deg, var(--strip), var(--strip2)); --tb-h: 33px; --tb-gap: 2px; --tb-w: 190px; --tb-r: 10px 10px 0 0; --tb-on: var(--ai-page); --tb-hov: rgba(255, 255, 255, .28); } .dark .strip { --tb-hov: rgba(255, 255, 255, .07); } .strip :global(.lights), .upd, .ava, .vtt { align-self: center; } .strip :global(.tb) { align-items: flex-end; } .strip :global(.tb-new) { margin: 0 6px 3px 4px; border-radius: 8px; opacity: 1; } .strip :global(.tb-g) { height: 33px; border-radius: 10px 10px 0 0; }
  .vtt { flex: 1; text-align: center; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .upd { height: 25px; padding: 0 13px; border: 0; border-radius: 999px; background: #0a6fdc; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; } .upd:hover { background: #0a84ff; } .ava { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 50%; background: #6f7fa5; color: #fff; cursor: pointer; flex: none; }
  .tool { flex: none; height: 42px; display: grid; grid-template-columns: 1fr minmax(0, 620px) 1fr; align-items: center; gap: 10px; padding: 0 9px; --om-h: 31px; --om-r: 9px; --om-bg: transparent; --om-bg-f: var(--ai-pop); } .tool :global(.aio:hover:not(.focused) .aio-f) { background: var(--ai-card); } .l, .r { display: flex; align-items: center; gap: 2px; } .r { justify-content: flex-end; }
  .ib { width: 31px; height: 31px; display: grid; place-items: center; flex: none; border: 0; border-radius: 9px; background: none; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled), .ib.on { background: var(--ai-hov); } .ib:disabled { opacity: .28; cursor: default; }
  .ob { width: 26px; height: 24px; display: grid; place-items: center; flex: none; border: 0; border-radius: 7px; background: none; color: var(--ai-muted); cursor: pointer; } .ob:hover { background: var(--ai-hov); color: var(--ai-ink); } .ob.no { color: #d1283a; }
  .askb { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 13px; border: 0; border-radius: 999px; background: var(--ai-card); font-weight: 550; cursor: pointer; white-space: nowrap; } .askb:hover { background: var(--ai-chip); } .askb.on { background: var(--ai-user-bg); color: var(--ai-user-ink); }
  .body { flex: 1; min-height: 0; display: flex; } .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; } .blank { height: 100%; background: var(--ai-page); }
  .glow { position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 70px rgba(10, 132, 255, .5); animation: gl 2.2s ease-in-out infinite; } @keyframes gl { 50% { opacity: .5; } } .shield { position: absolute; inset: 0; z-index: 29; border: 0; background: none; cursor: not-allowed; }
  .ctl { position: absolute; z-index: 34; left: 50%; bottom: 20px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: calc(100% - 20px); padding: 7px 7px 7px 16px; border-radius: 999px; background: var(--ai-pop); box-shadow: 0 0 0 1px var(--ai-line), 0 18px 44px -12px rgba(10, 60, 120, .5); } .ctl > :global(svg) { color: #0a84ff; } .ctl span { min-width: 60px; max-width: 330px; margin-right: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 550; } .ctl button { min-height: 34px; padding: 0 15px; border: 0; border-radius: 999px; background: var(--ai-ink); color: var(--ai-page); font-weight: 600; cursor: pointer; white-space: nowrap; } .ctl .st { background: var(--ai-chip); color: var(--ai-ink); }
  .status { position: absolute; left: 8px; bottom: 8px; max-width: 60%; padding: 4px 11px; border-radius: 999px; background: var(--ai-pop); color: var(--ai-muted); font-size: 11.5px; box-shadow: 0 0 0 1px var(--ai-line); pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .nt { height: 100%; overflow: auto; background: var(--ai-page); } .ntc { position: relative; min-height: 100%; display: flex; flex-direction: column; align-items: center; padding: max(84px, 21vh) 20px 30px; box-sizing: border-box; } .model { position: absolute; left: 12px; top: 8px; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border: 0; border-radius: 11px; background: none; font-size: 16.5px; font-weight: 550; cursor: pointer; } .model:hover { background: var(--ai-hov); } .model i { font-style: normal; color: var(--ai-muted); font-weight: 400; } .sign { margin-bottom: 30px; } .sign :global(svg) { color: color-mix(in srgb, var(--ai-ink) 28%, var(--ai-page)); }
  .ntc .pillbox { width: min(660px, 100%); } .pillbox { --cp-r: 27px; --cp-pad: 9px 10px; --cp-tp: 5px 6px; --cp-s: 34px; --cp-sh: 0 0 0 1px var(--ai-line), 0 6px 22px -10px rgba(0, 0, 0, .18); --cp-sh-f: 0 0 0 1px var(--ai-line), 0 10px 30px -10px rgba(0, 0, 0, .25); --cp-bg: var(--ai-pop); font-size: 15.5px; } .pillbox :global(.cp-send.ready) { background: var(--ai-ink); color: var(--ai-page); }
  .chip { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; border: 0; border-radius: 999px; background: var(--ai-user-bg); color: #0a6fdc; font-size: 13px; font-weight: 550; cursor: pointer; white-space: nowrap; } .dark .chip { color: #8cc6ff; } .pillbox .chip { order: 1; }
  .ntc ul { list-style: none; width: min(640px, 100%); margin: 14px 0 0; padding: 0; } .ntc li button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 41px; padding: 0 14px; border: 0; border-radius: 12px; background: none; text-align: left; font-size: 14px; cursor: pointer; white-space: nowrap; } .ntc li button:hover { background: var(--ai-hov); } .ntc li :global(svg) { color: #0a84ff; } .ntc li b { font-weight: 500; } .ntc li:first-child b { color: #0a6fdc; } .dark .ntc li:first-child b { color: #64b1ff; } .ntc li span { color: var(--ai-muted); overflow: hidden; text-overflow: ellipsis; }
  .note { margin-top: auto; display: flex; align-items: center; gap: 12px; max-width: 640px; padding: 9px 8px 9px 16px; border-radius: 18px; background: var(--ai-card); } .note p { flex: 1; margin: 0; } .note button { min-height: 32px; padding: 0 13px; border: 0; border-radius: 999px; background: var(--ai-ink); color: var(--ai-page); font-weight: 550; cursor: pointer; white-space: nowrap; } .note .x { width: 32px; padding: 0; background: none; color: var(--ai-muted); }

  .full { height: 100%; display: flex; flex-direction: column; background: var(--ai-page); font-size: 15.5px; user-select: text; -webkit-user-select: text; } .vt { flex: none; display: flex; justify-content: center; gap: 12px; border-bottom: 1px solid var(--ai-line); } .vt button { width: 58px; height: 40px; display: grid; place-items: center; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--ai-muted); cursor: pointer; } .vt .on { color: var(--ai-ink); border-color: var(--ai-ink); } .vt button:hover { color: var(--ai-ink); }
  .sc { flex: 1; min-height: 0; overflow: auto; } .col { max-width: 720px; margin: 0 auto; padding: 24px 22px 34px; } .dk { width: min(720px, 100% - 30px); margin: 0 auto 18px; } .col h3 { margin: 0 0 12px; font-size: 20px; font-weight: 600; }
  .res { width: 100%; display: grid; gap: 4px; padding: 13px 14px; margin: 0 -14px; border: 0; border-radius: 16px; background: none; text-align: left; cursor: pointer; } .res:hover, .nw:hover { background: var(--ai-hov); } .res small { display: flex; align-items: center; gap: 8px; color: var(--ai-muted); } .res b { color: #0a6fdc; font-size: 17px; font-weight: 500; } .dark .res b { color: #7cbcff; } .res span { color: var(--ai-ink); opacity: .78; line-height: 1.45; font-size: 14px; }
  .nw { width: 100%; display: flex; align-items: center; gap: 16px; min-height: 52px; padding: 0 14px; margin: 0 -14px; border: 0; border-radius: 14px; background: none; text-align: left; cursor: pointer; } .nw i { font-style: normal; font-variant-numeric: tabular-nums; color: var(--ai-muted); } .nw b { flex: 1; font-weight: 550; } .nil { color: var(--ai-muted); } .nil button { border: 0; background: none; color: #0a84ff; padding: 0; cursor: pointer; }
  .gone { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--ai-muted); }

  .sd { flex: none; width: min(364px, 44%); display: flex; flex-direction: column; border-left: 1px solid var(--ai-line); background: var(--ai-page); animation: in .2s ease-out; } @keyframes in { from { margin-right: -50px; opacity: 0; } } .sd header { flex: none; display: flex; align-items: center; gap: 2px; height: 42px; padding: 0 8px 0 16px; } .sd header b { flex: 1; font-size: 14px; font-weight: 600; } .sd .sc { padding: 8px 16px 16px; font-size: 13.8px; user-select: text; -webkit-user-select: text; }
  .em { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; } .em p { margin: 8px 0 10px; font-size: 17px; font-weight: 600; max-width: 240px; line-height: 1.3; } .em button { min-height: 38px; padding: 7px 16px; border: 1px solid var(--ai-line); border-radius: 999px; background: none; cursor: pointer; } .em button:hover { background: var(--ai-hov); }
  .in { flex: none; padding: 4px 12px 12px; --cp-r: 22px; font-size: 14.5px; } .see { display: flex; align-items: center; gap: 8px; padding: 0 12px 7px; color: var(--ai-muted); font-size: 12px; } .see span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .see.off { color: #d1283a; }
  .lb { flex: none; width: 246px; display: flex; flex-direction: column; padding: 8px; overflow: auto; background: var(--ai-card); border-right: 1px solid var(--ai-line); --tb-r: 10px; --tb-on: var(--ai-pop); --tb-shadow: 0 0 0 1px var(--ai-line); --tb-hov: var(--ai-hov); } .li { display: flex; align-items: center; gap: 11px; min-height: 36px; padding: 0 11px; border: 0; border-radius: 10px; background: none; text-align: left; cursor: pointer; font-size: 13.5px; } .li:hover { background: var(--ai-hov); } .li input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; } .lb h4 { margin: 14px 0 4px 11px; font-size: 12.5px; font-weight: 600; color: var(--ai-muted); } .lt { margin-bottom: 4px; } .hint { color: var(--ai-muted); }
  .ro { display: flex; align-items: center; border-radius: 10px; } .ro:hover, .ro.on { background: var(--ai-hov); } .ro button { min-height: 35px; border: 0; background: none; cursor: pointer; } .ro button:first-child { flex: 1; min-width: 0; padding: 0 11px; text-align: left; font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rx { width: 32px; color: var(--ai-muted); }
  .toast { position: absolute; left: 50%; top: 96px; transform: translateX(-50%); z-index: 90; padding: 10px 18px; border-radius: 999px; background: var(--ai-ink); color: var(--ai-page); font-weight: 550; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); max-width: 92%; text-align: center; }

  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--ai-page); } .tp { flex: none; display: flex; align-items: center; gap: 1px; padding: 6px; background: linear-gradient(90deg, var(--strip), var(--strip2)); --om-h: 42px; --om-r: 13px; --om-bg: var(--ai-page); --om-bg-f: var(--ai-page); font-size: 16px; } .compact .ib { width: 41px; height: 42px; font-size: 20px; } .tp :global(.aio-d) { left: -76px; right: -82px; } .compact .ob { width: 38px; height: 38px; } .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 7px; font-size: 12px; font-weight: 700; }
  .fab { position: absolute; z-index: 20; left: 50%; bottom: calc(16px + env(safe-area-inset-bottom)); transform: translateX(-50%); display: inline-flex; align-items: center; gap: 10px; height: 50px; padding: 0 24px; border: 0; border-radius: 999px; background: var(--ai-ink); color: var(--ai-page); font-size: 16px; font-weight: 600; box-shadow: 0 14px 34px -10px rgba(0, 0, 0, .55); white-space: nowrap; }
  .scrim { position: absolute; inset: 0; z-index: 54; background: rgba(0, 0, 0, .38); } .sheet { position: absolute; z-index: 55; left: 0; right: 0; bottom: 0; height: 78%; display: flex; border-radius: 26px 26px 0 0; overflow: hidden; background: var(--ai-page); animation: up .22s ease-out; } @keyframes up { from { transform: translateY(40%); } } .sheet .sd { width: 100%; border: 0; animation: none; } .sheet .sd header { height: 54px; } .sheet .in { padding-bottom: calc(12px + env(safe-area-inset-bottom)); } .compact .em button { min-height: 44px; } .compact .sd .sc { font-size: 15.5px; }
  .drawer { position: absolute; z-index: 55; left: 0; top: 0; bottom: 0; width: min(310px, 84%); display: flex; animation: dr .2s ease-out; } @keyframes dr { from { transform: translateX(-60%); } } .drawer .lb { width: 100%; padding-top: 16px; } .compact .li, .compact .ro button { min-height: 44px; font-size: 15.5px; } .compact .rx { width: 44px; } .compact .ntc { padding-top: 15vh; } .compact .ntc li button { min-height: 48px; } .compact .ctl { left: 10px; right: 10px; bottom: 14px; transform: none; max-width: none; } .compact .ctl span { flex: 1; margin: 0; } .compact .ctl button { min-height: 42px; padding: 0 13px; } .compact .note { flex-wrap: wrap; } .compact .note p { flex-basis: 70%; } .compact .toast { top: 70px; } .compact .vt button { width: 80px; height: 46px; } .compact .chip { height: 38px; }
  @media (prefers-reduced-motion: reduce) { .glow, .sd, .sheet, .drawer { animation: none; } .win { transition: none; } }
</style>
