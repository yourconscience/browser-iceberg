<!-- Zen Glance: a link opened in a card over the page, to read, keep as a tab, or split. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import GkStatic from "./GkStatic.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, url = $bindable(), onopen, onsplit }: { gk: Gk; url: string | null; onopen: (u: string) => void; onsplit: (u: string) => void } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
</script>

{#if url}
  <div class="gl" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) url = null; }}>
    <div class="bt">
      <button onclick={() => (url = null)} title={T("Закрыть (Esc)", "Close (Esc)")} aria-label={T("Закрыть Glance", "Close Glance")}><GkIcon n="x" size="17px" /></button>
      <button onclick={() => { const u = url!; url = null; onopen(u); }} title={T("Открыть вкладкой", "Expand to a tab")} aria-label={T("Открыть вкладкой", "Expand to a tab")}><GkIcon n="arrows-out" size="17px" /></button>
      {#if !gk.compact}<button onclick={() => { const u = url!; url = null; onsplit(u); }} title={T("Открыть рядом", "Open in split view")} aria-label={T("Открыть рядом", "Open in split view")}><GkIcon n="split" size="17px" /></button>{/if}
    </div>
    <div class="cd" role="dialog" aria-label="Glance"><GkStatic {gk} {url} onnav={(u) => (url = u)} /></div>
  </div>
{/if}

<style>
  .gl { position: absolute; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 3% 4%; background: rgba(0, 0, 0, .34); border-radius: inherit; animation: f .15s; } @keyframes f { from { opacity: 0; } }
  .cd { flex: 0 1 1020px; min-width: 0; height: 100%; border-radius: 12px; overflow: hidden; box-shadow: 0 24px 70px rgba(0, 0, 0, .5); animation: g .22s cubic-bezier(.2, 1.2, .4, 1); } @keyframes g { from { transform: scale(.86); } }
  .bt { align-self: flex-start; display: grid; gap: 8px; } .bt button { width: 40px; height: 40px; border: 0; border-radius: 12px; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: 0 4px 14px rgba(0, 0, 0, .3); display: grid; place-items: center; } .bt button:hover { color: var(--f-accent); }
  :global(.gk.compact) .gl { flex-direction: column; padding: 10px; } :global(.gk.compact) .bt { display: flex; align-self: center; } :global(.gk.compact) .cd { flex: 1; width: 100%; }
  @media (prefers-reduced-motion: reduce) { .gl, .cd { animation: none; } }
</style>
