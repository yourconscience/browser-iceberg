<!-- Find in page: count, previous, next. Styled by the skin through --ai-*. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { AiBase } from "./base.svelte";
  let { base }: { base: AiBase } = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let q = $state(sim.find?.q ?? "");
  let el = $state<HTMLInputElement>();
  $effect(() => { el?.focus(); });
</script>

<form class="af" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
  <input bind:this={el} bind:value={q} oninput={() => sim.findIn(q)} placeholder={t("Найти на странице", "Find on page")} aria-label={t("Найти на странице", "Find on page")} />
  <span>{sim.find?.q ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</span>
  <button type="button" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)} aria-label={t("Предыдущее", "Previous")}><Icon name="caret-up" /></button>
  <button type="button" disabled={!sim.find?.count} onclick={() => sim.findStep(1)} aria-label={t("Следующее", "Next")}><Icon name="caret-down" /></button>
  <button type="button" onclick={() => base.find(false)} aria-label={t("Закрыть поиск", "Close find")}><Icon name="x" /></button>
</form>

<style>
  .af { position: absolute; z-index: 42; right: 14px; top: 12px; display: flex; align-items: center; gap: 3px; height: 42px; padding: 0 6px 0 12px; border-radius: 12px; background: var(--ai-pop, #fff); color: var(--ai-ink, #111); box-shadow: 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .1)), 0 14px 34px -12px rgba(0, 0, 0, .4); max-width: calc(100% - 28px); }
  input { width: 190px; min-width: 0; flex: 1; border: 0; outline: 0; background: none; color: inherit; font: inherit; font-size: 14px; }
  span { min-width: 34px; text-align: right; color: var(--ai-muted, #777); font-size: 12px; font-variant-numeric: tabular-nums; }
  button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: none; color: inherit; cursor: pointer; }
  button:hover:not(:disabled) { background: var(--ai-hov, rgba(127, 127, 127, .15)); }
  button:disabled { opacity: .35; cursor: default; }
  @media (pointer: coarse) { button { width: 40px; height: 40px; } input { font-size: 16px; } }
</style>
