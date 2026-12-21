<!--
  Aside 2.0, macOS, December 2026. A Chromium window in the San Francisco layout (tabs on top, a
  sidebar for tasks) or New York (tabs in the sidebar). The new tab searches or starts a task; every
  task runs in agent tabs of its own that Agent Activity shows live. Aside Vault fills logins and
  cards the agent never sees, payment cards always wait for approval with Touch ID, "Ask first"
  stops before posts, and hand-off cards bring the person in when a site wants a human.
-->
<script lang="ts">
  import "./shared/ai.css";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, urlOf, isSite, hostOf, inner, isGoal } from "./shared/base.svelte";
  import { msg, ago } from "./shared/util";
  import { readPage } from "./shared/brain";
  import AiTabs from "./shared/AiTabs.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiComposer from "./shared/AiComposer.svelte";
  import AiMessages from "./shared/AiMessages.svelte";
  import AiRun from "./shared/AiRun.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiSelect from "./shared/AiSelect.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import AiSwitcher from "./shared/AiSwitcher.svelte";
  import { Crew, type Lane } from "./crew/crew.svelte";
  import LaneView from "./crew/LaneView.svelte";
  import LanePreview from "./crew/LanePreview.svelte";
  import AsideHome, { type Routine } from "./aside/AsideHome.svelte";
  import AsideTask from "./aside/AsideTask.svelte";
  import AsideAsk from "./aside/AsideAsk.svelte";
  import AsideVault, { type VaultLog } from "./aside/AsideVault.svelte";
  import AsideActivity from "./aside/AsideActivity.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = {
    newtab: ["Новая вкладка", "New Tab", "globe-simple"], chat: ["Чат", "Chat", "chat-circle"], task: ["Задача", "Task", "note-pencil"], activity: ["Активность агентов", "Agent Activity", "browsers"],
    vault: ["Aside Vault", "Aside Vault", "lock-key"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"],
    extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"],
  };

  // ---------- kept between visits ----------
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let layout = $state<"sf" | "ny">(g("layout", "sf"));
  let side = $state(g("side", true));
  let askFirst = $state(g("askfirst", false));
  let ntpMode = $state<"search" | "ask">(g("ntpmode", "search"));
  let mode = $state<"search" | "ask">(g("ntpmode", "search"));
  let think = $state(g("think", "medium"));
  let glow = $state(g("glow", true));
  let access = $state(g("access", "guard"));
  let sandbox = $state(g("sandbox", true));
  let vaultOn = $state(g("vaulton", true));
  let logins = $state<"allow" | "ask">(g("logins", "allow"));
  let vlog = $state<VaultLog[]>(g("vlog", []));
  let memOn = $state(g("memon", true));
  let memory = $state<string[]>(g("memory", []));
  let ctxOn = $state(g("ctx", false));
  let ctxSince = $state(g("ctxsince", 0));
  // svelte-ignore state_referenced_locally
  let routines = $state<Routine[]>(g("routines", [{ id: "r1", name: t("Утренние новости", "Morning news"), goal: t("Что писали в новостях в 1996 году?", "What was in the news in 1996?"), when: t("По будням в 9:00", "Weekdays at 9:00"), on: true }]));
  $effect(() => {
    const s = { layout, side, askfirst: askFirst, ntpmode: ntpMode, think, glow, access, sandbox, vaulton: vaultOn, logins, vlog: $state.snapshot(vlog), memon: memOn, memory: $state.snapshot(memory), ctx: ctxOn, ctxsince: ctxSince, routines: $state.snapshot(routines) };
    for (const [k, v] of Object.entries(s)) sim.setState(k, v);
  });

  // ---------- tasks: each in agent tabs of its own ----------
  let laneAsk = $state<Record<number, boolean>>({});
  let laneThink = $state<Record<number, string>>({});
  let queue = $state<Record<number, string>>({});
  const vlogAdd = (what: string, site: string, task: string, ok = true) => (vlog = [...vlog, { at: Date.now(), what, site, task, ok }].slice(-40));
  // svelte-ignore state_referenced_locally
  const crew = new Crew(b, {
    vault: {
      login: () => (vaultOn ? { user: "penguin@floe.ice", pass: "floe-1997!" } : null),
      card: () => (vaultOn ? { number: "4242424242424242", exp: "12/29" } : null),
    },
    asks: (l, kind) => (kind === "card" ? true : kind === "login" ? logins === "ask" : !!laneAsk[l.id]),
    filled: (l, what, site) => vlogAdd(t(`Вписан ${what}`, `Filled ${what}`), site, l.name),
    needs: (l) => { if (view !== l.id && sim.url !== "about:task/" + l.id) base.say(t(`Aside ждёт вас: «${l.name}»`, `Aside needs you: “${l.name}”`)); },
  });
  const tasks = $derived(crew.lanes);
  const short = (s: string) => (s.length > 48 ? s.slice(0, 46).replace(/\s+\S*$/, "") + "..." : s);
  async function start(goal: string, o: { from?: string; open?: boolean } = {}) {
    const l = await crew.start(goal, "aside", { name: short(goal), from: o.from });
    laneAsk = { ...laneAsk, [l.id]: askFirst };
    laneThink = { ...laneThink, [l.id]: think };
    if (o.open !== false) openTask(l);
    return l;
  }
  function follow(l: Lane, goal: string) {
    if (l.busy) { queue = { ...queue, [l.id]: goal }; base.say(t("Выполню после текущей задачи", "Queued after the current run")); return; }
    void crew.again(l, goal);
  }
  // Remember what tasks did (Memory), run queued follow-ups.
  const kept = new Set<string>();
  $effect(() => {
    for (const l of tasks) {
      const r = l.run;
      if (!r || r.state === "run") continue;
      const k = l.id + ":" + l.runs.length;
      if (!kept.has(k)) {
        kept.add(k);
        if (memOn && r.state === "ok") memory = [...memory, `${new Date().toISOString().slice(0, 10)}: ${l.goals[l.goals.length - 1]}. ${r.result.split("\n")[0]}`].slice(-20);
        const q = queue[l.id];
        if (q) { const { [l.id]: _, ...rest } = queue; queue = rest; void crew.again(l, q); }
      }
    }
  });
  function archive(l: Lane) {
    crew.close(l);
    if (view === l.id) view = null;
    const i = sim.tabs.findIndex((x) => urlOf(x) === "about:task/" + l.id);
    if (i >= 0) { if (i === sim.ti) sim.go("newtab"); else sim.closeTab(i); }
  }
  base.named = (u) => (u.startsWith("about:task/") ? crew.lane(+u.slice(11))?.name ?? t("Задача в архиве", "Archived task") : null);
  const openTask = (l: Lane) => { view = null; base.openInner("task/" + l.id); };
  const openNew = () => { view = null; mode = "ask"; if (sim.url !== "newtab") sim.newTab(); };

  // ---------- what the page area shows: your tab, or an agent's ----------
  let view = $state<number | null>(null);
  const shownLane = $derived(view === null ? null : crew.lane(view) ?? null);
  const cs = $derived(shownLane?.sim ?? sim);
  function showLane(l: Lane, tab?: number) { l.seen = true; view = l.id; if (tab !== undefined) l.sim.switchTab(tab); agentTabsOpen = false; if (compact) { sheet = ""; } }
  let nudge = $state(0);
  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const page = $derived(inner(url));

  // ---------- touch ID ----------
  let verifying = $state<{ what: string; resolve: (ok: boolean) => void; scanning: boolean } | null>(null);
  const verify = (what: string) => new Promise<boolean>((resolve) => (verifying = { what, resolve, scanning: false }));
  function endVerify(ok: boolean) {
    const v = verifying;
    if (!v) return;
    if (!ok) { verifying = null; v.resolve(false); return; }
    v.scanning = true;
    setTimeout(() => { verifying = null; v.resolve(true); }, 650);
  }

  // ---------- Ask Aside (Cmd+E) ----------
  let ask = $state(false), askText = $state(""), askCtx = $state<number[]>([]), withPage = $state(true);
  let askId = $state("");
  let askTasks = $state<number[]>([]);
  const ath = $derived(base.thread(askId));
  function askThread() { const h = base.thread(askId); if (h) return h; const n = base.start(""); askId = n.id; return n; }
  function recall(q: string): string | null {
    if (!/(what|which).*(read|visit|look|open)|что .*(чита|смотр|открыв)|где я был|вчера|yesterday/i.test(q)) return null;
    if (!ctxOn) return t("Context Awareness выключена, поэтому Aside не помнит, что вы читали. Включите её в Настройках, в разделе «Память».", "Context Awareness is off, so Aside does not remember what you read. Turn it on in Settings under Memory.");
    const seen = sim.visits.filter((v) => v.at >= ctxSince).slice(-6).reverse();
    if (!seen.length) return t("С тех пор как включена Context Awareness, вы ещё ничего не открывали.", "Nothing has been opened since Context Awareness was turned on.");
    return t("Недавно вы смотрели:", "Recently you looked at:") + "\n" + seen.map((v) => `• ${v.title} (${display(v.url, true)}), ${ago(Date.now() - v.at, sim.lang)} ${t("назад", "ago")}`).join("\n");
  }
  async function askSend(q: string) {
    if (isGoal(q)) {
      const l = await start(q, { from: withPage && site ? url : undefined, open: false });
      askTasks = [...askTasks, l.id];
      return;
    }
    const th = askThread();
    const mem = recall(q);
    if (mem) { th.msgs.push(msg({ who: "me", text: q }), msg({ who: "ai", text: mem })); if (!th.title) th.title = q; base.keep(); return; }
    const ids = [...(withPage && site ? [sim.tab.id] : []), ...askCtx.filter((x) => x !== sim.tab.id)];
    askCtx = [];
    base.ask(th, q, { docs: base.docs(ids), ctx: base.titles(ids) });
  }

  // ---------- menus ----------
  let agentTabsOpen = $state(false);
  let sheet = $state<"" | "side" | "tabs" | "agents">("");
  let hover = $state<{ l: Lane; y: number } | null>(null);
  let omni = $state<{ focus: () => void }>();
  let stage = $state<HTMLElement>();
  const thinkMenu = (e: MouseEvent) => base.popFrom(e, [["low", t("Мало", "Low")], ["medium", t("Средне", "Medium")], ["high", t("Много", "High")]].map(([k, l]) => ({ label: t(`Думать: ${l}`, `Thinking: ${l}`), checked: think === k, act: () => (think = k) })));
  const thinkLabel = $derived(t("Думать: ", "Thinking: ") + ({ low: t("мало", "low"), medium: t("средне", "medium"), high: t("много", "high") } as Record<string, string>)[think]);
  const profile = $derived<AItem[]>([
    { label: t("Бесплатный тариф · кредиты обновляются каждую неделю", "Free plan · credits reset weekly"), disabled: true },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => base.openInner("settings") },
    { label: "Aside Vault", icon: "lock-key", act: () => base.openInner("vault") },
    { label: t("Активность агентов", "Agent Activity"), icon: "browsers", act: () => base.openInner("activity") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => base.openInner("bookmarks") },
    { sep: true },
    { label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site || !!shownLane, act: () => base.find() },
    { label: t("Сохранить страницу", "Save Page"), icon: "floppy-disk", disabled: !site || !!shownLane, act: () => base.save() },
    { label: t("Печать...", "Print..."), icon: "printer", disabled: !site || !!shownLane, act: () => printPage(sim) },
    { sep: true },
    { label: t("Что нового", "What's New"), icon: "sparkle", act: () => sim.newTab("wiki.ice/aside") },
    { label: t("Aside на айсберге", "Aside on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const extMenu = $derived<AItem[]>([...base.extList.map((x) => ({ label: x.name, icon: x.icon, checked: x.on, act: () => base.toggleExt(x.id) })), { sep: true }, { label: t("Управление расширениями", "Manage Extensions"), icon: "gear-six", act: () => base.openInner("extensions") }]);
  const tabMenu = (i: number, e: MouseEvent) => base.popAt(e, base.tabItems(i, [{ label: t("Спросить Aside об этой вкладке", "Ask Aside about this tab"), icon: "chat-circle", disabled: !isSite(urlOf(sim.tabs[i])), act: () => { sim.switchTab(i); view = null; ask = true; withPage = true; } }]));
  const taskMenu = (l: Lane, e: MouseEvent) => base.popAt(e, [
    { label: t("Открыть задачу", "Open Task"), icon: "note-pencil", act: () => openTask(l) },
    { label: t("Вкладка агента", "Agent Tab"), icon: "browsers", act: () => showLane(l) },
    { label: t("Переименовать...", "Rename..."), icon: "pencil-simple", act: () => sim.prompt(t("Название задачи", "Task name"), l.name, (v) => { if (v.trim()) l.name = v.trim(); }, { title: "Aside" }) },
    { sep: true },
    { label: t("Остановить", "Stop"), icon: "stop", disabled: !l.busy, act: () => l.stop() },
    { label: t("В архив", "Archive"), icon: "archive", disabled: l.busy, act: () => archive(l) },
  ]);
  const laneTabs = $derived(tasks.flatMap((l) => l.sim.tabs.map((x, i) => ({ l, x, i }))).filter(({ x }) => isSite(x.h[x.i] ?? "")));

  // ---------- settings ----------
  const settings = $derived<SetSection[]>([
    { id: "gen", icon: "gear-six", title: t("Общие", "General"), items: [
      { k: "pick", label: t("Раскладка вкладок", "Tab layout"), text: t("«Сан-Франциско»: вкладки сверху и боковая панель для задач. «Нью-Йорк»: вкладки в боковой панели.", "San Francisco: tabs on top and a sidebar for tasks. New York: tabs in the sidebar."), value: layout, opts: [["sf", t("Сан-Франциско", "San Francisco")], ["ny", t("Нью-Йорк", "New York")]], set: (v) => (layout = v as "sf") },
      { k: "pick", label: t("Поле на новой вкладке", "New tab search box default"), value: ntpMode, opts: [["search", t("Поиск", "Search")], ["ask", t("Задача", "Ask")]], set: (v) => { ntpMode = v as "search"; mode = ntpMode; } },
      { k: "toggle", label: t("Подсветка вкладки агента", "Glow around the agent's page"), text: t("Рамка вокруг страницы, которой управляет агент.", "A glow around the page an agent controls."), on: glow, set: (v) => (glow = v) },
      { k: "btn", label: t("Тема", "Theme"), text: t("Как в системе. Тёмную тему включает переключатель сайта.", "Follows the system. The site's switch turns dark mode on."), btn: sim.dark ? t("Тёмная", "Dark") : t("Светлая", "Light"), disabled: true, act: () => {} },
    ] },
    { id: "perm", icon: "shield-check", title: t("Разрешения", "Permissions"), items: [
      { k: "pick", label: t("Доступ к файлам", "Access permission"), text: access === "read" ? t("Только чтение: задачи ничего не меняют на диске.", "Read only: tasks change nothing on disk.") : access === "guard" ? t("Guard: Документы, Загрузки и папка задачи; про остальное задача спросит.", "Guard: Documents, Downloads and the task folder; anything else is asked first.") : t("Полный доступ: без вопросов о папках.", "Full access: no folder prompts."), value: access, opts: [["read", t("Только чтение", "Read only")], ["guard", "Guard"], ["full", t("Полный", "Full access")]], set: (v) => { if (v === "full") sim.confirm(t("Дать задачам полный доступ ко всем папкам?", "Give tasks full access to every folder?"), () => (access = "full"), { title: "Aside" }); else access = v; } },
      { k: "toggle", label: t("Песочница", "Use sandbox"), text: t("Команды задач выполняются в песочнице macOS.", "Task commands run inside the macOS sandbox."), on: sandbox, set: (v) => { if (!v) sim.confirm(t("Выключить песочницу для команд?", "Turn off the command sandbox?"), () => (sandbox = false), { title: "Aside" }); else sandbox = true; } },
      { k: "toggle", label: t("«Сначала спросить» для новых задач", "Ask first for new tasks"), text: t("Перед постом или сообщением задача покажет карточку одобрения.", "Before a post or a message the task shows an approval card."), on: askFirst, set: (v) => (askFirst = v) },
    ] },
    { id: "vault", icon: "lock-key", title: "Aside Vault", items: [
      { k: "toggle", label: t("Разрешить агентам пользоваться хранилищем", "Let agents use Aside Vault"), on: vaultOn, set: (v) => (vaultOn = v) },
      { k: "btn", label: t("Логины, карты, журнал", "Logins, cards, activity"), btn: t("Открыть", "Open"), act: () => base.openInner("vault") },
    ] },
    { id: "mem", icon: "brain", title: t("Память", "Memory"), items: [
      { k: "toggle", label: t("Память", "Memory"), text: t("Aside сохраняет факты из задач в MEMORY.md на этом компьютере.", "Aside keeps facts from tasks in MEMORY.md on this computer."), on: memOn, set: (v) => (memOn = v) },
      { k: "list", label: "MEMORY.md", rows: [...memory].reverse().map((m) => ({ t: m, btn: t("Удалить", "Delete"), act: () => (memory = memory.filter((x) => x !== m)) })), none: t("Пока пусто. Записи появятся после первых задач.", "Empty for now. Entries appear after your first tasks.") },
      { k: "toggle", label: "Context Awareness", text: t("Помнить, что вы смотрели, с этого момента. Спросите в Ask Aside «что я читал?».", "Remember what you look at, from now on. Ask Ask Aside “what did I read?”."), on: ctxOn, set: (v) => { ctxOn = v; if (v) ctxSince = Date.now(); } },
      { k: "list", label: t("Что помнит Context Awareness", "What Context Awareness recalls"), rows: ctxOn ? sim.visits.filter((v) => v.at >= ctxSince).slice(-8).reverse().map((v) => ({ t: v.title, s: display(v.url, true) })) : [], none: ctxOn ? t("Ничего с момента включения.", "Nothing since it was turned on.") : t("Выключено.", "Off.") },
    ] },
    { id: "rt", icon: "clock-counter-clockwise", title: t("Рутины", "Routines"), items: [
      { k: "list", label: t("Рутины", "Routines"), text: t("Работают, пока компьютер не спит и Aside открыт. На бесплатном тарифе до трёх.", "They run while the computer is awake and Aside is open. Free plan: up to 3."), rows: routines.map((r) => ({ t: r.name, s: `${r.when} · ${r.goal}`, btn: t("Запустить", "Run now"), act: () => runRoutine(r) })), none: t("Рутин нет.", "No routines.") },
      { k: "btn", label: t("Новая рутина", "New routine"), btn: t("Создать", "Create"), disabled: routines.length >= 3, act: () => newRoutine() },
    ] },
    { id: "about", icon: "info", title: t("Об Aside", "About"), items: [
      { k: "btn", label: "Aside 2.0", text: t("Chromium 159. Обновления приходят каждую неделю.", "Chromium 159. Updates arrive every week."), btn: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);
  function runRoutine(r: Routine) { void start(r.goal); }
  function newRoutine() {
    sim.prompt(t("Что делать по расписанию?", "What should run on a schedule?"), t("Что писали в новостях в 1999 году?", "What was in the news in 1999?"), (v) => {
      if (!v.trim() || routines.length >= 3) return;
      routines = [...routines, { id: "r" + Date.now().toString(36), name: short(v.trim()), goal: v.trim(), when: t("Каждый день в 8:00", "Every day at 8:00"), on: true }];
    }, { title: t("Новая рутина", "New routine") });
  }

  // ---------- keys ----------
  base.keys({
    omni: () => omni?.focus(),
    esc: () => { if (verifying) { endVerify(false); return true; } if (agentTabsOpen) { agentTabsOpen = false; return true; } if (sheet) { sheet = ""; return true; } if (ask) { ask = false; return true; } if (view !== null) { view = null; return true; } return false; },
    extra: (e) => {
      if (e.code === "KeyE" && e.shiftKey) { openNew(); return true; }
      if (e.code === "KeyE") { ask = !ask; return true; }
      if (e.code === "KeyS") { side = !side; return true; }
      return false;
    },
    newTab: () => { view = null; sim.newTab(); },
  });

  function typed(q: string) {
    const n = normalize(q);
    if (shownLane) {
      if (shownLane.busy && !shownLane.you) { base.say(t("Вкладкой управляет агент. Сначала возьмите управление.", "The agent is using this tab. Take control first.")); return; }
      if (n) shownLane.sim.go(n);
      return;
    }
    if (n) sim.go(n);
  }
  const rowsOf = (q: string) => base.rows(q, { ask: (x) => void start(x), askLabel: t("Поручить Aside", "Ask Aside to do it"), askIcon: "note-pencil", askFirst: false, go: (u) => { view = null; sim.go(u); } });
  const shown = $derived(shownLane ? display(shownLane.url, true) : site ? sim.displayUrl(true) : url === "newtab" ? "" : page === "task" ? "" : url.startsWith("view-source:") ? url : "aside://" + page);
  const stateText = (l: Lane) => l.state === "run" ? t(`${l.secs} с`, `${l.secs}s`) : l.state === "need" || l.state === "you" ? t("нужны вы", "needs you") : l.state === "ask" ? t("одобрить?", "approve?") : l.state === "done" ? t("готово", "done") : l.state === "stop" ? t("стоп", "stopped") : t("ошибка", "error");
</script>

{#snippet laneBar(l: Lane)}
  {#if l.ask}<div class="lane-ask"><AsideAsk lane={l} {t} {verify} small /></div>{/if}
  <div class="pill" class:need={l.state === "need" || l.state === "ask"} class:you={l.state === "you"} role="status">
    {@html mark(b, "pl-mk")}
    <span>{l.state === "run" ? l.agent.cur.say || t("Aside работает", "Aside is working") : l.state === "need" ? t(`Aside ждёт вас: ${l.need}`, `Aside needs you: ${l.need}`) : l.state === "you" ? t("Управляете вы. Aside ждёт.", "You have control. Aside is waiting.") : l.state === "ask" ? t("Aside ждёт одобрения", "Aside is waiting for approval") : l.run?.result.split("\n")[0] || t("Задача завершена", "Task finished")}</span>
    {#if l.state === "run" || l.state === "need"}<button onclick={() => l.takeOver()}>{t("Взять управление", "Take control")}</button>{/if}
    {#if l.state === "you"}<button onclick={() => l.handBack()}>{t("Вернуть", "Hand back")}</button>{/if}
    {#if l.busy}<button class="sec" onclick={() => l.stop()}>{t("Стоп", "Stop")}</button>{/if}
    <button class="sec" onclick={() => openTask(l)}>{t("Задача", "Task")}</button>
    <button class="sec ic" onclick={() => (view = null)} aria-label={t("Вернуться к своим вкладкам", "Back to your tabs")} title={t("К своим вкладкам", "Back to your tabs")}><Icon name="x" /></button>
  </div>
{/snippet}

{#snippet content()}
  {@const v = base.view}
  {#if v === "newtab"}
    <AsideHome {b} {t} lang={sim.lang} lanes={tasks} bind:routines bind:mode bind:askFirst think={thinkLabel} focus={!compact && !shownLane} onsearch={(q) => typed(q)} onstart={(q) => void start(q)} onopen={openTask} onall={() => (compact ? (sheet = "side") : (side = true))} onroutine={runRoutine} onnewroutine={newRoutine} ondelroutine={(r) => (routines = routines.filter((x) => x.id !== r.id))} onthink={thinkMenu} />
  {:else if v === "inner"}
    {#if page === "task"}{@const l = crew.lane(+url.slice(11))}<AsideTask lane={l} {t} {verify} askFirst={l ? !!laneAsk[l.id] : askFirst} queued={l ? queue[l.id] ?? "" : ""} onshow={(x) => showLane(x)} onfollow={follow} onarchive={archive} onaskfirst={() => { if (l) laneAsk = { ...laneAsk, [l.id]: !laneAsk[l.id] }; }} oncite={base.cite} onlink={base.link} onnew={openNew} />
    {:else if page === "activity"}<AsideActivity lanes={tasks} {t} onshow={(l) => showLane(l)} onclose={() => sim.back()} onnew={openNew} />
    {:else if page === "vault"}<AsideVault {t} lang={sim.lang} bind:agents={vaultOn} bind:logins log={vlog} {verify} onclear={() => (vlog = [])} />
    {:else if page === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />
    {:else if page === "chat"}{@const th = base.openThread}<div class="chatpg">{#if th}<AiMessages msgs={th.msgs} oncite={base.cite} onlink={base.link} name="Aside" />{/if}</div>
    {:else}<AiPages {base} page={page as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet stageView()}
  <div class="stage" bind:this={stage}>
    <div class="mine" class:hide={!!shownLane}>
      {@render content()}
      {#if base.finding}<AiFind {base} />{/if}
      {#if site && !shownLane}<AiSelect box={stage} acts={[{ icon: "chat-circle", label: t("Спросить Aside", "Ask Aside"), act: (x) => { ask = true; askSend(t(`Что значит «${x}»?`, `What does “${x}” mean?`)); } }, { icon: "magnifying-glass", label: t("Найти", "Search"), act: (x) => sim.newTab("search.ice/?q=" + encodeURIComponent(x)) }]} />{/if}
      {#if sim.status && !compact && !shownLane}<span class="status">{sim.status}</span>{/if}
    </div>
    {#each tasks as l (l.id)}<LaneView lane={l} shown={view === l.id} glow={glow} color={sim.dark ? "#3fb0ff" : "#0a99ff"} name="Aside" onblocked={() => (nudge = Date.now())} />{/each}
    {#if shownLane}{#key nudge}<div class="lanebar" class:nudge={nudge > 0}>{@render laneBar(shownLane)}</div>{/key}{/if}
  </div>
{/snippet}

{#snippet taskRows()}
  <div class="sec-h"><span>{t("Задачи", "Tasks")}</span>{#if tasks.some((l) => l.busy)}<i class="live"></i>{/if}</div>
  {#each [...tasks].reverse() as l (l.id)}
    <button class="trow" class:on={url === "about:task/" + l.id && view === null} data-state={l.state} onclick={() => openTask(l)} oncontextmenu={(e) => taskMenu(l, e)}
      onmouseenter={(e) => { if (!compact) hover = { l, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top }; }} onmouseleave={() => (hover = null)}>
      <span class="dot"></span><span class="tn">{l.name}</span><small>{stateText(l)}</small>
    </button>
  {:else}<p class="none">{t("Задач пока нет. Поручите что-нибудь на новой вкладке.", "No tasks yet. Hand one over on a new tab.")}</p>{/each}
{/snippet}

{#snippet sidebar()}
  <nav class="side" aria-label={t("Боковая панель", "Sidebar")}>
    <button class="nt" onclick={openNew}><Icon name="note-pencil" />{t("Новая задача", "New task")}<kbd>⇧⌘E</kbd></button>
    <button class="nt sm" onclick={() => base.openInner("activity")}><Icon name="browsers" />{t("Активность агентов", "Agent Activity")}{#if tasks.filter((l) => l.busy).length}<b class="cnt">{tasks.filter((l) => l.busy).length}</b>{/if}</button>
    {@render taskRows()}
    {#if layout === "ny" || compact}
      <div class="sec-h"><span>{t("Вкладки", "Tabs")}</span></div>
      <AiTabs {base} vertical groups onctx={tabMenu} onpick={() => { view = null; if (compact) sheet = ""; }} onnew={() => { view = null; sim.newTab(); }} big={compact} />
      {#if laneTabs.length}<div class="sec-h"><span>{t("Вкладки агентов", "Agent Tabs")}</span></div>{#each laneTabs as { l, x, i } (l.id + ":" + x.id)}<button class="trow agt" class:on={view === l.id && l.sim.ti === i} onclick={() => showLane(l, i)}><AiFavicon url={x.h[x.i] ?? ""} size={15} busy={x.busy} /><span class="tn">{x.title || display(x.h[x.i] ?? "", true)}</span><Icon name="speaker-slash" /></button>{/each}{/if}
    {/if}
    <span class="sp"></span>
    <button class="me" onclick={(e) => base.popFrom(e, profile)} aria-label={t("Профиль и меню", "Profile and menu")}><span class="av"><Icon name="user" /></span><span>{t("Личный", "Personal")}</span><small>Free</small><Icon name="caret-up" /></button>
  </nav>
{/snippet}

{#snippet askPanel()}
  <aside class="askp" aria-label="Ask Aside">
    <header><b>Ask Aside</b><button class="ib" disabled={!ath?.msgs.length && !askTasks.length} onclick={() => { askId = ""; askTasks = []; }} aria-label={t("Новый чат", "New chat")} title={t("Новый чат", "New chat")}><Icon name="plus" /></button><button class="ib" onclick={() => (ask = false)} aria-label={t("Закрыть Ask Aside", "Close Ask Aside")}><Icon name="x" /></button></header>
    <div class="askc">
      {#if ath?.msgs.length}<AiMessages msgs={ath.msgs} oncite={base.cite} onlink={base.link} name="Aside" />{/if}
      {#each askTasks as id (id)}{@const l = crew.lane(id)}{#if l}<div class="atask">{#if l.run}<AiRun run={l.run} onstop={() => l.stop()} oncite={base.cite} onlink={base.link} />{/if}<AsideAsk lane={l} {t} {verify} small onshow={() => showLane(l)} /><button class="lnk" onclick={() => showLane(l)}><Icon name="browsers" />{t("Смотреть вкладку агента", "Watch the agent tab")}</button></div>{/if}{/each}
      {#if !ath?.msgs.length && !askTasks.length}<div class="tips">{#each [t("Кратко перескажи эту страницу", "Summarize this page"), t("Что я читал недавно?", "What did I read recently?"), t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook")] as q (q)}<button onclick={() => askSend(q)}><Icon name={isGoal(q) ? "note-pencil" : "chat-circle"} />{q}</button>{/each}</div>{/if}
    </div>
    <div class="askin">
      {#if site && withPage}<button class="pchip" onclick={() => (withPage = false)} aria-label={t("Убрать страницу из контекста", "Remove the page from context")}><AiFavicon {url} size={14} /><span>{sim.tab?.title} · {hostOf(url)}</span><Icon name="x" /></button>
      {:else if site}<button class="pchip off" onclick={() => (withPage = true)}><Icon name="plus" /><span>{t("Добавить эту страницу", "Add this page")}</span></button>{/if}
      <AiComposer {base} bind:value={askText} bind:ctx={askCtx} placeholder={t("Спросите или поручите. Скажите, где остановиться.", "Ask, or hand over a task. Say where to stop.")} onsend={askSend} sendIcon="arrow-up" />
    </div>
  </aside>
{/snippet}

{#snippet omnibox()}
  <AiOmni bind:this={omni} {shown} edit={shownLane ? display(shownLane.url, false) : site ? sim.displayUrl(false) : ""} placeholder={t("Искать в Ледорубе или ввести адрес", "Search Icepick or type a URL")} label={t("Адрес и поиск", "Address and search")} rows={rowsOf} onsubmit={typed} progress={cs.tab?.busy ? cs.tab.progress : null}>
    {#snippet lead()}<span class="olead">{#if shownLane}<Icon name="sparkle" />{:else}<Icon name={site ? "lock-simple" : "magnifying-glass"} />{/if}</span>{/snippet}
    {#snippet trail()}{#if site && !shownLane}<button type="button" class="ob" class:lit={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} onclick={() => base.bookmark()} aria-label={t("Закладка", "Bookmark")}><Icon name="star" /></button>{/if}{/snippet}
  </AiOmni>
{/snippet}

{#snippet agentTabsPop()}
  <div class="atp" role="menu">
    <header><b>{t("Вкладки агентов", "Agent Tabs")}</b><button class="ib" onclick={() => { agentTabsOpen = false; sheet = ""; view = null; base.openInner("activity"); }} aria-label={t("Смотреть все сразу", "Watch them all at once")} title={t("Активность агентов", "Agent Activity")}><Icon name="arrows-out" /></button></header>
    {#each laneTabs as { l, x, i } (l.id + ":" + x.id)}<button role="menuitem" onclick={() => showLane(l, i)}><AiFavicon url={x.h[x.i] ?? ""} size={16} busy={x.busy} /><span>{x.title || display(x.h[x.i] ?? "", true)}</span><small>{l.name}</small></button>
    {:else}<p>{t("Агенты пока не открывали вкладок.", "Agents have not opened any tabs yet.")}</p>{/each}
  </div>
{/snippet}

<div class="as {base.extClass}" class:dark={sim.dark} class:compact class:ny={layout === "ny"} class:laned={!!shownLane} bind:this={base.root}>
  {#if compact}
    <div class="ph">
      <div class="pt"><button class="ib" onclick={() => (sheet = "side")} aria-label={t("Задачи и вкладки", "Tasks and tabs")}><Icon name="sidebar-simple" />{#if crew.waiting.length}<i class="bdg"></i>{/if}</button>{@render omnibox()}<button class="ib acc" onclick={() => (ask = true)} aria-label="Ask Aside"><Icon name="chat-circle" /></button></div>
      {@render stageView()}
      <nav class="pb">
        <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={openNew} aria-label={t("Новая задача", "New task")}><Icon name="note-pencil" /></button>
        <button class="ib" onclick={() => (sheet = "tabs")} aria-label={t(`Вкладки: ${sim.tabs.length}`, `Tabs: ${sim.tabs.length}`)}><span class="cnt2">{sim.tabs.length}</span></button>
        <button class="ib" onclick={() => (sheet = "agents")} aria-label={t("Вкладки агентов", "Agent Tabs")}><Icon name="browsers" />{#if laneTabs.length}<i class="bdg n">{laneTabs.length}</i>{/if}</button>
        <button class="ib" onclick={(e) => base.popFrom(e, profile, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button>
      </nav>
      {#if sheet === "side"}<div class="sheet"><header class="sh"><b>Aside</b><button class="ib" onclick={() => (sheet = "")} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header>{@render sidebar()}</div>{/if}
      {#if sheet === "agents"}<div class="sheet"><header class="sh"><b>{t("Вкладки агентов", "Agent Tabs")}</b><button class="ib" onclick={() => (sheet = "")} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header>{@render agentTabsPop()}</div>{/if}
      {#if sheet === "tabs"}<AiSwitcher {base} onclose={() => (sheet = "")} onnew={() => { view = null; sim.newTab(); sheet = ""; }} />{/if}
      {#if ask}<div class="sheet">{@render askPanel()}</div>{/if}
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      {#if layout === "sf"}
        <div class="strip">
          <WkLights {sim} win={base.win} size={12} />
          <button class="ib" onclick={() => (side = !side)} aria-pressed={side} aria-label={t("Боковая панель (⌘S)", "Sidebar (⌘S)")} title={t("Боковая панель (⌘S)", "Sidebar (⌘S)")}><Icon name="sidebar-simple" /></button>
          <AiTabs {base} groups onctx={tabMenu} onpick={() => (view = null)} onnew={() => { view = null; sim.newTab(); }} />
          {#if laneTabs.length}<div class="agt-g" role="group" aria-label={t("Вкладки агентов", "Agent Tabs")}><span class="agt-n">Aside</span>{#each tasks.filter((l) => l.sim.tabs.length && isSite(l.url)) as l (l.id)}<button class="agt-t" class:on={view === l.id} onclick={() => showLane(l)} title={l.title}><AiFavicon url={l.url} size={14} busy={l.sim.tab?.busy} /><span>{l.title}</span>{#if l.busy}<i class="dot" data-s={l.state}></i>{/if}</button>{/each}</div>{/if}
          <span class="grow"></span>
          {#if laneTabs.length}<button class="agtb" class:on={agentTabsOpen} onclick={() => (agentTabsOpen = !agentTabsOpen)} aria-expanded={agentTabsOpen}><Icon name="browsers" />{t("Вкладки агентов", "Agent Tabs")}{#if crew.waiting.length}<i class="bdg"></i>{/if}</button>{/if}
          <button class="me2" onclick={(e) => base.popFrom(e, profile, true)} aria-label={t("Профиль и меню", "Profile and menu")}><span class="av"><Icon name="user" /></span><Icon name="caret-down" size="10px" /></button>
        </div>
      {/if}
      {#if page !== "task" || shownLane}
        <div class="tool">
          {#if layout === "ny"}<WkLights {sim} win={base.win} size={12} /><button class="ib" onclick={() => (side = !side)} aria-pressed={side} aria-label={t("Боковая панель (⌘S)", "Sidebar (⌘S)")}><Icon name="sidebar-simple" /></button><button class="ib" onclick={openNew} aria-label={t("Новая задача", "New task")} title={t("Новая задача (⇧⌘E)", "New task (⇧⌘E)")}><Icon name="note-pencil" /></button>{/if}
          <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
          <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
          <button class="ib" onclick={() => (cs.tab?.busy ? cs.stop() : cs.reload())} aria-label={cs.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={cs.tab?.busy ? "x" : "arrow-clockwise"} /></button>
          {@render omnibox()}
          <button class="ib" class:lit={page === "vault"} onclick={() => { view = null; base.openInner("vault"); }} aria-label="Aside Vault" title="Aside Vault"><Icon name="lock-key" /></button>
          <button class="ib" onclick={(e) => base.popFrom(e, extMenu, true)} aria-label={t("Расширения", "Extensions")} title={t("Расширения", "Extensions")}><Icon name="puzzle-piece" /></button>
          {#if layout === "ny" && laneTabs.length}<button class="agtb" class:on={agentTabsOpen} onclick={() => (agentTabsOpen = !agentTabsOpen)} aria-expanded={agentTabsOpen}><Icon name="browsers" />{#if crew.waiting.length}<i class="bdg"></i>{/if}</button>{/if}
          <button class="askb" class:on={ask} aria-pressed={ask} onclick={() => (ask = !ask)} title="Ask Aside (⌘E)">Ask Aside</button>
        </div>
      {:else}
        <div class="quiet">{#if layout === "ny"}<WkLights {sim} win={base.win} size={12} /><button class="ib" onclick={() => (side = !side)} aria-pressed={side} aria-label={t("Боковая панель (⌘S)", "Sidebar (⌘S)")}><Icon name="sidebar-simple" /></button>{/if}</div>
      {/if}
      <div class="body">
        {#if side || layout === "ny"}{@render sidebar()}{/if}
        {@render stageView()}
        {#if ask}{@render askPanel()}{/if}
      </div>
      {#if agentTabsOpen}<div class="atp-w">{@render agentTabsPop()}</div>{/if}
      {#if hover}<div class="hov" style:top="{Math.max(90, hover.y - (base.root?.getBoundingClientRect().top ?? 0) - 20)}px"><LanePreview sim={hover.l.sim} scale={0.26} /><small>{hover.l.title}</small></div>{/if}
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if verifying}
    <div class="tid-w"><div class="tid" role="dialog" aria-label="Touch ID">
      <span class="fp" class:scan={verifying.scanning}><Icon name="fingerprint" size="44px" /></span>
      <b>Aside Vault</b><p>{t(`Aside хочет ${verifying.what}.`, `Aside wants to ${verifying.what}.`)}</p>
      <button class="p" onclick={() => endVerify(true)} disabled={verifying.scanning}>{verifying.scanning ? t("Проверяю...", "Checking...") : t("Touch ID", "Use Touch ID")}</button><button onclick={() => endVerify(false)} disabled={verifying.scanning}>{t("Отмена", "Cancel")}</button>
    </div></div>
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Aside" />
</div>

<style>
  .as { --ai-ink: #1d1d1f; --ai-muted: #6e6e73; --ai-acc: #0a99ff; --ai-acc-ink: #fff; --ai-line: #e4e4e2; --ai-hov: rgba(0, 0, 0, .05); --ai-chip: #efefed; --ai-chip-ink: #3a3a3c; --ai-card: #f6f6f5; --ai-pop: #fff; --ai-page: #fff; --frame: #f2f2f1; --dlg-accent: #0a99ff; --am-hi: #0a99ff;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; container-type: inline-size; }
  .dark { --ai-ink: #ececec; --ai-muted: #9a9a9e; --ai-acc: #3fb0ff; --ai-acc-ink: #04253a; --ai-line: #333336; --ai-hov: rgba(255, 255, 255, .07); --ai-chip: #2c2c2f; --ai-chip-ink: #d0d0d4; --ai-card: #1f1f21; --ai-pop: #252527; --ai-page: #1b1b1d; --frame: #141416; --dlg-bg: #252527; --dlg-ink: #ececec; --am-bg: rgba(37, 37, 39, .96); --am-ink: #ececec; --dlg-accent: #2a8fd6; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--frame); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .strip { flex: none; height: 40px; display: flex; align-items: center; gap: 6px; padding: 0 10px 0 13px; --tb-h: 30px; --tb-w: 210px; --tb-r: 9px; --tb-on: var(--ai-pop); --tb-shadow: 0 0 0 .5px var(--ai-line), 0 1px 2px rgba(0, 0, 0, .06); --tb-hov: var(--ai-hov); }
  .strip :global(.lights) { margin-right: 4px; } .grow { flex: 1; }
  .laned .strip :global(.tb-t.on) { background: none; box-shadow: none; }
  .agt-g { flex: 0 1 auto; display: flex; align-items: center; gap: 3px; min-width: 0; height: 30px; padding: 0 3px 0 4px; border-radius: 10px; background: color-mix(in srgb, var(--ai-acc) 12%, transparent); overflow: hidden; }
  .agt-n { flex: none; padding: 2px 8px; border-radius: 7px; background: var(--ai-acc); color: #fff; font-size: 11.5px; font-weight: 600; }
  .agt-t { display: flex; align-items: center; gap: 6px; max-width: 150px; min-width: 0; height: 26px; padding: 0 8px; border: 0; border-radius: 8px; background: none; cursor: pointer; } .agt-t span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .agt-t.on { background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line); } .agt-t:hover:not(.on) { background: var(--ai-hov); }
  .agt-t .dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--ai-acc); } .agt-t .dot[data-s="need"], .agt-t .dot[data-s="ask"] { background: #e5a50a; }
  .agtb { position: relative; display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 11px; border: 0; border-radius: 9px; background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line); cursor: pointer; white-space: nowrap; } .agtb.on { background: var(--ai-chip); }
  .bdg { position: absolute; top: 3px; right: 3px; width: 8px; height: 8px; border-radius: 50%; background: #e5a50a; box-shadow: 0 0 0 2px var(--frame); } .bdg.n { width: auto; min-width: 16px; height: 16px; top: 1px; right: 1px; padding: 0 4px; font: 600 10px/16px inherit; font-style: normal; color: #fff; background: var(--ai-acc); }
  .me2 { display: flex; align-items: center; gap: 3px; height: 30px; padding: 0 4px; border: 0; border-radius: 999px; background: none; cursor: pointer; } .av { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 50%; background: var(--ai-ink); color: var(--ai-page); font-size: 14px; flex: none; }
  .tool, .quiet { flex: none; display: flex; align-items: center; gap: 3px; height: 42px; padding: 0 10px; --om-h: 32px; --om-r: 10px; --om-bg: var(--ai-pop); --om-sh: 0 0 0 .5px var(--ai-line); } .quiet { height: 14px; } .ny .quiet { height: 40px; } .ny .tool :global(.lights) { margin: 0 6px 0 3px; }
  .tool :global(.aio) { margin: 0 6px; font-size: 13.5px; }
  .olead { width: 22px; display: grid; place-items: center; color: var(--ai-muted); }
  .ib { position: relative; width: 31px; height: 31px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: none; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--ai-hov); } .ib:disabled { opacity: .3; cursor: default; } .ib.lit { color: var(--ai-acc); }
  .ob { width: 25px; height: 25px; flex: none; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--ai-muted); cursor: pointer; } .ob.lit { color: var(--ai-acc); }
  .askb { flex: none; height: 30px; margin-left: 4px; padding: 0 13px; border: 0; border-radius: 9px; background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line); font-weight: 500; cursor: pointer; white-space: nowrap; } .askb.on { background: var(--ai-acc); color: var(--ai-acc-ink); box-shadow: none; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; gap: 0; padding: 0 8px 8px; }
  .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; border-radius: 10px; background: var(--ai-page); box-shadow: 0 0 0 .5px var(--ai-line), 0 1px 3px rgba(0, 0, 0, .06); }
  .mine { position: absolute; inset: 0; } .mine.hide { visibility: hidden; }
  .blank { height: 100%; background: var(--ai-page); } .chatpg { height: 100%; overflow: auto; padding: 24px; background: var(--ai-page); user-select: text; -webkit-user-select: text; }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 4px 10px; border-radius: 0 7px 0 0; background: var(--ai-card); color: var(--ai-muted); box-shadow: 0 0 0 1px var(--ai-line); font-size: 11.5px; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .side { flex: none; width: 236px; display: flex; flex-direction: column; gap: 2px; padding: 4px 8px 4px 2px; overflow: auto; --tb-vh: 32px; --tb-on: var(--ai-pop); --tb-shadow: 0 0 0 .5px var(--ai-line); --tb-hov: var(--ai-hov); }
  .nt { display: flex; align-items: center; gap: 9px; min-height: 34px; padding: 0 10px; border: 0; border-radius: 9px; background: none; text-align: left; cursor: pointer; } .nt:hover { background: var(--ai-hov); } .nt kbd { margin-left: auto; color: var(--ai-muted); font: inherit; font-size: 11px; } .nt.sm { color: var(--ai-muted); } .cnt { margin-left: auto; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--ai-acc); color: #fff; font-size: 11px; line-height: 18px; text-align: center; }
  .sec-h { display: flex; align-items: center; gap: 6px; margin: 12px 10px 4px; color: var(--ai-muted); font-size: 11.5px; font-weight: 600; } .live { width: 6px; height: 6px; border-radius: 50%; background: var(--ai-acc); animation: pulse 1.4s ease-in-out infinite; } @keyframes pulse { 50% { opacity: .3; } }
  .trow { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 10px; border: 0; border-radius: 9px; background: none; text-align: left; cursor: pointer; } .trow:hover { background: var(--ai-hov); } .trow.on { background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line); }
  .trow .tn { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .trow small { color: var(--ai-muted); white-space: nowrap; }
  .trow .dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #a1a1a6; } .trow[data-state="run"] .dot { background: var(--ai-acc); animation: pulse 1.4s infinite; } .trow[data-state="need"] .dot, .trow[data-state="ask"] .dot, .trow[data-state="you"] .dot { background: #e5a50a; } .trow[data-state="done"] .dot { background: #22a06b; } .trow[data-state="fail"] .dot { background: #d14343; }
  .trow.agt { color: var(--ai-ink); } .trow.agt :global(svg:last-child) { color: var(--ai-muted); font-size: 12px; }
  .none { margin: 2px 10px; color: var(--ai-muted); font-size: 12px; } .sp { flex: 1; }
  .me { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 8px; border: 0; border-radius: 10px; background: none; cursor: pointer; } .me:hover { background: var(--ai-hov); } .me small { margin-left: auto; padding: 1px 7px; border-radius: 6px; background: var(--ai-chip); color: var(--ai-muted); }

  .askp { flex: none; width: min(370px, 42%); margin-left: 8px; display: flex; flex-direction: column; border-radius: 10px; background: var(--ai-page); box-shadow: 0 0 0 .5px var(--ai-line); overflow: hidden; animation: sl .18s ease-out; } @keyframes sl { from { transform: translateX(30px); opacity: 0; } }
  .askp header { flex: none; display: flex; align-items: center; gap: 2px; height: 44px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--ai-line); } .askp header b { flex: 1; font-size: 14px; }
  .askc { flex: 1; min-height: 0; overflow: auto; padding: 14px; display: grid; align-content: start; gap: 12px; user-select: text; -webkit-user-select: text; }
  .atask { display: grid; gap: 8px; } .lnk { justify-self: start; display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 8px; background: var(--ai-chip); cursor: pointer; }
  .tips { display: grid; gap: 7px; } .tips button { display: flex; align-items: center; gap: 9px; min-height: 40px; padding: 8px 12px; border: 1px solid var(--ai-line); border-radius: 11px; background: var(--ai-pop); text-align: left; cursor: pointer; } .tips button :global(svg) { color: var(--ai-acc); } .tips button:hover { border-color: var(--ai-acc); }
  .askin { flex: none; padding: 8px 10px 10px; --cp-r: 14px; --cp-sr: 9px; }
  .pchip { display: flex; align-items: center; gap: 7px; max-width: 100%; height: 28px; margin-bottom: 6px; padding: 0 9px; border: 0; border-radius: 8px; background: var(--ai-chip); color: var(--ai-muted); font-size: 12px; cursor: pointer; } .pchip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pchip.off { background: none; box-shadow: inset 0 0 0 1px var(--ai-line); }

  .lanebar { position: absolute; left: 0; right: 0; bottom: 16px; z-index: 40; display: grid; justify-items: center; gap: 10px; padding: 0 12px; pointer-events: none; } .lanebar > :global(*) { pointer-events: auto; }
  .lanebar.nudge .pill { animation: nd .4s; } @keyframes nd { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
  .lane-ask { width: min(420px, 100%); }
  .pill { display: flex; align-items: center; gap: 8px; max-width: 100%; min-height: 44px; padding: 5px 6px 5px 10px; border-radius: 14px; background: rgba(24, 24, 27, .9); color: #fff; box-shadow: 0 14px 34px -10px rgba(0, 0, 0, .6); backdrop-filter: blur(14px); }
  .pill.need { box-shadow: 0 0 0 2px #e5a50a, 0 14px 34px -10px rgba(0, 0, 0, .6); } .pill.you { box-shadow: 0 0 0 2px #22a06b, 0 14px 34px -10px rgba(0, 0, 0, .6); }
  .pill :global(.pl-mk) { --s: 22px; } .pill span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill button { flex: none; height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: #fff; color: #18181b; font-weight: 600; cursor: pointer; } .pill .sec { background: rgba(255, 255, 255, .14); color: #fff; font-weight: 500; } .pill .ic { width: 32px; padding: 0; display: grid; place-items: center; }

  .atp-w { position: absolute; top: 44px; right: 54px; z-index: 85; }
  .ny .atp-w { top: 44px; right: 110px; }
  .atp { width: 330px; max-height: 360px; overflow: auto; padding: 6px; border-radius: 14px; background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line), 0 18px 44px -14px rgba(0, 0, 0, .45); }
  .atp header { display: flex; align-items: center; justify-content: space-between; padding: 4px 4px 6px 10px; font-size: 14px; }
  .atp button[role="menuitem"] { width: 100%; display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 9px; min-height: 38px; padding: 4px 10px; border: 0; border-radius: 9px; background: none; text-align: left; cursor: pointer; } .atp button[role="menuitem"]:hover { background: var(--ai-hov); }
  .atp button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .atp button small { grid-column: 2; color: var(--ai-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .atp p { margin: 6px 10px 10px; color: var(--ai-muted); }
  .hov { position: absolute; left: 250px; z-index: 84; width: 260px; padding: 6px; border-radius: 12px; background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--ai-line), 0 16px 40px -14px rgba(0, 0, 0, .45); pointer-events: none; } .hov :global(.lp) { height: 150px; border-radius: 8px; } .hov small { display: block; margin: 5px 4px 0; color: var(--ai-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tid-w { position: absolute; inset: 0; z-index: 120; display: grid; place-items: center; background: rgba(0, 0, 0, .25); }
  .tid { width: min(300px, calc(100% - 32px)); display: grid; justify-items: center; gap: 8px; padding: 22px 20px 16px; border-radius: 16px; background: var(--ai-pop); box-shadow: 0 30px 70px -20px rgba(0, 0, 0, .6); text-align: center; }
  .tid p { margin: 0 0 6px; color: var(--ai-muted); } .tid button { width: 100%; min-height: 36px; border: 0; border-radius: 9px; background: var(--ai-chip); cursor: pointer; } .tid .p { background: var(--ai-acc); color: #fff; font-weight: 600; }
  .fp { color: #ff375f; } .fp.scan { animation: pulse .5s ease-in-out infinite; }
  .toast { position: absolute; left: 50%; top: 92px; transform: translateX(-50%); z-index: 110; padding: 10px 17px; border-radius: 10px; background: #1d1d1f; color: #fff; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }

  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--frame); }
  .pt { flex: none; display: flex; align-items: center; gap: 6px; padding: calc(6px + env(safe-area-inset-top)) 8px 6px; --om-h: 44px; --om-r: 13px; --om-bg: var(--ai-pop); --om-sh: 0 0 0 .5px var(--ai-line); font-size: 16px; } .pt :global(.aio) { flex: 1; min-width: 0; }
  .ph .stage { border-radius: 0; box-shadow: none; }
  .pb { flex: none; display: flex; justify-content: space-between; padding: 5px 10px calc(5px + env(safe-area-inset-bottom)); border-top: 1px solid var(--ai-line); }
  .compact .ib { width: 46px; height: 44px; font-size: 21px; } .compact .ib.acc { color: var(--ai-acc); } .cnt2 { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font-size: 12px; font-weight: 700; }
  .compact .pt :global(.aio-d) { top: calc(100% + 6px); left: -50px; right: -50px; max-height: 50vh; }
  .sheet { position: absolute; inset: 0; z-index: 60; display: flex; flex-direction: column; background: var(--ai-page); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } }
  .sh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 16px; font-size: 16px; }
  .sheet .side { width: auto; flex: 1; padding: 4px 10px calc(10px + env(safe-area-inset-bottom)); } .sheet .askp { width: 100%; margin: 0; border-radius: 0; box-shadow: none; flex: 1; } .sheet .atp { width: auto; max-height: none; box-shadow: none; flex: 1; }
  .compact .nt, .compact .trow, .compact .me, .compact .atp button[role="menuitem"] { min-height: 46px; font-size: 15px; } .compact .pill button { height: 40px; } .compact .pill .ic { width: 40px; } .compact .pill { flex-wrap: wrap; justify-content: center; } .compact .pill span { flex: 1 1 100%; white-space: normal; text-align: center; }
  .compact .tips button, .compact .lnk, .compact .pchip { min-height: 44px; } .compact .tid button { min-height: 44px; } .compact .toast { top: 70px; }
  @media (prefers-reduced-motion: reduce) { .askp, .sheet, .lanebar.nudge .pill { animation: none; } .win { transition: none; } .live, .trow .dot, .fp.scan { animation: none; } }
</style>
