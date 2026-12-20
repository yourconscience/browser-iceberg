<!--
  UC Browser 8 on a Java phone, 2011: tabs on top, a start page with an icon grid, speed dial and
  tools, the tabbed icon menu, a windows manager with page pictures, a download manager that really
  counts, night mode, themes and the data saved by the server.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { savePage } from "$sim/parts/menus";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { LinkNav } from "../kit/nav.svelte";
  import { MenuCtl, type Item } from "../kit/menu.svelte";
  import { EntryCtl } from "../kit/entry.svelte";
  import { Traffic, bytes } from "../kit/traffic.svelte";
  import { ago, host } from "../kit/pages";
  import PageView from "../kit/PageView.svelte";
  import PageThumb from "../kit/PageThumb.svelte";
  import SoftMenu from "../kit/SoftMenu.svelte";
  import PhoneDialog from "../kit/PhoneDialog.svelte";
  import EntryScreen from "../kit/EntryScreen.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = "newtab";

  const nav = new LinkNav();
  const home = new LinkNav();
  const menu = new MenuCtl();
  const list = new MenuCtl();
  list.wrap = false;
  // svelte-ignore state_referenced_locally
  const net = new Traffic(sim);
  // svelte-ignore state_referenced_locally
  const entry = new EntryCtl(sim);

  const THEMES = [
    { n: ["Синяя", "Blue"], a: "#2f86dd", z: "#0f4f9c", d: "#0b3a75", s: "#ff8a1f" },
    { n: ["Оранжевая", "Orange"], a: "#ffa23a", z: "#e05f00", d: "#a84200", s: "#2579c9" },
    { n: ["Зелёная", "Green"], a: "#7cc243", z: "#3b8317", d: "#2a5e10", s: "#ff8a1f" },
    { n: ["Розовая", "Pink"], a: "#ff7fb0", z: "#cf3a78", d: "#962453", s: "#5a56c4" },
  ];
  interface Opts { theme: number; night: boolean; images: boolean; font: 0 | 1 | 2; zoom: boolean; full: boolean }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { theme: 0, night: false, images: true, font: 1, zoom: false, full: false }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  const th = $derived(THEMES[opts.theme % THEMES.length]);

  type View = "page" | "windows" | "downloads" | "list" | "settings" | "data" | "info" | "help";
  let view = $state<View>("page");
  let mode = $state<"fit" | "wide" | "over">("fit");
  let sec = $state(0);
  let grid = $state(false);
  let gTab = $state(0);
  let gSel = $state(0);
  let toast = $state("");
  let toastId: ReturnType<typeof setTimeout> | undefined;
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let root: HTMLDivElement;
  function say(s: string) { toast = s; clearTimeout(toastId); toastId = setTimeout(() => (toast = ""), 1900); }

  const start = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); mode = opts.zoom && p.kind === "page" ? "over" : "fit"; if (p.kind !== "newtab") void net.count(p); });
  });
  $effect(() => { sec; if (start && view === "page" && !entry.open) queueMicrotask(() => { if (!home.cur?.isConnected) home.reset(true); }); });
  $effect(() => { if (opts.images !== (sim.caps.img === 1)) untrack(() => { if (sim.page) sim.setCap("img", opts.images); else sim.capsOverride = { img: opts.images ? 1 : 0 }; }); });

  entry.bind(nav, () => t("Текст", "Input"));
  const address = () => { grid = false; entry.ask(t("Введите адрес", "Enter URL"), "", (v) => { if (v.trim()) open(v); }, true); };
  const search = () => { grid = false; entry.ask(t("Поиск", "Search"), "", (v) => { if (v.trim()) open("search.ice/?q=" + encodeURIComponent(v.trim())); }); };
  function open(u: string) { view = "page"; list.stack = []; sim.go(u); }
  function go(v: View) { grid = false; menu.close(); view = v; }

  // ---------- start page ----------
  const SITES = $derived<[string, string, string, string][]>([
    ["home.ice/", t("Льдина", "Floe"), "house", "#2f86dd"], ["news.ice/", t("Новости", "News"), "newspaper", "#d6402f"], ["search.ice/", t("Поиск", "Search"), "magnifying-glass", "#3a9a55"], ["wiki.ice/", t("Вики", "Wiki"), "book-open-text", "#6a6f78"],
    ["wiki.ice/tree", t("Древо", "Tree"), "tree-structure", "#8a5bc7"], ["penguin.ice/", t("Пингвин", "Penguin"), "star", "#1d2a6b"], ["test.ice/", t("Тест", "Test"), "check-square", "#e08a00"], ["w3.ice/", "W3", "globe-simple", "#1a8f9c"],
  ]);
  const tools = $derived<[string, string, string, () => void][]>([
    [t("Закладки", "Bookmarks"), "bookmark-simple", "#ff8a1f", () => lists("bookmarks")], [t("История", "History"), "clock-counter-clockwise", "#2f86dd", () => lists("history")],
    [t("Загрузки", "Downloads"), "download-simple", "#3a9a55", () => go("downloads")], [t("Окна", "Windows"), "cards", "#8a5bc7", () => go("windows")],
    [t("Трафик", "Data"), "lightning", "#d6402f", () => go("data")], [t("Темы", "Themes"), "palette", "#cf3a78", nextTheme],
    [t("Ночь", "Night"), "moon", "#27324a", night], [t("Настройки", "Settings"), "gear", "#6a6f78", settings],
  ]);
  const secs = $derived([t("Сайты", "Sites"), t("Быстрый набор", "Speed dial"), t("Мой UC", "My UC")]);
  function nextTheme() { opts.theme = (opts.theme + 1) % THEMES.length; save(); say(`${t("Тема", "Theme")}: ${THEMES[opts.theme].n[ru ? 0 : 1]}`); }
  function night() { opts.night = !opts.night; save(); say(opts.night ? t("Ночной режим включён", "Night mode is on") : t("Ночной режим выключен", "Night mode is off")); }

  // ---------- downloads ----------
  interface Dl { id: number; name: string; kind: "page" | "image" | "sound"; url?: string; size: number; got: number; st: "run" | "pause" | "done" }
  // svelte-ignore state_referenced_locally
  let dls = $state<Dl[]>(sim.getState<Dl[]>("downloads", []).map((d) => (d.st === "run" ? { ...d, st: "pause" } : d)));
  let dSel = $state(0);
  let playing = $state(0);
  let picture = $state<Dl | null>(null);
  const keepDls = () => sim.setState("downloads", $state.snapshot(dls));
  $effect(() => {
    if (!dls.some((d) => d.st === "run")) return;
    const id = setInterval(() => {
      for (const d of dls) if (d.st === "run") { d.got = Math.min(d.size, d.got + 3200 + Math.random() * 3600); if (d.got >= d.size) { d.st = "done"; say(`${t("Загружено", "Downloaded")}: ${d.name}`); sim.sound("done"); } }
      untrack(keepDls);
    }, 200);
    return () => clearInterval(id);
  });
  function fetchFile(name: string, kind: Dl["kind"], size: number, url?: string) {
    const old = dls.find((d) => d.name === name);
    if (old) { dSel = dls.indexOf(old); go("downloads"); say(t("Файл уже в списке", "The file is already in the list")); return; }
    dls = [{ id: Date.now(), name, kind, url, size: Math.max(2048, Math.round(size)), got: 0, st: "run" }, ...dls];
    dSel = 0;
    keepDls();
    go("downloads");
  }
  const savePg = () => fetchFile((sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html", "page", net.page.full || 4000, sim.url);
  const offers = $derived<[string, Dl["kind"], number][]>([[t("льдина.jpg", "floe.jpg"), "image", 48200], [t("пингвин.mid", "penguin.mid"), "sound", 21400]]);
  const rows = $derived(dls.length + offers.filter(([n]) => !dls.some((d) => d.name === n)).length);
  function useDl(i = dSel) {
    dSel = i;
    const d = dls[i];
    if (!d) { const o = offers.filter(([n]) => !dls.some((x) => x.name === n))[i - dls.length]; if (o) fetchFile(...o); return; }
    if (d.st === "run") d.st = "pause";
    else if (d.st === "pause") d.st = "run";
    else if (d.kind === "page") open(d.url!);
    else if (d.kind === "image") picture = d;
    else { playing = d.id; sim.sound("chime"); setTimeout(() => { if (playing === d.id) playing = 0; }, 2600); }
    keepDls();
  }
  const dlMenu = $derived<Item[]>([
    ...(dls[dSel] ? [
      { label: dls[dSel].st === "run" ? t("Пауза", "Pause") : dls[dSel].st === "pause" ? t("Продолжить", "Resume") : t("Открыть", "Open"), act: () => useDl() },
      ...(dls[dSel].kind === "page" && dls[dSel].st === "done" ? [{ label: t("Отправить на компьютер", "Send to computer"), act: () => { savePage(sim); say(t("Файл отправлен", "File sent")); } }] : []),
      { label: t("Удалить", "Delete"), act: () => { dls = dls.filter((_, i) => i !== dSel); dSel = Math.max(0, dSel - 1); keepDls(); } },
    ] : [{ label: t("Загрузить", "Download"), act: () => useDl() }]),
    { label: t("Убрать загруженные", "Clear finished"), disabled: !dls.some((d) => d.st === "done"), act: () => { dls = dls.filter((d) => d.st !== "done"); dSel = 0; keepDls(); } },
  ]);

  // ---------- lists and settings ----------
  let which = $state<"bookmarks" | "history">("bookmarks");
  function lists(w: typeof which, sel = 0) {
    grid = false; menu.close(); which = w; view = "list";
    list.stack = [{ title: w, sel, items: w === "bookmarks"
      ? sim.bookmarks.map((x) => ({ label: x.title, sub: host(x.url), icon: "bookmark-simple", id: x.url, act: () => open(x.url) }))
      : [...sim.visits].reverse().map((v) => ({ label: v.title, sub: `${host(v.url)}, ${ago(sim, v.at)}`, icon: "clock", id: v.url, act: () => open(v.url) })) }];
  }
  let sSel = 0;
  $effect(() => { if (view === "settings" && list.top) sSel = list.top.sel; });
  function settings() {
    const f = [t("мелкий", "Small"), t("средний", "Medium"), t("крупный", "Large")];
    const tg = (label: string, on: boolean, act: () => void): Item => ({ label, checked: on, act: () => { act(); save(); settings(); } });
    grid = false; menu.close();
    const sel = view === "settings" ? sSel : 0;
    view = "settings";
    list.stack = [{ title: "settings", sel, items: [
      { label: t("Тема", "Theme"), value: th.n[ru ? 0 : 1], act: () => { nextTheme(); settings(); } },
      tg(t("Загружать картинки", "Load images"), opts.images, () => (opts.images = !opts.images)),
      { label: t("Размер шрифта", "Font size"), value: f[opts.font], act: () => { opts.font = ((opts.font + 1) % 3) as 0; save(); settings(); } },
      tg(t("Режим масштаба", "Zoom mode"), opts.zoom, () => (opts.zoom = !opts.zoom)),
      tg(t("Ночной режим", "Night mode"), opts.night, () => (opts.night = !opts.night)),
      tg(t("Во весь экран", "Full screen"), opts.full, () => (opts.full = !opts.full)),
      { label: t("Очистить историю", "Clear history"), value: String(sim.visits.length), act: () => { sim.visits = []; say(t("История очищена", "History cleared")); settings(); } },
      { label: t("Обнулить трафик", "Reset data counter"), value: bytes(net.total.got, ru), act: () => { net.reset(); settings(); } },
    ] }];
  }
  list.onclose = () => { if (view === "list" || view === "settings") view = "page"; };
  const listMenu = $derived<Item[]>([
    { label: t("Открыть", "Open"), disabled: !list.item, act: () => list.pick() },
    { label: t("Открыть в новом окне", "Open in new window"), disabled: !list.item, act: () => { const u = list.item!.id!; view = "page"; list.stack = []; sim.newTab(u); } },
    which === "bookmarks"
      ? { label: t("Удалить", "Delete"), disabled: !list.item, act: () => { const i = list.top!.sel; sim.toggleBookmark(list.item!.id!); lists("bookmarks", Math.max(0, Math.min(i, sim.bookmarks.length - 1))); } }
      : { label: t("Очистить всё", "Clear all"), disabled: !sim.visits.length, act: () => { sim.visits = []; lists("history"); } },
  ]);

  // ---------- windows ----------
  let wSel = $state(0);
  function useWin(i = wSel) { if (i >= sim.tabs.length) sim.newTab(); else sim.switchTab(i); view = "page"; }
  function shut(i = wSel) { if (i < sim.tabs.length) { sim.closeTab(i); wSel = Math.min(wSel, sim.tabs.length - 1); } }

  // ---------- the icon menu ----------
  interface G { l: string; i: string; act: () => void; off?: boolean; on?: boolean }
  const gTabs = $derived([t("Главное", "Main"), t("Вид", "View"), t("Инструменты", "Tools")]);
  const gItems = $derived<G[][]>([
    [
      { l: t("Закладки", "Bookmarks"), i: "bookmark-simple", act: () => lists("bookmarks") },
      { l: sim.isBookmarked() ? t("Убрать", "Unmark") : t("В закладки", "Add"), i: "star", off: start, on: sim.isBookmarked(), act: () => { const on = sim.isBookmarked(); sim.toggleBookmark(); say(on ? t("Закладка удалена", "Bookmark removed") : t("Закладка добавлена", "Bookmark added")); } },
      { l: t("Обновить", "Refresh"), i: "arrow-clockwise", off: start, act: () => sim.reload() },
      { l: t("Загрузки", "Downloads"), i: "download-simple", act: () => go("downloads") },
      { l: t("Адрес", "Enter URL"), i: "globe-simple", act: address },
      { l: t("Домой", "Home"), i: "house", off: start, act: () => { view = "page"; sim.home(); } },
      { l: t("Настройки", "Settings"), i: "gear", act: settings },
      { l: t("Выход", "Exit"), i: "sign-out", act: () => sim.exit() },
    ], [
      { l: t("Ночь", "Night"), i: "moon", on: opts.night, act: night },
      { l: t("Весь экран", "Full screen"), i: "arrows-out", on: opts.full, act: () => { opts.full = !opts.full; save(); say(opts.full ? t("Меню: левая клавиша", "Menu: left soft key") : t("Обычный вид", "Normal view")); } },
      { l: t("Шрифт", "Font size"), i: "text-aa", act: () => { opts.font = ((opts.font + 1) % 3) as 0; save(); say(`${t("Шрифт", "Font")}: ${[t("мелкий", "small"), t("средний", "medium"), t("крупный", "large")][opts.font]}`); } },
      { l: t("Картинки", "Images"), i: "image", on: opts.images, act: () => { opts.images = !opts.images; save(); say(opts.images ? t("Картинки включены", "Images are on") : t("Картинки выключены", "Images are off")); } },
      { l: t("Масштаб", "Zoom mode"), i: "magnifying-glass-plus", on: opts.zoom, off: start, act: () => { opts.zoom = !opts.zoom; save(); view = "page"; if (opts.zoom) void pv?.zoomOut(); else mode = "fit"; } },
      { l: t("Темы", "Themes"), i: "palette", act: nextTheme },
      { l: t("Найти", "Find"), i: "magnifying-glass", off: start, act: () => { grid = false; view = "page"; entry.ask(t("Найти на странице", "Find in page"), sim.find?.q ?? "", (v) => { mode = "fit"; sim.findIn(v); }); } },
      { l: t("Вперёд", "Forward"), i: "arrow-right", off: !sim.canFwd, act: () => sim.fwd() },
    ], [
      { l: t("Сохранить", "Save page"), i: "floppy-disk", off: start, act: savePg },
      { l: t("История", "History"), i: "clock-counter-clockwise", act: () => lists("history") },
      { l: t("Трафик", "Data"), i: "lightning", act: () => go("data") },
      { l: t("О странице", "Page info"), i: "info", off: start, act: () => go("info") },
      { l: t("Копировать", "Copy URL"), i: "copy", off: start, act: () => { navigator.clipboard?.writeText(sim.displayUrl(false)).catch(() => {}); say(t("Адрес скопирован", "Address copied")); } },
      { l: t("Очистить", "Clear"), i: "trash", act: () => sim.confirm(t("Удалить историю и счётчик трафика?", "Delete history and the data counter?"), () => { sim.visits = []; net.reset(); say(t("Записи удалены", "Records cleared")); }, { title: t("Очистить", "Clear") }) },
      { l: t("Справка", "Help"), i: "question", act: () => go("help") },
      { l: t("О браузере", "About"), i: "book-open-text", act: () => open("about:") },
    ],
  ]);
  const g = $derived(gItems[gTab]);
  function showGrid() { gTab = 0; gSel = 0; grid = true; }
  function pickG(i: number) { gSel = i; const x = g[i]; if (!x || x.off) return; grid = false; x.act(); }
  function keyG(k: string): boolean {
    if (k === "ArrowRight") { if (gSel % 4 === 3) { gTab = (gTab + 1) % 3; gSel -= 3; } else gSel++; }
    else if (k === "ArrowLeft") { if (gSel % 4 === 0) { gTab = (gTab + 2) % 3; gSel += 3; } else gSel--; }
    else if (k === "ArrowDown" || k === "ArrowUp") gSel = (gSel + 4) % 8;
    else if (k === "#") gTab = (gTab + 1) % 3;
    else if (k === "*") gTab = (gTab + 2) % 3;
    else if (k === "Enter" || k === "SoftLeft") pickG(gSel);
    else if (/^[1-8]$/.test(k)) pickG(+k - 1);
    else if (k === "SoftRight" || k === "Escape" || k === "GoBack" || k === "Backspace") grid = false;
    return true;
  }

  // ---------- soft keys ----------
  const titles = $derived<Record<View, string>>({ page: "", windows: t("Окна", "Windows"), downloads: t("Загрузки", "Downloads"), list: "", settings: t("Настройки", "Settings"), data: t("Трафик", "Data saved"), info: t("О странице", "Page info"), help: t("Клавиши", "Shortcut keys") });
  const softL = $derived(entry.open ? "OK" : picture ? t("На экран", "Wallpaper") : menu.open || grid ? t("Выбрать", "Select") : view === "windows" ? (wSel < sim.tabs.length ? t("Закрыть", "Close") : t("Создать", "Create")) : view === "downloads" || view === "list" ? t("Функции", "Options") : view === "settings" ? t("Изменить", "Change") : sim.find && view === "page" ? t("Далее", "Next") : t("Меню", "Menu"));
  const softR = $derived(entry.open ? (entry.value ? t("Стереть", "Clear") : t("Назад", "Back")) : picture || menu.open || grid || view !== "page" ? t("Назад", "Back") : busy ? t("Стоп", "Stop") : sim.find ? t("Готово", "Done") : sim.canBack ? t("Назад", "Back") : t("Выход", "Exit"));
  function left() {
    if (entry.open) return entry.enter();
    if (picture) { sim.setState("wall", 0); picture = null; say(t("Обои поставлены", "Wallpaper set")); return; }
    if (menu.open) return menu.pick();
    if (grid) return pickG(gSel);
    if (view === "windows") return wSel < sim.tabs.length ? shut() : useWin();
    if (view === "downloads") return menu.show(dlMenu);
    if (view === "list") return menu.show(listMenu);
    if (view === "settings") return list.pick();
    if (view === "page" && sim.find) return sim.findStep(1);
    showGrid();
  }
  function right() {
    if (entry.open) return entry.clear();
    if (picture) { picture = null; return; }
    if (menu.open) return menu.back();
    if (grid) { grid = false; return; }
    if (view === "list" || view === "settings") return list.close();
    if (view !== "page") { view = "page"; return; }
    if (busy) return sim.stop();
    if (sim.find) { sim.find = null; return; }
    if (sim.canBack) return sim.back();
    sim.confirm(t("Выйти из UC Browser?", "Exit UC Browser?"), () => sim.exit(), { title: "UC Browser" });
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) return dlg?.key(k, typing) ?? false;
    if (entry.open) return entry.key(k, typing);
    if (typing) return false;
    if (menu.open) return menu.key(k);
    if (grid) return keyG(k);
    if (k === "SoftLeft") { left(); return true; }
    if (k === "SoftRight" || k === "GoBack" || k === "Backspace" || (k === "Escape" && (view !== "page" || picture))) { right(); return true; }
    if (picture) return true;
    if (k === "ContextMenu") { showGrid(); return true; }
    if (view === "list") {
      if (k === "ArrowLeft" || k === "ArrowRight") { lists(which === "bookmarks" ? "history" : "bookmarks"); return true; }
      return list.key(k);
    }
    if (view === "settings") return list.key(k);
    if (view === "windows") {
      const n = sim.tabs.length + 1;
      if (k === "ArrowDown" || k === "ArrowRight") wSel = (wSel + 1) % n; else if (k === "ArrowUp" || k === "ArrowLeft") wSel = (wSel + n - 1) % n; else if (k === "Enter") useWin(); else return false;
      return true;
    }
    if (view === "downloads") {
      if (k === "ArrowDown") dSel = Math.min(rows - 1, dSel + 1); else if (k === "ArrowUp") dSel = Math.max(0, dSel - 1); else if (k === "Enter") useDl(); else return false;
      return true;
    }
    if (view !== "page") {
      const el = root.querySelector<HTMLElement>(".sheet");
      if (k === "Enter") view = "page"; else if (el && /^Arrow/.test(k)) el.scrollTop += k === "ArrowDown" || k === "ArrowRight" ? 40 : -40; else return false;
      return true;
    }
    if (k === "#") { go("windows"); wSel = sim.ti; return true; }
    if (k === "*") { address(); return true; }
    if (k === "0") { night(); return true; }
    if (start) {
      if (/^Arrow/.test(k)) { if ((k === "ArrowLeft" || k === "ArrowRight") && home.cur?.dataset.sec !== undefined) { sec = (sec + (k === "ArrowRight" ? 1 : 2)) % 3; queueMicrotask(() => home.set(root.querySelector<HTMLElement>("[data-sec].on"))); } else home.go(k); return true; }
      if (k === "Enter" || k === "5") { home.click(); return true; }
      if (/^[1-8]$/.test(k)) { if (sec === 2) tools[+k - 1][3](); else if (sec === 0) open(SITES[+k - 1][0]); else if (sim.bookmarks[+k - 1]) open(sim.bookmarks[+k - 1].url); return true; }
      return false;
    }
    if (pv?.key(k)) return true;
    switch (k) {
      case "ArrowDown": nav.step(1); break;
      case "ArrowUp": nav.step(-1); break;
      case "ArrowRight": case "8": case "6": nav.page(1); break;
      case "ArrowLeft": case "2": case "4": nav.page(-1); break;
      case "1": nav.top(); break;
      case "3": nav.bottom(); break;
      case "5": if (opts.zoom) void pv?.zoomOut(); else nav.page(1); break;
      case "7": sim.reload(); break;
      case "9": go("downloads"); break;
      case "Enter": if (!nav.click()) showGrid(); break;
      default: return false;
    }
    return true;
  };
  const tabName = (i: number) => { const x = sim.tabs[i]; return x.page?.kind === "newtab" || !x.page ? t("Старт", "Home") : x.title; };
  const dlIcon = { page: "file-text", image: "image", sound: "music-notes" } as const;
</script>

<div class="op uc op-pix" class:night={opts.night} bind:this={root} data-font={opts.font} style:--a={th.a} style:--z={th.z} style:--d={th.d} style:--s={th.s}>
  {#if !(opts.full && view === "page" && !start)}
    <div class="tabs" role="tablist">
      {#each sim.tabs as x, i (x.id)}
        {#if Math.abs(i - sim.ti) < 3}<button type="button" tabindex="-1" role="tab" aria-selected={i === sim.ti} class:on={i === sim.ti} onclick={() => { view = "page"; if (i !== sim.ti) sim.switchTab(i); else { wSel = i; go("windows"); } }}><span>{tabName(i)}</span></button>{/if}
      {/each}
      <button type="button" tabindex="-1" class="plus" aria-label={t("Новое окно", "New window")} onclick={() => { view = "page"; sim.newTab(); }}>+</button>
    </div>
  {/if}
  <div class="main">
    {#if start}
      <div class="hm" {@attach home.attach}><div class="hm-in" data-nav>
        <div class="hm-f"><button type="button" tabindex="-1" onclick={address}><Icon name="globe-simple" size="13px" /><span>{t("Введите адрес", "Enter URL")}</span></button><button type="button" tabindex="-1" onclick={search}><Icon name="magnifying-glass" size="13px" /><span>{t("Поиск", "Search")}</span></button></div>
        <div class="hm-t">{#each secs as s, i (s)}<button type="button" tabindex="-1" data-sec={i} class:on={i === sec} onclick={(e) => { sec = i; home.set(e.currentTarget); }}>{s}</button>{/each}</div>
        {#if sec === 1}
          <div class="dial">
            {#each sim.bookmarks.slice(0, 6) as x, i (x.url)}<button type="button" tabindex="-1" onclick={() => open(x.url)}><span class="dl-p"><PageThumb {sim} url={x.url} ua="mini" w={330} scale={0.21} /><em>{i + 1}</em></span><small>{x.title}</small></button>{/each}
            <button type="button" tabindex="-1" onclick={() => lists("bookmarks")}><span class="dl-p add">+</span><small>{t("Закладки", "Bookmarks")}</small></button>
          </div>
        {:else}
          <div class="gr">
            {#if sec === 0}{#each SITES as [u, l, ic, c] (u)}<button type="button" tabindex="-1" onclick={() => open(u)}><i style:--c={c}><Icon name={ic} size="22px" /></i><small>{l}</small></button>{/each}
            {:else}{#each tools as [l, ic, c, act] (l)}<button type="button" tabindex="-1" onclick={act}><i style:--c={c}><Icon name={ic} size="22px" /></i><small>{l}</small></button>{/each}{/if}
          </div>
        {/if}
        <button type="button" tabindex="-1" class="sav" onclick={() => go("data")}><Icon name="lightning" size="14px" /><span>{t("Сэкономлено трафика", "Data saved")}: <b>{bytes(Math.max(0, net.total.full - net.total.got), ru)}</b></span></button>
      </div></div>
    {:else}
      <div class="pg"><PageView bind:this={pv} bind:mode {sim} {nav} ua="mini" wide={620} /></div>
    {/if}
    {#if busy}<div class="load"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i><span>{t("Загрузка", "Loading")} {Math.round(sim.tab.progress * 100)}%</span></div>{/if}

    {#if view !== "page"}
      <div class="scr">
        {#if view === "list"}
          <div class="scr-t"><button type="button" tabindex="-1" class:on={which === "bookmarks"} onclick={() => lists("bookmarks")}>{t("Закладки", "Bookmarks")}</button><button type="button" tabindex="-1" class:on={which === "history"} onclick={() => lists("history")}>{t("История", "History")}</button></div>
        {:else}<div class="scr-h">{titles[view]}{#if view === "windows"} ({sim.tabs.length}){/if}</div>{/if}
        {#if view === "list" || view === "settings"}
          {#if list.top?.items.length}<SoftMenu menu={list} class="uc-list" />{:else}<p class="none">{which === "history" ? t("История пуста.", "History is empty.") : t("Закладок нет: откройте страницу, затем Меню, «В закладки».", "No bookmarks: open a page, then Menu, Add.")}</p>{/if}
        {:else if view === "windows"}
          <div class="win" data-scroll>
            {#each sim.tabs as x, i (x.id)}
              <div class="win-r" class:sel={i === wSel} class:cur={i === sim.ti}>
                <button type="button" tabindex="-1" class="win-b" onclick={() => useWin(i)}><span class="win-p">{#if x.page && x.page.kind !== "newtab"}<PageThumb {sim} page={x.page} ua="mini" w={330} scale={0.2} />{:else}{@html mark(b, "win-mk")}{/if}</span><span class="win-l"><b>{tabName(i)}</b><small>{x.busy ? t("Загрузка...", "Loading...") : host(x.h[x.i] === "newtab" ? "UC Browser" : x.h[x.i] ?? "")}</small></span></button>
                <button type="button" tabindex="-1" class="win-x" aria-label={t("Закрыть окно", "Close window")} onclick={() => shut(i)}><Icon name="x" size="12px" /></button>
              </div>
            {/each}
            <button type="button" tabindex="-1" class="win-n" class:sel={wSel === sim.tabs.length} onclick={() => useWin(sim.tabs.length)}><Icon name="plus" size="13px" />{t("Новое окно", "New window")}</button>
          </div>
        {:else if view === "downloads"}
          <div class="dls" data-scroll>
            {#each dls as d, i (d.id)}
              <button type="button" tabindex="-1" class="dl" class:sel={i === dSel} class:playing={playing === d.id} onclick={() => useDl(i)}><Icon name={dlIcon[d.kind]} size="20px" />
                <span><b>{d.name}</b><u><i style:width="{Math.round((d.got / d.size) * 100)}%"></i></u><small>{d.st === "done" ? `${bytes(d.size, ru)}, ${playing === d.id ? t("играет", "playing") : t("готово", "finished")}` : `${bytes(Math.round(d.got), ru)} / ${bytes(d.size, ru)}, ${d.st === "run" ? t("идёт загрузка", "downloading") : t("пауза", "paused")}`}</small></span></button>
            {/each}
            <div class="dl-h">{t("Можно загрузить", "Files to download")}</div>
            {#each offers.filter(([n]) => !dls.some((d) => d.name === n)) as [n, kind, size], i (n)}
              <button type="button" tabindex="-1" class="dl" class:sel={dls.length + i === dSel} onclick={() => useDl(dls.length + i)}><Icon name={dlIcon[kind]} size="20px" /><span><b>{n}</b><small>{bytes(size, ru)}</small></span><Icon name="download-simple" size="15px" /></button>
            {:else}<p class="none">{t("Все файлы уже в списке. Страницы сохраняются через Меню, Инструменты.", "All files are in the list. Save pages from Menu, Tools.")}</p>{/each}
          </div>
        {:else if view === "data"}
          <div class="sheet dat">
            {#each [[t("Эта страница", "This page"), net.page], [t("Всего", "Total"), net.total]] as const as [l, c] (l)}
              <h5>{l}<b>-{net.saved(c)}%</b></h5>
              <p><span>{t("Без UC", "Without UC")}</span><em>{bytes(c.full, ru)}</em></p><u><i style:width={c.full ? "100%" : "0"}></i></u>
              <p><span>{t("Получено", "Received")}</span><em>{bytes(c.got, ru)}</em></p><u class="ok"><i style:width="{c.full ? Math.max(2, (c.got / c.full) * 100) : 0}%"></i></u>
            {/each}
            <button type="button" tabindex="-1" onclick={() => net.reset()}>{t("Обнулить счётчик", "Reset the counter")}</button>
          </div>
        {:else if view === "info"}
          <dl class="sheet"><dt>{t("Название", "Title")}</dt><dd>{sim.tab.title}</dd><dt>{t("Адрес", "Address")}</dt><dd>{sim.displayUrl(false)}</dd><dt>{t("Размер", "Size")}</dt><dd>{bytes(net.page.full, ru)}</dd><dt>{t("Получено", "Received")}</dt><dd>{bytes(net.page.got, ru)} (-{net.saved(net.page)}%)</dd></dl>
        {:else if view === "help"}
          <dl class="sheet ks">{#each [["2 4 6 8", t("листать страницу", "page up and down")], ["1, 3", t("в начало, в конец", "top, bottom")], ["5", t("страница вниз, общий вид", "page down, overview")], ["7", t("обновить", "refresh")], ["9", t("загрузки", "downloads")], ["0", t("ночной режим", "night mode")], ["*", t("ввести адрес", "enter URL")], ["#", t("окна", "windows")]] as [k, l] (k)}<dt>{k}</dt><dd>{l}</dd>{/each}</dl>
        {/if}
      </div>
    {/if}
    <EntryScreen {entry} mode />
    {#if picture}<div class="pic"><div class="pic-i"></div><span>{picture.name}, {bytes(picture.size, ru)}</span></div>{/if}
    {#if menu.open}<div class="veil" aria-hidden="true"></div><SoftMenu {menu} class="uc-menu" />{/if}
    {#if grid}
      <div class="veil" aria-hidden="true"></div>
      <div class="gm" role="menu">
        <div class="gm-t">{#each gTabs as s, i (s)}<button type="button" tabindex="-1" class:on={i === gTab} onclick={() => (gTab = i)}>{s}</button>{/each}</div>
        <div class="gm-g">{#each g as x, i (x.i)}<button type="button" role="menuitem" tabindex="-1" class:sel={i === gSel} class:on={x.on} disabled={x.off} onclick={() => pickG(i)}><Icon name={x.i} size="22px" /><small>{x.l}</small></button>{/each}</div>
      </div>
    {/if}
    {#if toast}<div class="toast" role="status">{toast}</div>{/if}
  </div>
  {#if !(opts.full && view === "page" && !start && !grid && !entry.open && !menu.open)}
    <div class="bar">
      <button type="button" tabindex="-1" onclick={left}>{softL}</button>
      <button type="button" tabindex="-1" class="mid" aria-label={t("Окна", "Windows")} onclick={() => { if (entry.open) return entry.tap?.next(); grid = false; menu.close(); if (view === "windows") view = "page"; else { wSel = sim.ti; go("windows"); } }}>{#if entry.open}{entry.tap?.mode}{:else if sim.find}{sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}{:else}<i>{sim.tabs.length}</i>{/if}</button>
      <button type="button" tabindex="-1" onclick={right}>{softR}</button>
    </div>
  {/if}
  <PhoneDialog bind:this={dlg} {sim} />
</div>

<style>
  .uc { display: flex; flex-direction: column; background: #fff; color: #1b2735; font: 12px/1.2 var(--op-12); --bg: #fff; --bg2: #e9f1fa; --ink: #1b2735; --ln: #d5dfea;
    --e-h: linear-gradient(var(--a), var(--z)); --e-sel: var(--s); --e-sel-ink: #fff; --d-s-bg: linear-gradient(var(--a), var(--z)); --d-s-h: 23px; --d-t-bg: var(--z); --d-t-ink: #fff; --d-border: 1px solid var(--d); --d-ic: var(--s);
    --opf: 2px solid var(--s); --opf-bg: #fff2e2; --opf-r: 2px; }
  .uc.night { --bg: #10151d; --bg2: #1a222e; --ink: #aab6c5; --ln: #2a3543; background: #10151d; color: var(--ink); --e-bg: #10151d; --e-ink: #aab6c5; --e-f-bg: #1a222e; --e-f-ink: #dfe7f0; --e-line: #2a3543; --e-link: #7db4f0; --d-bg: #1a222e; --d-ink: #dfe7f0; --opf-bg: #33291b; }
  .night .tabs, .night .bar, .night .scr-h, .night .scr-t { filter: brightness(.55); }
  .night .pg :global(.vp) { filter: invert(.9) hue-rotate(180deg); }
  .main { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  .tabs { flex: none; display: flex; align-items: flex-end; gap: 2px; height: 22px; padding: 0 3px; background: linear-gradient(var(--a), var(--z)); }
  .tabs button { flex: 0 1 92px; min-width: 0; height: 18px; border: 0; border-radius: 4px 4px 0 0; padding: 0 6px; color: #dceafb; background: rgba(0, 0, 0, .2); text-align: left; } .tabs button.on { flex-basis: 120px; height: 20px; color: #10233a; background: linear-gradient(#fff, #e3eefa); }
  .tabs span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tabs .plus { flex: none; width: 22px; text-align: center; padding: 0; font-size: 12px; color: #fff; }
  .pg { position: absolute; inset: 0; } .pg :global(.op-narrow) { --ff: var(--op-12); --fs: 12px; --lens: 2px solid #ff8a1f; }
  [data-font="0"] .pg :global(.op-narrow) { --ff: var(--op-10); --fs: 10px; } [data-font="2"] .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 15px; -webkit-font-smoothing: antialiased; }
  .load { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; height: 15px; background: var(--bg2); border-top: 1px solid var(--ln); font: 10px/14px var(--op-10); text-align: center; } .load i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(#ffc27a, var(--s)); opacity: .75; } .load span { position: relative; }

  .hm { position: absolute; inset: 0; } .hm-in { position: absolute; inset: 0; overflow-y: auto; scrollbar-width: none; background: linear-gradient(var(--bg), var(--bg2)); display: flex; flex-direction: column; }
  .hm-in::-webkit-scrollbar { display: none; }
  .hm button { border: 0; background: transparent; padding: 0; }
  .hm-f { flex: none; display: grid; grid-template-columns: 3fr 2fr; gap: 5px; padding: 6px; background: color-mix(in srgb, var(--a) 24%, var(--bg)); }
  .hm-f button { display: flex; align-items: center; gap: 4px; height: 23px; padding: 0 5px; border: 1px solid var(--z); border-radius: 3px; background: var(--bg); color: #7a8796; white-space: nowrap; overflow: hidden; }
  .hm-t { flex: none; display: flex; border-bottom: 2px solid var(--s); padding: 5px 4px 0; gap: 2px; } .hm-t button { flex: 1 1 auto; height: 20px; border-radius: 3px 3px 0 0; color: var(--ink); white-space: nowrap; } .hm-t button.on { background: var(--s); color: #fff !important; }
  .gr { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); align-content: space-evenly; gap: 6px 2px; padding: 8px 4px; }
  .gr button { display: grid; justify-items: center; gap: 4px; padding: 3px 0; } .gr i { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 9px; color: #fff; background: linear-gradient(160deg, rgba(255, 255, 255, .42), transparent 55%), var(--c); box-shadow: 0 1px 2px rgba(0, 0, 0, .35); }
  .gr small, .dial small { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dial { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); align-content: space-evenly; gap: 6px; padding: 8px 6px; } .dial button { display: grid; justify-items: center; gap: 3px; min-width: 0; padding: 2px; }
  .dl-p { position: relative; display: block; width: 100%; height: 52px; border: 1px solid var(--ln); overflow: hidden; background: #fff; } .dl-p em { position: absolute; right: 0; bottom: 0; padding: 0 4px; font-style: normal; color: #fff; background: var(--z); } .dl-p.add { display: grid; place-items: center; background: var(--bg2); color: var(--z); font-size: 24px; }
  .hm button.sav { flex: none; display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-top: 1px solid var(--ln); text-align: left; background: var(--bg); } .sav :global(svg) { color: var(--s); }

  .scr { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); }
  .scr-h, .scr-t { flex: none; background: linear-gradient(var(--a), var(--z)); color: #fff; } .scr-h { padding: 4px 8px; } .scr-t { display: flex; gap: 2px; padding: 3px 4px 0; } .scr-t button { flex: 1; height: 20px; border: 0; border-radius: 3px 3px 0 0; background: rgba(0, 0, 0, .18); color: #fff; } .scr-t button.on { background: var(--bg); color: var(--ink); }
  .scr :global(.uc-list) { position: relative; flex: 1; border: 0; --m-bg: var(--bg); --m-ink: var(--ink); --m-row: 32px; --m-line: var(--ln); --m-sel: var(--s); --m-ic: var(--z); }
  .none { margin: 10px 9px; opacity: .75; }
  .win, .dls { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; position: relative; }
  .win-r { display: flex; border-bottom: 1px solid var(--ln); } .win-r button { border: 0; background: transparent; } .win-b { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 5px 7px; text-align: left; }
  .win-p { flex: none; width: 66px; height: 46px; border: 1px solid var(--ln); background: #fff; overflow: hidden; display: grid; place-items: center; } .win-p :global(.win-mk) { --s: 30px; } .win-l { min-width: 0; display: grid; gap: 2px; } .win-l b, .win-l small { font-weight: 400; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .win-l small { opacity: .65; } .cur .win-l b { font-weight: 700; }
  .win-x { flex: none; width: 34px; } .win-n { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; height: 30px; border: 0; background: var(--bg2); color: inherit; }
  .win-r.sel, .win-n.sel, .dl.sel { background: var(--s); color: #fff; }
  .dl { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 4px 8px; border: 0; border-bottom: 1px solid var(--ln); background: transparent; text-align: left; } .dl > span { flex: 1; min-width: 0; display: grid; gap: 2px; } .dl b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dl small { font-size: 12px; opacity: .8; }
  .dl u, .dat u { display: block; height: 6px; background: rgba(120, 140, 160, .35); } .dl u i { display: block; height: 100%; background: linear-gradient(#8fd14f, #3c8d1b); } .dl.playing :global(svg:first-child) { animation: bob .3s steps(2) infinite; } @keyframes bob { 50% { transform: translateY(-3px); } }
  .dl-h { padding: 4px 8px; background: var(--bg2); opacity: .85; }
  .sheet { flex: 1; margin: 0; padding: 7px 9px; overflow-y: auto; } .sheet dt { color: var(--s); } .sheet dd { margin: 0 0 6px; overflow-wrap: anywhere; } .ks { display: grid; grid-template-columns: 58px 1fr; align-content: start; }
  .dat h5 { display: flex; justify-content: space-between; margin: 8px 0 3px; font: inherit; font-weight: 700; } .dat h5 b { color: #3c8d1b; } .dat p { display: flex; justify-content: space-between; margin: 5px 0 2px; } .dat em { font-style: normal; } .dat u { height: 11px; } .dat u i { display: block; height: 100%; background: linear-gradient(#c3cedb, #8b9aac); } .dat u.ok i { background: linear-gradient(#ffc27a, var(--s)); }
  .dat button { display: block; margin: 14px auto 0; padding: 4px 12px; border: 1px solid var(--z); border-radius: 3px; background: var(--bg2); }
  .pic { position: absolute; inset: 0; z-index: 12; display: grid; place-content: center; justify-items: center; gap: 8px; background: #000; color: #fff; } .pic-i { width: 222px; height: 160px; background: radial-gradient(90% 60% at 70% 18%, #fff8, transparent 60%), linear-gradient(180deg, #0d3b66, #1f7fb3 46%, #9bdcf2 58%, #0c5579 59%, #062a40); clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); position: relative; } .pic-i::after { content: ""; position: absolute; left: 24%; top: 26%; width: 52%; height: 52%; background: linear-gradient(120deg, #fff, #cfe9f5 50%, #8fc8e2); clip-path: polygon(0 62%, 24% 22%, 42% 36%, 60% 0, 100% 62%, 84% 92%, 14% 100%); }
  .veil { position: absolute; inset: 0; z-index: 18; background: rgba(0, 0, 0, .34); }
  .main :global(.uc-menu) { left: 0; bottom: 0; min-width: 150px; max-width: 94%; --m-bg: var(--bg); --m-ink: var(--ink); --m-border: 1px solid var(--d); --m-sel: var(--s); --m-line: var(--ln); --m-row: 24px; --m-pad: 2px 9px; }
  .gm { position: absolute; left: 0; right: 0; bottom: 0; z-index: 20; background: linear-gradient(var(--bg), var(--bg2)); border-top: 2px solid var(--s); color: var(--ink); }
  .gm-t { display: flex; background: linear-gradient(var(--a), var(--z)); } .gm-t button { flex: 1; height: 23px; border: 0; background: transparent; color: #e3effc; } .gm-t button.on { background: var(--bg); color: var(--ink); }
  .gm-g { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; padding: 7px 4px; } .gm-g button { display: grid; justify-items: center; align-content: center; gap: 4px; min-width: 0; height: 52px; padding: 0; border: 1px solid transparent; border-radius: 4px; background: transparent; } .gm-g :global(svg) { color: var(--z); } .night .gm-g :global(svg) { color: var(--a); } .gm-g small { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: -.3px; }
  .gm-g .on :global(svg) { color: var(--s); } .gm-g button.sel { background: color-mix(in srgb, var(--s) 24%, var(--bg)); border-color: var(--s); } .gm-g button:disabled { opacity: .38; }
  .toast { position: absolute; left: 50%; bottom: 14px; z-index: 30; transform: translateX(-50%); max-width: 92%; padding: 5px 10px; border-radius: 4px; background: rgba(16, 26, 40, .9); color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar { flex: none; position: relative; z-index: 25; display: grid; grid-template-columns: 1fr auto 1fr; height: 23px; background: linear-gradient(var(--a), var(--z)); color: #fff; border-top: 1px solid var(--d); } .bar button { border: 0; background: transparent; padding: 0 8px; text-align: left; } .bar button:last-child { text-align: right; } .bar .mid { display: grid; place-items: center; min-width: 40px; } .mid i { display: grid; place-items: center; width: 18px; height: 14px; border: 1px solid #fff; border-top-width: 3px; font: 10px/1 var(--op-10); }
</style>
