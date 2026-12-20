<!--
  A Proton-era Firefox window: menu bar, tab strip, navigation toolbar, bookmarks toolbar, sidebar,
  content, find bar, panels and menus, with other windows of the browser behind it. Skins pass
  snippets for what their fork adds. On phones it becomes the Firefox for Android layout.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { gkKeys, menuBar, saveSession, hasSession, restoreSession } from "../gkmenus";
  import "../gecko.css";
  import Dialog from "$sim/parts/Dialog.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import GkTabs from "./GkTabs.svelte";
  import GkNav from "./GkNav.svelte";
  import GkBm from "./GkBm.svelte";
  import GkSide from "./GkSide.svelte";
  import GkPanes from "./GkPanes.svelte";
  import GkPanels from "./GkPanels.svelte";
  import GkMenu from "./GkMenu.svelte";
  import GkBackWin from "./GkBackWin.svelte";
  import GkHover from "./GkHover.svelte";
  import GkPhone from "./GkPhone.svelte";

  interface Props {
    gk: Gk; compact: boolean; tree?: boolean; cls?: string;
    tabsStart?: Snippet; navEnd?: Snippet; urlEnd?: Snippet; sideTop?: Snippet; left?: Snippet; right?: Snippet; bottom?: Snippet; over?: Snippet;
    panel?: Snippet<[string]>; own?: Snippet<[string]>; has?: (route: string) => boolean; show?: (id: number) => boolean;
    menuExtra?: (link: string | null) => Item[]; keys?: (e: KeyboardEvent, typing: boolean) => boolean;
    onlink?: (e: MouseEvent, href: string) => boolean;
    /** Order of the rows: Floorp can put the tabs or the toolbar at the bottom. */
    layout?: "normal" | "tabs-bottom" | "nav-bottom"; phoneTop?: Snippet;
  }
  let { gk, compact, tree = false, cls = "", tabsStart, navEnd, urlEnd, sideTop, left, right, bottom, over, panel, own, has, show, menuExtra, keys, onlink, layout = "normal", phoneTop }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let root = $state<HTMLDivElement>();
  $effect(() => { gk.root = root ?? null; });
  $effect(() => { gk.compact = compact; });
  // svelte-ignore state_referenced_locally
  sim.onKey = gkKeys(gk, keys);
  const menus = $derived(menuBar(gk));
  const vis = $derived(gk.pref<string>("browser.toolbars.bookmarks.visibility"));
  const onNew = $derived(sim.url === "newtab" || sim.url === "about:home");
  const bm = $derived(vis === "always" || (vis === "newtab" && onNew && !gk.priv && !gk.brand.alwaysPrivate));

  // Sessions: remembered on exit, restored when the setting asks for it.
  let booted = false;
  $effect(() => {
    if (booted || !sim.tabs.length) return;
    booted = true;
    untrack(() => { if (gk.pref("browser.startup.page") === 3 && hasSession(gk)) restoreSession(gk); });
  });
  $effect(() => () => { if (!gk.brand.alwaysPrivate && !gk.priv && gk.brand.kind !== "librewolf") saveSession(gk); });
  // Splits and groups forget tabs that are gone.
  $effect(() => {
    const ids = new Set(sim.tabs.map((t) => t.id));
    untrack(() => { if (gk.splits.some((s) => s.ids.some((i) => !ids.has(i)))) gk.splits = gk.splits.map((s) => { const left = s.ids.filter((i) => ids.has(i)); return left.length === s.ids.length ? s : { ...s, ids: left, w: left.map(() => 1) }; }).filter((s) => s.ids.length > 1); });
  });
  const n = $derived(gk.cascade);
</script>

