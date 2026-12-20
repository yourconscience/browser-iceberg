<!--
  Konqueror 3.5 (KDE, 2006), web browser and file manager in one window: Location menu, main and
  location toolbars with the spinning gear, bookmark toolbar, the navigation panel (F9), folders of
  a small real disk in four view modes, embedded viewers, man: and fish: addresses, tabs, split
  views, view profiles and the embedded terminal. Russian or English like KDE itself.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import { Sim, type Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, copySelection, printPage, type Menu, type MenuItem } from "$sim/parts/menus";
  import { os } from "$sim/skins/retro/os.svelte";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkSheet from "./WkSheet.svelte";
  import DomTree from "./DomTree.svelte";
  import KWin from "./kde/KWin.svelte";
  import KIcon from "./kde/KIcon.svelte";
  import KoView, { type ViewMode } from "./kde/KoView.svelte";
  import KoTerm from "./kde/KoTerm.svelte";
  import KoConfig, { KO_DEFAULTS, type KoCfg } from "./kde/KoConfig.svelte";
  import { diskOf, HOME, iconOf, kindOf, sizeOf, humanSize, dateOf, perms, type FNode } from "./kde/fs.svelte";
  import { toInternal, toShown, pathOf, placeTitle } from "./kde/addr";
  import { suggest } from "./wk.svelte";
  import "./kde/kde.css";
  import "./wkfonts.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const fs = diskOf(sim);

  // svelte-ignore state_referenced_locally
  let cfg = $state<KoCfg>({ ...KO_DEFAULTS, ...sim.getState<Partial<KoCfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let bars = $state(sim.getState("bars", { main: true, loc: true, marks: true, status: true }));
  $effect(() => sim.setState("bars", $state.snapshot(bars)));
  // svelte-ignore state_referenced_locally
  sim.start = "about:konqueror";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = toInternal(cfg.home, fs);

  // ---------- views: one per tab, two when split ----------
  let splits = $state<Record<number, { dir: "h" | "v"; sim: Sim }>>({});
  let second = $state(false);
  const split = $derived(sim.tab ? splits[sim.tab.id] : undefined);
  const cur = $derived(second && split ? split.sim : sim);
  let modes = $state<ViewMode>("icon");
  let hidden = $state(false);
  let sort = $state<"name" | "size" | "date">("name");
  let sel = $state<string[]>([]);
  let side = $state(false);
  let panel = $state<"marks" | "history" | "home" | "root" | "services">("home");
  let term = $state(false);
  let root = $state<HTMLDivElement>();
  let locIn = $state<HTMLInputElement>();
  let loc = $state("");
  let editing = $state(false);
  let drop = $state(false);
  let pop = $state<{ items: WkItem[]; x: number; y: number } | null>(null);
  let sheet = $state(false);
  let conf = $state(false);
  let dom = $state(false);
  let domSel = $state<Element | null>(null);
  let domV = $state(0);
  let about = $state(false);
  let rects = $state({ conf: { x: 120, y: 60, w: 620, h: 440 }, dom: { x: 380, y: 130, w: 560, h: 420 }, about: { x: 250, y: 120, w: 440, h: 330 } });

  const shown = $derived(toShown(cur.url, fs));
  const path = $derived(pathOf(cur.url));
  const node = $derived(path !== null ? fs.get(path) : null);
  const isDir = $derived(node?.type === "dir");
  const isWeb = $derived(!!cur.url && !cur.url.startsWith("about:") && !!cur.page);
  const cwd = $derived(isDir ? fs.real(path!) : HOME);
  const canUp = $derived(path !== null ? fs.norm(path, "/") !== "/" : isWeb && /\/.+/.test(cur.url.replace(/^[^/]+\/$/, "")));
  $effect(() => { if (!editing) loc = shown; });
  // Places that are not web pages get their own titles.
  $effect(() => { for (const s of [sim, ...Object.values(splits).map((x) => x.sim)]) for (const t of s.tabs) { const u = t.h[t.i] ?? "", n = t.page ? placeTitle(u, fs, sim) : null; if (n && t.title !== n) untrack(() => (t.title = n)); } });
  $effect(() => { cur.url; untrack(() => { sel = []; domSel = null; domV++; }); });
  $effect(() => { cur.page; const z = cfg.fsize / 100; untrack(() => { domV++; if (cur.zoom === 1 && z !== 1) cur.setZoom(z); }); });
  const title = (t: Tab | undefined) => t?.title || (t?.busy ? T("Загрузка...", "Loading...") : "Konqueror");
  const icon = (u: string) => { const p = pathOf(u); if (p !== null) { const n = fs.get(p); return n ? iconOf(n, fs.real(p)) : "stop"; } return u.startsWith("about:man") ? "text" : u.startsWith("about:trash") ? "trash" : u.startsWith("about:konq") ? "konqueror" : u.startsWith("about:") ? "info" : "html"; };

  function go(u: string) { if (!u.trim()) return; cur.go(toInternal(u, fs)); editing = false; drop = false; }
  function up() {
    if (path !== null) go("file:" + fs.parent(path));
    else { const s = cur.url.split("?")[0].replace(/\/$/, ""); cur.go(s.slice(0, s.lastIndexOf("/") + 1) || s); }
  }
  function newTab(u = "about:konqueror") { second = false; sim.newTab(toInternal(u, fs)); }
  function splitView(dir: "h" | "v") {
    if (!sim.tab) return;
    if (split) { split.dir = dir; second = true; return; }
    const s = new Sim(b);
    s.exit = unsplit; s.info = () => sim.info();
    splits[sim.tab.id] = { dir, sim: s };
    s.boot(sim.url.startsWith("about:file:") ? "about:file:" + HOME : sim.url);
    second = true;
  }
  function unsplit() {
    const id = sim.tab.id, s = splits[id];
    if (!s) return;
    if (!second) sim.go(s.sim.url);
    s.sim.destroy();
    delete splits[id];
    second = false;
  }
  function closeTab(i = sim.ti) { const id = sim.tabs[i]?.id; if (id && splits[id]) { splits[id].sim.destroy(); delete splits[id]; second = false; } sim.closeTab(i); }

  // Requests from the desktop: open a place, or the settings dialog.
  $effect(() => {
    const a = os.ask;
    if (!a || a.startsWith("run:") || a.startsWith("kwrite:") || !sim.tabs.length) return;
    untrack(() => { os.ask = null; if (a === "konqconfig") { conf = true; return; } const i = toInternal(a, fs); if (sim.tabs.length === 1 && sim.url === "about:konqueror") sim.go(i); else newTab(a); });
  });

  // ---------- files ----------
  const target = $derived(sel.length ? sel : []);
  const err = () => sim.alert(T("Доступ запрещён: этот файл принадлежит root.", "Access denied: the file belongs to root."), { title: T("Ошибка", "Error"), icon: "error" });
  function trash(ps = target) { let bad = false; for (const p of ps) if (!fs.remove(p)) bad = true; sel = []; if (bad) err(); }
  function rename(p: string) { sim.prompt(T("Новое имя:", "New name:"), p.split("/").pop()!, (v) => { if (!fs.rename(p, v)) err(); sel = []; }, { title: T("Переименовать", "Rename Item") }); }
  function create(dir: boolean) {
    sim.prompt(dir ? T("Имя новой папки:", "New folder name:") : T("Имя файла:", "File name:"), dir ? T("Новая папка", "New Folder") : T("Текстовый файл.txt", "Text File.txt"), (v) => {
      if (!v.trim()) return;
      if (!(dir ? fs.mkdir(cwd, v.trim()) : fs.write(fs.join(cwd, v.trim()), ""))) err();
    }, { title: dir ? T("Создать папку", "Create Folder") : T("Создать файл", "Create Text File") });
  }
  function info(p: string, n: FNode) {
    sim.alert([`${T("Имя", "Name")}: ${n.name || "/"}`, `${T("Тип", "Type")}: ${kindOf(n, T)}`, `${T("Адрес", "Location")}: ${fs.parent(p)}`, `${T("Размер", "Size")}: ${n.type === "dir" ? T(`объектов: ${n.kids?.length ?? 0}`, `${n.kids?.length ?? 0} items`) : humanSize(sizeOf(n), T)}`, `${T("Изменён", "Modified")}: ${dateOf(n, sim.year)}`, `${T("Владелец", "Owner")}: ${n.root ? "root" : "penguin"}`, `${T("Права", "Permissions")}: ${perms(n)}`].join("\n"), { title: T(`Свойства: ${n.name || "/"}`, `Properties for ${n.name || "/"}`) });
  }
  function savePage() {
    const name = (cur.tab.title || "page").replace(/[/\\:]/g, "_") + ".txt", d = new DOMParser().parseFromString(cur.page?.html ?? "", "text/html");
    d.querySelectorAll("p, li, h1, h2, h3, tr, dt, dd").forEach((e) => e.append("\n"));
    const dir = HOME + "/" + T("Загрузки", "Downloads"), n = fs.add(dir, { name, type: "text", text: (d.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim() + "\n", age: 0 });
    sim.confirm(T(`Страница сохранена: ${dir}/${n}\nОткрыть папку?`, `The page was saved as ${dir}/${n}\nOpen the folder?`), () => go("file:" + dir), { title: T("Сохранить как", "Save As"), icon: "info" });
  }

  // ---------- menus ----------
  const item = (label: string, act: () => void, o: Partial<MenuItem> = {}): MenuItem => ({ label, act, ...o });
  const modeItems = $derived<MenuItem[]>(([["icon", T("Значки", "Icon View")], ["column", T("Несколько колонок", "MultiColumn View")], ["tree", T("Дерево", "Tree View")], ["detail", T("Подробный список", "Detailed List View")]] as [ViewMode, string][]).map(([m, l]) => item(l, () => (modes = m), { checked: modes === m })));
  const folderMenu = (): WkItem[] => [
    { label: T("Создать", "Create New"), items: [{ label: T("Папку...", "Folder..."), act: () => create(true) }, { label: T("Текстовый файл...", "Text File..."), act: () => create(false) }] },
    { label: "", sep: true },
    { label: T("Вверх", "Up"), key: "Alt+Up", disabled: !canUp, act: up }, { label: T("Назад", "Back"), disabled: !cur.canBack, act: () => cur.back() }, { label: T("Вперёд", "Forward"), disabled: !cur.canFwd, act: () => cur.fwd() }, { label: T("Обновить", "Reload"), key: "F5", act: () => cur.reload() },
    { label: "", sep: true },
    { label: T("Вставить", "Paste"), key: "Ctrl+V", disabled: !fs.clip, act: () => { if (!fs.paste(cwd)) err(); } },
    { label: T("Открыть терминал", "Open Terminal Here"), act: () => (os.ask = `run:konsole|${cwd}`) },
    { label: T("Свойства", "Properties"), act: () => node && info(cwd, node) },
  ];
  const fileMenu = (p: string, n: FNode): WkItem[] => [
    { label: T("Открыть", "Open"), act: () => go(n.type === "link" ? n.url! : "file:" + p) }, { label: T("Открыть в новой вкладке", "Open in New Tab"), act: () => newTab(n.type === "link" ? n.url! : "file:" + p) },
    ...(n.type === "text" ? [{ label: T("Править в KWrite", "Edit in KWrite"), act: () => (os.ask = "kwrite:" + p) }] : []),
    { label: "", sep: true },
    { label: T("Вырезать", "Cut"), key: "Ctrl+X", disabled: !!n.root, act: () => (fs.clip = { path: p, cut: true }) }, { label: T("Копировать", "Copy"), key: "Ctrl+C", act: () => (fs.clip = { path: p, cut: false }) },
    { label: T("Переименовать...", "Rename..."), key: "F2", disabled: !!n.root, act: () => rename(p) }, { label: T("В корзину", "Move to Trash"), key: "Del", disabled: !!n.root, act: () => trash([p]) },
    { label: "", sep: true }, { label: T("Свойства", "Properties"), act: () => info(p, n) },
  ];
  const webMenu = (): WkItem[] => [
    { label: T("Назад", "Back"), disabled: !cur.canBack, act: () => cur.back() }, { label: T("Вперёд", "Forward"), disabled: !cur.canFwd, act: () => cur.fwd() }, { label: T("Обновить", "Reload"), act: () => cur.reload() },
    { label: "", sep: true },
    { label: sim.isBookmarked(cur.url) ? T("Убрать закладку", "Remove Bookmark") : T("Добавить закладку", "Bookmark This Page"), disabled: !isWeb, act: () => sim.toggleBookmark(cur.url, title(cur.tab)) },
    { label: T("Копировать выделенное", "Copy Text"), act: copySelection }, { label: T("Выделить всё", "Select All"), disabled: !isWeb, act: () => cur.selectAll() },
    { label: "", sep: true }, { label: T("Исходный текст", "View Document Source"), disabled: !isWeb, act: () => newTab("view-source:" + cur.url) }, { label: T("Безопасность...", "Security..."), disabled: !isWeb, act: security },
  ];
  function showMenu(e: MouseEvent, items: WkItem[]) {
    const r = root!.getBoundingClientRect(), s = r.width / root!.offsetWidth || 1, list = items.length ? items : webMenu();
    pop = { items: list, x: Math.max(2, Math.min((e.clientX - r.left) / s, root!.offsetWidth - 250)), y: Math.max(2, Math.min((e.clientY - r.top) / s, root!.offsetHeight - 24 * list.length - 16)) };
  }
  function security() { sim.alert(T(`Соединение с ${cur.url.split("/")[0]} не защищено шифрованием.\nВ 2006 году так открывался почти весь веб.`, `The connection to ${cur.url.split("/")[0]} is not encrypted.\nIn 2006 almost the whole web worked this way.`), { title: T("Сведения о безопасности", "KDE SSL Information") }); }
  function find() { sim.prompt(T("Найти текст:", "Text to find:"), cur.find?.q ?? "", (q) => cur.findIn(q), { title: T("Поиск", "Find Text") }); }
  function validate() {
    const html = cur.page?.html ?? "", d = new DOMParser().parseFromString(html, "text/html"), n = (s: string) => d.querySelectorAll(s).length;
    sim.alert([`${T("Элементов", "Elements")}: ${n("body *")}`, `${T("Картинок без alt", "Images without alt")}: ${n("img:not([alt])")}`, `<font>: ${n("font")}, <center>: ${n("center")}, <marquee>: ${n("marquee")}`, n("font, center, marquee") ? T("Устаревшие элементы найдены: страница не пройдёт проверку Strict.", "Obsolete elements found: the page fails the Strict check.") : T("Устаревших элементов нет.", "No obsolete elements.")].join("\n"), { title: T("Отчёт о проверке HTML", "Validation Report") });
  }
  function profile(p: "web" | "files" | "mc" | "simple") {
    if (split) unsplit();
    if (p === "web") { side = false; term = false; bars = { main: true, loc: true, marks: true, status: true }; go(cfg.home); }
    else if (p === "files") { side = true; panel = "home"; term = false; modes = "icon"; bars = { main: true, loc: true, marks: false, status: true }; go("file:" + HOME); }
    else if (p === "mc") { side = false; modes = "detail"; term = true; bars = { main: true, loc: true, marks: false, status: true }; sim.go("about:file:" + HOME); splitView("h"); split?.sim.go("about:file:/"); second = false; }
    else { side = false; term = false; bars = { main: true, loc: true, marks: false, status: false }; }
  }
  const often = $derived([...sim.visits].slice(-30).reverse());
  const menus = $derived<Menu[]>([
    { label: T("Адрес", "Location"), items: [
      item(T("Новая вкладка", "New Tab"), () => newTab(), { key: "Ctrl+T" }), item(T("Дублировать вкладку", "Duplicate Tab"), () => sim.duplicateTab(), { key: "Ctrl+D" }), item(T("Открыть адрес...", "Open Location..."), () => sim.prompt(T("Адрес:", "Open location:"), "", go, { title: T("Открыть адрес", "Open Location") }), { key: "Ctrl+O" }), SEP,
      item(T("Сохранить как...", "Save As..."), savePage, { key: "Ctrl+S", disabled: !isWeb }), item(T("Печать...", "Print..."), () => printPage(sim), { key: "Ctrl+P", disabled: !isWeb }), SEP,
      item(T("Закрыть вкладку", "Close Tab"), () => closeTab(), { key: "Ctrl+W", disabled: sim.tabs.length < 2 }), item(T("Выход", "Quit"), () => sim.exit(), { key: "Ctrl+Q" })] },
    { label: T("Правка", "Edit"), items: isDir ? [
      item(T("Вырезать", "Cut"), () => (fs.clip = { path: sel[0], cut: true }), { key: "Ctrl+X", disabled: sel.length !== 1 }), item(T("Копировать", "Copy"), () => (fs.clip = { path: sel[0], cut: false }), { key: "Ctrl+C", disabled: sel.length !== 1 }), item(T("Вставить", "Paste"), () => { if (!fs.paste(cwd)) err(); }, { key: "Ctrl+V", disabled: !fs.clip }), SEP,
      { label: T("Создать", "Create New"), items: [item(T("Папку...", "Folder..."), () => create(true)), item(T("Текстовый файл...", "Text File..."), () => create(false))] }, item(T("Переименовать...", "Rename..."), () => rename(sel[0]), { key: "F2", disabled: sel.length !== 1 }), item(T("В корзину", "Move to Trash"), () => trash(), { key: "Del", disabled: !sel.length }), SEP,
      item(T("Выделить всё", "Select All"), () => (sel = fs.list(cwd, hidden).map((n) => fs.join(cwd, n.name))), { key: "Ctrl+A" }), item(T("Свойства", "Properties"), () => { const p = sel[0] ?? cwd, n = fs.get(p); if (n) info(p, n); }),
    ] : [item(T("Копировать", "Copy"), copySelection, { key: "Ctrl+C" }), item(T("Выделить всё", "Select All"), () => cur.selectAll(), { key: "Ctrl+A", disabled: !isWeb }), SEP, item(T("Найти...", "Find..."), find, { key: "Ctrl+F", disabled: !isWeb }), item(T("Найти далее", "Find Next"), () => cur.findStep(1), { key: "F3", disabled: !cur.find?.count })] },
    { label: T("Вид", "View"), items: [
      ...(isDir ? [{ label: T("Режим просмотра", "View Mode"), items: modeItems }, { label: T("Размер значков", "Icon Size"), items: [32, 48, 64].map((s) => item(String(s), () => setCfg({ ...cfg, isize: s }), { checked: cfg.isize === s })) }, { label: T("Сортировка", "Sort"), items: [item(T("По имени", "By Name"), () => (sort = "name"), { checked: sort === "name" }), item(T("По размеру", "By Size"), () => (sort = "size"), { checked: sort === "size" }), item(T("По дате", "By Date"), () => (sort = "date"), { checked: sort === "date" })] }, item(T("Показывать скрытые файлы", "Show Hidden Files"), () => (hidden = !hidden), { checked: hidden }), SEP] : []),
      item(T("Обновить", "Reload"), () => cur.reload(), { key: "F5" }), item(T("Остановить", "Stop"), () => cur.stop(), { key: "Esc", disabled: !cur.tab?.busy }), SEP,
      item(T("Исходный текст", "View Document Source"), () => newTab("view-source:" + cur.url), { key: "Ctrl+U", disabled: !isWeb }), item(T("Безопасность...", "Security..."), security, { disabled: !isWeb }), SEP,
      item(T("Увеличить шрифт", "Enlarge Font"), () => cur.zoomIn(), { disabled: !isWeb }), item(T("Уменьшить шрифт", "Shrink Font"), () => cur.zoomOut(), { disabled: !isWeb })] },
    { label: T("Переход", "Go"), items: [
      item(T("Вверх", "Up"), up, { key: "Alt+Up", disabled: !canUp }), item(T("Назад", "Back"), () => cur.back(), { key: "Alt+Left", disabled: !cur.canBack }), item(T("Вперёд", "Forward"), () => cur.fwd(), { key: "Alt+Right", disabled: !cur.canFwd }), item(T("Домашняя страница", "Home URL"), () => go(cfg.home), { key: "Alt+Home" }), SEP,
      item(T("Личная папка", "Home Folder"), () => go("file:" + HOME)), item(T("Диски", "Storage Media"), () => go("media:/")), item(T("Корзина", "Trash"), () => go("trash:/")), item(T("Справочные страницы", "Manual Pages"), () => go("man:")), item(T("Настройки", "Settings"), () => go("settings:/")),
      ...(often.length ? [SEP, { label: T("Недавние страницы", "Recently Visited"), items: often.slice(0, 10).map((v) => item(v.title, () => go(v.url))) }] : [])] },
    { label: T("Закладки", "Bookmarks"), items: [item(sim.isBookmarked(cur.url) ? T("Убрать закладку", "Remove Bookmark") : T("Добавить закладку", "Add Bookmark"), () => sim.toggleBookmark(cur.url, title(cur.tab)), { key: "Ctrl+B", disabled: !isWeb }), item(T("Изменить закладки...", "Edit Bookmarks..."), () => go("bookmarks:/")), SEP, ...sim.bookmarks.map((x) => item(x.title, () => go(x.url)))] },
    { label: T("Сервис", "Tools"), items: [
      item(T("Открыть терминал", "Open Terminal"), () => (os.ask = `run:konsole|${cwd}`), { key: "F4" }), item(T("Найти файлы...", "Find File..."), () => (os.ask = "run:find")), SEP,
      { label: T("Настройки HTML", "HTML Settings"), items: [item("JavaScript", () => cur.setCap("js", cur.caps.js !== 1), { checked: cur.caps.js === 1 }), item(T("Загружать картинки", "Autoload Images"), () => cur.setCap("img", cur.caps.img !== 1), { checked: cur.caps.img === 1 }), item(T("Фильтры AdBlocK", "AdBlocK Filters"), () => setCfg({ ...cfg, adblock: !cfg.adblock }), { checked: cfg.adblock })] },
      { label: T("Представляться как", "Change Browser Identification"), items: ["Konqueror", "Firefox", "Internet Explorer", "Netscape"].map((u) => item(u, () => setCfg({ ...cfg, ua: u }), { checked: cfg.ua === u })) },
      { label: T("Перевести страницу", "Translate Web Page"), items: [item(T("На русский", "Into Russian"), () => cur.translate("ru"), { disabled: !isWeb }), item(T("На английский", "Into English"), () => cur.translate("en"), { disabled: !isWeb }), item(T("Как было", "Original"), () => cur.translate(null), { disabled: !cur.pageLang })] }, SEP,
      item(T("Дерево DOM", "DOM Tree Viewer"), () => (dom = true), { disabled: !isWeb }), item(T("Проверить HTML", "Validate Web Page"), validate, { disabled: !isWeb })] },
    { label: T("Настройка", "Settings"), items: [
      { label: T("Панели инструментов", "Toolbars"), items: [item(T("Основная", "Main Toolbar"), () => (bars.main = !bars.main), { checked: bars.main }), item(T("Адрес", "Location Toolbar"), () => (bars.loc = !bars.loc), { checked: bars.loc }), item(T("Закладки", "Bookmark Toolbar"), () => (bars.marks = !bars.marks), { checked: bars.marks })] },
      item(T("Строка состояния", "Show Statusbar"), () => (bars.status = !bars.status), { checked: bars.status }), item(T("Панель навигации", "Show Navigation Panel"), () => (side = !side), { key: "F9", checked: side }), item(T("Во весь экран", "Full Screen Mode"), () => (os.allWs = !os.allWs), { key: "Ctrl+Shift+F", checked: os.allWs }), SEP,
      { label: T("Загрузить профиль", "Load View Profile"), items: [item(T("Веб", "Web Browsing"), () => profile("web")), item(T("Управление файлами", "File Management"), () => profile("files")), item("Midnight Commander", () => profile("mc")), item(T("Простой браузер", "Simple Browser"), () => profile("simple"))] }, SEP,
      item(T("Настроить Konqueror...", "Configure Konqueror..."), () => (conf = true))] },
    { label: T("Окно", "Window"), items: [
      item(T("Разделить слева и справа", "Split View Left/Right"), () => splitView("h"), { key: "Ctrl+Shift+L" }), item(T("Разделить сверху и снизу", "Split View Top/Bottom"), () => splitView("v"), { key: "Ctrl+Shift+T" }), item(T("Закрыть активный вид", "Close Active View"), unsplit, { key: "Ctrl+Shift+R", disabled: !split }), SEP,
      item(T("Следующая вкладка", "Activate Next Tab"), () => sim.switchTab((sim.ti + 1) % sim.tabs.length), { key: "Ctrl+.", disabled: sim.tabs.length < 2 }), item(T("Вернуть закрытую вкладку", "Reopen Closed Tab"), () => sim.reopenClosed(), { disabled: !sim.closed.length }), SEP,
      item(T("Эмулятор терминала", "Show Terminal Emulator"), () => (term = !term), { checked: term })] },
    { label: T("Справка", "Help"), items: [item(T("Руководство Konqueror", "Konqueror Handbook"), () => go("man:konqueror"), { key: "F1" }), item(T("Введение в Konqueror", "Konqueror Introduction"), () => go("about:konqueror/tips")), SEP, item(T("Статья в энциклопедии", "Encyclopedia article"), () => go("wiki.ice/konqueror")), item(T("Карточка на айсберге", "Card on the iceberg"), () => sim.info()), SEP, item(T("О программе Konqueror", "About Konqueror"), () => (about = true))] },
  ]);

  function setCfg(c: KoCfg) { const z = cfg.fsize !== c.fsize; cfg = c; sim.setState("cfg", $state.snapshot(c)); sim.homeUrl = toInternal(c.home, fs); if (z) { sim.setZoom(c.fsize / 100); split?.sim.setZoom(c.fsize / 100); } }
  const blocked = $derived(cfg.adblock && isWeb ? cfg.filters.filter((f) => (/counter/.test(f) && /class="counter"/.test(cur.page!.html)) || (/banner|constr/.test(f) && /UNDER CONSTRUCTION/.test(cur.page!.html))).length : 0);

  const tips = $derived(editing && loc.trim() && loc !== shown ? (/^(~|\/|file:)/i.test(loc.trim())
    ? fs.list(fs.norm(loc.endsWith("/") ? loc : fs.parent(fs.norm(loc)))).filter((n) => fs.join("", n.name).toLowerCase().startsWith("/" + (loc.endsWith("/") ? "" : loc.split("/").pop()!.toLowerCase()))).slice(0, 8).map((n) => ({ u: "file:" + fs.join(fs.norm(loc.endsWith("/") ? loc : fs.parent(fs.norm(loc))), n.name), t: n.name }))
    : suggest(sim, loc, 7).filter((s) => s.kind !== "search").map((s) => ({ u: "http://" + s.url, t: s.title }))) : []);
  const recent = $derived([...new Set([shown, ...[...sim.visits].reverse().map((v) => "http://" + v.url), "file:" + HOME, "man:ls", "trash:/"])].slice(0, 12));

  // ---------- folder tree of the navigation panel ----------
  let openDirs = $state<Record<string, boolean>>({ [HOME]: true, "/": true });
  const tree = $derived.by(() => {
    const base = panel === "root" ? "/" : HOME, out: { p: string; n: FNode; d: number; has: boolean }[] = [];
    const walk = (p: string, d: number) => { const n = fs.get(p); if (!n) return; const kids = fs.list(p).filter((k) => k.type === "dir"); out.push({ p, n, d, has: kids.length > 0 }); if (openDirs[p]) for (const k of kids) walk(fs.join(p, k.name), d + 1); };
    walk(base, 0);
    return out;
  });
  const PANELS = $derived<[typeof panel, string, string][]>([["marks", "bookmark", T("Закладки", "Bookmarks")], ["history", "history", T("Журнал", "History")], ["home", "folder-home", T("Личная папка", "Home Folder")], ["root", "folder-red", T("Корневая папка", "Root Folder")], ["services", "services", T("Службы", "Services")]]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const c = [(e.ctrlKey || e.metaKey) && "C", e.altKey && "A", e.shiftKey && "S", e.key.length === 1 ? e.key.toLowerCase() : e.key].filter(Boolean).join("-");
    const keys: Record<string, () => void> = {
      "C-t": () => newTab(), "C-w": () => closeTab(), "C-d": () => sim.duplicateTab(), "C-l": () => locIn?.select(), F6: () => locIn?.select(), "C-o": () => locIn?.select(), "C-b": () => sim.toggleBookmark(cur.url, title(cur.tab)), "C-u": () => newTab("view-source:" + cur.url),
      "C-f": find, F3: () => cur.findStep(1), F5: () => cur.reload(), "C-r": () => cur.reload(), F9: () => (side = !side), F4: () => (os.ask = `run:konsole|${cwd}`), F1: () => go("man:konqueror"), "A-ArrowUp": up, "A-Home": () => go(cfg.home), "C-S-l": () => splitView("h"), "C-S-t": () => splitView("v"), "C-S-r": unsplit, "C-S-f": () => (os.allWs = !os.allWs), "C-.": () => sim.switchTab((sim.ti + 1) % sim.tabs.length), "C-,": () => sim.switchTab((sim.ti - 1 + sim.tabs.length) % sim.tabs.length), "C-=": () => cur.zoomIn(), "C-+": () => cur.zoomIn(), "C--": () => cur.zoomOut(),
    };
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (pop) pop = null; else if (sheet) sheet = false; else if (conf) conf = false; else if (about) about = false; else if (dom) dom = false; else if (cur.find) cur.find = null; else if (drop) drop = false; else if (os.allWs) os.allWs = false; else if (cur.tab?.busy) cur.stop(); else return false;
      return true;
    }
    if (!typing && isDir) {
      if (e.key === "Delete" && sel.length) { trash(); return true; }
      if (e.key === "F2" && sel.length === 1) { rename(sel[0]); return true; }
      if (e.key === "Backspace" && canUp) { up(); return true; }
      if (c === "C-a") { sel = fs.list(cwd, hidden).map((n) => fs.join(cwd, n.name)); return true; }
      if (c === "C-c" && sel.length === 1) { fs.clip = { path: sel[0], cut: false }; return true; }
      if (c === "C-x" && sel.length === 1) { fs.clip = { path: sel[0], cut: true }; return true; }
      if (c === "C-v" && fs.clip) { if (!fs.paste(cwd)) err(); return true; }
    }
    if (!typing && (c === "A-ArrowLeft" || c === "A-ArrowRight")) { if (c === "A-ArrowLeft") cur.back(); else cur.fwd(); return true; }
    const f = keys[c];
    if (!f) return false;
    f();
    return true;
  };
  const pr = () => (root?.querySelector(second && split ? ".pane.two .pr" : ".pane.one .pr") as Element | null) ?? null;
  $effect(() => { const el = domSel as HTMLElement | null; if (!el || !dom) return; const o = el.style.outline; el.style.outline = "2px dashed #d4301a"; el.scrollIntoView({ block: "nearest" }); return () => { el.style.outline = o; }; });
  const st = $derived(cur.status ? (cur.status.startsWith("http") ? cur.status : "http://" + cur.status) : cur.tab?.busy ? T("Загрузка...", "Contacting host...") : isDir ? folderLine() : blocked ? T(`Загружено. AdBlocK скрыл: ${blocked}`, `Page loaded. AdBlocK hid: ${blocked}`) : T("Загружено.", "Page loaded."));
  function folderLine() {
    const l = fs.list(path!, hidden), dirs = l.filter((n) => n.type === "dir").length, size = l.reduce((a, n) => a + (n.type === "dir" ? 0 : sizeOf(n)), 0);
    if (sel.length === 1) { const n = fs.get(sel[0]); if (n) return `${n.name} (${humanSize(sizeOf(n), T)}) ${kindOf(n, T)}`; }
    return T(`Объектов: ${l.length}, файлов: ${l.length - dirs} (всего ${humanSize(size, T)}), папок: ${dirs}`, `${l.length} Items - ${l.length - dirs} Files (${humanSize(size, T)} Total) - ${dirs} Folders`);
  }
</script>

{#snippet tb(ic: string, label: string, act: () => void, disabled = false, on = false)}
  <button class="tb" class:on {disabled} onclick={() => { sim.sound("click-retro"); act(); }} aria-label={label} title={label}><KIcon name={ic} size={compact ? 26 : 24} /></button>
{/snippet}

{#snippet pane(v: Sim, cls: string)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="pane {cls}" class:act={split && cur === v} class:noul={!cfg.underline} class:ab-c={cfg.adblock && cfg.filters.some((f) => /counter/.test(f))} class:ab-b={cfg.adblock && cfg.filters.some((f) => /banner|constr/.test(f))} onpointerdowncapture={() => { if (split) second = cls === "two"; }}>
    <div class="pb"><KoView {v} main={sim} {fs} mode={modes} isize={cfg.isize} {hidden} {sort} {sel} {compact} go={(u) => { second = cls === "two"; go(u); }} onsel={(s) => (sel = s)} onmenu={showMenu} {folderMenu} {fileMenu} oninfo={info} /></div>
    {#if split}<div class="ps"><i></i>{toShown(v.url, fs)}</div>{/if}
  </div>
{/snippet}

<div class="ko kde" class:compact class:full={os.allWs} bind:this={root}>
  <KWin {sim} title={title(cur.tab) === "Konqueror" ? "Konqueror" : title(cur.tab) + " - Konqueror"} icon="konqueror" rect={os.rect} active={os.appFront} max={os.max} {compact} onclose={() => sim.exit()} onmin={() => (os.min = true)} onmax={() => (os.max = !os.max)} onfocus={() => { if (!os.appFront) os.raiseApp(); }}>
    {#if !compact}<MenuBar {menus} />{/if}
    {#if bars.main || compact}
      <div class="bar main">
        {#if compact}<button class="tb mn" onclick={() => (sheet = true)} aria-label={T("Меню", "Menu")}>☰</button>{/if}
        {@render tb("up", T("Вверх", "Up"), up, !canUp)}
        {@render tb("back", T("Назад", "Back"), () => cur.back(), !cur.canBack)}
        {@render tb("fwd", T("Вперёд", "Forward"), () => cur.fwd(), !cur.canFwd)}
        {@render tb("home", T("Домашняя страница", "Home"), () => go(cfg.home))}
        {#if !compact}<i class="gr"></i>{/if}
        {#if cur.tab?.busy}{@render tb("stop", T("Остановить", "Stop"), () => cur.stop())}{:else}{@render tb("reload", T("Обновить", "Reload"), () => cur.reload())}{/if}
        {#if !compact}
          {@render tb("print", T("Печать", "Print"), () => printPage(sim), !isWeb)}<i class="gr"></i>
          {#if isDir}
            {#each modeItems as m, i (i)}<button class="tb vm" class:on={m.checked} onclick={m.act} aria-label={m.label} title={m.label}><svg viewBox="0 0 22 22" aria-hidden="true">{#if i === 0}<path d="M3 3h6v6H3zM13 3h6v6h-6zM3 13h6v6H3zM13 13h6v6h-6z" />{:else if i === 1}<path d="M3 3h3v3H3zM8 4h3v1H8zM3 9h3v3H3zM8 10h3v1H8zM3 15h3v3H3zM8 16h3v1H8zM13 3h3v3h-3zM18 4h2v1h-2zM13 9h3v3h-3zM18 10h2v1h-2z" />{:else if i === 2}<path d="M3 3h4v4H3zM9 4h9v1.500H9zM8 10h4v4H8zM14 11h6v1.500h-6zM8 16h4v4H8zM14 17h6v1.500h-6zM5 7h1v12h2v1H5zM6 11.500h2v1H6z" />{:else}<path d="M3 3h3v3H3zM8 4h12v1H8zM3 8h3v3H3zM8 9h12v1H8zM3 13h3v3H3zM8 14h12v1H8zM3 18h3v2H3zM8 18.500h12v1H8z" />{/if}</svg></button>{/each}
          {:else}
            {@render tb("zoom-in", T("Увеличить шрифт", "Enlarge Font"), () => cur.zoomIn(), !isWeb)}{@render tb("zoom-out", T("Уменьшить шрифт", "Shrink Font"), () => cur.zoomOut(), !isWeb)}{@render tb("security", T("Безопасность", "Security"), security, !isWeb)}
          {/if}
          {@render tb("find", T("Найти", "Find"), () => (isDir ? (os.ask = "run:find") : find()), !isDir && !isWeb)}
        {/if}
        <span class="sp"></span>
        <button class="gear" class:spin={cur.tab?.busy} onclick={() => newTab()} aria-label={T("Новая вкладка Konqueror", "New Konqueror tab")} title="Konqueror"><KIcon name="exec" size={compact ? 26 : 24} /></button>
      </div>
    {/if}
    {#if bars.loc || compact}
      <form class="bar locb" onsubmit={(e) => { e.preventDefault(); if (!loc.trim()) { locIn?.focus(); drop = true; return; } go(loc); locIn?.blur(); }}>
        {#if !compact}<button type="button" class="tb cl" onclick={() => { loc = ""; editing = true; locIn?.focus(); }} aria-label={T("Очистить адрес", "Clear Location")} title={T("Очистить адрес", "Clear Location")}><KIcon name="clear" size={20} /></button><label for="konq-loc">{T("Адрес:", "Location:")}</label>{/if}
        <div class="cb">
          <KIcon name={icon(cur.url)} size={18} />
          <input id="konq-loc" bind:this={locIn} bind:value={loc} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Location")} onfocus={() => { editing = true; locIn?.select(); }} onblur={() => setTimeout(() => (editing = false), 160)} />
          <button type="button" class="dd" onclick={() => (drop = !drop)} aria-expanded={drop} aria-label={T("Недавние адреса", "Recent locations")}>▾</button>
          {#if cur.tab?.busy}<i class="pg" style:width="{(cur.tab.progress * 100).toFixed(0)}%"></i>{/if}
          {#if drop || tips.length}
            <div class="lst" role="listbox">{#each drop ? recent.map((u) => ({ u, t: "" })) : tips as r (r.u)}<button type="button" role="option" aria-selected="false" onpointerdown={(e) => e.preventDefault()} onclick={() => { go(r.u); drop = false; locIn?.blur(); }}><KIcon name={icon(toInternal(r.u, fs))} size={16} /><span>{r.u}</span><small>{r.t}</small></button>{/each}</div>
          {/if}
        </div>
        <button class="tb" type="submit" aria-label={T("Перейти", "Go")} title={T("Перейти", "Go")}><KIcon name="go" size={22} /></button>
        {#if !compact}<input class="kin srch" placeholder={T("Поиск в Ледорубе", "Icepick Search")} aria-label={T("Поиск в Ледорубе", "Icepick Search")} onkeydown={(e) => { const i = e.currentTarget as HTMLInputElement; if (e.key === "Enter") { e.preventDefault(); if (i.value.trim()) go("gg:" + i.value.trim()); } }} />{/if}
      </form>
    {/if}
    {#if bars.marks && !compact}
      <div class="bar marks">{#each sim.bookmarks as m (m.url)}<button class="bmk" onclick={() => go(m.url)} title="http://{m.url}"><KIcon name="html" size={16} /><span>{m.title}</span></button>{/each}<button class="bmk" onclick={() => go("file:" + HOME)}><KIcon name="folder-home" size={16} /><span>{T("Личная папка", "Home Folder")}</span></button></div>
    {/if}
    <div class="mid">
      <div class="rail" class:hid={compact && !side}>
        {#each PANELS as [k, ic, l] (k)}<button class:on={side && panel === k} onclick={() => { if (side && panel === k) side = false; else { side = true; panel = k; } }} aria-label={l} title={l}><KIcon name={ic} size={18} /></button>{/each}
      </div>
      {#if side}
        <div class="side">
          <div class="sh"><b>{PANELS.find((p) => p[0] === panel)![2]}</b><button onclick={() => (side = false)} aria-label={T("Скрыть панель", "Hide the panel")}>×</button></div>
          <div class="sl">
            {#if panel === "marks"}{#each sim.bookmarks as m (m.url)}<button class="tr" onclick={() => go(m.url)}><KIcon name="html" size={16} /><span>{m.title}</span></button>{/each}<button class="tr" disabled={!isWeb || sim.isBookmarked(cur.url)} onclick={() => sim.toggleBookmark(cur.url, title(cur.tab))}><KIcon name="bookmark" size={16} /><span>{T("Добавить эту страницу", "Add this page")}</span></button>
            {:else if panel === "history"}{#each [...sim.visits].reverse() as v (v.url)}<button class="tr" onclick={() => go(v.url)} title={v.url}><KIcon name="html" size={16} /><span>{v.title}</span></button>{:else}<p>{T("Журнал пуст: вы ещё не открывали страниц.", "History is empty: no pages visited yet.")}</p>{/each}
            {:else if panel === "services"}{#each [["man:", "text", T("Справочные страницы", "Manual Pages")], ["media:/", "hdd", T("Диски", "Storage Media")], ["trash:/", "trash", T("Корзина", "Trash")], ["settings:/", "settings", T("Настройки", "Settings")], ["fish://floe/", "network", T("Файлы по SSH", "Files over SSH")], ["bookmarks:/", "bookmark", T("Все закладки", "All Bookmarks")]] as [u, ic, l] (u)}<button class="tr" onclick={() => go(u)}><KIcon name={ic} size={16} /><span>{l}</span></button>{/each}
            {:else}{#each tree as r (r.p)}<div class="trd" style:padding-left="{r.d * 14}px">{#if r.has}<button class="pm" onclick={() => (openDirs[r.p] = !openDirs[r.p])} aria-label="{openDirs[r.p] ? T('Свернуть', 'Collapse') : T('Развернуть', 'Expand')} {r.n.name}">{openDirs[r.p] ? "-" : "+"}</button>{:else}<i></i>{/if}<button class="tr" class:on={cwd === r.p && isDir} onclick={() => { go("file:" + r.p); if (compact) side = false; }}><KIcon name={iconOf(r.n, r.p)} size={16} /><span>{r.p === HOME ? T("Личная папка", "Home Folder") : r.n.name || "/"}</span></button></div>{/each}{/if}
          </div>
        </div>
      {/if}
      <div class="views">
        {#if sim.tabs.length > 1}
          <div class="tabs" role="tablist">
            <button class="tn" onclick={() => newTab()} aria-label={T("Новая вкладка", "New tab")}><KIcon name="new-tab" size={18} /></button>
            {#each sim.tabs as t, i (t.id)}<div class="tab" class:on={i === sim.ti} role="tab" tabindex="0" aria-selected={i === sim.ti} onclick={() => { sim.switchTab(i); second = false; }} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)}><KIcon name={icon(t.h[t.i] ?? "")} size={16} /><span>{title(t)}</span><button onclick={(e) => { e.stopPropagation(); closeTab(i); }} aria-label={T("Закрыть вкладку", "Close tab")}>×</button></div>{/each}
          </div>
        {/if}
        <div class="split" class:v={split?.dir === "v" || (compact && split)}>
          {@render pane(sim, "one")}
          {#if split}{@render pane(split.sim, "two")}{/if}
        </div>
        {#if term}<div class="term"><div class="sh"><b>{T("Терминал", "Terminal Emulator")}</b><button onclick={() => (term = false)} aria-label={T("Закрыть терминал", "Close the terminal")}>×</button></div><KoTerm {sim} {fs} {cwd} onopen={go} onexit={() => (term = false)} bare /></div>{/if}
      </div>
    </div>
    {#if bars.status}<div class="stat"><i class="led" class:on={cur.tab?.busy}></i><span>{st}</span>{#if cur.find}<span class="fd">{T("Найдено", "Found")}: {cur.find.count ? `${cur.find.index + 1}/${cur.find.count}` : 0}<button onclick={() => cur.findStep(1)} disabled={!cur.find.count}>{T("Далее", "Next")}</button><button onclick={() => (cur.find = null)}>×</button></span>{/if}{#if cfg.ua !== "Konqueror" && isWeb}<span class="fd">UA: {cfg.ua}</span>{/if}</div>{/if}

    {#if conf}<KWin {sim} title={T("Настройка: Konqueror", "Configure - Konqueror")} icon="settings" rect={rects.conf} z={40} {compact} dialog onclose={() => (conf = false)}><KoConfig {sim} {cfg} onchange={setCfg} onclose={() => (conf = false)} {go} /></KWin>{/if}
    {#if dom}
      <KWin {sim} title={T("Дерево DOM", "DOM Tree Viewer")} icon="html" rect={rects.dom} z={41} {compact} onclose={() => { dom = false; domSel = null; }}>
        <div class="domb">{#if isWeb}<DomTree root={pr()} title={title(cur.tab)} version={domV} sel={domSel} onsel={(e) => (domSel = e)} label={T("Дерево DOM", "DOM Tree")} />{:else}<p>{T("Откройте веб-страницу, чтобы увидеть её дерево.", "Open a web page to see its tree.")}</p>{/if}</div>
        <div class="stat"><span>{domSel ? `${domSel.tagName.toLowerCase()}: ${Math.round(domSel.getBoundingClientRect().width)} x ${Math.round(domSel.getBoundingClientRect().height)}` : T("Щёлкните по элементу, и он выделится на странице.", "Click an element to outline it on the page.")}</span></div>
      </KWin>
    {/if}
    {#if about}
      <KWin {sim} title={T("О программе Konqueror", "About Konqueror")} icon="konqueror" rect={rects.about} z={42} {compact} dialog onclose={() => (about = false)}>
        <div class="abt"><header><KIcon name="konqueror" size={56} /><div><h2>Konqueror 3.5</h2><p>KDE 3.5, KHTML</p></div></header><p>{b[sim.lang].h}</p><p>{b[sim.lang].f[1]}</p>
          <div><button class="kbtn" onclick={() => { about = false; go("wiki.ice/konqueror"); }}>{T("Статья", "Article")}</button><button class="kbtn" onclick={() => sim.info()}>{T("На айсберге", "On the iceberg")}</button><button class="kbtn" onclick={() => (about = false)}>{T("Закрыть", "Close")}</button></div></div>
      </KWin>
    {/if}
  </KWin>
  {#if pop}<WkMenu items={pop.items} variant="kde" style="left:{pop.x}px;top:{pop.y}px" onclose={() => (pop = null)} />{/if}
  {#if sheet}<WkSheet {menus} title="Konqueror" back={T("Назад", "Back")} variant="kde" onclose={() => (sheet = false)} />{/if}
  {#if os.allWs}<button class="unfull kbtn" onclick={() => (os.allWs = false)}>{T("Выйти из полноэкранного режима", "Exit Full Screen Mode")}</button>{/if}
</div>

<style>
  .ko { position: absolute; inset: 0; pointer-events: none; }
  .ko > :global(*) { pointer-events: auto; }
  .bar { flex: none; display: flex; align-items: center; gap: 1px; padding: 2px 4px; background: linear-gradient(#f5f6f8, #e3e6ea); border-bottom: 1px solid #c2c6cc; }
  .tb { flex: none; display: grid; place-items: center; min-width: 32px; height: 32px; padding: 0 3px; border: 1px solid transparent; border-radius: 4px; background: none; cursor: default; }
  .tb:hover:not(:disabled) { border-color: #98a3b3; background: linear-gradient(#fff, #d9dfe7); } .tb:active:not(:disabled), .tb.on { border-color: #98a3b3; background: linear-gradient(#c9d1dc, #e2e7ed); }
  .tb:disabled { opacity: .36; filter: grayscale(.8); }
  .vm svg { width: 22px; height: 22px; fill: #2f5f9e; }
  .gr { width: 1px; height: 24px; margin: 0 5px; background: #b4bac3; box-shadow: 1px 0 #fff; }
  .sp { flex: 1; }
  .gear { width: 36px; height: 32px; border: 0; background: none; display: grid; place-items: center; cursor: default; } .gear.spin :global(svg) { animation: tn 1.6s linear infinite; } @keyframes tn { to { transform: rotate(1turn); } }
  @media (prefers-reduced-motion: reduce) { .gear.spin :global(svg) { animation: none; opacity: .5; } }
  .locb { position: relative; z-index: 12; gap: 6px; } .cl { min-width: 26px; height: 26px; }
  .cb { position: relative; flex: 1; min-width: 0; height: 26px; display: flex; align-items: center; gap: 5px; padding-left: 5px; background: #fff; border: 1px solid #7f8894; border-radius: 3px; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .12); }
  .cb:focus-within { border-color: #4d7fb2; box-shadow: 0 0 0 1px #8fb5da; }
  .cb input { position: relative; z-index: 1; flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; padding: 0; } .cb :global(svg) { position: relative; z-index: 1; }
  .dd { position: relative; z-index: 1; align-self: stretch; width: 22px; border: 0; border-left: 1px solid #a9b1bd; background: linear-gradient(#fbfcfd, #d3d7de); border-radius: 0 2px 2px 0; }
  .pg { position: absolute; inset: 0 auto 0 0; background: linear-gradient(#d6e4f2, #b9d0e6); max-width: calc(100% - 22px); }
  .lst { position: absolute; left: -1px; right: -1px; top: 100%; z-index: 30; max-height: 280px; overflow: auto; background: #fff; border: 1px solid #7f8894; box-shadow: 2px 3px 6px rgba(0, 0, 0, .3); }
  .lst button { width: 100%; min-height: 24px; display: flex; align-items: center; gap: 7px; padding: 2px 7px; border: 0; background: none; text-align: left; } .lst button:hover { background: #678db2; color: #fff; } .lst span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .lst small { margin-left: auto; opacity: .7; white-space: nowrap; }
  .srch { width: 170px; }
  .marks { overflow: hidden; gap: 2px; } .bmk { display: flex; align-items: center; gap: 5px; height: 24px; padding: 0 7px; border: 1px solid transparent; border-radius: 3px; background: none; white-space: nowrap; cursor: default; } .bmk:hover { border-color: #98a3b3; background: linear-gradient(#fff, #d9dfe7); } .bmk span { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
  .mid { position: relative; flex: 1; min-height: 0; display: flex; }
  .rail { flex: none; width: 27px; display: flex; flex-direction: column; gap: 1px; padding-top: 2px; background: #e1e4e9; border-right: 1px solid #b4bac3; } .rail.hid { display: none; } .rail button { height: 30px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; } .rail button:hover { background: #f5f6f8; } .rail .on { background: #fff; border-color: #98a3b3; }
  .side { flex: none; width: 210px; display: flex; flex-direction: column; background: #fff; border-right: 3px solid #d5d9df; }
  .sh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 2px 6px; background: linear-gradient(#f1f3f6, #d9dde4); border-bottom: 1px solid #b4bac3; } .sh button { width: 20px; height: 18px; padding: 0; border: 0; background: none; font-size: 15px; } .sh button:hover { color: #a3200f; }
  .sl { flex: 1; overflow: auto; padding: 3px; } .sl p { padding: 4px 6px; color: #555; }
  .trd { display: flex; align-items: center; } .trd > i { width: 13px; flex: none; } .pm { flex: none; width: 13px; height: 13px; display: grid; place-items: center; padding: 0; border: 1px solid #7f8894; background: #fff; font: 10px/1 monospace !important; }
  .tr { width: 100%; min-width: 0; min-height: 22px; display: flex; align-items: center; gap: 6px; padding: 1px 4px; border: 0; background: none; text-align: left; cursor: pointer; } .tr span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tr:hover:not(:disabled) span { text-decoration: underline; } .tr.on { background: #678db2; color: #fff; } .tr:disabled { color: #999; }
  .views { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tabs { flex: none; display: flex; align-items: flex-end; gap: 1px; padding: 3px 4px 0; background: #dfe2e7; border-bottom: 1px solid #98a3b3; } .tn { width: 26px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; background: none; }
  .tab { flex: 0 1 190px; min-width: 0; height: 25px; display: flex; align-items: center; gap: 5px; padding: 0 5px 0 8px; border: 1px solid #98a3b3; border-bottom: 0; border-radius: 4px 4px 0 0; background: linear-gradient(#eef0f3, #cfd4dc); cursor: default; } .tab.on { height: 28px; margin-bottom: -1px; background: linear-gradient(#f3c469 0 2px, #fff 3px, #efefef); } .tab span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tab button { width: 16px; height: 16px; padding: 0; border: 0; background: none; line-height: 1; border-radius: 3px; } .tab button:hover { background: #d8897c; color: #fff; }
  .split { flex: 1; min-height: 0; display: flex; gap: 4px; background: #d5d9df; } .split.v { flex-direction: column; }
  .pane { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; container-type: inline-size; } .pb { flex: 1; min-height: 0; }
  .ps { flex: none; display: flex; align-items: center; gap: 6px; padding: 2px 6px; background: #e6e8ec; border-top: 1px solid #b4bac3; overflow: hidden; white-space: nowrap; } .ps i { width: 10px; height: 10px; flex: none; border-radius: 50%; background: #b9bfc8; border: 1px solid #7f8894; } .act .ps i { background: radial-gradient(circle at 35% 30%, #cfffc4, #2fae2a); }
  .noul :global(.pr a) { text-decoration: none; } .ab-c :global(.pr .counter) { display: none; } .ab-b :global(.pr img[alt="[UNDER CONSTRUCTION]"]) { display: none; }
  .term { flex: none; height: 34%; min-height: 110px; display: flex; flex-direction: column; border-top: 3px solid #d5d9df; }
  .stat { flex: none; display: flex; align-items: center; gap: 8px; min-height: 22px; padding: 1px 8px; border-top: 1px solid #c2c6cc; background: #efefef; } .stat > span:first-of-type { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .led { width: 9px; height: 9px; flex: none; border-radius: 50%; background: #c8cdd5; border: 1px solid #7f8894; } .led.on { background: #f5b63c; }
  .fd { display: flex; align-items: center; gap: 6px; } .fd button { border: 1px solid #98a3b3; border-radius: 3px; background: linear-gradient(#fff, #d9dfe7); padding: 0 7px; }
  .domb { flex: 1; min-height: 0; background: #fff; border: 1px solid #9aa3b0; margin: 3px; } .domb p { padding: 10px; }
  .abt { flex: 1; overflow: auto; padding: 14px; } .abt header { display: flex; gap: 14px; align-items: center; } .abt h2 { margin: 0; font-size: 20px; } .abt p { margin: 6px 0; } .abt div:last-child { display: flex; gap: 8px; justify-content: flex-end; } .abt header div:last-child { display: block; }
  .unfull { position: absolute; right: 12px; top: 8px; z-index: 50; }
  .compact .bar { padding: 2px; } .compact .tb { flex: 1; max-width: 56px; height: 42px; } .compact .mn { font-size: 20px !important; } .compact .gear { width: 44px; height: 42px; } .compact .cb { height: 40px; } .compact .cb input { font-size: 16px; } .compact .dd { width: 40px; } .compact .locb .tb { flex: none; width: 44px; }
  .compact .side { position: absolute; inset: 0 20% 0 40px; width: auto; z-index: 9; box-shadow: 6px 0 18px rgba(0, 0, 0, .3); } .compact .rail { width: 40px; z-index: 9; } .compact .rail button, .compact .tr { min-height: 42px; } .compact .tab { height: 38px; } .compact .tab.on { height: 40px; } .compact .tab button, .compact .sh button { width: 34px; height: 34px; } .compact .pm { width: 26px; height: 26px; } .compact .tn { width: 42px; height: 38px; }
  .compact .stat { min-height: 24px; } .compact .fd button { min-height: 36px; }
</style>
