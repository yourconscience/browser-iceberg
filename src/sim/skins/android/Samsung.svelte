<!--
  Samsung Internet on One UI (2026): the address bar on top (or at the bottom) and a floating rounded
  toolbar with Back, Forward, Home, Bookmarks, Tabs and the menu; big One UI titles, quick access,
  tab manager as grid, stack or list, Secret mode with a lock, a list of ad blockers that really clean
  the page, dark pages, the edge panel with its handle, Browsing Assist that reads the open page.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, field, nameOf, type Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Grid from "./parts/Grid.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Ask from "./parts/Ask.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "internet", set: {
      theme: "system" as "system" | "light" | "dark", pos: "top" as "top" | "bottom", view: "grid" as "grid" | "stack" | "list", zoom: 1, js: true, handle: true, side: "r" as "r" | "l", news: true,
      blk: [["AdGuard", "#67b279", false], ["Adblock Plus", "#c70d2c", false], ["Adblock Fast", "#f2a100", false], ["Unicorn Blocker", "#7d5cff", false]] as [string, string, boolean][],
      quick: ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "penguin.ice/", "wiki.ice/tree"] as string[], pin: "", track: true, blocked: 0, dpage: true,
    },
    closeFirst: () => { if (panel) { panel = false; return true; } if (editQ) { editQ = false; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let panel = $state(false);
  let editQ = $state(false);
  let locked = $state(false);
  let code = $state("");
  let tabQ = $state("");
  let finding = $state(false);
  const sec = $derived(m.priv.on);
  const dark = $derived(sec || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  const blocking = $derived(p.v.blk.some((x) => x[2]));
  const perPage = $derived(m.web ? (blocking ? 2 + (hash(m.url) % 5) : 0) + (p.v.track ? 1 + (hash(m.host) % 3) : 0) : 0);
  $effect(() => phone.bars(dark, dark));
  $effect(() => { m.setCap("js", p.v.js); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (perPage) p.patch({ blocked: p.v.blocked + perPage }); });

  function secret(on: boolean) { if (on) { if (p.v.pin) { m.clear(); locked = true; code = ""; m.priv.enter(false); m.tabs = false; } else m.private(false); } else { locked = false; m.normal(); } }
  function digit(d: string) { code = (code + d).slice(0, 4); if (code.length < 4) return; if (code === p.v.pin) { locked = false; code = ""; } else { code = ""; m.say(t("Неверный код", "Wrong PIN")); } }
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const menu = $derived<AItem[]>([
    { icon: "moon", label: dark ? t("Светлая тема", "Light mode") : t("Тёмная тема", "Dark mode"), on: dark && !sec, disabled: sec, act: () => p.patch({ theme: dark ? "light" : "dark" }) },
    { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => m.open("downloads") },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => m.open("history") },
    { icon: "sparkle", label: t("Помощник по страницам", "Browsing Assist"), act: () => m.show("ask") },
    { icon: "prohibit", label: t("Блокировка рекламы", "Ad blockers"), on: blocking, badge: perPage || undefined, act: () => m.open("blockers") },
    { icon: "lock-key", label: sec ? t("Выйти из секретного режима", "Turn off Secret mode") : t("Секретный режим", "Turn on Secret mode"), on: sec, act: () => secret(!sec) },
    { icon: "plus-circle", label: t("Добавить страницу в...", "Add page to"), disabled: !m.web, act: () => m.show("addto") },
    { icon: "gear-six", label: t("Настройки", "Settings"), act: () => m.open("settings") },
    { icon: "share-network", label: t("Поделиться", "Share"), disabled: !m.page, act: () => m.show("share") },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find on page"), disabled: !m.page, act: () => m.find() },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { icon: "text-aa", label: t("Размер текста", "Text size"), disabled: !m.page, act: () => m.show("zoom") },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести", "Translate"), on: !!sim.pageLang, disabled: !m.web, act: () => sim.translate(sim.pageLang ? null : other) },
    { icon: "article", label: t("Режим чтения", "Reader"), on: m.readerOn, disabled: !m.web, act: () => m.toggleReader() },
    { icon: "file-text", label: t("Сохранить страницу", "Save webpage"), disabled: !m.web, act: () => m.save() },
    { icon: "shield-check", label: t("Приватность", "Privacy dashboard"), act: () => m.open("privacy") },
  ]);
  const sections = $derived<SSection[]>([
    { id: "layout", label: t("Макет и меню", "Layout and menus"), icon: "layout", rows: [
      { kind: "choice", style: "cards", label: t("Адресная строка", "Address bar position"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf2) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf2) 0 66%, var(--a-acc) 66% 82%, var(--a-surf2) 82%)" }] },
      { kind: "toggle", label: t("Ручка боковой панели", "Edge panel handle"), get: () => p.v.handle, set: (v) => p.patch({ handle: v }) },
      { kind: "choice", style: "radio", label: t("Сторона боковой панели", "Edge panel side"), get: () => p.v.side, set: (v) => p.patch({ side: v as "r" }), options: [{ v: "r", label: t("Справа", "Right") }, { v: "l", label: t("Слева", "Left") }] },
    ] },
    { id: "look", label: t("Внешний вид", "Appearance"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тёмная тема", "Dark mode"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "system", label: t("Как в телефоне", "Follow phone settings") }, { v: "light", label: t("Выключена", "Off") }, { v: "dark", label: t("Включена", "On") }] },
      { kind: "toggle", label: t("Тёмные веб-страницы", "Dark web pages"), get: () => p.v.dpage, set: (v) => p.patch({ dpage: v }) },
      { kind: "range", label: t("Размер текста", "Text size"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" },
    ] },
    { id: "priv", label: t("Конфиденциальность", "Privacy"), icon: "shield-check", rows: [
      { kind: "toggle", label: t("Умная защита от слежки", "Smart anti-tracking"), get: () => p.v.track, set: (v) => p.patch({ track: v }) },
      { kind: "button", label: t("Блокировка рекламы", "Ad blockers"), desc: t(`Включено: ${p.v.blk.filter((x) => x[2]).length}`, `${p.v.blk.filter((x) => x[2]).length} on`), button: t("Открыть", "Open"), act: () => m.open("blockers") },
      { kind: "button", label: t("Код секретного режима", "Secret mode PIN"), desc: p.v.pin ? t("Установлен", "Set") : t("Не установлен", "Not set"), button: p.v.pin ? t("Убрать", "Remove") : t("Задать", "Set"), act: () => (p.v.pin ? p.patch({ pin: "" }) : sim.prompt(t("Четыре цифры", "Four digits"), "", (v) => { if (/^\d{4}$/.test(v.trim())) { p.patch({ pin: v.trim() }); m.say(t("Код установлен", "PIN set")); } else m.say(t("Нужны ровно четыре цифры", "It must be exactly four digits")); }, { title: t("Код секретного режима", "Secret mode PIN") })) },
      { kind: "button", label: t("Удалить данные просмотра", "Delete browsing data"), desc: t(`Страниц: ${sim.visits.length}`, `${sim.visits.length} pages`), button: t("Удалить", "Delete"), danger: true, act: () => { sim.visits = []; m.say(t("История удалена", "History deleted")); } },
    ] },
    { id: "sites", label: t("Сайты и загрузки", "Sites and downloads"), icon: "globe", rows: [
      { kind: "toggle", label: "JavaScript", desc: t("Часы на test.ice работают, пока включено", "The clock on test.ice runs while this is on"), get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Загрузки", "Downloads"), desc: t(`Файлов: ${m.dls.v.length}`, `${m.dls.v.length} files`), button: t("Открыть", "Open"), act: () => m.open("downloads") },
    ] },
    { id: "about", label: t(`О приложении ${b.sim.ver}`, `About ${b.sim.ver}`), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en")}. ${t("Создатель", "Made by")}: ${field(b, "by", m.ru ? "ru" : "en")}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const apps = BROWSERS.filter((x) => x.sim.desk === "android" && x.id !== b.id).slice(0, 8);
  const days = $derived([0, 1, 2, 3, 4, 5, 6].map((d) => (d === 6 ? p.v.blocked : Math.round(p.v.blocked * [0.2, 0.5, 0.1, 0.7, 0.4, 0.6][d]))));
</script>

{#snippet addr()}
  {#if m.findOpen}<Find {m} />{:else}
    <div class="ab" class:ntp={m.ntp}>
      <button class="ic" disabled={!m.page} class:star={sim.isBookmarked()} onclick={() => m.bookmark()} aria-label={sim.isBookmarked() ? t("Убрать из закладок", "Remove bookmark") : t("В закладки", "Add to bookmarks")}><Icon name="star" /></button>
      <button class="ur" onclick={() => m.focus()} use:hold={() => m.show("move")}>{#if sec}<Icon name="lock-key" />{/if}<span class:ph={m.ntp}>{m.ntp ? t("Поиск или ввод URL", "Search or enter URL") : m.addr()}</span></button>
      {#if m.web}<button class="ic" onclick={() => m.show("ask")} aria-label={t("Помощник по страницам", "Browsing Assist")}><Icon name="sparkle" /></button>{/if}
      <button class="ic" disabled={m.ntp} onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Refresh")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
      {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}
    </div>{/if}
{/snippet}
{#snippet blocker(x: [string, string, boolean], i: number)}
  <button class="row" class:on={x[2]} role="switch" aria-checked={x[2]} onclick={() => p.patch({ blk: p.v.blk.map((y, j) => (j === i ? [y[0], y[1], !y[2]] : y)) as [string, string, boolean][] })}><span class="bi" style:background={x[1]}><Icon name="shield-check" /></span><span class="rt"><span>{x[0]}</span><small>{x[2] ? t("Включён", "On") : t("Выключен", "Off")}</small></span><i class="sw"></i></button>
{/snippet}

<div class="an ss" class:dark class:sec class:bottom>
  <div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if !bottom}{@render addr()}{/if}</div>
  {#if m.ntp}
    <div class="qa">
      {#if sec}<div class="sh"><span><Icon name="lock-key" /></span><h2>{t("Секретный режим включён", "Secret mode is on")}</h2><p>{t("История и закрытые вкладки секретного режима не сохраняются. Защитите его кодом в настройках.", "Secret mode keeps no history and no closed tabs. Protect it with a PIN in Settings.")}</p><button class="btn" onclick={() => m.open("settings/priv")}>{p.v.pin ? t("Код установлен", "PIN is set") : t("Задать код", "Set a PIN")}</button></div>{/if}
      <div class="qh"><b>{t("Быстрый доступ", "Quick access")}</b><button class="btn txt" onclick={() => (editQ = !editQ)}>{editQ ? t("Готово", "Done") : t("Изменить", "Edit")}</button></div>
      <div class="qg">
        {#each p.v.quick as u (u)}<button class:shake={editQ} onclick={() => (editQ ? p.patch({ quick: p.v.quick.filter((x) => x !== u) }) : sim.go(u))} aria-label={(editQ ? t("Убрать", "Remove") + " " : "") + m.pageName(u)}><span><Fav {m} url={u} size={54} />{#if editQ}<em><Icon name="minus" /></em>{/if}</span><small>{m.pageName(u)}</small></button>{/each}
        <button onclick={() => sim.prompt(t("Адрес сайта", "Website address"), "", (v) => { const u = v.trim().replace(/^https?:\/\//, ""); if (u) p.patch({ quick: [...new Set([...p.v.quick, u.includes("/") ? u : u + "/"])] }); }, { title: t("Добавить в быстрый доступ", "Add to Quick access") })} aria-label={t("Добавить сайт", "Add a site")}><span class="pl"><Icon name="plus" /></span><small>{t("Добавить", "Add")}</small></button>
      </div>
      {#if !sec}
        <button class="pd" onclick={() => m.open("privacy")}><span class="pi"><Icon name="shield-check" /></span><span><b>{t("Панель приватности", "Privacy dashboard")}</b><small>{t(`Заблокировано трекеров и рекламы: ${p.v.blocked}`, `Trackers and ads blocked: ${p.v.blocked}`)}</small></span><Icon name="caret-right" /></button>
        <div class="mv"><b>{t("Часто посещаемые", "Most visited")}</b>{#each m.top(5) as s (s.url)}<button class="row" onclick={() => sim.go(s.url)}><Fav {m} url={s.url} size={30} /><span class="rt"><span class="one">{s.title}</span><small class="one">{m.addr(s.url)}</small></span></button>{/each}</div>
      {/if}
    </div>
  {:else if m.readerOn}<Reader {m} {dark} />
  {:else}<Page {m} dark={dark && p.v.dpage} ads={!blocking} />{/if}

  <div class="bot" class:off={!m.bar && !m.readerOn}>{#if bottom}{@render addr()}{/if}
    <nav class="tbar">
      <button class="ib" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>
      <button class="ib" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={t("Вперёд", "Forward")}><Icon name="caret-right" /></button>
      <button class="ib" onclick={() => sim.home()} aria-label={t("Главная", "Home")}><Icon name="house-simple" /></button>
      <button class="ib" onclick={() => m.open("bookmarks")} aria-label={t("Закладки", "Bookmarks")}><Icon name="bookmarks-simple" /></button>
      <button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button>
      <button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="list" /></button>
    </nav></div>

  {#if p.v.handle && !m.tabs && !m.view && m.edit === null}<button class="eh {p.v.side}" onclick={() => (panel = true)} aria-label={t("Открыть боковую панель", "Open the edge panel")}><i></i></button>{/if}
  {#if panel}<button class="scrim" aria-label={t("Закрыть панель", "Close panel")} onclick={() => (panel = false)}></button>
    <div class="ep {p.v.side}"><div class="es">{#each apps as x (x.id)}<button onclick={() => (location.hash = "#/run/" + x.id)} aria-label={nameOf(x, sim.lang)} title={nameOf(x, sim.lang)}>{@html mark(x)}</button>{/each}</div>
      <button class="ib" onclick={() => { panel = false; p.patch({ side: p.v.side === "r" ? "l" : "r" }); }} aria-label={t("Перенести на другую сторону", "Move to the other side")}><Icon name={p.v.side === "r" ? "caret-double-left" : "caret-double-right"} /></button><button class="ib" onclick={() => { panel = false; m.open("settings/layout"); }} aria-label={t("Настройки панели", "Panel settings")}><Icon name="gear-six" /></button></div>{/if}

  {#if m.tabs}
    <div class="view tabs">
      <header class="big"><h1>{sec ? t("Секретный режим", "Secret mode") : t("Вкладки", "Tabs")}</h1><p>{t(`Открыто: ${sim.tabs.length}`, `${sim.tabs.length} open`)}</p></header>
      <div class="tv">{#if finding}<input bind:value={tabQ} placeholder={t("Поиск по вкладкам", "Search tabs")} aria-label={t("Поиск по вкладкам", "Search tabs")} />{/if}<span></span>
        <button class="ib" class:act={finding} onclick={() => { finding = !finding; tabQ = ""; }} aria-label={t("Искать вкладку", "Find a tab")}><Icon name="magnifying-glass" /></button>
        {#each [["list", "rows", t("Список", "List")], ["stack", "cards", t("Стопка", "Stack")], ["grid", "squares-four", t("Сетка", "Grid")]] as [k, ic, l] (k)}<button class="ib" class:acc={p.v.view === k} aria-pressed={p.v.view === k} onclick={() => p.patch({ view: k as "grid" })} aria-label={l}><Icon name={ic} /></button>{/each}</div>
      <div class="vb"><TabGrid {m} {dark} layout={p.v.view} filter={tabQ} /></div>
      <footer><button onclick={() => { const to = !sec; secret(to); if (!to || !p.v.pin) m.tabs = true; }}>{sec ? t("Выйти из секретного", "Turn off Secret mode") : t("Секретный режим", "Turn on Secret mode")}</button><button onclick={() => m.newTab()}>{t("Новая вкладка", "New tab")}</button><button onclick={() => { m.makeGroup(sim.tabs.map((x) => x.id)); }} disabled={sim.tabs.length < 2 || m.groups.length > 0}>{t("Сгруппировать", "Group all")}</button><button onclick={() => { m.closeAll(); m.tabs = true; }}>{t("Закрыть все", "Close all")}</button></footer>
    </div>
  {/if}
  {#if locked}<div class="view lock"><span><Icon name="lock-key" /></span><b>{t("Введите код секретного режима", "Enter your Secret mode PIN")}</b><div class="pd4">{#each [0, 1, 2, 3] as i (i)}<i class:on={code.length > i}></i>{/each}</div><div class="kp">{#each "123456789" as d (d)}<button onclick={() => digit(d)}>{d}</button>{/each}<button class="s" onclick={() => secret(false)}>{t("Отмена", "Cancel")}</button><button onclick={() => digit("0")}>0</button><button class="s" disabled={!code} onclick={() => (code = code.slice(0, -1))} aria-label={t("Стереть цифру", "Delete digit")}><Icon name="arrow-left" /></button></div></div>{/if}

  {#if m.menu}<Grid {m} items={menu} per={8} />{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={t("Поиск или ввод URL", "Search or enter URL")} keep />{/if}
  {#if m.view?.startsWith("settings")}<Settings {m} {sections} class="oneui" title={t("Настройки интернета", "Internet settings")} />
  {:else if m.view === "blockers"}
    <div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{t("Блокировка рекламы", "Ad blockers")}</h1></header><div class="vb"><p class="in">{t("Блокировщики убирают рекламу и окна cookie со страниц. Можно включить несколько.", "Ad blockers remove ads and cookie walls from pages. You can turn on more than one.")}</p><div class="bx">{#each p.v.blk as x, i (x[0])}{@render blocker(x, i)}{/each}</div>
      {#if m.web}<button class="btn pri ce" onclick={() => m.clear()}>{t("Посмотреть на страницу", "See the page")}</button>{/if}</div></div>
  {:else if m.view === "privacy"}
    <div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{t("Панель приватности", "Privacy dashboard")}</h1></header><div class="vb">
      <div class="bx ch"><b>{p.v.blocked}</b><small>{t("трекеров и рекламы заблокировано за всё время", "trackers and ads blocked in total")}</small><div class="bars">{#each days as d, i (i)}<i style:height="{Math.max(4, (d / Math.max(1, ...days)) * 100)}%" class:on={i === 6}></i>{/each}</div><small>{t("сегодня справа", "today is on the right")}</small></div>
      <div class="bx"><button class="row" class:on={p.v.track} role="switch" aria-checked={p.v.track} onclick={() => p.patch({ track: !p.v.track })}><span class="rt"><span>{t("Умная защита от слежки", "Smart anti-tracking")}</span><small>{t("Не давать сайтам следить за вами", "Stops sites from following you around")}</small></span><i class="sw"></i></button><button class="row" onclick={() => m.open("blockers")}><span class="rt"><span>{t("Блокировка рекламы", "Ad blockers")}</span></span><Icon name="caret-right" /></button><button class="row" onclick={() => p.patch({ blocked: 0 })}><span class="rt"><span>{t("Сбросить счётчик", "Reset the counter")}</span></span></button></div></div></div>
  {/if}
  {#if m.sheet === "ask"}<Sheet {m} tall pad={false}><Ask {m} name={t("Помощник по страницам", "Browsing Assist")} hello={m.page ? t("Перескажу страницу, составлю план или переведу её.", "I can summarise this page, outline it or translate it.") : t("Откройте страницу, и я перескажу её. Или спросите про любой браузер.", "Open a page and I will summarise it. Or ask about any browser.")} ideas={[["Кто сделал Samsung Internet?", "Who made Samsung Internet?"], ["Когда вышел Chrome?", "When did Chrome come out?"]]} /></Sheet>
  {:else if m.sheet === "zoom"}<Sheet {m} title={t("Размер текста", "Text size")}><div class="zm"><small>A</small><input type="range" min="0.5" max="2" step="0.05" value={p.v.zoom} style:--p="{((p.v.zoom - 0.5) / 1.5) * 100}%" oninput={(e) => p.patch({ zoom: +e.currentTarget.value })} aria-label={t("Размер текста", "Text size")} /><b>A</b></div><div class="zv"><span>{Math.round(p.v.zoom * 100)}%</span><button class="btn" disabled={p.v.zoom === 1} onclick={() => p.patch({ zoom: 1 })}>{t("Сбросить", "Reset")}</button></div></Sheet>
  {:else if m.sheet === "addto"}<Sheet {m} title={t("Добавить страницу в", "Add page to")}>
      <button class="row" onclick={() => { m.sheet = null; m.bookmark(); }}><span class="ri"><Icon name="star" /></span><span class="rt"><span>{sim.isBookmarked() ? t("Убрать из закладок", "Remove from bookmarks") : t("Закладки", "Bookmarks")}</span></span></button>
      <button class="row" onclick={() => { m.sheet = null; p.patch({ quick: [...new Set([...p.v.quick, m.url])] }); m.say(t("Добавлено в быстрый доступ", "Added to Quick access")); }}><span class="ri"><Icon name="squares-four" /></span><span class="rt"><span>{t("Быстрый доступ", "Quick access")}</span></span></button>
      <button class="row" onclick={() => m.pin()}><span class="ri"><Icon name="house-simple" /></span><span class="rt"><span>{t("Главный экран", "Home screen")}</span></span></button>
      <button class="row" onclick={() => m.later()}><span class="ri"><Icon name="book-open" /></span><span class="rt"><span>{t("Список для чтения", "Reading list")}</span></span></button></Sheet>
  {:else if m.sheet === "move"}<Sheet {m}><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Адресную строку наверх", "Move the address bar to the top") : t("Адресную строку вниз", "Move the address bar to the bottom")}</span></span></button></Sheet>{/if}
  <Common {m} lift={bottom ? 124 : 72} priv={t("Открыть в секретном режиме", "Open in Secret mode")} titles={{ downloads: t("Загрузки", "Downloads") }} />
</div>

<style>
  .ss { --a-font: "SamsungOne", "One UI Sans", "AN Inter", system-ui, sans-serif; --a-bg: #f4f4f7; --a-surf: #fff; --a-surf2: #e3e4ea; --a-pop: #fcfcff; --a-sheet: #f4f4f7; --a-ink: #0d0e12; --a-mut: #73757e; --a-line: #e2e3e9; --a-acc: #3e6ff4; --a-field: #fff; --a-view: #f4f4f7; --a-page: #fff; --a-sheet-r: 30px; --a-dlg-r: 30px; --st-box: #fff; --st-m: 6px 12px 14px; --st-r: 28px; --st-line: 1px solid #eeeff3; --rg-h: 6px; --rg-gap: transparent; --gm-bg: #fff; --gm-r: 18px; --tc-r: 24px; --tc-bg: #fff; --cnt-r: 7px; --a-cap: var(--a-mut); }
  .ss.dark { --a-bg: #010102; --a-surf: #17181c; --a-surf2: #303238; --a-pop: #23252b; --a-sheet: #17181c; --a-ink: #f6f6f9; --a-mut: #9c9ea8; --a-line: #2a2c32; --a-acc: #6f94ff; --a-onacc: #fff; --a-field: #1d1f24; --a-view: #010102; --a-page: #010102; --a-hi: rgba(255, 255, 255, .1); --st-box: #17181c; --st-line: 1px solid #26282e; --gm-bg: #2a2c33; --tc-bg: #1d1f24; }
  .ss.sec { --a-bg: #171433; --a-view: #171433; --a-field: #2a2650; --a-surf: #242047; --a-sheet: #242047; --a-acc: #9d8cff; --tc-bg: #2a2650; --st-box: #242047; --gm-bg: #35305f; --a-page: #171433; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--a-bg); transition: margin-top .2s; } .top.off { margin-top: -58px; z-index: 3; } .top.off .ab { visibility: hidden; } .bottom .top { height: var(--sb); }
  .ab { position: relative; display: flex; align-items: center; height: 46px; margin: 4px 12px 8px; border-radius: 23px; background: var(--a-field); overflow: hidden; box-shadow: 0 1px 4px rgba(0, 0, 0, .05); } .ab .ic { flex: none; width: 44px; height: 46px; border: 0; background: transparent; display: grid; place-items: center; font-size: 20px; } .ab .ic:disabled { opacity: .3; } .ab .star { color: #f5a400 !important; } .ur { flex: 1; min-width: 0; height: 46px; border: 0; padding: 0; background: transparent; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 16px !important; } .ur span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ur .ph { color: var(--a-mut); } .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--a-acc); transition: width .12s; }
  .bot { flex: none; padding: 6px 12px calc(var(--nb) + 4px); background: var(--a-bg); transition: margin-bottom .2s; position: relative; z-index: 4; } .bot .ab { margin: 2px 0 8px; } .bot.off { margin-bottom: calc(-66px - var(--nb)); } .bottom .bot.off { margin-bottom: calc(-122px - var(--nb)); } .tbar { display: flex; justify-content: space-between; align-items: center; height: 54px; padding: 0 6px; border-radius: 27px; background: var(--a-field); box-shadow: 0 4px 18px -8px rgba(0, 0, 0, .35); } .tbar .ib { width: 52px; border-radius: 22px; font-size: 24px; }
  .qa { flex: 1; min-height: 0; overflow: auto; padding: 10px 16px 24px; } .qh { display: flex; align-items: center; justify-content: space-between; padding: 14px 0 12px 8px; font-size: 17px; } .qh b { font-weight: 700; }
  .qg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 4px; } .qg button { border: 0; background: transparent; padding: 0; display: grid; justify-items: center; gap: 8px; min-width: 0; } .qg span { position: relative; display: grid; } .qg span :global(.fv) { border-radius: 20px; } .qg small { max-width: 100%; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pl { width: 54px; height: 54px; place-items: center; border-radius: 20px; background: var(--a-surf2); font-size: 22px; } .qg em { position: absolute; left: -6px; top: -6px; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: #f04b4b; color: #fff; font-size: 13px; } .shake span { animation: sh .3s infinite alternate; } @keyframes sh { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
  .pd { width: 100%; margin: 26px 0 14px; padding: 16px 18px; border: 0; border-radius: 28px; background: var(--a-surf); display: flex; align-items: center; gap: 14px; text-align: left; } .pd span:nth-child(2) { flex: 1; display: grid; gap: 2px; } .pd b { font-weight: 600; } .pd small { color: var(--a-mut); } .pi { width: 44px; height: 44px; border-radius: 16px; display: grid; place-items: center; background: #e2f5e9; color: #1a8f4a; font-size: 24px; } .mv { padding: 16px 4px 8px; border-radius: 28px; background: var(--a-surf); } .mv > b { padding: 0 16px 6px; display: block; font-weight: 600; } .mv .row { min-height: 56px; padding-left: 16px; }
  .sh { text-align: center; padding: 22px 18px 18px; } .sh span { display: inline-grid; place-items: center; width: 74px; height: 74px; border-radius: 26px; background: #4b43a0; font-size: 36px; } .sh h2 { font: 700 21px/1.3 var(--a-font); margin: 16px 0 8px; } .sh p { margin: 0 0 16px; color: #b9b3e6; line-height: 1.45; }
  .eh { position: absolute; z-index: 40; top: 190px; width: 22px; height: 92px; border: 0; padding: 0; background: transparent; } .eh.r { right: 0; } .eh.l { left: 0; } .eh i { position: absolute; top: 4px; bottom: 4px; width: 6px; border-radius: 3px; background: rgba(130, 138, 160, .55); } .eh.r i { right: 2px; } .eh.l i { left: 2px; } .ep { position: absolute; z-index: 62; top: 110px; width: 76px; padding: 14px 0 8px; border-radius: 32px; background: color-mix(in srgb, var(--a-pop) 92%, transparent); display: grid; justify-items: center; gap: 4px; box-shadow: 0 20px 50px -12px rgba(0, 0, 0, .5); animation: an-fade .16s; } .ep.r { right: 8px; } .ep.l { left: 8px; } .es { display: grid; gap: 10px; max-height: 440px; overflow: auto; padding-bottom: 6px; } .es button { border: 0; padding: 0; background: transparent; } .es :global(.mk) { --s: 48px; border-radius: 17px; }
  .tabs { z-index: 45; } .big { padding: 20px 26px 8px; } .big h1 { margin: 0; font: 700 32px/1.1 var(--a-font); } .big p { margin: 6px 0 0; color: var(--a-mut); } .tv { display: flex; align-items: center; padding: 0 12px; } .tv span { flex: 1; } .tv input { flex: 4; min-width: 0; height: 42px; border: 0; outline: 0; border-radius: 21px; padding: 0 16px; background: var(--a-field); margin-left: 4px; } footer { flex: none; display: flex; padding: 6px 8px calc(var(--nb) + 6px); } footer button { flex: 1; min-height: 46px; border: 0; background: transparent; font-size: 13.5px; font-weight: 600; } footer button:disabled { opacity: .35; } .tabs .vb { padding-bottom: 8px; }
  .lock { z-index: 70; align-items: center; justify-content: center; gap: 18px; } .lock > span { font-size: 40px; } .pd4 { display: flex; gap: 18px; margin: 4px 0 14px; } .pd4 i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; } .pd4 .on { background: currentColor; } .kp { display: grid; grid-template-columns: repeat(3, 84px); gap: 10px; } .kp button { height: 66px; border: 0; border-radius: 33px; background: rgba(255, 255, 255, .08); font-size: 26px; display: grid; place-items: center; } .kp .s { background: transparent; font-size: 15px; } .kp button:disabled { opacity: .3; }
  .in { margin: 2px 26px 14px; color: var(--a-mut); line-height: 1.45; } .bx { margin: 0 12px 14px; border-radius: 28px; background: var(--a-surf); overflow: hidden; padding: 4px 0; } .bi { flex: none; width: 42px; height: 42px; border-radius: 15px; display: grid; place-items: center; color: #fff; font-size: 22px; } .ce { display: flex; margin: 6px auto; } .ch { display: grid; justify-items: center; padding: 22px; gap: 4px; text-align: center; } .ch > b { font: 700 46px/1 var(--a-font); } .ch small { color: var(--a-mut); } .bars { display: flex; align-items: flex-end; gap: 14px; height: 96px; margin: 16px 0 6px; } .bars i { width: 18px; border-radius: 9px; background: var(--a-surf2); } .bars .on { background: var(--a-acc); }
  .zm { display: flex; align-items: center; gap: 14px; padding: 0 10px; } .zm b { font-size: 24px; } .zv { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; font-size: 18px; font-weight: 600; }
  .ss :global(.vh h1) { font-weight: 700; font-size: 20px; } .ss :global(.row .rt > span) { font-weight: 500; }
</style>
