<!-- Firefox's find bar at the bottom of the page: matches counted by the viewport. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, classic = false }: { gk: Gk; classic?: boolean } = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);
  let q = $state(sim.find?.q ?? "");
  let input = $state<HTMLInputElement>();
  $effect(() => { gk.findFocus; queueMicrotask(() => { input?.focus(); input?.select(); }); });
  const f = $derived(sim.find);
  function close() { gk.findOpen = false; sim.find = null; }
</script>

<div class="gk-find" class:classic role="search">
  {#if classic}<button class="gk-tb" onclick={close} aria-label={T("Закрыть панель поиска", "Close find bar")}><GkIcon n="x" /></button>{/if}
  <input bind:this={input} bind:value={q} class:nf={!!q && f?.count === 0} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти на странице", "Find in page")}
    oninput={() => sim.findIn(q)} onkeydown={(e) => { if (e.key === "Enter") { sim.findStep(e.shiftKey ? -1 : 1); e.preventDefault(); } if (e.key === "Escape") { close(); e.stopPropagation(); } }} />
  <button class="gk-tb" disabled={!f?.count} onclick={() => sim.findStep(-1)} aria-label={T("Предыдущее совпадение", "Previous match")}><GkIcon n="caret-up" /></button>
  <button class="gk-tb" disabled={!f?.count} onclick={() => sim.findStep(1)} aria-label={T("Следующее совпадение", "Next match")}><GkIcon n="caret-down" /></button>
  <span class="res">{#if q && f}{f.count ? T(`${f.index + 1} из ${f.count} совпадений`, `${f.index + 1} of ${f.count} matches`) : T("Фраза не найдена", "Phrase not found")}{/if}</span>
  <span class="sp"></span>
  {#if !classic}<button class="gk-tb" onclick={close} aria-label={T("Закрыть панель поиска", "Close find bar")}><GkIcon n="x" /></button>{/if}
</div>
