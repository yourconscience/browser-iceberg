<!-- A right-click menu at the pointer, kept inside the window. Set `at` to null to close it. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import DxMenu from "./DxMenu.svelte";
  import type { Ctx } from "./kit";
  let { sim, at = $bindable(null) }: { sim: Sim; at: Ctx | null } = $props();

  function place(el: HTMLElement) {
    const host = (el.offsetParent as HTMLElement).getBoundingClientRect();
    const x = Math.min(at!.x - host.left, host.width - el.offsetWidth - 8), y = Math.min(at!.y - host.top, host.height - el.offsetHeight - 8);
    el.style.left = Math.max(8, x) + "px";
    el.style.top = Math.max(8, y) + "px";
    const away = (e: PointerEvent) => { if (!el.contains(e.target as Node)) at = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }
</script>

{#if at}
  {#key at}
    <div class="ctx" {@attach (el) => place(el as HTMLElement)}><DxMenu items={at.items} {sim} side="right" onclose={() => (at = null)} /></div>
  {/key}
{/if}

<style>
  .ctx { position: absolute; z-index: 95; background: var(--k-pop, #fff); color: var(--k-ink, #1b1b1b); border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1)); border-radius: var(--k-r-lg, 10px);
    box-shadow: var(--k-shadow, 0 16px 40px -12px rgba(0, 0, 0, .35)); animation: dx-fade .1s; }
</style>
