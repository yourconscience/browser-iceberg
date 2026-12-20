<!--
  The internal pages of a Chromium browser, rendered in the window: settings, about, history,
  downloads, bookmarks, extensions, flags and version. Everything on them works on local state.
  Look comes from --ip-* variables the skin sets (bg, card, ink, muted, line, accent, nav-hi).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { display } from "$lib/sim.svelte";
  import { field } from "$lib/catalog";
  import type { Cr } from "./kit.svelte";
  import { ACCENTS, simDate, allExts, siteName } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface NavExtra { id: string; icon: string; label: string }
  interface Props {
    cr: Cr;
    page: string;
    /** Settings sections a browser adds (rendered after the standard ones). */
    extraSettings?: Snippet<[string]>;
    extraNav?: NavExtra[];
    /** Text under the product name on the About page. */
    aboutNote?: string;
    /** The OS line of chrome://version and the About page. */
    os?: string;
    compact?: boolean;
  }
  let { cr, page, extraSettings, extraNav = [], aboutNote, os, compact = false }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const loc = $derived(cr.ru ? "ru-RU" : "en-GB");

  let q = $state("");
  let main = $state<HTMLDivElement>();
  let navOpen = $state(false);
  $effect(() => { page; q = ""; sel = new Set(); rowMenu = null; navOpen = false; });
  const vis = (...words: string[]) => !q || words.some((w) => w.toLowerCase().includes(q.toLowerCase()));

  // ---------- settings ----------
  const NAV = $derived([
    ...(cr.cfg.google ? [{ id: "you", icon: "user-circle", label: t("Я и Google", "You and Google") }] : [{ id: "you", icon: "user-circle", label: t("Профиль", "Profile") }]),
    { id: "privacy", icon: "shield-check", label: t("Конфиденциальность и безопасность", "Privacy and security") },
    { id: "appearance", icon: "palette", label: t("Внешний вид", "Appearance") },
    { id: "search", icon: "magnifying-glass", label: t("Поисковая система", "Search engine") },
    { id: "default", icon: "browser", label: t("Браузер по умолчанию", "Default browser") },
    { id: "startup", icon: "power", label: t("Запуск", "On startup") },
    ...extraNav,
    { id: "languages", icon: "translate", label: t("Языки", "Languages") },
    { id: "downloads", icon: "download-simple", label: t("Скачанные файлы", "Downloads") },
    { id: "reset", icon: "arrow-counter-clockwise", label: t("Сброс настроек", "Reset settings") },
  ]);
  let navOn = $state("you");
  function jump(id: string) {
    navOn = id;
    navOpen = false;
    q = "";
    queueMicrotask(() => main?.querySelector("#crs-" + id)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
  let checking = $state(true);
  $effect(() => { if (page === "help") { checking = true; const id = setTimeout(() => (checking = false), 1300); return () => clearTimeout(id); } });

  // ---------- history ----------
  let sel = $state(new Set<string>());
  let rowMenu = $state<string | null>(null);
  const hist = $derived([...sim.visits].reverse().filter((v) => vis(v.title, v.url)));
  const day = (at: number) => simDate(at, sim.year).toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = (at: number) => new Date(at).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  function groupByDay<T extends { at: number }>(list: T[]) {
    const out: { day: string; items: T[] }[] = [];
    for (const it of list) { const d = day(it.at); const g = out[out.length - 1]; if (g && g.day === d) g.items.push(it); else out.push({ day: d, items: [it] }); }
    return out;
  }
  const today = $derived(day(Date.now()));
  function removeVisits(urls: Set<string>) { sim.visits = sim.visits.filter((v) => !urls.has(v.url)); sel = new Set(); }
  function toggleSel(u: string) { const s = new Set(sel); if (s.has(u)) s.delete(u); else s.add(u); sel = s; }

  // ---------- bookmarks ----------
  const bms = $derived(sim.bookmarks.filter((b) => vis(b.title, b.url)));
  let folder = $state<"bar" | "other">("bar");
  function editBm(url: string, title: string) {
    sim.prompt(t("Название", "Name"), title, (v) => v.trim() && cr.renameBookmark(url, v.trim()), { title: t("Изменить закладку", "Edit bookmark") });
  }
  function addBm() {
    sim.prompt(t("Адрес (URL)", "URL"), "", (v) => {
      const u = v.trim();
      if (!u) return;
      const n = u.replace(/^[a-z]+:\/\//i, "").replace(/^www\./, "");
      const url = n.includes("/") ? n : n + "/";
      cr.setBookmarks([...sim.bookmarks.filter((b) => b.url !== url), { url, title: siteName(url, cr.ru) }]);
    }, { title: t("Добавить закладку", "Add bookmark") });
  }
  function exportBm() {
    const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${sim.bookmarks.map((b) => `  <DT><A HREF="http://${b.url}">${b.title}</A>`).join("\n")}\n</DL><p>\n`;
    const name = `bookmarks_${new Date().toISOString().slice(5, 10).replace("-", "_")}_${sim.year}.html`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    cr.addDownload({ name, url: "about:bookmarks", size: `${(html.length / 1024).toFixed(1)} KB`, kind: "html" });
    cr.flash(t("Закладки экспортированы", "Bookmarks exported"));
  }

  // ---------- downloads ----------
  const dls = $derived(cr.downloads.filter((d) => vis(d.name, d.url)));
  const dlIcon = (k: string) => ({ html: "file-text", pdf: "file", video: "video-camera", crx: "puzzle-piece" })[k] ?? "file";

  // ---------- extensions ----------
  const exts = $derived(allExts(cr).filter((e) => cr.ext[e.id] && !cr.ext[e.id].gone && vis(e.name[0], e.name[1])));
  let details = $state<string | null>(null);
  const extId = (id: string) => (id + "abcdefghijklmnop").replace(/[^a-p]/g, "a").repeat(3).slice(0, 32);
  function install(id: string) { cr.setExt(id, { on: true, pin: true, gone: false }); cr.flash(t("Расширение установлено", "Extension installed")); }

  // ---------- flags ----------
  let flagTab = $state<"a" | "u">("a");
  const flags = $derived((cr.cfg.flags ?? []).filter((f) => vis(f.title, f.desc, f.id)));

  const cmdline = $derived(["chromium", ...Object.entries(cr.flags).map(([k, v]) => `--${k}${v === "Enabled" ? "" : "=" + v}`)].join(" "));
</script>

<div class="ip" class:compact data-page={page}>
  {#if page === "settings"}
    <header class="bar">
      {#if compact}<button class="ib" onclick={() => (navOpen = !navOpen)} aria-label={t("Меню", "Menu")}><Icon name="list" size="20px" /></button>{/if}
      <h1>{t("Настройки", "Settings")}</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder={t("Поиск настроек", "Search settings")} aria-label={t("Поиск настроек", "Search settings")} />
        {#if q}<button class="ib sm" onclick={() => (q = "")} aria-label={t("Очистить", "Clear")}><Icon name="x" size="14px" /></button>{/if}</label>
    </header>
    <div class="body">
      <nav class="nav" class:open={navOpen}>
        {#each NAV as n (n.id)}
          <button class:on={navOn === n.id} onclick={() => jump(n.id)}><Icon name={n.icon} size="20px" /><span>{n.label}</span></button>
        {/each}
        <hr />
        {#if cr.cfg.pages.includes("extensions")}
          <button onclick={() => cr.open("extensions")}><Icon name="puzzle-piece" size="20px" /><span>{t("Расширения", "Extensions")}</span><Icon name="arrow-square-out" size="14px" /></button>
        {/if}
        <button onclick={() => cr.open("help")}><Icon name="info" size="20px" /><span>{t(`О браузере ${cr.cfg.short}`, `About ${cr.cfg.short}`)}</span></button>
      </nav>
      <div class="main" bind:this={main}>
        {#if vis(t("профиль имя цвет", "profile name colour"), t("Я и Google", "You and Google"))}
          <section id="crs-you">
            <h2>{cr.cfg.google ? t("Я и Google", "You and Google") : t("Профиль", "Profile")}</h2>
            <div class="card">
              <div class="row hero">
                <span class="av" style:background={cr.profile.color}>{cr.profile.name.slice(0, 1).toUpperCase()}</span>
                <div class="grow"><b>{cr.profile.name}</b><small>{cr.cfg.google ? t("Вход не выполнен", "Not signed in") : t("Локальный профиль", "Local profile")}</small></div>
                <button class="btn" onclick={() => sim.prompt(t("Имя профиля", "Profile name"), cr.profile.name, (v) => v.trim() && cr.setProfile({ name: v.trim() }), { title: t("Настройка профиля", "Customize profile") })}>{t("Изменить имя", "Rename")}</button>
              </div>
              <div class="row"><div class="grow"><b>{t("Цвет профиля", "Profile colour")}</b></div>
                <div class="chips">{#each ACCENTS as a (a.c)}<button class="chipc" class:on={cr.profile.color === a.c} style:--c={a.c} onclick={() => cr.setProfile({ color: a.c })} aria-label={cr.tt(a.n)} title={cr.tt(a.n)}></button>{/each}</div>
              </div>
            </div>
          </section>
        {/if}

        {#if vis(t("конфиденциальность удалить данные cookie безопасный просмотр", "privacy delete browsing data cookies safe browsing security"))}
          <section id="crs-privacy">
            <h2>{t("Конфиденциальность и безопасность", "Privacy and security")}</h2>
            <div class="card">
              <button class="row link" onclick={() => (cr.clearing = true)}><Icon name="trash" size="20px" /><div class="grow"><b>{t("Удалить данные о работе в браузере", "Delete browsing data")}</b><small>{t("Удалить историю, файлы cookie, кеш и многое другое", "Delete history, cookies, cache, and more")}</small></div><Icon name="caret-right" size="16px" /></button>
              <label class="row"><Icon name="fingerprint" size="20px" /><div class="grow"><b>{t("Блокировать сторонние файлы cookie", "Block third-party cookies")}</b><small>{cr.set.cookies3p ? t("Сайты не могут использовать ваши данные на других сайтах", "Sites can't use your activity across other sites") : t("Сторонние файлы cookie разрешены", "Third-party cookies are allowed")}</small></div>
                <input type="checkbox" class="tg" checked={cr.set.cookies3p} onchange={(e) => cr.save("cookies3p", (e.target as HTMLInputElement).checked)} /></label>
              {#if cr.cfg.google}
                <div class="row col"><div class="grow"><b>{t("Безопасный просмотр", "Safe Browsing")}</b><small>{t("Защита от опасных сайтов, скачиваний и расширений", "Protection from dangerous sites, downloads and extensions")}</small></div>
                  <div class="radios">
                    {#each [["enhanced", t("Улучшенная защита", "Enhanced protection")], ["standard", t("Стандартная защита", "Standard protection")], ["off", t("Защита отключена", "No protection")]] as [v, l] (v)}
                      <label><input type="radio" name="safe" checked={cr.set.safe === v} onchange={() => cr.save("safe", v)} />{l}</label>
                    {/each}
                  </div>
                </div>
              {/if}
            </div>
          </section>
        {/if}

        {#if vis(t("внешний вид тема режим цвет кнопка главная панель закладок масштаб", "appearance theme mode colour home button bookmarks bar zoom"))}
          <section id="crs-appearance">
            <h2>{t("Внешний вид", "Appearance")}</h2>
            <div class="card">
              {#if !cr.cfg.noDark}
              <div class="row"><div class="grow"><b>{t("Режим", "Mode")}</b></div>
                <div class="seg" role="radiogroup">
                  {#each [["light", t("Светлый", "Light"), "sun"], ["dark", t("Тёмный", "Dark"), "moon"], ["device", t("Как в системе", "Device"), "desktop"]] as [v, l, ic] (v)}
                    <button class:on={cr.set.mode === v} role="radio" aria-checked={cr.set.mode === v} onclick={() => cr.save("mode", v)}><Icon name={ic} size="16px" />{l}</button>
                  {/each}
                </div>
              </div>
              {/if}
              <div class="row"><div class="grow"><b>{t("Цвет темы", "Theme colour")}</b><small>{cr.set.accent ? t("Выбран свой цвет", "Custom colour") : t("По умолчанию", "Default")}</small></div>
                <div class="chips">
                  <button class="chipc def" class:on={!cr.set.accent} onclick={() => cr.save("accent", null)} aria-label={t("По умолчанию", "Default")} title={t("По умолчанию", "Default")}></button>
                  {#each ACCENTS as a (a.c)}<button class="chipc" class:on={cr.set.accent === a.c} style:--c={a.c} onclick={() => cr.save("accent", a.c)} aria-label={cr.tt(a.n)} title={cr.tt(a.n)}></button>{/each}
                </div>
              </div>
              <label class="row"><div class="grow"><b>{t("Показывать кнопку «Главная страница»", "Show home button")}</b><small>{cr.set.homeUrl === "newtab" ? t("Страница быстрого доступа", "New Tab page") : display(cr.set.homeUrl, true)}</small></div>
                <input type="checkbox" class="tg" checked={cr.set.homeBtn} onchange={(e) => cr.save("homeBtn", (e.target as HTMLInputElement).checked)} /></label>
              {#if cr.set.homeBtn}
                <div class="row sub radios">
                  <label><input type="radio" name="home" checked={cr.set.homeUrl === "newtab"} onchange={() => cr.save("homeUrl", "newtab")} />{t("Страница быстрого доступа", "New Tab page")}</label>
                  <label><input type="radio" name="home" checked={cr.set.homeUrl !== "newtab"} onchange={() => cr.save("homeUrl", "home.ice/")} />
                    <input class="fld" value={cr.set.homeUrl === "newtab" ? "" : display(cr.set.homeUrl, true)} placeholder={t("Введите адрес", "Enter custom web address")}
                      onchange={(e) => { const v = (e.target as HTMLInputElement).value.trim().replace(/^[a-z]+:\/\//i, ""); if (v) cr.save("homeUrl", v.includes("/") ? v : v + "/"); }} /></label>
                </div>
              {/if}
              <label class="row"><div class="grow"><b>{t("Показывать панель закладок", "Show bookmarks bar")}</b></div>
                <input type="checkbox" class="tg" checked={cr.set.bar} onchange={(e) => cr.save("bar", (e.target as HTMLInputElement).checked)} /></label>
              <div class="row"><div class="grow"><b>{t("Масштаб страницы", "Page zoom")}</b></div>
                <select class="sel" value={String(cr.set.zoom)} onchange={(e) => cr.save("zoom", +(e.target as HTMLSelectElement).value)}>
                  {#each [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75] as z (z)}<option value={String(z)}>{Math.round(z * 100)}%</option>{/each}
                </select>
              </div>
            </div>
          </section>
        {/if}

        {#if vis(t("поисковая система поиск", "search engine"))}
          <section id="crs-search">
            <h2>{t("Поисковая система", "Search engine")}</h2>
            <div class="card">
              <div class="row"><div class="grow"><b>{t("Поисковая система в адресной строке", "Search engine used in the address bar")}</b><small>{t("Поиск из адресной строки и со страницы быстрого доступа", "Searches from the address bar and the New Tab page")}</small></div>
                <select class="sel" value={cr.set.engine} onchange={(e) => cr.save("engine", (e.target as HTMLSelectElement).value)}>
                  <option value="icepick">{cr.tt(cr.cfg.engine ?? ["Ледоруб", "Icepick"])}</option>
                  <option value="wiki">{t("Энциклопедия Льдины", "Floe Encyclopedia")}</option>
                </select>
              </div>
            </div>
          </section>
        {/if}

        {#if vis(t("браузер по умолчанию", "default browser"))}
          <section id="crs-default">
            <h2>{t("Браузер по умолчанию", "Default browser")}</h2>
            <div class="card">
              <div class="row"><div class="grow"><b>{cr.set.isDefault ? t(`${cr.cfg.short} используется по умолчанию`, `${cr.cfg.short} is your default browser`) : t("Браузер по умолчанию", "Default browser")}</b>
                {#if !cr.set.isDefault}<small>{t(`Сделать ${cr.cfg.short} браузером по умолчанию`, `Make ${cr.cfg.short} the default browser`)}</small>{/if}</div>
                {#if !cr.set.isDefault}<button class="btn" onclick={() => cr.save("isDefault", true)}>{t("Использовать по умолчанию", "Make default")}</button>{:else}<Icon name="check-circle" size="22px" />{/if}
              </div>
            </div>
          </section>
        {/if}

        {#if vis(t("запуск при запуске открывать", "startup on startup open"))}
          <section id="crs-startup">
            <h2>{t("Запуск", "On startup")}</h2>
            <div class="card">
              <div class="row col radios">
                <label><input type="radio" name="st" checked={cr.set.startup === "ntp"} onchange={() => cr.save("startup", "ntp")} />{t("Открывать страницу быстрого доступа", "Open the New Tab page")}</label>
                <label><input type="radio" name="st" checked={cr.set.startup === "continue"} onchange={() => { cr.save("startup", "continue"); cr.rememberTabs(); }} />{t("Восстанавливать вкладки предыдущего сеанса", "Continue where you left off")}</label>
                <label><input type="radio" name="st" checked={cr.set.startup === "page"} onchange={() => cr.save("startup", "page")} />{t("Открывать заданные страницы", "Open a specific page or set of pages")}</label>
                {#if cr.set.startup === "page"}
                  <input class="fld wide" value={display(cr.set.startupUrl, true)} aria-label="URL" onchange={(e) => { const v = (e.target as HTMLInputElement).value.trim().replace(/^[a-z]+:\/\//i, ""); if (v) cr.save("startupUrl", v.includes("/") ? v : v + "/"); }} />
                  <small>{t("Откроется при следующем запуске", "Opens the next time the browser starts")}</small>
                {/if}
              </div>
            </div>
          </section>
        {/if}

        {#if extraSettings}{@render extraSettings(q)}{/if}

        {#if vis(t("языки перевод", "languages translate"))}
          <section id="crs-languages">
            <h2>{t("Языки", "Languages")}</h2>
            <div class="card">
              <div class="row col"><div class="grow"><b>{t("Предпочтительные языки", "Preferred languages")}</b></div>
                <ol class="langs">{#each sim.lang === "ru" ? [t("Русский", "Russian"), t("Английский", "English")] : [t("Английский", "English"), t("Русский", "Russian")] as l, i (l)}<li><span>{i + 1}.</span>{l}</li>{/each}</ol>
              </div>
              {#if cr.cfg.ruUi}
                <div class="row"><div class="grow"><b>{t("Язык интерфейса", "Interface language")}</b></div>
                  <select class="sel" value={cr.set.ui ?? (cr.cfg.ruUi ? "ru" : sim.lang)} onchange={(e) => cr.save("ui", (e.target as HTMLSelectElement).value)}>
                    <option value="ru">Русский</option><option value="en">English</option>
                  </select>
                </div>
              {/if}
              {#if cr.cfg.translate}
                <label class="row"><div class="grow"><b>{t("Предлагать перевод страниц", "Offer to translate pages")}</b><small>{t("Значок перевода в адресной строке", "The translate icon in the address bar")}</small></div>
                  <input type="checkbox" class="tg" checked={cr.set.translate} onchange={(e) => cr.save("translate", (e.target as HTMLInputElement).checked)} /></label>
              {/if}
            </div>
          </section>
        {/if}

        {#if vis(t("скачанные файлы загрузки сохранять", "downloads save location ask"))}
          <section id="crs-downloads">
            <h2>{t("Скачанные файлы", "Downloads")}</h2>
            <div class="card">
              <div class="row"><div class="grow"><b>{t("Папка", "Location")}</b><small>{t("Загрузки", "Downloads")}</small></div></div>
              <label class="row"><div class="grow"><b>{t("Всегда указывать место для скачивания", "Ask where to save each file before downloading")}</b></div>
                <input type="checkbox" class="tg" checked={cr.set.askSave} onchange={(e) => cr.save("askSave", (e.target as HTMLInputElement).checked)} /></label>
            </div>
          </section>
        {/if}

        {#if vis(t("сброс восстановить", "reset restore"))}
          <section id="crs-reset">
            <h2>{t("Сброс настроек", "Reset settings")}</h2>
            <div class="card">
              <button class="row link" onclick={() => sim.confirm(t("Будут сброшены тема, главная страница, страница запуска, поисковая система и другие настройки.", "This resets your theme, home page, startup page, search engine and other settings."), () => { cr.resetSettings(); cr.flash(t("Настройки сброшены", "Settings reset")); }, { title: t("Сбросить настройки?", "Reset settings?") })}>
                <div class="grow"><b>{t("Восстановление настроек по умолчанию", "Restore settings to their original defaults")}</b></div><Icon name="caret-right" size="16px" /></button>
            </div>
          </section>
        {/if}
      </div>
    </div>

  {:else if page === "help"}
    <header class="bar"><h1>{t(`О браузере ${cr.cfg.short}`, `About ${cr.cfg.short}`)}</h1></header>
    <div class="body one">
      <div class="main">
        <div class="card about">
          <div class="row hero big">
            <span class="logo">{@html mark(sim.b)}</span>
            <div class="grow"><b class="prod">{cr.cfg.product}</b>
              {#if checking}<small class="chk"><span class="spin"></span>{t("Проверка обновлений...", "Checking for updates...")}</small>
              {:else}<small class="chk ok"><Icon name="check-circle" size="18px" />{t(`Установлена последняя версия ${cr.cfg.short}`, `${cr.cfg.short} is up to date`)}</small>{/if}
              {#if aboutNote}<small>{aboutNote}</small>{/if}
            </div>
          </div>
          <button class="row link" onclick={() => sim.go("wiki.ice/" + sim.b.id)}><div class="grow"><b>{t(`Справка: ${cr.cfg.short}`, `Get help with ${cr.cfg.short}`)}</b></div><Icon name="arrow-square-out" size="16px" /></button>
          <button class="row link" onclick={() => sim.info()}><div class="grow"><b>{t("Карточка на айсберге браузеров", "Card on the Browser Iceberg")}</b></div><Icon name="arrow-square-out" size="16px" /></button>
          {#if cr.cfg.pages.includes("version")}<button class="row link" onclick={() => cr.open("version")}><div class="grow"><b>{cr.pageUrl("version")}</b></div><Icon name="caret-right" size="16px" /></button>{/if}
        </div>
        <p class="foot">{cr.cfg.product}<br />{t(`© ${sim.year} ${field(sim.b, "by", "ru")}. Все права защищены.`, `Copyright ${sim.year} ${field(sim.b, "by", "en")}. All rights reserved.`)}
          {#if os}<br />{os}{/if}
          {#if sim.b.id !== "chromium"}<br />{t("Создан на основе проекта Chromium с открытым исходным кодом.", "Made possible by the Chromium open source project.")}{/if}</p>
      </div>
    </div>

  {:else if page === "history"}
    <header class="bar">
      <h1>{t("История", "History")}</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder={t("Искать в истории", "Search history")} aria-label={t("Искать в истории", "Search history")} /></label>
    </header>
    {#if sel.size}
      <div class="selbar"><span>{t(`Выбрано: ${sel.size}`, `${sel.size} selected`)}</span><button class="btn flat" onclick={() => (sel = new Set())}>{t("Отмена", "Cancel")}</button><button class="btn" onclick={() => removeVisits(sel)}>{t("Удалить", "Delete")}</button></div>
    {/if}
    <div class="body">
      <nav class="nav">
        <button class="on"><Icon name="clock-counter-clockwise" size="20px" /><span>{t(`История ${cr.cfg.short}`, `${cr.cfg.short} history`)}</span></button>
        <button onclick={() => (cr.clearing = true)}><Icon name="trash" size="20px" /><span>{t("Удалить данные о работе в браузере", "Delete browsing data")}</span></button>
      </nav>
      <div class="main">
        {#each groupByDay(hist) as g (g.day)}
          <div class="card list">
            <h3>{g.day === today ? t("Сегодня", "Today") + " · " : ""}{g.day}</h3>
            {#each g.items as v (v.url)}
              <div class="li">
                <input type="checkbox" checked={sel.has(v.url)} onchange={() => toggleSel(v.url)} aria-label={v.title} />
                <span class="tm">{time(v.at)}</span>
                <CrFav {cr} url={v.url} />
                <button class="lk" onclick={() => sim.go(v.url)}><span class="tt">{v.title || display(v.url, true)}</span><span class="hs">{v.url.split("/")[0]}</span></button>
                <div class="mw">
                  <button class="ib" onclick={() => (rowMenu = rowMenu === v.url ? null : v.url)} aria-label={t("Действия", "Actions")}><Icon name="dots-three-vertical" size="18px" /></button>
                  {#if rowMenu === v.url}
                    <div class="pm">
                      <button onclick={() => { q = v.url.split("/")[0]; rowMenu = null; }}>{t("Другие страницы этого сайта", "More from this site")}</button>
                      <button onclick={() => removeVisits(new Set([v.url]))}>{t("Удалить из истории", "Remove from history")}</button>
                    </div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <p class="empty">{q ? t("Ничего не найдено", "No search results found") : t("Здесь появятся страницы, которые вы посетите", "Your browsing history appears here")}</p>
        {/each}
      </div>
    </div>

  {:else if page === "downloads"}
    <header class="bar">
      <h1>{t("Скачанные файлы", "Downloads")}</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder={t("Поиск в загрузках", "Search downloads")} aria-label={t("Поиск в загрузках", "Search downloads")} /></label>
      <button class="btn flat" disabled={!cr.downloads.length} onclick={() => cr.setDownloads([])}>{t("Очистить все", "Clear all")}</button>
    </header>
    <div class="body one">
      <div class="main narrow">
        {#each groupByDay(dls) as g (g.day)}
          <h3 class="dh">{g.day === today ? t("Сегодня", "Today") : g.day}</h3>
          {#each g.items as d (d.id)}
            <div class="card dl">
              <span class="fi"><Icon name={dlIcon(d.kind)} size="28px" /></span>
              <div class="grow">
                <button class="lk name" onclick={() => (d.url.startsWith("about:") ? cr.open(d.url.slice(6)) : sim.newTab(d.url))}>{d.name}</button>
                <small>{d.url.startsWith("about:") ? cr.pageUrl(d.url.slice(6)) : "http://" + d.url}</small>
                <small>{d.size} · {time(d.at)}</small>
              </div>
              <button class="ib" onclick={() => cr.setDownloads(cr.downloads.filter((x) => x.id !== d.id))} aria-label={t("Удалить из списка", "Remove from list")} title={t("Удалить из списка", "Remove from list")}><Icon name="x" size="18px" /></button>
            </div>
          {/each}
        {:else}
          <div class="empty big"><Icon name="download-simple" size="56px" /><p>{q ? t("Ничего не найдено", "No search results found") : t("Здесь будут показаны скачанные файлы", "Files you download appear here")}</p>
            {#if !q}<small>{t(`Сохраните страницу: ${cr.key("Ctrl+S")} или меню, «Сохранить страницу как»`, `Save a page: ${cr.key("Ctrl+S")}, or Save page as in the menu`)}</small>{/if}</div>
        {/each}
      </div>
    </div>

  {:else if page === "bookmarks"}
    <header class="bar">
      <h1>{t("Закладки", "Bookmarks")}</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder={t("Искать в закладках", "Search bookmarks")} aria-label={t("Искать в закладках", "Search bookmarks")} /></label>
      <div class="mw">
        <button class="ib" onclick={() => (rowMenu = rowMenu === "__top" ? null : "__top")} aria-label={t("Ещё", "More")}><Icon name="dots-three-vertical" size="20px" /></button>
        {#if rowMenu === "__top"}
          <div class="pm">
            <button onclick={() => { rowMenu = null; addBm(); }}>{t("Добавить закладку", "Add new bookmark")}</button>
            <button onclick={() => { rowMenu = null; exportBm(); }}>{t("Экспортировать закладки", "Export bookmarks")}</button>
          </div>
        {/if}
      </div>
    </header>
    <div class="body">
      <nav class="nav tree">
        <button class:on={folder === "bar"} onclick={() => (folder = "bar")}><Icon name="folder-open" size="20px" /><span>{t("Панель закладок", "Bookmarks bar")}</span></button>
        <button class:on={folder === "other"} onclick={() => (folder = "other")}><Icon name="folder" size="20px" /><span>{t("Другие закладки", "Other bookmarks")}</span></button>
      </nav>
      <div class="main">
        <div class="card list">
            {#each bms.filter((b) => q || cr.folderOf(b.url) === folder) as bm (bm.url)}
              <div class="li">
                <CrFav {cr} url={bm.url} />
                <button class="lk" ondblclick={() => sim.go(bm.url)} onclick={() => sim.go(bm.url)}><span class="tt">{bm.title}</span><span class="hs">{display(bm.url, true)}</span></button>
                <div class="mw">
                  <button class="ib" onclick={() => (rowMenu = rowMenu === bm.url ? null : bm.url)} aria-label={t("Действия", "Actions")}><Icon name="dots-three-vertical" size="18px" /></button>
                  {#if rowMenu === bm.url}
                    <div class="pm">
                      <button onclick={() => { rowMenu = null; editBm(bm.url, bm.title); }}>{t("Изменить", "Edit")}</button>
                      <button onclick={() => { rowMenu = null; navigator.clipboard?.writeText("http://" + bm.url).catch(() => {}); cr.flash(t("Ссылка скопирована", "URL copied")); }}>{t("Копировать URL", "Copy URL")}</button>
                      <button onclick={() => { rowMenu = null; sim.newTab(bm.url); }}>{t("Открыть в новой вкладке", "Open in new tab")}</button>
                      <button onclick={() => { rowMenu = null; cr.setFolder(bm.url, cr.folderOf(bm.url) === "bar" ? "other" : "bar"); }}>{cr.folderOf(bm.url) === "bar" ? t("В «Другие закладки»", "Move to Other bookmarks") : t("На панель закладок", "Move to Bookmarks bar")}</button>
                      <button onclick={() => { rowMenu = null; cr.setBookmarks(sim.bookmarks.filter((b) => b.url !== bm.url)); cr.flash(t("Закладка удалена", "Bookmark deleted")); }}>{t("Удалить", "Delete")}</button>
                    </div>
                  {/if}
                </div>
              </div>
            {:else}
              <p class="empty">{q ? t("Ничего не найдено", "No search results found") : folder === "other" ? t("Папка пуста. Переместите сюда закладку через её меню", "This folder is empty. Move a bookmark here from its menu") : t("Здесь пока нет закладок", "No bookmarks here yet")}</p>
            {/each}
        </div>
      </div>
    </div>

  {:else if page === "extensions"}
    <header class="bar">
      <h1>{t("Расширения", "Extensions")}</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder={t("Поиск расширений", "Search extensions")} aria-label={t("Поиск расширений", "Search extensions")} /></label>
      <label class="dev">{t("Режим разработчика", "Developer mode")}<input type="checkbox" class="tg" bind:checked={cr.extDev} /></label>
    </header>
    {#if cr.extDev}
      <div class="devbar">
        <button class="btn out" onclick={() => (cr.ext.hello && !cr.ext.hello.gone ? cr.flash(t("Расширение уже загружено", "Extension already loaded")) : install("hello"))}>{t("Загрузить распакованное расширение", "Load unpacked")}</button>
        <button class="btn out" onclick={() => sim.prompt(t("Корневой каталог расширения", "Extension root directory"), "C:\\Users\\User\\word-counter", (v) => { const n = (v.split(/[\\/]/).pop() || "extension") + ".crx"; cr.addDownload({ name: n, url: "about:extensions", size: "18.2 KB", kind: "crx" }); cr.flash(t(`Создан файл ${n}`, `Created ${n}`)); }, { title: t("Упаковать расширение", "Pack extension") })}>{t("Упаковать расширение", "Pack extension")}</button>
        <button class="btn out" onclick={() => cr.flash(t("Расширения обновлены", "Extensions updated"))}>{t("Обновить", "Update")}</button>
      </div>
    {/if}
    <div class="body one">
      <div class="main">
        {#if sim.b.id === "ungoogled" && !(cr.ext.cws && !cr.ext.cws.gone)}
          <button class="drop" onclick={() => install("cws")}><Icon name="upload-simple" size="28px" /><span>{t("Перетащите сюда файл .crx, чтобы установить расширение", "Drop a .crx file here to install it")}</span><small>chromium-web-store.crx</small></button>
        {/if}
        <div class="exts">
          {#each exts as e (e.id)}
            {@const st = cr.ext[e.id]}
            <div class="card ext">
              <div class="eh">
                <span class="ei" style:background={e.color}><Icon name={e.icon} size="24px" /></span>
                <div class="grow"><b>{cr.tt(e.name)} <small class="ver">1.0</small>{#if sim.b.id === "supermium"}<small class="mv">MV2</small>{/if}</b><small>{cr.tt(e.desc)}</small>
                  {#if cr.extDev}<small class="eid">ID: {extId(e.id)}</small>{/if}</div>
              </div>
              {#if details === e.id}
                <div class="ed">
                  <p>{t("Разрешения: чтение содержимого открытой страницы.", "Permissions: read the content of the open page.")}</p>
                  <label class="row"><div class="grow"><b>{t("Закрепить на панели инструментов", "Pin to toolbar")}</b></div><input type="checkbox" class="tg" checked={st.pin} onchange={(ev) => cr.setExt(e.id, { pin: (ev.target as HTMLInputElement).checked })} /></label>
                </div>
              {/if}
              <div class="ef">
                <button class="btn flat" onclick={() => (details = details === e.id ? null : e.id)}>{details === e.id ? t("Свернуть", "Less") : t("Подробнее", "Details")}</button>
                <button class="btn flat" onclick={() => sim.confirm(t(`Удалить расширение «${cr.tt(e.name)}»?`, `Remove "${cr.tt(e.name)}"?`), () => { cr.setExt(e.id, { gone: true }); if (e.id === "owl") cr.setOwl(false); }, { title: t("Удаление расширения", "Remove extension") })}>{t("Удалить", "Remove")}</button>
                <span class="grow"></span>
                <input type="checkbox" class="tg" checked={st.on} aria-label={t("Включить", "Enable")} onchange={(ev) => { const on = (ev.target as HTMLInputElement).checked; cr.setExt(e.id, { on }); if (e.id === "owl" && !on) cr.setOwl(false); }} />
              </div>
            </div>
          {:else}
            <p class="empty">{q ? t("Ничего не найдено", "No search results found") : t("Расширений нет", "No extensions installed")}</p>
          {/each}
        </div>
      </div>
    </div>

  {:else if page === "flags" && cr.cfg.flags}
    <header class="bar flagsbar">
      <h1>Experiments</h1>
      <label class="search"><Icon name="magnifying-glass" size="18px" /><input bind:value={q} placeholder="Search flags" aria-label="Search flags" /></label>
      <button class="btn flat" onclick={() => { cr.flagsNext = {}; }}>Reset all</button>
    </header>
    <div class="body one">
      <div class="main narrow">
        <div class="warn"><b>WARNING: EXPERIMENTAL FEATURES AHEAD!</b> By enabling these features, you could lose browser data or compromise your security or privacy. Enabled features apply to all users of this browser.</div>
        <div class="ftabs"><button class:on={flagTab === "a"} onclick={() => (flagTab = "a")}>Available</button><button class:on={flagTab === "u"} onclick={() => (flagTab = "u")}>Unavailable</button></div>
        {#if flagTab === "a"}
          {#each flags as f (f.id)}
            <div class="card flag" class:changed={cr.flagValue(f.id) !== "Default"}>
              <div class="grow"><b>{f.title}</b><small>{f.desc}</small><code>#{f.id}</code></div>
              <select class="sel" value={cr.flagValue(f.id)} onchange={(e) => cr.setFlag(f.id, (e.target as HTMLSelectElement).value)} aria-label={f.title}>
                {#each f.opts as o (o)}<option value={o}>{o}</option>{/each}
              </select>
            </div>
          {:else}<p class="empty">No matching experiments</p>{/each}
        {:else}
          <p class="empty">No unavailable experiments on this platform.</p>
        {/if}
      </div>
    </div>
    {#if cr.flagsNext}
      <div class="relaunch"><span>Your changes will take effect the next time you relaunch {cr.cfg.short}.</span><button class="btn" onclick={() => cr.relaunch()}>Relaunch</button></div>
    {/if}

  {:else if page === "version"}
    <header class="bar"><h1>{cr.pageUrl("version")}</h1></header>
    <div class="body one">
      <div class="main narrow">
        <table class="ver">
          <tbody>
            <tr><th>{cr.cfg.product}</th><td>{t("Сборка на основе Chromium", "Chromium-based build")}</td></tr>
            <tr><th>{t("ОС", "OS")}</th><td>{os ?? "Windows 11"}</td></tr>
            <tr><th>JavaScript</th><td>V8</td></tr>
            <tr><th>{t("Командная строка", "Command Line")}</th><td><code>{cmdline}</code></td></tr>
            <tr><th>{t("Путь к профилю", "Profile Path")}</th><td><code>{os?.startsWith("Linux") ? "~/.config/chromium/Default" : "C:\\Users\\User\\AppData\\Local\\" + cr.cfg.short + "\\User Data\\Default"}</code></td></tr>
          </tbody>
        </table>
      </div>
    </div>

  {:else}
    <div class="body one">
      <div class="main narrow err">
        <Icon name="warning-circle" size="64px" />
        <h2>{t("Не удается получить доступ к сайту", "This site can't be reached")}</h2>
        <p>{t(`Страница ${cr.pageUrl(page)} недоступна.`, `The webpage at ${cr.pageUrl(page)} might be temporarily down or it may have moved permanently to a new web address.`)}</p>
        <code>ERR_INVALID_URL</code>
      </div>
    </div>
  {/if}
</div>

<style>
  .ip { --a: var(--ip-accent, #0b57d0); position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--ip-bg, #f8fafd); color: var(--ip-ink, #1f1f1f);
    font: 13px/1.45 var(--cr-font, system-ui); overflow: hidden; }
  .bar { flex: none; display: flex; align-items: center; gap: 16px; height: 56px; padding: 0 16px 0 24px; }
  .bar h1 { font: 400 22px/1 var(--cr-font, system-ui); margin: 0; min-width: 200px; flex: none; }
  .search { flex: 0 1 680px; margin: 0 auto 0 0; display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 12px 0 16px; border-radius: 20px; background: var(--ip-field, #e9eef6); color: var(--ip-muted, #444); }
  .search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ip-ink, #1f1f1f); font: inherit; font-size: 14px; }
  .search:focus-within { background: var(--ip-card, #fff); box-shadow: 0 0 0 2px var(--a); }
  .body { flex: 1; min-height: 0; display: flex; }
  .nav { flex: none; width: 256px; overflow: auto; padding: 4px 0 16px; }
  .nav button { width: calc(100% - 12px); display: flex; align-items: center; gap: 16px; height: 40px; padding: 0 16px 0 24px; border: 0; border-radius: 0 20px 20px 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .nav button span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nav button:hover { background: var(--ip-hover, rgba(31, 31, 31, .06)); }
  .nav button.on { background: var(--ip-nav-hi, #d3e3fd); color: var(--ip-nav-ink, #041e49); font-weight: 600; }
  .nav hr { border: 0; border-top: 1px solid var(--ip-line, #dadce0); margin: 8px 12px 8px 24px; }
  .main { flex: 1; min-width: 0; overflow: auto; padding: 4px 24px 48px; scroll-behavior: smooth; }
  .main > :global(section), .main > .card, .main > .exts, .main > p, .main > .drop { max-width: 680px; }
  .main.narrow { max-width: 760px; margin: 0 auto; width: 100%; }
  .one .main { display: flex; flex-direction: column; align-items: center; }
  .one .main > * { width: 100%; max-width: 680px; }
  section { margin: 0 0 22px; scroll-margin-top: 8px; }
  h2 { font: 400 16px/1.3 var(--cr-font, system-ui); margin: 14px 0 10px; color: var(--ip-ink, #1f1f1f); }
  h3 { font: 500 14px/1.3 var(--cr-font, system-ui); margin: 0; padding: 14px 20px 8px; }
  .card { background: var(--ip-card, #fff); border-radius: 12px; box-shadow: var(--ip-shadow, 0 1px 2px rgba(60, 64, 67, .3), 0 1px 3px 1px rgba(60, 64, 67, .15)); overflow: visible; }
  .row { display: flex; align-items: center; gap: 16px; min-height: 52px; padding: 10px 20px; border: 0; border-top: 1px solid var(--ip-line, #e3e3e3); background: transparent; color: inherit; font: inherit; text-align: left; width: 100%; box-sizing: border-box; }
  .card > .row:first-child { border-top: 0; }
  .row.col { flex-direction: column; align-items: stretch; gap: 8px; }
  .row.sub { padding-left: 40px; border-top: 0; flex-direction: column; align-items: stretch; }
  .row.link { cursor: default; }
  .row.link:hover { background: var(--ip-hover, rgba(31, 31, 31, .04)); }
  .row.hero { min-height: 72px; }
  .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .grow b { font-weight: 500; font-size: 14px; }
  .grow small, .foot, .dl small { color: var(--ip-muted, #5e5e5e); font-size: 13px; }
  .av { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 600 18px/1 var(--cr-font, system-ui); flex: none; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .chipc { width: 26px; height: 26px; border-radius: 50%; border: 0; padding: 0; background: var(--c); cursor: default; }
  .chipc.def { background: conic-gradient(var(--ip-line, #ccc) 0 50%, var(--ip-card, #fff) 0); box-shadow: inset 0 0 0 1px var(--ip-line, #ccc); }
  .chipc.on { box-shadow: 0 0 0 2px var(--ip-card, #fff), 0 0 0 4px var(--a); }
  .btn { flex: none; height: 32px; padding: 0 16px; border-radius: 16px; border: 0; background: var(--a); color: var(--ip-on-accent, #fff); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .btn.flat { background: transparent; color: var(--a); }
  .btn.flat:hover { background: color-mix(in srgb, var(--a) 10%, transparent); }
  .btn.out { background: transparent; color: var(--a); box-shadow: inset 0 0 0 1px var(--ip-line, #c4c7c5); }
  .btn:disabled { opacity: .45; }
  .ib { width: 36px; height: 36px; flex: none; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--ip-muted, #444); cursor: default; }
  .ib.sm { width: 24px; height: 24px; }
  .ib:hover { background: var(--ip-hover, rgba(31, 31, 31, .08)); }
  .tg { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 20px; border-radius: 10px; background: var(--ip-tg-off, #e3e3e3); box-shadow: inset 0 0 0 2px var(--ip-tg-ring, #747775); position: relative; cursor: default; margin: 0; transition: background .15s; }
  .tg::after { content: ""; position: absolute; left: 5px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: var(--ip-tg-ring, #747775); transition: all .15s; }
  .tg:checked { background: var(--a); box-shadow: none; }
  .tg:checked::after { left: 19px; top: 3px; width: 14px; height: 14px; background: var(--ip-on-accent, #fff); }
  .seg { display: flex; border-radius: 18px; box-shadow: inset 0 0 0 1px var(--ip-line, #c4c7c5); overflow: hidden; flex: none; }
  .seg button { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 0; background: transparent; color: inherit; font: inherit; cursor: default; }
  .seg button + button { border-left: 1px solid var(--ip-line, #c4c7c5); }
  .seg button.on { background: var(--ip-nav-hi, #d3e3fd); color: var(--ip-nav-ink, #041e49); }
  .radios { display: flex; flex-direction: column; gap: 10px; }
  .radios label { display: flex; align-items: center; gap: 12px; font-size: 14px; }
  .radios input[type="radio"] { accent-color: var(--a); width: 18px; height: 18px; margin: 0; }
  .fld { height: 32px; padding: 0 10px; border: 1px solid var(--ip-line, #c4c7c5); border-radius: 6px; background: transparent; color: inherit; font: inherit; min-width: 0; flex: 1; outline: 0; }
  .fld:focus { border-color: var(--a); }
  .fld.wide { margin-left: 30px; max-width: 360px; }
  .sel { height: 32px; padding: 0 8px; border: 1px solid var(--ip-line, #c4c7c5); border-radius: 6px; background: var(--ip-card, #fff); color: inherit; font: inherit; flex: none; max-width: 220px; }
  .langs { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 14px; }
  .langs span { color: var(--ip-muted, #5e5e5e); margin-right: 8px; }
  .empty { color: var(--ip-muted, #5e5e5e); text-align: center; padding: 40px 0; font-size: 14px; }
  .empty.big { display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 80px; }
  .empty.big p { margin: 8px 0 0; font-size: 15px; color: var(--ip-ink, #1f1f1f); }
  /* about */
  .about .big { min-height: 96px; }
  .logo { flex: none; display: inline-grid; }
  .logo :global(.mk) { --s: 44px; }
  .prod { font: 400 20px/1.2 var(--cr-font, system-ui) !important; }
  .chk { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .chk.ok :global(svg) { color: var(--ip-ok, #146c2e); }
  .spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--a) 25%, transparent); border-top-color: var(--a); animation: ipspin .8s linear infinite; box-sizing: border-box; }
  @keyframes ipspin { to { transform: rotate(1turn); } }
  .foot { text-align: center; line-height: 1.6; margin-top: 20px; }
  /* lists */
  .list { margin-bottom: 16px; }
  .li { position: relative; display: flex; align-items: center; gap: 14px; height: 44px; padding: 0 8px 0 20px; }
  .li:hover { background: var(--ip-hover, rgba(31, 31, 31, .04)); }
  .li input[type="checkbox"] { accent-color: var(--a); width: 16px; height: 16px; margin: 0; }
  .tm { color: var(--ip-muted, #5e5e5e); width: 44px; flex: none; font-variant-numeric: tabular-nums; }
  .lk { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 10px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; padding: 0; cursor: pointer; }
  .lk .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; font-size: 14px; }
  .lk .hs { color: var(--ip-muted, #5e5e5e); white-space: nowrap; flex: none; }
  .lk:hover .tt { text-decoration: underline; }
  .mw { position: relative; flex: none; }
  .pm { position: absolute; right: 0; top: 100%; z-index: 5; min-width: 220px; padding: 8px 0; background: var(--ip-card, #fff); border-radius: 8px; box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); display: flex; flex-direction: column; }
  .pm button { height: 34px; padding: 0 16px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; white-space: nowrap; }
  .pm button:hover { background: var(--ip-hover, rgba(31, 31, 31, .08)); }
  .selbar { flex: none; display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 24px; background: var(--ip-nav-hi, #d3e3fd); color: var(--ip-nav-ink, #041e49); font-size: 15px; }
  .selbar span { flex: 1; }
  /* downloads */
  .dh { padding: 16px 0 8px; }
  .dl { display: flex; align-items: center; gap: 18px; padding: 16px 12px 16px 20px; margin-bottom: 10px; }
  .fi { width: 44px; height: 44px; display: grid; place-items: center; color: var(--a); flex: none; }
  .lk.name { color: var(--a); font-weight: 500; font-size: 14px; }
  /* extensions */
  .dev { display: flex; align-items: center; gap: 10px; font-size: 13px; flex: none; }
  .devbar { flex: none; display: flex; gap: 10px; padding: 8px 24px 12px; flex-wrap: wrap; }
  .exts { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; max-width: 980px !important; }
  .one .main > .exts { max-width: 980px; }
  .ext { display: flex; flex-direction: column; }
  .eh { display: flex; gap: 16px; padding: 18px 18px 8px; }
  .ei { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; color: #fff; flex: none; }
  .ver { font-weight: 400; color: var(--ip-muted, #5e5e5e); margin-left: 6px; }
  .mv { font-weight: 600; color: var(--a); margin-left: 6px; font-size: 11px; border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; }
  .eid { font-family: var(--font-m, monospace); font-size: 11px !important; }
  .ed { padding: 0 18px; }
  .ed p { margin: 4px 0; color: var(--ip-muted, #5e5e5e); }
  .ed .row { padding: 6px 0; min-height: 40px; }
  .ef { display: flex; align-items: center; gap: 4px; padding: 6px 16px 12px 10px; margin-top: auto; }
  .drop { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; padding: 22px; margin-bottom: 16px; border: 2px dashed var(--ip-line, #c4c7c5); border-radius: 12px; background: transparent; color: var(--ip-muted, #444); font: inherit; cursor: default; }
  .drop:hover { border-color: var(--a); color: var(--a); }
  /* flags */
  .warn { color: #c5221f; background: color-mix(in srgb, #c5221f 8%, var(--ip-card, #fff)); padding: 12px 16px; border-radius: 10px; margin: 4px 0 12px; font-size: 13px; }
  .ftabs { display: flex; border-bottom: 1px solid var(--ip-line, #dadce0); margin-bottom: 12px; }
  .ftabs button { flex: 1; height: 40px; border: 0; background: transparent; color: var(--ip-muted, #5e5e5e); font: 500 14px/1 var(--cr-font, system-ui); border-bottom: 2px solid transparent; cursor: default; }
  .ftabs button.on { color: var(--a); border-bottom-color: var(--a); }
  .flag { display: flex; align-items: center; gap: 16px; padding: 14px 18px; margin-bottom: 10px; }
  .flag.changed b::before { content: ""; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--a); margin-right: 8px; vertical-align: middle; }
  .flag code { color: var(--a); font-size: 12px; }
  .relaunch { flex: none; display: flex; align-items: center; gap: 16px; padding: 12px 24px; background: var(--ip-card, #fff); box-shadow: 0 -1px 3px rgba(60, 64, 67, .2); font-size: 14px; }
  .relaunch span { flex: 1; }
  .ver { border-collapse: collapse; width: 100%; font-size: 13px; }
  table.ver th { text-align: left; vertical-align: top; padding: 6px 16px 6px 0; white-space: nowrap; font-weight: 600; width: 1%; }
  table.ver td { padding: 6px 0; word-break: break-all; }
  .err { align-items: flex-start !important; padding-top: 12vh; color: var(--ip-muted, #5e5e5e); }
  .err h2 { font-size: 24px; color: var(--ip-ink, #1f1f1f); }
  /* phones */
  .compact .bar { padding: 0 8px; gap: 6px; height: 52px; }
  .compact .bar h1 { min-width: 0; font-size: 18px; }
  .compact .search { flex: 1; height: 36px; }
  .compact .nav { position: absolute; z-index: 6; top: 52px; bottom: 0; left: 0; width: min(300px, 86%); background: var(--ip-bg, #f8fafd); box-shadow: 4px 0 16px rgba(0, 0, 0, .2); transform: translateX(-105%); transition: transform .2s; }
  .compact .nav.open { transform: none; }
  .compact .body:not(.one) .nav:not(.tree) { display: block; }
  .compact .nav.tree, .compact[data-page="history"] .nav { display: none; }
  .compact .main { padding: 4px 10px 40px; }
  .compact .row { flex-wrap: wrap; }
  .compact .seg button { padding: 0 9px; }
  .compact .dev { font-size: 0; gap: 0; }
  .compact .tm, .compact .lk .hs { display: none; }
</style>
