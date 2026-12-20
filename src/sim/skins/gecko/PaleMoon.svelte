<!--
  Pale Moon: the Firefox interface from before Australis. Menu bar, big back button, separate
  search box, bookmarks toolbar, tabs under the toolbars, status bar, Preferences in its own
  window, XUL add-ons. Hiding the menu bar brings up the Pale Moon button.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { Gk, BRANDS, type Item } from "./gecko.svelte";
  import { classicMenus } from "./classic";
  import ClWindow from "./parts/ClWindow.svelte";
  import PmOptions from "./parts/PmOptions.svelte";
  import GkAppMenu from "./parts/GkAppMenu.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.palemoon);
  gk.menubar = gk.x.menubar ?? true;
  let opts = $state(false);
  const options = () => { gk.panel = null; gk.menu = null; opts = true; };
  // The app button holds the whole menu bar, one submenu per menu.
  const appItems = $derived(classicMenus(gk, { options }).map((m): Item => ({ label: m.label, sub: m.items.map((x) => (x.sep ? { sep: true } : { ...x, sub: x.items as Item[] | undefined })) })));
</script>

{#snippet appButton()}<button class="app" data-anchor="appmenu" onclick={() => gk.openPanel("pm-app", "appmenu")}>{gk.brand.name}<GkIcon n="caret-down" size="10px" /></button>{/snippet}
{#snippet panel(id: string)}{#if id === "pm-app"}<GkAppMenu {gk} items={appItems} />{/if}{/snippet}
{#snippet over()}{#if opts}<PmOptions {gk} onclose={() => (opts = false)} />{/if}{/snippet}
{#snippet own(_r: string)}<div class="pw">{#if !opts}<button onclick={options}>{gk.t("Открыть окно настроек", "Open the Preferences window")}</button>{/if}</div>{/snippet}

<ClWindow {gk} {compact} cls="pm" size={20} {options} {appButton} {panel} {over} {own} has={(r) => r === "preferences"} keys={(e) => { if (e.key === "Escape" && opts) { opts = false; return true; } return false; }} />

<style>
  :global(.gk.pm) { --cl-bar: #eef3f9; --cl-nav: linear-gradient(#f7fafd, #dfe9f5); --cl-title: linear-gradient(#d9e6f5, #cbdcf0); --cl-line: #aebfd3; --f-accent: #2f6fbe; --cl-b: 34px; }
  :global(.gk.pm .t-back) { width: 40px; height: 40px; border-radius: 50%; border-color: #7f9fc6; background: linear-gradient(#fff, #bdd4ee); box-shadow: 0 1px 2px rgba(20, 50, 90, .25); } :global(.gk.pm .t-stop:not(:disabled)) { color: #b3261e; } :global(.gk.pm .t-reload) { color: #2b8a3e; } :global(.gk.pm .t-home) { color: #a05a12; } :global(.gk.pm .t-bookmarks) { color: #b98200; }
  :global(.gk.pm .gk-tbar) { min-height: 31px; background: linear-gradient(#cfdcec, #bccde2); border-bottom: 1px solid #93a8c2; align-items: flex-end; } :global(.gk.pm .gk-tab) { height: 27px; border: 1px solid #93a8c2; border-bottom: 0; border-radius: 4px 4px 0 0; background: linear-gradient(#e3ebf5, #c7d5e7); } :global(.gk.pm .gk-tab.on) { background: linear-gradient(#fff, #eef3f9); box-shadow: 0 1px 0 #eef3f9; height: 29px; } :global(.gk.pm .gk-tabs) { align-items: flex-end; }
  .app { flex: none; align-self: flex-start; height: 25px; margin-left: 8px; padding: 0 12px; display: inline-flex; align-items: center; gap: 6px; border: 1px solid #1d4580; border-top: 0; border-radius: 0 0 5px 5px; background: linear-gradient(#6c9bdb, #2a5ca6 50%, #234f92); color: #fff; font-weight: 600; } .app:hover { filter: brightness(1.12); } :global(.gk.pm.compact) .app { height: 40px; }
  .pw { height: 100%; display: grid; place-items: center; background: radial-gradient(90% 70% at 50% 35%, #fff, #dbe6f5); } .pw button { min-height: 40px; padding: 0 18px; border: 1px solid #7f9bc2; border-radius: 3px; background: linear-gradient(#fff, #dbe6f5); color: #1d3a6b; }
</style>
