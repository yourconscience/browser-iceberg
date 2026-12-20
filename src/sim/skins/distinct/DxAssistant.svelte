<!--
  The browser assistant pane (Copilot, Aria, Leo): it reads the open page and answers from its text,
  deterministically: summary from headings and lead sentences, outline, links, quotes that match.
-->
<script lang="ts" module>
  import type { Reply } from "./kit";
  type Msg = { me: boolean; text: string; reply?: Reply };
  const logs = new WeakMap<object, Msg[]>();
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { assist, fav, type AskKind } from "./kit";

  interface Props {
    sim: Sim;
    name: string;
    greeting: string;
    internal: string | null;
    placeholder?: string;
    onclose?: () => void;
    glyph?: Snippet;
    /** Extra buttons in the header (new chat is built in). */
    head?: Snippet;
    class?: string;
    /** Ask something as soon as the page is ready (prompts from the new tab page). */
    queue?: { kind: AskKind; text: string; id: number } | null;
  }
  let { sim, name, greeting, internal, placeholder, onclose, glyph, head, class: cls = "", queue = null }: Props = $props();
  let done = 0;
  $effect(() => {
    const qq = queue;
    if (!qq || qq.id === done || sim.tab?.busy) return;
    done = qq.id;
    ask(qq.kind, qq.text);
  });

  // svelte-ignore state_referenced_locally
  let msgs = $state<Msg[]>(logs.get(sim) ?? []);
  let q = $state("");
  let busy = $state(false);
  let usePage = $state(true);
  let log: HTMLDivElement;
  $effect(() => { logs.set(sim, $state.snapshot(msgs) as Msg[]); });
  $effect(() => { msgs.length; busy; queueMicrotask(() => log?.scrollTo({ top: log.scrollHeight, behavior: "smooth" })); });

  const chips: [AskKind, string, string][] = [
    ["summary", "Кратко о странице", "Summarize this page"],
    ["outline", "План страницы", "Outline"],
    ["links", "Ссылки на странице", "Links on this page"],
    ["translate", "Перевести страницу", "Translate this page"],
  ];
  const f = $derived(fav(sim.url, sim.lang));

  function ask(kind: AskKind, text: string) {
    if (busy) return;
    msgs.push({ me: true, text });
    busy = true;
    sim.later(() => {
      const reply = usePage
        ? assist(sim, kind, text, internal)
        : { text: sim.t("Чтение страницы выключено. Включите «Читать страницу» вверху, и я отвечу по её тексту.", "Page reading is off. Turn on “Use page” at the top and I will answer from its text.") };
      msgs.push({ me: false, text: "", reply });
      busy = false;
    }, 450 + Math.min(900, text.length * 12));
  }
  function send(e: Event) {
    e.preventDefault();
    const t = q.trim();
    if (!t) return;
    q = "";
    ask("ask", t);
  }
</script>

