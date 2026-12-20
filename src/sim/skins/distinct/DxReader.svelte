<!--
  Reader mode (Edge Immersive Reader, Vivaldi Reader View, Brave Speedreader): the open page as
  clean text, with text size, font, page colour and read aloud (highlights each block in turn).
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { readPage, hostOf } from "./kit";
  import { Persist } from "./store.svelte";

  interface Props { sim: Sim; name: string; onexit: () => void; class?: string }
  let { sim, name, onexit, class: cls = "" }: Props = $props();

  // svelte-ignore state_referenced_locally
  const opt = new Persist(sim, "reader", { size: 20, serif: false, theme: "light" as "light" | "sepia" | "dark" | "night", wide: false });
  const o = $derived(readPage(sim));
  const words = $derived(o.blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0));
  let speaking = $state(-1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let host: HTMLDivElement;

  function stop() { clearTimeout(timer); speaking = -1; try { speechSynthesis?.cancel(); } catch { /* none */ } }
  function step(i: number) {
    if (i >= o.blocks.length) { stop(); return; }
    speaking = i;
    host?.querySelector(`[data-b="${i}"]`)?.scrollIntoView({ block: "center", behavior: prefs.reducedMotion ? "auto" : "smooth" });
    const text = o.blocks[i].text;
    const ms = Math.max(900, text.split(/\s+/).length * 330);
    if (prefs.sound && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = (sim.pageLang ?? sim.lang) === "ru" ? "ru-RU" : "en-GB";
      u.onend = () => { if (speaking === i) step(i + 1); };
      speechSynthesis.speak(u);
    } else timer = setTimeout(() => step(i + 1), ms);
  }
  $effect(() => { sim.page; return stop; });
  const THEMES = [["light", "#ffffff", "#1b1b1b"], ["sepia", "#f4ecd8", "#4b3a26"], ["dark", "#1f1f1f", "#e8e8e8"], ["night", "#0b1a2b", "#c9d7e6"]] as const;
</script>

<div class="rd rd-{opt.v.theme} {cls}" bind:this={host}>
  <div class="rd-bar">
    <b class="rd-name"><Icon name="book-open-text" />{name}</b>
    <span class="sp"></span>
    <div class="grp" role="group" aria-label={sim.t("Размер текста", "Text size")}>
      <button aria-label={sim.t("Мельче", "Smaller text")} disabled={opt.v.size <= 14} onclick={() => opt.patch({ size: opt.v.size - 2 })}><small>A</small></button>
      <span class="val">{opt.v.size}</span>
      <button aria-label={sim.t("Крупнее", "Larger text")} disabled={opt.v.size >= 34} onclick={() => opt.patch({ size: opt.v.size + 2 })}><b>A</b></button>
    </div>
    <button class="tg" class:on={opt.v.serif} aria-pressed={opt.v.serif} onclick={() => opt.patch({ serif: !opt.v.serif })} title={sim.t("Шрифт с засечками", "Serif font")}><span class="ser">Aa</span></button>
    <button class="tg" class:on={opt.v.wide} aria-pressed={opt.v.wide} onclick={() => opt.patch({ wide: !opt.v.wide })} title={sim.t("Широкая колонка", "Wide column")}><Icon name="arrows-out" /></button>
    <div class="grp sw" role="radiogroup" aria-label={sim.t("Цвет страницы", "Page colour")}>
      {#each THEMES as [k, bg, ink] (k)}
        <button role="radio" aria-checked={opt.v.theme === k} aria-label={k} class:on={opt.v.theme === k} style:background={bg} style:color={ink} onclick={() => opt.patch({ theme: k })}>A</button>
      {/each}
    </div>
    <button class="tg rd-say" class:on={speaking >= 0} onclick={() => (speaking >= 0 ? stop() : step(0))}>
      <Icon name={speaking >= 0 ? "pause" : "play"} /><span>{speaking >= 0 ? sim.t("Пауза", "Pause") : sim.t("Читать вслух", "Read aloud")}</span>
    </button>
    <button class="tg" onclick={() => { stop(); onexit(); }} title={sim.t("Выйти из режима чтения", "Exit reader")} aria-label={sim.t("Выйти из режима чтения", "Exit reader")}><Icon name="x" /></button>
  </div>
  <article class="rd-a" class:serif={opt.v.serif} class:wide={opt.v.wide} style:font-size="{opt.v.size}px">
    <p class="rd-meta">{hostOf(sim.url)} · {sim.t(`${Math.max(1, Math.round(words / 200))} мин чтения`, `${Math.max(1, Math.round(words / 200))} min read`)}</p>
    {#each o.blocks as bl, i (i)}
      {#if bl.tag === "h1"}<h1 data-b={i} class:say={speaking === i}>{bl.text}</h1>
      {:else if bl.tag === "h2" || bl.tag === "h3"}<h2 data-b={i} class:say={speaking === i}>{bl.text}</h2>
      {:else if bl.tag === "li" || bl.tag === "dd"}<p data-b={i} class="li" class:say={speaking === i}>{bl.text}</p>
      {:else}<p data-b={i} class:say={speaking === i}>{bl.text}</p>{/if}
    {/each}
    {#if o.links.length}
      <h2 class="rd-links-h">{sim.t("Ссылки из статьи", "Links in this article")}</h2>
      <p class="rd-links">{#each o.links.slice(0, 16) as l, i (i)}<button onclick={() => { stop(); onexit(); sim.go(l.href); }}>{l.text}</button>{/each}</p>
    {/if}
  </article>
</div>

<style>
  .rd { height: 100%; overflow: auto; background: var(--rd-bg); color: var(--rd-ink); --rd-bg: #fff; --rd-ink: #1b1b1b; --rd-line: rgba(0, 0, 0, .1); --rd-hl: #fff3a8; }
  .rd-sepia { --rd-bg: #f4ecd8; --rd-ink: #4b3a26; --rd-line: rgba(75, 58, 38, .18); --rd-hl: #f0d98c; }
  .rd-dark { --rd-bg: #1f1f1f; --rd-ink: #e8e8e8; --rd-line: rgba(255, 255, 255, .12); --rd-hl: #5a4b12; }
  .rd-night { --rd-bg: #0b1a2b; --rd-ink: #c9d7e6; --rd-line: rgba(255, 255, 255, .12); --rd-hl: #24476e; }
  .rd-bar { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 8px 14px; background: var(--rd-bg); border-bottom: 1px solid var(--rd-line); font-size: 13px; }
  .rd-name { display: flex; align-items: center; gap: 8px; font-weight: 600; }
  .sp { flex: 1; }
  .grp { display: flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid var(--rd-line); border-radius: 999px; }
  .grp button, .tg { min-width: 32px; height: 32px; padding: 0 8px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; font-size: 14px; }
  .grp button:hover, .tg:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
  .grp button:disabled { opacity: .35; }
  .tg.on { background: color-mix(in srgb, currentColor 14%, transparent); }
  .val { min-width: 22px; text-align: center; font-variant-numeric: tabular-nums; font-size: 12px; }
  .ser { font-family: Georgia, "Tinos", serif; font-size: 15px; }
  .sw button { width: 28px; min-width: 28px; height: 28px; padding: 0; border: 1px solid var(--rd-line); font-weight: 700; }
  .sw button.on { box-shadow: 0 0 0 2px var(--k-acc, #0f6cbd); }
  .rd-a { max-width: 680px; margin: 0 auto; padding: 28px 24px 80px; line-height: 1.7; font-family: var(--dx-win, system-ui); }
  .rd-a.wide { max-width: 920px; }
  .rd-a.serif { font-family: Georgia, "Tinos", "Times New Roman", serif; }
  .rd-meta { font-size: .7em; opacity: .65; margin: 0 0 6px; }
  h1 { font-size: 1.75em; line-height: 1.2; margin: 0 0 .6em; }
  h2 { font-size: 1.2em; margin: 1.4em 0 .4em; }
  p { margin: 0 0 .9em; }
  .li { padding-left: 1.1em; position: relative; }
  .li::before { content: ""; position: absolute; left: .2em; top: .75em; width: .32em; height: .32em; border-radius: 50%; background: currentColor; opacity: .6; }
  .say { background: var(--rd-hl); border-radius: 4px; box-shadow: 0 0 0 4px var(--rd-hl); }
  .rd-links { display: flex; flex-wrap: wrap; gap: 8px; }
  .rd-links button { border: 1px solid var(--rd-line); background: transparent; color: inherit; border-radius: 999px; padding: 4px 12px; font-size: .7em; cursor: pointer; }
  @media (max-width: 600px) { .rd-say span { display: none; } }
</style>
