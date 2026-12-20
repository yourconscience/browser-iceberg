<!--
  Yandex Browser with Alice AI for Android (2026), in Russian unless switched. Everything lives at the
  bottom: the smart line (address, search, quick answers, text typed in the wrong keyboard layout) and
  under it five buttons: share, new tab, Alice, tabs, menu. The new tab has the Tablo of sites you can
  edit, wallpapers and a feed. Alice answers from the page and the encyclopedia and runs commands.
  Extensions are switches with a real effect: an ad blocker, dark pages, larger text.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { field, nameOf, BROWSERS, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection, type Reply } from "$sim/skins/distinct/kit";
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
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "browser", ruUi: true, set: {
      theme: "system" as "system" | "light" | "dark", wall: 0, tablo: ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "penguin.ice/", "search.ice/", "wiki.ice/tree"] as string[], feed: true, weather: true,
      ext: { adg: true, dark: false, big: false } as Record<string, boolean>, protect: true, blocked: 0, js: true, zoom: 1, savings: false,
    },
    closeFirst: () => { if (edit) { edit = false; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let edit = $state(false);
  let first = $state("");
  let line = $state("");
  const inc = $derived(m.priv.on);
  const dark = $derived(inc || (p.v.theme === "system" ? sim.dark : p.v.theme === "dark"));
  const ext = $derived(p.v.ext);
  const perPage = $derived(m.web && ext.adg ? 2 + (hash(m.url) % 6) : 0);
  const WALLS = [
    ["radial-gradient(80% 40% at 80% 6%,#ffe3b8,transparent 70%),linear-gradient(166deg,transparent 0 46%,#eef7fd 46.300% 55%,transparent 55.300%),linear-gradient(198deg,transparent 0 52%,#86b9de 52.300%),linear-gradient(#7fb6ea,#4f86c0)", "Ледник", "Glacier", true],
    ["radial-gradient(60% 34% at 22% 12%,#ffb4d8,transparent 72%),radial-gradient(80% 50% at 90% 60%,#7a5cff,transparent 70%),linear-gradient(160deg,#ff8a5c,#8a3ffc 70%,#2b1a66)", "Закат", "Sunset", true],
    ["radial-gradient(70% 30% at 30% 18%,rgba(80,255,190,.8),transparent 70%),radial-gradient(60% 24% at 80% 28%,rgba(90,140,255,.8),transparent 70%),linear-gradient(176deg,transparent 0 66%,#08131f 66.300%),linear-gradient(#050b1c,#0f2b46)", "Сияние", "Aurora", true],
    ["#eef0f4", "Без картинки", "Plain", false],
  ] as const;
  const wall = $derived(WALLS[p.v.wall] ?? WALLS[0]);
  const photo = $derived(m.ntp && !inc && wall[3]);
  $effect(() => phone.bars(dark || photo, dark || photo));
  $effect(() => { m.setCap("js", p.v.js); });
  $effect(() => { const z = p.v.zoom * (ext.big ? 1.25 : 1); if (Math.abs(sim.zoom - z) > 0.005) sim.setZoom(z); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (perPage) p.patch({ blocked: p.v.blocked + perPage }); });

  // ---------- the smart line ----------
  const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = "ёйцукенгшщзхъфывапролджэячсмитьбю";
  /** Text typed in the wrong keyboard layout: "jgthf" is "опера". */
  const ALIAS: Record<string, string> = { опера: "opera", хром: "chrome", сафари: "safari", нетскейп: "netscape", мозаика: "mosaic", файрфокс: "firefox", эксплорер: "explorer", линкс: "lynx", дельфин: "dolphin", яндекс: "яндекс", льдина: "home.ice", новости: "news.ice", энциклопедия: "wiki.ice", пингвин: "penguin.ice", тест: "test.ice" };
  function relayout(q: string) {
    const ru = /[а-яё]/i.test(q), from = ru ? RU : EN, to = ru ? EN : RU;
    const out = [...q.toLowerCase()].map((c) => { const i = from.indexOf(c); return i < 0 ? c : to[i]; }).join("");
    if (ALIAS[out]) return ALIAS[out];
    const names = BROWSERS.flatMap((x) => [nameOf(x, "ru"), nameOf(x, "en")]).join(" ").toLowerCase();
    return out !== q.toLowerCase() && out.length > 2 && names.includes(out) ? out : null;
  }
  function calc(q: string): string | null {
    const s = q.replace(/\s/g, "").replace(/,/g, ".").replace(/[×x]/gi, "*").replace(/[÷:]/g, "/").replace(/=$/, "");
    if (!/^[-+*/().\d]+$/.test(s) || !/\d[-+*/]\d/.test(s.replace(/[()]/g, ""))) return null;
    // A tiny parser instead of eval.
    let i = 0;
    const num = (): number => { if (s[i] === "(") { i++; const v = sum(); i++; return v; } if (s[i] === "-") { i++; return -num(); } const a = /^[\d.]+/.exec(s.slice(i)); if (!a) return NaN; i += a[0].length; return parseFloat(a[0]); };
    const mul = (): number => { let v = num(); while (s[i] === "*" || s[i] === "/") { const o = s[i++]; const r = num(); v = o === "*" ? v * r : v / r; } return v; };
    const sum = (): number => { let v = mul(); while (s[i] === "+" || s[i] === "-") { const o = s[i++]; const r = mul(); v = o === "+" ? v + r : v - r; } return v; };
    const v = sum();
    return Number.isFinite(v) && i >= s.length ? String(Math.round(v * 1e6) / 1e6).replace(".", m.ru ? "," : ".") : null;
  }
  const clock = () => new Date().toLocaleTimeString(m.ru ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  function command(q: string): boolean {
    const r = calc(q);
    if (r !== null) { m.edit = null; line = `${q.replace(/=$/, "").trim()} = ${r}`; m.sheet = "fact"; return true; }
    if (/^(сколько времени|который час|время|time|what time is it)\??$/i.test(q)) { m.edit = null; line = t("Сейчас ", "It is ") + clock(); m.sheet = "fact"; return true; }
    const l = relayout(q);
    if (l) { m.go(l); m.say(t(`Исправлена раскладка: ${l}`, `Keyboard layout fixed: ${l}`)); return true; }
    return false;
  }
  // ---------- Alice ----------
  function skill(q: string): Reply | null {
    const l = q.toLowerCase();
    const r = calc(q.replace(/^(сколько будет|посчитай|what is|calculate)\s*/i, ""));
    if (r !== null) return { text: r };
    if (/(который час|сколько времени|what time)/.test(l)) return { text: t("Сейчас ", "It is ") + clock() + "." };
    if (/(тёмн|темн|dark)/.test(l) && /(включ|сдел|тем|turn|on|theme)/.test(l)) { p.patch({ theme: "dark" }); return { text: t("Включила тёмную тему.", "Dark theme is on.") }; }
    if (/(светл|light)/.test(l)) { p.patch({ theme: "light" }); return { text: t("Включила светлую тему.", "Light theme is on.") }; }
    if (/(нов\S* вкладк|new tab)/.test(l)) { sim.later(() => m.newTab(), 700); return { text: t("Открываю новую вкладку.", "Opening a new tab.") }; }
    if (/(инкогнито|incognito)/.test(l)) { sim.later(() => m.private(), 700); return { text: t("Перехожу в режим инкогнито.", "Switching to Incognito.") }; }
    if (/(монетк|coin)/.test(l)) return { text: Math.random() < 0.5 ? t("Орёл!", "Heads!") : t("Решка!", "Tails!") };
    const o = /^(?:открой|покажи|open|show)\s+(?:мне\s+|me\s+)?(.+?)[.!]?$/.exec(l);
    if (o) {
      const S: [RegExp, string][] = [[/новост|ведомост|news|gazette/, "news.ice/"], [/энциклопед|wiki|encyclop/, "wiki.ice/"], [/льдин|floe|стартов/, "home.ice/"], [/пингвин|penguin/, "penguin.ice/"], [/тест|test/, "test.ice/"], [/древ|tree/, "wiki.ice/tree"]];
      const hit = S.find((x) => x[0].test(o[1]))?.[1] ?? "search.ice/?q=" + encodeURIComponent(o[1]);
      sim.later(() => m.go(hit), 900);
      return { text: t(`Открываю: ${o[1]}`, `Opening ${o[1]}`) };
    }
    return null;
  }
  const other = $derived(sim.lang === "ru" ? "en" : "ru");
  const menu = $derived<AItem[]>([
    { icon: "gear-six", label: t("Настройки", "Settings"), act: () => m.open("settings") },
    { icon: "puzzle-piece", label: t("Расширения", "Extensions"), badge: Object.values(ext).filter(Boolean).length || undefined, act: () => m.open("ext") },
    { icon: "detective", label: inc ? t("Выйти из инкогнито", "Leave Incognito") : t("Инкогнито", "Incognito"), on: inc, act: () => (inc ? m.normal(true) : m.private()) },
    { icon: "shield-check", label: t("Защита", "Protect"), badge: perPage || undefined, act: () => m.show("protect") },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => m.open("history") },
    { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => m.open("downloads") },
    { icon: "bookmark-simple", label: t("Закладки", "Bookmarks"), act: () => m.open("bookmarks") },
    { icon: "cards", label: t("Коллекции", "Reading list"), act: () => m.open("reading") },
    { icon: "star", label: sim.isBookmarked() ? t("Убрать закладку", "Remove bookmark") : t("В закладки", "Add bookmark"), on: sim.isBookmarked(), disabled: !m.page, act: () => m.bookmark() },
    { icon: "squares-four", label: t("В Табло", "Add to Tablo"), disabled: !m.web || p.v.tablo.includes(m.url), act: () => { p.patch({ tablo: [...p.v.tablo, m.url] }); m.say(t("Сайт добавлен в Табло", "Added to Tablo")); } },
    { icon: "translate", label: sim.pageLang ? t("Показать оригинал", "Show original") : t("Перевести", "Translate"), on: !!sim.pageLang, disabled: !m.web, act: () => sim.translate(sim.pageLang ? null : other) },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), disabled: !m.page, act: () => m.find() },
    { icon: "book-open-text", label: t("Режим чтения", "Reader"), on: m.readerOn, disabled: !m.web, act: () => m.toggleReader() },
    { icon: "headphones", label: t("Прочитать вслух", "Read aloud"), on: m.listen, disabled: !m.web, act: () => (m.listen = !m.listen) },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { icon: "file-text", label: t("Сохранить страницу", "Save page"), disabled: !m.web, act: () => m.save() },
    { icon: "moon", label: t("Тёмная тема", "Dark theme"), on: dark && !inc, disabled: inc, act: () => p.patch({ theme: dark ? "light" : "dark" }) },
    { icon: "device-mobile", label: t("На экран телефона", "Add to phone"), disabled: !m.web, act: () => m.pin() },
    { icon: "arrow-clockwise", label: t("Обновить", "Reload"), disabled: m.ntp, act: () => sim.reload() },
    { icon: "arrow-right", label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
  ]);
  const EXT: [string, string, string, string, string, string, string][] = [
    ["adg", "shield-check", "#67b279", "AdGuard", "AdGuard", "Убирает рекламу и окна cookie со страниц", "Removes ads and cookie walls from pages"],
    ["dark", "moon", "#3b3f52", "Тёмные страницы", "Dark pages", "Любой сайт становится тёмным", "Makes every site dark"],
    ["big", "text-aa", "#fc3f1d", "Крупный текст", "Large text", "Увеличивает страницы на четверть", "Makes pages a quarter larger"],
  ];
  const sections = $derived<SSection[]>([
    { id: "look", label: t("Вид и темы", "Look and themes"), icon: "palette", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "system", label: t("Как в телефоне", "Same as phone") }, { v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }] },
      { kind: "choice", style: "cards", label: t("Фон главного экрана", "Home screen background"), get: () => String(p.v.wall), set: (v) => p.patch({ wall: +v }), options: WALLS.map((w, i) => ({ v: String(i), label: t(w[1], w[2]), preview: w[0] })) },
      { kind: "range", label: t("Масштаб страниц", "Page zoom"), min: 0.5, max: 2, step: 0.05, get: () => p.v.zoom, set: (v) => p.patch({ zoom: v }), fmt: (v) => Math.round(v * 100) + "%" },
    ] },
    { id: "home", label: t("Главный экран", "Home screen"), icon: "house", rows: [
      { kind: "toggle", label: t("Погода", "Weather"), get: () => p.v.weather, set: (v) => p.patch({ weather: v }) },
      { kind: "toggle", label: t("Лента", "Feed"), get: () => p.v.feed, set: (v) => p.patch({ feed: v }) },
      { kind: "button", label: t("Табло", "Tablo"), desc: t(`Сайтов: ${p.v.tablo.length}`, `${p.v.tablo.length} sites`), button: t("Вернуть исходное", "Reset"), act: () => p.patch({ tablo: ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "penguin.ice/", "search.ice/", "wiki.ice/tree"] }) },
    ] },
    { id: "privacy", label: t("Конфиденциальность", "Privacy"), icon: "shield-check", rows: [
      { kind: "toggle", label: t("Защита Protect", "Protect"), desc: t("Проверять сайты и загрузки", "Check sites and downloads"), get: () => p.v.protect, set: (v) => p.patch({ protect: v }) },
      { kind: "toggle", label: "JavaScript", get: () => p.v.js, set: (v) => p.patch({ js: v }) },
      { kind: "button", label: t("Очистить данные", "Clear data"), desc: t(`Страниц в истории: ${sim.visits.length}`, `${sim.visits.length} pages in history`), button: t("Очистить", "Clear"), act: () => { sim.visits = []; m.say(t("История очищена", "History cleared")); } },
    ] },
    { id: "ext", label: t("Каталог расширений", "Extensions"), icon: "puzzle-piece", rows: EXT.map((e) => ({ kind: "toggle" as const, label: t(e[3], e[4]), desc: t(e[5], e[6]), get: () => !!ext[e[0]], set: (v: boolean) => p.patch({ ext: { ...ext, [e[0]]: v } }) })) },
    { id: "lang", label: t("Язык интерфейса", "Interface language"), icon: "translate", rows: [
      { kind: "choice", style: "radio", label: t("Язык", "Language"), get: () => m.lang.v ?? "ru", set: (v) => (m.lang.v = v as "ru"), options: [{ v: "ru", label: "Русский" }, { v: "en", label: "English" }] },
    ] },
    { id: "about", label: t("О программе", "About"), icon: "info", rows: [
      { kind: "info", label: t("Яндекс Браузер", "Yandex Browser"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en") || "Blink"}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const chips = $derived<[string, string, () => void][]>([
    ["sparkle", t("Спросить Алису", "Ask Alice"), () => { first = ""; m.show("ask"); }], ["newspaper", t("Новости", "News"), () => sim.go("news.ice/")], ["translate", t("Переводчик", "Translate"), () => m.show("tr")], ["bookmark-simple", t("Закладки", "Bookmarks"), () => m.open("bookmarks")], ["images", t("Сменить фон", "New background"), () => p.patch({ wall: (p.v.wall + 1) % WALLS.length })],
  ]);
  let trq = $state("");
  const deg = -3 - (new Date().getHours() % 9);
</script>

{#snippet orb(s: number)}<i class="orb" style:width="{s}px" style:height="{s}px"></i>{/snippet}

<div class="an ya" class:dark class:inc class:photo>
  {#if m.ntp}
    <div class="nt" style:background={inc ? null : wall[0]}>
      <div class="hd">{#if p.v.weather && !inc}<button class="wx" onclick={() => { first = t("Какая погода на льдине?", "What is the weather on the floe?"); m.show("ask"); }}><Icon name="moon-stars" /><b>{deg}°</b><span>{t("на льдине", "on the floe")}</span></button>{/if}<span></span><button class="av" onclick={() => m.open("settings")} aria-label={t("Профиль и настройки", "Profile and settings")}>{inc ? "?" : "Я"}</button></div>
      {#if inc}<div class="ih"><span><Icon name="detective" /></span><h2>{t("Режим инкогнито", "Incognito mode")}</h2><p>{t("Браузер не запомнит историю, запросы и пароли из этих вкладок. Загрузки и закладки останутся.", "The browser will not remember history, searches or passwords from these tabs. Downloads and bookmarks stay.")}</p><button class="btn" onclick={() => m.normal(true)}>{t("Закрыть инкогнито", "Close Incognito")}</button></div>
      {:else}
        <div class="tb">{#each p.v.tablo as u (u)}<button class:wob={edit} use:hold={() => (edit = !edit)} onclick={() => (edit ? p.patch({ tablo: p.v.tablo.filter((x) => x !== u) }) : sim.go(u))} aria-label={(edit ? t("Убрать", "Remove") + " " : "") + m.pageName(u)}><span><Fav {m} url={u} size={62} />{#if edit}<em><Icon name="x" /></em>{/if}</span><small>{m.pageName(u)}</small></button>{/each}
          <button onclick={() => sim.prompt(t("Адрес сайта", "Site address"), "", (v) => { const u = v.trim().replace(/^https?:\/\//, ""); if (u) p.patch({ tablo: [...new Set([...p.v.tablo, u.includes("/") ? u : u + "/"])] }); }, { title: t("Добавить в Табло", "Add to Tablo") })} aria-label={t("Добавить сайт", "Add a site")}><span class="pl"><Icon name="plus" /></span><small>{t("Добавить", "Add")}</small></button></div>
        <button class="edb" onclick={() => (edit = !edit)}>{edit ? t("Готово", "Done") : t("Настроить Табло", "Edit Tablo")}</button>
        {#if p.v.feed}<div class="fw"><b>{t("Лента", "Feed")}</b><Feed {m} look="cards" max={14} /></div>{/if}
      {/if}
    </div>
  {:else}
    <div class="sbp"></div>
    {#if m.findOpen}<Find {m} />{/if}
    {#if m.readerOn}<Reader {m} {dark} />{:else}<Page {m} dark={dark && !ext.dark} ads={!ext.adg} filter={ext.dark ? "invert(1) hue-rotate(180deg) contrast(.92)" : ""} inverted={ext.dark} />{/if}
  {/if}
  {#if m.listen}<Listen {m} />{/if}
  <div class="bot" class:off={!m.bar && !m.ntp && !m.readerOn}>
    {#if m.ntp && !inc}<div class="chips qc">{#each chips as c (c[1])}<button class="chip" onclick={c[2]}><Icon name={c[0]} />{c[1]}</button>{/each}</div>{/if}
    <div class="sl"><button class="si" onclick={() => (m.page ? m.show("protect") : m.focus())} aria-label={m.page ? t("Сведения о сайте", "Site information") : t("Поиск", "Search")}>{#if m.ntp}<i class="y">Я</i>{:else}<Icon name="lock-simple" />{/if}</button>
      <button class="su" onclick={() => m.focus()}>{#if m.ntp}<span class="ph">{t("Введите запрос или адрес", "Enter a search or address")}</span>{:else}<b>{m.host || m.addr()}</b><span>{m.title()}</span>{/if}</button>
      {#if m.page}<button class="si" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>{:else}<button class="si" onclick={() => { first = ""; m.show("ask"); }} aria-label={t("Спросить Алису", "Ask Alice")}><Icon name="chat-circle-dots" /></button>{/if}
      {#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}</div>
    <nav><button class="ib" disabled={!m.page} onclick={() => m.show("share")} aria-label={t("Поделиться", "Share")}><Icon name="share-network" /></button><button class="ib" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button><button class="al" onclick={() => { first = ""; m.show("ask"); }} aria-label={t("Алиса", "Alice")}>{@render orb(42)}</button><button class="ib" onclick={() => { m.clear(); m.tabs = true; }} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button><button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="list" /></button></nav>
  </div>

  {#if m.tabs}<div class="view tabs"><header class="vh"><h1>{inc ? t("Инкогнито", "Incognito") : t("Вкладки", "Tabs")}</h1><button class="btn txt" onclick={() => { m.closeAll(); m.tabs = true; }}>{t("Закрыть все", "Close all")}</button></header><div class="vb"><TabGrid {m} {dark} /></div>
    <footer><div class="seg"><button class:on={!inc} aria-pressed={!inc} onclick={() => { if (inc) m.normal(); m.tabs = true; }}>{t("Обычные", "Regular")}</button><button class:on={inc} aria-pressed={inc} onclick={() => { if (!inc) m.private(false); m.tabs = true; }}>{t("Инкогнито", "Incognito")}</button></div><button class="nw" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button></footer></div>{/if}
  {#if m.menu}<Grid {m} items={menu} per={8}>{#snippet head()}<div class="mh"><button onclick={() => m.open("settings")}><span class="av">Я</span><span><b>{t("Мой браузер", "My browser")}</b><small>{t(`Закладок: ${sim.bookmarks.length}, заблокировано рекламы: ${p.v.blocked}`, `${sim.bookmarks.length} bookmarks, ${p.v.blocked} ads blocked`)}</small></span><Icon name="caret-right" /></button></div>{/snippet}</Grid>{/if}
  {#if m.edit !== null}<Omni {m} bottom placeholder={t("Введите запрос или адрес", "Enter a search or address")} {command}>{#snippet lead()}<i class="y sm">Я</i>{/snippet}{#snippet trail()}<button type="button" class="ib" onclick={() => { first = ""; m.show("ask"); }} aria-label={t("Алиса", "Alice")}>{@render orb(28)}</button>{/snippet}</Omni>{/if}

  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />
  {:else if m.view === "ext"}<div class="view"><header class="vh"><button class="ib" onclick={() => m.pop()} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button><h1>{t("Расширения", "Extensions")}</h1></header><div class="vb">{#each EXT as e (e[0])}<button class="row" class:on={ext[e[0]]} role="switch" aria-checked={!!ext[e[0]]} onclick={() => p.patch({ ext: { ...ext, [e[0]]: !ext[e[0]] } })}><span class="ei" style:background={e[2]}><Icon name={e[1]} /></span><span class="rt"><span>{t(e[3], e[4])}</span><small>{t(e[5], e[6])}</small></span><i class="sw"></i></button>{/each}{#if m.web}<button class="btn pri ce" onclick={() => m.clear()}>{t("Посмотреть на страницу", "See the page")}</button>{/if}</div></div>{/if}

  {#if m.sheet === "ask"}<Sheet {m} tall pad={false}><Ask {m} name={t("Алиса", "Alice")} {first} command={(q) => (/(погод|weather)/i.test(q) ? { text: t(`На льдине ${deg} градусов, ветер северный, возможны пингвины.`, `It is ${deg} degrees on the floe, north wind, chance of penguins.`) } : skill(q))} hello={t("Привет, я Алиса. Перескажу страницу, отвечу по энциклопедии, посчитаю и открою сайт.", "Hi, I'm Alice. I can retell the page, answer from the encyclopedia, do sums and open sites.")} ideas={[["Открой новости", "Open news"], ["Включи тёмную тему", "Turn on the dark theme"], ["Когда вышел Яндекс Браузер?", "When did Yandex Browser come out?"], ["Подбрось монетку", "Flip a coin"]]}>{#snippet glyph()}{@render orb(40)}{/snippet}</Ask></Sheet>
  {:else if m.sheet === "fact"}<Sheet {m} title={t("Быстрый ответ", "Quick answer")}><p class="fact an-text">{line}</p><div class="fa"><button class="btn" onclick={() => m.copy(line, t("Ответ скопирован", "Answer copied"))}><Icon name="copy" />{t("Копировать", "Copy")}</button><button class="btn" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Новый запрос", "New search")}</button></div></Sheet>
  {:else if m.sheet === "protect"}<Sheet {m} title={m.host || t("Защита", "Protect")}><div class="row"><span class="ri ok"><Icon name="shield-check" /></span><span class="rt"><span>{p.v.protect ? t("Сайт проверен, угроз нет", "Site checked, no threats") : t("Проверка выключена", "Checking is off")}</span><small>{t("Соединение защищено", "The connection is secure")}</small></span></div>
      <button class="row" class:on={p.v.protect} role="switch" aria-checked={p.v.protect} onclick={() => p.patch({ protect: !p.v.protect })}><span class="ri"><Icon name="shield" /></span><span class="rt"><span>{t("Защита Protect", "Protect")}</span></span><i class="sw"></i></button>
      <button class="row" class:on={ext.adg} role="switch" aria-checked={ext.adg} onclick={() => p.patch({ ext: { ...ext, adg: !ext.adg } })}><span class="ri"><Icon name="prohibit" /></span><span class="rt"><span>{t("Блокировать рекламу", "Block ads")}</span><small>{t(`На этой странице: ${perPage}, всего: ${p.v.blocked}`, `On this page: ${perPage}, total: ${p.v.blocked}`)}</small></span><i class="sw"></i></button></Sheet>
  {:else if m.sheet === "tr"}<Sheet {m} title={t("Переводчик", "Translate")}><p class="trn">{t("Откройте страницу сразу на другом языке:", "Open a page straight in the other language:")}</p>{#each [["news.ice/", "newspaper"], ["wiki.ice/", "book-open"], ["penguin.ice/", "house"]] as [u, ic] (u)}<button class="row" onclick={() => { m.sheet = null; sim.pageLang = other; m.go(u); }}><span class="ri"><Icon name={ic} /></span><span class="rt"><span>{m.pageName(u)}</span><small>{other === "en" ? t("на английском", "in English") : t("на русском", "in Russian")}</small></span></button>{/each}
      <form class="trf" onsubmit={(e) => { e.preventDefault(); if (trq.trim()) { m.sheet = null; sim.pageLang = other; m.go(trq); } }}><input bind:value={trq} placeholder={t("Или адрес страницы", "Or a page address")} aria-label={t("Адрес страницы", "Page address")} /><button class="btn pri" disabled={!trq.trim()}>{t("Перевести", "Translate")}</button></form></Sheet>{/if}
  <Common {m} lift={124} />
</div>

<style>
  .ya { --a-font: "YS Text", "AN Inter", system-ui, sans-serif; --a-bg: #fff; --a-surf: #f2f3f6; --a-surf2: #e5e7ec; --a-pop: #fff; --a-ink: #18191c; --a-mut: #777b85; --a-line: #e4e6eb; --a-acc: #7a4dff; --a-field: #f0f1f4; --a-page: #fff; --bar: #fff; --gm-r: 18px; --a-sheet-r: 28px; --a-dlg-r: 26px; --tc-r: 20px; --a-sn: #23242a; --a-sn-acc: #c5b3ff; --st-line: 1px solid var(--a-line); --ask-grad: transparent; --ask-acc: #7a4dff; --a-om-r: 18px; }
  .ya.dark { --a-bg: #17181b; --a-surf: #25272c; --a-surf2: #363941; --a-pop: #22242a; --a-ink: #f3f4f6; --a-mut: #9ba0ab; --a-line: #33363d; --a-acc: #a78bff; --a-onacc: #1a0f3d; --a-field: #2c2e35; --a-page: #17181b; --bar: #1d1f23; --a-hi: rgba(255, 255, 255, .1); } .ya.inc { --bar: #26262b; --a-bg: #1b1b1f; }
  .orb { display: block; border-radius: 50%; background: radial-gradient(circle at 32% 26%, #ffd7f2 0 8%, transparent 34%), radial-gradient(circle at 72% 78%, #3d6bff, transparent 58%), radial-gradient(circle at 24% 72%, #ff5fb0, transparent 56%), #8a3ffc; box-shadow: inset 0 0 10px rgba(255, 255, 255, .5), 0 4px 16px -4px rgba(138, 63, 252, .7); }
  .sbp { flex: none; height: var(--sb); background: var(--a-page); } .y { flex: none; width: 26px; height: 26px; border-radius: 50%; background: #fc3f1d; color: #fff; display: grid; place-items: center; font: 700 16px/1 var(--a-font); font-style: normal; } .y.sm { margin-right: 10px; }
  .bot { flex: none; position: relative; z-index: 6; padding: 8px 10px var(--nb); background: var(--bar); box-shadow: 0 -1px 0 var(--a-line); transition: margin-bottom .2s; } .bot.off { margin-bottom: calc(-118px - var(--nb)); } .photo .bot { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(22, 30, 52, .5); backdrop-filter: blur(26px) saturate(1.5); border-radius: 28px 28px 0 0; box-shadow: none; color: #fff; padding-top: 12px; }
  .sl { position: relative; display: flex; align-items: center; height: 50px; border-radius: 18px; background: var(--a-field); overflow: hidden; } .photo .sl { background: #fff; color: #18191c; box-shadow: 0 8px 26px -10px rgba(0, 0, 0, .5); } .photo.dark .sl { background: #2c2e35; color: #f3f4f6; } .si { flex: none; width: 46px; height: 50px; border: 0; background: transparent; display: grid; place-items: center; font-size: 20px !important; } .su { flex: 1; min-width: 0; height: 50px; border: 0; padding: 0; background: transparent; display: flex; align-items: center; gap: 8px; text-align: left; font-size: 16px !important; } .su b { flex: none; font-weight: 600; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .su span { min-width: 0; color: var(--a-mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, #fc3f1d, #8a3ffc); transition: width .12s; }
  nav { display: flex; justify-content: space-around; align-items: center; height: 60px; } nav .ib { width: 54px; font-size: 24px; } .al { width: 58px; height: 56px; border: 0; background: transparent; display: grid; place-items: center; } .al:active .orb { transform: scale(.9); } .qc { padding: 0 0 10px; margin: 0 -10px; padding-left: 12px; } .qc .chip { background: color-mix(in srgb, var(--a-pop) 88%, transparent); color: var(--a-ink); border: 0; border-radius: 14px; } .qc .chip :global(svg) { color: var(--a-acc); font-size: 18px; }
  .nt { flex: 1; min-height: 0; overflow: auto; padding: calc(var(--sb) + 8px) 16px 24px; } .photo .nt { padding-bottom: calc(var(--nb) + 190px); color: #fff; } .inc .nt { background: #1b1b1f; } .hd { display: flex; align-items: center; } .hd > span { flex: 1; } .wx { display: flex; align-items: center; gap: 7px; min-height: 44px; border: 0; padding: 0 14px 0 4px; background: transparent; font-size: 15px !important; } .wx b { font-size: 22px; font-weight: 600; } .wx :global(svg) { font-size: 22px; } .av { flex: none; width: 40px; height: 40px; border: 0; border-radius: 50%; background: #fc3f1d; color: #fff !important; font-weight: 700 !important; font-size: 18px !important; display: grid; place-items: center; box-shadow: 0 0 0 2px rgba(255, 255, 255, .9); }
  .tb { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px 4px; margin: 64px 0 18px; } .tb button { border: 0; padding: 0; background: transparent; display: grid; justify-items: center; gap: 8px; min-width: 0; } .tb button > span { position: relative; display: grid; } .tb :global(.fv) { border-radius: 20px; box-shadow: 0 8px 22px -10px rgba(0, 0, 0, .5); } .tb small { max-width: 100%; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .photo .tb small { text-shadow: 0 1px 6px rgba(0, 0, 0, .5); } .pl { width: 62px; height: 62px; place-items: center; border-radius: 20px; background: rgba(255, 255, 255, .32); font-size: 24px; backdrop-filter: blur(10px); } .ya:not(.photo) .pl { background: var(--a-surf2); } .tb em { position: absolute; right: -6px; top: -6px; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: #18191c; color: #fff; font-size: 12px; } .wob > span { animation: wb .28s infinite alternate; } @keyframes wb { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
  .edb { display: block; margin: 0 auto 26px; min-height: 40px; padding: 0 18px; border: 0; border-radius: 20px; background: rgba(0, 0, 0, .22); font-size: 14px !important; } .ya:not(.photo) .edb { background: var(--a-surf2); } .fw { margin: 0 -8px; padding: 16px 10px; border-radius: 26px; background: var(--a-bg); color: var(--a-ink); } .fw > b { display: block; padding: 0 8px 12px; font-size: 19px; font-weight: 600; }
  .ih { display: grid; justify-items: center; gap: 12px; padding: 90px 16px 0; text-align: center; color: var(--a-ink); } .ih span { font-size: 64px; color: #a78bff; display: grid; } .ih h2 { margin: 0; font: 600 23px/1.2 var(--a-font); } .ih p { margin: 0 0 10px; line-height: 1.5; color: var(--a-mut); }
  .tabs { --a-view: #eceef2; z-index: 45; } .dark .tabs { --a-view: #111215; } .tabs .vh { padding-left: 14px; } footer { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 8px 16px calc(var(--nb) + 8px); } .seg { display: flex; padding: 4px; border-radius: 24px; background: var(--a-surf2); } .seg button { min-height: 40px; padding: 0 18px; border: 0; border-radius: 20px; background: transparent; } .seg .on { background: var(--a-pop); font-weight: 600; } .nw { width: 56px; height: 56px; border: 0; border-radius: 20px; background: #fc3f1d; color: #fff !important; display: grid; place-items: center; font-size: 24px !important; } .tabs .vb { padding-bottom: 4px; }
  .mh { padding: 2px 14px 6px; } .mh button { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 8px 14px; border: 0; border-radius: 20px; background: var(--a-surf); text-align: left; } .mh button > span:nth-child(2) { flex: 1; display: grid; } .mh b { font-weight: 600; } .mh small { color: var(--a-mut); }
  .ei { flex: none; width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; color: #fff; font-size: 24px; } .ce { display: flex; margin: 18px auto; } .ok { color: #1f9d57 !important; } .fact { margin: 8px 8px 18px; font-size: 30px; font-weight: 600; overflow-wrap: anywhere; } .fa { display: flex; gap: 10px; } .fa .btn { flex: 1; } .trn { margin: 0 10px 6px; color: var(--a-mut); } .trf { display: flex; gap: 8px; padding: 10px 6px 0; } .trf input { flex: 1; min-width: 0; height: 46px; padding: 0 16px; border: 0; outline: 0; border-radius: 16px; background: var(--a-surf); }
</style>
