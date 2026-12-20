<!--
  A small window of a retro OS (Notepad, Run, a folder, a mail window, a panel), drawn in the style of
  NeXTSTEP, Motif, Windows 95, XP or 7. Drag it by the title bar; in compact mode it fills the screen.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { dragBy, resizeBy, type OsKind, type Rect } from "../os.svelte";
  import { W95, XP, W7, NX, MO } from "../glyphs";
  import "../retro.css";

  interface Props {
    os: OsKind;
    title: string;
    rect: Rect;
    z?: number;
    active?: boolean;
    icon?: string;
    compact?: boolean;
    /** Size limits for dragging. */
    bounds?: { w: number; h: number };
    resizable?: boolean;
    /** A dialog box: no minimize button (Windows), no miniaturize (NeXT). */
    dialog?: boolean;
    /** NeXT: the document was edited (broken close box). */
    dirty?: boolean;
    cls?: string;
    label?: string;
    /** Position against the whole screen, not the browser window (aux windows of a skin). */
    fixed?: boolean;
    onclose?: () => void;
    onmin?: () => void;
    onmax?: () => void;
    onfocus?: () => void;
    children: Snippet;
  }
  let { os, title, rect, z = 10, active = true, icon = "", compact = false, bounds, resizable = false, dialog = false, dirty = false, cls = "", label, fixed = false, onclose, onmin, onmax, onfocus, children }: Props = $props();

  const style = $derived(compact ? `z-index:${z}` : `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;z-index:${z}`);
  const drag = (e: PointerEvent) => { onfocus?.(); if (!compact) dragBy(e, rect, { bounds }); };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="rw rw-{os} {cls}" class:compact class:fixed class:off={!active} {style} role="dialog" tabindex="-1" aria-label={label ?? title} onpointerdown={() => onfocus?.()}>
  {#if os === "w95"}
    <div class="w95-win w95 frame">
      <div class="w95-title" class:off={!active} onpointerdown={drag}>
        {#if icon}<span class="ico">{@html icon}</span>{/if}<span class="t">{title}</span>
        {#if onmin && !dialog}<button class="w95-cap" aria-label="Minimize" onclick={onmin}>{@html W95.min}</button>{/if}
        {#if onmax && !dialog}<button class="w95-cap" aria-label="Maximize" onclick={onmax}>{@html W95.max}</button>{/if}
        {#if onclose}<button class="w95-cap x" aria-label="Close" onclick={onclose}>{@html W95.close}</button>{/if}
      </div>
      <div class="body">{@render children()}</div>
    </div>
  {:else if os === "xp"}
    <div class="xp-win xp frame" class:off={!active}>
      <div class="xp-title" onpointerdown={drag}>
        {#if icon}<span class="ico">{@html icon}</span>{/if}<span class="t">{title}</span>
        {#if onmin && !dialog}<button class="xp-cap" aria-label="Minimize" onclick={onmin}>{@html XP.min}</button>{/if}
        {#if onmax && !dialog}<button class="xp-cap" aria-label="Maximize" onclick={onmax}>{@html XP.max}</button>{/if}
        {#if onclose}<button class="xp-cap x" aria-label="Close" onclick={onclose}>{@html XP.close}</button>{/if}
      </div>
      <div class="body">{@render children()}</div>
    </div>
  {:else if os === "w7"}
    <div class="w7-win w7-glass w7 frame">
      <div class="w7-title" onpointerdown={drag}>
        {#if icon}<span class="ico">{@html icon}</span>{/if}<span class="t">{title}</span>
        <div class="w7-caps">
          {#if onmin && !dialog}<button class="w7-cap" aria-label="Minimize" onclick={onmin}>{@html W7.min}</button>{/if}
          {#if onmax && !dialog}<button class="w7-cap" aria-label="Maximize" onclick={onmax}>{@html W7.max}</button>{/if}
          {#if onclose}<button class="w7-cap x" aria-label="Close" onclick={onclose}>{@html W7.close}</button>{/if}
        </div>
      </div>
      <div class="body">{@render children()}</div>
    </div>
  {:else if os === "motif"}
    <div class="mo-frame mo frame">
      <div class="mo-title" onpointerdown={drag}>
        {#if onclose}<button class="mo-wb" aria-label="Close" title="Close" onclick={onclose}>{@html MO.menu}</button>{/if}
        <span class="t">{title}</span>
        {#if onmin && !dialog}<button class="mo-wb" aria-label="Minimize" onclick={onmin}>{@html MO.min}</button>{/if}
        {#if onmax && !dialog}<button class="mo-wb" aria-label="Maximize" onclick={onmax}>{@html MO.max}</button>{/if}
      </div>
      <div class="body mo-raised">{@render children()}</div>
    </div>
  {:else}
    <div class="nx-frame nx frame">
      <div class="nx-title" onpointerdown={drag}>
        {#if onmin && !dialog}<button class="nx-tb" aria-label="Miniaturize" onclick={onmin}>{@html NX.mini}</button>{:else}<span class="nx-tb-sp"></span>{/if}
        <span class="t">{title}</span>
        {#if onclose}<button class="nx-tb" aria-label="Close" onclick={onclose}>{@html dirty ? NX.dirty : NX.close}</button>{:else}<span class="nx-tb-sp"></span>{/if}
      </div>
      <div class="body">{@render children()}</div>
      {#if resizable && !compact}<!-- svelte-ignore a11y_no_static_element_interactions --><div class="nx-resize" onpointerdown={(e) => resizeBy(e, rect)}><i></i><i></i></div>{/if}
    </div>
  {/if}
  {#if resizable && !compact && os !== "next"}<!-- svelte-ignore a11y_no_static_element_interactions --><div class="grip" onpointerdown={(e) => resizeBy(e, rect)}></div>{/if}
</div>

<style>
  .rw { position: absolute; display: flex; min-width: 0; }
  .rw.fixed { position: fixed; visibility: visible; }
  .rw.compact { inset: 0; width: auto; height: auto; }
  .frame { flex: 1; min-width: 0; min-height: 0; }
  .frame .ico :global(svg), .frame .ico :global(.mk) { width: 16px; height: 16px; font-size: 9px; border-radius: 3px; display: grid; }
  .body { flex: 1; min-height: 0; position: relative; display: flex; flex-direction: column; }
  .grip { position: absolute; right: 2px; bottom: 2px; width: 14px; height: 14px; cursor: nwse-resize; touch-action: none;
    background: linear-gradient(135deg, transparent 45%, rgba(0, 0, 0, .35) 45% 52%, transparent 52% 64%, rgba(0, 0, 0, .35) 64% 71%, transparent 71% 83%, rgba(0, 0, 0, .35) 83% 90%, transparent 90%); }
  .compact .grip { display: none; }
  .rw-xp .body { background: #ece9d8; }
  .rw-w7 .body { background: #f0f0f0; border: 1px solid rgba(0, 0, 0, .45); }
  .compact .xp-win, .compact .w7-win { border-radius: 0; }
  /* Motif / dtwm frame */
  .mo-frame { display: flex; flex-direction: column; padding: 5px; background: var(--cde-frame, #ae6d70); box-shadow: inset 2px 2px rgba(255, 255, 255, .55), inset -2px -2px rgba(0, 0, 0, .45), 3px 3px 0 rgba(0, 0, 0, .25); }
  .off .mo-frame { background: var(--cde-frame-off, #aeb2c3); }
  .mo-title { height: 24px; flex: none; display: flex; align-items: stretch; gap: 0; margin-bottom: 3px; color: #fff; user-select: none; touch-action: none; box-shadow: inset 1px 1px rgba(255, 255, 255, .5), inset -1px -1px rgba(0, 0, 0, .4); }
  .off .mo-title { color: #000; }
  .mo-title .t { flex: 1; min-width: 0; display: grid; place-items: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 700; box-shadow: inset 1px 1px rgba(255, 255, 255, .5), inset -1px -1px rgba(0, 0, 0, .4); }
  .mo-wb { width: 24px; flex: none; display: grid; place-items: center; border: 0; padding: 0; background: transparent; box-shadow: inset 1px 1px rgba(255, 255, 255, .5), inset -1px -1px rgba(0, 0, 0, .4); cursor: default; }
  .mo-wb:active { box-shadow: inset 1px 1px rgba(0, 0, 0, .4), inset -1px -1px rgba(255, 255, 255, .5); }
  .rw-motif .body { padding: 2px; }
  /* NeXT window */
  .nx-frame { display: flex; flex-direction: column; background: #aaa; border: 1px solid #000; box-shadow: 3px 3px 0 rgba(0, 0, 0, .3); }
  .nx-title { height: 23px; flex: none; display: flex; align-items: center; gap: 4px; padding: 0 3px; background: #000; color: #fff; font-weight: 700; user-select: none; touch-action: none; border-bottom: 1px solid #000; }
  .off .nx-title { background: #aaa; color: #000; box-shadow: inset 0 1px #fff; }
  .nx-title .t { flex: 1; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nx-tb { width: 17px; height: 17px; flex: none; display: grid; place-items: center; padding: 0; border: 0; background: #aaa; box-shadow: inset 1px 1px #fff, inset -1px -1px #000, inset -2px -2px #555; cursor: default; }
  .nx-tb:active { background: #fff; }
  .nx-tb-sp { width: 17px; flex: none; }
  .nx-resize { height: 9px; flex: none; display: flex; justify-content: space-between; border-top: 1px solid #000; background: #aaa; box-shadow: inset 0 1px #fff; cursor: nwse-resize; touch-action: none; }
  .nx-resize i { width: 26px; border-left: 1px solid #000; border-right: 1px solid #000; }
  .nx-resize i:first-child { border-left: 0; }
  .nx-resize i:last-child { border-right: 0; }
  .compact .nx-frame, .compact .mo-frame { box-shadow: none; }
  @media (pointer: coarse) {
    .w95-cap { width: 30px; height: 26px; }
    .xp-cap { width: 30px; height: 26px; }
    .nx-tb, .mo-wb { width: 32px; height: 32px; }
    .nx-title, .mo-title { height: 36px; }
  }
</style>
