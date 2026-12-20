<!-- Development placeholder for a skin that does not exist yet. The audit fails on it. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  let { sim, b }: { sim: Sim; b: Browser; compact?: boolean } = $props();
  let addr = $state("");
  $effect(() => { addr = sim.displayUrl(); });
</script>

<div class="fb" data-fallback-skin={b.sim.skin}>
  <form class="bar" onsubmit={(e) => { e.preventDefault(); sim.go(addr); }}>
    <button type="button" onclick={() => sim.back()} disabled={!sim.canBack}>←</button>
    <button type="button" onclick={() => sim.fwd()} disabled={!sim.canFwd}>→</button>
    <button type="button" onclick={() => sim.reload()}>⟳</button>
    <input bind:value={addr} aria-label="URL" />
    <span class="note">skin “{b.sim.skin}” missing</span>
  </form>
  <div class="page"><Viewport {sim} /></div>
  <Dialog {sim} />
</div>

<style>
  .fb { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; background: #eee; font: 13px system-ui, sans-serif; }
  .bar { display: flex; gap: 6px; padding: 6px; align-items: center; }
  .bar input { flex: 1; min-width: 0; padding: 4px 8px; }
  .note { color: #b00; white-space: nowrap; }
  .page { flex: 1; min-height: 0; }
</style>
