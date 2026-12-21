<!--
  Thorium (Alexander Frick, 2026) on Windows 11: Chromium with Thorium's defaults (Home button,
  bookmarks bar, blue Thorium icons, a Chrome Labs flask, a three-line menu, thorium:// addresses)
  and what it adds: its own flags that really change the window after Relaunch (Th24 UI, rectangular
  tabs, classic omnibox, restore-tab button, download shelf, close confirmation, FPS counter...),
  Thorium keyboard shortcuts, Global Privacy Control in the settings, and build variants on
  thorium://version: a build for instructions the processor lacks fails before it starts.
  Parts: chromium/thorium/. Flag texts are Thorium's own (thorium_flag_entries.h).
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_WIN, type CrItem, type Fork, type Sugg } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrNtp from "./CrNtp.svelte";
  import ThLabs from "./thorium/ThLabs.svelte";
  import ThShelf from "./thorium/ThShelf.svelte";
  import ThVersion from "./thorium/ThVersion.svelte";
  import { THORIUM_FLAGS, DEFAULT_VARIANT, missing } from "./thorium/flags";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";

  let crRef: Cr | null = null;
  const cfg: Fork = {
    // thorium:// unless the flag says otherwise; chrome:// keeps working either way.
    get scheme() { return crRef?.flags["thorium-internal-url-scheme"] === "Disabled" ? "chrome" : "thorium"; },
    product: "Thorium", short: "Thorium", google: true, translate: true, pages: [...BASE_PAGES, "flags", "version"], flags: THORIUM_FLAGS, lastTabCloses: true,
    // Thorium's defaults: the Home button and the bookmarks bar are on (thorium-browser-ui-default-prefs, bookmark-default-prefs).
    init: { homeBtn: true, bar: true, x: { dnt: true, gpc: true } },
  };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  crRef = cr;
  const t = (ru: string, en: string) => cr.t(ru, en);
  const flag = (k: string) => cr.flags[k] ?? "Default";
  const on = (k: string) => flag(k) === "Enabled";

  const th24 = $derived(on("thorium-2024"));
  const rect = $derived(on("rectangular-tabs"));
  const shape = $derived(rect ? "flat" : th24 ? "trans" : "chrome");
  const dark = $derived(on("force-dark-mode") || cr.dark);
  const tabW = $derived(flag("custom-tab-width") === "Default" ? null : flag("custom-tab-width") + "px");
  const thKeys = $derived(flag("thorium-keyboard-shortcuts") !== "Disabled");
  const shelfOn = $derived(on("download-shelf"));
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);

  // ---------- build variants ----------
  const build = $derived<string>(cr.set.x.build ?? DEFAULT_VARIANT);
  /** The installer window: asks, copies files, then offers Launch and Exit (mini_installer.patch). */
  let inst = $state<{ v: string; step: "ask" | "copy" | "done" } | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));
  const broken = $derived(missing(build));
  function install(v: string) { cr.close(); inst = { v, step: "ask" }; }
  function copy() {
    if (!inst) return;
    inst.step = "copy";
    const v = inst.v;
    timer = setTimeout(() => { cr.saveX("build", v); if (inst) inst.step = "done"; }, 1400);
  }
  function launch() { inst = null; if (!missing(build).length) cr.relaunch(); }

  // ---------- close confirmation ----------
  // svelte-ignore state_referenced_locally
  const exit0 = sim.exit;
  // svelte-ignore state_referenced_locally
  sim.exit = () => {
    const c = flag("close-confirmation");
    if (c === "Show confirmation with last window" || c === "Show confirmation with any window") {
      sim.confirm(t(`Открыто вкладок: ${sim.tabs.length}. Закрыть окно Thorium?`, `${sim.tabs.length} tab(s) open. Close the Thorium window?`), () => exit0(), { title: "Thorium" });
      return;
    }
    exit0();
  };

  // ---------- Ctrl+Tab to the most recently used tab ----------
  let mru: number[] = [];
  $effect(() => { const id = sim.tab?.id; if (id !== undefined) mru = [id, ...mru.filter((x) => x !== id && sim.tabs.some((tb) => tb.id === x))]; });

  function keys(e: KeyboardEvent): boolean {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (thKeys && mod && e.shiftKey && !e.altKey) {
      if (k === "d") { sim.duplicateTab(sim.ti); return true; }
      if (k === "k") { const i = sim.ti; cr.newTab(); sim.moveTab(sim.ti, i + 1); return true; }
      if (k === "q") { sim.exit(); return true; }
    }
    if (thKeys && mod && e.altKey && k === "p") { cr.close(); if (pageOk) cr.printing = true; return true; }
    if (on("ctrl-tab-mru") && mod && k === "tab" && !e.shiftKey && sim.tabs.length > 1) {
      const id = mru[1] ?? sim.tabs[(sim.ti + 1) % sim.tabs.length].id;
      sim.switchTab(sim.tabs.findIndex((tb) => tb.id === id));
      return true;
    }
    return false;
  }

  // ---------- tab strip behaviours from flags: double click, right click, wheel ----------
  const tabAt = (e: Event) => (e.target as Element).closest?.(".strip .tab") as HTMLElement | null;
  function ondblclick(e: MouseEvent) { const el = tabAt(e); if (el && on("double-click-close-tab")) cr.closeTab(+el.dataset.i!); }
  function oncontextmenu(e: MouseEvent) {
    const el = tabAt(e);
    if (!el || !on("right-click-to-close-tab") || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    cr.closeTab(+el.dataset.i!);
  }
  let wheelAt = 0;
  function onwheel(e: WheelEvent) {
    if (flag("scroll-tabs") !== "Always" || !(e.target as Element).closest?.(".strip") || performance.now() - wheelAt < 120) return;
    wheelAt = performance.now();
    const d = Math.sign(e.deltaY || e.deltaX);
    if (d) sim.switchTab(Math.min(sim.tabs.length - 1, Math.max(0, sim.ti + d)));
  }

  // ---------- download shelf ----------
  let shelfShut = $state(false);
  let seen = cr.downloads.length;
  $effect(() => { const n = cr.downloads.length; if (n > seen) shelfShut = false; seen = n; });
  const shelf = $derived(shelfOn && !shelfShut && cr.downloads.length > 0);
  // The shelf replaces the bubble: a save that opens the bubble opens nothing.
  $effect(() => { if (shelfOn && cr.pop === "dl") cr.close(); });

  // ---------- FPS counter ----------
  let fps = $state(0);
  let hist = $state<number[]>([]);
  $effect(() => {
    if (!on("show-fps-counter")) return;
    let raf = 0, n = 0, t0 = performance.now();
    const tick = (now: number) => {
      n++;
      if (now - t0 >= 500) { fps = Math.round((n * 1000) / (now - t0)); hist = [...hist.slice(-29), fps]; n = 0; t0 = now; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  // ---------- thorium:// in the address bar ----------
  const PAGES = ["settings", "flags", "version", "history", "downloads", "bookmarks", "extensions"];
  function rewrite(s: string) {
    const m = s.trim().match(/^thorium:\/\/(.*)$/i);
    if (!m) return false;
    cr.navigate("chrome://" + m[1]);
    return true;
  }
  const extra = (q: string): Sugg[] => {
    const low = q.trim().toLowerCase();
    if (!/^th|^thorium:/.test(low) || low.length < 2) return [];
    return PAGES.map((p) => "thorium://" + p).filter((u) => u.startsWith(low) || low.startsWith("thorium://")).slice(0, 5).map((u) => ({ kind: "page", text: u, sub: cr.pageTitle(u.slice(10)), go: u }));
  };

  // ---------- menu ----------
  function menu(): CrItem[] {
    return cr.appMenu({
      extra: [],
      help: [
        { label: t("О браузере Thorium", "About Thorium"), act: () => cr.open("help") },
        { label: cr.pageUrl("version"), act: () => cr.open("version") },
        { label: cr.pageUrl("flags"), act: () => cr.open("flags") },
        ...(on("disable-chrome-labs") ? [] : [{ label: "Chrome Labs", act: () => { cr.close(); queueMicrotask(() => (cr.pop = "labs")); } }]),
        { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/thorium") },
        { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
      ],
    });
  }
  const gpcText = "Enables support for Global Privacy Control signals. When enabled, websites are told that you request to opt out of the sale or sharing of your personal information. Whether a website is legally required to honor this signal depends on applicable law.";
</script>

{#snippet ntp()}<CrNtp {cr} />{/snippet}

{#snippet version()}<ThVersion {cr} {build} {compact} oninstall={install} />{/snippet}

{#snippet settings(query: string)}
  {#if !query || "privacy gpc do not track приватность".includes(query.toLowerCase())}
    <section id="crs-thorium" class="ths">
      <h2>{t("Сигналы приватности", "Privacy signals")}</h2>
      <div class="card">
        <label class="row"><div class="grow"><b>Global Privacy Control (Sec-GPC)</b><small>{gpcText}</small></div>
          <input type="checkbox" class="tg" checked={cr.set.x.gpc !== false} onchange={(e) => cr.saveX("gpc", (e.target as HTMLInputElement).checked)} /></label>
        <label class="row"><div class="grow"><b>{t("Отправлять сайтам запрос «Не отслеживать»", "Send a \"Do Not Track\" request with your browsing traffic")}</b><small>{t("В Thorium включено по умолчанию", "On by default in Thorium")}</small></div>
          <input type="checkbox" class="tg" checked={cr.set.x.dnt !== false} onchange={(e) => cr.saveX("dnt", (e.target as HTMLInputElement).checked)} /></label>
      </div>
    </section>
  {/if}
{/snippet}

{#snippet overlays()}
  {#if on("show-fps-counter")}
    <div class="fps" aria-label="FPS">
      <b>{fps} fps</b>
      <svg viewBox="0 0 60 20" preserveAspectRatio="none" aria-hidden="true"><polyline points={hist.map((v, i) => `${i * 2},${20 - Math.min(20, v / 6)}`).join(" ")} /></svg>
      <small>{t("Измерено в вашем браузере", "Measured in your browser")}</small>
    </div>
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="th" class:dark class:th24 class:rect class:co={on("classic-omnibox")} class:bold={on("prominent-active-tab-titles")} class:plain={on("disable-thorium-icons")} class:shelfon={shelfOn}
  style:--tab-w={tabW} style:--cr-font={FONT_WIN} {ondblclick} oncontextmenucapture={oncontextmenu} {onwheel}>
  {#if compact}
    <CrPhone {cr} {ntp} {keys} home={cr.set.homeBtn} omniExtra={extra} omniRewrite={rewrite} skinPages={["version"]} skinPage={version} settingsExtra={settings} os="Android"
      aboutNote={t("Форк Chromium, собранный ради скорости", "A Chromium fork built for speed")} over={overlays} />
  {:else}
    <CrWindow {cr} frame="win11" {shape} {menu} {ntp} {keys} menuIcon="list" avatar={true} tabSearch={on("left-aligned-tab-strip-combo-button") ? "left" : "right"}
      omniExtra={extra} omniRewrite={rewrite} skinPages={["version"]} skinPage={version} settingsExtra={settings} os="Windows 11"
      aboutNote={t(`Форк Chromium, собранный ради скорости. Вариант сборки: ${build}`, `A Chromium fork built for speed. Build variant: ${build}`)} over={overlays}>
      {#snippet toolLead()}
        {#if on("restore-tab-button")}
          <span class="sep" aria-hidden="true"></span>
          <button class="rtb" onclick={() => sim.reopenClosed()} disabled={!sim.closed.length} aria-label={t("Восстановить закрытую вкладку", "Restore tab")} title={t("Восстановить закрытую вкладку", "Restore tab")}><Icon name="arrow-counter-clockwise" size="18px" /></button>
        {/if}
      {/snippet}
      {#snippet toolTail()}
        {#if !on("disable-chrome-labs")}<ThLabs {cr} />{/if}
      {/snippet}
      {#snippet footer()}
        {#if shelf}<ThShelf {cr} onclose={() => (shelfShut = true)} />{/if}
      {/snippet}
    </CrWindow>
  {/if}

  {#if inst}
    <div class="scrim">
      <div class="inst" role="dialog" aria-label={t("Установщик Thorium", "Thorium Installer")}>
        <header><span class="ilg">{@html mark(b)}</span>{t(`Установщик Thorium (${inst.v})`, `Thorium Installer (${inst.v})`)}</header>
        {#if inst.step === "ask"}
          <p>{t(`Установить сборку ${inst.v}? Окно Thorium закроется, файлы версии будут заменены.`, `Install the ${inst.v} build? The Thorium window will close and the version files will be replaced.`)}</p>
          <footer><button onclick={() => (inst = null)}>{t("Отмена", "Cancel")}</button><button class="pri" onclick={copy}>{t("Установить", "Install")}</button></footer>
        {:else if inst.step === "copy"}
          <p>{t("Копирование файлов...", "Copying files...")}</p>
          <div class="bar"><i></i></div>
        {:else}
          <p>{t(`Thorium (${inst.v}) установлен.`, `Thorium (${inst.v}) has been installed.`)}</p>
          <footer><button onclick={() => { inst = null; exit0(); }}>{t("Выход", "Exit")}</button><button class="pri" onclick={launch}>{t("Запустить", "Launch")}</button></footer>
        {/if}
      </div>
    </div>
  {:else if broken.length}
    <div class="scrim dead">
      <div class="inst err" role="alertdialog" aria-label="thorium.exe">
        <header><Icon name="warning-circle" size="18px" />thorium.exe</header>
        <p>{t(`Thorium не запустился. Сборка ${build} использует инструкции ${broken.join(", ")}, которых нет у процессора этой симуляции.`, `Thorium did not start. The ${build} build uses ${broken.join(", ")} instructions that this simulation's processor does not have.`)}</p>
        <p class="code">0xc000001d STATUS_ILLEGAL_INSTRUCTION</p>
        <footer><button onclick={() => exit0()}>{t("Закрыть", "Close")}</button><button class="pri" onclick={() => install(DEFAULT_VARIANT)}>{t(`Установить сборку ${DEFAULT_VARIANT}`, `Install the ${DEFAULT_VARIANT} build`)}</button></footer>
      </div>
    </div>
  {/if}
</div>

<style>
  .th { position: relative; width: 100%; height: 100%;
    --cr-frame: #dfe3e7; --cr-frame-ink: #1f1f1f; --cr-tool: #fff; --cr-ink: #1f1f1f; --cr-icon: #474747; --cr-muted: #5e5e5e;
    --cr-omni: #eef1f5; --cr-omni-hover: #e5e9ef; --cr-omni-focus: #fff; --cr-accent: #2f6fdc; --cr-on-accent: #fff;
    --cr-sep: #aeb4bc; --cr-sep-soft: #dfe1e5; --cr-hover: rgba(31, 31, 31, .08); --cr-tab-hover: rgba(255, 255, 255, .6); --cr-frame-hover: rgba(31, 31, 31, .08);
    --cr-menu-bg: #fff; --cr-menu-ink: #1f1f1f; --cr-menu-hi: rgba(31, 31, 31, .08); --cr-menu-sep: #e3e3e3; --cr-menu-muted: #5e5e5e;
    --cr-cap-hover: rgba(0, 0, 0, .06); --cr-chip: rgba(31, 31, 31, .06); --cr-status-bg: #fff;
    --ip-bg: #f8fafd; --ip-card: #fff; --ip-ink: #1f1f1f; --ip-muted: #5e5e5e; --ip-line: #e3e3e3; --ip-field: #eef1f5; --ip-accent: #2f6fdc; --ip-nav-hi: #d6e4fb; --ip-nav-ink: #0c2c66; --ip-hover: rgba(31, 31, 31, .06);
    --th-blue: #2f6fdc; --th-labs: #1e9e5a; --strip-h: 41px; --tab-h: 34px; --tool-h: 46px; }
  .th.dark { --cr-frame: #1f1f1f; --cr-frame-ink: #e3e3e3; --cr-tool: #353535; --cr-ink: #e3e3e3; --cr-icon: #c4c7c5; --cr-muted: #9aa0a6;
    --cr-omni: #262626; --cr-omni-hover: #2c2c2c; --cr-omni-focus: #1f1f1f; --cr-accent: #8ab4f8; --cr-on-accent: #0d2a5c;
    --cr-sep: #5f6368; --cr-sep-soft: #444; --cr-hover: rgba(255, 255, 255, .1); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-frame-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #2b2b2b; --cr-menu-ink: #e3e3e3; --cr-menu-hi: rgba(255, 255, 255, .1); --cr-menu-sep: #444; --cr-menu-muted: #9aa0a6;
    --cr-cap-hover: rgba(255, 255, 255, .08); --cr-chip: rgba(255, 255, 255, .08); --cr-status-bg: #353535; --cr-status-ink: #e3e3e3; --cr-spin: #8ab4f8;
    --ip-bg: #1f1f1f; --ip-card: #2b2b2b; --ip-ink: #e3e3e3; --ip-muted: #9aa0a6; --ip-line: #444; --ip-field: #303030; --ip-accent: #8ab4f8; --ip-on-accent: #0d2a5c;
    --ip-nav-hi: #1f3f73; --ip-nav-ink: #d3e3fd; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8e918f; --ip-ok: #6dd58c;
    --ntp-tile: #303030; --ntp-box: #303030; --cr-note-bg: #e3e3e3; --cr-note-ink: #1f1f1f; --th-blue: #7cacf8; --th-labs: #5cc98a; }

  /* Thorium's own icons: blue reload, home, restore, bookmark, extensions and menu; the arrows stay grey */
  .th:not(.plain) :global(.tool) { --cr-icon: var(--th-blue); }
  .th:not(.plain) :global(.tool > .tb:nth-child(-n + 2)) { color: #6b6f75; }
  .th.dark:not(.plain) :global(.tool > .tb:nth-child(-n + 2)) { color: #b4b8bd; }
  .th.plain { --th-labs: currentColor; }
  .th:not(.plain) :global(.tool .tb.av) { color: inherit; }
  .sep { width: 1px; height: 20px; margin: 0 4px; background: var(--cr-sep); flex: none; }
  .rtb { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; padding: 0; }
  .rtb:hover:not(:disabled) { background: var(--cr-hover); }
  .rtb:disabled { opacity: .38; }

  /* Thorium 2024 UI: denser bars, translucent inactive tabs, the pre-refresh pill omnibox */
  .th24 { --strip-h: 36px; --tab-h: 30px; --tool-h: 38px; --omni-h: 30px; --omni-r: 15px; --cr-tab-hover: rgba(255, 255, 255, .45); }
  .th24 :global(.shape-trans .tab:not(.on) .bg) { background: rgba(255, 255, 255, .28); }
  .th24.dark :global(.shape-trans .tab:not(.on) .bg) { background: rgba(255, 255, 255, .06); }
  .th24 :global(.shape-trans .tab:not(.on)::after) { content: ""; position: absolute; right: 0; top: 7px; bottom: 7px; width: 1px; background: var(--cr-sep); }
  .th24 :global(.shape-trans .tab.on .bg) { background: var(--cr-tool); }
  /* Rectangular tabs: square corners, no accent line */
  .rect :global(.shape-flat .tab.on .bg) { border-radius: 0; box-shadow: none; }
  .rect :global(.shape-flat .tab) { margin-right: 1px; }
  .rect :global(.shape-flat .tab:not(.on) .bg) { background: color-mix(in srgb, var(--cr-tool) 35%, transparent); }
  /* Classic omnibox: squarer */
  .co { --omni-r: 4px; --omni-r-open: 4px 4px 0 0; }
  .bold :global(.tab.on .tt) { font-weight: 700; }
  /* The download shelf replaces the toolbar bubble */
  .shelfon :global(.tool .pw:has(> .tb[aria-label="Downloads"])), .shelfon :global(.tool .pw:has(> .tb[aria-label="Скачанные файлы"])) { display: none; }

  .fps { position: absolute; z-index: 40; top: 8px; right: 12px; display: grid; gap: 2px; padding: 6px 8px; border-radius: 4px; background: rgba(0, 0, 0, .72); color: #9eff9e; font: 600 12px/1.2 ui-monospace, Consolas, monospace; pointer-events: none; }
  .fps svg { width: 90px; height: 22px; } .fps polyline { fill: none; stroke: #9eff9e; stroke-width: 1.2; } .fps small { color: #cfd8cf; font-weight: 400; font-size: 10px; }

  .ths { margin: 0 0 22px; } .ths h2 { margin: 14px 0 10px; font: 400 16px/1.3 var(--cr-font); }
  .ths .card { padding: 0 20px; border-radius: 12px; background: var(--ip-card); box-shadow: var(--ip-shadow, 0 1px 2px rgba(60, 64, 67, .3), 0 1px 3px 1px rgba(60, 64, 67, .15)); }
  .ths .row { display: flex; align-items: center; gap: 16px; min-height: 52px; padding: 10px 0; border-top: 1px solid var(--ip-line); }
  .ths .row:first-child { border-top: 0; }
  .ths .grow { flex: 1; display: grid; gap: 2px; } .ths b { font-weight: 500; } .ths small { color: var(--ip-muted); font-size: 12px; }
  .ths .tg { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 20px; border-radius: 10px; background: var(--ip-tg-off, #e3e3e3); box-shadow: inset 0 0 0 2px var(--ip-tg-ring, #747775); position: relative; margin: 0; }
  .ths .tg::after { content: ""; position: absolute; left: 5px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: var(--ip-tg-ring, #747775); transition: all .15s; }
  .ths .tg:checked { background: var(--ip-accent); box-shadow: none; } .ths .tg:checked::after { left: 19px; top: 3px; width: 14px; height: 14px; background: var(--ip-on-accent, #fff); }

  .scrim { position: absolute; inset: 0; z-index: 120; display: grid; place-items: center; background: rgba(0, 0, 0, .28); padding: 12px; box-sizing: border-box; }
  .scrim.dead { background: #1b4a8c; }
  .inst { width: min(440px, 100%); border-radius: 8px; background: #fbfbfb; color: #1b1b1b; box-shadow: 0 20px 60px rgba(0, 0, 0, .4); font: 13px/1.45 "Segoe UI Variable Text", "Segoe UI", "CR Selawik", system-ui, sans-serif; overflow: hidden; }
  .inst header { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: #f0f0f0; border-bottom: 1px solid #e0e0e0; font-weight: 600; }
  .ilg :global(.mk) { --s: 22px; }
  .inst p { margin: 14px 16px; } .inst .code { font: 12px/1.3 Consolas, ui-monospace, monospace; color: #555; }
  .inst footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 14px; background: #f3f3f3; border-top: 1px solid #e5e5e5; }
  .inst button { min-width: 88px; min-height: 32px; padding: 0 14px; border: 1px solid #c8c8c8; border-radius: 4px; background: #fff; color: #1b1b1b; font: inherit; cursor: default; }
  .inst button.pri { background: #0067c0; border-color: #0067c0; color: #fff; }
  .bar { height: 4px; margin: 0 16px 18px; border-radius: 2px; background: #e0e0e0; overflow: hidden; }
  .bar i { display: block; height: 100%; width: 40%; background: #0067c0; animation: go 1.4s linear; }
  @keyframes go { from { transform: translateX(-100%); width: 30%; } to { transform: translateX(260%); width: 40%; } }
  @media (pointer: coarse) { .inst button { min-height: 42px; } .rtb { width: 40px; height: 40px; } }
</style>
