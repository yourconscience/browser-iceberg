<!-- The dialogs of GNOME Web: History, Preferences, Keyboard Shortcuts, About, Install as Web App, page information. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import GnDialog from "./GnDialog.svelte";
  import { ENGINES, type GnStore } from "./state.svelte";
  import { ago, tileOf, hostOf } from "../wk.svelte";

  interface Props { sim: Sim; b: Browser; st: GnStore; which: string; compact: boolean; onclose: () => void; flash: (m: string) => void; oninstall: (name: string) => void; onopenapp: (url: string) => void }
  let { sim, b, st, which, compact, onclose, flash, oninstall, onopenapp }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let q = $state("");
  let page = $state("general");
  let sub = $state("");
  // svelte-ignore state_referenced_locally
  let name = $state((sim.tab?.title || hostOf(sim.url)).slice(0, 40));
  let picked = $state<string[]>([]);
  const close = $derived(T("Закрыть", "Close"));
  const hist = $derived([...sim.visits].reverse().filter((v) => (v.title + v.url).toLowerCase().includes(q.trim().toLowerCase())));
  const KEYS = $derived<[string, [string, string][]][]>([
    [T("Общее", "General"), [["Ctrl N", T("Новое окно", "New window")], ["Shift Ctrl N", T("Новое приватное окно", "New incognito window")], ["Ctrl L", T("Адрес", "Focus location")], ["Ctrl F", T("Найти", "Find")], ["Ctrl P", T("Печать", "Print")], ["Shift Ctrl S", T("Сохранить страницу", "Save page")], ["Shift Ctrl A", T("Установить как приложение", "Install as web app")], ["F11", T("Полный экран", "Fullscreen")]]],
    [T("Навигация", "Navigation"), [["Alt ←", T("Назад", "Go back")], ["Alt →", T("Вперёд", "Go forward")], ["Ctrl R", T("Обновить", "Reload")], ["Alt Home", T("Домой", "Go to homepage")]]],
    [T("Вкладки", "Tabs"), [["Ctrl T", T("Новая вкладка", "New tab")], ["Ctrl W", T("Закрыть", "Close tab")], ["Shift Ctrl T", T("Вернуть закрытую", "Reopen closed tab")], ["Shift Ctrl O", T("Обзор вкладок", "Tab overview")]]],
    [T("Вид", "View"), [["Ctrl +", T("Увеличить", "Zoom in")], ["Ctrl -", T("Уменьшить", "Zoom out")], ["Ctrl 0", T("Сбросить", "Reset zoom")], ["Shift Ctrl R", T("Режим чтения", "Toggle reader mode")]]],
  ]);
</script>

