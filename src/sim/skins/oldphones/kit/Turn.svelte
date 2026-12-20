<!--
  Landscape mode of one application: the application turns its picture by 90 degrees and sends
  "simrotate"; on a wide screen the device itself is laid on its side so that the picture is upright.
  In a narrow window the visitor turns the phone.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  let { side = $bindable(false), children }: { side?: boolean; children: Snippet } = $props();
  let on = $state(false);
  let w = $state(0);
  let h = $state(0);
  $effect(() => { side = on && w > h * 1.15; });
  const listen = (el: HTMLElement) => {
    const f = (e: Event) => (on = (e as CustomEvent<boolean>).detail);
    el.addEventListener("simrotate", f);
    return () => el.removeEventListener("simrotate", f);
  };
</script>

<div class="area" bind:clientWidth={w} bind:clientHeight={h} {@attach listen}>
  <div class="turn" class:side style:width={side ? `${h}px` : "100%"} style:height={side ? `${w}px` : "100%"}>{@render children()}</div>
</div>

<style>
  .area { position: absolute; inset: 0; overflow: hidden; }
  .turn { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); }
  .turn.side { transform: translate(-50%, -50%) rotate(-90deg); }
</style>
