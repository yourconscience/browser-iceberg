<!--
  Firefox for Android (2026): a rounded floating toolbar at the bottom or on top, simple or expanded,
  with a shortcut button you choose; a menu sheet across the screen; a home page with shortcuts, the
  recent tab, collections and stories; a tab tray with private and recently closed tabs and tab
  selection that saves collections; the tracking protection shield; reader view; extensions that work.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { field, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, GCOLORS } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Feed from "./parts/Feed.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Coll = { name: string; color: string; items: { url: string; title: string }[] };
  type Btn = "new" | "share" | "bookmark" | "translate" | "home" | "back";
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "about", set: {
      theme: "system" as "system" | "light" | "dark", pos: "bottom" as "top" | "bottom", layout: "simple" as "simple" | "expanded", btn: "new" as Btn, strip: false, view: "grid" as "grid" | "list",
      etp: "standard" as "standard" | "strict" | "off", off: [] as string[], colls: [] as Coll[], short: true, jump: true, stories: true, zoom: 1, js: true, blocked: 0,
      ext: { ubo: true, dark: false, cookies: true } as Record<string, boolean>, gone: [] as string[], wall: 0,
    },
    closeFirst: () => { if (coll !== null) { coll = null; return true; } if (pick) { pick = null; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let coll = $state<number | null>(null);
  let pick = $state<number[] | null>(null);
  let tray = $state<"tabs" | "private" | "closed">("tabs");
  let all = $state(false);
  const priv = $derived(m.priv.on);
  const dark = $derived(priv || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  const X = $derived(p.v.ext);
  const on = (k: string) => X[k] && !p.v.gone.includes(k);
  const shield = $derived(p.v.etp !== "off" && !p.v.off.includes(m.host));
  const perPage = $derived(m.web ? (shield ? (p.v.etp === "strict" ? 4 : 2) + (hash(m.url) % 5) : 0) : 0);
  const KINDS = $derived<[string, string, number][]>([["users", t("Трекеры соцсетей", "Social media trackers"), hash(m.url) % 2], ["globe", t("Межсайтовые куки", "Cross-site tracking cookies"), Math.max(0, perPage - (hash(m.url) % 2) - 1)], ["fingerprint", t("Сборщики отпечатков", "Fingerprinters"), shield ? 1 : 0]]);
  const WALLS = ["", "linear-gradient(170deg,#ffd9a8,#ff9f7a 40%,#c85c8e 75%,#5b3a8c)", "linear-gradient(165deg,transparent 0 60%,#2a6f97 60.300%),linear-gradient(195deg,transparent 0 56%,#bfe2f2 56.300%),linear-gradient(#e6f5fb,#8dc6e0)"];
  $effect(() => phone.bars(dark, dark));
  $effect(() => { m.setCap("js", p.v.js); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (perPage) p.patch({ blocked: p.v.blocked + perPage }); });

  function toColl(i: number, items: { url: string; title: string }[]) {
    const c = p.v.colls[i];
    p.patch({ colls: p.v.colls.map((x, j) => (j === i ? { ...x, items: [...x.items.filter((y) => !items.some((z) => z.url === y.url)), ...items] } : x)) });
    m.sheet = null; pick = null;
    m.say(t(`Сохранено в «${c.name}»`, `Saved to ${c.name}`), t("Показать", "View"), () => { coll = i; m.open("collections"); });
  }
  function newColl(items: { url: string; title: string }[]) {
    sim.prompt(t("Название", "Name"), t(`Коллекция ${p.v.colls.length + 1}`, `Collection ${p.v.colls.length + 1}`), (v) => { p.patch({ colls: [...p.v.colls, { name: v.trim() || t("Коллекция", "Collection"), color: GCOLORS[(p.v.colls.length + 2) % GCOLORS.length], items: [] }] }); toColl(p.v.colls.length - 1, items); }, { title: t("Новая коллекция", "New collection"), buttons: [{ label: t("Сохранить", "Save"), primary: true }, { label: t("Отмена", "Cancel") }] });
  }
  const here = () => [{ url: m.url, title: m.title() }];
  const picked = () => sim.tabs.filter((x) => pick?.includes(x.id) && m.tabUrl(x) !== "newtab").map((x) => ({ url: m.tabUrl(x), title: m.title(x) }));
  let saving = $state<{ url: string; title: string }[]>([]);
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const BTN = $derived<Record<Btn, [string, string, () => void, boolean]>>({
    new: ["plus", t("Новая вкладка", "New tab"), () => m.newTab(), false], share: ["share-network", t("Поделиться", "Share"), () => m.show("share"), !m.page], bookmark: ["bookmark-simple", t("Закладка", "Bookmark"), () => m.bookmark(), !m.page],
    translate: ["translate", t("Перевести", "Translate"), () => sim.translate(sim.pageLang ? null : other), !m.web], home: ["house", t("Домашняя страница", "Homepage"), () => sim.home(), m.ntp], back: ["arrow-left", t("Назад", "Back"), () => sim.back(), !sim.canBack],
  });
  const EXT: [string, string, string, string, string, string][] = [
    ["ubo", "uBlock Origin", "shield", "#800000", "Блокирует рекламу на всех страницах.", "Blocks ads on every page."],
    ["dark", "Dark Reader", "moon", "#1d4d60", "Делает тёмным любой сайт.", "Gives every site a dark mode."],
    ["cookies", "I still don't care about cookies", "check-circle", "#b4662a", "Закрывает окна про cookie за вас.", "Dismisses cookie warnings for you."],
  ];
  const sections = $derived<SSection[]>([
    { id: "search", label: t("Поиск", "Search"), icon: "magnifying-glass", rows: [{ kind: "info", label: t("Поисковая система", "Default search engine"), desc: t("Ледоруб", "Icepick") }, { kind: "button", label: t("Очистить историю поиска", "Clear search history"), button: t("Очистить", "Clear"), act: () => { const n = sim.visits.length; sim.visits = sim.visits.filter((v) => !v.url.startsWith("search.ice")); m.say(t(`Удалено запросов: ${n - sim.visits.length}`, `${n - sim.visits.length} searches removed`)); } }] },
    { id: "custom", label: t("Настройка вида", "Customize"), icon: "paint-brush", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }, { v: "system", label: t("Как на устройстве", "Follow device theme") }] },
      { kind: "choice", style: "cards", label: t("Адресная строка", "Address bar location"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf2) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf2) 0 82%, var(--a-acc) 82%)" }] },
      { kind: "choice", style: "radio", label: t("Панель инструментов", "Toolbar layout"), get: () => p.v.layout, set: (v) => p.patch({ layout: v as "simple" }), options: [{ v: "simple", label: t("Простая", "Simple") }, { v: "expanded", label: t("Расширенная", "Expanded") }] },
      { kind: "choice", style: "radio", label: t("Кнопка на панели", "Shortcut button"), get: () => p.v.btn, set: (v) => p.patch({ btn: v as Btn }), options: Object.entries(BTN).map(([v, x]) => ({ v, label: x[1] })) },
      { kind: "toggle", label: t("Полоса вкладок", "Show tab bar"), get: () => p.v.strip, set: (v) => p.patch({ strip: v }) },
    ] },
    { id: "home", label: t("Домашняя страница", "Homepage"), icon: "house", rows: [
      { kind: "toggle", label: t("Ярлыки", "Shortcuts"), get: () => p.v.short, set: (v) => p.patch({ short: v }) },
      { kind: "toggle", label: t("Вернуться к вкладке", "Jump back in"), get: () => p.v.jump, set: (v) => p.patch({ jump: v }) },
      { kind: "toggle", label: t("Истории", "Stories"), get: () => p.v.stories, set: (v) => p.patch({ stories: v }) },
      { kind: "choice", style: "cards", label: t("Обои", "Wallpaper"), get: () => String(p.v.wall), set: (v) => p.patch({ wall: +v }), options: [["0", t("Нет", "None"), "var(--a-surf)"], ["1", t("Рассвет", "Sunrise"), WALLS[1]], ["2", t("Айсберг", "Iceberg"), WALLS[2]]].map(([v, label, preview]) => ({ v, label, preview })) },
    ] },
    { id: "etp", label: t("Защита от отслеживания", "Enhanced Tracking Protection"), icon: "shield-check", intro: t("Firefox не даёт сайтам следить за вами. Счётчик виден под щитом в адресной строке.", "Firefox stops sites from following you around. The count is behind the shield in the address bar."), rows: [
      { kind: "choice", style: "radio", label: t("Уровень", "Level"), get: () => p.v.etp, set: (v) => p.patch({ etp: v as "strict" }), options: [{ v: "standard", label: t("Стандартная", "Standard") }, { v: "strict", label: t("Строгая", "Strict") }, { v: "off", label: t("Выключена", "Off") }] },
      { kind: "button", label: t("Исключения", "Exceptions"), desc: p.v.off.join(", ") || t("Нет", "None"), button: t("Убрать все", "Remove all"), act: () => p.patch({ off: [] }) },
      { kind: "toggle", label: "JavaScript", get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Удалить данные просмотра", "Delete browsing data"), desc: t(`Страниц: ${sim.visits.length}, вкладок: ${sim.tabs.length}`, `${sim.visits.length} pages, ${sim.tabs.length} tabs`), button: t("Удалить", "Delete"), danger: true, act: () => { sim.visits = []; m.clear(); m.closeAll(); } },
    ] },
    { id: "a11y", label: t("Доступность", "Accessibility"), icon: "text-aa", rows: [{ kind: "range", label: t("Размер шрифта", "Font size"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" }] },
    { id: "about", label: t("О Firefox", "About Firefox"), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Gecko"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const last = $derived([...sim.tabs].reverse().find((x) => x !== sim.tab && m.tabUrl(x) !== "newtab"));
  const go = (f: () => void) => () => { m.menu = false; f(); };
</script>

{#snippet bar()}
  {#if m.findOpen}<div class="fl"><Find {m} /></div>{:else}
    <div class="fl"><div class="r1">
        <button class="ib sh" class:offs={m.web && !shield} onclick={() => (m.page ? m.show("shield") : m.focus())} aria-label={m.page ? t("Защита от отслеживания", "Tracking protection") : t("Поиск", "Search")}><Icon name={m.ntp ? "magnifying-glass" : shield ? "shield-check" : "shield-slash"} /></button>
        <button class="ou" onclick={() => m.focus()} use:hold={() => m.show("addr")}><span class:ph={m.ntp}>{m.ntp ? t("Поиск или адрес", "Search or enter address") : m.addr()}</span></button>
        {#if m.web}<button class="ib" class:acc={m.readerOn} aria-pressed={m.readerOn} onclick={() => m.toggleReader()} aria-label={t("Режим чтения", "Reader view")}><Icon name="article" /></button>{/if}
        {#if p.v.layout === "simple"}{@const k = BTN[p.v.btn]}<button class="ib" disabled={k[3]} onclick={k[2]} aria-label={k[1]}><Icon name={k[0]} /></button>{@render tabsBtn()}{@render menuBtn()}
        {:else}<button class="ib" disabled={m.ntp} onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>{/if}</div>
      {#if p.v.layout === "expanded"}{@const k = BTN[p.v.btn]}<div class="r2"><button class="ib" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button><button class="ib" disabled={k[3]} onclick={k[2]} aria-label={k[1]}><Icon name={k[0]} /></button>{@render tabsBtn()}{@render menuBtn()}</div>{/if}
      {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}</div>{/if}
{/snippet}
{#snippet tabsBtn()}<button class="ib" onclick={() => { m.clear(); tray = priv ? "private" : "tabs"; m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length > 99 ? "∞" : sim.tabs.length}</span></button>{/snippet}
{#snippet menuBtn()}<button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button>{/snippet}
{#snippet mi(ic: string, l: string, f: () => void, o: { off?: boolean; on?: boolean; sub?: string; toggle?: boolean } = {})}
  <button class="row" class:on={o.on} role="menuitem" disabled={o.off} onclick={go(f)}><span class="ri"><Icon name={ic} /></span><span class="rt"><span>{l}</span>{#if o.sub}<small>{o.sub}</small>{/if}</span>{#if o.toggle}<i class="sw"></i>{/if}</button>
{/snippet}

<div class="an ff" class:dark class:priv class:bottom>
  <div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if p.v.strip && !m.ntp}<div class="strip">{#each sim.tabs as x, i (x.id)}<div class:on={i === sim.ti}><button class="sn" onclick={() => sim.switchTab(i)}><Fav {m} url={m.tabUrl(x)} size={15} /><span>{m.title(x)}</span></button><button class="sx" onclick={() => m.shut(i)} aria-label={t("Закрыть вкладку", "Close tab")}><Icon name="x" /></button></div>{/each}<button class="sa" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button></div>{/if}{#if !bottom}{@render bar()}{/if}</div>
  {#if m.ntp}
    <div class="nt" class:wp={!!WALLS[p.v.wall] && !priv} style:background={priv ? null : WALLS[p.v.wall] || null}>
      <div class="hh"><i class="fox"></i><b>Firefox</b><button class="mask" class:on={priv} aria-pressed={priv} onclick={() => (priv ? m.normal() : m.private(false))} aria-label={priv ? t("Обычный режим", "Regular browsing") : t("Приватный просмотр", "Private browsing")}><Icon name="mask-happy" /></button></div>
      {#if priv}<div class="pc"><h2>{t("Приватные вкладки не оставляют следов на этом телефоне", "Leave no traces on this phone")}</h2><p>{t("Firefox удалит куки, историю и данные сайтов, когда вы закроете все приватные вкладки.", "Firefox deletes your cookies, history and site data when you close all your private tabs.")}</p><button class="btn" onclick={() => m.go("wiki.ice/" + b.id)}>{t("Кто видит мои действия?", "Who might see my activity?")}</button><button class="btn" onclick={() => m.normal(true)}>{t("Закрыть приватные вкладки", "Close private tabs")}</button></div>
      {:else}
        {#if p.v.short}<div class="sg">{#each m.top(8) as s (s.url)}<button onclick={() => sim.go(s.url)} use:hold={() => (m.ctx = { href: s.url, text: s.title })}><span><Fav {m} url={s.url} size={30} /></span><small>{s.title}</small></button>{/each}</div>{/if}
        {#if p.v.jump}<div class="hl"><b>{t("Вернуться к просмотру", "Jump back in")}</b><button onclick={() => { tray = "tabs"; m.tabs = true; }}>{t("Все вкладки", "Show all")}</button></div>
          <button class="jb" onclick={() => (last ? sim.switchTab(sim.tabs.indexOf(last)) : sim.go("news.ice/"))}><Fav {m} url={last ? m.tabUrl(last) : "news.ice/"} size={40} /><span><b>{last ? m.title(last) : m.pageName("news.ice/")}</b><small>{last ? m.addr(m.tabUrl(last)) : t("С чего начать", "A good place to start")}</small></span></button>{/if}
        <div class="hl"><b>{t("Закладки", "Bookmarks")}</b><button onclick={() => m.open("bookmarks")}>{t("Все", "Show all")}</button></div>
        <div class="bk">{#each sim.bookmarks.slice(0, 6) as x (x.url)}<button onclick={() => sim.go(x.url)}><span><Fav {m} url={x.url} size={36} /></span><b>{x.title}</b></button>{/each}</div>
        <div class="hl"><b>{t("Коллекции", "Collections")}</b>{#if p.v.colls.length}<button onclick={() => m.open("collections")}>{t("Все", "Show all")}</button>{/if}</div>
        {#if p.v.colls.length}{#each p.v.colls.slice(0, 3) as c, i (i)}<button class="jb sm" onclick={() => { coll = i; m.open("collections"); }}><i style:background={c.color}><Icon name="cards" /></i><span><b>{c.name}</b><small>{t(`Вкладок: ${c.items.length}`, `${c.items.length} tabs`)}</small></span></button>{/each}
        {:else}<button class="jb sm" onclick={() => { saving = last ? [{ url: m.tabUrl(last), title: m.title(last) }] : [{ url: "wiki.ice/", title: m.pageName("wiki.ice/") }, { url: "news.ice/", title: m.pageName("news.ice/") }]; newColl(saving); }}><i style:background="#7542e5"><Icon name="plus" /></i><span><b>{t("Собрать коллекцию", "Collect the things that matter")}</b><small>{t("Сохраняйте вкладки вместе, чтобы вернуться к ним", "Group tabs together to open them later")}</small></span></button>{/if}
        {#if p.v.stories}<div class="hl"><b>{t("Истории, которые стоит прочесть", "Thought-provoking stories")}</b></div><Feed {m} look="rows" max={12} skip={1} />{/if}
        <button class="btn cu" onclick={() => m.open("settings/home")}>{t("Настроить домашнюю страницу", "Customize homepage")}</button>
      {/if}</div>
  {:else if m.readerOn}<Reader {m} name={t("Режим чтения", "Reader view")} {dark} />
  {:else}<Page {m} dark={dark && !on("dark")} ads={!on("ubo")} cookies={!on("cookies")} filter={on("dark") ? "invert(1) hue-rotate(180deg) contrast(.9) sepia(.08)" : ""} inverted={on("dark")} />{/if}
  <div class="bot" class:off={!m.bar && !m.readerOn && !m.ntp}>{#if bottom}{@render bar()}{/if}</div>

  {#if m.tabs}<div class="view tabs">
      {#if pick}<header class="vh"><button class="ib" onclick={() => (pick = null)} aria-label={t("Отмена", "Cancel")}><Icon name="x" /></button><h1>{t(`Выбрано: ${pick.length}`, `${pick.length} selected`)}</h1><button class="ib" disabled={!picked().length} onclick={() => { saving = picked(); m.show("coll"); }} aria-label={t("Сохранить в коллекцию", "Save to collection")}><Icon name="cards" /></button><button class="ib" disabled={!pick.length} onclick={() => { m.makeGroup(pick!); pick = null; }} aria-label={t("Сгруппировать", "Create tab group")}><Icon name="squares-four" /></button><button class="ib" disabled={!pick.length} onclick={() => { const ids = pick!; pick = null; for (const i of ids) sim.closeTab(sim.tabs.findIndex((y) => y.id === i)); }} aria-label={t("Закрыть выбранные", "Close selected")}><Icon name="trash" /></button></header>
      {:else}<header class="vh tt"><div class="seg" role="tablist">{#each [["tabs", "tabs", t("Вкладки", "Normal tabs")], ["private", "mask-happy", t("Приватные вкладки", "Private tabs")], ["closed", "clock-counter-clockwise", t("Недавно закрытые", "Recently closed")]] as [k, ic, l] (k)}<button role="tab" aria-selected={tray === k} class:on={tray === k} aria-label={l} onclick={() => { tray = k as "tabs"; if (k === "private" && !priv) m.private(false); else if (k === "tabs" && priv) m.normal(); tray = k as "tabs"; m.tabs = true; }}>{#if k === "tabs"}<span class="cnt">{m.priv.normals}</span>{:else}<Icon name={ic} />{/if}</button>{/each}</div>
          <button class="ib" onclick={() => p.patch({ view: p.v.view === "grid" ? "list" : "grid" })} aria-label={p.v.view === "grid" ? t("Показать списком", "Show as list") : t("Показать сеткой", "Show as grid")}><Icon name={p.v.view === "grid" ? "rows" : "squares-four"} /></button></header>{/if}
      <div class="vb">{#if tray === "closed"}{#each [...sim.closed].reverse() as c, i (i)}<button class="row" onclick={() => { const k = sim.closed.length - 1 - i; const [x] = sim.closed.splice(k, 1); sim.closed.push(x); m.clear(); sim.reopenClosed(); }}><Fav {m} url={c.h[c.i]} size={28} /><span class="rt"><span class="one">{c.h[c.i] === "newtab" ? t("Домашняя страница", "Homepage") : m.pageName(c.h[c.i])}</span><small class="one">{m.addr(c.h[c.i])}</small></span></button>{:else}<div class="empty"><span class="eic"><Icon name="clock-counter-clockwise" /></span><b>{t("Нет закрытых вкладок", "No recently closed tabs")}</b></div>{/each}
        {:else}<TabGrid {m} {dark} layout={p.v.view} picked={pick} onpicked={(x) => (pick = x)} />{/if}</div>
      {#if !pick && tray !== "closed"}<footer><button class="btn txt" onclick={() => (pick = [sim.tab.id])}>{t("Выбрать", "Select tabs")}</button><button class="btn txt" onclick={() => { m.closeAll(); m.tabs = true; }}>{t("Закрыть все", "Close all tabs")}</button><button class="fab" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "Add tab")}><Icon name="plus" /></button></footer>{/if}</div>{/if}

  {#if m.menu}<button class="scrim" aria-label={t("Закрыть меню", "Close menu")} onclick={() => (m.menu = false)}></button>
    <div class="sheet mnu" role="menu"><span class="grab"></span>
      <div class="q4"><button disabled={!sim.canBack} onclick={go(() => sim.back())}><Icon name="arrow-left" />{t("Назад", "Back")}</button><button disabled={!sim.canFwd} onclick={go(() => sim.fwd())}><Icon name="arrow-right" />{t("Вперёд", "Forward")}</button><button disabled={!m.page} onclick={go(() => m.show("share"))}><Icon name="share-network" />{t("Поделиться", "Share")}</button><button disabled={m.ntp} onclick={go(() => (sim.tab?.busy ? sim.stop() : sim.reload()))}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} />{sim.tab?.busy ? t("Стоп", "Stop") : t("Обновить", "Refresh")}</button></div>
      <div class="sh-b">
        <div class="bx">{@render mi("puzzle-piece", t("Расширения", "Extensions"), () => m.open("ext"), { sub: EXT.filter((e) => on(e[0])).map((e) => e[1]).join(", ") || t("Ничего не включено", "None enabled") })}</div>
        <div class="bx">{@render mi("bookmark-simple", sim.isBookmarked() ? t("Изменить закладку", "Remove bookmark") : t("Добавить в закладки", "Bookmark page"), () => m.bookmark(), { off: !m.page, on: false })}{@render mi("magnifying-glass", t("Найти на странице", "Find in page"), () => m.find(), { off: !m.page })}{@render mi("translate", sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести страницу", "Translate page"), () => sim.translate(sim.pageLang ? null : other), { off: !m.web })}{@render mi("desktop", t("Версия для компьютера", "Desktop site"), () => m.toggleDesktop(), { off: !m.page, on: m.desktop, toggle: true })}
          <button class="row" aria-expanded={all} onclick={() => (all = !all)}><span class="ri"><Icon name="dots-three" /></span><span class="rt"><span>{all ? t("Меньше", "Less") : t("Ещё", "More")}</span><small>{t("Коллекции, чтение, главный экран", "Collections, reading, home screen")}</small></span><Icon name={all ? "caret-up" : "caret-down"} /></button>
          {#if all}{@render mi("cards", t("Сохранить в коллекцию", "Save to collection"), () => { saving = here(); m.show("coll"); }, { off: !m.web })}{@render mi("article", t("Режим чтения", "Reader view"), () => m.toggleReader(), { off: !m.web })}{@render mi("device-mobile", t("Добавить на домашний экран", "Add to Home screen"), () => m.pin(), { off: !m.web })}{@render mi("file-text", t("Сохранить страницу", "Save page"), () => m.save(), { off: !m.web })}{/if}</div>
        <div class="bx g4">{#each [["clock-counter-clockwise", t("История", "History"), "history"], ["bookmarks-simple", t("Закладки", "Bookmarks"), "bookmarks"], ["download-simple", t("Загрузки", "Downloads"), "downloads"], ["cards", t("Коллекции", "Collections"), "collections"]] as [ic, l, v] (v)}<button role="menuitem" onclick={() => m.open(v)}><Icon name={ic} />{l}</button>{/each}</div>
        <div class="bx">{@render mi("gear-six", t("Настройки", "Settings"), () => m.open("settings"))}</div></div></div>{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={t("Поиск или адрес", "Search or enter address")} />{/if}
  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />
  {:else if m.view === "ext"}<div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{t("Расширения", "Extensions")}</h1></header><div class="vb">
        {#each EXT.filter((e) => !p.v.gone.includes(e[0])) as e (e[0])}<div class="row"><span class="ei" style:background={e[3]}><Icon name={e[2]} /></span><span class="rt"><span>{e[1]}</span><small>{t(e[4], e[5])}</small></span><button class="ib" onclick={() => p.patch({ gone: [...p.v.gone, e[0]] })} aria-label={t("Удалить", "Remove") + " " + e[1]}><Icon name="trash" /></button><button class="ib wd" class:on={X[e[0]]} role="switch" aria-checked={X[e[0]]} onclick={() => p.patch({ ext: { ...X, [e[0]]: !X[e[0]] } })} aria-label={e[1]}><i class="sw"></i></button></div>{/each}
        {#if p.v.gone.length}<p class="cap">{t("Рекомендуемые", "Recommended")}</p>{#each EXT.filter((e) => p.v.gone.includes(e[0])) as e (e[0])}<div class="row"><span class="ei" style:background={e[3]}><Icon name={e[2]} /></span><span class="rt"><span>{e[1]}</span><small>{t(e[4], e[5])}</small></span><button class="ib acc" onclick={() => { p.patch({ gone: p.v.gone.filter((x) => x !== e[0]), ext: { ...X, [e[0]]: true } }); m.say(t(`${e[1]}: установлено`, `${e[1]} was added`)); }} aria-label={t("Установить", "Add") + " " + e[1]}><Icon name="plus" /></button></div>{/each}{/if}
        {#if m.web}<button class="btn pri cu" onclick={() => m.clear()}>{t("Посмотреть на страницу", "See the page")}</button>{/if}</div></div>
  {:else if m.view === "collections"}<div class="view"><header class="vh"><button class="ib" onclick={() => (coll !== null ? (coll = null) : m.pop())} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{coll !== null ? p.v.colls[coll]?.name : t("Коллекции", "Collections")}</h1>{#if coll !== null}<button class="ib" onclick={() => { const c = p.v.colls[coll!]; for (const x of c.items) m.behind(x.url); m.clear(); }} disabled={!p.v.colls[coll]?.items.length} aria-label={t("Открыть все вкладки", "Open all tabs")}><Icon name="tabs" /></button><button class="ib" onclick={() => { const i = coll!; coll = null; p.patch({ colls: p.v.colls.filter((_, j) => j !== i) }); }} aria-label={t("Удалить коллекцию", "Delete collection")}><Icon name="trash" /></button>{/if}</header><div class="vb">
        {#if coll === null}{#each p.v.colls as c, i (i)}<button class="row" onclick={() => (coll = i)}><span class="ei" style:background={c.color}><Icon name="cards" /></span><span class="rt"><span>{c.name}</span><small>{t(`Вкладок: ${c.items.length}`, `${c.items.length} tabs`)}</small></span></button>{:else}<div class="empty"><span class="eic"><Icon name="cards" /></span><b>{t("Коллекций пока нет", "No collections yet")}</b><span>{t("Соберите вкладки вместе, чтобы вернуться к ним позже.", "Group tabs together so you can come back to them.")}</span><button class="btn pri" onclick={() => newColl(m.web ? here() : [{ url: "wiki.ice/", title: m.pageName("wiki.ice/") }])}>{t("Создать коллекцию", "Create a collection")}</button></div>{/each}
        {:else}{#each p.v.colls[coll]?.items ?? [] as x (x.url)}<div class="row press"><button class="bare" onclick={() => m.go(x.url)}><Fav {m} url={x.url} size={28} /><span class="rt"><span class="one">{x.title}</span><small class="one">{m.addr(x.url)}</small></span></button><button class="ib" onclick={() => p.patch({ colls: p.v.colls.map((c, j) => (j === coll ? { ...c, items: c.items.filter((y) => y.url !== x.url) } : c)) })} aria-label={t("Убрать из коллекции", "Remove from collection")}><Icon name="x" /></button></div>{:else}<div class="empty"><span class="eic"><Icon name="cards" /></span><b>{t("Коллекция пуста", "This collection is empty")}</b></div>{/each}{/if}</div></div>{/if}

  {#if m.sheet === "shield"}<Sheet {m} title={m.host || m.addr()}><div class="sc"><span class:no={!shield}><Icon name={shield ? "shield-check" : "shield-slash"} /></span><div><b>{shield ? t("Защита включена", "Protections are ON") : t("Защита выключена", "Protections are OFF")}</b><small>{t(`Заблокировано на странице: ${perPage}, всего: ${p.v.blocked}`, `${perPage} blocked on this page, ${p.v.blocked} in total`)}</small></div></div>
      <button class="row" class:on={shield} role="switch" aria-checked={shield} disabled={!m.web || p.v.etp === "off"} onclick={() => p.patch({ off: shield ? [...p.v.off, m.host] : p.v.off.filter((h) => h !== m.host) })}><span class="rt"><span>{t("Защита на этом сайте", "Enhanced Tracking Protection")}</span></span><i class="sw"></i></button>
      {#if shield && m.web}{#each KINDS as k (k[1])}<div class="row"><span class="ri"><Icon name={k[0]} /></span><span class="rt"><span>{k[1]}</span></span><b>{k[2]}</b></div>{/each}{/if}
      <div class="row"><span class="ri"><Icon name="lock-simple" /></span><span class="rt"><span>{t("Соединение защищено", "Connection is secure")}</span></span></div><button class="row" onclick={() => m.open("settings/etp")}><span class="ri"><Icon name="gear-six" /></span><span class="rt"><span>{t("Настройки защиты", "Protection settings")}</span></span></button></Sheet>
  {:else if m.sheet === "coll"}<Sheet {m} title={t("Сохранить в коллекцию", "Save to collection")}>{#each p.v.colls as c, i (i)}<button class="row" onclick={() => toColl(i, saving)}><span class="ei" style:background={c.color}><Icon name="cards" /></span><span class="rt"><span>{c.name}</span><small>{t(`Вкладок: ${c.items.length}`, `${c.items.length} tabs`)}</small></span></button>{/each}<button class="row" onclick={() => newColl(saving)}><span class="ri"><Icon name="plus" /></span><span class="rt"><span>{t("Новая коллекция", "Add new collection")}</span></span></button></Sheet>
  {:else if m.sheet === "addr"}<Sheet {m}><button class="row" disabled={!m.page} onclick={() => { m.sheet = null; m.copy(m.link()); }}><span class="ri"><Icon name="copy" /></span><span class="rt"><span>{t("Копировать адрес", "Copy")}</span></span></button><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Панель наверх", "Move toolbar to the top") : t("Панель вниз", "Move toolbar to the bottom")}</span></span></button></Sheet>{/if}
  <Common {m} lift={bottom ? (p.v.layout === "expanded" ? 122 : 74) : 12} priv={t("Открыть в приватной вкладке", "Open link in private tab")} titles={{ downloads: t("Загрузки", "Downloads") }} />
</div>

<style>
  .ff { --a-bg: #f9f9fb; --a-surf: #f0f0f4; --a-surf2: #e0e0e6; --a-pop: #fff; --a-sheet: #f0f0f4; --a-ink: #15141a; --a-mut: #5b5b66; --a-line: #e0e0e6; --a-acc: #7542e5; --a-field: #fff; --a-page: #fff; --a-view: #f9f9fb; --bar: #fff; --st-box: #fff; --st-m: 4px 12px 12px; --st-r: 18px; --st-line: 1px solid #f0f0f4; --a-sheet-r: 24px; --tc-r: 14px; --cnt-r: 5px; --a-sn: #312a64; --a-sn-acc: #cbb8ff; }
  .ff.dark { --a-bg: #1c1b22; --a-surf: #2b2a33; --a-surf2: #42414d; --a-pop: #2b2a33; --a-sheet: #23222b; --a-ink: #fbfbfe; --a-mut: #bfbfc9; --a-line: #42414d; --a-acc: #ac91ff; --a-onacc: #20123a; --a-field: #42414d; --a-page: #1c1b22; --a-view: #1c1b22; --bar: #2b2a33; --st-box: #2b2a33; --st-line: 1px solid #1c1b22; --a-hi: rgba(255, 255, 255, .1); } .ff.priv { --a-bg: #25003e; --a-view: #25003e; --a-page: #25003e; --bar: #3b1a5a; --a-sheet: #32104f; --st-box: #3f1d60; --a-surf: #3f1d60; --a-field: #4e2a72; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--a-bg); transition: margin-top .2s; } .top.off { margin-top: -74px; z-index: 3; } .top.off .fl { visibility: hidden; } .bot { flex: none; position: relative; z-index: 4; padding-bottom: var(--nb); background: var(--a-bg); transition: margin-bottom .2s; } .ff:not(.bottom) .bot { padding: 0; } .bot.off { margin-bottom: calc(-74px - var(--nb)); }
  .fl { position: relative; margin: 6px 10px 8px; padding: 4px; border-radius: 30px; background: var(--bar); box-shadow: 0 4px 20px -6px rgba(20, 10, 50, .35), 0 0 0 1px var(--a-line); overflow: hidden; } .r1, .r2 { display: flex; align-items: center; } .r2 { justify-content: space-around; } .r1 .ib { width: 42px; height: 50px; } .sh { color: var(--a-acc) !important; } .sh.offs { color: #c50042 !important; } .ou { flex: 1; min-width: 0; height: 50px; border: 0; padding: 0; background: transparent; text-align: left; font-size: 16px !important; } .ou span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ou .ph { color: var(--a-mut); } .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, #9059ff, #ff4aa2, #ffbd4f); transition: width .12s; } .fl :global(.fb) { background: transparent; height: 50px; }
  .strip { display: flex; gap: 4px; overflow-x: auto; padding: 4px 10px 0; } .strip > div { flex: none; width: 150px; display: flex; border-radius: 12px; background: var(--a-surf); } .strip .on { background: var(--bar); box-shadow: 0 0 0 1px var(--a-line); } .sn { flex: 1; min-width: 0; height: 40px; border: 0; background: transparent; display: flex; align-items: center; gap: 8px; padding: 0 0 0 10px; font-size: 13px !important; } .sn span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .sx, .sa { flex: none; width: 36px; height: 40px; border: 0; background: transparent; display: grid; place-items: center; font-size: 14px !important; }
  .nt { flex: 1; min-height: 0; overflow: auto; padding: 10px 16px 24px; } .hh { display: flex; align-items: center; gap: 10px; padding: 6px 0 18px; font: 700 23px/1 "AN Inter", system-ui; letter-spacing: -.03em; } .hh b { flex: 1; } .fox { width: 34px; height: 34px; border-radius: 50%; background: radial-gradient(circle at 56% 60%, #6a3bd9 0 34%, transparent 36%), conic-gradient(from 300deg, #ffde55, #ff9640 25%, #ff3647 55%, #e31587 75%, #ffde55); } .mask { width: 46px; height: 46px; border: 0; border-radius: 50%; background: var(--a-surf); display: grid; place-items: center; font-size: 25px !important; } .mask.on { background: #c689ff; color: #25003e !important; }
  .sg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 2px; } .sg button { border: 0; padding: 0; background: transparent; display: grid; justify-items: center; gap: 7px; min-width: 0; } .sg span { width: 60px; height: 60px; border-radius: 14px; background: var(--a-pop); display: grid; place-items: center; box-shadow: 0 2px 10px -3px rgba(20, 10, 50, .25); } .sg small { max-width: 100%; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .hl { display: flex; justify-content: space-between; align-items: center; min-height: 44px; margin-top: 16px; font-size: 17px; } .hl b { font-weight: 600; } .hl button { min-height: 44px; border: 0; background: transparent; color: var(--a-acc) !important; font-size: 14px !important; } .jb { width: 100%; min-height: 72px; margin-bottom: 8px; padding: 12px 14px; border: 0; border-radius: 16px; background: var(--a-pop); display: flex; align-items: center; gap: 14px; text-align: left; box-shadow: 0 2px 10px -3px rgba(20, 10, 50, .25); } .jb span:not(.fv) { min-width: 0; display: grid; gap: 2px; } .jb b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .jb small { color: var(--a-mut); } .jb i { flex: none; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-size: 22px; } .wp > .hl, .wp > .sg small { color: #15141a; } .wp .hl button { color: #2b156b !important; font-weight: 600 !important; }
  .bk { display: flex; gap: 10px; overflow-x: auto; margin: 0 -16px; padding: 2px 16px 8px; } .bk button { flex: none; width: 140px; border: 0; border-radius: 16px; padding: 8px; background: var(--a-pop); text-align: left; box-shadow: 0 2px 10px -3px rgba(20, 10, 50, .25); } .bk span:not(.fv) { height: 78px; border-radius: 10px; background: var(--a-surf); display: grid; place-items: center; } .bk b { display: block; padding: 8px 4px 2px; font-weight: 500; font-size: 13.500px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .cu { display: flex; margin: 22px auto 4px; } .pc { padding: 22px 20px; border-radius: 22px; background: linear-gradient(150deg, #592acb, #a4268c); color: #fff; display: grid; gap: 10px; } .pc h2 { margin: 0; font: 600 22px/1.25 var(--a-font); } .pc p { margin: 0 0 6px; line-height: 1.5; } .pc .btn { background: rgba(255, 255, 255, .18); }
  .tabs { z-index: 45; --a-view: #f0f0f4; } .dark .tabs { --a-view: #1c1b22; } .priv .tabs { --a-view: #25003e; } .tt { justify-content: space-between; } .seg { display: flex; } .seg button { width: 66px; height: 52px; border: 0; border-bottom: 3px solid transparent; background: transparent; display: grid; place-items: center; font-size: 23px; color: var(--a-mut); } .seg .on { border-color: var(--a-acc); color: var(--a-acc); } footer { flex: none; display: flex; align-items: center; padding: 6px 14px calc(var(--nb) + 10px); } .fab { margin-left: auto; width: 60px; height: 60px; border: 0; border-radius: 20px; background: var(--a-acc); color: var(--a-onacc) !important; display: grid; place-items: center; font-size: 26px !important; box-shadow: 0 8px 22px -8px rgba(80, 30, 200, .7); } .tabs .vb { padding-bottom: 4px; }
  .q4 { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 4px 14px 12px; } .q4 button, .g4 button { min-height: 64px; border: 0; border-radius: 14px; background: transparent; display: grid; place-content: center; justify-items: center; gap: 6px; font-size: 12.500px !important; } .q4 button { background: var(--st-box); } .q4 :global(svg), .g4 :global(svg) { font-size: 22px; } .q4 button:disabled, .mnu .row:disabled { opacity: .38; } .bx { margin-bottom: 10px; border-radius: 18px; background: var(--st-box); overflow: hidden; } .bx .row { min-height: 54px; padding-left: 16px; } .g4 { display: grid; grid-template-columns: repeat(4, 1fr); padding: 6px 4px; }
  .ei { flex: none; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-size: 23px; } .wd { width: 58px !important; border-radius: 22px !important; } .sc { display: flex; align-items: center; gap: 14px; padding: 6px 8px 12px; } .sc span { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; font-size: 30px; background: #7542e5; color: #fff; } .sc .no { background: #c50042; } .sc div { display: grid; } .sc b { font-size: 17px; font-weight: 500; } .sc small { color: var(--a-mut); }
</style>
