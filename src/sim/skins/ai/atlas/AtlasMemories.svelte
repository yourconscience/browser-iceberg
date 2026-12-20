<!-- Browser memories: what ChatGPT remembers of the pages visited, one line each, deletable. -->
<script lang="ts" module>export interface Memory { url: string; title: string; at: number; gist: string }</script>
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { ago } from "../shared/util";
  import { hostOf, type AiBase } from "../shared/base.svelte";
  interface Props { base: AiBase; on: boolean; list: Memory[]; onask: (q: string) => void }
  let { base, on = $bindable(), list = $bindable(), onask }: Props = $props();
  // svelte-ignore state_referenced_locally
  const t = base.t, sim = base.sim;
  let q = $state("");
  const hosts = $derived([...new Set(list.map((m) => hostOf(m.url)))]);
  const shown = $derived([...list].reverse().filter((m) => !q || (m.title + m.gist).toLowerCase().includes(q.toLowerCase())));
</script>

<div class="m"><div class="in">
  <h1>{t("Память браузера", "Browser memories")}</h1>
  <p class="l">{t("ChatGPT запоминает по одной фразе с каждой открытой страницы и использует их в ответах и подсказках. Всё хранится в этом браузере, любую запись можно удалить.", "ChatGPT keeps one sentence from each page you open and uses it in answers and suggestions. Everything stays in this browser and any entry can be deleted.")}</p>
  <div class="sw"><div><b>{t("Запоминать страницы", "Remember pages")}</b><small>{on ? t("Включено: новые страницы добавляются сами", "On: new pages are added by themselves") : t("Выключено: старые записи остались", "Off: earlier entries are still here")}</small></div><button class="tg" role="switch" aria-checked={on} aria-label={t("Запоминать страницы", "Remember pages")} onclick={() => (on = !on)}><i></i></button></div>
  {#if list.length}
    <div class="bar"><label><Icon name="magnifying-glass" /><input bind:value={q} placeholder={t("Поиск в памяти", "Search memories")} aria-label={t("Поиск в памяти", "Search memories")} /></label><button onclick={() => onask(t("О чём я читал?", "What have I been reading?"))}><Icon name="chat-circle" />{t("Спросить о прочитанном", "Ask about what I read")}</button><button class="del" onclick={() => sim.confirm(t("Удалить всю память браузера?", "Delete all browser memories?"), () => (list = []), { title: t("Память браузера", "Browser memories") })}><Icon name="trash" />{t("Удалить всё", "Delete all")}</button></div>
    {#each hosts as h (h)}{@const ms = shown.filter((m) => hostOf(m.url) === h)}{#if ms.length}
      <section><header><AiFavicon url={ms[0].url} size={18} /><b>{h}</b><button class:off={base.blocked.includes(h)} aria-pressed={!base.blocked.includes(h)} onclick={() => (base.blocked = base.blocked.includes(h) ? base.blocked.filter((x) => x !== h) : [...base.blocked, h])}><Icon name={base.blocked.includes(h) ? "eye-slash" : "eye"} />{base.blocked.includes(h) ? t("ChatGPT не видит сайт", "Hidden from ChatGPT") : t("ChatGPT видит сайт", "Visible to ChatGPT")}</button></header>
        {#each ms as m (m.url)}<div class="row"><button class="o" onclick={() => sim.newTab(m.url)}><b>{m.title}</b><span>{m.gist}</span><small>{ago(Date.now() - m.at, sim.lang)} {t("назад", "ago")}</small></button><button class="x" onclick={() => (list = list.filter((y) => y.url !== m.url))} aria-label={t(`Забыть «${m.title}»`, `Forget “${m.title}”`)}><Icon name="x" /></button></div>{/each}</section>
    {/if}{/each}
  {:else}
    <div class="none"><Icon name="brain" size="30px" /><p>{on ? t("Пока пусто. Откройте страницу, и здесь появится запись о ней.", "Empty so far. Open a page and a note about it appears here.") : t("Память пуста и выключена.", "Memory is empty and off.")}</p><div>{#each [["wiki.ice/tree", t("Древо браузеров", "Family tree")], ["news.ice/", t("Газета", "The Gazette")], ["penguin.ice/", t("Пингвин", "Penguin")]] as [u, l] (u)}<button onclick={() => { on = true; sim.newTab(u); }}><AiFavicon url={u} size={16} />{l}</button>{/each}</div></div>
  {/if}
</div></div>

<style>
  .m { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); } .in { max-width: 720px; margin: 0 auto; padding: 40px 24px 70px; } h1 { margin: 0 0 8px; font-size: 28px; font-weight: 600; letter-spacing: -.02em; } .l { margin: 0 0 20px; color: var(--ai-muted); line-height: 1.5; font-size: 14.5px; }
  button { font: inherit; color: inherit; cursor: pointer; } small { color: var(--ai-muted); }
  .sw { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 18px; background: var(--ai-card); } .sw > div { flex: 1; display: grid; gap: 3px; } .tg { width: 46px; height: 28px; padding: 3px; border: 0; border-radius: 999px; background: rgba(127, 127, 127, .4); } .tg i { display: block; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .15s; } .tg[aria-checked="true"] { background: var(--ai-acc); } .tg[aria-checked="true"] i { transform: translateX(18px); }
  .bar { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 6px; } .bar label { flex: 1; min-width: 170px; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border-radius: 999px; background: var(--ai-chip); color: var(--ai-muted); } .bar input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ai-ink); font: inherit; } .bar button, .none button { display: inline-flex; align-items: center; gap: 7px; min-height: 38px; padding: 0 15px; border: 1px solid var(--ai-line); border-radius: 999px; background: none; } .bar button:hover, .none button:hover { background: var(--ai-hov); } .del { color: #d1283a !important; }
  section { margin-top: 22px; } header { display: flex; align-items: center; gap: 9px; padding: 0 4px 6px; } header b { flex: 1; } header button { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 11px; border: 0; border-radius: 999px; background: var(--ai-user-bg); font-size: 12.5px; } header .off { background: var(--ai-chip); color: var(--ai-muted); }
  .row { display: flex; align-items: center; border-radius: 14px; } .row:hover { background: var(--ai-hov); } .o { flex: 1; min-width: 0; display: grid; gap: 3px; padding: 11px 14px; border: 0; background: none; text-align: left; } .o b { font-weight: 550; } .o span { color: var(--ai-ink); opacity: .8; line-height: 1.4; } .x { width: 38px; height: 38px; margin-right: 6px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--ai-muted); } .x:hover { background: var(--ai-chip); }
  .none { margin-top: 24px; padding: 36px 20px; display: grid; justify-items: center; gap: 12px; border-radius: 20px; background: var(--ai-card); color: var(--ai-muted); text-align: center; } .none p { margin: 0; } .none div { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .none button { color: var(--ai-ink); background: var(--ai-pop); }
</style>
