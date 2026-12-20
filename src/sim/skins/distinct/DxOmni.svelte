<!-- The address field with suggestions from history, bookmarks, the .ice pages and the browser's own pages. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { shownUrl, goTyped, suggest, type Sugg } from "./kit";

  interface Props {
    sim: Sim;
    scheme: string;
    internals: Record<string, [string, string]>;
    placeholder: string;
    class?: string;
    lead?: Snippet;
    trail?: Snippet;
    /** Called on each key typed (Opera GX typing sounds). */
    ontype?: () => void;
    /** Replace the shown address (Edge immersive reader shows read://...). */
    shown?: string | null;
  }
  let { sim, scheme, internals, placeholder, class: cls = "", lead, trail, ontype, shown = null }: Props = $props();

  let input: HTMLInputElement;
  let value = $state("");
  let focused = $state(false);
  let sel = $state(-1);
  let typed = $state(false);
  const known = $derived(Object.keys(internals));
  const url = $derived(shown ?? shownUrl(sim, scheme, known));
  $effect(() => { const u = url; if (!focused) value = u; });
  const list = $derived<Sugg[]>(focused && typed ? suggest(sim, value, scheme, internals) : []);
  const ICON: Record<Sugg["kind"], string> = { go: "globe", search: "magnifying-glass", history: "clock-counter-clockwise", bookmark: "star", page: "file-text", internal: "gear" };

  export function focus() { input?.focus(); input?.select(); }

  function submit(e?: Event) {
    e?.preventDefault();
    const s = sel >= 0 ? list[sel] : null;
    if (s) sim.go(s.url);
    else goTyped(sim, value, known);
    sel = -1; typed = false;
    input.blur();
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" && list.length) { sel = (sel + 1) % list.length; e.preventDefault(); }
    else if (e.key === "ArrowUp" && list.length) { sel = (sel - 1 + list.length) % list.length; e.preventDefault(); }
    else if (e.key === "Escape") { value = url; typed = false; sel = -1; input.blur(); e.preventDefault(); e.stopPropagation(); }
    else if (e.key.length === 1) ontype?.();
  }
</script>

<form class="om {cls}" class:focused class:open={list.length > 0} onsubmit={submit} role="search">
  {#if lead}{@render lead()}{/if}
  <input bind:this={input} bind:value spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" {placeholder}
    aria-label={sim.t("Адресная строка", "Address bar")} aria-autocomplete="list"
    onfocus={() => { focused = true; typed = false; sel = -1; requestAnimationFrame(() => input?.select()); }}
    onblur={() => setTimeout(() => { focused = false; typed = false; }, 120)}
    oninput={() => { typed = true; sel = -1; }} {onkeydown} />
  {#if trail}{@render trail()}{/if}
  {#if list.length}
    <ul class="om-dd" role="listbox">
      {#each list as s, i (s.kind + s.url)}
        <li role="option" aria-selected={i === sel}>
          <button type="button" class:hi={i === sel} onpointerdown={(e) => e.preventDefault()} onclick={() => { sel = i; submit(); }}>
            <Icon name={ICON[s.kind]} />
            <span class="om-t">{s.text}</span>
            {#if s.sub}<span class="om-s">{s.sub}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</form>

<style>
  .om { position: relative; display: flex; align-items: center; gap: 2px; min-width: 0; flex: 1; height: var(--om-h, 34px); padding: 0 4px 0 6px;
    background: var(--om-bg, var(--k-field, #f1f3f4)); color: var(--k-ink, #1b1b1b); border: 1px solid var(--om-line, transparent); border-radius: var(--om-r, 999px); transition: background .12s, box-shadow .12s; }
  .om:hover { background: var(--om-bg-hover, var(--om-bg, var(--k-field, #f1f3f4))); }
  .om.focused { background: var(--om-bg-focus, var(--k-pop, #fff)); box-shadow: var(--om-ring, 0 0 0 2px var(--k-acc, #0f6cbd)); }
  .om.open { border-radius: var(--om-r-open, 14px 14px 0 0); box-shadow: var(--om-open-shadow, 0 10px 30px -12px rgba(0, 0, 0, .35)); background: var(--k-pop, #fff); }
  input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: var(--om-fs, 14px); padding: 0 6px; }
  input::placeholder { color: var(--k-mut, #666); opacity: 1; }
  .om-dd { position: absolute; left: -1px; right: -1px; top: 100%; z-index: 80; margin: 0; padding: 4px 0 8px; list-style: none; background: var(--k-pop, #fff); color: var(--k-ink, #1b1b1b);
    border: 1px solid var(--om-line, transparent); border-top: 1px solid var(--k-line, rgba(0, 0, 0, .08)); border-radius: 0 0 14px 14px; box-shadow: 0 18px 36px -14px rgba(0, 0, 0, .4); }
  .om-dd button { width: 100%; display: grid; grid-template-columns: 20px auto 1fr; align-items: center; gap: 10px; padding: 7px 14px; border: 0; background: transparent; text-align: left; font-size: 14px; cursor: default; min-height: 36px; }
  .om-dd button:hover, .om-dd button.hi { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .om-dd :global(.ic) { color: var(--k-mut, #666); font-size: 16px; }
  .om-t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60%; }
  .om-s { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--om-sub, var(--k-acc, #0f6cbd)); font-size: 13px; }
</style>
