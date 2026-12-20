<!--
  Windows 11: the Bloom wallpaper, a centred taskbar with a working Start menu (search, pinned
  Windows browsers of the iceberg, recent pages, power: sleep, restart, shut down), Task View, quick
  settings (brightness, night light, sound), a calendar under the clock in the simulated year,
  and the window: maximized above the taskbar, or minimized, restored, snapped or full screen when
  the skin's window buttons send "simwindow" events.
-->
<script lang="ts">
  import "../skins/chromium/cr.css";
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, children }: Props = $props();

  const t = (ru: string, en: string) => (prefs.lang === "ru" ? ru : en);
  const dark = $derived(prefs.dark);
  type State = "max" | "restored" | "left" | "right" | "tl" | "tr" | "bl" | "br" | "l23" | "r13";
  let ws = $state<State>("max");
  let min = $state(false);
  let full = $state(false);
  let flyout = $state<"start" | "quick" | "cal" | "power" | "task" | null>(null);
  let allApps = $state(false);
  let q = $state("");
  let sleeping = $state(false);
  let restarting = $state(false);
  let bright = $state(100);
  let night = $state(false);
  let wifi = $state(true);
  let bt = $state(true);
  let plane = $state(false);
  let saver = $state(false);
  let winEl = $state<HTMLDivElement>();
  let searchEl = $state<HTMLInputElement>();

  // Window events from the skin's title bar.
  $effect(() => {
    const el = winEl;
    if (!el) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === "minimize") min = true;
      else if (d === "maximize") ws = ws === "max" ? "restored" : "max";
      else if (d === "restore") ws = "restored";
      else if (d === "fullscreen") full = true;
      else if (d === "unfullscreen") full = false;
      else if (d.startsWith("snap-")) ws = d.slice(5) as State;
    };
    el.addEventListener("simwindow", on);
    return () => el.removeEventListener("simwindow", on);
  });

  // Clock: the time of day now, the date in the simulated year.
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 15000); return () => clearInterval(id); });
  const simNow = $derived.by(() => { const d = new Date(now); d.setFullYear(b.sim.year); return d; });
  const loc = $derived(prefs.lang === "ru" ? "ru-RU" : "en-US");
  const clock = $derived(simNow.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }));
  const date = $derived(simNow.toLocaleDateString(loc, { day: "numeric", month: "numeric", year: "numeric" }));

  // Calendar
  let calMonth = $state<number | null>(null);
  const cm = $derived(calMonth ?? simNow.getMonth());
  const calDays = $derived.by(() => {
    const first = new Date(b.sim.year, cm, 1);
    const start = (first.getDay() + (prefs.lang === "ru" ? 6 : 0)) % 7;
    const n = new Date(b.sim.year, cm + 1, 0).getDate();
    return [...Array(start).fill(0), ...Array.from({ length: n }, (_, i) => i + 1)];
  });
  const weekdays = $derived(prefs.lang === "ru" ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);

  // Apps: the Windows browsers of the iceberg.
  const apps = $derived(BROWSERS.filter((x) => x.sim.desk === "win11").sort((a, c) => nameOf(a, prefs.lang).localeCompare(nameOf(c, prefs.lang))));
  const pinned = $derived([b, ...apps.filter((x) => x.id !== b.id)].slice(0, 18));
  const hits = $derived(q ? apps.filter((x) => (nameOf(x, "ru") + " " + nameOf(x, "en")).toLowerCase().includes(q.toLowerCase())) : []);
  const pageHits = $derived(q ? [...sim.visits].reverse().filter((v) => (v.title + v.url).toLowerCase().includes(q.toLowerCase())).slice(0, 4) : []);
  const recent = $derived([...sim.visits].reverse().slice(0, 6));
  const edge = $derived(BROWSERS.find((x) => x.id === "edge"));

  function launch(x: Browser) {
    flyout = null;
    q = "";
    if (x.id === b.id) { min = false; return; }
    location.hash = "#/run/" + x.id;
  }
  function openStart(search = false) {
    flyout = flyout === "start" ? null : "start";
    allApps = false;
    q = "";
    if (search && flyout) queueMicrotask(() => searchEl?.focus());
  }
  function appButton() {
    flyout = null;
    min = !min;
  }
  function restart() {
    flyout = null;
    restarting = true;
    setTimeout(() => {
      restarting = false;
      sim.tabs = [];
      sim.ti = 0;
      sim.boot();
      ws = "max";
      min = false;
    }, 1800);
  }
  function onkeydowncapture(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (sleeping) { sleeping = false; e.stopPropagation(); e.preventDefault(); return; }
    if (flyout) { flyout = null; e.stopPropagation(); e.preventDefault(); }
  }
  function ago(at: number) {
    const m = Math.round((Date.now() - at) / 60000);
    return m < 1 ? t("Только что", "Just now") : m < 60 ? t(`${m} мин назад`, `${m}m ago`) : t(`${Math.round(m / 60)} ч назад`, `${Math.round(m / 60)}h ago`);
  }
  const winTitle = $derived(sim.tab?.title || nameOf(b, prefs.lang));
