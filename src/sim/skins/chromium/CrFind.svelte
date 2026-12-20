<!-- Chrome's find bar: drops from the toolbar, counts matches, steps through them. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";

  let { cr }: { cr: Cr } = $props();
  const sim = $derived(cr.sim);
  // svelte-ignore state_referenced_locally
  let q = $state(cr.sim.find?.q ?? getSelection()?.toString().trim().slice(0, 60) ?? "");
  let input: HTMLInputElement;
  $effect(() => { input.focus(); input.select(); if (q) sim.findIn(q); });
  function close() { cr.findOpen = false; sim.find = null; }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); sim.findStep(e.shiftKey ? -1 : 1); }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  }
  const f = $derived(sim.find);
</script>

<div class="find" role="search">
  <input bind:this={input} bind:value={q} oninput={() => sim.findIn(q)} {onkeydown} aria-label={cr.t("Найти на странице", "Find in page")} spellcheck="false" />
  <span class="n" class:none={!!q && f?.count === 0}>{f?.count ? `${f.index + 1}/${f.count}` : "0/0"}</span>
  <i></i>
  <button onclick={() => sim.findStep(-1)} disabled={!f?.count} aria-label={cr.t("Предыдущее совпадение", "Previous match")} title={cr.t("Предыдущее", "Previous")}><Icon name="caret-up" size="16px" /></button>
  <button onclick={() => sim.findStep(1)} disabled={!f?.count} aria-label={cr.t("Следующее совпадение", "Next match")} title={cr.t("Следующее", "Next")}><Icon name="caret-down" size="16px" /></button>
  <button onclick={close} aria-label={cr.t("Закрыть", "Close")} title={cr.t("Закрыть", "Close")}><Icon name="x" size="16px" /></button>
</div>

<style>
  .find { position: absolute; z-index: 45; top: 0; right: var(--find-right, 120px); display: flex; align-items: center; gap: 2px; width: min(380px, calc(100% - 16px)); height: 48px; padding: 0 8px 0 14px;
    background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); border-radius: 0 0 10px 10px; box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); font: 13px/1 var(--cr-font, system-ui); box-sizing: border-box; }
  input { flex: 1; min-width: 0; height: 32px; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 14px; }
  .n { color: var(--cr-muted, #5e5e5e); padding: 0 8px; font-variant-numeric: tabular-nums; }
  .n.none { color: #c5221f; }
  i { width: 1px; height: 24px; background: var(--cr-menu-sep, #e3e3e3); margin: 0 4px; }
  button { width: 32px; height: 32px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; }
  button:hover:not(:disabled) { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  button:disabled { opacity: .4; }
  @media (pointer: coarse) { button { width: 40px; height: 40px; } }
</style>
