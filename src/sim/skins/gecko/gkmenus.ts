// Menus of the Gecko skins: the app menu, tab and page context menus, the classic menu bar and
// keyboard shortcuts. Every item does something visible in the simulation.
import type { Item, Gk } from "./gecko.svelte";
import { isWeb, readerable, hostOf } from "./gecko.svelte";
import type { Menu, MenuItem } from "$sim/parts/menus";
import { copySelection } from "$sim/parts/menus";

const SEP: Item = { sep: true };

export function zoomPct(gk: Gk) { return Math.round(gk.sim.zoom * 100) + "%"; }

export function printItem(gk: Gk): Item {
  return { label: gk.t("Печать...", "Print..."), icon: "printer", key: "Ctrl+P", act: () => gk.openPanel("print", null) };
}

export function bookmarksSub(gk: Gk): Item[] {
  const sim = gk.sim, T = gk.t.bind(gk);
  const on = sim.isBookmarked();
  const vis = gk.pref<string>("browser.toolbars.bookmarks.visibility");
  return [
    { label: on ? T("Изменить закладку...", "Edit bookmark...") : T("Добавить вкладку в закладки", "Bookmark current tab"), icon: on ? "star" : "star", key: "Ctrl+D", disabled: !isWeb(sim.url), act: () => { if (!on) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
    { label: T("Поиск в закладках", "Search bookmarks"), icon: "magnifying-glass", act: () => { gk.panel = null; urlMode(gk, "bookmarks"); } },
    ...(vis !== undefined ? [{ label: T("Панель закладок", "Bookmarks toolbar"), icon: "bookmarks-simple", checked: vis === "always", act: () => gk.setPref("browser.toolbars.bookmarks.visibility", vis === "always" ? "newtab" : "always") }] : []),
    SEP,
    { header: T("Недавние закладки", "Recent bookmarks") },
    ...sim.bookmarks.slice(-8).reverse().map((b) => ({ label: b.title, icon: "fav:" + b.url, act: () => sim.go(b.url) })),
    SEP,
    { label: T("Управление закладками", "Manage bookmarks"), key: "Ctrl+Shift+O", act: () => { gk.panel = null; gk.sidebar = "bookmarks"; } },
  ];
}

export function historySub(gk: Gk): Item[] {
  const sim = gk.sim, T = gk.t.bind(gk);
  const recent = [...sim.visits].reverse().slice(0, 10);
  const closed = [...sim.closed].reverse().slice(0, 8);
  return [
    { label: T("Недавно закрытые вкладки", "Recently closed tabs"), icon: "tabs", disabled: !closed.length, sub: closed.map((c, j) => ({ label: c.h[c.i] ?? "", act: () => reopenAt(gk, sim.closed.length - 1 - j) })) },
    { label: T("Недавно закрытые окна", "Recently closed windows"), icon: "browsers", disabled: true },
    { label: T("Восстановить предыдущую сессию", "Restore previous session"), icon: "clock-counter-clockwise", disabled: !hasSession(gk), act: () => restoreSession(gk) },
    SEP,
    { label: T("Удалить историю...", "Clear recent history..."), icon: "trash", key: "Ctrl+Shift+Del", act: () => clearHistory(gk) },
    SEP,
    { header: T("Недавняя история", "Recent history") },
    ...(recent.length ? recent.map((v) => ({ label: v.title || v.url, icon: "fav:" + v.url, act: () => sim.go(v.url) })) : [{ label: gk.noHistory ? T("История не сохраняется", "History is not being kept") : T("Пока пусто", "Nothing here yet"), disabled: true }]),
    SEP,
    { label: T("Управление журналом", "Manage history"), key: "Ctrl+Shift+H", act: () => { gk.panel = null; gk.sidebar = "history"; } },
  ];
}

function reopenAt(gk: Gk, idx: number) {
  const sim = gk.sim;
  const c = sim.closed[idx];
  if (!c) return;
  sim.closed = [...sim.closed.slice(0, idx), ...sim.closed.slice(idx + 1), c];
  sim.reopenClosed();
}

export function clearHistory(gk: Gk) {
  const sim = gk.sim, T = gk.t.bind(gk);
  gk.panel = null;
  sim.confirm(
    T(`Удалить историю посещений (${sim.visits.length}), недавно закрытые вкладки и список загрузок?`, `Clear browsing history (${sim.visits.length} pages), recently closed tabs and the downloads list?`),
    () => { sim.visits = []; sim.closed = []; gk.downloads = []; gk.say(T("История удалена.", "History cleared.")); },
    { title: T("Удаление данных браузера", "Clear browsing data and cookies"), icon: "warn", buttons: [{ label: T("Удалить", "Clear"), primary: true, act: () => { sim.visits = []; sim.closed = []; gk.downloads = []; gk.say(T("История удалена.", "History cleared.")); } }, { label: T("Отмена", "Cancel") }] },
  );
}

export function hasSession(gk: Gk) { return gk.sim.getState<string[]>("gk.session", []).length > 0; }
export function saveSession(gk: Gk) {
  const urls = gk.sim.tabs.map((t) => t.h[t.i]).filter((u): u is string => !!u && isWeb(u));
  gk.sim.setState("gk.session", urls);
}
export function restoreSession(gk: Gk) {
  const urls = gk.sim.getState<string[]>("gk.session", []);
  gk.panel = null;
  for (const u of urls) if (!gk.sim.tabs.some((t) => t.h[t.i] === u)) gk.sim.newTab(u);
}

export function urlMode(gk: Gk, mode: string) {
  gk.urlMode = mode;
  gk.urlFocus++;
}

export function shot(gk: Gk) { gk.panel = null; gk.menu = null; if (isWeb(gk.sim.url) || gk.sim.page) gk.shot = "pick"; }

export function toggleReader(gk: Gk) {
  const sim = gk.sim;
  if (gk.reader && gk.reader.id === sim.tab?.id) gk.reader = null;
  else if (readerable(sim) || (gk.brand.kind === "basilisk" && isWeb(sim.url))) gk.reader = { id: sim.tab.id, url: sim.url };
}

export function translateItem(gk: Gk): Item | null {
  if (!gk.brand.translations || gk.pref("browser.translations.enable") === false) return null;
  return { label: gk.t("Перевести страницу...", "Translate page..."), icon: "translate", disabled: !isWeb(gk.sim.url), act: () => gk.openPanel("translate", "url-translate") };
}

export function aboutBrowser(gk: Gk) { gk.panel = null; gk.menu = null; gk.openPanel("about", null); }

export function helpSub(gk: Gk): Item[] {
  const T = gk.t.bind(gk), n = gk.brand.name, sim = gk.sim;
  return [
    { label: T("Получить помощь", "Get help"), icon: "question", act: () => sim.newTab("wiki.ice/" + gk.b.id) },
    { label: T("Режим устранения неполадок...", "Troubleshoot mode..."), icon: "wrench", checked: gk.troubleshoot, act: () => {
      if (gk.troubleshoot) { gk.troubleshoot = false; gk.refreshPage(); gk.say(T("Режим устранения неполадок выключен.", "Troubleshoot mode is off.")); return; }
      sim.confirm(T(`Перезапустить ${n} в режиме устранения неполадок? Расширения и темы будут временно отключены.`, `Restart ${n} in Troubleshoot Mode? Extensions and themes will be turned off for now.`), () => { gk.troubleshoot = true; gk.refreshPage(); gk.say(T("Режим устранения неполадок: расширения и темы отключены.", "Troubleshoot mode: extensions and themes are off.")); },
        { title: T("Режим устранения неполадок", "Troubleshoot mode"), icon: "question" });
    } },
    { label: T("Информация для решения проблем", "More troubleshooting information"), icon: "info", act: () => gk.openAbout("about:support") },
    SEP,
    { label: T(`О ${n === "Firefox" ? "Firefox" : n}`, `About ${n}`), icon: "info", act: () => aboutBrowser(gk) },
    { label: T("Карточка на айсберге", "Card on the iceberg"), icon: "iceberg", act: () => sim.info() },
  ];
}

export function toolsSub(gk: Gk): Item[] {
  const T = gk.t.bind(gk), sim = gk.sim;
  return [
    ...(gk.brand.kind !== "zen" ? [{ label: T("Настроить панель инструментов...", "Customize toolbar..."), icon: "paint-brush", act: () => gk.openAbout("about:customizing") }] : []),
    { label: T("Скриншот", "Screenshot"), icon: "scissors", key: "Ctrl+Shift+S", disabled: !isWeb(sim.url), act: () => shot(gk) },
    SEP,
    { header: T("Инструменты браузера", "Browser tools") },
    { label: T("Диспетчер задач", "Task Manager"), icon: "cpu", key: "Shift+Esc", act: () => gk.openAbout("about:processes") },
    { label: T("Исходный код страницы", "Page Source"), icon: "code", key: "Ctrl+U", disabled: !isWeb(sim.url), act: () => { gk.panel = null; sim.newTab("view-source:" + sim.url); } },
    { label: T("Расширенные настройки (about:config)", "Advanced preferences (about:config)"), icon: "sliders", act: () => gk.openAbout("about:config") },
  ];
}

/** The Proton app menu (the ≡ button). */
export function appMenu(gk: Gk): Item[] {
  const sim = gk.sim, T = gk.t.bind(gk), B = gk.brand;
  const tor = B.kind === "tor";
  const out: Item[] = [];
  if (B.account && !(B.kind === "librewolf" && !gk.pref("identity.fxaccounts.enabled"))) { out.push({ account: true }, SEP); }
  if (tor) {
    out.push(
      { label: T("Новая личность", "New identity"), icon: "broom", key: "Ctrl+Shift+U", act: () => gk.newIdentity() },
      { label: T("Новая цепочка Tor для этого сайта", "New Tor circuit for this site"), icon: "graph", key: "Ctrl+Shift+L", disabled: !isWeb(sim.url), act: () => { gk.newCircuit(hostOf(sim.url)); gk.panel = null; gk.say(T("Построена новая цепочка для " + hostOf(sim.url), "New circuit built for " + hostOf(sim.url))); } },
      SEP,
    );
  }
  out.push(
    { label: T("Новая вкладка", "New tab"), icon: "plus", key: "Ctrl+T", act: () => gk.newTab() },
    ...(gk.compact ? [] : [{ label: T("Новое окно", "New window"), icon: "browser", key: "Ctrl+N", act: () => gk.newWindow(false) }]),
  );
  if (!B.alwaysPrivate) out.push({ label: gk.compact ? T("Новая приватная вкладка", "New private tab") : T("Новое приватное окно", "New private window"), icon: "mask", key: "Ctrl+Shift+P", act: () => gk.newWindow(true) });
  if (B.privateTabs) out.push({ label: T("Новая приватная вкладка", "New private tab"), icon: "mask", key: "Ctrl+Alt+P", act: () => { gk.panel = null; gk.newPrivateTab(); } });
  out.push(
    SEP,
    { label: T("Закладки", "Bookmarks"), icon: "star", sub: bookmarksSub(gk) },
    { label: T("История", "History"), icon: "clock-counter-clockwise", sub: historySub(gk) },
    { label: T("Загрузки", "Downloads"), icon: "download-simple", key: "Ctrl+Shift+Y", act: () => gk.openAbout("about:downloads") },
    { label: T("Пароли", "Passwords"), icon: "lock-key", act: () => gk.openAbout("about:logins") },
    { label: T("Дополнения и темы", "Add-ons and themes"), icon: "puzzle-piece", key: "Ctrl+Shift+A", act: () => gk.openAbout("about:addons") },
    SEP,
    printItem(gk),
    { label: T("Сохранить страницу как...", "Save page as..."), icon: "floppy-disk", key: "Ctrl+S", disabled: !sim.page, act: () => { gk.panel = null; gk.savePage(); } },
    { label: T("Найти на странице...", "Find in page..."), icon: "magnifying-glass", key: "Ctrl+F", act: () => { gk.panel = null; gk.findOpen = true; gk.findFocus++; } },
  );
  const tr = translateItem(gk);
  if (tr) out.push(tr);
  out.push(
    { zoom: true },
    SEP,
    { label: T("Настройки", "Settings"), icon: "gear-six", act: () => gk.openAbout("about:preferences") },
    { label: T("Другие инструменты", "More tools"), icon: "wrench", sub: toolsSub(gk) },
  );
  if (B.kind === "firefox") out.push({ label: T("Сообщить о проблеме с сайтом", "Report broken site"), icon: "warning", disabled: !isWeb(sim.url), act: () => gk.openPanel("report", "appmenu") });
  out.push(
    { label: T("Справка", "Help"), icon: "question", sub: helpSub(gk) },
    SEP,
    { label: T("Выход", "Quit"), icon: "power", key: "Ctrl+Shift+Q", act: () => gk.quit() },
  );
  return out;
}

// ---------- context menus ----------
export function tabMenu(gk: Gk, i: number): Item[] {
  const sim = gk.sim, T = gk.t.bind(gk);
  const t = sim.tabs[i];
  if (!t) return [];
  const g = gk.groupOf(t.id);
  const groupsOn = gk.groupsOn;
  const others = gk.groups.filter((x) => x.id !== g?.id);
  const left = sim.tabs.slice(0, i).filter((x) => !x.pinned).map((x) => x.id);
  const right = sim.tabs.slice(i + 1).map((x) => x.id);
  const rest = sim.tabs.filter((x) => x.id !== t.id && !x.pinned).map((x) => x.id);
  const items: Item[] = [{ label: T("Новая вкладка", "New tab"), act: () => { gk.newTab(); sim.moveTab(sim.ti, Math.min(i + 1, sim.tabs.length - 1)); } }];
  if (groupsOn) {
    if (others.length) items.push({ label: T("Добавить вкладку в группу", "Add tab to group"), sub: [{ label: T("Новая группа", "New group"), icon: "plus", act: () => newGroup(gk, [t.id]) }, SEP, ...others.map((x) => ({ label: x.name || T("Безымянная группа", "Unnamed group"), color: x.color, act: () => gk.addToGroup(t.id, x.id) }))] });
    else items.push({ label: T("Добавить вкладку в новую группу", "Add tab to new group"), act: () => newGroup(gk, [t.id]) });
    if (g) items.push({ label: T("Удалить из группы", "Remove from group"), act: () => gk.ungroup(t.id) });
  }
  if (!gk.compact && ["firefox", "floorp", "zen"].includes(gk.brand.kind)) {
    const sp = gk.splitOf(t.id);
    if (sp) items.push({ label: T("Разделить вкладки", "Separate split view"), act: () => (gk.splits = gk.splits.filter((x) => x.id !== sp.id)) });
    else if (i !== sim.ti) items.push({ label: T("Открыть рядом с текущей", "Open in split view"), act: () => gk.splitWith(t.id) });
    else items.push({ label: T("Разделить экран", "Add split view"), act: () => gk.splitNew() });
  }
  items.push(
    SEP,
    { label: T("Обновить вкладку", "Reload tab"), key: "Ctrl+R", act: () => { sim.switchTab(i); sim.reload(); } },
    { label: t.muted ? T("Включить звук во вкладке", "Unmute tab") : T("Отключить звук во вкладке", "Mute tab"), key: "Ctrl+M", act: () => (t.muted = !t.muted) },
    { label: t.pinned ? T("Открепить вкладку", "Unpin tab") : T("Закрепить вкладку", "Pin tab"), act: () => pin(gk, i) },
    { label: T("Дублировать вкладку", "Duplicate tab"), act: () => sim.duplicateTab(i) },
    { label: T("Добавить вкладку в закладки...", "Bookmark tab..."), disabled: !isWeb(t.h[t.i] ?? ""), act: () => { sim.toggleBookmark(t.h[t.i], t.title); gk.say(sim.isBookmarked(t.h[t.i]) ? T("Добавлено в закладки", "Saved to bookmarks") : T("Закладка удалена", "Bookmark removed")); } },
    { label: T("Переместить вкладку", "Move tab"), sub: [
      { label: T("В начало", "Move to start"), disabled: i === 0, act: () => sim.moveTab(i, 0) },
      { label: T("В конец", "Move to end"), disabled: i === sim.tabs.length - 1, act: () => sim.moveTab(i, sim.tabs.length - 1) },
      { label: T("В новое окно", "Move to new window"), disabled: sim.tabs.length < 2, act: () => moveToWindow(gk, i) },
    ] },
    SEP,
    { label: T("Закрыть вкладку", "Close tab"), key: "Ctrl+W", act: () => gk.closeTab(i) },
    { label: T("Закрыть несколько вкладок", "Close multiple tabs"), sub: [
      { label: T("Закрыть вкладки слева", "Close tabs to the left"), disabled: !left.length, act: () => gk.closeTabs(left) },
      { label: T("Закрыть вкладки справа", "Close tabs to the right"), disabled: !right.length, act: () => gk.closeTabs(right) },
      { label: T("Закрыть другие вкладки", "Close other tabs"), disabled: !rest.length, act: () => gk.closeTabs(rest) },
    ] },
    { label: T("Восстановить закрытую вкладку", "Reopen closed tab"), key: "Ctrl+Shift+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
  );
  return items;
}

export function newGroup(gk: Gk, ids: number[]) {
  const g = gk.createGroup(ids);
  queueMicrotask(() => gk.openPanel("group", `group-${g.id}`, { id: g.id, fresh: true }));
}

export function pin(gk: Gk, i: number) {
  const sim = gk.sim;
  const t = sim.tabs[i];
  if (!t) return;
  t.pinned = !t.pinned;
  const pinned = sim.tabs.filter((x) => x.pinned).length;
  if (t.pinned) { gk.ungroup(t.id); sim.moveTab(i, pinned - 1); }
  else sim.moveTab(i, pinned);
}

function moveToWindow(gk: Gk, i: number) {
  const sim = gk.sim;
  const t = sim.tabs[i];
  const url = t.h[t.i];
  gk.closeTab(i);
  gk.newWindow(gk.priv);
  if (url) sim.go(url);
}

export function groupMenu(gk: Gk, gid: number): Item[] {
  const T = gk.t.bind(gk);
  const g = gk.groups.find((x) => x.id === gid);
  if (!g) return [];
  return [
    { label: T("Изменить группу", "Edit group"), act: () => gk.openPanel("group", `group-${g.id}`, { id: g.id }) },
    { label: g.collapsed ? T("Развернуть группу", "Expand group") : T("Свернуть группу", "Collapse group"), act: () => (g.collapsed = !g.collapsed) },
    { label: T("Новая вкладка в группе", "New tab in group"), act: () => { gk.newTab(); gk.addToGroup(gk.sim.tab.id, g.id); g.collapsed = false; } },
    { label: T("Переместить группу в новое окно", "Move group to new window"), act: () => {
      const urls = g.tabs.map((id) => gk.sim.tabs.find((t) => t.id === id)).filter(Boolean).map((t) => t!.h[t!.i]).filter(Boolean) as string[];
      gk.closeTabs([...g.tabs]);
      gk.newWindow(gk.priv);
      urls.forEach((u, k) => (k === 0 ? gk.sim.go(u) : gk.sim.newTab(u)));
    } },
    SEP,
    { label: T("Разгруппировать вкладки", "Ungroup tabs"), act: () => (gk.groups = gk.groups.filter((x) => x.id !== g.id)) },
    { label: T("Закрыть группу", "Delete group"), act: () => { const ids = [...g.tabs]; gk.groups = gk.groups.filter((x) => x.id !== g.id); if (ids.length >= gk.sim.tabs.length) gk.newTab(); gk.closeTabs(ids); } },
  ];
}

/** Right click inside the page. */
export function pageMenu(gk: Gk, link: string | null, sel: string, extra: Item[] = []): Item[] {
  const sim = gk.sim, T = gk.t.bind(gk);
  if (link) {
    const abs = /^https?:/.test(link);
    return [
      { label: T("Открыть ссылку в новой вкладке", "Open link in new tab"), act: () => (abs ? window.open(link, "_blank", "noopener") : bgTab(gk, link)) },
      { label: T("Открыть ссылку в новом окне", "Open link in new window"), disabled: abs, act: () => { gk.newWindow(false); sim.go(link); } },
      ...(!gk.brand.alwaysPrivate ? [{ label: T("Открыть ссылку в новом приватном окне", "Open link in new private window"), disabled: abs, act: () => { gk.newWindow(true); sim.go(link); } }] : []),
      ...(!gk.compact && !abs && ["firefox", "floorp", "zen"].includes(gk.brand.kind) ? [{ label: T("Открыть ссылку в разделённом экране", "Open link in split view"), act: () => gk.splitNew(4, link) }] : []),
      ...extra,
      SEP,
      { label: T("Добавить ссылку в закладки...", "Bookmark link..."), disabled: abs, act: () => { sim.toggleBookmark(link, link); gk.say(T("Ссылка добавлена в закладки", "Link bookmarked")); } },
      { label: T("Копировать ссылку", "Copy link"), act: () => { navigator.clipboard?.writeText(abs ? link : "https://" + link).catch(() => {}); gk.say(T("Ссылка скопирована", "Link copied")); } },
    ];
  }
  const items: Item[] = [
    { label: T("Назад", "Back"), icon: "arrow-left", key: "Alt+←", disabled: !sim.canBack, act: () => sim.back() },
    { label: T("Вперёд", "Forward"), icon: "arrow-right", key: "Alt+→", disabled: !sim.canFwd, act: () => sim.fwd() },
    { label: T("Обновить", "Reload"), icon: "arrow-clockwise", key: "Ctrl+R", act: () => sim.reload() },
    { label: sim.isBookmarked() ? T("Изменить закладку", "Edit bookmark") : T("Добавить страницу в закладки", "Bookmark page"), icon: "star", key: "Ctrl+D", disabled: !isWeb(sim.url), act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
    SEP,
  ];
  if (sel) {
    items.push(
      { label: T("Копировать", "Copy"), key: "Ctrl+C", act: copySelection },
      { label: T(`Искать в Ледорубе «${sel.slice(0, 18)}${sel.length > 18 ? "..." : ""}»`, `Search Icepick for "${sel.slice(0, 18)}${sel.length > 18 ? "..." : ""}"`), act: () => sim.newTab("search.ice/?q=" + encodeURIComponent(sel)) },
      SEP,
    );
  }
  items.push(
    { label: T("Сохранить страницу как...", "Save page as..."), key: "Ctrl+S", disabled: !sim.page, act: () => gk.savePage() },
    { label: T("Выделить всё", "Select all"), key: "Ctrl+A", act: () => sim.selectAll() },
    ...extra,
    ...(gk.classic ? [] : [SEP, { label: T("Сделать скриншот", "Take screenshot"), key: "Ctrl+Shift+S", act: () => shot(gk) }]),
  );
  const tr = translateItem(gk);
  if (tr) items.push(tr);
  items.push(SEP, { label: T("Исходный код страницы", "View page source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url) });
  return items;
}

/** Ctrl+click or middle click: a new tab in the background. */
export function bgTab(gk: Gk, url: string) {
  const sim = gk.sim;
  const cur = sim.ti;
  const opener = sim.tab?.id;
  const priv = gk.privTabActive;
  sim.newTab(url);
  const id = sim.tab.id;
  if (priv) gk.privTabs = [...gk.privTabs, id];
  if (opener != null) gk.opener = { ...gk.opener, [id]: opener };
  const g = opener != null ? gk.groupOf(opener) : undefined;
  if (g) gk.addToGroup(id, g.id);
  else sim.moveTab(sim.ti, Math.min(cur + 1 + countKids(gk, opener ?? -1, id), sim.tabs.length - 1));
  const idx = sim.tabs.findIndex((t) => t.id === opener);
  if (idx >= 0) sim.switchTab(idx);
}
function countKids(gk: Gk, opener: number, except: number) {
  return Object.entries(gk.opener).filter(([k, v]) => v === opener && +k !== except && gk.sim.tabs.some((t) => t.id === +k)).length;
}

// ---------- the classic menu bar (Alt) ----------
export function menuBar(gk: Gk): Menu[] {
  const sim = gk.sim, T = gk.t.bind(gk), n = gk.brand.name;
  const vis = gk.pref<string>("browser.toolbars.bookmarks.visibility");
  const m = (items: Item[]): MenuItem[] => items.filter((x) => !x.header && !x.zoom && !x.account).map((x) => (x.sep ? { label: "", sep: true } : { label: x.label ?? "", key: x.key, act: x.act, checked: x.checked, disabled: x.disabled, items: x.sub ? m(x.sub) : undefined }));
  const noStyle = sim.capsOverride.css === 0;
  return [
    { label: T("Файл", "File"), items: m([
      { label: T("Новая вкладка", "New Tab"), key: "Ctrl+T", act: () => gk.newTab() },
      { label: T("Новое окно", "New Window"), key: "Ctrl+N", act: () => gk.newWindow(false) },
      ...(!gk.brand.alwaysPrivate ? [{ label: T("Новое приватное окно", "New Private Window"), key: "Ctrl+Shift+P", act: () => gk.newWindow(true) }] : []),
      { label: T("Открыть адрес...", "Open Location..."), key: "Ctrl+L", act: () => gk.urlFocus++ },
      SEP,
      { label: T("Закрыть вкладку", "Close Tab"), key: "Ctrl+W", act: () => gk.closeTab() },
      { label: T("Закрыть окно", "Close Window"), key: "Ctrl+Shift+W", act: () => gk.closeWindow() },
      SEP,
      { label: T("Сохранить страницу как...", "Save Page As..."), key: "Ctrl+S", act: () => gk.savePage() },
      SEP,
      printItem(gk),
      SEP,
      { label: T("Выход", "Exit"), key: "Ctrl+Shift+Q", act: () => gk.quit() },
    ]) },
    { label: T("Правка", "Edit"), items: m([
      { label: T("Копировать", "Copy"), key: "Ctrl+C", act: copySelection },
      { label: T("Выделить всё", "Select All"), key: "Ctrl+A", act: () => sim.selectAll() },
      SEP,
      { label: T("Найти на странице...", "Find in Page..."), key: "Ctrl+F", act: () => { gk.findOpen = true; gk.findFocus++; } },
      { label: T("Найти ещё раз", "Find Again"), key: "F3", disabled: !sim.find?.count, act: () => sim.findStep(1) },
      SEP,
      { label: T("Настройки", "Settings"), act: () => gk.openAbout("about:preferences") },
    ]) },
    { label: T("Вид", "View"), items: m([
      { label: T("Панели инструментов", "Toolbars"), sub: [
        { label: T("Панель меню", "Menu Bar"), checked: gk.menubar, act: () => (gk.menubar = !gk.menubar) },
        ...(vis !== undefined ? [{ label: T("Панель закладок: всегда", "Bookmarks Toolbar: Always Show"), checked: vis === "always", act: () => gk.setPref("browser.toolbars.bookmarks.visibility", "always") },
          { label: T("Панель закладок: на новой вкладке", "Bookmarks Toolbar: Only on New Tab"), checked: vis === "newtab", act: () => gk.setPref("browser.toolbars.bookmarks.visibility", "newtab") },
          { label: T("Панель закладок: никогда", "Bookmarks Toolbar: Never Show"), checked: vis === "never", act: () => gk.setPref("browser.toolbars.bookmarks.visibility", "never") }] : []),
        SEP,
        { label: T("Настроить панель инструментов...", "Customize Toolbar..."), act: () => gk.openAbout("about:customizing") },
      ] },
      { label: T("Боковая панель", "Sidebar"), sub: [
        { label: T("Закладки", "Bookmarks"), key: "Ctrl+B", checked: gk.sidebar === "bookmarks", act: () => (gk.sidebar = gk.sidebar === "bookmarks" ? null : "bookmarks") },
        { label: T("История", "History"), key: "Ctrl+H", checked: gk.sidebar === "history", act: () => (gk.sidebar = gk.sidebar === "history" ? null : "history") },
        ...(gk.brand.sync ? [{ label: T("Синхронизированные вкладки", "Synced Tabs"), checked: gk.sidebar === "synced", act: () => (gk.sidebar = gk.sidebar === "synced" ? null : "synced") }] : []),
      ] },
      SEP,
      { label: T("Масштаб", "Zoom"), sub: [
        { label: T("Увеличить", "Zoom In"), key: "Ctrl++", act: () => sim.zoomIn() },
        { label: T("Уменьшить", "Zoom Out"), key: "Ctrl+-", act: () => sim.zoomOut() },
        { label: T("Сбросить", "Reset"), key: "Ctrl+0", disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
      ] },
      { label: T("Стиль страницы", "Page Style"), sub: [
        { label: T("Без стиля", "No Style"), checked: noStyle, act: () => setNoStyle(gk, true) },
        { label: T("Основной стиль страницы", "Basic Page Style"), checked: !noStyle, act: () => setNoStyle(gk, false) },
      ] },
      SEP,
      { label: T("Полноэкранный режим", "Enter Full Screen"), key: "F11", act: () => gk.setFull(!gk.fullscreen) },
      { label: gk.reader ? T("Закрыть вид для чтения", "Close Reader View") : T("Открыть в виде для чтения", "Enter Reader View"), key: "F9", disabled: !readerable(sim) && !gk.reader, act: () => toggleReader(gk) },
    ]) },
    { label: T("Журнал", "History"), items: m([
      { label: T("Показать весь журнал", "Show All History"), key: "Ctrl+Shift+H", act: () => (gk.sidebar = "history") },
      { label: T("Удалить недавнюю историю...", "Clear Recent History..."), key: "Ctrl+Shift+Del", act: () => clearHistory(gk) },
      { label: T("Восстановить предыдущую сессию", "Restore Previous Session"), disabled: !hasSession(gk), act: () => restoreSession(gk) },
      SEP,
      { label: T("Восстановить закрытую вкладку", "Reopen Closed Tab"), key: "Ctrl+Shift+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
      ...(sim.visits.length ? [SEP, ...[...sim.visits].reverse().slice(0, 10).map((v) => ({ label: v.title || v.url, act: () => sim.go(v.url) }))] : []),
    ]) },
    { label: T("Закладки", "Bookmarks"), items: m([
      { label: T("Управление закладками", "Manage Bookmarks"), key: "Ctrl+Shift+O", act: () => (gk.sidebar = "bookmarks") },
      { label: sim.isBookmarked() ? T("Изменить эту закладку", "Edit This Bookmark") : T("Добавить вкладку в закладки", "Bookmark Current Tab"), key: "Ctrl+D", disabled: !isWeb(sim.url), act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
      { label: T("Поиск в закладках", "Search Bookmarks"), act: () => urlMode(gk, "bookmarks") },
      SEP,
      ...sim.bookmarks.map((b) => ({ label: b.title, act: () => sim.go(b.url) })),
    ]) },
    { label: T("Инструменты", "Tools"), items: m([
      { label: T("Загрузки", "Downloads"), key: "Ctrl+Shift+Y", act: () => gk.openAbout("about:downloads") },
      { label: T("Дополнения и темы", "Add-ons and Themes"), key: "Ctrl+Shift+A", act: () => gk.openAbout("about:addons") },
      SEP,
      { label: T("Инструменты браузера", "Browser Tools"), sub: toolsSub(gk).filter((x) => !x.header) },
      { label: T("Информация о странице", "Page Info"), key: "Ctrl+I", disabled: !isWeb(sim.url), act: () => pageInfo(gk) },
      SEP,
      { label: T("Настройки", "Settings"), act: () => gk.openAbout("about:preferences") },
    ]) },
    { label: T("Справка", "Help"), items: m([
      ...helpSub(gk).slice(0, 3),
      SEP,
      { label: T(`О ${n}`, `About ${n}`), act: () => aboutBrowser(gk) },
      { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ]) },
  ];
}

export function setNoStyle(gk: Gk, on: boolean) {
  gk.noStyle = on;
  gk.refreshPage();
}

export function pageInfo(gk: Gk) {
  const sim = gk.sim, T = gk.t.bind(gk);
  const size = new Blob([sim.page?.html ?? ""]).size;
  const https = hostOf(sim.url) !== "penguin.ice";
  sim.alert(
    `${T("Заголовок", "Title")}: ${sim.tab?.title ?? ""}\n${T("Адрес", "Address")}: ${https ? "https" : "http"}://${sim.url}\n${T("Тип", "Type")}: text/html\n${T("Режим отображения", "Render mode")}: ${T("Стандартный", "Standards compliance mode")}\n${T("Кодировка", "Text encoding")}: UTF-8\n${T("Размер", "Size")}: ${(size / 1024).toFixed(1)} KB (${size} ${T("байт", "bytes")})\n${T("Безопасность", "Security")}: ${https ? T("соединение зашифровано", "connection encrypted") : T("соединение не зашифровано", "connection not encrypted")}`,
    { title: T("Информация о странице", "Page Info") + ": " + sim.url, icon: "info" },
  );
}

// ---------- keyboard ----------
export function gkKeys(gk: Gk, extra?: (e: KeyboardEvent, typing: boolean) => boolean) {
  return (e: KeyboardEvent, typing: boolean): boolean => {
    const sim = gk.sim;
    if (extra?.(e, typing)) return true;
    const k = e.key.toLowerCase();
    const c = e.ctrlKey || e.metaKey;
    if (e.key === "Escape") return gk.dismiss();
    if (sim.dialog) return false;
    if (c && e.shiftKey) {
      const map: Record<string, () => void> = {
        t: () => sim.reopenClosed(), p: () => !gk.brand.alwaysPrivate && gk.newWindow(true), n: () => {}, s: () => shot(gk),
        y: () => gk.openAbout("about:downloads"), a: () => gk.openAbout("about:addons"), b: () => { const v = gk.pref<string>("browser.toolbars.bookmarks.visibility"); if (v !== undefined) gk.setPref("browser.toolbars.bookmarks.visibility", v === "always" ? "never" : "always"); },
        h: () => (gk.sidebar = gk.sidebar === "history" ? null : "history"), o: () => (gk.sidebar = "bookmarks"), w: () => gk.closeWindow(), q: () => gk.quit(),
        delete: () => clearHistory(gk), u: () => gk.brand.kind === "tor" && gk.newIdentity(), l: () => gk.brand.kind === "tor" && isWeb(sim.url) && gk.newCircuit(hostOf(sim.url)),
      };
      if (map[k]) { map[k](); return true; }
      return false;
    }
    if (c && !e.altKey) {
      if (k === "tab") { const n = sim.tabs.length; sim.switchTab((sim.ti + (e.shiftKey ? n - 1 : 1)) % n); return true; }
      if (/^[1-9]$/.test(k)) { sim.switchTab(k === "9" ? sim.tabs.length - 1 : +k - 1); return true; }
      if (typing && /^[acvxz]$/.test(k)) return false;
      const map: Record<string, () => void> = {
        t: () => gk.newTab(), n: () => gk.newWindow(false), w: () => gk.closeTab(), l: () => gk.urlFocus++, k: () => urlMode(gk, "search"), r: () => sim.reload(),
        d: () => { if (isWeb(sim.url)) { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); } },
        f: () => { gk.findOpen = true; gk.findFocus++; }, g: () => sim.findStep(1), p: () => gk.openPanel("print", null), s: () => gk.savePage(),
        u: () => isWeb(sim.url) && sim.newTab("view-source:" + sim.url), h: () => (gk.sidebar = gk.sidebar === "history" ? null : "history"),
        b: () => (gk.sidebar = gk.sidebar === "bookmarks" ? null : "bookmarks"), "=": () => sim.zoomIn(), "+": () => sim.zoomIn(), "-": () => sim.zoomOut(), "0": () => sim.setZoom(1),
        m: () => { if (sim.tab) sim.tab.muted = !sim.tab.muted; }, i: () => isWeb(sim.url) && pageInfo(gk),
      };
      if (map[k]) { map[k](); return true; }
      return false;
    }
    if (e.key === "F5") { sim.reload(); return true; }
    if (e.key === "F6") { gk.urlFocus++; return true; }
    if (e.key === "F11") { gk.setFull(!gk.fullscreen); return true; }
    if (e.key === "F9") { toggleReader(gk); return true; }
    if (e.key === "F3") { if (sim.find) sim.findStep(e.shiftKey ? -1 : 1); else { gk.findOpen = true; gk.findFocus++; } return true; }
    if (e.altKey && k === "d") { gk.urlFocus++; return true; }
    if (e.altKey && e.key === "Home") { sim.home(); return true; }
    if (e.key === "Alt" && !typing && gk.pref("ui.key.menuAccessKeyFocuses") !== false && gk.brand.os !== "mac") { gk.menubar = !gk.menubar; return true; }
    if (!typing && e.key === "/" ) { gk.findOpen = true; gk.findFocus++; return true; }
    return false;
  };
}
