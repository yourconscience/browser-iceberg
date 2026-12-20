<!--
  Tap and hold on a Pocket PC: a ring of dots grows around the stylus, then the pop-up menu opens.
  Wraps the page; `onhold` gets the element and the place in unscaled pixels of this box.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  interface Props { onhold: (target: Element, x: number, y: number) => void; children: Snippet }
  let { onhold, children }: Props = $props();
  let ring = $state<{ x: number; y: number } | null>(null);
  let wait: ReturnType<typeof setTimeout> | undefined, fire: ReturnType<typeof setTimeout> | undefined;
  let done = false;
  let from = { x: 0, y: 0 };
  let w = $state(1);
  function at(e: MouseEvent) {
    const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect(), k = r.width / (w || 1) || 1;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  function stop() { clearTimeout(wait); clearTimeout(fire); ring = null; }
  function down(e: PointerEvent) {
    stop();
    done = false;
    if (e.button === 2) return;
    const p = at(e), t = e.target as Element;
    from = { x: e.clientX, y: e.clientY };
    wait = setTimeout(() => { ring = p; fire = setTimeout(() => { ring = null; done = true; onhold(t, p.x, p.y); }, 620); }, 180);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="th" bind:clientWidth={w} onpointerdown={down} onpointerup={stop} onpointercancel={stop} onpointermove={(e) => { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 7) stop(); }}
  onclickcapture={(e) => { if (done) { done = false; e.preventDefault(); e.stopPropagation(); } }} oncontextmenu={(e) => { e.preventDefault(); stop(); const p = at(e); onhold(e.target as Element, p.x, p.y); }}>
  {@render children()}
  {#if ring}<div class="ring" style:left="{ring.x}px" style:top="{ring.y}px">{#each Array(8) as _, i (i)}<i style:--a="{i * 45}deg" style:--d="{i * 70}ms"></i>{/each}</div>{/if}
</div>

<style>
  .th { position: absolute; inset: 0; }
  .ring { position: absolute; z-index: 9; pointer-events: none; }
  .ring i { position: absolute; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #d4001a; transform: rotate(var(--a)) translateY(-17px); opacity: 0; animation: dot .01s linear var(--d) forwards; }
  @keyframes dot { to { opacity: 1; } }
</style>
