<!--
  A RISC OS window: the back and close icons on the left of the title bar, iconise and toggle size
  on the right, the adjust size icon in the bottom right corner. The title turns cream when the
  window has the input focus. Windows never cover the icon bar unless asked to.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { dragBy, resizeBy, type Rect } from "$sim/skins/retro/os.svelte";
  import "./ro.css";
  import "../wkfonts.css";

  interface Props {
    sim: Sim; title: string; rect: Rect; z?: number; active?: boolean; full?: boolean; compact?: boolean; fixed?: boolean; dialog?: boolean;
    onback?: () => void; onclose: () => void; onicon?: () => void; onsize?: () => void; onfocus?: () => void; onmenu?: (e: MouseEvent) => void; children: Snippet;
  }
  let { sim, title, rect, z = 10, active = true, full = false, compact = false, fixed = false, dialog = false, onback, onclose, onicon, onsize, onfocus, onmenu, children }: Props = $props();
  const big = $derived(full || (compact && !dialog));
  const style = $derived(big ? `z-index:${z}` : compact ? `z-index:${z};width:min(94%,${rect.w}px)` : `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;z-index:${z}`);

  // The Menu button: the middle button, the right button for two-button mice, a long press on touch.
  let hold: ReturnType<typeof setTimeout> | undefined;
  function down(e: PointerEvent) {
    onfocus?.();
    if (!onmenu) return;
    if (e.button === 1) { e.preventDefault(); onmenu(e); }
    else if (e.pointerType === "touch") { clearTimeout(hold); const ev = new MouseEvent("contextmenu", { clientX: e.clientX, clientY: e.clientY }); hold = setTimeout(() => onmenu(ev), 550); }
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
<div class="rw" class:big class:off={!active} class:compact class:dialog {style} role="dialog" tabindex="-1" aria-label={title}
  onpointerdown={down} onpointerup={() => clearTimeout(hold)} onpointermove={() => clearTimeout(hold)} onpointercancel={() => clearTimeout(hold)}
  oncontextmenu={(e) => { if (!onmenu) return; e.preventDefault(); e.stopPropagation(); clearTimeout(hold); onmenu(e); }} onauxclick={(e) => { if (e.button === 1) e.preventDefault(); }}>
  <div class="tb" onpointerdown={(e) => { onfocus?.(); if (!big && !compact) dragBy(e, rect); }} ondblclick={(e) => { if (!(e.target as Element).closest("button")) onsize?.(); }}>
    {#if onback}<button onclick={(e) => { e.stopPropagation(); onback(); }} aria-label={sim.t("Убрать назад", "Send to back")} title={sim.t("Убрать назад", "Send to back")}><svg viewBox="0 0 16 16"><path d="M1.500 5.500h9v9h-9z" fill="#fff" /><path d="M5.500 1.500h9v9h-9z" fill="#999" /></svg></button>{/if}
    <button onclick={(e) => { e.stopPropagation(); onclose(); }} aria-label={sim.t("Закрыть", "Close")} title={sim.t("Закрыть", "Close")}><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" stroke-width="2.400" /></svg></button>
    <span class="tt">{title}</span>
    {#if onicon}<button onclick={(e) => { e.stopPropagation(); onicon(); }} aria-label={sim.t("Свернуть в значок", "Iconise")} title={sim.t("Свернуть в значок", "Iconise")}><svg viewBox="0 0 16 16"><path d="M2 2h12v12H2z" fill="#fff" /><path d="M6 8h4v4H6z" fill="#333" /></svg></button>{/if}
    {#if onsize && !compact}<button onclick={(e) => { e.stopPropagation(); onsize(); }} aria-label={sim.t("Изменить размер", "Toggle size")} title={sim.t("Изменить размер", "Toggle size")}><svg viewBox="0 0 16 16"><path d="M1.500 1.500h13v13h-13z" fill="#fff" /><path d="M1.500 7.500h7v7h-7z" fill="#999" /></svg></button>{/if}
  </div>
  <div class="wc">{@render children()}</div>
  {#if !fixed && !big && !compact}<div class="ad" onpointerdown={(e) => resizeBy(e, rect, { w: 220, h: 120 })} title={sim.t("Размер", "Adjust size")}><svg viewBox="0 0 16 16"><path d="M2 2h12v12H2z" fill="#fff" /><path d="M2 2h7v7H2z" fill="#999" /></svg></div>{/if}
</div>

<style>
  .rw { position: absolute; display: flex; flex-direction: column; background: #ddd; border: 1px solid #000; outline: 0; box-shadow: 5px 5px 0 rgba(0, 0, 0, .22); pointer-events: auto; }
  .rw.big { inset: 0; box-shadow: none; }
  .rw.compact.dialog { left: 50%; top: 46%; transform: translate(-50%, -50%); }
  .tb { flex: none; height: 24px; display: flex; background: var(--cream, #eeeebb); border-bottom: 1px solid #000; user-select: none; touch-action: none; box-shadow: inset 0 2px rgba(255, 255, 255, .75), inset 0 -2px rgba(0, 0, 0, .16); }
  .off .tb { background: #bbb; }
  .tt { flex: 1; min-width: 0; align-self: center; padding: 0 8px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tb button, .ad { flex: none; width: 25px; display: grid; place-items: center; padding: 0; border: 0; background: #ddd; box-shadow: inset 2px 2px #fff, inset -2px -2px #999; cursor: default; }
  .tb button { border-right: 1px solid #000; } .tt ~ button { border-right: 0; border-left: 1px solid #000; }
  .tb button:active { box-shadow: inset 2px 2px #999, inset -2px -2px #fff; background: #eec; }
  svg { width: 14px; height: 14px; stroke: #333; stroke-width: 1.300; fill: none; }
  .wc { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .ad { position: absolute; right: 0; bottom: 0; width: 22px; height: 22px; z-index: 5; border: solid #000; border-width: 1px 0 0 1px; cursor: nwse-resize; touch-action: none; }
  .compact .tb { height: 38px; } .compact .tb button { width: 42px; }
</style>
