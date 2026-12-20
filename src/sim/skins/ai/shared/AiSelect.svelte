<!-- Text selected on the page: a small bar next to it that sends the words to the assistant. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  export interface SelAct { icon: string; label: string; act: (text: string) => void }
  let { box, acts }: { box: HTMLElement | undefined; acts: SelAct[] } = $props();
  let at = $state<{ x: number; y: number; text: string } | null>(null);
  function look() {
    const s = getSelection(), text = s?.toString().trim() ?? "";
    const pr = box?.querySelector(".vp .pr");
    if (!s || !s.rangeCount || text.length < 2 || text.length > 400 || !pr?.contains(s.anchorNode)) { at = null; return; }
    const r = s.getRangeAt(0).getBoundingClientRect(), o = box!.getBoundingClientRect();
    if (r.bottom < o.top || r.top > o.bottom) { at = null; return; }
    at = { x: Math.max(8, Math.min(r.left - o.left, o.width - 250)), y: r.top - o.top > 52 ? r.top - o.top - 46 : r.bottom - o.top + 8, text };
  }
  $effect(() => {
    const b = box;
    if (!b) return;
    const up = () => setTimeout(look, 10);
    const gone = () => { if (!getSelection()?.toString()) at = null; };
    const scroll = () => (at = null);
    b.addEventListener("pointerup", up); document.addEventListener("selectionchange", gone); b.addEventListener("scroll", scroll, true);
    return () => { b.removeEventListener("pointerup", up); document.removeEventListener("selectionchange", gone); b.removeEventListener("scroll", scroll, true); };
  });
</script>

{#if at}
  <div class="as" style:left="{at.x}px" style:top="{at.y}px" role="toolbar" aria-label="selection">
    {#each acts as a (a.label)}<button onpointerdown={(e) => e.preventDefault()} onclick={() => { const x = at!.text; at = null; getSelection()?.removeAllRanges(); a.act(x); }}><Icon name={a.icon} />{a.label}</button>{/each}
  </div>
{/if}

<style>
  .as { position: absolute; z-index: 41; display: flex; gap: 2px; padding: 4px; border-radius: 12px; background: var(--as-bg, var(--ai-pop, #fff)); color: var(--as-ink, var(--ai-ink, #111)); box-shadow: 0 0 0 1px var(--ai-line, rgba(0, 0, 0, .12)), 0 12px 30px -10px rgba(0, 0, 0, .45); animation: as-in .12s ease-out; white-space: nowrap; }
  @keyframes as-in { from { opacity: 0; transform: translateY(4px); } }
  button { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 9px; background: none; color: inherit; font: inherit; font-weight: 550; cursor: pointer; }
  button:hover { background: var(--ai-hov, rgba(127, 127, 127, .16)); }
  @media (pointer: coarse) { button { min-height: 40px; } }
</style>
