<!--
  Reader view: the article alone in a clean column, with the reader's own appearance controls
  (theme, font, size) and, in Safari, a table of contents. Links still work.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { readerOf, summaryOf, hostOf } from "./wk.svelte";

  interface Props { sim: Sim; variant?: "safari" | "gnome" | "orion"; onexit: () => void; showSummary?: boolean }
  let { sim, variant = "safari", onexit, showSummary = false }: Props = $props();

  type Look = { theme: string; font: string; size: number };
  // svelte-ignore state_referenced_locally
  let look = $state<Look>(sim.getState<Look>("reader", { theme: "auto", font: variant === "gnome" ? "sans" : "sys", size: 19 }));
  let fmt = $state(false);
  let scroller = $state<HTMLDivElement>();
  $effect(() => { sim.setState("reader", $state.snapshot(look)); });

  const art = $derived(readerOf(sim.page?.html ?? ""));
  const sum = $derived(showSummary ? summaryOf(sim.page?.html ?? "", 3) : []);
  const theme = $derived(look.theme === "auto" ? (sim.dark ? "night" : "white") : look.theme);
  const heads = $derived(art ? [...art.html.matchAll(/<h[23][^>]*>(.*?)<\/h[23]>/g)].map((m) => m[1].replace(/<[^>]+>/g, "")) : []);
  const FONTS = $derived<[string, string, string][]>(variant === "gnome"
    ? [["sans", "Sans", '"Adwaita Sans", Inter, Cantarell, sans-serif'], ["serif", "Serif", 'Georgia, "Tinos", serif']]
    : [["sys", "San Francisco", '-apple-system, BlinkMacSystemFont, Inter, sans-serif'], ["charter", "Charter", 'Charter, "Bitstream Charter", Georgia, serif'], ["georgia", "Georgia", 'Georgia, serif'], ["iowan", "Iowan", '"Iowan Old Style", Palatino, Georgia, serif'], ["ny", "New York", '"New York", ui-serif, Georgia, serif'], ["times", "Times New Roman", '"Times New Roman", Tinos, serif']]);
  const THEMES = $derived<[string, string, string][]>(variant === "gnome"
    ? [["white", "#ffffff", "#1e1e1e"], ["night", "#242424", "#ffffff"]]
    : [["white", "#ffffff", "#1d1d1f"], ["sepia", "#f8f1e3", "#4f321c"], ["gray", "#4a4a4d", "#e8e8e8"], ["night", "#121212", "#b0b0b0"]]);
  const cur = $derived(THEMES.find((t) => t[0] === theme) ?? THEMES[0]);
  const family = $derived((FONTS.find((f) => f[0] === look.font) ?? FONTS[0])[2]);

  function onclick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]");
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) { window.open(href, "_blank", "noopener"); return; }
    onexit();
    sim.go(href);
  }
  function jump(i: number) {
    const hs = scroller?.querySelectorAll(".rd-body h2, .rd-body h3");
    hs?.[i]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
</script>

<div class="rd rd-{variant}" style:--rd-bg={cur[1]} style:--rd-ink={cur[2]} style:--rd-font={family} style:--rd-size="{look.size}px" data-theme={theme}>
  {#if variant === "safari" && heads.length > 1}
    <nav class="rd-toc" aria-label={sim.t("Содержание", "Contents")}>
      <b>{sim.t("Содержание", "Contents")}</b>
      {#each heads as h, i (i)}<button onclick={() => jump(i)}>{h}</button>{/each}
    </nav>
  {/if}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="rd-scroll" bind:this={scroller} {onclick}>
    {#if art}
      <article class="rd-body" lang={sim.lang}>
        <p class="rd-meta">{hostOf(sim.url)} · {sim.t(`${art.minutes} мин чтения`, `${art.minutes} min read`)}</p>
        <h1>{art.title || sim.tab?.title}</h1>
        {#if sum.length}
          <div class="rd-sum"><b><Icon name="sparkle" size="14px" /> {sim.t("Кратко", "Summary")}</b>{#each sum as s, i (i)}<p>{s}</p>{/each}</div>
        {/if}
        {@html art.html}
      </article>
    {:else}
      <p class="rd-none">{sim.t("Для этой страницы режим чтения недоступен.", "Reader is not available for this page.")}</p>
    {/if}
  </div>
  <div class="rd-tools">
    <button class="rd-b" data-wkm-anchor onclick={() => (fmt = !fmt)} aria-expanded={fmt} aria-label={sim.t("Оформление", "Appearance")} title={sim.t("Оформление", "Appearance")}><span class="aa">A<small>A</small></span></button>
    <button class="rd-b" onclick={onexit} aria-label={sim.t("Выйти из режима чтения", "Hide Reader")} title={sim.t("Выйти из режима чтения", "Hide Reader")}><Icon name="x" size="15px" /></button>
    {#if fmt}
      <div class="rd-fmt" role="dialog" aria-label={sim.t("Оформление", "Appearance")}>
        <div class="rd-sz">
          <button onclick={() => (look.size = Math.max(14, look.size - 2))} aria-label={sim.t("Мельче", "Smaller")}><small>A</small></button>
          <button onclick={() => (look.size = Math.min(30, look.size + 2))} aria-label={sim.t("Крупнее", "Larger")}>A</button>
        </div>
        <div class="rd-th">
          {#each THEMES as t (t[0])}
            <button class:on={theme === t[0]} style:background={t[1]} style:color={t[2]} onclick={() => (look.theme = t[0])} aria-label={t[0]}>Aa</button>
          {/each}
        </div>
        <div class="rd-fonts">
          {#each FONTS as f (f[0])}
            <button class:on={look.font === f[0]} style:font-family={f[2]} onclick={() => (look.font = f[0])}>{f[1]}{#if look.font === f[0]}<Icon name="check" size="13px" />{/if}</button>
          {/each}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .rd { position: relative; height: 100%; display: flex; container-type: inline-size; background: var(--rd-bg); color: var(--rd-ink); transition: background .2s, color .2s; }
  .rd-scroll { flex: 1; min-width: 0; overflow: auto; padding: 48px 28px 80px; }
  .rd-body { max-width: 34em; margin: 0 auto; font: var(--rd-size)/1.6 var(--rd-font); }
  .rd-body :global(h1) { font: 700 1.75em/1.2 var(--rd-font); margin: .2em 0 .8em; letter-spacing: -.01em; }
  .rd-body :global(h2) { font: 700 1.25em/1.3 var(--rd-font); margin: 1.6em 0 .5em; }
  .rd-body :global(h3) { font: 600 1.05em/1.3 var(--rd-font); margin: 1.3em 0 .3em; }
  .rd-body :global(p), .rd-body :global(li), .rd-body :global(dd) { margin: 0 0 .9em; }
  .rd-body :global(a) { color: inherit; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); text-underline-offset: 2px; }
  .rd-body :global(ul), .rd-body :global(ol) { padding-left: 1.3em; }
  .rd-meta { font: 13px/1.3 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; opacity: .6; margin: 0; letter-spacing: .02em; }
  .rd-sum { border-radius: 14px; padding: 12px 16px; margin: 0 0 1.4em; background: color-mix(in srgb, #8e5cf7 12%, var(--rd-bg)); font-size: .88em; }
  .rd-sum b { display: flex; gap: 6px; align-items: center; font: 600 13px/1 -apple-system, Inter, system-ui, sans-serif; margin-bottom: 8px; color: #8e5cf7; }
  .rd-sum p { margin: 0 0 .4em; }
  .rd-none { text-align: center; margin-top: 30vh; font: 15px system-ui, sans-serif; opacity: .7; }
  .rd-toc { flex: none; width: 220px; padding: 56px 8px 20px 18px; overflow: auto; display: flex; flex-direction: column; gap: 2px; font: 13px/1.3 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; border-right: 1px solid color-mix(in srgb, currentColor 10%, transparent); }
  .rd-toc b { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; opacity: .55; margin-bottom: 6px; }
  .rd-toc button { text-align: left; border: 0; background: none; color: inherit; font: inherit; padding: 5px 8px; border-radius: 6px; cursor: pointer; opacity: .8; }
  .rd-toc button:hover { background: color-mix(in srgb, currentColor 8%, transparent); opacity: 1; }
  .rd-tools { position: absolute; top: 12px; right: 14px; display: flex; gap: 6px; }
  .rd-b { width: 34px; height: 30px; border-radius: 8px; border: 0; display: grid; place-items: center; background: color-mix(in srgb, currentColor 9%, transparent); color: inherit; cursor: pointer; }
  .rd-b:hover { background: color-mix(in srgb, currentColor 15%, transparent); }
  .aa { font: 600 15px/1 -apple-system, Inter, system-ui, sans-serif; } .aa small { font-size: 11px; }
  .rd-fmt { position: absolute; top: 38px; right: 0; width: 240px; padding: 10px; border-radius: 12px; background: var(--rd-bg); color: var(--rd-ink); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .2), 0 14px 34px -8px rgba(0, 0, 0, .4); display: grid; gap: 10px; z-index: 5; font: 13px/1.2 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; }
  .rd-sz { display: grid; grid-template-columns: 1fr 1fr; border-radius: 8px; overflow: hidden; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  .rd-sz button { height: 34px; border: 0; background: transparent; color: inherit; font: 600 18px/1 -apple-system, Inter, sans-serif; cursor: pointer; }
  .rd-sz button + button { border-left: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  .rd-sz small { font-size: 12px; }
  .rd-th { display: flex; gap: 8px; justify-content: center; }
  .rd-th button { width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(127, 127, 127, .4); font: 600 13px/1 Georgia, serif; cursor: pointer; }
  .rd-th button.on { box-shadow: 0 0 0 2px var(--rd-bg), 0 0 0 4px #0a84ff; }
  .rd-fonts { display: flex; flex-direction: column; }
  .rd-fonts button { display: flex; justify-content: space-between; align-items: center; border: 0; background: transparent; color: inherit; font-size: 15px; padding: 6px 8px; border-radius: 6px; cursor: pointer; text-align: left; }
  .rd-fonts button:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
  .rd-gnome .rd-b { border-radius: 50%; }
  .rd-gnome .rd-fmt { border-radius: 14px; font-family: "Adwaita Sans", Inter, Cantarell, sans-serif; }
  .rd-gnome .rd-th button.on { box-shadow: 0 0 0 2px var(--rd-bg), 0 0 0 4px #3584e4; }
  .rd-orion .rd-th button.on { box-shadow: 0 0 0 2px var(--rd-bg), 0 0 0 4px #5e5ce6; }
  @container (max-width: 700px) { .rd-toc { display: none; } .rd-scroll { padding: 52px 18px 80px; } }
</style>
