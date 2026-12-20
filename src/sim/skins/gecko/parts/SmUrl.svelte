<!-- SeaMonkey's location bar: site icon, the domain in black and the rest in grey, the bookmark pencil, history arrow. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isHttp, isWeb } from "../gecko.svelte";
  import { display } from "$lib/sim.svelte";
  import { SM } from "../sm-icons";
  import GkFav from "./GkFav.svelte";
  let { gk, text = $bindable("") }: { gk: Gk; text?: string } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let focus = $state(false), list = $state(false), hi = $state(-1), input = $state<HTMLInputElement>(), box = $state<HTMLDivElement>();
  const web = $derived(isWeb(sim.url)), proto = $derived(web ? (isHttp(sim.url) ? "http://" : "https://") : "");
  const full = $derived(sim.url === "about:blank" || sim.url === "newtab" ? "" : web ? proto + display(sim.url, true) : sim.url);
  const rest = $derived(web ? display(sim.url, true).slice(hostOf(sim.url).length) : "");
  const rows = $derived(list ? [...sim.visits].reverse().slice(0, 12).map((v) => ({ title: v.title, url: v.url })) : focus && text.trim() && text !== full ? gk.suggest(text).filter((s) => s.kind !== "search" && s.kind !== "visit").map((s) => ({ title: s.title, url: s.url })) : []);
  $effect(() => { rows; hi = -1; });
  $effect(() => { const f = full; if (!focus) untrack(() => (text = f)); });
  function shut() { focus = false; list = false; input?.blur(); }
  function go(u = rows[hi]?.url ?? text.trim()) { shut(); if (u && u !== full) sim.go(u); else if (u) sim.reload(); }
  function key(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); go(); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length) { e.preventDefault(); hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length; }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); text = full; shut(); }
  }
  // svelte-ignore state_referenced_locally
  let last = gk.urlFocus;
  $effect(() => { const n = gk.urlFocus; if (n === last) return; last = n; untrack(() => { gk.urlMode = null; input?.focus(); }); });
  $effect(() => { if (!list) return; const away = (e: PointerEvent) => { if (!box?.contains(e.target as Node)) list = false; }; document.addEventListener("pointerdown", away, true); return () => document.removeEventListener("pointerdown", away, true); });
</script>

<div class="ub" class:focus bind:this={box}>
  <span class="fv"><GkFav {gk} url={sim.url} busy={sim.tab?.busy} /></span>
  <div class="in"><input bind:this={input} bind:value={text} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} placeholder={T("Введите адрес или запрос", "Enter a location or search")} onfocus={() => { focus = true; list = false; queueMicrotask(() => input?.select()); }} onblur={() => setTimeout(() => (focus = false), 120)} onkeydown={key} />{#if !focus && web}<span class="sh" aria-hidden="true">{proto}<b>{hostOf(sim.url)}</b>{rest}</span>{/if}</div>
  {#if web}<button data-anchor="star" class:on={sim.isBookmarked()} title={sim.isBookmarked() ? T("Изменить закладку", "Edit this bookmark") : T("Добавить в закладки", "Bookmark this page")} aria-label={sim.isBookmarked() ? T("Изменить закладку", "Edit this bookmark") : T("Добавить в закладки", "Bookmark this page")} onclick={() => { if (!sim.isBookmarked()) sim.toggleBookmark(); else gk.openPanel("bookmark", "star"); }}>{@html SM.mark}</button>{/if}
  <button title={T("Показать журнал", "Show history")} aria-label={T("Показать журнал", "Show history")} aria-expanded={list} onclick={() => (list = !list)}><svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="#333" stroke-width="1.300" /></svg></button>
  {#if rows.length}<div class="lst dd" role="listbox" tabindex="-1" onpointerdown={(e) => e.preventDefault()}>{#each rows as r, i (i)}<button class="it" class:sel={i === hi} role="option" aria-selected={i === hi} onclick={() => go(r.url)}><GkFav {gk} url={r.url} /><span>{display(r.url, true)}</span><span class="t">{r.title}</span></button>{/each}</div>
  {:else if list}<div class="lst dd"><p>{T("Журнал пуст.", "No history yet.")}</p></div>{/if}
</div>

<style>
  .ub { position: relative; flex: 1; min-width: 60px; height: 25px; align-self: center; margin: 0 4px; display: flex; align-items: center; background: #fff; border: 1px solid #7a7a7a; color: #000; } .ub.focus { border-color: #0078d7; } .fv { flex: none; padding: 0 5px; display: grid; } .in { position: relative; flex: 1; min-width: 0; align-self: stretch; } input { width: 100%; height: 100%; padding: 0; border: 0; outline: 0; background: #fff; color: #000; font: 13px var(--gk-font); user-select: text; -webkit-user-select: text; } .sh { position: absolute; inset: 0; display: block; align-content: center; background: #fff; color: #808080; font-size: 13px; white-space: nowrap; overflow: hidden; pointer-events: none; } .sh b { font-weight: 400; color: #000; }
  .ub > button { flex: none; width: 24px; align-self: stretch; padding: 0; border: 0; background: transparent; display: grid; place-items: center; } .ub > button:hover { background: var(--sm-hi); } .ub > button :global(svg) { max-width: 16px; max-height: 16px; } .ub > button[data-anchor]:not(.on) :global(svg) { filter: grayscale(1); opacity: .5; }
  .dd { position: absolute; left: -1px; right: -1px; top: 100%; z-index: 60; max-height: 300px; box-shadow: 0 5px 12px rgba(0, 0, 0, .25); } .dd .t { text-align: right; color: #666; } .dd p { margin: 8px; }
  :global(.sm.compact) .ub { height: 40px; } :global(.sm.compact) input { font-size: 16px; } :global(.sm.compact) .ub > button { width: 40px; }
</style>
