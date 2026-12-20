// SeaMonkey's menu bar: File, Edit, View, Go, Bookmarks, Tools, Window, Help.
import { copySelection, type Menu, type MenuItem } from "$sim/parts/menus";
import type { Suite, Kind } from "./sm.svelte";
import { isWeb } from "./gecko.svelte";
import { aboutBrowser, clearHistory, hasSession, pageInfo, restoreSession, setNoStyle } from "./gkmenus";

const SEP: MenuItem = { label: "", sep: true };
export const BARS = ["menu", "nav", "pers"] as const;

export function smMenus(suite: Suite, o: { prefs: () => void; side: (panel?: string) => void; sideOpen: boolean; home: () => void }): Menu[] {
  const gk = suite.gk, sim = gk.sim, T = gk.t.bind(gk), web = isWeb(sim.url);
  const off = (gk.x.off ?? []) as string[];
  const bar = (k: string, l: string): MenuItem => ({ label: l, checked: !off.includes(k), act: () => gk.setX("off", off.includes(k) ? off.filter((x) => x !== k) : [...off, k]) });
  const prog = (k: Kind, l: string, key?: string): MenuItem => ({ label: l, key, checked: suite.front(k), act: () => suite.open(k) });
  return [
    { label: T("Файл", "File"), items: [
      { label: T("Создать", "New"), items: [
        { label: T("Окно браузера", "Browser Window"), key: "Ctrl+N", act: () => gk.newWindow(false) }, { label: T("Приватное окно", "Private Window"), key: "Ctrl+Shift+P", act: () => gk.newWindow(true) },
        { label: T("Вкладка браузера", "Browser Tab"), key: "Ctrl+T", act: () => gk.newTab() }, { label: T("Сообщение", "Message"), key: "Ctrl+M", act: () => suite.compose() }, { label: T("Страница Composer", "Composer Page"), act: () => suite.open("editor") },
      ] },
      { label: T("Открыть адрес...", "Open Web Location..."), key: "Ctrl+Shift+L", act: () => sim.openLocation() },
      SEP,
      { label: T("Закрыть вкладку", "Close Tab"), key: "Ctrl+W", act: () => gk.closeTab() }, { label: T("Закрыть окно", "Close Window"), key: "Ctrl+Shift+W", act: () => gk.closeWindow() },
      SEP,
      { label: T("Сохранить страницу как...", "Save Page As..."), key: "Ctrl+S", disabled: !web, act: () => gk.savePage() },
      { label: T("Править страницу", "Edit Page"), key: "Ctrl+E", disabled: !web, act: () => suite.editPage() },
      { label: T("Отправить страницу...", "Send Page..."), disabled: !web, act: () => { suite.compose({ subject: sim.tab?.title ?? "" }); suite.attachPage(); } },
      SEP,
      { label: T("Печать...", "Print..."), key: "Ctrl+P", disabled: !web, act: () => gk.openPanel("print", null) },
      SEP,
      { label: T("Выход", "Exit"), key: "Ctrl+Q", act: () => gk.quit() },
    ] },
    { label: T("Правка", "Edit"), items: [
      { label: T("Копировать", "Copy"), key: "Ctrl+C", act: copySelection }, { label: T("Выделить всё", "Select All"), key: "Ctrl+A", disabled: !web, act: () => sim.selectAll() },
      SEP,
      { label: T("Найти на странице...", "Find in This Page..."), key: "Ctrl+F", act: () => { gk.findOpen = true; gk.findFocus++; } }, { label: T("Найти ещё раз", "Find Again"), key: "Ctrl+G", disabled: !sim.find?.count, act: () => sim.findStep(1) },
      SEP,
      { label: T("Настройки...", "Preferences..."), act: o.prefs },
    ] },
    { label: T("Вид", "View"), items: [
      { label: T("Показать или скрыть", "Show/Hide"), items: [bar("nav", T("Панель навигации", "Navigation Toolbar")), bar("pers", T("Личная панель", "Bookmarks Toolbar")), bar("status", T("Строка состояния", "Status Bar")), { label: T("Боковая панель", "Sidebar"), key: "F9", checked: o.sideOpen, act: () => o.side() }] },
      { label: T("Применить тему", "Apply Theme"), items: (["default", "modern"] as const).map((k) => ({ label: k === "default" ? "SeaMonkey Default" : "SeaMonkey Modern", checked: (gk.x.theme ?? "default") === k, act: () => gk.setX("theme", k) })) },
      { label: T("Во весь экран", "Full Screen"), key: "F11", checked: gk.fullscreen, act: () => gk.setFull(!gk.fullscreen) },
      SEP,
      { label: T("Остановить", "Stop"), key: "Esc", disabled: !sim.tab?.busy, act: () => sim.stop() }, { label: T("Обновить", "Reload"), key: "Ctrl+R", act: () => sim.reload() },
      SEP,
      { label: `${T("Масштаб", "Zoom")} (${Math.round(sim.zoom * 100)}%)`, items: [{ label: T("Крупнее", "Larger"), key: "Ctrl++", act: () => sim.zoomIn() }, { label: T("Мельче", "Smaller"), key: "Ctrl+-", act: () => sim.zoomOut() }, { label: "100%", key: "Ctrl+0", checked: sim.zoom === 1, act: () => sim.setZoom(1) }] },
      { label: T("Стиль страницы", "Use Style"), items: [{ label: T("Без стиля", "None"), checked: gk.noStyle, act: () => setNoStyle(gk, true) }, { label: T("Основной стиль", "Default Style"), checked: !gk.noStyle, act: () => setNoStyle(gk, false) }] },
      SEP,
      { label: T("Исходный код страницы", "Page Source"), key: "Ctrl+U", disabled: !web, act: () => sim.newTab("view-source:" + sim.url) }, { label: T("Информация о странице", "Page Info"), key: "Ctrl+I", disabled: !web, act: () => pageInfo(gk) },
    ] },
    { label: T("Переход", "Go"), items: [
      { label: T("Назад", "Back"), key: "Alt+←", disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), key: "Alt+→", disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Домой", "Home"), key: "Alt+Home", act: o.home },
      SEP,
      { label: T("Журнал", "History"), key: "Ctrl+H", act: () => o.side("history") }, { label: T("Вернуть закрытую вкладку", "Undo Closed Tab"), key: "Ctrl+Shift+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() }, { label: T("Восстановить прошлый сеанс", "Restore Last Session"), disabled: !hasSession(gk), act: () => restoreSession(gk) },
      ...(sim.tab ? [SEP, ...sim.tab.h.map((u, i): MenuItem => ({ label: sim.visits.find((v) => v.url === u)?.title ?? u, checked: i === sim.tab.i, act: () => { sim.tab.i = i; sim.reload(); } })).reverse().slice(0, 10)] : []),
    ] },
    { label: T("Закладки", "Bookmarks"), items: [
      { label: sim.isBookmarked() ? T("Изменить закладку...", "Edit This Bookmark...") : T("Добавить страницу в закладки", "Bookmark This Page"), key: "Ctrl+D", disabled: !web, act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
      { label: T("Все закладки", "Manage Bookmarks"), key: "Ctrl+B", act: () => o.side("bookmarks") },
      ...(sim.bookmarks.length ? [SEP, ...sim.bookmarks.map((b) => ({ label: b.title, act: () => sim.go(b.url) }))] : []),
    ] },
    { label: T("Инструменты", "Tools"), items: [
      { label: T("Поиск в Интернете", "Search the Web"), key: "Ctrl+Shift+F", act: () => sim.go("search.ice/") },
      SEP,
      { label: T("Менеджер загрузок", "Download Manager"), act: () => gk.openAbout("about:downloads") }, { label: T("Менеджер дополнений", "Add-ons Manager"), act: () => gk.openAbout("about:addons") }, { label: T("Менеджер паролей", "Password Manager"), act: () => gk.openAbout("about:logins") },
      SEP,
      { label: T("Удалить личные данные...", "Clear Private Data..."), key: "Ctrl+Shift+Del", act: () => clearHistory(gk) },
    ] },
    { label: T("Окно", "Window"), items: [
      { label: T("Браузер", "Browser"), key: "Ctrl+1", checked: !suite.wins.some((w) => suite.front(w.kind)), act: () => suite.navigator() }, prog("mail", T("Почта и новости", "Mail & Newsgroups"), "Ctrl+2"), prog("editor", "Composer", "Ctrl+4"), prog("book", T("Адресная книга", "Address Book"), "Ctrl+5"), prog("chat", T("Чат ChatZilla", "IRC Chat")),
      ...(sim.tabs.length > 1 ? [SEP, ...sim.tabs.map((t, i) => ({ label: gk.titleOf(t), checked: i === sim.ti, act: () => sim.switchTab(i) }))] : []),
    ] },
    { label: T("Справка", "Help"), items: [
      { label: T("Содержание справки", "Help Contents"), key: "F1", act: () => sim.newTab("wiki.ice/" + gk.b.id) }, { label: T("Информация для решения проблем", "Troubleshooting Information"), act: () => gk.openAbout("about:support") },
      SEP,
      { label: T("О SeaMonkey", "About SeaMonkey"), act: () => aboutBrowser(gk) }, { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ];
}
