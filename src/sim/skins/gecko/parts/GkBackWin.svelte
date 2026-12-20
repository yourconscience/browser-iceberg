<!-- Another window of the same browser, behind the active one. Click it to bring it forward. -->
<script lang="ts">
  import type { Gk, Win } from "../gecko.svelte";
  import { isWeb } from "../gecko.svelte";
  import { display } from "$lib/sim.svelte";
  import GkFav from "./GkFav.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkStatic from "./GkStatic.svelte";
  let { gk, w, k }: { gk: Gk; w: Win; k: number } = $props();
  const t = $derived(w.tabs[w.ti]);
  const u = $derived(t?.h[t.i] ?? "");
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="gk-win inactive" class:bwp={w.priv} class:nrm={!w.priv} class:dark={gk.dark} style:left="{k * 26}px" style:top="{k * 30}px" onclick={() => gk.focusWindow(w.id)} title={gk.t("Перейти в это окно", "Switch to this window")}>
  <div class="gk-tbar">{#if w.priv}<span class="gk-privmask"><GkIcon n="mask" size="18px" /></span>{/if}<div class="gk-tabs">{#each w.tabs as x, i (x.id)}<div class="gk-tab" class:on={i === w.ti}><GkFav {gk} url={x.h[x.i] ?? ""} /><span class="tt">{gk.titleOf(x)}</span></div>{/each}</div></div>
  <div class="gk-nav"><span class="gk-tb"><GkIcon n="arrow-left" /></span><span class="gk-tb"><GkIcon n="arrow-right" /></span><span class="gk-tb"><GkIcon n="arrow-clockwise" /></span><div class="gk-url"><div class="gk-url-box"><div class="gk-url-row"><span class="gk-url-show">{isWeb(u) ? display(u, true) : u.startsWith("about:") ? u : ""}</span></div></div></div></div>
  <div class="gk-main"><div class="gk-content"><div class="gk-page"><GkStatic {gk} url={u} page={t?.page?.kind === "newtab" || u.startsWith("about:") ? null : t?.page} inert /></div></div></div>
</div>

<style>
  .bwp { --f-frame: #25003e; --f-frame-ink: #fbfbfe; --f-tool: #2b2a33; --f-ink: #fbfbfe; --f-tab: #42414d; --f-field: #1c1b22; --f-line: #0c0c0d; }
  .gk-url { display: flex; }
</style>
