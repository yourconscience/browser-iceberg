<!--
  The chat about the page in Nook, Dew and Yab. No model behind it: answers are put together from the
  open page and the .ice index, and every sentence leads to its source.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiMessages from "../shared/AiMessages.svelte";
  import { answerIndex, docsOfTabs, respond } from "../shared/brain";
  import { msg, showCite, type Msg } from "../shared/util";

  interface Props { sim: Sim; name: string; compact: boolean; onclose: () => void; onopen: (url: string) => void }
  let { sim, name, compact, onclose, onopen }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let msgs = $state<Msg[]>([]);
  let q = $state("");
  let input = $state<HTMLInputElement>();
  $effect(() => { if (!compact) input?.focus(); });
  const docs = $derived(sim.tab?.page && sim.url !== "newtab" ? docsOfTabs([sim.tab]) : []);
  const ideas = $derived(docs.length
    ? [t("Коротко, о чём эта страница?", "Sum up this page"), t("Какие здесь ссылки?", "List the links here")]
    : [t("Чем Arc отличается от Zen?", "Compare Arc and Zen"), t("Кто сделал первый браузер?", "Who made the first browser?")]);

  function ask(text: string) {
    const s = text.trim();
    if (!s) return;
    q = "";
    const about = docs;
    msgs.push(msg({ who: "me", text: s }), msg({ who: "ai", wait: about.length ? t(`Читаю «${about[0].title}»`, `Reading “${about[0].title}”`) : t("Ищу в сети .ice", "Searching the .ice web") }));
    const id = msgs[msgs.length - 1].id;
    sim.later(() => {
      const m = msgs.find((x) => x.id === id);
      if (!m) return;
      m.wait = undefined;
      m.a = about.length ? respond(s, about, sim.lang) : answerIndex(s, sim.lang);
    }, 620);
  }
</script>

<aside class="ka" class:compact class:dark={sim.dark} aria-label={t(`Чат ${name}`, `${name} chat`)}>
  <header><Icon name="star-four" size="17px" /><b>{t(`Спросить ${name}`, `Ask ${name}`)}</b>
    {#if msgs.length}<button onclick={() => (msgs = [])} title={t("Новый разговор", "New chat")} aria-label={t("Новый разговор", "New chat")}><Icon name="note-pencil" /></button>{/if}
    <button onclick={onclose} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button>
  </header>
  <div class="th">
    {#if msgs.length}
      <AiMessages {msgs} oncite={(c) => void showCite(sim, c, onopen)} onlink={onopen} onfollow={ask} />
    {:else}
      <p class="hi">{docs.length ? t(`Спросите что-нибудь про «${docs[0].title}».`, `Ask something about “${docs[0].title}”.`) : t("Откройте страницу или спросите про любой браузер.", "Open a page or ask about any browser.")}</p>
      {#each ideas as i (i)}<button class="idea" onclick={() => ask(i)}>{i}</button>{/each}
    {/if}
  </div>
  <form onsubmit={(e) => { e.preventDefault(); ask(q); }}>
    <input bind:this={input} bind:value={q} placeholder={t("Вопрос о странице", "Ask about this page")} aria-label={t("Вопрос", "Question")} autocomplete="off" />
    <button type="submit" disabled={!q.trim()} aria-label={t("Отправить", "Send")}><Icon name="arrow-up" /></button>
  </form>
</aside>

<style>
  .ka { --ai-acc: #2f7fe0; position: relative; z-index: 4; flex: none; width: 330px; margin: 8px 8px 8px 0; display: flex; flex-direction: column; border-radius: 10px; overflow: hidden; background: rgba(255, 255, 255, .94); color: #1d1d1f; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12); user-select: text; -webkit-user-select: text; animation: in .18s ease-out; }
  .ka.dark { background: #202024; color: #f2f2f7; }
  @keyframes in { from { transform: translateX(16px); opacity: 0; } }
  header { display: flex; align-items: center; gap: 7px; height: 42px; padding: 0 6px 0 13px; } header b { flex: 1; }
  button { font: inherit; color: inherit; cursor: pointer; }
  header button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: none; opacity: .65; } header button:hover { background: rgba(127, 127, 127, .16); opacity: 1; }
  .th { flex: 1; min-height: 0; overflow: auto; padding: 8px 14px; font-size: 13.5px; line-height: 1.5; }
  .hi { margin: 6px 0 12px; opacity: .7; }
  .idea { display: block; width: 100%; margin-bottom: 6px; padding: 10px 12px; border: 0; border-radius: 11px; background: rgba(127, 127, 127, .12); text-align: left; } .idea:hover { background: rgba(127, 127, 127, .2); }
  form { display: flex; align-items: center; gap: 6px; margin: 8px 10px 10px; padding: 0 5px 0 13px; height: 42px; border-radius: 13px; background: rgba(127, 127, 127, .13); }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 14px; color: inherit; }
  form button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--ai-acc); color: #fff; } form button:disabled { opacity: .35; cursor: default; }
  .compact { position: absolute; inset: auto 0 0; z-index: 60; width: auto; height: 72%; margin: 0; border-radius: 18px 18px 0 0; box-shadow: 0 -20px 60px -20px rgba(0, 0, 0, .5); }
  .compact header button, .compact form button { width: 40px; height: 40px; } .compact form { height: 48px; } .compact input { font-size: 16px; }
  @media (prefers-reduced-motion: reduce) { .ka { animation: none; } }
</style>
