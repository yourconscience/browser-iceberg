<!--
  Mighty (2021-2022): Chromium running on a computer in a data center, streamed to a Mac app.
  The window is Chrome of 2022 on macOS; Mighty adds what its help centre describes: the ⌘M search,
  meeting reminders (⌘J joins, Esc dismisses), Option+Tab to the last tab with a reminder nudge,
  and Mighty and Debug menus in the macOS menu bar (Reset Host, Run Internet Speed Test, Remove
  Graphical Glitches, Logs, ports, server location, local connection, billing).
  The stream is shown honestly as a simulation: the latency pill, the host panel and the delayed
  click echo use numbers generated in mighty/host.svelte.ts, not measured.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { LOCAL } from "$lib/web/web.js";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_MAC, type CrItem, type Fork } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrNtp from "./CrNtp.svelte";
  import { Host, type Sheet } from "./mighty/host.svelte";
  import MiSheets from "./mighty/MiSheets.svelte";
  import MiPalette from "./mighty/MiPalette.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  const cfg: Fork = { scheme: "chrome", product: "Mighty", short: "Mighty", google: true, translate: true, pages: BASE_PAGES, lastTabCloses: true };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  // svelte-ignore state_referenced_locally
  const host = new Host(sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  let sheet = $state<Sheet>(null);
  let palette = $state(false);
  let panel = $state(false);
  let toast = $state<string | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { toast = s; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast = null), 2600); }

  // ---------- the meeting room on the .ice web, open while Mighty runs ----------
  LOCAL["meet.ice"] = (ctx, path) => {
    const L = ctx.L as (ru: string, en: string) => string;
    const joined = path.startsWith("/join");
    return {
      title: L("Встреча 1:1", "1:1 meeting"), kind: "page",
      html: `<div class="site"><h1>${L("Встреча 1:1", "1:1 meeting")}</h1>
<p>${joined ? L("Вы во встрече. Собеседник ещё не подключился.", "You are in the meeting. The other person has not joined yet.") : L("Комната готова.", "The room is ready.")}</p>
<table><tr><td style="width:240px;height:150px;background:#202124;color:#e8eaed;text-align:center">${L("Камера выключена", "Camera off")}</td></tr></table>
<p><small>${L("Веб-камеры в Mighty в 2022 году работали только в Google Meet; в других приложениях камеры и микрофона не было.", "In 2022 webcams in Mighty worked only in Google Meet; other apps got no camera or microphone.")}</small></p>
<p>${joined ? `<a href="meet.ice/">${L("Выйти из встречи", "Leave the meeting")}</a>` : `<a href="meet.ice/join">${L("Войти", "Join now")}</a>`}</p></div>`,
    };
  };
  $effect(() => () => { delete LOCAL["meet.ice"]; host.destroy(); clearTimeout(toastTimer); });

  // ---------- meeting reminders ----------
  let remind = $state(false);
  $effect(() => {
    if (!host.s.calendar) return;
    const id = setTimeout(() => (remind = true), 20000);
    return () => clearTimeout(id);
  });
  function join() { remind = false; sim.newTab("meet.ice/join"); }

  // ---------- Option+Tab ----------
  let mru: number[] = [];
  let byKey = false;
  let clicks = 0;
  let nudge = $state(false);
  let swatch = $state<number[] | null>(null);
  let swTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const id = sim.tab?.id;
    if (id === undefined) return;
    if (mru[0] !== id) {
      if (!byKey && mru.length && host.s.optTabNudges && ++clicks === 4) nudge = true;
      byKey = false;
      mru = [id, ...mru.filter((x) => x !== id && sim.tabs.some((tb) => tb.id === x))];
    }
  });
  function optTab(back: boolean) {
    const order = mru.filter((x) => sim.tabs.some((tb) => tb.id === x));
    if (order.length < 2) return;
    const id = back ? order[order.length - 1] : order[1];
    byKey = true;
    sim.switchTab(sim.tabs.findIndex((tb) => tb.id === id));
    swatch = order.slice(0, 5);
    clearTimeout(swTimer);
    swTimer = setTimeout(() => (swatch = null), 1100);
  }

  // ---------- the stream: click echo and glitches ----------
  let rings = $state<{ id: number; x: number; y: number; ms: number }[]>([]);
  let rid = 0;
  let wrap = $state<HTMLDivElement>();
  function echo(e: PointerEvent) {
    const c = (e.target as Element).closest?.(".content");
    if (!c || !wrap || (e.target as Element).closest?.(".scrim, .pal, .mi-ov")) return;
    const r = wrap.getBoundingClientRect(), s = r.width / (wrap.offsetWidth || 1) || 1;
    const ring = { id: ++rid, x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s, ms: host.ms };
    setTimeout(() => { rings = [...rings, ring]; setTimeout(() => (rings = rings.filter((x) => x.id !== ring.id)), 520); }, host.ms);
  }
  let lastUrl = "";
  $effect(() => { const u = sim.url; if (!sim.tab?.busy && u && u !== lastUrl) { lastUrl = u; if (u !== "newtab") host.navigated(); } });

  // ---------- commands, menus ----------
  const COMMANDS: { id: string; n: [string, string]; icon: string }[] = [
    { id: "setup", n: ["Настроить Mighty (Setup Mighty)", "Setup Mighty"], icon: "sparkle" },
    { id: "speed", n: ["Тест скорости интернета", "Run Internet Speed Test"], icon: "lightning" },
    { id: "reset", n: ["Перезапустить хост", "Reset Host"], icon: "arrows-clockwise" },
    { id: "region", n: ["Сменить расположение сервера", "Change Server Location"], icon: "globe-hemisphere-west" },
    { id: "local", n: ["Локальное подключение", "Local Connection Settings"], icon: "house" },
    { id: "glitch", n: ["Убрать графические артефакты", "Remove Graphical Glitches"], icon: "magic-wand" },
    { id: "newtab", n: ["Новая вкладка", "New Tab"], icon: "plus" },
  ];
  function command(id: string) {
    palette = false; panel = false; cr.close();
    if (id === "newtab") cr.newTab();
    else if (id === "glitch") host.removeGlitches();
    else if (id === "logs") { host.log("Logs sent to Mighty"); say(t("Журналы отправлены в Mighty", "Logs sent to Mighty")); }
    else if (id === "ports") sim.prompt(t("Порт, диапазон через дефис или список через запятую", "A port, a dash delimited range or a comma delimited list"), host.s.ports, (v) => { host.save({ ports: v.trim() }); host.log("Forwarded ports: " + (v.trim() || "none")); say(v.trim() ? t(`Перенаправлены порты: ${v.trim()}`, `Forwarding ports: ${v.trim()}`) : t("Порты не перенаправляются", "No ports forwarded")); }, { title: t("Перенаправить порты вручную", "Manually forward ports") });
    else if (id === "nudges") host.save({ optTabNudges: !host.s.optTabNudges });
    else sheet = id as Sheet;
  }
  function setup(p: Record<string, boolean>) {
    sheet = null;
    const patch: Partial<typeof host.s> = { setupDone: true };
    if (p.calendar) patch.calendar = true;
    if (p.docs) patch.docs = true;
    host.save(patch);
    if (p.default) cr.save("isDefault", true);
    if (p.sync) {
      const add = [{ url: "home.ice/", title: t("Льдина", "The Floe") }, { url: "news.ice/", title: t("Ледовые ведомости", "The Ice Gazette") }, { url: "wiki.ice/mighty", title: "Mighty" }].filter((x) => !sim.bookmarks.some((y) => y.url === x.url));
      cr.setBookmarks([...sim.bookmarks, ...add]);
      cr.save("bar", true);
    }
    if (p.tabs) { const cur = sim.ti; sim.newTab("wiki.ice/"); sim.newTab("news.ice/"); sim.switchTab(cur); }
    if (Object.values(p).some(Boolean)) say(t("Mighty настроен", "Mighty is set up"));
  }
  const debug = (): CrItem[] => [
    { label: t("Перезапустить хост...", "Reset Host..."), act: () => command("reset") },
    { label: t("Журналы", "Logs"), items: [{ label: t("Отправить журналы в Mighty", "Send logs to Mighty"), act: () => command("logs") }] },
    { label: t("Тест скорости интернета", "Run Internet Speed Test"), act: () => command("speed") },
    { label: t("Убрать графические артефакты", "Remove Graphical Glitches"), act: () => command("glitch") },
    { label: t("Перенаправить порты вручную...", "Manually forward ports..."), act: () => command("ports") },
  ];
  const mightyItems = (): CrItem[] => [
    { label: t("Настройки Mighty", "Mighty Settings"), items: [
      { label: t("Локальное подключение...", "Local Connection Settings..."), act: () => command("local") },
      { label: t("Не напоминать про Option + Tab", "Disable Option + Tab Reminders"), checked: !host.s.optTabNudges, act: () => command("nudges") },
    ] },
    { label: t("Сменить расположение сервера...", "Change Server Location..."), act: () => command("region") },
    { label: t("Оплата и подписка...", "Manage Payment & Billing..."), act: () => (sheet = "billing") },
    { label: t("Настроить Mighty...", "Setup Mighty..."), act: () => command("setup") },
  ];
  // The macOS menu bar shows these (desktops/macos.svelte reads sim.macMenus and sim.macAppItems).
  const asMenu = (items: CrItem[]): any[] => items.map((x) => ({ label: x.label, act: x.act, checked: x.checked, items: x.items ? asMenu(x.items) : undefined }));
  // svelte-ignore state_referenced_locally
  (sim as any).macMenus = () => [{ label: "Debug", items: asMenu(debug()) }];
  // svelte-ignore state_referenced_locally
  (sim as any).macAppItems = () => asMenu(mightyItems());
  $effect(() => () => { delete (sim as any).macMenus; delete (sim as any).macAppItems; });

  function menu(): CrItem[] {
    return cr.appMenu({
      extra: [{ sep: true }, { label: t("Поиск Mighty", "Mighty Search"), icon: "magnifying-glass", key: "Ctrl+M", act: () => { cr.close(); palette = true; } }, { label: "Mighty", icon: "cloud", items: mightyItems() }, { label: "Debug", icon: "bug", items: debug() }],
      help: [
        { label: t("О браузере Mighty", "About Mighty"), act: () => cr.open("help") },
        { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/mighty") },
        { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
      ],
    });
  }
  const phoneMenu = (): CrItem[] => [
    { label: t("Новая вкладка", "New tab"), icon: "plus", act: () => cr.newTab() },
    { label: t("Поиск Mighty", "Mighty Search"), icon: "magnifying-glass", act: () => { cr.close(); palette = true; } },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => cr.open("history") },
    { label: t("Закладки", "Bookmarks"), icon: "star", act: () => cr.open("bookmarks") },
    { sep: true },
    ...mightyItems().map((x) => ({ ...x, icon: "cloud" })),
    { label: "Debug", icon: "bug", items: debug() },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => cr.open("settings") },
    { label: t("Карточка на айсберге", "Card on the iceberg"), icon: "info", act: () => sim.info() },
  ];

  function keys(e: KeyboardEvent): boolean {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && !e.shiftKey && k === "m") { cr.close(); palette = !palette; return true; }
    if (mod && !e.shiftKey && k === "j" && remind) { join(); return true; }
    if (e.altKey && e.key === "Tab") { optTab(e.shiftKey); return true; }
    return false;
  }
  // Esc closes Mighty's own layers before the browser's. The window (desktop or phone) sets
  // sim.onKey when it is created, so wrap it again whenever the layout changes.
  $effect(() => {
    compact;
    const inner = sim.onKey;
    sim.onKey = (e, typing) => {
      if (e.key === "Escape" && (palette || sheet || remind || panel || nudge)) { if (palette) palette = false; else if (sheet && sheet !== "setup") sheet = null; else if (remind) remind = false; else if (panel) panel = false; else nudge = false; return true; }
      return inner?.(e, typing) ?? false;
    };
  });

  const q = $derived(host.quality);
  const local = $derived(host.isLocal(sim.url));
  const rn = $derived(cr.tt(host.region.n));
