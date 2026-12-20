<!--
  A page of the .ice web drawn without the live viewport: background windows, split view panes,
  Glance previews, sidebar web panels, print preview. Links call onnav; with no page given it
  loads the URL itself.
-->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import type { Page } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import { load } from "$lib/web/web.js";
  import { mark } from "$lib/icons.js";
  interface Props { gk: Gk; url: string; page?: Page | null; scale?: number; inert?: boolean; onnav?: (url: string) => void; ua?: string; onpick?: () => void }
  let { gk, url, page = undefined, scale = 1, inert = false, onnav, ua = "modern", onpick }: Props = $props();
  const sim = gk.sim;

  const caps = $derived(sim.caps);
  const shown = $derived.by((): Page | null => {
    if (page !== undefined) return page;
    if (!url || url === "newtab" || url.startsWith("about:")) return null;
    return load(url.replace(/^view-source:/, ""), { b: gk.b, lang: sim.pageLang ?? sim.lang, caps, sim: gk.b.sim }) as Page;
  });
  const cls = $derived(["pr", "ua-" + ua, ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "));
  let root = $state<HTMLDivElement>();

  $effect(() => {
    shown;
    if (!root || caps.img) return;
    root.querySelectorAll("img").forEach((i) => i.replaceWith(Object.assign(document.createElement("span"), { className: "img-alt", textContent: i.alt || "[IMAGE]" })));
  });

  // The script on the test page (a clock) runs in live panes too.
  $effect(() => {
    if (shown?.js !== "clock" || !caps.js || inert || !root) return;
    const tick = () => root?.querySelectorAll<HTMLElement>("[data-clock]").forEach((n) => (n.textContent = new Date().toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB")));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  });

  function onclick(e: MouseEvent) {
    onpick?.();
    const a = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; return; }
    e.preventDefault();
    if (inert) return;
    onnav?.(normalize(href) ?? href);
  }
  function onsubmit(e: SubmitEvent) {
    e.preventDefault();
    if (inert) return;
    const f = e.target as HTMLFormElement;
    const q = new URLSearchParams(new FormData(f) as any).toString();
    onnav?.((f.getAttribute("action") || url) + (q ? "?" + q : ""));
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="gk-static" class:inert {onclick} {onsubmit}>
  {#if shown}
    <div class="gk-static-in" style:width={scale === 1 ? null : `${100 / scale}%`} style:transform={scale === 1 ? null : `scale(${scale})`}>
      <div class={cls} bind:this={root} lang={sim.lang}>{@html shown.html}</div>
    </div>
  {:else}
    <div class="gk-static-empty">{@html mark(gk.b)}</div>
  {/if}
</div>

<style>
  .gk-static { position: relative; width: 100%; height: 100%; overflow: auto; background: #fff; }
  .gk-static.inert { overflow: hidden; }
  .gk-static-in { transform-origin: 0 0; min-height: 100%; }
  .gk-static-in > :global(.pr) { min-height: 100%; }
  .gk-static-empty { height: 100%; display: grid; place-items: center; background: var(--f-content, #f9f9fb); }
  .gk-static-empty :global(.mk) { --s: 56px; opacity: .85; }
</style>
