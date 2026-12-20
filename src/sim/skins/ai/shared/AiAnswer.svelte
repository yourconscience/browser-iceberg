<!--
  Renders an honest answer: paragraphs, lists and tables whose every claim carries a numbered
  citation. A citation shows the source and the quoted text; clicking it jumps to that spot.
  Styled through variables: --ai-ink --ai-muted --ai-acc --ai-chip --ai-chip-ink --ai-line --ai-card
-->
<script lang="ts">
  import type { Answer, Cite, Seg } from "./brain";
  import Icon from "$lib/Icon.svelte";
  import { tr } from "$lib/prefs.svelte";

  interface Props {
    a: Answer;
    oncite: (c: Cite) => void;
    onlink: (href: string) => void;
    onfollow?: (q: string) => void;
    /** Show the numbered source list under the answer. */
    sources?: boolean;
  }
  let { a, oncite, onlink, onfollow, sources = true }: Props = $props();
  const byN = (n: number) => a.cites[n - 1];
  let open = $state(false);
</script>

{#snippet segs(list: Seg[])}
  {#each list as s, i (i)}
    {#if s.href}<button class="ai-a" class:b={s.b} onclick={() => onlink(s.href!)}>{s.t.replace(/[:\s]+$/, "")}</button>{s.t.match(/[:\s]+$/)?.[0] ?? ""}{:else if s.b}<b>{s.t}</b>{:else}{s.t}{/if}{#each s.c ?? [] as n (n)}{@const c = byN(n)}{#if c}<button class="ai-c" title={c.title + (c.quote ? `: “${c.quote}”` : "")} onclick={() => oncite(c)}>{n}</button>{/if}{/each}
  {/each}
{/snippet}

<div class="ai-ans">
  {#each a.blocks as bl, i (i)}
    {#if bl.k === "p"}
      <p>{@render segs(bl.segs)}</p>
    {:else if bl.k === "h"}
      <h4>{bl.t}</h4>
    {:else if bl.k === "ul"}
      <ul>{#each bl.items as it, j (j)}<li>{@render segs(it.segs)}</li>{/each}</ul>
    {:else if bl.k === "ol"}
      <ol class="ai-ol">{#each bl.items as it, j (j)}<li style:margin-left="{((it.lvl ?? 1) - 1) * 14}px" class:top={it.lvl === 1}>{@render segs(it.segs)}</li>{/each}</ol>
    {:else if bl.k === "table"}
      <div class="ai-tw"><table>
        <thead><tr>{#each bl.head as h, j (j)}<th>{h}</th>{/each}</tr></thead>
        <tbody>{#each bl.rows as row, j (j)}<tr>{#each row as cell, k (k)}{#if k === 0}<th>{@render segs([cell])}</th>{:else}<td>{@render segs([cell])}</td>{/if}{/each}</tr>{/each}</tbody>
      </table></div>
    {:else if bl.k === "links"}
      <div class="ai-links">
        {#each bl.items as l, j (j)}
          {#if l.ext}
            <a class="ai-l ext" href={l.href} target="_blank" rel="noopener"><Icon name="arrow-square-out" />{l.t}</a>
          {:else}
            <button class="ai-l" onclick={() => onlink(l.href)} title={l.href}><Icon name="link-simple" />{l.t}</button>
          {/if}
        {/each}
      </div>
    {/if}
  {/each}
  {#if sources && a.cites.length}
    <div class="ai-src">
      <button class="ai-src-t" onclick={() => (open = !open)} aria-expanded={open}><Icon name={open ? "caret-down" : "caret-right"} />{tr("Источники", "Sources")} · {a.cites.length}</button>
      {#if open}
        <ol>
          {#each a.cites as c (c.n)}
            <li><button onclick={() => oncite(c)}><span class="n">{c.n}</span><span class="tt">{c.title}</span>{#if c.quote}<span class="q">“{c.quote}”</span>{/if}</button></li>
          {/each}
        </ol>
      {/if}
    </div>
  {/if}
  <p class="ai-how"><Icon name="info" />{a.how}</p>
  {#if onfollow && a.follow?.length}
    <div class="ai-follow">
      {#each a.follow as f (f)}<button onclick={() => onfollow(f)}><Icon name="arrow-bend-up-right" />{f}</button>{/each}
    </div>
  {/if}
</div>

<style>
  .ai-ans { color: var(--ai-ink, inherit); font-size: inherit; line-height: 1.55; overflow-wrap: anywhere; }
  .ai-ans p { margin: 0 0 .6em; }
  .ai-ans h4 { margin: .9em 0 .35em; font-size: .92em; letter-spacing: .01em; }
  .ai-ans ul, .ai-ans ol { margin: 0 0 .7em; padding-left: 1.2em; }
  .ai-ans li { margin: .2em 0; }
  .ai-ol { list-style: none; padding-left: 0 !important; }
  .ai-ol li { padding-left: 12px; border-left: 2px solid var(--ai-line, rgba(127, 127, 127, .3)); }
  .ai-ol li.top { font-weight: 600; }
  .ai-a { border: 0; padding: 0; background: none; font: inherit; color: var(--ai-acc, #2563eb); cursor: pointer; text-decoration: underline; text-underline-offset: 2px; text-decoration-thickness: 1px; }
  .ai-a.b { font-weight: 650; }
  .ai-c { display: inline-grid; place-items: center; min-width: 17px; height: 17px; padding: 0 4px; margin: 0 1px 0 3px; border: 0; border-radius: 6px; background: var(--ai-chip, rgba(127, 127, 127, .16)); color: var(--ai-chip-ink, inherit); font: 600 10.5px/1 system-ui, sans-serif; vertical-align: 2px; cursor: pointer; }
  .ai-c:hover { background: var(--ai-acc, #2563eb); color: #fff; }
  .ai-tw { overflow-x: auto; margin: 0 0 .7em; border: 1px solid var(--ai-line, rgba(127, 127, 127, .25)); border-radius: 10px; }
  .ai-ans table { border-collapse: collapse; width: 100%; font-size: .9em; }
  .ai-ans th, .ai-ans td { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid var(--ai-line, rgba(127, 127, 127, .2)); }
  .ai-ans tbody th { white-space: nowrap; }
  .ai-ans thead th { background: var(--ai-card, rgba(127, 127, 127, .08)); font-weight: 650; }
  .ai-ans tr:last-child > * { border-bottom: 0; }
  .ai-links { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 .7em; }
  .ai-l { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 4px 9px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .3)); border-radius: 999px; background: var(--ai-card, transparent); color: inherit; font: inherit; font-size: .88em; cursor: pointer; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ai-l:hover { border-color: var(--ai-acc, #2563eb); color: var(--ai-acc, #2563eb); }
  .ai-src { margin: .4em 0 .5em; }
  .ai-src-t { display: inline-flex; align-items: center; gap: 4px; border: 0; background: none; padding: 2px 0; color: var(--ai-muted, #777); font: inherit; font-size: .85em; cursor: pointer; }
  .ai-src ol { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 4px; }
  .ai-src li button { width: 100%; display: grid; grid-template-columns: 20px 1fr; gap: 0 6px; text-align: left; padding: 6px 8px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .22)); border-radius: 10px; background: var(--ai-card, transparent); color: inherit; font: inherit; font-size: .84em; cursor: pointer; }
  .ai-src li button:hover { border-color: var(--ai-acc, #2563eb); }
  .ai-src .n { grid-row: span 2; font-weight: 700; color: var(--ai-acc, #2563eb); }
  .ai-src .tt { font-weight: 600; }
  .ai-src .q { color: var(--ai-muted, #777); font-style: italic; }
  .ai-how { display: flex; gap: 6px; align-items: flex-start; color: var(--ai-muted, #888); font-size: .8em; line-height: 1.4; margin: .4em 0 0 !important; }
  .ai-how :global(svg) { margin-top: 2px; }
  .ai-follow { display: grid; gap: 4px; margin-top: 10px; }
  .ai-follow button { display: flex; align-items: center; gap: 8px; text-align: left; padding: 7px 10px; border: 0; border-top: 1px solid var(--ai-line, rgba(127, 127, 127, .2)); background: none; color: inherit; font: inherit; font-size: .92em; cursor: pointer; }
  .ai-follow button:hover { color: var(--ai-acc, #2563eb); }
</style>
