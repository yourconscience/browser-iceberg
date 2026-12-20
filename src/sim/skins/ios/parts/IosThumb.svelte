<!-- A tab's page in miniature, the width of its card: the same HTML laid out for the phone and scaled down. -->
<script lang="ts">
  import type { Sim, Tab } from "$lib/sim.svelte";
  import IosFav from "./IosFav.svelte";
  let { sim, tab, dark, accent = "var(--c-blue, #0088ff)" }: { sim: Sim; tab: Tab; dark?: boolean; accent?: string } = $props();
  let w = $state(0);
  const night = $derived(dark ?? sim.dark);
  const caps = $derived(sim.caps);
  const cls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && night ? "dk" : ""].join(" "));
  const url = $derived(tab.h[tab.i] ?? "");
  const favs = ["home.ice/", "wiki.ice/", "news.ice/", "penguin.ice/", "test.ice/", "w3.ice/", "wiki.ice/tree", "search.ice/"];
</script>

<div class="t" class:night bind:clientWidth={w} inert>
  {#if tab.page && tab.page.kind !== "newtab"}
    <div class="pg" style:transform="scale({w / 390})"><div class={cls}>{@html tab.page.html}</div></div>
  {:else if tab.page}
    <div class="nt" style:transform="scale({w / 390})"><i style:background={accent}></i><div>{#each favs as f (f)}<IosFav url={f} size={62} />{/each}</div><i class="b"></i><i class="b"></i></div>
  {:else}
    <div class="ld"><IosFav {url} size={34} /></div>
  {/if}
</div>

<style>
  .t { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; pointer-events: none; text-align: left; letter-spacing: normal; }
  .t.night { background: #111418; }
  .pg, .nt { position: absolute; top: 0; left: 0; width: 390px; transform-origin: 0 0; container-type: inline-size; }
  .pg :global(.pr) { min-height: 900px; padding: 14px 12px; overflow: hidden; }
  .pg :global(marquee) { display: block; }
  .nt { height: 900px; padding: 60px 24px; display: grid; align-content: start; gap: 34px; background: #f2f2f7; }
  .night .nt { background: #1c1c1e; }
  .nt > i { display: block; height: 20px; width: 130px; border-radius: 9px; opacity: .8; }
  .nt > i.b { width: 100%; height: 110px; border-radius: 26px; background: #fff; opacity: 1; }
  .night .nt > i.b { background: #2c2c2e; }
  .nt div { display: grid; grid-template-columns: repeat(4, 62px); justify-content: space-between; gap: 26px 0; }
  .ld { height: 100%; display: grid; place-items: center; }
</style>