</script>

{#snippet pill(big: boolean)}
  <div class="pw">
    <button class="pill q-{q}" class:big class:on={panel} data-popkeep onclick={() => (panel = !panel)} aria-label={t(`Поток с хоста Mighty: ${host.ms} мс`, `Stream from the Mighty host: ${host.ms} ms`)} title={t("Симуляция потока с хоста Mighty", "Simulated stream from the Mighty host")}>
      <i></i>{host.ms} {t("мс", "ms")}
    </button>
    {#if panel}
      <div class="hp mi-ov" data-popkeep role="dialog" aria-label={t("Хост Mighty", "Mighty host")}>
        <header><b>{t("Хост Mighty", "Mighty host")}</b><small>{rn}</small></header>
        <dl>
          <dt>{t("Задержка", "Latency")}</dt><dd>{host.ms} {t("мс", "ms")}</dd>
          <dt>{t("Джиттер", "Jitter")}</dt><dd>{host.jitter} {t("мс", "ms")}</dd>
          <dt>{t("Канал Mac", "Mac bandwidth")}</dt><dd>{host.mbps} Mbps</dd>
          <dt>{t("Машина", "Machine")}</dt><dd>16 vCPU · 16 GB · NVIDIA GPU</dd>
          <dt>{t("Поток", "Stream")}</dt><dd>4K · 60 fps</dd>
          {#if host.s.ports}<dt>{t("Порты", "Ports")}</dt><dd>{host.s.ports}</dd>{/if}
        </dl>
        <div class="band" role="radiogroup" aria-label="Wi-Fi">
          <span>Wi-Fi</span>
          {#each ["5", "2.4"] as bd (bd)}<button role="radio" aria-checked={host.s.band === bd} class:on={host.s.band === bd} onclick={() => { host.save({ band: bd as "5" | "2.4" }); host.sample(); }}>{bd} {t("ГГц", "GHz")}</button>{/each}
        </div>
        <div class="acts">
          <button onclick={() => command("speed")}><Icon name="lightning" size="15px" />{t("Тест скорости", "Speed test")}</button>
          <button onclick={() => command("reset")}><Icon name="arrows-clockwise" size="15px" />{t("Перезапустить хост", "Reset Host")}</button>
          <button onclick={() => command("region")}><Icon name="globe-hemisphere-west" size="15px" />{t("Сервер", "Server")}</button>
        </div>
        <ul class="log">{#each host.logs.slice(-3) as l (l)}<li>{l}</li>{/each}</ul>
        <p class="sim">{t("Это симуляция: числа генерируются здесь, настоящего потока нет. Машина и поток описаны так, как их описывала Mighty в 2021 году.", "This is a simulation: the numbers are generated here and there is no real stream. The machine and the stream are as Mighty described them in 2021.")}</p>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet ntp()}
  <CrNtp {cr} customize={false} />
  {#if !host.s.setupDone && !sheet}
    <div class="first mi-ov">
      <b>{t("Добро пожаловать в Mighty", "Welcome to Mighty")}</b>
      <span>{t("Ваш браузер работает на компьютере в облаке.", "Your browser runs on a computer in the cloud.")}</span>
      <button onclick={() => (sheet = "setup")}>{t("Настроить", "Set up")}</button>
    </div>
  {/if}
{/snippet}

{#snippet overlays()}
  {#if host.glitch}
    <div class="glitch" aria-hidden="true"><i style="left:12%;top:28%;width:34%;height:9%"></i><i style="left:40%;top:37%;width:22%;height:14%"></i><i style="left:58%;top:22%;width:16%;height:6%"></i></div>
  {/if}
  {#if remind}
    <div class="rem mi-ov" role="status">
      <Icon name="video-camera" size="20px" />
      <div><small>{t("Сейчас", "Now")}</small><b>{t("Встреча 1:1", "1:1 meeting")}</b></div>
      <button class="j" onclick={join}>⌘J {t("войти", "to join")}</button>
      <button class="x" onclick={() => (remind = false)} aria-label={t("Закрыть", "Dismiss")}>esc</button>
    </div>
  {/if}
  {#if nudge}
    <div class="nudge mi-ov" role="status">
      <span>{t("Совет: ⌥ Tab возвращает на последнюю вкладку", "Tip: ⌥ Tab jumps back to your last tab")}</span>
      <button onclick={() => (nudge = false)}>{t("Понятно", "Got it")}</button>
      <button onclick={() => { nudge = false; host.save({ optTabNudges: false }); }}>{t("Не напоминать", "Don't remind me")}</button>
    </div>
  {/if}
  {#if swatch}
    <div class="sw mi-ov" role="status" aria-label="Option + Tab">
      {#each swatch as id (id)}{@const tab = sim.tabs.find((x) => x.id === id)}{#if tab}<span class:on={tab.id === sim.tab?.id}>{cr.tabTitle(tab)}</span>{/if}{/each}
    </div>
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="mi" class:dark={cr.dark} style:--cr-font={FONT_MAC} bind:this={wrap} onpointerdowncapture={echo}>
  {#if compact}
    <CrPhone {cr} {ntp} {keys} menu={phoneMenu} over={overlays} os="macOS" aboutNote={t(`Поток с хоста: ${rn}`, `Streamed from a host in ${rn}`)}>
      {#snippet barExtra()}{@render pill(true)}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="mac" shape="chrome" {menu} {ntp} {keys} avatar={true} tabSearch="right" os="macOS" over={overlays}
      aboutNote={t(`Работает на хосте Mighty (${rn}) и приходит на Mac видеопотоком`, `Runs on a Mighty host (${rn}) and reaches the Mac as a video stream`)}>
      {#snippet tabsTail()}{@render pill(false)}{/snippet}
      {#snippet omniTail()}
        {#if local}<button class="loc" onclick={() => (sheet = "local")} title={t("Сайт идёт через подключение вашего Mac", "This site loads through your Mac's own connection")}><Icon name="house" size="14px" />{t("Локально", "Local")}</button>{/if}
      {/snippet}
    </CrWindow>
  {/if}

  {#each rings as r (r.id)}<span class="ring" style:left="{r.x}px" style:top="{r.y}px"><b>{r.ms} {t("мс", "ms")}</b></span>{/each}
  {#if palette}<MiPalette {cr} {host} commands={COMMANDS} onclose={() => (palette = false)} oncommand={command} />{/if}
  <MiSheets {cr} {host} {sheet} onclose={() => (sheet = null)} onsetup={setup} />
  {#if host.busy}
    <div class="busy" role="alert">
      <span class="spin"></span>
      <b>{host.busy.kind === "reset" ? t("Перезапускаем ваш хост...", "Resetting your host...") : host.busy.kind === "move" ? t(`Переезжаем на сервер: ${rn}...`, `Moving to a new server...`) : t("Убираем графические артефакты...", "Removing graphical glitches...")}</b>
      <small>{t(`Ещё ${host.busy.left} с. Вкладки сохранятся.`, `${host.busy.left} s left. Your tabs are kept.`)}</small>
    </div>
  {/if}
  {#if toast}<div class="toast" role="status">{toast}</div>{/if}
</div>

<style>
  /* Chrome of 2022 on macOS: grey frame, rounded tabs with curves, the pill omnibox of the 2018 refresh */
  .mi { position: relative; width: 100%; height: 100%; --mi-purple: #8063f3; --mi-soft: rgba(128, 99, 243, .09);
    --cr-frame: #dee1e6; --cr-frame-ink: #3c4043; --cr-tool: #fff; --cr-ink: #202124; --cr-icon: #5f6368; --cr-muted: #5f6368;
    --cr-omni: #f1f3f4; --cr-omni-hover: #e8eaed; --cr-omni-focus: #fff; --cr-accent: #1a73e8; --cr-on-accent: #fff;
    --cr-sep: #9aa0a6; --cr-sep-soft: #dadce0; --cr-hover: rgba(60, 64, 67, .1); --cr-tab-hover: rgba(255, 255, 255, .5); --cr-frame-hover: rgba(60, 64, 67, .1);
    --cr-menu-bg: #fff; --cr-menu-ink: #202124; --cr-menu-hi: rgba(60, 64, 67, .08); --cr-menu-sep: #e8eaed; --cr-menu-muted: #5f6368; --cr-chip: rgba(60, 64, 67, .08); --cr-status-bg: #f1f3f4;
    --ip-bg: #f8f9fa; --ip-card: #fff; --ip-ink: #202124; --ip-muted: #5f6368; --ip-line: #e8eaed; --ip-field: #f1f3f4; --ip-accent: #1a73e8; --ip-nav-hi: #e8f0fe; --ip-nav-ink: #1967d2; --ip-hover: rgba(60, 64, 67, .06);
    --strip-h: 38px; --tab-h: 34px; --tool-h: 40px; --omni-h: 30px; --omni-r: 15px; }
  .mi.dark { --cr-frame: #202124; --cr-frame-ink: #e8eaed; --cr-tool: #35363a; --cr-ink: #e8eaed; --cr-icon: #c4c7c5; --cr-muted: #9aa0a6;
    --cr-omni: #202124; --cr-omni-hover: #292a2d; --cr-omni-focus: #202124; --cr-accent: #8ab4f8; --cr-on-accent: #202124;
    --cr-sep: #5f6368; --cr-sep-soft: #3c4043; --cr-hover: rgba(255, 255, 255, .1); --cr-tab-hover: rgba(255, 255, 255, .06); --cr-frame-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #292a2d; --cr-menu-ink: #e8eaed; --cr-menu-hi: rgba(255, 255, 255, .1); --cr-menu-sep: #3c4043; --cr-menu-muted: #9aa0a6; --cr-chip: rgba(255, 255, 255, .08); --cr-status-bg: #35363a; --cr-status-ink: #e8eaed;
    --ip-bg: #202124; --ip-card: #292a2d; --ip-ink: #e8eaed; --ip-muted: #9aa0a6; --ip-line: #3c4043; --ip-field: #303134; --ip-accent: #8ab4f8; --ip-on-accent: #202124; --ip-nav-hi: #394457; --ip-nav-ink: #d2e3fc; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8e918f;
    --ntp-tile: #303134; --ntp-box: #303134; --cr-note-bg: #e8eaed; --cr-note-ink: #202124; --mi-soft: rgba(160, 140, 255, .14); }
  .mi :global(.shape-chrome .tab .bg) { border-radius: 8px 8px 0 0; }
  .mi :global(.shape-chrome .tab.on .bg::before) { left: -8px; width: 8px; height: 8px; background: radial-gradient(circle at 0 0, transparent 7.5px, var(--cr-tool) 8px); }
  .mi :global(.shape-chrome .tab.on .bg::after) { right: -8px; width: 8px; height: 8px; background: radial-gradient(circle at 100% 0, transparent 7.5px, var(--cr-tool) 8px); }
  .mi :global(.shape-chrome .tab:not(.on):hover .bg) { inset: 0; border-radius: 8px 8px 0 0; }

  .pw { position: relative; display: flex; align-items: center; }
  .pill { display: flex; align-items: center; gap: 6px; height: 24px; margin: 0 6px 0 4px; padding: 0 10px; border: 0; border-radius: 12px; background: var(--cr-chip); color: var(--cr-frame-ink); font: 600 11px/1 var(--cr-font); white-space: nowrap; cursor: default; flex: none; }
  .pill.big { height: 40px; margin: 0; padding: 0 10px; border-radius: 20px; font-size: 12px; }
  .pill:hover, .pill.on { background: var(--mi-soft); }
  .pill i { width: 8px; height: 8px; border-radius: 50%; background: #1e8e3e; box-shadow: 0 0 0 3px rgba(30, 142, 62, .18); }
  .pill.q-fair i { background: #f29900; box-shadow: 0 0 0 3px rgba(242, 153, 0, .2); } .pill.q-poor i { background: #d93025; box-shadow: 0 0 0 3px rgba(217, 48, 37, .2); }
  .hp { position: absolute; z-index: 80; right: 0; top: calc(100% + 6px); width: 300px; max-width: calc(100vw - 20px); padding: 12px 14px; border-radius: 10px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: 0 8px 28px rgba(0, 0, 0, .25), 0 0 0 .5px rgba(0, 0, 0, .2); font: 12px/1.4 var(--cr-font); }
  .hp header { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 8px; } .hp header b { font-size: 14px; } .hp header small { color: var(--cr-menu-muted); }
  .hp dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; margin: 0 0 10px; } .hp dt { color: var(--cr-menu-muted); } .hp dd { margin: 0; font-weight: 600; text-align: right; }
  .band { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; } .band span { flex: 1; color: var(--cr-menu-muted); }
  .band button { min-height: 26px; padding: 0 10px; border: 1px solid var(--cr-sep-soft); border-radius: 13px; background: transparent; color: inherit; font: inherit; cursor: default; }
  .band button.on { background: var(--mi-purple); border-color: var(--mi-purple); color: #fff; }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; }
  .acts button { display: flex; align-items: center; gap: 5px; min-height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: var(--mi-soft); color: inherit; font: 500 12px/1 var(--cr-font); cursor: default; }
  .log { margin: 10px 0 0; padding: 6px 8px; list-style: none; border-radius: 6px; background: var(--cr-chip); font: 10.5px/1.45 ui-monospace, Menlo, monospace; color: var(--cr-menu-muted); }
  .log li { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sim { margin: 8px 0 0; color: var(--cr-menu-muted); font-size: 11px; }
  .loc { display: flex; align-items: center; gap: 4px; height: 22px; margin: 0 4px; padding: 0 8px; border: 0; border-radius: 11px; background: var(--mi-soft); color: var(--cr-ink); font: 500 11px/1 var(--cr-font); cursor: default; }

  .first { position: absolute; z-index: 6; left: 50%; bottom: 28px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: calc(100% - 24px); padding: 10px 12px 10px 16px; border-radius: 12px; background: linear-gradient(120deg, #285de4, #8063f3 55%, #c567ff); color: #fff; box-shadow: 0 10px 30px rgba(40, 40, 90, .35); font: 13px/1.35 var(--cr-font); }
  .first button { min-height: 32px; padding: 0 14px; border: 0; border-radius: 8px; background: #fff; color: #3d2aa6; font: 600 13px/1 var(--cr-font); cursor: default; }
  .glitch { position: absolute; inset: 0; z-index: 20; pointer-events: none; }
  .glitch i { position: absolute; background: repeating-linear-gradient(90deg, rgba(120, 200, 80, .55) 0 7px, rgba(200, 60, 160, .45) 7px 15px, rgba(40, 40, 40, .35) 15px 22px); mix-blend-mode: hard-light; filter: blur(.4px); }
  .rem { position: absolute; z-index: 60; right: 14px; top: 12px; display: flex; align-items: center; gap: 12px; padding: 10px 12px 10px 14px; border-radius: 12px; background: #1f1d2b; color: #fff; box-shadow: 0 12px 32px rgba(0, 0, 0, .35); font: 13px/1.3 var(--cr-font); max-width: calc(100% - 28px); flex-wrap: wrap; }
  .rem div { display: grid; } .rem small { color: #b9b3ff; font-size: 11px; }
  .rem button { min-height: 30px; padding: 0 10px; border: 0; border-radius: 7px; font: 600 12px/1 var(--cr-font); cursor: default; }
  .rem .j { background: var(--mi-purple); color: #fff; } .rem .x { background: rgba(255, 255, 255, .12); color: #fff; }
  .nudge { position: absolute; z-index: 60; left: 50%; bottom: 20px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: calc(100% - 24px); padding: 8px 10px 8px 14px; border-radius: 10px; background: #1f1d2b; color: #fff; font: 13px/1.3 var(--cr-font); box-shadow: 0 10px 28px rgba(0, 0, 0, .3); }
  .nudge button { min-height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: rgba(255, 255, 255, .14); color: #fff; font: 500 12px/1 var(--cr-font); cursor: default; }
  .sw { position: absolute; z-index: 70; left: 50%; top: 30%; transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: calc(100% - 24px); padding: 10px; border-radius: 14px; background: rgba(32, 31, 44, .92); box-shadow: 0 16px 40px rgba(0, 0, 0, .35); pointer-events: none; }
  .sw span { max-width: 170px; padding: 8px 12px; border-radius: 9px; color: #ddd; font: 12px/1.2 var(--cr-font); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: rgba(255, 255, 255, .06); }
  .sw span.on { background: var(--mi-purple); color: #fff; }
  .ring { position: absolute; z-index: 90; width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%; border: 2px solid var(--mi-purple); pointer-events: none; animation: ring .5s ease-out forwards; }
  .ring b { position: absolute; left: 22px; top: -14px; padding: 1px 5px; border-radius: 6px; background: var(--mi-purple); color: #fff; font: 600 10px/1.3 var(--cr-font); white-space: nowrap; }
  @keyframes ring { from { transform: scale(.4); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }
  .busy { position: absolute; inset: 0; z-index: 130; display: grid; place-content: center; justify-items: center; gap: 10px; background: rgba(20, 18, 32, .82); color: #fff; font: 14px/1.4 var(--cr-font); text-align: center; padding: 20px; }
  .busy small { color: #c9c4f5; }
  .spin { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, .2); border-top-color: #c567ff; animation: sp .9s linear infinite; }
  @keyframes sp { to { transform: rotate(360deg); } }
  .toast { position: absolute; z-index: 140; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 10px 18px; border-radius: 8px; background: #303030; color: #f2f2f2; font: 13px/1.3 var(--cr-font); box-shadow: 0 4px 16px rgba(0, 0, 0, .3); white-space: nowrap; pointer-events: none; }
  @media (pointer: coarse) { .acts button, .band button, .rem button, .nudge button, .first button { min-height: 40px; } }
  @media (prefers-reduced-motion: reduce) { .ring, .spin { animation: none; } }
</style>
