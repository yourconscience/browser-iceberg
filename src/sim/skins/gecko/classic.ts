// The menu bar of the XUL browsers (Pale Moon, Basilisk), as Firefox had it before Proton.
import type { Gk, Item } from "./gecko.svelte";
import { hostOf, isWeb } from "./gecko.svelte";
import type { Menu, MenuItem } from "$sim/parts/menus";
import { copySelection } from "$sim/parts/menus";
import { aboutBrowser, clearHistory, hasSession, helpSub, pageInfo, restoreSession, setNoStyle } from "./gkmenus";
import { BROWSERS, nameOf } from "$lib/catalog";

const SEP: MenuItem = { label: "", sep: true };
const conv = (x: Item): MenuItem => (x.sep ? SEP : { label: x.label ?? "", key: x.key, act: x.act, checked: x.checked, disabled: x.disabled, items: x.sub?.map(conv) });

export function classicMenus(gk: Gk, o: { options: () => void }): Menu[] {
  const sim = gk.sim, T = gk.t.bind(gk), web = isWeb(sim.url);
  const side = (id: string) => (gk.sidebar = gk.sidebar === id ? null : id);
  const flag = (k: string, d = true) => (gk.x[k] ?? d) as boolean;
  return [
    { label: T("Файл", "File"), items: [
      { label: T("Новая вкладка", "New Tab"), key: "Ctrl+T", act: () => gk.newTab() },
      { label: T("Новое окно", "New Window"), key: "Ctrl+N", act: () => gk.newWindow(false) },
      { label: T("Новое приватное окно", "New Private Window"), key: "Ctrl+Shift+P", act: () => gk.newWindow(true) },
      { label: T("Открыть адрес...", "Open Location..."), key: "Ctrl+L", act: () => gk.urlFocus++ },
      SEP,
      { label: T("Закрыть вкладку", "Close Tab"), key: "Ctrl+W", act: () => gk.closeTab() },
      { label: T("Закрыть окно", "Close Window"), key: "Ctrl+Shift+W", act: () => gk.closeWindow() },
      SEP,
      { label: T("Сохранить страницу как...", "Save Page As..."), key: "Ctrl+S", disabled: !web, act: () => gk.savePage() },
      { label: T("Предварительный просмотр и печать...", "Print Preview and Print..."), key: "Ctrl+P", disabled: !web, act: () => gk.openPanel("print", null) },
      SEP,
      { label: T("Выход", "Exit"), key: "Ctrl+Shift+Q", act: () => gk.quit() },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Копировать", "Copy"), key: "Ctrl+C", act: copySelection },
      { label: T("Выделить всё", "Select All"), key: "Ctrl+A", disabled: !web, act: () => sim.selectAll() },
      SEP,
      { label: T("Найти...", "Find..."), key: "Ctrl+F", act: () => { gk.findOpen = true; gk.findFocus++; } },
      { label: T("Найти ещё раз", "Find Again"), key: "F3", disabled: !sim.find?.count, act: () => sim.findStep(1) },
    ] },
    { label: T("Вид", "View"), items: [
      { label: T("Панели инструментов", "Toolbars"), items: [
        { label: T("Строка меню", "Menu Bar"), checked: gk.menubar, act: () => { gk.menubar = !gk.menubar; gk.setX("menubar", gk.menubar); } },
        { label: T("Панель закладок", "Bookmarks Toolbar"), checked: flag("bm"), act: () => gk.setX("bm", !flag("bm")) },
        { label: T("Строка состояния", "Status Bar"), checked: flag("status", gk.brand.kind === "palemoon"), act: () => gk.setX("status", !flag("status", gk.brand.kind === "palemoon")) },
        SEP,
        { label: T("Вкладки сверху", "Tabs on Top"), checked: !!gk.pref("browser.tabs.onTop"), act: () => gk.setPref("browser.tabs.onTop", !gk.pref("browser.tabs.onTop")) },
        { label: T("Настроить...", "Customize..."), act: () => gk.openAbout("about:customizing") },
      ] },
      { label: T("Боковая панель", "Sidebar"), items: [
        { label: T("Закладки", "Bookmarks"), key: "Ctrl+B", checked: gk.sidebar === "bookmarks", act: () => side("bookmarks") },
        { label: T("Журнал", "History"), key: "Ctrl+H", checked: gk.sidebar === "history", act: () => side("history") },
      ] },
      SEP,
      { label: T("Остановить", "Stop"), key: "Esc", disabled: !sim.tab?.busy, act: () => sim.stop() },
      { label: T("Обновить", "Reload"), key: "Ctrl+R", act: () => sim.reload() },
      SEP,
      { label: T("Масштаб", "Zoom"), items: [
        { label: T("Увеличить", "Zoom In"), key: "Ctrl++", act: () => sim.zoomIn() }, { label: T("Уменьшить", "Zoom Out"), key: "Ctrl+-", act: () => sim.zoomOut() },
        SEP, { label: T("Сбросить", "Reset"), key: "Ctrl+0", disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
      ] },
      { label: T("Стиль страницы", "Page Style"), items: [
        { label: T("Без стиля", "No Style"), checked: gk.noStyle, act: () => setNoStyle(gk, true) }, { label: T("Основной стиль", "Basic Page Style"), checked: !gk.noStyle, act: () => setNoStyle(gk, false) },
      ] },
      SEP,
      { label: T("Исходный код страницы", "Page Source"), key: "Ctrl+U", disabled: !web, act: () => sim.newTab("view-source:" + sim.url) },
      { label: T("Во весь экран", "Full Screen"), key: "F11", checked: gk.fullscreen, act: () => gk.setFull(!gk.fullscreen) },
    ] },
    { label: T("Журнал", "History"), items: [
      { label: T("Назад", "Back"), key: "Alt+←", disabled: !sim.canBack, act: () => sim.back() },
      { label: T("Вперёд", "Forward"), key: "Alt+→", disabled: !sim.canFwd, act: () => sim.fwd() },
      { label: T("Домой", "Home"), key: "Alt+Home", act: () => sim.home() },
      SEP,
      { label: T("Показать весь журнал", "Show All History"), key: "Ctrl+Shift+H", act: () => (gk.sidebar = "history") },
      { label: T("Восстановить предыдущую сессию", "Restore Previous Session"), disabled: !hasSession(gk), act: () => restoreSession(gk) },
      { label: T("Вернуть закрытую вкладку", "Undo Close Tab"), key: "Ctrl+Shift+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
      ...(sim.visits.length ? [SEP, ...[...sim.visits].reverse().slice(0, 12).map((v) => ({ label: v.title || v.url, act: () => sim.go(v.url) }))] : []),
    ] },
    { label: T("Закладки", "Bookmarks"), items: [
      { label: sim.isBookmarked() ? T("Изменить закладку...", "Edit This Bookmark...") : T("Добавить страницу в закладки", "Bookmark This Page"), key: "Ctrl+D", disabled: !web, act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
      { label: T("Показать все закладки", "Show All Bookmarks"), key: "Ctrl+Shift+O", act: () => (gk.sidebar = "bookmarks") },
      SEP,
      ...sim.bookmarks.map((b) => ({ label: b.title, act: () => sim.go(b.url) })),
    ] },
    { label: T("Инструменты", "Tools"), items: [
      { label: T("Поиск в Интернете", "Web Search"), key: "Ctrl+K", act: () => { gk.urlMode = "search"; gk.urlFocus++; } },
      SEP,
      { label: T("Загрузки", "Downloads"), key: "Ctrl+Shift+Y", act: () => gk.openAbout("about:downloads") },
      { label: T("Дополнения", "Add-ons"), key: "Ctrl+Shift+A", act: () => gk.openAbout("about:addons") },
      { label: T("Сохранённые пароли", "Saved Passwords"), act: () => gk.openAbout("about:logins") },
      { label: T("Диспетчер задач", "Task Manager"), act: () => gk.openAbout("about:processes") },
      { label: T("Расширенные настройки (about:config)", "Advanced Preferences (about:config)"), act: () => gk.openAbout("about:config") },
      SEP,
      { label: T("Информация о странице", "Page Info"), key: "Ctrl+I", disabled: !web, act: () => pageInfo(gk) },
      { label: T("Стереть недавнюю историю...", "Clear Recent History..."), key: "Ctrl+Shift+Del", act: () => clearHistory(gk) },
      SEP,
      { label: T("Настройки...", "Preferences..."), act: o.options },
    ] },
    { label: T("Справка", "Help"), items: [...helpSub(gk).slice(0, 3).map(conv), SEP, { label: T(`О ${gk.brand.name}`, `About ${gk.brand.name}`), act: () => aboutBrowser(gk) }, { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ];
}

/** Engines of the separate search box. Encyclopedia opens the article when the name matches one. */
export const ENGINES = (gk: Gk) => [
  { id: "ice", name: gk.t("Ледоруб", "Icepick"), go: (q: string) => gk.sim.go("search.ice/?q=" + encodeURIComponent(q)) },
  { id: "wiki", name: gk.t("Энциклопедия", "Encyclopedia"), go: (q: string) => {
    const s = q.trim().toLowerCase();
    const b = BROWSERS.find((x) => x.id === s || nameOf(x, "en").toLowerCase() === s || nameOf(x, "ru").toLowerCase() === s) ?? BROWSERS.find((x) => nameOf(x, "en").toLowerCase().startsWith(s) || nameOf(x, "ru").toLowerCase().startsWith(s));
    gk.sim.go(b ? "wiki.ice/" + b.id : "search.ice/?q=" + encodeURIComponent(q));
  } },
];
export const siteName = (gk: Gk) => hostOf(gk.sim.url);
