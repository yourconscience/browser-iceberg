<!--
  The phone layout shared by the distinct skins: address bar on top, page, bottom toolbar, a tab
  switcher grid and a menu sheet. Skins pass their own buttons, menu, colours and panels.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import DxOmni from "./DxOmni.svelte";
  import { fav, tabTitle, type MAction } from "./kit";

  interface Props {
    sim: Sim;
    scheme: string;
    internals: Record<string, [string, string]>;
    placeholder: string;
    page: Snippet;
    bar: MAction[];
    menu: MAction[];
    menuHead?: Snippet;
    urlLead?: Snippet;
    urlTrail?: Snippet;
    /** A panel the skin opened (assistant, shields, settings...), shown as a bottom sheet. */
    sheet?: Snippet;
    sheetOpen?: boolean;
    onsheetclose?: () => void;
    /** Address bar at the bottom (Edge, Opera, Vivaldi let you move it there). */
    urlBottom?: boolean;
    class?: string;
    shown?: string | null;
    ontype?: () => void;
  }
  let { sim, scheme, internals, placeholder, page, bar, menu, menuHead, urlLead, urlTrail, sheet, sheetOpen = false, onsheetclose, urlBottom = false, class: cls = "", shown = null, ontype }: Props = $props();

  let tabsOpen = $state(false);
  let menuOpen = $state(false);
  let omni = $state<ReturnType<typeof DxOmni>>();
  export function focusUrl() { omni?.focus(); }
  export function closeAll() { const was = tabsOpen || menuOpen; tabsOpen = false; menuOpen = false; return was; }
  const prog = $derived(sim.tab?.busy ? sim.tab.progress : 0);

  function closeAllTabs() {
    while (sim.tabs.length > 1) sim.closeTab(sim.tabs.length - 1);
    sim.closeTab(0);
    tabsOpen = false;
  }
  function press(a: MAction) {
    if (a.kind === "tabs") { tabsOpen = true; menuOpen = false; return; }
    if (a.kind === "menu") { menuOpen = !menuOpen; return; }
    menuOpen = false;
    a.act?.();
  }
</script>

