<!--
  Opera Neon, macOS, 2026. Two rows of tabs: Tasks on top, and under them the pages of the current
  Task, the active one being its own address field. One prompt with modes (Search, Chat, Do, Make,
  Research), Neon Chat on the right, Neon Cards, and an agent that keeps to its Task.
-->
<script lang="ts">
  import "./shared/ai.css";
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import { byId, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, urlOf, isSite, hostOf, inner, isGoal, type Thread } from "./shared/base.svelte";
  import { msg, ago } from "./shared/util";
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
  import NeonMark from "./neon/NeonMark.svelte";
  import NeonScene from "./neon/NeonScene.svelte";
  import NeonCards from "./neon/NeonCards.svelte";
  import NeonMade from "./neon/NeonMade.svelte";
  import NeonCli from "./neon/NeonCli.svelte";
  import { store, type Card } from "./neon/cards";
  import { kindOf, subjects, type Made, type MakeKind } from "./neon/make";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";

  // ---------- tasks: each has its own pages and its own chat ----------
  interface Task { id: string; name: string; thread: string }
  let tasks = $state<Task[]>([{ id: "t1", name: "", thread: "" }]);
  let taskOf = $state<Record<number, string>>({});
  let last = $state<Record<string, number>>({});
  let curId = $state("t1");
  let alarm = $state<Record<string, boolean>>({});
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim, { mine: (id) => taskOf[id] === curId });
  $effect(() => { for (const x of sim.tabs) if (!taskOf[x.id]) taskOf[x.id] = untrack(() => curId); });
  $effect(() => {
    const id = sim.tab?.id, task = id ? taskOf[id] : "";
    if (id && task) untrack(() => { curId = task; last[task] = id; if (alarm[task]) alarm[task] = false; });
  });
  const cur = $derived(tasks.find((x) => x.id === curId) ?? tasks[0]);
  const inTask = (id: string) => sim.tabs.filter((x) => taskOf[x.id] === id);
  const pages = $derived(inTask(cur.id));
  const taskName = (x: Task) => x.name || base.title(sim.tabs.find((y) => y.id === last[x.id]) ?? inTask(x.id)[0]);
  const sel = (x: Tab) => sim.switchTab(sim.tabs.indexOf(x));
  function newTask(name = "", url = "newtab") {
    const id = "t" + Date.now().toString(36) + tasks.length;
    tasks = [...tasks, { id, name, thread: "" }];
    sim.newTab(url);
    taskOf[sim.tab.id] = id;
    curId = id;
  }
  function goTask(id: string) { const x = inTask(id).find((y) => y.id === last[id]) ?? inTask(id)[0]; if (x) sel(x); }
  function closeTask(id: string) {
    if (base.agent.busy && taskOf[base.agent.own] === id) base.agent.stop();
    const others = tasks.filter((x) => x.id !== id);
    if (!others.length) newTask();
    else if (id === curId) goTask(others[Math.max(0, tasks.findIndex((x) => x.id === id) - 1)].id);
    for (const x of inTask(id)) sim.closeTab(sim.tabs.findIndex((y) => y.id === x.id));
    tasks = tasks.filter((x) => x.id !== id);
  }
  function closePage(i = sim.ti) {
    const x = sim.tabs[i], id = taskOf[x.id], mates = inTask(id).filter((y) => y.id !== x.id);
    if (!mates.length) { if (tasks.length > 1) closeTask(id); else sim.closeTab(i); return; }
    if (i === sim.ti) sel(mates[mates.length - 1]);
    sim.closeTab(sim.tabs.findIndex((y) => y.id === x.id));
  }
  const doing = $derived(base.agent.busy ? taskOf[base.agent.own] : "");

  // ---------- what Neon keeps ----------
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let own = $state<Card[]>(g("cards", []));
  let have = $state<string[]>(g("have", ["key", "vs", "book", "time"]));
  let made = $state<Made[]>(g("made", []));
  let adblock = $state(g("adblock", false));
  let vpn = $state<"" | "eu" | "am" | "as">(g("vpn", ""));
  $effect(() => { sim.setState("cards", $state.snapshot(own)); sim.setState("have", $state.snapshot(have)); sim.setState("made", $state.snapshot(made)); sim.setState("adblock", adblock); sim.setState("vpn", vpn); });
  const shop = $derived(store(t));
  const cards = $derived<Card[]>([...own, ...shop.filter((c) => have.includes(c.id))]);
  let draft = $state<Card | null>(null);
  let cli = $state<string[]>([]);

  base.names = {
    newtab: ["Стартовая страница", "Start Page", "house-simple"], chat: ["Neon Chat", "Neon Chat", "chat-circle"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "heart"], downloads: ["Загрузки", "Downloads", "download-simple"],
    extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"], cards: ["Карты Neon", "Neon Cards", "cards"], made: ["Neon Make", "Neon Make", "magic-wand"], makes: ["Сделано в Neon", "Made with Neon", "magic-wand"], cli: ["Внешние агенты", "Outside agents", "terminal-window"],
  };
  base.named = (u) => (u.startsWith("about:made/") ? made.find((m) => m.id === u.slice(11))?.title ?? null : null);

  // ---------- the prompt ----------
  type Mode = "neon" | "search" | "chat" | "do" | "make" | "odra";
  const modes = $derived<Record<Mode, [string, string, string]>>({
    neon: ["Neon", "star-four", t("Сам выберет подходящий режим", "Picks the right mode itself")], search: [t("Поиск", "Search"), "magnifying-glass", t("Список страниц от Ледоруба", "A list of pages from Icepick")],
    chat: ["Chat", "chat-circle", t("Ответ с источниками", "An answer with sources")], do: ["Do", "cursor-click", t("Агент работает на страницах задачи", "The agent works on the pages of this task")],
    make: ["Make", "magic-wand", t("Сделает викторину, хронологию или таблицу", "Builds a quiz, a timeline or a table")], odra: ["ODRA", "atom", t("Исследование: больше страниц, длиннее ответ", "Research: more pages, a longer answer")],
  });
  let mode = $state<Mode>("neon"), pmode = $state<Mode>("chat");
  let home = $state(""), text = $state(""), follow = $state("");
  let hctx = $state<number[]>([]), ctx = $state<number[]>([]);
  let side = $state(false);
  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const openTh = $derived(base.openThread);
  const pth = $derived(base.thread(cur.thread));
  const working = $derived(base.agent.busy);
  const guess = (q: string): Mode => /(quiz|timeline|fact sheet|викторин|хронолог|таблиц)/i.test(q) || /^\s*(make|сделай)\b/i.test(q) ? "make" : isGoal(q) ? "do" : /\?$/.test(q.trim()) || q.trim().split(/\s+/).length > 2 ? "chat" : "search";
  const modeMenu = (now: Mode, set: (m: Mode) => void, skip: Mode[] = []): AItem[] => (Object.keys(modes) as Mode[]).filter((m) => !skip.includes(m)).map((m) => ({ label: `${modes[m][0]}: ${modes[m][2]}`, icon: modes[m][1], checked: now === m, act: () => set(m) }));

  function panelThread(): Thread { const h = base.thread(cur.thread); if (h) return h; const n = base.start(""); cur.thread = n.id; return n; }
  async function act(goal: string) {
    const task = curId;
    side = !compact;
    const r = await base.act(panelThread(), goal);
    if (r?.state === "fail" && curId !== task) alarm[task] = true;
    if (compact && curId === task) side = true;
  }
  const wait = (ms: number) => new Promise((r) => sim.later(() => r(0), ms));
  async function make(q: string, th: Thread) {
    const bs = subjects(q, pages.map(urlOf), sim.lang), kind: MakeKind = kindOf(q);
    const names = bs.map((x) => nameOf(x, sim.lang));
    if (!th.title) th.title = q;
    th.msgs.push(msg({ who: "me", text: q, skill: "make" }), msg({ who: "ai", wait: t(`Собираю данные: ${names.join(", ")}`, `Collecting facts: ${names.join(", ")}`) }));
    const id = th.msgs[th.msgs.length - 1].id;
    th.busy = true;
    await wait(700);
    const m = th.msgs.find((x) => x.id === id);
    th.busy = false;
    if (!m) return;
    const label = { quiz: t("Викторина", "Quiz"), timeline: t("Хронология", "Timeline"), sheet: t("Таблица", "Fact sheet") }[kind];
    const it: Made = { id: Date.now().toString(36), kind, title: `${label}: ${names.slice(0, 4).join(", ")}${names.length > 4 ? t(" и другие", " and more") : ""}`, ids: bs.map((x) => x.id), at: Date.now() };
    made = [...made, it].slice(-24);
    m.wait = undefined;
    m.text = t(`Готово: ${it.title}. Взято статей: ${bs.length}.`, `Done: ${it.title}. Articles used: ${bs.length}.`);
    m.a = { blocks: [{ k: "links", items: [{ t: t("Открыть", "Open it"), href: "about:made/" + it.id }, ...bs.map((x) => ({ t: nameOf(x, sim.lang), href: "wiki.ice/" + x.id }))] }], cites: [], how: t("Шаблон Neon Make и факты из wiki.ice, без нейросети.", "A Neon Make template and facts from wiki.ice, no model involved.") };
    base.keep();
    const u = "about:made/" + it.id;
    if (inner(sim.url) === "chat" || sim.url === "newtab") sim.go(u); else sim.newTab(u);
  }
  function fullChat(q: string, o: { deep?: boolean; ids?: number[] } = {}) {
    const n = base.start(q), ids = o.ids ?? [];
    if (url === "newtab" || inner(url) === "chat") sim.go(n.url); else sim.newTab(n.url);
    base.ask(n, q, { deep: o.deep, docs: base.docs(ids), ctx: base.titles(ids), skill: o.deep ? "research" : undefined });
  }
  function submit(q: string, as: Mode = mode, ids: number[] = []) {
    const n = normalize(q), addr = !!n && !n.startsWith("search.ice/?q=");
    const m = as === "neon" ? guess(q) : as;
    if (addr && (as === "neon" || as === "search") && !ids.length) sim.go(n!);
    else if (m === "search" && !ids.length) sim.go("search.ice/?q=" + encodeURIComponent(q));
    else if (m === "do") act(q);
    else if (m === "make") { side = !compact && url !== "newtab"; make(q, panelThread()); }
    else fullChat(q, { deep: m === "odra", ids });
  }
  function fromPanel(q: string) {
    const m = pmode === "neon" ? guess(q) : pmode === "chat" && isGoal(q) ? "do" : pmode;
    const ids = [...(site ? [sim.tab.id] : []), ...ctx.filter((x) => x !== sim.tab.id)];
    ctx = [];
    if (m === "do") { if (compact) side = false; act(q); } else if (m === "make") { if (compact) side = false; make(q, panelThread()); }
    else if (m === "search") { if (compact) side = false; sim.newTab("search.ice/?q=" + encodeURIComponent(q)); }
    else base.ask(panelThread(), q, { docs: m === "odra" ? [] : base.docs(ids), ctx: m === "odra" ? [] : base.titles(ids), deep: m === "odra" });
  }
  function useCard(c: Card, rest = "") {
    const q = [c.text, rest].filter(Boolean).join(" ");
    if (c.cat === "agent") { if (compact) side = false; act(q); return; }
    if (c.cat === "make") { make(q, panelThread()); return; }
    const sites = pages.filter((x) => isSite(urlOf(x)));
    const ids = c.all || c.cat === "compare" ? sites.map((x) => x.id) : site ? [sim.tab.id] : sites.slice(-1).map((x) => x.id);
    side = true;
    const docs = base.docs(ids);
    base.ask(panelThread(), docs.length || c.own ? (c.ops ? c.name : q) : t("Что есть в энциклопедии браузеров?", "What is in the browser encyclopedia?"), { docs, ops: docs.length ? c.ops ?? (c.cat === "compare" ? ["compare"] : undefined) : undefined, skill: c.name, show: c.own || rest ? q : "", ctx: base.titles(ids) });
  }
  const summarize = () => useCard(shop[0]);
  function explore() {
    const w = byId[url.replace(/^wiki\.ice\//, "")];
    base.ask(panelThread(), w ? t(`Кто родители и потомки ${nameOf(w, "ru")}?`, `Who came before and after ${nameOf(w, "en")}?`) : sim.tab.title.split(":")[0], {});
  }
  const homeRows = $derived(home.trim() && !home.startsWith("/") && !/@\S*$/.test(home) ? base.rows(home, { ask: (q) => { const m = mode === "neon" ? guess(q) : mode; submit(q, m === "search" ? "chat" : m, hctx); }, askLabel: modes[mode === "neon" ? (guess(home) === "search" ? "chat" : guess(home)) : mode === "search" ? "chat" : mode][0], askIcon: "star-four", askFirst: mode !== "search" && !(mode === "neon" && guess(home) === "search"), go: (u) => sim.go(u), sw: (i) => sim.switchTab(i) }).slice(0, 6) : []);
  const rowsOf = (q: string) => base.rows(q, { ask: (x) => submit(x, "chat"), askLabel: "Neon Chat", askIcon: "star-four", askFirst: guess(q) !== "search", go: (u) => sim.go(u) });

  // ---------- privacy switches ----------
  const ads = $derived((sim.page?.html.match(/<marquee|class="blink|class="counter|UNDER CONSTRUCTION/g) ?? []).length);
  const LOC = $derived<["eu" | "am" | "as", string, string][]>([["eu", t("Европа", "Europe"), "203.0.113.24"], ["am", t("Америка", "Americas"), "198.51.100.7"], ["as", t("Азия", "Asia"), "192.0.2.61"]]);
  const shieldMenu = $derived<AItem[]>([
    { label: t("Блокировщик рекламы", "Ad blocker"), icon: "shield-check", checked: adblock, act: () => { adblock = !adblock; base.say(adblock ? t("Лишнее на страницах скрыто", "Clutter on pages is hidden") : t("Страницы показываются целиком", "Pages are shown in full")); } },
    { label: adblock ? t(`Скрыто на странице: ${site ? ads : 0}`, `Hidden on this page: ${site ? ads : 0}`) : t(`Можно скрыть: ${site ? ads : 0}`, `Could be hidden: ${site ? ads : 0}`), disabled: true },
    { sep: true }, { label: "VPN", icon: "globe-hemisphere-west", checked: !!vpn, act: () => { vpn = vpn ? "" : "eu"; base.say(vpn ? t("VPN включён", "VPN is on") : t("VPN выключен", "VPN is off")); } },
    ...LOC.map(([id, l, ip]) => ({ label: `${l} · ${ip}`, checked: vpn === id, act: () => { vpn = id; } })),
  ]);

  // ---------- menus ----------
  const pageMenu = (i: number, e: MouseEvent) => {
    const x = sim.tabs[i], u = urlOf(x);
    base.popAt(e, [
      { label: t("Дублировать страницу", "Duplicate Page"), icon: "copy", act: () => sim.duplicateTab(i) },
      { label: t("Перенести в задачу", "Move to Task"), icon: "stack", sub: [...tasks.filter((y) => y.id !== taskOf[x.id]).map((y) => ({ label: taskName(y).slice(0, 30), icon: "stack", act: () => move(x, y.id) })), { label: t("Новая задача", "New Task"), icon: "plus", act: () => { const id = "t" + Date.now().toString(36); tasks = [...tasks, { id, name: "", thread: "" }]; move(x, id); } }] },
      { label: t("Скопировать ссылку", "Copy Link"), icon: "link", disabled: !isSite(u), act: () => base.copyUrl(u) },
      { sep: true }, { label: t("Закрыть страницу", "Close Page"), icon: "x", act: () => closePage(sim.tabs.findIndex((y) => y.id === x.id)) },
    ]);
  };
  function move(x: Tab, id: string) { const from = taskOf[x.id]; if (inTask(from).length === 1) tasks = tasks.filter((y) => y.id !== from); taskOf[x.id] = id; last[id] = x.id; if (sim.tab === x) curId = id; }
  const taskMenu = (x: Task, e: MouseEvent) => base.popAt(e, [
    { label: t("Назвать задачу...", "Name this Task..."), icon: "pencil-simple", act: () => sim.prompt(t("Название задачи", "Task name"), x.name || taskName(x), (v) => (x.name = v.trim()), { title: t("Задача", "Task") }) },
    { label: t("Сводка по задаче", "Digest this Task"), icon: "stack", act: () => { goTask(x.id); useCard(shop.find((c) => c.id === "dig")!); } },
    { label: t("Новая задача", "New Task"), icon: "plus", act: () => newTask() }, { sep: true }, { label: t("Закрыть задачу", "Close Task"), icon: "x", act: () => closeTask(x.id) },
  ]);
  const mainMenu = $derived<AItem[]>([
    { label: t("Новая задача", "New Task"), icon: "stack", act: () => newTask() }, { label: t("Новая страница", "New Page"), icon: "plus", act: () => sim.newTab() }, { label: t("Вернуть закрытую", "Reopen Closed Page"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() }, { sep: true },
    { label: t("Карты Neon", "Neon Cards"), icon: "cards", act: () => base.openInner("cards") }, { label: t("Сделано в Neon", "Made with Neon"), icon: "magic-wand", act: () => base.openInner("makes") }, { label: t("Внешние агенты", "Outside Agents"), icon: "terminal-window", act: () => base.openInner("cli") }, { sep: true },
    { label: t("Закладки", "Bookmarks"), icon: "heart", act: () => base.openInner("bookmarks") }, { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") }, { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") }, { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => base.openInner("extensions") }, { sep: true },
    { label: t("Страница", "Page"), icon: "file-text", sub: [{ label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site, act: () => base.find() }, { label: t("Сохранить", "Save Page"), icon: "floppy-disk", disabled: !site, act: () => base.save() }, { label: t("Печать...", "Print..."), icon: "printer", disabled: !site, act: () => printPage(sim) }, { label: t("Крупнее", "Zoom In"), icon: "magnifying-glass-plus", act: () => sim.zoomIn() }, { label: t("Мельче", "Zoom Out"), icon: "magnifying-glass-minus", act: () => sim.zoomOut() }] },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => base.openInner("settings") }, { label: t("Neon на айсберге", "Neon on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const allPages = $derived<AItem[]>(tasks.flatMap((x, k) => [...(k ? [{ sep: true }] : []), { label: taskName(x).slice(0, 36), disabled: true }, ...inTask(x.id).map((y) => ({ label: base.title(y).slice(0, 38), icon: "browser", checked: y === sim.tab, act: () => sel(y) }))]));
  const panelMenu = $derived<AItem[]>([{ label: t("Новый разговор", "New Chat"), icon: "plus", act: () => (cur.thread = "") }, { label: t("Открыть страницей", "Open as a Page"), icon: "arrow-square-out", disabled: !pth?.msgs.length || working, act: () => { if (compact) side = false; sim.newTab(pth!.url); } }, ...[...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 7).map((x) => ({ label: x.title.slice(0, 34), icon: "chat-circle", checked: x.id === cur.thread, act: () => (cur.thread = x.id) }))]);

  const settings = $derived<SetSection[]>([
    { id: "ai", icon: "star-four", title: t("Агенты", "Agents"), items: [
      { k: "pick", label: t("Режим на стартовой странице", "Start page mode"), text: modes[mode][2], value: mode, opts: (Object.keys(modes) as Mode[]).map((m) => [m, modes[m][0]]), set: (v) => (mode = v as Mode) },
      { k: "list", label: t("Куда Neon Do не ходит", "Where Neon Do may not go"), rows: ["wiki.ice", "news.ice", "penguin.ice"].map((h) => ({ t: h, s: base.blocked.includes(h) ? t("Закрыт для агентов", "Closed to agents") : t("Открыт", "Open"), btn: base.blocked.includes(h) ? t("Открыть", "Allow") : t("Закрыть", "Block"), act: () => (base.blocked = base.blocked.includes(h) ? base.blocked.filter((y) => y !== h) : [...base.blocked, h]) })), none: "" },
      { k: "list", label: t("Что делал Neon Do", "What Neon Do has done"), rows: [...base.log].reverse().slice(0, 6).map((x) => ({ t: x.goal, s: `${x.steps.length} ${t("шаг.", "steps")}, ${ago(Date.now() - x.at, sim.lang)} ${t("назад", "ago")}` })), none: t("Пока ничего.", "Nothing yet.") },
      { k: "btn", label: t("Внешние агенты", "Outside agents"), text: t("Управление браузером из командной строки.", "Drive the browser from a command line."), btn: t("Открыть", "Open"), act: () => base.openInner("cli") },
    ] },
    { id: "safe", icon: "shield-check", title: t("Защита", "Privacy"), items: [
      { k: "toggle", label: t("Блокировщик рекламы", "Ad blocker"), text: t("Прячет бегущие строки, мигание и счётчики.", "Hides marquees, blinking text and counters."), on: adblock, set: (v) => (adblock = v) },
      { k: "pick", label: "VPN", text: vpn ? `IP ${LOC.find((x) => x[0] === vpn)![2]}` : t("Выключен", "Off"), value: vpn || "off", opts: [["off", t("Выкл.", "Off")], ...LOC.map(([id, l]) => [id, l] as [string, string])], set: (v) => (vpn = v === "off" ? "" : (v as "eu")) },
    ] },
    { id: "cards", icon: "cards", title: t("Карты", "Cards"), items: [
      { k: "list", label: t("Мои карты", "My cards"), rows: cards.map((c) => ({ t: c.name, s: c.text, btn: t("Убрать", "Remove"), act: () => { own = own.filter((x) => x.id !== c.id); have = have.filter((x) => x !== c.id); } })), none: t("Карт нет. Возьмите в каталоге.", "No cards. Get some in the store.") },
      { k: "btn", label: t("Каталог карт", "Card store"), btn: t("Открыть", "Open"), act: () => base.openInner("cards") },
    ] },
  ]);

  let omni = $state<{ focus: () => void }>(), over = $state(false), stage = $state<HTMLElement>();
  base.keys({
    omni: () => (url === "newtab" && !compact ? base.root?.querySelector<HTMLElement>(".st-box textarea")?.focus() : omni?.focus()), close: () => closePage(),
    esc: () => { if (over) { over = false; return true; } if (side && !working) { side = false; return true; } return false; },
    extra: (e) => { if (e.code === "KeyN") { newTask(); return true; } if (e.code === "KeyJ") { side = !side; return true; } return false; },
  });
  const shown = $derived(site ? sim.displayUrl(true) : url === "newtab" ? "" : url.startsWith("view-source:") ? url : base.title(sim.tab));
  const editCard = () => { draft = { id: "n" + Date.now().toString(36), name: "", text: "", cat: "read", own: true, hue: 200, icon: "star-four" }; if (compact) side = false; base.openInner("cards"); };
  const starts = $derived<[MakeKind, string, string][]>([["timeline", t("Хронология", "Timeline"), t("Хронология Netscape, Firefox, Opera, Safari и Chrome", "A timeline of Netscape, Firefox, Opera, Safari and Chrome")], ["quiz", t("Викторина", "Quiz"), t("Викторина про Netscape, Firefox, Opera и Chrome", "A quiz about Netscape, Firefox, Opera and Chrome")], ["sheet", t("Таблица", "Fact sheet"), t("Таблица про Arc, Dia, Comet и Opera Neon", "A fact sheet on Arc, Dia, Comet and Opera Neon")]]);
</script>

{#snippet avatar()}<NeonMark size={20} />{/snippet}
{#snippet homeMode()}<button type="button" class="mode" onclick={(e) => base.popFrom(e, modeMenu(mode, (m) => (mode = m)), true)} aria-label={t(`Режим: ${modes[mode][0]}`, `Mode: ${modes[mode][0]}`)}><Icon name={modes[mode][1]} />{modes[mode][0]}<Icon name="caret-down" size="10px" /></button>{/snippet}
{#snippet paneMode()}<button type="button" class="mode" onclick={(e) => base.popFrom(e, modeMenu(pmode, (m) => (pmode = m), ["neon"]), true)} aria-label={t(`Режим: ${modes[pmode][0]}`, `Mode: ${modes[pmode][0]}`)}>{modes[pmode][0]}<Icon name="caret-down" size="10px" /></button>{/snippet}

{#snippet startpage()}
  <div class="start"><NeonScene dark={sim.dark} />
    <button class="brg" onclick={(e) => base.popFrom(e, [{ label: t("Карты Neon", "Neon Cards"), icon: "cards", act: () => base.openInner("cards", false) }, { label: t("Сделано в Neon", "Made with Neon"), icon: "magic-wand", act: () => base.openInner("makes", false) }, { label: t("Внешние агенты", "Outside agents"), icon: "terminal-window", act: () => base.openInner("cli", false) }, { sep: true }, ...[...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 5).map((x) => ({ label: x.title.slice(0, 36), icon: "chat-circle", act: () => sim.go(x.url) })), { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history", false) }])} aria-label={t("Меню Neon", "Neon menu")}><Icon name="list" size="18px" /></button>
    <div class="st-c"><NeonMark size={64} /><h1>{t("Отсюда начинается ваш веб.", "Your browsing starts here.")}<span>{t("Что для вас сделать?", "What can I do for you?")}</span></h1>
      <div class="st-box"><AiComposer {base} bind:value={home} bind:ctx={hctx} placeholder={mode === "do" ? t("Поручите дело агенту", "Hand a job to the agent") : mode === "make" ? t("Что сделать? Викторину, хронологию, таблицу...", "What to make? A quiz, a timeline, a table...") : t("Запрос или адрес", "Enter search or web address")} skills={cards} skillsLabel={t("Карты", "Cards")} onsend={(q) => { const ids = hctx; hctx = []; submit(q, mode, ids); }} onskill={(c, r) => useCard(c as Card, r)} onnewskill={editCard} rows={homeRows} right={homeMode} up={false} focus={!compact} sendIcon="caret-right" /></div>
      {#if !home.trim()}<div class="deck">{#each cards.slice(0, 5) as c (c.id)}<button style:--h={c.hue} onclick={() => useCard(c)} title={c.text}><Icon name={c.icon ?? "star-four"} size="17px" /><span>{c.name}</span></button>{/each}<button class="more" onclick={() => base.openInner("cards", false)}><Icon name="plus" />{t("Карты", "Cards")}</button></div>{/if}
    </div>
  </div>
{/snippet}

{#snippet thread()}
  {#if openTh}<div class="full"><div class="sc"><div class="col"><AiMessages msgs={openTh.msgs} oncite={base.cite} onlink={base.link} onfollow={(q) => base.ask(openTh!, q)} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} {avatar} name="Neon" onkeep={(q) => { draft = { id: "n" + Date.now().toString(36), name: "", text: q, cat: "read", own: true, hue: 200, icon: "star-four" }; base.openInner("cards"); }} keepLabel={t("Сделать картой", "Save as a Card")} /></div></div>
    <div class="dk"><AiComposer {base} bind:value={follow} bind:ctx={hctx} placeholder={t("Спросите Neon ещё...", "Ask Neon anything...")} skills={cards} skillsLabel={t("Карты", "Cards")} onsend={(q) => { const ids = hctx; hctx = []; if (isGoal(q)) act(q); else if (guess(q) === "make") make(q, openTh!); else base.ask(openTh!, q, { docs: base.docs(ids), ctx: base.titles(ids) }); }} onskill={(c, r) => useCard(c as Card, r)} focus={!compact} sendIcon="caret-right" /></div></div>
  {:else}<div class="gone"><NeonMark size={44} /><p>{t("Этот разговор удалён.", "This chat was deleted.")}</p><button class="mode" onclick={() => sim.go("newtab")}>{t("Начать новый", "Start a new one")}</button></div>{/if}
{/snippet}

{#snippet makes()}
  <div class="mk-p"><div class="col"><h1>{t("Сделано в Neon", "Made with Neon")}</h1><p>{t("Neon Make собирает маленькие страницы из статей энциклопедии.", "Neon Make builds small pages from encyclopedia articles.")}</p>
    <h2>{t("Сделать новое", "Make something")}</h2><div class="mg">{#each starts as [k, l, q] (k)}<button class="mb" onclick={() => make(q, panelThread())}><Icon name={k === "quiz" ? "graduation-cap" : k === "timeline" ? "rows" : "list-checks"} size="24px" /><b>{l}</b><span>{q}</span></button>{/each}</div>
    {#if made.length}<h2>{t("Готовое", "Ready")}</h2>{#each [...made].reverse() as m (m.id)}<div class="ml"><button onclick={() => sim.newTab("about:made/" + m.id)}><Icon name={m.kind === "quiz" ? "graduation-cap" : m.kind === "timeline" ? "rows" : "list-checks"} size="20px" /><b>{m.title}</b><small>{ago(Date.now() - m.at, sim.lang)} {t("назад", "ago")}</small></button><button class="ib" onclick={() => (made = made.filter((x) => x.id !== m.id))} aria-label={t(`Удалить: ${m.title}`, `Delete: ${m.title}`)}><Icon name="trash" /></button></div>{/each}{/if}</div></div>
{/snippet}

{#snippet panel()}
  <aside class="np" aria-label="Neon Chat">
    <header><button class="nt" onclick={(e) => base.popFrom(e, panelMenu)}><b>Neon Chat</b><Icon name="caret-down" size="11px" /></button><button class="ib" disabled={!pth} onclick={() => (cur.thread = "")} aria-label={t("Новый разговор", "New chat")} title={t("Новый разговор", "New chat")}><Icon name="note-pencil" /></button><button class="ib" onclick={() => (side = false)} aria-label={t("Закрыть Neon Chat", "Close Neon Chat")}><Icon name="x" /></button></header>
    <div class="sc">
      {#if pth?.msgs.length}<AiMessages msgs={pth.msgs} oncite={base.cite} onlink={base.link} onfollow={fromPanel} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} />
      {:else}<p class="sub">{t(`Свой чат у каждой задачи. Страниц в этой: ${pages.length}.`, `Every Task has its own chat. Pages in this one: ${pages.length}.`)}</p>
        {#if site}<button class="opt" onclick={summarize}><i><Icon name="file-text" size="17px" /></i><b>{t("Кратко", "Summarize")}</b><span>{t("Главное с этой страницы", "Extract the key points from this page")}</span></button><button class="opt" onclick={explore}><i><Icon name="compass" size="17px" /></i><b>{t("Узнать больше", "Explore more")}</b><span>{t("Что связано с этой страницей", "What is related to this page")}</span></button>{/if}
        {#if pages.filter((x) => isSite(urlOf(x))).length > 1}<button class="opt" onclick={() => useCard(shop.find((c) => c.id === "vs")!)}><i><Icon name="columns" size="17px" /></i><b>{t("Сравнить страницы задачи", "Compare this Task's pages")}</b><span>{t("Таблица по всем страницам", "A table across all of them")}</span></button>{/if}
        <button class="opt" onclick={() => fromPanel(t("Найди статью про Netscape", "Find the encyclopedia article on Netscape"))}><i><Icon name="cursor-click" size="17px" /></i><b>Neon Do</b><span>{t("Найди статью про Netscape", "Find the article on Netscape")}</span></button>
        <button class="opt" onclick={() => fromPanel(starts[0][2])} onclickcapture={() => (pmode = "make")}><i><Icon name="magic-wand" size="17px" /></i><b>Neon Make</b><span>{starts[0][2]}</span></button>{/if}
    </div>
    <div class="nin"><div class="cx">{#if base.icon(url)}<Icon name={base.icon(url)!} />{:else}<AiFavicon {url} size={14} />{/if}<span>{t("Контекст: ", "Context: ")}{base.title(sim.tab)}</span></div><AiComposer {base} bind:value={text} bind:ctx placeholder={t("Спросите Neon...", "Ask Neon anything...")} skills={cards} skillsLabel={t("Карты", "Cards")} onsend={fromPanel} onskill={(c, r) => useCard(c as Card, r)} onnewskill={editCard} right={paneMode} busy={working} onstop={() => base.agent.stop()} sendIcon="caret-right" /></div>
  </aside>
{/snippet}

{#snippet content()}
  {@const v = base.view}{@const p = inner(url)}
  {#if v === "newtab"}{@render startpage()}
  {:else if v === "inner"}
    {#if p === "chat"}{@render thread()}
    {:else if p === "cards"}<NeonCards {base} all={shop} bind:own bind:have bind:draft onuse={(c) => useCard(c)} />
    {:else if p === "makes"}{@render makes()}
    {:else if p === "made"}{@const m = made.find((x) => x.id === url.slice(11))}{#if m}{#key m.id}<NeonMade {base} {m} ondrop={() => { made = made.filter((x) => x.id !== m.id); sim.go("about:makes"); }} />{/key}{:else}{@render makes()}{/if}
    {:else if p === "cli"}<NeonCli {base} tabs={() => pages.map((x) => x.id)} bind:log={cli} ondo={(q) => act(q)} />
    {:else if p === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />
    {:else}<AiPages {base} page={p as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet stageView()}
  <div class="stage" class:ctl={working && !base.agent.away && !base.agent.paused} bind:this={stage}>{@render content()}
    {#if working}<div class="do" class:held={base.agent.away || base.agent.paused} role="status"><b>Neon Do</b><span>{base.agent.away ? t("ждёт в своей задаче", "is waiting in its Task") : base.agent.paused ? t("на паузе", "paused") : base.agent.cur.say}</span>{#if base.agent.away}<button onclick={() => base.agent.comeBack()}>{t("Перейти", "Go there")}</button>{:else}<button onclick={() => (base.agent.paused = !base.agent.paused)}>{base.agent.paused ? t("Продолжить", "Resume") : t("Пауза", "Pause")}</button>{/if}<button onclick={() => base.agent.stop()}>{t("Стоп", "Stop")}</button></div>{/if}
    {#if base.finding}<AiFind {base} />{/if}
    {#if site && !working}<AiSelect box={stage} acts={[{ icon: "star-four", label: t("Спросить Neon", "Ask Neon"), act: (x) => { side = true; base.ask(panelThread(), t(`Что известно про «${x}»?`, `What about “${x}”?`), { docs: base.docs([sim.tab.id]), ctx: base.titles([sim.tab.id]) }); } }, { icon: "magnifying-glass", label: t("Искать", "Search"), act: (x) => sim.newTab("search.ice/?q=" + encodeURIComponent(x.slice(0, 80))) }]} />{/if}
    {#if sim.status && !compact && !working}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

{#snippet tasksRow()}
  {#each tasks as x (x.id)}{@const tb = sim.tabs.find((y) => y.id === last[x.id]) ?? inTask(x.id)[0]}{@const n = inTask(x.id).length}
    <div class="tk" class:on={x.id === cur.id} class:doing={doing === x.id} class:alarm={alarm[x.id] || (doing === x.id && (base.agent.away || base.agent.paused))} role="tab" tabindex="0" aria-selected={x.id === cur.id} title={taskName(x)} onclick={() => goTask(x.id)} onkeydown={(e) => { if (e.key === "Enter") goTask(x.id); }} oncontextmenu={(e) => taskMenu(x, e)} ondblclick={(e) => taskMenu(x, e)}>
      {#if doing === x.id}<NeonMark size={16} busy />{:else if tb && base.icon(urlOf(tb))}<Icon name={base.icon(urlOf(tb))!} size="15px" />{:else}<AiFavicon url={urlOf(tb)} size={15} busy={tb?.busy} />{/if}<span>{taskName(x)}</span>{#if n > 1}<em>{n}</em>{/if}<button onclick={(e) => { e.stopPropagation(); closeTask(x.id); }} aria-label={t(`Закрыть задачу: ${taskName(x)}`, `Close Task: ${taskName(x)}`)}><Icon name="x" size="11px" /></button></div>{/each}
  <button class="ib add" onclick={() => newTask()} title={t("Новая задача (⌘N)", "New Task (⌘N)")} aria-label={t("Новая задача", "New Task")}><Icon name="plus" /></button>
{/snippet}
{#snippet lead()}{#if vpn}<button type="button" class="vpn" onclick={(e) => base.popFrom(e, shieldMenu)} title="VPN">VPN</button>{/if}{/snippet}
{#snippet trail()}{#if site}<button type="button" class="ib sm" class:lit={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} onclick={() => base.bookmark()} aria-label={t("В закладки", "Bookmark")}><Icon name="heart" /></button>{/if}{/snippet}
{#snippet omnibox()}<AiOmni bind:this={omni} {shown} edit={site ? display(url, false) : ""} placeholder={t("Запрос или адрес", "Enter search or web address")} label={t("Адрес страницы", "Page address")} rows={rowsOf} onsubmit={(q) => submit(q, "neon")} {lead} {trail} progress={sim.tab?.busy ? sim.tab.progress : null} />{/snippet}

<div class="nn {base.extClass}" class:dark={sim.dark} class:compact class:nab={adblock} bind:this={base.root}>
  {#if compact}
    <div class="ph"><div class="row1" role="tablist" aria-label={t("Задачи", "Tasks")}>{@render tasksRow()}</div>{@render stageView()}
      <nav class="pb"><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>{@render omnibox()}<button class="ai" onclick={() => (side = true)} aria-label="Neon Chat"><NeonMark size={24} busy={working || pth?.busy} /></button><button class="ib" onclick={() => (over = true)} aria-label={t(`Страницы: ${pages.length}`, `Pages: ${pages.length}`)}><span class="cnt">{pages.length}</span></button><button class="ib" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button></nav>
      {#if side}<div class="sheet">{@render panel()}</div>{/if}
      {#if over}<AiSwitcher {base} title={taskName(cur)} only={(x) => taskOf[x.id] === cur.id} onx={(i) => closePage(i)} onclose={() => (over = false)} />{/if}
      <AiCursor agent={base.agent} color="#6f5cf0" quiet /></div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="row1" role="tablist" aria-label={t("Задачи", "Tasks")}><WkLights {sim} win={base.win} size={12} />{@render tasksRow()}<span class="sp"></span><button class="ib" onclick={(e) => base.popFrom(e, allPages, true)} title={t("Все страницы", "All pages")} aria-label={t("Все страницы", "All pages")}><Icon name="magnifying-glass" /></button></div>
      <div class="mid">
        <nav class="rail"><button class="lg" onclick={(e) => base.popFrom(e, mainMenu)} aria-label={t("Меню Opera Neon", "Opera Neon menu")} title={t("Меню", "Menu")}><NeonMark size={24} /></button>{#each [["cards", "cards", t("Карты Neon", "Neon Cards")], ["makes", "magic-wand", t("Сделано в Neon", "Made with Neon")], ["cli", "terminal-window", t("Внешние агенты", "Outside agents")]] as [p, ic, l] (p)}<button class="ib" class:on={inner(url) === p} onclick={() => base.openInner(p)} title={l} aria-label={l}><Icon name={ic} /></button>{/each}<span class="sp"></span>{#each [["bookmarks", "heart", t("Закладки", "Bookmarks")], ["history", "clock-counter-clockwise", t("История", "History")], ["downloads", "download-simple", t("Загрузки", "Downloads")], ["settings", "gear-six", t("Настройки", "Settings")]] as [p, ic, l] (p)}<button class="ib" class:on={inner(url) === p} onclick={() => base.openInner(p)} title={l} aria-label={l}><Icon name={ic} /></button>{/each}</nav>
        <div class="main">
          <div class="row2"><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="caret-right" /></button><button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
            <div class="segs" role="tablist" aria-label={t("Страницы задачи", "Pages of this Task")}>{#each pages as x (x.id)}
              {#if x === sim.tab}<div class="seg on" data-tab={x.id} role="presentation" oncontextmenu={(e) => pageMenu(sim.tabs.indexOf(x), e)}>{#if base.icon(url)}<Icon name={base.icon(url)!} size="15px" />{:else}<AiFavicon {url} size={15} busy={x.busy} />{/if}{@render omnibox()}{#if pages.length > 1}<button class="ib sm" onclick={() => closePage(sim.tabs.indexOf(x))} aria-label={t(`Закрыть страницу: ${base.title(x)}`, `Close page: ${base.title(x)}`)}><Icon name="x" size="11px" /></button>{/if}</div>
              {:else}<div class="seg" data-tab={x.id} role="tab" tabindex="0" aria-selected="false" title={base.title(x)} onclick={() => sel(x)} onkeydown={(e) => { if (e.key === "Enter") sel(x); }} oncontextmenu={(e) => pageMenu(sim.tabs.indexOf(x), e)}>{#if base.icon(urlOf(x))}<Icon name={base.icon(urlOf(x))!} size="15px" />{:else}<AiFavicon url={urlOf(x)} size={15} busy={x.busy} />{/if}<span>{base.title(x)}</span><button class="ib sm" onclick={(e) => { e.stopPropagation(); closePage(sim.tabs.indexOf(x)); }} aria-label={t(`Закрыть страницу: ${base.title(x)}`, `Close page: ${base.title(x)}`)}><Icon name="x" size="11px" /></button></div>{/if}{/each}
              <button class="addp" onclick={() => sim.newTab()}><Icon name="plus" />{t("Страница", "Add page")}</button></div>
            <button class="ib" class:lit={adblock || !!vpn} onclick={(e) => base.popFrom(e, shieldMenu, true)} title={t("Защита", "Privacy")} aria-label={t("Блокировщик и VPN", "Ad blocker and VPN")}><Icon name={adblock ? "shield-check" : "shield"} /></button><button class="ib" disabled={!site} onclick={() => base.save()} title={t("Сохранить страницу", "Save page")} aria-label={t("Сохранить страницу", "Save page")}><Icon name="download-simple" /></button>
            <button class="aib" class:on={side} aria-pressed={side} onclick={() => (side = !side)} title="Neon Chat (⌘J)"><Icon name="chat-circle" size="15px" />AI</button></div>
          <div class="body">{@render stageView()}{#if side}{@render panel()}{/if}</div>
        </div>
      </div>
      <AiCursor agent={base.agent} color="#6f5cf0" name="Do" />
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Opera Neon" />
</div>

<style>
  .nn { --ai-ink: #16181f; --ai-muted: #70747f; --ai-acc: #2a63d8; --ai-acc-ink: #fff; --ai-line: rgba(22, 24, 40, .11); --ai-hov: rgba(22, 24, 40, .06); --ai-chip: #e9eaf0; --ai-card: #f4f5f8; --ai-pop: #fff; --ai-page: #fbfbfd; --ai-user-bg: #e6e3fd; --ai-user-ink: #221b4d; --ai-bub-r: 14px 14px 3px 14px; --chrome: #eceef3; --seg: #fff; --glass: rgba(255, 255, 255, .74); --dlg-accent: #2a63d8; --am-hi: #5a48e0;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.4 "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .dark { --ai-ink: #ececf1; --ai-muted: #9498a6; --ai-acc: #7cf7d4; --ai-acc-ink: #08211a; --ai-line: rgba(236, 236, 241, .12); --ai-hov: rgba(236, 236, 241, .08); --ai-chip: #2a2a36; --ai-card: #1d1d26; --ai-pop: #22222c; --ai-page: #14141a; --ai-user-bg: #2d2a52; --ai-user-ink: #efecff; --chrome: #0e0e12; --seg: #22222c; --glass: rgba(30, 30, 40, .74); --dlg-bg: #22222c; --dlg-ink: #ececf1; --dlg-accent: #5a48e0; --am-bg: rgba(34, 34, 44, .96); --am-ink: #ececf1; }
  .nab :global(.vp marquee), .nab :global(.vp .blink), .nab :global(.vp .counter), .nab :global(.vp img[alt="[UNDER CONSTRUCTION]"]) { display: none !important; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--chrome); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .55); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; } .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .ib { width: 30px; height: 30px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: none; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--ai-hov); } .ib:disabled { opacity: .28; cursor: default; } .ib.on { background: var(--seg); box-shadow: 0 0 0 1px var(--ai-line); } .ib.lit { color: var(--ai-acc); } .ib.sm { width: 24px; height: 24px; font-size: 14px; } .sp { flex: 1; }
  .row1 { flex: none; display: flex; align-items: center; gap: 4px; height: 38px; padding: 0 8px 0 13px; } .row1 :global(.lights) { margin-right: 6px; }
  .tk { position: relative; flex: 0 1 190px; min-width: 60px; height: 29px; display: flex; align-items: center; gap: 8px; padding: 0 4px 0 10px; border-radius: 8px; color: var(--ai-muted); cursor: default; overflow: hidden; } .tk:hover { background: var(--ai-hov); } .tk.on { background: var(--seg); color: var(--ai-ink); box-shadow: 0 1px 2px rgba(0, 0, 0, .08), 0 0 0 1px var(--ai-line); } .tk span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; } .tk em { flex: none; min-width: 17px; padding: 0 4px; border-radius: 6px; background: var(--ai-chip); font: 600 10.5px/17px inherit; font-style: normal; font-size: 10.5px; text-align: center; } .tk button { width: 21px; height: 21px; display: none; place-items: center; border: 0; border-radius: 6px; background: none; cursor: pointer; flex: none; } .tk:hover button, .tk.on button { display: grid; } .tk button:hover { background: var(--ai-chip); }
  .tk.doing { background: linear-gradient(90deg, rgba(143, 123, 255, .3), rgba(67, 198, 238, .26), rgba(124, 247, 212, .3)); color: var(--ai-ink); } .tk.alarm { animation: al 1s steps(2) infinite; } @keyframes al { 50% { background: #e0455c; color: #fff; } }
  .mid { flex: 1; min-height: 0; display: flex; } .rail { flex: none; width: 46px; display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 3px 0 10px; } .rail .ib { width: 33px; height: 33px; font-size: 18px; color: var(--ai-muted); } .rail .ib:hover, .rail .ib.on { color: var(--ai-ink); } .lg { width: 38px; height: 38px; margin-bottom: 10px; display: grid; place-items: center; border: 0; border-radius: 12px; background: none; cursor: pointer; } .lg:hover { background: var(--ai-hov); }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; } .row2 { flex: none; display: flex; align-items: center; gap: 2px; height: 41px; padding: 0 8px 4px 0; }
  .segs { flex: 1; min-width: 0; display: flex; align-items: center; gap: 3px; margin: 0 6px; } .seg { flex: 0 1 190px; min-width: 42px; height: 32px; display: flex; align-items: center; gap: 8px; padding: 0 4px 0 11px; border-radius: 9px; color: var(--ai-muted); cursor: default; } .seg:hover { background: var(--ai-hov); } .seg.on { flex: 0 1 430px; min-width: 190px; background: var(--seg); color: var(--ai-ink); box-shadow: 0 0 0 1px var(--ai-line); --om-bg: transparent; --om-bg-f: transparent; --om-sh-f: none; --om-h: 30px; } .seg.on:focus-within { box-shadow: 0 0 0 2px var(--ai-acc); } .seg > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .seg:not(.on) .ib { opacity: 0; } .seg:hover .ib { opacity: 1; } .seg :global(.aio-d) { left: -36px; min-width: 430px; }
  .addp { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px; border: 0; border-left: 1px solid var(--ai-line); background: none; color: var(--ai-ink); cursor: pointer; white-space: nowrap; } .addp:hover { background: var(--ai-hov); border-radius: 9px; }
  .aib { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; margin-left: 3px; border: 0; border-radius: 9px; background: var(--seg); box-shadow: 0 0 0 1px var(--ai-line); font-weight: 650; cursor: pointer; } .aib.on { background: linear-gradient(110deg, #8f7bff, #43c6ee 60%, #7cf7d4); color: #0b0c14; box-shadow: none; } .vpn { height: 20px; padding: 0 7px; border: 0; border-radius: 5px; background: #2a63d8; color: #fff; font-size: 10.5px; font-weight: 700; cursor: pointer; }
  .body { flex: 1; min-height: 0; display: flex; gap: 6px; padding: 0 8px 8px 0; } .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; border-radius: 12px; background: var(--ai-page); box-shadow: 0 0 0 1px var(--ai-line); } .blank { height: 100%; background: var(--ai-page); }
  .stage.ctl::after { content: ""; position: absolute; inset: 0; z-index: 30; pointer-events: none; border-radius: inherit; padding: 4px; background: conic-gradient(from var(--an, 0deg), #8f7bff, #43c6ee, #7cf7d4, #ffb89a, #8f7bff); -webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); animation: hu 3s linear infinite; } @keyframes hu { to { filter: hue-rotate(1turn); } }
  .do { position: absolute; z-index: 34; left: 50%; top: 14px; transform: translateX(-50%); display: flex; align-items: center; gap: 9px; max-width: calc(100% - 24px); height: 42px; padding: 0 6px 0 15px; border-radius: 13px; background: #12131d; color: #f0f0f8; box-shadow: 0 16px 40px -12px rgba(70, 50, 200, .8); } .do b { color: #7cf7d4; white-space: nowrap; } .do span { max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .do button { height: 30px; padding: 0 12px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .14); cursor: pointer; white-space: nowrap; } .do button:hover { background: rgba(255, 255, 255, .26); } .do.held { background: #4a1a28; } .do.held b { color: #ff9db0; }
  .status { position: absolute; left: 8px; bottom: 8px; max-width: 60%; padding: 4px 10px; border-radius: 8px; background: var(--ai-pop); color: var(--ai-muted); font-size: 11.5px; box-shadow: 0 0 0 1px var(--ai-line); pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .start { position: relative; height: 100%; overflow: auto; } .brg { position: absolute; z-index: 2; left: 18px; top: 18px; width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--glass); cursor: pointer; } .st-c { position: relative; width: min(690px, 100% - 36px); margin: 0 auto; padding: max(40px, 11vh) 0 40px; display: flex; flex-direction: column; align-items: center; } .start h1 { margin: 18px 0 20px; font-size: 22px; line-height: 1.35; font-weight: 500; text-align: center; color: #14161f; text-shadow: 0 1px 14px rgba(255, 255, 255, .5); } .start h1 span { display: block; color: #fff; text-shadow: 0 1px 12px rgba(40, 30, 60, .6); } .dark .start h1 { color: #fff; text-shadow: 0 1px 14px rgba(0, 0, 0, .6); } .dark .start h1 span { color: #cfc6ff; }
  .st-box { width: 100%; --cp-r: 14px; --cp-pad: 11px 12px; --cp-tp: 5px 5px 12px; --cp-s: 34px; --cp-sr: 9px; --cp-bg: var(--glass); font-size: 15px; --cp-sh: 0 0 0 4px rgba(255, 255, 255, .3), 0 26px 60px -22px rgba(30, 20, 60, .6); --cp-sh-f: 0 0 0 4px rgba(255, 255, 255, .5), 0 26px 60px -22px rgba(30, 20, 60, .7); } .st-box :global(.cp) { backdrop-filter: blur(22px) saturate(1.4); } .dark .st-box { --cp-sh: 0 0 0 4px rgba(255, 255, 255, .08), 0 26px 60px -22px #000; --cp-sh-f: 0 0 0 4px rgba(124, 247, 212, .24), 0 26px 60px -22px #000; }
  .mode { display: inline-flex; align-items: center; gap: 6px; height: 31px; padding: 0 11px; border: 0; border-radius: 9px; background: var(--ai-hov); font-size: 13px; font-weight: 550; cursor: pointer; white-space: nowrap; } .mode:hover { background: var(--ai-chip); }
  .deck { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 18px; } .deck button { display: inline-flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 14px 0 8px; border: 0; border-radius: 12px; background: var(--glass); backdrop-filter: blur(14px); cursor: pointer; font-weight: 550; transition: transform .12s; } .deck button:hover { transform: translateY(-2px); } .deck button :global(svg) { padding: 5px; box-sizing: content-box; border-radius: 8px; background: linear-gradient(140deg, hsl(var(--h, 220) 72% 66%), hsl(calc(var(--h, 220) + 50) 70% 54%)); color: #fff; } .deck .more { padding-left: 12px; } .deck .more :global(svg) { padding: 0; background: none; color: inherit; }

  .full { height: 100%; display: flex; flex-direction: column; font-size: 15px; user-select: text; -webkit-user-select: text; background: radial-gradient(90% 60% at 100% 0, color-mix(in srgb, #b9a5ff 20%, transparent), transparent), radial-gradient(70% 50% at 0 100%, color-mix(in srgb, #ffc9ac 20%, transparent), transparent), var(--ai-page); } .sc { flex: 1; min-height: 0; overflow: auto; } .col { max-width: 730px; margin: 0 auto; padding: 28px 24px 34px; } .dk { width: min(730px, 100% - 32px); margin: 0 auto 16px; --cp-r: 14px; --cp-sr: 9px; --cp-sh: 0 0 0 1px var(--ai-line), 0 14px 34px -20px rgba(60, 40, 160, .7); } .gone { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--ai-muted); }
  .mk-p { height: 100%; overflow: auto; } .mk-p h1 { margin: 8px 0 4px; font-size: 27px; font-weight: 650; letter-spacing: -.02em; } .mk-p p { margin: 0; color: var(--ai-muted); font-size: 14.5px; } .mk-p h2 { margin: 26px 0 10px; font-size: 15px; } .mg { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; } .mb { display: grid; gap: 6px; align-content: start; padding: 18px; border: 1px solid var(--ai-line); border-radius: 16px; background: var(--ai-pop); text-align: left; cursor: pointer; } .mb:hover { border-color: var(--ai-acc); } .mb :global(svg) { color: #7a66f2; } .mb b { font-size: 15px; } .mb span { color: var(--ai-muted); } .ml { display: flex; align-items: center; border-radius: 12px; } .ml:hover { background: var(--ai-hov); } .ml > button:first-child { flex: 1; min-width: 0; display: flex; align-items: center; gap: 13px; min-height: 48px; padding: 0 12px; border: 0; background: none; text-align: left; cursor: pointer; } .ml b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 550; } .ml small { color: var(--ai-muted); white-space: nowrap; }

  .np { flex: none; width: min(352px, 44%); display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; background: var(--ai-page); box-shadow: 0 0 0 1px var(--ai-line); animation: np .2s ease-out; } @keyframes np { from { margin-right: -60px; opacity: 0; } } .np header { flex: none; display: flex; align-items: center; gap: 2px; padding: 9px 8px 4px 10px; } .nt { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 7px; margin-right: auto; border: 0; border-radius: 8px; background: none; font-size: 14px; cursor: pointer; } .nt:hover { background: var(--ai-hov); } .nt b { font-weight: 600; } .np .sc { padding: 6px 14px 14px; font-size: 13.5px; user-select: text; -webkit-user-select: text; } .sub { margin: 0 3px 14px; color: var(--ai-muted); }
  .opt { width: 100%; display: grid; grid-template-columns: 38px 1fr; gap: 1px 11px; align-items: center; padding: 10px 11px; margin-bottom: 7px; border: 0; border-radius: 12px; background: var(--ai-card); text-align: left; cursor: pointer; } .opt:hover { background: var(--ai-chip); } .opt i { grid-row: span 2; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 10px; background: var(--ai-pop); color: #7a66f2; } .dark .opt i { color: #b3a6ff; } .opt b { font-weight: 600; } .opt span { color: var(--ai-muted); font-size: 12.5px; line-height: 1.35; }
  .nin { flex: none; padding: 4px 10px 10px; --cp-r: 0 0 12px 12px; --cp-sr: 8px; --cp-sh: 0 0 0 1px var(--ai-line); } .cx { display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 11px; border-radius: 12px 12px 0 0; background: var(--ai-chip); box-shadow: 0 0 0 1px var(--ai-line); color: var(--ai-muted); font-size: 12px; } .cx span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toast { position: absolute; left: 50%; bottom: 30px; transform: translateX(-50%); z-index: 90; padding: 10px 17px; border-radius: 11px; background: #12131d; color: #f0f0f8; box-shadow: 0 14px 36px -12px rgba(70, 50, 200, .9); max-width: 92%; text-align: center; }

  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--chrome); } .compact .row1 { height: 50px; padding: 0 8px; overflow-x: auto; scrollbar-width: none; } .compact .tk { flex: 0 0 auto; max-width: 190px; height: 40px; border-radius: 12px; padding-left: 13px; } .compact .tk button { width: 34px; height: 36px; } .compact .ib { width: 41px; height: 42px; font-size: 20px; } .compact .stage { border-radius: 16px; margin: 0 6px; } .pb { flex: none; display: flex; align-items: center; gap: 3px; padding: 8px 6px calc(8px + env(safe-area-inset-bottom)); --om-h: 44px; --om-r: 13px; --om-bg: var(--seg); font-size: 15.5px; } .pb :global(.aio-d) { top: auto; bottom: calc(100% + 10px); left: -44px; right: -134px; max-height: 50vh; } .ai { width: 44px; height: 44px; display: grid; place-items: center; flex: none; border: 0; border-radius: 13px; background: var(--seg); } .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 7px; font-size: 12px; font-weight: 700; }
  .sheet { position: absolute; inset: 0; z-index: 55; display: flex; background: var(--ai-page); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } } .sheet .np { width: 100%; border-radius: 0; box-shadow: none; animation: none; } .sheet .nin { padding-bottom: calc(10px + env(safe-area-inset-bottom)); } .compact .np .sc { font-size: 15px; } .compact .mode { height: 40px; } .compact .nt { height: 42px; } .compact .st-c { padding-top: 8vh; } .compact .deck button { min-height: 44px; } .compact .brg { left: 10px; top: 10px; width: 42px; height: 42px; } .compact .do { left: 8px; right: 8px; transform: none; max-width: none; height: 50px; } .compact .do span { flex: 1; } .compact .do button { height: 40px; } .compact .toast { bottom: 80px; }
  @media (prefers-reduced-motion: reduce) { .stage.ctl::after, .tk.alarm, .np, .sheet { animation: none; } .win { transition: none; } }
</style>
