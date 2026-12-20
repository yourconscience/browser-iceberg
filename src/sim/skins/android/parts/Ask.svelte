<!-- The assistant sheet of a phone browser: a chat that reads the open page or the encyclopedia. -->
<script lang="ts" module>
  import type { Reply, AskKind } from "$sim/skins/distinct/kit";
  interface Msg { me: boolean; text: string; r?: Reply }
  const logs = new WeakMap<object, Msg[]>();
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { answer } from "./ask";
  import type { Mob } from "./mob.svelte";
  import Fav from "./Fav.svelte";
  interface Props {
    m: Mob<any>; name: string; hello: string; glyph?: Snippet; ph?: string;
    /** Ready questions for an empty chat: [ru, en]. */
    ideas?: [string, string][];
    /** Browser commands ("open news", "dark theme"): return an answer when it was one. */
    command?: (q: string) => Reply | null;
    /** Ask this right away. */
    first?: string;
    class?: string;
  }
  let { m, name, hello, glyph, ph, ideas = [], command, first = "", class: cls = "" }: Props = $props();
  const sim = $derived(m.sim);
  // svelte-ignore state_referenced_locally
  let msgs = $state<Msg[]>(logs.get(m) ?? []);
  let q = $state("");
  let busy = $state(false);
  let use = $state(true);
  let log: HTMLDivElement;
  $effect(() => { logs.set(m, $state.snapshot(msgs) as Msg[]); msgs.length; busy; queueMicrotask(() => log?.scrollTo({ top: log.scrollHeight, behavior: "smooth" })); });
  // svelte-ignore state_referenced_locally
  if (first) send(first);
  function send(text: string, kind: AskKind = "ask") {
    const t = text.trim();
    if (!t || busy) return;
    q = "";
    msgs.push({ me: true, text: t });
    busy = true;
    sim.later(() => { busy = false; msgs.push({ me: false, text: "", r: (kind === "ask" && command?.(t)) || answer(m, t, kind, use) }); }, 500 + Math.min(700, t.length * 10));
  }
  const PAGE: [AskKind, string, string][] = [["summary", "Кратко о странице", "Summarize page"], ["outline", "План", "Outline"], ["links", "Ссылки", "Links"], ["translate", "Перевести", "Translate"]];
</script>

