<!--
  BrowserOS neo, macOS, December 2026. An open-source Chromium that outside agents drive: Claude
  Code, Codex or Cursor connect over one local MCP endpoint, and every task opens its own tab
  group (claude/<task>) in the vertical tab strip, apart from your tabs. The new tab is the
  cockpit with live cards; every session is logged in the audit trail and replays like a video;
  an agent stuck at a login hands the tab to you, and you hand it back with a note.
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
  import { AiBase, isSite, inner, hostOf, isGoal, type Row } from "./shared/base.svelte";
  import AiOmni from "./shared/AiOmni.svelte";
  import AiFind from "./shared/AiFind.svelte";
  import AiPages from "./shared/AiPages.svelte";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiComposer from "./shared/AiComposer.svelte";
  import AiMessages from "./shared/AiMessages.svelte";
  import AiRun from "./shared/AiRun.svelte";
  import AiSettings, { type SetSection } from "./shared/AiSettings.svelte";
  import { Crew, type Lane } from "./crew/crew.svelte";
  import LaneView from "./crew/LaneView.svelte";
  import SimTabs from "./crew/SimTabs.svelte";
  import Term, { type TermAgent } from "./crew/Term.svelte";
  import BosCockpit from "./bos/BosCockpit.svelte";
  import BosMcp, { HARNESSES, ENDPOINT } from "./bos/BosMcp.svelte";
  import BosAudit from "./bos/BosAudit.svelte";
  import BosReplay from "./bos/BosReplay.svelte";
  import BosSkills, { type Skill } from "./bos/BosSkills.svelte";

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
    newtab: ["Кокпит", "Cockpit", "squares-four"], mcp: ["MCP", "MCP", "plugs-connected"], audit: ["Журнал", "Audit trail", "clipboard-text"], replay: ["Повтор", "Replay", "play"], skills: ["Навыки", "Skills", "lightning"],
    history: ["История", "History", "clock-counter-clockwise"], bookmarks: ["Закладки", "Bookmarks", "star"], downloads: ["Загрузки", "Downloads", "download-simple"], extensions: ["Расширения", "Extensions", "puzzle-piece"], settings: ["Настройки", "Settings", "gear-six"],
  };
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let on = $state<Record<string, boolean>>(g("mcp", { claude: true }));
  let railOpen = $state(g("rail", false));
  let term = $state(g("term", true));
  // svelte-ignore state_referenced_locally
  let skills = $state<Skill[]>(g("skills", [
    { id: 1, name: t("Гостевая книга Пингвина", "Penguin's guestbook"), goal: t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"), site: "penguin.ice" },
    { id: 2, name: t("Сводка новостей", "News digest"), goal: t("Собери заголовки с news.ice", "Collect the headlines from news.ice"), site: "news.ice" },
  ]));
  $effect(() => { sim.setState("mcp", on); sim.setState("rail", railOpen); sim.setState("term", term); sim.setState("skills", skills); });

  // svelte-ignore state_referenced_locally
  const crew = new Crew(b);
  const GROUP: Record<string, string> = { claude: "#e8710a", codex: "#1e8e3e", cursor: "#9334e6", browseros: "#1a73e8" };
  const color = (who: string) => GROUP[who] ?? "#5f6368";
  const agentName = (who: string) => (who === "browseros" ? "BrowserOS" : HARNESSES.find((h) => h.id === who)?.name ?? who);
  const AGENTS = $derived<TermAgent[]>(["claude", "codex", "cursor"].map((id) => ({ id, name: agentName(id), color: color(id), on: !!on[id] })));
  const slug = (goal: string) => goal.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, "").trim().split(/\s+/).slice(0, 3).join(" ");
  const nameFor = (goal: string, who: string) => `${who}/${slug(goal)}`;
  const connected = $derived(HARNESSES.filter((h) => on[h.id]).length);
  const runner = $derived(AGENTS.find((a) => a.on) ?? null);

  // ---------- which tabs are in the page area: yours (0) or an agent's tab group ----------
  let cur = $state(0);
  const lane = $derived(cur ? crew.lane(cur) ?? null : null);
  const cs = $derived(lane?.sim ?? sim);
  const groups = $derived(crew.lanes);
  let folded = $state<number[]>([]);
  function pick(l: Lane, i?: number) { cur = l.id; if (i !== undefined) l.sim.switchTab(i); l.seen = true; menuOpen = ""; }
  function mine(i?: number) { cur = 0; if (i !== undefined) sim.switchTab(i); menuOpen = ""; }
  function closeGroup(l: Lane) {
    const go = () => { crew.close(l); if (cur === l.id) cur = 0; };
    if (l.busy) sim.confirm(t(`${agentName(l.who)} ещё работает в «${l.name}». Остановить и закрыть группу?`, `${agentName(l.who)} is still working in “${l.name}”. Stop it and close the group?`), go, { title: "BrowserOS" }); else go();
  }
  function closeTab(i = cs.ti) {
    if (lane && cs.tabs.length === 1) { closeGroup(lane); return; }
    cs.closeTab(i);
  }
  // A task the person starts: from the terminal, the assistant, a skill.
  async function run(goal: string, who: string, from?: string) {
    const l = await crew.start(goal, who, { name: nameFor(goal, who), from });
    return l;
  }

  // ---------- neo pages ----------
  const url = $derived(sim.url);
  const site = $derived(isSite(url));
  const page = $derived(inner(url));
  const NEO = ["mcp", "audit", "replay", "skills"];
  const neoPage = $derived(cur === 0 && (url === "newtab" || NEO.includes(page)));
  const sub = $derived(url.split("/").slice(1).map(Number));
  function neo(p: string) {
    mine();
    const u = p === "cockpit" ? "newtab" : "about:" + p;
    if (url === "newtab" || NEO.includes(page)) sim.go(u); else if (p === "cockpit") sim.newTab(); else base.openInner(p, true);
  }
  base.named = (u) => {
    const [p, id] = [inner(u), +u.split("/")[1]];
    if ((p === "audit" || p === "replay") && id) { const l = crew.lane(id); return l ? (p === "replay" ? t("Повтор: ", "Replay: ") : "") + l.name : t("Сеанс закрыт", "Session closed"); }
    return null;
  };
  const caps = $derived(Object.keys(sim.caps).filter((k) => sim.caps[k]).map((k) => "f-" + k).join(" "));
  function openLane(l: Lane) { if (l.busy) pick(l); else neo("audit/" + l.id); }
  function saveSkill(l: Lane) {
    const goal = l.goals[l.goals.length - 1] ?? l.name;
    skills = [...skills, { id: Date.now(), name: l.name.split("/").slice(1).join("/") || goal, goal, site: l.host }];
    base.say(t("Сохранено в навыках", "Saved to Skills"));
  }
  function runSkill(s: Skill) {
    if (!runner) { base.say(t("Сначала подключите агента на странице MCP", "Connect an agent on the MCP page first")); neo("mcp"); return; }
    void run(s.goal, runner.id).then((l) => pick(l));
  }

  // ---------- alerts: an agent waits for you somewhere you are not looking ----------
  let dismissed = $state<string[]>([]);
  const alerts = $derived(crew.lanes.filter((l) => l.state === "need" && l.id !== cur && !dismissed.includes(l.id + ":" + l.need)));
  let note = $state("");

  // ---------- Chat and Assistant: BrowserOS's own agent in the side panel ----------
  let panel = $state<"" | "chat" | "agent">("");
  let askText = $state(""), askCtx = $state<number[]>([]), askId = $state(""), askTasks = $state<number[]>([]);
  const ath = $derived(base.thread(askId));
  function askThread() { const h = base.thread(askId); if (h) return h; const n = base.start(""); askId = n.id; return n; }
  async function askSend(q: string) {
    if (panel === "agent" || isGoal(q)) {
      const l = await run(q, "browseros", cur === 0 && site ? url : undefined);
      askTasks = [...askTasks, l.id];
      return;
    }
    const th = askThread();
    const ids = [...(cur === 0 && site ? [sim.tab.id] : []), ...askCtx.filter((x) => x !== sim.tab.id)];
    askCtx = [];
    base.ask(th, q, { docs: base.docs(ids), ctx: base.titles(ids) });
  }

  // ---------- omnibox ----------
  let nudge = $state(0);
  const toolUrl = $derived(cs.url);
  const shown = $derived(isSite(toolUrl) ? display(toolUrl, true) : toolUrl === "newtab" || toolUrl.startsWith("about:") ? "" : toolUrl);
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
      out.push({ icon: "sparkle", title: q, sub: t("Поручить ассистенту BrowserOS", "Hand it to the BrowserOS assistant"), run: () => { panel = "agent"; void askSend(q); } });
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
  const chip = $derived(lane ? lane.name : neoPage ? "BrowserOS neo" : "");

  // ---------- menus ----------
  let menuOpen = $state<"" | "tabs" | "neo">("");
  const tabSearch = (e: MouseEvent) => base.popFrom(e, [
    ...sim.tabs.map((x, i) => ({ label: base.title(x), icon: base.icon(x.h[x.i] ?? "") ?? "globe-simple", checked: cur === 0 && i === sim.ti, act: () => mine(i) })),
    ...crew.lanes.flatMap((l) => [{ sep: true } as AItem, ...l.sim.tabs.map((x, i) => ({ label: `${l.name} · ${x.title || display(x.h[x.i] ?? "", true) || t("Новая вкладка", "New Tab")}`, icon: "robot", checked: cur === l.id && i === l.sim.ti, act: () => pick(l, i) }))]),
  ], true);
  const appMenu = $derived<AItem[]>([
    { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => { mine(); sim.newTab(); } },
    { label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => { mine(); sim.reopenClosed(); } },
    { sep: true },
    { label: t("Кокпит", "Cockpit"), icon: "squares-four", act: () => neo("cockpit") },
    { label: "MCP", icon: "plugs-connected", act: () => neo("mcp") },
    { label: t("Журнал", "Audit trail"), icon: "clipboard-text", act: () => neo("audit") },
    { label: t("Навыки", "Skills"), icon: "lightning", act: () => neo("skills") },
    { label: t("Терминал агента", "Agent terminal"), icon: "terminal-window", checked: term, act: () => (term = !term) },
    { sep: true },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => { mine(); base.openInner("history"); } },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => { mine(); base.openInner("bookmarks"); } },
    { label: t("Загрузки", "Downloads"), icon: "download-simple", act: () => { mine(); base.openInner("downloads"); } },
    { label: t("Расширения", "Extensions"), icon: "puzzle-piece", act: () => { mine(); base.openInner("extensions"); } },
    { sep: true },
    { label: t("Найти на странице", "Find..."), icon: "magnifying-glass", disabled: !!lane || !site, act: () => base.find() },
    { label: t("Печать...", "Print..."), icon: "printer", disabled: !!lane || !site, act: () => printPage(sim) },
    { label: t(`Масштаб: ${Math.round(cs.zoom * 100)}%`, `Zoom: ${Math.round(cs.zoom * 100)}%`), icon: "magnifying-glass-plus", sub: [{ label: t("Крупнее", "Zoom In"), icon: "plus", act: () => cs.zoomIn() }, { label: t("Мельче", "Zoom Out"), icon: "minus", act: () => cs.zoomOut() }, { label: "100%", icon: "circle", checked: cs.zoom === 1, act: () => cs.setZoom(1) }] },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => { mine(); base.openInner("settings"); } },
    { label: t("Документация BrowserOS", "BrowserOS docs"), icon: "book-open", act: () => { mine(); sim.newTab("wiki.ice/browseros"); } },
    { label: t("BrowserOS на айсберге", "BrowserOS on the Iceberg"), icon: "info", act: () => sim.info() },
  ]);
  const settings = $derived<SetSection[]>([
    { id: "look", icon: "layout", title: t("Внешний вид", "Appearance"), items: [
      { k: "toggle", label: t("Развернуть вертикальные вкладки", "Expand the vertical tab strip"), text: t("Свёрнутая полоса показывает только значки вкладок и цвета групп.", "Collapsed, the strip shows only tab icons and group colours."), on: railOpen, set: (v) => (railOpen = v) },
    ] },
    { id: "agents", icon: "plugs-connected", title: t("Агенты", "Agents"), items: [
      { k: "list", label: t("Сервер MCP", "MCP server"), text: t("Один адрес для всех агентов на этом компьютере.", "One endpoint for every agent on this machine."), rows: [{ t: ENDPOINT, s: t(`подключено ${connected} из ${HARNESSES.length}`, `${connected} of ${HARNESSES.length} connected`), btn: t("Подключения", "Connections"), act: () => neo("mcp") }], none: "" },
      { k: "list", label: t("Группы вкладок агентов", "Agent tab groups"), rows: crew.lanes.map((l) => ({ t: l.name, s: `${agentName(l.who)} · ${l.sim.tabs.length} ${t("вкл.", "tabs")}`, btn: t("Закрыть", "Close"), act: () => closeGroup(l) })), none: t("Агенты ещё не открывали вкладок.", "No agent has opened tabs yet.") },
      { k: "toggle", label: t("Терминал рядом с окном", "Terminal next to the window"), on: term, set: (v) => (term = v) },
    ] },
    { id: "ext", icon: "puzzle-piece", title: t("Расширения", "Extensions"), items: [
      { k: "btn", label: "Manifest V2", text: t("BrowserOS оставил расширения Manifest V2, поэтому uBlock Origin работает.", "BrowserOS kept Manifest V2 extensions, so uBlock Origin works."), btn: t("Расширения", "Extensions"), act: () => { mine(); base.openInner("extensions"); } },
    ] },
    { id: "about", icon: "info", title: "BrowserOS neo", items: [{ k: "btn", label: "BrowserOS neo 0.52.0", text: t("Открытый код под AGPL-3.0. Сделан на Chromium.", "Open source under AGPL-3.0. Built on Chromium."), btn: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);

  base.keys({
    omni: () => omni?.focus(),
    esc: () => { if (menuOpen) { menuOpen = ""; return true; } if (panel) { panel = ""; return true; } return false; },
    newTab: () => { mine(); sim.newTab(); },
    close: () => closeTab(),
  });
  const stateText = (l: Lane) => l.state === "run" ? t(`${agentName(l.who)} работает в этой группе вкладок`, `${agentName(l.who)} is working in this tab group`) : l.state === "need" ? t(`${agentName(l.who)} просит помочь: ${l.need}`, `${agentName(l.who)} needs your help: ${l.need}`) : l.state === "you" ? t("Управляете вы. Сделайте шаг и верните управление.", "You have control. Do the step, then hand it back.") : l.state === "done" ? t(`Готово · ${l.frames.length} инстр.`, `Finished · ${l.frames.length} tools`) : l.state === "stop" ? t("Остановлено", "Stopped") : l.state === "fail" ? t("Не получилось", "Failed") : t("Группа вкладок", "Tab group");
</script>

{#snippet neoRail()}
  <nav class="nr" aria-label="BrowserOS neo">
    <span class="logo" aria-hidden="true">OS</span>
    {#each [["cockpit", "squares-four", t("Кокпит", "Cockpit")], ["mcp", "plugs-connected", "MCP"], ["audit", "clipboard-text", t("Журнал", "Audit trail")], ["skills", "lightning", t("Навыки", "Skills")]] as [p, ic, label] (p)}
      <button class:on={p === "cockpit" ? url === "newtab" : page === p || (p === "audit" && page === "replay")} onclick={() => neo(p)} aria-label={label} title={label}><Icon name={ic} /></button>
    {/each}
    <span class="grow"></span>
    <button onclick={() => { mine(); sim.newTab("wiki.ice/browseros"); }} aria-label={t("Документация", "Docs")} title={t("Документация", "Docs")}><Icon name="book-open" /></button>
    <button onclick={() => { mine(); base.openInner("history"); }} aria-label={t("История", "History")} title={t("История", "History")}><Icon name="clock-counter-clockwise" /></button>
  </nav>
{/snippet}

{#snippet neoPages()}
  <div class="neo">
    {@render neoRail()}
    <div class="np">
      {#if url === "newtab"}<BosCockpit lanes={crew.lanes} {t} {agentName} {color} {connected} onopen={openLane} onall={() => neo("audit")} onconnect={() => neo("mcp")} onterm={() => { term = true; menuOpen = ""; }} />
      {:else if page === "mcp"}<BosMcp {t} {on} onset={(id, v) => (on = { ...on, [id]: v })} say={(s) => base.say(s)} />
      {:else if page === "audit"}<BosAudit lanes={crew.lanes} lane={sub[0] ? crew.lane(sub[0]) ?? null : null} {t} lang={sim.lang} {caps} {agentName} {color} onopen={(l) => neo("audit/" + l.id)} onback={() => neo("audit")} onreplay={(l, at) => neo(`replay/${l.id}${at ? "/" + at : ""}`)} onfinal={(l) => { mine(); sim.newTab(l.url); }} onskill={saveSkill} say={(s) => base.say(s)} />
      {:else if page === "replay"}{@const rl = crew.lane(sub[0])}{#if rl}{#key url}<BosReplay lane={rl} {t} {caps} agent={agentName(rl.who)} start={sub[1] || 0} onback={() => neo("audit/" + rl.id)} />{/key}{:else}<div class="gone"><p>{t("Этот сеанс закрыт вместе с группой вкладок.", "This session was closed with its tab group.")}</p><button onclick={() => neo("audit")}>{t("К журналу", "To the audit trail")}</button></div>{/if}
      {:else if page === "skills"}<BosSkills {skills} {t} runner={runner?.name ?? ""} onrun={runSkill} ondelete={(s) => (skills = skills.filter((x) => x.id !== s.id))} onadd={(name, goal) => (skills = [...skills, { id: Date.now(), name, goal, site: (goal.match(/[a-z]+\.ice/) ?? [""])[0] }])} />{/if}
    </div>
  </div>
{/snippet}

{#snippet laneBar(l: Lane)}
  {#key nudge}<div class="lb" class:need={l.state === "need"} class:you={l.state === "you"} class:end={!l.busy} class:nudge={nudge > 0} style:--g={color(l.who)} role="status">
    <span class="gc">{l.name}</span>
    <span class="lt">{#if l.state === "run"}<span class="spin" aria-hidden="true"></span>{/if}{stateText(l)}</span>
    {#if l.state === "you"}<input bind:value={note} placeholder={t("Заметка агенту (необязательно)", "Note for the agent (optional)")} aria-label={t("Заметка агенту", "Note for the agent")} onkeydown={(e) => { if (e.key === "Enter") { l.handBack(note.trim()); note = ""; } }} />{/if}
    {#if l.state === "run" || l.state === "need"}<button class="p" onclick={() => l.takeOver()}>{t("Перехватить", "Take over")}</button>{/if}
    {#if l.state === "you"}<button class="p" onclick={() => { l.handBack(note.trim()); note = ""; }}>{t("Вернуть агенту", "Hand back")}</button>{/if}
    {#if l.busy}<button class="stop" onclick={() => l.stop()}>{t("Стоп", "Stop")}</button>
    {:else}<button onclick={() => neo("replay/" + l.id)} disabled={!l.frames.length}>{t("Повтор", "Replay")}</button><button onclick={() => closeGroup(l)}>{t("Закрыть группу", "Close group")}</button>{/if}
  </div>{/key}
{/snippet}

{#snippet stageView()}
  <div class="stage">
    <div class="mine" class:hide={cur !== 0}>
      {#if neoPage}{@render neoPages()}
      {:else if base.view === "inner"}{#if page === "settings"}<AiSettings title={t("Настройки", "Settings")} sections={settings} />{:else}<AiPages {base} page={page as "history"} />{/if}
      {:else if base.view === "blank"}<div class="blank"></div>
      {:else}<Viewport {sim} ua="modern" />{/if}
      {#if base.finding && cur === 0}<AiFind {base} />{/if}
      {#if sim.status && !compact && cur === 0}<span class="status">{sim.status}</span>{/if}
    </div>
    {#each crew.lanes as l (l.id)}<LaneView lane={l} shown={cur === l.id} glow color={color(l.who)} name={agentName(l.who)} onblocked={() => (nudge = Date.now())} />{/each}
    {#if lane}{@render laneBar(lane)}{/if}
    {#if alerts.length}<div class="alerts">{#each alerts as l (l.id)}<div class="al" role="alert" style:--g={color(l.who)}><Icon name="hand-pointing" /><span><b>{t(`${agentName(l.who)} ждёт вас`, `${agentName(l.who)} needs you`)}</b><small>{l.name} · {l.need}</small></span><button class="p" onclick={() => pick(l)}>{t("К вкладке", "Go to tab")}</button><button class="x" onclick={() => (dismissed = [...dismissed, l.id + ":" + l.need])} aria-label={t("Позже", "Later")}><Icon name="x" /></button></div>{/each}</div>{/if}
  </div>
{/snippet}

{#snippet railTabs()}
  <div class="rt" class:open={railOpen && !compact}>
    {#if railOpen || compact}
      <SimTabs {sim} active={cur === 0} onpick={(i) => mine(i)} onclose={(i) => { mine(); sim.closeTab(i); }} vertical title={(x) => base.title(x)} icon={(x) => base.icon(x.h[x.i] ?? "")} />
    {:else}
      {#each sim.tabs as x, i (x.id)}{@const ic = base.icon(x.h[x.i] ?? "")}<button class="fv" class:on={cur === 0 && i === sim.ti} onclick={() => mine(i)} aria-label={base.title(x)} title={base.title(x)}>{#if ic}<Icon name={ic} />{:else}<AiFavicon url={x.h[x.i] ?? ""} size={16} busy={x.busy} />{/if}</button>{/each}
    {/if}
    {#each groups as l (l.id)}
      <div class="grp" style:--g={color(l.who)} data-state={l.state}>
        {#if railOpen || compact}
          <div class="gh"><button class="gname" onclick={() => (folded = folded.includes(l.id) ? folded.filter((x) => x !== l.id) : [...folded, l.id])} aria-expanded={!folded.includes(l.id)}><span class="gchip">{l.name}</span>{#if l.busy}<span class="gdot" class:need={l.state === "need" || l.state === "you"} aria-hidden="true"></span>{/if}<Icon name={folded.includes(l.id) ? "caret-right" : "caret-down"} /></button><button class="gx" onclick={() => closeGroup(l)} aria-label={t(`Закрыть группу ${l.name}`, `Close group ${l.name}`)}><Icon name="x" /></button></div>
          {#if !folded.includes(l.id)}<SimTabs sim={l.sim} active={cur === l.id} onpick={(i) => pick(l, i)} onclose={(i) => { if (l.sim.tabs.length === 1) closeGroup(l); else l.sim.closeTab(i); }} vertical locked={l.busy && !l.you} />{/if}
        {:else}
          <button class="gm" class:on={cur === l.id} onclick={() => pick(l)} aria-label={l.name} title={`${l.name} · ${agentName(l.who)}`}>{agentName(l.who)[0]}{#if l.state === "need"}<i aria-hidden="true"></i>{/if}</button>
          {#each l.sim.tabs as x, i (x.id)}<button class="fv" class:on={cur === l.id && i === l.sim.ti} onclick={() => pick(l, i)} aria-label={`${l.name}: ${x.title || t("Новая вкладка", "New Tab")}`} title={x.title}><AiFavicon url={x.h[x.i] ?? ""} size={16} busy={x.busy} /></button>{/each}
        {/if}
      </div>
    {/each}
    <button class="fv add" onclick={() => { mine(); sim.newTab(); }} aria-label={t("Новая вкладка", "New tab")} title={t("Новая вкладка (⌘T)", "New tab (⌘T)")}><Icon name="plus" />{#if railOpen && !compact}<span>{t("Новая вкладка", "New tab")}</span>{/if}</button>
  </div>
{/snippet}

{#snippet omnibox()}
  <AiOmni bind:this={omni} {shown} edit={isSite(toolUrl) ? display(toolUrl, false) : ""} placeholder={t("Искать в Ледорубе или ввести адрес", "Search Icepick or type a URL")} label={t("Адрес и поиск", "Address and search")} rows={rowsOf} onsubmit={typed} progress={cs.tab?.busy ? cs.tab.progress : null}>
    {#snippet lead()}{#if chip}<span class="ochip" style:--g={lane ? color(lane.who) : "var(--bo-acc)"}>{#if lane}<i></i>{:else}<Icon name="squares-four" />{/if}{chip}</span>{:else}<span class="olead"><Icon name={isSite(toolUrl) ? "lock-simple" : "magnifying-glass"} /></span>{/if}{/snippet}
    {#snippet trail()}{#if isSite(toolUrl) && cs === sim}<button type="button" class="ob" class:lit={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} onclick={() => base.bookmark()} aria-label={t("Закладка", "Bookmark")}><Icon name="star" /></button>{/if}{/snippet}
  </AiOmni>
{/snippet}

{#snippet sidePanel()}
  <aside class="sp" aria-label={panel === "chat" ? t("Чат", "Chat") : t("Ассистент", "Assistant")}>
    <header>
      <div class="seg" role="tablist"><button role="tab" aria-selected={panel === "chat"} class:on={panel === "chat"} onclick={() => (panel = "chat")}><Icon name="chat-teardrop-text" />{t("Чат", "Chat")}</button><button role="tab" aria-selected={panel === "agent"} class:on={panel === "agent"} onclick={() => (panel = "agent")}><Icon name="sparkle" />{t("Ассистент", "Assistant")}</button></div>
      <button class="ib" disabled={!ath?.msgs.length && !askTasks.length} onclick={() => { askId = ""; askTasks = []; }} aria-label={t("Новый разговор", "New conversation")}><Icon name="plus" /></button>
      <button class="ib" onclick={() => (panel = "")} aria-label={t("Закрыть панель", "Close the panel")}><Icon name="x" /></button>
    </header>
    <div class="spc">
      {#if ath?.msgs.length}<AiMessages msgs={ath.msgs} oncite={base.cite} onlink={base.link} name="BrowserOS" />{/if}
      {#each askTasks as id (id)}{@const l = crew.lane(id)}{#if l}<div class="atask">{#if l.run}<AiRun run={l.run} onstop={() => l.stop()} oncite={base.cite} onlink={base.link} />{/if}<button class="lnk" onclick={() => pick(l)}><Icon name="browsers" />{t(`Открыть группу ${l.name}`, `Open group ${l.name}`)}</button></div>{/if}{/each}
      {#if !ath?.msgs.length && !askTasks.length}
        <p class="hint">{panel === "chat" ? t("Спросите о странице: ответ останется у вас, ничего не нажимается.", "Ask about the page: it only answers and clicks nothing.") : t("Ассистент делает задачу сам, в своей группе вкладок, на ваших ключах или локальной модели.", "The assistant does the task itself, in its own tab group, on your API keys or a local model.")}</p>
        <div class="tips">{#each panel === "chat" ? [t("Кратко перескажи эту страницу", "Summarize this page"), t("Что здесь главное?", "What matters here?")] : [t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"), t("Найди статью про Netscape", "Find the encyclopedia article on Netscape")] as q (q)}<button onclick={() => askSend(q)}><Icon name={panel === "chat" ? "chat-circle" : "note-pencil"} />{q}</button>{/each}</div>
      {/if}
    </div>
    <div class="spin-w"><AiComposer {base} bind:value={askText} bind:ctx={askCtx} placeholder={panel === "chat" ? t("Спросите о странице", "Ask about this page") : t("Что сделать в браузере?", "What should it do in the browser?")} onsend={askSend} sendIcon="arrow-up" /></div>
  </aside>
{/snippet}

<div class="bo {base.extClass}" class:dark={sim.dark} class:compact bind:this={base.root}>
  {#if compact}
    <div class="ph">
      <div class="pt">{@render omnibox()}<button class="ib tabsb" class:lit={menuOpen === "tabs"} onclick={() => (menuOpen = menuOpen === "tabs" ? "" : "tabs")} aria-label={t("Вкладки и группы", "Tabs and groups")}><span class="cnt">{sim.tabs.length + crew.lanes.reduce((n, l) => n + l.sim.tabs.length, 0)}</span>{#if alerts.length}<i class="dot"></i>{/if}</button></div>
      {@render stageView()}
      <nav class="pb">
        <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" class:lit={neoPage && url === "newtab"} onclick={() => neo("cockpit")} aria-label={t("Кокпит", "Cockpit")}><Icon name="squares-four" /></button>
        <button class="ib" class:lit={term} onclick={() => (term = !term)} aria-label={t("Терминал агента", "Agent terminal")}><Icon name="terminal-window" /></button>
        <button class="ib" class:lit={!!panel} onclick={() => (panel = panel ? "" : "agent")} aria-label={t("Ассистент", "Assistant")}><Icon name="sparkle" /></button>
        <button class="ib" onclick={(e) => base.popFrom(e, appMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button>
      </nav>
      {#if menuOpen === "tabs"}<div class="sheet"><header class="sh"><b>{t("Вкладки", "Tabs")}</b><button class="ib" onclick={() => (menuOpen = "")} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header><div class="shb">{@render railTabs()}</div></div>{/if}
      {#if panel}<div class="sheet">{@render sidePanel()}</div>{/if}
      {#if term}<Term {crew} flavour="neo" agents={AGENTS} {t} compact onshow={(l) => { term = false; pick(l); }} onclose={() => (term = false)} onconnect={() => { term = false; neo("mcp"); }} {nameFor} />{/if}
    </div>
  {:else}
    <div class="win" class:min={base.win.min} class:full={base.win.full}>
      <div class="tool">
        <WkLights {sim} win={base.win} size={12} />
        <button class="ib" onclick={() => cs.back()} disabled={!cs.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <button class="ib" onclick={() => cs.fwd()} disabled={!cs.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
        <button class="ib" onclick={() => (cs.tab?.busy ? cs.stop() : cs.reload())} aria-label={cs.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={cs.tab?.busy ? "x" : "arrow-clockwise"} /></button>
        <button class="ib" onclick={() => neo("cockpit")} aria-label={t("Домой: кокпит", "Home: cockpit")}><Icon name="house" /></button>
        {@render omnibox()}
        <button class="ib" onclick={(e) => base.popFrom(e, [...base.extList.map((x) => ({ label: x.name, icon: x.icon, checked: x.on, act: () => base.toggleExt(x.id) })), { sep: true }, { label: t("Управление расширениями", "Manage Extensions"), icon: "gear-six", act: () => { mine(); base.openInner("extensions"); } }], true)} aria-label={t("Расширения", "Extensions")}><Icon name="puzzle-piece" /></button>
        <span class="vs"></span>
        <button class="tb" class:on={panel === "chat"} onclick={() => (panel = panel === "chat" ? "" : "chat")} aria-pressed={panel === "chat"}><Icon name="chat-teardrop-text" />{t("Чат", "Chat")}</button>
        <button class="tb" class:on={panel === "agent"} onclick={() => (panel = panel === "agent" ? "" : "agent")} aria-pressed={panel === "agent"}><Icon name="sparkle" />{t("Ассистент", "Assistant")}</button>
        <span class="vs"></span>
        <button class="ib" onclick={(e) => base.popFrom(e, [{ label: t("Личный профиль", "Personal profile"), disabled: true }, { label: t("Настройки", "Settings"), icon: "gear-six", act: () => { mine(); base.openInner("settings"); } }], true)} aria-label={t("Профиль", "Profile")}><Icon name="user-circle" /></button>
        <button class="ib" onclick={(e) => base.popFrom(e, appMenu, true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button>
      </div>
      <div class="body">
        <nav class="rail" class:open={railOpen} aria-label={t("Вкладки", "Tabs")}>
          <div class="rtop">
            <button class="fv" onclick={() => (railOpen = !railOpen)} aria-expanded={railOpen} aria-label={railOpen ? t("Свернуть вкладки", "Collapse tabs") : t("Развернуть вкладки", "Expand tabs")} title={railOpen ? t("Свернуть вкладки", "Collapse tabs") : t("Развернуть вкладки", "Expand tabs")}><Icon name="sidebar-simple" /></button>
            <button class="fv" class:on={neoPage} onclick={() => neo("cockpit")} aria-label={t("Кокпит", "Cockpit")} title={t("Кокпит", "Cockpit")}><Icon name="squares-four" /></button>
            <button class="fv" onclick={tabSearch} aria-label={t("Поиск по вкладкам", "Search tabs")} title={t("Поиск по вкладкам", "Search tabs")}><Icon name="magnifying-glass" /></button>
          </div>
          {@render railTabs()}
        </nav>
        {@render stageView()}
        {#if panel}{@render sidePanel()}{/if}
      </div>
      {#if term}<Term {crew} flavour="neo" agents={AGENTS} {t} onshow={(l) => pick(l)} onclose={() => (term = false)} onconnect={() => neo("mcp")} {nameFor} />
      {:else}<button class="tchip" onclick={() => (term = true)}><Icon name="terminal-window" />{t("Терминал · Claude Code", "Terminal · Claude Code")}</button>{/if}
    </div>
    <WkDockTile {sim} {b} win={base.win} />
  {/if}
  {#if base.menu}<ArcMenu items={base.menu.items} x={base.menu.x} y={base.menu.y} onclose={() => (base.menu = null)} />{/if}
  {#if base.toast}<div class="toast" role="status">{base.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="BrowserOS" />
</div>

<style>
  .bo { --bo-frame: #dfe5ea; --bo-tool: #fff; --bo-bg: #f5f8ff; --bo-card: #fff; --bo-ink: #1f2937; --bo-muted: #6b7280; --bo-acc: #1a56db; --bo-soft: #e5edff; --bo-line: #dde3ee; --bo-hov: rgba(31, 41, 55, .06); --bo-navy: #0b1640; --bo-omni: #f1f3f4;
    --bo-sans: "Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Onest", system-ui, sans-serif; --bo-serif: "Iowan Old Style", Georgia, "Times New Roman", serif; --bo-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace;
    --ai-ink: var(--bo-ink); --ai-muted: var(--bo-muted); --ai-acc: var(--bo-acc); --ai-acc-ink: #fff; --ai-line: var(--bo-line); --ai-hov: var(--bo-hov); --ai-chip: #eef2f8; --ai-card: #f6f8fc; --ai-pop: #fff; --ai-page: #fff; --dlg-accent: #1a56db; --am-hi: #1a56db;
    position: relative; width: 100%; height: 100%; color: var(--bo-ink); font: 13px/1.4 var(--bo-sans); user-select: none; -webkit-user-select: none; container-type: inline-size; }
  .dark { --bo-frame: #1b1f27; --bo-tool: #252a33; --bo-bg: #10141d; --bo-card: #181d28; --bo-ink: #e5e9f2; --bo-muted: #97a1b6; --bo-acc: #6d9bff; --bo-soft: rgba(109, 155, 255, .16); --bo-line: #2b3346; --bo-hov: rgba(255, 255, 255, .07); --bo-navy: #0a1230; --bo-omni: #1b1f27;
    --ai-chip: #2b303b; --ai-card: #1e2330; --ai-pop: #252a33; --ai-page: #10141d; --dlg-bg: #252a33; --dlg-ink: #e5e9f2; --am-bg: rgba(37, 42, 51, .96); --am-ink: #e5e9f2; }
  button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--bo-tool); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; z-index: 900; border-radius: 0; }
  .tool { flex: none; display: flex; align-items: center; gap: 3px; height: 50px; padding: 0 10px 0 14px; background: var(--bo-tool); border-bottom: 1px solid var(--bo-line); --om-h: 36px; --om-r: 18px; --om-bg: var(--bo-omni); --om-sh: none; }
  .tool :global(.lights) { margin-right: 12px; } .tool :global(.aio) { margin: 0 6px; font-size: 14px; }
  .olead { width: 22px; height: 22px; display: grid; place-items: center; color: var(--bo-muted); }
  .ochip { display: inline-flex; align-items: center; gap: 6px; max-width: 220px; height: 26px; padding: 0 10px; border-radius: 13px; background: var(--bo-tool); color: var(--bo-ink); font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: 0 0 0 1px var(--bo-line); }
  .ochip i { width: 9px; height: 9px; flex: none; border-radius: 50%; background: var(--g); }
  .ib { position: relative; width: 34px; height: 34px; display: grid; place-items: center; flex: none; border: 0; border-radius: 50%; background: none; font-size: 18px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--bo-hov); } .ib:disabled { opacity: .35; cursor: default; } .ib.lit { color: var(--bo-acc); }
  .ob { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--bo-muted); cursor: pointer; } .ob.lit { color: var(--bo-acc); }
  .vs { width: 1px; height: 20px; margin: 0 6px; background: var(--bo-line); flex: none; }
  .tb { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 10px; border: 0; border-radius: 9px; background: none; font-size: 14px; cursor: pointer; } .tb :global(.ic) { color: #e8710a; font-size: 18px; } .tb:hover, .tb.on { background: var(--bo-hov); } .tb.on { box-shadow: inset 0 -2px 0 #e8710a; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .rail { flex: none; width: 56px; display: flex; flex-direction: column; gap: 4px; padding: 8px 8px 10px; overflow: auto; background: var(--bo-frame); scrollbar-width: none; --st-on: var(--bo-tool); --st-hov: var(--bo-hov); --st-vh: 36px; }
  .rail.open { width: 248px; }
  .rtop { display: flex; flex-direction: column; gap: 4px; padding-bottom: 8px; margin-bottom: 4px; border-bottom: 1px solid rgba(127, 127, 127, .25); } .rail.open .rtop { flex-direction: row; }
  .rt { display: flex; flex-direction: column; gap: 4px; }
  .fv { position: relative; width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: none; font-size: 18px; cursor: pointer; } .fv:hover { background: var(--bo-hov); } .fv.on { background: var(--bo-tool); box-shadow: 0 1px 2px rgba(0, 0, 0, .12); }
  .fv.add { color: var(--bo-muted); } .rt.open .fv.add { width: 100%; display: flex; gap: 10px; padding: 0 11px; justify-content: flex-start; font-size: 13px; } .rt.open .fv.add :global(.ic) { font-size: 16px; }
  .grp { display: flex; flex-direction: column; gap: 3px; padding: 3px 0 3px 4px; margin: 2px 0; border-left: 3px solid var(--g); border-radius: 3px; }
  .rail:not(.open) .grp { padding-left: 0; margin-left: -4px; padding-left: 1px; }
  .gm { position: relative; width: 36px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 6px; background: var(--g); color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; } .gm.on { box-shadow: 0 0 0 2px var(--bo-tool), 0 0 0 3px var(--g); }
  .gm i { position: absolute; top: -4px; right: -4px; width: 10px; height: 10px; border-radius: 50%; background: #f5b400; box-shadow: 0 0 0 2px var(--bo-frame); }
  .gh { display: flex; align-items: center; gap: 2px; }
  .gname { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 4px; border: 0; border-radius: 7px; background: none; cursor: pointer; } .gname:hover { background: var(--bo-hov); }
  .gchip { min-width: 0; padding: 3px 9px; border-radius: 7px; background: var(--g); color: #fff; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gdot { width: 8px; height: 8px; flex: none; border-radius: 50%; background: #34a853; animation: bl 1.4s ease-in-out infinite; } .gdot.need { background: #f5b400; } @keyframes bl { 50% { opacity: .35; } }
  .gx { width: 28px; height: 28px; display: grid; place-items: center; flex: none; border: 0; border-radius: 7px; background: none; color: var(--bo-muted); font-size: 12px; cursor: pointer; } .gx:hover { background: var(--bo-hov); }
  .stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; background: var(--bo-tool); }
  .mine { position: absolute; inset: 0; } .mine.hide { visibility: hidden; } .blank { height: 100%; background: var(--bo-tool); }
  .status { position: absolute; left: 0; bottom: 0; max-width: 60%; padding: 4px 10px; border-radius: 0 7px 0 0; background: var(--bo-tool); color: var(--bo-muted); box-shadow: 0 0 0 1px var(--bo-line); font-size: 11.5px; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .neo { position: absolute; inset: 0; display: flex; background: var(--bo-bg); }
  .nr { flex: none; width: 64px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 0 14px; background: var(--bo-card); border-right: 1px solid var(--bo-line); }
  .logo { width: 38px; height: 38px; display: grid; place-items: center; margin-bottom: 14px; border-radius: 11px; background: var(--bo-acc); color: #fff; font: 800 14px/1 var(--bo-sans); letter-spacing: -.02em; }
  .nr button { width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: 12px; background: none; color: var(--bo-ink); font-size: 21px; cursor: pointer; } .nr button:hover { background: var(--bo-hov); } .nr button.on { background: var(--bo-soft); color: var(--bo-acc); }
  .grow { flex: 1; }
  .np { position: relative; flex: 1; min-width: 0; overflow: auto; container-type: inline-size; user-select: text; -webkit-user-select: text; }
  .np:has(:global(.rp)) { overflow: hidden; }
  .gone { padding: 60px 30px; text-align: center; color: var(--bo-muted); } .gone button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 9px; background: var(--bo-soft); color: var(--bo-acc); cursor: pointer; }
  .lb { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); z-index: 45; display: flex; align-items: center; gap: 10px; max-width: calc(100% - 24px); min-height: 46px; padding: 6px 6px 6px 8px; border-radius: 14px; background: var(--bo-card); box-shadow: 0 0 0 1px var(--bo-line), 0 14px 34px -12px rgba(0, 0, 0, .35); }
  .lb.need { box-shadow: 0 0 0 2px #f5b400, 0 14px 34px -12px rgba(0, 0, 0, .35); } .lb.you { box-shadow: 0 0 0 2px #34a853, 0 14px 34px -12px rgba(0, 0, 0, .35); }
  .lb.nudge { animation: nd .4s; } @keyframes nd { 25% { transform: translateX(calc(-50% - 6px)); } 75% { transform: translateX(calc(-50% + 6px)); } }
  .gc { flex: none; max-width: 200px; padding: 5px 10px; border-radius: 8px; background: var(--g); color: #fff; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lt { display: inline-flex; align-items: center; gap: 8px; min-width: 0; max-width: 380px; font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spin { width: 13px; height: 13px; flex: none; border-radius: 50%; border: 2px solid var(--g); border-right-color: transparent; animation: sp .8s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .lb input { width: 220px; min-height: 34px; padding: 0 10px; border: 1px solid var(--bo-line); border-radius: 8px; background: var(--bo-bg); color: var(--bo-ink); font: inherit; }
  .lb button { flex: none; height: 34px; padding: 0 13px; border: 0; border-radius: 9px; background: var(--bo-hov); cursor: pointer; } .lb .p { background: var(--bo-acc); color: #fff; font-weight: 600; } .lb .stop { color: #c5221f; } .lb button:disabled { opacity: .45; cursor: default; }
  .alerts { position: absolute; right: 14px; bottom: 14px; z-index: 46; display: grid; gap: 8px; width: min(380px, calc(100% - 28px)); }
  .al { display: flex; align-items: center; gap: 10px; padding: 10px 8px 10px 14px; border-radius: 14px; background: var(--bo-card); box-shadow: inset 4px 0 0 var(--g), 0 0 0 1px var(--bo-line), 0 14px 34px -12px rgba(0, 0, 0, .35); font-size: 18px; }
  .al > span { flex: 1; min-width: 0; display: grid; font-size: 13px; } .al small { color: var(--bo-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .al .p { flex: none; height: 34px; padding: 0 12px; border: 0; border-radius: 9px; background: var(--bo-acc); color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; } .al .x { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 0; border-radius: 9px; background: none; color: var(--bo-muted); font-size: 13px; cursor: pointer; }
  .sp { flex: none; width: 360px; display: flex; flex-direction: column; background: var(--bo-card); border-left: 1px solid var(--bo-line); }
  .sp header { flex: none; display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 10px; border-bottom: 1px solid var(--bo-line); }
  .seg { flex: 1; display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: var(--bo-hov); } .seg button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; border: 0; border-radius: 8px; background: none; color: var(--bo-muted); cursor: pointer; } .seg .on { background: var(--bo-card); color: var(--bo-ink); box-shadow: 0 1px 2px rgba(0, 0, 0, .12); }
  .spc { flex: 1; min-height: 0; overflow: auto; padding: 12px; user-select: text; -webkit-user-select: text; }
  .hint { margin: 4px 2px 12px; color: var(--bo-muted); font-size: 13.5px; line-height: 1.5; }
  .tips { display: grid; gap: 6px; } .tips button { display: flex; align-items: center; gap: 9px; min-height: 40px; padding: 6px 12px; border: 1px solid var(--bo-line); border-radius: 10px; background: none; text-align: left; cursor: pointer; } .tips button:hover { background: var(--bo-hov); }
  .atask { display: grid; gap: 6px; margin: 8px 0; } .lnk { display: inline-flex; align-items: center; gap: 7px; justify-self: start; min-height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: var(--bo-soft); color: var(--bo-acc); cursor: pointer; }
  .spin-w { flex: none; padding: 10px; border-top: 1px solid var(--bo-line); }
  .tchip { position: absolute; left: 70px; bottom: 16px; z-index: 70; display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 13px; border: 0; border-radius: 10px; background: #17181c; color: #d8dbe2; font: 12px/1 var(--bo-mono); box-shadow: 0 12px 30px -12px rgba(0, 0, 0, .6); cursor: pointer; }
  .win :global(.term) { left: 72px; }
  .toast { position: absolute; left: 50%; top: 62px; transform: translateX(-50%); z-index: 110; padding: 10px 17px; border-radius: 10px; background: #1f2937; color: #fff; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }
  /* phone */
  .ph { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bo-tool); }
  .pt { flex: none; display: flex; align-items: center; gap: 8px; padding: calc(6px + env(safe-area-inset-top)) 10px 6px; --om-h: 44px; --om-r: 22px; --om-bg: var(--bo-omni); --om-sh: none; font-size: 16px; } .pt :global(.aio) { flex: 1; min-width: 0; }
  .pt :global(.aio-d) { top: calc(100% + 6px); left: 0; right: -52px; max-height: 50vh; } .pt .ochip { max-width: 120px; }
  .tabsb { width: 44px !important; height: 44px !important; } .dot { position: absolute; top: 6px; right: 6px; width: 10px; height: 10px; border-radius: 50%; background: #f5b400; }
  .cnt { min-width: 23px; height: 23px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font-size: 12px; font-weight: 700; }
  .pb { flex: none; display: flex; justify-content: space-around; padding: 5px 8px calc(5px + env(safe-area-inset-bottom)); border-top: 1px solid var(--bo-line); }
  .compact .ib { width: 46px; height: 44px; font-size: 21px; }
  .compact .neo { flex-direction: column; } .compact .nr { width: auto; flex-direction: row; padding: 6px 10px; gap: 4px; border-right: 0; border-bottom: 1px solid var(--bo-line); overflow-x: auto; } .compact .logo { width: 34px; height: 34px; margin: 0 8px 0 0; flex: none; } .compact .nr button { flex: none; }
  .compact .lb { top: auto; bottom: 10px; flex-wrap: wrap; justify-content: center; width: calc(100% - 20px); } .compact .lb button { height: 42px; } .compact .lt { max-width: 100%; white-space: normal; } .compact .lb input { flex: 1; min-width: 0; width: auto; min-height: 42px; font-size: 16px; }
  .compact .alerts { top: 10px; bottom: auto; right: 10px; } .compact .al .p, .compact .al .x { height: 42px; } .compact .al .x { width: 42px; }
  .sheet { position: absolute; inset: 0; z-index: 60; display: flex; flex-direction: column; background: var(--bo-frame); animation: up .2s ease-out; } @keyframes up { from { transform: translateY(30px); opacity: 0; } }
  .sh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: calc(6px + env(safe-area-inset-top)) 8px 6px 16px; font-size: 16px; }
  .shb { flex: 1; min-height: 0; overflow: auto; padding: 6px 12px 20px; --st-on: var(--bo-tool); --st-hov: var(--bo-hov); --st-vh: 48px; font-size: 15px; }
  .shb .fv.add { width: 100%; height: 48px; display: flex; gap: 10px; padding: 0 12px; justify-content: flex-start; } .shb .gname, .shb .gx { min-height: 44px; } .shb .gx { width: 44px; height: 44px; }
  .shb :global(.st-x) { width: 40px; height: 40px; }
  .sheet .sp { width: auto; flex: 1; border-left: 0; } .sheet .sp header { padding-top: calc(8px + env(safe-area-inset-top)); } .compact .seg button { min-height: 40px; } .compact .tips button, .compact .lnk { min-height: 44px; }
  .compact .toast { top: 70px; }
  @media (prefers-reduced-motion: reduce) { .spin, .gdot { animation: none; } .lb.nudge, .sheet { animation: none; } .win { transition: none; } }
</style>
