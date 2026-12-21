<!--
  ego lite, macOS, December 2026. A Chrome-like Chromium window shared by a person and coding
  agents: Claude Code or Codex, in a terminal beside it, drive the browser through the ego-browser
  skill, and every task opens a Space of its own. The Space button counts Spaces that need you
  (yellow) and finished ones (blue); the Spaces Overview shows them all live; an agent's Space
  glows blue and carries a control bar with Take over and Stop.
-->
<script lang="ts">
  import "./shared/ai.css";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import WkLights from "$sim/skins/webkit/WkLights.svelte";
  import WkDockTile from "$sim/skins/webkit/WkDockTile.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { AiBase, isSite, inner, type Row } from "./shared/base.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import { Crew, type Lane } from "./crew/crew.svelte";
  import LaneView from "./crew/LaneView.svelte";
  import LanePreview from "./crew/LanePreview.svelte";
  import SimTabs from "./crew/SimTabs.svelte";
  import Term, { type TermAgent } from "./crew/Term.svelte";
  import EgoNtp from "./ego/EgoNtp.svelte";
  import EgoOverview, { type SpaceRow } from "./ego/EgoOverview.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  // svelte-ignore state_referenced_locally
  const base = new AiBase(sim);
  base.names = { newtab: ["Новая вкладка", "New Tab", "globe-simple"], history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"], extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"] };
  // svelte-ignore state_referenced_locally
  const crew = new Crew(b);
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let vertical = $state(g("vertical", false));
  let lastTab = $state<"overview" | "window">(g("lasttab", "overview"));
  let improve = $state(g("improve", true));
  let term = $state(g("term", true));
  $effect(() => { sim.setState("vertical", vertical); sim.setState("lasttab", lastTab); sim.setState("improve", improve); sim.setState("term", term); });

  const AGENTS: TermAgent[] = [{ id: "claude", name: "Claude Code", color: "#d97757", on: true }, { id: "codex", name: "Codex", color: "#8b8fa3", on: true }];
  const agentName = (who: string) => AGENTS.find((a) => a.id === who)?.name ?? who;
  const profile = $derived(t("Личный", "Personal"));

  // ---------- Spaces: yours (0 is the first) and the agents' ----------
  let cur = $state(0);
  const lane = $derived(cur ? crew.lane(cur) ?? null : null);
  const cs = $derived(lane?.sim ?? sim);
  const mineName = $derived(t("Пространство 1", "Space 1"));
  const spaces = $derived<SpaceRow[]>([{ id: 0, name: mineName, who: "you", sim, state: "idle", profile }, ...crew.lanes.map((l) => ({ id: l.id, name: l.name, who: l.who, sim: l.sim, state: l.state, profile }))]);
  const needs = $derived(crew.lanes.filter((l) => l.state === "need" || l.state === "ask").length);
  const fresh = $derived(crew.lanes.filter((l) => l.who !== "you" && !l.seen && (l.state === "done" || l.state === "fail" || l.state === "stop")).length);
  let overview = $state(false), menu = $state(false), termOpen = $state(false);
  let hoverT: ReturnType<typeof setTimeout> | undefined;
  function pick(id: number) { cur = id; overview = false; menu = false; const l = crew.lane(id); if (l) l.seen = true; }
  async function newSpace() {
    const n = crew.lanes.filter((l) => l.who === "you").length + 2;
    const l = await crew.open("you", t(`Пространство ${n}`, `Space ${n}`), "newtab");
    pick(l.id);
  }
  function closeSpace(l: Lane) { if (l.busy) l.stop(); crew.close(l); if (cur === l.id) cur = 0; }
  const clearable = $derived(crew.lanes.filter((l) => l.id !== cur && ((l.who !== "you" && !l.busy) || (l.who === "you" && l.url === "newtab" && l.sim.tabs.length < 2))));
  function clear() {
    const go = () => { for (const l of clearable) crew.close(l); };
    if (crew.lanes.length && clearable.length === crew.lanes.length) sim.confirm(t("Закрыть все пространства задач?", "Close all task Spaces?"), go, { title: "ego lite" }); else go();
  }
  // Closing the last tab of a Space: back to the Spaces Overview, or close the window.
  function closeTab(i = cs.ti) {
    if (cs.tabs.length > 1) { cs.closeTab(i); return; }
    if (lane) { crew.close(lane); cur = 0; if (lastTab === "overview") overview = true; return; }
    if (lastTab === "window") sim.exit(); else { sim.closeTab(i); overview = true; }
  }

  // ---------- the page area ----------
  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const page = $derived(inner(url));
  let nudge = $state(0);
  const toolUrl = $derived(cs.url);
  const shown = $derived(isSite(toolUrl) ? display(toolUrl, true) : toolUrl === "newtab" ? "" : toolUrl.startsWith("about:") ? "ego://" + toolUrl.slice(6) : toolUrl);
  function typed(q: string) {
    if (lane?.busy && !lane.you) { nudge = Date.now(); return; }
    const n = normalize(q);
    if (n) cs.go(n);
  }
  const rowsOf = (q: string): Row[] => {
    const lq = q.trim().toLowerCase(), out: Row[] = [];
    if (lq) {
      const n = normalize(q);
      if (n && !n.startsWith("search.ice/?q=")) out.push({ url: n, title: display(n, true), sub: t("Открыть адрес", "Open address"), hint: "↵", run: () => typed(q) });
      out.push({ icon: "magnifying-glass", title: q, sub: t("Поиск в Ледорубе", "Search Icepick"), hint: "search.ice", run: () => typed("search.ice/?q=" + encodeURIComponent(q)) });
    }
    const seen = new Set<string>();
    for (const v of [...sim.visits].reverse()) {
      if (out.length >= 8 || seen.has(v.url) || (lq && !(v.title + v.url).toLowerCase().includes(lq))) continue;
      seen.add(v.url);
      out.push({ group: t("История", "History"), url: v.url, title: v.title || v.url, sub: display(v.url, true), run: () => typed(v.url) });
    }
    return out;
  };
  let omni = $state<{ focus: () => void }>();
  let stage = $state<HTMLElement>();
  function inMine(fn: () => void) { cur = 0; fn(); }
  const appMenu = $derived<AItem[]>([
    { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => cs.newTab() },
    { label: t("Новое пространство", "New Space"), icon: "squares-four", act: () => void newSpace() },
    { label: t("Обзор пространств", "Spaces Overview"), icon: "browsers", act: () => (overview = true) },
    { label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !cs.closed.length, act: () => cs.reopenClosed() },
    { sep: true },
    { label: t("Терминал агента", "Agent terminal"), icon: "terminal-window", checked: term, act: () => (term = !term) },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => inMine(() => base.openInner("history")) },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => inMine(() => base.openInner("bookmarks")) },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => inMine(() => base.openInner("downloads")) },
    { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => inMine(() => base.openInner("extensions")) },
    { sep: true },
    { label: t("Найти на странице", "Find..."), icon: "magnifying-glass", disabled: !!lane || !site, act: () => base.find() },
    { label: t("Печать...", "Print..."), icon: "printer", disabled: !!lane || !site, act: () => printPage(sim) },
    { label: t(`Масштаб: ${Math.round(cs.zoom * 100)}%`, `Zoom: ${Math.round(cs.zoom * 100)}%`), icon: "magnifying-glass-plus", sub: [{ label: t("Крупнее", "Zoom In"), icon: "plus", act: () => cs.zoomIn() }, { label: t("Мельче", "Zoom Out"), icon: "minus", act: () => cs.zoomOut() }, { label: "100%", icon: "circle", checked: cs.zoom === 1, act: () => cs.setZoom(1) }] },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => inMine(() => base.openInner("settings")) },
    { label: t("Документация ego-browser", "ego-browser docs"), icon: "book-open", act: () => inMine(() => sim.newTab("wiki.ice/egolite")) },
    { label: t("ego lite на айсберге", "ego lite on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const settings = $derived<SetSection[]>([
    { id: "look", icon: "layout", title: t("Внешний вид", "Appearance"), items: [
      { k: "pick", label: t("Вкладки", "Tab strip"), text: t("Вертикальную полосу вкладок можно выбрать и при первом запуске.", "The vertical tab strip can also be picked during onboarding."), value: vertical ? "v" : "h", opts: [["h", t("Сверху", "Horizontal")], ["v", t("Сбоку", "Vertical")]], set: (v) => (vertical = v === "v") },
    ] },
    { id: "spaces", icon: "squares-four", title: t("Пространства", "Spaces"), items: [
      { k: "pick", label: t("Когда закрыта последняя вкладка", "When closing the last tab"), value: lastTab, opts: [["overview", t("Обзор пространств", "Spaces Overview")], ["window", t("Закрыть окно", "Close the window")]], set: (v) => (lastTab = v as "overview") },
      { k: "list", label: t("Пространства агентов", "Agent Spaces"), rows: crew.lanes.filter((l) => l.who !== "you").map((l) => ({ t: l.name, s: `${agentName(l.who)} · ${l.state}`, btn: t("Закрыть", "Close"), act: () => closeSpace(l) })), none: t("Агенты ещё не открывали пространств.", "No agent has opened a Space yet.") },
    ] },
    { id: "agents", icon: "terminal-window", title: t("Агенты", "Agents"), items: [
      { k: "list", label: t("Навык ego-browser", "ego-browser skill"), text: t("При первом запуске ego lite записал навык во все найденные агенты.", "On first launch ego lite wrote the skill into every agent it found."), rows: [{ t: "~/.claude/skills/ego-browser", s: "Claude Code" }, { t: "~/.agents/skills/ego-browser", s: "Codex" }], none: "" },
      { k: "toggle", label: t("Терминал рядом с окном", "Terminal next to the window"), on: term, set: (v) => (term = v) },
    ] },
    { id: "privacy", icon: "shield-check", title: t("Конфиденциальность", "Privacy"), items: [
      { k: "toggle", label: t("Помогать улучшать ego(lite)", "Help improve ego(lite)"), text: t("Анонимные сведения об использовании и сбоях. Логины, куки и история остаются на компьютере.", "Anonymous usage and crash info. Logins, cookies and history stay on this computer."), on: improve, set: (v) => (improve = v) },
    ] },
    { id: "about", icon: "info", title: "ego(lite)", items: [{ k: "btn", label: "ego(lite)", text: t("Chromium-браузер для вас и ваших агентов.", "A Chromium browser for you and your agents."), btn: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);

  base.keys({
    omni: () => omni?.focus(),
    esc: () => { if (menu) { menu = false; return true; } if (overview) { overview = false; return true; } if (termOpen) { termOpen = false; return true; } return false; },
    newTab: () => cs.newTab(),
    close: () => closeTab(),
    extra: (e) => { if (e.code === "KeyO" && e.shiftKey) { overview = !overview; return true; } return false; },
  });
  const ctl = (l: Lane) => l.state === "run" ? t("Агент управляет", "Agent is in control") : l.state === "need" ? t(`Нужны вы: ${l.need}`, `Needs you: ${l.need}`) : l.state === "you" ? t("Управляете вы", "You are in control") : l.state === "done" ? t("Готово", "Done") : l.state === "stop" ? t("Остановлено", "Stopped") : l.state === "fail" ? t("Не получилось", "Failed") : t("Ваше пространство", "Your Space");
</script>

{#snippet ntp(s: Sim)}<EgoNtp sim={s} focus={!compact} />{/snippet}

{#snippet control(l: Lane)}
  {#key nudge}<div class="ctl" class:need={l.state === "need"} class:you={l.state === "you"} class:nudge={nudge > 0} role="status">
    <span class="ci">{#if l.state === "run"}<span class="spin"></span>{:else if l.state === "need" || l.state === "you"}<Icon name="hand-pointing" />{:else}<Icon name={l.state === "done" ? "check" : "stop"} />{/if}</span>
    <span class="ct"><b>{l.name}</b><small>{ctl(l)}</small></span>
    {#if l.state === "run" || l.state === "need"}<button class="p" onclick={() => l.takeOver()}>{t("Перехватить", "Take over")}</button>{/if}
    {#if l.state === "you"}<button class="p" onclick={() => l.handBack()}>{t("Вернуть агенту", "Hand back")}</button>{/if}
    {#if l.busy}<button class="stop" onclick={() => l.stop()}>{t("Стоп", "Stop")}</button>{:else}<button onclick={() => closeSpace(l)}>{t("Закрыть пространство", "Close Space")}</button>{/if}
  </div>{/key}
{/snippet}

{#snippet stageView()}
  <div class="stage" bind:this={stage}>
    <div class="mine" class:hide={cur !== 0}>
      {#if base.view === "newtab"}<EgoNtp {sim} focus={!compact && cur === 0} />
      {:else if base.view === "inner"}{#if page === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />{:else}<AiPages {base} page={page as "history"} />{/if}
      {:else if base.view === "blank"}<div class="blank"></div>
      {:else}<Viewport {sim} ua="modern" />{/if}
      {#if base.finding && cur === 0}<AiFind {base} />{/if}
      {#if sim.status && !compact && cur === 0}<span class="status">{sim.status}</span>{/if}
    </div>
    {#each crew.lanes as l (l.id)}<LaneView lane={l} shown={cur === l.id} glow={l.who !== "you"} color="#3d6bff" name={agentName(l.who)} onblocked={() => (nudge = Date.now())} {ntp} />{/each}
    {#if lane && lane.who !== "you"}{@render control(lane)}{/if}
  </div>
{/snippet}

{#snippet spaceMenu()}
  <div class="sm" role="menu" tabindex="-1" onmouseenter={() => clearTimeout(hoverT)} onmouseleave={() => { hoverT = setTimeout(() => (menu = false), 300); }}>
    {#each [["need", t("Нужно ваше внимание", "Needs attention")], ["run", t("Работают", "Running")], ["done", t("Готовы", "Done")], ["idle", t("Пространства", "Spaces")]] as [k, label] (k)}
      {@const list = spaces.filter((s) => (k === "need" ? s.state === "need" || s.state === "ask" || s.state === "you" : k === "run" ? s.state === "run" : k === "done" ? s.state === "done" || s.state === "stop" || s.state === "fail" : s.state === "idle"))}
      {#if list.length}<p>{label}</p>{#each list as s (s.id)}<button role="menuitem" class:cur={s.id === cur} onclick={() => pick(s.id)}><span class="mini"><LanePreview sim={s.sim} scale={0.12} /></span><span class="tx"><b>{s.name}</b><small>{s.who === "you" ? s.profile : agentName(s.who)}</small></span></button>{/each}{/if}
    {/each}
    <button class="ovb" role="menuitem" onclick={() => { menu = false; overview = true; }}><Icon name="browsers" />{t("Обзор пространств", "Spaces Overview")}<kbd>⇧⌘O</kbd></button>
  </div>
{/snippet}

{#snippet spaceBtn()}
  <button class="spb" class:on={overview} onclick={() => (menu = !menu)} onmouseenter={() => { clearTimeout(hoverT); if (!compact) hoverT = setTimeout(() => (menu = true), 450); }} onmouseleave={() => { clearTimeout(hoverT); hoverT = setTimeout(() => (menu = false), 350); }} aria-expanded={menu} aria-label={t("Пространства", "Spaces")} title={t("Пространства", "Spaces")}>
    <Icon name="squares-four" />{#if needs}<i class="y">{needs > 9 ? "9+" : needs}</i>{:else if fresh}<i class="bl">{fresh > 9 ? "9+" : fresh}</i>{/if}
  </button>
{/snippet}

{#snippet tabs()}
  <SimTabs sim={cs} active={true} onpick={(i) => cs.switchTab(i)} onclose={(i) => closeTab(i)} locked={!!lane && lane.busy && !lane.you} vertical={vertical && !compact} title={(x) => (cs === sim ? base.title(x) : "")} icon={(x) => (cs === sim ? base.icon(x.h[x.i] ?? "") : null)} />
{/snippet}

{#snippet omnibox()}
  <AiOmni bind:this={omni} {shown} edit={isSite(toolUrl) ? display(toolUrl, false) : ""} placeholder={t("Искать в Ледорубе или ввести адрес", "Search Icepick or type a URL")} label={t("Адрес и поиск", "Address and search")} rows={rowsOf} onsubmit={typed} progress={cs.tab?.busy ? cs.tab.progress : null}>
    {#snippet lead()}<span class="olead"><Icon name={isSite(toolUrl) ? "sliders-horizontal" : "magnifying-glass"} /></span>{/snippet}
    {#snippet trail()}{#if isSite(toolUrl) && cs === sim}<button type="button" class="ob" class:lit={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} onclick={() => base.bookmark()} aria-label={t("Закладка", "Bookmark")}><Icon name="star" /></button>{/if}{/snippet}
  </AiOmni>
{/snippet}

<div class="eg {base.extClass}" class:dark={sim.dark} class:compact class:vert={vertical && !compact} bind:this={base.root}>
  {#if compact}
    <div class="ph">
      <div class="pt">{@render omnibox()}{@render spaceBtn()}</div>
      {@render stageView()}
      <nav class="pb">
        <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={() => (overview = true)} aria-label={t("Обзор пространств", "Spaces Overview")}><span class="cnt">{cs.tabs.length}</span></button>
        <button class="ib" class:lit={termOpen} onclick={() => (termOpen = !termOpen)} aria-label={t("Терминал агента", "Agent terminal")}><Icon name="terminal-window" /></button>
        <button class="ib" onclick={(e) => base.popFrom(e, appMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button>
      </nav>
      {#if menu}<div class="sheet"><header class="sh"><b>{t("Пространства", "Spaces")}</b><button class="ib" onclick={() => (menu = false)} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header>{@render spaceMenu()}</div>{/if}
      {#if overview}<div class="sheet"><header class="sh"><b>{t("Обзор пространств", "Spaces Overview")}</b><button class="ib" onclick={() => (overview = false)} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header><div class="ovw"><EgoOverview {spaces} {cur} {t} {agentName} onpick={pick} onnew={() => void newSpace()} onclear={clear} clearable={clearable.length} /></div></div>{/if}
      {#if termOpen}<Term {crew} flavour="ego" agents={AGENTS} {t} compact onshow={(l) => { termOpen = false; pick(l.id); }} onclose={() => (termOpen = false)} nameFor={(g) => g.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, "").slice(0, 44)} />{/if}
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="strip">
        <WkLights {sim} win={base.win} size={12} />
        {#if !vertical}<div class="tabs" role="tablist">{@render tabs()}<button class="nt" onclick={() => cs.newTab()} aria-label={t("Новая вкладка", "New tab")} title={t("Новая вкладка (⌘T)", "New tab (⌘T)")}><Icon name="plus" /></button></div>{:else}<span class="grow"></span>{/if}
        <span class="spn">{cur ? lane?.name : mineName}</span>
        {@render spaceBtn()}
        {#if menu}<div class="smw">{@render spaceMenu()}</div>{/if}
      </div>
      <div class="tool">
        <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={() => (cs.tab?.busy ? cs.stop() : cs.reload())} aria-label={cs.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={cs.tab?.busy ? "x" : "arrow-clockwise"} /></button>
        {@render omnibox()}
        <button class="ib" onclick={(e) => base.popFrom(e, [...base.extList.map((x) => ({ label: x.name, icon: x.icon, checked: x.on, act: () => base.toggleExt(x.id) })), { sep: true }, { label: t("Управление расширениями", "Manage Extensions"), icon: "gear-six", act: () => inMine(() => base.openInner("extensions")) }], true)} aria-label={t("Расширения", "Extensions")}><Icon name="puzzle-piece" /></button>
        <button class="ib" class:lit={term} onclick={() => (term = !term)} aria-pressed={term} aria-label={t("Терминал агента", "Agent terminal")} title={t("Терминал агента", "Agent terminal")}><Icon name="terminal-window" /></button>
        <button class="av" onclick={(e) => base.popFrom(e, [{ label: profile, disabled: true }, { label: t("Настройки профиля", "Profile settings"), icon: "gear-six", act: () => inMine(() => base.openInner("settings")) }], true)} aria-label={t("Профиль", "Profile")}><Icon name="user" /></button>
        <button class="ib" onclick={(e) => base.popFrom(e, appMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button>
      </div>
      <div class="body">
        {#if vertical}<nav class="vt" aria-label={t("Вкладки", "Tabs")}>{@render tabs()}<button class="nt v" onclick={() => cs.newTab()}><Icon name="plus" />{t("Новая вкладка", "New tab")}</button></nav>{/if}
        {@render stageView()}
        {#if overview}<EgoOverview {spaces} {cur} {t} {agentName} onpick={pick} onnew={() => void newSpace()} onclear={clear} clearable={clearable.length} />{/if}
      </div>
      {#if term}<Term {crew} flavour="ego" agents={AGENTS} {t} onshow={(l) => pick(l.id)} onclose={() => (term = false)} nameFor={(g) => g.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, "").slice(0, 44)} />
      {:else}<button class="tchip" onclick={() => (term = true)}><Icon name="terminal-window" />{t("Терминал · Claude Code", "Terminal · Claude Code")}</button>{/if}
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="ego lite" />
</div>

<style>
  .eg { --eg-frame: #e3e7ee; --eg-tool: #fff; --eg-page: #fff; --eg-ink: #1f1f1f; --eg-muted: #5f6368; --eg-acc: #3d6bff; --eg-cur: #c3cad6; --eg-line: #d9dde3; --eg-chip: #fff; --eg-hov: rgba(31, 31, 31, .07); --eg-box: #fff; --eg-tile: #f1f3f4; --eg-wm: #9aa0a6; --eg-omni: #edf0f4;
    --ai-ink: var(--eg-ink); --ai-muted: var(--eg-muted); --ai-acc: var(--eg-acc); --ai-acc-ink: #fff; --ai-line: var(--eg-line); --ai-hov: var(--eg-hov); --ai-chip: #eef1f5; --ai-card: #f6f7f9; --ai-pop: #fff; --ai-page: #fff; --dlg-accent: #3d6bff; --am-hi: #3d6bff;
    position: relative; width: 100%; height: 100%; color: var(--eg-ink); font: 13px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; container-type: inline-size; }
  .dark { --eg-frame: #1f2023; --eg-tool: #2b2c30; --eg-page: #202124; --eg-ink: #e3e3e3; --eg-muted: #9aa0a6; --eg-acc: #6d8dff; --eg-cur: #5f6368; --eg-line: #3c4043; --eg-chip: #35363a; --eg-hov: rgba(255, 255, 255, .08); --eg-box: #303134; --eg-tile: #3c4043; --eg-wm: #6f7378; --eg-omni: #202124;
    --ai-chip: #35363a; --ai-card: #292a2d; --ai-pop: #2b2c30; --ai-page: #202124; --dlg-bg: #2b2c30; --dlg-ink: #e3e3e3; --am-bg: rgba(43, 44, 48, .96); --am-ink: #e3e3e3; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--eg-frame); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .strip { position: relative; flex: none; height: 42px; display: flex; align-items: flex-end; gap: 8px; padding: 0 10px 0 14px; } .strip :global(.lights) { align-self: center; margin-right: 6px; }
  .tabs { flex: 1; min-width: 0; display: flex; align-items: flex-end; gap: 1px; height: 100%; padding-top: 8px; --st-on: var(--eg-tool); --st-hov: var(--eg-hov); --st-h: 34px; }
  .grow { flex: 1; }
  .nt { flex: none; width: 28px; height: 28px; margin: 0 0 3px 4px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; cursor: pointer; } .nt:hover { background: var(--eg-hov); }
  .nt.v { width: 100%; height: 34px; margin: 0; display: flex; gap: 9px; padding: 0 11px; border-radius: 9px; justify-content: flex-start; }
  .spn { align-self: center; max-width: 180px; color: var(--eg-muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spb { position: relative; align-self: center; width: 34px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--eg-chip); box-shadow: 0 0 0 .5px var(--eg-line); font-size: 17px; cursor: pointer; } .spb.on { box-shadow: 0 0 0 2px var(--eg-acc); }
  .spb i { position: absolute; top: -5px; right: -6px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; color: #fff; font: 700 10px/16px inherit; font-style: normal; } .y { background: #e5a50a; } .bl { background: var(--eg-acc); }
  .smw { position: absolute; top: 40px; right: 8px; z-index: 86; }
  .sm { width: 300px; max-height: 420px; overflow: auto; padding: 6px; border-radius: 14px; background: var(--ai-pop); box-shadow: 0 0 0 .5px var(--eg-line), 0 18px 44px -14px rgba(0, 0, 0, .45); }
  .sm p { margin: 8px 10px 4px; color: var(--eg-muted); font-size: 11.5px; font-weight: 600; }
  .sm button { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 8px; border: 0; border-radius: 10px; background: none; text-align: left; cursor: pointer; } .sm button:hover { background: var(--eg-hov); } .sm button.cur { box-shadow: inset 3px 0 0 var(--eg-acc); }
  .mini { width: 64px; height: 40px; flex: none; border-radius: 6px; overflow: hidden; box-shadow: 0 0 0 1px var(--eg-line); } .mini :global(.lp) { width: 100%; height: 100%; }
  .tx { display: grid; min-width: 0; } .tx b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx small { color: var(--eg-muted); }
  .ovb { margin-top: 4px; border-top: 1px solid var(--eg-line) !important; border-radius: 0 0 10px 10px !important; } .ovb kbd { margin-left: auto; color: var(--eg-muted); font: inherit; font-size: 11px; }
  .tool { flex: none; display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 8px; background: var(--eg-tool); --om-h: 34px; --om-r: 17px; --om-bg: var(--eg-omni); --om-sh: none; } .tool :global(.aio) { margin: 0 6px; font-size: 14px; }
  .olead { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: var(--eg-tool); color: var(--eg-muted); }
  .ib { position: relative; width: 32px; height: 32px; display: grid; place-items: center; flex: none; border: 0; border-radius: 50%; background: none; font-size: 17px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--eg-hov); } .ib:disabled { opacity: .35; cursor: default; } .ib.lit { color: var(--eg-acc); }
  .ob { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--eg-muted); cursor: pointer; } .ob.lit { color: var(--eg-acc); }
  .av { width: 28px; height: 28px; margin: 0 2px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--eg-acc); color: #fff; font-size: 15px; cursor: pointer; flex: none; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; background: var(--eg-tool); }
  .vt { flex: none; width: 220px; display: flex; flex-direction: column; gap: 2px; padding: 6px; overflow: auto; background: var(--eg-frame); --st-on: var(--eg-tool); --st-hov: var(--eg-hov); }
  .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; background: var(--eg-page); border-top: 1px solid var(--eg-line); }
  .mine { position: absolute; inset: 0; } .mine.hide { visibility: hidden; } .blank { height: 100%; background: var(--eg-page); }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 4px 10px; border-radius: 0 7px 0 0; background: var(--eg-tool); color: var(--eg-muted); box-shadow: 0 0 0 1px var(--eg-line); font-size: 11.5px; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ctl { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 45; display: flex; align-items: center; gap: 10px; max-width: calc(100% - 24px); min-height: 48px; padding: 6px 6px 6px 12px; border-radius: 14px; background: rgba(22, 24, 30, .92); color: #fff; box-shadow: 0 0 0 1px rgba(255, 255, 255, .08), 0 16px 40px -12px rgba(0, 0, 0, .6); backdrop-filter: blur(14px); }
  .ctl.need { box-shadow: 0 0 0 2px #e5a50a, 0 16px 40px -12px rgba(0, 0, 0, .6); } .ctl.you { box-shadow: 0 0 0 2px #22a06b, 0 16px 40px -12px rgba(0, 0, 0, .6); }
  .ctl.nudge { animation: nd .4s; } @keyframes nd { 25% { transform: translateX(calc(-50% - 6px)); } 75% { transform: translateX(calc(-50% + 6px)); } }
  .ci { width: 22px; display: grid; place-items: center; flex: none; } .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; border-right-color: transparent; animation: sp .8s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .ct { display: grid; min-width: 0; } .ct b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 280px; } .ct small { color: rgba(255, 255, 255, .7); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 280px; }
  .ctl button { flex: none; height: 34px; padding: 0 14px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .14); color: #fff; cursor: pointer; } .ctl .p { background: #fff; color: #16181e; font-weight: 600; } .ctl .stop { color: #ff8a80; }
  .tchip { position: absolute; left: 16px; bottom: 16px; z-index: 70; display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 13px; border: 0; border-radius: 10px; background: #17181c; color: #d8dbe2; font: 12px/1 "JetBrains Mono", ui-monospace, Menlo, monospace; box-shadow: 0 12px 30px -12px rgba(0, 0, 0, .6); cursor: pointer; }
  .toast { position: absolute; left: 50%; top: 92px; transform: translateX(-50%); z-index: 110; padding: 10px 17px; border-radius: 10px; background: #202124; color: #fff; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }
  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--eg-tool); }
  .pt { flex: none; display: flex; align-items: center; gap: 8px; padding: calc(6px + env(safe-area-inset-top)) 10px 6px; --om-h: 44px; --om-r: 22px; --om-bg: var(--eg-omni); --om-sh: none; font-size: 16px; } .pt :global(.aio) { flex: 1; min-width: 0; } .pt .spb { width: 44px; height: 44px; }
  .pt :global(.aio-d) { top: calc(100% + 6px); left: 0; right: -52px; max-height: 50vh; }
  .ph .stage { border-top: 0; }
  .pb { flex: none; display: flex; justify-content: space-around; padding: 5px 8px calc(5px + env(safe-area-inset-bottom)); border-top: 1px solid var(--eg-line); }
  .compact .ib { width: 46px; height: 44px; font-size: 21px; } .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font-size: 12px; font-weight: 700; }
  .compact .ctl { flex-wrap: wrap; justify-content: center; width: calc(100% - 24px); } .compact .ctl button { height: 42px; } .compact .ct b, .compact .ct small { max-width: 220px; }
  .sheet { position: absolute; inset: 0; z-index: 60; display: flex; flex-direction: column; background: var(--eg-frame); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } }
  .sh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 16px; font-size: 16px; }
  .sheet .sm { width: auto; max-height: none; flex: 1; border-radius: 0; box-shadow: none; } .sheet .sm button { min-height: 52px; }
  .ovw { position: relative; flex: 1; min-height: 0; } .compact .toast { top: 70px; }
  @media (prefers-reduced-motion: reduce) { .spin { animation: none; } .ctl.nudge, .sheet { animation: none; } .win { transition: none; } }
</style>