<div class="ask {cls}">
  <header><span class="gl">{#if glyph}{@render glyph()}{:else}<Icon name="sparkle" />{/if}</span><b>{name}</b>
    <button class="ib" disabled={!msgs.length} onclick={() => (msgs = [])} aria-label={m.t("Новый чат", "New chat")}><Icon name="note-pencil" /></button>
    <button class="ib" onclick={() => (m.sheet = null)} aria-label={m.t("Закрыть", "Close")}><Icon name="x" /></button></header>
  <div class="log" bind:this={log}>
    {#if !msgs.length}
      <div class="hi"><span class="big">{#if glyph}{@render glyph()}{:else}<Icon name="sparkle" />{/if}</span><p>{hello}</p></div>
      <div class="ideas">{#each ideas as [ru, en] (en)}<button onclick={() => send(m.t(ru, en))}>{m.t(ru, en)}<Icon name="arrow-right" /></button>{/each}</div>
    {/if}
    {#each msgs as x, i (i)}
      {#if x.me}<p class="me">{x.text}</p>
      {:else if x.r}<div class="ai an-text"><p>{x.r.text}</p>
        {#each x.r.quotes ?? [] as t, k (k)}<blockquote>{t}</blockquote>{/each}
        {#if x.r.bullets}<ul>{#each x.r.bullets as t, k (k)}<li>{t}</li>{/each}</ul>{/if}
        {#if x.r.links}<div class="src">{#each x.r.links as l, k (k)}<button onclick={() => m.go(l.href)}><Fav {m} url={l.href} size={16} />{l.text}</button>{/each}</div>{/if}
        {#if x.r.act}<button class="btn pri" onclick={() => { m.sheet = null; x.r!.act!.run(); }}>{x.r.act.label}</button>{/if}</div>{/if}
    {/each}
    {#if busy}<div class="ai dt" aria-label={m.t("Думаю", "Thinking")}><i></i><i></i><i></i></div>{/if}
  </div>
  {#if m.page}<div class="chips">{#each PAGE as [k, ru, en] (k)}<button class="chip" onclick={() => send(m.t(ru, en), k)}>{m.t(ru, en)}</button>{/each}</div>{/if}
  <form onsubmit={(e) => { e.preventDefault(); send(q); }}>
    {#if m.page}<button type="button" class="cx" class:on={use} aria-pressed={use} onclick={() => (use = !use)} aria-label={m.t("Читать открытую страницу", "Read the open page")}><Fav {m} url={m.url} size={20} /><Icon name={use ? "eye" : "eye-slash"} /></button>{/if}
    <input bind:value={q} placeholder={ph ?? m.t("Спросите что-нибудь", "Ask anything")} aria-label={m.t("Вопрос", "Question")} />
    <button class="go" disabled={!q.trim() || busy} aria-label={m.t("Отправить", "Send")}><Icon name="arrow-up" /></button>
  </form>
</div>

<style>
  .ask { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  header { flex: none; display: flex; align-items: center; gap: 10px; padding: 0 8px 4px 18px; font-size: 18px; } header b { flex: 1; font-weight: 600; } .gl { font-size: 24px; display: grid; color: var(--ask-acc, var(--a-acc)); }
  .log { flex: 1; min-height: 0; overflow: auto; padding: 4px 16px 12px; display: flex; flex-direction: column; gap: 10px; }
  .hi { display: grid; justify-items: center; text-align: center; gap: 14px; padding: 26px 20px 14px; color: var(--a-mut); } .hi p { margin: 0; line-height: 1.45; } .big { width: 72px; height: 72px; display: grid; place-items: center; border-radius: 24px; background: var(--ask-grad, var(--a-acc)); color: #fff; font-size: 36px; }
  .ideas { display: grid; gap: 8px; } .ideas button { min-height: 50px; padding: 8px 16px; border: 0; border-radius: 16px; background: var(--a-surf); display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left; }
  .me { align-self: flex-end; max-width: 84%; margin: 0; padding: 10px 15px; border-radius: 20px 20px 5px 20px; background: var(--ask-me, var(--a-acc)); color: var(--ask-me-ink, var(--a-onacc)); }
  .ai { align-self: flex-start; max-width: 100%; padding: 12px 15px; border-radius: 20px 20px 20px 5px; background: var(--a-surf); line-height: 1.45; } .ai p { margin: 0; }
  blockquote { margin: 10px 0 0; padding: 0 0 0 12px; border-left: 3px solid var(--ask-acc, var(--a-acc)); font-size: 14px; } ul { margin: 8px 0 0; padding-left: 18px; font-size: 14px; white-space: pre-wrap; }
  .src { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; } .src button { min-height: 36px; padding: 4px 12px 4px 8px; border: 1px solid var(--a-line); border-radius: 18px; background: transparent; display: inline-flex; align-items: center; gap: 7px; font-size: 13px; text-align: left; } .ai .btn { margin-top: 10px; }
  .dt { display: flex; gap: 6px; padding: 17px; } .dt i { width: 8px; height: 8px; border-radius: 50%; background: var(--a-mut); animation: dot 1s infinite; } .dt i:nth-child(2) { animation-delay: .15s; } .dt i:nth-child(3) { animation-delay: .3s; } @keyframes dot { 40% { opacity: .2; } }
  form { flex: none; margin: 0 12px 12px; display: flex; align-items: center; gap: 6px; min-height: 54px; padding: 4px 6px; border-radius: 28px; background: var(--a-surf2); } form input { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: transparent; padding: 0 12px; font-size: 16px; }
  .cx { flex: none; min-height: 40px; padding: 0 11px; border: 0; border-radius: 20px; background: transparent; display: flex; align-items: center; gap: 6px; opacity: .5; } .cx.on { background: var(--a-pop); opacity: 1; }
  .go { flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%; display: grid; place-items: center; font-size: 20px; background: var(--ask-acc, var(--a-acc)) !important; color: var(--a-onacc) !important; } .go:disabled { opacity: .35; }
</style>
