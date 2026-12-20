<!-- An address field: shows the page's address, edits it on focus and offers rows while typing. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import AiRows from "./AiRows.svelte";
  import type { Row } from "./base.svelte";

  interface Props {
    /** What the field shows when idle, and what it holds when editing starts. */
    shown: string;
    edit?: string;
    placeholder: string;
    label: string;
    rows: (q: string) => Row[];
    onsubmit: (text: string) => void;
    lead?: Snippet;
    trail?: Snippet;
    progress?: number | null;
    center?: boolean;
  }
  let { shown, edit, placeholder, label, rows, onsubmit, lead, trail, progress = null, center = false }: Props = $props();
  let input = $state<HTMLInputElement>();
  let text = $state("");
  let focused = $state(false), typed = $state(false), sel = $state(-1);
  const list = $derived(focused ? rows(typed ? text : "").slice(0, 9) : []);
  $effect(() => { const s = shown; if (!focused) text = s; });
  export function focus() { input?.focus(); }

  function run(r: Row) { input?.blur(); focused = false; typed = false; r.run(); }
  function submit(e: Event) {
    e.preventDefault();
    const r = sel >= 0 ? list[sel] : null;
    if (r) return run(r);
    const v = text.trim();
    input?.blur(); focused = false; typed = false;
    if (v) onsubmit(v);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" && list.length) { sel = (sel + 1) % list.length; e.preventDefault(); }
    else if (e.key === "ArrowUp" && list.length) { sel = (sel - 1 + list.length) % list.length; e.preventDefault(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); typed = false; input?.blur(); }
  }
</script>

<form class="aio" class:focused class:open={list.length > 0} class:center={center && !focused} onsubmit={submit} role="search">
  <div class="aio-f">
    {#if lead}{@render lead()}{/if}
    <input bind:this={input} bind:value={text} {placeholder} aria-label={label} spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go"
      onfocus={() => { focused = true; typed = false; sel = -1; text = edit ?? shown; requestAnimationFrame(() => input?.select()); }}
      onblur={() => { focused = false; }} oninput={() => { typed = true; sel = -1; }} {onkeydown} />
    {#if trail && !focused}{@render trail()}{/if}
    {#if progress != null}<i class="aio-p" style:width="{Math.round(progress * 100)}%"></i>{/if}
  </div>
  {#if list.length}<div class="aio-d"><AiRows rows={list} {sel} onrun={run} /></div>{/if}
</form>

<style>
  .aio { position: relative; flex: 1; min-width: 0; }
  .aio-f { position: relative; display: flex; align-items: center; gap: 2px; height: var(--om-h, 34px); padding: 0 5px; border-radius: var(--om-r, 10px); background: var(--om-bg, rgba(127, 127, 127, .12)); box-shadow: var(--om-sh, none); overflow: hidden; }
  .aio.focused .aio-f { background: var(--om-bg-f, var(--ai-pop, #fff)); box-shadow: var(--om-sh-f, 0 0 0 2px var(--ai-acc, #2563eb)); }
  input { flex: 1; min-width: 0; height: 100%; padding: 0 7px; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
  input::placeholder { color: var(--ai-muted, #777); opacity: 1; }
  .center input { text-align: center; }
  .aio-p { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--ai-acc, #2563eb); transition: width .2s; }
  .aio-d { position: absolute; z-index: 40; left: 0; right: 0; top: calc(100% + 6px); max-height: 60vh; overflow: auto; padding: 6px; border-radius: 14px; background: var(--ai-pop, #fff); color: var(--ai-ink, inherit); box-shadow: 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .1)), 0 18px 46px -14px rgba(0, 0, 0, .4); }
</style>
