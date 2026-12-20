<!--
  GNOME on a Linux workstation: the black top bar with the workspace pill (Activities), the clock
  with its calendar and notifications, and quick settings (volume, brightness, Wi-Fi, Bluetooth,
  dark style, night light, power). The Activities overview is live: the running window shrinks into
  its workspace, next to it an empty second workspace, with search, the dash of the Linux browsers
  of the iceberg and the app grid. A skin may send "simwindow" events from its title bar: minimize,
  maximize, restore, fullscreen, unfullscreen, snap-left, snap-right.
-->
<script lang="ts">
  import "../skins/chromium/cr.css";
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf, field } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, children }: Props = $props();

  const t = (ru: string, en: string) => (prefs.lang === "ru" ? ru : en);
  const dark = $derived(prefs.dark);
  const name = $derived(nameOf(b, prefs.lang));

  let ws = $state<"max" | "restored" | "left" | "right">("max");
  let min = $state(false);
  let full = $state(false);
  let over = $state(false);
  let grid = $state(false);
  let space = $state(0);
  let q = $state("");
  let fly = $state<"cal" | "quick" | "settings" | "off" | "about" | null>(null);
  let powerOpen = $state(false);
  let locked = $state(false);
  let restarting = $state(false);
  let left = $state(60);
  let wifi = $state(true);
  let bt = $state(true);
  let plane = $state(false);
  let night = $state(false);
  let saver = $state(false);
  let dnd = $state(false);
  let vol = $state(prefs.sound ? 60 : 0);
  let bright = $state(100);
  let winEl = $state<HTMLDivElement>();
  let searchEl = $state<HTMLInputElement>();

  // Accent and background belong to the machine, not to the browser.
  const ACC: [string, string, string][] = [["#3584e4", "Синий", "Blue"], ["#2190a4", "Бирюзовый", "Teal"], ["#3a944a", "Зелёный", "Green"], ["#c88800", "Жёлтый", "Yellow"], ["#ed5b00", "Оранжевый", "Orange"], ["#e62d42", "Красный", "Red"], ["#d56199", "Розовый", "Pink"], ["#9141ac", "Фиолетовый", "Purple"], ["#6f8396", "Сланцевый", "Slate"]];
  interface Conf { acc: string; wall: number }
  const read = (): Conf => { try { return { acc: ACC[0][0], wall: 0, ...JSON.parse(localStorage.getItem("desk.linux") || "{}") }; } catch { return { acc: ACC[0][0], wall: 0 }; } };
  let conf = $state<Conf>(read());
  function setConf(p: Partial<Conf>) { conf = { ...conf, ...p }; try { localStorage.setItem("desk.linux", JSON.stringify(conf)); } catch { /* private mode */ } }
  const WALLS: { n: [string, string]; l: string[]; d: string[] }[] = [
    { n: ["Складки", "Folds"], l: ["#cfe3fb", "#99c1f1", "#62a0ea", "#3584e4", "#1c71d8", "#e6d5f5"], d: ["#0b1526", "#12305f", "#174a94", "#1a5fb4", "#0f2c5c", "#40306b"] },
    { n: ["Янтарь", "Amber"], l: ["#fdf0d8", "#f9d49a", "#f5b15c", "#e78a35", "#c8632a", "#fbe7b0"], d: ["#1a0f08", "#4a2411", "#7d3d17", "#a85520", "#4d1f14", "#6b4a1c"] },
    { n: ["Мох", "Moss"], l: ["#e2f3e2", "#aedcb1", "#73bf85", "#3f9d68", "#26795b", "#d9eca8"], d: ["#08140f", "#123a2a", "#1a5a3f", "#22764f", "#0f3a35", "#475a1e"] },
  ];
  const wall = $derived((WALLS[conf.wall] ?? WALLS[0])[dark ? "d" : "l"]);

  $effect(() => {
    const el = winEl;
    if (!el) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === "minimize") min = true;
      else if (d === "maximize") ws = ws === "max" ? "restored" : "max";
      else if (d === "restore") ws = "restored";
      else if (d === "fullscreen") { full = true; over = false; }
      else if (d === "unfullscreen") full = false;
      else if (d === "snap-left" || d === "snap-l23") ws = "left";
      else if (d === "snap-right" || d === "snap-r13") ws = "right";
    };
    el.addEventListener("simwindow", on);
    return () => el.removeEventListener("simwindow", on);
  });

  // ---------- clock ----------
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 10000); return () => clearInterval(id); });
  const simNow = $derived.by(() => { const d = new Date(now); d.setFullYear(b.sim.year); return d; });
  const loc = $derived(prefs.lang === "ru" ? "ru-RU" : "en-GB");
  const hm = $derived(simNow.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));
  const day = $derived(simNow.toLocaleDateString(loc, { day: "numeric", month: "short" }).replace(".", ""));
  let mon = $state<number | null>(null);
  const cm = $derived(mon ?? simNow.getMonth());
  const days = $derived.by(() => {
    const start = (new Date(b.sim.year, cm, 1).getDay() + 6) % 7;
    return [...Array(start).fill(0), ...Array.from({ length: new Date(b.sim.year, cm + 1, 0).getDate() }, (_, i) => i + 1)];
  });
  const weekdays = $derived(prefs.lang === "ru" ? ["П", "В", "С", "Ч", "П", "С", "В"] : ["M", "T", "W", "T", "F", "S", "S"]);

  // ---------- apps ----------
  const apps = $derived(BROWSERS.filter((x) => x.sim.desk === "linux").sort((a, c) => c.bracket - a.bracket || nameOf(a, "en").localeCompare(nameOf(c, "en"))));
  const qq = $derived(q.trim().toLowerCase());
  const appHits = $derived(qq ? apps.filter((x) => (nameOf(x, "ru") + " " + nameOf(x, "en")).toLowerCase().includes(qq)) : []);
  const recent = $derived([...sim.visits].reverse());
  const pageHits = $derived(qq ? recent.filter((v) => (v.title + v.url).toLowerCase().includes(qq)).slice(0, 5) : []);

  function show() { min = false; space = 0; leave(); }
  function leave() { over = false; grid = false; q = ""; }
  function activities() {
    fly = null;
    if (over) { leave(); return; }
    over = true;
    setTimeout(() => searchEl?.focus({ preventScroll: true }), 30);
  }
  function launch(x: Browser) {
    if (x.id === b.id) { show(); return; }
    leave();
    location.hash = "#/run/" + x.id;
  }
  function openPage(u: string) { fly = null; show(); sim.go(u); }
  function submit() { if (!qq) return; if (appHits[0]) launch(appHits[0]); else openPage(pageHits[0]?.url ?? q); }

  function restart() {
    fly = null; restarting = true;
    setTimeout(() => { restarting = false; sim.tabs = []; sim.ti = 0; sim.boot(); ws = "max"; min = false; full = false; space = 0; leave(); }, 2000);
  }
  let offTimer: ReturnType<typeof setInterval> | undefined;
  function powerOff() {
    powerOpen = false; fly = "off"; left = 60;
    clearInterval(offTimer);
    offTimer = setInterval(() => { if (fly !== "off") { clearInterval(offTimer); return; } if (--left <= 0) { clearInterval(offTimer); sim.exit(); } }, 1000);
  }
  $effect(() => () => clearInterval(offTimer));
  $effect(() => { const on = vol > 0; if (on !== prefs.sound) prefs.setSound(on); });

  function onkeydowncapture(e: KeyboardEvent) {
    if (compact) return;
    if (e.altKey && e.key === "F1") { activities(); e.preventDefault(); e.stopPropagation(); return; }
    if (e.key !== "Escape") return;
    if (locked) locked = false;
    else if (fly) fly = null;
    else if (over) { if (q) q = ""; else if (grid) grid = false; else leave(); }
    else return;
    e.stopPropagation(); e.preventDefault();
  }
  $effect(() => {
    if (!fly) { powerOpen = false; return; }
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-gfly]")) fly = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  const toggle = (f: typeof fly) => { mon = null; powerOpen = false; fly = fly === f ? null : f; };
</script>

{#snippet paper(id: string)}
  <svg class="wall" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="{id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color={wall[0]} /><stop offset="1" stop-color={wall[1]} /></linearGradient>
      <linearGradient id="{id}b" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color={wall[1]} /><stop offset="1" stop-color={wall[2]} /></linearGradient>
      <linearGradient id="{id}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color={wall[2]} /><stop offset="1" stop-color={wall[3]} /></linearGradient>
      <linearGradient id="{id}d" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color={wall[3]} /><stop offset="1" stop-color={wall[4]} /></linearGradient>
      <linearGradient id="{id}e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color={wall[5]} /><stop offset="1" stop-color={wall[1]} /></linearGradient>
      <filter id="{id}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="26" flood-color="#000" flood-opacity={dark ? 0.5 : 0.22} /></filter>
    </defs>
    <rect width="1600" height="1000" fill="url(#{id}a)" />
    <g filter="url(#{id}s)"><path d="M-60 620 620 60q50-42 100 0L1380 620 900 1080H-60Z" fill="url(#{id}b)" /></g>
    <g filter="url(#{id}s)"><path d="M560 1080 1110 420q46-54 96-4L1700 900V1080Z" fill="url(#{id}c)" /></g>
    <g filter="url(#{id}s)"><path d="M1700 80V700L1330 330q-38-40 2-78L1520 40Z" fill="url(#{id}e)" /></g>
    <g filter="url(#{id}s)"><path d="M-60 1080V700L300 480q44-28 80 10L960 1080Z" fill="url(#{id}d)" /></g>
  </svg>
{/snippet}

<svelte:window {onkeydowncapture} />

{#if compact}
  <div class="gnc">{@render children()}</div>
{:else}
  <div class="gn" class:dark class:over class:grid class:hasq={!!qq} class:full style:--acc={conf.acc}>
    <div class="space s1" style:--i={0 - space}>
      {@render paper("g1")}
      <div class="area"><div class="win s-{ws}" class:min class:full bind:this={winEl}>{@render children()}</div></div>
      {#if over}<button class="pick" onclick={show} aria-label={min ? t("Рабочее место 1", "Workspace 1") : t(`Вернуться к окну: ${sim.tab?.title || name}`, `Back to window: ${sim.tab?.title || name}`)}>{#if !min}<span class="wname">{@html mark(b)}<b>{sim.tab?.title || name}</b></span>{/if}</button>{/if}
    </div>
    <div class="space s2" style:--i={1 - space}>
      {@render paper("g2")}
      {#if over}<button class="pick" onclick={() => { if (space === 1) leave(); else space = 1; }} aria-label={t("Рабочее место 2", "Workspace 2")}></button>{/if}
    </div>

    {#if over}
      <label class="find" data-gfly><Icon name="magnifying-glass" size="16px" />
        <input bind:this={searchEl} bind:value={q} placeholder={t("Введите для поиска", "Type to search")} spellcheck="false" autocomplete="off" onkeydown={(e) => { if (e.key === "Enter") submit(); }} />
        {#if q}<button onclick={() => (q = "")} aria-label={t("Очистить", "Clear")}><Icon name="x" size="14px" /></button>{/if}</label>
      {#if qq}
        <div class="res">
          {#if appHits.length}<div class="rapps">{#each appHits as x (x.id)}<button class="ga" onclick={() => launch(x)}><span class="ico">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span></button>{/each}</div>{/if}
          {#if pageHits.length}<div class="rlist">{#each pageHits as v (v.url)}<button onclick={() => openPage(v.url)}><Icon name="globe" size="20px" /><b>{v.title}</b><small>{v.url.split("/")[0]}</small></button>{/each}</div>{/if}
          <div class="rlist"><button onclick={() => openPage(q)}><Icon name="magnifying-glass" size="20px" /><b>{q}</b><small>{t(`Искать в ${name}`, `Search in ${name}`)}</small></button></div>
        </div>
      {:else if grid}
        <div class="apps">{#each apps as x (x.id)}<button class="ga" onclick={() => launch(x)}><span class="ico">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span></button>{/each}
          <button class="ga" onclick={() => { leave(); fly = "settings"; }}><span class="ico set"><Icon name="gear" size="60%" /></span><span>{t("Настройки", "Settings")}</span></button>
          <button class="ga" onclick={() => { leave(); fly = "about"; }}><span class="ico hlp"><Icon name="question" size="60%" /></span><span>{t("О системе", "About")}</span></button></div>
      {/if}
      <div class="dash" role="toolbar" aria-label={t("Панель избранного", "Dash")}>
        {#each apps as x (x.id)}
          <button class="di" onclick={() => launch(x)} aria-label={nameOf(x, prefs.lang)}><span class="ico">{@html mark(x)}</span><span class="tip">{nameOf(x, prefs.lang)}</span>{#if x.id === b.id}<i class="run"></i>{/if}</button>
        {/each}
        <span class="ds"></span>
        <button class="di" class:on={grid} onclick={() => { q = ""; grid = !grid; }} aria-label={t("Показать приложения", "Show Apps")}><span class="ico gr">{#each Array(9) as _, i (i)}<i></i>{/each}</span><span class="tip">{t("Показать приложения", "Show Apps")}</span></button>
      </div>
    {/if}

    {#if !full}
      <div class="panel">
        <button class="act" class:on={over} onclick={activities} aria-label={t("Обзор", "Activities")} title={t("Обзор", "Activities")}><i class:cur={space === 0}></i><i class:cur={space === 1}></i></button>
        <button class="pb clk" class:on={fly === "cal"} data-gfly onclick={() => toggle("cal")} aria-label={t("Часы и календарь", "Clock and calendar")}>{day}<span>{hm}</span>{#if dnd}<Icon name="bell-slash" size="13px" />{/if}</button>
        <button class="pb sys" class:on={fly === "quick"} data-gfly onclick={() => toggle("quick")} aria-label={t("Системное меню", "System menu")}>
          <Icon name={plane ? "airplane" : wifi ? "wifi-high" : "wifi-slash"} size="16px" /><Icon name={vol > 50 ? "speaker-high" : vol ? "speaker-low" : "speaker-slash"} size="16px" /><Icon name="battery-high" size="18px" />
        </button>
      </div>
    {/if}

    {#if fly === "cal"}
      <div class="pop cal" data-gfly role="dialog" aria-label={t("Календарь", "Calendar")}>
        <div class="msgs">
          {#if recent.length}
            <div class="ml">{#each recent.slice(0, 4) as v (v.url)}<button onclick={() => openPage(v.url)}><span class="ico">{@html mark(b)}</span><span><b>{v.title}</b><small>{v.url.split("/")[0]}</small></span></button>{/each}</div>
          {:else}<div class="none"><Icon name="bell" size="56px" /><b>{t("Нет уведомлений", "No Notifications")}</b></div>{/if}
          <label class="dnd"><span>{t("Не беспокоить", "Do Not Disturb")}</span><input type="checkbox" class="sw" bind:checked={dnd} /></label>
        </div>
        <div class="cbox">
          <button class="today" onclick={() => (mon = null)}><small>{simNow.toLocaleDateString(loc, { weekday: "long" })}</small><b>{simNow.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" })}</b></button>
          <div class="cmh"><button onclick={() => (mon = (cm + 11) % 12)} aria-label={t("Предыдущий месяц", "Previous month")}><Icon name="caret-left" size="14px" /></button><b>{new Date(b.sim.year, cm, 1).toLocaleDateString(loc, { month: "long" })}</b><button onclick={() => (mon = (cm + 1) % 12)} aria-label={t("Следующий месяц", "Next month")}><Icon name="caret-right" size="14px" /></button></div>
          <div class="cg">{#each weekdays as d, i (i)}<small>{d}</small>{/each}{#each days as d, i (i)}<span class:now={d === simNow.getDate() && cm === simNow.getMonth()}>{d || ""}</span>{/each}</div>
          <div class="ev"><b>{t("Сегодня", "Today")}</b><small>{t("Нет событий", "No Events")}</small></div>
        </div>
      </div>
    {/if}

    {#if fly === "quick"}
      <div class="pop quick" data-gfly role="dialog" aria-label={t("Системное меню", "System menu")}>
        <div class="qh"><span class="chip"><Icon name="battery-high" size="18px" />84%</span><span class="sp"></span>
          <button class="rb" onclick={() => (fly = "settings")} aria-label={t("Настройки", "Settings")} title={t("Настройки", "Settings")}><Icon name="gear" size="18px" /></button>
          <button class="rb" onclick={() => { fly = null; locked = true; }} aria-label={t("Заблокировать экран", "Lock Screen")} title={t("Заблокировать экран", "Lock Screen")}><Icon name="lock-simple" size="18px" /></button>
          <button class="rb" class:on={powerOpen} onclick={() => (powerOpen = !powerOpen)} aria-label={t("Выключение", "Power")} aria-expanded={powerOpen} title={t("Выключение", "Power")}><Icon name="power" size="18px" /></button></div>
        {#if powerOpen}
          <div class="pwm"><b>{t("Выключение", "Power Off")}</b>
            <button onclick={() => { fly = null; locked = true; }}>{t("Ждущий режим", "Suspend")}</button>
            <button onclick={restart}>{t("Перезапустить...", "Restart...")}</button>
            <button onclick={powerOff}>{t("Выключить...", "Power Off...")}</button>
            <hr /><button onclick={() => sim.exit()}>{t("Завершить сеанс...", "Log Out...")}</button></div>
        {/if}
        <label class="sl"><Icon name={vol ? "speaker-high" : "speaker-slash"} size="18px" /><input type="range" min="0" max="100" bind:value={vol} aria-label={t("Громкость", "Volume")} /></label>
        <label class="sl"><Icon name="sun" size="18px" /><input type="range" min="30" max="100" bind:value={bright} aria-label={t("Яркость", "Brightness")} /></label>
        <div class="tg">
          <button class:on={wifi && !plane} onclick={() => { wifi = !wifi; plane = false; }} aria-pressed={wifi}><Icon name={wifi && !plane ? "wifi-high" : "wifi-slash"} size="18px" /><span>Wi-Fi<small>{wifi && !plane ? "Floe-5G" : t("Выкл.", "Off")}</small></span></button>
          <button class:on={bt && !plane} onclick={() => (bt = !bt)} aria-pressed={bt}><Icon name="share-network" size="18px" /><span>Bluetooth</span></button>
          <button class:on={saver} onclick={() => (saver = !saver)} aria-pressed={saver}><Icon name="leaf" size="18px" /><span>{t("Питание", "Power Mode")}<small>{saver ? t("Экономия", "Power Saver") : t("Сбалансированный", "Balanced")}</small></span></button>
          <button class:on={night} onclick={() => (night = !night)} aria-pressed={night}><Icon name="moon-stars" size="18px" /><span>{t("Ночной свет", "Night Light")}</span></button>
          <button class:on={dark} onclick={() => prefs.setTheme(dark ? "light" : "dark")} aria-pressed={dark}><Icon name="circle-half" size="18px" /><span>{t("Тёмный стиль", "Dark Style")}</span></button>
          <button class:on={plane} onclick={() => (plane = !plane)} aria-pressed={plane}><Icon name="airplane" size="18px" /><span>{t("Режим полёта", "Airplane Mode")}</span></button>
        </div>
      </div>
    {/if}

    {#if fly === "settings" || fly === "about"}
      <div class="dlg" data-gfly role="dialog" aria-label={fly === "about" ? t("О системе", "About") : t("Внешний вид", "Appearance")}>
        <header><b>{fly === "about" ? t("О системе", "About") : t("Внешний вид", "Appearance")}</b><button onclick={() => (fly = null)} aria-label={t("Закрыть панель", "Close panel")}><svg viewBox="0 0 10 10"><path d="M1.500 1.500l7 7M8.500 1.500l-7 7" /></svg></button></header>
        {#if fly === "settings"}
          <h4>{t("Стиль", "Style")}</h4>
          <div class="styles">
            {#each [["light", t("Светлый", "Light")], ["dark", t("Тёмный", "Dark")]] as [v, l] (v)}
              <button class:on={(v === "dark") === dark} onclick={() => prefs.setTheme(v as "light" | "dark")} aria-pressed={(v === "dark") === dark}><i class="st-{v}"></i>{l}</button>
            {/each}
          </div>
          <h4>{t("Цвет акцента", "Accent Color")}</h4>
          <div class="accs">{#each ACC as [c, ru, en] (c)}<button class:on={conf.acc === c} style:--c={c} onclick={() => setConf({ acc: c })} aria-label={t(ru, en)} title={t(ru, en)}></button>{/each}</div>
          <h4>{t("Фон", "Background")}</h4>
          <div class="styles w3">{#each WALLS as x, i (i)}<button class:on={conf.wall === i} onclick={() => setConf({ wall: i })} aria-pressed={conf.wall === i}><i style:background="linear-gradient(140deg,{x[dark ? 'd' : 'l'][0]} 25%,{x[dark ? 'd' : 'l'][2]} 25% 55%,{x[dark ? 'd' : 'l'][3]} 55% 80%,{x[dark ? 'd' : 'l'][4]} 80%)"></i>{t(...x.n)}</button>{/each}</div>
        {:else}
          <div class="ab"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46" fill={conf.acc} /><path d="M26 62 48 26l22 36Z" fill="#fff" opacity=".95" /><path d="M38 70h20" stroke="#fff" stroke-width="6" stroke-linecap="round" /></svg>
            <dl><dt>{t("Система", "Operating System")}</dt><dd>Linux</dd><dt>{t("Рабочий стол", "Desktop")}</dt><dd>GNOME</dd><dt>{t("Запущено", "Running")}</dt><dd>{b.sim.ver}</dd><dt>{t("Движок", "Engine")}</dt><dd>{field(b, "eng", prefs.lang)}</dd><dt>{t("Год", "Year")}</dt><dd>{b.sim.year}</dd></dl></div>
        {/if}
      </div>
    {/if}

    {#if fly === "off"}
      <div class="scrim"><div class="ask" data-gfly role="alertdialog" aria-label={t("Выключение", "Power Off")}>
        <h3>{t("Выключить", "Power Off")}</h3><p>{t(`Система автоматически выключится через ${left} с.`, `The system will power off automatically in ${left} seconds.`)}</p>
        <div><button onclick={() => (fly = null)}>{t("Отмена", "Cancel")}</button><button class="red" onclick={() => sim.exit()}>{t("Выключить", "Power Off")}</button></div></div></div>
    {/if}

    {#if night}<div class="night" aria-hidden="true"></div>{/if}
    <div class="dim" style:opacity={1 - bright / 100} aria-hidden="true"></div>
    {#if locked}
      <button class="lock" onclick={() => (locked = false)} aria-label={t("Разблокировать", "Unlock")}><span class="lt">{hm}</span><span class="ld">{simNow.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</span><span class="lu">{t("Нажмите, чтобы разблокировать", "Click to unlock")}</span></button>
    {/if}
    {#if restarting}<div class="boot" role="status" aria-label={t("Перезапуск", "Restarting")}><i></i></div>{/if}
  </div>
{/if}

<style>
  .gnc { position: absolute; inset: 0; background: #000; }
  .gn { --pop: #fafafb; --ink: #222226; --card: #fff; --soft: rgba(0, 0, 0, .07); --line: rgba(0, 0, 0, .12); --ov: #e2e2e6; --oink: #2a2a2e; --dashbg: rgba(255, 255, 255, .62);
    position: absolute; inset: 0; overflow: hidden; background: var(--ov); color: var(--ink); font: 14px/1.35 "Adwaita Sans", "CR Adwaita", Cantarell, "CR Noto", system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .gn.dark { --pop: #36363a; --ink: #fff; --card: #47474c; --soft: rgba(255, 255, 255, .1); --line: rgba(255, 255, 255, .12); --ov: #222226; --oink: #fff; --dashbg: rgba(255, 255, 255, .1); }
  button, input { font: inherit; color: inherit; }
  button { cursor: default; }
  .wall { position: absolute; inset: 0; width: 100%; height: 100%; }

  /* workspaces: full screen normally, cards in the overview */
  .space { position: absolute; inset: 0; transition: transform .3s cubic-bezier(.2, .8, .2, 1), border-radius .3s, opacity .2s; }
  .s2 { transform: translateX(calc(var(--i) * 100%)); }
  .gn:not(.over) .s1:not([style*="--i: 0"]) { transform: translateX(calc(var(--i) * 100%)); }
  .gn:not(.over) .s2[style*="--i: 1"] { visibility: hidden; }
  .over .space { overflow: hidden; border-radius: 38px; transform: translateY(-6px) translateX(calc(var(--i) * 73%)) scale(.7); box-shadow: 0 20px 60px rgba(0, 0, 0, .35); }
  .over .area { pointer-events: none; }
  .over .win:not(.min) { transform: scale(.9); border-radius: 14px; overflow: hidden; }
  .grid .space, .hasq .space { opacity: 0; pointer-events: none; }
  .area { position: absolute; left: 0; right: 0; top: 32px; bottom: 0; }
  .win { position: absolute; inset: 0; transition: inset .22s, transform .28s cubic-bezier(.2, .8, .2, 1), opacity .2s; box-shadow: 0 6px 30px rgba(0, 0, 0, .35); }
  .win.s-restored { inset: 4% 9% 7%; border-radius: 14px; --win-r: 14px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .18), 0 18px 60px rgba(0, 0, 0, .45); }
  .win.s-left { inset: 0 50% 0 0; } .win.s-right { inset: 0 0 0 50%; }
  .win.min { transform: translate(-46%, -46%) scale(.05); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 800; }
  .pick { position: absolute; inset: 0; z-index: 900; border: 0; background: transparent; }
  .wname { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; max-width: 60%; }
  .wname :global(.mk) { --s: 84px; box-shadow: 0 6px 16px rgba(0, 0, 0, .4); }
  .wname b { padding: 8px 20px; border-radius: 999px; background: rgba(0, 0, 0, .75); color: #fff; font-size: 20px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; opacity: 0; transition: opacity .15s; }
  .pick:hover .wname b, .pick:focus-visible .wname b { opacity: 1; }

  /* top bar */
  .panel { position: absolute; z-index: 60; left: 0; right: 0; top: 0; height: 32px; display: flex; align-items: center; justify-content: space-between; padding: 0 4px; background: #000; color: #f6f6f7; font-weight: 600; transition: background .25s; }
  .over .panel { background: transparent; color: var(--oink); }
  .act, .pb { height: 26px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; display: flex; align-items: center; gap: 8px; }
  .act:hover, .pb:hover { background: rgba(140, 140, 148, .28); }
  .act.on, .pb.on { background: rgba(140, 140, 148, .42); }
  .act i { width: 8px; height: 8px; border-radius: 4px; background: currentColor; opacity: .5; transition: width .2s, opacity .2s; }
  .act i.cur { width: 32px; opacity: 1; }
  .clk { position: absolute; left: 50%; transform: translateX(-50%); font-variant-numeric: tabular-nums; }
  .sys { gap: 10px; }

  /* overview */
  .find { position: absolute; z-index: 40; left: 50%; top: 44px; transform: translateX(-50%); width: 340px; max-width: 80%; height: 40px; display: flex; align-items: center; gap: 10px; padding: 0 16px; border-radius: 999px; background: var(--dashbg); color: var(--oink); box-sizing: border-box; animation: in .25s; }
  .find:focus-within { box-shadow: 0 0 0 2px var(--acc); }
  .find input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; }
  .find input::placeholder { color: inherit; opacity: .6; }
  .find button { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: var(--soft); display: grid; place-items: center; }
  .dash { position: absolute; z-index: 40; left: 50%; bottom: 12px; transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-radius: 26px; background: var(--dashbg); animation: in .25s; }
  @keyframes in { from { opacity: 0; } }
  .di { position: relative; width: 64px; height: 64px; padding: 6px; border: 0; border-radius: 16px; background: transparent; }
  .di:hover, .di.on { background: var(--soft); }
  .ico { width: 100%; height: 100%; display: grid; place-items: center; container-type: size; }
  .ico :global(.mk) { width: 100%; height: 100%; font-size: 40cqw; box-shadow: 0 2px 5px rgba(0, 0, 0, .25); }
  .gr { grid-template-columns: repeat(3, 8px); gap: 7px; place-content: center; }
  .gr i { width: 8px; height: 8px; border-radius: 50%; background: var(--oink); }
  .run { position: absolute; left: 50%; bottom: -2px; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--oink); }
  .ds { width: 1px; height: 46px; margin: 0 4px; background: var(--line); }
  .tip { position: absolute; left: 50%; bottom: calc(100% + 16px); transform: translateX(-50%); padding: 5px 12px; border-radius: 10px; background: rgba(0, 0, 0, .86); color: #fff; font-size: 13px; white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity .12s; }
  .di:hover .tip, .di:focus-visible .tip { opacity: 1; }
  .apps { position: absolute; z-index: 30; left: 50%; top: 120px; bottom: 120px; transform: translateX(-50%); width: min(920px, 92%); display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 180px)); gap: 18px; place-content: center; color: var(--oink); animation: in .2s; }
  .ga { display: grid; justify-items: center; gap: 10px; padding: 18px 8px 14px; border: 0; border-radius: 22px; background: transparent; color: var(--oink); font-weight: 600; text-align: center; }
  .ga:hover { background: var(--soft); }
  .ga .ico { width: 88px; height: 88px; }
  .ga > span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ico.set, .ico.hlp { border-radius: 22%; background: linear-gradient(#c0bfbc, #9a9996); color: #3d3846; }
  .ico.hlp { background: linear-gradient(#62a0ea, #1c71d8); color: #fff; }
  .res { position: absolute; z-index: 30; left: 50%; top: 104px; transform: translateX(-50%); width: min(760px, 92%); display: grid; gap: 12px; color: var(--oink); }
  .rapps { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px; border-radius: 24px; background: var(--dashbg); }
  .rapps .ga { width: 132px; }
  .rapps .ico { width: 72px; height: 72px; }
  .rlist { display: grid; padding: 8px; border-radius: 24px; background: var(--dashbg); }
  .rlist button { display: flex; align-items: center; gap: 14px; min-height: 48px; padding: 0 16px; border: 0; border-radius: 16px; background: transparent; text-align: left; }
  .rlist button:hover { background: var(--soft); }
  .rlist b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rlist small { opacity: .65; }

  /* popovers */
  .pop { position: absolute; z-index: 70; top: 38px; border-radius: 26px; background: var(--pop); color: var(--ink); box-shadow: 0 0 0 1px rgba(0, 0, 0, .12), 0 12px 40px rgba(0, 0, 0, .4); animation: pin .16s ease-out; }
  @keyframes pin { from { opacity: 0; transform: translateY(-8px); } }
  .cal { left: 50%; margin-left: -350px; width: 700px; display: grid; grid-template-columns: 1fr 300px; padding: 16px; gap: 16px; box-sizing: border-box; }
  .msgs { display: flex; flex-direction: column; min-height: 330px; }
  .none { flex: 1; display: grid; place-content: center; justify-items: center; gap: 12px; opacity: .55; }
  .ml { flex: 1; display: grid; gap: 8px; align-content: start; }
  .ml button { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border: 0; border-radius: 16px; background: var(--card); text-align: left; box-shadow: 0 1px 3px rgba(0, 0, 0, .1); }
  .ml button:hover { filter: brightness(.96); } .dark .ml button:hover { filter: brightness(1.12); }
  .ml .ico { width: 32px; height: 32px; flex: none; }
  .ml span:last-child { display: grid; min-width: 0; } .ml b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ml small, .ev small { opacity: .6; }
  .dnd { display: flex; align-items: center; gap: 12px; padding: 12px 6px 2px; font-weight: 600; }
  .sw { appearance: none; -webkit-appearance: none; width: 46px; height: 26px; margin: 0; border-radius: 13px; background: color-mix(in srgb, var(--ink) 20%, transparent); position: relative; transition: background .15s; }
  .sw::after { content: ""; position: absolute; left: 3px; top: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: left .15s; }
  .sw:checked { background: var(--acc); } .sw:checked::after { left: 23px; }
  .cbox { display: grid; gap: 10px; align-content: start; }
  .today { display: grid; padding: 8px 14px; border: 0; border-radius: 14px; background: transparent; text-align: left; } .today:hover { background: var(--soft); }
  .today small { text-transform: capitalize; opacity: .7; font-weight: 600; } .today b { font-size: 18px; }
  .cmh { display: flex; align-items: center; text-align: center; } .cmh b { flex: 1; text-transform: capitalize; }
  .cmh button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; background: transparent; display: grid; place-items: center; } .cmh button:hover { background: var(--soft); }
  .cg { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-size: 13px; font-variant-numeric: tabular-nums; }
  .cg > * { height: 32px; display: grid; place-items: center; } .cg small { opacity: .5; font-weight: 700; }
  .cg .now { width: 32px; margin: 0 auto; border-radius: 50%; background: var(--acc); color: #fff; font-weight: 700; }
  .ev { display: grid; padding: 12px 14px; border-radius: 16px; background: var(--card); box-shadow: 0 1px 3px rgba(0, 0, 0, .1); }
  .quick { right: 6px; width: 390px; padding: 18px; display: grid; gap: 12px; box-sizing: border-box; }
  .qh { display: flex; align-items: center; gap: 8px; } .sp { flex: 1; }
  .chip { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border-radius: 999px; background: var(--soft); font-weight: 600; }
  .rb { width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; background: var(--soft); display: grid; place-items: center; } .rb:hover, .rb.on { background: color-mix(in srgb, var(--ink) 20%, transparent); }
  .pwm { display: grid; padding: 12px; border-radius: 18px; background: var(--soft); } .pwm b { padding: 2px 12px 8px; font-size: 16px; }
  .pwm button { height: 36px; padding: 0 12px; border: 0; border-radius: 10px; background: transparent; text-align: left; } .pwm button:hover { background: var(--soft); }
  .pwm hr { width: 94%; border: 0; border-top: 1px solid var(--line); margin: 6px auto; }
  .sl { display: flex; align-items: center; gap: 12px; padding: 0 6px; } .sl input { flex: 1; accent-color: var(--acc); }
  .tg { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .tg button { display: flex; align-items: center; gap: 12px; height: 50px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--soft); font-weight: 600; text-align: left; min-width: 0; }
  .tg button:hover { background: color-mix(in srgb, var(--ink) 16%, transparent); }
  .tg button.on { background: var(--acc); color: #fff; } .tg button.on:hover { filter: brightness(1.08); }
  .tg span { display: grid; line-height: 1.15; min-width: 0; } .tg small { font-weight: 400; opacity: .85; overflow: hidden; text-overflow: ellipsis; }

  /* settings */
  .dlg { position: absolute; z-index: 75; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(520px, 94%); padding: 0 24px 24px; border-radius: 16px; background: var(--pop); box-sizing: border-box; box-shadow: 0 0 0 1px rgba(0, 0, 0, .15), 0 24px 80px rgba(0, 0, 0, .5); }
  .dlg header { position: relative; height: 48px; display: grid; place-items: center; margin: 0 -14px; }
  .dlg header button { position: absolute; right: 0; top: 12px; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: var(--soft); display: grid; place-items: center; }
  .dlg header svg { width: 10px; stroke: currentColor; stroke-width: 1.600; }
  .dlg h4 { margin: 14px 2px 8px; }
  .styles { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .styles.w3 { grid-template-columns: repeat(3, 1fr); }
  .styles button { display: grid; gap: 8px; justify-items: center; padding: 0; border: 0; background: transparent; }
  .styles i { width: 100%; height: 108px; border-radius: 12px; box-shadow: 0 0 0 1px var(--line); } .w3 i { height: 84px; }
  .styles .on { font-weight: 700; } .styles .on i { box-shadow: 0 0 0 3px var(--pop), 0 0 0 6px var(--acc); }
  .st-light { background: linear-gradient(#f0f0f2 0 14px, #fff 14px) 60% 70% / 58% 62% no-repeat, linear-gradient(140deg, #99c1f1, #3584e4); }
  .st-dark { background: linear-gradient(#303034 0 14px, #1e1e21 14px) 60% 70% / 58% 62% no-repeat, linear-gradient(140deg, #174a94, #0b1526); }
  .accs { display: flex; gap: 12px; flex-wrap: wrap; padding: 4px 2px; } .accs button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; background: var(--c); } .accs .on { box-shadow: 0 0 0 3px var(--pop), 0 0 0 5px var(--c); }
  .ab { display: grid; justify-items: center; gap: 18px; } .ab svg { width: 110px; }
  .ab dl { width: 100%; display: grid; grid-template-columns: auto 1fr; margin: 0; border-radius: 14px; background: var(--card); overflow: hidden; }
  .ab dt, .ab dd { margin: 0; padding: 10px 16px; border-bottom: 1px solid var(--line); } .ab dt { opacity: .65; } .ab dd { text-align: right; } .ab dl > :nth-last-child(-n + 2) { border: 0; }
  .scrim { position: absolute; inset: 0; z-index: 76; display: grid; place-items: center; background: rgba(0, 0, 0, .5); }
  .ask { width: min(360px, 92%); padding: 28px 24px 20px; border-radius: 26px; background: var(--pop); text-align: center; box-sizing: border-box; }
  .ask h3 { margin: 0 0 8px; font-size: 20px; } .ask p { margin: 0 0 22px; }
  .ask div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .ask button { height: 42px; border: 0; border-radius: 12px; background: var(--soft); font-weight: 600; } .ask .red { background: #c01c28; color: #fff; }
  .night { position: absolute; inset: 0; z-index: 960; pointer-events: none; background: rgba(255, 140, 30, .17); mix-blend-mode: multiply; }
  .dim { position: absolute; inset: 0; z-index: 970; background: #000; pointer-events: none; }
  .lock { position: absolute; inset: 0; z-index: 980; display: flex; flex-direction: column; align-items: center; padding: 22vh 0 8vh; border: 0; background: rgba(12, 14, 24, .45); color: #fff; backdrop-filter: blur(28px); }
  .lt { font-size: 104px; line-height: 1.1; font-weight: 700; font-variant-numeric: tabular-nums; } .ld { font-size: 24px; } .lu { margin-top: auto; opacity: .8; }
  .boot { position: absolute; inset: 0; z-index: 990; background: #000; display: grid; place-items: center; } .boot i { width: 44px; height: 44px; border-radius: 50%; border: 4px solid rgba(255, 255, 255, .2); border-top-color: #fff; animation: rot .9s linear infinite; }
  @keyframes rot { to { transform: rotate(1turn); } }
  @media (max-width: 760px) { .cal { left: 8px; right: 8px; width: auto; margin: 0; } .di { width: 52px; height: 52px; } }
  @media (prefers-reduced-motion: reduce) { .space, .win { transition: none; } .pop, .find, .dash, .apps { animation: none; } }
</style>
