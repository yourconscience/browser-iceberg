<!-- Amigo's new tab page of 2014: a big search line and visual bookmarks with real page thumbnails. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { siteName, type Cr } from "./kit.svelte";
  import CrThumb from "./CrThumb.svelte";
  import CrFav from "./CrFav.svelte";
  let { cr, phone = false }: { cr: Cr; phone?: boolean } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let q = $state("");
  let where = $state("web");
  let edit = $state<{ i: number; url: string; title: string } | null>(null);
  const SCOPE = $derived([["web", t("Интернет", "Internet")], ["wiki", t("Энциклопедия", "Encyclopedia")], ["news", t("Новости", "News")]]);
  const THEMES: { id: string; n: [string, string]; c: string }[] = [{ id: "sky", n: ["Небо", "Sky"], c: "#dfe9f5" }, { id: "violet", n: ["Фиалка", "Violet"], c: "#dcd8f6" }, { id: "grass", n: ["Трава", "Grass"], c: "#dbeccb" }, { id: "paper", n: ["Бумага", "Paper"], c: "#f3efe6" }];
  const theme = $derived(THEMES.find((x) => x.id === cr.set.x.ntpTheme) ?? THEMES[0]);
  const title = (s: { url: string; title: string }) => s.title || siteName(s.url, cr.ru);
  function go(e: Event) {
    e.preventDefault();
    const s = q.trim();
    if (!s) return;
    const hit = where === "wiki" && BROWSERS.find((b) => [nameOf(b, "ru"), nameOf(b, "en"), b.id].some((n) => n.toLowerCase().includes(s.toLowerCase())));
    if (hit) sim.go("wiki.ice/" + hit.id); else if (where === "news") sim.go("search.ice/?q=" + encodeURIComponent(s)); else cr.navigate(s);
  }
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

