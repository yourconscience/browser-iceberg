<!-- A live miniature of a lane's current page, for activity cards, the Spaces Overview and the cockpit. -->
<script lang="ts">
  import Viewport from "$sim/Viewport.svelte";
  import type { Sim } from "$lib/sim.svelte";
  /** How much smaller than the page area the miniature is drawn. */
  let { sim, scale = 0.32 }: { sim: Sim; scale?: number } = $props();
</script>

<div class="lp" aria-hidden="true">
  <div class="lp-in" style:width="{100 / scale}%" style:height="{100 / scale}%" style:transform="scale({scale})"><Viewport {sim} ua="modern" /></div>
</div>

<style>
  .lp { position: relative; overflow: hidden; pointer-events: none; background: #fff; }
  .lp-in { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .lp-in :global(.vp) { overflow: hidden; }
</style>
