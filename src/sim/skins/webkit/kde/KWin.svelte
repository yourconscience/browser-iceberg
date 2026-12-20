<!--
  A window of KWin with the Plastik decoration of KDE 3.5: the application icon with the window menu,
  the title, and minimize, maximize and close. Drag it by the title bar, resize it by the corner,
  double-click the title to shade it like KWin did.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { dragBy, resizeBy, type Rect } from "$sim/skins/retro/os.svelte";
  import KIcon from "./KIcon.svelte";
  import WkMenu, { type WkItem } from "../WkMenu.svelte";
  import "../wkfonts.css";

  interface Props {
    sim: Sim; title: string; icon: string; rect: Rect; z?: number; active?: boolean; max?: boolean; compact?: boolean; dialog?: boolean; resizable?: boolean;
    onclose: () => void; onmin?: () => void; onmax?: () => void; onfocus?: () => void; children: Snippet;
  }
  let { sim, title, icon, rect, z = 10, active = true, max = false, compact = false, dialog = false, resizable = true, onclose, onmin, onmax, onfocus, children }: Props = $props();
  let menu = $state(false);
  let shade = $state(false);
  const fill = $derived(max || (compact && !dialog));
  const style = $derived(fill ? `z-index:${z}` : compact ? `z-index:${z};width:min(94%,${rect.w}px);max-height:94%` : `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${shade ? "auto" : rect.h + "px"};z-index:${z}`);
  const items = $derived<WkItem[]>([
    ...(onmin ? [{ label: sim.t("Свернуть", "Minimize"), act: onmin }] : []),
    ...(onmax && !compact ? [{ label: max ? sim.t("Восстановить", "Restore") : sim.t("Распахнуть", "Maximize"), act: onmax }] : []),
    ...(fill ? [] : [{ label: shade ? sim.t("Развернуть из заголовка", "Unshade") : sim.t("Свернуть в заголовок", "Shade"), checked: shade, act: () => (shade = !shade) }]),
    { label: "", sep: true },
    { label: sim.t("Закрыть", "Close"), key: "Alt+F4", act: onclose },
  ]);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="kw" class:fill class:off={!active} class:compact class:dialog {style} role="dialog" tabindex="-1" aria-label={title} onpointerdown={() => onfocus?.()}>
  <div class="kw-t" onpointerdown={(e) => { onfocus?.(); if (!fill && !compact) dragBy(e, rect); }} ondblclick={(e) => { if ((e.target as Element).closest("button")) return; if (fill && onmax) onmax(); else if (!fill) shade = !shade; }}>
    <button class="kw-i" data-wkm-anchor onclick={() => (menu = !menu)} aria-label={sim.t("Меню окна", "Window menu")} title={sim.t("Меню окна", "Window menu")}><KIcon name={icon} size={16} /></button>
    <span class="kw-n">{title}</span>
    {#if onmin && !dialog}<button class="kw-b" onclick={onmin} aria-label={sim.t("Свернуть", "Minimize")} title={sim.t("Свернуть", "Minimize")}><svg viewBox="0 0 10 10"><path d="M1.500 8h7" /></svg></button>{/if}
    {#if onmax && !dialog && !compact}<button class="kw-b" onclick={onmax} aria-label={max ? sim.t("Восстановить", "Restore") : sim.t("Распахнуть", "Maximize")} title={max ? sim.t("Восстановить", "Restore") : sim.t("Распахнуть", "Maximize")}><svg viewBox="0 0 10 10">{#if max}<path d="M3.500 3V1.500h5v5H7M1.500 3.500h5v5h-5z" />{:else}<path d="M1.500 2h7v6.500h-7zM1.500 3h7" />{/if}</svg></button>{/if}
    <button class="kw-b x" onclick={onclose} aria-label={sim.t("Закрыть", "Close")} title={sim.t("Закрыть", "Close")}><svg viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8" /></svg></button>
  </div>
  {#if menu}<WkMenu {items} variant="kde" style="left:4px;top:25px" onclose={() => (menu = false)} label={sim.t("Меню окна", "Window menu")} />{/if}
  {#if !shade || fill}<div class="kw-c">{@render children()}</div>{/if}
  {#if resizable && !fill && !compact && !shade}<div class="kw-g" onpointerdown={(e) => resizeBy(e, rect, { w: 260, h: 140 })}></div>{/if}
</div>

<style>
  .kw { position: absolute; display: flex; flex-direction: column; min-width: 0; outline: 0; background: #efefef; color: #000; border: 1px solid #3f5f80; border-radius: 6px 6px 0 0; padding: 0 3px 3px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .45), 1px 3px 10px rgba(0, 0, 0, .35);
    font: 12px/1.3 "DejaVu Sans", "Bitstream Vera Sans", Verdana, "Wk Noto Sans", sans-serif; --ttl: linear-gradient(#7fb4ea, #5d9ce0 12%, #418edc 55%, #5c97d2); --tink: #fff; --tbtn: rgba(255, 255, 255, .25); background-clip: padding-box; pointer-events: auto; }
  .kw { background: #5f95cd; }
  .kw.off { background: #a5b1c0; border-color: #7b8796; --ttl: linear-gradient(#bcc6d3, #a3afbf 12%, #9daaba 55%, #aab5c4); --tink: #eef1f5; }
  .kw.fill { inset: 0; border: 0; border-radius: 0; padding: 0; box-shadow: none; }
  .kw.compact.dialog { left: 50%; top: 50%; transform: translate(-50%, -50%); height: auto; }
  .kw-t { flex: none; height: 25px; margin: 0 -3px; padding: 0 5px; display: flex; align-items: center; gap: 3px; background: var(--ttl); color: var(--tink); border-radius: 5px 5px 0 0; user-select: none; touch-action: none; }
  .fill .kw-t { margin: 0; border-radius: 0; }
  .kw-n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; padding: 0 4px; text-shadow: 1px 1px 0 rgba(0, 0, 0, .35); }
  .kw-i { flex: none; width: 20px; height: 20px; padding: 0; border: 0; background: none; display: grid; place-items: center; cursor: default; }
  .kw-b { flex: none; width: 18px; height: 18px; padding: 0; display: grid; place-items: center; border: 1px solid rgba(20, 50, 90, .55); border-radius: 4px; background: linear-gradient(rgba(255, 255, 255, .5), rgba(255, 255, 255, .12)); cursor: default; }
  .kw-b svg { width: 10px; height: 10px; fill: none; stroke: #fff; stroke-width: 1.500; filter: drop-shadow(0 1px 0 rgba(0, 0, 0, .35)); }
  .kw-b:hover { background: linear-gradient(rgba(255, 255, 255, .75), rgba(255, 255, 255, .3)); }
  .kw-b.x:hover { background: linear-gradient(#f6a08f, #d34a35); }
  .kw-b:active { filter: brightness(.85); }
  .kw-c { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #efefef; }
  .kw-g { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; touch-action: none; }
  @media (pointer: coarse) { .kw-t { height: 38px; } .kw-b, .kw-i { width: 34px; height: 30px; } }
  .compact .kw-t { height: 36px; } .compact .kw-b, .compact .kw-i { width: 34px; height: 28px; }
</style>
