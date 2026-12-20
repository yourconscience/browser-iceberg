<!--
  The Morning Brief: one page for the day. Everything in it comes from this browser: pages visited,
  open tabs, the newest issue of the Ice Gazette and articles picked by the date.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, years } from "$lib/catalog";
  import { index, readPage } from "../shared/brain";
  import { loadPage } from "../shared/mini.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { urlOf, isSite, type AiBase } from "../shared/base.svelte";

  let { base, onask }: { base: AiBase; onask: (q: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  const now = new Date();
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  const day = $derived(now.toLocaleDateString(loc, { weekday: "long" }));
  const lead = (u: string) => index(sim.lang).find((d) => d.url === u)?.lead ?? "";
  const open = $derived(sim.tabs.filter((x) => isSite(urlOf(x))));
  const last = $derived([...sim.visits].reverse().filter((v) => !open.some((x) => urlOf(x) === v.url)).slice(0, 4));
  const gaz = $derived(readPage(loadPage(sim, "news.ice/"), "news.ice/"));
  const issue = $derived(gaz?.heads.find((h) => h.lvl === 2)?.text ?? "");
  const news = $derived((gaz?.paras ?? []).filter((p) => p.head === issue).slice(0, 4));
  const seed = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate();
  const picks = [0, 1, 2].map((k) => BROWSERS[(seed * 7 + k * 41) % BROWSERS.length]);
</script>

<div class="br">
  <span class="v l">{now.toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" })}</span>
  <span class="v r">{now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}</span>
  <article>
    <div class="hero">
      <svg viewBox="0 0 900 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="bs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d7ea0" /><stop offset=".62" stop-color="#cfd9cf" /><stop offset="1" stop-color="#f0d9b6" /></linearGradient><linearGradient id="bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f9fa8" /><stop offset="1" stop-color="#1c4a58" /></linearGradient></defs>
        <rect width="900" height="380" fill="url(#bs)" />
        <path d="M0 210 90 150l50 30 80-70 70 80 40-20 90 60H0z" fill="#8fa7ad" opacity=".7" />
        <path d="M440 240 560 96l34 34 44-62 70 88 30-24 162 108z" fill="#f3efe4" /><path d="M594 130l44-62 70 88-40 84-90 0z" fill="#b9c6c8" /><path d="M708 156l30-24 162 108H668z" fill="#d6d5c9" />
        <rect y="238" width="900" height="142" fill="url(#bw)" />
        <path d="M60 300c90-26 170-26 250 0s180 24 250 2 220-30 340-6v84H0v-66z" fill="#173d49" opacity=".55" />
        <path d="M120 262l60-44 46 30 40-18 52 34z" fill="#fbf8ee" /><path d="M150 266h150l-24 24h-96z" fill="#9fc0c4" opacity=".7" />
      </svg>
      <h1><i>{t("Утренняя", "The")}</i>{t("сводка", day + " Brief")}</h1>
    </div>
    <p class="sub">{t(`Сегодня ${day}. Открыто вкладок: ${open.length}, посещено страниц: ${sim.visits.length}.`, `${day}. ${open.length} ${open.length === 1 ? "tab" : "tabs"} open, ${sim.visits.length} ${sim.visits.length === 1 ? "page" : "pages"} visited.`)}</p>

    <section><h2>{t("Где вы остановились", "Where you left off")}</h2><div>
      {#each [...open.map((x) => ({ url: urlOf(x), title: x.title, id: x.id })), ...last.map((v) => ({ url: v.url, title: v.title, id: 0 }))].slice(0, 5) as v (v.url + v.id)}
        <button class="row" onclick={() => (v.id ? sim.switchTab(sim.tabs.findIndex((x) => x.id === v.id)) : sim.newTab(v.url))}><AiFavicon url={v.url} size={20} /><span><b>{v.title}</b><small>{lead(v.url) || display(v.url, true)}</small></span><em>{v.id ? t("вкладка", "tab") : t("история", "history")}</em></button>
      {:else}<button class="row" onclick={() => sim.newTab("home.ice/")}><AiFavicon url="home.ice/" size={20} /><span><b>{t("Начните с Льдины", "Start at the Floe")}</b><small>{lead("home.ice/")}</small></span></button>{/each}
    </div></section>
    <section><h2>{t("В газете", "In the Gazette")}</h2><div>
      <button class="h3" onclick={() => sim.newTab("news.ice/")}>{issue}<Icon name="arrow-right" /></button>
      <ul>{#each news as p, i (i)}<li>{p.text}</li>{/each}</ul>
    </div></section>
    <section><h2>{t("Почитать сегодня", "Worth reading today")}</h2><div class="cards">
      {#each picks as b (b.id)}<button onclick={() => sim.newTab("wiki.ice/" + b.id)}><b>{nameOf(b, sim.lang)}</b><small>{years(b)}</small><span>{b[sim.lang].h}</span></button>{/each}
    </div></section>
    <footer><span>{t("Собрано из ваших вкладок, истории и news.ice. Без нейросети.", "Put together from your tabs, history and news.ice. No model involved.")}</span><button onclick={() => onask(t("Что нового в браузерах?", "What is new in browsers?"))}>{t("Спросить о новостях", "Ask about the news")}</button></footer>
  </article>
</div>

<style>
  .br { position: relative; container-type: inline-size; height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); }
  article { max-width: 780px; margin: 0 auto; padding: 22px 0 60px; width: calc(100% - 150px); }
  .hero { position: relative; height: 330px; overflow: hidden; }
  .hero svg { width: 100%; height: 100%; display: block; }
  h1 { position: absolute; inset: 0; margin: 0; display: grid; place-content: center; text-align: center; color: #ffe81f; font: 500 76px/.95 "Tinos", "Iowan Old Style", Georgia, serif; letter-spacing: -.03em; text-transform: none; }
  h1 i { font-size: 46px; }
  .v { position: absolute; top: 140px; writing-mode: vertical-rl; font: italic 500 25px/1 "Tinos", Georgia, serif; color: var(--ai-ink); }
  .l { left: 26px; transform: rotate(180deg); } .r { right: 26px; }
  .sub { margin: 14px 0 30px; font: italic 17px/1.4 "Tinos", Georgia, serif; color: var(--ai-muted); }
  section { display: grid; grid-template-columns: 190px 1fr; gap: 24px; padding: 24px; margin-bottom: 12px; background: var(--ai-card); border-radius: 4px; }
  h2 { margin: 0; font: italic 500 24px/1.1 "Tinos", Georgia, serif; }
  section > div { display: grid; gap: 4px; min-width: 0; }
  .row { display: flex; align-items: center; gap: 12px; padding: 8px; margin: -2px -8px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; }
  .row:hover { background: var(--ai-hov); } .row span { flex: 1; min-width: 0; display: grid; gap: 2px; } .row em { font-style: normal; font-size: 12px; color: var(--ai-muted); }
  .row b, .row small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } small { color: var(--ai-muted); }
  .h3 { display: flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 16px; font-weight: 650; cursor: pointer; } .h3:hover { color: var(--ai-acc); }
  ul { margin: 6px 0 0; padding-left: 18px; line-height: 1.5; } li { margin: 5px 0; }
  .cards { grid-template-columns: repeat(3, 1fr); gap: 10px !important; }
  .cards button { display: grid; gap: 3px; align-content: start; padding: 12px; border: 1px solid var(--ai-line); border-radius: 10px; background: var(--ai-pop); color: inherit; font: inherit; text-align: left; cursor: pointer; } .cards button:hover { border-color: var(--ai-acc); } .cards span { line-height: 1.4; margin-top: 5px; }
  footer { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-top: 22px; color: var(--ai-muted); } footer button { min-height: 36px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--ai-acc); color: var(--ai-acc-ink); font: inherit; font-weight: 600; cursor: pointer; }
  @container (max-width: 640px) { article { width: calc(100% - 28px); padding-top: 14px; } .hero { height: 220px; } h1 { font-size: 50px; } h1 i { font-size: 32px; } .v { display: none; } section { grid-template-columns: 1fr; gap: 12px; padding: 18px; } .cards { grid-template-columns: 1fr; } }
</style>
