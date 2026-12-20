<!--
  A thread of Comet's answer engine: every question is a heading with three views: the answer with
  numbered citations, its sources, and the steps that produced it. Also used in the side panel.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import AiAnswer from "../shared/AiAnswer.svelte";
  import AiRun from "../shared/AiRun.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { words, type Cite } from "../shared/brain";
  import { plain, type Msg } from "../shared/util";
  import type { AiBase, Thread } from "../shared/base.svelte";

  interface Props { base: AiBase; th: Thread; small?: boolean; onask: (q: string) => void; onrewrite: (q: string, deep: boolean, at: number) => void }
  let { base, th, small = false, onask, onrewrite }: Props = $props();
  // svelte-ignore state_referenced_locally
  const t = base.t, sim = base.sim;
  let views = $state<Record<number, "a" | "s" | "t">>({});
  let votes = $state<Record<number, 1 | -1 | 0>>({});
  let box = $state<HTMLElement>();
  const pairs = $derived.by(() => {
    const out: { q: Msg; a?: Msg }[] = [];
    for (const m of th.msgs) { if (m.who === "me") out.push({ q: m }); else if (out.length) out[out.length - 1].a = m; }
    return out;
  });
  $effect(() => {
    const n = pairs.length;
    if (n < 2) return;
    queueMicrotask(() => { const sc = box?.parentElement, el = box?.children[n - 1]; if (sc && el) sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 10, behavior: "smooth" }); });
  });
  const pagesOf = (m: Msg) => { const seen = new Map<string, Cite>(); for (const c of m.a?.cites ?? []) if (!seen.has(c.url)) seen.set(c.url, c); return [...seen.values()]; };
  function steps(p: { q: Msg; a?: Msg }): string[] {
    if (p.a?.run) return p.a.run.steps.map((s) => s.t);
    const pages = p.a ? pagesOf(p.a) : [], n = p.a?.a?.cites.length ?? 0;
    return p.q.ctx?.length
      ? [t(`Открыл вкладки: ${p.q.ctx.join(", ")}`, `Opened the tabs: ${p.q.ctx.join(", ")}`), t("Разобрал заголовки, абзацы, таблицы и ссылки", "Took apart headings, paragraphs, tables and links"), t(`Выбрал мест: ${n}, на каждое поставил ссылку`, `Picked ${n} places and cited each one`)]
      : [t(`Искал в индексе .ice: ${words(p.q.text ?? "").join(", ") || p.q.text}`, `Searched the .ice index for: ${words(p.q.text ?? "").join(", ") || p.q.text}`), ...pages.map((c) => t(`Прочитал «${c.title}»`, `Read “${c.title}”`)), t("Взял подходящие предложения как есть", "Quoted the matching sentences as they are")];
  }
  const name = (s: string) => (s.toLowerCase().replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "answer") + ".md";
</script>

