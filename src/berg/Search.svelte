<!-- Find a browser by name, maker or engine: Enter shows it on the iceberg, Shift+Enter launches it. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { BROWSERS, browsersOf, engineById, field, nameOf, years, type Browser } from "$lib/catalog";
  import { prefs, tr } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";

  interface Props { onclose: () => void; onpick: (id: string) => void; onlaunch: (id: string) => void }
  let { onclose, onpick, onlaunch }: Props = $props();

  let q = $state("");
  let cur = $state(0);
  let input: HTMLInputElement;
  let list: HTMLUListElement;

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ё/g, "е");
  const index = BROWSERS.map((b) => ({
    b,
    names: [b.name, b.nameEn ?? "", b.id].map(norm),
    more: [field(b, "by", "ru"), field(b, "by", "en"), ...b.engines.flatMap((e) => [engineById[e.id].name, engineById[e.id].nameRu])].map(norm),
  }));

  const results = $derived.by(() => {
    const s = norm(q.trim());
    if (!s) return browsersOf(prefs.mode).sort((a, b) => b.bracket - a.bracket || (a.status === "alive" ? -1 : 1) || a.born - b.born).slice(0, 8);
    const scored: { b: Browser; sc: number }[] = [];
    for (const it of index) {
      let sc = 9;
      for (const n of it.names) {
        if (n.startsWith(s)) sc = Math.min(sc, 0);
        else if (n.split(/[\s()\-.]+/).some((w) => w.startsWith(s))) sc = Math.min(sc, 1);
        else if (n.includes(s)) sc = Math.min(sc, 2);
      }
      if (sc === 9 && it.more.some((m) => m.includes(s))) sc = 3;
      if (sc < 9) scored.push({ b: it.b, sc });
    }
    return scored.sort((a, b) => a.sc - b.sc || +(b.b.form === prefs.mode) - +(a.b.form === prefs.mode) || b.b.bracket - a.b.bracket || a.b.born - b.b.born).slice(0, 10).map((x) => x.b);
  });

  $effect(() => { q; cur = 0; });
  $effect(() => { list?.querySelector(`[data-i="${cur}"]`)?.scrollIntoView({ block: "nearest" }); });

  onMount(() => { input.focus(); });

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") { cur = Math.min(results.length - 1, cur + 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { cur = Math.max(0, cur - 1); e.preventDefault(); }
    else if (e.key === "Enter") {
      const b = results[cur];
      if (b) (e.shiftKey ? onlaunch : onpick)(b.id);
      e.preventDefault();
    } else if (e.key === "Escape") { onclose(); e.preventDefault(); }
    else return;
    e.stopPropagation();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="pal" role="dialog" aria-modal="true" aria-label={tr("Поиск браузера", "Find a browser")}>
    <div class="field">
      <Icon name="magnifying-glass" size="20px" />
      <input bind:this={input} bind:value={q} {onkeydown} type="search" autocomplete="off" spellcheck="false"
        placeholder={tr("Название, создатель или движок", "Name, maker or engine")}
        role="combobox" aria-expanded="true" aria-controls="berg-search-list" aria-activedescendant={results[cur] ? `ms-${results[cur].id}` : undefined} />
      <button class="esc" onclick={onclose} aria-label={tr("Закрыть", "Close")}><kbd>Esc</kbd></button>
    </div>
    {#if !q.trim()}<p class="hint">{tr("Самые популярные", "Most used")}</p>{/if}
    <ul id="berg-search-list" role="listbox" bind:this={list}>
      {#each results as b, i (b.id)}
        {@const e = engineById[b.engines[b.engines.length - 1].id]}
        <li role="option" id="ms-{b.id}" aria-selected={i === cur} data-i={i}>
          <button class:cur={i === cur} onclick={() => onpick(b.id)} onpointermove={() => (cur = i)}>
            {@html mark(b, "s-mk")}
            <span class="nm"><b>{nameOf(b, prefs.lang)}</b><small>{#if b.form !== prefs.mode}{b.form === "mobile" ? tr("телефоны", "phones") : tr("компьютеры", "computers")} · {/if}{years(b)}{b.status !== "alive" ? " · " + (b.status === "sunset" ? tr("закрывается", "shutting down") : tr("закрыт", "discontinued")) : ""}</small></span>
            <span class="eng"><i style:background={e.color}></i>{prefs.lang === "ru" ? e.nameRu : e.name}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if !results.length}<p class="none">{tr("Ничего не нашлось. Попробуйте другое название.", "Nothing found. Try another name.")}</p>{/if}
    <footer>
      <span><kbd>↑</kbd><kbd>↓</kbd> {tr("выбор", "choose")}</span>
      <span><kbd>Enter</kbd> {tr("на айсберге", "show on the iceberg")}</span>
      <span><kbd>Shift</kbd>+<kbd>Enter</kbd> {tr("запустить", "launch")}</span>
    </footer>
  </div>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: 60; background: var(--scrim); display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px; animation: fade .15s ease-out; }
  .pal { width: min(600px, 100%); max-height: min(560px, 76vh); display: flex; flex-direction: column; border-radius: 20px; background: var(--panel); color: var(--ink);
    border: 1px solid var(--line-soft); box-shadow: var(--shadow-l); overflow: hidden; animation: pop .18s cubic-bezier(.2, .9, .25, 1.1); }
  .field { display: flex; align-items: center; gap: 10px; padding: 0 12px 0 18px; border-bottom: 1px solid var(--line-soft); color: var(--muted); }
  input { flex: 1; min-width: 0; height: 58px; border: 0; outline: 0; background: transparent; color: var(--ink); font: 500 18px/1 var(--font-b); }
  input::-webkit-search-cancel-button { display: none; }
  input::placeholder { color: var(--muted); opacity: .8; }
  .esc { border: 0; background: none; padding: 4px; cursor: pointer; }
  kbd { font: 600 11px/1 var(--font-m); padding: 4px 6px; border-radius: 6px; background: var(--chip); color: var(--muted); border: 1px solid var(--line-soft); }
  .hint { margin: 12px 20px 2px; font: 600 11px/1 var(--font-m); text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }
  ul { list-style: none; margin: 0; padding: 6px; overflow: auto; }
  li button { width: 100%; display: grid; grid-template-columns: 36px 1fr auto; align-items: center; gap: 12px; padding: 8px 10px; border: 0; border-radius: 12px; background: transparent;
    color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 52px; }
  li button.cur { background: var(--hover); }
  .pal :global(.s-mk) { --s: 36px; border-radius: 10px; }
  .pal :global(.s-mk.mk-c) { border-radius: 50%; }
  .nm { display: grid; min-width: 0; }
  .nm b { font-weight: 650; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nm small { color: var(--muted); font: 500 12px/1.4 var(--font-m); }
  .eng { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; }
  .eng i { width: 14px; height: 5px; border-radius: 3px; }
  .none { margin: 18px 20px 22px; color: var(--muted); }
  footer { display: flex; gap: 18px; flex-wrap: wrap; padding: 10px 18px; border-top: 1px solid var(--line-soft); font-size: 12px; color: var(--muted); }
  footer kbd { margin: 0 2px; }
  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: translateY(-8px) scale(.98); } }
  @media (max-width: 560px) {
    .scrim { padding: 10px 8px; }
    .pal { max-height: 70vh; }
    .eng { display: none; }
    li button { grid-template-columns: 36px 1fr; }
    footer { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .scrim, .pal { animation: none; } }
</style>
