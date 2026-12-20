<!-- A settings screen from a description: groups of switches, choices, buttons and values. -->
<script lang="ts" module>
  export type PrefRow =
    | { k: "switch"; label: string; note?: string; on: boolean; set: (v: boolean) => void }
    | { k: "pick"; label: string; note?: string; on: boolean; act: () => void; swatch?: string }
    | { k: "btn"; label: string; note?: string; act: () => void; danger?: boolean; disabled?: boolean; icon?: string }
    | { k: "val"; label: string; value: string }
    | { k: "del"; label: string; act: () => void };
  export interface PrefGroup { h?: string; f?: string; rows: PrefRow[] }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { tr } from "$lib/prefs.svelte";
  let { groups }: { groups: PrefGroup[] } = $props();
</script>

{#each groups as g, i (i)}
  {#if g.h}<p class="i26-h">{g.h}</p>{/if}
  <div class="i26-list">
    {#each g.rows as r, j (j)}
      {#if r.k === "switch"}
        <div class="i26-row"><span class="grow">{r.label}{#if r.note}<small class="wrap">{r.note}</small>{/if}</span><button class="i26-sw" role="switch" aria-checked={r.on} aria-label={r.label} onclick={() => r.set(!r.on)}></button></div>
      {:else if r.k === "pick"}
        <button class="i26-row" role="radio" aria-checked={r.on} onclick={r.act}>{#if r.swatch}<i class="sw" style:background={r.swatch}></i>{/if}<span class="grow">{r.label}{#if r.note}<small class="wrap">{r.note}</small>{/if}</span><span class="ck" class:on={r.on}>{#if r.on}<Icon name="check" size="20px" />{/if}</span></button>
      {:else if r.k === "btn"}
        <button class="i26-row" class:red={r.danger} class:blue={!r.danger && !r.icon} disabled={r.disabled} onclick={r.act}>{#if r.icon}<Icon name={r.icon} size="22px" />{/if}<span class="grow">{r.label}{#if r.note}<small class="wrap">{r.note}</small>{/if}</span>{#if r.icon}<span class="chev"><Icon name="caret-right" size="15px" /></span>{/if}</button>
      {:else if r.k === "val"}
        <div class="i26-row"><span class="grow">{r.label}</span><span class="val">{r.value}</span></div>
      {:else}
        <div class="i26-row"><span class="grow">{r.label}</span><button class="x" onclick={r.act} aria-label={tr("Удалить", "Remove") + " " + r.label}><Icon name="minus-circle" size="23px" /></button></div>
      {/if}
    {/each}
  </div>
  {#if g.f}<p class="i26-f">{g.f}</p>{/if}
{/each}

<style>
  .wrap { white-space: normal !important; }
  .ck { width: 22px; height: 22px; color: var(--c-blue); flex: none; }
  .sw { width: 26px; height: 26px; border-radius: 50%; flex: none; }
  .x { width: 44px; height: 44px; margin: -6px -10px -6px 0; display: grid; place-items: center; border: 0; background: none; color: var(--c-red) !important; }
</style>