<div class="mo {cls}" class:ub={urlBottom}>
  <div class="mo-top">
    <DxOmni bind:this={omni} {sim} {scheme} {internals} {placeholder} lead={urlLead} trail={urlTrail} class="mo-om" {shown} {ontype} />
    <div class="mo-prog" style:transform="scaleX({prog})" class:on={prog > 0}></div>
  </div>
  <div class="mo-page">{@render page()}</div>
  <nav class="mo-bar" aria-label={sim.t("Панель инструментов", "Toolbar")}>
    {#each bar as a, i (i)}
      <button class:big={a.big} class:on={a.on || (a.kind === "menu" && menuOpen)} disabled={a.disabled} aria-label={a.label} title={a.label} onclick={() => press(a)}>
        {#if a.kind === "tabs"}<span class="cnt">{sim.tabs.length}</span>{:else}<Icon name={a.icon} />{/if}
        {#if a.badge}<i class="bdg">{a.badge}</i>{/if}
      </button>
    {/each}
  </nav>

  {#if menuOpen}
    <button class="scrim" aria-label={sim.t("Закрыть меню", "Close menu")} onclick={() => (menuOpen = false)}></button>
    <div class="msheet" role="menu">
      <span class="grab"></span>
      {#if menuHead}{@render menuHead()}{/if}
      <div class="mgrid">
        {#each menu as a, i (i)}
          <button role="menuitem" class:on={a.on} disabled={a.disabled} onclick={() => press(a)}><span class="mi"><Icon name={a.icon} /></span><span>{a.label}</span></button>
        {/each}
      </div>
    </div>
  {/if}

  {#if sheetOpen && sheet}
    <button class="scrim" aria-label={sim.t("Закрыть", "Close")} onclick={() => onsheetclose?.()}></button>
    <div class="psheet">{@render sheet()}</div>
  {/if}

  {#if tabsOpen}
    <div class="sw" role="dialog" aria-label={sim.t("Вкладки", "Tabs")}>
      <header><b>{sim.t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}</b>
        <button class="txt" onclick={closeAllTabs}>{sim.t("Закрыть все", "Close all")}</button></header>
      <div class="cards">
        {#each sim.tabs as t, i (t.id)}
          {@const u = t.h[t.i] ?? ""}
          {@const f = fav(u, sim.lang)}
          <div class="card" class:on={i === sim.ti}>
            <button class="cx" aria-label={sim.t("Закрыть вкладку", "Close tab")} onclick={() => sim.closeTab(i)}><Icon name="x" /></button>
            <button class="cb" onclick={() => { sim.switchTab(i); tabsOpen = false; }}>
              <span class="ct">{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{/if}<b>{tabTitle(sim, i, internals)}</b></span>
              <span class="cp" style:--c={f?.color ?? "var(--k-acc)"}><span>{u === "newtab" ? sim.t("Новая вкладка", "New tab") : display(u, true)}</span></span>
            </button>
          </div>
        {/each}
      </div>
      <footer>
        <button class="txt" onclick={() => sim.reopenClosed()} disabled={!sim.closed.length}>{sim.t("Вернуть закрытую", "Reopen closed")}</button>
        <button class="fab" aria-label={sim.t("Новая вкладка", "New tab")} onclick={() => { sim.newTab(); tabsOpen = false; }}><Icon name="plus" /></button>
        <button class="txt" onclick={() => (tabsOpen = false)}>{sim.t("Готово", "Done")}</button>
      </footer>
    </div>
  {/if}
</div>

<style>
  .mo { position: relative; display: flex; flex-direction: column; height: 100%; background: var(--mo-bg, var(--k-bg, #fff)); color: var(--k-ink, #111); overflow: hidden; }
  .mo-top { position: relative; z-index: 5; padding: 8px 10px; background: var(--mo-top, var(--mo-bg, var(--k-bg))); }
  .ub .mo-top { order: 3; padding-bottom: 4px; }
  .ub .mo-bar { order: 4; }
  .mo-top :global(.mo-om) { --om-h: 44px; --om-fs: 16px; }
  .mo-prog { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--k-acc, #0f6cbd); transform-origin: left; opacity: 0; transition: transform .2s, opacity .3s; }
  .mo-prog.on { opacity: 1; }
  .mo-page { flex: 1; min-height: 0; position: relative; }
  .mo-bar { display: flex; justify-content: space-around; align-items: center; height: 56px; padding: 0 6px; background: var(--mo-bar, var(--mo-bg, var(--k-bg))); border-top: 1px solid var(--k-line, rgba(0, 0, 0, .08)); }
  .mo-bar button { position: relative; width: 48px; height: 44px; display: grid; place-items: center; border: 0; background: transparent; border-radius: 12px; font-size: 22px; cursor: pointer; }
  .mo-bar button:disabled { opacity: .35; }
  .mo-bar button.on { color: var(--k-acc); }
  .mo-bar button.big { width: 52px; height: 40px; border-radius: 14px; background: var(--mo-big, var(--k-hi)); }
  .cnt { min-width: 22px; height: 22px; padding: 0 4px; display: grid; place-items: center; border: 2px solid currentColor; border-radius: 6px; font: 700 12px/1 system-ui; }
  .bdg { position: absolute; top: 4px; right: 4px; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 8px; background: var(--k-acc); color: #fff; font: 700 10px/16px system-ui; font-style: normal; }
  .scrim { position: absolute; inset: 0; z-index: 20; border: 0; background: rgba(0, 0, 0, .35); animation: dx-fade .15s; }
  .msheet, .psheet { position: absolute; left: 0; right: 0; bottom: 0; z-index: 21; background: var(--k-pop, #fff); color: var(--k-ink); border-radius: 18px 18px 0 0; box-shadow: 0 -10px 40px -10px rgba(0, 0, 0, .4); animation: dx-up .2s ease-out; }
  .msheet { padding: 6px 12px 18px; max-height: 80%; overflow: auto; }
  .psheet { height: 86%; display: flex; flex-direction: column; overflow: hidden; }
  .grab { display: block; width: 36px; height: 4px; border-radius: 2px; background: var(--k-line, rgba(0, 0, 0, .2)); margin: 4px auto 10px; }
  .mgrid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .mgrid button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 2px; min-height: 72px; border: 0; background: transparent; border-radius: 12px; font-size: 11.5px; line-height: 1.2; text-align: center; cursor: pointer; }
  .mgrid button:hover { background: var(--k-hi); }
  .mgrid button:disabled { opacity: .35; }
  .mi { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; background: var(--k-hi, rgba(0, 0, 0, .05)); font-size: 21px; }
  .mgrid .on .mi { background: var(--k-acc); color: #fff; }
  .sw { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; background: var(--mo-sw, var(--k-bg)); animation: dx-fade .15s; }
  .sw header, .sw footer { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; min-height: 56px; }
  .txt { border: 0; background: transparent; color: var(--k-acc); font-size: 15px; padding: 8px; min-height: 40px; cursor: pointer; }
  .txt:disabled { opacity: .4; }
  .cards { flex: 1; overflow: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 4px 14px 14px; align-content: start; }
  .card { position: relative; border-radius: 14px; overflow: hidden; background: var(--k-pop, #fff); border: 1px solid var(--k-line); }
  .card.on { box-shadow: 0 0 0 2px var(--k-acc); }
  .cb { display: flex; flex-direction: column; width: 100%; border: 0; padding: 0; background: transparent; text-align: left; cursor: pointer; }
  .ct { display: flex; align-items: center; gap: 6px; padding: 10px 40px 8px 10px; font-size: 12.5px; }
  .ct b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
  .fl { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .cp { height: 120px; display: grid; place-items: end start; padding: 10px; background: linear-gradient(160deg, color-mix(in srgb, var(--c) 30%, var(--k-bg)), color-mix(in srgb, var(--c) 8%, var(--k-bg))); font-size: 12px; color: var(--k-mut); }
  .cx { position: absolute; top: 4px; right: 4px; z-index: 1; width: 36px; height: 36px; display: grid; place-items: center; border: 0; background: transparent; border-radius: 50%; cursor: pointer; }
  .fab { width: 52px; height: 52px; border-radius: 50%; border: 0; background: var(--k-acc); color: #fff; display: grid; place-items: center; font-size: 22px; cursor: pointer; }
</style>
