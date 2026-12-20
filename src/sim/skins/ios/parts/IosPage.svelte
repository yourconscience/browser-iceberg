<!--
  The web page on an iPhone screen: runs under the status bar and the floating bars (the paddings
  keep its text clear of them), tells the skin when the finger scrolls down or up, and lays the page
  out 980 px wide for "Request Desktop Website".
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Viewport from "$sim/Viewport.svelte";
  interface Props { sim: Sim; top?: string; bottom?: string; desktop?: boolean; dark?: boolean; ondir?: (down: boolean, atTop: boolean) => void }
  let { sim, top = "0px", bottom = "90px", desktop = false, dark = false, ondir }: Props = $props();
  let w = $state(0), h = $state(0), last = 0;
  const k = $derived(desktop && w ? w / 980 : 1);
  function onscroll(e: Event) {
    const t = e.target as HTMLElement;
    if (!t.classList?.contains("vp")) return;
    const y = t.scrollTop, end = y + t.clientHeight >= t.scrollHeight - 4;
    if (y < 12) ondir?.(false, true);
    else if (y > last + 5 && !end) ondir?.(true, false);
    else if (y < last - 5 && !end) ondir?.(false, false);
    last = y;
  }
</script>

<div class="pgw" class:dark bind:clientWidth={w} bind:clientHeight={h} onscrollcapture={onscroll} style:--pt={k === 1 ? top : `calc((${top}) / ${k})`} style:--pb={k === 1 ? bottom : `calc((${bottom}) / ${k})`}>
  <div class="in" class:desktop style:width={k === 1 ? "100%" : "980px"} style:height={k === 1 ? "100%" : `${h / k}px`} style:transform={k === 1 ? null : `scale(${k})`}>
    <Viewport {sim} ua="modern" />
  </div>
  {#if top !== "0px"}<i class="edge" aria-hidden="true"></i>{/if}
</div>

<style>
  .pgw { position: absolute; inset: 0; overflow: hidden; background: #f3f7fa; }
  .pgw.dark { background: #111418; }
  /* iOS 26 scroll edge: the page melts away under the status bar */
  .edge { position: absolute; inset: 0 0 auto; height: calc(var(--ios-top, 0px) + 6px); pointer-events: none; backdrop-filter: blur(7px); -webkit-mask: linear-gradient(#000 45%, transparent); mask: linear-gradient(#000 45%, transparent); }
  .in { container-type: inline-size; transform-origin: 0 0; }
  .in :global(.vp) { scrollbar-width: none; background: inherit; }
  .in :global(.vp::-webkit-scrollbar) { display: none; }
  .in :global(.vp > .pr) { padding: calc(var(--pt) + 12px) 12px calc(var(--pb) + 16px); user-select: text; -webkit-user-select: text; }
  .in :global(.f-css3 .site:not(.gc) input[type="submit"]) { min-height: 42px; }
  .in :global(.floe-search), .in :global(.ip-form) { display: flex; gap: 8px; } .in :global(.floe-search input[name="q"]), .in :global(.ip-form input[name="q"]) { flex: 1; width: auto !important; }
  .in :global(.pr .gc) { margin: calc(-1 * var(--pt) - 12px) -12px calc(-1 * var(--pb) - 16px); padding: calc(var(--pt) + 12px) 14px calc(var(--pb) + 16px); }
</style>
