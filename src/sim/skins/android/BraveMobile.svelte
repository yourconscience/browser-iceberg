<!--
  Brave for Android (2026): the lion in the address bar opens Shields, which change the page for real
  (ads, cookie walls, scripts and images); the bottom bar with Home, Bookmarks, Search, tabs and the
  menu; a new tab with a photo and counters of trackers, data and time; Shred, which wipes one site
  with an animation; Leo, who answers from the page; private tabs in purple.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { field, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Menu from "./parts/Menu.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Feed from "./parts/Feed.svelte";
  import Ask from "./parts/Ask.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Shield = { up: boolean; ads: "aggressive" | "standard" | "allow"; https: boolean; scripts: boolean; images: boolean; fp: boolean };
  const DEF: Shield = { up: true, ads: "standard", https: true, scripts: false, images: false, fp: true };
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "brave", set: {
      theme: "system" as "system" | "light" | "dark", pos: "top" as "top" | "bottom", two: true, stats: true, photo: true, news: true, fav: false, zoom: 1, wall: 0,
      def: DEF, sites: {} as Record<string, Shield>, blocked: 0, kb: 0, shred: "ask" as "ask" | "auto", rewards: false, bat: 0,
    },
    closeFirst: () => false,
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let more = $state(false);
  let burning = $state(false);
  let first = $state("");
  const priv = $derived(m.priv.on);
  const dark = $derived(priv || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  const two = $derived(p.v.two);
  const sh = $derived<Shield>({ ...DEF, ...p.v.def, ...(p.v.sites[m.host] ?? {}) });
  const works = $derived(sh.up && sh.ads !== "allow");
  const perPage = $derived(m.web && works ? 3 + (hash(m.url) % 7) + (sh.ads === "aggressive" ? 4 : 0) : 0);
  const WALLS = [
    "radial-gradient(70% 34% at 78% 12%,#ffb37a,transparent 70%),linear-gradient(165deg,transparent 0 50%,#5b2a6b 50.300% 62%,transparent 62.300%),linear-gradient(197deg,transparent 0 55%,#371b52 55.300%),linear-gradient(#ff7a59,#b5406f 46%,#2a1545)",
    "radial-gradient(60% 30% at 24% 14%,#d9f3ff,transparent 70%),linear-gradient(160deg,transparent 0 52%,#eff8fc 52.300% 60%,transparent 60.300%),linear-gradient(202deg,transparent 0 56%,#3f7ea6 56.300%),linear-gradient(#5aa9d6,#173f5f)",
    "radial-gradient(54% 26% at 64% 20%,rgba(110,255,200,.7),transparent 70%),linear-gradient(170deg,transparent 0 60%,#0d1a2b 60.300%),linear-gradient(#0a1230,#1c3a5c)",
  ];
  $effect(() => phone.bars(dark || (m.ntp && !priv && p.v.photo), dark));
  $effect(() => { m.setCap("js", !(sh.up && sh.scripts)); m.setCap("img", !(sh.up && sh.images)); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (perPage) p.patch({ blocked: p.v.blocked + perPage, kb: p.v.kb + perPage * 37 }); });
  const set = (x: Partial<Shield>) => p.patch({ sites: { ...p.v.sites, [m.host]: { ...sh, ...x } } });
  const secs = $derived(Math.round(p.v.blocked * 0.05));
  const size = (kb: number) => (kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`);

  function shred() {
    const h = m.host;
    m.sheet = null; m.menu = false;
    if (!h) return;
    burning = true;
    sim.later(() => {
      const n = sim.visits.filter((v) => v.url.startsWith(h)).length;
      sim.visits = sim.visits.filter((v) => !v.url.startsWith(h));
      const sites = { ...p.v.sites }; delete sites[h];
      p.patch({ sites });
      for (let i = sim.tabs.length - 1; i >= 0; i--) if (m.tabUrl(sim.tabs[i]).startsWith(h)) { if (sim.tabs.length === 1) sim.newTab("newtab"); sim.closeTab(sim.tabs.length > i + 1 || sim.tabs.length === i + 1 ? i : 0); }
      sim.closed = sim.closed.filter((c) => !c.h.some((u) => u.startsWith(h)));
      burning = false;
      m.say(t(`${h}: данные уничтожены, визитов: ${n}`, `${h} shredded, ${n} visits gone`));
    }, 900);
  }
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const quick = $derived<AItem[]>([
    { icon: "arrow-right", label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
    { icon: "bookmark-simple", label: t("Закладка", "Bookmark"), on: sim.isBookmarked(), disabled: !m.page, act: () => m.bookmark() },
    { icon: "download-simple", label: t("Скачать", "Download"), disabled: !m.web, act: () => m.save() },
    { icon: "share-network", label: t("Поделиться", "Share"), disabled: !m.page, act: () => m.show("share") },
    sim.tab?.busy ? { icon: "x", label: t("Остановить", "Stop"), act: () => sim.stop() } : { icon: "arrow-clockwise", label: t("Обновить", "Refresh"), act: () => sim.reload() },
  ]);
  const menu = $derived<AItem[]>([
    { icon: "plus", label: t("Новая вкладка", "New tab"), act: () => { if (priv) m.normal(); m.newTab(); } },
    { icon: "detective", label: t("Новая приватная вкладка", "New private tab"), act: () => m.private() },
    { icon: "fire", label: t("Уничтожить данные сайта", "Shred site data"), disabled: !m.web, act: () => (p.v.shred === "auto" ? shred() : m.show("shred")) },
    { sep: true },
    { icon: "sparkle", label: "Leo AI", act: () => { first = ""; m.show("ask"); } },
    { icon: "coins", label: "Brave Rewards", badge: p.v.rewards ? p.v.bat.toFixed(2) : undefined, act: () => m.show("rewards") },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => m.open("history") },
    { icon: "download-simple", label: t("Скачанные файлы", "Downloads"), act: () => m.open("downloads") },
    { icon: "bookmarks-simple", label: t("Закладки", "Bookmarks"), act: () => m.open("bookmarks") },
    { icon: "tabs", label: t("Недавние вкладки", "Recent tabs"), act: () => m.open("recent") },
    { sep: true },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), disabled: !m.page, act: () => m.find() },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести...", "Translate..."), disabled: !m.web, act: () => sim.translate(sim.pageLang ? null : other) },
    { icon: "book-open-text", label: "Speedreader", check: true, on: m.readerOn, disabled: !m.web, act: () => m.toggleReader() },
    { icon: "device-mobile", label: t("На главный экран", "Add to Home screen"), disabled: !m.web, act: () => m.pin() },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), check: true, on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { sep: true },
    { icon: "gear-six", label: t("Настройки", "Settings"), act: () => m.open("settings") },
    { icon: "question", label: t("О Brave в энциклопедии", "About Brave"), act: () => m.go("wiki.ice/" + b.id) },
  ]);
  const ADS = $derived([{ v: "aggressive", label: t("Агрессивно", "Aggressive") }, { v: "standard", label: t("Стандартно", "Standard") }, { v: "allow", label: t("Не блокировать", "Allow all") }]);
  const def = (x: Partial<Shield>) => p.patch({ def: { ...DEF, ...p.v.def, ...x } });
  const sections = $derived<SSection[]>([
    { id: "shields", label: t("Brave Shields и приватность", "Brave Shields & privacy"), icon: "shield-check", intro: t("Значения для всех сайтов. Для одного сайта их меняет панель Shields.", "Defaults for every site. The Shields panel changes them for one site."), rows: [
      { kind: "choice", style: "radio", label: t("Трекеры и реклама", "Block trackers & ads"), get: () => p.v.def.ads, set: (v) => def({ ads: v as "allow" }), options: ADS },
      { kind: "toggle", label: t("Переходить на HTTPS", "Upgrade connections to HTTPS"), get: () => p.v.def.https, set: (v) => def({ https: v }) },
      { kind: "toggle", label: t("Блокировать скрипты", "Block scripts"), desc: t("Часы на test.ice остановятся", "The clock on test.ice stops"), get: () => p.v.def.scripts, set: (v) => def({ scripts: v }) },
      { kind: "toggle", label: t("Защита от отпечатков", "Block fingerprinting"), get: () => p.v.def.fp, set: (v) => def({ fp: v }) },
      { kind: "choice", style: "radio", label: t("Уничтожение данных", "Shred"), get: () => p.v.shred, set: (v) => p.patch({ shred: v as "ask" }), options: [{ v: "ask", label: t("Спрашивать", "Ask first") }, { v: "auto", label: t("Сразу", "Right away") }] },
      { kind: "button", label: t("Особые настройки сайтов", "Site exceptions"), desc: Object.keys(p.v.sites).join(", ") || t("Нет", "None"), button: t("Сбросить", "Reset"), act: () => p.patch({ sites: {} }) },
      { kind: "button", label: t("Удалить историю", "Clear browsing data"), desc: t(`Страниц: ${sim.visits.length}`, `${sim.visits.length} pages`), button: t("Удалить", "Clear"), act: () => { sim.visits = []; m.say(t("История удалена", "History cleared")); } },
    ] },
    { id: "look", label: t("Внешний вид", "Appearance"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "system", label: t("Как в системе", "System default") }, { v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }] },
      { kind: "toggle", label: t("Нижняя панель", "Bottom toolbar"), desc: t("Главная, закладки, поиск, вкладки и меню внизу", "Home, bookmarks, search, tabs and menu at the bottom"), get: () => two, set: (v) => p.patch({ two: v }) },
      { kind: "choice", style: "cards", label: t("Адресная строка", "Address bar"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf2) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf2) 0 66%, var(--a-acc) 66% 82%, var(--a-surf2) 82%)" }] },
      { kind: "range", label: t("Масштаб страниц", "Page zoom"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" },
    ] },
    { id: "ntp", label: t("Новая вкладка", "New tab page"), icon: "browser", rows: [
      { kind: "toggle", label: t("Фоновые фото", "Show background images"), get: () => p.v.photo, set: (v) => p.patch({ photo: v }) },
      { kind: "toggle", label: t("Счётчики Shields", "Show Brave stats"), get: () => p.v.stats, set: (v) => p.patch({ stats: v }) },
      { kind: "toggle", label: "Brave News", get: () => p.v.news, set: (v) => p.patch({ news: v }) },
      { kind: "button", label: t("Обнулить счётчики", "Reset the counters"), button: t("Обнулить", "Reset"), act: () => p.patch({ blocked: 0, kb: 0 }) },
    ] },
    { id: "about", label: t("О Brave", "About Brave"), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Blink"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
</script>

{#snippet lion(s: number)}<svg viewBox="0 0 48 56" width={s} height={s * 1.16} aria-hidden="true"><path fill="currentColor" d="M36 6l4 5 5-1 2 8-3 7 1 5-8 15-8 6-5 4-5-4-8-6L3 30l1-5-3-7 2-8 5 1 4-5 6 1 6-3 6 3z" /><path fill="var(--lf, #fff)" d="M24 15l7-1 6 3-2 5-5 2 2 5-5 3v4l5 4-8 6-8-6 5-4v-4l-5-3 2-5-5-2-2-5 6-3z" /></svg>{/snippet}
{#snippet addr()}
  {#if m.findOpen}<Find {m} />{:else}
    <div class="ab">{#if !two && !m.ntp}<button class="ib" onclick={() => sim.home()} aria-label={t("Главная", "Home")}><Icon name="house" /></button>{/if}
      <div class="om"><button class="oi" onclick={() => (m.page ? m.show("shields") : m.focus())} aria-label={m.page ? t("Сведения о сайте", "Site information") : t("Поиск", "Search")}><Icon name={m.ntp ? "magnifying-glass" : sim.page?.kind === "error" ? "warning-circle" : "lock-simple"} /></button><button class="ou" onclick={() => m.focus()} use:hold={() => m.show("move")}><span class:ph={m.ntp}>{m.ntp ? t("Поиск или адрес", "Search or type URL") : m.addr()}</span></button>
        <button class="ln" class:down={m.web && !sh.up} disabled={!m.web} onclick={() => m.show("shields")} aria-label="Brave Shields">{@render lion(22)}{#if perPage}<em>{perPage}</em>{/if}</button>{#if p.v.rewards}<button class="oi bat" onclick={() => m.show("rewards")} aria-label="Brave Rewards"><svg viewBox="0 0 24 22" width="20" height="18"><path d="M12 1l11 20H1z" fill="#ff4724" /><path d="M12 8l5 9H7z" fill="#fff" /></svg></button>{/if}</div>
      {#if !two}{@render tabsBtn()}{@render menuBtn()}{/if}</div>{/if}
  {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}
{/snippet}
{#snippet tabsBtn()}<button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button>{/snippet}
{#snippet menuBtn()}<button class="ib" onclick={() => (m.menu = !m.menu)} aria-label={t("Меню", "Menu")} aria-expanded={m.menu}><Icon name="dots-three-vertical" /></button>{/snippet}

<div class="an br" class:dark class:priv class:two>
  {#if !(m.ntp && two)}<div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if !bottom}{@render addr()}{/if}</div>{/if}
  {#if m.ntp}
    <div class="nt" class:ph0={p.v.photo && !priv} class:pt={two} style:background={priv || !p.v.photo ? null : WALLS[p.v.wall % 3]}>
      {#if priv}<div class="ih"><span><Icon name="detective" /></span><h2>{t("Это приватная вкладка", "This is a private tab")}</h2><p>{t("Brave забудет историю, когда вы закроете все приватные вкладки. Провайдер и сайты всё равно видят ваш адрес.", "Brave forgets the history once you close all private tabs. Your provider and the sites still see your address.")}</p><button class="sb" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Приватный поиск", "Search privately")}</button><button class="btn" onclick={() => m.normal(true)}>{t("Закрыть приватные вкладки", "Close private tabs")}</button></div>
      {:else}
        {#if p.v.stats}<button class="sts" onclick={() => m.show("stats")} aria-label={t("Статистика приватности", "Privacy stats")}><span><b class="o1">{p.v.blocked}</b>{t("трекеров и рекламы", "Trackers & ads blocked")}</span><span><b class="o2">{size(p.v.kb)}</b>{t("данных сэкономлено", "Est. data saved")}</span><span><b>{secs < 60 ? secs + " s" : Math.round(secs / 60) + " min"}</b>{t("времени", "Est. time saved")}</span></button>{/if}
        <button class="sb" onclick={() => m.focus()}>{@render lion(20)}{t("Поиск или адрес", "Search or type URL")}</button>
        <div class="ts" role="group"><div class="tsh"><button class:on={!p.v.fav} aria-pressed={!p.v.fav} onclick={() => p.patch({ fav: false })}>{t("Часто", "Top sites")}</button><button class:on={p.v.fav} aria-pressed={p.v.fav} onclick={() => p.patch({ fav: true })}>{t("Избранное", "Favourites")}</button></div>
          <div class="tsg">{#each p.v.fav ? sim.bookmarks.slice(0, 8) : m.top(8) as s (s.url)}<button onclick={() => sim.go(s.url)} use:hold={() => (m.ctx = { href: s.url, text: s.title })}><span><Fav {m} url={s.url} size={28} /></span><small>{s.title}</small></button>{/each}</div></div>
        {#if p.v.photo}<button class="crd" onclick={() => p.patch({ wall: (p.v.wall + 1) % 3 })}><Icon name="camera" />{t("Другое фото", "Next photo")}</button>{/if}
        {#if p.v.news}<div class="nw"><b>Brave News</b><Feed {m} look="cards" max={16} skip={2} /></div>{/if}
      {/if}</div>
  {:else if m.readerOn}<Reader {m} name="Speedreader" {dark} />
  {:else}<Page {m} {dark} ads={!works} />{/if}
  <div class="bot" class:off={!m.bar && !m.readerOn && !m.ntp}>{#if bottom && !(m.ntp && two)}{@render addr()}{/if}
    {#if two}<nav><button class="ib" onclick={() => (m.ntp ? p.patch({ wall: (p.v.wall + 1) % 3, photo: true }) : sim.home())} aria-label={t("Главная", "Home")}><Icon name="house" /></button><button class="ib" onclick={() => m.open("bookmarks")} aria-label={t("Закладки", "Bookmarks")}><Icon name="bookmarks-simple" /></button><button class="ib sr" onclick={() => m.focus()} aria-label={t("Поиск", "Search")}><Icon name="magnifying-glass" /></button>{@render tabsBtn()}{@render menuBtn()}</nav>{/if}</div>

  {#if m.tabs}<div class="view tabs"><header class="vh"><button class="nt1" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><div class="seg"><button class:on={!priv} aria-pressed={!priv} onclick={() => { if (priv) m.normal(); m.tabs = true; }} aria-label={t("Обычные вкладки", "Standard tabs")}><span class="cnt">{m.priv.normals}</span></button><button class:on={priv} aria-pressed={priv} onclick={() => { if (!priv) m.private(false); m.tabs = true; }} aria-label={t("Приватные вкладки", "Private tabs")}><Icon name="detective" /></button></div><button class="ib" onclick={() => { m.closeAll(); m.tabs = true; }} aria-label={t("Закрыть все вкладки", "Close all tabs")}><Icon name="trash" /></button></header><div class="vb"><TabGrid {m} {dark} /></div></div>{/if}
  {#if m.menu}<Menu {m} items={menu} {quick} bottom={two || bottom} />{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={priv ? t("Приватный поиск", "Search privately") : t("Поиск или адрес", "Search or type URL")} command={(q) => { if (!/\?$/.test(q)) return false; m.edit = null; first = q; m.show("ask"); return true; }} />{/if}
  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />{/if}

  {#if m.sheet === "shields"}<Sheet {m}><div class="shd" class:down={!sh.up}><button class="lb" class:on={sh.up} role="switch" aria-checked={sh.up} onclick={() => set({ up: !sh.up })} aria-label={t("Shields для этого сайта", "Shields for this site")}>{@render lion(64)}</button><h3>{m.host || m.addr()}</h3><p>{sh.up ? t("Shields включены для этого сайта", "Shields are UP for this site") : t("Shields выключены для этого сайта", "Shields are DOWN for this site")}</p>
        {#if sh.up}<div class="num"><b>{perPage}</b><span>{t("трекеров, рекламы и прочего заблокировано", "trackers, ads and more blocked")}</span></div>{:else}<p class="wn">{t("Реклама и окна cookie вернулись на страницу.", "Ads and cookie walls are back on the page.")}</p>{/if}</div>
      <button class="row" aria-expanded={more} onclick={() => (more = !more)}><span class="rt"><span>{t("Дополнительно", "Advanced controls")}</span></span><Icon name={more ? "caret-up" : "caret-down"} /></button>
      {#if more}
        <div class="chips w">{#each ADS as a (a.v)}<button class="chip" class:on={sh.ads === a.v} aria-pressed={sh.ads === a.v} disabled={!sh.up} onclick={() => set({ ads: a.v as "allow" })}>{a.label}</button>{/each}</div>
        {#each [["https", t("Переходить на HTTPS", "Upgrade to HTTPS")], ["scripts", t("Блокировать скрипты", "Block scripts")], ["images", t("Блокировать картинки", "Block images")], ["fp", t("Защита от отпечатков", "Block fingerprinting")]] as [k, l] (k)}{@const on = sh[k as "fp"]}<button class="row" class:on role="switch" aria-checked={on} disabled={!sh.up} onclick={() => set({ [k]: !on })}><span class="rt"><span>{l}</span></span><i class="sw"></i></button>{/each}
        <button class="row" onclick={() => (m.sheet = "shred")}><span class="ri"><Icon name="fire" /></span><span class="rt"><span>{t("Уничтожить данные сайта", "Shred site data")}</span></span></button>{/if}</Sheet>
  {:else if m.sheet === "shred"}<Sheet {m} title={t("Уничтожить данные сайта?", "Shred site data?")}><p class="sp">{t(`История, настройки и открытые вкладки ${m.host} исчезнут. Остальные сайты не пострадают.`, `History, settings and open tabs of ${m.host} will be gone. Other sites are not affected.`)}</p><div class="act"><button class="btn" onclick={() => (m.sheet = null)}>{t("Отмена", "Cancel")}</button><button class="btn pri" onclick={shred}><Icon name="fire" />{t("Уничтожить", "Shred")}</button></div></Sheet>
  {:else if m.sheet === "stats"}<Sheet {m} title={t("Отчёт о приватности", "Privacy report")}><div class="rep">{#each [[p.v.blocked, t("трекеров и рекламы заблокировано", "trackers & ads blocked"), "#fb542b"], [size(p.v.kb), t("данных сэкономлено", "estimated data saved"), "#a65bff"], [secs + " s", t("времени сэкономлено", "estimated time saved"), "#4c9aff"]] as [v, l, c] (l)}<div><b style:color={c as string}>{v}</b><span>{l}</span></div>{/each}</div><p class="sp">{t("Счётчики растут, пока вы ходите по страницам с включёнными Shields.", "The counters grow as you browse with Shields up.")}</p><button class="btn" onclick={() => m.open("settings/shields")}>{t("Настроить Shields", "Shields settings")}</button></Sheet>
  {:else if m.sheet === "rewards"}<Sheet {m} title="Brave Rewards"><div class="rw"><b>{p.v.bat.toFixed(2)} BAT</b><p>{p.v.rewards ? t("Посмотрите приватную рекламу и получите немного BAT. Всё считается на этом устройстве.", "View a private ad and earn a little BAT. It is all counted on this device.") : t("Включите, чтобы получать BAT за приватную рекламу.", "Turn it on to earn BAT for private ads.")}</p></div><button class="row" class:on={p.v.rewards} role="switch" aria-checked={p.v.rewards} onclick={() => p.patch({ rewards: !p.v.rewards })}><span class="rt"><span>{t("Участвовать", "Earn rewards")}</span></span><i class="sw"></i></button><button class="btn pri full" disabled={!p.v.rewards} onclick={() => { p.patch({ bat: Math.round((p.v.bat + 0.01) * 100) / 100 }); m.say(t("Льдина Экспресс: лёд за пять минут. +0.01 BAT", "Ice Express: ice in five minutes. +0.01 BAT")); }}>{t("Показать приватную рекламу", "View a private ad")}</button></Sheet>
  {:else if m.sheet === "ask"}<Sheet {m} tall pad={false}><Ask {m} name="Leo" {first} hello={m.page ? t("Я прочитал страницу. Пересказать?", "I have read the page. Shall I sum it up?") : t("Спросите про любой браузер, отвечу по энциклопедии.", "Ask about any browser and I will answer from the encyclopedia.")} ideas={[["Кто сделал Brave?", "Who made Brave?"], ["Когда вышел Firefox?", "When did Firefox come out?"]]} /></Sheet>
  {:else if m.sheet === "move"}<Sheet {m}><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Адресную строку наверх", "Move address bar to the top") : t("Адресную строку вниз", "Move address bar to the bottom")}</span></span></button></Sheet>{/if}
  {#if burning}<div class="burn" role="status" aria-label={t("Уничтожаю", "Shredding")}>{#each Array(14) as _, i (i)}<i style:--i={i}></i>{/each}<b><Icon name="fire" /></b></div>{/if}
  <Common {m} lift={(two ? 66 : 12) + (bottom && !m.ntp ? 56 : 0)} priv={t("Открыть в приватной вкладке", "Open in private tab")} />
</div>

<style>
  .br { --a-font: "AN Inter", system-ui, sans-serif; --a-bg: #fff; --a-surf: #f4f4f9; --a-surf2: #e5e6ef; --a-pop: #fff; --a-ink: #1d1f25; --a-mut: #62657a; --a-line: #e3e4ee; --a-acc: #4c54d2; --a-field: #eff0f7; --a-page: #fff; --bar: #fff; --ask-grad: linear-gradient(135deg, #a65bff, #fb542b); --ask-acc: #7a3fe0; --st-line: 1px solid var(--a-line); --a-sheet-r: 24px; --tc-r: 16px; }
  .br.dark { --a-bg: #15161c; --a-surf: #23252f; --a-surf2: #383b4a; --a-pop: #20222b; --a-ink: #eeeff5; --a-mut: #a1a5ba; --a-line: #33364a; --a-acc: #a0a5f5; --a-onacc: #14163a; --a-field: #2a2c38; --a-page: #15161c; --bar: #1c1e26; --a-hi: rgba(255, 255, 255, .1); --lf: #20222b; } .br.priv { --bar: #2c1752; --a-bg: #1d0f3a; --a-page: #1d0f3a; --a-field: #432a70; --a-acc: #c7a8ff; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--bar); transition: margin-top .2s; } .top.off { margin-top: -56px; z-index: 3; } .top.off .ab { visibility: hidden; } .ab { display: flex; align-items: center; height: 56px; padding: 0 8px; } .om { flex: 1; min-width: 0; display: flex; align-items: center; height: 44px; border-radius: 14px; background: var(--a-field); } .oi { flex: none; width: 42px; height: 44px; border: 0; background: transparent; display: grid; place-items: center; font-size: 18px !important; } .ou { flex: 1; min-width: 0; height: 44px; border: 0; padding: 0; background: transparent; text-align: left; font-size: 16px !important; } .ou span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ou .ph { color: var(--a-mut); } .ln { position: relative; flex: none; width: 46px; height: 44px; border: 0; background: transparent; display: grid; place-items: center; color: #fb542b !important; } .ln.down, .ln:disabled { color: #8d90a3 !important; } .ln em { position: absolute; right: 1px; top: 3px; min-width: 17px; padding: 0 4px; border-radius: 9px; background: #5b5f78; color: #fff; font: 700 10px/17px var(--a-font); } .bat { width: 38px; }
  .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: #fb542b; transition: width .12s; } .bot { flex: none; position: relative; z-index: 4; background: var(--bar); border-top: 1px solid var(--a-line); padding-bottom: var(--nb); transition: margin-bottom .2s; } .br:not(.two) .bot { border: 0; } .bot.off { margin-bottom: calc(-57px - var(--nb)); } nav { display: flex; justify-content: space-around; align-items: center; height: 56px; } nav .ib { width: 54px; font-size: 24px; border-radius: 18px; } .sr { background: var(--a-field) !important; }
  .nt { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px 24px; } .pt { padding-top: calc(var(--sb) + 20px); } .ph0 { color: #fff; } .sts { width: 100%; padding: 14px 6px; border: 0; background: transparent; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: left; } .sts span { display: grid; align-content: start; gap: 2px; font-size: 13px; line-height: 1.25; font-weight: 500; } .sts b { font-size: 27px; font-weight: 600; white-space: nowrap; letter-spacing: -.03em; } .ph0 .o1 { color: #ffb199; } .ph0 .o2 { color: #d9c0ff; } .o1 { color: #fb542b; } .o2 { color: #8a4be8; }
  .sb { width: 100%; height: 54px; margin: 22px 0 16px; padding: 0 18px; border: 0; border-radius: 16px; background: var(--a-pop); color: var(--a-mut) !important; display: flex; align-items: center; gap: 12px; font-size: 16px !important; box-shadow: 0 10px 30px -14px rgba(0, 0, 0, .5); } .sb :global(svg:first-child) { color: #fb542b; } .ts { padding: 10px 8px 14px; border-radius: 22px; background: rgba(20, 16, 34, .38); color: #fff; backdrop-filter: blur(18px); } .br:not(.dark) .nt:not(.ph0) .ts { background: var(--a-surf); color: inherit; } .tsh { display: flex; gap: 4px; padding: 0 4px 8px; } .tsh button { min-height: 40px; padding: 0 14px; border: 0; border-radius: 12px; background: transparent; font-size: 14px !important; opacity: .75; } .tsh .on { background: rgba(255, 255, 255, .2); opacity: 1; font-weight: 600 !important; } .br:not(.dark) .nt:not(.ph0) .tsh .on { background: var(--a-surf2); } .tsg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px 2px; } .tsg button { border: 0; padding: 0; background: transparent; display: grid; justify-items: center; gap: 6px; min-width: 0; } .tsg span { width: 52px; height: 52px; border-radius: 16px; background: rgba(255, 255, 255, .92); display: grid; place-items: center; } .tsg small { max-width: 100%; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .crd { display: flex; align-items: center; gap: 8px; min-height: 42px; margin: 60px 0 14px; padding: 0 14px; border: 0; border-radius: 21px; background: rgba(0, 0, 0, .28); color: #fff !important; font-size: 13.500px !important; } .nw { margin: 12px -8px 0; padding: 16px 12px; border-radius: 24px; background: var(--a-bg); color: var(--a-ink); } .nw > b { display: block; padding: 0 6px 12px; font-size: 19px; }
  .ih { display: grid; justify-items: center; gap: 12px; padding: 56px 10px; text-align: center; } .ih span { width: 88px; height: 88px; border-radius: 50%; background: #5a35a0; display: grid; place-items: center; font-size: 46px; color: #e3d3ff; } .ih h2 { margin: 6px 0 0; font: 600 23px/1.2 var(--a-font); } .ih p { margin: 0; line-height: 1.5; color: #c3b3e6; } .ih .sb { margin: 10px 0 4px; background: #432a70; } .tabs { --a-view: #eeeff6; z-index: 45; } .dark .tabs { --a-view: #101116; } .priv .tabs { --a-view: #1d0f3a; } .tabs .vh { justify-content: space-between; } .nt1 { width: 58px; height: 44px; margin-left: 8px; border: 0; border-radius: 14px; background: #fb542b; color: #fff !important; display: grid; place-items: center; font-size: 22px !important; } .seg { display: flex; padding: 4px; border-radius: 16px; background: var(--a-surf2); } .seg button { width: 66px; height: 40px; border: 0; border-radius: 12px; background: transparent; display: grid; place-items: center; font-size: 22px; } .seg .on { background: var(--a-pop); }
  .shd { display: grid; justify-items: center; text-align: center; padding: 4px 8px 10px; } .lb { width: 132px; height: 132px; border: 0; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(closest-side, rgba(251, 84, 43, .26), transparent); color: #fb542b !important; transition: filter .3s, transform .2s; } .down .lb { filter: grayscale(1); opacity: .7; } .lb:active { transform: scale(.93); } .shd h3 { margin: 0; font: 600 20px/1.3 var(--a-font); } .shd p { margin: 4px 0 8px; color: var(--a-mut); } .num { display: flex; align-items: center; gap: 12px; text-align: left; max-width: 270px; } .num b { font-size: 42px; font-weight: 700; } .wn { color: #d9480f !important; } .w { padding: 4px 6px 8px; } .chip:disabled, .row:disabled { opacity: .45; } .sp { margin: 2px 10px 16px; color: var(--a-mut); line-height: 1.5; } .act { display: flex; gap: 10px; } .act .btn { flex: 1; min-height: 48px; } .rep { display: grid; gap: 10px; padding: 4px 8px 14px; } .rep div { display: grid; } .rep b { font-size: 34px; letter-spacing: -.03em; } .rw { padding: 6px 12px; } .rw b { font-size: 34px; } .rw p { margin: 4px 0 8px; color: var(--a-mut); line-height: 1.45; } .full { width: 100%; min-height: 48px; margin-top: 8px; }
  .burn { position: absolute; inset: 0; z-index: 90; overflow: hidden; background: linear-gradient(0deg, rgba(251, 84, 43, .9), rgba(255, 170, 60, .35) 60%, transparent); animation: bu .9s both; display: grid; place-items: center; } .burn b { font-size: 96px; color: #fff; animation: an-pop .3s; } .burn i { position: absolute; left: calc(var(--i) * 7.400%); top: 0; width: 4.500%; height: 100%; background: var(--a-page); opacity: .5; animation: st .9s both; animation-delay: calc(var(--i) * 18ms); } @keyframes bu { 0% { clip-path: inset(100% 0 0 0); } 45%, 80% { clip-path: inset(0); opacity: 1; } 100% { opacity: 0; } } @keyframes st { to { transform: translateY(110%); } }
</style>