<div class="gk gk-proton os-{gk.brand.os} kind-{gk.brand.kind} d{gk.density} {cls}" class:dark={gk.dark || gk.priv} class:priv={gk.priv} class:alpen={gk.theme === "alpenglow" && !gk.priv && !gk.troubleshoot} class:compact bind:this={root} style:color-scheme={gk.dark || gk.priv ? "dark" : "light"}>
  {#if compact}
    <GkPhone {gk} {own} {has} {menuExtra} {onlink} top={phoneTop} {show} />
  {:else}
    {#each gk.wins as w, k (w.id)}<GkBackWin {gk} {w} {k} />{/each}
    <div class="gk-win" class:restored={n > 0 || !gk.maximized} class:min={gk.minimized} class:fs={gk.fullscreen}
      style:left={n ? n * 26 + "px" : gk.maximized ? null : "6%"} style:top={n ? n * 30 + "px" : gk.maximized ? null : "5%"} style:right={n || gk.maximized ? null : "8%"} style:bottom={n || gk.maximized ? null : "7%"}>
      {#if gk.troubleshoot}<div class="ts">{gk.t("Режим устранения неполадок: расширения и темы отключены.", "Troubleshoot mode: extensions and themes are turned off.")}<button onclick={() => { gk.troubleshoot = false; gk.refreshPage(); }}>{gk.t("Выключить", "Turn off")}</button></div>{/if}
      <div class="gk-chrome">
        {#if gk.menubar}<MenuBar {menus} />{/if}
        {#if !gk.vertical && layout !== "tabs-bottom"}<GkTabs {gk} start={tabsStart} {show} />{/if}
        {#if layout !== "nav-bottom"}<GkNav {gk} end={navEnd} {urlEnd} winctl={gk.vertical || layout === "tabs-bottom"} />{/if}
        {#if bm}<GkBm {gk} />{/if}
      </div>
      <div class="gk-main">
        {@render left?.()}
        <GkSide {gk} {tree} top={sideTop} {show} />
        <GkPanes {gk} {own} {has} {menuExtra} {onlink} />
        {@render right?.()}
        {#if sim.status && !bottom}<div class="gk-link">{sim.status}</div>{/if}
      </div>
      {#if !gk.vertical && layout === "tabs-bottom"}<GkTabs {gk} start={tabsStart} {show} winctl={false} />{/if}
      {#if layout === "nav-bottom"}<GkNav {gk} end={navEnd} {urlEnd} winctl={false} />{/if}
      {@render bottom?.()}
      {@render over?.()}
    </div>
  {/if}
  <GkPanels {gk} extra={panel} />
  {#if gk.hover}<GkHover {gk} />{/if}
  <GkMenu {gk} />
  {#if gk.toast}<div class="gk-toast" role="status">{gk.toast}</div>{/if}
  <Dialog {sim} title={gk.brand.name} />
</div>

<style>
  .gk-proton { --mb-bg: var(--f-frame); --mb-ink: var(--f-frame-ink); --mb-font: 12px/1.2 var(--gk-font); --mb-pad: 5px 9px; --mb-hi: var(--f-hover); --mb-hi-ink: inherit; --mb-dd-bg: var(--f-panel); --mb-dd-ink: var(--f-panel-ink); --mb-dd-border: 1px solid var(--f-panel-line); --mb-dd-shadow: 0 8px 24px rgba(0, 0, 0, .22); --mb-dd-radius: 8px; --mb-dd-pad: 4px; --mb-it-radius: 4px; --mb-it-pad: 5px 12px 5px 4px; --mb-dis: var(--f-ink2); --mb-dis-shadow: none; --mb-sep: 1px solid var(--f-panel-line); --mb-sep2: 0; }
  .gk-proton :global(.mb) { z-index: 31; flex: none; } .gk-proton :global(.mb-dis), .gk-proton :global(.mb-it:disabled) { opacity: .55; }
  .gk-link { position: absolute; left: 0; bottom: 0; z-index: 8; max-width: 50%; padding: 3px 8px; border-radius: 0 4px 0 0; background: var(--f-tool); color: var(--f-ink); box-shadow: 0 0 0 1px var(--f-sep); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .ts { flex: none; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 5px; background: #ffbd4f; color: #15141a; font-weight: 600; } .ts button { height: 22px; padding: 0 10px; border: 0; border-radius: 4px; background: rgba(0, 0, 0, .15); }
</style>
