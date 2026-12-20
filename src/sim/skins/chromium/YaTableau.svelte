<!--
  Yandex Browser's new tab page, the Tableau: the search line over a background from the gallery,
  coloured site tiles that can be renamed, removed and added, widgets, and the feed below.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { display } from "$lib/sim.svelte";
  import type { Cr } from "./kit.svelte";
  import { favOf, siteName } from "./kit.svelte";
  import { trackersFor } from "../webkit/wk.svelte";
  import CrScene, { SCENES } from "./CrScene.svelte";
  import CrFeed from "./CrFeed.svelte";

  interface Props { cr: Cr; onask: (q: string) => void; phone?: boolean }
  let { cr, onask, phone = false }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let q = $state("");
  let gallery = $state(false);
  let edit = $state<{ i: number; title: string; url: string } | null>(null);
  let deg = $state(true);
  let editing = $state(false);

  const bg = $derived<string>(cr.set.x.bg ?? (cr.dark ? "aurora" : "dawn"));
  const scene = $derived(SCENES.find((s) => s.id === bg));
  const plain = $derived(bg === "none");
  const blocked = $derived(sim.visits.reduce((n, v) => n + trackersFor(v.url).length, 0));
  const tint = (url: string) => favOf(url, cr.ru) ?? { bg: `hsl(${[...url].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7)} 45% 42%)`, ch: (url[0] ?? "?").toUpperCase() };
  const WEATHER = [{ d: ["Сейчас", "Now"], c: -12, i: "cloud" }, { d: ["Вечером", "Evening"], c: -17, i: "moon-stars" }, { d: ["Завтра", "Tomorrow"], c: -9, i: "sun" }, { d: ["Послезавтра", "In 2 days"], c: -6, i: "sun" }] as const;
  const temp = (c: number) => { const v = deg ? c : Math.round((c * 9) / 5 + 32); return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}°`; };

  function save() {
    if (!edit) return;
    let url = edit.url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./, "");
    if (!url) { edit = null; return; }
    if (!url.includes("/")) url += "/";
    const title = edit.title.trim() || siteName(url, cr.ru);
    const list = [...cr.shortcuts];
    if (edit.i < 0) list.push({ title, url }); else list[edit.i] = { title, url };
    cr.setShortcuts(list);
    edit = null;
  }
</script>

<div class="ya" class:plain class:phone class:editing class:ondark={scene?.dark || (plain && cr.dark)}>
  {#if !plain}<div class="bgw"><CrScene id={bg} /><div class="veil"></div></div>{/if}
  <div class="sc">
  <div class="top">
    <form class="box" onsubmit={(e) => { e.preventDefault(); if (q.trim()) cr.navigate(q); }}>
      <span class="lg">{@html mark(sim.b)}</span>
      <input bind:value={q} placeholder={t("Найдётся всё", "Find anything")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" />
      <button type="button" class="al" onclick={() => onask(q)} title={t("Спросить Алису", "Ask Alice")} aria-label={t("Спросить Алису", "Ask Alice")}><i class="orb"></i></button>
      <button class="go">{t("Найти", "Search")}</button>
    </form>
    <div class="asks">{#each [[t("Какая сегодня погода?", "What's the weather?")], [t("Кто сделал Netscape?", "Who made Netscape?")], [t("Сравни Chrome и Firefox", "Compare Chrome and Firefox")]] as [a] (a)}<button onclick={() => onask(a)}><i class="orb s"></i>{a}</button>{/each}</div>

    <div class="tiles">
      {#each cr.shortcuts as s, i (s.url + i)}
        {@const f = tint(s.url)}
        <div class="tile" style:--c={f.bg}>
          <button class="tl" onclick={() => sim.go(s.url)} title={s.title}><span class="ch">{f.ch}</span><span class="nm">{s.title}</span></button>
          <span class="act"><button onclick={() => (edit = { i, title: s.title, url: display(s.url, true) })} aria-label={t(`Изменить: ${s.title}`, `Edit ${s.title}`)} title={t("Изменить", "Edit")}><Icon name="pencil-simple" size="13px" /></button><button onclick={() => { cr.setShortcuts(cr.shortcuts.filter((_, k) => k !== i)); cr.flash(t("Плитка убрана", "Tile removed")); }} aria-label={t(`Убрать: ${s.title}`, `Remove ${s.title}`)} title={t("Убрать", "Remove")}><Icon name="x" size="13px" /></button></span>
        </div>
      {/each}
      {#if cr.shortcuts.length < 12}<div class="tile add"><button class="tl" onclick={() => (edit = { i: -1, title: "", url: "" })}><span class="ch"><Icon name="plus" size="26px" /></span><span class="nm">{t("Добавить", "Add")}</span></button></div>{/if}
    </div>

    <div class="wid">
      <button class="w we" onclick={() => (deg = !deg)} title={t("Сменить градусы", "Switch units")}>
        <span class="wh">{t("Погода на льдине", "Weather on the floe")}<small>{deg ? "°C" : "°F"}</small></span>
        <span class="wr">{#each WEATHER as x (x.d[1])}<span><small>{cr.tt([x.d[0], x.d[1]])}</small><Icon name={x.i} size="22px" /><b>{temp(x.c)}</b></span>{/each}</span>
      </button>
      <div class="w rc"><span class="wh">{t("Недавние страницы", "Recent pages")}</span>
        {#each [...sim.visits].reverse().slice(0, 3) as v (v.url)}<button onclick={() => sim.go(v.url)}><i style:background={tint(v.url).bg}>{tint(v.url).ch}</i><span>{v.title}</span></button>{:else}<small>{t("Здесь появятся страницы, которые вы откроете.", "Pages you open will show up here.")}</small>{/each}</div>
      <button class="w pr" onclick={() => cr.open("settings/protect")}><span class="wh">Protect</span><span class="pn"><Icon name="shield-check" size="30px" /><b>{blocked}</b></span><small>{t("трекеров остановлено за этот сеанс", "trackers stopped in this session")}</small></button>
    </div>
  </div>
  <div class="fd"><CrFeed {cr} title={t("Лента", "Feed")} /></div>
  </div>

  <div class="corner">
    <button onclick={() => (editing = !editing)} aria-pressed={editing} class:on={editing}><Icon name={editing ? "check" : "pencil-simple"} size="16px" />{editing ? t("Готово", "Done") : t("Изменить плитки", "Edit tiles")}</button>
    <button onclick={() => (gallery = !gallery)} aria-expanded={gallery}><Icon name="image" size="16px" />{t("Галерея фонов", "Backgrounds")}</button>
  </div>
  {#if gallery}
    <div class="gal" role="dialog" aria-label={t("Галерея фонов", "Backgrounds")}>
      <header><b>{t("Галерея фонов", "Backgrounds")}</b><button onclick={() => (gallery = false)} aria-label={t("Закрыть галерею", "Close gallery")}><Icon name="x" size="16px" /></button></header>
      <div class="gg">
        {#each SCENES as s (s.id)}<button class:on={bg === s.id} onclick={() => cr.saveX("bg", s.id)} aria-pressed={bg === s.id}><span><CrScene id={s.id} still /></span>{cr.tt(s.n)}</button>{/each}
        <button class:on={plain} onclick={() => cr.saveX("bg", "none")} aria-pressed={plain}><span class="no"></span>{t("Без фона", "No background")}</button>
      </div>
    </div>
  {/if}
  {#if edit}
    <div class="scrim" role="dialog" aria-modal="true" aria-label={edit.i < 0 ? t("Новая плитка", "New tile") : t("Изменить плитку", "Edit tile")}>
      <form class="dlg" onsubmit={(e) => { e.preventDefault(); save(); }}>
        <h3>{edit.i < 0 ? t("Новая плитка", "New tile") : t("Изменить плитку", "Edit tile")}</h3>
        <!-- svelte-ignore a11y_autofocus -->
        <label>{t("Адрес сайта", "Site address")}<input bind:value={edit.url} autofocus placeholder="wiki.ice" /></label>
        <label>{t("Название", "Name")}<input bind:value={edit.title} /></label>
        {#if edit.i < 0}<div class="pop">{#each ["w3.ice/", "penguin.ice/", "wiki.ice/tree", "test.ice/"].filter((u) => !cr.shortcuts.some((s) => s.url === u)) as u (u)}<button type="button" onclick={() => { cr.setShortcuts([...cr.shortcuts, { title: siteName(u, cr.ru), url: u }]); edit = null; }}>{siteName(u, cr.ru)}</button>{/each}</div>{/if}
        <div class="ft"><button type="button" onclick={() => (edit = null)}>{t("Отмена", "Cancel")}</button><button class="y" disabled={!edit.url.trim()}>{t("Готово", "Done")}</button></div>
      </form>
    </div>
  {/if}
</div>

<style>
  .ya { position: absolute; inset: 0; overflow: hidden; background: var(--ntp-bg, #f3f3f7); color: var(--cr-ink, #1f1f24); font: 14px/1.35 var(--cr-font, system-ui); --glass: rgba(255, 255, 255, .8); --gi: #22222a; }
  .sc { position: absolute; inset: 0; overflow: auto; container-type: inline-size; }
  .ya.ondark { --glass: rgba(30, 32, 44, .66); --gi: #f4f4f8; }
  .ya.plain { --glass: var(--cr-menu-bg, #fff); --gi: var(--cr-ink, #1f1f24); }
  .bgw { position: absolute; inset: 0; overflow: hidden; }
  .veil { position: absolute; inset: 0; background: linear-gradient(rgba(0, 0, 0, .04), rgba(0, 0, 0, .12)); }
  .top { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; padding: 76px 24px 28px; }
  .box { width: min(720px, 100%); height: 56px; display: flex; align-items: center; gap: 12px; padding: 4px 4px 4px 14px; box-sizing: border-box; border-radius: 18px; background: #fff; color: #1f1f24; box-shadow: 0 8px 30px rgba(0, 0, 0, .18); border: 2px solid #fc0; }
  .lg :global(.mk) { --s: 30px; box-shadow: none; }
  .box input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 18px; } .box input::placeholder { color: #8a8a94; }
  .al { width: 40px; height: 40px; padding: 0; border: 0; border-radius: 12px; background: transparent; display: grid; place-items: center; cursor: default; } .al:hover { background: rgba(120, 60, 255, .1); }
  .orb { width: 24px; height: 24px; border-radius: 50%; background: radial-gradient(circle at 32% 28%, #fff 0 8%, transparent 26%), linear-gradient(135deg, #5b3bff, #a13dff 55%, #ff6ad5); box-shadow: 0 2px 8px rgba(130, 60, 255, .45); flex: none; } .orb.s { width: 16px; height: 16px; }
  .go { height: 100%; padding: 0 26px; border: 0; border-radius: 13px; background: #fc0; color: #1f1f24; font: 600 16px/1 var(--cr-font, system-ui); cursor: default; } .go:hover { background: #ffd633; }
  .asks { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 14px 0 30px; }
  .asks button { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 14px 0 8px; border: 0; border-radius: 16px; background: var(--glass); color: var(--gi); font: inherit; font-size: 13px; cursor: default; backdrop-filter: blur(14px); } .asks button:hover { filter: brightness(1.06); }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(126px, 1fr)); gap: 14px; width: min(1000px, 100%); }
  .tile { position: relative; height: 100px; border-radius: 22px; overflow: hidden; background: var(--c); color: #fff; box-shadow: 0 6px 20px rgba(0, 0, 0, .16); transition: transform .15s; } .tile:hover { transform: translateY(-3px); }
  .tl { position: absolute; inset: 0; width: 100%; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; padding: 12px 14px; border: 0; background: linear-gradient(150deg, rgba(255, 255, 255, .2), transparent 60%); color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .ch { font: 800 34px/1 "Onest", var(--cr-font, system-ui); letter-spacing: -.04em; } .nm { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .add { background: var(--glass); color: var(--gi); backdrop-filter: blur(14px); }
  .act { position: absolute; right: 8px; top: 8px; display: flex; gap: 4px; opacity: 0; transition: opacity .12s; } .tile:hover .act, .tile:focus-within .act, .editing .act { opacity: 1; } .phone:not(.editing) .act { display: none; }
  .act button { width: 26px; height: 26px; padding: 0; border: 0; border-radius: 9px; background: rgba(0, 0, 0, .35); color: #fff; display: grid; place-items: center; cursor: default; } .act button:hover { background: rgba(0, 0, 0, .55); }
  .wid { display: grid; grid-template-columns: 1.15fr 1.15fr .7fr; gap: 14px; width: min(1000px, 100%); margin-top: 22px; }
  .w { display: flex; flex-direction: column; gap: 6px; min-height: 128px; padding: 14px 18px; box-sizing: border-box; border: 0; border-radius: 22px; background: var(--glass); color: var(--gi); font: inherit; text-align: left; backdrop-filter: blur(18px) saturate(1.3); cursor: default; min-width: 0; }
  .wh { display: flex; justify-content: space-between; font-weight: 600; } .w small { opacity: .7; font-weight: 400; }
  .wr { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; text-align: center; } .wr > span { display: grid; justify-items: center; gap: 4px; } .wr b { font-size: 18px; font-weight: 600; }
  .rc button { display: flex; align-items: center; gap: 10px; min-height: 28px; margin: 0 -8px; padding: 0 8px; border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; } .rc button:hover { background: rgba(127, 127, 127, .18); }
  .rc i { width: 20px; height: 20px; border-radius: 6px; display: grid; place-items: center; color: #fff; font: 700 11px/1 var(--cr-font, system-ui); flex: none; } .rc span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pn { flex: 1; display: flex; align-items: center; gap: 10px; color: #16a34a; } .ondark .pn { color: #4ade80; } .pn b { font-size: 34px; line-height: 1; color: var(--gi); } .pr:hover, .we:hover { filter: brightness(1.04); }
  .fd { position: relative; z-index: 1; --feed-w: 1000px; padding: 10px 24px 64px; --feed-card: var(--glass); --feed-ink: var(--gi); --feed-on: var(--gi); --feed-on-ink: var(--feed-inv, #fff); } .ondark .fd { --feed-inv: #1f2030; --feed-ink: #f4f4f8; }
  .ya:not(.plain) .fd { --feed-sh: 0 6px 20px rgba(0, 0, 0, .14); }
  .ya:not(.plain) .fd :global(article) { backdrop-filter: blur(18px) saturate(1.2); }
  .corner { display: flex; gap: 8px; position: absolute; z-index: 3; right: 22px; bottom: 16px; }
  .corner button { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px; border: 0; border-radius: 18px; background: var(--glass); color: var(--gi); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; backdrop-filter: blur(18px); box-shadow: 0 2px 10px rgba(0, 0, 0, .18); } .corner button:hover { filter: brightness(1.08); } .corner .on { background: #fc0; color: #1f1f24; }
  .gal { position: absolute; z-index: 6; right: 24px; bottom: 64px; width: min(440px, calc(100% - 32px)); padding: 12px 16px 16px; box-sizing: border-box; border-radius: 22px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f24); box-shadow: 0 18px 60px rgba(0, 0, 0, .35); }
  .gal header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; font-size: 16px; } .gal header button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: inherit; display: grid; place-items: center; cursor: default; } .gal header button:hover { background: var(--cr-hover); }
  .gg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; } .gg button { display: grid; gap: 6px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-size: 12px; text-align: center; cursor: default; }
  .gg span { position: relative; height: 78px; border-radius: 14px; overflow: hidden; display: block; box-shadow: 0 0 0 1px rgba(0, 0, 0, .12); } .gg .on span { box-shadow: 0 0 0 3px #fc0; } .no { background: var(--ntp-bg, #f3f3f7); }
  .scrim { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; background: rgba(0, 0, 0, .4); }
  .dlg { width: min(400px, calc(100% - 32px)); display: grid; gap: 14px; padding: 22px; box-sizing: border-box; border-radius: 24px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f24); box-shadow: 0 20px 60px rgba(0, 0, 0, .4); } .dlg h3 { margin: 0; font-size: 20px; }
  .dlg label { display: grid; gap: 6px; font-size: 13px; } .dlg input { height: 42px; padding: 0 14px; border: 1px solid var(--cr-sep-soft, #ddd); border-radius: 12px; background: transparent; color: inherit; font: inherit; font-size: 15px; outline: 0; } .dlg input:focus { border-color: #fc0; box-shadow: 0 0 0 1px #fc0; }
  .pop { display: flex; flex-wrap: wrap; gap: 8px; } .pop button, .ft button { min-height: 34px; padding: 0 16px; border: 0; border-radius: 12px; background: var(--cr-hover, rgba(0, 0, 0, .06)); color: inherit; font: inherit; cursor: default; }
  .ft { display: flex; justify-content: flex-end; gap: 8px; } .ft .y { background: #fc0; color: #1f1f24; font-weight: 600; } .ft .y:disabled { opacity: .5; }
  @container (max-width: 700px) { .top { padding: 28px 14px 18px; } .tiles { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; } .asks button:nth-child(n + 3) { display: none; } .corner { left: 14px; right: 14px; justify-content: space-between; } .act button { width: 36px; height: 36px; } .tile { height: 88px; } .wid { grid-template-columns: 1fr; } .go { padding: 0 16px; } .fd { padding: 8px 14px 80px; } .asks { margin: 12px 0 20px; } .ch { font-size: 26px; } }
</style>
