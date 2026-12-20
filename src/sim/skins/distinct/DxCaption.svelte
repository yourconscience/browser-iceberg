<!-- Windows 11 caption buttons: minimize, maximize/restore, close (red on hover). -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { WinState } from "./store.svelte";
  let { sim, win, onclose, class: cls = "" }: { sim: Sim; win: WinState; onclose?: () => void; class?: string } = $props();
</script>

<div class="cap {cls}" {@attach (el) => { win.el = el as HTMLElement; }}>
  <button class="cb" aria-label={sim.t("Свернуть", "Minimize")} title={sim.t("Свернуть", "Minimize")} onclick={() => win.minimize()}>
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M0 5.5h10" stroke="currentColor" fill="none" /></svg>
  </button>
  <button class="cb" aria-label={win.max ? sim.t("Свернуть в окно", "Restore down") : sim.t("Развернуть", "Maximize")} title={win.max ? sim.t("Свернуть в окно", "Restore down") : sim.t("Развернуть", "Maximize")} onclick={() => win.toggleMax()}>
    {#if win.max}
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2.5 2.5V1.2c0-.4.3-.7.7-.7h5.6c.4 0 .7.3.7.7v5.6c0 .4-.3.7-.7.7H7.5M1.2 2.5h5.6c.4 0 .7.3.7.7v5.6c0 .4-.3.7-.7.7H1.2a.7.7 0 0 1-.7-.7V3.2c0-.4.3-.7.7-.7Z" stroke="currentColor" fill="none" /></svg>
    {:else}
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect x=".5" y=".5" width="9" height="9" rx="1" stroke="currentColor" fill="none" /></svg>
    {/if}
  </button>
  <button class="cb cx" aria-label={sim.t("Закрыть", "Close")} title={sim.t("Закрыть", "Close")} onclick={() => (onclose ? onclose() : sim.exit())}>
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" fill="none" /></svg>
  </button>
</div>

<style>
  .cap { display: flex; align-self: stretch; flex: none; }
  .cb { width: 46px; min-height: 32px; height: 100%; display: grid; place-items: center; border: 0; background: transparent; color: inherit; cursor: default; padding: 0; }
  .cb:hover { background: var(--cap-hi, rgba(128, 128, 128, .18)); }
  .cb:active { background: var(--cap-act, rgba(128, 128, 128, .28)); }
  .cx:hover { background: #c42b1c; color: #fff; }
  .cx:active { background: #c84031; color: #fff; }
  svg { shape-rendering: geometricPrecision; }
</style>