<div class="ca" class:small bind:this={box}>
  {#each pairs as p, i (p.q.id)}
    {@const v = views[p.q.id] ?? "a"}
    {@const m = p.a}
    {@const pages = m ? pagesOf(m) : []}
    <article>
      {#if p.q.skill}<span class="sc">/{p.q.skill}</span>{/if}
      <h2>{p.q.text}</h2>
      <div class="tabs" role="tablist">
        <button role="tab" aria-selected={v === "a"} class:on={v === "a"} onclick={() => (views[p.q.id] = "a")}><Icon name="star-four" />Perplexity</button>
        <button role="tab" aria-selected={v === "s"} class:on={v === "s"} disabled={!pages.length} onclick={() => (views[p.q.id] = "s")}><Icon name="dots-nine" /><span>{t("Источники", "Sources")}{pages.length ? ` · ${pages.length}` : ""}</span></button>
        <button role="tab" aria-selected={v === "t"} class:on={v === "t"} disabled={!m || !!m.wait} onclick={() => (views[p.q.id] = "t")}><Icon name="git-branch" />{t("Шаги", "Steps")}</button>
      </div>
      {#if !m || m.wait}<p class="wait"><span></span>{m?.wait ?? t("Думаю", "Thinking")}</p><div class="sk"><i></i><i></i><i></i></div>
      {:else if v === "s"}
        <ol class="srcs">{#each pages as c, k (c.url)}<li><button onclick={() => base.cite(c)}><span>{k + 1}</span><AiFavicon url={c.url} size={20} /><div><b>{c.title}</b><small>{display(c.url, true)}</small>{#if c.quote}<em>{c.quote}</em>{/if}</div></button></li>{/each}</ol>
      {:else if v === "t"}<ol class="steps">{#each steps(p) as s, k (k)}<li>{s}</li>{/each}</ol>
      {:else}
        {#if pages.length && !small}<div class="cards">{#each pages.slice(0, 4) as c (c.url)}<button onclick={() => base.cite(c)}><small><AiFavicon url={c.url} size={14} />{c.url.split("/")[0]}</small><b>{c.title}</b></button>{/each}</div>{/if}
        {#if m.run}<AiRun run={m.run} onstop={() => base.agent.stop()} oncite={base.cite} onlink={base.link} />{:else if m.text}<p class="res">{m.text}</p>{/if}
        {#if m.a}<AiAnswer a={m.a} oncite={base.cite} onlink={base.link} sources={false} />{/if}
        {#if m.a && !m.run}
          <div class="acts">
            <button onclick={() => base.copyUrl(pages[0]?.url ?? sim.url)}><Icon name="arrow-bend-up-right" />{t("Поделиться", "Share")}</button>
            <button onclick={() => base.saveText(name(p.q.text ?? ""), `# ${p.q.text}\n\n${plain(m.a!)}\n`, pages[0]?.url ?? "home.ice/", p.q.text ?? "")}><Icon name="file-text" />{t("Экспорт", "Export")}</button>
            <button onclick={(e) => base.popFrom(e, [{ label: t("Подробнее", "Longer"), icon: "plus", act: () => onrewrite(p.q.text ?? "", true, m.id) }, { label: t("Короче", "Shorter"), icon: "minus", act: () => onrewrite(p.q.text ?? "", false, m.id) }])}><Icon name="arrows-clockwise" />{t("Переписать", "Rewrite")}</button>
            <i></i>
            <button class="q" class:on={votes[m.id] === 1} aria-pressed={votes[m.id] === 1} onclick={() => (votes[m.id] = votes[m.id] === 1 ? 0 : 1)} aria-label={t("Полезно", "Helpful")}><Icon name="thumbs-up" /></button>
            <button class="q dn" class:on={votes[m.id] === -1} aria-pressed={votes[m.id] === -1} onclick={() => (votes[m.id] = votes[m.id] === -1 ? 0 : -1)} aria-label={t("Не помогло", "Not helpful")}><Icon name="thumbs-up" /></button>
            <button class="q" onclick={() => base.copyAnswer(m.a!)} aria-label={t("Копировать ответ", "Copy answer")}><Icon name="copy" /></button>
          </div>
        {/if}
        {#if i === pairs.length - 1 && m.a?.follow?.length}<div class="rel"><h3><Icon name="stack" />{t("По теме", "Related")}</h3>{#each m.a.follow as f (f)}<button onclick={() => onask(f)}>{f}<Icon name="plus" /></button>{/each}</div>{/if}
      {/if}
    </article>
  {/each}
</div>

<style>
  .ca { display: grid; gap: 34px; font-size: 16px; } .small { font-size: 13.5px; gap: 24px; }
  article { min-width: 0; } article + article { border-top: 1px solid var(--ai-line); padding-top: 26px; }
  h2 { margin: 0 0 16px; font-size: 31px; line-height: 1.2; font-weight: 450; letter-spacing: -.02em; overflow-wrap: anywhere; } .small h2 { font-size: 16.5px; font-weight: 600; margin-bottom: 8px; letter-spacing: -.01em; }
  .sc { display: inline-block; margin-bottom: 8px; padding: 2px 9px; border-radius: 6px; background: var(--ai-chip); color: var(--ai-acc); font-weight: 600; font-size: 12.5px; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .tabs { display: flex; gap: 20px; border-bottom: 1px solid var(--ai-line); margin-bottom: 18px; } .small .tabs { gap: 14px; margin-bottom: 12px; }
  .tabs button { display: inline-flex; align-items: center; gap: 7px; padding: 8px 2px 11px; margin-bottom: -1px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--ai-muted); font-size: 14.5px; font-weight: 500; } .small .tabs button { font-size: 12.5px; padding-bottom: 8px; } .tabs .on { color: var(--ai-ink); border-color: var(--ai-ink); } .tabs button:hover:not(:disabled) { color: var(--ai-ink); } .tabs button:disabled { opacity: .5; cursor: default; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 9px; margin-bottom: 20px; } .cards button { display: grid; gap: 6px; align-content: start; min-height: 74px; padding: 11px 12px; border: 0; border-radius: 10px; background: var(--ai-card); text-align: left; } .cards button:hover { background: var(--ai-chip); } .cards small { display: flex; align-items: center; gap: 6px; color: var(--ai-muted); font-size: 12px; } .cards b { font-size: 13px; line-height: 1.3; font-weight: 550; }
  .wait { display: flex; align-items: center; gap: 10px; margin: 0 0 14px; color: var(--ai-muted); } .wait span { width: 14px; height: 14px; border: 2px solid var(--ai-acc); border-right-color: transparent; border-radius: 50%; animation: s .7s linear infinite; } @keyframes s { to { transform: rotate(1turn); } }
  .sk { display: grid; gap: 10px; } .sk i { height: 13px; border-radius: 5px; background: linear-gradient(90deg, var(--ai-card), var(--ai-chip), var(--ai-card)); background-size: 200% 100%; animation: g 1.1s linear infinite; } .sk i:nth-child(2) { width: 86%; } .sk i:nth-child(3) { width: 58%; } @keyframes g { to { background-position: -200% 0; } }
  .srcs, .steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; } .srcs button { width: 100%; display: flex; gap: 12px; align-items: flex-start; padding: 12px; border: 0; border-radius: 10px; background: var(--ai-card); text-align: left; } .srcs button:hover { background: var(--ai-chip); } .srcs span { color: var(--ai-muted); font-size: 12.5px; } .srcs div { min-width: 0; display: grid; gap: 2px; } .srcs b { font-weight: 550; } .srcs small { color: var(--ai-acc); } .srcs em { color: var(--ai-muted); font-style: normal; font-size: .9em; }
  .steps { padding-left: 6px; } .steps li { position: relative; padding: 2px 0 12px 22px; border-left: 2px solid var(--ai-line); line-height: 1.45; } .steps li::before { content: ""; position: absolute; left: -6px; top: 7px; width: 10px; height: 10px; border-radius: 50%; background: var(--ai-acc); box-shadow: 0 0 0 3px var(--ai-page); }
  .res { white-space: pre-wrap; line-height: 1.5; margin: 0 0 12px; }
  .acts { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin: 14px 0 0 -8px; } .acts i { flex: 1; } .acts button { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 9px; border: 0; border-radius: 8px; background: none; color: var(--ai-muted); font-size: 13.5px; } .small .acts button { font-size: 12.5px; padding: 0 7px; } .acts button:hover { background: var(--ai-hov); color: var(--ai-ink); } .acts .on { color: var(--ai-acc); background: var(--ai-chip); } .dn :global(svg) { transform: rotate(180deg); }
  .rel { margin-top: 22px; } .rel h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; font-size: 1.05em; font-weight: 550; } .rel button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; padding: 6px 0; border: 0; border-top: 1px solid var(--ai-line); background: none; text-align: left; font-weight: 500; } .rel button:hover { color: var(--ai-acc); }
  @media (pointer: coarse) { .acts button { min-height: 40px; min-width: 40px; } }
  @media (prefers-reduced-motion: reduce) { .wait span, .sk i { animation: none; } }
</style>
