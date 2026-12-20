<!-- The browser's own pages every chat browser has: history, bookmarks, downloads, extensions. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display, type Tab } from "$lib/sim.svelte";
  import AiFavicon from "./AiFavicon.svelte";
  import { ago, download } from "./util";
  import { urlOf, isSite, type AiBase } from "./base.svelte";

  let { base, page }: { base: AiBase; page: "history" | "bookmarks" | "downloads" | "extensions" } = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let q = $state("");
  const now = Date.now();
  const hit = (a: string, b: string) => !q || (a + " " + b).toLowerCase().includes(q.toLowerCase());
  const visits = $derived([...sim.visits].reverse().filter((v) => hit(v.title, v.url)));
  const marks = $derived(sim.bookmarks.filter((v) => hit(v.title, v.url)));
  const open = $derived(sim.tabs.filter((x) => isSite(urlOf(x)) && x.page));
  const ideas: [string, string, string][] = [["home.ice/", "Льдина", "The Floe"], ["wiki.ice/tree", "Древо браузеров", "Browser family tree"], ["news.ice/", "Ледовые ведомости", "The Ice Gazette"], ["penguin.ice/", "Страничка Пингвина", "Penguin's Home Page"]];
  function saveTab(x: Tab) {
    const u = urlOf(x), file = (u.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html";
    download(file, `<!doctype html><meta charset="utf-8"><title>${x.title}</title>\n${x.page?.html ?? ""}`, "text/html");
    base.saved = [...base.saved, { url: u, title: x.title, at: Date.now(), file }];
    base.say(t(`Сохранено: ${file}`, `Saved: ${file}`));
  }
</script>

{#snippet search(label: string)}<label class="s"><Icon name="magnifying-glass" /><input bind:value={q} placeholder={label} aria-label={label} /></label>{/snippet}
{#snippet line(url: string, title: string, sub: string, del: () => void, delLabel: string)}
  <li><button class="o" onclick={() => sim.newTab(url)}><AiFavicon {url} size={22} /><span class="x"><b>{title || display(url, true)}</b><small>{sub}</small></span></button>
    <button class="d" onclick={del} aria-label={delLabel} title={delLabel}><Icon name="x" /></button></li>
{/snippet}
{#snippet start(text: string)}
  <div class="none"><p>{text}</p><div>{#each ideas as [u, ru, en] (u)}<button onclick={() => sim.newTab(u)}><AiFavicon url={u} size={16} />{t(ru, en)}</button>{/each}</div></div>
{/snippet}

<div class="pg">
  <div class="in">
    {#if page === "history"}
      <header><h1>{t("История", "History")}</h1>{@render search(t("Поиск в истории", "Search history"))}
        <button class="b" disabled={!sim.visits.length} onclick={() => sim.confirm(t("Удалить всю историю посещений?", "Delete all browsing history?"), () => (sim.visits = []), { title: t("История", "History") })}><Icon name="trash" />{t("Очистить", "Clear")}</button></header>
      {#if visits.length}<ul>{#each visits as v (v.url)}{@render line(v.url, v.title, `${display(v.url, true)} · ${ago(now - v.at, sim.lang)} ${t("назад", "ago")}`, () => (sim.visits = sim.visits.filter((y) => y.url !== v.url)), t("Удалить из истории", "Remove from history"))}{/each}</ul>
      {:else}{@render start(q ? t("Ничего не нашлось.", "Nothing found.") : t("Здесь появятся страницы, которые вы откроете. Начните с этих:", "Pages you open will show up here. Start with these:"))}{/if}
    {:else if page === "bookmarks"}
      <header><h1>{t("Закладки", "Bookmarks")}</h1>{@render search(t("Поиск в закладках", "Search bookmarks"))}</header>
      {#if marks.length}<ul>{#each marks as v (v.url)}{@render line(v.url, v.title, display(v.url, true), () => sim.toggleBookmark(v.url, v.title), t("Убрать закладку", "Remove bookmark"))}{/each}</ul>
      {:else}{@render start(t("Закладок нет. Вот что можно открыть и отметить:", "No bookmarks. Here is what you could open and mark:"))}{/if}
    {:else if page === "downloads"}
      <header><h1>{t("Загрузки", "Downloads")}</h1><button class="b" disabled={!base.saved.length} onclick={() => (base.saved = [])}><Icon name="trash" />{t("Очистить список", "Clear list")}</button></header>
      {#if base.saved.length}<ul>{#each [...base.saved].reverse() as v (v.at + v.file)}{@render line(v.url, v.file, `${v.title} · ${ago(now - v.at, sim.lang)} ${t("назад", "ago")}`, () => (base.saved = base.saved.filter((y) => y !== v)), t("Убрать из списка", "Remove from list"))}{/each}</ul>{/if}
      {#if open.length}<h2>{t("Сохранить открытые страницы", "Save open pages")}</h2>
        <ul>{#each open as x (x.id)}<li><span class="o"><AiFavicon url={urlOf(x)} size={22} /><span class="x"><b>{x.title}</b><small>{display(urlOf(x), true)}</small></span></span><button class="b" onclick={() => saveTab(x)}><Icon name="download-simple" />{t("Сохранить", "Save")}</button></li>{/each}</ul>
      {:else if !base.saved.length}{@render start(t("Сохранённых страниц пока нет. Откройте любую и сохраните её:", "No saved pages yet. Open one and save it:"))}{/if}
    {:else}
      <header><h1>{t("Расширения", "Extensions")}</h1></header>
      <div class="ex">{#each base.extList as x (x.id)}
        <label class:on={x.on}><span class="i"><Icon name={x.icon} size="22px" /></span><b>{x.name}</b><small>{x.text}</small><input type="checkbox" role="switch" checked={x.on} onchange={() => base.toggleExt(x.id)} aria-label={x.name} /></label>
      {/each}</div>
      <p class="n">{t("Расширения меняют страницы во всех вкладках. Проверьте на страничке Пингвина.", "Extensions change pages in every tab. Try them on Penguin's home page.")} <button onclick={() => sim.newTab("penguin.ice/")}>{t("Открыть", "Open it")}</button></p>
    {/if}
  </div>
</div>

<style>
  .pg { height: 100%; overflow: auto; background: var(--ai-page, #fff); color: var(--ai-ink, #111); user-select: text; }
  .in { max-width: 760px; margin: 0 auto; padding: 34px 24px 60px; }
  header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
  h1 { flex: 1; margin: 0; font: var(--ai-h1, 650 26px/1.15 inherit); font-family: var(--ai-head, inherit); letter-spacing: -.01em; }
  h2 { margin: 26px 0 8px; font-size: 14px; color: var(--ai-muted, #777); font-weight: 600; }
  .s { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 10px; background: var(--ai-card, rgba(127, 127, 127, .1)); color: var(--ai-muted, #777); }
  .s input { width: 170px; border: 0; outline: 0; background: none; color: var(--ai-ink, #111); font: inherit; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  li { display: flex; align-items: center; gap: 4px; border-radius: 12px; }
  li:hover { background: var(--ai-hov, rgba(127, 127, 127, .1)); }
  .o { flex: 1; min-width: 0; display: flex; align-items: center; gap: 13px; min-height: 52px; padding: 0 12px; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
  button.o { cursor: pointer; }
  .x { min-width: 0; display: grid; gap: 2px; }
  .x b, .x small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .x b { font-weight: 550; } small { color: var(--ai-muted, #777); }
  .d { width: 34px; height: 34px; margin-right: 6px; display: grid; place-items: center; border: 0; border-radius: 9px; background: none; color: var(--ai-muted, #777); cursor: pointer; }
  .d:hover { background: rgba(127, 127, 127, .2); color: var(--ai-ink, #111); }
  .b { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 13px; margin-right: 4px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .3)); border-radius: 10px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .b:hover:not(:disabled) { background: var(--ai-hov, rgba(127, 127, 127, .12)); } .b:disabled { opacity: .4; cursor: default; }
  .none { padding: 26px; border-radius: 18px; background: var(--ai-card, rgba(127, 127, 127, .08)); }
  .none p { margin: 0 0 14px; color: var(--ai-muted, #777); }
  .none div { display: flex; flex-wrap: wrap; gap: 8px; }
  .none button { display: inline-flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 14px; border: 0; border-radius: 999px; background: var(--ai-pop, #fff); box-shadow: 0 0 0 1px var(--ai-line, rgba(127, 127, 127, .25)); color: inherit; font: inherit; font-weight: 550; cursor: pointer; }
  .none button:hover { color: var(--ai-acc, #2563eb); }
  .ex { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
  .ex label { position: relative; display: grid; gap: 6px; align-content: start; padding: 16px; border-radius: 16px; background: var(--ai-card, rgba(127, 127, 127, .08)); cursor: pointer; }
  .ex label.on { box-shadow: 0 0 0 2px var(--ai-acc, #2563eb); }
  .ex .i { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; background: var(--ai-acc, #2563eb); color: var(--ai-acc-ink, #fff); }
  .ex small { line-height: 1.4; }
  .ex input { position: absolute; right: 14px; top: 14px; width: 20px; height: 20px; accent-color: var(--ai-acc, #2563eb); }
  .n { margin-top: 18px; color: var(--ai-muted, #777); } .n button { border: 0; padding: 0; background: none; color: var(--ai-acc, #2563eb); font: inherit; text-decoration: underline; cursor: pointer; }
  @media (pointer: coarse) { .d, .b { min-height: 40px; min-width: 40px; } .s input { font-size: 16px; } }
</style>
