<!--
  The window of the XUL skins: title bar, menu bar, tabs above or below the navigation toolbar,
  bookmarks toolbar, sidebar, content, find bar and status bar. On phones the same window fills the
  screen, the menus move into the app button and the search box folds into the address bar.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isHttp, isWeb } from "../gecko.svelte";
  import { gkKeys, saveSession, hasSession, restoreSession } from "../gkmenus";
  import { classicMenus } from "../classic";
  import "../gecko.css";
  import Dialog from "$sim/parts/Dialog.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import GkTabs from "./GkTabs.svelte";
  import GkBm from "./GkBm.svelte";
  import GkContent from "./GkContent.svelte";
  import GkPanels from "./GkPanels.svelte";
  import GkMenu from "./GkMenu.svelte";
  import GkBackWin from "./GkBackWin.svelte";
  import GkSidePanel from "./GkSidePanel.svelte";
  import GkWinCtl from "./GkWinCtl.svelte";
  import GkIcon from "./GkIcon.svelte";
  import ClBar from "./ClBar.svelte";
  interface Props { gk: Gk; compact: boolean; cls: string; titlebar?: boolean; statusDefault?: boolean; size?: number; inlineReload?: boolean; options: () => void; appButton?: Snippet; barEnd?: Snippet; panel?: Snippet<[string]>; own?: Snippet<[string]>; has?: (r: string) => boolean; over?: Snippet; keys?: (e: KeyboardEvent, typing: boolean) => boolean }
  let { gk, compact, cls, titlebar = true, statusDefault = true, size = 18, inlineReload = false, options, appButton, barEnd, panel, own, has, over, keys }: Props = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let root = $state<HTMLDivElement>();
  $effect(() => { gk.root = root ?? null; });
  $effect(() => { gk.compact = compact; });
  // svelte-ignore state_referenced_locally
  sim.onKey = gkKeys(gk, keys);
  const menus = $derived(classicMenus(gk, { options }));
  const top = $derived(!!gk.pref("browser.tabs.onTop"));
  const status = $derived((gk.x.status ?? statusDefault) as boolean);
  const title = $derived(gk.titleOf(sim.tab) + " - " + gk.brand.name + (gk.priv ? T(" (приватный просмотр)", " (Private Browsing)") : ""));
  let booted = false;
  $effect(() => { if (booted || !sim.tabs.length) return; booted = true; untrack(() => { if (gk.pref("browser.startup.page") === 3 && hasSession(gk)) restoreSession(gk); }); });
  $effect(() => () => { if (!gk.priv) saveSession(gk); });
  const msg = $derived.by(() => {
    if (sim.status) return sim.status;
    const t = sim.tab;
    if (t?.busy && isWeb(sim.url)) return [T("Поиск", "Looking up"), T("Соединение с", "Connecting to"), T("Ожидание", "Waiting for"), T("Передача данных с", "Transferring data from")][Math.min(3, Math.floor(t.progress * 4.4))] + " " + hostOf(sim.url) + "...";
    return T("Готово", "Done");
  });
  const n = $derived(gk.cascade);
</script>

