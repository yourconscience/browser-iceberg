<!--
  "Browse for Me": reads up to six pages of the .ice index one by one, then lays out one page from
  them. Every sentence is quoted from a page that is listed under Dive Deeper; no model is involved.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { answerIndex, searchIx } from "$sim/skins/ai/shared/brain";
  import AiAnswer from "$sim/skins/ai/shared/AiAnswer.svelte";
  import IosFav from "./IosFav.svelte";
  interface Props { sim: Sim; q: string; fresh: boolean; onready: () => void; onopen: (u: string) => void; onask: (q: string) => void }
  let { sim, q, fresh, onready, onopen, onask }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const docs = $derived(searchIx(q, sim.lang, 6));
  const a = $derived(answerIndex(q, sim.lang, true));
  // svelte-ignore state_referenced_locally
  let step = $state(fresh && !prefs.reducedMotion ? 0 : 99);
  const reading = $derived(step <= docs.length);
  $effect(() => {
    if (!reading) { onready(); return; }
    const t = setTimeout(() => step++, step === 0 ? 500 : 330);
    return () => clearTimeout(t);
  });
  const pics = $derived(docs.filter((d) => d.b).slice(0, 4));
  const secs = $derived(docs.slice(0, 5).map((d) => ({ d, pts: d.sents.filter((s) => s !== d.lead).slice(0, 3), facts: d.facts.slice(0, 3) })));
</script>

{#if reading}
  <div class="rd" role="status">
    <div class="orb"></div>
    <h2>{q}</h2>
    <p>{step === 0 ? T("Ищу страницы", "Looking for pages") : T(`Читаю страницу ${Math.min(step, docs.length)} из ${docs.length}`, `Reading page ${Math.min(step, docs.length)} of ${docs.length}`)}</p>
    <ul>{#each docs.slice(0, step) as d, i (d.url)}<li class:cur={i === step - 1}><IosFav url={d.url} size={26} /><span>{d.title}</span>{#if i < step - 1}<Icon name="check" size="16px" />{/if}</li>{/each}</ul>
  </div>
{:else}
  <div class="bp">
    <small class="tag"><Icon name="sparkle" size="15px" /> {T(`Страница собрана из ${docs.length}`, `Built from ${docs.length} ${docs.length === 1 ? "page" : "pages"}`)}</small>
    <h1>{q}</h1>
    {#if pics.length}<div class="pics n{pics.length}">{#each pics as p (p.url)}<button onclick={() => onopen(p.url)} style:background={p.b?.mk[0]} style:color={p.b?.mk[1]} aria-label={p.title}>{p.b?.mk[2]}</button>{/each}</div>{/if}
    <section class="main"><AiAnswer {a} sources={false} oncite={(c) => onopen(c.url)} onlink={onopen} onfollow={onask} /></section>
    {#each secs as s (s.d.url)}
      <section><h2>{s.d.title}</h2>
        {#if s.pts.length}<ul>{#each s.pts as p (p)}<li>{p}</li>{/each}</ul>{:else}<p>{s.d.lead}</p>{/if}
        {#if s.facts.length}<dl>{#each s.facts as [k, v] (k)}<dt>{k}</dt><dd>{v}</dd>{/each}</dl>{/if}
        <button class="src" onclick={() => onopen(s.d.url)}><IosFav url={s.d.url} size={18} /> {s.d.url}</button></section>
    {/each}
    {#if docs.length}<h3>{T("Копнуть глубже", "Dive Deeper")}</h3>
      <div class="deep">{#each docs as d (d.url)}<button onclick={() => onopen(d.url)}><IosFav url={d.url} size={40} /><span><b>{d.title}</b><small>{d.lead}</small></span><Icon name="arrow-right" size="18px" /></button>{/each}</div>{/if}
  </div>
{/if}

<style>
  .rd, .bp { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; padding: calc(var(--ios-top) + 20px) 20px calc(var(--ios-bottom) + 100px); background: var(--a-bg); }
  .rd { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: linear-gradient(170deg, #ffe3ee, #e3dcff 55%, #d3e4ff); color: #1b1a2b; } :global(.i26.dark) .rd { background: linear-gradient(170deg, #3a1f33, #231f4a 55%, #14233f); color: #fff; }
  .orb { width: 92px; height: 92px; border-radius: 50%; background: conic-gradient(#ff5f8f, #ffb06a, #7a6bff, #3139fb, #ff5f8f); filter: blur(5px); animation: sp 1.5s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .rd h2 { margin: 26px 10px 4px; font: 700 26px/1.2 var(--ios-font); letter-spacing: -.02em; } .rd p { margin: 0 0 18px; opacity: .7; } .rd ul { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; gap: 8px; min-height: 230px; align-content: start; } .rd li { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 16px; background: rgba(255, 255, 255, .5); font-size: 15px; opacity: .65; animation: li .25s; } :global(.i26.dark) .rd li { background: rgba(255, 255, 255, .12); } .rd li.cur { opacity: 1; } .rd li span { flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } @keyframes li { from { opacity: 0; transform: translateY(8px); } }
  .tag { display: flex; align-items: center; gap: 6px; color: var(--c-blue); font-weight: 600; font-size: 13px; } h1 { margin: 8px 0 16px; font: 750 34px/1.08 var(--ios-font); letter-spacing: -.035em; overflow-wrap: anywhere; } h1::first-letter { text-transform: uppercase; }
  .pics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 18px; border-radius: 22px; overflow: hidden; } .pics.n1 { grid-template-columns: 1fr; } .pics.n2 { grid-template-columns: 1fr 1fr; } .pics.n3 { grid-template-columns: 1fr 1fr 1fr; } .pics button { height: 132px; border: 0; font: 800 34px/1 var(--ios-font); }
  section { margin-bottom: 14px; padding: 18px; border-radius: 24px; background: var(--a-card); font-size: 16px; line-height: 1.45; user-select: text; -webkit-user-select: text; } .main { --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-muted: var(--c-ink2); } section h2 { margin: 0 0 8px; font: 700 20px/1.2 var(--ios-font); letter-spacing: -.02em; } section ul { margin: 0; padding-left: 18px; } section li { margin: 6px 0; } section p { margin: 0; } dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 12px 0 0; padding-top: 12px; border-top: .5px solid var(--c-sep); font-size: 14px; } dt { color: var(--c-ink2); } dd { margin: 0; }
  .src { display: flex; align-items: center; gap: 8px; min-height: 42px; margin: 8px 0 -10px; padding: 0; border: 0; background: none; color: var(--c-ink2) !important; font-size: 13px !important; } h3 { margin: 24px 4px 10px; font: 700 22px/1.2 var(--ios-font); letter-spacing: -.02em; }
  .deep { border-radius: 24px; overflow: hidden; background: var(--a-card); } .deep button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 66px; padding: 10px 14px; border: 0; background: none; text-align: left; } .deep button + button { border-top: .5px solid var(--c-sep); } .deep span { flex: 1; min-width: 0; } .deep b, .deep small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .deep b { font-size: 15px; font-weight: 600; } .deep small { font-size: 13px; color: var(--c-ink2); }
</style>
