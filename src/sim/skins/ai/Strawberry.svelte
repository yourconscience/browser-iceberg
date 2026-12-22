<!--
  Strawberry 1.0 (Strawberry Browser Inc., Stockholm), macOS, December 2026. A Chromium window whose
  web apps sit as pinned tabs at the left of the strip and whose new tab belongs to the companions:
  AI teammates with names, faces and jobs. You pick one, hand it work, and it answers from your tabs
  or takes over the browser, pausing for your yes before it posts anything. Routines repeat a job on
  a schedule, Apps decide which sites companions may use, and every job spends credits.
-->
<script lang="ts">
  import "./shared/ai.css";
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import { seedTab } from "$sim/skins/ios/parts/phone.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, urlOf, isSite, hostOf, inner, isGoal, type Thread } from "./shared/base.svelte";
  import AiTabs from "./shared/AiTabs.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiComposer, { type Skill } from "./shared/AiComposer.svelte";
  import AiMessages from "./shared/AiMessages.svelte";
  import AiCursor from "./shared/AiCursor.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import AiSwitcher from "./shared/AiSwitcher.svelte";
  import { ago } from "./shared/util";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = {
    newtab: ["Новая вкладка", "New Tab", "chat-circle"], chat: ["Чат", "Chat", "chat-circle"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"],
    extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"], routines: ["Рутины", "Routines", "clock"], meetings: ["Встречи", "Meetings", "video-camera"], apps: ["Приложения", "Apps", "squares-four"],
  };

  // ---------- companions ----------
  interface Mate { id: string; name: string; job: [string, string]; hair: string; skin: string; suit: string; asks: [string, string][] }
  const MATES: Mate[] = [
    { id: "gary", name: "Growth Gary", job: ["Рост", "Growth"], hair: "#3f6f63", skin: "#a9c9b8", suit: "#5f8f80", asks: [["Найди статью про Netscape", "Find the encyclopedia article on Netscape"], ["Открой во вкладках всё про Opera", "Open everything about Opera in tabs"]] },
    { id: "sally", name: "Sales Sally", job: ["Продажи", "Sales"], hair: "#6d4fa8", skin: "#b9a9dc", suit: "#5b4a8c", asks: [["Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"], ["Сравни Firefox и Chrome", "Compare Firefox and Chrome"]] },
    { id: "theo", name: "Talent Theo", job: ["Найм", "Talent"], hair: "#456a86", skin: "#a8c1d2", suit: "#557a96", asks: [["Кто сделал Mosaic?", "Who made Mosaic?"], ["Найди статью про Konqueror", "Find the encyclopedia article on Konqueror"]] },
    { id: "cora", name: "Consulting Cora", job: ["Консалтинг", "Consulting"], hair: "#8a4b4b", skin: "#d6b0a8", suit: "#9a6060", asks: [["Что писали в новостях в 1995 году?", "What was in the news in 1995?"], ["Сравни Safari и Opera", "Compare Safari and Opera"]] },
  ];
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let mateId = $state(g("mate", "gary"));
  let hired = $state<string[]>(g("hired", ["gary", "sally", "theo"]));
  let credits = $state(g("credits", 500));
  let asksFirst = $state(g("asksFirst", true));
  interface Routine { id: string; what: [string, string]; when: [string, string]; on: boolean; last: number }
  let routines = $state<Routine[]>(g("routines", [
    { id: "r1", what: ["Что писали в новостях в 1995 году?", "What was in the news in 1995?"], when: ["Каждое утро в 9:00", "Every morning at 9:00"], on: true, last: 0 },
    { id: "r2", what: ["Сравни Firefox и Chrome", "Compare Firefox and Chrome"], when: ["По понедельникам", "Every Monday"], on: false, last: 0 },
  ]));
  $effect(() => { sim.setState("mate", mateId); sim.setState("hired", $state.snapshot(hired)); sim.setState("credits", credits); sim.setState("asksFirst", asksFirst); sim.setState("routines", $state.snapshot(routines)); });
  const mate = $derived(MATES.find((m) => m.id === mateId) ?? MATES[0]);
  const team = $derived(MATES.filter((m) => hired.includes(m.id)));

  // Web apps as pinned tabs, as Strawberry sets them up after an import.
  let seeded = false;
  $effect(() => {
    if (seeded || !sim.tabs.length) return;
    seeded = true;
    untrack(() => {
      if (sim.tabs.some((x) => x.pinned)) return;
      const pins = ["news.ice/", "wiki.ice/", "market.ice/"].map((u) => Object.assign(seedTab(sim, u), { pinned: true }));
      sim.tabs = [...pins, ...sim.tabs];
      sim.ti += pins.length;
    });
  });

  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const openTh = $derived(base.openThread);
  const working = $derived(base.agent.busy);
  const SKILLS = $derived<Skill[]>([
    { id: "sum", name: t("Кратко о странице", "Summarize page"), text: t("Кратко перескажи эту страницу", "Summarize this page"), icon: "article" },
    { id: "cmp", name: t("Сравнить", "Compare"), text: t("Сравни Firefox и Chrome", "Compare Firefox and Chrome"), icon: "columns" },
    { id: "news", name: t("Утренняя сводка", "Morning brief"), text: t("Что писали в новостях в 1995 году?", "What was in the news in 1995?"), icon: "newspaper" },
  ]);

  // ---------- the side chat: the companion next to the page ----------
  let side = $state(false);
  let sideId = $state("");
  let ask = $state(""), home = $state(""), follow = $state("");
  const sth = $derived(base.thread(sideId));
  function sideThread(): Thread { const have = base.thread(sideId); if (have) return have; const n = base.start(""); sideId = n.id; return n; }
  function spend(n: number) {
    if (credits < n) { base.say(t("Кредиты кончились до следующего месяца", "Out of credits until next month")); return false; }
    credits -= n;
    return true;
  }
  /** Work in the browser: anything that posts or sends waits for a yes first. */
  function act(th: Thread, goal: string) {
    const go = () => { if (!spend(20)) return; if (!compact) side = true; base.act(th, goal).then(() => { if (compact) side = true; }); };
    if (asksFirst && /sign|распиш|post|отправ/i.test(goal)) sim.confirm(t(`${mate.name} хочет оставить запись в гостевой книге Пингвина. Разрешить?`, `${mate.name} wants to post in Penguin's guestbook. Allow it?`), go, { title: t("Нужно ваше согласие", "Needs your approval") });
    else go();
  }
  function talk(th: Thread, q: string, ids: number[] = []) {
    if (isGoal(q)) { if (compact) side = false; act(th, q); return; }
    if (!spend(5)) return;
    base.ask(th, q, { docs: base.docs(ids), ctx: base.titles(ids) });
  }
  function fromSide(q: string) { talk(sideThread(), q, site ? [sim.tab.id] : []); }
  function fromHome(q: string) {
    const n = normalize(q);
    if (n && !n.startsWith("search.ice/?q=") && !isGoal(q)) { sim.go(n); return; }
    const th = base.start(isGoal(q) ? q : "");
    if (isGoal(q)) { sideId = th.id; act(th, q); return; }
    sim.go(th.url);
    talk(th, q);
  }
  function skill(s: Skill, rest: string, th?: Thread) {
    const q = [s.text, rest].filter(Boolean).join(" ");
    const target = th ?? sideThread();
    if (s.id === "sum") { if (!site) { base.say(t("Откройте страницу, и я её перескажу", "Open a page and I will summarize it")); return; } side = true; if (spend(5)) base.ask(target, q, { docs: base.docs([sim.tab.id]), ctx: base.titles([sim.tab.id]), ops: ["summary"], skill: s.name }); return; }
    if (th) talk(th, q); else { side = true; talk(target, q); }
  }
  function runRoutine(r: Routine) {
    r.last = Date.now();
    const th = base.start(t(r.what[0], r.what[1]));
    if (isGoal(t(r.what[0], r.what[1]))) { sideId = th.id; act(th, t(r.what[0], r.what[1])); return; }
    sim.newTab(th.url);
    talk(th, t(r.what[0], r.what[1]));
  }
  function typed(q: string) {
    const n = normalize(q);
    if (n && !n.startsWith("search.ice/?q=")) sim.go(n);
    else sim.go("search.ice/?q=" + encodeURIComponent(q));
  }
  const rowsOf = (q: string) => base.rows(q, { ask: (x) => fromHome(x), askLabel: t(`Спросить ${mate.name}`, `Ask ${mate.name}`), askIcon: "chat-circle", go: (u) => sim.go(u) });
  let omni = $state<{ focus: () => void }>();
  const shown = $derived(site ? sim.displayUrl(true) : openTh ? openTh.title : url === "newtab" ? "" : "strawberry://" + inner(url));
  let over = $state(false);
  let stage = $state<HTMLElement>();

  const plans: [string, string, string][] = [["Free", "$0", "500"], ["Intern", "$20", "6,000"], ["Part-time", "$85", "25,000"], ["Full-time", "$250", "75,000"]];
  const settings = $derived<SetSection[]>([
    { id: "mates", icon: "users", title: t("Коллеги", "Companions"), items: [
      { k: "list", label: t("Нанятые", "Hired"), text: t("Каждый коллега помнит свою работу и ваши привычки.", "Each companion remembers its job and your habits."), rows: MATES.map((m) => ({ t: m.name, s: t(m.job[0], m.job[1]), btn: hired.includes(m.id) ? t("Уволить", "Let go") : t("Нанять", "Hire"), act: () => hire(m.id) })), none: "" },
      { k: "toggle", label: t("Спрашивать перед публикацией", "Ask before posting"), text: t("Коллега останавливается и ждёт вашего «да», прежде чем что-то отправить или опубликовать.", "A companion stops and waits for your yes before it sends or posts anything."), on: asksFirst, set: (v) => (asksFirst = v) },
      { k: "list", label: t("Журнал работы", "Work log"), rows: [...base.log].reverse().slice(0, 8).map((x) => ({ t: x.goal, s: `${ago(Date.now() - x.at, sim.lang)} ${t("назад", "ago")} · ${x.steps.join(" → ")}` })), none: t("Коллеги ещё ничего не делали.", "Your companions have not done anything yet.") },
    ] },
    { id: "plan", icon: "coins", title: t("Тариф", "Plan"), items: [
      { k: "list", label: t(`Кредиты: ${credits} из 500`, `Credits: ${credits} of 500`), text: t("Обычный сёрфинг кредитов не тратит. Вопрос стоит 5, работа в браузере 20. Кредиты пополняются раз в месяц.", "Regular browsing uses no credits. A question costs 5, work in the browser 20. Credits fill up once a month."), rows: plans.map(([n, p, c]) => ({ t: n, s: t(`${p} в месяц · ${c} кредитов`, `${p} a month · ${c} credits`) })), none: "" },
      { k: "btn", label: t("Новый месяц", "A new month"), text: t("Перемотать к пополнению кредитов.", "Skip ahead to the monthly refill."), btn: t("Пополнить", "Refill"), disabled: credits === 500, act: () => { credits = 500; base.say(t("Кредитов снова 500", "Back to 500 credits")); } },
    ] },
  ]);
  function hire(id: string) {
    if (hired.includes(id)) { if (hired.length === 1) { base.say(t("Хотя бы один коллега должен остаться", "Keep at least one companion")); return; } hired = hired.filter((x) => x !== id); if (mateId === id) mateId = hired[0]; }
    else { hired = [...hired, id]; mateId = id; base.say(t(`${MATES.find((m) => m.id === id)!.name} в команде`, `${MATES.find((m) => m.id === id)!.name} joined the team`)); }
  }
  const sites = ["news.ice", "wiki.ice", "market.ice", "penguin.ice", "search.ice"];
  const mainMenu = $derived<AItem[]>([
    { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => sim.newTab() },
    { label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { sep: true },
    { label: t("Рутины", "Routines"), icon: "clock", act: () => base.openInner("routines") },
    { label: t("Приложения", "Apps"), icon: "squares-four", act: () => base.openInner("apps") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => base.openInner("history") },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => base.openInner("bookmarks") },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => base.openInner("downloads") },
    { sep: true },
    { label: t("Найти на странице", "Find in Page"), icon: "magnifying-glass", disabled: !site, act: () => base.find() },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => base.openInner("settings") },
    { label: t("Strawberry на айсберге", "Strawberry on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const mateMenu = $derived<AItem[]>([...team.map((m) => ({ label: m.name, icon: "user", checked: m.id === mateId, act: () => (mateId = m.id) })), { sep: true }, { label: t("Нанять коллегу...", "Hire a companion..."), icon: "plus", act: () => base.openInner("settings") }]);

  base.keys({
    omni: () => omni?.focus(),
    esc: () => { if (over) { over = false; return true; } if (side && !working) { side = false; return true; } return false; },
    extra: (e) => { if (e.code === "KeyJ") { side = !side; return true; } return false; },
  });
</script>

{#snippet face(m: Mate, size: number)}
  <svg class="face" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="40" width="32" height="24" rx="10" fill={m.suit} /><circle cx="32" cy="27" r="16" fill={m.skin} /><path d="M15 25c0-11 8-17 17-17s17 6 17 15c-5-3-9-8-10-11-4 6-14 10-24 13z" fill={m.hair} /><circle cx="26" cy="29" r="2.4" fill="#1d2430" /><circle cx="38" cy="29" r="2.4" fill="#1d2430" /><path d="M28 36q4 3 8 0" stroke="#1d2430" stroke-width="1.8" fill="none" stroke-linecap="round" /></svg>
{/snippet}
{#snippet mark(size = 16)}<svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">{#each [[10, 3], [6, 7], [14, 7], [10, 7], [6, 11], [14, 11], [10, 11], [10, 15], [3, 9], [17, 9]] as [x, y] (x + "," + y)}<rect x={x - 1.6} y={y - 1.6} width="3.2" height="3.2" rx=".8" transform="rotate(45 {x} {y})" fill="#e8513a" />{/each}</svg>{/snippet}

{#snippet picker()}
  <div class="pick"><button class="cur" onclick={(e) => base.popFrom(e, mateMenu)} aria-label={t(`Коллега: ${mate.name}`, `Companion: ${mate.name}`)}>{@render face(mate, 22)}<span>{mate.name}</span><Icon name="caret-down" size="11px" /></button>{#each team.filter((m) => m.id !== mateId) as m (m.id)}<button class="oth" onclick={() => (mateId = m.id)} title={m.name} aria-label={m.name}>{@render face(m, 26)}</button>{/each}<button class="oth add" onclick={() => base.openInner("settings")} title={t("Нанять коллегу", "Hire a companion")} aria-label={t("Нанять коллегу", "Hire a companion")}><Icon name="plus" /></button></div>
{/snippet}

{#snippet panel()}
  <aside class="as" aria-label={mate.name}>
    <header>{@render face(mate, 26)}<b>{mate.name}</b><button class="ib" disabled={!sth} onclick={() => (sideId = "")} title={t("Новый чат", "New chat")} aria-label={t("Новый чат", "New chat")}><Icon name="plus" /></button><button class="ib" onclick={() => (side = false)} aria-label={t("Закрыть чат", "Close chat")}><Icon name="x" /></button></header>
    <div class="asc">
      {#if sth?.msgs.length}<AiMessages msgs={sth.msgs} oncite={base.cite} onlink={base.link} onfollow={fromSide} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} name={mate.name} />
      {:else}<div class="hi">{@render face(mate, 72)}<p>{t(`${mate.name} видит эту вкладку и может поработать в браузере за вас.`, `${mate.name} can see this tab and can work in the browser for you.`)}</p>{#each mate.asks as [ru, en] (en)}<button onclick={() => fromSide(t(ru, en))}><Icon name={isGoal(t(ru, en)) ? "cursor-click" : "chat-circle"} />{t(ru, en)}</button>{/each}</div>{/if}
    </div>
    <div class="in"><AiComposer {base} bind:value={ask} placeholder={t(`Поручите ${mate.name}...`, `Ask ${mate.name}...`)} skills={SKILLS} skillsLabel={t("Навыки", "Skills")} onsend={fromSide} onskill={(s, r) => skill(s, r)} busy={working} onstop={() => base.agent.stop()} /></div>
  </aside>
{/snippet}

{#snippet homeView()}
  <div class="home">
    <div class="top">{@render picker()}</div>
    <div class="mid">
      <div class="fig">{@render face(mate, compact ? 96 : 120)}</div>
      <div class="hb"><AiComposer {base} bind:value={home} placeholder={t(`Что поручить ${mate.name}?`, `What should ${mate.name} do?`)} skills={SKILLS} skillsLabel={t("Навыки", "Skills")} onsend={fromHome} onskill={(s, r) => { const th = base.start(""); sim.go(th.url); skill(s, r, th); }} up={false} focus={!compact} sendIcon="arrow-up" /></div>
      <div class="chips"><button onclick={() => { home = "/"; base.root?.querySelector<HTMLElement>(".hb textarea")?.focus(); }}><Icon name="lightning" />{t("Навыки", "Skills")}</button><button onclick={() => base.openInner("meetings")}><Icon name="video-camera" />{t("Встречи", "Meetings")}</button><button onclick={() => base.openInner("apps")}><Icon name="squares-four" />{t("Приложения", "Apps")}</button><button onclick={() => sim.info()}><Icon name="question" />{t("Помощь", "Help")}</button></div>
      <div class="sug">{#each mate.asks as [ru, en] (en)}<button onclick={() => fromHome(t(ru, en))}>{t(ru, en)}</button>{/each}</div>
    </div>
  </div>
{/snippet}

{#snippet content()}
  {@const v = base.view}{@const p = inner(url)}
  {#if v === "newtab"}{@render homeView()}
  {:else if v === "inner"}
    {#if p === "chat"}
      <div class="full">{#if openTh}<div class="sc"><div class="col"><div class="th">{@render face(mate, 30)}<b>{openTh.title || mate.name}</b></div><AiMessages msgs={openTh.msgs} oncite={base.cite} onlink={base.link} onfollow={(q) => talk(openTh!, q)} oncopy={(a) => base.copyAnswer(a)} onstop={() => base.agent.stop()} name={mate.name} /></div></div>
        <div class="dk"><AiComposer {base} bind:value={follow} placeholder={t("Продолжить...", "Follow up...")} skills={SKILLS} skillsLabel={t("Навыки", "Skills")} onsend={(q) => talk(openTh!, q)} onskill={(s, r) => skill(s, r, openTh!)} focus={!compact} /></div>
      {:else}<div class="gone"><p>{t("Этот чат удалён.", "This chat was deleted.")}</p><button class="chip" onclick={() => sim.go("newtab")}>{t("Новый чат", "New chat")}</button></div>{/if}</div>
    {:else if p === "routines"}
      <div class="full"><div class="sc"><div class="col"><h1>{t("Рутины", "Routines")}</h1><p class="lead">{t("Работа, которую коллеги делают сами по расписанию. Здесь время не идёт, поэтому запустите рутину вручную.", "Work your companions do by themselves on a schedule. Time stands still here, so run a routine by hand.")}</p>
        {#each routines as r (r.id)}<div class="card"><Icon name="clock" /><span><b>{t(r.what[0], r.what[1])}</b><small>{t(r.when[0], r.when[1])}{r.last ? ` · ${t("последний запуск", "last run")} ${ago(Date.now() - r.last, sim.lang)} ${t("назад", "ago")}` : ""}</small></span><button class="sw" role="switch" aria-checked={r.on} aria-label={t("Включена", "On")} onclick={() => (r.on = !r.on)}></button><button class="chip" disabled={working} onclick={() => runRoutine(r)}>{t("Запустить", "Run now")}</button></div>{/each}</div></div></div>
    {:else if p === "meetings"}
      <div class="full"><div class="sc"><div class="col"><h1>{t("Встречи", "Meetings")}</h1><p class="lead">{t("Strawberry записывает созвон прямо на компьютере, без бота в звонке, и превращает его в заметки и задачи. В этом айсберге созвонов нет, поэтому здесь одна прошлая встреча.", "Strawberry records a call right on your computer, with no bot in the call, and turns it into notes and follow-ups. There are no calls on this iceberg, so here is one past meeting.")}</p>
        <div class="card col2"><b>{t("Еженедельная планёрка", "Weekly sync")}</b><small>{t("45 минут · расшифровано", "45 min · transcribed")}</small><ul><li>{t("Решили добавить на айсберг пять новых браузеров.", "Agreed to add five new browsers to the iceberg.")}</li><li>{t("Arc закрывается 22 декабря 2026 года.", "Arc shuts down on 22 December 2026.")}</li></ul><b>{t("Задачи", "Follow-ups")}</b><button class="chip" onclick={() => { const th = base.start(""); sim.go(th.url); talk(th, t("Найди статью про Arc", "Find the encyclopedia article on Arc")); }}>{t("Найти статью про Arc", "Find the article on Arc")}</button></div></div></div></div>
    {:else if p === "apps"}
      <div class="full"><div class="sc"><div class="col"><h1>{t("Приложения", "Apps")}</h1><p class="lead">{t("Сайты, на которых коллеги могут работать от вашего имени. Пароли остаются на этом компьютере.", "Sites your companions may work on as you. Passwords stay on this computer.")}</p>
        {#each sites as h (h)}<div class="card"><Icon name="globe-simple" /><span><b>{h}</b><small>{base.blocked.includes(h) ? t("Закрыт для коллег", "Off limits to companions") : t("Коллеги могут читать и действовать", "Companions may read and act")}</small></span><button class="sw" role="switch" aria-checked={!base.blocked.includes(h)} aria-label={h} onclick={() => (base.blocked = base.blocked.includes(h) ? base.blocked.filter((y) => y !== h) : [...base.blocked, h])}></button></div>{/each}</div></div></div>
    {:else if p === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />
    {:else}<AiPages {base} page={p as "history"} />{/if}
  {:else if v === "blank"}<div class="blank"></div>
  {:else}<Viewport {sim} ua="modern" />{/if}
{/snippet}

{#snippet stageView()}
  <div class="stage" class:ctrl={working} bind:this={stage}>
    {@render content()}
    {#if working}{#if !base.agent.away}<div class="glow" aria-hidden="true"></div>{/if}<div class="pill" role="status">{@render face(mate, 22)}<span>{base.agent.away ? t(`${mate.name} ждёт в своей вкладке`, `${mate.name} is waiting in its tab`) : base.agent.cur.say || t(`${mate.name} работает в браузере`, `${mate.name} is working in your browser`)}</span>{#if base.agent.away}<button onclick={() => base.agent.comeBack()}>{t("Перейти", "Go there")}</button>{/if}<button onclick={() => base.agent.stop()}>{t("Стоп", "Stop")}</button></div>{/if}
    {#if base.finding}<AiFind {base} />{/if}
    {#if sim.status && !compact && !working}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

{#snippet rail()}
  <nav class="rail"><button class="lg" onclick={() => sim.info()} aria-label="Strawberry" title="Strawberry">{@render mark(22)}</button><button class="ib" onclick={() => { if (url !== "newtab") sim.newTab(); home = ""; }} aria-label={t("Новый чат", "New chat")} title={t("Новый чат", "New chat")}><Icon name="pencil-simple" /></button><button class="ib" onclick={(e) => base.popFrom(e, [...[...base.threads].filter((x) => x.msgs.length).reverse().slice(0, 8).map((x) => ({ label: (x.title || "...").slice(0, 40), icon: "chat-circle", act: () => sim.newTab(x.url) })), ...(base.threads.some((x) => x.msgs.length) ? [] : [{ label: t("Чатов пока нет", "No chats yet"), disabled: true }])])} aria-label={t("Чаты", "Chats")} title={t("Чаты", "Chats")}><Icon name="chat-circle" /></button><button class="ib" onclick={() => base.openInner("routines")} aria-label={t("Рутины", "Routines")} title={t("Рутины", "Routines")}><Icon name="clock" /></button><button class="ib" onclick={() => base.openInner("apps")} aria-label={t("Приложения", "Apps")} title={t("Приложения", "Apps")}><Icon name="squares-four" /></button></nav>
{/snippet}

{#snippet omnibox()}<AiOmni bind:this={omni} {shown} edit={site ? sim.displayUrl(false) : ""} placeholder={t("Поиск или адрес...", "Search or enter URL...")} label={t("Адрес и поиск", "Address and search")} rows={rowsOf} onsubmit={typed} center={!compact} progress={sim.tab?.busy ? sim.tab.progress : null} />{/snippet}
{#snippet free()}<button class="free" onclick={(e) => base.popFrom(e, [{ label: t(`Кредиты: ${credits} из 500`, `Credits: ${credits} of 500`), disabled: true }, { label: t("Тарифы", "Plans"), icon: "coins", act: () => base.openInner("settings") }], true)} title={t("Тариф Free", "Free plan")}>FREE</button>{/snippet}

<div class="sb {base.extClass}" class:dark={sim.dark} class:compact bind:this={base.root}>
  {#if compact}
    <div class="ph">
      {@render stageView()}
      <nav class="pb">
        <div class="r1">{@render omnibox()}<button class="asb" class:on={side} onclick={() => (side = true)} aria-label={mate.name}>{@render face(mate, 30)}</button></div>
        <div class="r2"><button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button><button class="ib" onclick={() => sim.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><button class="ib" onclick={() => (over = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `Tabs: ${sim.tabs.length}`)}><span class="cnt">{sim.tabs.length}</span></button>{@render free()}<button class="ib" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three" /></button></div>
      </nav>
      {#if side}<div class="sheet">{@render panel()}</div>{/if}
      {#if over}<AiSwitcher {base} onclose={() => (over = false)} />{/if}
      <AiCursor agent={base.agent} color="#e8513a" name={mate.name} quiet />
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="strip"><WkLights {sim} win={base.win} size={12} /><AiTabs {base} onctx={(i, e) => base.popAt(e, base.tabItems(i))} /><span class="sp"></span>
        <button class="ib" onclick={() => base.openInner("downloads")} title={t("Загрузки", "Downloads")} aria-label={t("Загрузки", "Downloads")}><Icon name="download-simple" /></button>
        <button class="ib" class:lit={side} aria-pressed={side} onclick={() => (side = !side)} title={t(`Чат с ${mate.name} (⌘J)`, `Chat with ${mate.name} (⌘J)`)} aria-label={t("Чат с коллегой", "Chat with companion")}><Icon name="chat-circle" /></button>
        {@render free()}<button class="ava" onclick={(e) => base.popFrom(e, mainMenu, true)} aria-label={t("Меню Strawberry", "Strawberry menu")}>{@render face(mate, 24)}</button></div>
      <div class="tool">
        <button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
        {@render omnibox()}
      </div>
      <div class="body">
        {#if base.view !== "page" && base.view !== "blank"}{@render rail()}{/if}
        {@render stageView()}
        {#if side}{@render panel()}{/if}
      </div>
      <AiCursor agent={base.agent} color="#e8513a" name={mate.name} />
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="Strawberry" />
</div>

<style>
  .sb { --ai-ink: #2a2522; --ai-muted: #7d7571; --ai-acc: #e8513a; --ai-acc-ink: #fff; --ai-line: #e9e4df; --ai-hov: rgba(60, 40, 30, .06); --ai-chip: #f1ece8; --ai-chip-ink: #574c46; --ai-card: #f7f4f1; --ai-pop: #fff; --ai-page: #fdfcfb; --strip: #efebe7; --dlg-accent: #e8513a; --am-hi: #e8513a;
    position: relative; width: 100%; height: 100%; color: var(--ai-ink); font: 13px/1.4 "Inter", -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .dark { --ai-ink: #ece8e5; --ai-muted: #9b938e; --ai-acc: #ff6d55; --ai-acc-ink: #210c07; --ai-line: #3a3532; --ai-hov: rgba(255, 255, 255, .07); --ai-chip: #34302d; --ai-chip-ink: #d3ccc7; --ai-card: #262321; --ai-pop: #24211f; --ai-page: #1c1a19; --strip: #121110; --dlg-bg: #24211f; --dlg-ink: #ece8e5; --am-bg: rgba(36, 33, 31, .96); --am-ink: #ece8e5; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--ai-page); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .strip { flex: none; height: 40px; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 13px; background: var(--strip); --tb-h: 30px; --tb-gap: 2px; --tb-w: 200px; --tb-r: 8px; --tb-on: var(--ai-page); --tb-hov: rgba(120, 100, 90, .14); } .strip :global(.tb) { flex: 0 1 auto; min-width: 0; } .sp { flex: 1; }
  .tool { flex: none; display: flex; align-items: center; gap: 3px; height: 42px; padding: 0 9px; background: var(--ai-page); border-bottom: 1px solid var(--ai-line); --om-h: 30px; --om-r: 8px; --om-bg: var(--ai-card); } .tool :global(.aio) { margin: 0 8px; font-size: 13px; }
  .ib { width: 31px; height: 31px; display: grid; place-items: center; flex: none; border: 0; border-radius: 8px; background: none; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--ai-hov); } .ib:disabled { opacity: .3; cursor: default; } .ib.lit { background: var(--ai-chip); color: var(--ai-acc); }
  .free { flex: none; height: 22px; padding: 0 8px; border: 1px solid var(--ai-line); border-radius: 99px; background: var(--ai-pop); color: var(--ai-muted); font-size: 10.5px; font-weight: 700; letter-spacing: .06em; cursor: pointer; }
  .ava { width: 30px; height: 30px; flex: none; padding: 0; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ai-chip); overflow: hidden; cursor: pointer; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .rail { flex: none; width: 50px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 0; border-right: 1px solid var(--ai-line); } .rail .ib { width: 34px; height: 34px; color: var(--ai-muted); font-size: 17px; } .rail .ib:hover { color: var(--ai-ink); } .lg { width: 38px; height: 38px; display: grid; place-items: center; margin-bottom: 8px; border: 0; border-radius: 10px; background: none; cursor: pointer; } .lg:hover { background: var(--ai-hov); }
  .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; } .blank { height: 100%; background: var(--ai-page); }
  .glow { position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 0 3px var(--ai-acc), inset 0 0 46px color-mix(in srgb, var(--ai-acc) 55%, transparent); animation: gl 1.8s ease-in-out infinite; } @keyframes gl { 50% { opacity: .55; } }
  .pill { position: absolute; z-index: 31; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: calc(100% - 24px); height: 44px; padding: 0 6px 0 10px; border-radius: 12px; background: #2a2522; color: #fff; box-shadow: 0 14px 34px -10px rgba(0, 0, 0, .6); } .pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pill button { height: 32px; padding: 0 15px; border: 0; border-radius: 8px; background: #fff; color: #2a2522; font-weight: 600; cursor: pointer; flex: none; }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 4px 10px; border-radius: 0 7px 0 0; background: var(--ai-card); color: var(--ai-muted); box-shadow: 0 0 0 1px var(--ai-line); font-size: 11.5px; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .face { flex: none; display: block; }
  .home { height: 100%; display: flex; flex-direction: column; overflow: auto; background: var(--ai-page); } .top { display: flex; justify-content: center; padding: 14px 12px 0; }
  .pick { display: flex; align-items: center; gap: 4px; } .pick button { border: 0; background: none; cursor: pointer; } .cur { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 12px 0 6px; border-radius: 99px !important; background: var(--ai-card) !important; box-shadow: inset 0 0 0 1px var(--ai-line); font-weight: 500; } .oth { width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border-radius: 50%; } .oth:hover { background: var(--ai-hov) !important; } .add { color: var(--ai-muted); }
  .mid { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 18px 20px 26px; } .fig { animation: bob 3s ease-in-out infinite; } @keyframes bob { 50% { transform: translateY(-5px); } }
  .hb { width: min(640px, 100%); --cp-r: 16px; --cp-pad: 12px; --cp-s: 34px; --cp-sr: 50%; font-size: 15px; --cp-sh: 0 0 0 1px var(--ai-line), 0 10px 30px -14px rgba(80, 40, 20, .3); }
  .chips, .sug { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; } .chips button, .sug button, .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 1px solid var(--ai-line); border-radius: 99px; background: var(--ai-pop); color: var(--ai-muted); cursor: pointer; } .chips button:hover, .sug button:hover, .chip:hover { color: var(--ai-ink); border-color: var(--ai-acc); } .sug button { border-style: dashed; } .chip:disabled { opacity: .4; cursor: default; }
  .full { height: 100%; display: flex; flex-direction: column; background: var(--ai-page); user-select: text; -webkit-user-select: text; } .sc { flex: 1; min-height: 0; overflow: auto; } .col { max-width: 720px; margin: 0 auto; padding: 30px 24px 40px; } .col h1 { margin: 0 0 6px; font-size: 26px; font-weight: 600; } .lead { margin: 0 0 18px; color: var(--ai-muted); font-size: 14px; } .th { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; font-size: 16px; }
  .dk { width: min(720px, 100% - 32px); margin: 0 auto 18px; --cp-r: 14px; --cp-sr: 50%; font-size: 15px; --cp-sh: 0 0 0 1px var(--ai-line), 0 12px 30px -16px rgba(80, 40, 20, .45); }
  .card { display: flex; align-items: center; gap: 12px; padding: 12px 14px; margin-bottom: 8px; border: 1px solid var(--ai-line); border-radius: 12px; background: var(--ai-pop); } .card > :global(svg) { flex: none; color: var(--ai-acc); font-size: 18px; } .card span { flex: 1; min-width: 0; } .card b, .card small { display: block; } .card small { color: var(--ai-muted); } .card.col2 { flex-direction: column; align-items: flex-start; } .card ul { margin: 4px 0 6px; padding-left: 18px; }
  .sw { flex: none; position: relative; width: 38px; height: 22px; border: 0; border-radius: 99px; background: var(--ai-line); cursor: pointer; } .sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .25); transition: transform .15s; } .sw[aria-checked="true"] { background: var(--ai-acc); } .sw[aria-checked="true"]::after { transform: translateX(16px); }
  .gone { height: 100%; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--ai-muted); }
  .as { flex: none; width: min(380px, 46%); display: flex; flex-direction: column; border-left: 1px solid var(--ai-line); background: var(--ai-page); animation: in .2s ease-out; } @keyframes in { from { margin-right: -50px; opacity: 0; } }
  .as header { flex: none; display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 9px 0 12px; border-bottom: 1px solid var(--ai-line); } .as header b { flex: 1; font-size: 14px; font-weight: 600; }
  .asc { position: relative; flex: 1; min-height: 0; overflow: auto; padding: 16px; user-select: text; -webkit-user-select: text; } .hi { display: grid; justify-items: center; gap: 8px; padding-top: 10px; text-align: center; } .hi p { margin: 4px 0 8px; color: var(--ai-muted); } .hi button { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 8px 12px; border: 1px solid var(--ai-line); border-radius: 10px; background: var(--ai-pop); text-align: left; cursor: pointer; } .hi button :global(svg) { color: var(--ai-acc); } .hi button:hover { border-color: var(--ai-acc); }
  .in { flex: none; padding: 8px 12px 12px; --cp-r: 12px; --cp-sr: 50%; }
  .toast { position: absolute; left: 50%; top: 92px; transform: translateX(-50%); z-index: 90; padding: 10px 17px; border-radius: 9px; background: #2a2522; color: #fff; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }
  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--ai-page); } .pb { flex: none; display: grid; gap: 4px; padding: 9px 12px calc(4px + env(safe-area-inset-bottom)); background: var(--ai-page); border-top: 1px solid var(--ai-line); --om-h: 46px; --om-r: 14px; --om-bg: var(--ai-card); font-size: 16px; } .r1 { display: flex; gap: 8px; } .asb { width: 46px; height: 46px; flex: none; padding: 0; display: grid; place-items: center; border: 0; border-radius: 14px; background: var(--ai-chip); } .asb.on { box-shadow: inset 0 0 0 2px var(--ai-acc); } .r2 { display: flex; justify-content: space-between; align-items: center; } .compact .ib { width: 46px; height: 42px; font-size: 21px; } .compact .free { height: 32px; padding: 0 12px; }
  .pb :global(.aio-d) { top: auto; bottom: calc(100% + 10px); right: -54px; max-height: 50vh; }
  .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font-size: 12px; font-weight: 700; }
  .sheet { position: absolute; inset: 0; z-index: 55; display: flex; background: var(--ai-page); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } } .sheet .as { width: 100%; border: 0; animation: none; } .sheet .in { padding-bottom: calc(12px + env(safe-area-inset-bottom)); } .sheet .hi button { min-height: 48px; font-size: 15px; } .compact .chips button, .compact .sug button, .compact .chip { min-height: 44px; } .compact .oth, .compact .cur { height: 44px; } .compact .oth { width: 44px; } .compact .sw { width: 46px; height: 28px; } .compact .sw::after { width: 24px; height: 24px; } .compact .sw[aria-checked="true"]::after { transform: translateX(18px); } .compact .toast { top: 20px; } .compact .col { padding: 20px 16px 30px; }
  @media (prefers-reduced-motion: reduce) { .glow, .as, .sheet, .fig { animation: none; } .win { transition: none; } }
</style>
