<!--
  macOS window controls: close leaves the simulation, minimize sends the window to the Dock
  (a restore tile appears), zoom toggles full screen. Symbols show on hover like the real ones.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { MacWin } from "./wk.svelte";
  let { sim, win, size = 14 }: { sim: Sim; win: MacWin; size?: number } = $props();
</script>

<div class="lights" style:--l="{size}px">
  <button class="l l-x" onclick={() => sim.exit()} aria-label={sim.t("Закрыть", "Close")} title={sim.t("Закрыть", "Close")}>
    <svg viewBox="0 0 10 10"><path d="M3 3l4 4M7 3l-4 4" /></svg>
  </button>
  <button class="l l-min" onclick={() => (win.min = true)} aria-label={sim.t("Свернуть", "Minimize")} title={sim.t("Свернуть", "Minimize")}>
    <svg viewBox="0 0 10 10"><path d="M2.5 5h5" /></svg>
  </button>
  <button class="l l-max" onclick={() => (win.full = !win.full)} aria-label={win.full ? sim.t("Выйти из полноэкранного режима", "Exit Full Screen") : sim.t("Во весь экран", "Enter Full Screen")} title={sim.t("Во весь экран", "Full Screen")}>
    <svg viewBox="0 0 10 10"><path d={win.full ? "M5.6 2.2v2.2h2.2zM4.4 7.8V5.6H2.2z" : "M3 2.6h4.4V7zM7 7.4H2.6V3z"} class="fill" /></svg>
  </button>
</div>

<style>
  .lights { display: flex; gap: calc(var(--l) * .6); align-items: center; padding: 0 4px; flex: none; }
  .l { width: var(--l); height: var(--l); border-radius: 50%; border: 0; padding: 0; display: grid; place-items: center; cursor: default; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .18); }
  .l svg { width: 70%; height: 70%; opacity: 0; stroke: rgba(0, 0, 0, .6); stroke-width: 1.3; stroke-linecap: round; fill: none; }
  .l svg .fill { fill: rgba(0, 0, 0, .55); stroke: none; }
  .lights:hover .l svg { opacity: 1; }
  .l-x { background: #ff5f57; }
  .l-min { background: #febc2e; }
  .l-max { background: #28c840; }
  .l:active { filter: brightness(.82); }
</style>
