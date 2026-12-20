<!--
  Vivaldi 8, 2026: the Unified look (one surface, the theme's wallpaper behind every bar), six layouts,
  two-level tab stacks, tab tiling with a follower tab, the panel with bookmarks, notes, mail, calendar,
  feeds and web panels, page actions, quick commands (F2), a theme editor and the status bar.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field } from "$lib/catalog";
  import { display, normalize } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import DxTabs from "./DxTabs.svelte";
  import DxOmni from "./DxOmni.svelte";
  import DxPop from "./DxPop.svelte";
  import DxMenu from "./DxMenu.svelte";
  import DxCtx from "./DxCtx.svelte";
  import DxFind from "./DxFind.svelte";
  import DxCaption from "./DxCaption.svelte";
  import DxReader from "./DxReader.svelte";
  import DxSettings from "./DxSettings.svelte";
  import DxLists from "./DxLists.svelte";
  import DxMobile from "./DxMobile.svelte";
  import DxDial, { type Tile } from "./DxDial.svelte";
  import DxTiles from "./DxTiles.svelte";
  import DxCapture from "./DxCapture.svelte";
  import DxTabSearch from "./DxTabSearch.svelte";
  import DxWeb from "./DxWeb.svelte";
  import DxMail from "./DxMail.svelte";
  import DxCal from "./DxCal.svelte";
  import DxNotes from "./DxNotes.svelte";
  import VvFeeds from "./VvFeeds.svelte";
  import VvQuick, { type Cmd } from "./VvQuick.svelte";
  import { VV_THEMES, VV_FX, wallOf, type VvTheme } from "./vivaldi";
  import { Mail, Cal, Notes, iso, tx, type Folder } from "./office.svelte";
  import { Persist, WinState, Incognito, tidyTabs } from "./store.svelte";
  import { chromeKeys, internalOf, fav, siteColor, iceNews, download, hostOf, hash, tabTitle, gather, openBehind, loadIn, pageMenu, pageName, translateText, toggleFullscreen, SEP, type MItem, type SSection, type MAction, type Dl, type Ctx } from "./kit";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  const L = (ru: string, en: string) => sim.t(ru, en);
  const NAMES: Record<string, [string, string]> = { settings: ["Настройки", "Settings"], history: ["История", "History"], downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"], notes: ["Заметки", "Notes"], mail: ["Почта", "Mail"], calendar: ["Календарь", "Calendar"], feeds: ["Ленты", "Feeds"] };
  const KNOWN = Object.keys(NAMES);

  type Layout = "simple" | "classic" | "left" | "right" | "bottom" | "hide";
  // svelte-ignore state_referenced_locally
  const p = new Persist(sim, "prefs", {
    layout: "classic" as Layout, tabs: "top" as "top" | "bottom" | "left" | "right", panel: true, panelRight: false, status: true, bmBar: false, autohide: false, urlBottom: false,
    theme: "auto", own: null as VvTheme | null, accentPage: true, radius: 10, stack: "two" as "two" | "compact" | "accordion", follower: false, clock24: true, block: "ads" as "none" | "trackers" | "ads",
    fx: [] as string[], feeds: ["news", "born", "end"], web: ["wiki.ice/", "news.ice/"], start: "dial" as "dial" | "dash" | "bookmarks" | "history", widgets: ["date", "tasks", "feeds", "notes", "privacy"], blocked: 0,
  });
  // svelte-ignore state_referenced_locally
  const dial = new Persist<Tile[]>(sim, "dial", ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "wiki.ice/tree", "penguin.ice/", "wiki.ice/presto"].map((url) => ({ url })));
  // svelte-ignore state_referenced_locally
  const tasks = new Persist<{ id: number; text: string; done: boolean }[]>(sim, "tasks", [{ id: 1, text: L("Прочитать про Opera 12", "Read about Opera 12"), done: false }, { id: 2, text: L("Расписаться у Пингвина", "Sign Penguin's guestbook"), done: false }]);
  // svelte-ignore state_referenced_locally
  const dls = new Persist<Dl[]>(sim, "downloads", []);
  // svelte-ignore state_referenced_locally
  const priv = new Incognito(sim);
  const win = new WinState();
  // svelte-ignore state_referenced_locally
  tidyTabs(sim);
  // svelte-ignore state_referenced_locally
  const mail = new Mail(sim);
  // svelte-ignore state_referenced_locally
  const cal = new Cal(sim);
  // svelte-ignore state_referenced_locally
  const notes = new Notes(sim);

  let fly = $state<string | null>(null);
  let panel = $state<string | null>(null);
  let findOpen = $state(false);
  let quick = $state(false);
  let shoot = $state(false);
  let rest = $state(false);
  let ctx = $state<Ctx | null>(null);
  let reader = $state<{ id: number; url: string } | null>(null);
  let sel = $state<number[]>([]);
  let section = $state("appearance");
  let msheet = $state<string | null>(null);
  let edge = $state<string | null>(null);
  let trText = $state("");
  let folder = $state<Folder>("inbox");
  let task = $state("");
  let omni = $state<ReturnType<typeof DxOmni>>();
  let mobile = $state<ReturnType<typeof DxMobile>>();
  let q = $state("");

  const internal = $derived(internalOf(sim.url, KNOWN));
  $effect(() => { const n = internal; if (n?.startsWith("settings/")) section = n.slice(9); });
  const isNtp = $derived(sim.url === "newtab");
  const web = $derived(!!sim.page && sim.page.kind !== "newtab" && sim.page.kind !== "error" && !internal && !sim.url.startsWith("view-source:"));
  const readable = $derived(web && !sim.tab?.busy);
  const readerOn = $derived(!!reader && reader.id === sim.tab?.id && reader.url === sim.url);
  const fv = $derived(fav(sim.url, sim.lang));
  const blocked = $derived(web && p.v.block !== "none" ? (p.v.block === "ads" ? 4 : 2) + (hash(sim.url) % 5) : 0);
  const markHtml = $derived(mark(b, "v-mk"));

  // ---------- theme ----------
  const theme = $derived<VvTheme>(priv.on ? VV_THEMES.find((t) => t.id === "private")! : p.v.theme === "own" && p.v.own ? p.v.own : VV_THEMES.find((t) => t.id === p.v.theme) ?? VV_THEMES.find((t) => t.id === (sim.dark ? "dark" : "light"))!);
  const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
  const dark = $derived(lum(theme.bg) < 128);
  const accent = $derived((p.v.accentPage && !priv.on && siteColor(sim.url)) || theme.accent);
  const style = $derived(`--v-bg:${theme.bg};--k-ink:${theme.fg};--v-hl:${theme.hl};--v-ac:${accent};--v-ac-ink:${lum(accent) > 150 ? "#15151a" : "#fff"};--v-r:${p.v.radius}px;--v-wall:${wallOf(theme)}`);
  function editTheme(x: Partial<VvTheme>) { p.patch({ own: { ...theme, id: "own", ru: "Моя тема", en: "My theme", ...x }, theme: "own" }); }

  // ---------- layouts ----------
  const LAY = $derived<[Layout, string][]>([["simple", L("Простой", "Simple")], ["classic", L("Классический", "Classic")], ["left", L("Вкладки слева", "Vertical Left")], ["right", L("Вкладки справа", "Vertical Right")], ["bottom", L("Снизу", "Bottom")], ["hide", L("Автоскрытие", "Auto Hide")]]);
  function setLayout(l: Layout) {
    const base = { layout: l, tabs: "top" as const, panel: true, panelRight: false, status: true, autohide: false, urlBottom: false };
    p.patch({ simple: { ...base, panel: false, status: false }, classic: base, left: { ...base, tabs: "left" as const, panelRight: true }, right: { ...base, tabs: "right" as const }, bottom: { ...base, tabs: "bottom" as const, urlBottom: true }, hide: { ...base, autohide: true } }[l]);
    edge = null;
  }
  // Auto-hide: bars float over the page when the pointer comes to that edge of the window.
  function onmove(e: PointerEvent) {
    if (!p.v.autohide || compact) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const near = y < 10 ? "top" : y > r.height - 10 ? "bottom" : x < 10 ? "left" : x > r.width - 10 ? "right" : null;
    if (near) edge = near;
    else if (edge && !fly && !(e.target as Element).closest(".hid")) edge = null;
  }
  const hid = (side: string) => (p.v.autohide ? `hid h-${side}${edge === side || (fly && edge === side) ? " shown" : ""}` : "");

  // ---------- tab stacks ----------
  const COLORS = ["#e0503c", "#d98a00", "#3f9d57", "#2a86d1", "#8a5bd6", "#c8468f"];
  type Stack = { id: string; name: string; color: string; open: boolean };
  let stacks = $state<Stack[]>([]);
  let inSt = $state<Record<number, string>>({});
  const members = (id: string) => sim.tabs.flatMap((t, i) => (inSt[t.id] === id ? [i] : []));
  const stackOf = (i: number) => { const s = stacks.find((x) => x.id === inSt[sim.tabs[i]?.id]); return s && members(s.id).length > 1 ? s : null; };
  const last: Record<string, number> = {};
  $effect(() => { const t = sim.tab; if (t && inSt[t.id]) last[inSt[t.id]] = t.id; });
  // Two-level and compact stacks take one place on the main bar: the tab that was used last.
  const items = $derived.by(() => {
    if (p.v.stack === "accordion") return sim.tabs.map((_, i) => i);
    const seen = new Set<string>(), out: number[] = [];
    sim.tabs.forEach((_, i) => {
      const s = stackOf(i);
      if (!s) { out.push(i); return; }
      if (seen.has(s.id)) return;
      seen.add(s.id);
      const m = members(s.id);
      out.push(m.includes(sim.ti) ? sim.ti : m.find((k) => sim.tabs[k].id === last[s.id]) ?? m[0]);
    });
    return out;
  });
  const cur = $derived(stackOf(sim.ti));
  function stackUp(ids: number[], name = "") {
    const id = "s" + Date.now();
    stacks = [...stacks, { id, name, color: COLORS[stacks.length % COLORS.length], open: true }];
    inSt = { ...inSt, ...Object.fromEntries(ids.map((x) => [x, id])) };
    gather(sim, ids);
    sel = [];
    return id;
  }
  function stackByHost() {
    const by: Record<string, number[]> = {};
    for (const t of sim.tabs) { const h = hostOf(t.h[t.i] ?? ""); if (h && !inSt[t.id]) (by[h] ??= []).push(t.id); }
    for (const [h, ids] of Object.entries(by)) if (ids.length > 1) { stackUp(ids, h); }
  }
  const unstack = (id: string) => { inSt = Object.fromEntries(Object.entries(inSt).filter(([, v]) => v !== id)); stacks = stacks.filter((s) => s.id !== id); };
  function newInStack() { const s = cur; const id = openBehind(sim, "newtab"); const to = s?.id ?? stackUp([sim.tab.id, id]); inSt = { ...inSt, [id]: to }; gather(sim, members(to).map((i) => sim.tabs[i].id)); sim.switchTab(sim.tabs.findIndex((t) => t.id === id)); }
  function renameStack(s: Stack) { sim.prompt(L("Имя стопки", "Stack name"), s.name, (v) => (stacks = stacks.map((x) => (x.id === s.id ? { ...x, name: v.trim() } : x))), { title: L("Переименовать стопку", "Rename tab stack") }); }

  // ---------- tiling and the follower tab ----------
  let tile = $state<{ ids: number[]; layout: "cols" | "rows" | "grid" } | null>(null);
  let follow = $state<{ from: number; to: number } | null>(null);
  const tiled = $derived(!!tile && tile.ids.includes(sim.tab?.id));
  $effect(() => { const t = tile; if (!t) { follow = null; return; } const ids = t.ids.filter((id) => sim.tabs.some((x) => x.id === id)); untrack(() => { if (ids.length < 2) tile = null; else if (ids.length !== t.ids.length) tile = { ...t, ids }; if (follow && !(ids.includes(follow.from) && ids.includes(follow.to))) follow = null; }); });
  function tileUp(layout: "cols" | "rows" | "grid") {
    let ids = sel.length > 1 ? [...sel] : cur ? members(cur.id).map((i) => sim.tabs[i].id) : tiled && tile ? tile.ids : [sim.tab.id];
    if (ids.length < 2) { const i = sim.ti + 1 < sim.tabs.length ? sim.ti + 1 : sim.ti - 1; ids = i >= 0 && sim.tabs[i] ? [sim.tab.id, sim.tabs[i].id] : [sim.tab.id, openBehind(sim, "wiki.ice/tree")]; }
    if (!ids.includes(sim.tab.id)) sim.switchTab(sim.tabs.findIndex((t) => t.id === ids[0]));
    tile = { ids: ids.slice(0, 9), layout };
    sel = []; fly = null;
  }
  function untile() { tile = null; fly = null; }
  function openFollower(href: string) {
    const from = sim.tab.id;
    if (follow && follow.from === from) { loadIn(sim, follow.to, href); return; }
    const to = openBehind(sim, href);
    tile = { ids: [from, to], layout: "cols" };
    follow = { from, to };
  }
  const route = (id: number, href: string) => { if (follow?.from !== id) return false; loadIn(sim, follow.to, href); return true; };

  // ---------- actions ----------
  function closeAll() {
    const was = !!fly || findOpen || quick || !!msheet || shoot || !!ctx || rest || !!mobile?.closeAll();
    fly = null; msheet = null; quick = false; shoot = false; ctx = null; rest = false;
    if (findOpen) { findOpen = false; sim.find = null; }
    return was;
  }
  function openFind() { closeAll(); findOpen = true; }
  function openInternal(n: string) { fly = null; msheet = null; if (isNtp || internal) sim.go("about:" + n); else sim.newTab("about:" + n); }
  function side(id: string) { if (compact) { msheet = id; return; } if (!p.v.panel) p.patch({ panel: true }); panel = panel === id ? null : id; }
  function addDl(d: Dl) { dls.v = [...dls.v, d]; if (compact) msheet = "downloads"; else { panel = "downloads"; p.patch({ panel: true }); } }
  function save() { const d = download(sim); if (d) addDl(d); }
  function translate() { sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru"); }
  function toggleReader() { reader = readerOn ? null : { id: sim.tab.id, url: sim.url }; }
  function toggleFx(k: string) { p.patch({ fx: p.v.fx.includes(k) ? p.v.fx.filter((x) => x !== k) : [...p.v.fx, k] }); }
  function addWeb(u: string) { const n = normalize(u); if (!n || n.startsWith("search.ice/?")) { sim.alert(L("Введите адрес сайта, например test.ice", "Enter a site address, for example test.ice"), { icon: "warn", title: L("Веб-панель", "Web panel") }); return; } if (!p.v.web.includes(n)) p.patch({ web: [...p.v.web, n] }); panel = "web:" + n; if (compact) msheet = panel; }
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; untrack(() => { if (pg && pg !== seen && !sim.tab?.busy) { seen = pg; if (blocked) p.patch({ blocked: p.v.blocked + blocked }); } }); });
  function pickTab(i: number, e: MouseEvent) {
    const id = sim.tabs[i].id;
    if (e.ctrlKey || e.metaKey) { const base = sel.length ? sel : [sim.tab.id]; sel = base.includes(id) ? base.filter((x) => x !== id) : [...base, id]; return true; }
    if (e.shiftKey) { sel = sim.tabs.slice(Math.min(sim.ti, i), Math.max(sim.ti, i) + 1).map((t) => t.id); return true; }
    sel = [];
    return false;
  }
  function tabItems(i: number): MItem[] {
    const t = sim.tabs[i], s = stackOf(i), many = sel.length > 1 && sel.includes(t.id) ? sel : null, pair = many ?? (t.id === sim.tab.id ? [t.id, sim.tabs[i + 1]?.id ?? sim.tabs[i - 1]?.id].filter(Boolean) as number[] : [sim.tab.id, t.id]);
    return [
      { icon: "plus", label: L("Новая вкладка в стопке", "New tab in stack"), act: () => { sim.switchTab(i); newInStack(); } },
      { icon: "copy", label: L("Дублировать вкладку", "Clone tab"), act: () => sim.duplicateTab(i) },
      { icon: "push-pin", label: t.pinned ? L("Открепить вкладку", "Unpin tab") : L("Закрепить вкладку", "Pin tab"), act: () => { t.pinned = !t.pinned; } },
      { icon: "speaker-slash", label: t.muted ? L("Включить звук", "Unmute tab") : L("Отключить звук", "Mute tab"), act: () => { t.muted = !t.muted; } },
      SEP,
      { icon: "stack", label: many ? L(`Сложить в стопку (${many.length})`, `Stack ${many.length} tabs`) : L("Сложить две вкладки в стопку", "Stack two tabs"), act: () => stackUp(pair), disabled: pair.length < 2 },
      { icon: "tree-structure", label: L("Сложить по сайтам", "Stack tabs by host"), act: stackByHost, disabled: sim.tabs.length < 2 },
      ...(s ? [{ icon: "pencil-simple", label: L("Переименовать стопку", "Rename tab stack"), act: () => renameStack(s) }, { icon: "minus-circle", label: L("Разобрать стопку", "Ungroup tab stack"), act: () => unstack(s.id) }] : []),
      { icon: "squares-four", label: L("Плитка", "Tile tabs"), items: [["cols", "columns", L("По вертикали", "Vertically")], ["rows", "rows", L("По горизонтали", "Horizontally")], ["grid", "squares-four", L("Сеткой", "To grid")]].map(([k, icon, label]) => ({ icon, label, act: () => { sel = pair; tileUp(k as "cols"); } })) },
      SEP,
      { icon: "x", label: many ? L(`Закрыть вкладки (${many.length})`, `Close ${many.length} tabs`) : L("Закрыть вкладку", "Close tab"), key: "Ctrl+W", act: () => { for (const id of many ?? [t.id]) sim.closeTab(sim.tabs.findIndex((x) => x.id === id)); sel = []; } },
      { label: L("Закрыть другие вкладки", "Close other tabs"), disabled: sim.tabs.length < 2, act: () => { for (const id of sim.tabs.map((x) => x.id)) if (id !== t.id) sim.closeTab(sim.tabs.findIndex((x) => x.id === id)); } },
      { icon: "arrow-counter-clockwise", label: L("Открыть закрытую вкладку", "Reopen closed tab"), key: "Ctrl+Shift+T", act: () => sim.reopenClosed(), disabled: !sim.closed.length },
    ];
  }
  function pageCtx(e: MouseEvent) {
    if (!web || readerOn || !(e.target as Element).closest(".pr")) return;
    e.preventDefault();
    ctx = pageMenu(sim, e, {
      save,
      link: (href) => [{ icon: "columns", label: L("Открыть в вкладке-спутнике", "Open Link as Tiled Follower Tab"), act: () => openFollower(href) }, { icon: "stack", label: L("Открыть в стопке", "Open link in tab stack"), act: () => { const c = sim.tab.id, id = openBehind(sim, href); if (inSt[c] && cur) inSt = { ...inSt, [id]: inSt[c] }; else stackUp([c, id]); } }, { icon: "sidebar", label: L("Открыть в веб-панели", "Open link in web panel"), act: () => addWeb(href) }],
      sel: (text) => [{ icon: "note-pencil", label: L("Добавить в заметку", "Copy to note"), act: () => { notes.add(text, sim.url); if (panel !== "notes") side("notes"); } }, { icon: "translate", label: L("Перевести выделенное", "Translate selection"), act: () => { trText = text; if (panel !== "translate") side("translate"); } }],
      page: [{ icon: "camera", label: L("Захват", "Capture"), act: () => { shoot = true; } }, { icon: "book-open-text", label: L("Режим чтения", "Reader View"), act: toggleReader }, { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести страницу", "Translate page"), act: translate }],
    });
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = chromeKeys(sim, {
    find: openFind, focusUrl: () => { if (compact) mobile?.focusUrl(); else { if (p.v.autohide) edge = p.v.urlBottom ? "bottom" : "top"; requestAnimationFrame(() => omni?.focus()); } },
    history: () => side("history"), downloads: () => side("downloads"), bookmarks: () => side("bookmarks"), priv: () => priv.enter(), save, escape: closeAll,
    extra: (e, typing) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "F2" || (mod && e.key === "e")) { quick = !quick; return true; }
      if (e.key === "F4" && !mod) { p.patch({ panel: !p.v.panel }); return true; }
      if (mod && e.key === "F11") { p.patch({ autohide: !p.v.autohide }); return true; }
      if (mod && e.key === ".") { rest = !rest; return true; }
      if (mod && ["F7", "F8", "F9"].includes(e.key)) { tileUp(({ F7: "grid", F8: "cols", F9: "rows" } as const)[e.key as "F7"]); return true; }
      if (!typing && !mod && e.key === "1" && e.altKey) { sim.switchTab(0); return true; }
      return false;
    },
  });
  const bind = (k: string) => ({ get: () => fly === k, set: (v: boolean) => { fly = v ? k : fly === k ? null : fly; } });
  const bMenu = bind("menu"), bTabs = bind("tabs"), bShield = bind("shield"), bFx = bind("fx"), bTile = bind("tile"), bClock = bind("clock"), bLay = bind("layout");
  const flip = (k: string) => (fly = fly === k ? null : k);

  // ---------- panel, menu, settings, commands ----------
  const PANELS = $derived([["bookmarks", "bookmark-simple", L("Закладки", "Bookmarks")], ["mail", "envelope-simple", L("Почта", "Mail")], ["calendar", "calendar-blank", L("Календарь", "Calendar")], ["feeds", "rss", L("Ленты", "Feeds")], ["notes", "note", L("Заметки", "Notes")], ["windows", "browsers", L("Окна и вкладки", "Windows")], ["downloads", "download-simple", L("Загрузки", "Downloads")], ["history", "clock-counter-clockwise", L("История", "History")], ["translate", "translate", L("Перевод", "Translate")]] as [string, string, string][]);
  const tileItems = $derived<MItem[]>([
    { icon: "columns", label: L("Плитка по вертикали", "Tile vertically"), key: "Ctrl+F8", act: () => tileUp("cols"), checked: tiled && tile?.layout === "cols" },
    { icon: "rows", label: L("Плитка по горизонтали", "Tile horizontally"), key: "Ctrl+F9", act: () => tileUp("rows"), checked: tiled && tile?.layout === "rows" },
    { icon: "squares-four", label: L("Плитка сеткой", "Tile to grid"), key: "Ctrl+F7", act: () => tileUp("grid"), checked: tiled && tile?.layout === "grid" },
    SEP, { icon: "x", label: L("Убрать плитку", "Untile tabs"), act: untile, disabled: !tiled },
  ]);
  const layItems = $derived<MItem[]>(LAY.map(([k, label]) => ({ label, checked: p.v.layout === k, act: () => setLayout(k) })));
  const menu = $derived<MItem[]>([
    { label: L("Файл", "File"), items: [
      { icon: "plus", label: L("Новая вкладка", "New tab"), key: "Ctrl+T", act: () => sim.newTab() }, { icon: "stack", label: L("Новая вкладка в стопке", "New tab in stack"), act: newInStack },
      { icon: "detective", label: priv.on ? L("Закрыть приватное окно", "Close private window") : L("Новое приватное окно", "New private window"), key: "Ctrl+Shift+N", act: () => (priv.on ? priv.exit() : priv.enter()) }, SEP,
      { icon: "floppy-disk", label: L("Сохранить страницу", "Save page as"), key: "Ctrl+S", act: save, disabled: !readable }, { icon: "printer", label: L("Печать", "Print"), key: "Ctrl+P", act: () => printPage(sim) }, SEP, { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() } ] },
    { label: L("Правка", "Edit"), items: [{ icon: "selection-all", label: L("Выделить всё", "Select all"), key: "Ctrl+A", act: () => sim.selectAll(), disabled: !web }, { icon: "magnifying-glass", label: L("Найти на странице", "Find in page"), key: "Ctrl+F", act: openFind }, { icon: "note-pencil", label: L("Новая заметка", "New note"), act: () => { notes.add(); if (panel !== "notes") side("notes"); } }] },
    { label: L("Вид", "View"), items: [{ zoom: true, label: L("Масштаб", "Zoom") }, SEP, { label: L("Макет", "Layout"), items: layItems }, { label: L("Панель", "Show panel"), key: "F4", checked: p.v.panel, act: () => p.patch({ panel: !p.v.panel }) }, { label: L("Строка состояния", "Show status bar"), checked: p.v.status, act: () => p.patch({ status: !p.v.status }) }, { label: L("Панель закладок", "Show bookmark bar"), checked: p.v.bmBar, act: () => p.patch({ bmBar: !p.v.bmBar }) }, { label: L("Автоскрытие интерфейса", "UI Auto-hide"), key: "Ctrl+F11", checked: p.v.autohide, act: () => p.patch({ autohide: !p.v.autohide }) }, SEP, { icon: "corners-out", label: L("Во весь экран", "Full screen"), act: toggleFullscreen }] },
    { label: L("Закладки", "Bookmarks"), items: [{ icon: "bookmark-simple", label: sim.isBookmarked() ? L("Убрать закладку", "Remove bookmark") : L("Создать закладку", "Create bookmark"), key: "Ctrl+D", act: () => sim.toggleBookmark(), disabled: !web }, { icon: "list", label: L("Менеджер закладок", "Bookmark manager"), act: () => openInternal("bookmarks") }, SEP, ...sim.bookmarks.slice(0, 10).map((m) => ({ icon: "globe", label: m.title, act: () => sim.go(m.url) }))] },
    { label: L("Почта", "Mail"), items: [{ icon: "envelope-simple", label: L("Открыть почту", "Open Mail"), act: () => openInternal("mail") }, { icon: "arrows-clockwise", label: L("Проверить почту", "Check mail"), act: () => { if (panel !== "mail") side("mail"); mail.check(); } }, { icon: "calendar-blank", label: L("Календарь", "Calendar"), act: () => openInternal("calendar") }, { icon: "rss", label: L("Ленты", "Feeds"), act: () => openInternal("feeds") }] },
    { label: L("Инструменты", "Tools"), items: [{ icon: "command", label: L("Быстрые команды", "Quick Commands"), key: "F2", act: () => { quick = true; } }, { icon: "camera", label: L("Захват страницы", "Capture page"), act: () => { shoot = true; }, disabled: !web }, { icon: "book-open-text", label: L("Режим чтения", "Reader View"), act: toggleReader, disabled: !readable && !readerOn }, { icon: "pause", label: L("Перерыв", "Break Mode"), key: "Ctrl+.", act: () => { rest = true; } }, SEP, { icon: "clock-counter-clockwise", label: L("История", "History"), key: "Ctrl+H", act: () => openInternal("history") }, { icon: "download-simple", label: L("Загрузки", "Downloads"), key: "Ctrl+J", act: () => openInternal("downloads") }, { icon: "note", label: L("Заметки", "Notes manager"), act: () => openInternal("notes") }, SEP, { icon: "gear-six", label: L("Настройки", "Settings"), key: "Ctrl+F12", act: () => openInternal("settings") }] },
    { label: L("Окно", "Window"), items: [...tileItems, SEP, { icon: "tree-structure", label: L("Сложить вкладки по сайтам", "Stack tabs by host"), act: stackByHost, disabled: sim.tabs.length < 2 }, { icon: "arrow-counter-clockwise", label: L("Открыть закрытую вкладку", "Reopen closed tab"), act: () => sim.reopenClosed(), disabled: !sim.closed.length }] },
    { label: L("Справка", "Help"), items: [{ icon: "info", label: L("О Vivaldi", "About Vivaldi"), act: () => openInternal("settings/about") }, { icon: "book-open", label: L("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/vivaldi") }, { icon: "iceberg", label: L("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);
  const flat = (its: MItem[], pre = ""): Cmd[] => its.flatMap((i) => (i.items ? flat(i.items, i.label + ": ") : i.act && !i.disabled ? [{ icon: i.icon ?? (i.checked ? "check" : "command"), label: pre + i.label, key: i.key, act: i.act }] : []));
  const themeOpts = $derived([{ v: "auto", label: L("Как в системе", "Follow system"), preview: "linear-gradient(135deg,#f3f2f4 50%,#26262c 50%)" }, ...VV_THEMES.filter((t) => t.id !== "private").map((t) => ({ v: t.id, label: L(t.ru, t.en), preview: wallOf(t) })), ...(p.v.own ? [{ v: "own", label: L("Моя тема", "My theme"), preview: wallOf(p.v.own) }] : [])]);
  const sections = $derived<SSection[]>([
    { id: "appearance", label: L("Внешний вид", "Appearance"), icon: "browser", rows: [
      { kind: "choice", style: "cards", label: L("Макет", "Layout"), get: () => p.v.layout, set: (v) => setLayout(v as Layout), options: LAY.map(([v, label]) => ({ v, label, preview: ({ simple: "linear-gradient(#c9ccd6 22%,#fff 22%)", classic: "linear-gradient(90deg,#aab0c0 10%,transparent 10%),linear-gradient(#c9ccd6 26%,#fff 26% 92%,#c9ccd6 92%)", left: "linear-gradient(90deg,#aab0c0 26%,#fff 26% 92%,#c9ccd6 92%)", right: "linear-gradient(90deg,#c9ccd6 8%,#fff 8% 74%,#aab0c0 74%)", bottom: "linear-gradient(#fff 74%,#c9ccd6 74%)", hide: "#fff" })[v] })) },
      { kind: "toggle", label: L("Панель", "Show panel"), get: () => p.v.panel, set: (v) => p.patch({ panel: v }) }, { kind: "toggle", label: L("Панель справа", "Panel on the right"), get: () => p.v.panelRight, set: (v) => p.patch({ panelRight: v }) },
      { kind: "toggle", label: L("Строка состояния", "Show status bar"), get: () => p.v.status, set: (v) => p.patch({ status: v }) }, { kind: "toggle", label: L("Панель закладок", "Show bookmark bar"), get: () => p.v.bmBar, set: (v) => p.patch({ bmBar: v }) },
      { kind: "toggle", label: L("Автоскрытие интерфейса", "UI Auto-hide"), desc: L("Панели появляются, когда указатель подходит к краю окна", "Bars appear when the pointer reaches an edge of the window"), get: () => p.v.autohide, set: (v) => p.patch({ autohide: v }) },
      { kind: "choice", style: "select", label: L("Язык интерфейса", "User interface language"), get: () => prefs.lang, set: (v) => prefs.setLang(v as "ru" | "en"), options: [{ v: "ru", label: "Русский" }, { v: "en", label: "English" }] } ] },
    { id: "themes", label: L("Темы", "Themes"), icon: "palette", rows: [
      { kind: "choice", style: "cards", label: L("Библиотека", "Library"), get: () => p.v.theme, set: (v) => p.patch({ theme: v }), options: themeOpts },
      { kind: "color", label: L("Фон", "Background"), desc: L("Изменение цвета создаёт вашу тему", "Changing a colour makes your own theme"), get: () => theme.bg, set: (v) => editTheme({ bg: v, wall: "" }) }, { kind: "color", label: L("Текст", "Foreground"), get: () => theme.fg, set: (v) => editTheme({ fg: v }) }, { kind: "color", label: L("Выделение", "Highlight"), get: () => theme.hl, set: (v) => editTheme({ hl: v }) }, { kind: "color", label: L("Акцент", "Accent"), get: () => theme.accent, set: (v) => { editTheme({ accent: v }); p.patch({ accentPage: false }); } },
      { kind: "toggle", label: L("Акцент от страницы", "Accent from page"), desc: L("Цвет активной вкладки берётся у открытого сайта", "The active tab takes the colour of the open site"), get: () => p.v.accentPage, set: (v) => p.patch({ accentPage: v }) },
      { kind: "range", label: L("Скругление углов", "Corner rounding"), min: 0, max: 16, step: 1, get: () => p.v.radius, set: (v) => p.patch({ radius: v }), fmt: (v) => v + " px" } ] },
    { id: "tabs", label: L("Вкладки", "Tabs"), icon: "tabs", rows: [
      { kind: "choice", label: L("Положение панели вкладок", "Tab bar position"), get: () => p.v.tabs, set: (v) => p.patch({ tabs: v as "top" }), options: [{ v: "top", label: L("Сверху", "Top") }, { v: "left", label: L("Слева", "Left") }, { v: "right", label: L("Справа", "Right") }, { v: "bottom", label: L("Снизу", "Bottom") }] },
      { kind: "choice", label: L("Стопки вкладок", "Tab stacking"), get: () => p.v.stack, set: (v) => p.patch({ stack: v as "two" }), options: [{ v: "two", label: L("Двухуровневые", "Two-level") }, { v: "compact", label: L("Компактные", "Compact") }, { v: "accordion", label: L("Гармошка", "Accordion") }] },
      { kind: "button", label: L("Сложить по сайтам", "Stack by host"), button: L("Сложить", "Stack"), act: stackByHost } ] },
    { id: "start", label: L("Стартовая страница", "Start page"), icon: "house-simple", rows: [{ kind: "choice", style: "select", label: L("Открывать", "Open with"), get: () => p.v.start, set: (v) => p.patch({ start: v as "dial" }), options: [{ v: "dial", label: L("Экспресс-панель", "Speed Dial") }, { v: "dash", label: L("Сводка", "Dashboard") }, { v: "bookmarks", label: L("Закладки", "Bookmarks") }, { v: "history", label: L("История", "History") }] }] },
    { id: "privacy", label: L("Конфиденциальность", "Privacy and Security"), icon: "shield-check", rows: [
      { kind: "choice", label: L("Блокировка трекеров и рекламы", "Tracker and ad blocking"), get: () => p.v.block, set: (v) => p.patch({ block: v as "ads" }), options: [{ v: "none", label: L("Не блокировать", "No blocking") }, { v: "trackers", label: L("Блокировать трекеры", "Block trackers") }, { v: "ads", label: L("Блокировать трекеры и рекламу", "Block trackers and ads") }] },
      { kind: "button", label: L("Данные браузера", "Browsing data"), desc: L(`В истории записей: ${sim.visits.length}`, `${sim.visits.length} items in history`), button: L("Удалить", "Delete"), act: () => sim.confirm(L("Удалить историю?", "Delete browsing history?"), () => (sim.visits = []), { title: L("Удалить данные", "Delete browsing data") }) } ] },
    { id: "webpages", label: L("Веб-страницы", "Webpages"), icon: "globe", rows: [{ kind: "range", label: L("Масштаб страниц", "Default page zoom"), min: 0.5, max: 2, step: 0.1, get: () => sim.zoom, set: (v) => sim.setZoom(v), fmt: (v) => Math.round(v * 100) + "%" }, { kind: "toggle", label: L("Загружать картинки", "Load images"), get: () => sim.caps.img === 1, set: (v) => sim.setCap("img", v) }] },
    { id: "about", label: L("О Vivaldi", "About Vivaldi"), icon: "info", rows: [{ kind: "info", label: "Vivaldi", desc: `${L("Движок", "Engine")}: ${field(b, "eng", sim.lang)}. ${L("Создатель", "Made by")}: ${field(b, "by", sim.lang)}.` }, { kind: "button", label: L("Статья в энциклопедии", "Encyclopedia article"), button: L("Открыть", "Open"), act: () => sim.go("wiki.ice/vivaldi") }, { kind: "button", label: L("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: L("Показать", "Show"), act: () => sim.info() }] },
  ]);
  const cmds = $derived<Cmd[]>([
    ...sim.tabs.map((t, i) => ({ icon: "browser", label: L("Вкладка: ", "Tab: ") + tabTitle(sim, i, NAMES), act: () => sim.switchTab(i) })), ...flat(menu),
    ...PANELS.map(([k, icon, label]) => ({ icon, label: L("Панель: ", "Panel: ") + label, act: () => side(k) })), ...VV_FX.map(([k, ru, en]) => ({ icon: "code-simple", label: L("Действие со страницей: ", "Page action: ") + L(ru, en), act: () => toggleFx(k) })),
    ...sim.bookmarks.map((m) => ({ icon: "bookmark-simple", label: m.title, key: display(m.url, true), act: () => sim.go(m.url) })), ...[...sim.visits].reverse().slice(0, 20).map((v) => ({ icon: "clock-counter-clockwise", label: v.title, key: display(v.url, true), act: () => sim.go(v.url) })),
  ]);
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 1000); return () => clearInterval(id); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  let timer = $state<{ left: number; on: boolean }>({ left: 300, on: false });
  $effect(() => { now; untrack(() => { if (timer.on) { if (timer.left > 0) timer.left--; if (timer.left === 0) { timer.on = false; sim.sound("done"); sim.alert(L("Время вышло.", "Time is up."), { title: L("Таймер", "Countdown") }); timer.left = 300; } } }); });
  const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  function search(e: Event) { e.preventDefault(); const t = q.trim(); if (t) { q = ""; sim.go(t); } }
  const WID = $derived([["date", L("Дата и события", "Date and events")], ["tasks", L("Задачи", "Tasks")], ["feeds", L("Ленты", "Feeds")], ["notes", L("Заметки", "Notes")], ["privacy", L("Приватность", "Privacy statistics")], ["top", L("Частые сайты", "Top sites")], ["mail", L("Почта", "Mail")]] as [string, string][]);
  const tops = $derived([...sim.visits].reverse().slice(0, 6));
  const tr = $derived(translateText(sim, trText));

  const mobileBar = $derived<MAction[]>([
    { icon: "sidebar-simple", label: L("Панели", "Panels"), act: () => { msheet = "panels"; } }, { icon: "arrow-left", label: L("Назад", "Back"), act: () => sim.back(), disabled: !sim.canBack }, { icon: "magnifying-glass", label: L("Быстрые команды", "Quick Commands"), act: () => { quick = true; } }, { icon: "arrow-right", label: L("Вперёд", "Forward"), act: () => sim.fwd(), disabled: !sim.canFwd }, { icon: "tabs", label: L("Вкладки", "Tabs"), kind: "tabs" }, { icon: "list", label: L("Меню", "Menu"), kind: "menu" },
  ]);
  const mobileMenu = $derived<MAction[]>([
    ...PANELS.filter((x) => x[0] !== "windows").map(([k, icon, label]) => ({ icon, label, act: () => side(k), badge: k === "mail" ? mail.unread : undefined })),
    { icon: sim.isBookmarked() ? "check" : "plus-circle", label: L("В закладки", "Bookmark"), act: () => sim.toggleBookmark(), disabled: !readable, on: sim.isBookmarked() }, { icon: "magnifying-glass", label: L("Найти", "Find in page"), act: openFind, disabled: !readable }, { icon: "book-open-text", label: L("Чтение", "Reader View"), act: toggleReader, disabled: !readable && !readerOn, on: readerOn },
    { icon: "code-simple", label: L("Действия", "Page Actions"), act: () => { msheet = "fx"; }, on: p.v.fx.length > 0 }, { icon: "camera", label: L("Захват", "Capture"), act: () => { shoot = true; }, disabled: !web }, { icon: "detective", label: priv.on ? L("Выйти", "Leave private") : L("Приватно", "Private tab"), act: () => (priv.on ? priv.exit() : priv.enter()), on: priv.on }, { icon: "palette", label: L("Темы", "Themes"), act: () => openInternal("settings/themes") }, { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") }, { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const vert = $derived(p.v.tabs === "left" || p.v.tabs === "right");
  const fxCls = $derived(p.v.fx.map((k) => "fx-" + k).join(" "));
</script>

<div class="vv dx" class:dark class:compact class:auto={p.v.autohide} {style}>
  {#if compact}
    <DxMobile bind:this={mobile} {sim} scheme="vivaldi" internals={NAMES} placeholder={L("Поиск или адрес", "Search or enter an address")} page={pageArea} bar={mobileBar} menu={mobileMenu} sheet={sheetBody} sheetOpen={!!msheet} onsheetclose={() => (msheet = null)}>
      {#snippet urlLead()}<span class="m-lead">{#if priv.on}<Icon name="detective" />{:else if fv}<span class="fl" style:background={fv.color}>{fv.letter}</span>{:else}<Icon name="magnifying-glass" />{/if}</span>{/snippet}
      {#snippet urlTrail()}{#if blocked}<button type="button" class="m-sh" aria-label={L("Блокировка", "Blocker")} onclick={() => (msheet = "shield")}><Icon name="shield-check" /><i>{blocked}</i></button>{/if}{/snippet}
    </DxMobile>
    {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} class="m-find" />{/if}
  {:else}
    <div class="win" role="presentation" onpointermove={onmove}>
      <div class="{hid('top')} tops">
        <header class="tb" class:novert={vert} role="presentation" ondblclick={(e) => { if (!(e.target as HTMLElement).closest("button, .tab")) win.toggleMax(); }}>
          <DxPop bind:open={bMenu.get, bMenu.set} align="left" label={L("Меню Vivaldi", "Vivaldi menu")}>
            {#snippet trigger()}<button class="vbtn" class:act={fly === "menu"} aria-label={L("Меню Vivaldi", "Vivaldi menu")} title={L("Меню Vivaldi", "Vivaldi menu")} onclick={() => flip("menu")}>{@html markHtml}</button>{/snippet}
            <DxMenu items={menu} {sim} side="right" onclose={() => (fly = null)} class="v-menu" />
          </DxPop>
          {#if p.v.tabs === "top"}{@render strip(false)}{:else}<span class="ttl">{tabTitle(sim, sim.ti, NAMES)}</span>{/if}
          {@render tabBtn()}
          <DxCaption {sim} {win} onclose={() => (priv.on ? priv.exit() : sim.exit())} />
        </header>
        {#if p.v.tabs === "top"}{@render second()}{/if}
        {#if !p.v.urlBottom}{@render toolbar()}{/if}
      </div>
      <div class="mid">
        {#if p.v.tabs === "left"}<aside class="vt {hid('left')}">{@render strip(true)}</aside>{/if}
        {#if p.v.panel && !p.v.panelRight}{@render rail("left")}{/if}
        <div class="content {fxCls}" role="presentation" oncontextmenu={pageCtx}>
          {#if tiled && tile}<DxTiles {sim} names={NAMES} ids={tile.ids} layout={tile.layout} area={pageArea} {special} {route} onclose={(id) => { const ids = tile!.ids.filter((x) => x !== id); if (sim.tab.id === id) sim.switchTab(sim.tabs.findIndex((t) => t.id === ids[0])); tile = ids.length > 1 ? { ...tile!, ids } : null; }}>{#snippet head(i)}{#if follow && sim.tabs[i].id === follow.to}<button class="fol" title={L("Ссылки из соседней вкладки открываются здесь. Отключить", "Links from the other tab open here. Turn off")} aria-label={L("Отключить вкладку-спутник", "Stop following")} onclick={() => (follow = null)}><Icon name="link" />{L("Спутник", "Follower")}</button>{:else if !follow && tile!.ids.length === 2 && sim.tabs[i].id !== sim.tab.id}<button class="fol" aria-label={L("Сделать вкладкой-спутником", "Make this the follower tab")} title={L("Сделать вкладкой-спутником", "Make this the follower tab")} onclick={() => (follow = { from: sim.tab.id, to: sim.tabs[i].id })}><Icon name="link-simple" /></button>{/if}{/snippet}</DxTiles>{:else}{@render pageArea()}{/if}
          {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} />{/if}
        </div>
        {#if p.v.panel && p.v.panelRight}{@render rail("right")}{/if}
        {#if p.v.tabs === "right"}<aside class="vt {hid('right')}">{@render strip(true)}</aside>{/if}
      </div>
      <div class="{hid('bottom')} bots">
        {#if p.v.urlBottom}{@render toolbar()}{/if}
        {#if p.v.tabs === "bottom"}<div class="tb bt">{@render strip(false)}</div>{@render second()}{/if}
        {#if p.v.status}
          <footer class="stb">
            <button class="s-b" class:on={p.v.panel} aria-pressed={p.v.panel} aria-label={L("Показать или скрыть панель", "Toggle panel")} title={L("Панель (F4)", "Panel (F4)")} onclick={() => p.patch({ panel: !p.v.panel })}><Icon name="sidebar-simple" /></button>
            <DxPop bind:open={bLay.get, bLay.set} align="left" up label={L("Макет", "Layout")}>{#snippet trigger()}<button class="s-b" aria-label={L("Макет окна", "Window layout")} title={L("Макет окна", "Window layout")} onclick={() => flip("layout")}><Icon name="layout" /></button>{/snippet}<DxMenu items={[{ head: true, label: L("Макет", "Layout") }, ...layItems]} {sim} onclose={() => (fly = null)} /></DxPop>
            <button class="s-b" class:on={p.v.autohide} aria-pressed={p.v.autohide} aria-label={L("Автоскрытие интерфейса", "UI Auto-hide")} title={L("Автоскрытие интерфейса (Ctrl+F11)", "UI Auto-hide (Ctrl+F11)")} onclick={() => p.patch({ autohide: !p.v.autohide })}><Icon name="arrows-out" /></button>
            <span class="s-t">{sim.status || (sim.tab?.busy ? L("Загрузка", "Loading") + ` ${Math.round(sim.tab.progress * 100)}%` : "")}</span>
            <button class="s-b" class:on={rest} aria-label={L("Перерыв", "Break Mode")} title={L("Перерыв (Ctrl+.)", "Break Mode (Ctrl+.)")} onclick={() => (rest = true)}><Icon name="pause" /></button>
            <button class="s-b" disabled={!web} aria-label={L("Захват страницы", "Capture page")} title={L("Захват страницы", "Capture page")} onclick={() => (shoot = !shoot)}><Icon name="camera" /></button>
            <DxPop bind:open={bTile.get, bTile.set} up label={L("Плитка вкладок", "Tab tiling")}>{#snippet trigger()}<button class="s-b" class:on={tiled} aria-label={L("Плитка вкладок", "Tab tiling")} title={L("Плитка вкладок", "Tab tiling")} onclick={() => flip("tile")}><Icon name="squares-four" /></button>{/snippet}<DxMenu items={tileItems} {sim} onclose={() => (fly = null)} /></DxPop>
            <button class="s-b" class:on={sim.caps.img !== 1} aria-label={sim.caps.img === 1 ? L("Скрыть картинки", "Hide images") : L("Показать картинки", "Show images")} title={L("Картинки", "Images")} onclick={() => sim.setCap("img", sim.caps.img !== 1)}><Icon name="image" /></button>
            <DxPop bind:open={bFx.get, bFx.set} up label={L("Действия со страницей", "Page Actions")}>{#snippet trigger()}<button class="s-b" class:on={p.v.fx.length > 0} aria-label={L("Действия со страницей", "Page Actions")} title={L("Действия со страницей", "Page Actions")} onclick={() => flip("fx")}><Icon name="code-simple" /></button>{/snippet}{@render fxBody()}</DxPop>
            <span class="zm"><button class="s-b" aria-label={L("Сбросить масштаб", "Reset zoom")} disabled={sim.zoom === 1} onclick={() => sim.setZoom(1)}>{L("Сброс", "Reset")}</button><input type="range" min="0.5" max="2" step="0.1" value={sim.zoom} oninput={(e) => sim.setZoom(+e.currentTarget.value)} aria-label={L("Масштаб страницы", "Page zoom")} /><output>{Math.round(sim.zoom * 100)}%</output></span>
            <DxPop bind:open={bClock.get, bClock.set} up label={L("Часы", "Clock")}>{#snippet trigger()}<button class="s-b clk" aria-label={L("Часы и таймер", "Clock and countdown")} onclick={() => flip("clock")}>{timer.on ? mmss(timer.left) : now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", hour12: !p.v.clock24 })}</button>{/snippet}
              <div class="clkp"><b>{now.toLocaleTimeString(loc, { hour12: !p.v.clock24 })}</b><small>{now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</small>
                <div class="ct"><button class="s-b" aria-label={L("Минус минута", "One minute less")} disabled={timer.on || timer.left <= 60} onclick={() => (timer.left -= 60)}><Icon name="minus" /></button><strong>{mmss(timer.left)}</strong><button class="s-b" aria-label={L("Плюс минута", "One minute more")} disabled={timer.on || timer.left >= 3600} onclick={() => (timer.left += 60)}><Icon name="plus" /></button></div>
                <button class="pri" onclick={() => (timer.on = !timer.on)}>{timer.on ? L("Остановить таймер", "Stop countdown") : L("Запустить таймер", "Start countdown")}</button>
                <button class="lnk" onclick={() => p.patch({ clock24: !p.v.clock24 })}>{p.v.clock24 ? L("12-часовой формат", "Use 12-hour clock") : L("24-часовой формат", "Use 24-hour clock")}</button></div>
            </DxPop>
          </footer>
        {/if}
      </div>
    </div>
  {/if}
  {#if quick}<VvQuick {sim} {cmds} onclose={() => (quick = false)} />{/if}
  {#if rest}<div class="rest" role="dialog" aria-label={L("Перерыв", "Break Mode")}><h1>{L("Перерыв", "Take a break")}</h1><p>{L("Страницы спрятаны. Посмотрите в окно, они подождут.", "Your pages are hidden. Look out of the window, they will wait.")}</p><button class="pri" onclick={() => (rest = false)}>{L("Вернуться", "Resume")}</button></div>{/if}
  <DxCtx {sim} bind:at={ctx} />
  <Dialog {sim} variant="modern" />
</div>

{#snippet strip(v: boolean)}
  <DxTabs {sim} names={NAMES} {items} vertical={v} selected={sel} onpick={pickTab} onctx={(i, e) => (ctx = { x: e.clientX, y: e.clientY, items: tabItems(i) })} {badge} class={v ? "v-vtabs" : "v-tabs"} closeAlways={v}
    groupOf={p.v.stack === "accordion" ? (i) => { const s = stackOf(i); return s ? { id: s.id, color: s.color, label: s.name || L("Стопка", "Stack"), collapsed: !s.open } : null; } : undefined}
    ongroup={(g) => { const m = members(g.id); if (!g.collapsed && m.includes(sim.ti)) { const o = sim.tabs.findIndex((_, i) => !m.includes(i)); if (o >= 0) sim.switchTab(o); } stacks = stacks.map((s) => (s.id === g.id ? { ...s, open: !s.open } : s)); }} />
{/snippet}
{#snippet second()}{#if p.v.stack === "two" && cur}<div class="st2" style:--g={cur.color}><button class="st2-n" title={L("Переименовать стопку", "Rename tab stack")} onclick={() => renameStack(cur!)}><Icon name="stack" />{cur.name || L("Стопка", "Stack")}</button><DxTabs {sim} names={NAMES} items={members(cur.id)} selected={sel} onpick={pickTab} onctx={(i, e) => (ctx = { x: e.clientX, y: e.clientY, items: tabItems(i) })} onnew={newInStack} newLabel={L("Новая вкладка в стопке", "New tab in stack")} class="v-tabs lv2" /></div>{/if}{/snippet}
{#snippet badge(i: number)}{@const s = stackOf(i)}{#if s && p.v.stack !== "accordion"}<span class="stk" style:--g={s.color} title={s.name || L("Стопка вкладок", "Tab stack")}>{members(s.id).length}</span>{/if}{#if sim.tabs[i].muted}<span class="mut"><Icon name="speaker-slash" /></span>{/if}{#if tile?.ids.includes(sim.tabs[i].id)}<span class="mut"><Icon name="squares-four" /></span>{/if}{/snippet}
{#snippet tabBtn()}
  <DxPop bind:open={bTabs.get, bTabs.set} label={L("Кнопка вкладок", "Tab Button")}>
    {#snippet trigger()}<button class="t-b" class:act={fly === "tabs"} aria-label={L("Кнопка вкладок", "Tab Button")} title={L("Кнопка вкладок", "Tab Button")} onclick={() => flip("tabs")}><Icon name="tabs" /></button>{/snippet}
    <DxTabSearch {sim} names={NAMES} onpick={(i) => { sim.switchTab(i); fly = null; }} note={(i) => { const s = stackOf(i); return s ? L("Стопка: ", "Stack: ") + (s.name || members(s.id).length) : ""; }} />
  </DxPop>
{/snippet}
{#snippet toolbar()}
  <div class="tool" class:low={p.v.urlBottom}>
    <button class="t-b" aria-label={L("Назад", "Back")} title={L("Назад", "Back")} disabled={!sim.canBack} onclick={() => sim.back()}><Icon name="arrow-left" /></button>
    <button class="t-b" aria-label={L("Вперёд", "Forward")} title={L("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => sim.fwd()}><Icon name="arrow-right" /></button>
    {#if sim.tab?.busy}<button class="t-b" aria-label={L("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" /></button>{:else}<button class="t-b" aria-label={L("Обновить", "Reload")} title={L("Обновить", "Reload")} onclick={() => sim.reload()}><Icon name="arrow-clockwise" /></button>{/if}
    <button class="t-b" aria-label={L("Домой", "Home")} title={L("Домой", "Home")} disabled={isNtp} onclick={() => sim.home()}><Icon name="house-simple" /></button>
    <DxOmni bind:this={omni} {sim} scheme="vivaldi" internals={NAMES} placeholder={L("Поиск или адрес", "Search or enter an address")} class="v-om{sim.tab?.busy ? ' load' : ''}" shown={readerOn ? "read://" + display(sim.url, true) : null}>
      {#snippet lead()}
        <DxPop bind:open={bShield.get, bShield.set} align="left" label={L("Настройки сайта", "Site preferences")}>
          {#snippet trigger()}<button type="button" class="om-b" aria-label={L("Блокировка и настройки сайта", "Blocker and site preferences")} title={L("Блокировка и настройки сайта", "Blocker and site preferences")} onclick={() => flip("shield")}><Icon name={p.v.block === "none" ? "shield-slash" : "shield-check"} />{#if blocked}<i>{blocked}</i>{/if}</button>{/snippet}{@render shieldBody()}
        </DxPop>
      {/snippet}
      {#snippet trail()}
        {#if sim.tab?.busy}<span class="pgs" style:transform="scaleX({sim.tab.progress})"></span>{/if}
        {#if web}
          <button type="button" class="om-b" class:on={readerOn} aria-label={L("Режим чтения", "Reader View")} title={L("Режим чтения", "Reader View")} onclick={toggleReader}><Icon name="book-open-text" /></button>
          <button type="button" class="om-b" class:on={!!sim.pageLang} aria-label={L("Перевести страницу", "Translate page")} title={L("Перевести страницу", "Translate page")} onclick={translate}><Icon name="translate" /></button>
          <button type="button" class="om-b" class:mk-on={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} aria-label={L("Закладка", "Bookmark page")} title={L("Закладка", "Bookmark page")} onclick={() => sim.toggleBookmark()}><Icon name="bookmark-simple" /></button>
        {/if}
      {/snippet}
    </DxOmni>
    <button class="t-b" aria-label={L("Быстрые команды", "Quick Commands")} title={L("Быстрые команды (F2)", "Quick Commands (F2)")} onclick={() => (quick = true)}><Icon name="command" /></button>
    {#if vert || p.v.urlBottom}<button class="t-b" aria-label={L("Новая вкладка", "New tab")} title={L("Новая вкладка", "New tab")} onclick={() => sim.newTab()}><Icon name="plus" /></button>{/if}
  </div>
  {#if p.v.bmBar}<nav class="bmb" aria-label={L("Панель закладок", "Bookmark bar")}>{#each sim.bookmarks as m (m.url)}{@const f = fav(m.url, sim.lang)}<button onclick={() => sim.go(m.url)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}{m.title}</button>{:else}<span>{L("Закладок пока нет: Ctrl+D добавит эту страницу.", "No bookmarks yet: Ctrl+D adds this page.")}</span>{/each}</nav>{/if}
{/snippet}
{#snippet rail(at: "left" | "right")}
  <aside class="pan {at} {hid(at)}" class:open={!!panel}>
    <nav class="rail" aria-label={L("Панели", "Panels")}>
      {#each PANELS as [k, ic, lab] (k)}<button class:on={panel === k} aria-pressed={panel === k} title={lab} aria-label={lab} onclick={() => side(k)}><Icon name={ic} />{#if k === "mail" && mail.unread}<em>{mail.unread}</em>{/if}</button>{/each}
      <i></i>
      {#each p.v.web as u (u)}{@const f = fav(u, sim.lang)}<button class:on={panel === "web:" + u} title={pageName(sim, u)} aria-label={L("Веб-панель: ", "Web panel: ") + pageName(sim, u)} onclick={() => side("web:" + u)} oncontextmenu={(e) => { e.preventDefault(); ctx = { x: e.clientX, y: e.clientY, items: [{ icon: "arrow-square-out", label: L("Открыть в новой вкладке", "Open in new tab"), act: () => sim.newTab(u) }, { icon: "trash", label: L("Удалить веб-панель", "Remove web panel"), act: () => { p.patch({ web: p.v.web.filter((x) => x !== u) }); if (panel === "web:" + u) panel = null; } }] }; }}><span class="fl" style:background={f?.color ?? "#778"}>{f?.letter ?? u[0].toUpperCase()}</span></button>{/each}
      <button title={L("Добавить веб-панель", "Add web panel")} aria-label={L("Добавить веб-панель", "Add web panel")} onclick={() => sim.prompt(L("Адрес сайта", "Site address"), web ? display(sim.url, true) : "test.ice", addWeb, { title: L("Добавить веб-панель", "Add web panel") })}><Icon name="plus" /></button>
      <span></span>
      <button title={L("Настройки", "Settings")} aria-label={L("Настройки", "Settings")} onclick={() => openInternal("settings")}><Icon name="gear-six" /></button>
    </nav>
    {#if panel}<div class="pb">{@render panelBody(panel, () => (panel = null))}</div>{/if}
  </aside>
{/snippet}
{#snippet panelBody(id: string, close: () => void)}
  {#if id === "bookmarks" || id === "history" || id === "downloads"}<DxLists {sim} mode={id} dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => { if (compact) close(); }} />
  {:else if id === "mail"}<DxMail {sim} {mail} title={L("Почта", "Mail")} bind:folder onclose={close} />
  {:else if id === "calendar"}<DxCal {sim} {cal} title={L("Календарь", "Calendar")} onclose={close} />
  {:else if id === "notes"}<DxNotes {sim} {notes} title={L("Заметки", "Notes")} onclose={close} />
  {:else if id === "feeds"}<VvFeeds {sim} on={p.v.feeds} onset={(v) => p.patch({ feeds: v })} onclose={close} />
  {:else if id === "windows"}<div class="pw"><DxTabSearch {sim} names={NAMES} focus={false} onpick={(i) => sim.switchTab(i)} note={(i) => { const s = stackOf(i); return s ? L("Стопка: ", "Stack: ") + (s.name || members(s.id).length) : ""; }} /></div>
  {:else if id === "translate"}
    <section class="trp"><header><b>{L("Перевод", "Translate")}</b><button class="t-b" aria-label={L("Закрыть", "Close")} onclick={close}><Icon name="x" /></button></header>
      <textarea bind:value={trText} placeholder={L("Выделите текст на странице и выберите «Перевести выделенное», или пишите здесь", "Select text on the page and choose Translate selection, or type here")} aria-label={L("Исходный текст", "Text to translate")}></textarea>
      <div class="trr">{#if !trText.trim()}<small>{L("Перевод берётся из второй языковой версии открытой страницы и небольшого словаря.", "The translation comes from the other language version of the open page and a small dictionary.")}</small>{:else if tr.how === "none"}<small>{L("Этих слов нет ни на странице, ни в словаре.", "These words are neither on the page nor in the dictionary.")}</small>{:else}{tr.out}{/if}</div>
      <button class="pri" disabled={!readable} onclick={translate}>{sim.pageLang ? L("Показать оригинал страницы", "Show the original page") : L("Перевести всю страницу", "Translate the whole page")}</button></section>
  {:else if id === "panels"}
    <div class="mpl"><h3>{L("Панели", "Panels")}</h3>{#each PANELS.filter((x) => x[0] !== "windows") as [k, ic, lab] (k)}<button onclick={() => (msheet = k)}><Icon name={ic} /><span>{lab}</span><Icon name="caret-right" /></button>{/each}<h3>{L("Веб-панели", "Web panels")}</h3>{#each p.v.web as u (u)}<button onclick={() => (msheet = "web:" + u)}><Icon name="globe" /><span>{pageName(sim, u)}</span><Icon name="caret-right" /></button>{/each}</div>
  {:else if id === "fx"}{@render fxBody()}{:else if id === "shield"}{@render shieldBody()}
  {:else if id.startsWith("web:")}{#key id}<DxWeb {sim} url={id.slice(4)} onclose={close} />{/key}{/if}
{/snippet}
{#snippet sheetBody()}{#if msheet}{@render panelBody(msheet, () => (msheet = null))}{/if}{/snippet}
{#snippet fxBody()}
  <div class="fx"><b>{L("Действия со страницей", "Page Actions")}</b>
    {#each VV_FX as [k, ru, en] (k)}{@const on = p.v.fx.includes(k)}<button role="checkbox" aria-checked={on} onclick={() => toggleFx(k)}><i class:on>{#if on}<Icon name="check" />{/if}</i>{L(ru, en)}</button>{/each}
    <button class="lnk" disabled={!p.v.fx.length} onclick={() => p.patch({ fx: [] })}>{L("Сбросить все", "Clear all")}</button></div>
{/snippet}
{#snippet shieldBody()}
  <div class="shp"><b>{web ? hostOf(sim.url) : "Vivaldi"}</b><p>{web ? L(`Заблокировано на странице: ${blocked}`, `Blocked on this page: ${blocked}`) : L("Страница самого браузера.", "This page is part of the browser.")}</p>
    {#each [["none", L("Не блокировать", "No blocking")], ["trackers", L("Блокировать трекеры", "Block trackers")], ["ads", L("Блокировать трекеры и рекламу", "Block trackers and ads")]] as [k, lab] (k)}<button type="button" role="radio" aria-checked={p.v.block === k} class:on={p.v.block === k} onclick={() => p.patch({ block: k as "ads" })}><i></i>{lab}</button>{/each}
    <small>{L(`Всего заблокировано: ${p.v.blocked}`, `Blocked in total: ${p.v.blocked}`)}</small></div>
{/snippet}
{#snippet special(i: number)}<div class="own"><span>{@html markHtml}</span><b>{tabTitle(sim, i, NAMES)}</b></div>{/snippet}

{#snippet pageArea()}
  {#if readerOn}<DxReader {sim} name={L("Режим чтения", "Reader View")} onexit={() => (reader = null)} />
  {:else if internal?.startsWith("settings")}<DxSettings {sim} title={L("Настройки", "Settings")} {sections} bind:section class="v-set" />
  {:else if internal === "mail"}<DxMail {sim} {mail} title={L("Почта", "Mail")} bind:folder />
  {:else if internal === "calendar"}<DxCal {sim} {cal} title={L("Календарь", "Calendar")} />
  {:else if internal === "notes"}<DxNotes {sim} {notes} title={L("Заметки", "Notes")} />
  {:else if internal === "feeds"}<VvFeeds {sim} on={p.v.feeds} onset={(v) => p.patch({ feeds: v })} page />
  {:else if internal === "history" || internal === "downloads" || internal === "bookmarks"}<div class="ipage"><DxLists {sim} page mode={internal} dls={dls.v} ondls={(v) => (dls.v = v)} title={sim.t(...NAMES[internal])} /></div>
  {:else if isNtp && priv.on}<div class="sp pv"><h1>{L("Приватное окно", "Private window")}</h1><p>{L("Vivaldi не сохранит историю этого окна. Закладки, заметки и загрузки останутся.", "Vivaldi will not keep the history of this window. Bookmarks, notes and downloads stay.")}</p>{@render field1()}<button class="lnk" onclick={() => priv.exit()}>{L("Закрыть приватное окно", "Close private window")}</button></div>
  {:else if isNtp}
    <div class="sp">
      <nav class="sn">{#each [["dial", "squares-four", L("Экспресс-панель", "Speed Dial")], ["dash", "layout", L("Сводка", "Dashboard")], ["bookmarks", "bookmark-simple", L("Закладки", "Bookmarks")], ["history", "clock-counter-clockwise", L("История", "History")]] as [k, ic, lab] (k)}<button class:on={p.v.start === k} onclick={() => p.patch({ start: k as "dial" })}><Icon name={ic} /><span>{lab}</span></button>{/each}<button class="cz" aria-label={L("Темы и стартовая страница", "Customize start page")} title={L("Темы", "Themes")} onclick={() => openInternal("settings/themes")}><Icon name="palette" /></button></nav>
      {#if p.v.start === "dash"}
        <div class="dash">
          {#each p.v.widgets as w (w)}
            <section class="w w-{w}"><header><b>{WID.find((x) => x[0] === w)?.[1]}</b><button aria-label={L("Убрать виджет", "Remove widget")} onclick={() => p.patch({ widgets: p.v.widgets.filter((x) => x !== w) })}><Icon name="x" /></button></header>
              {#if w === "date"}<div class="big">{now.getDate()}</div><p class="md">{now.toLocaleDateString(loc, { weekday: "long" })}, {now.toLocaleDateString(loc, { day: "numeric", month: "long" }).replace(/[\d\s]+/g, "")}</p>{#each cal.on(iso(now)) as e (e.id)}<button class="ln" onclick={() => openInternal("calendar")}><i style:background={e.color}></i>{e.t} {tx(sim, e.title)}</button>{:else}<p class="mt">{L("Сегодня событий нет.", "Nothing scheduled today.")}</p>{/each}
              {:else if w === "tasks"}{#each tasks.v as t (t.id)}<div class="tk"><button class="ln" class:done={t.done} role="checkbox" aria-checked={t.done} onclick={() => (tasks.v = tasks.v.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}><Icon name={t.done ? "check-square" : "square"} />{t.text}</button><button class="x" aria-label={L("Удалить задачу", "Delete task")} onclick={() => (tasks.v = tasks.v.filter((x) => x.id !== t.id))}><Icon name="x" /></button></div>{/each}<form onsubmit={(e) => { e.preventDefault(); if (task.trim()) { tasks.v = [...tasks.v, { id: Date.now(), text: task.trim(), done: false }]; task = ""; } }}><input bind:value={task} placeholder={L("Новая задача", "New task")} aria-label={L("Новая задача", "New task")} /></form>
              {:else if w === "feeds"}{#each iceNews(sim, 5) as n (n.href + n.title)}<button class="ln" onclick={() => sim.go(n.href)}><em>{n.y}</em>{n.title}</button>{/each}
              {:else if w === "notes"}{#each notes.list.v.slice(0, 4) as n (n.id)}<button class="ln" onclick={() => { notes.cur = n.id; if (panel !== "notes") side("notes"); }}><Icon name="note" />{n.text.split("\n")[0].replace(/^#+\s*|\*\*/g, "") || L("Новая заметка", "New note")}</button>{:else}<p class="mt">{L("Заметок нет.", "No notes.")}</p>{/each}<button class="ln" onclick={() => { notes.add(); if (panel !== "notes") side("notes"); }}><Icon name="plus" />{L("Новая заметка", "New note")}</button>
              {:else if w === "privacy"}<div class="big">{p.v.blocked}</div><p class="md">{L("трекеров и баннеров заблокировано", "trackers and ads blocked")}</p><button class="ln" onclick={() => openInternal("settings/privacy")}><Icon name="shield-check" />{L("Настроить блокировку", "Blocking settings")}</button>
              {:else if w === "top"}{#each tops as v (v.url)}<button class="ln" onclick={() => sim.go(v.url)}><Icon name="globe" />{v.title}</button>{:else}<p class="mt">{L("Здесь появятся сайты, которые вы откроете.", "Sites you open will show up here.")}</p>{/each}
              {:else}{#each mail.list("inbox").slice(0, 4) as m (m.id)}<button class="ln" class:un={!m.read} onclick={() => openInternal("mail")}><Icon name="envelope-simple" />{tx(sim, m.subj)}</button>{/each}{/if}
            </section>
          {/each}
          {#if WID.some((x) => !p.v.widgets.includes(x[0]))}<section class="w add"><header><b>{L("Добавить виджет", "Add widget")}</b></header>{#each WID.filter((x) => !p.v.widgets.includes(x[0])) as [k, lab] (k)}<button class="ln" onclick={() => p.patch({ widgets: [...p.v.widgets, k] })}><Icon name="plus" />{lab}</button>{/each}</section>{/if}
        </div>
      {:else if p.v.start === "bookmarks" || p.v.start === "history"}<div class="spl"><DxLists {sim} mode={p.v.start} page /></div>
      {:else}{@render field1()}<DxDial {sim} {dial} class="v-dial" />{/if}
    </div>
  {:else}<Viewport {sim} ua="modern" />{/if}
  {#if shoot}<DxCapture {sim} onclose={() => (shoot = false)} onsaved={addDl} />{/if}
{/snippet}
{#snippet field1()}<form class="srch" onsubmit={search}><Icon name="magnifying-glass" /><input bind:value={q} placeholder={L("Искать в интернете", "Search the web")} aria-label={L("Искать в интернете", "Search the web")} /><button aria-label={L("Найти", "Search")} disabled={!q.trim()}><Icon name="arrow-right" /></button></form>{/snippet}

<style>
  .vv { position: relative; width: 100%; height: 100%; overflow: hidden; color: var(--k-ink); background: var(--v-bg);
    --k-mut: color-mix(in srgb, var(--k-ink) 62%, var(--v-bg)); --k-line: color-mix(in srgb, var(--k-ink) 15%, transparent); --k-hi: color-mix(in srgb, var(--k-ink) 9%, transparent); --k-sel: color-mix(in srgb, var(--v-hl) 24%, transparent); --k-acc: var(--v-hl); --k-acc-ink: #fff;
    --k-bg: color-mix(in srgb, var(--v-bg) 46%, #fff); --k-field: color-mix(in srgb, var(--v-bg) 97%, var(--k-ink)); --k-pop: color-mix(in srgb, var(--v-bg) 22%, #fff); --k-pop-line: var(--k-line); --k-r: min(8px, var(--v-r)); --k-r-lg: min(12px, var(--v-r)); --k-shadow: 0 22px 54px -16px rgba(0, 0, 0, .5), 0 0 0 1px var(--k-line);
    --tab-ink: var(--k-ink); --dlg-bg: var(--k-pop); --dlg-ink: var(--k-ink); --dlg-accent: var(--v-hl); --st-card-r: var(--k-r-lg); --glass: color-mix(in srgb, var(--v-bg) 72%, transparent); }
  .vv.dark { --k-bg: color-mix(in srgb, var(--v-bg) 88%, #000); --k-field: color-mix(in srgb, var(--v-bg) 86%, #fff); --k-pop: color-mix(in srgb, var(--v-bg) 92%, #fff); }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--v-wall); }
  .tops, .bots { position: relative; z-index: 22; background: var(--glass); backdrop-filter: blur(18px); flex: none; } .bots { z-index: 24; }
  .tb { display: flex; align-items: stretch; height: 40px; padding-left: 6px; gap: 4px; user-select: none; } .tb.novert { height: 34px; } .tb.bt { height: 38px; padding: 2px 6px; } .tb > :global(.pop-host) { align-self: center; } .ttl { flex: 1; align-self: center; text-align: center; font-size: 12.5px; color: var(--k-mut); }
  .vbtn { width: 38px; height: 32px; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; cursor: default; } .vbtn:hover, .vbtn.act { background: var(--k-hi); } .vbtn :global(.v-mk) { --s: 22px; font-size: 10px; } .vv :global(.v-menu) { --dm-w: 210px; }
  .vv :global(.v-tabs) { --tab-h: 30px; --tab-w: 190px; --tab-x-r: var(--k-r); --tnew-h: 28px; --tnew-r: var(--k-r); gap: 3px; align-items: center; } .vv :global(.v-tabs .tab) { border-radius: var(--v-r); background: color-mix(in srgb, var(--v-bg) 46%, transparent); } .vv :global(.v-tabs .tab:hover) { background: color-mix(in srgb, var(--v-bg) 82%, transparent); } .vv :global(.v-tabs .tab.on), .vv :global(.v-vtabs .tab.on) { background: var(--v-ac); color: var(--v-ac-ink); box-shadow: 0 2px 10px -4px rgba(0, 0, 0, .5); } .vv :global(.tab.sel) { box-shadow: inset 0 0 0 2px var(--v-hl); }
  .vv :global(.v-tabs .grp), .vv :global(.v-vtabs .grp) { gap: 3px; padding: 2px; border-radius: var(--v-r); background: color-mix(in srgb, var(--g) 30%, transparent); align-items: center; } .vv :global(.v-vtabs .grp) { align-items: stretch; } .vv :global(.grp-chip) { min-height: 24px; padding: 0 10px; border-radius: var(--k-r); background: var(--g); color: #fff; font-size: 11.5px; font-weight: 700; }
  .stk { flex: none; min-width: 18px; height: 16px; padding: 0 5px; display: grid; place-items: center; border-radius: 8px; background: var(--g); color: #fff; font: 700 10.5px/1 system-ui; } .mut { flex: none; display: grid; font-size: 12px; opacity: .8; }
  .st2 { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 8px; border-top: 2px solid var(--g); background: color-mix(in srgb, var(--g) 18%, transparent); } .st2-n { display: flex; align-items: center; gap: 6px; height: 24px; max-width: 160px; padding: 0 10px; border: 0; border-radius: var(--k-r); background: var(--g); color: #fff !important; font-size: 12px; font-weight: 700; cursor: default; white-space: nowrap; overflow: hidden; } .vv :global(.lv2) { --tab-h: 26px; }
  .tool { display: flex; align-items: center; gap: 2px; height: 40px; padding: 0 8px 4px; } .tool.low { padding: 4px 8px 0; } .t-b { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; font-size: 17px; cursor: default; } .t-b:hover:not(:disabled), .t-b.act { background: var(--k-hi); } .t-b:disabled { opacity: .35; }
  .vv :global(.v-om) { --om-h: 32px; --om-fs: 13.5px; --om-r: var(--v-r); --om-bg: color-mix(in srgb, var(--k-pop) 86%, transparent); --om-bg-hover: var(--k-pop); --om-line: var(--k-line); --om-ring: 0 0 0 2px var(--v-hl); margin: 0 6px; } .pgs { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 3px; background: var(--v-hl); transform-origin: left; transition: transform .2s; pointer-events: none; } .vv:has(:global(.tool.low)) :global(.om-dd) { top: auto; bottom: 100%; }
  .om-b { height: 26px; min-width: 28px; padding: 0 6px; display: flex; align-items: center; justify-content: center; gap: 4px; border: 0; border-radius: var(--k-r); background: transparent; font-size: 15px; cursor: default; } .om-b:hover, .om-b.on { background: var(--k-hi); } .om-b.on, .om-b.mk-on { color: var(--v-hl); } .mk-on :global(svg path) { stroke: currentColor; stroke-width: 14; } .om-b i { font: 700 11px/1 system-ui; }
  .bmb { display: flex; gap: 2px; height: 30px; padding: 0 8px 4px; overflow: hidden; font-size: 12px; align-items: center; } .bmb button { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px; border: 0; border-radius: var(--k-r); background: transparent; white-space: nowrap; font-size: 12px; cursor: default; } .bmb button:hover { background: var(--k-hi); } .bmb > span { color: var(--k-mut); } .fl { flex: none; width: 17px; height: 17px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .mid { flex: 1; min-height: 0; display: flex; position: relative; }
  .pan { display: flex; flex: none; background: var(--glass); backdrop-filter: blur(18px); } .pan.right { flex-direction: row-reverse; } .rail { width: 42px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 0 6px; overflow-y: auto; scrollbar-width: none; } .rail button { position: relative; width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; font-size: 19px; cursor: default; } .rail button:hover { background: var(--k-hi); } .rail button.on { background: var(--v-hl); color: #fff; } .rail > i { width: 22px; height: 1px; flex: none; margin: 5px 0; background: var(--k-line); } .rail > span { flex: 1; } .rail em { position: absolute; right: 0; top: 0; min-width: 15px; padding: 0 4px; border-radius: 8px; background: #e0503c; color: #fff; font: 700 10px/15px system-ui; }
  .pb { width: 324px; margin: 4px; border-radius: var(--v-r); overflow: hidden; box-shadow: 0 0 0 1px var(--k-line); animation: dx-slide-r .16s ease-out; } .pw { height: 100%; background: var(--k-bg); } .pw :global(.ts) { width: 100%; max-height: 100%; }
  .content { position: relative; flex: 1; min-width: 0; margin: 4px; border-radius: var(--v-r); overflow: hidden; container-type: inline-size; box-shadow: 0 0 0 1px var(--k-line); --tl-r: var(--v-r); --tl-head: var(--k-pop); } .content:has(:global(.tiles)) { box-shadow: none; } .ipage { height: 100%; overflow: auto; background: var(--k-bg); }
  .vt { width: 220px; flex: none; padding: 6px; overflow: hidden; background: var(--glass); backdrop-filter: blur(18px); } .vv :global(.v-vtabs) { --tab-h: 34px; height: 100%; gap: 3px; } .vv :global(.v-vtabs .tab) { border-radius: var(--v-r); background: color-mix(in srgb, var(--v-bg) 46%, transparent); }
  .fol { display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border: 0; border-radius: var(--k-r); background: var(--k-sel); font-size: 11.5px; cursor: pointer; } .fol:hover { background: var(--v-hl); color: #fff; }
  .stb { display: flex; align-items: center; gap: 2px; height: 28px; padding: 0 6px; font-size: 12px; } .s-b { min-width: 28px; height: 24px; padding: 0 6px; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; font-size: 15px; cursor: default; } .s-b:hover:not(:disabled) { background: var(--k-hi); } .s-b.on { color: var(--v-hl); background: var(--k-sel); } .s-b:disabled { opacity: .35; } .s-t { flex: 1; min-width: 0; padding: 0 8px; color: var(--k-mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .zm { display: flex; align-items: center; gap: 4px; } .zm .s-b { font-size: 11.5px; } .zm input { width: 110px; accent-color: var(--v-hl); } output { min-width: 38px; text-align: right; font-variant-numeric: tabular-nums; } .clk { font-size: 12px; font-variant-numeric: tabular-nums; }
  /* auto-hide: bars float over the page and slide in from their edge */
  .auto .hid { position: absolute; z-index: 30; transition: transform .2s ease-out; box-shadow: var(--k-shadow); background: var(--k-bg); } .auto .h-top { left: 0; right: 0; top: 0; transform: translateY(calc(-100% + 3px)); } .auto .h-bottom { left: 0; right: 0; bottom: 0; transform: translateY(calc(100% - 3px)); } .auto .h-left { left: 0; top: 0; bottom: 0; transform: translateX(calc(-100% + 3px)); } .auto .h-right { right: 0; top: 0; bottom: 0; transform: translateX(calc(100% - 3px)); } .auto .hid.shown, .auto .hid:focus-within { transform: none; } .auto .content { margin: 0; border-radius: 0; }
  .fx, .shp, .clkp { width: 270px; padding: 12px; display: flex; flex-direction: column; gap: 2px; } .fx { max-height: 60vh; overflow: auto; } .fx b, .shp b { padding: 2px 6px 8px; font-size: 14px; } .fx button:not(.lnk), .shp button { display: flex; align-items: center; gap: 10px; min-height: 30px; padding: 0 6px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; font-size: 13px; cursor: pointer; } .fx button:hover:not(:disabled), .shp button:hover { background: var(--k-hi); } .fx i { width: 17px; height: 17px; flex: none; display: grid; place-items: center; border: 1.5px solid var(--k-mut); border-radius: 4px; font-size: 11px; } .fx i.on { background: var(--v-hl); border-color: var(--v-hl); color: #fff; } .shp i { width: 16px; height: 16px; flex: none; border: 1.5px solid var(--k-mut); border-radius: 50%; } .shp .on i { border: 5px solid var(--v-hl); } .shp p, .shp small { margin: 0 6px 8px; color: var(--k-mut); } .shp small { margin-top: 8px; }
  .lnk { min-height: 32px; padding: 0 8px; border: 0; background: transparent; color: var(--v-hl) !important; cursor: pointer; } .lnk:disabled { opacity: .4; cursor: default; } .clkp { width: 230px; align-items: center; text-align: center; } .clkp b { font-size: 26px; font-variant-numeric: tabular-nums; } .clkp small { color: var(--k-mut); } .ct { display: flex; align-items: center; gap: 12px; margin: 12px 0; } .ct strong { font-size: 20px; font-variant-numeric: tabular-nums; } .pri { min-height: 36px; padding: 0 18px; border: 0; border-radius: var(--k-r); background: var(--v-hl); color: #fff !important; font-weight: 600; cursor: pointer; } .pri:disabled { opacity: .4; cursor: default; }
  .trp { height: 100%; display: flex; flex-direction: column; gap: 10px; padding: 0 12px 14px; background: var(--k-bg); font-size: 14px; } .trp header { display: flex; align-items: center; justify-content: space-between; min-height: 48px; } textarea { height: 150px; padding: 12px; border: 1px solid var(--k-line); border-radius: var(--k-r); background: var(--k-field); color: var(--k-ink); font: inherit; resize: vertical; outline: 0; } textarea:focus { border-color: var(--v-hl); } .trr { flex: 1; overflow: auto; padding: 12px; border-radius: var(--k-r); background: var(--k-sel); line-height: 1.5; white-space: pre-wrap; } .trr small { color: var(--k-mut); }
  .rest { position: absolute; inset: 0; z-index: 90; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: var(--v-wall); text-align: center; padding: 20px; animation: dx-fade .3s; } .rest h1 { margin: 0; font-size: 40px; font-weight: 600; } .rest p { margin: 0 0 12px; max-width: 420px; } .rest h1, .rest p { text-shadow: 0 1px 18px var(--v-bg), 0 0 4px var(--v-bg); }
  .own { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--k-mut); background: var(--k-bg); } .own :global(.v-mk) { --s: 52px; }

  .sp { height: 100%; overflow: auto; position: relative; background: var(--v-wall); padding: 0 24px 40px; } .sp.pv { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; } .pv h1 { margin: 0; } .pv p { margin: 0; max-width: 440px; line-height: 1.5; }
  .sn { position: sticky; top: 0; z-index: 4; display: flex; justify-content: center; gap: 4px; width: max-content; max-width: 100%; margin: 0 auto 5cqh; padding: 12px 0 8px; } .sn button { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; border: 0; border-radius: var(--v-r); background: var(--glass); backdrop-filter: blur(14px); font-size: 13px; cursor: pointer; } .sn button:hover { background: var(--k-pop); } .sn .on { background: var(--k-pop); box-shadow: inset 0 -2px 0 var(--v-hl); font-weight: 600; } .cz { padding: 0 10px !important; }
  .srch { display: flex; align-items: center; gap: 10px; width: min(560px, 100%); height: 46px; margin: 0 auto 44px; padding: 0 6px 0 16px; border-radius: var(--v-r); background: color-mix(in srgb, var(--k-pop) 88%, transparent); backdrop-filter: blur(16px); box-shadow: 0 16px 40px -20px rgba(0, 0, 0, .6), inset 0 0 0 1px var(--k-line); font-size: 17px; } .srch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; font-size: 15px; } .srch input::placeholder { color: var(--k-mut); opacity: 1; } .srch button { width: 36px; height: 34px; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: var(--v-hl); color: #fff !important; cursor: pointer; } .srch button:disabled { opacity: .4; }
  .vv :global(.v-dial) { --dial-w: 190px; --dial-h: 118px; --dial-r: var(--v-r); --dial-gap: 22px; --dial-add: var(--glass); max-width: 860px; margin: 0 auto; --dial-shadow: 0 1px 10px var(--v-bg); }
  .spl { max-width: 820px; height: calc(100% - 80px); margin: 0 auto; border-radius: var(--v-r); overflow: hidden; background: color-mix(in srgb, var(--k-bg) 92%, transparent); }
  .dash { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; max-width: 1100px; margin: 0 auto; align-items: start; } .w { min-height: 190px; padding: 6px 14px 14px; border-radius: var(--v-r); background: color-mix(in srgb, var(--k-pop) 88%, transparent); backdrop-filter: blur(16px); box-shadow: 0 14px 34px -22px rgba(0, 0, 0, .7), inset 0 0 0 1px var(--k-line); font-size: 13.5px; } .w header { display: flex; align-items: center; justify-content: space-between; min-height: 36px; } .w header button, .x { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; font-size: 12px; opacity: .5; cursor: pointer; } .w header button:hover, .x:hover { background: var(--k-hi); opacity: 1; } .big { font: 700 52px/1 var(--dx-win); color: var(--v-hl); } .md { margin: 4px 0 10px; text-transform: none; } .md::first-letter { text-transform: uppercase; } .mt { color: var(--k-mut); }
  .ln { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 32px; padding: 4px 6px; margin: 0 -6px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; font-size: 13px; line-height: 1.35; cursor: pointer; } .ln:hover { background: var(--k-hi); } .ln > i { width: 8px; height: 8px; flex: none; border-radius: 50%; } .ln em { font-style: normal; font-weight: 700; color: var(--v-hl); } .ln.done { text-decoration: line-through; opacity: .55; } .ln.un { font-weight: 700; } .tk { display: flex; align-items: center; } .w form { margin-top: 6px; } .w input { width: 100%; height: 34px; padding: 0 10px; border: 1px solid var(--k-line); border-radius: var(--k-r); background: var(--k-field); color: var(--k-ink); font: inherit; outline: 0; }
  .compact :global(.mo) { --mo-bg: var(--k-bg); } .compact :global(.mo-om) { --om-bg: var(--k-field); --om-line: var(--k-line); --om-r: 12px; } .m-lead { min-width: 28px; display: grid; place-items: center; color: var(--k-mut); font-size: 18px; } .m-sh { display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 10px; border: 0; background: transparent; color: var(--v-hl) !important; font-size: 19px; } .m-sh i { font: 700 12px/1 system-ui; } .compact :global(.m-find) { top: 64px; } .compact .mo-page { position: relative; }
  .compact .sp { padding: 0 14px 24px; } .compact .sn { justify-content: flex-start; width: 100%; overflow-x: auto; margin-bottom: 14px; scrollbar-width: none; } .compact .sn button { flex: none; height: 42px; } .compact .srch { margin-bottom: 24px; } .compact :global(.v-dial) { --dial-w: 104px; --dial-h: 72px; --dial-gap: 14px; --dial-fs: 12px; } .compact .fx, .compact .shp { width: auto; max-height: none; height: 100%; overflow: auto; } .compact .fx button, .compact .shp button, .compact .ln { min-height: 44px !important; } .mpl { height: 100%; overflow: auto; padding: 8px 14px 20px; } .mpl h3 { margin: 12px 4px 6px; font-size: 13px; color: var(--k-mut); } .mpl button { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 48px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; text-align: left; font-size: 20px; cursor: pointer; } .mpl span { flex: 1; font-size: 15px; } .mpl button:hover { background: var(--k-hi); } .compact .content { margin: 0; }
</style>
