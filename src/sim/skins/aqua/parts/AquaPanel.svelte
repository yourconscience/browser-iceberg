<!--
  A second window of a Mac program (Preferences, Find, the Error Report, the Hotlist): drag it by the
  title bar, close it with the red button. Utility panels get the thin title bar. On a phone it
  covers the browser window, with a Done button.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { dragBy, type Rect } from "$sim/skins/retro/os.svelte";
  import { aqua } from "../aqua.svelte";
  import "../aqua.css";

  interface Props { title: string; rect: Rect; compact?: boolean; utility?: boolean; metal?: boolean; z?: number; done?: string; onclose: () => void; onfocus?: () => void; children: Snippet }
  let { title, rect, compact = false, utility = false, metal = false, z = 300, done = "OK", onclose, onfocus, children }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ap aq" class:compact class:utility class:graphite={aqua.graphite} class:aq-metal={metal} class:aq-pin={!metal && !utility} role="dialog" aria-label={title} tabindex="-1"
  style={compact ? `z-index:${z}` : `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;z-index:${z}`} onpointerdown={() => onfocus?.()}>
  <div class="tb" onpointerdown={(e) => { if (!compact) dragBy(e, rect); }}>
    {#if compact}<span class="sp"></span>{:else}<button class="x" aria-label="Close" title="Close" onclick={onclose}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1.5 1.5l5 5M6.5 1.5l-5 5" /></svg></button>{/if}
    <span class="t">{title}</span>
    {#if compact}<button class="done" onclick={onclose}>{done}</button>{:else}<span class="sp"></span>{/if}
  </div>
  <div class="bd">{@render children()}</div>
</div>

<style>
  .ap { position: absolute; display: flex; flex-direction: column; border-radius: 5px 5px 3px 3px; overflow: hidden; box-shadow: 0 0 0 1px rgba(0, 0, 0, .3), 0 12px 30px rgba(0, 0, 0, .45); background-color: #ececec; }
  .ap.compact { inset: 0; border-radius: 0; box-shadow: none; }
  .tb { height: 22px; flex: none; display: flex; align-items: center; gap: 6px; padding: 0 7px; user-select: none; touch-action: none; }
  .utility .tb { height: 16px; background: linear-gradient(#e9e9e9, #cfcfcf); border-bottom: 1px solid #a5a5a5; }
  .t { flex: 1; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 13px; text-shadow: 0 1px rgba(255, 255, 255, .7); }
  .utility .t { font-size: 11px; }
  .x, .sp { width: 14px; height: 14px; flex: none; }
  .x { padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; cursor: default; background: radial-gradient(circle at 50% 70%, #ff9a8a, #e5382a 55%, #a81b12); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .38), inset 0 -3px 4px rgba(255, 255, 255, .55); }
  .graphite .x { background: radial-gradient(circle at 50% 70%, #d9dde3, #9aa3af 55%, #69727f); }
  .utility .x { width: 10px; height: 10px; }
  .x svg { width: 8px; height: 8px; opacity: 0; stroke: rgba(70, 20, 10, .8); stroke-width: 1.5; fill: none; }
  .x:hover svg { opacity: 1; }
  .bd { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; }
  .compact .tb { height: 44px; background: linear-gradient(#ebebeb, #c9c9c9); border-bottom: 1px solid #8a8a8a; }
  .compact .sp { width: 64px; }
  .done { width: 64px; height: 32px; flex: none; border: 1px solid var(--aq-gel-line); border-radius: 16px; background: var(--aq-gel); font: 13px/1 var(--aq-font); }
</style>
