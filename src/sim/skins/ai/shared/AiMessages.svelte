<!--
  A chat thread of the AI skins: the user's messages as bubbles, answers with citations, agent
  runs with their steps. Styled by the skin through --ai-* variables.
-->
<script lang="ts">
  import type { Msg } from "./util";
  import type { Answer, Cite } from "./brain";
  import { prefs, tr } from "$lib/prefs.svelte";
  import AiAnswer from "./AiAnswer.svelte";
  import AiRun from "./AiRun.svelte";
  import Icon from "$lib/Icon.svelte";

  interface Props {
    msgs: Msg[];
    oncite: (c: Cite) => void;
    onlink: (href: string) => void;
    onfollow?: (q: string) => void;
    onstop?: () => void;
    /** Who answers, shown above answers. */
    name?: string;
    avatar?: import("svelte").Snippet;
    /** Copy an answer as text; adds the button. */
    oncopy?: (a: Answer) => void;
    /** Keep a question as a skill, shortcut or card; adds the button. */
    onkeep?: (text: string) => void;
    keepLabel?: string;
    /** Answer the offer to use the browser: true = go ahead. */
    onoffer?: (m: Msg, yes: boolean) => void;
    sources?: boolean;
  }
  let { msgs, oncite, onlink, onfollow, onstop, name, avatar, oncopy, onkeep, keepLabel, onoffer, sources = true }: Props = $props();
  let box = $state<HTMLDivElement>();
  // Bring the newest question to the top of the thread, moving only the thread's own scroller.
  $effect(() => {
    msgs.length;
    queueMicrotask(() => {
      let sc = box?.parentElement;
      while (sc && !/auto|scroll/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      const kids = box?.children;
      const el = kids?.[kids.length - 1]?.classList.contains("ai") && kids.length > 1 ? kids[kids.length - 2] : kids?.[kids.length - 1];
      if (!sc || !el || msgs.length < 3) return;
      sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12, behavior: prefs.reducedMotion ? "auto" : "smooth" });
    });
  });
</script>

<div class="aim" bind:this={box}>
  {#each msgs as m (m.id)}
    {#if m.who === "me"}
      <div class="me">
        {#if m.ctx?.length || m.skill}
          <div class="ctx">{#if m.skill}<span class="sk"><Icon name="lightning" />/{m.skill}</span>{/if}{#each m.ctx ?? [] as c (c)}<span><Icon name="browser" />{c}</span>{/each}</div>
        {/if}
        {#if m.text}<div class="bub">{m.text}</div>{/if}
        {#if onkeep && m.text && !m.skill}<button class="act keep" onclick={() => onkeep(m.text!)}><Icon name="lightning" />{keepLabel ?? tr("Сохранить как навык", "Save as Skill")}</button>{/if}
      </div>
    {:else}
      <div class="ai">
        {#if name || avatar}<div class="who">{@render avatar?.()}{#if name}<b>{name}</b>{/if}</div>{/if}
        {#if m.wait}<p class="wait"><span class="dots"><i></i><i></i><i></i></span>{m.wait}</p>{/if}
        {#if m.text}<p class="txt">{m.text}</p>{/if}
        {#if m.offer && onoffer}<div class="offer"><button class="pri" onclick={() => onoffer(m, true)}><Icon name="cursor-click" />{tr("Да, начинай", "Yes, start")}</button><button onclick={() => onoffer(m, false)}>{tr("Нет, спасибо", "No thanks")}</button></div>{/if}
        {#if m.run}<AiRun run={m.run} {onstop} {oncite} {onlink} />{/if}
        {#if m.a}<div class="rise"><AiAnswer a={m.a} {oncite} {onlink} {onfollow} {sources} /></div>
          {#if oncopy}<button class="act" onclick={() => oncopy(m.a!)}><Icon name="copy" />{tr("Копировать", "Copy")}</button>{/if}{/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .aim { display: flex; flex-direction: column; gap: 14px; }
  .me { align-self: flex-end; max-width: 88%; display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
  .bub { padding: 8px 12px; border-radius: var(--ai-bub-r, 16px 16px 4px 16px); background: var(--ai-user-bg, rgba(127, 127, 127, .14)); color: var(--ai-user-ink, inherit); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; }
  .ctx { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
  .ctx span { display: inline-flex; align-items: center; gap: 4px; max-width: 200px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .25)); color: var(--ai-muted, #777); font-size: .78em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ctx .sk { color: var(--ai-acc, #2563eb); border-color: currentColor; }
  .ai { min-width: 0; }
  .who { display: flex; align-items: center; gap: 7px; margin-bottom: 6px; font-size: .88em; }
  .txt { margin: 0 0 8px; white-space: pre-wrap; line-height: 1.5; }
  .act { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; padding: 4px 8px; border: 0; border-radius: 8px; background: none; color: var(--ai-muted, #777); font: inherit; font-size: .82em; cursor: pointer; }
  .act:hover { background: var(--ai-hov, rgba(127, 127, 127, .14)); color: var(--ai-ink, inherit); }
  .keep { margin-top: 0; }
  .wait { display: flex; align-items: center; gap: 9px; margin: 0; color: var(--ai-muted, #777); }
  .dots { display: inline-flex; gap: 3px; }
  .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--ai-acc, #2563eb); animation: aim-b .9s infinite ease-in-out; }
  .dots i:nth-child(2) { animation-delay: .12s; } .dots i:nth-child(3) { animation-delay: .24s; }
  @keyframes aim-b { 0%, 70%, 100% { opacity: .3; transform: none; } 35% { opacity: 1; transform: translateY(-3px); } }
  .rise { animation: aim-r .35s ease-out; }
  @keyframes aim-r { from { opacity: 0; transform: translateY(8px); } }
  .offer { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 8px; }
  .offer button { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 14px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .3)); border-radius: 999px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .offer .pri { border-color: transparent; background: var(--ai-acc, #2563eb); color: var(--ai-acc-ink, #fff); font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { .dots i, .rise { animation: none; } }
</style>
