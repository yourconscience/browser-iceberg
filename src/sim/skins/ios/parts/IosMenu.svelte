<!--
  The iOS 26 pop-up menu: Liquid Glass, icons in front of the labels, rows of buttons, submenus
  that open in place. `at` is a CSS position inside the phone screen.
-->
<script lang="ts" module>
  export interface IosItem {
    label: string;
    icon?: string;
    act?: () => void;
    disabled?: boolean;
    checked?: boolean;
    danger?: boolean;
    sep?: boolean;
    header?: boolean;
    note?: string;
    /** A row of small buttons instead of one item; they keep the menu open with `keep`. */
    row?: IosItem[];
    items?: IosItem[];
    keep?: boolean;
  }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import Self from "./IosMenu.svelte";
  interface Props { items: IosItem[]; at?: string; origin?: string; onclose: () => void; width?: number; nested?: boolean }
  let { items, at = "", origin = "bottom right", onclose, width = 270, nested = false }: Props = $props();
  let sub = $state<string | null>(null);
  const subItem = $derived(sub ? items.find((i) => i.label === sub && i.items) : undefined);
  function run(i: IosItem) {
    if (i.items) { sub = i.label; return; }
    if (!i.keep) onclose();
    i.act?.();
  }
</script>

{#if !nested}
  <button class="mscrim" onclick={onclose} aria-label="×" tabindex="-1"></button>
{/if}
<div class="m" class:i26-glass={!nested} class:nested style={nested ? "" : `${at};width:${width}px;transform-origin:${origin}`} role="menu">
  {#if subItem}
    <button class="it back" onclick={() => (sub = null)}><Icon name="caret-left" size="18px" /><span>{subItem.label}</span></button>
    <div class="sep"></div>
    <Self items={subItem.items!} nested {onclose} />
  {:else}
    {#each items as i, k (k)}
      {#if i.sep}
        <div class="sep"></div>
      {:else if i.header}
        <div class="hd">{i.label}</div>
      {:else if i.row}
        <div class="row">
          {#each i.row as r, j (j)}
            <button class="cell" class:wide={!r.icon} disabled={r.disabled} onclick={() => run(r)} aria-label={r.label}>
              {#if r.icon}<Icon name={r.icon} size="22px" />{/if}{#if r.note}<small>{r.note}</small>{:else if !r.icon}<b>{r.label}</b>{/if}
            </button>
          {/each}
        </div>
      {:else}
        <button class="it" class:danger={i.danger} role="menuitem" disabled={i.disabled} onclick={() => run(i)}>
          <span class="ck">{#if i.checked}<Icon name="check" size="17px" />{:else if i.icon}<Icon name={i.icon} size="21px" />{/if}</span>
          <span class="lb">{i.label}{#if i.note}<small>{i.note}</small>{/if}</span>
          {#if i.items}<Icon name="caret-right" size="14px" />{/if}
        </button>
      {/if}
    {/each}
  {/if}
</div>

<style>
  .mscrim { position: absolute; inset: 0; z-index: 60; border: 0; padding: 0; background: transparent; cursor: default; }
  .m { position: absolute; z-index: 61; max-height: 78%; overflow: auto; padding: 8px 0; border-radius: 30px; background: var(--g-solid); color: var(--c-ink); animation: pop .26s cubic-bezier(.2, 1.15, .4, 1); scrollbar-width: none; }
  .m.nested { position: static; max-height: none; padding: 0; animation: none; border-radius: 0; background: none; }
  @keyframes pop { from { opacity: 0; transform: scale(.55); } }
  .it { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 6px 18px; border: 0; background: none; text-align: left; }
  .it:hover:not(:disabled) { background: var(--c-fill2); }
  .it:disabled { color: var(--c-ink3); }
  .it.danger { color: var(--c-red); }
  .it.back { font-weight: 600; }
  .ck { flex: none; width: 24px; display: grid; place-items: center; }
  .lb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .lb small { display: block; font-size: 13px; color: var(--c-ink2); }
  .sep { height: .5px; margin: 7px 20px; background: var(--c-sep); }
  .hd { padding: 6px 20px 4px; color: var(--c-ink2); font-size: 13px; font-weight: 600; }
  .row { display: flex; gap: 6px; padding: 4px 12px; }
  .cell { flex: 1; min-width: 0; min-height: 46px; display: grid; place-items: center; align-content: center; gap: 4px; padding: 6px 4px; border: 0; border-radius: 18px; background: var(--c-fill2); }
  .cell:active:not(:disabled) { background: var(--c-fill); }
  .cell:disabled { color: var(--c-ink3); }
  .cell small { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cell b { font-weight: 500; font-size: 16px; }
</style>
