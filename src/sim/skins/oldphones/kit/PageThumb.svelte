<!-- A small live picture of a page for window lists, visual history and bookmarks. -->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { pageClass, peek } from "./pages";
  interface Props { sim: Sim; page?: Page | null; url?: string; ua?: string; w?: number; scale?: number; y?: number }
  let { sim, page, url, ua = "modern", w = 480, scale = 0.25, y = 0 }: Props = $props();
  const p = $derived(page ?? (url ? peek(sim, url) : null));
</script>

<div class="pt" inert>
  {#if p}<div class={pageClass(sim, ua)} style:width="{w}px" style:zoom={scale} style:margin-top="{-y}px">{@html p.html}</div>{/if}
</div>

<style>
  .pt { width: 100%; height: 100%; overflow: hidden; background: #fff; pointer-events: none; container-type: normal; }
  .pt :global(.pr) { overflow: hidden; }
</style>
