<!--
  Internet Explorer 6 on Windows XP, 2001, in Russian when the site is in Russian: the menu, the
  standard buttons with selective labels, the Address bar with Go and Links, Explorer bars (Search,
  Favorites, History) on the left, the status bar with the security zone. Tools > Internet Options
  changes the home page, scripts, pictures, colours and more for real; View > Source opens Notepad;
  File > Send puts a shortcut on the desktop; the Mail button opens a small mail program.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { byId, nameOf, parentsOf, childrenOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Viewport from "$sim/Viewport.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, savePage, printPage, copySelection, type Menu, type MenuItem } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import RWin from "./parts/RWin.svelte";
  import OeMail, { type Compose } from "./parts/OeMail.svelte";
  import IeOptions from "./parts/IeOptions.svelte";
  import WinCascade from "./parts/WinCascade.svelte";
  import { os, dragBy, resizeBy, type Rect } from "./os.svelte";
  import type { Cascade } from "./win.svelte";
  import { XP } from "./glyphs";
  import { IE_ICONS } from "./icons-ie";
  import { IE_DEF, TIPS, type IeOpt } from "./ie";
  import { pageClasses, recodeHtml, type Enc } from "./pageutil";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);

  // ---------- settings ----------
  // svelte-ignore state_referenced_locally
  let opt = $state<IeOpt>({ ...IE_DEF, ...sim.getState("options", {}) });
  const saveOpt = () => sim.setState("options", $state.snapshot(opt));
  function engine(o: IeOpt) {
    sim.homeUrl = o.home;
    sim.start = o.home;
    sim.pageLang = o.page || null;
    sim.capsOverride = { ...(o.pics ? {} : { img: 0 }), ...(o.level === 2 ? { js: 0 } : {}) };
  }
  // svelte-ignore state_referenced_locally
  engine(opt);
  function applyOpt(o: IeOpt) {
    const redraw = o.pics !== opt.pics || o.page !== opt.page || (o.level === 2) !== (opt.level === 2);
    opt = { ...opt, ...o };
    engine(opt);
    saveOpt();
    if (redraw) sim.reload();
  }
  function set<K extends keyof IeOpt>(k: K, v: IeOpt[K]) { opt[k] = v; saveOpt(); }

  // Encoding of the page.
  const seen = new WeakSet<object>();
  $effect(() => {
    const tab = sim.tab, p = sim.page, enc = opt.enc;
    if (!tab || !p || tab.busy || seen.has(p)) return;
    const html = recodeHtml(p.html, enc);
    if (html === p.html) { seen.add(p); return; }
    const np: Page = { ...p, html };
    seen.add(np);
    tab.page = np;
  });
  const setEnc = (e: Enc) => { set("enc", e); sim.reload(); };

  // ---------- offline mode: pages you have not opened need a connection ----------
  let offline = $state(false);
  // svelte-ignore state_referenced_locally
  const goOnline = sim.go.bind(sim);
  // svelte-ignore state_referenced_locally
  sim.go = (u: string) => {
    const n = normalize(u.replace(/^view-source:/, "")) ?? "";
    if (offline && !/^about:/.test(n) && !sim.visits.some((v) => v.url === n)) {
      sim.confirm(t("Веб-страница недоступна в автономном режиме. Чтобы просмотреть эту страницу, нужно подключиться.", "The Web page you requested is not available offline. To view this page, connect."), () => { offline = false; goOnline(u); },
        { title: t("Веб-страница недоступна в автономном режиме", "Web page unavailable while offline"), icon: "info", buttons: [{ label: t("Подключиться", "Connect"), primary: true, act: () => { offline = false; goOnline(u); } }, { label: t("Автономно", "Stay Offline") }] });
      return;
    }
    goOnline(u);
  };

  // ---------- windows of the browser ----------
  type Dlg = "" | "options" | "addfav" | "organize" | "about" | "props" | "customize" | "find" | "preview" | "setup";
  let dlg = $state<Dlg>("");
  let optTab = $state(0);
  let rects = $state<Record<string, Rect>>({
    options: { x: 300, y: 92, w: 416, h: 490 }, addfav: { x: 330, y: 200, w: 390, h: 178 }, organize: { x: 280, y: 130, w: 430, h: 340 }, about: { x: 310, y: 150, w: 410, h: 300 },
    props: { x: 330, y: 130, w: 370, h: 330 }, customize: { x: 320, y: 170, w: 390, h: 232 }, find: { x: 400, y: 150, w: 400, h: 146 }, setup: { x: 320, y: 150, w: 380, h: 250 },
  });
  function options(tab = 0) { optTab = tab; dlg = "options"; }
  $effect(() => { if (os.ask === "options") { os.ask = null; options(0); } });
  let compose = $state<Compose | null>(null);
  function mail(c: Compose | null = null) { compose = c; os.open("mail", t("Входящие - Outlook Express", "Inbox - Outlook Express"), { x: 150, y: 80, w: 660, h: 480 }, { owner: "skin", icon: IE_ICONS.mail }); }
  const mine = $derived(os.wins.filter((w) => w.owner === "skin" && !w.min));
  const fname = () => (sim.tab?.title || sim.url).replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 60);
  function source() {
    const name = (sim.url.replace(/\/$/, "").split("/").pop() || "index").replace(/[?*"<>|].*/, "") + "[1].htm";
    os.open("notepad", `${name} - ${t("Блокнот", "Notepad")}`, { x: 130, y: 70, w: 640, h: 480 }, { key: "src:" + sim.url, data: { name, text: sim.page?.html.trim() ?? "" } });
  }
  function save() { savePage(sim); const title = fname() + ".htm"; if (!os.files.some((f) => f.url === sim.url)) os.files.push({ title, url: sim.url }); say(t(`Сохранено в папке «Мои документы»: ${title}`, `Saved to My Documents: ${title}`)); }
  function toDesktop() { if (!os.shortcuts.some((s) => s.url === sim.url)) os.shortcuts.push({ title: sim.tab?.title || sim.url, url: sim.url }); say(t("Ярлык создан на рабочем столе.", "A shortcut was placed on the desktop.")); }
  let message = $state("");
  let msgT: ReturnType<typeof setTimeout> | undefined;
  function say(m: string) { message = m; clearTimeout(msgT); msgT = setTimeout(() => (message = ""), 3600); }
  $effect(() => () => clearTimeout(msgT));
  const newWindow = () => sim.newTab(sim.url || opt.home);
  const closeWindow = () => { if (sim.tabs.length > 1) sim.closeTab(); else sim.exit(); };

  // Favorites
  let favName = $state("");
  let favSel = $state(-1);
  let favRen = $state<string | null>(null);
  function addFav() { favName = sim.tab?.title || sim.url; dlg = "addfav"; }
  function commitFav(e: Event) { e.preventDefault(); if (!favName.trim()) return; if (sim.isBookmarked()) sim.toggleBookmark(); sim.toggleBookmark(sim.url, favName.trim()); dlg = ""; side = "favs"; }
  function rename() { const x = sim.bookmarks[favSel]; if (!x || !favRen?.trim()) return; const u = x.url, n = favRen.trim(); sim.toggleBookmark(u); sim.toggleBookmark(u, n); favSel = sim.bookmarks.length - 1; favRen = null; }

  // Find
  let fq = $state("");
  let fUp = $state(false);
  let fNone = $state(false);
  function findNext(e?: Event) {
    e?.preventDefault();
    if (!fq) return;
    if (sim.find?.q !== fq) { sim.findIn(fq); fNone = false; setTimeout(() => (fNone = !sim.find?.count), 60); } else sim.findStep(fUp ? -1 : 1);
  }

  // ---------- Explorer bars ----------
  let side = $state<"" | "search" | "favs" | "history">("");
  let tip = $state(-1);
  const toggleSide = (s: typeof side) => (side = side === s ? "" : s);
  let sq = $state("");
  let asked = $state("");
  let related = $state(false);
  function search(e: Event) { e.preventDefault(); const q = sq.trim(); if (!q) return; asked = q; related = false; sim.go("search.ice/?q=" + encodeURIComponent(q)); }
  const relatives = $derived.by(() => {
    const id = sim.url.startsWith("wiki.ice/") ? sim.url.slice(9) : "ie", x = byId[id] ?? byId.ie;
    return [...parentsOf(x.id), ...childrenOf(x.id)].filter((r) => r.b).slice(0, 12).map((r) => ({ title: nameOf(r.b, sim.lang), url: "wiki.ice/" + r.b.id }));
  });
  let hview = $state<"date" | "site" | "most" | "order">("date");
  let hopen = $state<Record<string, boolean>>({ today: true });
  let hq = $state("");
  let counts = $state<Record<string, number>>({});
  let lastCount = "";
  $effect(() => { const u = sim.url, p = sim.page; if (p && !sim.tab.busy && lastCount !== u) { lastCount = u; counts[u] = (counts[u] ?? 0) + 1; } });
  const hist = $derived([...sim.visits].reverse().filter((v) => !hq || (v.title + v.url).toLowerCase().includes(hq.toLowerCase())));
  const sites = $derived.by(() => { const m = new Map<string, typeof hist>(); for (const v of hist) { const h = v.url.split("/")[0]; m.set(h, [...(m.get(h) ?? []), v]); } return [...m].sort((a, c) => a[0].localeCompare(c[0])); });
  const flat = $derived(hview === "most" ? [...hist].sort((a, c) => (counts[c.url] ?? 1) - (counts[a.url] ?? 1)) : hist);

  // ---------- menus ----------
  const SIZES = [[1.3, "Самый крупный", "Largest"], [1.15, "Крупный", "Larger"], [1, "Средний", "Medium"], [0.9, "Мелкий", "Smaller"], [0.8, "Самый мелкий", "Smallest"]] as const;
  const trail = $derived<MenuItem[]>(sim.tab ? sim.tab.h.map((u, i) => ({ label: titleOf(u), checked: i === sim.tab.i, act: () => jump(i) })).slice(-9) : []);
  const titleOf = (u: string) => sim.visits.find((v) => v.url === u)?.title || display(u, false);
  function jump(i: number) { sim.tab.i = i; sim.load(); }
  const encItems = $derived<MenuItem[]>(([["auto", t("Автовыбор", "Auto-Select")], ["cp1251", t("Кириллица (Windows)", "Cyrillic (Windows)")], ["koi8", t("Кириллица (KOI8-R)", "Cyrillic (KOI8-R)")], ["latin1", t("Западноевропейская (ISO)", "Western European (ISO)")]] as [Enc, string][]).map(([e, l]) => ({ label: l, checked: opt.enc === e, act: () => setEnc(e) })));
  let wide = $state(false);
  let root = $state<HTMLDivElement>();
  function fullscreen() { wide = !wide; root?.dispatchEvent(new CustomEvent("simwindow", { detail: wide ? "fullscreen" : "unfullscreen", bubbles: true })); }
  const menus = $derived<Menu[]>([
    { label: t("Файл", "File"), items: [
      { label: t("Создать", "New"), items: [{ label: t("Окно", "Window"), key: "Ctrl+N", act: newWindow }, { label: t("Сообщение", "Message"), act: () => mail({ to: "", subject: "", body: "" }) }] },
      { label: t("Открыть...", "Open..."), key: "Ctrl+O", act: openDlg },
      { label: t("Править в Блокноте", "Edit with Notepad"), act: source },
      { label: t("Сохранить как...", "Save As..."), key: "Ctrl+S", act: save }, SEP,
      { label: t("Параметры страницы...", "Page Setup..."), act: () => (dlg = "setup") },
      { label: t("Печать...", "Print..."), key: "Ctrl+P", act: () => printPage(sim) },
      { label: t("Предварительный просмотр...", "Print Preview..."), act: () => (dlg = "preview") }, SEP,
      { label: t("Отправить", "Send"), items: [
        { label: t("Страницу по электронной почте...", "Page by E-mail..."), act: () => mail({ to: "", subject: sim.tab?.title ?? "", body: sim.page ? plain(sim.page.html).slice(0, 1500) : "" }) },
        { label: t("Ссылку по электронной почте...", "Link by E-mail..."), act: () => mail({ to: "", subject: sim.tab?.title ?? "", body: display(sim.url, false) }) },
        { label: t("Ярлык на рабочий стол", "Shortcut to Desktop"), act: toDesktop },
      ] }, SEP,
      { label: t("Свойства", "Properties"), act: () => (dlg = "props") },
      { label: t("Работать автономно", "Work Offline"), checked: offline, act: () => (offline = !offline) },
      { label: t("Закрыть", "Close"), act: closeWindow },
    ] },
    { label: t("Правка", "Edit"), items: [
      { label: t("Вырезать", "Cut"), key: "Ctrl+X", disabled: true }, { label: t("Копировать", "Copy"), key: "Ctrl+C", act: copySelection }, { label: t("Вставить", "Paste"), key: "Ctrl+V", disabled: true }, SEP,
      { label: t("Выделить все", "Select All"), key: "Ctrl+A", act: () => sim.selectAll() }, SEP,
      { label: t("Найти на этой странице...", "Find (on This Page)..."), key: "Ctrl+F", act: () => (dlg = "find") },
    ] },
    { label: t("Вид", "View"), items: [
      { label: t("Панели инструментов", "Toolbars"), items: [
        { label: t("Обычные кнопки", "Standard Buttons"), checked: opt.std, act: () => set("std", !opt.std) }, { label: t("Адресная строка", "Address Bar"), checked: opt.addr, act: () => set("addr", !opt.addr) }, { label: t("Ссылки", "Links"), checked: opt.links, act: () => set("links", !opt.links) }, SEP,
        { label: t("Закрепить панели инструментов", "Lock the Toolbars"), checked: opt.locked, act: () => set("locked", !opt.locked) }, { label: t("Настройка...", "Customize..."), act: () => (dlg = "customize") },
      ] },
      { label: t("Строка состояния", "Status Bar"), checked: opt.status, act: () => set("status", !opt.status) },
      { label: t("Панели обозревателя", "Explorer Bar"), items: [
        { label: t("Поиск", "Search"), key: "Ctrl+E", checked: side === "search", act: () => toggleSide("search") }, { label: t("Избранное", "Favorites"), key: "Ctrl+I", checked: side === "favs", act: () => toggleSide("favs") }, { label: t("Журнал", "History"), key: "Ctrl+H", checked: side === "history", act: () => toggleSide("history") }, SEP,
        { label: t("Ежедневные советы", "Tip of the Day"), checked: tip >= 0, act: () => (tip = tip >= 0 ? -1 : 0) },
      ] }, SEP,
      { label: t("Переход", "Go To"), items: [
        { label: t("Назад", "Back"), key: "Alt+←", act: () => sim.back(), disabled: !sim.canBack }, { label: t("Вперед", "Forward"), key: "Alt+→", act: () => sim.fwd(), disabled: !sim.canFwd }, { label: t("Домашняя страница", "Home Page"), key: "Alt+Home", act: () => sim.home() }, ...(trail.length ? [SEP, ...trail] : []),
      ] },
      { label: t("Остановить", "Stop"), key: "Esc", act: () => sim.stop(), disabled: !sim.tab?.busy }, { label: t("Обновить", "Refresh"), key: "F5", act: () => sim.reload() }, SEP,
      { label: t("Размер шрифта", "Text Size"), items: SIZES.map(([z, r, e]) => ({ label: t(r, e), checked: sim.zoom === z, act: () => sim.setZoom(z) })) },
      { label: t("Кодировка", "Encoding"), items: encItems }, SEP,
      { label: t("В виде HTML", "Source"), act: source },
      { label: t("Во весь экран", "Full Screen"), key: "F11", checked: wide, act: fullscreen },
    ] },
    { label: t("Избранное", "Favorites"), items: [
      { label: t("Добавить в избранное...", "Add to Favorites..."), key: "Ctrl+D", act: addFav, disabled: !sim.url || sim.url.startsWith("about:") }, { label: t("Упорядочить избранное...", "Organize Favorites..."), act: () => { favSel = -1; favRen = null; dlg = "organize"; } }, SEP,
      ...sim.bookmarks.map((x) => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: t("Сервис", "Tools"), items: [
      { label: t("Почта и новости", "Mail and News"), items: [{ label: t("Чтение почты", "Read Mail"), act: () => mail() }, { label: t("Создать сообщение...", "New Message..."), act: () => mail({ to: "", subject: "", body: "" }) }, { label: t("Отправить ссылку...", "Send a Link..."), act: () => mail({ to: "", subject: sim.tab?.title ?? "", body: display(sim.url, false) }) }, SEP, { label: t("Чтение новостей", "Read News"), act: () => sim.go("news.ice/") }] },
      { label: t("Показать связанные ссылки", "Show Related Links"), act: () => { side = "search"; related = true; } }, SEP,
      { label: t("Свойства обозревателя...", "Internet Options..."), act: () => options(0) },
    ] },
    { label: t("Справка", "Help"), items: [
      { label: t("Содержание и указатель", "Contents and Index"), key: "F1", act: () => sim.go("wiki.ice/ie") }, { label: t("Ежедневные советы", "Tip of the Day"), checked: tip >= 0, act: () => (tip = tip >= 0 ? -1 : 0) }, { label: t("Для пользователей Netscape", "For Netscape Users"), act: () => sim.go("wiki.ice/netscape") }, SEP,
      { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }, { label: t("О программе", "About Internet Explorer"), act: () => (dlg = "about") },
    ] },
  ]);
  function plain(h: string) { const d = document.createElement("div"); d.innerHTML = h; return (d.textContent ?? "").replace(/\s+\n/g, "\n").replace(/[ \t]+/g, " ").trim(); }
  function openDlg() { sim.prompt(t("Введите адрес документа или папки, и Internet Explorer откроет его.", "Type the Internet address of a document or folder, and Internet Explorer will open it for you."), "", (v) => v && sim.go(v), { title: t("Открыть", "Open") }); }

  // ---------- address bar ----------
  let addr = $state("");
  let typing = $state(false);
  let drop = $state(false);
  let ddl = $state<"" | "back" | "fwd" | "mail" | "links">("");
  $effect(() => { const u = sim.displayUrl(false); if (!typing) addr = u; });
  function submit(e?: Event) { e?.preventDefault(); typing = false; drop = false; sim.go(addr); (document.activeElement as HTMLElement)?.blur(); }
  const typed = $derived([...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()]);
  const matches = $derived(typing ? (opt.complete && addr.replace(/^https?:\/\//, "") ? typed.filter((v) => (display(v.url, false) + " " + v.title).toLowerCase().includes(addr.toLowerCase())) : []) : typed);
  $effect(() => {
    if (!drop && !ddl && !ctx) return;
    const away = (e: PointerEvent) => { const el = e.target as Element; if (!el.closest?.(".combo")) drop = false; if (!el.closest?.(".dda")) ddl = ""; if (!el.closest?.(".ctx")) ctx = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  const LINKS = $derived<[string, string][]>([[t("Настройка ссылок", "Customize Links"), "wiki.ice/ie"], [t("Бесплатная почта", "Free E-mail"), "mail:"], [t("Windows", "Windows"), "wiki.ice/"], [t("Древо браузеров", "Family tree"), "wiki.ice/tree"]]);
  const follow = (u: string) => (u === "mail:" ? mail() : sim.go(u));
  const listOf = (k: "back" | "fwd") => (k === "back" ? sim.tab.h.slice(0, sim.tab.i).map((u, i) => ({ u, i })).reverse() : sim.tab.h.slice(sim.tab.i + 1).map((u, i) => ({ u, i: sim.tab.i + 1 + i }))).slice(0, 9);
  const asItems = (k: typeof ddl): Cascade[] => k === "back" || k === "fwd" ? listOf(k).map((x) => ({ label: titleOf(x.u), act: () => jump(x.i) }))
    : k === "mail" ? [{ label: t("Чтение почты", "Read Mail"), act: () => mail() }, { label: t("Создать сообщение...", "New Message..."), act: () => mail({ to: "", subject: "", body: "" }) }, { label: t("Отправить ссылку...", "Send a Link..."), act: () => mail({ to: "", subject: sim.tab?.title ?? "", body: display(sim.url, false) }) }]
    : LINKS.map(([l, u]) => ({ label: l, icon: IE_ICONS.page, act: () => follow(u) }));

  // ---------- right click on the page ----------
  let ctx = $state<{ x: number; y: number; items: Cascade[] } | null>(null);
  let content: HTMLDivElement;
  function context(e: MouseEvent) {
    if ((e.target as Element).closest("input, textarea")) return;
    e.preventDefault();
    const r = root!.getBoundingClientRect(), k = r.width / root!.offsetWidth || 1, a = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null, href = a?.getAttribute("href");
    ctx = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k, items: href && !/^https?:/.test(href) ? [
      { label: t("Открыть", "Open"), bold: true, act: () => sim.go(href) }, { label: t("Открыть в новом окне", "Open in New Window"), act: () => sim.newTab(href) }, { label: "", sep: true },
      { label: t("Копировать ярлык", "Copy Shortcut"), act: () => { navigator.clipboard?.writeText(display(normalize(href) ?? href, false)).catch(() => {}); say(t("Адрес скопирован.", "Address copied.")); } },
      { label: t("Добавить в избранное", "Add to Favorites..."), act: () => { const u = normalize(href) ?? href; if (!sim.isBookmarked(u)) sim.toggleBookmark(u, a!.textContent?.trim() || u); side = "favs"; } },
    ] : [
      { label: t("Назад", "Back"), act: () => sim.back(), disabled: !sim.canBack }, { label: t("Вперед", "Forward"), act: () => sim.fwd(), disabled: !sim.canFwd }, { label: "", sep: true },
      { label: t("Выделить все", "Select All"), act: () => sim.selectAll() }, { label: t("Создать ярлык", "Create Shortcut"), act: toDesktop }, { label: t("Добавить в избранное...", "Add to Favorites..."), act: addFav }, { label: t("Просмотр HTML-кода", "View Source"), act: source }, { label: "", sep: true },
      { label: t("Кодировка", "Encoding"), items: encItems.map((i) => ({ label: i.label, checked: i.checked, act: i.act })) }, { label: "", sep: true },
      { label: t("Печать", "Print"), act: () => printPage(sim) }, { label: t("Обновить", "Refresh"), act: () => sim.reload() }, { label: "", sep: true }, { label: t("Свойства", "Properties"), act: () => (dlg = "props") },
    ] };
  }

  // ---------- status ----------
  const statusText = $derived(message || (sim.tab?.busy ? `${t("Открытие страницы", "Opening page")} ${display(sim.url, false)}...` : sim.status ? (opt.friendly ? `${t("Ярлык для", "Shortcut to")} ${sim.status.replace(/^https?:\/\//, "")}` : sim.status) : sim.page ? t("Готово", "Done") : ""));
  const click = () => sim.sound("click-retro");

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    if (e.key === "Escape") {
      if (ctx || ddl || drop) { ctx = null; ddl = ""; drop = false; return true; }
      if (root?.querySelector(".mb-dd")) return true;
      if (dlg) { dlg = ""; return true; }
      if (wide) { fullscreen(); return true; }
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (e.key === "F11") { fullscreen(); return true; }
    if (e.key === "F5") { sim.reload(); return true; }
    if (e.key === "F4") { drop = !drop; return true; }
    if (e.key === "F1") { sim.go("wiki.ice/ie"); return true; }
    if (e.key === "Backspace" && !typingNow) { sim.back(); return true; }
    if (e.altKey && e.key === "Home") { sim.home(); return true; }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    const map: Record<string, () => void> = { n: newWindow, o: openDlg, l: openDlg, s: save, p: () => printPage(sim), w: closeWindow, f: () => (dlg = "find"), d: () => sim.toggleBookmark(), b: () => { favSel = -1; dlg = "organize"; }, r: () => sim.reload(), e: () => toggleSide("search"), i: () => toggleSide("favs"), h: () => toggleSide("history") };
    const f = map[e.key.toLowerCase()];
    if (!f) return false;
    f();
    return true;
  };
  let pages = $state(60);
  const label = (k: "back" | "search" | "favs" | "other") => opt.labels === "all" || (opt.labels === "right" && k !== "other");
  const inkVars = $derived(opt.ownColors ? `--ie-ink:${opt.cText};--ie-bg:${opt.cBg};--ie-link:${opt.cLink}` : "");
</script>

{#snippet sep()}<span class="vs" aria-hidden="true"></span>{/snippet}
{#snippet thr()}<button class="thr" class:busy={sim.tab?.busy} title={t("Домашняя страница", "Home page")} aria-label={t("Домашняя страница", "Home page")} onclick={() => { click(); sim.home(); }}>
  <svg viewBox="0 0 38 22" aria-hidden="true"><rect width="38" height="22" fill="#fff" /><g class="fl"><path d="M10 13l5-8 3.500 4L22 5.500l6 7.500z" fill="#dff2fb" stroke="#5fa8d0" stroke-width=".8"/><path d="M10 13h18l-4 6-10 .500z" fill="#4fa6d2"/></g><path class="wv" d="M-12 14q4-2 8 0t8 0 8 0 8 0 8 0 8 0 8 0" fill="none" stroke="#1d6f9f" stroke-width="1.600"/></svg></button>{/snippet}
{#snippet radio(on: boolean, l: string, f: () => void)}<button class="xp-check radio" role="radio" aria-checked={on} onclick={f}><i></i>{l}</button>{/snippet}

<div class="ie xp" class:compact class:wide bind:this={root} data-ul={opt.underline} data-font={opt.font || undefined} data-own={opt.ownColors || undefined} data-smooth={opt.smooth || undefined} style="{inkVars};--ie-font:{opt.font || 'inherit'}">
  <div class="frame xp-win" class:max={os.max || compact || wide} class:off={!os.appFront || os.active !== "app"} class:gone={os.min} style:z-index={os.appZ}>
    {#if !wide}
      <div class="xp-title" class:flat={os.max || compact} role="presentation" onpointerdown={(e) => { if (!os.max && !compact) dragBy(e, os.rect, { bounds: { w: 1024, h: 738 } }); }} ondblclick={() => !compact && (os.max = !os.max)}>
        <span class="ico">{@html IE_ICONS.page}</span><span class="t">{sim.tab?.title || t("Невозможно отобразить страницу", "Blank page")} - Microsoft Internet Explorer{offline ? t(" [Автономная работа]", " - [Working Offline]") : ""}</span>
        {#if !compact}<button class="xp-cap" aria-label="Minimize" onclick={() => (os.min = true)}>{@html XP.min}</button><button class="xp-cap" aria-label={os.max ? "Restore" : "Maximize"} onclick={() => (os.max = !os.max)}>{@html os.max ? XP.restore : XP.max}</button>{/if}
        <button class="xp-cap x" aria-label="Close" onclick={closeWindow}>{@html XP.close}</button>
      </div>
    {/if}
    <div class="mbrow"><MenuBar {menus} class="ie-mb" onplay={click} />{@render thr()}</div>

    {#if opt.std || wide}
      <div class="tools" class:small={!opt.big || wide} class:un={!opt.locked}>
        <span class="dda split"><button class="tb" disabled={!sim.canBack} title={t("Назад", "Back")} onclick={() => { click(); sim.back(); }}>{@html IE_ICONS.back}{#if label("back") && !compact}<span>{t("Назад", "Back")}</span>{/if}</button><button class="tb ar" disabled={!sim.canBack} aria-label={t("Список: назад", "Back list")} aria-expanded={ddl === "back"} onclick={() => (ddl = ddl === "back" ? "" : "back")}>▾</button>{#if ddl === "back"}<div class="dd"><WinCascade items={asItems("back")} os="xp" {compact} onrun={() => (ddl = "")} /></div>{/if}</span>
        <span class="dda split"><button class="tb" disabled={!sim.canFwd} title={t("Вперед", "Forward")} aria-label={t("Вперед", "Forward")} onclick={() => { click(); sim.fwd(); }}>{@html IE_ICONS.fwd}{#if opt.labels === "all" && !compact}<span>{t("Вперед", "Forward")}</span>{/if}</button><button class="tb ar" disabled={!sim.canFwd} aria-label={t("Список: вперед", "Forward list")} aria-expanded={ddl === "fwd"} onclick={() => (ddl = ddl === "fwd" ? "" : "fwd")}>▾</button>{#if ddl === "fwd"}<div class="dd"><WinCascade items={asItems("fwd")} os="xp" {compact} onrun={() => (ddl = "")} /></div>{/if}</span>
        {#each [["stop", t("Остановить", "Stop"), () => sim.stop(), !sim.tab?.busy], ["reload", t("Обновить", "Refresh"), () => sim.reload(), false], ["home", t("Домой", "Home"), () => sim.home(), false]] as [k, l, f, dis] (k)}
          <button class="tb" disabled={dis as boolean} title={l as string} aria-label={l as string} onclick={() => { click(); (f as () => void)(); }}>{@html IE_ICONS[k as "stop"]}{#if opt.labels === "all" && !compact}<span>{l}</span>{/if}</button>
        {/each}
        {@render sep()}
        {#each [["search", t("Поиск", "Search")], ["favs", t("Избранное", "Favorites")], ["history", t("Журнал", "History")]] as [k, l] (k)}
          <button class="tb" class:on={side === k} aria-pressed={side === k} title={l} aria-label={l} onclick={() => { click(); toggleSide(k as "search"); }}>{@html IE_ICONS[k as "search"]}{#if label(k === "history" ? "other" : (k as "search")) && !compact}<span>{l}</span>{/if}</button>
        {/each}
        {@render sep()}
        <span class="dda split"><button class="tb" title={t("Почта", "Mail")} aria-label={t("Почта", "Mail")} aria-expanded={ddl === "mail"} onclick={() => { click(); ddl = ddl === "mail" ? "" : "mail"; }}>{@html IE_ICONS.mail}{#if opt.labels === "all" && !compact}<span>{t("Почта", "Mail")}</span>{/if}<em>▾</em></button>{#if ddl === "mail"}<div class="dd"><WinCascade items={asItems("mail")} os="xp" {compact} onrun={() => (ddl = "")} /></div>{/if}</span>
        <button class="tb" title={t("Печать", "Print")} aria-label={t("Печать", "Print")} onclick={() => { click(); printPage(sim); }}>{@html IE_ICONS.print}{#if opt.labels === "all" && !compact}<span>{t("Печать", "Print")}</span>{/if}</button>
        <button class="tb" title={t("Правка", "Edit")} aria-label={t("Править в Блокноте", "Edit with Notepad")} onclick={() => { click(); source(); }}>{@html IE_ICONS.edit}{#if opt.labels === "all" && !compact}<span>{t("Правка", "Edit")}</span>{/if}</button>
        {#if wide}<button class="tb last" title={t("Обычный режим (F11)", "Normal view (F11)")} onclick={fullscreen}>{@html XP.restore.replaceAll("#fff", "#333")}</button>{/if}
      </div>
    {/if}
    {#if opt.addr && !wide}
      <div class="addr" class:un={!opt.locked}>
        <form class="af" onsubmit={submit}>
          <label for="ie-a">{t("Адрес", "Address")}</label>
          <div class="combo"><span class="pi">{@html IE_ICONS.page}</span>
            <input id="ie-a" bind:value={addr} oninput={() => { typing = true; drop = opt.complete; }} onfocus={(e) => e.currentTarget.select()} onblur={() => setTimeout(() => (typing = false), 160)} spellcheck="false" autocomplete="off" autocapitalize="off" />
            <button type="button" class="cd" aria-label={t("Список адресов", "Address list")} aria-expanded={drop} onclick={() => { typing = false; drop = !drop; }}><svg viewBox="0 0 10 6"><path d="M1 1l4 4 4-4" fill="none" stroke="#4d6185" stroke-width="2" /></svg></button>
            {#if drop && (matches.length || !typing)}<div class="ddl" role="listbox">{#each matches as v (v.url)}<button type="button" role="option" aria-selected={v.url === sim.url} onclick={() => { drop = typing = false; sim.go(v.url); }}>{@html IE_ICONS.page}<span>{display(v.url, false)}</span></button>{:else}<span class="none">{t("Список пуст", "The list is empty")}</span>{/each}</div>{/if}
          </div>
          {#if opt.goBtn}<button class="go" type="submit" title={t("Переход", "Go")} aria-label={t("Переход", "Go")}>{@html IE_ICONS.go}{#if !compact}<span>{t("Переход", "Go")}</span>{/if}</button>{/if}
        </form>
        {#if !opt.links && !compact}{@render sep()}<span class="dda"><button class="lk" aria-expanded={ddl === "links"} onclick={() => (ddl = ddl === "links" ? "" : "links")}>{t("Ссылки", "Links")} <b>»</b></button>{#if ddl === "links"}<div class="dd right"><WinCascade items={asItems("links")} os="xp" {compact} onrun={() => (ddl = "")} /></div>{/if}</span>{/if}
      </div>
    {/if}
    {#if opt.links && !wide}<div class="links" class:un={!opt.locked}><span>{t("Ссылки", "Links")}</span>{#each LINKS as [l, u] (l)}<button onclick={() => { click(); follow(u); }}>{@html IE_ICONS.page}{l}</button>{/each}</div>{/if}

    <div class="mid">
      {#if side}
        <aside class="side" aria-label={side}>
          <div class="sh"><span>{side === "search" ? (related ? t("Связанные ссылки", "Related Links") : t("Поиск", "Search")) : side === "favs" ? t("Избранное", "Favorites") : t("Журнал", "History")}</span><button aria-label={t("Закрыть панель", "Close bar")} onclick={() => (side = "")}>{@html XP.close.replaceAll("#fff", "#222")}</button></div>
          {#if side === "search"}
            <div class="sb comp xp-sb">
              <form class="bub" onsubmit={search}>
                {#if related}<b>{t("Родня этой страницы:", "Relatives of this page:")}</b>{#each relatives as r (r.url)}<button type="button" class="alink" onclick={() => sim.go(r.url)}>{r.title}</button>{/each}<button type="button" class="alink" onclick={() => (related = false)}>{t("Обычный поиск", "Search instead")}</button>
                {:else}<b>{asked ? t("Что ещё найти?", "What else would you like to find?") : t("Что вы хотите найти?", "What are you looking for?")}</b><span>{t("Введите запрос и нажмите ENTER.", "Please type your query here, then press <Enter>.")}</span><textarea class="xp-field" rows="2" bind:value={sq} aria-label={t("Запрос", "Query")} onkeydown={(e) => { if (e.key === "Enter") search(e); }}></textarea><span class="ex">{t("Пример: первый браузер с картинками", "Sample question: which browser came first")}</span><button class="xp-btn" type="submit" disabled={!sq.trim()}>{t("Поиск", "Search")}</button>
                  <hr />{#each ["Netscape", "Mosaic", "1995", t("движок", "engine")] as w (w)}<button type="button" class="alink" onclick={(e) => { sq = w; search(e); }}>{w}</button>{/each}{/if}
              </form>
              <svg class="buddy" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="40" rx="17" ry="21" fill="#1b2230"/><ellipse cx="32" cy="44" rx="11" ry="15" fill="#fff"/><circle cx="32" cy="18" r="12" fill="#1b2230"/><circle cx="27" cy="16" r="3.200" fill="#fff"/><circle cx="37" cy="16" r="3.200" fill="#fff"/><circle cx="27.500" cy="16.500" r="1.500"/><circle cx="36.500" cy="16.500" r="1.500"/><path d="M28 22h8l-4 5z" fill="#ff9f1a"/><path d="M47 36l9 9" stroke="#8a6a3a" stroke-width="4" stroke-linecap="round"/><circle cx="44" cy="32" r="7" fill="#cfeaf6" fill-opacity=".8" stroke="#445" stroke-width="2"/></svg>
            </div>
          {:else if side === "favs"}
            <div class="sbar"><button onclick={addFav}>{@html IE_ICONS.favs}{t("Добавить...", "Add...")}</button><button onclick={() => { favSel = -1; dlg = "organize"; }}>{@html IE_ICONS.site}{t("Упорядочить...", "Organize...")}</button></div>
            <div class="sb xp-sb">{#each sim.bookmarks as x (x.url)}<button class="sit" class:cur={x.url === sim.url} title={display(x.url, false)} onclick={() => sim.go(x.url)}>{@html IE_ICONS.fav}<span>{x.title}</span></button>{:else}<p class="none">{t("Папка «Избранное» пуста. Нажмите «Добавить...».", "Your Favorites folder is empty. Press Add...")}</p>{/each}</div>
          {:else}
            <div class="sbar"><select class="xp-field" bind:value={hview} aria-label={t("Вид", "View")}><option value="date">{t("По дате", "By Date")}</option><option value="site">{t("По узлу", "By Site")}</option><option value="most">{t("По посещаемости", "By Most Visited")}</option><option value="order">{t("По порядку посещения сегодня", "By Order Visited Today")}</option></select></div>
            <div class="sbar"><input class="xp-field" bind:value={hq} placeholder={t("Поиск в журнале", "Search History")} aria-label={t("Поиск в журнале", "Search History")} /></div>
            <div class="sb xp-sb">
              {#if hview === "date"}<button class="sit gr" aria-expanded={!!hopen.today} onclick={() => (hopen.today = !hopen.today)}>{@html IE_ICONS.cal}<span>{t("Сегодня", "Today")}</span></button>{/if}
              {#if hview === "most" || hview === "order"}{#each flat as v (v.url)}<button class="sit" class:cur={v.url === sim.url} title={display(v.url, false)} onclick={() => sim.go(v.url)}>{@html IE_ICONS.page}<span>{v.title || v.url}</span></button>{/each}
              {:else if hview === "site" || hopen.today}{#each sites as [h, list] (h)}<button class="sit" class:in={hview === "date"} aria-expanded={!!hopen[h]} onclick={() => (hopen[h] = !hopen[h])}>{@html IE_ICONS.site}<span>{h}</span></button>{#if hopen[h]}{#each list as v (v.url)}<button class="sit in2" class:cur={v.url === sim.url} title={display(v.url, false)} onclick={() => sim.go(v.url)}>{@html IE_ICONS.page}<span>{v.title || v.url}</span></button>{/each}{/if}{/each}{/if}
              {#if !hist.length}<p class="none">{t("В журнале ничего нет.", "There is nothing in History.")}</p>{/if}
            </div>
          {/if}
        </aside>
      {/if}
      <div class="content xp-sb" bind:this={content} oncontextmenu={context} role="presentation"><Viewport {sim} ua="ie" /></div>
    </div>
    {#if tip >= 0}<div class="tip"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.500a5 5 0 0 0-3 9c.6.500 1 1.200 1 2h4c0-.8.400-1.500 1-2a5 5 0 0 0-3-9z" fill="#ffe14d" stroke="#a87512"/><path d="M6 14h4" stroke="#666" stroke-width="1.500"/></svg><b>{t("Знаете ли вы...", "Did you know...")}</b><span>{t(...TIPS[tip])}</span><button class="alink" onclick={() => (tip = (tip + 1) % TIPS.length)}>{t("Следующий совет", "Next tip")}</button><button class="x" aria-label={t("Закрыть", "Close")} onclick={() => (tip = -1)}>{@html XP.close.replaceAll("#fff", "#222")}</button></div>{/if}
    {#if opt.status && !wide}
      <div class="status"><span class="cell tx">{@html IE_ICONS.page}<span>{statusText}</span></span>{#if !compact}<span class="cell pr0">{#if sim.tab?.busy}<i style:width="{Math.round(sim.tab.progress * 100)}%"></i>{/if}</span><span class="cell e"></span><span class="cell e"></span>{/if}<button class="cell zn" title={t("Параметры безопасности", "Security settings")} onclick={() => options(1)}>{@html IE_ICONS.zone}{t("Интернет", "Internet")}</button>{#if !os.max && !compact}<span class="grip" role="presentation" onpointerdown={(e) => resizeBy(e, os.rect, { w: 560, h: 360 })}></span>{/if}</div>
    {/if}

    {#if dlg === "preview"}
      <div class="pv"><div class="pvb"><button class="xp-btn" onclick={() => { dlg = ""; printPage(sim); }}>{t("Печать...", "Print...")}</button><label>{t("Масштаб", "Zoom")} <select class="xp-field" bind:value={pages}>{#each [40, 60, 80, 100] as z (z)}<option value={z}>{z}%</option>{/each}</select></label><button class="xp-btn" onclick={() => (dlg = "setup")}>{t("Параметры страницы...", "Page Setup...")}</button><button class="xp-btn" onclick={() => (dlg = "")}>{t("Закрыть", "Close")}</button></div>
        <div class="pvs"><div class="paper" style:zoom={pages / 100}><div class="ph"><span>{sim.tab?.title}</span><span>{t("стр. 1 из 1", "Page 1 of 1")}</span></div><div class={pageClasses(sim, "ie")} inert>{@html sim.page?.html ?? ""}</div><div class="ph"><span>{display(sim.url, false)}</span></div></div></div></div>
    {/if}
  </div>

  {#if ctx}<div class="ctx"><WinCascade items={ctx.items} os="xp" {compact} x={ctx.x} y={ctx.y} onrun={() => (ctx = null)} /></div>{/if}

  {#each mine as w (w.id)}<RWin os="xp" title={w.title} rect={w.rect} z={w.z} {compact} fixed icon={w.icon} active={os.isFront(w.id)} resizable onclose={() => os.close(w.id)} onmin={() => (w.min = true)} onfocus={() => os.raise(w.id)}><OeMail {sim} bind:compose onopen={(u) => { os.raiseApp(); sim.go(u); }} /></RWin>{/each}

  {#if dlg && dlg !== "preview"}
    {@const titles = { options: t("Свойства обозревателя", "Internet Options"), addfav: t("Добавление в избранное", "Add Favorite"), organize: t("Упорядочить избранное", "Organize Favorites"), about: t("О программе Internet Explorer", "About Internet Explorer"), props: t("Свойства", "Properties"), customize: t("Настройка панели инструментов", "Customize Toolbar"), find: t("Найти", "Find"), setup: t("Параметры страницы", "Page Setup") } as Record<string, string>}
    <div class="dz" class:nomodal={dlg === "find"}><RWin os="xp" title={titles[dlg]} rect={rects[dlg]} z={2} dialog cls={compact ? "dsheet" : ""} onclose={() => (dlg = "")}>
      {#if dlg === "options"}<IeOptions {sim} {opt} bind:tab={optTab} onapply={applyOpt} onclose={() => (dlg = "")} />
      {:else if dlg === "addfav"}<form class="dp" onsubmit={commitFav}><div class="row"><span class="i32">{@html IE_ICONS.favs}</span><span>{t("Internet Explorer добавит эту страницу в список избранного.", "Internet Explorer will add this page to your Favorites list.")}</span></div><label class="rf">{t("Имя:", "Name:")} <input class="xp-field" bind:value={favName} /></label><div class="row end"><button class="xp-btn def" type="submit" disabled={!favName.trim()}>OK</button><button class="xp-btn" type="button" onclick={() => (dlg = "")}>{t("Отмена", "Cancel")}</button></div></form>
      {:else if dlg === "organize"}<div class="dp"><div class="olist xp-sb" role="listbox">{#each sim.bookmarks as x, i (x.url)}<button role="option" aria-selected={favSel === i} class:on={favSel === i} onclick={() => { favSel = i; favRen = null; }} ondblclick={() => { dlg = ""; sim.go(x.url); }}>{@html IE_ICONS.fav}{x.title}</button>{/each}</div>{#if favRen !== null}<form class="rf" onsubmit={(e) => { e.preventDefault(); rename(); }}><input class="xp-field" bind:value={favRen} aria-label={t("Новое имя", "New name")} /><button class="xp-btn" type="submit">OK</button></form>{:else}<p>{favSel >= 0 ? display(sim.bookmarks[favSel]?.url ?? "", false) : t("Выберите элемент, чтобы переименовать или удалить его.", "Select an item to rename or delete it.")}</p>{/if}<div class="row"><button class="xp-btn" disabled={favSel < 0} onclick={() => (favRen = sim.bookmarks[favSel].title)}>{t("Переименовать", "Rename")}</button><button class="xp-btn" disabled={favSel < 0} onclick={() => { sim.toggleBookmark(sim.bookmarks[favSel].url); favSel = -1; favRen = null; }}>{t("Удалить", "Delete")}</button><span class="sp"></span><button class="xp-btn def" onclick={() => (dlg = "")}>{t("Закрыть", "Close")}</button></div></div>
      {:else if dlg === "find"}<form class="dp" onsubmit={findNext}><label class="rf">{t("Образец:", "Find what:")} <!-- svelte-ignore a11y_autofocus --><input class="xp-field" bind:value={fq} autofocus /></label><div class="row"><span>{t("Направление:", "Direction:")}</span>{@render radio(fUp, t("Вверх", "Up"), () => (fUp = true))}{@render radio(!fUp, t("Вниз", "Down"), () => (fUp = false))}<span class="sp"></span><button class="xp-btn def" type="submit" disabled={!fq}>{t("Найти далее", "Find Next")}</button><button class="xp-btn" type="button" onclick={() => { dlg = ""; sim.find = null; }}>{t("Отмена", "Cancel")}</button></div><span>{sim.find?.count ? `${sim.find.index + 1} / ${sim.find.count}` : fNone ? t("Поиск в документе завершён: ничего не найдено.", "Finished searching the document: nothing found.") : ""}</span></form>
      {:else if dlg === "about"}<div class="ab"><div class="abh"><b>Internet Explorer</b><span>6</span><svg viewBox="0 0 120 60" aria-hidden="true"><path d="M20 44L52 8l14 18 12-12 26 30z" fill="#fff" opacity=".9"/><path d="M20 44h84L88 60H36z" fill="#9fd6ef" opacity=".7"/></svg></div><div class="abt"><p>{sim.b.sim.ver}, {sim.year}</p><p>{sim.lang === "ru" ? b.ru.h : b.en.h}</p><p>{t("Создано на основе NCSA Mosaic. NCSA Mosaic(TM) разработан в Национальном центре суперкомпьютерных приложений Иллинойсского университета.", "Based on NCSA Mosaic. NCSA Mosaic(TM) was developed at the National Center for Supercomputing Applications at the University of Illinois.")}</p><div class="row end"><button class="xp-btn" onclick={() => { dlg = ""; sim.go("wiki.ice/ie"); }}>{t("Подробнее", "More")}</button><button class="xp-btn def" onclick={() => (dlg = "")}>OK</button></div></div></div>
      {:else if dlg === "props"}<div class="dp"><div class="row"><span class="i32">{@html IE_ICONS.page}</span><b>{sim.tab?.title}</b></div><dl><dt>{t("Протокол:", "Protocol:")}</dt><dd>{t("Протокол передачи гипертекста", "HyperText Transfer Protocol")}</dd><dt>{t("Тип:", "Type:")}</dt><dd>{t("Документ HTML", "HTML Document")}</dd><dt>{t("Подключение:", "Connection:")}</dt><dd>{t("Не зашифровано", "Not Encrypted")}</dd><dt>{t("Адрес (URL):", "Address (URL):")}</dt><dd>{display(sim.url, false)}</dd><dt>{t("Размер:", "Size:")}</dt><dd>{(sim.page?.html.length ?? 0).toLocaleString()} {t("байт", "bytes")}</dd></dl><div class="row end"><button class="xp-btn def" onclick={() => (dlg = "")}>OK</button></div></div>
      {:else if dlg === "customize"}<div class="dp"><div class="xp-group"><span class="lg lgb">{t("Параметры текста", "Text options")}</span>{@render radio(opt.labels === "all", t("Отображать подписи к кнопкам", "Show text labels"), () => set("labels", "all"))}<br />{@render radio(opt.labels === "right", t("Выборочный текст справа", "Selective text on right"), () => set("labels", "right"))}<br />{@render radio(opt.labels === "none", t("Не отображать подписи к кнопкам", "No text labels"), () => set("labels", "none"))}</div><div class="xp-group"><span class="lg lgb">{t("Размер значков", "Icon options")}</span><div class="row">{@render radio(opt.big, t("Крупные значки", "Large icons"), () => set("big", true))}{@render radio(!opt.big, t("Мелкие значки", "Small icons"), () => set("big", false))}</div></div><div class="row end"><button class="xp-btn" onclick={() => { set("labels", "right"); set("big", true); }}>{t("Сброс", "Reset")}</button><button class="xp-btn def" onclick={() => (dlg = "")}>{t("Закрыть", "Close")}</button></div></div>
      {:else if dlg === "setup"}<div class="dp"><div class="xp-group"><span class="lg lgb">{t("Бумага", "Paper")}</span><label class="rf">{t("Размер:", "Size:")} <select class="xp-field"><option>A4</option><option>A5</option><option>Letter</option></select></label></div><div class="xp-group"><span class="lg lgb">{t("Колонтитулы", "Headers and Footers")}</span><p>{t("Верхний", "Header")}: {sim.tab?.title}<br />{t("Нижний", "Footer")}: {display(sim.url, false)}</p></div><div class="row end"><button class="xp-btn def" onclick={() => (dlg = "preview")}>{t("Просмотр", "Preview")}</button><button class="xp-btn" onclick={() => (dlg = "")}>{t("Закрыть", "Close")}</button></div></div>{/if}
    </RWin></div>
  {/if}
  <RDialog {sim} os="xp" title="Microsoft Internet Explorer" />
</div>

<style>
  .ie { position: relative; width: 100%; height: 100%; }
  .frame { position: absolute; inset: 0; } .frame.max { padding: 0; border-radius: 0; box-shadow: none; } .frame.max .xp-title { margin: 0; } .frame.gone { visibility: hidden; }
  .mbrow { display: flex; align-items: stretch; flex: none; border-bottom: 1px solid #d0ccba; background: #ece9d8; position: relative; z-index: 12; } .mbrow :global(.ie-mb) { flex: 1; --mb-pad: 4px 7px; }
  .thr { width: 40px; padding: 0; border: 0; border-left: 1px solid #aca899; background: #fff; cursor: default; overflow: hidden; } .thr svg { display: block; width: 100%; height: 23px; } .thr.busy .fl { animation: bob .9s ease-in-out infinite alternate; transform-origin: 19px 14px; } .thr.busy .wv { animation: wave .7s linear infinite; } @keyframes bob { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } } @keyframes wave { to { transform: translateX(8px); } } @media (prefers-reduced-motion: reduce) { .thr.busy .fl, .thr.busy .wv { animation: none; } }
  .tools { display: flex; align-items: center; gap: 1px; padding: 3px 4px; min-height: 36px; box-sizing: border-box; flex: none; border-bottom: 1px solid #d0ccba; box-shadow: inset 0 1px #fff; background: linear-gradient(#f3f1e7, #e6e2cf); position: relative; z-index: 11; }
  .tb { display: flex; align-items: center; gap: 5px; min-height: 30px; padding: 2px 5px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; color: #000; cursor: default; white-space: nowrap; } .tb :global(svg) { width: 24px; height: 24px; flex: none; } .small .tb :global(svg) { width: 16px; height: 16px; } .small { min-height: 28px; padding: 1px 4px; } .small .tb { min-height: 22px; } .tb:hover:not(:disabled) { border-color: #cecbb9; background: linear-gradient(#fdfdfb, #f2f0e5); box-shadow: inset 0 -1px 1px rgba(0, 0, 0, .12); } .tb:active:not(:disabled), .tb.on { border-color: #aca899; background: #e3e0d0; box-shadow: inset 1px 1px 2px rgba(0, 0, 0, .25); } .tb:disabled { color: #a1a192; } .tb:disabled :global(svg) { filter: grayscale(1); opacity: .45; } .tb.ar { padding: 2px 2px; font-size: 9px; } .tb em { font-style: normal; font-size: 9px; } .split { position: relative; display: flex; } .last { margin-left: auto; }
  .un { padding-left: 12px !important; } .un::before { content: ""; position: absolute; left: 4px; top: 5px; bottom: 5px; width: 3px; background: repeating-linear-gradient(#aca899 0 2px, transparent 2px 4px); } .un { position: relative; }
  .vs { width: 0; height: 22px; margin: 0 4px; border-left: 1px solid #c5c2b2; border-right: 1px solid #fff; align-self: center; }
  .dda { position: relative; } .dd { position: absolute; left: 0; top: 100%; z-index: 60; } .dd.right { left: auto; right: 0; }
  .addr { display: flex; align-items: center; gap: 4px; padding: 2px 5px; flex: none; border-bottom: 1px solid #aca899; box-shadow: inset 0 1px #fff; position: relative; z-index: 10; } .af { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; margin: 0; color: #6b6b5c; }
  .combo { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; background: #fff; border: 1px solid #7f9db9; height: 20px; padding: 0 1px 0 3px; } .combo input { flex: 1; min-width: 0; border: 0; outline: 0; font: inherit; background: none; padding: 0; } .pi :global(svg) { display: block; } .cd { width: 17px; height: 18px; padding: 4px 3px; border: 1px solid #c4d4f7; border-radius: 2px; background: linear-gradient(90deg, #dce6fd, #b9cbf3); cursor: default; box-shadow: inset 0 0 0 1px #fff; } .cd svg { display: block; width: 100%; }
  .ddl { position: absolute; left: -1px; right: -1px; top: 100%; background: #fff; border: 1px solid #000; max-height: 220px; overflow: auto; z-index: 70; display: flex; flex-direction: column; color: #000; } .ddl button { display: flex; align-items: center; gap: 6px; border: 0; background: none; font: inherit; text-align: left; padding: 2px 5px; cursor: default; color: #000; } .ddl button:hover { background: #316ac5; color: #fff; } .ddl span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .none { padding: 6px 8px; color: #777; margin: 0; }
  .go, .lk { display: flex; align-items: center; gap: 5px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; color: #000; padding: 1px 5px; cursor: default; } .go:hover, .lk:hover, .lk[aria-expanded="true"] { border-color: #cecbb9; background: #f7f6f0; } .lk { color: #6b6b5c; padding: 3px 5px; } .lk b { color: #000; }
  .links { display: flex; align-items: center; gap: 4px; padding: 2px 5px; flex: none; border-bottom: 1px solid #aca899; color: #6b6b5c; flex-wrap: wrap; } .links button { display: flex; align-items: center; gap: 4px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 2px 6px; cursor: default; color: #000; } .links button:hover { border-color: #cecbb9; background: #f7f6f0; }
  .mid { flex: 1; min-height: 0; display: flex; } .content { flex: 1; min-width: 0; border: 1px solid #7f7c70; border-right: 0; } .content :global(.vp) { height: 100%; }
  .side { width: 226px; flex: none; display: flex; flex-direction: column; background: #fff; border-top: 1px solid #7f7c70; min-height: 0; } .sh { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px; background: #ece9d8; border-bottom: 1px solid #d0ccba; } .sh button, .tip .x { width: 18px; height: 18px; padding: 4px; border: 1px solid transparent; background: none; cursor: default; } .sh button:hover, .tip .x:hover { border-color: #aca899; background: #f7f6f0; } .sh :global(svg), .tip .x :global(svg) { display: block; }
  .sbar { display: flex; gap: 2px; padding: 3px 5px; background: #ece9d8; border-bottom: 1px solid #d0ccba; } .sbar button { display: flex; align-items: center; gap: 4px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 2px 5px; cursor: default; } .sbar button:hover { border-color: #cecbb9; background: #f7f6f0; } .sbar :global(svg) { width: 16px; height: 16px; } .sbar select, .sbar input { flex: 1; min-width: 0; }
  .sb { flex: 1; min-height: 0; overflow: auto; padding: 4px 2px; } .sit { display: flex; align-items: center; gap: 5px; width: 100%; border: 0; background: none; font: inherit; color: #000; text-align: left; padding: 3px 5px; cursor: pointer; } .sit span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sit:hover span { text-decoration: underline; color: #00c; } .sit.cur { background: #ece9d8; } .sit.in { padding-left: 20px; } .sit.in2 { padding-left: 38px; } .sit.gr { background: #f4f2e8; }
  .comp { background: linear-gradient(#7ba2e7, #6375d6); padding: 12px; display: flex; flex-direction: column; gap: 6px; } .bub { position: relative; background: #fff; border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 7px; margin: 0; box-shadow: 1px 2px 5px rgba(0, 0, 0, .3); } .bub::after { content: ""; position: absolute; left: 34px; bottom: -10px; border: 10px solid transparent; border-top-color: #fff; border-bottom: 0; } .bub textarea { resize: none; } .bub .xp-btn { align-self: flex-end; } .bub hr { width: 100%; border: 0; border-top: 1px solid #c6d3f7; margin: 2px 0; } .ex { color: #777; } .buddy { width: 76px; height: 76px; margin-top: 8px; flex: none; } .alink { border: 0; background: none; padding: 1px 0; font: inherit; color: #215dc6; text-align: left; cursor: pointer; } .alink:hover { text-decoration: underline; }
  .tip { display: flex; align-items: center; gap: 8px; padding: 5px 8px; background: #fff; border-top: 1px solid #aca899; flex: none; } .tip svg { width: 18px; height: 18px; flex: none; } .tip span { flex: 1; }
  .status { display: flex; align-items: stretch; height: 22px; flex: none; padding: 2px 2px 1px; background: #ece9d8; border-top: 1px solid #fff; position: relative; } .cell { display: flex; align-items: center; gap: 5px; padding: 0 6px; border-right: 1px solid #c5c2b2; box-shadow: 1px 0 #fff; min-width: 0; } .cell :global(svg) { flex: none; width: 16px; height: 16px; } .tx { flex: 1; } .tx span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pr0 { width: 110px; padding: 2px 3px; } .pr0 i { display: block; height: 100%; background: repeating-linear-gradient(90deg, #3fc43a 0 7px, transparent 7px 9px); } .cell.e { width: 14px; } .zn { width: 130px; border: 0; background: none; font: inherit; cursor: default; color: #000; } .zn:hover { background: #f7f6f0; } .grip { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; touch-action: none; background: repeating-linear-gradient(135deg, transparent 0 3px, #b8b4a2 3px 5px); clip-path: polygon(100% 0, 100% 100%, 0 100%); }
  .ctx { position: absolute; inset: 0; z-index: 800; pointer-events: none; } .ctx > :global(*) { pointer-events: auto; }
  .dz { position: absolute; inset: 0; z-index: 850; } .dz.nomodal { pointer-events: none; } .dz.nomodal > :global(*) { pointer-events: auto; } .dp { display: flex; flex-direction: column; gap: 9px; padding: 12px; margin: 0; flex: 1; min-height: 0; overflow: auto; } .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .row > span:not(.i32, .sp) { flex: 0 1 auto; } .addf { flex: 1; } .end { justify-content: flex-end; margin-top: auto; } .sp { flex: 1; } .rf { display: flex; align-items: center; gap: 8px; margin: 0; } .rf input, .rf select { flex: 1; min-width: 0; } .i32 :global(svg) { width: 32px; height: 32px; display: block; } .dp .row:first-child { flex-wrap: nowrap; } .dp p { margin: 0; } .lgb { background: #ece9d8 !important; }
  .olist { flex: 1; min-height: 80px; overflow: auto; background: #fff; border: 1px solid #7f9db9; padding: 3px; } .olist button { display: flex; align-items: center; gap: 6px; width: 100%; border: 0; background: none; font: inherit; text-align: left; padding: 2px 5px; cursor: default; color: #000; } .olist .on { background: #316ac5; color: #fff; } dl { display: grid; grid-template-columns: auto 1fr; gap: 7px 12px; margin: 0; padding-top: 10px; border-top: 1px solid #c5c2b2; } dd { margin: 0; overflow-wrap: anywhere; }
  .ab { display: flex; flex-direction: column; flex: 1; } .abh { position: relative; height: 84px; flex: none; color: #fff; padding: 22px 18px; box-sizing: border-box; background: linear-gradient(100deg, #0b3aa0, #3f8bea 60%, #a7d0ff); font: 700 22px/1 "Franklin Gothic Medium", Tahoma, sans-serif; } .abh span { font-size: 40px; margin-left: 8px; } .abh svg { position: absolute; right: 12px; bottom: 0; height: 70px; } .abt { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px; } .abt p { margin: 0; }
  .pv { position: absolute; inset: 0; z-index: 40; background: #808080; display: flex; flex-direction: column; } .pvb { display: flex; align-items: center; gap: 8px; padding: 5px 8px; background: #ece9d8; border-bottom: 1px solid #aca899; flex-wrap: wrap; } .pvs { flex: 1; overflow: auto; padding: 18px; display: grid; justify-items: center; align-items: start; } .paper { width: 760px; background: #fff; box-shadow: 4px 4px 0 #404040; padding: 26px 34px; } .ph { display: flex; justify-content: space-between; font: 12px/1 "Times New Roman", serif; padding: 4px 0; } .paper :global(.pr) { min-height: 0; padding: 10px 0; }
  /* the page: Windows XP form controls and the user's own settings */
  .ie :global(.pr input) { border: 1px solid #7f9db9; padding: 3px 4px; background: #fff; font: 13px/1.2 Tahoma, sans-serif; border-radius: 0; } .ie :global(.pr input[type="submit"]) { border: 1px solid #003c74; border-radius: 3px; background: linear-gradient(180deg, #fff, #ecebe6 86%, #d6d0c5); padding: 3px 12px; } .ie :global(.pr input[type="submit"]:hover) { box-shadow: inset 0 -2px #e5a01a, inset 0 2px #ffe7a2, inset -1px 0 #f8b636, inset 1px 0 #fbca5e; }
  .ie[data-ul="hover"] :global(.pr a:not(:hover)), .ie[data-ul="never"] :global(.pr a) { text-decoration: none; } .ie[data-font] :global(.pr), .ie[data-font] :global(.pr *) { font-family: var(--ie-font) !important; } .ie[data-own] :global(.pr), .ie[data-own] :global(.pr *) { color: var(--ie-ink) !important; background-color: var(--ie-bg) !important; } .ie[data-own] :global(.pr a), .ie[data-own] :global(.pr a *) { color: var(--ie-link) !important; } .ie[data-smooth] :global(.vp) { scroll-behavior: smooth; }
  /* phones */
  .compact .xp-title { height: 34px; } .compact .xp-cap { width: 34px; height: 28px; } .compact .mbrow :global(.ie-mb) { flex-wrap: wrap; } .compact .mbrow :global(.mb-l) { padding: 11px 7px; } .compact .thr svg { height: 38px; } .compact .tools { flex-wrap: nowrap; justify-content: space-between; min-height: 46px; overflow: visible; padding: 2px; gap: 0; } .compact .tb { min-height: 42px; min-width: 34px; padding: 2px; justify-content: center; } .compact .tb.ar, .compact .vs, .compact .tb em { display: none; } .compact .combo { height: 36px; } .compact .combo input { font-size: 16px; } .compact .cd { width: 34px; height: 32px; padding: 10px 9px; } .compact .af label { display: none; } .compact .go { min-width: 40px; min-height: 40px; justify-content: center; } .compact .go :global(svg) { width: 26px; height: 26px; } .compact .side { position: absolute; inset: 0; width: auto; z-index: 6; } .compact .mid { position: relative; } .compact .sit { min-height: 42px; } .compact .sh { min-height: 38px; } .compact .sh button { width: 38px; height: 38px; padding: 12px; } .compact .ddl button { min-height: 40px; } .compact .status { height: 30px; } .compact .zn { width: auto; } .compact .olist button { min-height: 40px; } .compact .links button { min-height: 40px; } .compact .paper { width: 560px; }
  .ie :global(.rw.dsheet) { left: 3% !important; top: 6% !important; width: 94% !important; height: auto !important; max-height: 88%; } .ie :global(.rw.dsheet .body) { overflow: auto; }
</style>
