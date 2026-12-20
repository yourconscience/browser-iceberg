<!--
  Chrome for Android (2026) and two forks that share its window.
  chrome-android: the two bars of December 2026 (or the classic row: Settings, Address bar), the
  address bar on top or at the bottom (long press moves it), tab grid with groups, new tab page with a feed,
  Incognito, reading mode, page zoom, translate, listen, share, quick delete, home screen shortcuts.
  cromite: no feed and no account, its own ad block settings with filter lists, per-site switches,
  always-on incognito, a canvas fingerprint that changes with every session.
  kiwi: Chrome extensions on a phone (a blocker and a user-style extension that really work), night
  mode with contrast and greyscale sliders, the bottom address bar, the archive notice of 2025.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field, nameOf } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Reader from "./parts/Reader.svelte";
  import Listen from "./parts/Listen.svelte";
  import Menu from "./parts/Menu.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Feed from "./parts/Feed.svelte";
  import Ask from "./parts/Ask.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";
  import { hold } from "./parts/hold";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const id = b.id === "cromite" || b.id === "kiwi" ? b.id : "chrome";
  const chrome = id === "chrome", cromite = id === "cromite", kiwi = id === "kiwi";
  const short = chrome ? "Chrome" : cromite ? "Cromite" : "Kiwi";

  type Site = { js: boolean; img: boolean; ads: boolean; cookies: boolean };
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "chrome",
    set: {
      theme: "system" as "system" | "light" | "dark", pos: "top" as "top" | "bottom", extra: "new" as "new" | "share" | "listen" | "translate" | "none",
      two: chrome, home: true, homeUrl: "newtab", engine: "icepick" as "icepick" | "wiki", feed: !cromite, tiles: true, resume: true, accent: "blue" as string,
      safe: true, dnt: cromite, js: true, zoom: 1, tr: true, desk: false,
      adb: cromite, lists: [["EasyList", true], ["EasyPrivacy", true], ["RU AdList", false], ["Fanboy's Annoyance List", true]] as [string, boolean][], blocked: 0, sites: {} as Record<string, Site>, inco: false, wipe: false, fp: true,
      night: false, contrast: 100, grey: 0, exts: [["ubo", true], ["stylus", true]] as [string, boolean][], dev: false, style: "none" as string, css: "font-size: 18px; letter-spacing: .02em;", notice: true,
    },
    closeFirst: () => { if (pickTabs) { pickTabs = null; return true; } if (tabMenu) { tabMenu = false; return true; } return false; },
  });
  const p = m.set;
  const t = (ru: string, en: string) => m.t(ru, en);

  let pickTabs = $state<number[] | null>(null);
  let tabMenu = $state(false);
  let tabQ = $state("");
  let tabView = $state<"tabs" | "groups">("tabs");
  let range = $state("15");
  let wipeWhat = $state({ history: true, tabs: true, files: false });
  let session = $state(1);
  let askFirst = $state("");
  let extPop = $state<string | null>(null);
  let trBar = $state(false);
  /** Sites where the uBlock power button is off. */
  let offFor = $state<string[]>([]);

  const inc = $derived(m.priv.on);
  const dark = $derived(inc || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const bottom = $derived(p.v.pos === "bottom");
  /** The second toolbar at the bottom: Home, Gemini, New tab, tabs. */
  const two = $derived(p.v.two && !inc);
  const ext = (k: string) => p.v.exts.find((e) => e[0] === k)?.[1] ?? false;
  const site = $derived<Site>(p.v.sites[m.host] ?? { js: p.v.js, img: true, ads: cromite ? p.v.adb : false, cookies: true });
  const blocking = $derived((cromite && p.v.adb && site.ads) || (kiwi && ext("ubo") && site.ads !== false && !offFor.includes(m.host)));
  const perPage = $derived(m.web && blocking ? 2 + (hash(m.url) % 6) : 0);
  const night = $derived(kiwi && p.v.night);
  const userCss = $derived(kiwi && ext("stylus") ? { none: "", sepia: "--pg-bg: #efe4cd; --pg-card: #fbf3e1; --pg-ink: #43331f; --pg-acc: #8a5a1b", mint: "--pg-bg: #dff3ea; --pg-card: #f4fffa; --pg-ink: #10372a; --pg-acc: #0b7a53", own: p.v.css }[p.v.style] ?? "" : "");

  $effect(() => phone.bars(dark || (m.tabs && dark), dark));
  $effect(() => { m.setCap("js", site.js); m.setCap("img", site.img); });
  $effect(() => { if (sim.zoom !== p.v.zoom) sim.setZoom(p.v.zoom); });
  $effect(() => { sim.homeUrl = p.v.homeUrl || "newtab"; });
  $effect(() => { if (p.v.inco && !m.priv.on && !m.priv.normals) m.private(); });
  // Count blocked requests once per page; offer translation once per page.
  let seen: unknown = null;
  $effect(() => {
    const pg = sim.page;
    if (!pg || pg === seen || sim.tab?.busy) return;
    seen = pg;
    trBar = false;
    if (perPage) p.patch({ blocked: p.v.blocked + perPage });
  });
  const onExit = cromite;
  $effect(() => () => { if (onExit && p.v.wipe) sim.setState("downloads", []); });

  // ---------- menu ----------
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const quick = $derived<AItem[]>([
    { icon: "arrow-right", label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
    { icon: "star", label: sim.isBookmarked() ? t("Изменить закладку", "Remove bookmark") : t("Добавить в закладки", "Bookmark"), on: sim.isBookmarked(), disabled: !m.page, act: () => m.bookmark() },
    { icon: "download-simple", label: t("Скачать страницу", "Download page"), disabled: !m.web, act: () => m.save() },
    { icon: "info", label: t("Сведения о странице", "Page info"), disabled: !m.page, act: () => m.show("site") },
    sim.tab?.busy ? { icon: "x", label: t("Остановить", "Stop"), act: () => sim.stop() } : { icon: "arrow-clockwise", label: t("Обновить", "Refresh"), act: () => sim.reload() },
  ]);
  const menu = $derived<AItem[]>([
    { icon: "plus", label: t("Новая вкладка", "New tab"), act: () => (inc ? m.normal() : 0, m.newTab()) },
    { icon: "detective", label: t("Новая вкладка инкогнито", "New Incognito tab"), act: () => m.private() },
    ...(!kiwi ? [{ icon: "squares-four", label: m.groupOf(sim.tab) ? t("Перенести в другую группу", "Move to another group") : t("Добавить вкладку в группу", "Add tab to group"), act: () => m.show("group") }] : []),
    ...(cromite ? [{ icon: "mask-happy", label: t("Всегда инкогнито", "Always-on incognito"), check: true, on: p.v.inco, act: () => { p.patch({ inco: !p.v.inco }); if (p.v.inco) m.private(); else m.normal(); } }] : []),
    { sep: true },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => m.open("history") },
    { icon: "trash", label: t("Удалить данные браузера", "Delete browsing data"), act: () => m.show("wipe") },
    { icon: "check-circle", label: t("Скачанные файлы", "Downloads"), act: () => m.open("downloads") },
    { icon: "star", label: t("Закладки", "Bookmarks"), act: () => m.open("bookmarks") },
    { icon: "book-open", label: t("Список для чтения", "Reading list"), act: () => m.open("reading") },
    { icon: "tabs", label: t("Недавние вкладки", "Recent tabs"), act: () => m.open("recent") },
    { sep: true },
    ...(kiwi ? [{ icon: "moon", label: t("Ночной режим", "Night mode"), check: true, on: p.v.night, act: () => p.patch({ night: !p.v.night }) }] : []),
    { icon: "share-network", label: t("Поделиться...", "Share..."), disabled: !m.page, act: () => m.show("share") },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), disabled: !m.page, act: () => m.find() },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести...", "Translate..."), disabled: !m.web, act: () => { trBar = true; if (sim.pageLang) sim.translate(null); else sim.translate(other); } },
    { icon: "article", label: m.readerOn ? t("Выйти из режима чтения", "Hide Reading mode") : t("Включить режим чтения", "Show Reading mode"), disabled: !m.web, act: () => m.toggleReader() },
    ...(chrome ? [{ icon: "headphones", label: t("Прослушать страницу", "Listen to this page"), disabled: !m.web, act: () => (m.listen = true) }] : []),
    { icon: "magnifying-glass-plus", label: t("Масштаб", "Zoom"), disabled: !m.page, act: () => m.show("zoom") },
    { icon: "device-mobile", label: t("Добавить на главный экран", "Add to Home screen"), disabled: !m.web, act: () => m.show("a2hs") },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), check: true, on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { sep: true },
    ...(cromite ? [{ icon: "shield-check", label: t("Настройки Adblock Plus", "Adblock Plus settings"), badge: p.v.blocked || undefined, act: () => m.open("settings/adblock") }] : []),
    { icon: "gear-six", label: t("Настройки", "Settings"), act: () => m.open("settings") },
    { icon: "question", label: t("Справка", "Help"), act: () => m.go("wiki.ice/" + b.id) },
    ...(kiwi ? [{ icon: "puzzle-piece", label: t("Расширения", "Extensions"), act: () => m.open("extensions") }, ...p.v.exts.filter((e) => e[1]).map(([k]) => ({ icon: EXT[k].icon, label: EXT[k].name, badge: k === "ubo" && perPage ? perPage : undefined, act: () => (extPop = k, m.show("ext")) }))] : []),
  ]);
  const EXT: Record<string, { name: string; icon: string; color: string; ru: string; en: string; code: string }> = {
    ubo: { name: "uBlock Origin", icon: "shield", color: "#800000", ru: "Блокировщик содержимого: убирает рекламу и окна cookie.", en: "A content blocker: removes ads and cookie walls.", code: "ublock" },
    stylus: { name: "Stylus", icon: "paint-brush", color: "#2b7a78", ru: "Меняет вид страниц с помощью пользовательских стилей.", en: "Restyles pages with user styles.", code: "stylus" },
  };

  // ---------- settings ----------
  // A real canvas hash; with noise on, every session adds its own.
  const fprint = $derived.by(() => {
    const c = document.createElement("canvas");
    c.width = 120; c.height = 30;
    const g = c.getContext("2d")!;
    g.font = "16px serif"; g.fillStyle = "#069"; g.fillText("ice floe", 4, 20);
    return hash(c.toDataURL() + (p.v.fp ? "n" + session * 7919 + m.host : "")).toString(16).padStart(8, "0");
  });
  const ACC: Record<string, [string, string, string, string]> = { blue: ["#0b57d0", "#a8c7fa", "Синий", "Blue"], green: ["#146c2e", "#6dd58c", "Зелёный", "Green"], rose: ["#a3386f", "#ffb0d0", "Розовый", "Rose"], violet: ["#6442d6", "#cbbeff", "Фиолетовый", "Violet"], amber: ["#8a5000", "#ffb868", "Янтарный", "Amber"] };
  const sections = $derived<SSection[]>([
    { id: "search", label: t("Поисковая система", "Search engine"), icon: "magnifying-glass", intro: t("Чем искать из адресной строки.", "What the address bar searches with."), rows: [
      { kind: "choice", style: "radio", label: t("Искать в", "Search with"), get: () => p.v.engine, set: (v) => p.patch({ engine: v as "icepick" }), options: [{ v: "icepick", label: t("Ледоруб", "Icepick") }, { v: "wiki", label: t("Энциклопедия", "Encyclopedia") }] },
    ] },
    { id: "bar", label: t("Адресная строка", "Address bar"), icon: "browser", rows: [
      { kind: "choice", style: "cards", label: t("Расположение", "Position"), get: () => p.v.pos, set: (v) => p.patch({ pos: v as "top" }), options: [{ v: "top", label: t("Сверху", "Top"), preview: "linear-gradient(var(--a-acc) 0 18%, var(--a-surf) 18%)" }, { v: "bottom", label: t("Снизу", "Bottom"), preview: "linear-gradient(var(--a-surf) 0 82%, var(--a-acc) 82%)" }] },
      ...(chrome ? [{ kind: "toggle" as const, label: t("Нижняя панель инструментов", "Toolbar"), desc: t("Главная, Gemini, новая вкладка и вкладки внизу. Выключите, чтобы вернуть одну строку", "Home, Gemini, new tab and tabs at the bottom. Turn off for the classic single row"), get: () => p.v.two, set: (v: boolean) => p.patch({ two: v }) }] : []),
      ...(chrome && !p.v.two ? [{ kind: "choice" as const, style: "select" as const, label: t("Быстрая кнопка", "Toolbar shortcut"), get: () => p.v.extra, set: (v: string) => p.patch({ extra: v as "new" }), options: [{ v: "new", label: t("Новая вкладка", "New tab") }, { v: "share", label: t("Поделиться", "Share") }, { v: "listen", label: t("Прослушать", "Listen") }, { v: "translate", label: t("Перевести", "Translate") }, { v: "none", label: t("Нет", "None") }] }] : []),
    ] },
    { id: "privacy", label: t("Конфиденциальность и безопасность", "Privacy and security"), icon: "shield-check", rows: [
      { kind: "button", label: t("Удалить данные браузера", "Delete browsing data"), desc: t(`Страниц в истории: ${sim.visits.length}`, `Pages in history: ${sim.visits.length}`), button: t("Удалить", "Delete"), act: () => m.show("wipe") },
      { kind: "toggle", label: t("Не отслеживать", "Send a Do Not Track request"), get: () => p.v.dnt, set: (v) => p.patch({ dnt: v }) },
      ...(chrome ? [{ kind: "toggle" as const, label: t("Безопасный просмотр", "Safe Browsing"), desc: t("Предупреждать об опасных сайтах", "Warn about dangerous sites"), get: () => p.v.safe, set: (v: boolean) => p.patch({ safe: v }) }] : []),
      ...(cromite ? [
        { kind: "toggle" as const, label: t("Открывать всё в режиме инкогнито", "Always-on incognito"), desc: t("История не сохраняется", "No history is kept"), get: () => p.v.inco, set: (v: boolean) => { p.patch({ inco: v }); if (v) m.private(); else m.normal(); } },
        { kind: "toggle" as const, label: t("Удалять данные при выходе", "Clear data on exit"), get: () => p.v.wipe, set: (v: boolean) => p.patch({ wipe: v }) },
        { kind: "toggle" as const, label: t("Искажать отпечаток холста", "Canvas fingerprint noise"), desc: t("Отпечаток сейчас: ", "Fingerprint now: ") + fprint, get: () => p.v.fp, set: (v: boolean) => p.patch({ fp: v }) },
        { kind: "button" as const, label: t("Новая сессия", "New session"), desc: p.v.fp ? t("Отпечаток станет другим", "The fingerprint will change") : t("Без шума отпечаток один и тот же", "Without noise the fingerprint stays the same"), button: t("Начать", "Start"), act: () => { session++; m.say(t("Отпечаток: ", "Fingerprint: ") + fprint); } },
      ] : []),
    ] },
    ...(cromite ? [{ id: "adblock", label: "Adblock Plus", icon: "prohibit", intro: t("Блокировщик встроен в браузер. Списки можно выключать и добавлять свои.", "The blocker is built in. Turn lists off or add your own."), rows: [
      { kind: "toggle" as const, label: t("Блокировать рекламу", "Block ads"), desc: t(`Всего заблокировано: ${p.v.blocked}`, `Blocked so far: ${p.v.blocked}`), get: () => p.v.adb, set: (v: boolean) => p.patch({ adb: v }) },
      ...p.v.lists.map(([n, on], i) => ({ kind: "toggle" as const, label: n, get: () => on, set: (v: boolean) => p.patch({ lists: p.v.lists.map((l, j) => (j === i ? [l[0], v] : l)) as [string, boolean][] }) })),
      { kind: "button" as const, label: t("Добавить список", "Add a filter list"), button: t("Добавить", "Add"), act: () => sim.prompt(t("Адрес списка", "List URL"), "filters.ice/my.txt", (v) => v.trim() && p.patch({ lists: [...p.v.lists, [v.trim(), true]] }), { title: t("Свой список фильтров", "Custom filter list") }) },
      { kind: "button" as const, label: t("Сбросить счётчик", "Reset the counter"), button: t("Сбросить", "Reset"), act: () => p.patch({ blocked: 0 }) },
    ] }] : []),
    { id: "theme", label: t("Оформление", "Appearance"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "light" }), options: [{ v: "system", label: t("Как в системе", "System default") }, { v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }] },
      ...(!kiwi ? [{ kind: "choice" as const, style: "swatch" as const, label: t("Цвет браузера", "Browser colour"), get: () => p.v.accent, set: (v: string) => p.patch({ accent: v }), options: Object.entries(ACC).map(([v, c]) => ({ v, label: t(c[2], c[3]), color: c[0] })) }] : [
        { kind: "toggle" as const, label: t("Ночной режим", "Night mode"), desc: t("Тёмные страницы на любом сайте", "Dark pages on every site"), get: () => p.v.night, set: (v: boolean) => p.patch({ night: v }) },
        { kind: "range" as const, label: t("Контраст", "Contrast"), desc: t("101%: чистый чёрный для экранов AMOLED", "101% gives pure black for AMOLED screens"), min: 70, max: 101, step: 1, get: () => p.v.contrast, set: (v: number) => p.patch({ contrast: v, night: true }), fmt: (v: number) => v + "%" },
        { kind: "range" as const, label: t("Оттенки серого", "Greyscale"), min: 0, max: 100, step: 5, get: () => p.v.grey, set: (v: number) => p.patch({ grey: v, night: true }), fmt: (v: number) => v + "%" },
      ]),
    ] },
    { id: "home", label: t("Главная и новая вкладка", "Homepage and new tab"), icon: "house", rows: [
      { kind: "toggle", label: t("Кнопка «Главная страница»", "Home button"), get: () => p.v.home, set: (v) => p.patch({ home: v }) },
      { kind: "button", label: t("Главная страница", "Homepage"), desc: p.v.homeUrl === "newtab" ? t("Новая вкладка", "New tab page") : p.v.homeUrl, button: t("Изменить", "Change"), act: () => sim.prompt(t("Адрес (пусто: новая вкладка)", "Address (empty for the new tab page)"), p.v.homeUrl === "newtab" ? "" : p.v.homeUrl, (v) => p.patch({ homeUrl: v.trim() || "newtab" }), { title: t("Главная страница", "Homepage") }) },
      { kind: "toggle", label: t("Часто посещаемые сайты", "Most visited sites"), get: () => p.v.tiles, set: (v) => p.patch({ tiles: v }) },
      ...(!cromite ? [{ kind: "toggle" as const, label: t("Лента новостей", "News feed"), get: () => p.v.feed, set: (v: boolean) => p.patch({ feed: v }) }] : []),
    ] },
    { id: "a11y", label: t("Специальные возможности", "Accessibility"), icon: "text-aa", rows: [
      { kind: "range", label: t("Масштаб по умолчанию", "Default zoom"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" },
      ...(kiwi ? [{ kind: "toggle" as const, label: t("Нижняя панель", "Bottom toolbar"), desc: t("Адресная строка внизу, под большим пальцем", "The address bar goes down, next to your thumb"), get: () => bottom, set: (v: boolean) => p.patch({ pos: v ? "bottom" : "top" }) }] : []),
    ] },
    { id: "sites", label: t("Настройки сайтов", "Site settings"), icon: "sliders-horizontal", rows: [
      { kind: "toggle", label: "JavaScript", desc: t("Без него на test.ice остановятся часы", "Without it the clock on test.ice stops"), get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Сайты с особыми настройками", "Sites with their own settings"), desc: Object.keys(p.v.sites).join(", ") || t("Нет", "None"), button: t("Сбросить", "Reset"), act: () => p.patch({ sites: {} }) },
    ] },
    { id: "lang", label: t("Языки", "Languages"), icon: "translate", rows: [
      { kind: "choice", style: "radio", label: t(`Язык ${short}`, `${short}'s language`), get: () => m.lang.v ?? "auto", set: (v) => (m.lang.v = v === "auto" ? null : (v as "ru")), options: [{ v: "auto", label: t("Как на сайте", "Same as the site") }, { v: "ru", label: "Русский" }, { v: "en", label: "English" }] },
      { kind: "button", label: t("Перевести открытую страницу", "Translate the open page"), button: t("Перевести", "Translate"), act: () => { m.clear(); trBar = true; sim.translate(sim.pageLang ? null : other); } },
    ] },
    { id: "about", label: t(`О браузере ${short}`, `About ${short}`), icon: "info", rows: [
      { kind: "info", label: nameOf(b, m.ru ? "ru" : "en"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Blink"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);

  function wipe() {
    const ms = { "15": 9e5, "60": 36e5, day: 864e5, week: 6048e5, all: Infinity }[range] ?? Infinity, from = Date.now() - ms;
    const n = sim.visits.filter((v) => v.at >= from).length;
    if (wipeWhat.history) sim.visits = sim.visits.filter((v) => v.at < from);
    if (wipeWhat.files) m.dls.v = m.dls.v.filter((d) => d.at < from);
    m.clear();
    if (wipeWhat.tabs) { for (let i = sim.tabs.length - 1; i > 0; i--) sim.closeTab(i); sim.closeTab(0); sim.closed = []; }
    m.say(t(`Удалено: страниц ${wipeWhat.history ? n : 0}`, `Deleted ${wipeWhat.history ? n : 0} pages of history`));
  }
  function setSite(x: Partial<Site>) { p.patch({ sites: { ...p.v.sites, [m.host]: { ...site, ...x } } }); }
  function extra() {
    const k = p.v.extra;
    if (k === "new") m.newTab(); else if (k === "share") m.show("share"); else if (k === "listen") m.listen = true; else { trBar = true; sim.translate(sim.pageLang ? null : other); }
  }
  const EXTRA = $derived({ new: ["plus", t("Новая вкладка", "New tab")], share: ["share-network", t("Поделиться", "Share")], listen: ["headphones", t("Прослушать", "Listen")], translate: ["translate", t("Перевести", "Translate")], none: ["", ""] }[p.v.extra]);
  const engine = $derived(p.v.engine === "wiki" ? t("Энциклопедия", "Encyclopedia") : t("Ледоруб", "Icepick"));
  function command(q: string) {
    if (p.v.engine !== "wiki" || (/[./]/.test(q) && !/\s/.test(q))) return false;
    m.edit = null; m.clear();
    askFirst = q;
    m.sheet = "ask";
    return true;
  }
  const lastTab = $derived(m.ntp ? [...sim.tabs].reverse().find((x) => x !== sim.tab && m.tabUrl(x) !== "newtab") : undefined);
</script>

{#snippet tabsBtn()}<button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length > 99 ? ":D" : sim.tabs.length}</span></button>{/snippet}
{#snippet menuBtn()}<button class="ib" onclick={() => (m.menu = !m.menu)} aria-label={t("Меню", "Menu")} aria-expanded={m.menu}><Icon name="dots-three-vertical" /></button>{/snippet}

{#snippet toolbar()}
  {#if m.findOpen}<Find {m} {bottom} />
  {:else}
    <div class="tb">
      {#if m.ntp && !inc && !bottom}
        <button class="ib" onclick={() => m.show("tune")} aria-label={t("Настроить новую вкладку", "Customize the new tab page")}><Icon name="pencil-simple" /></button><span class="gap"></span>
      {:else}
        {#if two}{#if !m.ntp}<button class="ib" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>{/if}
        {:else if p.v.home && !m.ntp}<button class="ib" onclick={() => sim.home()} aria-label={t("Главная страница", "Home")}><Icon name="house" /></button>{/if}
        <div class="om">
          <button class="oi" onclick={() => (m.page ? m.show("site") : m.focus())} aria-label={m.page ? t("Сведения о сайте", "Site information") : t("Поиск", "Search")}>{#if sim.tab?.busy}<Fav {m} url={m.url} busy size={18} />{:else}<Icon name={m.ntp ? "magnifying-glass" : sim.page?.kind === "error" ? "warning-circle" : m.readerOn ? "article" : "sliders-horizontal"} />{/if}</button>
          <button class="ou" use:hold={() => m.show("move")} onclick={() => m.focus()}><span class:ph={m.ntp}>{m.ntp ? t("Введите запрос или URL", "Search or type URL") : m.addr()}</span></button>
          {#if perPage}<button class="obd" onclick={() => (kiwi ? (extPop = "ubo", m.show("ext")) : m.show("site"))} aria-label={t(`Заблокировано: ${perPage}`, `${perPage} blocked`)}><Icon name="shield-check" />{perPage}</button>{/if}
          {#if two && m.page}<button class="oi" onclick={() => m.show("share")} aria-label={t("Поделиться", "Share")}><Icon name="share-network" /></button>{/if}
        </div>
        {#if chrome && !two && p.v.extra !== "none" && !m.ntp}<button class="ib" onclick={extra} aria-label={EXTRA[1]}><Icon name={EXTRA[0]} /></button>{/if}
      {/if}
      {#if !two}{@render tabsBtn()}{/if}{#if !(two && bottom)}{@render menuBtn()}{/if}
    </div>
  {/if}
  {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}
{/snippet}

<div class="an ca f-{id}" class:dark class:inc class:bottom class:two style:--acc={ACC[kiwi ? "green" : p.v.accent]?.[0]} style:--accd={ACC[kiwi ? "green" : p.v.accent]?.[1]}>
  <div class="top" class:off={!m.bar && !bottom && !m.readerOn}>{#if !bottom}{@render toolbar()}{/if}</div>

  {#if m.ntp}
    <div class="nt">
      {#if inc}
        <div class="inco"><span class="ig"><Icon name="detective" /></span><h2>{t("Вы в режиме инкогнито", "You've gone Incognito")}</h2>
          <p>{t("Другие люди, которые пользуются этим телефоном, не увидят, что вы делали. Закладки и скачанные файлы сохранятся.", "Others who use this phone won't see your activity. Bookmarks and downloads will be saved.")}</p>
          <p><b>{t(`${short} не сохранит:`, `${short} won't save:`)}</b></p><ul><li>{t("историю страниц", "your browsing history")}</li><li>{t("данные сайтов и cookie", "cookies and site data")}</li><li>{t("то, что вы вводите в формах", "information entered in forms")}</li></ul>
          <button class="row card" role="switch" aria-checked={p.v.dnt} onclick={() => p.patch({ dnt: !p.v.dnt })}><span class="rt"><span>{t("Просить сайты не следить", "Ask sites not to track me")}</span><small>{t("Запрос «Не отслеживать» на каждой странице", "Sends Do Not Track with every page")}</small></span><i class="sw" class:on={p.v.dnt}></i></button>
          <button class="btn" onclick={() => m.normal(true)}>{t("Закрыть режим инкогнито", "Close Incognito tabs")}</button></div>
      {:else}
        <div class="logo" class:wm={!chrome}>{#if chrome}{#each [...t("Ледоруб", "Icepick")] as c, i (i)}<span style:color={["#4285f4", "#ea4335", "#f9ab00", "#4285f4", "#34a853", "#ea4335", "#4285f4"][i % 7]}>{c}</span>{/each}{:else}{short}{/if}</div>
        <button class="sb" onclick={() => m.focus()}><Icon name="magnifying-glass" /><span>{t("Введите запрос или URL", "Search or type URL")}</span></button>
        {#if chrome}<div class="chips c2"><button class="chip" onclick={() => { askFirst = ""; m.show("ask"); }}><Icon name="sparkle" />{t("Режим ИИ", "AI Mode")}</button><button class="chip" onclick={() => m.private()}><Icon name="detective" />{t("Инкогнито", "Incognito")}</button><button class="chip" onclick={() => m.open("reading")}><Icon name="book-open" />{t("Чтение", "Reading list")}</button></div>{/if}
        {#if p.v.tiles}<div class="tiles">{#each m.top(8) as s (s.url)}<button onclick={() => sim.go(s.url)} oncontextmenu={(e) => { e.preventDefault(); m.ctx = { href: s.url, text: s.title }; }}><span><Fav {m} url={s.url} size={28} /></span><small>{s.title}</small></button>{/each}</div>{/if}
        {#if kiwi && p.v.notice}<div class="note"><b>{t("Kiwi Browser переведён в архив", "Kiwi Browser is now archived")}</b><p>{t("Код поддержки расширений ушёл в Microsoft Edge Canary для Android.", "Its extension code went into Microsoft Edge Canary for Android.")}</p><div><button class="btn txt" onclick={() => m.go("wiki.ice/kiwi")}>{t("Подробнее", "Read more")}</button><button class="btn txt" onclick={() => p.patch({ notice: false })}>{t("Скрыть", "Dismiss")}</button></div></div>{/if}
        {#if cromite}<div class="note"><b>{t("Защита включена", "Protection is on")}</b><p>{t(`Блокировщик: ${p.v.adb ? "работает" : "выключен"}. Всего заблокировано: ${p.v.blocked}. Отпечаток холста: ${fprint}.`, `Ad blocker: ${p.v.adb ? "on" : "off"}. Blocked so far: ${p.v.blocked}. Canvas fingerprint: ${fprint}.`)}</p><div><button class="btn txt" onclick={() => m.open("settings/adblock")}>{t("Списки фильтров", "Filter lists")}</button><button class="btn txt" onclick={() => m.open("settings/privacy")}>{t("Приватность", "Privacy")}</button></div></div>{/if}
        {#if p.v.resume && lastTab}<button class="res" onclick={() => sim.switchTab(sim.tabs.indexOf(lastTab))}><Fav {m} url={m.tabUrl(lastTab)} size={34} /><span><small>{t("Продолжить просмотр", "Continue with this tab")}</small><b>{m.title(lastTab)}</b></span><Icon name="caret-right" /></button>{/if}
        {#if p.v.feed && !cromite}<div class="dh"><b>{kiwi ? t("Новости", "News") : t("Для вас", "Discover")}</b><button class="ib" onclick={() => m.show("tune")} aria-label={t("Настройки ленты", "Feed settings")}><Icon name="gear-six" /></button></div><Feed {m} look="cards" max={18} />
        {:else if !cromite}<button class="btn fo" onclick={() => p.patch({ feed: true })}>{t("Показать ленту", "Turn on the feed")}</button>{/if}
      {/if}
    </div>
  {:else if m.readerOn}<Reader {m} {dark} />
  {:else}
    {#if trBar && m.web}<div class="trb"><Icon name="translate" /><button class:on={!sim.pageLang} onclick={() => sim.translate(null)}>{sim.lang === "ru" ? "русский" : "English"}</button><button class:on={!!sim.pageLang} onclick={() => sim.translate(other)}>{other === "ru" ? "русский" : "English"}</button><span></span><button class="ib" onclick={() => (trBar = false)} aria-label={t("Закрыть перевод", "Close translation")}><Icon name="x" /></button></div>{/if}
    <Page {m} dark={dark && !night} ads={!blocking && (cromite || kiwi)} inverted={night} style={userCss}
      filter={night ? `invert(1) hue-rotate(180deg) contrast(${p.v.contrast > 100 ? 1.3 : p.v.contrast / 100}) grayscale(${p.v.grey / 100})` : ""} />
  {/if}
  {#if m.listen}<Listen {m} />{/if}
  <div class="bot" class:off={!m.bar && !m.readerOn}>{#if bottom}{@render toolbar()}{/if}
    {#if two}<nav class="b2"><button class="ib" onclick={() => sim.home()} aria-label={t("Главная страница", "Home")}><Icon name="house" /></button><button class="ib gem" onclick={() => { askFirst = ""; m.show("ask"); }} aria-label="Gemini"><svg viewBox="0 0 24 24" width="25" height="25"><defs><linearGradient id="gmn" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#4285f4" /><stop offset=".5" stop-color="#9b72cb" /><stop offset="1" stop-color="#d96570" /></linearGradient></defs><path fill="url(#gmn)" d="M12 1c.8 6 4.900 10.200 11 11-6.100.8-10.200 5-11 11-.8-6-4.900-10.200-11-11 6.100-.8 10.200-5 11-11z" /></svg></button><button class="ib" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button>{@render tabsBtn()}{#if bottom}{@render menuBtn()}{/if}</nav>{/if}</div>

  {#if m.tabs}
    <div class="view tabs">
      {#if pickTabs}
        <header class="vh"><button class="ib" onclick={() => (pickTabs = null)} aria-label={t("Отмена", "Cancel")}><Icon name="x" /></button><h1>{t(`Выбрано: ${pickTabs.length}`, `${pickTabs.length} selected`)}</h1>
          <button class="ib" disabled={!pickTabs.length} onclick={() => { m.makeGroup(pickTabs!); pickTabs = null; }} aria-label={t("Сгруппировать", "Group tabs")}><Icon name="squares-four" /></button>
          <button class="ib" disabled={!pickTabs.length} onclick={() => { for (const x of sim.tabs.filter((y) => pickTabs!.includes(y.id))) { const u = m.tabUrl(x); if (u !== "newtab" && !sim.isBookmarked(u)) sim.toggleBookmark(u, m.title(x)); } m.say(t("Закладки сохранены", "Bookmarks saved")); pickTabs = null; }} aria-label={t("В закладки", "Bookmark tabs")}><Icon name="star" /></button>
          <button class="ib" disabled={!pickTabs.length} onclick={() => { const ids = pickTabs!; pickTabs = null; for (const i of ids) sim.closeTab(sim.tabs.findIndex((y) => y.id === i)); m.say(t(`Закрыто вкладок: ${ids.length}`, `${ids.length} tabs closed`)); }} aria-label={t("Закрыть выбранные", "Close selected")}><Icon name="x-circle" /></button></header>
      {:else}
        <header class="vh th"><button class="newt" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button>
          <div class="seg" role="tablist"><button role="tab" aria-selected={inc} class:on={inc} onclick={() => { if (!inc) { m.private(false); m.tabs = true; tabView = "tabs"; } }} aria-label={t("Вкладки инкогнито", "Incognito tabs")}><Icon name="detective" /></button>
            <button role="tab" aria-selected={!inc && tabView === "tabs"} class:on={!inc && tabView === "tabs"} onclick={() => { if (inc) m.normal(); m.tabs = true; tabView = "tabs"; }} aria-label={t("Обычные вкладки", "Standard tabs")}><span class="cnt">{m.priv.normals}</span></button>
            {#if !kiwi}<button role="tab" aria-selected={!inc && tabView === "groups"} class:on={!inc && tabView === "groups"} onclick={() => { if (inc) m.normal(); m.tabs = true; tabView = "groups"; }} aria-label={t("Группы вкладок", "Tab groups")}><Icon name="squares-four" /></button>{/if}</div>
          <button class="ib" onclick={() => (tabMenu = !tabMenu)} aria-label={t("Действия с вкладками", "Tab options")} aria-expanded={tabMenu}><Icon name="dots-three-vertical" /></button></header>
        <label class="ts"><Icon name="magnifying-glass" /><input bind:value={tabQ} placeholder={t("Поиск по вкладкам", "Search your tabs")} aria-label={t("Поиск по вкладкам", "Search your tabs")} /></label>
      {/if}
      <div class="vb"><TabGrid {m} {dark} filter={tabQ} groups={!kiwi} picked={pickTabs} onpicked={(x) => (pickTabs = x)} only={tabView === "groups" && !inc ? "groups" : null} /></div>
      {#if tabMenu}<button class="scrim cl" aria-label={t("Закрыть меню", "Close menu")} onclick={() => (tabMenu = false)}></button><div class="tmenu">
        {#each [["plus", t("Новая вкладка", "New tab"), () => m.newTab()], ["detective", t("Новая вкладка инкогнито", "New Incognito tab"), () => m.private()], ["check-square", t("Выбрать вкладки", "Select tabs"), () => (pickTabs = [sim.tab.id])], ["x", t("Закрыть все вкладки", "Close all tabs"), () => { m.closeAll(); m.tabs = true; }], ["trash", t("Удалить данные браузера", "Delete browsing data"), () => m.show("wipe")], ["gear-six", t("Настройки", "Settings"), () => m.open("settings")]] as [ic, l, f] (l)}<button class="row" onclick={() => { tabMenu = false; (f as () => void)(); }}><span class="ri"><Icon name={ic as string} /></span><span class="rt"><span>{l}</span></span></button>{/each}</div>{/if}
    </div>
  {/if}

  {#if m.menu}<Menu {m} items={menu} {quick} {bottom} />{/if}
  {#if m.edit !== null}<Omni {m} {bottom} placeholder={t(`Введите запрос (${engine}) или URL`, `Search ${engine} or type URL`)} {command}>{#snippet lead()}<span class="ll"><Icon name="magnifying-glass" /></span>{/snippet}</Omni>{/if}

  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />
  {:else if m.view === "extensions"}
    <div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{t("Расширения", "Extensions")}</h1><span class="dv">{t("Разработчик", "Developer mode")}</span><button class="ib" class:on={p.v.dev} role="switch" aria-checked={p.v.dev} onclick={() => p.patch({ dev: !p.v.dev })} aria-label={t("Режим разработчика", "Developer mode")}><i class="sw"></i></button></header>
      <div class="vb ex">
        {#if p.v.dev}<div class="chips"><button class="chip" onclick={() => { p.patch({ exts: [["ubo", true], ["stylus", true]] }); m.say(t("Расширения перезагружены", "Extensions reloaded")); }}>+ {t("из магазина", "from store")}</button><button class="chip" onclick={() => { p.patch({ style: "own" }); extPop = "stylus"; m.sheet = "ext"; }}>+ {t("свой стиль", "from .user.css")}</button></div>{/if}
        {#each p.v.exts as [k, on] (k)}
          <div class="ec" class:off={!on}><span class="ei" style:background={EXT[k].color}><Icon name={EXT[k].icon} /></span><div><b>{EXT[k].name}</b><p>{t(EXT[k].ru, EXT[k].en)}</p>{#if p.v.dev}<small>ID: {(hash(k) + "").replace(/\d/g, (d) => "abcdefghij"[+d])}{(hash(k + "x") + "").replace(/\d/g, (d) => "klmnopabcd"[+d])}</small>{/if}
            <div class="ea"><button class="btn txt" disabled={!on} onclick={() => { extPop = k; m.sheet = "ext"; }}>{t("Открыть", "Open")}</button><button class="btn txt" onclick={() => { const old = p.v.exts; p.patch({ exts: p.v.exts.filter((e) => e[0] !== k) }); m.say(t(`Удалено: ${EXT[k].name}`, `${EXT[k].name} removed`), t("Вернуть", "Undo"), () => p.patch({ exts: old })); }}>{t("Удалить", "Remove")}</button>
              <button class="ib" class:on role="switch" aria-checked={on} onclick={() => p.patch({ exts: p.v.exts.map((e) => (e[0] === k ? [k, !on] : e)) as [string, boolean][] })} aria-label={EXT[k].name}><i class="sw"></i></button></div></div></div>
        {/each}
        {#if p.v.exts.length < 2}<div class="cap">{t("В магазине", "In the store")}</div>{#each Object.keys(EXT).filter((k) => !p.v.exts.some((e) => e[0] === k)) as k (k)}<div class="row"><span class="ei" style:background={EXT[k].color}><Icon name={EXT[k].icon} /></span><span class="rt"><span>{EXT[k].name}</span></span><button class="btn pri" onclick={() => p.patch({ exts: [...p.v.exts, [k, true]] })}>{t("Установить", "Add")}</button></div>{/each}{/if}
      </div></div>
  {/if}

  {#if m.sheet === "site"}
    <Sheet {m} title={m.host || m.addr()}>
      <div class="row"><span class="ri"><Icon name={sim.page?.kind === "error" ? "warning-circle" : "lock-simple"} /></span><span class="rt"><span>{sim.page?.kind === "error" ? t("Сайт недоступен", "The site is unreachable") : t("Соединение защищено", "Connection is secure")}</span><small>{sim.page?.kind === "error" ? m.addr() : t("Данные между вами и сайтом зашифрованы", "What you send to this site is encrypted")}</small></span></div>
      {#if m.web}
        {#if cromite || kiwi}<div class="row"><span class="ri"><Icon name="shield-check" /></span><span class="rt"><span>{t(`Заблокировано на странице: ${perPage}`, `Blocked on this page: ${perPage}`)}</span></span></div>{/if}
        <button class="row" class:on={site.js} role="switch" aria-checked={site.js} onclick={() => setSite({ js: !site.js })}><span class="ri"><Icon name="code-simple" /></span><span class="rt"><span>JavaScript</span></span><i class="sw"></i></button>
        <button class="row" class:on={site.img} role="switch" aria-checked={site.img} onclick={() => setSite({ img: !site.img })}><span class="ri"><Icon name="image" /></span><span class="rt"><span>{t("Картинки", "Images")}</span></span><i class="sw"></i></button>
        {#if cromite}<button class="row" class:on={site.ads} role="switch" aria-checked={site.ads} onclick={() => setSite({ ads: !site.ads })}><span class="ri"><Icon name="prohibit" /></span><span class="rt"><span>{t("Блокировать рекламу", "Block ads here")}</span></span><i class="sw"></i></button>{/if}
        <button class="row" onclick={() => { const n = sim.visits.filter((v) => v.url.startsWith(m.host)).length; sim.visits = sim.visits.filter((v) => !v.url.startsWith(m.host)); m.sheet = null; m.say(t(`Удалено визитов: ${n}`, `${n} visits deleted`)); }}><span class="ri"><Icon name="trash" /></span><span class="rt"><span>{t("Удалить историю сайта", "Delete this site's history")}</span><small>{t(`Страниц: ${sim.visits.filter((v) => v.url.startsWith(m.host)).length}`, `Pages: ${sim.visits.filter((v) => v.url.startsWith(m.host)).length}`)}</small></span></button>
      {/if}
      <button class="row" onclick={() => m.go("view-source:" + m.url.replace(/^view-source:/, ""))}><span class="ri"><Icon name="code" /></span><span class="rt"><span>{t("Исходный код страницы", "View page source")}</span></span></button>
    </Sheet>
  {:else if m.sheet === "move"}
    <Sheet {m}><button class="row" onclick={() => { m.sheet = null; p.patch({ pos: bottom ? "top" : "bottom" }); }}><span class="ri"><Icon name={bottom ? "arrow-up" : "arrow-down"} /></span><span class="rt"><span>{bottom ? t("Переместить адресную строку наверх", "Move address bar to the top") : t("Переместить адресную строку вниз", "Move address bar to the bottom")}</span></span></button>
      <button class="row" onclick={() => { m.sheet = null; if (m.page) m.copy(m.link()); else m.focus(); }}><span class="ri"><Icon name={m.page ? "copy" : "magnifying-glass"} /></span><span class="rt"><span>{m.page ? t("Копировать ссылку", "Copy link") : t("Поиск", "Search")}</span></span></button></Sheet>
  {:else if m.sheet === "zoom"}
    <Sheet {m} title={t("Масштаб страницы", "Page zoom")}><div class="zm"><button class="ib" onclick={() => p.patch({ zoom: Math.max(0.5, Math.round((p.v.zoom - 0.1) * 100) / 100) })} aria-label={t("Мельче", "Zoom out")}><Icon name="minus" /></button><input type="range" min="0.5" max="3" step="0.05" value={p.v.zoom} style:--p="{((p.v.zoom - 0.5) / 2.5) * 100}%" oninput={(e) => p.patch({ zoom: +e.currentTarget.value })} aria-label={t("Масштаб", "Zoom")} /><button class="ib" onclick={() => p.patch({ zoom: Math.min(3, Math.round((p.v.zoom + 0.1) * 100) / 100) })} aria-label={t("Крупнее", "Zoom in")}><Icon name="plus" /></button></div><div class="zr"><b>{Math.round(p.v.zoom * 100)}%</b><button class="btn" disabled={p.v.zoom === 1} onclick={() => p.patch({ zoom: 1 })}>{t("Сбросить", "Reset")}</button></div></Sheet>
  {:else if m.sheet === "wipe"}
    <Sheet {m} title={t("Удалить данные браузера", "Delete browsing data")}>
      <div class="chips w">{#each [["15", t("15 минут", "Last 15 min")], ["60", t("Час", "Last hour")], ["day", t("Сутки", "24 hours")], ["week", t("Неделя", "7 days")], ["all", t("Всё время", "All time")]] as [k, l] (k)}<button class="chip" class:on={range === k} aria-pressed={range === k} onclick={() => (range = k)}>{l}</button>{/each}</div>
      {#each [["history", t("История", "Browsing history"), t(`Страниц: ${sim.visits.length}`, `${sim.visits.length} pages`)], ["tabs", t("Вкладки", "Tabs"), t(`Открыто: ${sim.tabs.length}`, `${sim.tabs.length} open`)], ["files", t("Список скачанных файлов", "Download history"), t(`Файлов: ${m.dls.v.length}`, `${m.dls.v.length} files`)]] as [k, l, s] (k)}
        {@const on = wipeWhat[k as "history"]}<button class="row" class:on role="checkbox" aria-checked={on} onclick={() => (wipeWhat = { ...wipeWhat, [k]: !on })}><span class="rt"><span>{l}</span><small>{s}</small></span><i class="chk"><Icon name="check" /></i></button>{/each}
      <div class="act"><button class="btn txt" onclick={() => (m.sheet = null)}>{t("Отмена", "Cancel")}</button><button class="btn pri" disabled={!wipeWhat.history && !wipeWhat.tabs && !wipeWhat.files} onclick={wipe}>{t("Удалить данные", "Delete data")}</button></div>
    </Sheet>
  {:else if m.sheet === "group"}
    <Sheet {m} title={t("Добавить в группу", "Add to group")}>
      <button class="row" onclick={() => { m.sheet = null; m.makeGroup([sim.tab.id]); m.say(t("Группа создана", "Group created"), t("Показать", "Show"), () => (m.tabs = true)); }}><span class="ri"><Icon name="plus" /></span><span class="rt"><span>{t("Новая группа", "New tab group")}</span></span></button>
      {#each m.groups as g (g.id)}<button class="row" onclick={() => { m.sheet = null; m.setGroup(sim.tab.id, g.id); m.say(t(`Вкладка в группе «${g.name}»`, `Tab added to ${g.name}`)); }}><span class="ri"><i class="gd" style:background={g.color}></i></span><span class="rt"><span>{g.name}</span><small>{t(`Вкладок: ${m.tabsIn(g.id).length}`, `${m.tabsIn(g.id).length} tabs`)}</small></span>{#if m.groupOf(sim.tab)?.id === g.id}<Icon name="check" />{/if}</button>{/each}
      {#if m.groupOf(sim.tab)}<button class="row" onclick={() => { m.sheet = null; m.setGroup(sim.tab.id, null); m.say(t("Вкладка убрана из группы", "Removed from the group")); }}><span class="ri"><Icon name="x" /></span><span class="rt"><span>{t("Убрать из группы", "Remove from group")}</span></span></button>{/if}
    </Sheet>
  {:else if m.sheet === "a2hs"}
    <Sheet {m} title={t("Добавить на главный экран", "Add to Home screen")}><div class="a2"><Fav {m} url={m.url} size={58} /><b>{m.title()}</b><small>{m.addr()}</small><button class="btn pri" onclick={() => m.pin()}>{t("Добавить значок", "Create shortcut")}</button></div></Sheet>
  {:else if m.sheet === "tune"}
    <Sheet {m} title={t("Новая вкладка", "Customize the new tab")}>
      {#each [["tiles", "star", t("Часто посещаемые сайты", "Most visited sites")], ["resume", "tabs", t("Продолжить просмотр", "Continue with your tabs")], ...(cromite ? [] : [["feed", "newspaper", t("Лента новостей", "News feed")]])] as [k, ic, l] (k)}{@const on = p.v[k as "tiles"]}<button class="row" class:on role="switch" aria-checked={on} onclick={() => p.patch({ [k]: !on })}><span class="ri"><Icon name={ic} /></span><span class="rt"><span>{l}</span></span><i class="sw"></i></button>{/each}
      {#if !kiwi}<div class="sws">{#each Object.entries(ACC) as [k, c] (k)}<button class:on={p.v.accent === k} style:background={c[0]} aria-label={t(c[2], c[3])} aria-pressed={p.v.accent === k} onclick={() => p.patch({ accent: k })}></button>{/each}</div>{/if}
    </Sheet>
  {:else if m.sheet === "ask"}
    <Sheet {m} tall pad={false}><Ask {m} name="Gemini" first={askFirst} hello={t("Отвечаю по энциклопедии браузеров и показываю источники.", "I answer from the browser encyclopedia and show my sources.")} ideas={[["Когда вышел Netscape?", "When did Netscape come out?"], ["Кто сделал Opera?", "Who made Opera?"], ["На каком движке работает Safari?", "Which engine does Safari use?"]]} /></Sheet>
  {:else if m.sheet === "ext" && extPop}
    <Sheet {m} title={EXT[extPop].name}>
      {#if extPop === "ubo"}{@const on = !offFor.includes(m.host)}
        <div class="ub"><button class="pw" class:on aria-pressed={on} disabled={!m.web} onclick={() => (offFor = on ? [...offFor, m.host] : offFor.filter((h) => h !== m.host))} aria-label={t("Включить или выключить на этом сайте", "Turn on or off for this site")}><Icon name="power" /></button><b>{m.host || t("Новая вкладка", "New tab")}</b>
          <p>{t("Заблокировано на этой странице", "Blocked on this page")}: <b>{perPage}</b></p><p>{t("Всего с установки", "Blocked since install")}: <b>{p.v.blocked}</b></p></div>
      {:else}
        {#each [["none", t("Без стиля", "No style"), "#fff"], ["sepia", t("Сепия", "Sepia"), "#fbf3e1"], ["mint", t("Мята", "Mint"), "#dff3ea"], ["own", t("Свой CSS", "My CSS"), "#ddd"]] as [k, l, c] (k)}<button class="row" class:on={p.v.style === k} role="radio" aria-checked={p.v.style === k} onclick={() => p.patch({ style: k })}><i class="radio"></i><span class="rt"><span>{l}</span></span><i class="sc" style:background={c}></i></button>{/each}
        {#if p.v.style === "own"}<textarea class="an-text" rows="3" value={p.v.css} oninput={(e) => p.patch({ css: e.currentTarget.value })} aria-label="CSS" spellcheck="false"></textarea>{/if}
      {/if}
    </Sheet>
  {/if}

  <Common {m} lift={(bottom ? 60 : 0) + (two ? 60 : 0) + 8} groups={!kiwi} onclear={() => m.show("wipe")} />
</div>

<style>
  .ca { --a-bg: #fff; --a-surf: #f0f4f9; --a-surf2: #e4eaf3; --a-pop: #f8fafd; --a-ink: #1f1f1f; --a-mut: #50555c; --a-line: #dadfe7; --a-acc: var(--acc); --a-onacc: #fff; --a-field: #e9eef6; --a-view: #f8fafd; --a-sheet: #f0f4f9; --a-page: #fff; --st-box: #fff; --st-m: 4px 14px 14px; --st-r: 22px; --st-line: 2px solid #f0f4f9; --rg-gap: #f0f4f9; --bar: #fff; --tc-bg: #dfe5ef; }
  .ca.dark { --a-bg: #131314; --a-surf: #1e1f20; --a-surf2: #2f3134; --a-pop: #282a2c; --a-ink: #e3e3e3; --a-mut: #b0b5ba; --a-line: #3a3d40; --a-acc: var(--accd); --a-onacc: #062b12; --a-hi: rgba(255, 255, 255, .1); --a-field: #282a2c; --a-view: #131314; --a-sheet: #1e1f20; --a-page: #131314; --st-box: #1e1f20; --st-line: 2px solid #131314; --rg-gap: #1e1f20; --bar: #1b1b1c; --tc-bg: #2a2c2f; --a-sn: #e3e3e3; --a-sn-ink: #1f1f1f; --a-sn-acc: #0b57d0; }
  .ca.dark:not(.f-kiwi) { --a-onacc: #062e6f; }
  .ca.inc { --bar: #35363a; --a-field: #202124; --a-bg: #202124; --a-acc: #c4c7c5; --a-onacc: #202124; --a-view: #202124; }
  .f-cromite { --cnt-r: 5px; } .f-kiwi { --a-r: 8px; --mn-r: 6px; --mi-h: 46px; --a-dlg-r: 10px; --a-sheet-r: 14px; --st-r: 0; --st-m: 0; --a-surf: #f1f3f4; --a-field: #f1f3f4; --tc-r: 10px; --st-line: 1px solid var(--a-line); } .f-kiwi.dark { --a-surf: #2d2e31; --a-field: #202124; --bar: #2d2e31; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--bar); transition: margin-top .2s; } .top.off { margin-top: -56px; z-index: 3; } .top.off .tb { visibility: hidden; }
  .ca.bottom { --rd-b: 14px; } .bottom .top { background: var(--a-page); height: var(--sb); } .bot { flex: none; position: relative; background: var(--bar); padding-bottom: var(--nb); } .ca:not(.bottom):not(.two) .bot { background: transparent; padding: 0; } .bottom .bot, .two .bot { border-top: 1px solid var(--a-line); } .two .nt { padding-bottom: 20px; } .ca.two { --rd-b: 14px; } .bot { transition: margin-bottom .2s; } .two .bot.off { margin-bottom: calc(-57px - var(--nb)); } .two.bottom .bot.off { margin-bottom: calc(-113px - var(--nb)); }
  .b2 { display: flex; justify-content: space-around; align-items: center; height: 56px; padding: 0 8px; } .bottom .b2 { height: 50px; } .b2 .ib { width: 56px; border-radius: 24px; } .gem { filter: saturate(1.1); }
  .tb { display: flex; align-items: center; height: 56px; padding: 0 4px 0 6px; } .gap { flex: 1; }
  .om { flex: 1; min-width: 0; display: flex; align-items: center; height: 44px; border-radius: 22px; background: var(--a-field); margin: 0 2px; } .oi { flex: none; width: 40px; height: 44px; border: 0; background: transparent; display: grid; place-items: center; font-size: 19px; color: var(--a-mut) !important; } .ou { flex: 1; min-width: 0; height: 44px; border: 0; padding: 0 12px 0 0; background: transparent; text-align: left; font-size: 16px !important; } .ou span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ou .ph { color: var(--a-mut); }
  .obd { flex: none; height: 44px; border: 0; background: transparent; padding: 0 12px 0 4px; display: flex; align-items: center; gap: 3px; font-size: 12px !important; font-weight: 600 !important; color: var(--a-acc) !important; } .obd :global(svg) { font-size: 17px; }
  .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--a-acc); border-radius: 0 2px 2px 0; transition: width .12s; } .bottom .pr-bar { bottom: auto; top: 0; }
  .ll { display: grid; font-size: 19px; color: var(--a-mut); margin-right: 10px; }
  .nt { flex: 1; min-height: 0; overflow: auto; padding: 6px 16px calc(var(--nb) + 20px); display: flex; flex-direction: column; } .bottom .nt { padding-bottom: 20px; } .nt > :global(*) { flex: none; }
  .logo { text-align: center; padding: 34px 0 26px; font: 700 42px/1 "AN Inter", var(--font-b); letter-spacing: -.05em; } .logo.wm { font-size: 34px; color: var(--a-acc); letter-spacing: -.03em; } .dark .logo:not(.wm) span { color: #e3e3e3 !important; }
  .sb { display: flex; align-items: center; gap: 14px; width: 100%; height: 58px; padding: 0 20px; border: 0; border-radius: 29px; background: var(--a-field); font-size: 17px !important; color: var(--a-mut) !important; } .sb :global(svg) { font-size: 22px; } .f-kiwi .sb, .f-cromite .sb { height: 50px; }
  .c2 { padding: 14px 0 0; justify-content: center; } .c2 .chip { background: var(--a-surf); border-color: transparent; }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 0; margin: 18px 0 8px; padding: 12px 4px; border-radius: 24px; background: var(--a-surf); } .f-kiwi .tiles { background: transparent; } .tiles button { border: 0; background: transparent; display: grid; justify-items: center; gap: 6px; padding: 6px 2px; min-width: 0; border-radius: 14px; } .tiles span { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; background: var(--a-bg); } .f-kiwi .tiles span { background: var(--a-surf); } .tiles small { max-width: 100%; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .note { margin: 8px 0; padding: 16px 18px 6px; border-radius: 20px; background: color-mix(in srgb, var(--a-acc) 13%, var(--a-bg)); } .note b { font-weight: 600; } .note p { margin: 4px 0 6px; font-size: 14px; line-height: 1.45; color: var(--a-mut); } .note div { display: flex; margin-left: -12px; }
  .res { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; margin: 8px 0; border: 0; border-radius: 24px; background: var(--a-surf); text-align: left; } .res span:nth-child(2) { flex: 1; min-width: 0; display: grid; } .res b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .res small { color: var(--a-mut); }
  .dh { display: flex; align-items: center; justify-content: space-between; padding: 10px 0 2px 4px; font-size: 17px; } .dh b { font-weight: 500; } .fo { align-self: center; margin-top: 18px; }
  .inco { padding: 34px 10px; line-height: 1.5; color: #c4c7c5; } .ig { display: grid; place-items: center; width: 84px; height: 84px; margin: 0 auto 18px; border-radius: 50%; background: #3c4043; font-size: 46px; color: #e8eaed; } .inco h2 { margin: 0 0 14px; font: 500 24px/1.25 var(--a-font); color: #e8eaed; text-align: center; } .inco ul { margin: -8px 0 18px; padding-left: 20px; } .inco .card { border-radius: 16px; background: #2d2e31; margin-bottom: 16px; padding-right: 16px; color: #e8eaed; } .inco .card .sw { background: #202124; border-color: #8e918f; } .inco .card .sw:not(.on)::after { transform: none; scale: 1; background: #8e918f; } .inco .card .sw.on { background: #a8c7fa; border-color: #a8c7fa; } .inco .btn { background: #3c4043; }
  .trb { flex: none; display: flex; align-items: center; gap: 4px; height: 50px; padding: 0 2px 0 16px; background: var(--a-surf); border-bottom: 1px solid var(--a-line); font-size: 20px; } .trb span { flex: 1; } .trb button:not(.ib) { height: 50px; padding: 0 14px; border: 0; background: transparent; font-size: 15px; border-bottom: 3px solid transparent; } .trb button.on { border-color: var(--a-acc); color: var(--a-acc); font-weight: 500; }
  .tabs { --a-view: #eaeff7; z-index: 45; } .dark .tabs { --a-view: #131314; } .th { justify-content: space-between; } .newt { width: 60px; height: 42px; border: 0; border-radius: 21px; background: color-mix(in srgb, var(--a-acc) 20%, var(--a-bg)); display: grid; place-items: center; font-size: 22px; margin-left: 8px; } .seg { display: flex; gap: 2px; padding: 3px; border-radius: 24px; background: var(--a-surf2); } .seg button { width: 62px; height: 40px; border: 0; border-radius: 20px; background: transparent; display: grid; place-items: center; font-size: 22px; } .seg .on { background: var(--a-acc); color: var(--a-onacc); }
  .ts { flex: none; display: flex; align-items: center; gap: 12px; height: 48px; margin: 4px 14px 8px; padding: 0 18px; border-radius: 24px; background: var(--a-bg); color: var(--a-mut); font-size: 20px; } .dark .ts { background: var(--a-surf2); } .ts input { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: transparent; color: var(--a-ink); font-size: 16px; }
  .cl { background: transparent; } .tmenu { position: absolute; right: 8px; top: calc(var(--sb) + 52px); z-index: 62; width: 270px; padding: 6px 0; border-radius: var(--mn-r, 18px); background: var(--a-pop); box-shadow: 0 10px 40px -8px rgba(0, 0, 0, .45); animation: an-pop .15s; transform-origin: 92% 0; } .tmenu .row { min-height: 48px; }
  .dv { font-size: 13px; color: var(--a-mut); } .vh .ib:has(.sw) { width: 60px; border-radius: 22px; } .ex { padding: 8px 14px; } .ex .chips { padding: 4px 0 12px; } .ec { display: flex; gap: 14px; padding: 16px 14px 6px; margin-bottom: 12px; border-radius: 14px; background: var(--a-surf); } .ec > div { flex: 1; min-width: 0; } .ec.off > span, .ec.off p { opacity: .45; } .ec p { margin: 4px 0; font-size: 14px; color: var(--a-mut); } .ec small { font: 11.5px/1.4 var(--font-m); color: var(--a-mut); word-break: break-all; } .ei { flex: none; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-size: 24px; } .ea { display: flex; align-items: center; margin-left: -12px; } .ea .ib { margin-left: auto; width: 60px; border-radius: 22px; }
  .zm { display: flex; align-items: center; gap: 6px; } .zr { display: flex; align-items: center; justify-content: space-between; padding: 6px 8px; font-size: 19px; } .zr b { font-weight: 500; } .w { padding: 0 4px 8px; } .act { display: flex; justify-content: flex-end; gap: 8px; padding-top: 10px; } .gd { width: 18px; height: 18px; border-radius: 50%; } .sheet .row { padding-left: 8px; }
  .a2 { display: grid; justify-items: center; gap: 6px; text-align: center; padding: 8px 12px 10px; } .a2 small { color: var(--a-mut); margin-bottom: 14px; } .sws { display: flex; gap: 14px; padding: 14px 8px 6px; } .sws button { width: 42px; height: 42px; border: 0; border-radius: 50%; } .sws .on { box-shadow: 0 0 0 3px var(--a-sheet), 0 0 0 5px var(--a-ink); }
  .ub { display: grid; justify-items: center; gap: 8px; padding: 4px 0 10px; text-align: center; } .ub p { margin: 0; color: var(--a-mut); } .pw { width: 108px; height: 108px; border: 0; background: transparent; font-size: 92px; color: var(--a-mut) !important; display: grid; place-items: center; } .pw.on { color: #2b7de9 !important; } .pw:disabled { opacity: .4; } .sc { width: 34px; height: 26px; border-radius: 6px; border: 1px solid var(--a-line); margin-right: 10px; } textarea { width: 100%; padding: 12px; border: 1px solid var(--a-line); border-radius: 10px; background: var(--a-bg); color: var(--a-ink); font: 14px/1.5 var(--font-m); resize: vertical; }
</style>
