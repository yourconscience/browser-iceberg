<!--
  The page area of a Chromium window: the new tab page, an internal page, a skin's own page, or
  the .ice web through the Viewport. Adds the page right-click menu, the Night Owl filter and the
  hovered-link status bubble.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Viewport from "$sim/Viewport.svelte";
  import type { Cr, CrItem } from "./kit.svelte";
  import CrInternal from "./CrInternal.svelte";
  import CrNtp from "./CrNtp.svelte";

  interface NavExtra { id: string; icon: string; label: string }
  interface Props {
    cr: Cr;
    ntp: Snippet;
    compact?: boolean;
    ua?: string;
    skinPages?: string[];
    skinPage?: Snippet<[string]>;
    settingsExtra?: Snippet<[string]>;
    settingsNav?: NavExtra[];
    aboutNote?: string;
    os?: string;
    /** Wrap the viewport (reader mode, compatibility banners). */
    view?: Snippet;
    /** Extra items at the top of the page context menu. */
    ctxExtra?: (link: string | null) => CrItem[];
    status?: boolean;
  }
  let { cr, ntp, compact = false, ua = "modern", skinPages = [], skinPage, settingsExtra, settingsNav, aboutNote, os, view, ctxExtra, status = true }: Props = $props();
  const sim = $derived(cr.sim);

  function onctx(e: MouseEvent) {
    if ((e.target as Element).closest("input, textarea")) return;
    e.preventDefault();
    const a = (e.target as Element).closest("a[href]");
    const r = cr.root!.getBoundingClientRect();
    const s = r.width / (cr.root!.offsetWidth || 1) || 1;
    cr.pop = "page";
    cr.ctxLink = a ? a.getAttribute("href") : null;
    cr.popAt = { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
    cr.ctxExtra = ctxExtra ?? null;
  }
</script>

<div class="cc">
  {#if sim.url === "newtab" || (sim.page?.kind === "newtab" && !cr.page)}
    {#if cr.inc}<CrNtp {cr} incognito />{:else}{@render ntp()}{/if}
  {:else if cr.page && skinPages.includes(cr.page) && skinPage}
    {@render skinPage(cr.page)}
  {:else if cr.page}
    <CrInternal {cr} page={cr.page} extraSettings={settingsExtra} extraNav={settingsNav} {aboutNote} {os} {compact} />
  {:else}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="vw" class:owl={cr.owl} oncontextmenu={onctx}>
      {#if view}{@render view()}{:else}<Viewport {sim} {ua} />{/if}
    </div>
  {/if}
  {#if status && sim.status && !compact}
    <div class="st">{sim.status}</div>
  {:else if status && sim.tab?.busy && !compact && sim.url !== "newtab" && !cr.page}
    <div class="st">{cr.t(`Ожидание ответа от ${sim.url.split("/")[0]}...`, `Waiting for ${sim.url.split("/")[0]}...`)}</div>
  {/if}
</div>

<style>
  .cc { position: relative; flex: 1; min-width: 0; min-height: 0; background: var(--cr-page-bg, #fff); container-type: inline-size; }
  .vw { position: absolute; inset: 0; }
  .owl :global(.vp) { filter: invert(.92) hue-rotate(180deg); background: #fff; }
  .owl :global(.vp img) { filter: invert(1) hue-rotate(180deg); }
  .st { position: absolute; left: 0; bottom: 0; z-index: 30; max-width: 60%; padding: 4px 10px; border-radius: 0 6px 0 0; background: var(--cr-status-bg, #f1f3f4); color: var(--cr-status-ink, #3c4043);
    border: 1px solid var(--cr-sep-soft, #dadce0); border-left: 0; border-bottom: 0; font: 12px/1.3 var(--cr-font, system-ui); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
</style>
