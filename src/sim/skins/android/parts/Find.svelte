<!-- Find in page: the bar that replaces the address bar on phones. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "./mob.svelte";
  let { m, bottom = false }: { m: Mob<any>; bottom?: boolean } = $props();
  const sim = $derived(m.sim);
  let q = $state("");
  let input: HTMLInputElement;
  $effect(() => { input?.focus(); });
  function shut() { m.findOpen = false; sim.find = null; }
</script>

<form class="fb" class:bottom onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
  <button type="button" class="ib" onclick={shut} aria-label={m.t("Закрыть поиск", "Close find")}><Icon name="arrow-left" /></button>
  <input bind:this={input} bind:value={q} oninput={() => sim.findIn(q.trim())} placeholder={m.t("Найти на странице", "Find in page")} aria-label={m.t("Найти на странице", "Find in page")} autocomplete="off" />
  <span class="n" class:no={!!q && !sim.find?.count}>{q ? (sim.find?.count ? `${sim.find.index + 1}/${sim.find.count}` : "0/0") : ""}</span>
  <button type="button" class="ib" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)} aria-label={m.t("Предыдущее", "Previous")}><Icon name="caret-up" /></button>
  <button type="button" class="ib" disabled={!sim.find?.count} onclick={() => sim.findStep(1)} aria-label={m.t("Следующее", "Next")}><Icon name="caret-down" /></button>
</form>

<style>
  .fb { flex: none; display: flex; align-items: center; height: 56px; padding: 0 4px; background: var(--a-bar, var(--a-bg)); animation: an-fade .15s; }
  .fb.bottom { padding-bottom: 0; }
  input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; background: transparent; font-size: 16px; }
  input::placeholder { color: var(--a-mut); }
  .n { color: var(--a-mut); font-size: 14px; font-variant-numeric: tabular-nums; }
  .n.no { color: #d93025; }
</style>
