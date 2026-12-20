<!--
  Microsoft Edge for Android (2026): profile, address and reload on top, the bottom bar with Back,
  Forward, Copilot, tabs and the menu. The new tab page has one box for chat, search and addresses,
  Journeys made from your history, quick links and a feed. Drop keeps notes and pages for yourself,
  collections keep sets of pages, Send to PC leaves the page for the desktop Edge of this site.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { field, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, hostOf, fmtTime, PAGES, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Listen from "./parts/Listen.svelte";
  import Grid from "./parts/Grid.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Feed from "./parts/Feed.svelte";
  import Ask from "./parts/Ask.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Coll = { name: string; items: { url: string; title: string }[] };
  type Note = { text?: string; url?: string; title?: string; at: number };
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "edge", set: {
      theme: "system" as "system" | "light" | "dark", pos: "top" as "top" | "bottom", track: "balanced" as "basic" | "balanced" | "strict", adb: false, zoom: 1, js: true, feed: true, journeys: true, links: true, photo: 0,
      blocked: 0, colls: [] as Coll[], drop: [] as Note[], name: "", hue: "#0f6cbd",
    },
    closeFirst: () => { if (coll !== null) { coll = null; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let coll = $state<number | null>(null);
  let first = $state("");
  let box = $state("");
  let note = $state("");
  let sending = $state("");
  const inp = $derived(m.priv.on);
  const dark = $derived(inp || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  const perPage = $derived(m.web ? { basic: 1, balanced: 2, strict: 4 }[p.v.track] + (hash(m.url) % 4) + (p.v.adb ? 3 : 0) : 0);
  $effect(() => phone.bars(dark || (m.ntp && !inp), dark));
  $effect(() => { m.setCap("js", p.v.js); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (perPage) p.patch({ blocked: p.v.blocked + perPage }); });

  function ask(q = "") { first = q; m.show("ask"); }
  function submit(e: Event) {
    e.preventDefault();
    const q = box.trim();
    if (!q) return;
    box = "";
    if (/\?$|^(кто|что|как|когда|зачем|почему|сколько|who|what|when|why|how|which)\s/i.test(q)) ask(q); else sim.go(q);
  }
  function toColl(i: number) {
    const it = { url: m.url, title: m.title() };
    p.patch({ colls: p.v.colls.map((c, j) => (j === i ? { ...c, items: [...c.items.filter((x) => x.url !== it.url), it] } : c)) });
    m.sheet = null;
    m.say(t(`Сохранено в «${p.v.colls[i].name}»`, `Saved to ${p.v.colls[i].name}`), t("Открыть", "Open"), () => { coll = i; m.open("collections"); });
  }
  function newColl(then?: (i: number) => void) { sim.prompt(t("Название", "Name"), t("Новая коллекция", "New collection"), (v) => { if (!v.trim()) return; p.patch({ colls: [...p.v.colls, { name: v.trim(), items: [] }] }); then?.(p.v.colls.length - 1); }, { title: t("Новая коллекция", "New collection") }); }
  function send(dev: string) {
    sending = dev;
    sim.later(() => { try { localStorage.setItem("sim.edge.inbox", JSON.stringify({ url: m.url, title: m.title(), at: Date.now() })); } catch { /* private mode */ } sending = ""; m.sheet = null; m.say(t(`Страница отправлена: ${dev}`, `Sent to ${dev}`)); }, 900);
  }
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const menu = $derived<AItem[]>([
    { icon: "star", label: t("Избранное", "Favourites"), act: () => m.open("bookmarks") },
    { icon: "clock-counter-clockwise", label: t("Журнал", "History"), act: () => m.open("history") },
    { icon: "cards", label: t("Коллекции", "Collections"), act: () => m.open("collections") },
    { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => m.open("downloads") },
    { icon: "detective", label: inp ? t("Закрыть InPrivate", "Close InPrivate") : t("Вкладка InPrivate", "New InPrivate tab"), on: inp, act: () => (inp ? m.normal(true) : m.private()) },
    { icon: "upload-simple", label: "Drop", badge: p.v.drop.length || undefined, act: () => m.open("drop") },
    { icon: "shield-check", label: t("Защита", "Tracking prevention"), badge: perPage || undefined, act: () => m.show("site") },
    { icon: "gear-six", label: t("Параметры", "Settings"), act: () => m.open("settings") },
    { icon: "star-four", label: sim.isBookmarked() ? t("Убрать из избранного", "Remove favourite") : t("В избранное", "Add to favourites"), on: sim.isBookmarked(), disabled: !m.page, act: () => m.bookmark() },
    { icon: "plus-circle", label: t("В коллекцию", "Add to collection"), disabled: !m.web, act: () => m.show("addcoll") },
    { icon: "share-network", label: t("Поделиться", "Share"), disabled: !m.page, act: () => m.show("share") },
    { icon: "laptop", label: t("Отправить на ПК", "Send to PC"), disabled: !m.web, act: () => m.show("send") },
    { icon: "headphones", label: t("Прочесть вслух", "Read aloud"), on: m.listen, disabled: !m.web, act: () => (m.listen = !m.listen) },
    { icon: "book-open-text", label: t("Режим чтения", "Immersive reader"), on: m.readerOn, disabled: !m.web, act: () => m.toggleReader() },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести", "Translate"), on: !!sim.pageLang, disabled: !m.web, act: () => sim.translate(sim.pageLang ? null : other) },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find on page"), disabled: !m.page, act: () => m.find() },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { icon: "magnifying-glass-plus", label: t("Масштаб", "Zoom"), disabled: !m.page, act: () => m.show("zoom") },
    { icon: "moon", label: t("Тёмная тема", "Dark mode"), on: dark && !inp, disabled: inp, act: () => p.patch({ theme: dark ? "light" : "dark" }) },
    { icon: "device-mobile", label: t("На экран телефона", "Add to phone"), disabled: !m.web, act: () => m.pin() },
  ]);
  const PHOTOS = [
    ["linear-gradient(180deg,#7fc4ea 0 38%,transparent 38%),linear-gradient(162deg,transparent 0 44%,#fff 44.300% 54%,transparent 54.300%),linear-gradient(200deg,transparent 0 48%,#cfe8f6 48.300% 60%,transparent 60.300%),linear-gradient(#1c6a9c,#0c3454)", "Айсберг у берегов Гренландии", "An iceberg off Greenland"],
    ["radial-gradient(60% 30% at 70% 22%,#ffd9a0,transparent 70%),linear-gradient(168deg,transparent 0 52%,#6d4a86 52.300% 64%,transparent 64.300%),linear-gradient(194deg,transparent 0 56%,#47306a 56.300%),linear-gradient(#f3a07a,#c8658a 48%,#3a2455)", "Закат над ледником", "Sunset over a glacier"],
    ["radial-gradient(70% 26% at 30% 24%,rgba(90,255,190,.75),transparent 70%),radial-gradient(60% 20% at 78% 34%,rgba(120,130,255,.7),transparent 70%),linear-gradient(174deg,transparent 0 62%,#0c1c2c 62.300%),linear-gradient(#071226,#0f2c46)", "Северное сияние", "Northern lights"],
  ] as const;
  const photo = $derived(PHOTOS[p.v.photo % PHOTOS.length]);
  // Journeys: visited pages grouped by site, with a suggested next page.
  const journeys = $derived.by(() => {
    const g = new Map<string, { url: string; title: string }[]>();
    for (const v of [...sim.visits].reverse()) { const h = hostOf(v.url); if (h) g.set(h, [...(g.get(h) ?? []), v]); }
    const NEXT: Record<string, string> = { "wiki.ice": "wiki.ice/tree", "news.ice": "wiki.ice/", "home.ice": "news.ice/", "test.ice": "wiki.ice/" + b.id, "penguin.ice": "w3.ice/", "search.ice": "wiki.ice/tree", "w3.ice": "wiki.ice/www" };
    return [...g.entries()].slice(0, 3).map(([h, list]) => ({ h, list, next: NEXT[h] ?? "home.ice/" }));
  });
  const sections = $derived<SSection[]>([
    { id: "look", label: t("Внешний вид", "Appearance"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "system", label: t("Как на устройстве", "Device default") }, { v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }] },
      { kind: "choice", style: "cards", label: t("Адресная строка", "Address bar"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf2) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf2) 0 66%, var(--a-acc) 66% 82%, var(--a-surf2) 82%)" }] },
      { kind: "range", label: t("Масштаб страниц", "Page zoom"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" },
    ] },
    { id: "privacy", label: t("Конфиденциальность и безопасность", "Privacy and security"), icon: "shield-check", rows: [
      { kind: "choice", style: "radio", label: t("Предотвращение отслеживания", "Tracking prevention"), get: () => p.v.track, set: (v) => p.patch({ track: v as "strict" }), options: [{ v: "basic", label: t("Базовый", "Basic") }, { v: "balanced", label: t("Сбалансированный", "Balanced") }, { v: "strict", label: t("Строгий", "Strict") }] },
      { kind: "toggle", label: t("Блокировать рекламу", "Block ads"), desc: "Adblock Plus", get: () => p.v.adb, set: (v) => p.patch({ adb: v }) },
      { kind: "toggle", label: "JavaScript", get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Очистить данные браузера", "Clear browsing data"), desc: t(`Страниц: ${sim.visits.length}`, `${sim.visits.length} pages`), button: t("Очистить", "Clear"), act: () => { sim.visits = []; m.say(t("Журнал очищен", "History cleared")); } },
    ] },
    { id: "ntp", label: t("Новая вкладка", "New tab page"), icon: "browser", rows: [
      { kind: "toggle", label: t("Быстрые ссылки", "Quick links"), get: () => p.v.links, set: (v) => p.patch({ links: v }) },
      { kind: "toggle", label: "Journeys", desc: t("Темы из вашего журнала", "Topics from your history"), get: () => p.v.journeys, set: (v) => p.patch({ journeys: v }) },
      { kind: "toggle", label: t("Лента новостей", "News feed"), get: () => p.v.feed, set: (v) => p.patch({ feed: v }) },
      { kind: "choice", style: "cards", label: t("Обои", "Wallpaper"), get: () => String(p.v.photo), set: (v) => p.patch({ photo: +v }), options: PHOTOS.map((x, i) => ({ v: String(i), label: t(x[1], x[2]).split(" ")[0], preview: x[0] })) },
    ] },
    { id: "profile", label: t("Профиль", "Profile"), icon: "user-circle", rows: [
      { kind: "button", label: t("Имя", "Name"), desc: p.v.name || t("Личный", "Personal"), button: t("Изменить", "Edit"), act: () => sim.prompt(t("Имя", "Name"), p.v.name, (v) => p.patch({ name: v.trim() }), { title: t("Имя профиля", "Profile name") }) },
      { kind: "choice", style: "swatch", label: t("Цвет", "Colour"), get: () => p.v.hue, set: (v) => p.patch({ hue: v }), options: ["#0f6cbd", "#107c41", "#c239b3", "#ca5010", "#5c2e91"].map((c) => ({ v: c, label: c, color: c })) },
      { kind: "info", label: t("На этом устройстве", "On this device"), desc: t(`Избранное: ${sim.bookmarks.length}, коллекции: ${p.v.colls.length}, Drop: ${p.v.drop.length}`, `Favourites: ${sim.bookmarks.length}, collections: ${p.v.colls.length}, Drop: ${p.v.drop.length}`) },
    ] },
    { id: "about", label: t("О Microsoft Edge", "About Microsoft Edge"), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Blink"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
</script>

{#snippet cop(s: number)}<svg viewBox="0 0 48 48" width={s} height={s} aria-hidden="true"><defs><linearGradient id="cp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d9bf0" /><stop offset=".5" stop-color="#14c3a2" /><stop offset="1" stop-color="#f7c948" /></linearGradient><linearGradient id="cp2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a64dff" /><stop offset=".6" stop-color="#f0569a" /><stop offset="1" stop-color="#ff9d4d" /></linearGradient></defs><path fill="url(#cp1)" d="M16 6h13c4 0 5 2 4 5l-6 20c-1 4-4 6-8 6H9c-5 0-7-4-5-9L9 12c1-4 3-6 7-6z" /><path fill="url(#cp2)" d="M32 42H19c-4 0-5-2-4-5l6-20c1-4 4-6 8-6h10c5 0 7 4 5 9l-5 16c-1 4-3 6-7 6z" opacity=".9" /></svg>{/snippet}
{#snippet addr()}
  {#if m.findOpen}<Find {m} />{:else}
    <div class="ab"><button class="pf" style:background={inp ? "#3b3a39" : p.v.hue} onclick={() => m.open("settings/profile")} aria-label={t("Профиль", "Profile")}>{#if inp}<Icon name="detective" />{:else}{(p.v.name || t("Л", "P"))[0].toUpperCase()}{/if}</button>
      <div class="om"><button class="oi" onclick={() => m.show("site")} aria-label={t("Сведения о сайте", "Site information")}><Icon name="lock-simple" /></button><button class="ou" onclick={() => m.focus()} use:hold={() => m.show("move")}><span>{m.addr()}</span></button><button class="oi" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button></div></div>{/if}
  {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}
{/snippet}

<div class="an ed" class:dark class:inp class:bottom style:--hue={p.v.hue}>
  {#if !m.ntp}<div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if !bottom}{@render addr()}{/if}</div>{/if}
  {#if m.ntp}
    <div class="nt">{#if !inp}<i class="phb" style:background={photo[0]}></i>{/if}
      {#if inp}<div class="ih"><span><Icon name="detective" /></span><h2>{t("Вы в режиме InPrivate", "You're browsing InPrivate")}</h2><p>{t("Когда вы закроете вкладки InPrivate, Edge забудет журнал и данные сайтов. Избранное и загрузки останутся.", "When you close your InPrivate tabs, Edge forgets history and site data. Favourites and downloads stay.")}</p><button class="sbx" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Поиск InPrivate", "Search InPrivate")}</button><button class="btn" onclick={() => m.normal(true)}>{t("Закрыть все вкладки InPrivate", "Close all InPrivate tabs")}</button></div>
      {:else}
        <div class="nh"><button class="pf" onclick={() => m.open("settings/profile")} style:background={p.v.hue} aria-label={t("Профиль", "Profile")}>{(p.v.name || t("Л", "P"))[0].toUpperCase()}</button><span></span><button class="gl" onclick={() => { p.patch({ photo: (p.v.photo + 1) % 3 }); m.say(t(PHOTOS[(p.v.photo) % 3][1], PHOTOS[(p.v.photo) % 3][2])); }} aria-label={t("Сменить фото", "Change the photo")}><Icon name="images" /></button><button class="gl" onclick={() => m.open("settings/ntp")} aria-label={t("Настроить страницу", "Page settings")}><Icon name="gear-six" /></button></div>
        <form class="bx" onsubmit={submit}><textarea rows="2" bind:value={box} onkeydown={(e) => { if (e.key === "Enter" && !e.shiftKey) submit(e); }} placeholder={t("Спросите, найдите или введите адрес", "Ask, search or enter an address")} aria-label={t("Спросите, найдите или введите адрес", "Ask, search or enter an address")}></textarea>
          <div><button type="button" class="cb" onclick={() => ask(box.trim())}>{@render cop(20)}{t("Чат", "Chat")}</button><button type="button" class="cb" onclick={() => m.focus(box)}><Icon name="magnifying-glass" />{t("Поиск", "Search")}</button><span></span><button class="sd" disabled={!box.trim()} aria-label={t("Отправить", "Send")}><Icon name="arrow-up" /></button></div></form>
        {#if p.v.links}<div class="ql">{#each m.top(8) as s (s.url)}<button onclick={() => sim.go(s.url)}><span><Fav {m} url={s.url} size={26} /></span><small>{s.title}</small></button>{/each}</div>{/if}
        {#if p.v.journeys && journeys.length}<p class="hd">Journeys</p><div class="jr">{#each journeys as j (j.h)}<div><Fav {m} url={j.h + "/"} size={24} /><b>{m.pageName(j.h + "/")}</b><small>{t(`Открыто страниц: ${j.list.length}`, `${j.list.length} pages visited`)}</small><button class="btn" onclick={() => sim.go(j.next)}>{t("Дальше: ", "Next: ")}{m.pageName(j.next)}</button></div>{/each}</div>{/if}
        {#if p.v.feed}<p class="hd">{t("Моя лента", "My feed")}</p><Feed {m} look="mag" max={16} />{/if}
      {/if}
    </div>
  {:else if m.readerOn}<Reader {m} name={t("Иммерсивное средство чтения", "Immersive reader")} {dark} />
  {:else}<Page {m} {dark} ads={!p.v.adb} cookies={p.v.track !== "strict" && !p.v.adb} />{/if}
  {#if m.listen}<Listen {m} />{/if}
  <div class="bot" class:off={!m.bar && !m.readerOn && !m.ntp}>{#if bottom && !m.ntp}{@render addr()}{/if}
    <nav><button class="ib" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button><button class="cp" onclick={() => ask()} aria-label="Copilot">{@render cop(30)}</button><button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button><button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="list" />{#if p.v.drop.length}<i class="dt"></i>{/if}</button></nav></div>

  {#if m.tabs}<div class="view tabs"><header class="vh"><div class="seg" role="tablist"><button role="tab" aria-selected={!inp} class:on={!inp} onclick={() => { if (inp) m.normal(); m.tabs = true; }}>{t("Вкладки", "Tabs")} <b>{m.priv.normals}</b></button><button role="tab" aria-selected={inp} class:on={inp} onclick={() => { if (!inp) m.private(false); m.tabs = true; }}>InPrivate{#if inp}&nbsp;<b>{sim.tabs.length}</b>{/if}</button><button role="tab" aria-selected={false} onclick={() => m.open("recent")}>{t("Закрытые", "Recent")}</button></div></header><div class="vb"><TabGrid {m} {dark} /></div>
    <footer><button class="btn txt" onclick={() => { m.closeAll(); m.tabs = true; }}>{t("Закрыть все", "Close all")}</button><button class="fab" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><button class="btn txt" onclick={() => (m.tabs = false)}>{t("Готово", "Done")}</button></footer></div>{/if}
  {#if m.menu}<Grid {m} items={menu} per={8} />{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={t("Поиск или адрес", "Search or enter web address")} command={(q) => { if (!/\?$/.test(q)) return false; m.edit = null; ask(q); return true; }}>{#snippet trail()}<button type="button" class="ib" onclick={() => ask()} aria-label="Copilot">{@render cop(22)}</button>{/snippet}</Omni>{/if}

  {#if m.view?.startsWith("settings")}<Settings {m} {sections} title={t("Параметры", "Settings")} />
  {:else if m.view === "collections"}
    <div class="view"><header class="vh"><button class="ib" onclick={() => (coll !== null ? (coll = null) : m.pop())} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{coll !== null ? p.v.colls[coll]?.name : t("Коллекции", "Collections")}</h1>{#if coll === null}<button class="ib" onclick={() => newColl()} aria-label={t("Новая коллекция", "New collection")}><Icon name="plus" /></button>{:else}<button class="ib" onclick={() => { const i = coll!; coll = null; p.patch({ colls: p.v.colls.filter((_, j) => j !== i) }); }} aria-label={t("Удалить коллекцию", "Delete collection")}><Icon name="trash" /></button>{/if}</header>
      <div class="vb">{#if coll === null}
          {#each p.v.colls as c, i (c.name + i)}<button class="row" onclick={() => (coll = i)}><span class="cv">{#each c.items.slice(0, 4) as it (it.url)}<Fav {m} url={it.url} size={18} />{/each}{#if !c.items.length}<Icon name="cards" />{/if}</span><span class="rt"><span>{c.name}</span><small>{t(`Страниц: ${c.items.length}`, `${c.items.length} items`)}</small></span><Icon name="caret-right" /></button>
          {:else}<div class="empty"><span class="eic"><Icon name="cards" /></span><b>{t("Соберите страницы по темам", "Gather pages by topic")}</b><span>{t("Создайте коллекцию и добавляйте в неё страницы из меню.", "Create a collection and add pages to it from the menu.")}</span><button class="btn pri" onclick={() => newColl()}>{t("Новая коллекция", "New collection")}</button></div>{/each}
        {:else}{#each p.v.colls[coll]?.items ?? [] as it (it.url)}<div class="row press"><button class="bare" onclick={() => m.go(it.url)}><Fav {m} url={it.url} size={28} /><span class="rt"><span class="one">{it.title}</span><small class="one">{m.addr(it.url)}</small></span></button><button class="ib" onclick={() => p.patch({ colls: p.v.colls.map((c, j) => (j === coll ? { ...c, items: c.items.filter((x) => x.url !== it.url) } : c)) })} aria-label={t("Убрать", "Remove")}><Icon name="x" /></button></div>{/each}
          {#if m.web}<button class="btn pri ce" onclick={() => { const i = coll!; toColl(i); }}>{t("Добавить открытую страницу", "Add the current page")}</button>{:else if !p.v.colls[coll]?.items.length}<button class="btn pri ce" onclick={() => p.patch({ colls: p.v.colls.map((c, j) => (j === coll ? { ...c, items: PAGES.slice(1, 4).map((x) => ({ url: x[0], title: t(x[1], x[2]) })) } : c)) })}>{t("Добавить популярные сайты", "Add popular sites")}</button>{/if}{/if}</div></div>
  {:else if m.view === "drop"}
    <div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>Drop</h1>{#if p.v.drop.length}<button class="ib" onclick={() => p.patch({ drop: [] })} aria-label={t("Очистить", "Clear all")}><Icon name="trash" /></button>{/if}</header>
      <div class="vb dr">{#each p.v.drop as n, i (n.at)}<div class="nb"><button class="nx" onclick={() => p.patch({ drop: p.v.drop.filter((_, j) => j !== i) })} aria-label={t("Удалить заметку", "Delete note")}><Icon name="x" /></button>{#if n.url}<button class="nu" onclick={() => m.go(n.url!)}><Fav {m} url={n.url} size={26} /><span>{n.title}</span></button>{:else}<p class="an-text">{n.text}</p>{/if}<small>{fmtTime(n.at, m.ru ? "ru" : "en")}</small></div>{:else}<div class="empty"><span class="eic"><Icon name="upload-simple" /></span><b>{t("Заметки и страницы самому себе", "Notes and pages to yourself")}</b><span>{t("Напишите что-нибудь или отправьте сюда открытую страницу.", "Write something or drop the open page here.")}</span></div>{/each}</div>
      <form class="df" onsubmit={(e) => { e.preventDefault(); if (!note.trim()) return; p.patch({ drop: [...p.v.drop, { text: note.trim(), at: Date.now() }] }); note = ""; }}>{#if m.web}<button type="button" class="ib" onclick={() => p.patch({ drop: [...p.v.drop, { url: m.url, title: m.title(), at: Date.now() }] })} aria-label={t("Отправить открытую страницу", "Drop the open page")}><Icon name="link" /></button>{/if}<input bind:value={note} placeholder={t("Заметка для себя", "Note to self")} aria-label={t("Заметка для себя", "Note to self")} /><button class="sd" disabled={!note.trim()} aria-label={t("Отправить", "Send")}><Icon name="arrow-up" /></button></form></div>
  {/if}

  {#if m.sheet === "ask"}<Sheet {m} tall pad={false}><Ask {m} name="Copilot" {first} class="copi" hello={m.page ? t("Я вижу открытую страницу. Пересказать её или найти в ней ответ?", "I can see the open page. Shall I summarise it or find an answer in it?") : t("Привет! Спросите про любой браузер, отвечу по энциклопедии с источниками.", "Hi! Ask about any browser and I will answer from the encyclopedia, with sources.")} ideas={[["Когда вышел Internet Explorer?", "When did Internet Explorer come out?"], ["Кто сделал Kiwi?", "Who made Kiwi?"], ["На каком движке работает Edge?", "Which engine does Edge use?"]]} command={(q) => {
        if (!/(вкладк|tabs)/i.test(q)) return null;
        return { text: t(`Открытых вкладок: ${sim.tabs.length}.`, `You have ${sim.tabs.length} open tabs.`), bullets: sim.tabs.map((x) => m.title(x)) };
      }}>{#snippet glyph()}{@render cop(34)}{/snippet}</Ask></Sheet>
  {:else if m.sheet === "site"}<Sheet {m} title={m.host || t("Защита от отслеживания", "Tracking prevention")}>
      {#if m.page}<div class="row"><span class="ri"><Icon name="lock-simple" /></span><span class="rt"><span>{t("Подключение защищено", "Connection is secure")}</span></span></div>{/if}
      <div class="cnts"><b>{perPage}</b><span>{t("трекеров заблокировано на этой странице", "trackers blocked on this page")}</span><b>{p.v.blocked}</b><span>{t("всего", "in total")}</span></div>
      {#each [["basic", t("Базовый", "Basic")], ["balanced", t("Сбалансированный", "Balanced")], ["strict", t("Строгий", "Strict")]] as [k, l] (k)}<button class="row" class:on={p.v.track === k} role="radio" aria-checked={p.v.track === k} onclick={() => p.patch({ track: k as "strict" })}><i class="radio"></i><span class="rt"><span>{l}</span></span></button>{/each}
      <button class="row" class:on={p.v.adb} role="switch" aria-checked={p.v.adb} onclick={() => p.patch({ adb: !p.v.adb })}><span class="rt"><span>{t("Блокировать рекламу", "Block ads")}</span></span><i class="sw"></i></button></Sheet>
  {:else if m.sheet === "send"}<Sheet {m} title={t("Отправить на другое устройство", "Send to your devices")}><p class="nt0">{m.title()}</p>{#each [[t("Компьютер с Windows 11", "Windows 11 PC"), "desktop"], [t("Ноутбук на льдине", "Floe laptop"), "laptop"]] as [d, ic] (d)}<button class="row" disabled={!!sending} onclick={() => send(d)}><span class="ri"><Icon name={ic} /></span><span class="rt"><span>{d}</span><small>{sending === d ? t("Отправляю...", "Sending...") : t("В сети", "Active now")}</small></span>{#if sending === d}<Icon name="circle-notch" class="spin" />{/if}</button>{/each}</Sheet>
  {:else if m.sheet === "addcoll"}<Sheet {m} title={t("Добавить в коллекцию", "Add to collection")}>{#each p.v.colls as c, i (i)}<button class="row" onclick={() => toColl(i)}><span class="ri"><Icon name="cards" /></span><span class="rt"><span>{c.name}</span><small>{t(`Страниц: ${c.items.length}`, `${c.items.length} items`)}</small></span></button>{/each}<button class="row" onclick={() => newColl((i) => toColl(i))}><span class="ri"><Icon name="plus" /></span><span class="rt"><span>{t("Новая коллекция", "New collection")}</span></span></button></Sheet>
  {:else if m.sheet === "zoom"}<Sheet {m} title={t("Масштаб", "Zoom")}><div class="zm"><input type="range" min="0.5" max="2" step="0.05" value={p.v.zoom} style:--p="{((p.v.zoom - 0.5) / 1.5) * 100}%" oninput={(e) => p.patch({ zoom: +e.currentTarget.value })} aria-label={t("Масштаб", "Zoom")} /><b>{Math.round(p.v.zoom * 100)}%</b></div></Sheet>
  {:else if m.sheet === "move"}<Sheet {m}><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Адресную строку наверх", "Move address bar to top") : t("Адресную строку вниз", "Move address bar to bottom")}</span></span></button></Sheet>{/if}
  <Common {m} lift={bottom && !m.ntp ? 120 : 66} priv={t("Открыть в InPrivate", "Open in InPrivate tab")} titles={{ bookmarks: t("Избранное", "Favourites"), history: t("Журнал", "History"), downloads: t("Загрузки", "Downloads") }} />
</div>

<style>
  .ed { --a-font: "Segoe UI Variable Text", "Segoe UI", "AN Roboto", system-ui, sans-serif; --a-bg: #f3f3f3; --a-surf: #f3f3f3; --a-surf2: #e5e5e5; --a-pop: #fff; --a-ink: #1b1a19; --a-mut: #616161; --a-line: #e0e0e0; --a-acc: #0f6cbd; --a-field: #f0f0f0; --a-view: #fff; --a-page: #fff; --bar: #fff; --gm-r: 16px; --gm-bg: #f3f3f3; --a-sheet-r: 20px; --a-dlg-r: 16px; --tc-r: 14px; --fd-bg: #fff; --ask-grad: linear-gradient(135deg, #e6f4ff, #f6e8ff); --st-line: 1px solid var(--a-line); }
  .ed.dark { --a-bg: #1b1b1b; --a-surf: #2b2b2b; --a-surf2: #3d3d3d; --a-pop: #292929; --a-ink: #f2f2f2; --a-mut: #b0b0b0; --a-line: #3d3d3d; --a-acc: #62abf5; --a-onacc: #06233c; --a-field: #333; --a-view: #1f1f1f; --a-page: #1b1b1b; --bar: #242424; --gm-bg: #383838; --fd-bg: #2b2b2b; --a-hi: rgba(255, 255, 255, .1); --ask-grad: linear-gradient(135deg, #24384a, #3a2a4a); } .ed.inp { --a-bg: #10131b; --bar: #171b26; --a-page: #10131b; --a-view: #10131b; --a-acc: #6cb8f6; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--bar); transition: margin-top .2s; } .top.off { margin-top: -56px; z-index: 3; } .top.off .ab { visibility: hidden; } .bottom .top { height: var(--sb); }
  .ab { display: flex; align-items: center; gap: 8px; height: 56px; padding: 0 10px; } .pf { flex: none; width: 34px; height: 34px; border: 0; border-radius: 50%; display: grid; place-items: center; color: #fff !important; font-weight: 600 !important; position: relative; } .pf::after { content: ""; position: absolute; inset: -5px; } .om { flex: 1; min-width: 0; display: flex; height: 42px; border-radius: 21px; background: var(--a-field); } .oi { flex: none; width: 42px; border: 0; background: transparent; display: grid; place-items: center; font-size: 18px; } .ou { flex: 1; min-width: 0; border: 0; padding: 0; background: transparent; text-align: left; font-size: 15.5px !important; } .ou span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, #0f6cbd, #14c3a2); transition: width .12s; }
  .bot { flex: none; position: relative; z-index: 4; background: var(--bar); border-top: 1px solid var(--a-line); padding-bottom: var(--nb); transition: margin-bottom .2s; } .bot.off { margin-bottom: calc(-57px - var(--nb)); } .bottom .bot.off { margin-bottom: calc(-113px - var(--nb)); } nav { display: flex; justify-content: space-around; align-items: center; height: 56px; } nav .ib { width: 54px; font-size: 24px; border-radius: 16px; } .cp { width: 56px; height: 48px; border: 0; background: transparent; display: grid; place-items: center; border-radius: 16px; } .cp:active { transform: scale(.92); } .dt { position: absolute; right: 12px; top: 8px; width: 8px; height: 8px; border-radius: 50%; background: #d13438; }
  .phb { position: absolute; left: 0; right: 0; top: 0; height: 430px; -webkit-mask: linear-gradient(#000 72%, transparent); mask: linear-gradient(#000 72%, transparent); } .nt > :global(:not(.phb)) { position: relative; }
  .nt { position: relative; flex: 1; min-height: 0; overflow: auto; padding: calc(var(--sb) + 8px) 14px 24px; } .nh { display: flex; align-items: center; gap: 8px; } .nh span { flex: 1; } .gl { width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .28); color: #fff !important; display: grid; place-items: center; font-size: 20px !important; backdrop-filter: blur(8px); } .nh .pf { width: 40px; height: 40px; box-shadow: 0 0 0 2px #fff; }
  .bx { margin: 78px 0 16px; padding: 14px 10px 10px 16px; border-radius: 26px; background: var(--a-pop); box-shadow: 0 14px 40px -14px rgba(0, 0, 0, .45); } .bx textarea { width: 100%; border: 0; outline: 0; resize: none; background: transparent; color: inherit; font: 17px/1.4 var(--a-font); } .bx textarea::placeholder { color: var(--a-mut); } .bx div { display: flex; align-items: center; gap: 6px; } .bx span { flex: 1; } .cb { min-height: 40px; padding: 0 14px 0 10px; border: 1px solid var(--a-line); border-radius: 20px; background: transparent; display: flex; align-items: center; gap: 7px; font-size: 14px !important; } .sd { flex: none; width: 42px; height: 42px; border: 0; border-radius: 50%; background: var(--a-acc); color: var(--a-onacc) !important; display: grid; place-items: center; font-size: 19px !important; } .sd:disabled { opacity: .35; }
  .ql { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px 0; padding: 14px 4px; border-radius: 20px; background: var(--a-pop); } .ql button { border: 0; background: transparent; padding: 4px 2px; display: grid; justify-items: center; gap: 6px; min-width: 0; } .ql span { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 14px; background: var(--a-surf); } .ql small { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
  .hd { margin: 20px 6px 10px; font-size: 17px; font-weight: 600; } .jr { display: flex; gap: 10px; overflow-x: auto; margin: 0 -14px; padding: 0 14px; } .jr div { flex: none; width: 238px; padding: 16px; border-radius: 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--a-acc) 18%, var(--a-pop)), var(--a-pop)); display: grid; gap: 5px; justify-items: start; } .jr b { font-weight: 600; } .jr small { color: var(--a-mut); } .jr .btn { margin-top: 8px; max-width: 100%; justify-content: flex-start; font-size: 14px; background: var(--a-pop); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; display: block; text-align: left; border: 1px solid var(--a-line); }
  .ih { display: grid; justify-items: center; gap: 14px; padding: 60px 14px; text-align: center; } .ih span { width: 84px; height: 84px; border-radius: 50%; background: #1f2b40; display: grid; place-items: center; font-size: 42px; color: #6cb8f6; } .ih h2 { margin: 0; font: 600 22px/1.2 var(--a-font); } .ih p { margin: 0 0 8px; color: var(--a-mut); line-height: 1.5; } .sbx { width: 100%; height: 54px; border: 1px solid #33405c; border-radius: 27px; background: #1a2130; display: flex; align-items: center; gap: 12px; padding: 0 20px; color: var(--a-mut) !important; font-size: 16px !important; }
  .tabs { --a-view: #f3f3f3; z-index: 45; } .dark .tabs { --a-view: #1b1b1b; } .seg { flex: 1; display: flex; justify-content: center; gap: 4px; } .seg button { min-height: 42px; padding: 0 14px; border: 0; background: transparent; border-bottom: 3px solid transparent; color: var(--a-mut); } .seg .on { border-color: var(--a-acc); color: var(--a-ink); font-weight: 600; } footer { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 8px 14px calc(var(--nb) + 8px); background: var(--bar); } .fab { width: 54px; height: 54px; border: 0; border-radius: 18px; background: var(--a-acc); color: var(--a-onacc) !important; display: grid; place-items: center; font-size: 24px !important; } .tabs .vb { padding-bottom: 4px; }
  .cv { flex: none; width: 48px; height: 48px; padding: 4px; border-radius: 12px; background: var(--a-surf); display: flex; flex-wrap: wrap; gap: 4px; align-content: center; justify-content: center; font-size: 22px; } .ce { display: flex; margin: 18px auto; } .dr { padding: 8px 14px; display: flex; flex-direction: column; gap: 10px; } .nb { position: relative; align-self: flex-end; max-width: 84%; padding: 10px 40px 8px 14px; border-radius: 18px 18px 4px 18px; background: color-mix(in srgb, var(--a-acc) 18%, var(--a-view)); animation: an-up .2s; } .nb p { margin: 0; overflow-wrap: anywhere; } .nb small { color: var(--a-mut); font-size: 12px; } .nx { position: absolute; right: 0; top: 0; width: 40px; height: 40px; border: 0; background: transparent; display: grid; place-items: center; font-size: 14px !important; } .nu { border: 0; padding: 4px 0; background: transparent; display: flex; align-items: center; gap: 10px; text-align: left; } .df { flex: none; display: flex; align-items: center; gap: 4px; margin: 4px 10px calc(var(--nb) + 8px); padding: 5px 6px; border-radius: 28px; background: var(--a-surf); } .df input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; background: transparent; padding: 0 12px; font-size: 16px; }
  .cnts { display: grid; grid-template-columns: auto 1fr; align-items: baseline; gap: 2px 12px; padding: 8px 12px 12px; } .cnts b { font-size: 28px; color: var(--a-acc); font-weight: 600; } .nt0 { margin: 0 12px 8px; color: var(--a-mut); } .row :global(.spin) { animation: an-spin .8s linear infinite; font-size: 20px; } .zm { display: flex; align-items: center; gap: 16px; padding: 0 10px; } .zm b { min-width: 54px; text-align: right; }
</style>
