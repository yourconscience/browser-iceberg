<!--
  The assistant pane of a Chromium fork (Alice in Yandex, Marusya in Atom, Yuanbao in QQ). No model:
  it reads the open page and the .ice index and quotes them with sources, and runs the browser's own
  small skills (open a site, count, flip a coin, tell a tale) given by the skin.
-->
<script lang="ts" module>
  import type { Answer } from "../ai/shared/brain";
  export interface AskSkill { text?: string; run?: () => void; chips?: string[] }
  type M = { id: number; me: boolean; text: string; a?: Answer; chips?: string[] };
  const logs = new WeakMap<object, M[]>();
  let mid = 1;
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { respond, answerIndex, docsOfTabs, type Cite, type Op, type Seg } from "../ai/shared/brain";
  import { showCite, plain, copyText } from "../ai/shared/util";
  import type { Cr } from "./kit.svelte";

  interface Props {
    cr: Cr;
    name: string;
    greeting: string;
    placeholder: string;
    /** Ready-made requests: a label, and the operation on the open page or the question it asks. */
    chips: { label: string; icon?: string; op?: Op; q?: string }[];
    /** The browser's own skills; returns null when the question is for the index. */
    skill?: (q: string) => AskSkill | null;
    glyph?: Snippet;
    onclose: () => void;
    /** A question asked from outside (the new tab page, the context menu). */
    queue?: { id: number; q: string; op?: Op } | null;
    class?: string;
  }
  let { cr, name, greeting, placeholder, chips, skill, glyph, onclose, queue = null, class: cls = "" }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  // svelte-ignore state_referenced_locally
  let log = $state<M[]>(logs.get(cr) ?? []);
  let q = $state("");
  let busy = $state(false);
  let box: HTMLDivElement;
  let done = 0;
  const onPage = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  $effect(() => { logs.set(cr, $state.snapshot(log) as M[]); });
  $effect(() => { log.length; busy; queueMicrotask(() => box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" })); });
  $effect(() => {
    const x = queue;
    if (!x || x.id === done || sim.tab?.busy) return;
    done = x.id;
    ask(x.q, x.op);
  });

  function ask(text: string, op?: Op) {
    const s = text.trim();
    if (!s || busy) return;
    log.push({ id: mid++, me: true, text: s });
    const sk = op ? null : skill?.(s);
    busy = true;
    sim.later(() => {
      busy = false;
      if (sk) {
        log.push({ id: mid++, me: false, text: sk.text ?? "", chips: sk.chips });
        sk.run?.();
        return;
      }
      const docs = docsOfTabs(sim.tab ? [sim.tab] : []);
      const lang = cr.ru ? "ru" : "en";
      let a = docs.length && !cr.page ? respond(s, docs, lang, op ? [op] : undefined) : answerIndex(s, lang);
      // Nothing about it on the page: look in the whole index.
      if (!op && docs.length && !a.cites.length) a = answerIndex(s, lang);
      log.push({ id: mid++, me: false, text: "", a, chips: a.follow?.slice(0, 2) });
    }, 350 + Math.min(700, s.length * 10));
  }
  const open = (u: string) => { if (/^https?:/.test(u)) window.open(u, "_blank", "noopener"); else sim.go(u); };
</script>

{#snippet segs(list: Seg[], cites: Cite[])}
  {#each list as s, i (i)}{#if s.href}<button class="lnk" onclick={() => open(s.href!)}>{s.t}</button>{:else if s.b}<b>{s.t}</b>{:else}{s.t}{/if}{#each s.c ?? [] as n (n)}{@const c = cites[n - 1]}{#if c}<button class="ct" title={c.title} aria-label={t(`Источник ${n}: ${c.title}`, `Source ${n}: ${c.title}`)} onclick={() => showCite(sim, c)}>{n}</button>{/if}{/each}{/each}
{/snippet}

<section class="ask {cls}" aria-label={name}>
  <header>
    <span class="gl">{#if glyph}{@render glyph()}{:else}<Icon name="sparkle" size="18px" />{/if}</span><b>{name}</b><span class="sp"></span>
    <button class="ib" onclick={() => { log = []; cr.flash(t("Новый чат", "New chat")); }} aria-label={t("Новый чат", "New chat")} title={t("Новый чат", "New chat")}><Icon name="note-pencil" size="18px" /></button>
    <button class="ib" onclick={onclose} aria-label={t(`Закрыть: ${name}`, `Close ${name}`)} title={t("Закрыть", "Close")}><Icon name="x" size="18px" /></button>
  </header>
  <div class="log" bind:this={box}>
    {#if !log.length}
      <div class="hi"><span class="big">{#if glyph}{@render glyph()}{/if}</span><p>{greeting}</p></div>
    {/if}
    {#each log as m (m.id)}
      {#if m.me}<div class="me">{m.text}</div>{:else}
        <div class="it">
          {#if m.text}<p>{m.text}</p>{/if}
          {#if m.a}
            {#each m.a.blocks as bl, i (i)}
              {#if bl.k === "p"}<p>{@render segs(bl.segs, m.a.cites)}</p>
              {:else if bl.k === "h"}<h4>{bl.t}</h4>
              {:else if bl.k === "ul" || bl.k === "ol"}<ul>{#each bl.items as it, k (k)}<li style:margin-left="{((it.lvl ?? 1) - 1) * 12}px">{@render segs(it.segs, m.a.cites)}</li>{/each}</ul>
              {:else if bl.k === "table"}<table><tbody>{#if bl.head.length}<tr>{#each bl.head as h, k (k)}<th>{h}</th>{/each}</tr>{/if}{#each bl.rows as r, k (k)}<tr>{#each r as c, j (j)}<td>{@render segs([c], m.a.cites)}</td>{/each}</tr>{/each}</tbody></table>
              {:else if bl.k === "links"}<div class="lk">{#each bl.items.slice(0, 14) as l, k (k)}<button class="lnk" onclick={() => open(l.href)}>{l.t}</button>{/each}</div>{/if}
            {/each}
            <div class="how"><span>{m.a.how}</span><button class="ib sm" onclick={() => { copyText(plain(m.a!)); cr.flash(t("Ответ скопирован", "Answer copied")); }} aria-label={t("Копировать ответ", "Copy answer")} title={t("Копировать ответ", "Copy answer")}><Icon name="copy" size="15px" /></button></div>
          {/if}
        </div>
        {#if m.chips?.length && m === log[log.length - 1]}<div class="chips">{#each m.chips as c (c)}<button onclick={() => ask(c)}>{c}</button>{/each}</div>{/if}
      {/if}
    {/each}
    {#if busy}<div class="dots" aria-label={t("Думаю", "Thinking")}><i></i><i></i><i></i></div>{/if}
  </div>
  <div class="chips row">{#each chips as c (c.label)}<button disabled={!!c.op && !onPage} onclick={() => ask(c.q ?? c.label, c.op)}>{#if c.icon}<Icon name={c.icon} size="15px" />{/if}{c.label}</button>{/each}</div>
  <form onsubmit={(e) => { e.preventDefault(); const s = q; q = ""; ask(s); }}>
    <input bind:value={q} {placeholder} aria-label={placeholder} spellcheck="false" autocomplete="off" />
    <button class="snd" disabled={!q.trim() || busy} aria-label={t("Отправить", "Send")}><Icon name="arrow-up" size="18px" /></button>
  </form>
</section>

<style>
  .ask { width: var(--ask-w, 360px); flex: none; display: flex; flex-direction: column; min-height: 0; background: var(--ask-bg, var(--cr-tool, #fff)); color: var(--cr-ink, #1f1f1f); border-left: 1px solid var(--cr-sep-soft, #e3e3e3); font: 14px/1.45 var(--cr-font, system-ui); }
  header { flex: none; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 8px 0 14px; }
  header b { font-weight: 600; font-size: 15px; } .sp { flex: 1; }
  .gl { display: grid; --g: 24px; }
  .ib { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 10px; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; flex: none; }
  .ib:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); } .ib.sm { width: 26px; height: 26px; }
  .log { flex: 1; min-height: 0; overflow: auto; padding: 6px 14px 12px; display: flex; flex-direction: column; gap: 10px; }
  .hi { margin: auto 0; display: grid; justify-items: center; gap: 16px; text-align: center; padding: 10px 12px; } .hi p { margin: 0; font-size: 16px; line-height: 1.45; }
  .big { display: grid; --g: 84px; }
  .me { align-self: flex-end; max-width: 85%; padding: 9px 14px; border-radius: 18px 18px 4px 18px; background: var(--ask-me, var(--cr-accent, #0b57d0)); color: var(--ask-me-ink, #fff); overflow-wrap: anywhere; }
  .it { padding: 10px 14px; border-radius: 18px 18px 18px 4px; background: var(--ask-it, var(--cr-omni, #f1f3f4)); overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .it p { margin: 0 0 8px; } .it h4 { margin: 12px 0 4px; font-size: 14px; } .it ul { margin: 0 0 8px; padding-left: 18px; } .it li { margin: 3px 0; } .it > :last-child { margin-bottom: 0; } .it > h4:first-child { margin-top: 0; }
  .it table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 8px; } .it td, .it th { border: 1px solid var(--cr-sep-soft, #ddd); padding: 4px 6px; text-align: left; vertical-align: top; }
  .lnk { display: inline; padding: 0; border: 0; background: none; color: var(--ask-link, var(--cr-accent, #0b57d0)); font: inherit; text-align: left; cursor: pointer; } .lnk:hover { text-decoration: underline; }
  .lk { display: grid; gap: 4px; margin-bottom: 8px; }
  .ct { min-width: 16px; height: 16px; margin: 0 1px 0 3px; padding: 0 4px; border: 0; border-radius: 8px; background: var(--cr-hover, rgba(31, 31, 31, .1)); color: inherit; font: 600 10px/16px var(--cr-font, system-ui); vertical-align: 2px; cursor: pointer; }
  .ct:hover { background: var(--ask-link, var(--cr-accent, #0b57d0)); color: var(--ask-me-ink, #fff); }
  .how { display: flex; align-items: flex-end; gap: 8px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--cr-sep-soft, #e3e3e3); } .how span { flex: 1; font-size: 11px; line-height: 1.35; color: var(--cr-muted, #5e5e5e); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; } .chips.row { flex: none; padding: 4px 14px 8px; }
  .chips button { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 4px 12px; border: 0; border-radius: 15px; background: var(--ask-chip, var(--cr-chip, rgba(31, 31, 31, .07))); color: inherit; font: 13px/1.2 var(--cr-font, system-ui); text-align: left; cursor: default; }
  .chips button:hover:not(:disabled) { background: var(--cr-hover-strong, rgba(127, 127, 127, .22)); } .chips button:disabled { opacity: .45; }
  form { flex: none; display: flex; align-items: center; gap: 6px; margin: 0 14px 14px; padding: 5px 5px 5px 16px; border-radius: 22px; background: var(--cr-omni, #f1f3f4); box-shadow: inset 0 0 0 1px var(--cr-sep-soft, #ddd); } form:focus-within { box-shadow: inset 0 0 0 2px var(--ask-link, var(--cr-accent, #0b57d0)); }
  form input { flex: 1; min-width: 0; height: 32px; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; }
  .snd { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--ask-me, var(--cr-accent, #0b57d0)); color: var(--ask-me-ink, #fff); cursor: default; } .snd:disabled { opacity: .35; }
  .dots { display: flex; gap: 5px; padding: 8px 4px; } .dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--cr-muted, #777); animation: bl 1s infinite alternate; } .dots i:nth-child(2) { animation-delay: .2s; } .dots i:nth-child(3) { animation-delay: .4s; }
  @keyframes bl { from { opacity: .25; } }
  @media (pointer: coarse) { .ib { width: 40px; height: 40px; } .chips button { min-height: 40px; } .snd { width: 40px; height: 40px; } }
</style>
