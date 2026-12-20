<!-- Window caption buttons: Windows 11 glyphs or GNOME round buttons. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  let { gk, os = gk.brand.os }: { gk: Gk; os?: string } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
</script>

<div class="gk-wc" data-os={os}>
  <button onclick={() => gk.minimize()} aria-label={T("Свернуть", "Minimize")} title={T("Свернуть", "Minimize")}>
    <svg viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" stroke-width={os === "linux" ? 1.6 : 1} fill="none" /></svg>
  </button>
  <button onclick={() => gk.toggleMax()} aria-label={gk.isMax ? T("Восстановить", "Restore") : T("Развернуть", "Maximize")} title={gk.isMax ? T("Свернуть в окно", "Restore down") : T("Развернуть", "Maximize")}>
    {#if gk.isMax}
      <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width={os === "linux" ? 1.4 : 1}><path d="M2.5 2.5V1h6.5v6.5H7.5" /><rect x=".5" y="2.5" width="7" height="7" rx={os === "linux" ? 1 : 0.5} /></svg>
    {:else}
      <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width={os === "linux" ? 1.4 : 1}><rect x=".5" y=".5" width="9" height="9" rx={os === "linux" ? 1.5 : 1} /></svg>
    {/if}
  </button>
  <button class="x" onclick={() => gk.closeWindow()} aria-label={T("Закрыть", "Close")} title={T("Закрыть", "Close")}>
    <svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" stroke-width={os === "linux" ? 1.6 : 1} fill="none" /></svg>
  </button>
</div>