</script>

<svelte:window {onkeydowncapture} />

{#if compact}
  <div class="w11c">{@render children()}</div>
{:else}
  <div class="w11" class:dark style:--bright={bright / 100}>
    <svg class="wall" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="w11bg" cx="50%" cy="55%" r="75%"><stop offset="0" stop-color={dark ? "#1c2a4a" : "#dbe8f8"} /><stop offset="1" stop-color={dark ? "#05070d" : "#a9c3e6"} /></radialGradient>
        <linearGradient id="w11p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color={dark ? "#3d7bff" : "#5aa2ff"} /><stop offset=".55" stop-color={dark ? "#0d3fb8" : "#1561e8"} /><stop offset="1" stop-color={dark ? "#061a5c" : "#0a3fb3"} /></linearGradient>
        <linearGradient id="w11q" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color={dark ? "#7fb2ff" : "#a8d0ff"} /><stop offset="1" stop-color={dark ? "#123a9e" : "#2a6be8"} /></linearGradient>
        <filter id="w11blur"><feGaussianBlur stdDeviation="2" /></filter>
      </defs>
      <rect width="1600" height="1000" fill="url(#w11bg)" />
      <g transform="translate(800 560)" filter="url(#w11blur)">
        {#each [-80, -50, -20, 10, 40, 70, 100, 130, 160] as a, i (a)}
          <ellipse rx="150" ry="330" transform="rotate({a}) translate(0 -210)" fill={i % 2 ? "url(#w11q)" : "url(#w11p)"} opacity={0.62 + (i % 3) * 0.1} />
        {/each}
      </g>
    </svg>

    <div class="area">
      <div class="win s-{ws}" class:min class:full bind:this={winEl}>{@render children()}</div>
    </div>

    {#if flyout === "task"}
      <button class="task" onclick={() => (flyout = null)} aria-label={t("Закрыть представление задач", "Close Task View")}>
        <span class="tcard" role="presentation" onclick={(e) => { e.stopPropagation(); min = false; flyout = null; }}>
          <span class="tch">{@html mark(b)}<b>{winTitle}</b></span>
          <span class="tcb">{@html mark(b)}</span>
        </span>
        <span class="desks"><span class="dk on">{t("Рабочий стол 1", "Desktop 1")}</span></span>
      </button>
    {/if}

    {#if !full}
      <div class="bar" role="toolbar" aria-label={t("Панель задач", "Taskbar")}>
        <div class="mid">
          <button class="ti start" class:on={flyout === "start"} onclick={() => openStart()} aria-label={t("Пуск", "Start")} title={t("Пуск", "Start")}>
            <svg viewBox="0 0 24 24" class="logo"><rect x="2" y="2" width="9.5" height="9.5" rx="1" /><rect x="12.5" y="2" width="9.5" height="9.5" rx="1" /><rect x="2" y="12.5" width="9.5" height="9.5" rx="1" /><rect x="12.5" y="12.5" width="9.5" height="9.5" rx="1" /></svg>
          </button>
          <button class="ti srch" onclick={() => openStart(true)} aria-label={t("Поиск", "Search")}><Icon name="magnifying-glass" size="16px" /><span>{t("Поиск", "Search")}</span></button>
          <button class="ti" class:on={flyout === "task"} onclick={() => (flyout = flyout === "task" ? null : "task")} aria-label={t("Представление задач", "Task View")} title={t("Представление задач", "Task View")}>
            <svg viewBox="0 0 24 24" class="tv"><rect x="3" y="6" width="11" height="12" rx="1.5" /><rect x="10" y="3" width="11" height="12" rx="1.5" /></svg>
          </button>
          {#if edge && b.id !== "edge"}
            <button class="ti app" onclick={() => launch(edge)} aria-label={nameOf(edge, prefs.lang)} title={nameOf(edge, prefs.lang)}><span class="mk24">{@html mark(edge)}</span></button>
          {/if}
          <button class="ti app run" class:act={!min} onclick={appButton} aria-label={nameOf(b, prefs.lang)} title={winTitle}><span class="mk24">{@html mark(b)}</span><i></i></button>
        </div>
        <div class="tray">
          <span class="lang" aria-hidden="true">{prefs.lang === "ru" ? "РУС" : "ENG"}</span>
          <button class="qs" class:on={flyout === "quick"} onclick={() => (flyout = flyout === "quick" ? null : "quick")} aria-label={t("Быстрые настройки", "Quick settings")}>
            <Icon name={wifi && !plane ? "wifi-high" : plane ? "airplane" : "wifi-slash"} size="16px" /><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="16px" /><Icon name="battery-high" size="16px" />
          </button>
          <button class="clk" class:on={flyout === "cal"} onclick={() => { calMonth = null; flyout = flyout === "cal" ? null : "cal"; }} aria-label={t("Часы и календарь", "Clock and calendar")}>
            <span>{clock}</span><span>{date}</span>
          </button>
          <button class="bell" onclick={() => { calMonth = null; flyout = flyout === "cal" ? null : "cal"; }} aria-label={t("Уведомления", "Notifications")}><Icon name="bell" size="16px" /></button>
          <button class="peek" onclick={() => { flyout = null; min = !min; }} aria-label={t("Свернуть все окна", "Show desktop")} title={t("Свернуть все окна", "Show desktop")}></button>
        </div>
      </div>
    {/if}

    {#if flyout === "start"}
      <div class="smenu fly" role="dialog" aria-label={t("Пуск", "Start")}>
        <label class="ssearch"><Icon name="magnifying-glass" size="16px" />
          <input bind:this={searchEl} bind:value={q} placeholder={t("Поиск приложений, параметров и документов", "Search for apps, settings, and documents")}
            onkeydown={(e) => { if (e.key === "Enter") { if (hits[0]) launch(hits[0]); else if (pageHits[0]) { flyout = null; min = false; sim.go(pageHits[0].url); } else if (q.trim()) { flyout = null; min = false; sim.go(q); } } }} /></label>
        {#if q}
          <div class="sres">
            <h3>{t("Лучшее соответствие", "Best match")}</h3>
            {#each hits as x (x.id)}
              <button class="srow" onclick={() => launch(x)}><span class="mk32">{@html mark(x)}</span><span><b>{nameOf(x, prefs.lang)}</b><small>{t("Приложение", "App")}</small></span></button>
            {/each}
            {#each pageHits as v (v.url)}
              <button class="srow" onclick={() => { flyout = null; min = false; sim.go(v.url); }}><span class="pg"><Icon name="globe" size="20px" /></span><span><b>{v.title}</b><small>{v.url}</small></span></button>
            {/each}
            <button class="srow" onclick={() => { flyout = null; min = false; sim.go(q); }}><span class="pg"><Icon name="magnifying-glass" size="20px" /></span><span><b>{q}</b><small>{t("Искать в интернете", "Search the web")}</small></span></button>
          </div>
        {:else if allApps}
          <div class="sh"><h3>{t("Все приложения", "All apps")}</h3><button class="pill" onclick={() => (allApps = false)}><Icon name="caret-left" size="12px" />{t("Назад", "Back")}</button></div>
          <div class="alist">
            {#each apps as x (x.id)}
              <button class="srow" onclick={() => launch(x)}><span class="mk24">{@html mark(x)}</span><span><b>{nameOf(x, prefs.lang)}</b></span></button>
            {/each}
          </div>
        {:else}
          <div class="sh"><h3>{t("Закреплённые", "Pinned")}</h3><button class="pill" onclick={() => (allApps = true)}>{t("Все приложения", "All apps")}<Icon name="caret-right" size="12px" /></button></div>
          <div class="grid">
            {#each pinned as x (x.id)}
              <button class="pin" onclick={() => launch(x)} title={nameOf(x, prefs.lang)}><span class="mk32">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span></button>
            {/each}
          </div>
          <div class="sh"><h3>{t("Рекомендуем", "Recommended")}</h3></div>
          <div class="rec">
            {#each recent as v (v.url)}
              <button class="srow" onclick={() => { flyout = null; min = false; sim.go(v.url); }}><span class="pg"><Icon name="file-text" size="20px" /></span><span><b>{v.title}</b><small>{ago(v.at)}</small></span></button>
            {:else}
              <p class="none">{t("Здесь появятся недавно открытые страницы.", "Pages you open recently will show up here.")}</p>
            {/each}
          </div>
        {/if}
        <div class="sfoot">
          <span class="user"><span class="ua"><Icon name="user" size="16px" /></span>{t("Пользователь", "User")}</span>
          <div class="pw">
            <button class="pwr" onclick={() => (flyout = "power")} aria-label={t("Выключение", "Power")} title={t("Выключение", "Power")}><Icon name="power" size="18px" /></button>
          </div>
        </div>
      </div>
    {/if}
    {#if flyout === "power"}
      <div class="power fly" role="menu">
        <button role="menuitem" onclick={() => { flyout = null; sleeping = true; }}><Icon name="moon" size="16px" />{t("Спящий режим", "Sleep")}</button>
        <button role="menuitem" onclick={() => { flyout = null; sim.exit(); }}><Icon name="power" size="16px" />{t("Завершение работы", "Shut down")}</button>
        <button role="menuitem" onclick={restart}><Icon name="arrow-clockwise" size="16px" />{t("Перезагрузка", "Restart")}</button>
      </div>
    {/if}

    {#if flyout === "quick"}
      <div class="quick fly" role="dialog" aria-label={t("Быстрые настройки", "Quick settings")}>
        <div class="tiles">
          <button class:on={wifi && !plane} onclick={() => (wifi = !wifi)}><Icon name={wifi ? "wifi-high" : "wifi-slash"} size="18px" /><span>{wifi ? "Floe-5G" : "Wi-Fi"}</span></button>
          <button class:on={bt} onclick={() => (bt = !bt)}><Icon name="share-network" size="18px" /><span>Bluetooth</span></button>
          <button class:on={plane} onclick={() => (plane = !plane)}><Icon name="airplane" size="18px" /><span>{t("В самолёте", "Airplane mode")}</span></button>
          <button class:on={saver} onclick={() => (saver = !saver)}><Icon name="leaf" size="18px" /><span>{t("Экономия энергии", "Energy saver")}</span></button>
          <button class:on={night} onclick={() => (night = !night)}><Icon name="sun" size="18px" /><span>{t("Ночной свет", "Night light")}</span></button>
          <button class:on={prefs.sound} onclick={() => prefs.setSound(!prefs.sound)}><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="18px" /><span>{t("Звук", "Sound")}</span></button>
        </div>
        <label class="sl"><Icon name="sun" size="18px" /><input type="range" min="30" max="100" bind:value={bright} aria-label={t("Яркость", "Brightness")} /></label>
        <div class="qf"><span><Icon name="battery-high" size="16px" /> 84%</span></div>
      </div>
    {/if}

    {#if flyout === "cal"}
      <div class="cal fly" role="dialog" aria-label={t("Календарь", "Calendar")}>
        <div class="nt"><b>{t("Уведомления", "Notifications")}</b><p>{t("Новых уведомлений нет", "No new notifications")}</p></div>
        <div class="cb">
          <div class="ch"><b>{simNow.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</b></div>
          <div class="cm">
            <span>{new Date(b.sim.year, cm, 1).toLocaleDateString(loc, { month: "long", year: "numeric" })}</span>
            <button onclick={() => (calMonth = (cm + 11) % 12)} aria-label={t("Предыдущий месяц", "Previous month")}><Icon name="caret-up" size="14px" /></button>
            <button onclick={() => (calMonth = (cm + 1) % 12)} aria-label={t("Следующий месяц", "Next month")}><Icon name="caret-down" size="14px" /></button>
          </div>
          <div class="days">
            {#each weekdays as d (d)}<span class="wd">{d}</span>{/each}
            {#each calDays as d, i (i)}<span class:today={d === simNow.getDate() && cm === simNow.getMonth()}>{d || ""}</span>{/each}
          </div>
        </div>
      </div>
    {/if}

    {#if night}<div class="night" aria-hidden="true"></div>{/if}
    <div class="dim" aria-hidden="true"></div>
    {#if sleeping}<button class="sleep" onclick={() => (sleeping = false)} aria-label={t("Разбудить компьютер", "Wake up")}></button>{/if}
    {#if restarting}<div class="boot" role="status"><span class="dots"><i></i><i></i><i></i><i></i><i></i></span><p>{t("Перезагрузка", "Restarting")}</p></div>{/if}
  </div>
{/if}

<style>
  .w11c { position: absolute; inset: 0; background: #000; }
  .w11 { --tb: rgba(238, 241, 246, .82); --tb-ink: #1b1b1b; --fly: rgba(243, 243, 243, .92); --fly-ink: #1b1b1b; --fly-line: rgba(0, 0, 0, .08); --hi: rgba(0, 0, 0, .05); --acc: #005fb8;
    position: absolute; inset: 0; overflow: hidden; font: 13px/1.3 "Segoe UI Variable Text", "Segoe UI", "CR Selawik", "CR Noto", system-ui, sans-serif; color: var(--tb-ink); user-select: none; }
  .w11.dark { --tb: rgba(28, 30, 36, .84); --tb-ink: #f3f3f3; --fly: rgba(36, 38, 44, .94); --fly-ink: #f3f3f3; --fly-line: rgba(255, 255, 255, .08); --hi: rgba(255, 255, 255, .07); --acc: #60cdff; }
  .wall { position: absolute; inset: 0; width: 100%; height: 100%; }
  .area { position: absolute; left: 0; right: 0; top: 0; bottom: 48px; }
  .win { position: absolute; inset: 0; transition: inset .22s cubic-bezier(.2, .9, .3, 1), transform .22s, opacity .22s, border-radius .22s; overflow: hidden; background: #000; }
  .win.s-restored { inset: 5% 9% 7% 9%; border-radius: 8px; box-shadow: 0 24px 60px -10px rgba(0, 0, 0, .55), 0 0 0 1px rgba(0, 0, 0, .25); }
  .win.s-left { inset: 0 50% 0 0; } .win.s-right { inset: 0 0 0 50%; }
  .win.s-l23 { inset: 0 34% 0 0; } .win.s-r13 { inset: 0 0 0 66%; }
  .win.s-tl { inset: 0 50% 50% 0; } .win.s-tr { inset: 0 0 50% 50%; } .win.s-bl { inset: 50% 50% 0 0; } .win.s-br { inset: 50% 0 0 50%; }
  .win.min { transform: translateY(60%) scale(.2); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 30; border-radius: 0; }
  .area:has(.win.full) { bottom: 0; }
  .bar { position: absolute; z-index: 40; left: 0; right: 0; bottom: 0; height: 48px; display: flex; align-items: center; background: var(--tb); backdrop-filter: blur(30px) saturate(1.6); border-top: 1px solid var(--fly-line); }
  .mid { position: absolute; left: 50%; top: 0; bottom: 0; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; }
  .ti { position: relative; height: 40px; min-width: 40px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: default; }
  .ti:hover, .ti.on { background: var(--hi); }
  .logo { width: 22px; height: 22px; fill: #0a74da; }
  .dark .logo { fill: #4cc2ff; }
  .tv { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.5; }
  .srch { width: 150px; justify-content: flex-start; padding: 0 12px; border-radius: 20px; background: var(--hi); margin: 0 4px; color: color-mix(in srgb, var(--tb-ink) 70%, transparent); }
  .mk24, .mk32 { display: inline-grid; }
  .mk24 { --ms: 24px; } .mk32 { --ms: 32px; }
  .mk24 :global(.mk), .mk32 :global(.mk), .tch :global(.mk), .tcb :global(.mk) { --s: var(--ms); box-shadow: none; }
  .run i { position: absolute; bottom: 2px; left: 50%; width: 6px; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--tb-ink) 55%, transparent); transform: translateX(-50%); transition: width .15s; }
  .run.act { background: var(--hi); }
  .run.act i { width: 16px; background: var(--acc); }
  .tray { margin-left: auto; display: flex; align-items: center; gap: 2px; height: 100%; padding-right: 0; }
  .lang { font-size: 12px; padding: 0 8px; }
  .qs, .clk, .bell { height: 40px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: flex; align-items: center; gap: 8px; padding: 0 8px; cursor: default; }
  .qs:hover, .clk:hover, .bell:hover, .qs.on, .clk.on { background: var(--hi); }
  .clk { flex-direction: column; justify-content: center; align-items: flex-end; gap: 1px; font-size: 12px; line-height: 1.2; }
  .peek { width: 8px; height: 100%; border: 0; border-left: 1px solid var(--fly-line); background: transparent; margin-left: 4px; cursor: default; }
  .peek:hover { background: var(--hi); }
  .fly { position: absolute; z-index: 60; bottom: 58px; background: var(--fly); color: var(--fly-ink); border-radius: 8px; border: 1px solid var(--fly-line); box-shadow: 0 32px 64px rgba(0, 0, 0, .28), 0 2px 21px rgba(0, 0, 0, .22);
    backdrop-filter: blur(40px) saturate(1.5); animation: up .18s cubic-bezier(.1, .9, .2, 1); }
  @keyframes up { from { transform: translateY(24px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .fly { animation: none; } }
  .smenu { left: 50%; margin-left: -320px; width: 640px; max-height: calc(100% - 80px); display: flex; flex-direction: column; overflow: hidden; }
  .ssearch { display: flex; align-items: center; gap: 10px; margin: 24px 32px 12px; height: 36px; padding: 0 14px; border-radius: 18px; background: var(--hi); border-bottom: 2px solid var(--acc); }
  .ssearch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; }
  .sh { display: flex; align-items: center; justify-content: space-between; margin: 10px 48px 6px; }
  h3 { margin: 0; font-size: 14px; font-weight: 600; }
  .pill { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border: 1px solid var(--fly-line); border-radius: 4px; background: var(--hi); color: inherit; font: inherit; font-size: 12px; cursor: default; }
  .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px; padding: 4px 36px 8px; }
  .pin { display: flex; flex-direction: column; align-items: center; gap: 8px; height: 84px; padding: 12px 2px 4px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; font-size: 12px; cursor: default; }
  .pin span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pin:hover, .srow:hover { background: var(--hi); }
  .rec { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 2px 36px 16px; min-height: 90px; }
  .srow { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 12px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; min-width: 0; }
  .srow > span:last-child { display: grid; min-width: 0; }
  .srow b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .srow small { opacity: .7; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pg { width: 32px; height: 32px; display: grid; place-items: center; color: var(--acc); flex: none; }
  .none { grid-column: 1 / -1; opacity: .7; margin: 8px 12px; }
  .sres, .alist { padding: 4px 36px 16px; overflow: auto; display: grid; align-content: start; }
  .sres h3 { margin: 4px 12px 6px; }
  .alist { max-height: 420px; }
  .sfoot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; height: 64px; padding: 0 48px; border-top: 1px solid var(--fly-line); background: var(--hi); }
  .user { display: flex; align-items: center; gap: 12px; }
  .ua { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--acc) 25%, transparent); }
  .pwr { width: 40px; height: 40px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; cursor: default; }
  .pwr:hover { background: var(--hi); }
  .power { left: 50%; margin-left: 140px; bottom: 120px; width: 200px; padding: 4px; display: grid; z-index: 61; }
  .power button { display: flex; align-items: center; gap: 12px; height: 36px; padding: 0 12px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .power button:hover { background: var(--hi); }
  .quick { right: 12px; width: 360px; padding: 18px 18px 0; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 8px; }
  .tiles button { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; background: transparent; color: inherit; font: inherit; font-size: 12px; cursor: default; }
  .tiles button :global(svg) { width: 100%; height: 48px; padding: 14px 0; border-radius: 6px; background: var(--hi); border: 1px solid var(--fly-line); box-sizing: border-box; }
  .tiles button.on :global(svg) { background: var(--acc); color: #fff; }
  .dark .tiles button.on :global(svg) { color: #000; }
  .sl { display: flex; align-items: center; gap: 12px; margin: 18px 4px; }
  .sl input { flex: 1; accent-color: var(--acc); }
  .qf { display: flex; align-items: center; height: 48px; margin: 0 -18px; padding: 0 18px; border-top: 1px solid var(--fly-line); background: var(--hi); border-radius: 0 0 8px 8px; }
  .qf span { display: flex; align-items: center; gap: 6px; }
  .cal { right: 12px; width: 334px; display: grid; gap: 12px; background: transparent; border: 0; box-shadow: none; backdrop-filter: none; }
  .nt, .cb { background: var(--fly); border: 1px solid var(--fly-line); border-radius: 8px; box-shadow: 0 32px 64px rgba(0, 0, 0, .28); backdrop-filter: blur(40px); }
  .nt { padding: 14px 16px; }
  .nt p { margin: 10px 0 4px; opacity: .7; text-align: center; }
  .ch { padding: 12px 16px; border-bottom: 1px solid var(--fly-line); text-transform: capitalize; }
  .cm { display: flex; align-items: center; gap: 4px; padding: 10px 12px 4px 16px; }
  .cm span { flex: 1; font-weight: 600; text-transform: capitalize; }
  .cm button { width: 32px; height: 32px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; cursor: default; }
  .cm button:hover { background: var(--hi); }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); padding: 4px 10px 14px; text-align: center; }
  .days span { height: 38px; display: grid; place-items: center; border-radius: 50%; }
  .days .wd { font-weight: 600; height: 30px; }
  .days .today { background: var(--acc); color: #fff; font-weight: 600; }
  .dark .days .today { color: #000; }
  .task { position: absolute; inset: 0 0 48px; z-index: 35; border: 0; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 40px; background: rgba(0, 0, 0, .35); backdrop-filter: blur(24px); cursor: default; color: #fff; font: inherit; }
  .tcard { width: min(560px, 70%); aspect-ratio: 16 / 10; display: flex; flex-direction: column; border-radius: 8px; overflow: hidden; background: rgba(255, 255, 255, .92); color: #1b1b1b; box-shadow: 0 0 0 3px #60cdff, 0 24px 60px rgba(0, 0, 0, .5); }
  .tch { display: flex; align-items: center; gap: 10px; height: 36px; padding: 0 12px; --ms: 18px; text-align: left; }
  .tch b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tcb { flex: 1; display: grid; place-items: center; background: #f3f3f3; --ms: 72px; }
  .desks { display: flex; gap: 12px; }
  .dk { padding: 8px 16px; border-radius: 6px; background: rgba(255, 255, 255, .15); }
  .dk.on { box-shadow: inset 0 -2px 0 #60cdff; }
  .night { position: absolute; inset: 0; z-index: 80; pointer-events: none; background: rgba(255, 140, 30, .16); mix-blend-mode: multiply; }
  .dim { position: absolute; inset: 0; z-index: 81; pointer-events: none; background: #000; opacity: calc(1 - var(--bright)); }
  .sleep { position: absolute; inset: 0; z-index: 90; border: 0; background: #000; cursor: none; }
  .boot { position: absolute; inset: 0; z-index: 90; background: #000; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; font-size: 18px; }
  .dots { position: relative; width: 40px; height: 40px; }
  .dots i { position: absolute; left: 50%; top: 0; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: #fff; transform-origin: 2.5px 20px; animation: orbit 1.6s cubic-bezier(.5, .1, .5, .9) infinite; }
  .dots i:nth-child(2) { animation-delay: .12s; } .dots i:nth-child(3) { animation-delay: .24s; } .dots i:nth-child(4) { animation-delay: .36s; } .dots i:nth-child(5) { animation-delay: .48s; }
  @keyframes orbit { to { transform: rotate(1turn); } }
</style>
