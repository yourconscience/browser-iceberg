<!-- A live miniature of a tab's page for tab overviews: the same HTML, scaled down and inert. -->
<script lang="ts">
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { mark } from "$lib/icons.js";
  let { sim, tab, scale = 0.28 }: { sim: Sim; tab: Tab; scale?: number } = $props();
  const caps = $derived(sim.caps);
  const cls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "));
</script>

<div class="th" inert>
  {#if tab.page && tab.page.kind !== "newtab"}
    <div class={cls} style:zoom={scale} style:min-height="{100 / scale}%">{@html tab.page.html}</div>
  {:else}
    <div class="th-start">{@html mark(sim.b, "th-mk")}<span>{tab.busy ? sim.t("Загрузка...", "Loading...") : tab.page ? tab.title : sim.t("Пустая вкладка", "Empty tab")}</span></div>
  {/if}
</div>

<style>
  .th { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; pointer-events: none; }
  .th :global(.pr) { overflow: hidden; }
  .th :global(marquee) { display: block; }
  .th-start { height: 100%; display: grid; place-content: center; justify-items: center; gap: 8px; background: linear-gradient(160deg, #f4f6fa, #e6eaf1); color: #556; font: 12px/1.2 system-ui, sans-serif; }
  .th-start :global(.th-mk) { --s: 34px; }
  :global([data-dark="true"]) .th-start { background: linear-gradient(160deg, #2a2c31, #1e2024); color: #aab; }
</style>
