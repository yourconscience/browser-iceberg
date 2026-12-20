<!-- The three-dot menu of Android browsers: an optional row of round icons and a list of rows. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { AItem, Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; items: AItem[]; quick?: AItem[]; bottom?: boolean; head?: Snippet; icons?: boolean; class?: string }
  let { m, items, quick = [], bottom = false, head, icons = true, class: cls = "" }: Props = $props();
  function run(a: AItem) { m.menu = false; a.act?.(); }
</script>

<button class="mscrim" aria-label={m.t("Закрыть меню", "Close menu")} onclick={() => (m.menu = false)}></button>
<div class="mn {cls}" class:bottom role="menu">
  {@render head?.()}
  {#if quick.length}
    <div class="q">
      {#each quick as a (a.icon)}<button class="ib" class:acc={a.on} role="menuitem" disabled={a.disabled} aria-label={a.label} title={a.label} onclick={() => run(a)}><Icon name={a.icon!} /></button>{/each}
    </div>
  {/if}
  <div class="l">
    {#each items as a, i (i)}
      {#if a.sep}<hr />
      {:else}
        <button class="mi" class:on={a.on} role={a.check ? "menuitemcheckbox" : "menuitem"} aria-checked={a.check ? !!a.on : undefined} disabled={a.disabled} onclick={() => run(a)}>
          {#if icons && a.icon}<span class="i"><Icon name={a.icon} /></span>{/if}
          <span class="t">{a.label}{#if a.sub}<small>{a.sub}</small>{/if}</span>
          {#if a.badge !== undefined}<em>{a.badge}</em>{/if}
          {#if a.check}<span class="chk"><Icon name="check" /></span>{/if}
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .mscrim { position: absolute; inset: 0; z-index: 64; border: 0; background: transparent; }
  .mn { position: absolute; right: 8px; top: calc(var(--sb) + 6px); z-index: 65; width: var(--mn-w, 268px); max-height: calc(100% - var(--sb) - var(--nb) - 20px); display: flex; flex-direction: column; overflow: hidden; border-radius: var(--mn-r, 18px); background: var(--a-menu, var(--a-pop)); color: var(--a-ink); box-shadow: 0 10px 40px -8px rgba(0, 0, 0, .45), 0 0 0 1px var(--a-line); transform-origin: 92% 0; animation: an-pop .16s ease-out; }
  .mn.bottom { top: auto; bottom: calc(var(--nb) + 8px); transform-origin: 92% 100%; }
  .q { flex: none; display: flex; justify-content: space-between; padding: 6px 8px; border-bottom: 1px solid var(--a-line); }
  .l { overflow: auto; padding: 6px 0; overscroll-behavior: contain; }
  hr { height: 1px; margin: 6px 0; border: 0; background: var(--a-line); }
  .mi { width: 100%; min-height: var(--mi-h, 46px); padding: 6px 16px; border: 0; background: transparent; display: flex; align-items: center; gap: 16px; text-align: left; font-size: 15.5px; }
  .mi:active { background: var(--a-hi); }
  @media (hover: hover) { .mi:not(:disabled):hover { background: var(--a-hi); } }
  .mi:disabled { opacity: .38; cursor: default; }
  .i { flex: none; width: 22px; font-size: 21px; display: grid; color: var(--a-mut); }
  .t { flex: 1; min-width: 0; display: grid; } .t small { color: var(--a-mut); font-size: 12.5px; }
  em { font: 600 12px/20px var(--a-font); min-width: 20px; padding: 0 6px; text-align: center; border-radius: 10px; background: var(--a-acc); color: var(--a-onacc); }
</style>
