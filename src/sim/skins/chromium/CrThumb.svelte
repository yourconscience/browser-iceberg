<!-- A live thumbnail of a page of the .ice web, rendered small with this browser's own capabilities. -->
<script lang="ts">
  import { load } from "$lib/web/web.js";
  import { prefs } from "$lib/prefs.svelte";
  import type { Cr } from "./kit.svelte";
  let { cr, url, width = 1000 }: { cr: Cr; url: string; width?: number } = $props();
  const caps = $derived(cr.sim.caps);
  const html = $derived((load(url, { b: cr.sim.b, lang: prefs.lang, caps, sim: cr.sim.b.sim }) as { html: string }).html);
  const cls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k] && k !== "dark").map((k) => "f-" + k)].join(" "));
  let w = $state(0);
</script>

<div class="tn" bind:clientWidth={w} aria-hidden="true" inert><div style:width="{width}px" style:transform="scale({w / width})"><div class={cls}>{@html html}</div></div></div>

<style>
  .tn { position: absolute; inset: 0; overflow: hidden; background: #fff; pointer-events: none; text-align: left; contain: strict; } .tn > div { transform-origin: 0 0; } .tn :global(marquee) { display: none; }
</style>