<div class="gk cl os-win kind-{gk.brand.kind} {cls}" class:priv={gk.priv} class:compact class:ontop={top} bind:this={root} style:color-scheme="light">
  {#each compact ? [] : gk.wins as w, k (w.id)}<GkBackWin {gk} {w} {k} />{/each}
  <div class="gk-win" class:restored={n > 0 || !gk.maximized} class:min={gk.minimized} class:fs={gk.fullscreen && !compact} style:left={!compact && n ? n * 26 + "px" : !gk.maximized && !compact ? "6%" : null} style:top={!compact && n ? n * 30 + "px" : !gk.maximized && !compact ? "5%" : null} style:right={!n && !gk.maximized && !compact ? "8%" : null} style:bottom={!n && !gk.maximized && !compact ? "7%" : null}>
    <div class="gk-chrome">
      {#if titlebar || compact}
        <div class="ttl" role="presentation" ondblclick={(e) => { if (!(e.target as Element).closest("button")) gk.toggleMax(); }}>
          {#if appButton && (!gk.menubar || compact)}{@render appButton()}{/if}
          <span class="tx">{title}</span>{#if !compact}<GkWinCtl {gk} />{/if}
        </div>
      {/if}
      {#if gk.menubar && !compact}<div class="mbr"><MenuBar {menus} /><span class="thr" class:busy={sim.tab?.busy} aria-hidden="true"><i></i></span></div>{/if}
      {#if top}<div class="tbs"><GkTabs {gk} winctl={!titlebar && !compact} /></div>{/if}
      <div class="nvb"><ClBar {gk} {size} {inlineReload} end={barEnd} /></div>
      {#if gk.x.bm !== false && !compact}<GkBm {gk} />{/if}
      {#if !top}<div class="tbs"><GkTabs {gk} winctl={false} /></div>{/if}
    </div>
    <div class="gk-main">
      {#if gk.sidebar}<div class="sdb"><GkSidePanel {gk} width={compact ? 600 : 240} /></div>{/if}
      <GkContent {gk} {own} {has} findClassic />
    </div>
    {#if status && !gk.fullscreen}
      <div class="stb" role="status"><span class="m">{msg}</span>{#if sim.tab?.busy}<span class="pg"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}
        {#if !compact}<button onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" size="10px" /></button><button onclick={() => sim.setZoom(1)} aria-label={T("Сбросить масштаб", "Reset zoom")}>{Math.round(sim.zoom * 100)}%</button><button onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" size="10px" /></button>{/if}
        {#if gk.downloads.length}<button onclick={() => gk.openAbout("about:downloads")} title={T("Загрузки", "Downloads")}><GkIcon n="download-simple" size="12px" />{gk.downloads.length}</button>{/if}
        {#if isWeb(sim.url)}<button class="lk" onclick={() => gk.openPanel("identity")} title={T("Защита соединения", "Connection security")}><GkIcon n={isHttp(sim.url) ? "lock-simple-open" : "lock-simple"} size="12px" />{hostOf(sim.url)}</button>{/if}</div>
    {:else if sim.status}<div class="pop">{sim.status}</div>{/if}
    {@render over?.()}
  </div>
  <GkPanels {gk} extra={panel} />
  <GkMenu {gk} />
  {#if gk.toast}<div class="gk-toast" role="status">{gk.toast}</div>{/if}
  <Dialog {sim} variant="modern" title={gk.brand.name} />
</div>

<style>
  .cl { --gk-font: "Segoe UI", "GkSelawik", Tahoma, sans-serif; --f-frame: var(--cl-bar); --f-frame-ink: #1b1b1b; --f-tool: var(--cl-bar); --f-ink: #1b1b1b; --f-ink2: #566274; --f-line: var(--cl-line); --f-sep: #b6c3d3; --f-field: #fff; --f-field-focus: #fff; --f-hover: rgba(80, 130, 190, .18); --f-active: rgba(80, 130, 190, .3); --f-accent-ink: #fff; --f-accent-soft: rgba(50, 110, 190, .14); --f-panel: #fbfcfe; --f-panel-ink: #1b1b1b; --f-panel-line: #a9b8ca; --f-panel-hover: #dbe9f9; --f-panel-active: #c5dbf5; --f-content: #fff; --f-shadow: 0 6px 18px rgba(0, 0, 0, .26); --tab-h: 28px; --tb: 28px;
    --mb-bg: transparent; --mb-ink: #1b1b1b; --mb-font: 12px/1.2 var(--gk-font); --mb-pad: 4px 8px; --mb-hi: #cfe2f8; --mb-hi-ink: #000; --mb-dd-bg: #f6f7f9; --mb-dd-ink: #111; --mb-dd-border: 1px solid #9aa7b5; --mb-dd-shadow: 3px 4px 9px rgba(0, 0, 0, .25); --mb-dd-pad: 2px; --mb-it-pad: 3px 14px 3px 4px; --mb-dis: #8b939c; --mb-dis-shadow: none; --mb-sep: 1px solid #d3d8de; --mb-sep2: 0; background: var(--cl-bar); }
  .gk-win { background: var(--cl-bar); } .ttl { flex: none; display: flex; align-items: center; height: 31px; background: var(--cl-title); } .tx { flex: 1; min-width: 0; padding: 0 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ttl :global(.gk-wc) { align-self: stretch; } .priv .ttl { background: linear-gradient(90deg, #5a2b86, #8c5bbd); color: #fff; }
  .mbr { position: relative; display: flex; align-items: center; z-index: 31; background: var(--cl-bar); } .mbr :global(.mb) { flex: 1; } .thr { width: 16px; height: 16px; margin-right: 8px; } .thr i { display: block; width: 100%; height: 100%; border-radius: 50%; border: 3px dotted #a5b4c6; } .thr.busy i { border-color: var(--f-accent); animation: sp 1.1s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .nvb { position: relative; z-index: 12; background: var(--cl-nav, var(--cl-bar)); border-bottom: 1px solid var(--cl-line); } .cl :global(.gk-bm) { height: 27px; } .sdb { display: flex; } .compact .sdb { position: absolute; inset: 0; z-index: 10; }
  .stb { flex: none; display: flex; align-items: center; gap: 2px; height: 23px; padding: 0 4px 0 8px; background: var(--cl-bar); border-top: 1px solid var(--cl-line); white-space: nowrap; } .m { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .pg { width: 110px; height: 11px; margin: 0 8px; border: 1px solid #9aa7b5; background: #fff; } .pg i { display: block; height: 100%; background: linear-gradient(#b9e59a, #4fa02c); } .stb button { height: 19px; padding: 0 6px; display: inline-flex; align-items: center; gap: 4px; border: 0; border-left: 1px solid #c5d0dc; background: transparent; } .stb button:hover { background: var(--f-hover); } .lk { color: #8a6500; }
  .pop { position: absolute; left: 0; bottom: 0; z-index: 8; max-width: 50%; padding: 3px 8px; background: var(--cl-bar); border: 1px solid var(--cl-line); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
  .compact { --cl-b: 40px; --cl-h: 40px; } .compact .ttl { height: 44px; } .compact .tbs :global(.gk-tabs) { overflow-x: auto; } .compact .tbs :global(.gk-tab) { flex: none; width: 150px; height: 40px; } .compact .tbs :global(.gk-tab .tx), .compact .tbs :global(.gk-tb) { width: 40px; height: 40px; } .compact .nvb :global(.sl.search), .compact .nvb :global(.sl.stop), .compact .nvb :global(.sl.downloads), .compact .nvb :global(.sl.home), .compact .nvb :global(.sl.fwd) { display: none; } .compact .nvb :global(.sl.url) { margin: 0 2px; } .compact .nvb :global(.id > span:not(.gk-fav, .gk-favmk)) { display: none; }
</style>
