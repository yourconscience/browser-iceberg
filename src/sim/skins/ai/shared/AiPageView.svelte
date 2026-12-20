<!--
  A page of the .ice web drawn outside the active tab: the second pane of a split view, a Peek
  preview, Little Arc. Same stylesheet classes as the Viewport; links and forms report back.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";

  interface Props {
    sim: Sim;
    page: Page | null;
    ua?: string;
    /** A link was followed; shift = the user held Shift (Peek). */
    onlink: (url: string, shift: boolean) => void;
    onfocus?: () => void;
  }
  let { sim, page, ua = "modern", onlink, onfocus }: Props = $props();
  const caps = $derived(sim.caps);
  const classes = $derived(["pr", "ua-" + ua, ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "));
  let scroller: HTMLDivElement;
  $effect(() => { page; if (scroller) scroller.scrollTop = 0; });

  function onclick(e: MouseEvent) {
    onfocus?.();
    const a = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; return; }
    e.preventDefault();
    const u = normalize(href);
    if (u) onlink(u, e.shiftKey);
  }
  function onsubmit(e: SubmitEvent) {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    // An empty search box: put the cursor in it instead of loading nothing.
    const box = f.querySelector<HTMLInputElement>('input[name="q"]');
    if (box && !box.value.trim()) { box.focus(); return; }
    const q = new URLSearchParams(new FormData(f) as any).toString();
    const u = normalize((f.getAttribute("action") || "") + (q ? "?" + q : ""));
    if (u) onlink(u, false);
  }
  function onpointerover(e: PointerEvent) {
    const a = (e.target as Element).closest?.("a[href]");
    if (a) { const h = a.getAttribute("href")!; sim.status = /^https?:/.test(h) ? h : display(normalize(h) || h, true); }
  }
  function onpointerout(e: PointerEvent) { if ((e.target as Element).closest?.("a[href]")) sim.status = ""; }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="aipv" bind:this={scroller} {onclick} {onsubmit} {onpointerover} {onpointerout}>
  <div class={classes} lang={sim.lang}>{@html page?.html ?? ""}</div>
</div>

<style>
  .aipv { position: relative; height: 100%; overflow: auto; overscroll-behavior: contain; background: #fff; }
</style>
