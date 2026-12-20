<!--
  A text console: the 80x25 character screen at the native 720x400 resolution. Green phosphor for
  the 1992 Line Mode Browser on a Unix terminal, VGA grey for Lynx and Links on a Linux console.
  Before the browser appears, the shell types the command that starts it. The skin draws its text
  with the font, colours and blinking cursor this desktop provides through CSS variables:
  --tm-font --tm-fs --tm-lh --tm-sx --tm-fg --tm-bg, and the global .tcur cursor class.
  On a phone the grid fills the screen at a readable size instead.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { b, compact, children }: Props = $props();

  const green = $derived(b.id === "linemode");
  const cmd = $derived(b.id === "linemode" ? "www" : b.id === "lynx" ? "lynx http://home.ice/" : "links home.ice");
  const ps1 = $derived(green ? "nxoc01% " : "penguin@floe:~$ ");

  // The shell types the command, then the browser takes the screen.
  // svelte-ignore state_referenced_locally
  let boot = $state(!prefs.reducedMotion);
  let typed = $state(0);
  $effect(() => {
    if (!boot) return;
    const total = cmd.length;
    let k = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const step = () => {
      k++;
      typed = k;
      if (k < total) timers.push(setTimeout(step, 34 + Math.random() * 46));
      else timers.push(setTimeout(() => (boot = false), 360));
    };
    timers.push(setTimeout(step, 300));
    return () => timers.forEach(clearTimeout);
  });
</script>

<div class="term" class:green class:vga={!green} class:compact class:still={prefs.reducedMotion}>
  <div class="glass">{@render children()}</div>
  {#if boot}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="boot" onclick={() => (boot = false)}>
      <div class="ln">{ps1}{cmd.slice(0, typed)}<span class="tcur"> </span></div>
    </div>
  {/if}
</div>

<style>
  @font-face { font-family: "PxPlus IBM VGA 8x16"; src: url(/fonts/ui/pxplus-ibm-vga-8x16.woff2) format("woff2"); font-display: block; }
  @font-face { font-family: "Glass TTY VT220"; src: url(/fonts/ui/glass-tty-vt220.woff2) format("woff2"); font-display: block; }

  .term {
    position: absolute; inset: 0; overflow: hidden;
    --tm-fs: 16px; --tm-lh: 16px; --tm-sx: 1.125;
    background: var(--tm-bg); color: var(--tm-fg);
  }
  .term.compact { --tm-sx: 1; }
  .vga { --tm-bg: #000; --tm-fg: #aaa; --tm-font: "PxPlus IBM VGA 8x16", "JetBrains Mono", ui-monospace, monospace; }
  .green {
    --tm-bg: #020c05; --tm-fg: #39ff6e;
    --tm-font: "Glass TTY VT220", "PxPlus IBM VGA 8x16", ui-monospace, monospace;
    text-shadow: 0 0 1px rgba(57, 255, 110, .9), 0 0 6px rgba(57, 255, 110, .45);
    background: radial-gradient(120% 120% at 50% 45%, #04180a, #020c05 60%, #010603);
  }
  /* the picture sits inside the tube with a black border, as on a real CRT */
  .glass { position: absolute; inset: 0; transform: scale(.955); }
  .compact .glass { transform: none; }
  .boot { position: absolute; inset: 0; z-index: 5; background: var(--tm-bg); padding: 9px 16px; cursor: default; }
  .compact .boot { padding: 8px 6px; }
  .green .boot { background: radial-gradient(120% 120% at 50% 45%, #04180a, #020c05 60%, #010603); }
  .boot .ln { font: var(--tm-fs) / var(--tm-lh) var(--tm-font); white-space: pre; transform: scaleX(var(--tm-sx)); transform-origin: 0 0; }

  /* the hardware cursor: a blinking underline on VGA, a block on the green terminal */
  .term :global(.tcur) { animation: tcur-u 1.06s steps(1) infinite; }
  .green :global(.tcur) { animation-name: tcur-b; }
  .still :global(.tcur) { animation: none; box-shadow: inset 0 -2px 0 currentColor; }
  .green.still :global(.tcur) { background: var(--tm-fg); color: var(--tm-bg); box-shadow: none; }
  @keyframes -global-tcur-u { 0% { box-shadow: inset 0 -2px 0 currentColor; } 50% { box-shadow: none; } }
  @keyframes -global-tcur-b { 0% { background: var(--tm-fg); color: var(--tm-bg); text-shadow: none; } 50% { background: transparent; color: inherit; } }
</style>
