<!-- A thing made by Neon Make: a timeline, a quiz or a fact sheet, usable here and saved as HTML. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { byId, nameOf, years, field } from "$lib/catalog";
  import type { AiBase } from "../shared/base.svelte";
  import { html, questions, type Made } from "./make";
  let { base, m, ondrop }: { base: AiBase; m: Made; ondrop: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  const bs = $derived(m.ids.map((i) => byId[i]).filter(Boolean).sort((a, b) => a.born - b.born));
  const now = new Date().getFullYear();
  const lo = $derived(Math.floor(Math.min(...bs.map((b) => b.born)) / 5) * 5), hi = now + 1;
  const pos = (y: number) => ((y - lo) / (hi - lo)) * 100;
  const qs = $derived(questions(bs, sim.lang, m.id));
  let got = $state<Record<number, number>>({});
  const right = $derived(qs.filter((q, i) => got[i] === q.ok).length);
  const COL = ["#8f7bff", "#43c6ee", "#f08a6b", "#35b98a", "#e26aa8", "#d6a52c", "#5b8def", "#9a7f6a"];
</script>

<div class="md"><div class="in">
  <header><div><small>Neon Make · {m.kind === "quiz" ? t("викторина", "quiz") : m.kind === "timeline" ? t("хронология", "timeline") : t("таблица", "fact sheet")}</small><h1>{m.title}</h1></div><button onclick={() => base.saveText(`neon-${m.kind}-${m.id}.html`, html(m, sim.lang), "wiki.ice/", m.title, "text/html")}><Icon name="download-simple" />{t("Скачать HTML", "Download HTML")}</button><button class="q" onclick={ondrop} aria-label={t("Удалить", "Delete")}><Icon name="trash" /></button></header>
  {#if m.kind === "timeline"}
    <div class="tl"><div class="ax">{#each Array(Math.ceil((hi - lo) / 5)) as _, k (k)}<i style:left="{pos(lo + k * 5)}%">{lo + k * 5}</i>{/each}</div>
      {#each bs as b, k (b.id)}<button class="bar" style:--c={COL[k % COL.length]} onclick={() => sim.newTab("wiki.ice/" + b.id)} title={b[sim.lang].h}><span style:left="{pos(b.born)}%" style:width="{Math.max(3, pos(b.died ?? now) - pos(b.born))}%"></span><b style:left="{Math.min(pos(b.born), 62)}%">{nameOf(b, sim.lang)} <em>{years(b)}</em></b></button>{/each}</div>
    <ol class="st">{#each bs as b (b.id)}<li><b>{b.born}</b><button onclick={() => sim.newTab("wiki.ice/" + b.id)}>{nameOf(b, sim.lang)}</button>{b[sim.lang].h}</li>{/each}</ol>
  {:else if m.kind === "quiz"}
    <p class="sc">{t(`Верно ${right} из ${qs.length}`, `${right} of ${qs.length} correct`)}{#if Object.keys(got).length === qs.length}<button onclick={() => (got = {})}>{t("Ещё раз", "Play again")}</button>{/if}</p>
    {#each qs as q, i (q.q)}<section><h3>{i + 1}. {q.q}</h3><div>{#each q.opts as o, k (o)}<button class:ok={got[i] != null && k === q.ok} class:no={got[i] === k && k !== q.ok} disabled={got[i] != null} onclick={() => (got[i] = k)}>{o}{#if got[i] != null && k === q.ok}<Icon name="check" />{:else if got[i] === k}<Icon name="x" />{/if}</button>{/each}</div>{#if got[i] != null}<button class="why" onclick={() => sim.newTab("wiki.ice/" + q.id)}><Icon name="book-open" />{t("Проверить в энциклопедии", "Check in the encyclopedia")}</button>{/if}</section>{/each}
  {:else}
    <div class="tw"><table><thead><tr><th>{t("Браузер", "Browser")}</th><th>{t("Годы", "Years")}</th><th>{t("Движок", "Engine")}</th><th>{t("Создатель", "Made by")}</th><th>{t("Платформы", "Platforms")}</th></tr></thead><tbody>{#each bs as b (b.id)}<tr><td><button onclick={() => sim.newTab("wiki.ice/" + b.id)}>{nameOf(b, sim.lang)}</button></td><td>{years(b)}</td><td>{field(b, "eng", sim.lang)}</td><td>{field(b, "by", sim.lang)}</td><td>{field(b, "os", sim.lang)}</td></tr>{/each}</tbody></table></div>
  {/if}
  <p class="how"><Icon name="info" />{t("Собрано по шаблону из статей wiki.ice, без нейросети.", "Built from a template and the articles of wiki.ice, no model involved.")}</p>
</div></div>

<style>
  .md { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); } .in { max-width: 860px; margin: 0 auto; padding: 32px 24px 60px; } button { font: inherit; color: inherit; cursor: pointer; }
  header { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 8px; margin-bottom: 26px; } header div { flex: 1; min-width: 240px; } small { color: var(--ai-muted); } h1 { margin: 4px 0 0; font-size: 28px; line-height: 1.15; font-weight: 650; letter-spacing: -.02em; } header button { display: inline-flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--ai-chip); } header .q { color: var(--ai-muted); }
  .tl { position: relative; padding: 26px 0 6px; } .ax { position: absolute; inset: 0; } .ax i { position: absolute; top: 0; bottom: 0; padding-left: 5px; border-left: 1px solid var(--ai-line); font-style: normal; font-size: 11.5px; color: var(--ai-muted); } .bar { position: relative; display: block; width: 100%; height: 46px; border: 0; background: none; } .bar span { position: absolute; bottom: 5px; height: 10px; border-radius: 6px; background: var(--c); transition: height .12s; } .bar:hover span { height: 15px; } .bar b { position: absolute; top: 5px; font-weight: 600; white-space: nowrap; } em { font-style: normal; font-weight: 400; color: var(--ai-muted); }
  .st { list-style: none; margin: 26px 0 0; padding: 0; display: grid; gap: 9px; line-height: 1.45; } .st b { display: inline-block; width: 48px; } .st button, td button { padding: 0; margin-right: 8px; border: 0; background: none; color: var(--ai-acc); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; text-align: left; }
  .sc { display: flex; align-items: center; gap: 12px; font-size: 15px; font-weight: 600; } .sc button { min-height: 32px; padding: 0 13px; border: 0; border-radius: 9px; background: var(--ai-acc); color: var(--ai-acc-ink); } section { padding: 16px 18px; margin-bottom: 10px; border-radius: 16px; background: var(--ai-card); } h3 { margin: 0 0 11px; font-size: 15.5px; } section div { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; } section div button { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 42px; padding: 6px 14px; border: 1px solid var(--ai-line); border-radius: 11px; background: var(--ai-pop); text-align: left; } section div button:hover:not(:disabled) { border-color: var(--ai-acc); } section div button:disabled { cursor: default; opacity: .6; } .ok { background: #1f9d6b !important; color: #fff; opacity: 1 !important; border-color: transparent !important; } .no { background: #d2455a !important; color: #fff; opacity: 1 !important; border-color: transparent !important; } .why { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; margin-top: 8px; padding: 0; border: 0; background: none; color: var(--ai-acc); }
  .tw { overflow-x: auto; border: 1px solid var(--ai-line); border-radius: 14px; } table { width: 100%; border-collapse: collapse; } th, td { padding: 11px 13px; text-align: left; border-bottom: 1px solid var(--ai-line); vertical-align: top; } th { background: var(--ai-card); } tr:last-child td { border: 0; } .how { display: flex; align-items: center; gap: 7px; margin-top: 26px; color: var(--ai-muted); }
</style>
