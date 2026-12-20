<!--
  Opera for Android (2026): speed dial over a wallpaper with weather and a live score, the bottom bar
  with Ask AI in the middle, or the older fast action button (hold it for a radial menu). Free VPN with
  regions (a badge, longer routes make pages slower), data savings that re-encode images for real and
  count the saved bytes, tab islands made from links, ad blocker, night mode, the offline game Jump.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { field, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, setLatency, baseLatency, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page, { type Saved } from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Grid from "./parts/Grid.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Feed from "./parts/Feed.svelte";
  import Ask from "./parts/Ask.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";
  import Game from "./parts/Game.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "opera", set: {
      theme: "system" as "system" | "light" | "dark", pos: "top" as "top" | "bottom", nav: "bar" as "bar" | "fab", shape: "squircle" as "circle" | "square" | "squircle", wall: 0, news: true, score: true, weather: true,
      dial: ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "penguin.ice/", "wiki.ice/tree", "w3.ice/"] as string[],
      vpn: false, region: "auto", used: 0, save: "off" as "off" | "high" | "medium" | "low" | "none", before: 0, after: 0, ads: true, cookies: true, blocked: 0, night: false, dim: 30, zoom: 1, js: true, best: 0,
    },
    closeFirst: () => { if (radial) { radial = false; return true; } if (editing) { editing = false; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let radial = $state(false);
  let editing = $state(false);
  let linking = $state(false);
  let first = $state("");
  const priv = $derived(m.priv.on);
  const dark = $derived(priv || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  const fab = $derived(p.v.nav === "fab");
  const perPage = $derived(m.web && p.v.ads ? 2 + (hash(m.url) % 5) : 0);
  const WALLS = [
    ["radial-gradient(70% 40% at 85% 8%,#ff9ab0,transparent 70%),radial-gradient(90% 50% at 5% 30%,#8f5bff,transparent 72%),linear-gradient(170deg,transparent 0 58%,#2a1140 58.300%),linear-gradient(#ff4d6d,#5a1f7a)", "Красная заря", "Red dawn"],
    ["radial-gradient(60% 34% at 20% 10%,#bff0ff,transparent 70%),linear-gradient(163deg,transparent 0 48%,#f2fbff 48.300% 58%,transparent 58.300%),linear-gradient(200deg,transparent 0 54%,#63a7cf 54.300%),linear-gradient(#58b6e8,#1c5e92)", "Фьорд", "Fjord"],
    ["radial-gradient(50% 26% at 70% 16%,#f7d774,transparent 70%),linear-gradient(172deg,transparent 0 56%,#17301f 56.300%),linear-gradient(190deg,transparent 0 50%,#2d5b38 50.300%),linear-gradient(#26506b,#0f2233)", "Лес", "Forest"],
  ] as const;
  const wall = $derived(WALLS[p.v.wall] ?? WALLS[0]);
  const REG: Record<string, [string, string, number]> = { auto: ["Оптимальный", "Optimal location", 1.2], eu: ["Европа", "Europe", 1.6], am: ["Америка", "Americas", 2.6], as: ["Азия", "Asia", 3.4] };
  const QUAL = { off: 1, high: 0.6, medium: 0.3, low: 0.14, none: 1 };
  const SAVE = $derived<[typeof p.v.save, string, string][]>([["off", t("Выключена", "Off"), t("Картинки как есть", "Images as they are")], ["high", t("Высокое качество", "High quality"), t("Почти незаметно", "Hardly visible")], ["medium", t("Среднее качество", "Medium quality"), t("Заметно на крупных картинках", "Visible on large images")], ["low", t("Низкое качество", "Low quality"), t("Для очень медленной сети", "For very slow networks")], ["none", t("Без картинок", "No images"), t("Только текст", "Text only")]]);
  $effect(() => phone.bars(dark || (m.ntp && !priv), dark));
  $effect(() => { m.setCap("js", p.v.js); m.setCap("img", p.v.save !== "none"); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  // The VPN routes pages through a farther server: pages take longer, the badge shows it.
  $effect(() => { setLatency(sim, p.v.vpn ? baseLatency(sim) * REG[p.v.region][2] + 90 : null); });
  $effect(() => () => setLatency(sim, null));
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (m.web) p.patch({ blocked: p.v.blocked + perPage, used: p.v.used + (p.v.vpn ? Math.max(1, Math.round(pg.html.length / 1024)) : 0) }); });
  function saved(s: Saved) { p.patch({ before: p.v.before + s.before, after: p.v.after + s.after }); }
  const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
  function vpn(on: boolean) { p.patch({ vpn: on }); if (on) { linking = true; sim.later(() => { linking = false; if (m.page) sim.reload(); }, 900); } else if (m.page) sim.reload(); }
  function quality(v: typeof p.v.save) { const was = p.v.save; p.patch({ save: v }); if (m.page && was !== v && !(was === "none" || v === "none")) sim.reload(); }
  // A match that goes on while you watch.
  let minute = $state(57);
  const goals = $derived([1 + (minute > 63 ? 1 : 0) + (minute > 82 ? 1 : 0), 1 + (minute > 71 ? 1 : 0)]);
  $effect(() => { const id = setInterval(() => { minute = minute >= 90 ? 12 : minute + 1; }, 4000); return () => clearInterval(id); });
  const deg = -2 - (new Date().getHours() % 8);
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const menu = $derived<AItem[]>([
    { icon: "bookmark-simple", label: t("Закладки", "Bookmarks"), act: () => m.open("bookmarks") },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => m.open("history") },
    { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => m.open("downloads") },
    { icon: "cloud-arrow-down", label: t("Офлайн-страницы", "Offline pages"), act: () => m.open("reading") },
    { icon: "detective", label: priv ? t("Обычный режим", "Leave private") : t("Приватный режим", "Private mode"), on: priv, act: () => (priv ? m.normal(true) : m.private()) },
    { icon: "moon", label: t("Ночной режим", "Night mode"), on: p.v.night, act: () => m.show("night") },
    { icon: "share-network", label: t("Поделиться", "Share"), disabled: !m.page, act: () => m.show("share") },
    { icon: "bookmarks-simple", label: sim.isBookmarked() ? t("Убрать закладку", "Remove bookmark") : t("В закладки", "Add bookmark"), on: sim.isBookmarked(), disabled: !m.page, act: () => m.bookmark() },
    { icon: "squares-four", label: t("В Экспресс-панель", "Add to Speed Dial"), disabled: !m.web || p.v.dial.includes(m.url), act: () => { p.patch({ dial: [...p.v.dial, m.url] }); m.say(t("Сайт на Экспресс-панели", "Added to Speed Dial")); } },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), disabled: !m.page, act: () => m.find() },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести", "Translate"), on: !!sim.pageLang, disabled: !m.web, act: () => sim.translate(sim.pageLang ? null : other) },
    { icon: "book-open-text", label: t("Режим чтения", "Reader mode"), on: m.readerOn, disabled: !m.web, act: () => m.toggleReader() },
    { icon: "cloud", label: t("Сохранить офлайн", "Save for offline"), disabled: !m.web, act: () => m.later() },
    { icon: "floppy-disk", label: t("Сохранить файл", "Save as file"), disabled: !m.web, act: () => m.save() },
    { icon: "device-mobile", label: t("На главный экран", "Home screen"), disabled: !m.web, act: () => m.pin() },
  ]);
  const sections = $derived<SSection[]>([
    { id: "look", label: t("Внешний вид", "Appearance"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "system", label: t("Как в системе", "Follow system") }, { v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }] },
      { kind: "choice", style: "radio", label: t("Навигация", "Navigation"), get: () => p.v.nav, set: (v) => p.patch({ nav: v as "fab" }), options: [{ v: "bar", label: t("Нижняя панель", "Bottom navigation bar") }, { v: "fab", label: t("Кнопка быстрых действий", "Fast action button") }] },
      { kind: "choice", style: "cards", label: t("Адресная строка", "Address bar"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf2) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf2) 0 66%, var(--a-acc) 66% 82%, var(--a-surf2) 82%)" }] },
      { kind: "choice", style: "cards", label: t("Обои", "Wallpaper"), get: () => String(p.v.wall), set: (v) => p.patch({ wall: +v }), options: WALLS.map((w, i) => ({ v: String(i), label: t(w[1], w[2]), preview: w[0] })) },
      { kind: "choice", style: "radio", label: t("Форма значков", "Speed Dial icon shape"), get: () => p.v.shape, set: (v) => p.patch({ shape: v as "circle" }), options: [{ v: "circle", label: t("Круг", "Circle") }, { v: "square", label: t("Квадрат", "Square") }, { v: "squircle", label: t("Сквиркл", "Squircle") }] },
    ] },
    { id: "start", label: t("Стартовая страница", "Start page"), icon: "house", rows: [
      { kind: "toggle", label: t("Погода", "Weather"), get: () => p.v.weather, set: (v) => p.patch({ weather: v }) },
      { kind: "toggle", label: t("Счёт матчей", "Live scores"), get: () => p.v.score, set: (v) => p.patch({ score: v }) },
      { kind: "toggle", label: t("Новости", "News"), get: () => p.v.news, set: (v) => p.patch({ news: v }) },
    ] },
    { id: "data", label: t("Экономия данных", "Data savings"), icon: "cloud-arrow-down", intro: t("Картинки сжимаются прямо на этой странице, счётчик показывает настоящие байты.", "Images are re-encoded on this very page; the counter shows real bytes."), rows: [
      { kind: "choice", style: "radio", label: t("Качество картинок", "Image quality"), get: () => p.v.save, set: (v) => quality(v as "low"), options: SAVE.map((x) => ({ v: x[0], label: x[1] })) },
      { kind: "info", label: t("Сэкономлено", "Saved"), desc: p.v.before ? `${kb(p.v.before - p.v.after)} ${t("из", "of")} ${kb(p.v.before)}` : t("Пока ничего", "Nothing yet") },
      { kind: "button", label: t("Обнулить счётчик", "Reset the counter"), button: t("Обнулить", "Reset"), act: () => p.patch({ before: 0, after: 0 }) },
    ] },
    { id: "privacy", label: t("Конфиденциальность", "Privacy and security"), icon: "shield-check", rows: [
      { kind: "toggle", label: "VPN", desc: t("Бесплатный и без подписки", "Free, no subscription"), get: () => p.v.vpn, set: vpn },
      { kind: "choice", style: "radio", label: t("Регион VPN", "VPN location"), get: () => p.v.region, set: (v) => p.patch({ region: v }), options: Object.entries(REG).map(([v, r]) => ({ v, label: t(r[0], r[1]) })) },
      { kind: "toggle", label: t("Блокировать рекламу", "Block ads"), desc: t(`Заблокировано: ${p.v.blocked}`, `Blocked: ${p.v.blocked}`), get: () => p.v.ads, set: (v) => p.patch({ ads: v }) },
      { kind: "toggle", label: t("Скрывать окна cookie", "Block cookie dialogues"), get: () => p.v.cookies, set: (v) => p.patch({ cookies: v }) },
      { kind: "toggle", label: "JavaScript", get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Удалить данные", "Clear browser data"), desc: t(`Страниц: ${sim.visits.length}`, `${sim.visits.length} pages`), button: t("Удалить", "Clear"), act: () => { sim.visits = []; m.say(t("История удалена", "History cleared")); } },
    ] },
    { id: "text", label: t("Страницы", "Pages"), icon: "text-aa", rows: [{ kind: "range", label: t("Масштаб", "Zoom"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" }] },
    { id: "about", label: t("Об Opera", "About Opera"), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Blink"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const acts = $derived<[string, string, () => void, boolean][]>([
    ["arrow-left", t("Назад", "Back"), () => sim.back(), !sim.canBack], ["magnifying-glass", t("Поиск", "Search"), () => m.focus(), false], ["plus", t("Новая вкладка", "New tab"), () => m.newTab(), false], ["arrow-clockwise", t("Обновить", "Reload"), () => sim.reload(), m.ntp], ["x", t("Закрыть вкладку", "Close tab"), () => m.shut(sim.ti), false],
  ]);
</script>

{#snippet ai(s: number)}<i class="aig" style:width="{s}px" style:height="{s}px"><Icon name="star-four" /></i>{/snippet}
{#snippet addr()}
  {#if m.findOpen}<Find {m} />{:else}
    <div class="ab"><div class="om">
        <button class="bd" class:von={p.v.vpn} class:ln={linking} onclick={() => m.show("vpn")} aria-label={p.v.vpn ? t("VPN включён", "VPN is on") : t("VPN и защита", "VPN and protection")}>{#if p.v.vpn}{linking ? "..." : "VPN"}{:else}<Icon name={p.v.ads ? "shield-check" : "shield-slash"} />{/if}</button>
        <button class="ou" onclick={() => m.focus()} use:hold={() => m.show("move")}><span class:ph={m.ntp}>{m.ntp ? t("Поиск или адрес", "Search or enter address") : m.addr()}</span></button>
        {#if p.v.save !== "off" && m.web}<button class="oi sv" onclick={() => m.show("save")} aria-label={t("Экономия данных", "Data savings")}><Icon name="cloud-arrow-down" /></button>{/if}
        <button class="oi" disabled={m.ntp} onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button></div></div>{/if}
  {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}
{/snippet}

<div class="an op sh-{p.v.shape}" class:dark class:priv class:fab>
  {#if !m.ntp}<div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if !bottom}{@render addr()}{/if}</div>{/if}
  {#if m.ntp}
    <div class="nt">{#if !priv}<i class="phb" style:background={wall[0]}></i>{/if}
      {#if priv}<div class="ih"><span><Icon name="detective" /></span><h2>{t("Приватный режим", "Private mode")}</h2><p>{t("Opera забудет историю и вкладки, когда вы закроете приватный режим.", "Opera forgets the history and the tabs when you close private mode.")}</p><button class="sb" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Приватный поиск", "Search privately")}</button><button class="btn" onclick={() => m.normal(true)}>{t("Закрыть приватные вкладки", "Close private tabs")}</button></div>
      {:else}
        <div class="hd">{#if p.v.weather}<button onclick={() => { first = t("Какие браузеры сделали в Норвегии?", "Which browsers were made in Norway?"); p.patch({ wall: (p.v.wall + 1) % 3 }); }} aria-label={t("Погода: сменить обои", "Weather: change the wallpaper")}><Icon name="cloud" /><b>{deg}°</b><span>{t("Льдина, ветер северный", "The Floe, north wind")}</span></button>{/if}</div>
        <button class="sb" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Поиск или адрес", "Search or enter address")}</button>
        <div class="qk"><button onclick={() => { first = ""; m.show("ask"); }}>{@render ai(22)}{t("Режим ИИ", "AI Mode")}</button><button onclick={() => m.private()}><Icon name="detective" />{t("Приватно", "Private")}</button><button onclick={() => m.show("game")}><Icon name="game-controller" />Jump</button></div>
        <div class="sd">{#each p.v.dial as u (u)}<button class:wob={editing} use:hold={() => (editing = !editing)} onclick={() => (editing ? p.patch({ dial: p.v.dial.filter((x) => x !== u) }) : sim.go(u))} aria-label={(editing ? t("Убрать", "Remove") + " " : "") + m.pageName(u)}><span><Fav {m} url={u} size={58} />{#if editing}<em><Icon name="x" /></em>{/if}</span><small>{m.pageName(u)}</small></button>{/each}
          <button onclick={() => (editing ? (editing = false) : sim.prompt(t("Адрес сайта", "Site address"), "", (v) => { const u = v.trim().replace(/^https?:\/\//, ""); if (u) p.patch({ dial: [...new Set([...p.v.dial, u.includes("/") ? u : u + "/"])] }); }, { title: t("Добавить на Экспресс-панель", "Add to Speed Dial") }))} aria-label={editing ? t("Готово", "Done") : t("Добавить сайт", "Add a site")}><span class="pl"><Icon name={editing ? "check" : "plus"} /></span><small>{editing ? t("Готово", "Done") : t("Добавить", "Add")}</small></button></div>
        <button class="edb" onclick={() => (editing = !editing)}>{editing ? t("Готово", "Done") : t("Изменить Экспресс-панель", "Edit Speed Dial")}</button>
        {#if p.v.score}<button class="sc" onclick={() => { minute = minute >= 88 ? 1 : minute + 6; }} aria-label={t("Счёт матча: промотать вперёд", "Live score: skip ahead")}><small>{t("Кубок льдины", "Floe Cup")} · <b>{minute}'</b></small><span><i style:background="#1b1b8f">П</i>{t("Пингвины", "Penguins")}<b>{goals[0]} : {goals[1]}</b>{t("Моржи", "Walruses")}<i style:background="#5b7083">М</i></span></button>{/if}
        {#if p.v.news}<div class="nw"><b>{t("Новости", "News")}</b><Feed {m} look="rows" max={18} /></div>{/if}
      {/if}</div>
  {:else if sim.page?.kind === "error" && !sim.tab?.busy}<div class="err"><h2>{t("Сайт недоступен", "This site can't be reached")}</h2><p>{t(`Не удалось открыть ${m.addr()}. Проверьте адрес или сыграйте, пока сеть вернётся.`, `Could not open ${m.addr()}. Check the address, or play while the network comes back.`)}</p><div class="gw"><Game {m} mode="jump" h={220} best={p.v.best} onscore={(n) => n > p.v.best && p.patch({ best: n })} /></div><button class="btn pri" onclick={() => sim.reload()}>{t("Попробовать снова", "Try again")}</button><button class="btn" onclick={() => sim.go("home.ice/")}>{t("На Льдину", "Go to the Floe")}</button></div>
  {:else if m.readerOn}<Reader {m} {dark} />
  {:else}<Page {m} {dark} ads={!p.v.ads} cookies={!p.v.cookies} quality={QUAL[p.v.save]} onsaved={saved} filter={p.v.night ? `sepia(.45) brightness(${1 - p.v.dim / 100})` : ""} />{/if}

  <div class="bot" class:off={!m.bar && !m.readerOn && !m.ntp}>{#if bottom && !m.ntp}{@render addr()}{/if}
    {#if !fab}<nav><button class="ib" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><button class="ib" onclick={() => (m.ntp ? m.focus() : sim.home())} aria-label={m.ntp ? t("Поиск", "Search") : t("Главная", "Home")}><Icon name={m.ntp ? "magnifying-glass" : "house-simple"} /></button><button class="aib" onclick={() => { first = ""; m.show("ask"); }} aria-label={t("Спросить ИИ", "Ask AI")}>{@render ai(46)}</button><button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button><button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню Opera", "Opera menu")}><i class="o"></i></button></nav>{/if}</div>
  {#if fab && !m.tabs && !m.view && m.edit === null}
    <button class="fb1" class:up={bottom && !m.ntp} class:op1={radial} use:hold={() => (radial = !radial)} onclick={() => (radial ? (radial = false) : m.ntp ? (radial = true) : ((m.tabs = true)))} aria-label={t("Кнопка быстрых действий: вкладки, удержание: меню", "Fast action button: tabs, hold for actions")}><i class="o w"></i></button>
    <button class="fb2" class:up={bottom && !m.ntp} onclick={() => (m.menu = true)} aria-label={t("Меню Opera", "Opera menu")}><Icon name="list" /></button>
    {#if !radial}<button class="fb3" class:up={bottom && !m.ntp} onclick={() => (radial = true)} aria-label={t("Быстрые действия", "Fast actions")}><Icon name="caret-up" /></button>{/if}
    {#if radial}<button class="scrim cl" aria-label={t("Закрыть", "Close")} onclick={() => (radial = false)}></button><div class="rad" class:up={bottom && !m.ntp}>{#each acts as a, i (a[0])}<button style:--i={i} disabled={a[3]} onclick={() => { radial = false; a[2](); }} aria-label={a[1]}><Icon name={a[0]} /><small>{a[1]}</small></button>{/each}</div>{/if}
  {/if}

  {#if m.tabs}<div class="view tabs"><header class="vh"><div class="seg"><button class:on={!priv} aria-pressed={!priv} onclick={() => { if (priv) m.normal(); m.tabs = true; }}>{t("Вкладки", "Tabs")}</button><button class:on={priv} aria-pressed={priv} onclick={() => { if (!priv) m.private(false); m.tabs = true; }}>{t("Приватные", "Private")}</button></div></header>
      <p class="isl">{m.groups.length ? t(`Островов: ${m.groups.length}`, `${m.groups.length} tab islands`) : t("Откройте ссылку «в группе», и вкладки соберутся в остров", "Open a link “in group” and the tabs form an island")}</p>
      <div class="vb"><TabGrid {m} {dark} /></div><footer><button class="btn txt" onclick={() => { m.closeAll(); m.tabs = true; }}>{t("Закрыть все", "Close all")}</button><button class="nwt" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><button class="btn txt" onclick={() => (m.tabs = false)}>{t("Готово", "Done")}</button></footer></div>{/if}
  {#if m.menu}<Grid {m} items={menu} per={8}>{#snippet head()}<div class="tog"><button class:on={p.v.vpn} onclick={() => m.show("vpn")}><Icon name="shield-check" /><span>VPN<small>{p.v.vpn ? t(REG[p.v.region][0], REG[p.v.region][1]) : t("Выключен", "Off")}</small></span></button><button class:on={p.v.ads} aria-pressed={p.v.ads} onclick={() => p.patch({ ads: !p.v.ads })}><Icon name="prohibit" /><span>{t("Реклама", "Ad block")}<small>{p.v.ads ? t(`Убрано: ${p.v.blocked}`, `${p.v.blocked} blocked`) : t("Не блокируется", "Off")}</small></span></button><button class:on={p.v.save !== "off"} onclick={() => m.show("save")}><Icon name="cloud-arrow-down" /><span>{t("Экономия", "Savings")}<small>{p.v.save === "off" ? t("Выключена", "Off") : p.v.before ? `-${Math.round((1 - p.v.after / p.v.before) * 100)}%` : t("Включена", "On")}</small></span></button><button onclick={() => m.open("settings")}><Icon name="gear-six" /><span>{t("Настройки", "Settings")}<small>Opera</small></span></button></div>{/snippet}</Grid>{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={t("Поиск или адрес", "Search or enter address")} />{/if}
  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />{/if}

  {#if m.sheet === "ask"}<Sheet {m} tall pad={false}><Ask {m} name="Opera AI" {first} hello={m.page ? t("Перескажу страницу или отвечу на вопрос по её тексту.", "I can summarise this page or answer from its text.") : t("Спросите про любой браузер. Отвечаю по энциклопедии.", "Ask about any browser. I answer from the encyclopedia.")} ideas={[["Когда вышла Opera Mini?", "When did Opera Mini come out?"], ["Кто сделал Vivaldi?", "Who made Vivaldi?"], ["На каком движке Opera 12?", "Which engine did Opera 12 use?"]]}>{#snippet glyph()}{@render ai(34)}{/snippet}</Ask></Sheet>
  {:else if m.sheet === "vpn"}<Sheet {m} title="VPN"><button class="row big" class:on={p.v.vpn} role="switch" aria-checked={p.v.vpn} onclick={() => vpn(!p.v.vpn)}><span class="rt"><span>{p.v.vpn ? (linking ? t("Подключаюсь...", "Connecting...") : t("Подключено", "Connected")) : t("Выключен", "Disconnected")}</span><small>{p.v.vpn ? t(`Адрес скрыт. Через VPN: ${p.v.used} KB`, `Address hidden. Through the VPN: ${p.v.used} KB`) : t("Сайты видят ваш адрес", "Sites can see your address")}</small></span><i class="sw"></i></button>
      <p class="cap">{t("Расположение", "Location")}</p>{#each Object.entries(REG) as [k, r] (k)}<button class="row" class:on={p.v.region === k} role="radio" aria-checked={p.v.region === k} onclick={() => { p.patch({ region: k }); if (p.v.vpn) vpn(true); }}><i class="radio"></i><span class="rt"><span>{t(r[0], r[1])}</span><small>{t(`Страницы дольше в ${r[2]} раза`, `Pages take ${r[2]}x longer`)}</small></span></button>{/each}
      <button class="row" class:on={p.v.ads} role="switch" aria-checked={p.v.ads} onclick={() => p.patch({ ads: !p.v.ads })}><span class="rt"><span>{t("Блокировать рекламу", "Block ads")}</span><small>{t(`На этой странице: ${perPage}`, `On this page: ${perPage}`)}</small></span><i class="sw"></i></button></Sheet>
  {:else if m.sheet === "save"}<Sheet {m} title={t("Экономия данных", "Data savings")}><div class="svt"><b>{p.v.before ? Math.round((1 - p.v.after / p.v.before) * 100) : 0}%</b><span>{t("меньше данных на картинки", "less data for images")}<small>{kb(p.v.after)} {t("вместо", "instead of")} {kb(p.v.before)}</small></span></div>{#each SAVE as s (s[0])}<button class="row" class:on={p.v.save === s[0]} role="radio" aria-checked={p.v.save === s[0]} onclick={() => quality(s[0])}><i class="radio"></i><span class="rt"><span>{s[1]}</span><small>{s[2]}</small></span></button>{/each}</Sheet>
  {:else if m.sheet === "night"}<Sheet {m} title={t("Ночной режим", "Night mode")}><button class="row" class:on={p.v.night} role="switch" aria-checked={p.v.night} onclick={() => p.patch({ night: !p.v.night })}><span class="rt"><span>{t("Тёплые приглушённые страницы", "Warm, dimmed pages")}</span></span><i class="sw"></i></button><div class="rg"><Icon name="sun" /><input type="range" min="0" max="70" value={p.v.dim} style:--p="{(p.v.dim / 70) * 100}%" oninput={(e) => p.patch({ dim: +e.currentTarget.value, night: true })} aria-label={t("Затемнение", "Dim")} /><Icon name="moon" /></div></Sheet>
  {:else if m.sheet === "game"}<Sheet {m} title="Jump"><div class="gw"><Game {m} mode="jump" h={260} best={p.v.best} onscore={(n) => n > p.v.best && p.patch({ best: n })} /></div><p class="gt">{t("Касание: прыжок. Игра работает и без сети: она появится на странице ошибки.", "Tap to jump. The game works offline too: it shows up on the error page.")}</p></Sheet>
  {:else if m.sheet === "move"}<Sheet {m}><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Адресную строку наверх", "Move address bar to top") : t("Адресную строку вниз", "Move address bar to bottom")}</span></span></button></Sheet>{/if}
  <Common {m} lift={(fab ? 10 : 66) + (bottom && !m.ntp ? 56 : 0)} priv={t("Открыть в приватной вкладке", "Open in private tab")} titles={{ reading: t("Офлайн-страницы", "Offline pages") }} />
</div>

<style>
  .op { --a-font: "AN Inter", system-ui, sans-serif; --a-bg: #fff; --a-surf: #f4f2f7; --a-surf2: #e7e3ee; --a-pop: #fff; --a-ink: #1b1b1f; --a-mut: #6d6a76; --a-line: #e5e1ec; --a-acc: #fa1e32; --a-field: #f1eef5; --a-page: #fff; --bar: #fff; --gm-bg: #f4f2f7; --gm-r: 18px; --a-sheet-r: 28px; --tc-r: 20px; --ask-acc: #8a2be2; --ask-grad: transparent; --ask-me: #2b2233; --ask-me-ink: #fff; --st-line: 1px solid var(--a-line); --fr: 18px; }
  .op.dark { --a-bg: #16131c; --a-surf: #25202e; --a-surf2: #3a3346; --a-pop: #211c29; --a-ink: #f5f2fa; --a-mut: #a8a0b5; --a-line: #352e40; --a-acc: #ff4b5c; --a-field: #2b2535; --a-page: #16131c; --bar: #1c1823; --gm-bg: #332c3e; --a-hi: rgba(255, 255, 255, .1); --ask-acc: #b57bff; --ask-me: #4a3a63; } .op.priv { --bar: #2a1a3e; --a-bg: #1f132f; --a-page: #1f132f; --a-field: #39264f; }
  .sh-circle { --fr: 50%; } .sh-square { --fr: 8px; } .sd :global(.fv) { border-radius: var(--fr) !important; box-shadow: 0 8px 22px -10px rgba(0, 0, 0, .55); }
  .aig { display: grid; place-items: center; border-radius: 36%; color: #fff; background: conic-gradient(from 210deg, #fa1e32, #ff7a45, #b13bff, #5b5bff, #fa1e32); font-size: 60%; font-style: normal; } .aig :global(svg) { width: 56%; height: 56%; } .o { width: 24px; height: 24px; border-radius: 50%; border: 5.500px solid #fa1e32; border-left-width: 7px; border-right-width: 7px; } .o.w { width: 32px; height: 32px; border-color: #fff; border-width: 6px 9px; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--bar); transition: margin-top .2s; } .top.off { margin-top: -56px; z-index: 3; } .top.off .ab { visibility: hidden; } .ab { height: 56px; padding: 6px 10px; } .om { display: flex; align-items: center; height: 44px; border-radius: 22px; background: var(--a-field); } .oi { flex: none; width: 42px; height: 44px; border: 0; background: transparent; display: grid; place-items: center; font-size: 19px !important; } .oi:disabled { opacity: .3; } .sv { color: #1f9d57 !important; } .ou { flex: 1; min-width: 0; height: 44px; border: 0; padding: 0 6px; background: transparent; text-align: left; font-size: 16px !important; } .ou span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ou .ph { color: var(--a-mut); } .bd { flex: none; min-width: 44px; height: 44px; border: 0; padding: 0 8px; background: transparent; display: grid; place-items: center; font-size: 20px !important; } .bd.von { position: relative; color: #fff !important; font-size: 11px !important; font-weight: 700 !important; z-index: 0; } .bd.von::before { content: ""; position: absolute; inset: 10px 4px; border-radius: 12px; background: #2c6df6; z-index: -1; } .bd.ln::before { background: #8c93a3; }
  .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--a-acc); transition: width .12s; }
  .bot { flex: none; position: relative; z-index: 4; background: var(--bar); border-top: 1px solid var(--a-line); padding-bottom: var(--nb); transition: margin-bottom .2s; } .fab .bot { border: 0; } .bot.off { margin-bottom: calc(-61px - var(--nb)); } nav { display: flex; justify-content: space-around; align-items: center; height: 60px; } nav .ib { width: 54px; font-size: 24px; } .aib { width: 60px; height: 56px; border: 0; background: transparent; display: grid; place-items: center; } .aib:active { transform: scale(.92); }
  .fb1, .fb2, .fb3 { position: absolute; z-index: 30; bottom: calc(var(--nb) + 14px); border: 0; border-radius: 50%; display: grid; place-items: center; } .fb1 { left: 50%; margin-left: -32px; width: 64px; height: 64px; background: #fa1e32; box-shadow: 0 8px 24px -6px rgba(250, 30, 50, .7); z-index: 66; transition: transform .2s; } .op1 { transform: rotate(90deg); } .fb2 { right: 18px; width: 50px; height: 50px; background: var(--a-pop); box-shadow: 0 6px 20px -6px rgba(0, 0, 0, .45); font-size: 22px !important; } .fb3 { left: 18px; width: 50px; height: 50px; background: var(--a-pop); box-shadow: 0 6px 20px -6px rgba(0, 0, 0, .45); font-size: 20px !important; } .up { bottom: calc(var(--nb) + 70px) !important; } .cl { background: rgba(0, 0, 0, .3); } .rad { position: absolute; z-index: 66; left: 50%; bottom: calc(var(--nb) + 46px); } .rad button { position: absolute; width: 58px; height: 58px; margin: -29px; border: 0; border-radius: 50%; background: var(--a-pop); display: grid; place-items: center; font-size: 23px; box-shadow: 0 8px 24px -8px rgba(0, 0, 0, .5); transform: rotate(calc(-160deg + var(--i) * 35deg)) translateX(124px) rotate(calc(160deg - var(--i) * 35deg)); animation: rd .22s backwards; animation-delay: calc(var(--i) * 25ms); } .rad button:disabled { opacity: .5; } .rad small { position: absolute; top: 62px; font-size: 11px; white-space: nowrap; color: #fff; text-shadow: 0 1px 5px #000; } @keyframes rd { from { transform: scale(.2); opacity: 0; } }
  .nt { position: relative; flex: 1; min-height: 0; overflow: auto; padding: calc(var(--sb) + 10px) 14px 24px; } .fab .nt { padding-bottom: 110px; } .nt > :global(:not(.phb)) { position: relative; } .phb { position: absolute; left: 0; right: 0; top: 0; height: 620px; } .hd { color: #fff; min-height: 46px; } .hd button { display: flex; align-items: center; gap: 9px; min-height: 44px; border: 0; background: transparent; padding: 0 6px; font-size: 14px !important; } .hd b { font-size: 24px; font-weight: 600; } .hd :global(svg) { font-size: 26px; }
  .sb { width: 100%; height: 56px; margin: 34px 0 12px; padding: 0 20px; border: 0; border-radius: 28px; background: var(--a-pop); display: flex; align-items: center; gap: 12px; color: var(--a-mut) !important; font-size: 16px !important; box-shadow: 0 12px 34px -14px rgba(0, 0, 0, .5); } .sb :global(svg) { font-size: 21px; } .qk { display: flex; gap: 8px; justify-content: center; } .qk button { min-height: 42px; padding: 0 14px 0 10px; border: 0; border-radius: 21px; background: rgba(255, 255, 255, .2); color: #fff !important; display: flex; align-items: center; gap: 7px; font-size: 14px !important; font-weight: 500 !important; backdrop-filter: blur(14px); } .qk :global(svg) { font-size: 18px; } .qk :global(.aig svg) { font-size: 60%; }
  .sd { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 4px; margin: 28px 0 14px; color: #fff; } .sd button { border: 0; padding: 0; background: transparent; display: grid; justify-items: center; gap: 8px; min-width: 0; } .sd button > span { position: relative; display: grid; } .sd small { max-width: 100%; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 6px rgba(0, 0, 0, .5); } .pl { width: 58px; height: 58px; place-items: center; border-radius: var(--fr); background: rgba(255, 255, 255, .24); font-size: 22px; backdrop-filter: blur(10px); } .sd em { position: absolute; right: -6px; top: -6px; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: #1b1b1f; color: #fff; font-size: 12px; } .wob > span { animation: wb .28s infinite alternate; } @keyframes wb { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
  .edb { display: block; margin: 0 auto 18px; min-height: 40px; padding: 0 18px; border: 0; border-radius: 20px; background: rgba(0, 0, 0, .24); color: #fff !important; font-size: 13.5px !important; } .sc { width: 100%; padding: 14px 16px; border: 0; border-radius: 24px; background: color-mix(in srgb, var(--a-pop) 92%, transparent); display: grid; gap: 10px; text-align: center; } .sc small { color: var(--a-mut); } .sc small b { color: #1f9d57; } .sc span { display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 500; font-size: 14.5px; } .sc span b { font-size: 24px; min-width: 70px; } .sc i { width: 30px; height: 30px; border-radius: 50%; color: #fff; display: grid; place-items: center; font: 700 14px/1 var(--a-font); } .nw { margin: 14px 0 0; padding: 16px 14px 8px; border-radius: 26px; background: var(--a-bg); } .nw > b { font-size: 19px; font-weight: 600; }
  .ih { display: grid; justify-items: center; gap: 12px; padding: 70px 10px; text-align: center; } .ih span { width: 88px; height: 88px; border-radius: 32px; background: #4a2c72; display: grid; place-items: center; font-size: 46px; color: #e1c7ff; } .ih h2 { margin: 6px 0 0; font: 600 23px/1.2 var(--a-font); } .ih p { margin: 0; color: var(--a-mut); line-height: 1.5; } .ih .sb { margin: 12px 0; } .err { flex: 1; min-height: 0; overflow: auto; padding: 34px 22px; } .err h2 { margin: 0 0 8px; font: 600 23px/1.25 var(--a-font); } .err p { margin: 0 0 18px; color: var(--a-mut); line-height: 1.5; } .err .btn { margin: 18px 8px 0 0; } .gw { border-radius: 20px; overflow: hidden; } .gt { margin: 12px 8px 0; color: var(--a-mut); font-size: 14px; }
  .tabs { --a-view: #efecf4; z-index: 45; } .dark .tabs { --a-view: #110e16; } .seg { margin: 0 auto; display: flex; padding: 4px; border-radius: 24px; background: var(--a-surf2); } .seg button { min-height: 40px; padding: 0 22px; border: 0; border-radius: 20px; background: transparent; } .seg .on { background: var(--a-pop); font-weight: 600; } .isl { margin: 2px 20px 6px; text-align: center; font-size: 13px; color: var(--a-mut); } footer { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 8px 14px calc(var(--nb) + 8px); } .nwt { width: 58px; height: 58px; border: 0; border-radius: 50%; background: #fa1e32; color: #fff !important; display: grid; place-items: center; font-size: 25px !important; } .tabs .vb { padding-bottom: 4px; }
  .tog { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 2px 14px 8px; } .tog button { min-height: 60px; padding: 0 14px; border: 0; border-radius: 18px; background: var(--a-surf); display: flex; align-items: center; gap: 12px; text-align: left; font-size: 14.5px !important; font-weight: 600 !important; } .tog button > :global(svg) { font-size: 22px; } .tog small { display: block; font-weight: 400; color: var(--a-mut); font-size: 12px; } .tog .on { background: color-mix(in srgb, var(--a-acc) 15%, var(--a-surf)); } .tog .on > :global(svg) { color: var(--a-acc); }
  .big { border-radius: 22px; background: var(--a-surf); } .svt { display: flex; align-items: center; gap: 16px; padding: 8px 12px 12px; } .svt b { font-size: 44px; font-weight: 700; color: #1f9d57; } .svt span, .svt small { display: block; } .svt small { color: var(--a-mut); } .rg { display: flex; align-items: center; gap: 12px; padding: 4px 18px; font-size: 20px; } .row.big { padding-left: 18px; }
</style>
