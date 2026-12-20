<!--
  A tab that is visible but not active (split screen, tiling, dual tab): its page drawn read-only with
  the same stylesheet as the Viewport. A click activates the tab; a click on a link also follows it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";

  interface Props {
    sim: Sim;
    i: number;
    ua?: string;
    /** Activate the tab; href is the link that was clicked, if any. */
    onpick: (href: string | null) => void;
    /** Drawn instead of the page for the browser's own pages (new tab, settings). */
    special?: Snippet<[number]>;
    class?: string;
  }
  let { sim, i, ua = "modern", onpick, special, class: cls = "" }: Props = $props();
  const t = $derived(sim.tabs[i]);
  const u = $derived(t ? t.h[t.i] ?? "" : "");
  const caps = $derived(sim.caps);
  const classes = $derived(["pr", "ua-" + ua, ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "));
  const own = $derived(u === "newtab" || u.startsWith("about:"));

  function noImages(node: HTMLElement, on: boolean) {
    const run = (off: boolean) => { if (off) node.querySelectorAll("img").forEach((im) => im.replaceWith(Object.assign(document.createElement("span"), { className: "img-alt", textContent: im.alt || "[IMAGE]" }))); };
    run(!on);
    return { update: (v: boolean) => run(!v) };
  }
  function onclick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]");
    if (a) {
      const href = a.getAttribute("href")!;
      if (/^https?:/.test(href)) return;
      e.preventDefault();
      onpick(href);
    } else onpick(null);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="tile {cls}" {onclick}>
  {#if t?.busy && !t.page}
    <div class="tl-load"><span class="spin"></span></div>
  {:else if own && special}
    <div class="tl-own">{@render special(i)}</div>
    <button class="tl-catch" aria-label={sim.t("Сделать вкладку активной", "Activate this tab")}></button>
  {:else if t?.page}
    <div class={classes} lang={sim.lang} use:noImages={!!caps.img} style:zoom={sim.zoom === 1 ? null : sim.zoom}>{@html t.page.html}</div>
  {:else}
    <div class="tl-load"><Icon name="browser" size="40px" /></div>
  {/if}
</div>

<style>
  .tile { position: relative; height: 100%; overflow: auto; background: #fff; cursor: default; }
  .tl-own { height: 100%; pointer-events: none; }
  .tl-catch { position: absolute; inset: 0; border: 0; background: transparent; cursor: pointer; }
  .tl-load { height: 100%; display: grid; place-items: center; color: #999; }
  .spin { width: 22px; height: 22px; border-radius: 50%; border: 3px solid rgba(0, 0, 0, .1); border-top-color: var(--k-acc, #0f6cbd); animation: dx-spin .7s linear infinite; }
</style>
