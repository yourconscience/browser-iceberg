<!--
  Several tabs side by side: Opera split screen, Vivaldi tab tiling, Whale dual tab. The active tab is
  the live page (the `area` snippet), the others are drawn by DxTile. Two tiles have a divider to drag.
  `route` may send a clicked link somewhere else (follower tab, linked dual tab): return true if it did.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import DxTile from "./DxTile.svelte";
  import { tabTitle } from "./kit";

  interface Props {
    sim: Sim;
    names: Record<string, [string, string]>;
    ids: number[];
    layout: "cols" | "rows" | "grid";
    area: Snippet;
    special: Snippet<[number]>;
    onclose: (id: number) => void;
    route?: (id: number, href: string) => boolean;
    head?: Snippet<[number]>;
    class?: string;
  }
  let { sim, names, ids, layout, area, special, onclose, route, head, class: cls = "" }: Props = $props();
  const list = $derived(ids.map((id) => ({ id, i: sim.tabs.findIndex((t) => t.id === id) })).filter((x) => x.i >= 0));
  const two = $derived(list.length === 2 && layout !== "grid");
  const cols = $derived(layout === "grid" ? Math.ceil(Math.sqrt(list.length)) : list.length);
  let ratio = $state(0.5);
  let host: HTMLDivElement;
  let dragging = $state(false);
  const gridStyle = $derived(
    layout === "grid" ? `grid-template-columns: repeat(${cols}, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr)`
      : two ? `grid-template-${layout === "cols" ? "columns" : "rows"}: minmax(0, ${ratio}fr) 8px minmax(0, ${1 - ratio}fr)`
      : `grid-template-${layout === "cols" ? "columns" : "rows"}: repeat(${list.length}, minmax(0, 1fr))`,
  );
  function capture(id: number, e: MouseEvent) {
    const href = (e.target as Element).closest("a[href]")?.getAttribute("href");
    if (!href || /^https?:/.test(href) || !route?.(id, normalize(href) || href)) return;
    e.preventDefault();
    e.stopPropagation();
  }
  function move(e: PointerEvent) {
    if (!dragging) return;
    const r = host.getBoundingClientRect();
    const k = layout === "cols" ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
    ratio = Math.min(0.8, Math.max(0.2, k));
  }
</script>

<div class="tiles {layout} {cls}" class:dragging style={gridStyle} bind:this={host}>
  {#each list as { id, i }, k (id)}
    {#if two && k === 1}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
      <div class="dv" role="separator" tabindex="0" aria-label={sim.t("Граница областей", "Resize tiles")} aria-valuenow={Math.round(ratio * 100)} aria-orientation={layout === "cols" ? "vertical" : "horizontal"}
        onpointerdown={(e) => { dragging = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }} onpointermove={move} onpointerup={() => (dragging = false)} ondblclick={() => (ratio = 0.5)}
        onkeydown={(e) => { const d = /Left|Up/.test(e.key) ? -0.05 : /Right|Down/.test(e.key) ? 0.05 : 0; if (d) { e.preventDefault(); ratio = Math.min(0.8, Math.max(0.2, ratio + d)); } }}><i></i></div>
    {/if}
    <div class="p" class:on={i === sim.ti} class:wide={layout === "grid" && list.length === 3 && k === 2}>
      <div class="h">
        <button class="t" onclick={() => sim.switchTab(i)}>{#if sim.tabs[i].busy}<span class="spin"></span>{/if}<b>{tabTitle(sim, i, names)}</b><small>{display(sim.tabs[i].h[sim.tabs[i].i] ?? "", true)}</small></button>
        {#if head}{@render head(i)}{/if}
        <button class="x" aria-label={sim.t("Убрать из разделения", "Remove from split")} title={sim.t("Убрать из разделения", "Remove from split")} onclick={() => onclose(id)}><Icon name="x" /></button>
      </div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="b" onclickcapture={(e) => capture(id, e)}>
        {#if i === sim.ti}{@render area()}{:else}<DxTile {sim} {i} onpick={(href) => { sim.switchTab(i); if (href) sim.go(href); }} {special} />{/if}
      </div>
    </div>
  {/each}
</div>

<style>
  .tiles { display: grid; gap: var(--tl-gap, 6px); height: 100%; background: var(--tl-bg, transparent); }
  .tiles:has(.dv) { gap: 0; }
  .dragging { user-select: none; }
  .p { min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--tl-r, 12px); background: var(--k-bg, #fff); box-shadow: inset 0 0 0 1px var(--k-line); position: relative; }
  .p::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 0 1px var(--k-line); z-index: 3; }
  .p.on::after { box-shadow: inset 0 0 0 2px var(--k-acc); }
  .p.wide { grid-column: 1 / -1; }
  .h { display: flex; align-items: center; height: 30px; flex: none; padding: 0 4px; font-size: 12px; border-bottom: 1px solid var(--k-line); background: var(--tl-head, transparent); }
  .t { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 8px; padding: 0 8px; border: 0; background: transparent; text-align: left; cursor: default; }
  .t b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t small { color: var(--k-mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .spin { flex: none; width: 11px; height: 11px; border-radius: 50%; border: 2px solid var(--k-line); border-top-color: var(--k-acc); animation: dx-spin .7s linear infinite; }
  .x { width: 24px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; cursor: default; }
  .x:hover { background: var(--k-hi); }
  .b { flex: 1; min-height: 0; position: relative; container-type: inline-size; }
  .dv { display: grid; place-items: center; cursor: col-resize; touch-action: none; }
  .rows .dv { cursor: row-resize; }
  .dv i { width: 3px; height: 40px; border-radius: 3px; background: var(--k-line); transition: background .15s; }
  .rows .dv i { width: 40px; height: 3px; }
  .dv:hover i, .dragging .dv i { background: var(--k-acc); }
</style>
