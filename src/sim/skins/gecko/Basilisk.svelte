<!--
  Basilisk: the Australis Firefox (29 to 56) on UXP. Curved tabs in the title bar, reload inside the
  address bar, a separate search box, the round-cornered panel menu with big icons and customise mode.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { Gk, BRANDS, isWeb } from "./gecko.svelte";
  import { aboutBrowser, clearHistory, helpSub } from "./gkmenus";
  import { copySelection } from "$sim/parts/menus";
  import ClWindow from "./parts/ClWindow.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  import GkItems from "./parts/GkItems.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.basilisk);
  gk.menubar = gk.x.menubar ?? false;
  const T = (ru: string, en: string) => gk.t(ru, en);
  let help = $state(false);
  const open = $derived(gk.panel?.id === "bk-menu");
  $effect(() => { if (!open) help = false; });
  const web = $derived(isWeb(sim.url));
  const done = (f: () => void) => () => { gk.panel = null; f(); };
  const GRID = $derived([
    ["browser", T("Новое окно", "New Window"), done(() => gk.newWindow(false)), false], ["mask", T("Приватное окно", "New Private Window"), done(() => gk.newWindow(true)), false], ["floppy-disk", T("Сохранить страницу", "Save Page"), done(() => gk.savePage()), !web],
    ["printer", T("Печать", "Print"), () => gk.openPanel("print", null), !web], ["clock-counter-clockwise", T("Журнал", "History"), () => gk.openPanel("sub-history", "appmenu"), false], [gk.fullscreen ? "arrows-in" : "arrows-out", T("Во весь экран", "Full Screen"), () => gk.setFull(!gk.fullscreen), false],
    ["magnifying-glass", T("Найти", "Find"), done(() => { gk.findOpen = true; gk.findFocus++; }), false], ["gear-six", T("Настройки", "Preferences"), () => gk.openAbout("about:preferences"), false], ["puzzle-piece", T("Дополнения", "Add-ons"), () => gk.openAbout("about:addons"), false],
    ["code", T("Исходный код", "Page Source"), done(() => sim.newTab("view-source:" + sim.url)), !web], ["lock-key", T("Пароли", "Passwords"), () => gk.openAbout("about:logins"), false], ["trash", T("Стереть историю", "Clear History"), done(() => clearHistory(gk)), false],
  ] as [string, string, () => void, boolean][]);
</script>

