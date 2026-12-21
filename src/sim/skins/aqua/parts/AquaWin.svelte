<!--
  A Mac OS X 10.4 document window: the three buttons (close, minimize, zoom) that show their signs
  under the pointer, the title, the toolbar button that hides the toolbar, and the toolbar itself
  either in one grey gradient with the title bar ("unified", Camino) or pinstriped (iCab 3).
  In compact mode there is no title bar: the desktop's bar above carries the menus.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { aqua } from "../aqua.svelte";
  import "../aqua.css";

  interface Props {
    title: string;
    look?: "unified" | "pinstripe";
    compact?: boolean;
    toolbarShown?: boolean;
    onclose: () => void;
    ontoolbar?: () => void;
    /** Extra label for the close box, e.g. "Close Window". */
    closeLabel?: string;
    toolbar?: Snippet;
    children: Snippet;
  }
  let { title, look = "unified", compact = false, toolbarShown = true, onclose, ontoolbar, closeLabel = "Close", toolbar, children }: Props = $props();
</script>

<div class="aw aq look-{look}" class:compact class:graphite={aqua.graphite} class:zoomed={aqua.zoomed}>
  <div class="head" class:aq-pin={look === "pinstripe"} class:flat={!toolbarShown || !toolbar}>
    {#if !compact}
      <div class="tb" role="presentation" ondblclick={(e) => { if (!(e.target as Element).closest("button")) aqua.min = true; }}>
        <div class="lights">
          <button class="l c" aria-label={closeLabel} title={closeLabel} onclick={onclose}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1.5 1.5l5 5M6.5 1.5l-5 5" /></svg></button>
          <button class="l m" aria-label="Minimize" title="Minimize" onclick={() => (aqua.min = true)}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 4h6" /></svg></button>
          <button class="l z" aria-label="Zoom" title="Zoom" onclick={() => (aqua.zoomed = !aqua.zoomed)}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 4h6M4 1v6" /></svg></button>
        </div>
        <span class="t">{title}</span>
        {#if ontoolbar}<button class="pill" aria-label="Toolbar" title="Toolbar" aria-pressed={toolbarShown} onclick={ontoolbar}></button>{:else}<span class="pill-sp"></span>{/if}
      </div>
    {/if}
    {#if toolbar && toolbarShown}<div class="tools">{@render toolbar()}</div>{/if}
  </div>
  <div class="body">{@render children()}</div>
</div>

<style>
  .aw { position: absolute; inset: 0; display: flex; flex-direction: column; border-radius: 5px 5px 0 0; overflow: hidden; background: #fff;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, .32), 0 14px 34px rgba(0, 0, 0, .5); }
  .aw.compact { border-radius: 0; box-shadow: none; }
  .head { flex: none; display: flex; flex-direction: column; border-bottom: 1px solid #7d7d7d; }
  .look-unified .head { background: linear-gradient(#ebebeb, #d5d5d5 45%, #c3c3c3); }
  .look-pinstripe .head { border-bottom-color: #9a9a9a; }
  .tb { height: 22px; flex: none; display: flex; align-items: center; padding: 0 7px; user-select: none; }
  .look-pinstripe .tb { box-shadow: inset 0 1px rgba(255, 255, 255, .8); }
  .lights { display: flex; gap: 7px; width: 60px; flex: none; }
  .l { width: 14px; height: 14px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; cursor: default; position: relative;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .38), inset 0 -3px 4px rgba(255, 255, 255, .55), 0 1px 1px rgba(255, 255, 255, .7); }
  .l::before { content: ""; position: absolute; left: 3px; right: 3px; top: 1px; height: 5px; border-radius: 6px 6px 3px 3px; background: linear-gradient(rgba(255, 255, 255, .9), rgba(255, 255, 255, .15)); }
  .c { background: radial-gradient(circle at 50% 70%, #ff9a8a, #e5382a 55%, #a81b12); }
  .m { background: radial-gradient(circle at 50% 70%, #ffe27a, #e7a813 55%, #a8740a); }
  .z { background: radial-gradient(circle at 50% 70%, #a7ec7d, #4fb52a 55%, #2d7d14); }
  .graphite .l { background: radial-gradient(circle at 50% 70%, #d9dde3, #9aa3af 55%, #69727f); }
  .l svg { width: 8px; height: 8px; position: relative; opacity: 0; stroke: rgba(70, 20, 10, .8); stroke-width: 1.5; fill: none; }
  .lights:hover .l svg { opacity: 1; }
  .t { flex: 1; min-width: 0; text-align: center; font-size: 13px; color: #1a1a1a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px rgba(255, 255, 255, .7); padding: 0 8px; }
  .pill { width: 22px; height: 11px; flex: none; padding: 0; border: 1px solid rgba(0, 0, 0, .45); border-radius: 6px; background: linear-gradient(#fff, #e2e2e2 50%, #d4d4d4 50%, #f2f2f2); cursor: default; }
  .pill:active { background: var(--aq-gel); }
  .pill-sp { width: 22px; flex: none; }
  .tools { flex: none; }
  .body { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; }
  @media (pointer: coarse) { .l { width: 18px; height: 18px; } .tb { height: 28px; } }
</style>