<section class="as {cls}" aria-label={name}>
  <header class="as-h">
    <span class="as-g">{#if glyph}{@render glyph()}{:else}<Icon name="sparkle" />{/if}</span>
    <b>{name}</b>
    <span class="sp"></span>
    {#if head}{@render head()}{/if}
    <button class="ib" title={sim.t("Новый чат", "New chat")} aria-label={sim.t("Новый чат", "New chat")} disabled={!msgs.length} onclick={() => (msgs = [])}><Icon name="note-pencil" /></button>
    {#if onclose}<button class="ib" title={sim.t("Закрыть", "Close")} aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}
  </header>

  <div class="as-log" bind:this={log}>
    <div class="as-hello">
      <span class="as-big">{#if glyph}{@render glyph()}{:else}<Icon name="sparkle" />{/if}</span>
      <p>{greeting}</p>
    </div>
    {#each msgs as m, i (i)}
      {#if m.me}
        <p class="me">{m.text}</p>
      {:else if m.reply}
        <div class="ai">
          <p>{m.reply.text}</p>
          {#if m.reply.quotes}{#each m.reply.quotes as qt, k (k)}<blockquote>{qt}</blockquote>{/each}{/if}
          {#if m.reply.bullets}<ul>{#each m.reply.bullets as b, k (k)}<li>{b}</li>{/each}</ul>{/if}
          {#if m.reply.links}
            <div class="lk">{#each m.reply.links as l, k (k)}<button onclick={() => sim.go(l.href)}><Icon name="link-simple" />{l.text}</button>{/each}</div>
          {/if}
          {#if m.reply.act}<button class="act" onclick={m.reply.act.run}>{m.reply.act.label}</button>{/if}
        </div>
      {/if}
    {/each}
    {#if busy}<div class="ai dots" aria-label={sim.t("Читаю страницу", "Reading the page")}><i></i><i></i><i></i></div>{/if}
  </div>

  <div class="as-chips">
    {#each chips as [k, ru, en] (k)}<button onclick={() => ask(k, sim.t(ru, en))}>{sim.t(ru, en)}</button>{/each}
  </div>
  <form class="as-in" onsubmit={send}>
    <button type="button" class="ctx" class:on={usePage} aria-pressed={usePage} onclick={() => (usePage = !usePage)} title={sim.t("Читать открытую страницу", "Use the open page")}>
      {#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="file-text" />{/if}
      <span>{usePage ? (sim.tab?.title || sim.t("Новая вкладка", "New tab")) : sim.t("Страница не используется", "Page not used")}</span>
    </button>
    <div class="as-row">
      <input bind:value={q} placeholder={placeholder ?? sim.t("Спросите о странице", "Ask about this page")} aria-label={sim.t("Вопрос", "Question")} />
      <button class="send" aria-label={sim.t("Отправить", "Send")} disabled={!q.trim() || busy}><Icon name="arrow-up" /></button>
    </div>
  </form>
</section>

<style>
  .as { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--as-bg, var(--k-bg, #fff)); color: var(--k-ink, #1b1b1b); font-size: 14px; }
  .as-h { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 14px; font-size: 15px; }
  .as-g { width: 24px; height: 24px; display: grid; place-items: center; font-size: 18px; color: var(--as-acc, var(--k-acc)); }
  .sp { flex: 1; }
  .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; background: transparent; border-radius: var(--k-r, 8px); font-size: 16px; cursor: default; }
  .ib:hover:not(:disabled) { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .ib:disabled { opacity: .35; }
  .as-log { flex: 1; min-height: 0; overflow: auto; padding: 6px 14px 12px; display: flex; flex-direction: column; gap: 10px; }
  .as-hello { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px; padding: 18px 8px 8px; color: var(--k-mut, #555); }
  .as-big { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 16px; font-size: 30px; color: #fff; background: var(--as-grad, var(--k-acc, #0f6cbd)); }
  .as-big :global(.mk) { --s: 52px; }
  .as-hello p { margin: 0; max-width: 300px; line-height: 1.45; }
  .me { align-self: flex-end; margin: 0; max-width: 85%; padding: 9px 13px; border-radius: 16px 16px 4px 16px; background: var(--as-me, var(--k-acc, #0f6cbd)); color: var(--as-me-ink, #fff); line-height: 1.4; }
  .ai { align-self: flex-start; max-width: 100%; padding: 10px 13px; border-radius: 16px 16px 16px 4px; background: var(--as-ai, var(--k-hi, rgba(0, 0, 0, .05))); line-height: 1.45; }
  .ai p { margin: 0 0 6px; }
  .ai p:last-child { margin: 0; }
  blockquote { margin: 6px 0; padding: 2px 0 2px 10px; border-left: 3px solid var(--as-acc, var(--k-acc, #0f6cbd)); color: var(--k-ink); font-size: 13px; }
  ul { margin: 6px 0 2px; padding-left: 18px; font-size: 13px; white-space: pre-wrap; }
  .lk { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .lk button { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 4px 10px; border: 1px solid var(--k-line, rgba(0, 0, 0, .12)); border-radius: 999px; background: var(--k-bg, #fff); font-size: 12px; cursor: pointer; text-align: left; }
  .lk button:hover { border-color: var(--as-acc, var(--k-acc)); }
  .act { margin-top: 8px; padding: 6px 14px; border: 0; border-radius: 999px; background: var(--as-acc, var(--k-acc, #0f6cbd)); color: #fff !important; cursor: pointer; }
  .dots { display: flex; gap: 5px; padding: 14px 16px; }
  .dots i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: dx-dots 1s infinite; }
  .dots i:nth-child(2) { animation-delay: .15s; } .dots i:nth-child(3) { animation-delay: .3s; }
  .as-chips { display: flex; gap: 6px; padding: 0 12px 8px; overflow-x: auto; scrollbar-width: none; }
  .as-chips button { flex: none; padding: 6px 12px; border: 1px solid var(--k-line, rgba(0, 0, 0, .14)); border-radius: 999px; background: transparent; font-size: 12.5px; cursor: pointer; white-space: nowrap; }
  .as-chips button:hover { background: var(--k-hi, rgba(0, 0, 0, .05)); }
  .as-in { margin: 0 12px 12px; padding: 8px; border: 1px solid var(--k-line, rgba(0, 0, 0, .14)); border-radius: var(--as-in-r, 18px); background: var(--as-field, var(--k-field, #f5f5f5)); }
  .ctx { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 3px 8px; margin-bottom: 6px; border: 1px dashed var(--k-line, rgba(0, 0, 0, .2)); border-radius: 8px; background: transparent; font-size: 12px; color: var(--k-mut); cursor: pointer; }
  .ctx.on { border-style: solid; color: var(--k-ink); }
  .ctx span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fl { flex: none; width: 14px; height: 14px; border-radius: 3px; display: grid; place-items: center; color: #fff; font: 700 9px/1 system-ui; }
  .as-row { display: flex; align-items: center; gap: 6px; }
  .as-row input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; height: 32px; padding: 0 4px; }
  .send { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--as-acc, var(--k-acc, #0f6cbd)); color: #fff !important; font-size: 16px; cursor: pointer; }
  .send:disabled { opacity: .35; cursor: default; }
</style>
