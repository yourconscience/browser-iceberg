<!--
  A terminal's character grid: renders rows of cells as coloured spans and tells the skin how many
  columns and rows fit at the desktop's font (80x25 on the 720x400 console, fewer on a phone).
  Clicks report the link or action under the pointer, like GPM mouse support in Links.
-->
<script lang="ts">
  import { spans, type Grid } from "./textmode";

  interface Props {
    g: Grid;
    cols?: number;
    rows?: number;
    onpick?: (hit: { l?: number; a?: string; r: number }, e: MouseEvent) => void;
    onwheel?: (dir: 1 | -1) => void;
    class?: string;
  }
  let { g, cols = $bindable(80), rows = $bindable(25), onpick, onwheel, class: cls = "" }: Props = $props();

  let box: HTMLDivElement;
  let probe: HTMLSpanElement;

  function measure() {
    if (!box || !probe) return;
    const cw = probe.offsetWidth / 100 || 8;
    const lh = probe.offsetHeight || 16;
    const c = Math.max(20, Math.floor((box.clientWidth + 0.5) / cw));
    const r = Math.max(6, Math.floor((box.clientHeight + 0.5) / lh));
    if (c !== cols) cols = c;
    if (r !== rows) rows = r;
  }
  $effect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    document.fonts?.ready.then(measure);
    document.fonts?.addEventListener?.("loadingdone", measure);
    return () => { ro.disconnect(); document.fonts?.removeEventListener?.("loadingdone", measure); };
  });

  function onclick(e: MouseEvent) {
    if (!onpick) return;
    const el = e.target as HTMLElement;
    const t = el.closest<HTMLElement>("[data-l],[data-a]");
    const row = el.closest<HTMLElement>("[data-r]");
    onpick({ l: t?.dataset.l != null ? +t.dataset.l : undefined, a: t?.dataset.a, r: row ? +row.dataset.r! : -1 }, e);
  }
  let wheelAcc = 0;
  function wheel(e: WheelEvent) {
    if (!onwheel) return;
    e.preventDefault();
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) >= 60) { onwheel(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="tg {cls}" bind:this={box} {onclick} onwheel={wheel}>
  <span class="probe" bind:this={probe} aria-hidden="true">{"0".repeat(100)}</span>
  {#each g as row, r (r)}
    <div class="tr" data-r={r}>{#each spans(row) as s, k (k)}<span class={s.c || undefined} data-l={s.l} data-a={s.a}>{s.t}</span>{/each}</div>
  {/each}
</div>

<style>
  .tg {
    position: relative; width: calc(100% / var(--tm-sx, 1)); height: 100%; overflow: hidden;
    transform: scaleX(var(--tm-sx, 1)); transform-origin: 0 0;
    font: var(--tm-fs, 16px) / var(--tm-lh, 16px) var(--tm-font, var(--font-m), monospace);
    white-space: normal; font-variant-ligatures: none; font-kerning: none; letter-spacing: 0;
    -webkit-font-smoothing: none; user-select: text; cursor: default;
  }
  .tr { height: var(--tm-lh, 16px); white-space: pre; overflow: hidden; }
  .tr span { display: inline; }
  .tr [data-l], .tr [data-a] { cursor: pointer; }
  .probe { position: absolute; left: 0; top: 0; display: block; height: auto; line-height: var(--tm-lh, 16px); visibility: hidden; pointer-events: none; white-space: pre; }
</style>
