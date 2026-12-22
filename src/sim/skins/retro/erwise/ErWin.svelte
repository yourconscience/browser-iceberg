<!--
  A window of Erwise under the Motif window manager of 1992: a grey or khaki frame with a slanted
  title, and a pale blue body. The button on the left opens the window menu; on dialogs a double
  click on it closes the window, as mwm does.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { dragBy, resizeBy, type Rect } from "../os.svelte";
  import { MO } from "../glyphs";

  interface Props {
    title: string; rect: Rect; z: number; active: boolean; compact: boolean; bounds: { w: number; h: number };
    label: { menu: string; min: string; max: string };
    menu: { label: string; key?: string; act: () => void; off?: boolean }[];
    onfocus?: () => void; onmin?: () => void; onmax?: () => void; min?: { w: number; h: number };
    children: Snippet;
  }
  let { title, rect, z, active, compact, bounds, label, menu, onfocus, onmin, onmax, min = { w: 420, h: 320 }, children }: Props = $props();
  let open = $state(false);
  let el = $state<HTMLDivElement>();
  $effect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".ew-menu, .ew-mb")) open = false; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ew" class:active class:compact bind:this={el} role="group" aria-label={title} style={compact ? `z-index:${z}` : `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;z-index:${z}`} onpointerdown={() => onfocus?.()}>
  <div class="ew-t" onpointerdown={(e) => { if (!compact) dragBy(e, rect, { bounds }); }} ondblclick={(e) => { if (!(e.target as Element).closest("button")) onmax?.(); }}>
    <button class="ew-b ew-mb" aria-label={label.menu} aria-haspopup="menu" aria-expanded={open} onclick={() => (open = !open)} ondblclick={() => { open = false; menu[menu.length - 1].act(); }}>{@html MO.menu}</button>
    <span>{title}</span>
    {#if onmin && !compact}<button class="ew-b" aria-label={label.min} onclick={onmin}>{@html MO.min}</button>{/if}
    {#if onmax && !compact}<button class="ew-b" aria-label={label.max} onclick={onmax}>{@html MO.max}</button>{/if}
  </div>
  {#if open}
    <div class="ew-menu" role="menu">
      {#each menu as m (m.label)}<button role="menuitem" disabled={m.off} onclick={() => { open = false; m.act(); }}>{m.label}{#if m.key}<i>{m.key}</i>{/if}</button>{/each}
    </div>
  {/if}
  <div class="ew-c">{@render children()}</div>
  {#if onmax && !compact}<div class="ew-r" onpointerdown={(e) => resizeBy(e, rect, min)}></div>{/if}
</div>

<style>
  .ew { --fr: #80807f; --fh: #b9b9b6; --fl: #3f3f42; position: absolute; display: flex; flex-direction: column; min-width: 0; padding: 6px; pointer-events: auto;
    background: var(--fr); box-shadow: inset 2px 2px var(--fh), inset -2px -2px var(--fl); }
  .ew.active { --fr: #a69e7c; --fh: #dcd6bd; --fl: #5d573d; }
  .ew.compact { inset: 0; padding: 3px; }
  .ew-t { flex: none; height: 25px; display: flex; margin-bottom: 3px; user-select: none; touch-action: none; color: #000; font: italic 500 14px/1 Helvetica, Arial, sans-serif; }
  .ew-t span { flex: 1; min-width: 0; padding: 0 12px; line-height: 23px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ew-t > * { box-shadow: inset 1px 1px var(--fh), inset -1px -1px var(--fl); }
  .ew-b { width: 25px; flex: none; display: grid; place-items: center; border: 0; padding: 0; background: transparent; cursor: default; }
  .ew-b:active { box-shadow: inset 1px 1px var(--fl), inset -1px -1px var(--fh); }
  .compact .ew-t { height: 40px; } .compact .ew-t span { line-height: 38px; } .compact .ew-b { width: 44px; }
  .ew-menu { position: absolute; left: 6px; top: 32px; z-index: 60; min-width: 190px; padding: 3px; background: #a69e7c; box-shadow: inset 2px 2px #dcd6bd, inset -2px -2px #5d573d, 3px 3px 0 rgba(0, 0, 0, .3); }
  .compact .ew-menu { top: 46px; }
  .ew-menu button { width: 100%; display: flex; justify-content: space-between; gap: 18px; padding: 5px 9px; border: 0; background: none; color: #000; text-align: left; cursor: default; font: 700 13px/1.2 Helvetica, Arial, sans-serif; }
  .compact .ew-menu button { min-height: 42px; align-items: center; }
  .ew-menu button:hover:not(:disabled) { box-shadow: inset 1px 1px #dcd6bd, inset -1px -1px #5d573d; }
  .ew-menu button:disabled { color: #6b6650; }
  .ew-menu i { font-style: normal; font-weight: 400; }
  .ew-c { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--er-bg); box-shadow: inset 2px 2px var(--er-hi), inset -2px -2px var(--er-lo); padding: 2px; }
  .ew-r { position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize; touch-action: none; border-top: 1px solid var(--fl); border-left: 1px solid var(--fl); clip-path: polygon(0 60%, 60% 60%, 60% 0, 100% 0, 100% 100%, 0 100%); }
</style>
