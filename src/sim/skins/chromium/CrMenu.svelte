<!--
  A Chromium popup menu: the three-dot menu, tab right-click menus, any list of actions.
  Submenus open on hover or click toward `side`. Items run and close the menu.
  Colours come from CSS variables: --cr-menu-bg --cr-menu-ink --cr-menu-muted --cr-menu-hi --cr-menu-sep.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { macKey, type CrItem } from "./kit.svelte";
  import Self from "./CrMenu.svelte";

  interface Props {
    items: CrItem[];
    onclose: () => void;
    sim?: Sim;
    /** Which way submenus open. */
    side?: "left" | "right";
    style?: string;
    class?: string;
    onfull?: () => void;
    zoomLabel?: string;
    sub?: boolean;
  }
  let { items, onclose, sim, side = "left", style = "", class: cls = "", onfull, zoomLabel, sub = false }: Props = $props();

  const mac = $derived(sim?.b.sim.desk === "macos");
  let open = $state(-1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function enter(i: number, it: CrItem) {
    clearTimeout(timer);
    timer = setTimeout(() => (open = it.items ? i : -1), it.items ? 120 : 220);
  }
  function run(it: CrItem, i: number) {
    if (it.disabled) return;
    if (it.items) { open = open === i ? -1 : i; return; }
    onclose();
    it.act?.();
  }
  $effect(() => () => clearTimeout(timer));

  // A tall menu in a short window gets tighter rows; a submenu that would stick out below moves up.
  let el = $state<HTMLDivElement>();
  let row = $state(0);
  let up = $state(0);
  $effect(() => {
    const root = el?.closest<HTMLElement>(".crw, .crp");
    if (!el || !root || root.matches(".crp")) return;
    const r = root.getBoundingClientRect(), m = el.getBoundingClientRect(), k = r.height / (root.offsetHeight || 1) || 1;
    const over = (m.bottom - r.bottom) / k + 6;
    if (over <= 0) return;
    if (sub) { up = Math.min(over, (m.top - r.top) / k - 4); return; }
    const rows = el.querySelectorAll(":scope > .row").length || 1;
    row = Math.max(20, Math.floor(el.querySelector<HTMLElement>(":scope > .row")!.offsetHeight - over / rows));
  });
</script>

<div class="crm {cls}" class:sub role="menu" {style} bind:this={el} style:--cr-menu-row={row ? row + "px" : null} style:margin-top={up ? -up + "px" : null}>
  {#each items as it, i (i)}
    {#if it.sep}
      <div class="sep" role="separator"></div>
    {:else if it.kind === "head"}
      <div class="head">{it.label}</div>
    {:else if it.kind === "zoom" && sim}
      <div class="zoom" role="group" aria-label={it.label}>
        <span class="zl"><Icon name="magnifying-glass-plus" size="18px" />{it.label}</span>
        <button class="zb" onclick={() => sim.zoomOut()} aria-label="−"><Icon name="minus" size="16px" /></button>
        <span class="zv">{Math.round(sim.zoom * 100)}%</span>
        <button class="zb" onclick={() => sim.zoomIn()} aria-label="+"><Icon name="plus" size="16px" /></button>
        {#if onfull}<button class="zb zf" onclick={() => { onclose(); onfull(); }} aria-label={zoomLabel ?? "Full screen"} title={zoomLabel ?? "Full screen"}><Icon name="corners-out" size="16px" /></button>{/if}
      </div>
    {:else}
      <div class="row">
        <button class="it" class:on={open === i} role="menuitem" disabled={it.disabled} aria-haspopup={it.items ? "menu" : undefined}
          onpointerenter={() => enter(i, it)} onclick={() => run(it, i)}>
          <span class="ic">
            {#if it.dot}<i class="dot" style:background={it.dot}></i>
            {:else if it.checked}<Icon name="check" size="18px" />
            {:else if it.icon}<Icon name={it.icon} size="18px" />{/if}
          </span>
          <span class="lb">{it.label}</span>
          {#if it.items}<span class="k"><Icon name="caret-right" size="14px" /></span>{:else if it.key}<span class="k">{mac ? macKey(it.key) : it.key}</span>{/if}
        </button>
        {#if it.items && open === i}
          <Self items={it.items} {onclose} {sim} {side} sub class={side === "left" ? "to-left" : "to-right"} />
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .crm { position: absolute; z-index: 60; min-width: 240px; max-width: 360px; padding: 8px 0; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f);
    border-radius: var(--cr-menu-radius, 8px); box-shadow: var(--cr-menu-shadow, 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3));
    font: var(--cr-menu-font, 13px/1.2 var(--cr-font, system-ui)); text-align: left; max-height: calc(100vh - 40px); overflow: visible; user-select: none; }
  .crm.sub { top: -8px; }
  .crm.to-left { right: calc(100% - 4px); }
  .crm.to-right { left: calc(100% - 4px); }
  .row { position: relative; }
  .it { width: 100%; display: flex; align-items: center; gap: 12px; min-height: var(--cr-menu-row, 32px); padding: 0 16px 0 14px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .it:hover:not(:disabled), .it.on { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .it:disabled { color: var(--cr-menu-muted, #8a8a8a); }
  .ic { width: 20px; display: grid; place-items: center; flex: none; color: var(--cr-menu-icon, currentColor); opacity: .9; }
  .dot { width: 12px; height: 12px; border-radius: 50%; display: block; }
  .lb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .k { color: var(--cr-menu-muted, #6b6b6b); padding-left: 24px; flex: none; display: flex; }
  .sep { height: 1px; margin: 8px 0; background: var(--cr-menu-sep, #e3e3e3); }
  .head { padding: 6px 16px 4px 48px; color: var(--cr-menu-muted, #6b6b6b); font-size: 12px; }
  .zoom { display: flex; align-items: center; gap: 4px; padding: 0 10px 0 14px; min-height: 36px; }
  .zl { flex: 1; display: flex; align-items: center; gap: 12px; }
  .zb { width: 32px; height: 28px; border: 0; border-radius: 6px; background: transparent; color: inherit; display: grid; place-items: center; cursor: default; }
  .zb:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .zf { margin-left: 6px; border-left: 1px solid var(--cr-menu-sep, #e3e3e3); border-radius: 0 6px 6px 0; }
  .zv { min-width: 44px; text-align: center; }
  @media (pointer: coarse) { .it { min-height: 42px; } .zb { width: 42px; height: 40px; } }
</style>
