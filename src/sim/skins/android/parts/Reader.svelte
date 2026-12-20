<!-- Reading mode for phones: the page as clean text with size, font and paper colour in a bottom bar. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { readPage, hostOf } from "$sim/skins/distinct/kit";
  import { Persist, type Mob } from "./mob.svelte";
  let { m, name, dark = false }: { m: Mob<any>; name?: string; dark?: boolean } = $props();
  const sim = $derived(m.sim);
  // svelte-ignore state_referenced_locally
  const opt = new Persist(m.sim, "mreader", { size: 19, font: "sans" as "sans" | "serif" | "mono", paper: "auto" as "auto" | "white" | "sepia" | "dark" });
  let tools = $state(true);
  const o = $derived(readPage(sim));
  const words = $derived(o.blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0));
  const paper = $derived(opt.v.paper === "auto" ? (dark ? "dark" : "white") : opt.v.paper);
  const FONTS = [["sans", "Aa", "Sans"], ["serif", "Aa", "Serif"], ["mono", "Aa", "Mono"]] as const;
  const PAPERS = [["white", "#fff", "#1b1b1b"], ["sepia", "#f5ecd9", "#4a3a27"], ["dark", "#1c1d20", "#e4e6ea"]] as const;
</script>

<div class="rd p-{paper} f-{opt.v.font}">
  <div class="ra" onscrollcapture={() => {}}>
    <p class="by">{name ?? m.t("Режим чтения", "Reading mode")} · {hostOf(m.url)} · {m.t(`${Math.max(1, Math.round(words / 200))} мин`, `${Math.max(1, Math.round(words / 200))} min`)}</p>
    <article class="an-text" style:font-size="{opt.v.size}px">
      {#each o.blocks as b, i (i)}
        {#if b.tag === "h1"}<h1>{b.text}</h1>{:else if b.tag === "h2" || b.tag === "h3"}<h2>{b.text}</h2>{:else if b.tag === "li" || b.tag === "dd"}<p class="li">{b.text}</p>{:else}<p>{b.text}</p>{/if}
      {/each}
    </article>
    {#if o.links.length}
      <p class="by">{m.t("Ссылки из статьи", "Links in this article")}</p>
      <div class="lk">{#each o.links.slice(0, 12) as l (l.href)}<button onclick={() => { m.reader = null; sim.go(l.href); }}>{l.text}</button>{/each}</div>
    {/if}
  </div>
  <div class="rt" class:shut={!tools}>
    <button class="hd" onclick={() => (tools = !tools)} aria-expanded={tools} aria-label={m.t("Настройки текста", "Text settings")}><Icon name={tools ? "caret-down" : "text-aa"} /></button>
    {#if tools}
      <div class="g">
        <button disabled={opt.v.size <= 14} onclick={() => opt.patch({ size: opt.v.size - 1 })} aria-label={m.t("Мельче", "Smaller")}><small>A</small></button>
        <span>{opt.v.size}</span>
        <button disabled={opt.v.size >= 32} onclick={() => opt.patch({ size: opt.v.size + 1 })} aria-label={m.t("Крупнее", "Larger")}><b>A</b></button>
      </div>
      <div class="g">{#each FONTS as [k, t, n] (k)}<button class="ft-{k}" class:on={opt.v.font === k} onclick={() => opt.patch({ font: k })} aria-label={n} aria-pressed={opt.v.font === k}>{t}</button>{/each}</div>
      <div class="g">{#each PAPERS as [k, bg, ink] (k)}<button class="pp" class:on={paper === k} style:background={bg} style:color={ink} onclick={() => opt.patch({ paper: k })} aria-label={m.t({ white: "Белая бумага", sepia: "Сепия", dark: "Тёмная бумага" }[k], { white: "White paper", sepia: "Sepia", dark: "Dark paper" }[k])}></button>{/each}</div>
    {/if}
    <button class="hd" onclick={() => (m.reader = null)} aria-label={m.t("Выйти из режима чтения", "Exit reading mode")}><Icon name="x" /></button>
  </div>
</div>

<style>
  .rd { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--pb); color: var(--pi); --pb: #fff; --pi: #1b1b1b; animation: an-fade .2s; }
  .p-sepia { --pb: #f5ecd9; --pi: #4a3a27; } .p-dark { --pb: #1c1d20; --pi: #e4e6ea; }
  .ra { flex: 1; min-height: 0; overflow: auto; padding: 22px 22px 100px; }
  .f-serif article { font-family: Georgia, "Tinos", "Times New Roman", serif; } .f-mono article { font-family: var(--font-m); }
  article { line-height: 1.6; }
  h1 { font-size: 1.5em; line-height: 1.2; margin: .2em 0 .7em; } h2 { font-size: 1.15em; margin: 1.3em 0 .4em; } article p { margin: 0 0 .85em; }
  .li { padding-left: 1em; position: relative; } .li::before { content: ""; position: absolute; left: .1em; top: .65em; width: .3em; height: .3em; border-radius: 50%; background: currentColor; opacity: .55; }
  .by { font-size: 13px; opacity: .65; margin: 0 0 8px; }
  .lk { display: flex; flex-wrap: wrap; gap: 8px; }
  .lk button { border: 1px solid color-mix(in srgb, currentColor 25%, transparent); background: transparent; border-radius: 20px; padding: 8px 14px; min-height: 40px; font-size: 14px; }
  .rt { position: absolute; left: 50%; bottom: var(--rd-b, calc(var(--nb) + 8px)); transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 28px; background: color-mix(in srgb, var(--pi) 12%, var(--pb)); box-shadow: 0 6px 24px -6px rgba(0, 0, 0, .4); }
  .rt button { border: 0; background: transparent; min-width: 34px; height: 44px; border-radius: 22px; padding: 0 5px; font-size: 18px; display: grid; place-items: center; }
  .rt button:disabled { opacity: .3; }
  .rt small { font-size: 14px; } .rt b { font-size: 21px; }
  .hd { width: 42px; font-size: 20px !important; }
  .g { display: flex; align-items: center; padding: 0 3px; border-left: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
  .g span { font-size: 13px; min-width: 18px; text-align: center; }
  .g .on { background: color-mix(in srgb, currentColor 16%, transparent); }
  .ft-serif { font-family: Georgia, serif; } .ft-mono { font-family: var(--font-m); font-size: 15px !important; }
  .g .pp { width: 26px; min-width: 26px; height: 26px; border: 1px solid color-mix(in srgb, var(--pi) 40%, transparent); margin: 0 3px; }
  .g .pp.on { box-shadow: 0 0 0 2px var(--pb), 0 0 0 4px var(--a-acc); }
</style>
