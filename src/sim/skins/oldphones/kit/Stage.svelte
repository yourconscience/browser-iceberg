<!--
  The quiet studio an old phone stands in: a lit backdrop, the shadow of the device, and on wide
  screens the list of computer keys that press the phone's keys.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Handset } from "./handset.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import "./old.css";
  interface Hint { k: string[]; what: string; press?: string[] }
  interface Props { hs: Handset; hints: Hint[]; tint?: string; quiet?: boolean; children: Snippet }
  let { hs, hints, tint = "#7d8da3", quiet = false, children }: Props = $props();
  let w = $state(0);
</script>

<div class="stage" class:dark={prefs.dark} style:--tint={tint} bind:clientWidth={w}>
  <div class="floor" aria-hidden="true"></div>
  {@render children()}
  {#if w >= 1000 && !quiet}
    <dl class="hints">
      {#each hints as h (h.what)}
        <div class:on={h.press?.some((x) => hs.down[x])}><dt>{#each h.k as k (k)}<kbd>{k}</kbd>{/each}</dt><dd>{h.what}</dd></div>
      {/each}
    </dl>
  {/if}
</div>

<style>
  .stage { position: absolute; inset: 0; overflow: hidden; color: #3b4048; background:
    radial-gradient(58% 62% at 50% 40%, #fff, rgba(255, 255, 255, 0) 70%),
    linear-gradient(180deg, color-mix(in srgb, var(--tint) 14%, #eceae6), color-mix(in srgb, var(--tint) 30%, #dcd9d3) 74%, color-mix(in srgb, var(--tint) 34%, #c9c5be)); }
  .stage.dark { color: #a9b0bb; background:
    radial-gradient(52% 58% at 50% 38%, color-mix(in srgb, var(--tint) 34%, #2b2f36), rgba(20, 22, 26, 0) 72%),
    linear-gradient(180deg, #17191d, #101114 72%, #0a0b0d); }
  .floor { position: absolute; left: 50%; bottom: -14%; width: min(860px, 120%); height: 34%; transform: translateX(-50%); background: radial-gradient(50% 50% at 50% 50%, rgba(0, 0, 0, .26), rgba(0, 0, 0, 0) 72%); filter: blur(8px); }
  .hints { position: absolute; left: clamp(24px, 4.5vw, 84px); bottom: 52px; margin: 0; display: grid; gap: 9px; font: 500 13px/1.25 var(--font-b, system-ui), sans-serif; pointer-events: none; }
  .hints div { display: flex; align-items: center; gap: 12px; opacity: .72; transition: opacity .15s; }
  .hints div.on { opacity: 1; }
  .hints dt { display: flex; gap: 4px; min-width: 112px; justify-content: flex-end; }
  .hints dd { margin: 0; }
  kbd { min-width: 24px; height: 24px; padding: 0 6px; display: inline-grid; place-items: center; border-radius: 6px; font: 600 12px/1 var(--font-b, system-ui), sans-serif; background: rgba(255, 255, 255, .75); color: #23262b; box-shadow: 0 1px 0 rgba(0, 0, 0, .28), 0 0 0 1px rgba(0, 0, 0, .1); }
  .dark kbd { background: #2a2e35; color: #e4e7ec; box-shadow: 0 1px 0 #000, 0 0 0 1px rgba(255, 255, 255, .1); }
  .on kbd { background: #ff7a45; color: #1d0b03; }
</style>
