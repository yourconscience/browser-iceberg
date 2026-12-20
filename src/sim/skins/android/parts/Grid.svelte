<!-- A menu as a sheet of round or square tiles, in pages of eight: Samsung, Edge, Yandex, Opera. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { AItem, Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; items: AItem[]; per?: number; cols?: number; head?: Snippet; foot?: Snippet; class?: string }
  let { m, items, per = 0, cols = 4, head, foot, class: cls = "" }: Props = $props();
  let pager = $state<HTMLDivElement>();
  let at = $state(0);
  const pages = $derived(per ? Array.from({ length: Math.ceil(items.length / per) }, (_, i) => items.slice(i * per, i * per + per)) : [items]);
  function run(a: AItem) { m.menu = false; a.act?.(); }
  function to(i: number) { pager?.scrollTo({ left: i * pager.clientWidth, behavior: "smooth" }); at = i; }
</script>

<button class="scrim" aria-label={m.t("Закрыть меню", "Close menu")} onclick={() => (m.menu = false)}></button>
<div class="sheet gm {cls}" role="menu">
  <span class="grab"></span>
  {@render head?.()}
  <div class="pgs" bind:this={pager} onscroll={() => pager && (at = Math.round(pager.scrollLeft / pager.clientWidth))}>
    {#each pages as pg, i (i)}
      <div class="pgx" style:--cols={cols}>
        {#each pg as a, j (j)}
          <button role="menuitem" class:on={a.on} disabled={a.disabled} onclick={() => run(a)}>
            <span class="i"><Icon name={a.icon!} />{#if a.badge !== undefined}<em>{a.badge}</em>{/if}</span><span class="t">{a.label}</span>
          </button>
        {/each}
      </div>
    {/each}
  </div>
  {#if pages.length > 1}<div class="dots">{#each pages as _, i (i)}<button class:on={i === at} aria-label={m.t(`Страница меню ${i + 1}`, `Menu page ${i + 1}`)} onclick={() => to(i)}><i></i></button>{/each}</div>{/if}
  {@render foot?.()}
</div>

<style>
  .pgs { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; min-height: 0; overflow-y: auto; }
  .pgx { flex: none; width: 100%; scroll-snap-align: start; display: grid; grid-template-columns: repeat(var(--cols), 1fr); align-content: start; gap: 4px 0; padding: 8px 10px 12px; }
  .pgx button { border: 0; background: transparent; min-height: 84px; padding: 6px 2px; display: flex; flex-direction: column; align-items: center; gap: 6px; border-radius: 16px; }
  .pgx button:active { background: var(--a-hi); }
  .pgx button:disabled { opacity: .34; cursor: default; }
  .i { position: relative; width: var(--gm-s, 48px); height: var(--gm-s, 48px); display: grid; place-items: center; border-radius: var(--gm-r, 50%); background: var(--gm-bg, var(--a-surf)); font-size: 23px; transition: background .15s; }
  .on .i { background: var(--a-acc); color: var(--a-onacc); }
  .t { font-size: 12px; line-height: 1.2; text-align: center; overflow-wrap: anywhere; }
  em { position: absolute; top: -3px; right: -4px; font: 700 10px/17px var(--a-font); min-width: 17px; padding: 0 4px; border-radius: 9px; background: var(--a-bd, #e5484d); color: #fff; }
  .dots { display: flex; justify-content: center; padding-bottom: 6px; }
  .dots button { border: 0; background: transparent; width: 24px; height: 28px; padding: 0; display: grid; place-items: center; }
  .dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--a-mut); opacity: .4; }
  .dots .on i { opacity: 1; background: var(--a-acc); }
</style>
