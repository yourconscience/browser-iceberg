<!-- Find on page: a bar under the toolbar with a match counter, like every Chromium browser. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  let { sim, onclose, class: cls = "" }: { sim: Sim; onclose: () => void; class?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(sim.find?.q ?? "");
  let input: HTMLInputElement;
  $effect(() => { input?.focus(); input?.select(); });
  const f = $derived(sim.find);
</script>

<form class="fb {cls}" role="search" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
  <input bind:this={input} bind:value={q} oninput={() => sim.findIn(q)} placeholder={sim.t("Найти на странице", "Find on page")} aria-label={sim.t("Найти на странице", "Find on page")}
    onkeydown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sim.find = null; onclose(); } if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); sim.findStep(-1); } }} />
  <span class="fb-n" class:none={q && !f?.count}>{q ? `${f?.count ? f.index + 1 : 0}/${f?.count ?? 0}` : ""}</span>
  <span class="fb-sep"></span>
  <button type="button" aria-label={sim.t("Предыдущее", "Previous")} disabled={!f?.count} onclick={() => sim.findStep(-1)}><Icon name="caret-up" /></button>
  <button type="button" aria-label={sim.t("Следующее", "Next")} disabled={!f?.count} onclick={() => sim.findStep(1)}><Icon name="caret-down" /></button>
  <button type="button" aria-label={sim.t("Закрыть", "Close")} onclick={() => { sim.find = null; onclose(); }}><Icon name="x" /></button>
</form>

<style>
  .fb { position: absolute; right: 16px; top: 6px; z-index: 65; display: flex; align-items: center; gap: 2px; padding: 6px 6px 6px 12px; width: min(380px, calc(100% - 24px));
    background: var(--k-pop, #fff); color: var(--k-ink, #1b1b1b); border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1)); border-radius: var(--k-r-lg, 10px);
    box-shadow: var(--k-shadow, 0 12px 30px -12px rgba(0, 0, 0, .35)); animation: dx-pop .14s ease-out; }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 14px; height: 30px; }
  .fb-n { font-size: 12px; color: var(--k-mut, #666); min-width: 34px; text-align: right; font-variant-numeric: tabular-nums; }
  .fb-n.none { color: #c42b1c; }
  .fb-sep { width: 1px; height: 22px; background: var(--k-line, rgba(0, 0, 0, .12)); margin: 0 6px; }
  button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: var(--k-r, 6px); background: transparent; font-size: 16px; cursor: default; }
  button:hover:not(:disabled) { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  button:disabled { opacity: .35; }
</style>
