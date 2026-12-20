<!--
  about:preferences, rendered in the window like Firefox does. The controls are wired to the
  simulation: layout, themes, home and new tab, search suggestions, tracking protection,
  history, HTTPS-Only, security levels, letterboxing, sync, Tor bridges and fork-specific panes.
-->
<script lang="ts">
  import type { Gk, PV } from "../gecko.svelte";
  import { hostOf } from "../gecko.svelte";
  import { prefs as sitePrefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import { clearHistory } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  let { gk }: { gk: Gk } = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);
  const B = gk.brand;
  const N = B.name;

  type Opt = { v: PV; label: string; sub?: string };
  type C =
    | { t: "check"; label: string; get: () => boolean; set: (v: boolean) => void; sub?: string; indent?: boolean; dis?: boolean }
    | { t: "radio"; opts: Opt[]; get: () => PV; set: (v: PV) => void }
    | { t: "select"; label: string; opts: Opt[]; get: () => PV; set: (v: PV) => void }
    | { t: "btn"; text: string; label: string; act: () => void }
    | { t: "p"; text: string }
    | { t: "x"; id: string };
  interface Sec { cat: string; title: string; desc?: string; items: C[] }

  // generic state-only prefs (they still toggle what you see here and persist)
  const ck = (k: string, label: string, sub?: string, inv = false): C => ({ t: "check", label, sub, get: () => (inv ? !gk.pref(k) : !!gk.pref(k)), set: (v) => gk.setPref(k, inv ? !v : v) });
  const st = (k: string, d: PV) => (gk.prefs[k] ?? d);

  const syncOn = $derived(!!B.sync || (B.kind === "librewolf" && !!gk.pref("identity.fxaccounts.enabled")));
  const cats = $derived([
    { id: "general", icon: "gear-six", label: T("Основные", "General") },
    ...(B.kind !== "zen" || true ? [{ id: "home", icon: "house", label: T("Начало", "Home") }] : []),
    { id: "search", icon: "magnifying-glass", label: T("Поиск", "Search") },
    { id: "privacy", icon: "lock-simple", label: T("Приватность и защита", "Privacy & Security") },
    ...(B.kind === "tor" ? [{ id: "connection", icon: "onion", label: T("Соединение", "Connection") }] : []),
    ...(syncOn ? [{ id: "sync", icon: "arrows-clockwise", label: T("Синхронизация", "Sync") }] : []),
    ...(B.kind === "librewolf" ? [{ id: "librewolf", icon: "fingerprint", label: "LibreWolf" }] : []),
    ...(B.kind === "waterfox" ? [{ id: "lookfeel", icon: "paint-brush", label: T("Вид", "Look & Feel") }] : []),
    ...(B.kind === "zen" ? [{ id: "zenlook", icon: "paint-brush", label: T("Внешний вид", "Look and Feel") }, { id: "zenws", icon: "stack", label: T("Рабочие пространства", "Workspaces") }] : []),
  ]);
  const hash = $derived(sim.url.split("#")[1] ?? "general");
  const cat = $derived(cats.some((c) => c.id === hash) ? hash : "general");
  let q = $state("");

  const homeSel = $derived.by(() => { const h = String(gk.pref("browser.startup.homepage")); return h === "about:home" || h === "about:tor" ? "home" : h === "about:blank" ? "blank" : "custom"; });
  let customHome = $state(String(gk.pref("browser.startup.homepage")).startsWith("about:") ? "" : String(gk.pref("browser.startup.homepage")));

  const secs = $derived.by((): Sec[] => {
    const s: Sec[] = [];
    // ---------- General ----------
    if (!B.alwaysPrivate) s.push({ cat: "general", title: T("Запуск", "Startup"), items: [
      { t: "check", label: T("Открывать предыдущие окна и вкладки", "Open previous windows and tabs"), get: () => gk.pref("browser.startup.page") === 3, set: (v) => gk.setPref("browser.startup.page", v ? 3 : 1) },
    ] });
    s.push({ cat: "general", title: T("Вкладки", "Tabs"), items: [
      ck("browser.ctrlTab.sortByRecentlyUsed", T("Ctrl+Tab переключает вкладки в порядке недавнего использования", "Ctrl+Tab cycles through tabs in recently used order")),
      ck("browser.tabs.warnOnClose", T("Спрашивать перед закрытием нескольких вкладок", "Confirm before closing multiple tabs")),
      ...(gk.defaults["browser.tabs.hoverPreview.enabled"] !== undefined ? [ck("browser.tabs.hoverPreview.enabled", T("Показывать превью вкладки при наведении", "Show an image preview when you hover on a tab"))] : []),
      ...(gk.defaults["browser.tabs.groups.enabled"] !== undefined ? [ck("browser.tabs.groups.enabled", T("Включить группы вкладок", "Enable tab groups"))] : []),
    ] });
    if (gk.defaults["sidebar.verticalTabs"] !== undefined) s.push({ cat: "general", title: T("Раскладка браузера", "Browser layout"), items: [
      { t: "radio", opts: [{ v: true, label: T("Вертикальные вкладки", "Vertical tabs") }, { v: false, label: T("Горизонтальные вкладки", "Horizontal tabs") }], get: () => !!gk.pref("sidebar.verticalTabs"), set: (v) => gk.setPref("sidebar.verticalTabs", v) },
      { t: "check", label: T("Показывать боковую панель", "Show sidebar"), get: () => gk.launcher || gk.vertical, set: (v) => (gk.launcher = v), dis: gk.vertical },
    ] });
    s.push({ cat: "general", title: T("Внешний вид сайтов", "Website appearance"), desc: T("Некоторые сайты подстраивают оформление под ваши предпочтения.", "Some websites adapt their color scheme based on your preferences."), items: [
      { t: "radio", opts: [{ v: 2, label: T("Автоматически", "Automatic") }, { v: 1, label: T("Светлый", "Light") }, { v: 0, label: T("Тёмный", "Dark") }], get: () => gk.pref<number>("layout.css.prefers-color-scheme.content-override") ?? 2, set: (v) => gk.setPref("layout.css.prefers-color-scheme.content-override", v) },
      { t: "btn", text: T("Темы меняют цвета панелей браузера.", "Themes change the colors of the browser toolbars."), label: T("Управление темами", "Manage themes"), act: () => gk.openAbout("about:addons#themes") },
    ] });
    s.push({ cat: "general", title: T("Масштаб", "Zoom"), items: [
      { t: "select", label: T("Масштаб по умолчанию", "Default zoom"), opts: [50, 67, 80, 90, 100, 110, 120, 133, 150, 170, 200].map((v) => ({ v, label: v + "%" })), get: () => Math.round(sim.zoom * 100), set: (v) => sim.setZoom(Number(v) / 100) },
    ] });
    s.push({ cat: "general", title: T("Язык", "Language"), items: [
      { t: "select", label: T(`Язык интерфейса ${N}`, `Choose the languages used to display menus, messages, and notifications from ${N}`), opts: [{ v: "en", label: "English" }, { v: "ru", label: "Русский" }], get: () => sitePrefs.lang, set: (v) => sitePrefs.setLang(v as "ru" | "en") },
      ...(gk.defaults["browser.translations.enable"] !== undefined ? [ck("browser.translations.enable", T("Предлагать перевод страниц на других языках", "Offer to translate pages in other languages"))] : []),
    ] });
    s.push({ cat: "general", title: T("Файлы и приложения", "Files and Applications"), items: [
      { t: "radio", opts: [{ v: true, label: T("Сохранять файлы в «Загрузки»", "Save files to Downloads") }, { v: false, label: T("Всегда спрашивать, куда сохранять файлы", "Always ask you where to save files") }], get: () => st("browser.download.useDownloadDir", true), set: (v) => gk.setPref("browser.download.useDownloadDir", v) },
    ] });
    s.push({ cat: "general", title: T("Просмотр сайтов", "Browsing"), items: [
      ck("general.smoothScroll", T("Плавная прокрутка", "Use smooth scrolling")),
      { t: "check", label: T("Показывать панель меню по нажатию Alt", "Show the menu bar when Alt is pressed"), get: () => gk.pref("ui.key.menuAccessKeyFocuses") !== false, set: (v) => gk.setPref("ui.key.menuAccessKeyFocuses", v) },
    ] });
    // ---------- Home ----------
    s.push({ cat: "home", title: T("Новые окна и вкладки", "New Windows and Tabs"), desc: T("Выберите, что вы видите при открытии домашней страницы, новых окон и вкладок.", "Choose what you see when you open your homepage, new windows, and new tabs."), items: [
      { t: "select", label: T("Домашняя страница и новые окна", "Homepage and new windows"), opts: [{ v: "home", label: T(`Домашняя страница ${N} (по умолчанию)`, `${N} Home (Default)`) }, { v: "custom", label: T("Мои URL...", "Custom URLs...") }, { v: "blank", label: T("Пустая страница", "Blank Page") }], get: () => homeSel,
        set: (v) => gk.setPref("browser.startup.homepage", v === "home" ? (B.kind === "tor" ? "about:tor" : "about:home") : v === "blank" ? "about:blank" : customHome || "home.ice/") },
      ...(homeSel === "custom" ? [{ t: "x", id: "customhome" } as C] : []),
      { t: "select", label: T("Новые вкладки", "New tabs"), opts: [{ v: true, label: T(`Домашняя страница ${N} (по умолчанию)`, `${N} Home (Default)`) }, { v: false, label: T("Пустая страница", "Blank Page") }], get: () => gk.pref("browser.newtabpage.enabled") !== false, set: (v) => gk.setPref("browser.newtabpage.enabled", v) },
    ] });
    if (gk.defaults["browser.newtabpage.activity-stream.showSearch"] !== undefined && B.kind !== "tor" && B.kind !== "mullvad") s.push({ cat: "home", title: T(`Содержимое домашней страницы ${N}`, `${N} Home Content`), items: [
      ck("browser.newtabpage.activity-stream.showSearch", T("Поиск в Интернете", "Web Search")),
      ck("browser.newtabpage.activity-stream.feeds.topsites", T("Ярлыки", "Shortcuts"), T("Сайты, которые вы сохранили или посещали", "Sites you save or visit")),
      ...(gk.defaults["browser.newtabpage.activity-stream.showSponsoredTopSites"] !== undefined ? [
        { ...ck("browser.newtabpage.activity-stream.showSponsoredTopSites", T("Спонсорские ярлыки", "Sponsored shortcuts")), indent: true } as C,
        ck("browser.newtabpage.activity-stream.feeds.section.topstories", T("Рекомендуемые истории", "Recommended stories")),
      ] : []),
      { t: "btn", text: "", label: T("Восстановить по умолчанию", "Restore Defaults"), act: () => { for (const k of Object.keys(gk.defaults)) if (k.startsWith("browser.newtabpage")) gk.setPref(k, gk.defaults[k]); gk.setPref("browser.startup.homepage", gk.defaults["browser.startup.homepage"]); } },
    ] });
    // ---------- Search ----------
    s.push({ cat: "search", title: T("Поисковая система по умолчанию", "Default Search Engine"), desc: T("Используется в адресной строке.", "Used in the address bar."), items: [{ t: "x", id: "engine" }] });
    s.push({ cat: "search", title: T("Поисковые подсказки", "Search Suggestions"), items: [ck("browser.search.suggest.enabled", T("Показывать поисковые подсказки", "Show search suggestions"))] });
    s.push({ cat: "search", title: T("Адресная строка", "Address Bar"), desc: T("Что предлагать в адресной строке", "Choose what suggestions appear in the address bar"), items: [
      ck("browser.urlbar.suggest.history", T("История посещений", "Browsing history")),
      ck("browser.urlbar.suggest.bookmark", T("Закладки", "Bookmarks")),
      ck("browser.urlbar.suggest.openpage", T("Открытые вкладки", "Open tabs")),
    ] });
    s.push({ cat: "search", title: T("Поисковые сокращения", "Search Shortcuts"), desc: T("Наберите символ и пробел в адресной строке, чтобы искать только там.", "Type the keyword and a space in the address bar to search only there."), items: [{ t: "x", id: "shortcuts" }] });
    // ---------- Privacy ----------
    if (B.security) s.push({ cat: "privacy", title: T("Уровень безопасности", "Security Level"), desc: T("Отключите функции сайтов, через которые чаще всего атакуют вашу безопасность и анонимность.", "Disable certain web features that can be used to attack your security and anonymity."), items: [{ t: "x", id: "level" }] });
    s.push({ cat: "privacy", title: T("Улучшенная защита от отслеживания", "Enhanced Tracking Protection"), desc: T("Трекеры следят за вами в сети и собирают сведения о ваших привычках и интересах.", "Trackers follow you around online to collect information about your browsing habits and interests."), items: [{ t: "x", id: "etp" }] });
    s.push({ cat: "privacy", title: T("Куки и данные сайтов", "Cookies and Site Data"), items: [{ t: "x", id: "data" }] });
    if (!B.alwaysPrivate) s.push({ cat: "privacy", title: T("Пароли", "Passwords"), items: [{ t: "check", label: T("Предлагать сохранять пароли", "Ask to save passwords"), get: () => st("signon.rememberSignons", true) as boolean, set: (v) => gk.setPref("signon.rememberSignons", v) }] });
    s.push({ cat: "privacy", title: T("История", "History"), items: [
      { t: "select", label: `${N}:`, opts: [{ v: "remember", label: T("будет запоминать историю", "Remember history") }, { v: "never", label: T("не будет запоминать историю", "Never remember history") }], get: () => (gk.pref("places.history.enabled") && !gk.pref("browser.privatebrowsing.autostart") ? "remember" : "never"),
        set: (v) => { gk.setPref("places.history.enabled", v === "remember"); gk.setPref("browser.privatebrowsing.autostart", v === "never"); } },
      { t: "btn", text: gk.noHistory ? T(`${N} будет использовать те же настройки, что и в приватном режиме: история не сохраняется.`, `${N} will use the same settings as private browsing and will not remember any history as you browse.`) : T(`${N} будет помнить историю посещений, загрузок, форм и поиска.`, `${N} will remember your browsing, download, form, and search history.`), label: T("Удалить историю...", "Clear History..."), act: () => clearHistory(gk) },
    ] });
    s.push({ cat: "privacy", title: T("Разрешения", "Permissions"), items: [
      { t: "check", label: T("Блокировать всплывающие окна", "Block pop-up windows"), get: () => st("dom.disable_open_during_load", true) as boolean, set: (v) => gk.setPref("dom.disable_open_during_load", v) },
      { t: "check", label: T("Предупреждать при попытке сайтов установить дополнения", "Warn you when websites try to install add-ons"), get: () => st("xpinstall.whitelist.required", true) as boolean, set: (v) => gk.setPref("xpinstall.whitelist.required", v) },
    ] });
    if (B.telemetry) s.push({ cat: "privacy", title: T(`Сбор и использование данных ${N}`, `${N} Data Collection and Use`), items: [
      { t: "check", label: T("Разрешить отправку технических данных и данных о взаимодействии", "Allow sending technical and interaction data"), get: () => st("datareporting.healthreport.uploadEnabled", true) as boolean, set: (v) => gk.setPref("datareporting.healthreport.uploadEnabled", v) },
      { t: "check", label: T("Разрешить устанавливать и проводить исследования", "Allow installing and running studies"), get: () => st("app.shield.optoutstudies.enabled", true) as boolean, set: (v) => gk.setPref("app.shield.optoutstudies.enabled", v) },
    ] });
    s.push({ cat: "privacy", title: T("Режим «Только HTTPS»", "HTTPS-Only Mode"), desc: T("HTTPS шифрует соединение с сайтом. Если безопасной версии нет, вы увидите предупреждение.", "HTTPS provides a secure, encrypted connection. If a site has no secure version, you'll see a warning."), items: [
      { t: "radio", opts: [{ v: "all", label: T("Включить во всех окнах", "Enable HTTPS-Only Mode in all windows") }, { v: "pbm", label: T("Включить только в приватных окнах", "Enable HTTPS-Only Mode in private windows only") }, { v: "off", label: T("Не включать", "Don't enable HTTPS-Only Mode") }],
        get: () => (gk.pref("dom.security.https_only_mode") ? "all" : gk.pref("dom.security.https_only_mode_pbm") ? "pbm" : "off"),
        set: (v) => { gk.setPref("dom.security.https_only_mode", v === "all"); gk.setPref("dom.security.https_only_mode_pbm", v === "pbm"); } },
      { t: "x", id: "httpex" },
    ] });
    // ---------- Tor connection ----------
    if (B.kind === "tor") s.push({ cat: "connection", title: T("Подключение", "Connection"), items: [{ t: "x", id: "tor" }] });
    // ---------- Sync ----------
    if (syncOn) s.push({ cat: "sync", title: T("Синхронизация", "Sync"), items: [{ t: "x", id: "sync" }] });
    // ---------- forks ----------
    if (B.kind === "librewolf") {
      s.push({ cat: "librewolf", title: T("Поведение", "Behavior"), items: [
        { t: "check", label: T("Включить IPv6", "Enable IPv6"), get: () => !st("network.dns.disableIPv6", false), set: (v) => gk.setPref("network.dns.disableIPv6", !v) },
        { t: "check", label: T("Включить Firefox Sync", "Enable Firefox Sync"), sub: T("Появятся раздел «Синхронизация» и кнопка аккаунта.", "Adds the Sync section and the account button."), get: () => !!gk.pref("identity.fxaccounts.enabled"), set: (v) => gk.setPref("identity.fxaccounts.enabled", v) },
        { t: "check", label: T("Включить Google Safe Browsing", "Enable Google Safe Browsing"), get: () => !!st("browser.safebrowsing.malware.enabled", false), set: (v) => gk.setPref("browser.safebrowsing.malware.enabled", v) },
      ] });
      s.push({ cat: "librewolf", title: T("Цифровой отпечаток браузера", "Browser Fingerprint"), items: [
        ck("privacy.resistFingerprinting", T("Включить ResistFingerprinting", "Enable ResistFingerprinting"), T("Сайты видят светлую тему и стандартные значения вместо ваших.", "Sites see the light theme and standard values instead of yours.")),
        { ...ck("privacy.resistFingerprinting.letterboxing", T("Включить леттербоксинг", "Enable letterboxing"), T("Размер страницы округляется, по краям появляются поля.", "The page size is rounded, with margins around it.")), indent: true } as C,
        ck("webgl.disabled", T("Включить WebGL", "Enable WebGL"), undefined, true),
      ] });
      s.push({ cat: "librewolf", title: T("Полезные ссылки", "Useful Links"), items: [{ t: "btn", text: T("Как устроен LibreWolf", "How LibreWolf works"), label: T("Открыть", "Open"), act: () => sim.newTab("wiki.ice/librewolf") }] });
    }
    if (B.kind === "waterfox") s.push({ cat: "lookfeel", title: T("Вид", "Look & Feel"), items: [
      { t: "check", label: T("Показывать строку состояния", "Show status bar"), sub: T("Адреса ссылок и ход загрузки внизу окна.", "Link targets and loading progress at the bottom of the window."), get: () => gk.x.status !== false, set: (v) => gk.setX("status", v) },
      { t: "radio", opts: [{ v: false, label: T("Горизонтальные вкладки", "Horizontal tabs") }, { v: true, label: T("Вертикальные вкладки деревом", "Tree vertical tabs") }], get: () => !!gk.pref("sidebar.verticalTabs"), set: (v) => gk.setPref("sidebar.verticalTabs", v) },
      { t: "check", label: T("Встроенный блокировщик рекламы и трекеров", "Built-in ad and tracker blocker"), get: () => gk.blockerOn, set: (v) => { gk.blockerOn = v; sim.setState("gk.blocker", v); gk.refreshPage(); } },
    ] });
    if (B.kind === "zen") {
      s.push({ cat: "zenlook", title: T("Компактный режим", "Compact mode"), items: [
        { t: "check", label: T("Включить компактный режим", "Enable compact mode"), get: () => !!gk.x.compact, set: (v) => gk.setX("compact", v) },
        ck("zen.view.compact.hide-tabbar", T("Скрывать боковую панель", "Hide sidebar")),
        ck("zen.view.compact.hide-toolbar", T("Скрывать панель инструментов", "Hide toolbar")),
      ] });
      s.push({ cat: "zenlook", title: "Glance", desc: T("Предпросмотр ссылки поверх страницы: Alt+щелчок по ссылке.", "Preview a link over the page: Alt+click a link."), items: [ck("zen.glance.enabled", T("Включить Glance", "Enable Glance"))] });
      s.push({ cat: "zenlook", title: T("Боковая панель", "Sidebar"), items: [{ t: "check", label: T("Боковая панель справа", "Sidebar on the right"), get: () => !!gk.x.right, set: (v) => gk.setX("right", v) }] });
      s.push({ cat: "zenws", title: T("Рабочие пространства", "Workspaces"), items: [{ t: "x", id: "zenws" }] });
    }
    return s;
  });

  const shown = $derived.by(() => {
    const k = q.trim().toLowerCase();
    if (!k) return secs.filter((x) => x.cat === cat);
    return secs.filter((x) => [x.title, x.desc ?? "", ...x.items.map((i) => ("label" in i ? i.label : "") + ("text" in i ? i.text : "") + ("opts" in i ? i.opts.map((o) => o.label).join(" ") : ""))].join(" ").toLowerCase().includes(k));
  });

  // data size of the .ice sites stored in this browser
  let dataKB = $state(0);
  function measure() {
    let n = 0;
    try { for (const k of ["ice.guestbook", "ice.counter", "ice.brave"]) n += (localStorage.getItem(k) ?? "").length; } catch { /* ignore */ }
    dataKB = Math.round((n / 1024) * 10) / 10;
  }
  $effect(() => { cat; measure(); });
  function clearData() {
    sim.confirm(T("Удалить все куки и данные сайтов? Гостевая книга Пингвина и счётчик посещений тоже сбросятся.", "Clear all cookies and site data? Penguin's guestbook and visitor counter will reset too."), () => {
      try { for (const k of ["ice.guestbook", "ice.counter"]) localStorage.removeItem(k); } catch { /* ignore */ }
      measure();
      gk.say(T("Куки и данные сайтов удалены.", "Cookies and site data cleared."));
    }, { title: T("Удаление данных", "Clear Data"), icon: "warn" });
  }
  let email = $state("");
  let pass = $state("");
  const ETP = $derived([
    ["standard", T("Стандартная", "Standard"), T("Баланс защиты и скорости. Блокирует трекеры соцсетей, межсайтовые куки, сборщиков отпечатков.", "Balanced for protection and performance. Blocks social media trackers, cross-site cookies and fingerprinters.")],
    ["strict", T("Строгая", "Strict"), T("Сильнее защищает, но некоторые сайты могут работать хуже. Блокирует и отслеживающее содержимое, в том числе рекламу.", "Stronger protection, but may cause some sites to break. Also blocks tracking content, including ads.")],
    ["custom", T("Персональная", "Custom"), T("Выберите, какие трекеры и скрипты блокировать.", "Choose which trackers and scripts to block.")],
  ] as const);
  const exceptions = $derived(Object.entries(gk.site).filter(([, v]) => v.etp || v.block));
  const httpEx = $derived(Object.entries(gk.site).filter(([, v]) => v.http));
  function setEtp(v: Gk["etpMode"]) { gk.etpMode = v; sim.setState("gk.etp", v); }
  const LEVELS = $derived([
    [4, T("Стандартный", "Standard"), T("Все функции браузера и сайтов включены.", "All browser and website features are enabled.")],
    [2, T("Более безопасный", "Safer"), T("JavaScript отключён на сайтах без HTTPS. Часть шрифтов и математических символов отключена. Аудио и видео запускаются по щелчку.", "JavaScript is disabled on non-HTTPS sites. Some fonts and math symbols are disabled. Audio and video are click-to-play.")],
    [1, T("Наиболее безопасный", "Safest"), T("JavaScript отключён на всех сайтах. Часть шрифтов, значков, математических символов и изображений отключена.", "JavaScript is disabled by default on all sites. Some fonts, icons, math symbols, and images are disabled.")],
  ] as const);
  const BRIDGES = $derived([
    [null, T("Без моста", "No bridge"), T("Прямое подключение к сети Tor.", "Connect to the Tor network directly.")],
    ["obfs4", "obfs4", T("Маскирует трафик Tor под случайные данные.", "Makes your Tor traffic look like random data.")],
    ["Snowflake", "Snowflake", T("Подключение через прокси добровольцев, похоже на видеозвонок.", "Routes your connection through volunteer proxies, like a video call.")],
    ["meek", "meek", T("Похоже на обычное посещение крупного сайта.", "Makes it look like you are browsing a major website.")],
  ] as const);
