<!--
  A phone or PDA around a simulated screen. `size` is the device screen in logical pixels, `pad` the
  body around it [top, right, bottom, left]; the whole device is scaled to fit the available area.
  The body (bezel, keys, keypad) is drawn by the `body` snippet at the same scale, so keys can be
  real buttons. With `bare` (modern phones on a real phone) there is no body: the screen is the phone.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  interface Props {
    size: [number, number];
    pad?: [number, number, number, number];
    /** Largest scale: 1 keeps modern phones life-size, retro devices may grow. */
    max?: number;
    bare?: boolean;
    radius?: number;
    children: Snippet;
    body?: Snippet;
  }
  let { size, pad = [0, 0, 0, 0], max = 1, bare = false, radius = 0, children, body }: Props = $props();
  let aw = $state(0);
  let ah = $state(0);
  const W = $derived(size[0] + pad[1] + pad[3]);
  const H = $derived(size[1] + pad[0] + pad[2]);
  const s = $derived(aw && ah ? Math.min(max, (aw - 8) / W, (ah - 8) / H) : 1);
</script>

<div class="dev-area" bind:clientWidth={aw} bind:clientHeight={ah}>
  {#if bare}
    <div class="dev-screen bare">{@render children()}</div>
  {:else if aw}
    <div class="dev" style:width="{W}px" style:height="{H}px" style:transform="scale({s})">
      {@render body?.()}
      <div class="dev-screen" style:left="{pad[3]}px" style:top="{pad[0]}px" style:width="{size[0]}px" style:height="{size[1]}px" style:border-radius="{radius}px">{@render children()}</div>
    </div>
  {/if}
</div>

<style>
  .dev-area { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; }
  .dev { position: relative; flex: none; transform-origin: center; }
  .dev-screen { position: absolute; overflow: hidden; contain: layout paint; }
  .dev-screen.bare { inset: 0; }
</style>
