<!-- The address bar of the XUL years: site identity block, two-line "awesome bar" results, star, history arrow, Go. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isHttp, isWeb } from "../gecko.svelte";
  import { display } from "$lib/sim.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk, reload = false, search = true }: { gk: Gk; /** Reload sits inside the bar (Australis). */ reload?: boolean; /** There is a separate search box. */ search?: boolean } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let text = $state(""), focus = $state(false), typed = $state(false), list = $state(false), hi = $state(-1);
  let input = $state<HTMLInputElement>(), box = $state<HTMLDivElement>();
  const url = $derived(sim.url), web = $derived(isWeb(url));
  const own = $derived(["newtab", "about:home", "about:logopage", "about:blank", "about:privatebrowsing"].includes(url));
  const full = $derived(own ? "" : web ? (gk.pref("browser.urlbar.trimURLs") === false || isHttp(url) ? (isHttp(url) ? "http://" : "https://") : "") + display(url, true) : url);
  interface R { url: string; title: string; star: boolean; i?: number }
  const res = $derived.by((): R[] => {
    if (list) return [...sim.visits].reverse().slice(0, 10).map((v) => ({ url: v.url, title: v.title, star: sim.isBookmarked(v.url) }));
    if (!focus || !typed || !text.trim()) return [];
    return gk.suggest(text).filter((s) => s.kind === "tab" || s.kind === "bookmark" || s.kind === "history").map((s) => ({ url: s.url, title: s.title, star: s.kind === "bookmark", i: s.i }));
  });
  $effect(() => { res; hi = -1; });
  function shut() { focus = false; list = false; typed = false; input?.blur(); }
  function pick(r: R) { shut(); if (r.i !== undefined) sim.switchTab(r.i); else sim.go(r.url); }
  function go() { const r = res[hi]; if (r) { pick(r); return; } const t = text.trim(); shut(); if (t) { if (t === full) sim.reload(); else sim.go(t); } }
  function onfocus() { focus = true; typed = false; text = full; queueMicrotask(() => { if (focus) input?.select(); }); }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); go(); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && res.length) { e.preventDefault(); hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + res.length + (hi < 0 && e.key === "ArrowUp" ? 1 : 0)) % res.length; }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); }
  }
  // svelte-ignore state_referenced_locally
  let last = gk.urlFocus;
  $effect(() => { const n = gk.urlFocus; if (n === last) return; last = n; untrack(() => { if (gk.urlMode === "search" && search) return; gk.urlMode = null; input?.focus(); onfocus(); }); });
  $effect(() => { if (!list) return; const away = (e: PointerEvent) => { if (!box?.contains(e.target as Node)) list = false; }; document.addEventListener("pointerdown", away, true); return () => document.removeEventListener("pointerdown", away, true); });
</script>

