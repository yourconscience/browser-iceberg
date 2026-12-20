<!-- 360's start page: search with engines to choose from, a dense portal of links by engine, and a hot list. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { BROWSERS, enginesOf, engineOf, nameOf } from "$lib/catalog";
  import { iceNews, hash } from "../distinct/kit";
  import { SITES, favOf, siteName, type Cr } from "./kit.svelte";

  let { cr, stopped, onbad }: { cr: Cr; stopped: number; onbad: () => void } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const lang = $derived<"ru" | "en">(cr.ru ? "ru" : "en");
  let q = $state("");
  let where = $state("web");
  let page = $state(0);
  const WHERE = $derived([["web", t("Сеть", "Web")], ["wiki", t("Энциклопедия", "Encyclopedia")], ["years", t("По годам", "By year")]]);
  function search(e: Event) {
    e.preventDefault();
    const s = q.trim();
    if (!s) return;
    const hit = where === "wiki" ? BROWSERS.find((b) => [nameOf(b, "ru"), nameOf(b, "en"), b.id].some((n) => n.toLowerCase().includes(s.toLowerCase()))) : null;
    if (hit) sim.go("wiki.ice/" + hit.id);
    else if (where === "years") sim.go("search.ice/?q=" + encodeURIComponent(s.match(/\d{4}/)?.[0] ?? s));
    else cr.navigate(s);
  }
  const short = (s: string) => s.replace(/\s*\(.*\)/, "");
  const rows = $derived(enginesOf("desktop").map((e) => ({ e, list: BROWSERS.filter((b) => b.form === "desktop" && engineOf(b).id === e.id).sort((a, b) => b.bracket - a.bracket).slice(0, 5) })).filter((r) => r.list.length).sort((a, b) => b.list.length - a.list.length));
  const hot = $derived(iceNews(sim, 400).filter((x) => x.b?.form !== "mobile").map((x) => ({ x, h: hash("360" + x.title) })).sort((a, b) => a.h - b.h).map((v) => v.x));
  const shown = $derived(Array.from({ length: 10 }, (_, i) => hot[(page * 10 + i) % hot.length]));
  const today = $derived.by(() => { const d = new Date(); d.setFullYear(sim.year); return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", { weekday: "long", day: "numeric", month: "long" }); });
</script>

<div class="nv"><div class="in">
  <header><span class="lg">{@html mark(sim.b)}</span><div><b>360 导航</b><small>{t("Навигация по сети", "Site navigation")}</small></div>
    <form onsubmit={search}><div class="wh" role="tablist">{#each WHERE as [id, l] (id)}<button type="button" role="tab" aria-selected={where === id} class:on={where === id} onclick={() => (where = id)}>{l}</button>{/each}</div>
      <div class="box"><input bind:value={q} placeholder={where === "years" ? "1998" : t("Что искать?", "What are you looking for?")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" /><button>{t("Искать", "Search")}</button></div></form>
    <div class="dt"><b>{today}</b><small><Icon name="cloud" size="15px" /> −12° {t("на льдине", "on the floe")}</small></div></header>
  <div class="top">{#each SITES as s (s.url)}{@const f = favOf(s.url, cr.ru)}<button onclick={() => sim.go(s.url)}><i style:background={f?.bg}>{f?.ch}</i>{siteName(s.url, cr.ru)}</button>{/each}<button onclick={() => sim.go("wiki.ice/tree")}><i style:background="#18b04c"><Icon name="tree-structure" size="15px" /></i>{t("Древо", "Family tree")}</button><button onclick={onbad}><i style:background="#d93025"><Icon name="warning" size="15px" /></i>{t("Опасный сайт", "Dangerous site")}</button></div>
  <div class="cols">
    <section class="por"><h2>{t("Браузеры по движкам", "Browsers by engine")}</h2>
      {#each rows as r (r.e.id)}<div class="r"><b style:color={cr.dark ? r.e.color : `color-mix(in srgb, ${r.e.color} 72%, #000)`}>{lang === "ru" ? r.e.nameRu : r.e.name}</b><span>{#each r.list as b (b.id)}<button onclick={() => sim.go("wiki.ice/" + b.id)}>{short(nameOf(b, lang))}</button>{/each}</span></div>{/each}
    </section>
    <aside><div class="hd"><h2>{t("Горячий список", "Hot list")}</h2><button onclick={() => (page = page + 1)}><Icon name="arrows-clockwise" size="14px" />{t("Другие", "Refresh")}</button></div>
      <ol>{#each shown as x, i (x.y + x.title)}<li><button onclick={() => sim.go(x.href)}><i class:h={i < 3}>{i + 1}</i><span>{x.title}</span><small>{x.y}</small></button></li>{/each}</ol>
      <div class="sc"><Icon name="shield-check" size="28px" /><span><b>{t(`Опасных сайтов остановлено: ${stopped}`, `Dangerous sites stopped: ${stopped}`)}</b><small>{t("Загрузки проверяются на лету", "Downloads are scanned on the fly")}</small></span></div></aside>
  </div>
</div></div>

<style>
  .nv { position: absolute; inset: 0; overflow: auto; background: linear-gradient(color-mix(in srgb, #18b04c 12%, var(--ip-bg)), var(--ip-bg) 260px); color: var(--cr-ink); font: 13px/1.35 var(--cr-font); container-type: inline-size; }
  .in { width: min(1120px, 100%); margin: 0 auto; padding: 22px 20px 40px; box-sizing: border-box; }
  header { display: flex; align-items: flex-end; gap: 14px; margin-bottom: 18px; } .lg :global(.mk) { --s: 52px; box-shadow: none; } header > div:nth-child(2) { display: grid; width: 130px; align-self: center; } header > div b { font-size: 18px; } small { color: var(--cr-muted); }
  form { flex: 1; } .wh { display: flex; gap: 2px; padding-left: 10px; } .wh button { min-height: 26px; padding: 0 12px; border: 0; border-radius: 6px 6px 0 0; background: transparent; color: var(--cr-muted); font: inherit; cursor: default; } .wh .on { background: #18b04c; color: #fff; }
  .box { display: flex; height: 42px; border: 2px solid #18b04c; border-radius: 8px; overflow: hidden; background: var(--ip-card); } .box input { flex: 1; min-width: 0; padding: 0 14px; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 15px; } .box button { padding: 0 26px; border: 0; background: #18b04c; color: #fff; font: 600 15px/1 var(--cr-font); cursor: default; } .box button:hover { background: #139a41; }
  .dt { display: grid; min-width: 170px; white-space: nowrap; text-align: right; align-self: center; } .dt b::first-letter { text-transform: uppercase; } .dt small { display: inline-flex; justify-content: flex-end; align-items: center; gap: 4px; }
  .top { display: grid; grid-template-columns: repeat(8, 1fr); margin-bottom: 14px; border-radius: 10px; background: var(--ip-card); box-shadow: var(--ip-shadow); } .top button { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 4px; border: 0; background: transparent; color: inherit; font: 500 13px/1.1 var(--cr-font); cursor: pointer; } .top button:hover { color: #14a344; } .top i { width: 24px; height: 24px; border-radius: 6px; display: grid; place-items: center; color: #fff; font: 700 12px/1 var(--cr-font); flex: none; }
  .cols { display: grid; grid-template-columns: 1fr 340px; gap: 14px; align-items: start; } section, aside { border-radius: 10px; background: var(--ip-card); box-shadow: var(--ip-shadow); padding: 14px 18px; min-width: 0; } h2 { margin: 0 0 8px; font: 600 15px/1.2 var(--cr-font); }
  .r { display: grid; grid-template-columns: 178px 1fr; align-items: center; min-height: 34px; border-top: 1px dashed var(--ip-line); } .r > b { font-weight: 600; } .r span { display: flex; flex-wrap: wrap; gap: 0 12px; } .r button { padding: 6px 4px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; } .r button:hover { color: #14a344; text-decoration: underline; }
  .hd { display: flex; justify-content: space-between; } .hd button { display: flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border: 0; border-radius: 5px; background: transparent; color: var(--cr-muted); font: inherit; cursor: default; } .hd button:hover { background: var(--cr-hover); }
  ol { margin: 0; padding: 0; list-style: none; } li button { display: flex; align-items: center; gap: 10px; width: 100%; height: 34px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; } li button:hover span { color: #14a344; } li i { width: 18px; height: 18px; border-radius: 4px; display: grid; place-items: center; background: var(--ip-field); font: 600 11px/1 var(--cr-font); flex: none; } li .h { background: #ff6a3d; color: #fff; } li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc { display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 12px 14px; border-radius: 8px; background: color-mix(in srgb, #18b04c 12%, transparent); color: #14a344; } .sc span { display: grid; color: var(--cr-ink); }
  @container (max-width: 900px) { header { flex-wrap: wrap; } .dt, header > div:nth-child(2) { display: none; } .cols { grid-template-columns: 1fr; } .top { grid-template-columns: repeat(4, 1fr); } .r { grid-template-columns: 1fr; padding: 6px 0; } .r span { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); } .r button { min-height: 36px; } li button { height: 42px; } .lg { display: none; } }
  @container (max-width: 520px) { .in { padding: 12px 10px 30px; } .top { grid-template-columns: repeat(2, 1fr); } .top button { justify-content: flex-start; padding-left: 16px; } .wh button { min-height: 38px; } form { flex: 1 1 100%; } }
</style>
