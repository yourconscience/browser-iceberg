<!--
  The screen the simulation runs on. Retro eras get their real resolution (800x600 for Windows 95,
  1120x832 for a NeXT) scaled to fill the window; modern ones use the window itself. On a phone a
  retro screen would be too small to read, so it switches to compact mode: the logical screen
  becomes the phone's own size and skins lay themselves out for it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { prefs } from "$lib/prefs.svelte";

  interface Props {
    size: [number, number] | null;
    crt?: boolean;
    children: Snippet<[{ compact: boolean; w: number; h: number }]>;
  }
  let { size, crt = false, children }: Props = $props();

  let cw = $state(0);
  let ch = $state(0);

  const fit = $derived.by(() => {
    if (!cw || !ch) return null;
    if (!size) return { w: cw, h: ch, s: 1, compact: cw < 700 };
    const [w, h] = size;
    const s = Math.min(cw / w, ch / h);
    if (s < 0.62) return { w: cw, h: ch, s: 1, compact: true };
    return { w, h, s, compact: false };
  });
</script>

<div class="scr-wrap" class:retro={!!size && !fit?.compact} bind:clientWidth={cw} bind:clientHeight={ch}>
  {#if fit}
    <div class="scr" class:crt={crt && !fit.compact} style:width="{fit.w}px" style:height="{fit.h}px" style:transform={fit.s === 1 ? null : `scale(${fit.s})`}>
      {@render children({ compact: fit.compact, w: fit.w, h: fit.h })}
      {#if crt && !fit.compact}
        <div class="crt-fx" class:still={prefs.reducedMotion} aria-hidden="true"></div>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* The track is the window, not the screen: a screen larger than the window stays centred when scaled down. */
  .scr-wrap { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; overflow: hidden; background: #000; }
  .scr-wrap.retro { background: radial-gradient(120% 90% at 50% 40%, #1a1c20, #050506 70%); }
  .scr { position: relative; flex: none; overflow: hidden; transform-origin: center; contain: layout paint; }
  .retro .scr { box-shadow: 0 0 0 1px rgba(255, 255, 255, .04), 0 30px 90px -20px rgba(0, 0, 0, .9); }
  .scr.crt { border-radius: 18px; }
  .crt-fx { position: absolute; inset: 0; pointer-events: none; z-index: 1000; border-radius: inherit;
    background:
      repeating-linear-gradient(0deg, rgba(0, 0, 0, .1) 0 1px, transparent 1px 3px),
      radial-gradient(130% 110% at 50% 50%, transparent 62%, rgba(0, 0, 0, .42) 100%);
    box-shadow: inset 0 0 60px rgba(0, 0, 0, .55), inset 0 0 6px rgba(120, 200, 255, .15);
    mix-blend-mode: multiply; animation: crt-flicker 6s infinite steps(1); }
  .crt-fx.still { animation: none; }
  @keyframes crt-flicker { 0%, 100% { opacity: 1; } 41% { opacity: .93; } 42% { opacity: 1; } 77% { opacity: .96; } 78% { opacity: 1; } }
</style>