{#snippet sw(on: boolean, f: () => void, l: string)}<button class="sw" class:on role="switch" aria-checked={on} aria-label={l} onclick={f}><i></i></button>{/snippet}
{#snippet row(l: string, s: string, on: boolean, f: () => void)}<div class="row"><span>{l}{#if s}<small>{s}</small>{/if}</span>{@render sw(on, f, l)}</div>{/snippet}

{#if which === "history"}
  <GnDialog title={T("История", "History")} {onclose} {compact} {close} width={640}>
    <label class="find"><Icon name="magnifying-glass" size="16px" /><input bind:value={q} placeholder={T("Искать в истории", "Search history")} aria-label={T("Искать", "Search")} /></label>
    {#if hist.length}
      <div class="card">{#each hist as v (v.url)}{@const t = tileOf(v.url, v.title)}<div class="row"><input type="checkbox" checked={picked.includes(v.url)} onchange={() => (picked = picked.includes(v.url) ? picked.filter((x) => x !== v.url) : [...picked, v.url])} aria-label={T("Выбрать", "Select")} /><button class="go" onclick={() => { onclose(); sim.go(v.url); }}><i class="fv" style:--c={t.color}>{t.letter}</i><span>{v.title}<small>{v.url.replace(/\/$/, "")}</small></span><em>{ago(sim, v.at)}</em></button></div>{/each}</div>
      <div class="foot"><button class="btn" disabled={!picked.length} onclick={() => { sim.visits = sim.visits.filter((v) => !picked.includes(v.url)); picked = []; }}>{T("Удалить выбранное", "Delete selected")}</button><button class="btn red" onclick={() => { sim.visits = []; picked = []; }}>{T("Очистить историю", "Clear all")}</button></div>
    {:else}<div class="none"><Icon name="clock-counter-clockwise" size="72px" /><h2>{q ? T("Ничего не найдено", "No results found") : T("История пуста", "No history")}</h2><p>{q ? T("Попробуйте другой запрос", "Try a different search") : T("Здесь появятся посещённые страницы", "Visited pages will be listed here")}</p></div>{/if}
  </GnDialog>
{:else if which === "prefs"}
  <GnDialog title={T("Параметры", "Preferences")} {onclose} {compact} {close} width={620}>
    <div class="sw3" role="tablist">{#each [["general", T("Общие", "General"), "gear"], ["look", T("Внешний вид", "Appearance"), "paint-brush"], ["priv", T("Приватность", "Privacy"), "shield"]] as [k, l, ic] (k)}<button role="tab" aria-selected={page === k} class:on={page === k} onclick={() => (page = k)}><Icon name={ic} size="17px" />{l}</button>{/each}</div>
    {#if page === "general"}
      <h3>{T("Новая вкладка и домашняя страница", "Homepage")}</h3>
      <div class="card">{#each [["top", T("Часто посещаемые", "Most Visited")], ["blank", T("Пустая страница", "Blank Page")], ["floe", "home.ice"]] as [k, l] (k)}<label class="row"><input type="radio" name="gnh" value={k} checked={st.prefs.home === k} onchange={() => st.set({ home: k as "top" })} /><span>{l}</span></label>{/each}</div>
      <h3>{T("Поисковая система", "Search Engines")}</h3>
      <div class="card">{#each ENGINES as e (e)}<label class="row"><input type="radio" name="gne" value={e} checked={st.prefs.engine === e} onchange={() => st.set({ engine: e })} /><span>{e}</span></label>{/each}{@render row(T("Подсказки поиска", "Search suggestions"), T("Показывать в адресной строке", "Shown in the address bar"), st.prefs.sugg, () => st.set({ sugg: !st.prefs.sugg }))}</div>
      <h3>{T("Сеанс и загрузки", "Session and Downloads")}</h3>
      <div class="card">{@render row(T("Открывать вкладки прошлого сеанса", "Restore tabs on startup"), "", st.prefs.restore, () => st.set({ restore: !st.prefs.restore }))}{@render row(T("Спрашивать о загрузках", "Ask on download"), "", st.prefs.ask, () => st.set({ ask: !st.prefs.ask }))}</div>
    {:else if page === "look"}
      <h3>{T("Страница", "Page")}</h3>
      <div class="card"><div class="row"><span>{T("Масштаб по умолчанию", "Default zoom level")}</span><div class="spin"><button onclick={() => { const z = Math.max(50, st.prefs.zoom - 10); st.set({ zoom: z }); sim.setZoom(z / 100); }} aria-label={T("Меньше", "Decrease")}><Icon name="minus" size="14px" /></button><b>{st.prefs.zoom}%</b><button onclick={() => { const z = Math.min(200, st.prefs.zoom + 10); st.set({ zoom: z }); sim.setZoom(z / 100); }} aria-label={T("Больше", "Increase")}><Icon name="plus" size="14px" /></button></div></div>
        {@render row(T("Картинки", "Images"), T("Загружать изображения на страницах", "Load pictures on pages"), sim.caps.img === 1, () => sim.setCap("img", sim.caps.img !== 1))}{@render row(T("Стили сайтов", "Site styles"), T("Если выключить, страница останется без CSS", "Pages lose their CSS when this is off"), sim.caps.css !== 0, () => sim.setCap("css", sim.caps.css === 0))}</div>
      <h3>{T("Панель", "Header bar")}</h3>
      <div class="card">{@render row(T("Кнопка «Домой»", "Show homepage button"), "", st.prefs.homeBtn, () => st.set({ homeBtn: !st.prefs.homeBtn }))}</div>
    {:else}
      <h3>{T("Содержимое сайтов", "Web Content")}</h3>
      <div class="card">{@render row(T("Блокировать рекламу", "Block advertisements"), T("По спискам фильтров", "Uses filter lists"), st.prefs.ads, () => st.set({ ads: !st.prefs.ads }))}{@render row("JavaScript", T("Выполнять скрипты на страницах", "Run scripts on pages"), sim.caps.js === 1, () => sim.setCap("js", sim.caps.js !== 1))}</div>
      <h3>{T("Данные", "Personal Data")}</h3>
      <div class="card"><button class="row nav" onclick={() => { const n = sim.visits.length; sim.visits = []; st.hidden = []; st.save(); flash(T(`Удалено записей: ${n}`, `Entries removed: ${n}`)); }}><span>{T("Очистить данные сайтов", "Clear website data")}<small>{T(`Посещено страниц: ${sim.visits.length}`, `Pages visited: ${sim.visits.length}`)}</small></span><Icon name="trash" size="17px" /></button><button class="row nav" onclick={() => { st.perms = {}; st.save(); flash(T("Разрешения сброшены", "Permissions reset")); }}><span>{T("Сбросить разрешения сайтов", "Reset site permissions")}<small>{T(`Задано: ${Object.keys(st.perms).length}`, `Set: ${Object.keys(st.perms).length}`)}</small></span><Icon name="arrow-counter-clockwise" size="17px" /></button></div>
    {/if}
  </GnDialog>
{:else if which === "keys"}
  <GnDialog title={T("Комбинации клавиш", "Keyboard Shortcuts")} {onclose} {compact} {close} width={680}>
    <label class="find"><Icon name="magnifying-glass" size="16px" /><input bind:value={q} placeholder={T("Искать", "Search shortcuts")} aria-label={T("Искать", "Search")} /></label>
    <div class="ks">{#each KEYS as [h, l] (h)}{@const m = l.filter(([k, n]) => (k + n).toLowerCase().includes(q.trim().toLowerCase()))}{#if m.length}<section><h3>{h}</h3>{#each m as [k, n] (k)}<div><span>{#each k.split(" ") as p, i (i)}{#if i}<u>+</u>{/if}<kbd>{p}</kbd>{/each}</span>{n}</div>{/each}</section>{/if}{/each}</div>
  </GnDialog>
{:else if which === "about"}
  <GnDialog title={sub ? (sub === "credits" ? T("Участники", "Credits") : sub === "legal" ? T("Правовая информация", "Legal") : T("Подробности", "Details")) : ""} {onclose} {compact} {close} width={420} back={sub ? () => (sub = "") : undefined} backLabel={T("Назад", "Back")}>
    {#if !sub}
      <div class="ab">{@html mark(b, "gn-big")}<h1>{T("Веб", "Web")}</h1><p>{T("Проект GNOME", "The GNOME Project")}</p><span class="ver">{b.sim.ver}</span></div>
      <div class="card">{#each [["more", T("Подробности", "Details")], ["credits", T("Участники", "Credits")], ["legal", T("Правовая информация", "Legal")]] as [k, l] (k)}<button class="row nav" onclick={() => (sub = k)}><span>{l}</span><Icon name="caret-right" size="14px" /></button>{/each}<button class="row nav" onclick={() => { onclose(); sim.info(); }}><span>{T("Карточка на айсберге браузеров", "Card on the browser iceberg")}</span><Icon name="arrow-square-out" size="15px" /></button></div>
    {:else if sub === "more"}<p class="tx">{T("Простой браузер для GNOME на движке WebKitGTK. В коде и пакетах он до сих пор называется Epiphany.", "A simple browser for GNOME, built on WebKitGTK. In the code and packages it is still called Epiphany.")}</p>
      <div class="card"><div class="row"><span>{T("Движок", "Engine")}</span><em>WebKitGTK</em></div><div class="row"><span>{T("Первый выпуск", "First release")}</span><em>2002-12-24</em></div></div>
    {:else if sub === "credits"}<div class="card"><div class="row"><span>Marco Pesenti Gritti<small>{T("Начал проект в 2002 году", "Started the project in 2002")}</small></span></div><div class="row"><span>Igalia<small>{T("Основные разработчики сейчас", "Most of today's development")}</small></span></div></div>
    {:else}<p class="tx">{T("Свободная программа под лицензией GNU General Public License версии 3 или новее. Без каких-либо гарантий.", "Free software under the GNU General Public License, version 3 or later. It comes with absolutely no warranty.")}</p>{/if}
  </GnDialog>
{:else if which === "install"}
  {@const t = tileOf(sim.url, sim.tab?.title)}
  <GnDialog title={T("Установить как приложение", "Install as Web App")} {onclose} {compact} {close} width={420}>
    <div class="ab"><i class="app" style:--c={t.color}>{t.letter}</i></div>
    <div class="card"><label class="row ent"><small>{T("Название", "Name")}</small><input bind:value={name} maxlength="40" /></label><div class="row"><span>{T("Адрес", "Address")}</span><em>{hostOf(sim.url)}</em></div></div>
    <p class="tx">{T("Сайт откроется в своём окне, без адресной строки, и попадёт в список приложений.", "The site gets its own window without an address bar and appears among your apps.")}</p>
    <div class="foot c"><button class="btn" onclick={onclose}>{T("Отмена", "Cancel")}</button><button class="btn sug" disabled={!name.trim()} onclick={() => oninstall(name.trim())}>{T("Установить", "Install")}</button></div>
  </GnDialog>
{:else}
  <GnDialog title={T("Веб-приложения", "Web Apps")} {onclose} {compact} {close} width={520}>
    {#if st.apps.length}<div class="card">{#each st.apps as a (a.url)}<div class="row"><i class="app sm" style:--c={a.color}>{a.name[0]}</i><span>{a.name}<small>{a.url.replace(/\/$/, "")}</small></span><button class="btn" onclick={() => onopenapp(a.url)}>{T("Открыть", "Open")}</button><button class="btn red" onclick={() => { st.apps = st.apps.filter((x) => x.url !== a.url); st.save(); flash(T(`«${a.name}» удалено`, `“${a.name}” removed`)); }}>{T("Удалить", "Delete")}</button></div>{/each}</div>
    {:else}<div class="none"><Icon name="squares-four" size="72px" /><h2>{T("Приложений пока нет", "No web apps")}</h2><p>{T("Откройте сайт и установите его из главного меню.", "Open a site and install it from the main menu.")}</p></div>{/if}
  </GnDialog>
{/if}

<style>
  button, input { font: inherit; color: inherit; } small { display: block; color: var(--dim); font-size: 12.500px; font-weight: 400; } em { font-style: normal; color: var(--dim); font-size: 13px; }
  h3 { margin: 20px 4px 8px; font-size: 14px; font-weight: 700; } .card { border-radius: 12px; background: var(--card); box-shadow: 0 0 0 1px rgba(0, 0, 0, .05), 0 1px 3px rgba(0, 0, 0, .07); overflow: hidden; }
  .row { width: 100%; min-height: 52px; display: flex; align-items: center; gap: 12px; padding: 7px 13px; border: 0; background: none; text-align: left; } .row + .row { border-top: 1px solid var(--line); } .row > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .nav:hover, label.row:hover { background: var(--h0); }
  .row input[type="radio"], .row input[type="checkbox"] { flex: none; width: 19px; height: 19px; accent-color: var(--acc); } .go { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 0; border: 0; background: none; text-align: left; } .go span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .go small { overflow: hidden; text-overflow: ellipsis; }
  .fv { flex: none; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 5px; background: var(--c); color: #fff; font: 700 11px/1 "Adwaita Sans", sans-serif; } .find { display: flex; align-items: center; gap: 8px; height: 36px; margin-bottom: 14px; padding: 0 11px; border-radius: 9px; background: var(--h1); } .find:focus-within { outline: 2px solid color-mix(in srgb, var(--acc) 60%, transparent); outline-offset: -2px; } .find input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; }
  .foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; } .foot.c { justify-content: center; } .btn { min-height: 34px; padding: 4px 16px; border: 0; border-radius: 9px; background: var(--h1); font-weight: 700; font-size: 14px; } .btn:hover:not(:disabled) { background: var(--h2); } .btn:disabled { opacity: .45; } .btn.red { background: color-mix(in srgb, #e01b24 14%, transparent); color: var(--red); } .btn.sug { background: var(--acc); color: #fff; }
  .none { display: grid; justify-items: center; padding: 34px 10px 46px; text-align: center; color: var(--dim); } .none h2 { margin: 16px 0 4px; font-size: 22px; font-weight: 800; color: var(--ink); } .none p { margin: 0; }
  .sw3 { display: flex; justify-content: center; gap: 4px; } .sw3 button { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border: 0; border-radius: 9px; background: none; font-weight: 700; font-size: 14px; } .sw3 button:hover { background: var(--h0); } .sw3 .on { background: var(--h1); }
  .sw { flex: none; width: 46px; height: 26px; padding: 3px; border: 0; border-radius: 13px; background: var(--h2); } .sw i { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform .12s; } .sw.on { background: var(--acc); } .sw.on i { transform: translateX(20px); }
  .spin { display: flex; align-items: center; gap: 4px; } .spin button { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: var(--h1); } .spin b { min-width: 52px; text-align: center; font-weight: 400; }
  .ks { columns: 2; column-gap: 30px; } .ks section { break-inside: avoid; margin-bottom: 10px; } .ks div { display: flex; align-items: center; gap: 12px; min-height: 36px; } .ks div > span { flex: none; min-width: 122px; } .ks u { margin: 0 3px; text-decoration: none; color: var(--dim); } kbd { display: inline-block; min-width: 24px; padding: 3px 7px; border-radius: 6px; background: var(--card); box-shadow: inset 0 -2px 0 var(--h2), 0 0 0 1px var(--line); font: 12px/1.2 "Adwaita Sans", sans-serif; text-align: center; }
  .ab { display: grid; justify-items: center; gap: 4px; margin: 4px 0 22px; text-align: center; } .ab :global(.gn-big) { --s: 112px; } .ab h1 { margin: 12px 0 0; font-size: 25px; font-weight: 800; } .ab p { margin: 0; } .ver { margin-top: 10px; padding: 5px 15px; border-radius: 99px; background: color-mix(in srgb, var(--acc) 16%, transparent); color: var(--link); font-weight: 600; font-size: 13.500px; } .tx { margin: 12px 6px; color: var(--dim); line-height: 1.45; }
  .app { width: 88px; height: 88px; display: grid; place-items: center; border-radius: 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--c) 78%, #fff), var(--c)); color: #fff; font: 800 42px/1 "Adwaita Sans", sans-serif; box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16); } .app.sm { flex: none; width: 34px; height: 34px; border-radius: 9px; font-size: 17px; box-shadow: none; } .ent { display: block; } .ent input { width: 100%; border: 0; outline: 0; background: none; }
  @media (max-width: 640px) { .ks { columns: 1; } .sw3 button { padding: 0 9px; } .btn { min-height: 40px; } .find { height: 42px; } .find input, .ent input { font-size: 16px; } .spin button { width: 40px; height: 40px; } }
</style>
