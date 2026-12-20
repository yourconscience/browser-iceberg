<!--
  Swiping between tabs: the current page follows the finger and its neighbours slide in from the
  sides. The skin calls move/end from its address bar's drag; past the last tab a new one opens.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import IosThumb from "./IosThumb.svelte";
  interface Props { sim: Sim; dark?: boolean; children: Snippet; onnew?: () => void }
  let { sim, dark, children, onnew }: Props = $props();
  let w = $state(0);
  let dx = $state(0);
  let anim = $state(false);
  const GAP = 16;
  const prev = $derived(sim.tabs[sim.ti - 1]);
  const next = $derived(sim.tabs[sim.ti + 1]);
  export function move(d: number) { anim = false; dx = (d > 0 && !prev) || (d < 0 && !next && !onnew) ? d / 4 : d; }
  export function end(d: number, v = 0) {
    const go = Math.abs(d) > w * 0.28 || Math.abs(v) > 0.5;
    if (go && d > 0 && prev) return slide(1);
    if (go && d < 0 && next) return slide(-1);
    if (go && d < 0 && onnew) { dx = 0; onnew(); return; }
    anim = true; dx = 0;
  }
  /** Button alternatives call this directly. */
  export function slide(dir: 1 | -1) {
    const to = sim.ti - dir;
    if (!sim.tabs[to]) return;
    const done = () => { anim = false; dx = 0; sim.switchTab(to); };
    if (prefs.reducedMotion) return done();
    anim = true;
    if (!dx) dx = dir; // mount the neighbour first
    requestAnimationFrame(() => requestAnimationFrame(() => (dx = dir * (w + GAP))));
    setTimeout(done, 300);
  }
</script>

<div class="dk" bind:clientWidth={w}>
  <div class="c" class:anim style:transform={dx ? `translateX(${dx}px)` : null}>{@render children()}</div>
  {#if dx > 0 && prev}<div class="c n" class:anim style:transform="translateX({dx - w - GAP}px)"><IosThumb {sim} tab={prev} {dark} /></div>{/if}
  {#if dx < 0 && next}<div class="c n" class:anim style:transform="translateX({dx + w + GAP}px)"><IosThumb {sim} tab={next} {dark} /></div>{/if}
</div>

<style>
  .dk { position: absolute; inset: 0; overflow: hidden; background: #000; }
  .c { position: absolute; inset: 0; overflow: hidden; }
  .c.anim { transition: transform .28s cubic-bezier(.25, .8, .3, 1); }
</style>
