<!-- A list of panel rows (app menu views, sheets): icons, checks, shortcuts, subviews. -->
<script lang="ts">
  import type { Gk, Item } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  import { groupColor } from "../gecko.svelte";
  let { gk, items, onsub, ondone }: { gk: Gk; items: Item[]; onsub?: (it: Item) => void; ondone?: () => void } = $props();

  function run(it: Item) {
    if (it.disabled) return;
    if (it.sub) { onsub?.(it); return; }
    if (!it.keep) ondone?.();
    it.act?.();
  }
</script>

{#each items as it, i (i)}
  {#if it.sep}
    <div class="gk-psep" role="separator"></div>
  {:else if it.header}
    <div class="gk-ptext" style="font-weight:600;padding-top:2px">{it.header}</div>
  {:else}
    <button class="gk-pi" disabled={it.disabled} onclick={() => run(it)} role={it.checked !== undefined ? "menuitemcheckbox" : "menuitem"} aria-checked={it.checked}>
      {#if it.color}
        <span class="gk-gdot" style:background={groupColor(it.color)}></span>
      {:else if it.icon?.startsWith("fav:")}
        <GkFav {gk} url={it.icon.slice(4)} />
      {:else if it.icon}
        <GkIcon n={it.icon} />
      {:else if it.checked !== undefined}
        <span class="ck">{#if it.checked}<GkIcon n="check" />{/if}</span>
      {:else}
        <span style="width:16px;flex:none"></span>
      {/if}
      <span class="lbl">{it.label}{#if it.hint}<small>{it.hint}</small>{/if}</span>
      {#if it.checked !== undefined && it.icon}<span class="ck">{#if it.checked}<GkIcon n="check" />{/if}</span>{/if}
      {#if it.sub}<GkIcon n="caret-right" class="arr" />{:else if it.key}<span class="key">{it.key}</span>{/if}
    </button>
  {/if}
{/each}

<style>
  .gk-gdot { width: 12px; height: 12px; margin: 2px; border-radius: 50%; flex: none; }
</style>
