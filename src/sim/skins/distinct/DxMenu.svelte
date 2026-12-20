<!-- A Chromium-style app menu: icons, shortcuts, submenus that open to the side, a zoom row. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { toggleFullscreen, type MItem } from "./kit";
  import Self from "./DxMenu.svelte";

  interface Props { items: MItem[]; sim: Sim; onclose?: () => void; side?: "left" | "right"; class?: string }
  let { items, sim, onclose, side = "left", class: cls = "" }: Props = $props();
  let sub = $state(-1);

  function run(it: MItem) {
    if (it.disabled || it.sep || it.head) return;
    if (it.items) { sub = sub === items.indexOf(it) ? -1 : items.indexOf(it); return; }
    it.act?.();
    onclose?.();
  }
</script>

<div class="dm {cls}" role="menu">
  {#each items as it, i (i)}
    {#if it.sep}
      <div class="dm-sep" role="separator"></div>
    {:else if it.head}
      <div class="dm-head">{it.label}</div>
    {:else if it.zoom}
      <div class="dm-zoom" role="group" aria-label={it.label}>
        <span class="dm-ic"><Icon name="magnifying-glass" /></span>
        <span class="dm-tx">{it.label}</span>
        <button class="dm-zb" aria-label={sim.t("Уменьшить", "Zoom out")} onclick={() => sim.zoomOut()}><Icon name="minus" /></button>
        <span class="dm-zv">{Math.round(sim.zoom * 100)}%</span>
        <button class="dm-zb" aria-label={sim.t("Увеличить", "Zoom in")} onclick={() => sim.zoomIn()}><Icon name="plus" /></button>
        <button class="dm-zb" aria-label={sim.t("Во весь экран", "Full screen")} onclick={() => { toggleFullscreen(); onclose?.(); }}><Icon name="corners-out" /></button>
      </div>
    {:else}
      <div class="dm-row">
        <button class="dm-it" class:open={sub === i} role="menuitem" disabled={it.disabled} aria-haspopup={it.items ? "menu" : undefined}
          onpointerenter={() => { if (it.items) sub = i; else if (sub !== -1) sub = -1; }} onclick={() => run(it)}>
          <span class="dm-ic">{#if it.checked}<Icon name="check" />{:else if it.icon}<Icon name={it.icon} />{/if}</span>
          <span class="dm-tx">{it.label}</span>
          {#if it.items}<span class="dm-k"><Icon name="caret-right" /></span>{:else if it.key}<span class="dm-k">{it.key}</span>{/if}
        </button>
        {#if it.items && sub === i}
          <div class="dm-sub dm-sub-{side}">
            <Self items={it.items} {sim} {onclose} {side} class={cls} />
          </div>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .dm { display: flex; flex-direction: column; padding: var(--dm-pad, 6px); width: max-content; min-width: var(--dm-w, 280px); max-width: 420px; font-size: var(--dm-fs, 13px); }
  .dm-row { position: relative; }
  .dm-it { width: 100%; display: grid; grid-template-columns: 20px 1fr auto; align-items: center; gap: 12px; padding: var(--dm-it-pad, 7px 10px); min-height: 32px;
    border: 0; background: transparent; color: inherit; text-align: left; border-radius: var(--k-r, 6px); cursor: default; white-space: nowrap; }
  .dm-it:hover:not(:disabled), .dm-it.open { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .dm-it:disabled { opacity: .45; }
  .dm-ic { display: grid; place-items: center; width: 20px; font-size: 16px; color: var(--dm-ic, inherit); opacity: .9; }
  .dm-tx { overflow: hidden; text-overflow: ellipsis; }
  .dm-k { font-size: 12px; color: var(--k-mut, #666); display: flex; align-items: center; padding-left: 16px; }
  .dm-sep { height: 1px; margin: 5px 6px; background: var(--k-line, rgba(0, 0, 0, .1)); }
  .dm-head { padding: 8px 10px 4px; font-size: 12px; font-weight: 600; color: var(--k-mut, #666); }
  .dm-zoom { display: grid; grid-template-columns: 20px 1fr auto auto auto auto; align-items: center; gap: 6px; padding: 4px 6px 4px 10px; min-height: 36px; }
  .dm-zoom .dm-tx { padding-left: 6px; }
  .dm-zb { width: 30px; height: 28px; display: grid; place-items: center; border: 0; background: transparent; border-radius: var(--k-r, 6px); font-size: 15px; cursor: default; }
  .dm-zb:hover { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .dm-zv { min-width: 44px; text-align: center; font-variant-numeric: tabular-nums; }
  .dm-sub { position: absolute; top: -6px; z-index: 2; background: var(--k-pop, #fff); border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1)); border-radius: var(--k-r-lg, 10px);
    box-shadow: var(--k-shadow, 0 16px 40px -12px rgba(0, 0, 0, .35)); max-height: 70vh; overflow: auto; animation: dx-fade .1s; }
  .dm-sub-left { right: calc(100% + 4px); }
  .dm-sub-right { left: calc(100% + 4px); }
  @media (pointer: coarse) { .dm-it { min-height: 42px; } }
</style>