</script>

<div class="gk-ic pf" class:compact={gk.compact}>
  <nav class="pf-nav" aria-label={T("Разделы", "Categories")}>
    {#each cats as c (c.id)}
      <button class:on={!q && cat === c.id} onclick={() => { q = ""; sim.go("about:preferences#" + c.id); }}><GkIcon n={c.icon} size="20px" /><span>{c.label}</span></button>
    {/each}
    <span class="pf-sp"></span>
    <button onclick={() => gk.openAbout("about:addons")}><GkIcon n="puzzle-piece" size="20px" /><span>{T("Расширения и темы", "Extensions & Themes")}</span></button>
    <button onclick={() => sim.newTab("wiki.ice/" + gk.b.id)}><GkIcon n="question" size="20px" /><span>{T(`Поддержка ${N}`, `${N} Support`)}</span></button>
  </nav>
  <main class="pf-main">
    <div class="pf-top">
      <h1>{q ? T("Результаты поиска", "Search Results") : cats.find((c) => c.id === cat)?.label}</h1>
      <label class="pf-find"><GkIcon n="magnifying-glass" /><input bind:value={q} placeholder={T("Найти в настройках", "Find in Settings")} aria-label={T("Найти в настройках", "Find in Settings")} /></label>
    </div>
    {#if !shown.length}
      <p class="ic-muted">{T(`Ничего не найдено по запросу «${q}».`, `Sorry! There are no results in Settings for "${q}".`)}</p>
    {/if}
    {#each shown as sec (sec.cat + sec.title)}
      <section>
        <h2>{sec.title}</h2>
        {#if sec.desc}<p class="ic-muted desc">{sec.desc}</p>{/if}
        {#each sec.items as it, i (i)}
          {#if it.t === "check"}
            <label class="row" class:indent={it.indent} class:dis={it.dis}><input type="checkbox" checked={it.get()} disabled={it.dis} onchange={(e) => it.set((e.target as HTMLInputElement).checked)} /><span>{it.label}{#if it.sub}<small class="ic-muted">{it.sub}</small>{/if}</span></label>
          {:else if it.t === "radio"}
            <div class="radios" role="radiogroup">
              {#each it.opts as o (String(o.v))}
                <label class="row"><input type="radio" name={sec.title + i} checked={it.get() === o.v} onchange={() => it.set(o.v)} /><span>{o.label}{#if o.sub}<small class="ic-muted">{o.sub}</small>{/if}</span></label>
              {/each}
            </div>
          {:else if it.t === "select"}
            <label class="row sel"><span>{it.label}</span>
              <select value={String(it.get())} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; const o = it.opts.find((x) => String(x.v) === v); if (o) it.set(o.v); }}>
                {#each it.opts as o (String(o.v))}<option value={String(o.v)}>{o.label}</option>{/each}
              </select>
            </label>
          {:else if it.t === "btn"}
            <div class="row btnrow"><span>{it.text}</span><button class="ic-btn" onclick={it.act}>{it.label}</button></div>
          {:else if it.t === "p"}
            <p>{it.text}</p>
          {:else if it.id === "customhome"}
            <div class="row"><input class="ic-field grow" bind:value={customHome} placeholder={T("Вставьте URL...", "Paste a URL...")} onchange={() => gk.setPref("browser.startup.homepage", customHome || "home.ice/")} />
              <button class="ic-btn" onclick={() => { customHome = sim.tabs.find((t) => !(t.h[t.i] ?? "").startsWith("about:") && t.h[t.i] !== "newtab")?.h.at(-1) ?? "home.ice/"; gk.setPref("browser.startup.homepage", customHome); gk.say(T(`Домашняя страница: ${customHome}`, `Homepage set to ${customHome}`)); }}>{T("Использовать текущую страницу", "Use Current Page")}</button></div>
          {:else if it.id === "engine"}
            <div class="row eng"><span class="ei"><GkIcon n="magnifying-glass" /></span><b>{T("Ледоруб", "Icepick")}</b><span class="ic-muted">search.ice</span></div>
          {:else if it.id === "shortcuts"}
            <table class="sc"><thead><tr><th>{T("Где искать", "Search shortcut")}</th><th>{T("Ключевое слово", "Keyword")}</th></tr></thead>
              <tbody>{#each [[T("Ледоруб", "Icepick"), "@icepick"], [T("Закладки", "Bookmarks"), "*"], [T("Вкладки", "Tabs"), "%"], [T("История", "History"), "^"]] as [n, k] (k)}<tr><td>{n}</td><td><code>{k}</code></td></tr>{/each}</tbody></table>
          {:else if it.id === "etp"}
            <div class="cards">
              {#each ETP as [k, n, d] (k)}
                <label class="card" class:on={gk.etpMode === k}><input type="radio" name="etp" checked={gk.etpMode === k} onchange={() => setEtp(k)} /><span><b>{n}</b><small class="ic-muted">{d}</small></span></label>
              {/each}
            </div>
            <div class="row btnrow"><span>{exceptions.length ? T(`Исключения: ${exceptions.map(([h]) => h).join(", ")}`, `Exceptions: ${exceptions.map(([h]) => h).join(", ")}`) : T("Нет сайтов с отключённой защитой.", "No sites with protections turned off.")}</span>
              <button class="ic-btn" disabled={!exceptions.length} onclick={() => { for (const [h] of exceptions) { gk.setSite(h, "etp", false); gk.setSite(h, "block", false); } }}>{T("Удалить все исключения", "Remove All Exceptions")}</button></div>
          {:else if it.id === "data"}
            <div class="row btnrow"><span>{T(`Сайты хранят в ${N} ${dataKB} КБ данных: гостевую книгу, счётчики.`, `Your stored cookies and site data are currently using ${dataKB} KB.`)}</span><button class="ic-btn" onclick={clearData}>{T("Удалить данные...", "Clear Data...")}</button></div>
            <label class="row"><input type="checkbox" checked={!!(gk.prefs["network.cookie.lifetimePolicy"] ?? (B.kind === "librewolf" || B.alwaysPrivate))} onchange={(e) => gk.setPref("network.cookie.lifetimePolicy", (e.target as HTMLInputElement).checked)} /><span>{T(`Удалять куки и данные сайтов при закрытии ${N}`, `Delete cookies and site data when ${N} is closed`)}</span></label>
          {:else if it.id === "httpex"}
            {#if httpEx.length}
              <div class="row btnrow"><span>{T("Разрешён HTTP:", "HTTP allowed:")} {httpEx.map(([h]) => h).join(", ")}</span><button class="ic-btn" onclick={() => { for (const [h] of httpEx) gk.setSite(h, "http", false); }}>{T("Удалить исключения", "Remove exceptions")}</button></div>
            {/if}
          {:else if it.id === "level"}
            <div class="cards">
              {#each LEVELS as [v, n, d] (v)}
                <label class="card" class:on={gk.level === v}><input type="radio" name="lvl" checked={gk.level === v} onchange={() => gk.setLevel(v)} /><span class="lvt"><GkIcon n={"lv-" + v} size="22px" /><span><b>{n}</b><small class="ic-muted">{d}</small></span></span></label>
              {/each}
            </div>
            {#if gk.ext.noscript === false}<p class="warn">{T("NoScript отключён в дополнениях: уровни безопасности не действуют.", "NoScript is disabled in Add-ons: security levels have no effect.")}</p>{/if}
          {:else if it.id === "tor"}
            <div class="tor-st"><span class="dot" class:on={gk.connected}></span><b>{T("Сеть Tor", "Tor network")}:</b> {gk.connected ? T("подключено", "Connected") : gk.connecting ? `${gk.connecting.step}...` : T("не подключено", "Not connected")}
              {#if gk.connected}<button class="ic-btn small" onclick={() => { gk.connected = false; gk.say(T("Отключено от сети Tor.", "Disconnected from the Tor network.")); }}>{T("Отключиться", "Disconnect")}</button>{:else if gk.connecting}<button class="ic-btn small" onclick={() => gk.cancelConnect()}>{T("Отмена", "Cancel")}</button>{:else}<button class="ic-btn small primary" onclick={() => gk.connect("about:preferences#connection")}>{T("Подключиться", "Connect")}</button>{/if}</div>
            <label class="row"><input type="checkbox" checked={!!gk.pref("torbrowser.settings.quickstart.enabled")} onchange={(e) => gk.setPref("torbrowser.settings.quickstart.enabled", (e.target as HTMLInputElement).checked)} /><span>{T("Всегда подключаться автоматически", "Always connect automatically")}</span></label>
            <h3>{T("Мосты", "Bridges")}</h3>
            <p class="ic-muted">{T("Мосты помогают подключиться к Tor там, где он заблокирован. Первый узел цепочки станет мостом.", "Bridges help you access the Tor network where it is blocked. The first hop of your circuits becomes the bridge.")}</p>
            <div class="cards">
              {#each BRIDGES as [v, n, d] (String(v))}
                <label class="card" class:on={gk.bridge === v}><input type="radio" name="br" checked={gk.bridge === v} onchange={() => gk.setBridge(v)} /><span><b>{n}</b><small class="ic-muted">{d}</small></span></label>
              {/each}
            </div>
          {:else if it.id === "sync"}
            {#if gk.account}
              <div class="acct ic-card"><span class="av">{gk.account.slice(0, 1).toUpperCase()}</span><div><b>{gk.account}</b><small class="ic-muted">{T("Аккаунт в этом браузере", "Account in this browser")}</small></div><button class="ic-btn" onclick={() => gk.signOut()}>{T("Выйти...", "Sign Out...")}</button></div>
              <h3>{T("Что синхронизировать", "Syncing")}</h3>
              <ul class="syncl">
                <li><GkIcon n="star" /> {T("Закладки", "Bookmarks")}: {sim.bookmarks.length}</li>
                <li><GkIcon n="clock-counter-clockwise" /> {T("История", "History")}: {sim.visits.length}</li>
                <li><GkIcon n="tabs" /> {T("Открытые вкладки", "Open tabs")}: {sim.tabs.length}</li>
                <li><GkIcon n="puzzle-piece" /> {T("Дополнения", "Add-ons")}: {Object.keys(gk.ext).length}</li>
              </ul>
            {:else}
              <div class="signin ic-card">
                {@html mark(gk.b)}
                <div><b>{T("Берите свой интернет с собой", "Take your web with you")}</b><p class="ic-muted">{T("Синхронизируйте закладки, историю, вкладки и пароли.", "Sync your bookmarks, history, tabs, passwords and more.")}</p>
                  <form class="si-f" onsubmit={(e) => { e.preventDefault(); if (/.+@.+\..+/.test(email)) { gk.signIn(email); email = ""; pass = ""; } }}>
                    <input class="ic-field" type="email" bind:value={email} placeholder={T("Электронная почта", "Email")} aria-label="Email" />
                    <input class="ic-field" type="password" bind:value={pass} placeholder={T("Пароль", "Password")} aria-label={T("Пароль", "Password")} />
                    <button class="ic-btn primary" disabled={!/.+@.+\..+/.test(email) || !pass}>{T("Войти", "Sign In")}</button>
                  </form>
                  <small class="ic-muted">{T("Аккаунт живёт только в этом браузере на этом устройстве.", "The account lives only in this browser on this device.")}</small>
                </div>
              </div>
            {/if}
          {:else if it.id === "zenws"}
            <p class="ic-muted">{T("Пространства переключаются внизу боковой панели. Здесь их можно переименовать.", "Switch workspaces at the bottom of the sidebar. Rename them here.")}</p>
            {#each (gk.x.spaces ?? []) as sp, k (k)}
              <div class="row"><span class="wsic">{sp.icon}</span><input class="ic-field grow" value={sp.name} onchange={(e) => gk.x.renameSpace?.(k, (e.target as HTMLInputElement).value)} aria-label={T("Название", "Name")} /></div>
            {/each}
          {/if}
        {/each}
      </section>
    {/each}
    {#if cat === "privacy" && !q && hostOf(sim.url)}<p class="ic-muted foot">{T(`${N} хранит эти настройки только в этом браузере.`, `${N} keeps these settings in this browser only.`)}</p>{/if}
  </main>
</div>

<style>
  .pf { display: flex; font-size: 15px; }
  .pf-nav { width: 240px; flex: none; display: flex; flex-direction: column; gap: 2px; padding: 70px 8px 20px 24px; position: sticky; top: 0; height: 100%; }
  .pf-nav button { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border: 0; border-radius: 4px; background: transparent; color: var(--ic-ink); text-align: left; font: inherit; font-size: 15px; }
  .pf-nav button:hover { background: var(--ic-hover); }
  .pf-nav button.on { color: var(--ic-acc); }
  .pf-sp { flex: 1; min-height: 20px; }
  .pf-main { flex: 1; min-width: 0; max-width: 700px; padding: 20px 32px 60px; }
  .pf-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin: 10px 0 18px; }
  .pf-top h1 { font: 600 22px/1.2 var(--gk-font); margin: 0; }
  .pf-find { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; border: 1px solid var(--ic-line); border-radius: 4px; background: var(--ic-card); width: 280px; max-width: 100%; }
  .pf-find input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 14px; color: var(--ic-ink); }
  section { padding: 8px 0 22px; border-bottom: 1px solid var(--ic-line); }
  section:last-of-type { border-bottom: 0; }
  h2 { font: 600 17px/1.3 var(--gk-font); margin: 14px 0 6px; }
  h3 { font: 600 15px/1.3 var(--gk-font); margin: 14px 0 6px; }
  .desc { margin: 0 0 8px; font-size: 14px; }
  .row { display: flex; align-items: center; gap: 10px; min-height: 34px; padding: 3px 0; font-size: 14px; }
  .row span small { display: block; font-size: 13px; }
  .row.indent { padding-left: 26px; }
  .row.dis { opacity: .55; }
  .row.sel { justify-content: space-between; flex-wrap: wrap; }
  .row.btnrow { justify-content: space-between; gap: 16px; }
  .row.btnrow span { flex: 1; min-width: 0; }
  .grow { flex: 1; }
  .radios { display: grid; }
  .eng { gap: 10px; }
  .ei { width: 28px; height: 28px; border-radius: 6px; display: grid; place-items: center; background: #0f8a5f; color: #fff; }
  .sc { border-collapse: collapse; width: 100%; font-size: 14px; }
  .sc th, .sc td { text-align: left; padding: 6px 10px; border-bottom: 1px solid var(--ic-line); }
  .sc th { font-weight: 600; }
  .cards { display: grid; gap: 10px; margin: 6px 0 10px; }
  .card { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 8px; background: var(--ic-card); box-shadow: 0 1px 4px rgba(58, 57, 68, .14); border: 2px solid transparent; font-size: 14px; }
  .card.on { border-color: var(--ic-acc); }
  .card input { margin-top: 3px; }
  .card small { display: block; font-size: 13px; margin-top: 2px; }
  .lvt { display: flex; gap: 10px; align-items: flex-start; color: var(--ic-ink); }
  .lvt :global(.gi) { color: var(--ic-acc); flex: none; margin-top: 1px; }
  .warn { color: #e22850; font-size: 14px; }
  .tor-st { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 6px 0 10px; font-size: 14px; }
  .tor-st .dot { width: 10px; height: 10px; border-radius: 50%; background: #e22850; }
  .tor-st .dot.on { background: #2ac3a2; }
  .acct { display: flex; align-items: center; gap: 12px; padding: 14px; font-size: 14px; }
  .acct div { flex: 1; display: grid; }
  .av { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--ic-acc); color: var(--ic-acc-ink); font-weight: 700; font-size: 18px; }
  .syncl { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 14px; }
  .syncl li { display: flex; align-items: center; gap: 8px; }
  .signin { display: flex; gap: 18px; padding: 18px; align-items: flex-start; }
  .signin :global(.mk) { --s: 56px; flex: none; }
  .signin p { margin: 4px 0 12px; font-size: 14px; }
  .si-f { display: grid; gap: 8px; margin-bottom: 8px; max-width: 320px; }
  .wsic { width: 32px; text-align: center; font-size: 18px; }
  .foot { font-size: 13px; margin-top: 20px; }
  .pf.compact { flex-direction: column; }
  .pf.compact .pf-nav { width: auto; height: auto; position: static; flex-direction: row; overflow-x: auto; padding: 8px; gap: 4px; }
  .pf.compact .pf-nav button { flex: none; min-height: 40px; font-size: 14px; }
  .pf.compact .pf-sp { display: none; }
  .pf.compact .pf-main { padding: 8px 16px 40px; }
  @container (max-width: 760px) { .pf-nav { width: 64px; padding: 60px 4px 12px 8px; } .pf-nav button span { display: none; } .pf-nav button { justify-content: center; padding: 0; } }
</style>