<div class="cu" class:focus bind:this={box}>
  <button class="id" class:sec={web && !isHttp(url)} class:br={!web && !own} data-anchor="identity" onclick={() => gk.openPanel("identity")} title={T("Сведения о сайте", "Site identity")} aria-label={T("Сведения о сайте", "Site identity")}>{#if web}<GkFav {gk} {url} />{#if !isHttp(url)}<span>{hostOf(url)}</span>{/if}{:else if own}<GkIcon n="globe" />{:else}<span>{gk.brand.name}</span>{/if}</button>
  <input bind:this={input} value={focus ? text : full} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} placeholder={search ? T("Введите адрес", "Go to a Website") : T("Введите запрос или адрес", "Search or enter address")} oninput={(e) => { text = e.currentTarget.value; typed = true; list = false; }} {onfocus} onblur={() => { focus = false; }} {onkeydown} />
  {#if focus && typed}<button class="go" onpointerdown={(e) => e.preventDefault()} onclick={go} title={T("Перейти", "Go to the address")} aria-label={T("Перейти", "Go")}><GkIcon n="arrow-right" /></button>
  {:else}
    <button class="b" onclick={() => (list = !list)} title={T("Показать журнал", "Show history")} aria-label={T("Показать журнал", "Show history")}><GkIcon n="caret-down" size="11px" /></button>
    {#if web}<button class="b st" class:on={sim.isBookmarked()} data-anchor="star" onclick={() => { if (!sim.isBookmarked()) sim.toggleBookmark(); else gk.openPanel("bookmark", "star"); }} title={sim.isBookmarked() ? T("Изменить закладку", "Edit this bookmark") : T("Добавить в закладки", "Bookmark this page")} aria-label={T("Закладка", "Bookmark this page")}><svg viewBox="0 0 24 24" width="17" height="17"><path d="M12 2.6l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8z" /></svg></button>{/if}
    {#if reload}<button class="b rl" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} title={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><GkIcon n={sim.tab?.busy ? "x" : "arrow-clockwise"} size="15px" /></button>{/if}
  {/if}
  {#if res.length}
    <div class="dd" role="listbox" tabindex="-1" onpointerdown={(e) => e.preventDefault()}>
      {#each res as r, i (i)}<button class:hi={i === hi} role="option" aria-selected={i === hi} onpointerenter={() => (hi = i)} onclick={() => pick(r)}><GkFav {gk} url={r.url} /><span><b>{r.title}</b><small>{r.i !== undefined ? T("Перейти на вкладку", "Switch to tab") : display(r.url, true)}</small></span>{#if r.star}<svg viewBox="0 0 24 24" width="14" height="14" class="s"><path d="M12 2.6l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8z" /></svg>{/if}</button>{/each}
    </div>
  {:else if list}<div class="dd"><p>{T("Журнал пуст.", "No history yet.")}</p></div>{/if}
</div>

<style>
  .cu { position: relative; flex: 1 1 auto; min-width: 0; height: var(--cl-h, 28px); display: flex; align-items: stretch; background: #fff; color: #000; border: 1px solid var(--cl-line, #9bb0c9); border-radius: var(--cl-r, 3px); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .1); } .cu.focus { border-color: var(--f-accent); box-shadow: 0 0 0 1px var(--f-accent); }
  .id { flex: none; max-width: 40%; min-width: 28px; display: flex; align-items: center; gap: 6px; padding: 0 7px; border: 0; border-right: 1px solid #d6dfea; border-radius: 2px 0 0 2px; background: linear-gradient(#fdfdfd, #eef2f7); color: #333; overflow: hidden; white-space: nowrap; } .id.sec { background: linear-gradient(#eef6ff, #d3e6fb); color: #124a86; } .id.br { background: linear-gradient(#fff3e0, #ffe0b8); color: #8a4b00; } .id span { overflow: hidden; text-overflow: ellipsis; } .id:hover { filter: brightness(.97); }
  input { flex: 1; min-width: 0; border: 0; outline: 0; padding: 0 7px; background: transparent; font-size: 13px; user-select: text; -webkit-user-select: text; } .b, .go { flex: none; width: 25px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; color: #5a6b80; } .b:hover { background: #e6eef8; } .go { width: 30px; background: linear-gradient(#8fd06f, #4fa02c); color: #fff; border-radius: 0 2px 2px 0; }
  .st path { fill: #fff; stroke: #8497ad; stroke-width: 1.6; } .st.on path, .s path { fill: #ffcf3f; stroke: #c98a00; stroke-width: 1.4; } .rl { border-left: 1px solid #d6dfea; width: 28px; }
  .dd { position: absolute; left: -1px; right: -1px; top: calc(100% + 1px); z-index: 50; max-height: 420px; overflow: auto; background: #fff; border: 1px solid #8ea3bd; box-shadow: 0 6px 16px rgba(0, 0, 0, .25); } .dd button { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 40px; padding: 3px 9px; border: 0; border-bottom: 1px solid #eef2f7; background: #fff; color: #000; text-align: left; } .dd button > span { flex: 1; min-width: 0; display: grid; } .dd b { font-weight: 400; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dd small { color: #0a7a2f; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dd button.hi { background: #316ac5; color: #fff; } .dd .hi small { color: #cfe2ff; } .dd p { margin: 0; padding: 9px 12px; color: #555; } .s { flex: none; }
</style>
