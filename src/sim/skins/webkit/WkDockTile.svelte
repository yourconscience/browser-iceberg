<!-- A minimized macOS window waiting in the Dock: click to bring it back. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import type { MacWin } from "./wk.svelte";
  import { mark } from "$lib/icons.js";
  let { sim, b, win }: { sim: Sim; b: Browser; win: MacWin } = $props();
</script>

{#if win.min}
  <button class="dock-tile" onclick={() => (win.min = false)} aria-label={sim.t("Развернуть окно", "Restore window")}>
    <span class="thumb"><span class="bar"></span><span class="pg"></span></span>
    <span class="cap">{@html mark(b, "dt-mk")}<span>{sim.tab?.title || b.sim.ver}</span></span>
  </button>
{/if}

<style>
  .dock-tile { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 80; display: grid; justify-items: center; gap: 6px; border: 0; background: transparent; cursor: pointer; animation: rise .35s cubic-bezier(.2, .9, .25, 1); }
  .thumb { width: 120px; height: 78px; border-radius: 9px; overflow: hidden; background: #f3f5f8; box-shadow: 0 10px 28px -8px rgba(0, 0, 0, .55), 0 0 0 .5px rgba(0, 0, 0, .25); display: grid; grid-template-rows: 14px 1fr; }
  .bar { background: linear-gradient(#ececec, #dcdcdc); }
  .pg { background: repeating-linear-gradient(#fff 0 8px, #e9edf2 8px 10px); }
  .cap { display: flex; align-items: center; gap: 6px; max-width: 220px; padding: 4px 10px; border-radius: 999px; background: rgba(20, 20, 24, .72); color: #fff; font: 12px/1.2 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; backdrop-filter: blur(12px); }
  .cap span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cap :global(.dt-mk) { --s: 16px; }
  .dock-tile:hover .thumb { transform: translateY(-3px); }
  .thumb { transition: transform .15s; }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, 30px) scale(.6); } }
</style>
