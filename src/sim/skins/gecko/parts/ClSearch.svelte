<!-- The separate search box with its engine menu. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { ENGINES } from "../classic";
  import GkIcon from "./GkIcon.svelte";
  let { gk, width = 210 }: { gk: Gk; width?: number } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  let q = $state(""), input = $state<HTMLInputElement>();
  const list = $derived(ENGINES(gk));
  const cur = $derived(list.find((e) => e.id === gk.x.engine) ?? list[0]);
  const go = () => { if (q.trim()) { cur.go(q.trim()); input?.blur(); } else input?.focus(); };
  function menu(e: MouseEvent) {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    gk.openMenu({ clientX: r.left, clientY: r.bottom + 2 }, [...list.map((x) => ({ label: x.name, checked: x.id === cur.id, act: () => { gk.setX("engine", x.id); input?.focus(); } })), { sep: true }, { label: T("Искать на этой странице", "Find in This Page"), disabled: !q.trim(), act: () => { gk.findOpen = true; gk.sim.findIn(q.trim()); } }, { label: T("Очистить поле", "Clear"), disabled: !q, act: () => (q = "") }]);
  }
  // svelte-ignore state_referenced_locally
  let last = gk.urlFocus;
  $effect(() => { const n = gk.urlFocus; if (n === last) return; last = n; untrack(() => { if (gk.urlMode !== "search") return; gk.urlMode = null; input?.focus(); input?.select(); }); });
</script>

<form class="cs" style:width="{width}px" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <button type="button" class="en" onclick={menu} title={T("Выбрать поисковую систему", "Choose search engine")} aria-label={T("Выбрать поисковую систему", "Choose search engine")}><i class={cur.id}>{cur.name.slice(0, 1)}</i><GkIcon n="caret-down" size="9px" /></button>
  <input bind:this={input} bind:value={q} placeholder={cur.name} aria-label={T("Поиск", "Search")} spellcheck="false" />
  <button class="go" title={T("Искать", "Search")} aria-label={T("Искать", "Search")}><GkIcon n="magnifying-glass" size="14px" /></button>
</form>

<style>
  .cs { flex: 0 1 auto; min-width: 120px; height: var(--cl-h, 28px); display: flex; background: #fff; color: #000; border: 1px solid var(--cl-line, #9bb0c9); border-radius: var(--cl-r, 3px); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .1); } .cs:focus-within { border-color: var(--f-accent); box-shadow: 0 0 0 1px var(--f-accent); }
  button { border: 0; background: transparent; padding: 0 5px; display: flex; align-items: center; gap: 3px; color: #5a6b80; } button:hover { background: #e6eef8; } i { width: 16px; height: 16px; border-radius: 3px; display: grid; place-items: center; background: #0f8a5f; color: #fff; font: 700 10px/1 sans-serif; } i.wiki { background: #54595d; } input { flex: 1; min-width: 0; border: 0; outline: 0; padding: 0 4px; background: transparent; font-size: 13px; user-select: text; -webkit-user-select: text; }
</style>
