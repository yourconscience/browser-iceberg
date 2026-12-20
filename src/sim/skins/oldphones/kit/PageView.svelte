<!--
  The page of a phone browser in three layouts:
    fit   one column as wide as the screen (small-screen rendering),
    wide  the desktop layout at full size, scrolled in both directions,
    over  the whole page shrunk to the screen with a zoom lens that the pad moves.
  OK or a tap in "over" zooms in where the lens is; the skin calls zoomOut() to go back.
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Viewport from "../../../Viewport.svelte";
  import type { LinkNav } from "./nav.svelte";

  interface Props {
    sim: Sim; nav: LinkNav; ua?: string; mode?: "fit" | "wide" | "over"; wide?: number; class?: string; vp?: string;
    /** Layout to land in when the lens zooms in. */
    into?: "fit" | "wide";
    /** Zoom factor of the wide layout. */
    scale?: number;
    pointer?: boolean;
    /** Show the period scroll bars (the skin styles them through the vp class). */
    bars?: boolean;
    onscroll?: (top: number) => void;
  }
  let { sim, nav, ua = "mini", mode = $bindable("fit"), wide = 640, class: cls = "", vp = "", into = "fit", scale = 1, pointer = true, bars = false, onscroll }: Props = $props();
  let W = $state(0);
  let H = $state(0);
  let lens = $state({ x: 0, y: 0 });
  let box: HTMLDivElement;
  let zooming = $state(false);

  const s = $derived(mode === "over" ? W / wide : mode === "wide" ? scale : 1);
  const lw = $derived(Math.min(W, Math.max(36, (W * W) / wide)));
  const lh = $derived(Math.min(H, Math.max(30, (H * W) / wide)));

  const BLOCKS = "h1, h2, h3, p, li, dt, dd, tr, form, img, hr";
  const blocks = () => [...(nav.vp?.querySelectorAll<HTMLElement>(BLOCKS) ?? [])].filter((e) => e.getClientRects().length);
  /** The text block nearest to a point given as fractions of the view. */
  function nearest(fx: number, fy: number): HTMLElement | null {
    const r = box.getBoundingClientRect();
    const x = nav.rot ? r.right - fy * r.width : r.left + fx * r.width, y = nav.rot ? r.top + fx * r.height : r.top + fy * r.height;
    let best: HTMLElement | null = null, d = Infinity;
    for (const e of blocks()) {
      const q = e.getBoundingClientRect();
      const dx = Math.max(q.left - x, 0, x - q.right), dy = Math.max(q.top - y, 0, y - q.bottom);
      const v = dx * dx + dy * dy + q.width * q.height * 1e-5;
      if (v < d) { d = v; best = e; }
    }
    return best;
  }

  export async function zoomIn(x = lens.x + lw / 2, y = lens.y + lh / 2) {
    if (mode !== "over") return;
    const e = nearest(x / W, y / H);
    mode = into;
    zooming = true;
    setTimeout(() => (zooming = false), 220);
    await tick();
    if (!e || !nav.vp) return;
    const b = nav.box(e);
    nav.vp.scrollTop = Math.max(0, b.top - H * 0.18);
    nav.vp.scrollLeft = b.left < 64 ? 0 : b.left - 16;
    const a = e.matches("a[href]") ? e : e.querySelector<HTMLElement>("a[href], input:not([type=hidden])");
    nav.set(a, false);
  }
  export async function zoomOut() {
    if (mode === "over") return;
    const e = nearest(0.4, 0.3);
    nav.set(null);
    mode = "over";
    await tick();
    const v = nav.vp;
    if (!e || !v) return;
    const b = nav.box(e);
    v.scrollTop = Math.max(0, b.top - H / s / 2);
    lens = { x: Math.max(0, Math.min(W - lw, b.left * s)), y: Math.max(0, Math.min(H - lh, (b.top - v.scrollTop) * s - 8)) };
  }
  /** Moves the lens; at the edge the page scrolls. */
  export function move(dx: number, dy: number) {
    const v = nav.vp;
    lens.x = Math.max(0, Math.min(W - lw, lens.x + dx));
    const y = lens.y + dy;
    if (v && y > H - lh) v.scrollTop += (y - (H - lh)) / s;
    if (v && y < 0) v.scrollTop += y / s;
    lens.y = Math.max(0, Math.min(H - lh, y));
  }
  export function key(k: string): boolean {
    if (mode !== "over") return false;
    if (k === "ArrowUp" || k === "2") move(0, -18);
    else if (k === "ArrowDown" || k === "8") move(0, 18);
    else if (k === "ArrowLeft" || k === "4") move(-18, 0);
    else if (k === "ArrowRight" || k === "6") move(18, 0);
    else if (k === "Enter" || k === "5") void zoomIn();
    else return false;
    return true;
  }
  // A new page starts at its top left corner.
  $effect(() => { sim.page; lens = { x: 4, y: 4 }; });

  function local(e: MouseEvent) {
    const r = box.getBoundingClientRect();
    return nav.rot
      ? { x: ((e.clientY - r.top) / r.height) * W, y: ((r.right - e.clientX) / r.width) * H }
      : { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  function hover(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const p = local(e);
    lens = { x: Math.max(0, Math.min(W - lw, p.x - lw / 2)), y: Math.max(0, Math.min(H - lh, p.y - lh / 2)) };
  }
  let drag: { y: number; top: number; moved: boolean } | null = null;
  function tap(e: MouseEvent) { if (drag?.moved) { drag = null; return; } const p = local(e); void zoomIn(p.x, p.y); }
</script>

<div class="pv {cls}" bind:this={box} bind:clientWidth={W} bind:clientHeight={H} {@attach nav.attach} onscrollcapture={() => onscroll?.(nav.vp?.scrollTop ?? 0)}>
  <div class="pv-in" class:op-narrow={mode === "fit"} class:wide={mode === "wide"} class:over={mode === "over"} class:nobars={!bars || mode === "over"} class:zooming
    style:width={mode === "fit" ? "100%" : mode === "wide" ? `${100 / s}%` : `${wide}px`} style:height={mode === "fit" ? "100%" : `${H / s}px`} style:transform={s === 1 ? null : `scale(${s})`} style:--wide="{wide}px">
    <Viewport {sim} {ua} class={vp} />
  </div>
  {#if mode === "over"}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="pv-ov" onpointermove={(e) => { if (drag && e.buttons && nav.vp) { const d = (nav.rot ? -(e.clientX - drag.y) : e.clientY - drag.y); if (Math.abs(d) > 6) drag.moved = true; if (drag.moved) nav.vp.scrollTop = drag.top - (d / s) * (W / (nav.rot ? box.getBoundingClientRect().height : box.getBoundingClientRect().width)); } else hover(e); }}
      onpointerdown={(e) => { drag = { y: nav.rot ? e.clientX : e.clientY, top: nav.vp?.scrollTop ?? 0, moved: false }; }} onclick={tap}
      onwheel={(e) => { if (nav.vp) nav.vp.scrollTop += e.deltaY / s; }}>
      <div class="pv-lens" style:left="{lens.x}px" style:top="{lens.y}px" style:width="{lw}px" style:height="{lh}px">
        {#if pointer}<svg class="pv-ptr" viewBox="0 0 12 18" width="10" height="15"><path d="M1 1v13l3.2-2.8 2.1 5 2-.9-2.1-4.8H11z" fill="#fff" stroke="#000" stroke-width="1.1" /></svg>{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .pv { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; }
  .pv-in { transform-origin: 0 0; }
  .nobars :global(.vp) { scrollbar-width: none; }
  .nobars :global(.vp::-webkit-scrollbar) { display: none; }
  .pv-in.wide :global(.pr) { width: var(--wide); }
  .over :global(.pr) { font-size: 15px; }
  .pv-in.zooming { animation: pvz .2s ease-out; }
  @keyframes pvz { from { opacity: .3; filter: blur(1px); } }
  .pv-ov { position: absolute; inset: 0; touch-action: none; }
  .pv-lens { position: absolute; box-sizing: border-box; border: var(--lens, 2px solid #d4001a); background: var(--lens-bg, transparent); box-shadow: 0 0 0 999px var(--lens-dim, rgba(0, 0, 0, .12)); pointer-events: none; }
  .pv-ptr { position: absolute; left: 50%; top: 50%; }
</style>
