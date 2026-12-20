<!--
  A small bar over the text the reader has just selected on the page: Opera's AI prompts, Whale's quick
  search. `host` is the element that holds the page; children get the selected text.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  interface Props { children: Snippet<[string, () => void]>; on?: boolean; class?: string }
  let { children, on = true, class: cls = "" }: Props = $props();
  let at = $state<{ x: number; y: number; below: boolean; text: string } | null>(null);
  let el: HTMLDivElement;

  function read() {
    const s = getSelection();
    const text = s?.toString().trim() ?? "";
    const root = s?.anchorNode?.parentElement?.closest(".pr");
    const host = el?.parentElement;
    if (!on || !text || text.length < 2 || !s?.rangeCount || !root || !host?.contains(root)) return null;
    const r = s.getRangeAt(0).getBoundingClientRect(), h = host.getBoundingClientRect();
    if (!r.width) return null;
    const below = r.top - h.top < 70;
    return { x: Math.min(h.width - 170, Math.max(170, r.left + r.width / 2 - h.left)), y: Math.max(8, Math.min(h.height - 60, (below ? r.bottom + 10 : r.top - 10) - h.top)), below, text };
  }
  $effect(() => {
    const up = (e: Event) => { if (el?.contains(e.target as Node)) return; setTimeout(() => (at = read()), 10); };
    const down = (e: Event) => { if (at && !el?.contains(e.target as Node)) at = null; };
    document.addEventListener("pointerup", up);
    document.addEventListener("pointerdown", down);
    return () => { document.removeEventListener("pointerup", up); document.removeEventListener("pointerdown", down); };
  });
</script>

<div class="anchor" bind:this={el}>
  {#if at}
    <div class="sel {cls}" class:below={at.below} style:left="{at.x}px" style:top="{at.y}px" role="toolbar">{@render children(at.text, () => { at = null; getSelection()?.removeAllRanges(); })}</div>
  {/if}
</div>

<style>
  .anchor { display: contents; }
  .sel { position: absolute; z-index: 40; transform: translate(-50%, -100%); max-width: 340px; background: var(--k-pop, #fff); color: var(--k-ink, #111); border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1));
    border-radius: 12px; box-shadow: var(--k-shadow, 0 16px 40px -12px rgba(0, 0, 0, .35)); animation: dx-fade .12s; font-size: 13px; }
  .sel.below { transform: translate(-50%, 0); }
</style>
