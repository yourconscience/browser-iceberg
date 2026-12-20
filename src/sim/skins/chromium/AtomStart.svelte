<!-- Atom's start page: the farewell notice, search with Marusya, visual bookmarks and the Pulse feed. Or just the search box. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { display } from "$lib/sim.svelte";
  import { favOf, siteName, type Cr } from "./kit.svelte";
  import CrFeed from "./CrFeed.svelte";
  let { cr, onask, phone = false }: { cr: Cr; onask: (q: string) => void; phone?: boolean } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let q = $state("");
  let editing = $state(false);
  let edit = $state<{ i: number; title: string; url: string } | null>(null);
  const plain = $derived(cr.set.x.plain === true);
  const note = $derived(cr.set.x.byeSeen !== true);
  const tint = (url: string) => favOf(url, cr.ru) ?? { bg: `hsl(${[...url].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7)} 45% 42%)`, ch: (url[0] ?? "?").toUpperCase() };
  const ABOUT: Record<string, [string, string]> = { "home.ice/": ["Стартовая страница", "Start page"], "wiki.ice/": ["Все браузеры", "Every browser"], "news.ice/": ["Хроника и новости", "Chronicle and news"], "test.ice/": ["Что умеет браузер", "What this browser can do"], "penguin.ice/": ["Личная страничка", "A personal page"], "w3.ice/": ["С чего начался веб", "Where the web began"], "wiki.ice/tree": ["Кто от кого произошёл", "Who descends from whom"] };
  function save(e: Event) {
    e.preventDefault();
    if (!edit) return;
    let url = edit.url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./, "");
    if (!url) return;
    if (!url.includes("/")) url += "/";
    const list = [...cr.shortcuts], item = { title: edit.title.trim(), url };
    if (edit.i < 0) list.push(item); else list[edit.i] = item;
    cr.setShortcuts(list);
    edit = null;
  }
</script>

