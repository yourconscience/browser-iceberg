<!-- A site's icon at any size: the round-cornered tiles of favourites, rows and tab titles. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { siteOf } from "$sim/skins/ai/shared/AiFavicon.svelte";
  import { byId } from "$lib/catalog";
  let { url, size = 18, r = 0.24, round = false }: { url: string; size?: number; r?: number; round?: boolean } = $props();
  // Encyclopedia articles wear the mark of the browser they are about.
  const art = $derived(/^wiki\.ice\/([a-z0-9-]+)$/.exec(url)?.[1]);
  const b = $derived(art && art !== "tree" ? byId[art] : undefined);
  const s = $derived(siteOf(url === "newtab" || !url ? "" : url));
</script>

{#if b}
  <span class="f" style:width="{size}px" style:height="{size}px" style:border-radius={round ? "50%" : `${size * r}px`} style:background={b.mk[0]} style:color={b.mk[1]} style:font-size="{size * (b.mk[2].length > 2 ? 0.34 : 0.46)}px" aria-hidden="true">{b.mk[2]}</span>
{:else}
  <span class="f" style:width="{size}px" style:height="{size}px" style:border-radius={round ? "50%" : `${size * r}px`} style:background={s.bg} aria-hidden="true"><Icon name={url === "newtab" || !url ? "star" : s.ic} size="{Math.round(size * 0.58)}px" /></span>
{/if}

<style>
  .f { flex: none; display: inline-grid; place-items: center; color: #fff; font-weight: 750; letter-spacing: -.04em; line-height: 1; overflow: hidden; box-shadow: inset 0 0 0 .7px rgba(255, 255, 255, .2); }
</style>
