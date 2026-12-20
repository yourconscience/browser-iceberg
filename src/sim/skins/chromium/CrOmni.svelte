<!--
  The omnibox: one field for addresses and searches, inline autocompletion from history, a
  dropdown of suggestions (search, bookmarks, history, internal pages), arrows and Enter.
  Unfocused it shows the host in full ink and the path dimmed, like Chrome.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Cr, Sugg } from "./kit.svelte";

  interface Props {
    cr: Cr;
    placeholder?: string;
    lead?: Snippet;
    tail?: Snippet;
    class?: string;
    /** Extra suggestions a browser adds in front (Helium's bangs, Cốc Cốc's tone marks). */
    extra?: (q: string) => Sugg[];
    /** Show the page title instead of the address while unfocused (Yandex's smart line). */
    titleMode?: boolean;
    /** Rewrite input before navigation; return true when handled. */
    rewrite?: (q: string) => boolean;
    onfocus?: () => void;
  }
  let { cr, placeholder, lead, tail, class: cls = "", extra, titleMode = false, rewrite, onfocus: onf }: Props = $props();
  const sim = $derived(cr.sim);

  let input: HTMLInputElement;
  let focused = $state(false);
  let typed = $state("");
  let sel = $state(-1);
  let dropped = $state(false);

  // svelte-ignore state_referenced_locally
  cr.focusOmni = () => { input?.focus(); input?.select(); };

  const addr = $derived(cr.addr());
  const list = $derived(dropped && typed ? [...(extra?.(typed) ?? []), ...cr.suggest(typed)].slice(0, 8) : []);
  const host = $derived(cr.page || !addr.includes("/") ? addr : addr.slice(0, addr.indexOf("/")));
  const path = $derived(addr.slice(host.length));

  $effect(() => { const a = addr; if (!focused && input) input.value = a; });

  function oninput(e: Event) {
    const ie = e as InputEvent;
    const v = input.value;
    typed = v;
    sel = -1;
    dropped = true;
    if (ie.inputType === "insertText" && input.selectionStart === v.length && v.length > 1) {
      const low = v.toLowerCase();
      const cand = [...sim.visits].reverse().map((x) => display(x.url, true)).concat(sim.bookmarks.map((b) => display(b.url, true)))
        .find((u) => u.toLowerCase().startsWith(low) && u.length > v.length);
      if (cand) {
        input.value = v + cand.slice(v.length);
        input.setSelectionRange(v.length, input.value.length);
      }
    }
  }
  function go(q: string) {
    dropped = false;
    sel = -1;
    input.blur();
    if (rewrite?.(q)) return;
    cr.navigate(q);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!list.length) return;
      e.preventDefault();
      const n = list.length;
      sel = e.key === "ArrowDown" ? (sel + 1 >= n ? -1 : sel + 1) : (sel - 1 < -1 ? n - 1 : sel - 1);
      input.value = sel >= 0 ? (list[sel].kind === "search" ? list[sel].text : list[sel].sub || list[sel].text) : typed;
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(sel >= 0 ? list[sel].go : input.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (dropped && list.length) { dropped = false; input.value = typed; }
      else { input.value = addr; input.blur(); }
    }
  }
  const icon = (k: Sugg["kind"]) => ({ search: "magnifying-glass", url: "globe", bookmark: "star", history: "clock-counter-clockwise", page: "gear-six", bang: "lightning", fix: "sparkle" })[k];
</script>

<div class="omni {cls}" class:focus={focused} class:open={list.length > 0 && focused} data-popkeep>
  {@render lead?.()}
  <div class="field">
    <input bind:this={input} spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" {placeholder}
      aria-label={cr.t("Адресная строка и строка поиска", "Address and search bar")} aria-expanded={list.length > 0} role="combobox" aria-controls="cr-omni-list"
      onfocus={() => { focused = true; typed = ""; input.select(); cr.close(); onf?.(); }}
      onblur={() => { focused = false; setTimeout(() => { dropped = false; }, 150); input.value = addr; }}
      {oninput} {onkeydown} />
    {#if !focused && addr}
      <div class="disp" aria-hidden="true">
        {#if titleMode && sim.page && !cr.page && sim.url !== "newtab"}
          <b>{host}</b><span class="ttl">{sim.tab?.title}</span>
        {:else}
          <b>{host}</b><span>{path}</span>
        {/if}
      </div>
    {/if}
  </div>
  {@render tail?.()}
  {#if list.length && focused}
    <div class="dd" id="cr-omni-list" role="listbox">
      {#each list as s, i (i)}
        <button class="row" class:on={sel === i} role="option" aria-selected={sel === i} onpointerdown={(e) => { e.preventDefault(); go(s.go); }}>
          <span class="ri" class:fav={s.kind === "bookmark" || s.kind === "history"}><Icon name={icon(s.kind)} size="16px" /></span>
          <span class="rt">{s.text}</span>
          {#if s.sub}<span class="rs">· {s.sub}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .omni { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; gap: 2px; height: var(--omni-h, 36px); padding: 0 6px 0 4px; border-radius: var(--omni-r, 18px);
    background: var(--cr-omni, #edf2fa); color: var(--cr-ink, #1f1f1f); font: var(--omni-font, 14px/1 var(--cr-font, system-ui)); }
  .omni:hover:not(.focus) { background: var(--cr-omni-hover, #e3e8ef); }
  .omni.focus { background: var(--cr-omni-focus, #fff); box-shadow: var(--omni-ring, 0 0 0 2px var(--cr-accent, #0b57d0)); }
  .omni.open { border-radius: var(--omni-r-open, 18px 18px 0 0); box-shadow: 0 1px 6px rgba(32, 33, 36, .28); z-index: 40; }
  .field { position: relative; flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; }
  input { width: 100%; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 0 6px; min-width: 0; }
  .omni:not(.focus) input { color: transparent; }
  input::placeholder { color: var(--cr-muted, #5e5e5e); }
  .disp { position: absolute; inset: 0 6px; display: flex; align-items: center; pointer-events: none; white-space: nowrap; overflow: hidden; }
  .disp b { font-weight: inherit; color: var(--cr-ink, #1f1f1f); }
  .disp span { color: var(--cr-muted, #5e5e5e); overflow: hidden; text-overflow: ellipsis; }
  .disp .ttl { margin-left: 10px; color: var(--cr-ink, #1f1f1f); opacity: .8; }
  .dd { position: absolute; left: 0; right: 0; top: 100%; padding: 4px 0 8px; background: var(--cr-omni-focus, #fff); border-radius: 0 0 var(--omni-r, 18px) var(--omni-r, 18px);
    box-shadow: 0 4px 6px rgba(32, 33, 36, .28); clip-path: inset(0 -10px -10px); z-index: 41; }
  .dd::before { content: ""; display: block; height: 1px; margin: 0 14px 4px; background: var(--cr-sep-soft, #e3e3e3); }
  .row { width: 100%; display: flex; align-items: center; gap: 12px; height: 38px; padding: 0 16px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .row:hover, .row.on { background: var(--cr-menu-hi, rgba(31, 31, 31, .07)); }
  .ri { width: 24px; height: 24px; display: grid; place-items: center; color: var(--cr-icon, #474747); flex: none; }
  .ri.fav { border-radius: 6px; background: var(--cr-hover, rgba(31, 31, 31, .06)); }
  .rt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; }
  .rs { color: var(--cr-muted, #5e5e5e); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1 1 0; min-width: 0; }
  @media (pointer: coarse) { .row { height: 46px; } }
</style>