{#snippet end()}<span class="vr"></span><button class="cbt0" class:open data-anchor="appmenu" onclick={() => gk.openPanel("bk-menu", "appmenu")} title={T("Открыть меню", "Open menu")} aria-label={T("Открыть меню", "Open menu")}><GkIcon n="list" size="20px" /></button>{/snippet}
{#snippet panel(id: string)}
  {#if id === "bk-menu"}
    <div class="bm">
      {#if help}
        <div class="gk-pn-h"><button class="gk-tb" onclick={() => (help = false)} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" /></button><span class="ttl">{T("Справка", "Help")}</span></div><GkItems {gk} items={helpSub(gk)} ondone={() => gk.closePanel()} />
      {:else}
        <div class="rw"><button onclick={done(() => copySelection())}><GkIcon n="copy" />{T("Копировать", "Copy")}</button><button disabled={!web} onclick={done(() => sim.selectAll())}><GkIcon n="selection-all" />{T("Выделить всё", "Select All")}</button></div>
        <div class="rw"><button onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" /></button><button onclick={() => sim.setZoom(1)}>{Math.round(sim.zoom * 100)}%</button><button onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" /></button></div>
        <div class="gr">{#each GRID as [ic, l, act, dis] (l)}<button disabled={dis} onclick={act}><GkIcon n={ic} size="30px" /><span>{l}</span></button>{/each}</div>
        <button class="sy" onclick={() => gk.openAbout("about:preferences#sync")}><GkIcon n="arrows-clockwise" />{gk.account ?? T("Войти в синхронизацию", "Sign in to Sync")}</button>
        <div class="ft"><button onclick={() => gk.openAbout("about:customizing")}><GkIcon n="plus" />{T("Изменить", "Customize")}</button><button onclick={() => (help = true)} title={T("Справка", "Help")} aria-label={T("Справка", "Help")}><GkIcon n="question" size="18px" /></button><button onclick={() => aboutBrowser(gk)} title={T("О Basilisk", "About Basilisk")} aria-label={T("О Basilisk", "About Basilisk")}><GkIcon n="info" size="18px" /></button><button onclick={() => gk.quit()} title={T("Выход", "Exit")} aria-label={T("Выход", "Exit")}><GkIcon n="power" size="18px" /></button></div>
      {/if}
    </div>
  {/if}
{/snippet}

<ClWindow {gk} {compact} cls="bk" titlebar={false} statusDefault={false} inlineReload options={() => gk.openAbout("about:preferences")} barEnd={end} {panel} />

<style>
  :global(.gk.bk) { --cl-bar: #f4f6f8; --cl-nav: #fbfcfd; --cl-title: #cfd9e4; --cl-line: #c1ccd8; --f-accent: #2e8b57; --cl-ic: #4c5763; --cl-hl: #b9c6d4; --cl-h: 30px; --cl-r: 3px; }
  :global(.gk.bk .t-back) { width: 34px; height: 34px; border-radius: 50%; border-color: #b4c1cf; background: #fff; }
  :global(.gk.bk .gk-tbar) { min-height: 38px; background: linear-gradient(#d6dfe9, #c6d2df); align-items: flex-end; padding-left: 8px; } :global(.gk.bk .gk-tabs) { align-items: flex-end; overflow: visible; min-width: 0; } :global(.gk.bk .gk-tab) { height: 31px; margin: 0 5px; padding: 0 8px 0 14px; border-radius: 0; box-shadow: none; } :global(.gk.bk .gk-tab:not(.on):hover) { background: rgba(255, 255, 255, .35); border-radius: 12px 12px 0 0; }
  /* the Australis curve: a bell that flows into the toolbar */
  :global(.gk.bk .gk-tab.on) { background: #fbfcfd; border-radius: 13px 13px 0 0; box-shadow: none; } :global(.gk.bk .gk-tab.on::before), :global(.gk.bk .gk-tab.on::after) { content: ""; position: absolute; bottom: 0; left: -13px; right: auto; top: auto; width: 13px; height: 13px; border-radius: 0; background: radial-gradient(circle at 0 0, transparent 12.5px, #fbfcfd 13px); } :global(.gk.bk .gk-tab.on::after) { left: auto; right: -13px; background: radial-gradient(circle at 100% 0, transparent 12.5px, #fbfcfd 13px); }
  :global(.gk.bk.priv .gk-tbar) { background: linear-gradient(#6b3fa0, #55308a); color: #fff; } :global(.gk.bk.priv .gk-tab.on) { color: #1b1b1b; }
  .vr { width: 1px; height: 22px; margin: 0 4px; background: #c9d3de; } .cbt0 { flex: none; width: var(--cl-b, 34px); height: var(--cl-b, 34px); padding: 0; border: 1px solid transparent; border-radius: 3px; background: transparent; color: #4c5763; display: grid; place-items: center; } .cbt0:hover, .cbt0.open { background: #e3ebf3; border-color: #b9c6d4; }
  .bm { width: 310px; max-width: 100%; margin: -8px auto 0; background: #f7f9fb; } .rw { display: flex; border-bottom: 1px solid #d9e0e7; } .rw button { flex: 1; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 0; border-right: 1px solid #d9e0e7; background: #fff; } .rw button:last-child { border-right: 0; } .rw button:hover:not(:disabled), .sy:hover, .ft button:hover { background: #e4ecf4; } .rw button:disabled { opacity: .4; }
  .gr { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 10px 8px; } .gr button { min-height: 82px; padding: 10px 4px; display: grid; justify-items: center; align-content: start; gap: 7px; border: 1px solid transparent; border-radius: 3px; background: transparent; color: #4c5763; line-height: 1.2; } .gr button span { color: #1b1b1b; } .gr button:hover:not(:disabled) { background: #fff; border-color: #c9d3de; } .gr button:disabled { opacity: .4; }
  .sy { width: 100%; min-height: 40px; padding: 0 16px; display: flex; align-items: center; gap: 10px; border: 0; border-top: 1px solid #d9e0e7; background: transparent; } .ft { display: flex; border-top: 1px solid #d9e0e7; margin-bottom: -8px; } .ft button { min-height: 42px; padding: 0 14px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 0; border-left: 1px solid #d9e0e7; background: transparent; } .ft button:first-child { flex: 1; justify-content: flex-start; border-left: 0; }
</style>
