<!--
  Ladybird alpha (November 2026) on macOS, after the project's own "Quiet" design guide: neutral
  chrome, the Ladybird button that opens the main menu, all-tabs panel, three layouts (tabs on top,
  on the side, everything in the sidebar), accent colours, violet private windows, site settings
  with the content blocker, the welcome page, settings and other about: pages, an inspector of the
  live page DOM, the Debug menu with working dumps, per-tab processes that can crash, and feedback.
  New tabs are blank as in the real browser; the focused address field lists places to go.
  The Debug menu is off by default in the real alpha; here it is on, and Settings can hide it.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage, savePage, copySelection, type Menu } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkLights from "./WkLights.svelte";
  import WkDockTile from "./WkDockTile.svelte";
  import LayoutOverlay, { boxesOf } from "./LayoutOverlay.svelte";
  import LbIcon from "./lb/LbIcon.svelte";
  import LbPages from "./lb/LbPages.svelte";
  import LbInspector, { type LogLine } from "./lb/LbInspector.svelte";
  import { LbStore, ACCENTS } from "./lb/state.svelte";
  import { dumpDom, dumpLayout, dumpStacking, dumpStyles } from "./lb/dump";
  import { MacWin, shortcuts, below, tileOf, hostOf, suggest, trackersFor, TRACKERS, copyText, TILES } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const st = new LbStore(sim);
  const cfg = $derived(st.cfg);
  const set = (p: Partial<LbStore["cfg"]>) => { st.cfg = { ...st.cfg, ...p }; st.save(); };
  // svelte-ignore state_referenced_locally
  const last = sim.getState<string[]>("last", []);
  // svelte-ignore state_referenced_locally
  sim.start = !st.cfg.welcomed || st.cfg.startup === "welcome" ? "about:welcome" : st.cfg.startup === "tabs" && last[0] ? last[0] : "home.ice/";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "home.ice/";
  let booted = false;
  $effect(() => { if (sim.tabs.length && !booted) { booted = true; sim.start = "newtab"; untrack(() => { if (st.cfg.startup === "tabs" && st.cfg.welcomed) last.slice(1).forEach((u) => sim.newTab(u)); if (st.cfg.zoom !== 100) sim.setZoom(st.cfg.zoom / 100); }); } });

  // ---------- window ----------
  const win = new MacWin();
  let root = $state<HTMLDivElement>();
  let pageEl = $state<HTMLDivElement>();
  let urlIn = $state<HTMLInputElement>();
  let findIn = $state<HTMLInputElement>();
  let open = $state<string | null>(null);
  let at = $state("");
  let editing = $state(false);
  let addr = $state("");
  let sel = $state(0);
  let finding = $state(false);
  let collapsed = $state(false);
  let toast = $state("");
  let tt: ReturnType<typeof setTimeout> | undefined;
  const flash = (m: string) => { toast = m; clearTimeout(tt); tt = setTimeout(() => (toast = ""), 2200); };
  let priv = $state(false);
  let stash: { tabs: Tab[]; ti: number } | null = null;
  const dark = $derived(priv || (cfg.theme === "system" ? sim.dark : cfg.theme === "dark"));
  const acc = $derived(ACCENTS[cfg.accent] ?? ACCENTS.system);
  const layout = $derived(compact ? "top" : cfg.layout);
  const sideOpen = $derived(layout !== "top" && !collapsed);

  const url = $derived(sim.url);
  const isNew = $derived(url === "newtab" || url === "about:newtab");
  const isOwn = $derived(url.startsWith("about:") && !isNew);
  const isWeb = $derived(!!url && !isNew && !isOwn && !!sim.page);
  const host = $derived(hostOf(url));
  let crashed = $state<number[]>([]);
  const dead = $derived(!!sim.tab && crashed.includes(sim.tab.id));
  const PAGES = $derived<Record<string, string>>({ "about:welcome": T("Добро пожаловать", "Welcome"), "about:settings": T("Настройки", "Settings"), "about:history": T("Журнал", "History"), "about:bookmarks": T("Закладки", "Bookmarks"), "about:downloads": T("Загрузки", "Downloads"), "about:processes": T("Диспетчер задач", "Task Manager"), "about:crashes": T("Отчёты о сбоях", "Crash reports") });
  const titleOf = (t: Tab) => { const u = t.h[t.i] ?? ""; return crashed.includes(t.id) ? T("Страница упала", "Page crashed") : u === "newtab" ? T("Новая вкладка", "New Tab") : u.startsWith("about:") ? PAGES[u] ?? T("О Ladybird", "About Ladybird") : t.title || hostOf(u); };
  $effect(() => { for (const t of sim.tabs) { const n = t.page ? titleOf(t) : ""; if (n && (t.h[t.i] ?? "").startsWith("about:") && t.title !== n) untrack(() => (t.title = n)); } });
  $effect(() => { const l = sim.tabs.map((t) => t.h[t.i]).filter((u) => u && !u.startsWith("about:") && u !== "newtab"); if (!priv && l.length) sim.setState("last", l); });
  $effect(() => { if (!editing) addr = isNew || isOwn ? (isOwn ? url : "") : sim.displayUrl(true); });
  // A blank tab puts the caret in the address field, as the real one does.
  $effect(() => { if (isNew && sim.page) untrack(() => { if (!open && !sim.dialog) queueMicrotask(() => urlIn?.focus({ preventScroll: true })); }); });

  const sugs = $derived.by(() => {
    if (!editing) return [];
    const typed = addr.trim();
    if (!typed || typed === sim.displayUrl(true)) return isNew ? [...sim.bookmarks.map((x) => ({ kind: "bm" as const, url: x.url, title: x.title })), ...[...sim.visits].reverse().filter((v) => !sim.isBookmarked(v.url)).slice(0, 4).map((v) => ({ kind: "hist" as const, url: v.url, title: v.title }))].slice(0, 8) : [];
    return suggest(sim, typed, 7, true);
  });
  function pick(s: { kind: string; url: string }) {
    if (s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (i >= 0) sim.switchTab(i); } else sim.go(s.url);
    editing = false; urlIn?.blur();
  }
  function submit(e: SubmitEvent) { e.preventDefault(); if (sugs[sel] && (sel > 0 || (isNew && !addr.trim()))) pick(sugs[sel]); else if (addr.trim()) { sim.go(addr); editing = false; urlIn?.blur(); } }
  function pop(name: string, e: Event, align: "left" | "right" = "left") { if (open === name) { open = null; return; } at = below(e.currentTarget as Element, root ?? null, align, 4); open = name; }

  // ---------- content blocking ----------
  const blockOn = $derived(cfg.blocking && !cfg.off[host]);
  const ADS = new Set(TRACKERS.filter((_, i) => i % 2 === 0).map((t) => t[0]));
  const blocked = $derived(blockOn && isWeb ? trackersFor(url).filter(([d]) => (ADS.has(d) ? cfg.lists.easylist : cfg.lists.easyprivacy) || Object.entries(cfg.lists).some(([k, on]) => on && k.length > 3 && d.includes(k.replace(/[|^*]/g, "")))) : []);
  let drill = $state(false);

  // ---------- tabs, private window, processes ----------
  function privateWindow() { if (!stash) { stash = { tabs: sim.tabs, ti: sim.ti }; } priv = true; sim.tabs = []; sim.ti = 0; sim.boot("newtab"); }
  function leavePrivate() { if (!stash) return; priv = false; sim.tabs = stash.tabs; sim.ti = stash.ti; stash = null; }
  function close(i = sim.ti) { if (priv && sim.tabs.length === 1) leavePrivate(); else sim.closeTab(i); }
  const mb = (t: Tab) => Math.round(62 + (t.page?.html.length ?? 0) / 700);
  const procs = $derived([{ name: T("Ladybird (интерфейс)", "Ladybird (interface)"), mb: 141 }, { name: "RequestServer", mb: 22 }, { name: "ImageDecoder", mb: 14 }, { name: "Compositor", mb: 88 }, ...sim.tabs.map((t, i) => ({ name: `WebContent: ${titleOf(t)}`, mb: crashed.includes(t.id) ? 0 : mb(t), tab: crashed.includes(t.id) || i === sim.ti ? undefined : i }))]);
  function kill(i: number) { const t = sim.tabs[i]; if (!t) return; crashed = [...crashed, t.id]; if (cfg.crash === "ask" && !priv) { st.crashes = [{ id: Date.now(), title: titleOf(t), url: t.h[t.i] ?? "", at: Date.now() }, ...st.crashes]; st.save(); } }
  function revive() { crashed = crashed.filter((x) => x !== sim.tab.id); sim.reload(); }
  function save() { if (!isWeb) return; savePage(sim); const h = sim.page!.html; st.files = [...st.files, { name: (sim.tab.title || host).replace(/[/:]/g, "-") + ".html", url, kb: new Blob([h]).size / 1024, at: Date.now(), text: h.trim() }]; st.save(); flash(T("Страница сохранена в «Загрузки»", "Page saved to Downloads")); }

  // ---------- inspector and debug ----------
  let ins = $state(false);
  let insTab = $state("dom");
  let dock = $state<"right" | "bottom">("right");
  let insSize = $state(44);
  let el = $state<Element | null>(null);
  let hov = $state<Element | null>(null);
  let picking = $state(false);
  let ver = $state(0);
  let log = $state<LogLine[]>([{ k: "info", t: "LibJS" }]);
  let dump = $state<{ name: string; text: string } | null>(null);
  let lines = $state(false);
  let pr = $state.raw<Element | null>(null);
  $effect(() => { sim.page; sim.tab?.id; sim.zoom; pageEl; dead; untrack(() => { el = null; hov = null; requestAnimationFrame(() => { pr = pageEl?.querySelector(".pr") ?? null; ver++; }); }); });
  let logged: unknown = null;
  $effect(() => { const p = sim.page; if (p && isWeb && p !== logged) untrack(() => { logged = p; for (const [d] of blocked) log.push({ k: "err", t: `Blocked by content filter: http://${d}/t.js` }); if (p.kind === "error") log.push({ k: "err", t: `Failed to load http://${url}` }); else log.push({ k: "info", t: `Loaded http://${url}` }); if (log.length > 200) log.splice(0, log.length - 200); }); });
  function inspect(tab = "dom") { ins = true; insTab = tab; }
  function openDump(name: string, f: (r: Element) => string) { dump = { name, text: pr ? f(pr) : T("На этой странице нечего выводить.", "Nothing to dump on this page.") }; inspect("dump"); }
  const boxOf = $derived.by(() => { ver; const t = picking || ins ? hov ?? el : null; if (!t || !pageEl || !pr?.contains(t)) return null; const o = pageEl.getBoundingClientRect(), r = t.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, n: (t === pr ? "body" : t.tagName.toLowerCase()) + (t !== pr && typeof t.className === "string" && t.className ? "." + t.className.split(" ")[0] : "") }; });
  $effect(() => { const v = pageEl?.querySelector(".vp"); if (!v || !ins) return; const f = () => ver++; v.addEventListener("scroll", f, { passive: true }); return () => v.removeEventListener("scroll", f); });
  function pickMove(e: PointerEvent) { if (!picking) return; const t = e.target as Element; hov = pr?.contains(t) ? t : null; ver++; }
  function pickClick(e: MouseEvent) { if (!picking) return; e.preventDefault(); e.stopPropagation(); const t = e.target as Element; if (pr?.contains(t)) { el = t; inspect("dom"); } picking = false; hov = null; }
  function editText() { const t = el; if (!t) return; sim.prompt(T("Текст элемента", "Text of the element"), (t.textContent ?? "").trim(), (v) => { const n = [...t.childNodes].find((c) => c.nodeType === 3 && c.textContent!.trim()); if (n) n.textContent = v; else t.append(v); ver++; }, { title: T("Править текст", "Edit Text") }); }
  function gc() { const n = boxesOf(pageEl, "blocks").length + (pr?.querySelectorAll("*").length ?? 0); log.push({ k: "log", t: `GC: ${T("живых ячеек", "live cells")} ${n * 14 + 2210}, ${T("освобождено", "freed")} ${n * 3 + log.length}` }); inspect("console"); }

  // ---------- menus ----------
  const recent = $derived([...sim.visits].reverse());
  const inspectItems = $derived<WkItem[]>([
    { label: T("Открыть инспектор", "Open Inspector"), icon: "code", key: "⌥⌘I", checked: ins, act: () => { ins = !ins; } }, { label: T("Выбрать элемент", "Inspect Element"), key: "⌥⌘C", disabled: !isWeb, act: () => { picking = true; } }, { label: T("Консоль JavaScript", "JavaScript Console"), key: "⌥⌘J", act: () => inspect("console") },
    { label: T("Исходный код", "View Source"), key: "⌘U", disabled: !isWeb, act: () => sim.newTab("view-source:" + url) }, { label: T("Диспетчер задач", "Task Manager"), act: () => sim.newTab("about:processes") },
  ]);
  const debugItems = $derived<WkItem[]>([
    { label: T("Вывести дерево DOM", "Dump DOM Tree"), act: () => openDump("DOM Tree", (r) => dumpDom(r, sim.tab.title)) }, { label: T("Вывести дерево раскладки", "Dump Layout Tree"), act: () => openDump("Layout Tree", (r) => dumpLayout(r)) }, { label: T("Вывести дерево отрисовки", "Dump Paint Tree"), act: () => openDump("Paint Tree", (r) => dumpLayout(r, true)) },
    { label: T("Вывести контексты наложения", "Dump Stacking Context Tree"), act: () => openDump("Stacking Contexts", dumpStacking) }, { label: T("Вывести стили", "Dump All Resolved Styles"), act: () => openDump("Resolved Styles", dumpStyles) }, { label: T("Вывести историю сессии", "Dump Session History Tree"), act: () => { dump = { name: "Session History", text: sim.tabs.map((t) => `Navigable ${t.id}\n` + t.h.map((u, i) => `  ${i === t.i ? "*" : " "} step ${i}: ${u}`).join("\n")).join("\n") }; inspect("dump"); } },
    { label: T("Вывести cookies", "Dump Cookies"), act: () => inspect("storage") },
    { label: "", sep: true },
    { label: T("Границы строк", "Show Line Box Borders"), checked: lines, disabled: !isWeb, act: () => (lines = !lines) }, { label: T("Собрать мусор", "Collect Garbage"), act: gc }, { label: T("Очистить кэш", "Clear Cache"), act: () => { sim.reload(); flash(T("Кэш очищен, страница загружается заново", "Cache cleared, reloading the page")); } },
    { label: "", sep: true },
    { label: T("Скрипты", "Enable Scripting"), checked: sim.caps.js === 1, act: () => sim.setCap("js", sim.caps.js !== 1) }, { label: T("Блокировка содержимого", "Enable Content Blocking"), checked: cfg.blocking, act: () => set({ blocking: !cfg.blocking }) },
    { label: T("Подменить User Agent", "Spoof User Agent"), items: ["Ladybird", "Chrome", "Firefox", "Safari"].map((u) => ({ label: u, checked: cfg.ua === u, act: () => { set({ ua: u }); log.push({ k: "info", t: `User-Agent: ${u}` }); flash(`User-Agent: ${u}`); } })) },
  ]);
  const lbMenu = $derived<WkItem[]>([
    { label: priv ? T("Приватное окно", "Private Window") : cfg.profile === "work" ? T("Профиль: Работа", "Work") : T("Профиль: Личный", "Personal"), icon: priv ? "mask-happy" : "user-circle", items: [{ label: T("Личный", "Personal"), checked: !priv && cfg.profile === "personal", act: () => { leavePrivate(); set({ profile: "personal" }); } }, { label: T("Работа", "Work"), checked: !priv && cfg.profile === "work", act: () => { leavePrivate(); set({ profile: "work" }); } }] },
    { label: "", sep: true },
    { label: T("Новая вкладка", "New Tab"), key: "⌘T", act: () => sim.newTab() }, priv ? { label: T("Закрыть приватное окно", "Close Private Window"), act: leavePrivate } : { label: T("Новое приватное окно", "New Private Window"), key: "⇧⌘N", act: privateWindow }, { label: T("Вернуть закрытую вкладку", "Reopen Closed Tab"), key: "⇧⌘T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { label: "", sep: true },
    { label: T("Журнал", "History"), items: [{ label: T("Весь журнал", "Show All History"), key: "⌘Y", act: () => sim.newTab("about:history") }, ...(recent.length ? [{ label: "", sep: true }, ...recent.slice(0, 8).map((v) => ({ label: v.title, act: () => sim.go(v.url) }))] : [])] },
    { label: T("Закладки", "Bookmarks"), items: [{ label: sim.isBookmarked() ? T("Убрать закладку", "Remove Bookmark") : T("Добавить страницу", "Bookmark This Page"), key: "⌘D", disabled: !isWeb, act: () => sim.toggleBookmark() }, { label: T("Все закладки", "Show All Bookmarks"), act: () => sim.newTab("about:bookmarks") }, { label: T("Панель закладок", "Show Bookmarks Bar"), checked: cfg.bar, act: () => set({ bar: !cfg.bar }) }, { label: "", sep: true }, ...sim.bookmarks.map((x) => ({ label: x.title, act: () => sim.go(x.url) }))] },
    { label: T("Загрузки", "Downloads"), key: "⌥⌘L", act: () => sim.newTab("about:downloads") },
    { label: "", sep: true },
    { label: T("Масштаб", "Zoom"), row: [{ label: T("Уменьшить", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() }, { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) }, { label: T("Увеличить", "Zoom In"), icon: "plus", act: () => sim.zoomIn() }] },
    { label: T("Найти на странице...", "Find in Page..."), key: "⌘F", disabled: !isWeb, act: openFind }, { label: T("Сохранить страницу...", "Save Page As..."), key: "⌘S", disabled: !isWeb, act: save }, { label: T("Печать...", "Print..."), key: "⌘P", disabled: !isWeb, act: () => printPage(sim) },
    { label: "", sep: true },
    { label: T("Настройки", "Settings"), key: "⌘,", act: () => sim.newTab("about:settings") }, { label: T("Проверка", "Inspect"), items: inspectItems }, ...(cfg.debug ? [{ label: T("Отладка", "Debug"), items: debugItems }] : []),
    { label: T("Справка", "Help"), items: [{ label: T("Сообщить о проблеме сайта...", "Report Website Issue..."), disabled: !isWeb, act: () => { open = "report"; at = "top:84px;right:12px"; } }, { label: T("О Ladybird", "About Ladybird"), act: () => sim.newTab("about:version") }, { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);
  const strip = (l: WkItem[]): WkItem[] => l.filter((x) => !x.row && !x.header);
  const appMenus = $derived<Menu[]>([
    { label: "Ladybird", items: [{ label: T("О Ladybird", "About Ladybird"), act: () => sim.newTab("about:version") }, { label: T("Настройки...", "Settings..."), key: "⌘,", act: () => sim.newTab("about:settings") }, { label: T("Завершить Ladybird", "Quit Ladybird"), key: "⌘Q", act: () => sim.exit() }] },
    { label: T("Файл", "File"), items: [...strip(lbMenu).slice(2, 5), { label: T("Сохранить страницу...", "Save Page As..."), key: "⌘S", disabled: !isWeb, act: save }, { label: T("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => close() }] },
    { label: T("Правка", "Edit"), items: [{ label: T("Копировать", "Copy"), key: "⌘C", act: copySelection }, { label: T("Выбрать всё", "Select All"), key: "⌘A", act: () => sim.selectAll() }, { label: T("Найти...", "Find in Page..."), key: "⌘F", act: openFind }] },
    { label: T("Проверка", "Inspect"), items: inspectItems }, ...(cfg.debug ? [{ label: T("Отладка", "Debug"), items: debugItems }] : []),
  ]);
  $effect(() => { (sim as unknown as { appMenus: Menu[] }).appMenus = appMenus; });
  const pageMenu = $derived<WkItem[]>([
    { label: T("Назад", "Go Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Go Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, { label: "", sep: true },
    ...(ctxLink() ? [{ label: T("Открыть ссылку в новой вкладке", "Open Link in New Tab"), act: () => sim.newTab(link) }, { label: T("Копировать адрес ссылки", "Copy Link Address"), act: () => copyText("http://" + link) }, { label: "", sep: true }] : []),
    { label: T("Копировать", "Copy"), act: copySelection }, { label: T("Выбрать всё", "Select All"), act: () => sim.selectAll() }, { label: T("Исходный код", "View Source"), act: () => sim.newTab("view-source:" + url) }, { label: T("Проверить элемент", "Inspect Element"), act: () => { el = ctxEl; inspect("dom"); } },
  ]);
  let link = $state("");
  let ctxEl: Element | null = null;
  function ctxLink() { return !!link; }
  function context(e: MouseEvent) {
    if (!isWeb || dead) return;
    e.preventDefault();
    const t = e.target as Element, r = root!.getBoundingClientRect();
    ctxEl = pr?.contains(t) ? t : null; link = t.closest("a[href]")?.getAttribute("href") ?? "";
    at = `left:${Math.min(e.clientX - r.left, r.width - 250)}px;top:${Math.min(e.clientY - r.top, r.height - 260)}px`; open = "page";
  }

  function openFind() { finding = true; queueMicrotask(() => findIn?.focus()); }
  let tabQ = $state("");
  let issue = $state({ kind: "layout", text: "" });
  const KINDS = $derived<[string, string][]>([["layout", T("Выглядит неправильно", "Looks wrong")], ["broken", T("Не работает", "Does not work")], ["slow", T("Медленно", "Is slow")], ["blocked", T("Ломает блокировка", "Broken by content blocking")]]);
  function report() { st.issues = [{ url, kind: KINDS.find((k) => k[0] === issue.kind)![1], text: issue.text.trim(), at: Date.now() }, ...st.issues]; st.save(); issue = { kind: "layout", text: "" }; open = null; flash(T("Сообщение записано: Настройки, Обратная связь", "Report kept in Settings, Feedback")); }

  let drag = -1;
  function dropTab(i: number) { if (drag >= 0 && drag !== i) sim.moveTab(drag, i); drag = -1; }
  function sizer(e: PointerEvent) {
    const p = (e.currentTarget as HTMLElement).parentElement!, r = p.getBoundingClientRect(), t = e.currentTarget as HTMLElement;
    t.setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => (insSize = Math.round(Math.min(78, Math.max(22, dock === "right" ? ((r.right - ev.clientX) / r.width) * 100 : ((r.bottom - ev.clientY) / r.height) * 100))));
    const up = () => { t.removeEventListener("pointermove", mv); t.removeEventListener("pointerup", up); };
    t.addEventListener("pointermove", mv); t.addEventListener("pointerup", up);
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (picking) { picking = false; hov = null; return true; }
      if (open) { open = null; return true; }
      if (editing) { editing = false; urlIn?.blur(); return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (ins) { ins = false; return true; }
      if (win.full) { win.full = false; return true; }
      return false;
    }
    const alt = e.altKey && (e.metaKey || e.ctrlKey);
    if (alt && e.code === "KeyI") { ins = !ins; return true; }
    if (alt && e.code === "KeyJ") { inspect("console"); return true; }
    if (alt && e.code === "KeyC" && isWeb) { picking = true; return true; }
    return shortcuts(sim, { focusUrl: () => { urlIn?.focus(); urlIn?.select(); }, find: openFind, extra: { "mod+w": () => close(), "mod+shift+n": privateWindow, "mod+,": () => sim.newTab("about:settings"), "mod+y": () => sim.newTab("about:history"), "mod+s": save, "mod+p": () => printPage(sim), "mod+shift+a": () => { open = "tabs"; at = "top:38px;left:120px"; }, F12: () => { ins = !ins; } } })(e);
  };
</script>

{#snippet fav(u: string, title: string, t?: Tab)}
  {#if t?.busy}<span class="ring"></span>{:else if t && crashed.includes(t.id)}<span class="warn"><LbIcon name="warn" size={15} /></span>{:else if !u || u === "newtab"}<LbIcon name="globe" size={15} />{:else if u.startsWith("about:")}<LbIcon name="gear" size={15} />{:else}{@const f = tileOf(u, title)}<span class="fv" style:--c={f.color}>{f.letter}</span>{/if}
{/snippet}
{#snippet tabItem(t: Tab, i: number, kind: string)}
  <div class="tab {kind}" class:on={i === sim.ti} class:pin={t.pinned} role="tab" tabindex="0" aria-selected={i === sim.ti} title={titleOf(t)} draggable="true"
    onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)} onauxclick={(e) => { if (e.button === 1) close(i); }} ondragstart={() => (drag = i)} ondragover={(e) => e.preventDefault()} ondrop={() => dropTab(i)}
    oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); ctxTab = i; at = below(e.currentTarget, root ?? null, "left", 4); open = "tab"; }}>
    {@render fav(t.h[t.i] ?? "", t.title, t)}{#if !t.pinned || kind !== "ht"}<span class="tt">{titleOf(t)}</span><button class="tx" onclick={(e) => { e.stopPropagation(); close(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><LbIcon name="x" size={11} /></button>{/if}
  </div>
{/snippet}
{#snippet lead()}
  {#if !compact}<WkLights {sim} {win} size={12} />{/if}
  <button class="lb" class:open={open === "lb"} class:work={cfg.profile === "work"} data-wkm-anchor onclick={(e) => pop("lb", e)} aria-haspopup="menu" aria-expanded={open === "lb"} aria-label={T("Меню Ladybird", "Ladybird menu")} title="Ladybird">{#if priv}<LbIcon name="mask" size={20} fill />{:else}{@html mark(b, "lb-mk")}{/if}<LbIcon name="chev" size={10} /></button>
{/snippet}
{#snippet allTabs()}<button class="ab" data-wkm-anchor class:open={open === "tabs"} onclick={(e) => { tabQ = ""; pop("tabs", e); }} aria-label={T("Все вкладки", "All tabs")} title={T("Все вкладки", "All tabs")}><LbIcon name="tabs" />{#if compact}<i>{sim.tabs.length}</i>{/if}</button>{/snippet}
{#snippet nav()}
  <button class="tb" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={T("Назад", "Back")} title={T("Назад", "Back")}><LbIcon name="back" size={18} /></button>
  {#if !compact}<button class="tb" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={T("Вперёд", "Forward")} title={T("Вперёд", "Forward")}><LbIcon name="fwd" size={18} /></button>{/if}
  <button class="tb" onclick={() => { if (dead) revive(); else if (sim.tab?.busy) sim.stop(); else sim.reload(); }} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")} title={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><LbIcon name={sim.tab?.busy ? "x" : "reload"} size={18} /></button>
{/snippet}
{#snippet field()}
  <form class="fld" class:ed={editing} class:sug={sugs.length > 0} onsubmit={submit} role="search">
    <div class="fr">
      {#if editing || isNew}<span class="fi">{#if sugs[sel] && sugs[sel].kind !== "search" && (sel > 0 || isNew)}{@render fav(sugs[sel].url, sugs[sel].title)}{:else}<LbIcon name="search" />{/if}</span>{:else}<button type="button" class="fi" class:open={open === "site"} data-wkm-anchor onclick={(e) => { drill = false; pop("site", e); }} aria-label={T("Настройки сайта", "Site settings")} title={T("Настройки сайта", "Site settings")}><LbIcon name="sites" /></button>{/if}
      {#if !editing && isWeb && !url.startsWith("view-source:")}<button type="button" class="idle" onclick={() => { editing = true; queueMicrotask(() => { urlIn?.focus(); urlIn?.select(); }); }} aria-label={T("Адрес", "Address")}><b>{host}</b>{sim.displayUrl(true).slice(host.length)}</button>{/if}
      <input bind:this={urlIn} bind:value={addr} class:ghost={!editing && isWeb && !url.startsWith("view-source:")} placeholder={T("Поиск или адрес", "Search or enter address")} aria-label={T("Адрес", "Address")} spellcheck="false" autocomplete="off" autocapitalize="off" onfocus={() => { editing = true; sel = 0; queueMicrotask(() => urlIn?.select()); }} onblur={() => setTimeout(() => (editing = false), 160)} oninput={() => (sel = 0)} onkeydown={(e) => { if (sugs.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + sugs.length) % sugs.length; } }} />
      {#if !editing && sim.zoom !== 1 && isWeb}<button type="button" class="chip" onclick={() => sim.setZoom(1)} title={T("Сбросить масштаб", "Reset zoom")}>{Math.round(sim.zoom * 100)}%</button>{/if}
      {#if !editing && isWeb}<button type="button" class="fi" onclick={() => sim.toggleBookmark()} aria-pressed={sim.isBookmarked()} aria-label={sim.isBookmarked() ? T("Убрать закладку", "Remove Bookmark") : T("Добавить закладку", "Add Bookmark")} title={T("Закладка", "Bookmark")}><LbIcon name="star" fill={sim.isBookmarked()} /></button>{/if}
    </div>
    {#if sugs.length}<div class="sg" role="listbox">{#each sugs as s, i (s.kind + s.url)}<button type="button" role="option" aria-selected={i === sel} class:on={i === sel} onpointerdown={(e) => e.preventDefault()} onclick={() => pick(s)}>{#if s.kind === "search"}<LbIcon name="search" />{:else}{@render fav(s.url, s.title)}{/if}<span>{s.title}</span><small>{s.kind === "tab" ? T("Перейти на вкладку", "Switch to tab") : s.kind === "search" ? "" : s.url.replace(/\/$/, "")}</small></button>{/each}</div>{/if}
  </form>
{/snippet}
{#snippet tail()}
  {#if st.files.length}<button class="tb" onclick={(e) => pop("dl", e, "right")} data-wkm-anchor aria-label={T("Загрузки", "Downloads")} title={T("Загрузки", "Downloads")}><LbIcon name="down" size={18} /></button>{/if}
  {#if !compact}<button class="tb" class:open={ins} onclick={() => { ins = !ins; }} aria-pressed={ins} aria-label={T("Инспектор", "Inspector")} title={T("Инспектор (⌥⌘I)", "Inspector (⌥⌘I)")}><LbIcon name="code" size={18} /></button>{/if}
  {#if cfg.feedback}<button class="tb fb" class:open={open === "fb"} data-wkm-anchor onclick={(e) => pop("fb", e, "right")} aria-label={T("Обратная связь", "Send feedback")} title={T("Обратная связь", "Send feedback")}><LbIcon name="talk" size={18} />{#if st.crashes.length}<i></i>{/if}</button>{/if}
{/snippet}

<div class="lbw" class:compact class:priv data-dark={dark} bind:this={root} style:--acc={dark ? acc[1] : acc[0]}>
  <div class="win l-{layout}" class:min={win.min} class:full={win.full} class:rt={cfg.right && layout === "side"} class:rail={layout !== "top" && collapsed}>
    {#if layout !== "top"}
      <aside class="sd" aria-label={T("Вкладки", "Tabs")}>
        {#if sideOpen}
          <div class="sh">{@render lead()}{#if layout === "side"}{@render allTabs()}{/if}<span class="sp"></span>{#if layout === "all"}{@render nav()}{:else}<button class="tb sm" onclick={() => (collapsed = true)} aria-label={T("Свернуть панель", "Hide sidebar")} title={T("Свернуть панель", "Hide sidebar")}><LbIcon name="side" /></button>{/if}</div>
          {#if layout === "all"}{@render field()}{/if}
          <div class="pins">{#each sim.tabs as t, i (t.id)}{#if t.pinned}{@render tabItem(t, i, "pt")}{/if}{/each}</div>
          <div class="vl" role="tablist">{#each sim.tabs as t, i (t.id)}{#if !t.pinned}{@render tabItem(t, i, "vt")}{/if}{/each}<button class="nt" onclick={() => sim.newTab()}><LbIcon name="plus" size={14} />{T("Новая вкладка", "New Tab")}</button></div>
          {#if layout === "all"}<div class="sf"><button class="tb sm" onclick={() => (collapsed = true)} aria-label={T("Свернуть панель", "Hide sidebar")}><LbIcon name="side" /></button>{@render allTabs()}<span class="sp"></span>{@render tail()}</div>{/if}
        {:else}<div class="rl">{#each sim.tabs as t, i (t.id)}<button class:on={i === sim.ti} onclick={() => sim.switchTab(i)} title={titleOf(t)} aria-label={titleOf(t)}>{@render fav(t.h[t.i] ?? "", t.title, t)}</button>{/each}<button onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New Tab")}><LbIcon name="plus" size={14} /></button></div>{/if}
      </aside>
    {/if}
    <div class="mn">
      {#if layout === "top" && !compact}
        <div class="strip">{@render lead()}{@render allTabs()}<div class="ts" role="tablist">{#each sim.tabs as t, i (t.id)}{@render tabItem(t, i, "ht")}{/each}</div><button class="np" onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New Tab")} title={T("Новая вкладка", "New Tab")}><LbIcon name="plus" size={14} /></button></div>
      {/if}
      {#if !(layout === "all" && sideOpen)}
        <div class="bar">{#if compact || (layout !== "top" && collapsed)}{@render lead()}{#if !compact}{@render allTabs()}{/if}{#if layout !== "top"}<button class="tb sm" onclick={() => (collapsed = false)} aria-label={T("Показать панель", "Show sidebar")} title={T("Показать панель", "Show sidebar")}><LbIcon name="side" /></button>{/if}{/if}{@render nav()}{@render field()}{@render tail()}{#if compact}{@render allTabs()}{/if}</div>
      {/if}
      {#if cfg.bar && !compact && !(layout === "all" && sideOpen)}<div class="bb">{#each sim.bookmarks as m (m.url)}<button onclick={() => sim.go(m.url)} title={m.url}>{@render fav(m.url, m.title)}<span>{m.title}</span></button>{:else}<button onclick={() => sim.go("about:bookmarks")}>{T("Закладок пока нет", "No bookmarks yet")}</button>{/each}</div>{/if}
      <div class="ct" class:bot={dock === "bottom" || compact}>
        <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
        <div class="pgw" class:pick={picking} bind:this={pageEl} onpointermove={pickMove} onclickcapture={pickClick} oncontextmenu={context}>
          {#if dead}<div class="crash"><LbIcon name="warn" size={34} /><h1>{T("Эта страница упала", "This page crashed")}</h1><p>{T("Её процесс WebContent завершился. Остальные вкладки работают.", "Its WebContent process ended. Your other tabs are fine.")}</p><div>{#if st.crashes.length}<button class="sb" onclick={() => sim.newTab("about:crashes")}>{T("Отчёт о сбое", "Crash report")}</button>{/if}<button class="pb" onclick={revive}>{T("Загрузить снова", "Reload")}</button></div></div>
          {:else if isOwn}{#key url}<LbPages {sim} {b} {st} page={url} {procs} onkill={kill} {compact} onstart={() => { set({ welcomed: true }); sim.go("home.ice/"); }} />{/key}
          {:else if isNew}<button class="blank" onclick={() => urlIn?.focus()} aria-label={T("Пустая вкладка: ввести адрес", "Blank tab: enter an address")}></button>
          {:else if sim.page?.kind === "error"}<div class="crash"><LbIcon name="globe" size={34} /><h1>{T("Сайт не найден", "Can't find the site")}</h1><p>{T(`Ladybird не смог связаться с ${host}. Проверьте адрес.`, `Ladybird could not reach ${host}. Check the address.`)}</p><div><button class="sb" onclick={() => sim.home()}>{T("На Льдину", "Go to the Floe")}</button><button class="pb" onclick={() => sim.reload()}>{T("Попробовать снова", "Try again")}</button></div></div>
          {:else}<Viewport {sim} ua="modern" />{/if}
          {#if lines && isWeb && !dead}<LayoutOverlay host={pageEl} kind="lines" version={ver} />{/if}
          {#if boxOf}<div class="hl" style:left="{boxOf.x}px" style:top="{boxOf.y}px" style:width="{boxOf.w}px" style:height="{boxOf.h}px"><span>{boxOf.n} <em>{Math.round(boxOf.w)} x {Math.round(boxOf.h)}</em></span></div>{/if}
          {#if finding}<form class="fnd" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><div class:no={!!sim.find?.q && !sim.find.count}><input bind:this={findIn} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти", "Find")} /><small>{sim.find?.q ? (sim.find.count ? T(`${sim.find.index + 1} из ${sim.find.count}`, `${sim.find.index + 1} of ${sim.find.count}`) : T("Нет совпадений", "No matches")) : ""}</small></div><button type="button" class="tb sm" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)} aria-label={T("Предыдущее", "Previous")}><LbIcon name="up" /></button><button type="button" class="tb sm" disabled={!sim.find?.count} onclick={() => sim.findStep(1)} aria-label={T("Следующее", "Next")}><LbIcon name="chev" /></button><button type="button" class="tb sm" onclick={() => { finding = false; sim.find = null; }} aria-label={T("Закрыть", "Close")}><LbIcon name="x" /></button></form>{/if}
          {#if sim.status && !compact}<div class="hst">{sim.status}</div>{/if}
          {#if picking}<div class="hint">{T("Щёлкните по элементу страницы. Esc: отмена.", "Click an element on the page. Esc to cancel.")}</div>{/if}
        </div>
        {#if ins}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="insw" style:flex-basis="{compact ? 56 : insSize}%"><div class="gr" onpointerdown={sizer}></div><LbInspector {sim} root={isWeb && !dead ? pr : null} version={ver} sel={el} onsel={(e) => { el = e; ver++; }} onhover={(e) => { hov = e; ver++; }} {picking} onpick={() => (picking = !picking)} tab={insTab} ontab={(t) => (insTab = t)} {log} {dump} onclose={() => { ins = false; hov = null; }} onedit={editText} {blocked} {compact} {dock} ondock={() => { dock = dock === "right" ? "bottom" : "right"; insSize = 44; }} /></div>
        {/if}
      </div>
    </div>

    {#if open === "lb"}{#if compact}<div class="mm"><WkMenu items={lbMenu} variant="lb" style="left:8px;right:8px;top:52px;max-width:none" onclose={() => (open = null)} label="Ladybird" /></div>{:else}<WkMenu items={lbMenu} variant="lb" style={at} onclose={() => (open = null)} label="Ladybird" />{/if}{/if}
    {#if open === "page"}<WkMenu items={pageMenu} variant="lb" style={at} onclose={() => (open = null)} />{/if}
    {#if open === "tab"}<WkMenu items={[{ label: sim.tabs[ctxTab]?.pinned ? T("Открепить", "Unpin Tab") : T("Закрепить", "Pin Tab"), act: () => { const t = sim.tabs[ctxTab]; t.pinned = !t.pinned; if (t.pinned) sim.moveTab(ctxTab, sim.tabs.filter((x) => x.pinned).length - 1); } }, { label: T("Дублировать", "Duplicate Tab"), act: () => sim.duplicateTab(ctxTab) }, { label: T("Обновить", "Reload Tab"), act: () => { sim.switchTab(ctxTab); sim.reload(); } }, { label: "", sep: true }, { label: T("Закрыть другие", "Close Other Tabs"), disabled: sim.tabs.length < 2, act: () => { const id = sim.tabs[ctxTab].id; for (let i = sim.tabs.length - 1; i >= 0; i--) if (sim.tabs[i].id !== id && !sim.tabs[i].pinned) sim.closeTab(i); } }, { label: T("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => close(ctxTab) }]} variant="lb" style={at} onclose={() => (open = null)} />{/if}
    {#if open && ["tabs", "site", "dl", "fb", "report"].includes(open)}
      <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
      <div class="out" onclick={() => (open = null)}></div>
      <div class="pn p-{open}" style={compact ? "left:8px;right:8px;top:52px" : at} role="dialog" aria-label={T("Панель", "Panel")}>
        {#if open === "tabs"}
          <!-- svelte-ignore a11y_autofocus -->
          <input class="in" bind:value={tabQ} placeholder={T("Искать вкладки", "Search tabs")} aria-label={T("Искать вкладки", "Search tabs")} autofocus={!compact} />
          <div class="tl">{#each sim.tabs as t, i (t.id)}{#if (titleOf(t) + (t.h[t.i] ?? "")).toLowerCase().includes(tabQ.trim().toLowerCase())}<div class="tr" class:on={i === sim.ti}><button onclick={() => { sim.switchTab(i); open = null; }}>{@render fav(t.h[t.i] ?? "", t.title, t)}<span>{titleOf(t)}</span></button><button class="ib" onclick={() => close(i)} aria-label={T("Закрыть", "Close")}><LbIcon name="x" size={13} /></button></div>{/if}{/each}</div>
          <div class="pf"><button onclick={() => { sim.newTab(); open = null; }}>{T("Новая вкладка", "New tab")}</button><button disabled={!sim.closed.length} onclick={() => { sim.reopenClosed(); open = null; }}>{T("Вернуть закрытую", "Reopen closed")}</button></div>
        {:else if open === "site"}
          {#if !isWeb}<div class="ph">{@render fav(url, sim.tab?.title ?? "")}<b>{titleOf(sim.tab)}</b></div><p>{T("У этой страницы нет настроек сайта.", "This page has no site settings.")}</p>
          {:else if drill}<div class="ph"><button class="ib" onclick={() => (drill = false)} aria-label={T("Назад", "Back")}><LbIcon name="back" /></button><b>{T("Заблокировано на странице", "Blocked on this page")}</b></div>{#each [["EasyList", blocked.filter((x) => ADS.has(x[0]))], ["EasyPrivacy", blocked.filter((x) => !ADS.has(x[0]))]] as [n, l] (n)}{#if l.length}<h3>{n}</h3>{#each l as [d, w] (d)}<div class="pr0"><span>{d}<small>{w}</small></span></div>{/each}{/if}{/each}{#if !blocked.length}<p>{blockOn ? T("Здесь ничего не заблокировано.", "Nothing was blocked here.") : T("Блокировка выключена.", "Content blocking is off.")}</p>{/if}<div class="pf"><button onclick={() => { open = "report"; }}>{T("Сообщить о проблеме", "Report a broken site")}</button><button onclick={() => { open = null; sim.newTab("about:settings"); }}>{T("Списки фильтров", "Filter lists")}</button></div>
          {:else}<div class="ph">{@render fav(url, sim.tab.title)}<b>{host}</b></div>
            {#each [["location", T("Местоположение", "Location")], ["camera", T("Камера", "Camera")], ["microphone", T("Микрофон", "Microphone")], ["notifications", T("Уведомления", "Notifications")]] as [k, l] (k)}<label class="pr0"><span>{l}</span><select value={cfg.perms[k] ?? "ask"} onchange={(e) => set({ perms: { ...cfg.perms, [k]: (e.target as HTMLSelectElement).value as "ask" } })}><option value="ask">{T("Спросить", "Ask")}</option><option value="allow">{T("Разрешить", "Allow")}</option><option value="block">{T("Запретить", "Block")}</option></select></label>{/each}
            <div class="sep"></div><div class="pr0"><span>{T("Блокировка содержимого", "Content blocking")}</span><button class="sw" class:on={blockOn} role="switch" aria-checked={blockOn} aria-label={T("Блокировка содержимого", "Content blocking")} onclick={() => { if (!cfg.blocking) set({ blocking: true, off: { ...cfg.off, [host]: false } }); else set({ off: { ...cfg.off, [host]: blockOn } }); }}><i></i></button></div>
            <button class="pr0 bt" onclick={() => (drill = true)}><span>{T("Заблокировано на странице", "Blocked on this page")}</span><em>{blocked.length}</em><LbIcon name="fwd" size={12} /></button><button class="pr0 bt" onclick={() => { open = null; inspect("storage"); }}><span>{T("Cookies и данные сайта", "Cookies and site data")}</span><LbIcon name="fwd" size={12} /></button>
            <div class="pf"><button onclick={() => set({ perms: {} })} disabled={!Object.keys(cfg.perms).length}>{T("Сбросить", "Reset permissions")}</button><button onclick={() => { open = null; sim.newTab("about:settings"); }}>{T("Все настройки", "All site settings")}</button></div>{/if}
        {:else if open === "dl"}<div class="ph"><b>{T("Загрузки", "Downloads")}</b><button class="lnk" onclick={() => { st.files = []; st.save(); open = null; }}>{T("Очистить", "Clear finished")}</button></div>{#each [...st.files].reverse().slice(0, 5) as f (f.at)}<button class="pr0 bt" onclick={() => { open = null; sim.go("about:downloads"); }}><span class="ft">HTML</span><span>{f.name}<small>{f.kb.toFixed(1)} KB</small></span></button>{/each}<div class="pf"><button onclick={() => { open = null; sim.newTab("about:downloads"); }}>{T("Все загрузки", "All downloads")}</button></div>
        {:else if open === "fb"}<div class="ph"><b>{T("Обратная связь", "Feedback")}</b></div><button class="pr0 bt" disabled={!isWeb} onclick={() => (open = "report")}><span>{T("Проблема с этим сайтом", "Report a problem with this site")}</span><LbIcon name="fwd" size={12} /></button><button class="pr0 bt" onclick={() => { open = null; sim.newTab("about:crashes"); }}><span>{T("Отчёты о сбоях", "Crash reports")}</span><em>{st.crashes.length}</em></button><button class="pr0 bt" onclick={() => { open = null; sim.newTab("about:settings"); }}><span>{T("Настройки", "Settings")}</span><LbIcon name="fwd" size={12} /></button>
        {:else}<div class="ph"><b>{T("Сообщить о проблеме", "Report Website Issue")}</b></div><p class="u">{sim.displayUrl(false)}</p>{#each KINDS as [k, l] (k)}<label class="rad"><input type="radio" name="lbk" value={k} bind:group={issue.kind} />{l}</label>{/each}<textarea class="in" rows="3" bind:value={issue.text} placeholder={T("Что вы видите?", "What do you see?")} aria-label={T("Описание", "Description")}></textarea><div class="pf r"><button class="sb" onclick={() => (open = null)}>{T("Отмена", "Cancel")}</button><button class="pb" onclick={report}>{T("Отправить", "Send report")}</button></div>{/if}
      </div>
    {/if}
    {#if toast}<div class="toast" role="status">{toast}</div>{/if}
    <Dialog {sim} variant="modern" />
  </div>
  {#if !compact}<WkDockTile {sim} {b} {win} />{/if}
</div>

<script lang="ts" module>
  let ctxTab = $state(0);
</script>

<style>
  .lbw { --strip: #dcdce0; --toolbar: #fff; --sidebar: #dcdce0; --field: rgba(0, 0, 0, .08); --text: #1d1d1f; --muted: #5d5d64; --icon: #3a3a40; --dis: #b3b3b9; --hover: rgba(0, 0, 0, .06); --separator: #bcbcc2; --divider: #d2d2d6; --pop: #fbfbfc; --page: #fff; --sep: #dcdce0; --sep-soft: #ececef; --ctl: rgba(0, 0, 0, .06); --press: rgba(0, 0, 0, .1); --edge: rgba(0, 0, 0, .1); --track: #bcbcc2; --segon: #fff; --fieldf: #fff; --warnf: #fde0b8; --warni: #6e3300; --amber: #d9800f; --dim: .75; --tag: #8a1f6a; --attr: #8a5a00; --val: #0a58b8; --errc: #b3261e; --shadow: 0 14px 36px rgba(0, 0, 0, .16);
    --dlg-bg: var(--pop); --dlg-ink: var(--text); --dlg-accent: var(--acc); position: relative; width: 100%; height: 100%; color: var(--text); font: 13px/1.3 system-ui, -apple-system, BlinkMacSystemFont, "Inter", sans-serif; }
  .lbw[data-dark="true"] { --strip: #141416; --toolbar: #2e2e31; --sidebar: #2e2e31; --field: rgba(255, 255, 255, .08); --text: #f2f2f5; --muted: #acacb4; --icon: #dcdce1; --dis: #5b5b61; --hover: rgba(255, 255, 255, .06); --separator: #3d3d42; --divider: #0a0a0c; --pop: #333336; --page: #1c1c1e; --sep: #3d3d42; --sep-soft: #333337; --ctl: rgba(255, 255, 255, .1); --press: rgba(255, 255, 255, .14); --edge: rgba(255, 255, 255, .12); --track: #48484e; --segon: #48484e; --fieldf: #1c1c1e; --warnf: #4f3416; --warni: #ffc46e; --amber: #f2a33a; --dim: .55; --tag: #f09bd5; --attr: #f2c46e; --val: #8ab8ff; --errc: #ff9a8f; --shadow: 0 14px 36px rgba(0, 0, 0, .45); }
  .lbw.priv { --strip: #110a20; --toolbar: #2f2347; --sidebar: #2f2347; --text: #f3f0fa; --muted: #b3aac4; --icon: #e2dcef; --dis: #5e566e; --field: rgba(255, 255, 255, .09); --hover: rgba(255, 255, 255, .07); --separator: #4a3d63; --divider: #0f0a19; --pop: #372a52; --page: #1a1229; --fieldf: #1a1229; --sep: #4a3d63; --sep-soft: #40345a; }
  button, input, select, textarea { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; overflow: hidden; border-radius: 10px; background: var(--toolbar); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; } .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; } .win.full { position: fixed; inset: 0; z-index: 900; border-radius: 0; } .compact .win { border-radius: 0; box-shadow: none; } .win.rt { flex-direction: row-reverse; }
  .mn { flex: 1; min-width: 0; display: flex; flex-direction: column; } .sp { flex: 1; }
  .strip { flex: none; height: 35px; display: flex; align-items: center; gap: 6px; padding: 0 44px 0 8px; background: var(--strip); }
  .lb { flex: none; width: 46px; height: 26px; display: flex; align-items: center; gap: 3px; padding: 0 6px 0 7px; margin-left: 14px; border: 0; border-radius: 7px; background: none; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 14%, transparent); cursor: default; } .lb:hover { background: color-mix(in srgb, var(--text) 9%, transparent); } .lb.open { background: color-mix(in srgb, var(--text) 13%, transparent); } .lb :global(.lb-mk) { --s: 20px; } .lb.work :global(.lb-mk) { filter: hue-rotate(170deg); }
  .ab { position: relative; flex: none; width: 28px; height: 26px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--icon); cursor: default; } .ab:hover { background: var(--hover); } .ab.open { background: var(--press); } .ab i { position: absolute; right: 0; bottom: 1px; min-width: 14px; border-radius: 7px; background: var(--text); color: var(--toolbar); font: 700 9px/14px system-ui; }
  .ts { display: flex; align-self: flex-end; min-width: 0; margin-left: 18px; }
  .tab { display: flex; align-items: center; cursor: default; color: var(--text); } .tt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ht { position: relative; flex: 0 1 232px; min-width: 40px; height: 30px; gap: 8px; padding: 0 6px 0 7px; font-size: 12px; border-radius: 8px 8px 0 0; } .ht:hover { background: var(--hover); } .ht.on { z-index: 1; background: var(--toolbar); min-width: 56px; } .ht.on::before, .ht.on::after { content: ""; position: absolute; bottom: 0; width: 8px; height: 8px; } .ht.on::before { right: 100%; background: radial-gradient(circle at 0 0, transparent 8px, var(--toolbar) 8.500px); } .ht.on::after { left: 100%; background: radial-gradient(circle at 100% 0, transparent 8px, var(--toolbar) 8.500px); } .ht.pin { flex: none; width: 44px; justify-content: center; } .ht:not(.on) + .ht:not(.on)::after { content: ""; position: absolute; left: 0; top: 7px; width: 1px; height: 16px; background: var(--separator); }
  .tx { flex: none; width: 18px; height: 18px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--muted); opacity: var(--dim); cursor: default; } .tab.on .tx, .tab:hover .tx { opacity: 1; } .tx:hover { background: var(--press); }
  .np { flex: none; width: 26px; height: 26px; margin: 4px 0 0 6px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--icon); } .np:hover { background: var(--hover); }
  .fv { flex: none; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 3px; background: var(--c); color: #fff; font: 600 10px/1 system-ui; } .ring { flex: none; width: 16px; height: 16px; border-radius: 50%; border: 1.500px solid var(--sep); border-top-color: var(--acc); animation: sp .9s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } } .warn { color: var(--amber); display: grid; }
  .bar { position: relative; z-index: 20; flex: none; height: 40px; display: flex; align-items: center; gap: 2px; padding: 0 8px; background: var(--toolbar); }
  .tb { position: relative; flex: none; width: 32px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--icon); cursor: default; } .tb:hover:not(:disabled) { background: var(--hover); } .tb:active:not(:disabled), .tb.open { background: var(--press); } .tb:disabled { color: var(--dis); } .tb.sm { width: 28px; height: 26px; } .fb i { position: absolute; right: 3px; top: 2px; width: 7px; height: 7px; border-radius: 50%; background: var(--amber); box-shadow: 0 0 0 2px var(--toolbar); }
  .fld { position: relative; flex: 1; min-width: 0; height: 28px; margin: 0 6px 0 8px; border-radius: 7px; background: var(--field); } .fld.ed { z-index: 30; background: var(--fieldf); box-shadow: 0 0 0 1px var(--acc), 0 0 0 3px color-mix(in srgb, var(--acc) 18%, transparent); } .fld.sug { height: auto; align-self: flex-start; margin-top: 6px; box-shadow: 0 0 0 1px var(--acc), 0 0 0 3px color-mix(in srgb, var(--acc) 18%, transparent), var(--shadow); }
  .fr { position: relative; height: 28px; display: flex; align-items: center; padding: 0 5px; } .fi { flex: none; width: 26px; height: 22px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--icon); cursor: default; } button.fi:hover { background: var(--hover); } .fi.open { background: var(--press); }
  .fr input { flex: 1; min-width: 0; height: 100%; padding: 0 5px; border: 0; outline: 0; background: none; } .fr input.ghost { position: absolute; left: 31px; width: 10px; opacity: 0; pointer-events: none; } .fr input::placeholder { color: var(--muted); } .idle { flex: 1; min-width: 0; height: 100%; padding: 0 5px; border: 0; background: none; text-align: left; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: text; } .idle b { font-weight: 400; color: var(--text); } .chip { height: 20px; padding: 0 7px; border: 0; border-radius: 5px; background: var(--ctl); font-size: 12px; font-variant-numeric: tabular-nums; }
  .sg { padding: 6px 3px; border-top: 1px solid var(--sep-soft); } .sg button { width: 100%; height: 34px; display: flex; align-items: center; gap: 10px; padding: 0 10px 0 7px; border: 0; border-radius: 4px; background: none; text-align: left; cursor: default; } .sg button:hover { background: var(--hover); } .sg .on { background: var(--acc) !important; color: #fff; } .sg span:not(.fv) { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg small { flex: 1; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg .on small { color: rgba(255, 255, 255, .85); }
  .bb { flex: none; height: 30px; display: flex; align-items: center; gap: 2px; padding: 0 8px 2px; background: var(--toolbar); overflow: hidden; } .bb button { flex: none; height: 24px; display: flex; align-items: center; gap: 7px; padding: 0 8px; border: 0; border-radius: 6px; background: none; font-size: 12px; cursor: default; } .bb button:hover { background: var(--hover); } .bb span:last-child { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sd { position: relative; z-index: 21; flex: none; width: 236px; display: flex; flex-direction: column; background: var(--sidebar); border-right: 1px solid var(--divider); } .rail .sd { width: 52px; z-index: 1; margin-top: 40px; } .rt .sd { border-right: 0; border-left: 1px solid var(--divider); } .win.rail .mn > .bar { margin-left: -52px; } .win.rail.rt .mn > .bar { margin: 0 -52px 0 0; } .sh { flex: none; height: 40px; display: flex; align-items: center; gap: 4px; padding: 0 6px 0 8px; } .l-all .sh .tb { width: 26px; } .l-all .fld { flex: none; margin: 4px 8px 6px; } .l-all .fld.sug { align-self: auto; width: 560px; max-width: 70vw; } .sh .lb { margin-left: 8px; }
  .pins { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 8px; } .pt { width: 40px; height: 32px; justify-content: center; border-radius: 6px; background: var(--hover); } .pt .tt, .pt .tx { display: none; } .pt.on { background: var(--toolbar); box-shadow: 0 1px 2px rgba(0, 0, 0, .18); }
  .vl { flex: 1; min-height: 0; overflow: auto; padding: 4px 8px; display: flex; flex-direction: column; gap: 1px; } .vt, .nt { flex: none; height: 30px; gap: 8px; padding: 0 5px 0 8px; border-radius: 6px; } .vt:hover, .nt:hover { background: var(--hover); } .vt.on { background: var(--toolbar); box-shadow: 0 1px 2px rgba(0, 0, 0, .18); } [data-dark="true"] .vt.on, [data-dark="true"] .pt.on { background: rgba(255, 255, 255, .15); box-shadow: none; } .nt { display: flex; align-items: center; border: 0; background: none; color: var(--muted); cursor: default; } .sf { flex: none; height: 40px; display: flex; align-items: center; gap: 4px; padding: 0 8px; }
  .rl { display: grid; justify-items: center; gap: 4px; padding: 8px 0; } .rl button { width: 36px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; } .rl button:hover { background: var(--hover); } .rl .on { background: var(--toolbar); box-shadow: 0 1px 2px rgba(0, 0, 0, .18); }
  .ct { flex: 1; min-height: 0; display: flex; border-top: 1px solid var(--divider); } .ct.bot { flex-direction: column; } .pgw { position: relative; flex: 1; min-width: 0; min-height: 0; background: var(--page); container-type: inline-size; overflow: hidden; } .pgw.pick { cursor: crosshair; } .pgw.pick :global(*) { cursor: crosshair !important; }
  .insw { position: relative; flex: 0 0 44%; min-width: 0; min-height: 0; border-left: 1px solid var(--divider); } .bot .insw { border-left: 0; border-top: 1px solid var(--divider); } .gr { position: absolute; z-index: 6; left: -4px; top: 0; bottom: 0; width: 8px; cursor: ew-resize; touch-action: none; } .bot .gr { left: 0; right: 0; top: -4px; bottom: auto; width: auto; height: 8px; cursor: ns-resize; }
  .blank { position: absolute; inset: 0; width: 100%; border: 0; background: var(--page); cursor: default; }
  .crash { height: 100%; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 20px; text-align: center; color: var(--text); } .crash h1 { margin: 0; font-size: 22px; font-weight: 600; } .crash p { margin: 0 0 8px; max-width: 380px; color: var(--muted); } .crash div { display: flex; gap: 8px; } .sb, .pb { min-height: 32px; padding: 0 14px; border: 0; border-radius: 8px; background: var(--ctl); } .pb { background: var(--acc); color: #fff; font-weight: 500; }
  .hl { position: absolute; z-index: 5; pointer-events: none; background: color-mix(in srgb, #3d8bff 24%, transparent); outline: 1px solid #3d8bff; } .hl span { position: absolute; left: 0; top: 100%; padding: 3px 7px; border-radius: 0 0 5px 5px; background: #1d1d1f; color: #fff; font: 11px/1.3 ui-monospace, Menlo, monospace; white-space: nowrap; } .hl em { color: #9ec5ff; font-style: normal; } .hint, .hst { position: absolute; z-index: 6; bottom: 0; left: 0; padding: 4px 10px; max-width: 70%; border-radius: 0 7px 0 0; background: var(--pop); box-shadow: 0 0 0 1px var(--edge); color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hint { left: 50%; bottom: 14px; transform: translateX(-50%); border-radius: 7px; color: var(--text); }
  .fnd { position: absolute; z-index: 8; right: 14px; top: 8px; height: 40px; display: flex; align-items: center; gap: 2px; padding: 0 7px; border-radius: 10px; background: var(--pop); box-shadow: 0 0 0 1px var(--edge), var(--shadow); } .fnd > div { display: flex; align-items: center; width: 240px; height: 28px; padding: 0 8px; border-radius: 7px; background: var(--ctl); } .fnd .no { background: #fde8e8; color: #b3261e; } [data-dark="true"] .fnd .no { background: #3a2225; color: #ff9a8f; } .fnd input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; } .fnd small { white-space: nowrap; font-variant-numeric: tabular-nums; } .compact .fnd { left: 8px; right: 8px; } .compact .fnd > div { flex: 1; width: auto; }
  .out { position: absolute; inset: 0; z-index: 58; } .pn { position: absolute; z-index: 60; width: 320px; max-height: 80%; overflow: auto; padding: 12px; border-radius: 12px; background: var(--pop); box-shadow: 0 0 0 1px var(--edge), var(--shadow); } .compact .pn { width: auto; } .ph { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; } .ph b { flex: 1; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pn p { margin: 4px 0 10px; color: var(--muted); } .pn .u { overflow-wrap: anywhere; } .pn h3 { margin: 10px 0 2px; font-size: 12px; font-weight: 600; } .in { width: 100%; min-height: 28px; padding: 4px 9px; border: 0; border-radius: 7px; background: var(--ctl); outline: 0; resize: none; } .in:focus { box-shadow: 0 0 0 1px var(--acc), 0 0 0 3px color-mix(in srgb, var(--acc) 18%, transparent); }
  .pr0 { width: 100%; min-height: 34px; display: flex; align-items: center; gap: 8px; } .pr0 > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .pr0 small { display: block; color: var(--muted); } .pr0 em { color: var(--muted); font-style: normal; } .pr0 select { height: 26px; border: 0; border-radius: 6px; background: var(--ctl); } .bt { padding: 0 6px; margin: 0 -6px; width: calc(100% + 12px); border: 0; border-radius: 6px; background: none; text-align: left; cursor: default; } .bt:hover:not(:disabled) { background: var(--hover); } .bt:disabled { color: var(--dis); } .sep { height: 1px; margin: 6px 0; background: var(--sep); } .ft { flex: none !important; padding: 5px 4px; border-radius: 4px; background: var(--ctl); font-size: 9px; }
  .pf { display: flex; justify-content: space-between; gap: 8px; margin-top: 10px; } .pf button:not(.sb):not(.pb), .lnk { border: 0; padding: 2px 0; background: none; font-weight: 500; cursor: default; } .pf button:not(.sb):not(.pb):hover:not(:disabled), .lnk:hover { text-decoration: underline; } .pf button:disabled { color: var(--dis); } .pf.r { justify-content: flex-end; } .rad { display: flex; align-items: center; gap: 8px; min-height: 28px; } .rad input { accent-color: var(--acc); }
  .tl { max-height: 320px; overflow: auto; margin: 8px -4px 0; } .tr { display: flex; align-items: center; border-radius: 6px; } .tr:hover { background: var(--hover); } .tr.on { background: var(--press); } .tr > button:first-child { flex: 1; min-width: 0; height: 32px; display: flex; align-items: center; gap: 9px; padding: 0 8px; border: 0; background: none; text-align: left; } .tr span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ib { flex: none; width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); } .ib:hover { background: var(--press); }
  .sw { flex: none; width: 32px; height: 18px; padding: 2px; border: 0; border-radius: 9px; background: var(--track); } .sw i { display: block; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform .1s; } .sw.on { background: var(--acc); } .sw.on i { transform: translateX(14px); }
  .toast { position: absolute; z-index: 70; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 9px 16px; border-radius: 10px; background: var(--pop); box-shadow: 0 0 0 1px var(--edge), var(--shadow); white-space: nowrap; max-width: 92%; overflow: hidden; text-overflow: ellipsis; }
  .compact .bar { height: 48px; gap: 0; padding: 0 4px; } .compact .tb, .compact .ab { width: 40px; height: 40px; } .compact .lb { height: 38px; margin-left: 2px; } .compact .fld { height: 38px; margin: 0 4px; } .compact .fld.sug { height: auto; margin-top: 5px; } .compact .fld.ed { position: absolute; left: 4px; right: 4px; top: 0; } .compact .fr { height: 38px; } .compact .fr input { font-size: 16px; } .compact .fi { width: 32px; height: 34px; } .compact .sg button { height: 42px; } .compact .tr > button:first-child, .compact .pr0 { min-height: 42px; } .compact .ib { width: 42px; height: 42px; } .compact .idle { font-size: 14px; }
  .mm :global(.wkm.sub) { position: static; box-shadow: none; max-width: none; padding-left: 14px; } .mm :global(.wkm) { max-height: 78%; overflow: auto !important; } .mm :global(.wkm-it) { min-height: 42px; font-size: 15px; } .mm :global(.wkm-rb) { height: 40px; min-width: 48px; } .mm :global(.wkm-k:not(.wkm-arr)) { display: none; }
  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } .win { transition: none; } }
</style>