<div class="as" class:plain class:phone>
  {#if note}<div class="bye" role="status"><Icon name="info" size="22px" /><p><b>{t("Atom больше не обновляется.", "Atom is no longer updated.")}</b> {t("13 сентября 2024 года VK остановила загрузки и обновления.", "On 13 September 2024 VK stopped downloads and updates.")}</p><button onclick={() => sim.go("wiki.ice/atom")}>{t("Подробнее", "Read more")}</button><button class="x" onclick={() => cr.saveX("byeSeen", true)} aria-label={t("Закрыть сообщение", "Dismiss the notice")}><Icon name="x" size="16px" /></button></div>{/if}
  <div class="tp">{#if plain}<span class="lg">{@html mark(sim.b)}</span>{/if}
    <form onsubmit={(e) => { e.preventDefault(); if (q.trim()) cr.navigate(q); }}><Icon name="magnifying-glass" size="20px" /><input bind:value={q} placeholder={t("Найти в интернете", "Search the internet")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" /><button type="button" class="mic" onclick={() => onask("")} aria-label={t("Спросить Марусю", "Ask Marusya")} title={t("Спросить Марусю", "Ask Marusya")}><Icon name="microphone" size="18px" /></button><button class="go">{t("Найти", "Search")}</button></form></div>
  {#if !plain}
    <section class="vb"><header><h2>{t("Визуальные закладки", "Visual bookmarks")}</h2><button class:on={editing} aria-pressed={editing} onclick={() => (editing = !editing)}><Icon name={editing ? "check" : "pencil-simple"} size="15px" />{editing ? t("Готово", "Done") : t("Изменить", "Edit")}</button></header>
      <div class="gr">{#each cr.shortcuts as s, i (s.url + i)}{@const f = tint(s.url)}<div class="c" class:ed={editing}><button class="op" onclick={() => (editing ? (edit = { i, title: s.title || siteName(s.url, cr.ru), url: s.url }) : sim.go(s.url))}><span style:background="linear-gradient(140deg, {f.bg}, color-mix(in srgb, {f.bg} 55%, #000))"><i>{f.ch}</i></span><b>{s.title || siteName(s.url, cr.ru)}</b><small>{ABOUT[s.url] ? cr.tt(ABOUT[s.url]) : display(s.url, true)}</small></button>{#if editing}<button class="rm" onclick={() => cr.setShortcuts(cr.shortcuts.filter((_, k) => k !== i))} aria-label={t(`Убрать: ${s.title || siteName(s.url, true)}`, `Remove ${s.title || siteName(s.url, false)}`)}><Icon name="x" size="14px" /></button>{/if}</div>{/each}
        <div class="c add"><button class="op" onclick={() => (edit = { i: -1, title: "", url: "" })}><span><Icon name="plus" size="26px" /></span><b>{t("Добавить", "Add")}</b><small>{t("Ваш сайт", "Your own site")}</small></button></div></div></section>
    <section class="pu"><CrFeed {cr} variant="cards" title={t("Пульс", "Pulse")} step={6} /></section>
  {/if}
  <button class="md" onclick={() => cr.saveX("plain", !plain)}><Icon name={plain ? "squares-four" : "minus"} size="15px" />{plain ? t("Показать закладки и «Пульс»", "Show bookmarks and Pulse") : t("Оставить только поиск", "Leave only the search box")}</button>
  {#if edit}<div class="sc"><form class="dl" onsubmit={save}><b>{edit.i < 0 ? t("Новая закладка", "New bookmark") : t("Закладка", "Bookmark")}</b><input bind:value={edit.url} placeholder="news.ice" aria-label={t("Адрес", "Address")} /><input bind:value={edit.title} placeholder={t("Название", "Name")} aria-label={t("Название", "Name")} /><div><button type="button" onclick={() => (edit = null)}>{t("Отмена", "Cancel")}</button><button class="pri" disabled={!edit.url.trim()}>{t("Сохранить", "Save")}</button></div></form></div>{/if}
</div>

<style>
  .as { position: absolute; inset: 0; overflow: auto; padding: 22px 24px 40px; box-sizing: border-box; background: var(--ip-bg); color: var(--ip-ink); font: 14px/1.4 var(--cr-font); container-type: inline-size; } button { font: inherit; cursor: default; }
  .bye { display: flex; align-items: center; gap: 12px; width: min(960px, 100%); margin: 0 auto 18px; padding: 10px 10px 10px 18px; box-sizing: border-box; border-radius: 14px; background: color-mix(in srgb, #ffb400 20%, var(--ip-card)); } .bye > :global(.ic) { color: #e08a00; flex: none; } .bye p { flex: 1; margin: 0; } .bye button { min-height: 34px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--ip-card); color: inherit; font-weight: 500; flex: none; } .bye .x { width: 34px; padding: 0; background: transparent; display: grid; place-items: center; }
  .tp { display: grid; justify-items: center; gap: 22px; margin: 14px 0 26px; } .plain .tp { margin-top: 18cqh; padding-top: 110px; } .lg :global(.mk) { --s: 76px; }
  .tp form { display: flex; align-items: center; gap: 10px; width: min(680px, 100%); height: 54px; padding: 0 6px 0 18px; box-sizing: border-box; border-radius: 16px; background: var(--ip-card); color: var(--ip-muted); box-shadow: 0 2px 14px rgba(10, 40, 80, .1); } .tp form:focus-within { box-shadow: 0 0 0 2px var(--ip-accent); } .tp input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ip-ink); font: inherit; font-size: 16px; } .mic { width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 30% 25%, #ff9bd0, #c13bff 45%, #5b3bff); color: #fff; flex: none; } .mic:hover { filter: brightness(1.12); } .go { height: 42px; padding: 0 22px; border: 0; border-radius: 12px; background: #0077ff; color: #fff; font-weight: 600; flex: none; } .go:hover { background: #0068e0; }
  .vb, .pu { width: min(960px, 100%); margin: 0 auto 30px; --feed-card: var(--ip-card); --feed-r: 16px; --feed-on: #0077ff; --feed-on-ink: #fff; --feed-hi: var(--ip-accent); } .vb header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; } h2 { margin: 0; font: 700 20px/1.2 var(--cr-font); } .vb header button { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 0; border-radius: 10px; background: transparent; color: var(--ip-muted); } .vb header button:hover, .vb header .on { background: var(--ip-card); color: var(--ip-ink); }
  .gr { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; } .c { position: relative; min-width: 0; } .op { display: grid; width: 100%; padding: 0 0 10px; border: 0; border-radius: 16px; overflow: hidden; background: var(--ip-card); color: inherit; text-align: left; cursor: pointer; box-shadow: 0 1px 3px rgba(10, 40, 80, .12); transition: transform .12s, box-shadow .12s; } .op:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(10, 40, 80, .18); } .op span { height: 84px; display: grid; place-items: center; color: #fff; } .op i { font: 800 38px/1 "Onest", var(--cr-font); letter-spacing: -.03em; } .op b, .op small { padding: 0 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .op b { margin-top: 9px; font-weight: 600; } .op small { color: var(--ip-muted); } .ed .op { outline: 2px dashed var(--ip-accent); outline-offset: -2px; } .add span { color: var(--ip-muted); background: var(--ip-field); }
  .rm { position: absolute; right: 8px; top: 8px; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .55); color: #fff; display: grid; place-items: center; } .rm:hover { background: #e0244a; }
  .md { display: flex; align-items: center; gap: 7px; min-height: 36px; margin: 0 auto; padding: 0 16px; border: 0; border-radius: 12px; background: transparent; color: var(--ip-muted); } .md:hover { background: var(--ip-card); color: var(--ip-ink); }
  .sc { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(0, 0, 0, .4); } .dl { display: grid; gap: 12px; width: min(360px, calc(100% - 32px)); padding: 20px; box-sizing: border-box; border-radius: 16px; background: var(--cr-menu-bg); box-shadow: 0 20px 60px rgba(0, 0, 0, .4); } .dl b { font-size: 17px; } .dl input { height: 40px; padding: 0 12px; border: 1px solid var(--ip-line); border-radius: 10px; outline: 0; background: var(--ip-bg); color: inherit; font: inherit; } .dl input:focus { border-color: var(--ip-accent); } .dl div { display: flex; justify-content: flex-end; gap: 8px; } .dl button { min-height: 38px; padding: 0 18px; border: 0; border-radius: 10px; background: var(--ip-field); color: inherit; } .dl .pri { background: #0077ff; color: #fff; } .dl button:disabled { opacity: .45; }
  @container (max-width: 760px) { .gr { grid-template-columns: repeat(3, 1fr); } }
  @container (max-width: 520px) { .gr { grid-template-columns: repeat(2, 1fr); gap: 10px; } .bye { flex-wrap: wrap; padding: 12px; } .bye p { flex: 1 1 200px; } .go { padding: 0 14px; } .op span { height: 70px; } }
  .phone { padding: 14px 12px 30px; }
  @media (pointer: coarse) { .vb header button, .md, .bye button { min-height: 42px; } .rm { width: 36px; height: 36px; } }
</style>