<div class="am" class:phone style:--bg={theme.c}>
  <form class="sr" onsubmit={go}>
    <div class="sc" role="tablist">{#each SCOPE as [id, l] (id)}<button type="button" role="tab" aria-selected={where === id} class:on={where === id} onclick={() => (where = id)}>{l}</button>{/each}</div>
    <div class="bx"><input bind:value={q} aria-label={t("Поиск", "Search")} placeholder={where === "wiki" ? t("Название браузера", "Name of a browser") : ""} spellcheck="false" autocomplete="off" /><button>{t("Найти", "Search")}</button></div>
  </form>
  <div class="gr">
    {#each cr.shortcuts as s, i (s.url + i)}
      <div class="vb"><button class="op" onclick={() => sim.go(s.url)} title={display(s.url, true)}><span class="tb"><CrThumb {cr} url={s.url} /></span><span class="nm"><CrFav {cr} url={s.url} size={16} />{title(s)}</span></button>
        <div class="ct"><button onclick={() => (edit = { i, url: s.url, title: title(s) })} aria-label={t(`Изменить: ${title(s)}`, `Edit ${title(s)}`)} title={t("Изменить", "Edit")}><Icon name="gear" size="14px" /></button><button onclick={() => cr.setShortcuts(cr.shortcuts.filter((_, k) => k !== i))} aria-label={t(`Убрать: ${title(s)}`, `Remove ${title(s)}`)} title={t("Убрать", "Remove")}><Icon name="x" size="14px" /></button></div></div>
    {/each}
    {#if cr.shortcuts.length < 12}<button class="add" onclick={() => (edit = { i: -1, url: "", title: "" })}><Icon name="plus" size="30px" />{t("Добавить сайт", "Add a site")}</button>{/if}
  </div>
  <div class="ft"><span>{t("Фон:", "Background:")}</span>{#each THEMES as x (x.id)}<button class:on={theme.id === x.id} style:background={x.c} onclick={() => cr.saveX("ntpTheme", x.id)} aria-label={cr.tt(x.n)} aria-pressed={theme.id === x.id} title={cr.tt(x.n)}></button>{/each}<button class="lk" onclick={() => cr.open("bookmarks")}>{t("Все закладки", "All bookmarks")}</button><button class="lk" onclick={() => cr.open("history")}>{t("История", "History")}</button></div>
  {#if edit}<div class="sd"><form class="dl" onsubmit={save}><header>{edit.i < 0 ? t("Новая закладка", "New bookmark") : t("Закладка", "Bookmark")}<button type="button" onclick={() => (edit = null)} aria-label={t("Закрыть", "Close")}><Icon name="x" size="14px" /></button></header><label>{t("Адрес", "Address")}<input bind:value={edit.url} placeholder="news.ice" /></label><label>{t("Название", "Name")}<input bind:value={edit.title} /></label><footer><button class="ok" disabled={!edit.url.trim()}>{t("Сохранить", "Save")}</button><button type="button" onclick={() => (edit = null)}>{t("Отмена", "Cancel")}</button></footer></form></div>{/if}
</div>

<style>
  .am { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; padding: 26px 24px 14px; box-sizing: border-box; background: linear-gradient(#fff, var(--bg) 70%); color: #333; font: 13px/1.35 var(--cr-font); container-type: inline-size; } button { font: inherit; cursor: default; }
  .sr { width: min(620px, 100%); margin: 0 auto 24px; } .sc { display: flex; gap: 2px; margin-bottom: 4px; } .sc button { padding: 5px 10px; border: 0; border-radius: 3px; background: transparent; color: #2a6cb5; } .sc button:hover { text-decoration: underline; } .sc .on { color: #333; font-weight: 700; } .sc .on:hover { text-decoration: none; }
  .bx { display: flex; height: 38px; } .bx input { flex: 1; min-width: 0; padding: 0 12px; border: 2px solid #ffa800; border-right: 0; border-radius: 4px 0 0 4px; outline: 0; background: #fff; color: #222; font: 16px/1 var(--cr-font); } .bx button { padding: 0 26px; border: 1px solid #e08f00; border-radius: 0 4px 4px 0; background: linear-gradient(#ffc04a, #ffa200); color: #4a2c00; font: 700 15px/1 var(--cr-font); text-shadow: 0 1px 0 rgba(255, 255, 255, .4); } .bx button:hover { background: linear-gradient(#ffcb67, #ffad1c); } .bx button:active { background: #f29a00; }
  .gr { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 18px; width: min(860px, 100%); margin: 0 auto auto; } .vb { position: relative; min-width: 0; } .op { display: block; width: 100%; padding: 0; border: 1px solid #b4bfcc; border-radius: 4px; overflow: hidden; background: #fff; color: #333; text-align: left; box-shadow: 0 1px 3px rgba(0, 0, 0, .16); cursor: pointer; } .op:hover { border-color: #5a86c4; box-shadow: 0 0 0 2px rgba(90, 134, 196, .35), 0 2px 8px rgba(0, 0, 0, .22); } .tb { position: relative; display: block; aspect-ratio: 16 / 10; } .nm { display: flex; align-items: center; gap: 7px; height: 28px; padding: 0 8px; border-top: 1px solid #d8dee6; background: linear-gradient(#fbfcfd, #eef2f6); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .ct { position: absolute; right: 5px; top: 5px; display: flex; gap: 3px; opacity: 0; transition: opacity .12s; } .vb:hover .ct, .ct:focus-within { opacity: 1; } .ct button { width: 22px; height: 22px; padding: 0; border: 1px solid #8f9cab; border-radius: 3px; display: grid; place-items: center; background: linear-gradient(#fff, #e3e8ee); color: #444; } .ct button:hover { background: #fff; color: #000; }
  .add { min-height: 120px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border: 2px dashed #a9b6c5; border-radius: 4px; background: rgba(255, 255, 255, .4); color: #5d6e80; } .add:hover { background: rgba(255, 255, 255, .8); border-color: #5a86c4; color: #2a6cb5; }
  .ft { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 20px; color: #667; } .ft button:not(.lk) { width: 22px; height: 22px; padding: 0; border: 1px solid #93a1b0; border-radius: 3px; } .ft .on { box-shadow: 0 0 0 2px #5a86c4; } .lk { margin-left: 10px; padding: 4px; border: 0; background: none; color: #2a6cb5; } .lk:hover { text-decoration: underline; }
  .sd { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(255, 255, 255, .7); } .dl { width: min(380px, calc(100% - 24px)); border: 1px solid #9aa7b5; border-radius: 3px; background: #fff; box-shadow: 0 4px 22px rgba(0, 0, 0, .3); } .dl header { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; font-size: 16px; } .dl header button { width: 26px; height: 26px; padding: 0; border: 0; background: none; color: #777; display: grid; place-items: center; } .dl label { display: grid; gap: 4px; padding: 4px 16px 8px; } .dl input { height: 30px; padding: 0 8px; border: 1px solid #b4bfcc; border-radius: 2px; background: #fff; color: #222; font: inherit; outline: 0; } .dl input:focus { border-color: #4d90fe; } .dl footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px 16px; } .dl footer button { min-height: 28px; padding: 0 14px; border: 1px solid #b4bfcc; border-radius: 2px; background: linear-gradient(#f7f7f7, #e6e6e6); color: #333; } .dl .ok { border-color: #3079ed; background: linear-gradient(#4d90fe, #4787ed); color: #fff; } .dl button:disabled { opacity: .5; }
  @container (max-width: 700px) { .gr { grid-template-columns: repeat(3, 1fr); gap: 12px; } } @container (max-width: 480px) { .gr { grid-template-columns: repeat(2, 1fr); } .bx button { padding: 0 16px; } }
  .phone { padding: 14px 12px; }
  @media (pointer: coarse) { .ct { opacity: 1; } .ct button, .ft button:not(.lk) { width: 34px; height: 34px; } .bx { height: 46px; } .sc button, .lk { min-height: 40px; } .dl footer button { min-height: 42px; } .dl input { height: 42px; } .dl header button { width: 40px; height: 40px; } }
</style>
