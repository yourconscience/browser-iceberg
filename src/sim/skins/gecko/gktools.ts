// Toolbar buttons of the Gecko skins: what Customize Toolbar can move between the toolbar and
// the palette, and what each button does.
import type { Gk } from "./gecko.svelte";
import { isWeb } from "./gecko.svelte";
import { shot } from "./gkmenus";

export interface Tool {
  id: string;
  icon: string;
  label: string;
  act: (el: Element | null) => void;
  on?: boolean;
  disabled?: boolean;
  /** Takes room in the toolbar without being a button. */
  space?: boolean;
}

/** Every item the palette knows, in palette order. */
export const TOOL_IDS = ["home", "sidebar", "bookmarks", "history", "downloads", "logins", "account", "newwin", "newpriv", "print", "find", "fullscreen", "save", "shot", "zoom", "settings", "theme", "spring"];

export function tool(gk: Gk, id: string): Tool | null {
  const sim = gk.sim, T = gk.t.bind(gk), B = gk.brand;
  switch (id) {
    case "back": return { id, icon: "arrow-left", label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() };
    case "fwd": return { id, icon: "arrow-right", label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() };
    case "reload": return sim.tab?.busy ? { id, icon: "x", label: T("Остановить", "Stop"), act: () => sim.stop() } : { id, icon: "arrow-clockwise", label: T("Обновить", "Reload"), act: () => sim.reload() };
    case "stop": return { id, icon: "x", label: T("Остановить", "Stop"), disabled: !sim.tab?.busy, act: () => sim.stop() };
    case "search": return { id, icon: "magnifying-glass", label: T("Панель поиска", "Search"), space: true, act: () => {} };
    case "home": return { id, icon: "house", label: T("Домой", "Home"), act: () => sim.home() };
    case "sidebar": return { id, icon: "sidebar-simple", label: gk.vertical ? (gk.sideWide ? T("Свернуть боковую панель", "Collapse sidebar") : T("Развернуть боковую панель", "Expand sidebar")) : T("Боковая панель", "Show sidebars"), on: gk.vertical ? gk.sideWide : gk.launcher, act: () => toggleSide(gk) };
    case "bookmarks": return { id, icon: "bookmarks-simple", label: T("Меню закладок", "Bookmarks menu"), act: (el) => gk.openPanel("sub-bookmarks", el) };
    case "history": return { id, icon: "clock-counter-clockwise", label: T("История", "History"), act: (el) => gk.openPanel("sub-history", el) };
    case "downloads": return { id, icon: "download-simple", label: T("Загрузки", "Downloads"), act: (el) => gk.openPanel("downloads", el) };
    case "logins": return { id, icon: "lock-key", label: T("Пароли", "Passwords"), act: () => gk.openAbout("about:logins") };
    case "account": return B.account ? { id, icon: "user-circle", label: T("Аккаунт", "Account"), act: (el) => gk.openPanel("account", el) } : null;
    case "newwin": return { id, icon: "browser", label: T("Новое окно", "New window"), act: () => gk.newWindow(false) };
    case "newpriv": return B.alwaysPrivate ? null : { id, icon: "mask", label: T("Новое приватное окно", "New private window"), act: () => gk.newWindow(true) };
    case "print": return { id, icon: "printer", label: T("Печать", "Print"), act: () => gk.openPanel("print", null) };
    case "find": return { id, icon: "magnifying-glass", label: T("Найти на странице", "Find in page"), on: gk.findOpen, act: () => { gk.findOpen = !gk.findOpen; if (gk.findOpen) gk.findFocus++; else sim.find = null; } };
    case "fullscreen": return { id, icon: gk.fullscreen ? "arrows-in" : "arrows-out", label: T("Во весь экран", "Full screen"), act: () => gk.setFull(!gk.fullscreen) };
    case "save": return { id, icon: "floppy-disk", label: T("Сохранить страницу", "Save page"), act: () => gk.savePage() };
    case "shot": return { id, icon: "scissors", label: T("Скриншот", "Screenshot"), disabled: !isWeb(sim.url), act: () => shot(gk) };
    case "zoom": return { id, icon: "magnifying-glass-plus", label: T("Масштаб", "Zoom controls"), act: () => sim.zoomIn() };
    case "settings": return { id, icon: "gear-six", label: T("Настройки", "Settings"), act: () => gk.openAbout("about:preferences") };
    case "theme": return { id, icon: "circle-half", label: T("Сменить тему", "Switch theme"), act: () => gk.setTheme(gk.dark ? "light" : "dark") };
    case "security": return B.security ? { id, icon: "lv-" + gk.level, label: T("Уровень безопасности", "Security level"), act: (el) => gk.openPanel("security", el) } : null;
    case "identity": return B.security ? { id, icon: "broom", label: T("Новая личность...", "New identity..."), act: () => gk.newIdentity() } : null;
    case "spring": return { id, icon: "arrows-out", label: T("Растягивающийся интервал", "Flexible space"), space: true, act: () => {} };
    case "url": return { id, icon: "globe", label: T("Адресная строка", "Address bar"), space: true, act: () => {} };
  }
  return null;
}

export function toggleSide(gk: Gk) {
  if (gk.vertical) { gk.sideWide = !gk.sideWide; return; }
  gk.launcher = !gk.launcher;
  if (!gk.launcher) gk.sidebar = null;
}
export function openSide(gk: Gk, id: string) { gk.sidebar = gk.sidebar === id ? null : id; if (gk.sidebar) gk.launcher = true; }
