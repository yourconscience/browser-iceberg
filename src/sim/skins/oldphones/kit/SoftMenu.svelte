<!--
  A popup menu or a full list driven by MenuCtl. Looks come from CSS variables set by the skin:
  --m-bg --m-ink --m-sel --m-sel-ink --m-line --m-border --m-font --m-row --m-dis
-->
<script lang="ts">
  import type { MenuCtl } from "./menu.svelte";
  import { reveal } from "./menu.svelte";
  import Icon from "$lib/Icon.svelte";
  interface Props { menu: MenuCtl; numbers?: boolean; cascade?: boolean; class?: string; title?: boolean }
  let { menu, numbers = false, cascade = false, class: cls = "", title = false }: Props = $props();
  const levels = $derived(cascade ? menu.stack : menu.stack.slice(-1));
</script>

{#each levels as l, li (l)}
  <div class="sm {cls}" data-scroll role="menu" aria-label={l.title || "menu"} style:--lv={li}>
    {#if title && l.title}<div class="sm-t">{l.title}</div>{/if}
    {#each l.items as it, i (i)}
      <button type="button" role="menuitem" class="sm-i" class:sel={i === l.sel} disabled={it.disabled} tabindex="-1" {@attach reveal(i === l.sel && l === menu.top)}
        onclick={() => { while (menu.top !== l) menu.back(); menu.pick(i); }}>
        {#if numbers}<span class="sm-n">{i + 1}</span>{/if}
        {#if it.icon}<span class="sm-ic"><Icon name={it.icon} size="1.15em" /></span>{/if}
        {#if it.checked !== undefined}<span class="sm-c" class:on={it.checked}></span>{/if}
        <span class="sm-l">{it.label}{#if it.sub}<small>{it.sub}</small>{/if}</span>
        {#if it.value}<span class="sm-v">{it.value}</span>{/if}
        {#if it.items}<span class="sm-a"></span>{/if}
      </button>
    {/each}
  </div>
{/each}

<style>
  .sm { position: absolute; z-index: 20; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; background: var(--m-bg, #fff); color: var(--m-ink, #000); border: var(--m-border, 1px solid #000); font: var(--m-font, inherit); }
  .sm::-webkit-scrollbar { display: none; }
  .sm-t { padding: 3px 6px; font-weight: 700; border-bottom: 1px solid var(--m-line, rgba(0, 0, 0, .2)); }
  .sm-i { display: flex; align-items: center; gap: 6px; width: 100%; min-height: var(--m-row, 20px); padding: var(--m-pad, 2px 6px); border: 0; border-bottom: 1px solid var(--m-line, transparent); background: transparent; text-align: left; white-space: nowrap; }
  .sm-i:last-child { border-bottom: 0; }
  .sm-i.sel { background: var(--m-sel, #06c); color: var(--m-sel-ink, #fff); text-shadow: none; }
  .sm-i:disabled { color: var(--m-dis, #999); }
  .sm-l { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .sm-l small { display: block; font-size: .88em; opacity: .75; overflow: hidden; text-overflow: ellipsis; }
  .sm-n { min-width: 1em; opacity: .7; }
  .sm-v { opacity: .8; max-width: 50%; overflow: hidden; text-overflow: ellipsis; }
  .sm-ic { flex: none; display: grid; place-items: center; width: 1.3em; color: var(--m-ic, currentColor); }
  .sel .sm-ic { color: inherit; }
  .sm-c { flex: none; width: 10px; height: 10px; border: 1px solid currentColor; position: relative; }
  .sm-c.on::after { content: ""; position: absolute; inset: 1.5px; background: currentColor; }
  .sm-a { flex: none; width: 0; height: 0; border: 4px solid transparent; border-left: 5px solid currentColor; border-right: 0; }
</style>
