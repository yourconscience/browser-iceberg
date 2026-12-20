<!--
  Web Browser for S60, 2007: opens on the bookmarks view; pages keep a wide layout and an arrow pointer
  driven by the pad moves over them; the Mini Map appears while scrolling; key 8 shows the whole page;
  Back opens the visual history; pressing and holding the pad shows the toolbar. The number keys are
  the shortcuts of the Nokia manuals: 1 bookmarks, 2 find, 3 back, 5 windows, 8 overview, 9 address,
  0 home page, * and # zoom.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { EVENTS } from "$lib/catalog";
  import { savePage } from "$sim/parts/menus";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { MenuCtl, type Item } from "./kit/menu.svelte";
  import { EntryCtl } from "./kit/entry.svelte";
  import { MultiTap } from "./kit/multitap.svelte";
  import { Pointer } from "./kit/pointer.svelte";
  import PointerArrow from "./kit/PointerArrow.svelte";
  import { ago, host } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import PageThumb from "./kit/PageThumb.svelte";
  import SoftMenu from "./kit/SoftMenu.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";
  import TextField from "./kit/TextField.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = sim.getState("home", "home.ice/");

  const nav = new LinkNav();
  const menu = new MenuCtl();
  const list = new MenuCtl();
  menu.digits = list.digits = false;
  list.wrap = false;
  // svelte-ignore state_referenced_locally
  const entry = new EntryCtl(sim);

  interface Opts { map: boolean; hist: boolean; load: 0 | 1; font: 0 | 1 | 2; full: boolean; popups: boolean }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { map: true, hist: true, load: 0, font: 1, full: false, popups: true }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  type View = "page" | "list" | "history" | "info";
  let view = $state<View>("page");
  let mode = $state<"fit" | "wide" | "over">("wide");
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let bar = $state(-1);
  let hSel = $state(0);
  let mini = $state(false);
  let searching = $state(false);
  let q = $state("");
  const WIDE = 430;

  const start = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => {
      nav.reset(); ptr.reset(); bar = -1; searching = false;
      mode = "wide";
      if (p.kind === "newtab") marks(); else { view = "page"; list.stack = []; }
    });
  });
  $effect(() => { const on = opts.load === 0; if (on !== (sim.caps.img === 1)) untrack(() => { if (sim.page) sim.setCap("img", on); else sim.capsOverride = { img: on ? 1 : 0 }; }); });

  // ---------- the pointer ----------
  const ptr = new Pointer(nav);
  let scrolls = 0, mapId: ReturnType<typeof setTimeout> | undefined;
  let scrollY = $state(0);
  let scrollX = $state(0);
  function scrolled() {
    const v = nav.vp;
    if (!v) return;
    scrollY = v.scrollTop; scrollX = v.scrollLeft;
    if (!opts.map || mode !== "wide") return;
    if (++scrolls >= 3) mini = true;
    clearTimeout(mapId);
    mapId = setTimeout(() => { mini = false; scrolls = 0; }, 750);
  }

  // ---------- lists: bookmarks, feeds, saved pages, windows, settings ----------
  type Which = "marks" | "recent" | "feeds" | "saved" | "windows" | "settings" | "links";
  let which = $state<Which>("marks");
  type Copy = { url: string; title: string };
  // svelte-ignore state_referenced_locally
  let copies = $state<Copy[]>(sim.getState<Copy[]>("saved", []));
  const names = $derived<Record<Which, string>>({ marks: t("Закладки", "Bookmarks"), recent: t("Недавно посещённые", "Recently visited pages"), feeds: t("Веб-каналы", "Web feeds"), saved: t("Сохранённые страницы", "Saved pages"), windows: t("Окна", "Windows"), settings: t("Параметры", "Settings"), links: t("Часто посещаемые", "Frequently used links") });
  const open = (u: string) => { view = "page"; list.stack = []; sim.go(u); };
  function items(w: Which): Item[] {
    if (w === "marks") return [
      { label: t("Ввести веб-адрес", "Go to web address"), icon: "globe", value: "9", act: address },
      { label: t("Начальная страница", "Start page"), icon: "house", sub: host(sim.homeUrl), act: () => open(sim.homeUrl) },
      { label: names.recent, icon: "folder", act: () => show("recent") }, { label: names.feeds, icon: "rss", act: () => show("feeds") }, { label: names.saved, icon: "folder", act: () => show("saved") },
      ...sim.bookmarks.map((x) => ({ label: x.title, sub: host(x.url), icon: "globe-simple", id: x.url, act: () => open(x.url) })),
    ];
    if (w === "recent" || w === "links") return [...sim.visits].reverse().slice(0, w === "links" ? 6 : 30).map((v) => ({ label: v.title, sub: `${host(v.url)}, ${ago(sim, v.at)}`, icon: "globe-simple", id: v.url, act: () => open(v.url) }));
    if (w === "feeds") return EVENTS.filter(([y]) => y <= sim.year).slice(-14).reverse().map(([y, r, e]) => ({ label: ru ? r : e, sub: `${t("Ледовые ведомости", "The Ice Gazette")}, ${y}`, icon: "rss", act: () => open("news.ice/") }));
    if (w === "saved") return copies.map((c) => ({ label: c.title, sub: host(c.url), icon: "floppy-disk", id: c.url, act: () => open(c.url) }));
    if (w === "windows") return sim.tabs.map((x, i) => ({ label: x.page?.kind === "newtab" ? names.marks : x.title || t("Загрузка", "Loading"), sub: host(x.h[x.i] ?? "").replace("newtab", ""), icon: i === sim.ti ? "check" : "browser", act: () => { if (i === sim.ti) { view = start ? "list" : "page"; if (start) show("marks"); else list.stack = []; } else { seen = null; sim.switchTab(i); } } })).concat([{ label: t("Новое окно", "New window"), sub: "", icon: "plus", act: () => sim.newTab() }]);
    const on = t("Вкл.", "On"), off = t("Выкл.", "Off");
    const sw = (label: string, k: "map" | "hist" | "popups", v = opts[k] ? on : off): Item => ({ label, value: v, act: () => { opts[k] = !opts[k]; save(); again(); } });
    return [
      { label: t("Начальная страница", "Homepage"), sub: host(sim.homeUrl), act: () => entry.ask(t("Начальная страница", "Homepage"), host(sim.homeUrl), (v) => { if (v.trim()) { sim.homeUrl = v.trim(); sim.setState("home", sim.homeUrl); } again(); }, true) },
      sw(t("Мини-карта", "Mini map"), "map"), sw(t("Список истории", "History list"), "hist"), sw(t("Блокировка всплыв. окон", "Block pop-ups"), "popups"),
      { label: t("Загружать", "Load content"), value: opts.load ? t("Только текст", "Text only") : t("Всё", "All"), act: () => { opts.load = opts.load ? 0 : 1; save(); again(); } },
      { label: t("Размер шрифта", "Font size"), value: [t("Мелкий", "Small"), t("Обычный", "Normal"), t("Крупный", "Large")][opts.font], act: () => { opts.font = ((opts.font + 1) % 3) as 0; save(); again(); } },
      { label: t("Размер экрана", "Screen size"), value: opts.full ? t("Весь экран", "Full screen") : t("С клавишами", "Softkeys"), act: () => { opts.full = !opts.full; save(); again(); } },
    ];
  }
  function show(w: Which, sel = 0) { which = w; view = "list"; bar = -1; searching = false; list.stack = [{ title: names[w], items: items(w), sel }]; }
  const again = () => show(which, list.top?.sel ?? keep);
  let keep = 0;
  $effect(() => { if (list.top) keep = list.top.sel; });
  const marks = () => show("marks");
  list.onclose = () => {};
  entry.oncancel = () => { if (view === "list") again(); };
  entry.bind(nav, () => t("Ввод текста", "Edit text"));
  function address() { entry.ask(t("Веб-адрес", "Web address"), "", (v) => { if (v.trim()) open(v); else if (view === "list") again(); }, true); }
  function find() { view = "page"; list.stack = []; searching = true; q = sim.find?.q ?? ""; }
  $effect(() => { if (searching) { const s = q; untrack(() => sim.findIn(s)); } });
  const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];
  function zoom(d: 1 | -1) { const i = ZOOMS.findIndex((z) => z >= sim.zoom - 0.01); sim.setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 2 : i) + d))]); tip(`${Math.round(sim.zoom * 100)}%`); }
  let note = $state("");
  let noteId: ReturnType<typeof setTimeout> | undefined;
  function tip(s: string) { note = s; clearTimeout(noteId); noteId = setTimeout(() => (note = ""), 1500); }
  function mark() { const on = sim.isBookmarked(); sim.toggleBookmark(); tip(on ? t("Закладка удалена", "Bookmark deleted") : t("Закладка сохранена", "Bookmark saved")); }
  function keepPage() { copies = [{ url: sim.url, title: sim.tab.title }, ...copies.filter((c) => c.url !== sim.url)]; sim.setState("saved", $state.snapshot(copies)); tip(t("Страница сохранена", "Page saved")); }
  function history() { bar = -1; hSel = Math.max(0, sim.tab.i - 1); view = "history"; }
  function jump(i = hSel) { view = "page"; if (i === sim.tab.i) return; sim.tab.i = i; sim.load(); }
  function overview() { view = "page"; list.stack = []; bar = -1; if (mode === "over") void pv?.zoomIn(); else { sim.setZoom(1); void pv?.zoomOut(); } }

  const pageMenu = $derived<Item[]>([
    { label: t("Открыть", "Open"), disabled: !nav.cur, act: () => nav.click() },
    { label: t("Ввести веб-адрес", "Go to web address"), act: address },
    { label: t("Закладки", "Bookmarks"), act: marks },
    { label: sim.isBookmarked() ? t("Удалить закладку", "Delete bookmark") : t("Сохр. как закладку", "Save as bookmark"), act: mark },
    { label: t("Навигация", "Navigation options"), items: [
      { label: t("Обновить", "Reload"), act: () => sim.reload() }, { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: t("История", "History"), disabled: !sim.canBack, act: history },
      { label: t("Обзор страницы", "Page overview"), act: overview }, { label: t("Начальная страница", "Homepage"), act: () => sim.home() } ] },
    { label: t("Масштаб", "Zoom options"), items: ZOOMS.map((z) => ({ label: `${z * 100}%`, checked: sim.zoom === z, act: () => sim.setZoom(z) })) },
    { label: t("Найти", "Find text"), act: find },
    { label: t("Окно", "Window"), items: [{ label: t("Переключить", "Switch window"), act: () => show("windows", sim.ti) }, { label: t("Новое окно", "New window"), act: () => sim.newTab() }, { label: t("Закрыть окно", "Close window"), disabled: sim.tabs.length < 2, act: () => { seen = null; sim.closeTab(); } }, { label: t("Блокировать всплыв.", "Block pop-ups"), checked: opts.popups, act: () => { opts.popups = !opts.popups; save(); } }] },
    { label: t("Сервис", "Tools"), items: [{ label: t("Сохранить страницу", "Save page"), act: keepPage }, { label: t("Панель инструментов", "Show toolbar"), act: () => (bar = 0) }, { label: t("О странице", "Page info"), act: () => (view = "info") }, { label: t("Отправить на компьютер", "Send to computer"), act: () => { savePage(sim); tip(t("Файл отправлен", "File sent")); } }] },
    { label: t("Параметры", "Settings"), act: () => show("settings") },
    { label: t("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const listMenu = $derived<Item[]>([
    ...(which === "settings" ? [{ label: t("Изменить", "Change"), act: () => list.top!.items[keep].act?.() }] : [{ label: t("Открыть", "Open"), disabled: !list.item, act: () => list.top!.items[keep].act?.() }]),
    ...(which === "windows" ? [{ label: t("Закрыть окно", "Close window"), disabled: keep >= sim.tabs.length || sim.tabs.length < 2, act: () => { sim.closeTab(keep); show("windows", Math.min(keep, sim.tabs.length - 1)); } }] : []),
    { label: t("Ввести веб-адрес", "Go to web address"), act: address },
    ...(which === "marks" ? [{ label: t("Управление закладками", "Bookmark manager"), items: [
      { label: t("Добавить", "Add bookmark"), act: () => entry.ask(t("Адрес закладки", "Bookmark address"), "", (v) => { const u = v.trim().replace(/^https?:\/\//, ""); if (u && !sim.isBookmarked(u)) sim.toggleBookmark(u, u); again(); }, true) },
      { label: t("Переименовать", "Edit"), disabled: !list.item?.id, act: () => { const x = sim.bookmarks.find((m) => m.url === list.item!.id)!; entry.ask(t("Имя закладки", "Bookmark name"), x.title, (v) => { if (v.trim()) { sim.toggleBookmark(x.url); sim.toggleBookmark(x.url, v.trim()); } again(); }); } },
      { label: t("Удалить", "Delete"), disabled: !list.item?.id, act: () => { sim.toggleBookmark(list.item!.id!); show("marks", Math.max(0, keep - 1)); } } ] }] : []),
    ...(which === "saved" ? [{ label: t("Удалить", "Delete"), disabled: !list.item, act: () => { copies = copies.filter((c) => c.url !== list.item!.id); sim.setState("saved", copies); again(); } }] : []),
    { label: t("Удалить личные данные", "Clear privacy data"), items: [{ label: t("История", "History"), act: () => { sim.visits = []; again(); tip(t("История удалена", "History cleared")); } }, { label: t("Всё", "All"), act: () => { sim.visits = []; copies = []; sim.setState("saved", []); again(); tip(t("Данные удалены", "Data cleared")); } }] },
    ...(which !== "settings" ? [{ label: t("Параметры", "Settings"), act: () => show("settings") }] : []),
    { label: t("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const tools = $derived([
    { l: names.links, i: "star", act: () => show("links") }, { l: t("Обзор страницы", "Page overview"), i: "frame-corners", act: overview }, { l: t("Найти", "Find"), i: "magnifying-glass", act: find },
    { l: t("Обновить", "Reload"), i: "arrow-clockwise", act: () => sim.reload() }, { l: t("Закладка", "Bookmark"), i: "bookmark-simple", act: mark }, { l: names.feeds, i: "rss", act: () => show("feeds") },
  ]);

  // ---------- soft keys ----------
  const softL = $derived(entry.open ? "OK" : menu.open ? t("Выбрать", "Select") : searching ? t("Далее", "Next") : view === "history" ? t("Открыть", "Open") : t("Функции", "Options"));
  const softR = $derived(entry.open ? (entry.value ? t("Стереть", "Clear") : t("Отмена", "Cancel")) : menu.open || view === "history" || mode === "over" ? t("Отмена", "Cancel") : searching ? t("Готово", "Close") : busy ? t("Отмена", "Cancel") : view === "list" && which === "marks" ? t("Выход", "Exit") : t("Назад", "Back"));
  function left() {
    if (entry.open) return entry.enter();
    if (menu.open) return menu.pick();
    if (searching) return sim.findStep(1);
    if (view === "history") return jump();
    menu.show(view === "list" ? listMenu : pageMenu);
  }
  function right() {
    if (entry.open) return entry.clear();
    if (menu.open) return menu.back();
    if (bar >= 0) { bar = -1; return; }
    if (searching) { searching = false; sim.find = null; return; }
    if (view === "history" || view === "info") { view = "page"; return; }
    if (busy) return sim.stop();
    if (view === "list") {
      if (which !== "marks" && start) return marks();
      if (!start) { view = "page"; list.stack = []; return; }
      if (sim.canBack) { seen = null; sim.back(); return; }
      return sim.exit();
    }
    if (mode === "over") { mode = "wide"; return; }
    if (sim.canBack) { if (opts.hist && sim.tab.h.length > 1) history(); else sim.back(); } else marks();
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) return dlg?.key(k, typing) ?? false;
    if (entry.open) return entry.key(k, typing);
    if (menu.open) return menu.key(k);
    if (k === "SoftLeft") { left(); return true; }
    if (k === "SoftRight") { right(); return true; }
    if (searching) {
      if (k === "Enter" || k === "ArrowDown") { sim.findStep(1); return true; }
      if (k === "ArrowUp") { sim.findStep(-1); return true; }
      if (k === "Escape") { right(); return true; }
      return typing ? false : findTap.key(findEl!, k);
    }
    if (typing) return false;
    if (k === "Escape" && (view === "history" || view === "info" || bar >= 0 || mode === "over" || (view === "list" && !start))) { right(); return true; }
    if (view === "history") {
      const n = sim.tab.h.length;
      if (k === "ArrowLeft" || k === "ArrowUp") hSel = Math.max(0, hSel - 1); else if (k === "ArrowRight" || k === "ArrowDown") hSel = Math.min(n - 1, hSel + 1); else if (k === "Enter") jump(); else if (k === "GoBack" || k === "Backspace") right(); else return false;
      return true;
    }
    if (bar >= 0) {
      if (k === "ArrowRight") bar = (bar + 1) % tools.length; else if (k === "ArrowLeft") bar = (bar + tools.length - 1) % tools.length;
      else if (k === "Enter") { const x = tools[bar]; bar = -1; x.act(); } else bar = -1;
      return true;
    }
    if (view === "list") {
      if (k === "Backspace") { if (which === "marks" && list.item?.id) { sim.toggleBookmark(list.item.id); show("marks", Math.max(0, keep - 1)); } else right(); return true; }
      if (k === "9") { address(); return true; }
      if (k === "0") { open(sim.homeUrl); return true; }
      return /^(Arrow|Enter)/.test(k) ? list.key(k) : false;
    }
    if (view === "info") { if (k === "Enter" || k === "GoBack" || k === "Backspace") { view = "page"; return true; } return false; }
    if (pv && mode === "over" && k !== "8" && pv.key(k)) return true;
    switch (k) {
      case "1": marks(); break;
      case "2": find(); break;
      case "3": case "GoBack": case "Backspace": if (sim.canBack) sim.back(); else marks(); break;
      case "5": show("windows", sim.ti); break;
      case "8": overview(); break;
      case "9": address(); break;
      case "0": sim.home(); break;
      case "*": zoom(1); break;
      case "#": zoom(-1); break;
      case "HoldEnter": bar = 0; break;
      case "Enter": if (!nav.click()) bar = 0; break;
      case "ArrowUp": case "ArrowDown": case "ArrowLeft": case "ArrowRight": ptr.move(k, e.repeat); break;
      default: return false;
    }
    return true;
  };
  // svelte-ignore state_referenced_locally
  const findTap = new MultiTap(sim.lang === "ru");
  let findEl = $state<HTMLInputElement>();
  const pageH = $derived.by(() => { scrollY; sim.page; return nav.vp?.scrollHeight ?? 1; });
  const MS = 84 / WIDE;
</script>

<div class="op s6" data-font={opts.font}>
  {#if !opts.full || view !== "page"}
    <div class="top"><span class="sig"><i></i><i></i><i></i><i></i></span><b>{view === "list" ? names[which] : view === "history" ? t("История", "History") : busy ? t("Открывается страница", "Opening page") : sim.tab?.title}</b><span class="bat"><i></i><i></i><i></i><i></i></span></div>
  {/if}
  <div class="main">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="pg" bind:clientWidth={ptr.w} bind:clientHeight={ptr.h} onpointerdown={(e) => { const r = e.currentTarget.getBoundingClientRect(); ptr.put((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}>
      {#if !start}<PageView bind:this={pv} bind:mode {sim} {nav} ua="classic" wide={WIDE} into="wide" onscroll={scrolled} />{/if}
      {#if !start && mode === "wide" && view === "page" && !entry.open}
        <PointerArrow p={ptr} />
      {/if}
      {#if mini && mode === "wide" && view === "page"}
        {@const vh = 116}{@const ph = pageH * MS}{@const ry = scrollY * MS}{@const off = Math.max(0, Math.min(ph - vh, ry - vh / 2 + 24))}
        <div class="mm" aria-hidden="true"><div class="mm-p"><PageThumb {sim} page={sim.page} ua="classic" w={WIDE} scale={MS} y={off / MS} /></div><i style:left="{scrollX * MS}px" style:top="{ry - off}px" style:width="{ptr.w * MS}px" style:height="{ptr.h * MS}px"></i></div>
      {/if}
    </div>
    {#if busy}<div class="prog"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}
    {#if view === "list"}
      <div class="scr">{#if list.top?.items.length}<SoftMenu menu={list} class="s6-list" />{:else}<p class="none">{which === "saved" ? t("Нет сохранённых страниц. Откройте страницу: Функции, Сервис, Сохранить страницу.", "No saved pages. On a page choose Options, Tools, Save page.") : t("Здесь появятся посещённые страницы.", "Pages you visit appear here.")}</p>{/if}</div>
    {:else if view === "history"}
      <div class="vh"><div class="vh-s" style:transform="translateX({92 - hSel * 104}px)">
        {#each sim.tab.h as u, i (i)}<button type="button" tabindex="-1" class:sel={i === hSel} class:cur={i === sim.tab.i} aria-label={host(u)} onclick={() => { if (i === hSel) jump(); else hSel = i; }}>{#if u === "newtab"}<span class="vh-n"><Icon name="bookmark-simple" size="30px" /></span>{:else}<PageThumb {sim} url={u} ua="classic" w={WIDE} scale={0.23} />{/if}</button>{/each}
      </div><b>{sim.tab.h[hSel] === "newtab" ? names.marks : host(sim.tab.h[hSel] ?? "")}</b><small>{hSel + 1} / {sim.tab.h.length}{hSel === sim.tab.i ? `, ${t("открыта сейчас", "open now")}` : ""}</small></div>
    {:else if view === "info"}
      <dl class="info"><dt>{t("Название", "Title")}</dt><dd>{sim.tab.title}</dd><dt>{t("Адрес", "Address")}</dt><dd>{sim.displayUrl(false)}</dd><dt>{t("Размер", "Size")}</dt><dd>{(new TextEncoder().encode(sim.page?.html ?? "").length / 1024).toFixed(1)} {t("КБ", "KB")}</dd><dt>{t("Изображения", "Images")}</dt><dd>{(sim.page?.html.match(/<img/g) ?? []).length}</dd></dl>
    {/if}
    {#if entry.open && entry.tap}
      <div class="en"><div class="en-t"><span>{entry.title}</span><em>{entry.tap.mode}</em></div>
        <div class="en-f"><TextField bind:value={entry.value} bind:el={entry.el} tap={entry.tap} label={entry.title} select={!entry.url} /></div>
        {#each entry.list as x, i (x.url)}<button type="button" tabindex="-1" class:sel={i === entry.sug} onclick={() => entry.enter(i)}><Icon name="globe-simple" size="13px" /><span>{host(x.url)}</span></button>{/each}</div>
    {/if}
    {#if searching}<div class="fd"><Icon name="magnifying-glass" size="14px" /><div><TextField bind:value={q} bind:el={findEl} tap={findTap} label={t("Найти", "Find text")} /></div><em>{sim.find?.count ? `${sim.find.index + 1}/${sim.find.count}` : q ? "0" : findTap.mode}</em></div>{/if}
    {#if bar >= 0}<div class="tb"><b>{tools[bar].l}</b><div>{#each tools as x, i (x.i)}<button type="button" tabindex="-1" class:sel={i === bar} aria-label={x.l} onclick={() => { bar = -1; x.act(); }}><Icon name={x.i} size="20px" /></button>{/each}</div></div>{/if}
    {#if note}<div class="note" role="status">{note}</div>{/if}
    {#if menu.open}<SoftMenu {menu} cascade class="s6-menu" />{/if}
  </div>
  {#if !opts.full || view !== "page" || menu.open || entry.open || searching}
    <div class="soft"><button type="button" tabindex="-1" onclick={left}>{softL}</button><button type="button" tabindex="-1" onclick={right}>{softR}</button></div>
  {/if}
  <PhoneDialog bind:this={dlg} {sim} />
</div>

<style>
  .s6 { display: flex; flex-direction: column; background: #fff; color: #10233b; font: 13px/1.25 var(--op-open); --opf: 1px solid #2a66c8; --opf-off: 1px; --opf-bg: rgba(90, 160, 240, .32); --lens: 2px solid #e0141c; --lens-dim: rgba(10, 25, 50, .22);
    --d-s-bg: linear-gradient(#3f78b8, #143a68); --d-s-h: 22px; --d-t-bg: linear-gradient(#e8f1fb, #bcd4ee); --d-r: 5px; --d-border: 1px solid #2b5a90; }
  .top { flex: none; display: flex; align-items: center; gap: 6px; height: 20px; padding: 0 5px; color: #fff; background: linear-gradient(#5a97d8, #215592 55%, #17406f); } .top b { flex: 1; min-width: 0; font-weight: 600; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sig, .bat { display: flex; align-items: flex-end; gap: 1px; height: 12px; } .sig i { width: 3px; background: #fff; height: 4px; } .sig i:nth-child(2) { height: 6px; } .sig i:nth-child(3) { height: 9px; } .sig i:nth-child(4) { height: 12px; } .bat i { width: 3px; height: 12px; background: #b5f06e; } .bat i:last-child { opacity: .35; }
  .main { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; }
  .pg :global(.wide .pr) { padding: 8px 8px 16px; } .pg :global(.wide .pr .site) { font: 13px/1.35 var(--op-open); } .pg :global(.wide .pr .site > p), .pg :global(.wide .pr .site li), .pg :global(.wide .pr .site dd), .pg :global(.wide .pr .floe-tag) { max-width: 218px; } .pg :global(.wide .pr .infobox) { float: none; max-width: 218px; margin: 0 0 8px; } .pg :global(.wide .pr .gc) { margin: -8px -8px -16px; } .pg :global(.wide .pr h1) { font-size: 20px; }
  [data-font="0"] .pg :global(.wide .pr .site) { font-size: 11px; } [data-font="2"] .pg :global(.wide .pr .site) { font-size: 15px; }
  .mm { position: absolute; right: 6px; bottom: 6px; z-index: 5; width: 86px; height: 118px; border: 1px solid #29486e; opacity: .86; overflow: hidden; background: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, .5); } .mm-p { width: 84px; height: 116px; overflow: hidden; } .mm i { position: absolute; border: 2px solid #e0141c; background: rgba(224, 20, 28, .08); }
  .prog { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; height: 5px; background: rgba(20, 45, 80, .35); } .prog i { display: block; height: 100%; background: linear-gradient(#9fd0ff, #2f7fdc); }
  .scr { position: absolute; inset: 0; z-index: 8; background: linear-gradient(#fff, #dbe8f6); } .scr :global(.s6-list) { inset: 0; border: 0; --m-bg: transparent; --m-ink: #10233b; --m-row: 33px; --m-line: #cfdeee; --m-sel: linear-gradient(#a9d0fa, #5b9ce4); --m-sel-ink: #04172e; --m-ic: #2f6db5; } .none { margin: 14px 12px; color: #44607f; }
  .main :global(.s6-menu) { left: calc(4px + var(--lv) * 34px); bottom: calc(3px + var(--lv) * 10px); width: 182px; max-height: 268px; border-radius: 4px; --m-bg: linear-gradient(#fdfeff, #d7e6f6); --m-border: 1px solid #24517f; --m-row: 24px; --m-line: rgba(60, 110, 165, .18); --m-sel: linear-gradient(#a9d0fa, #5b9ce4); --m-sel-ink: #04172e; box-shadow: 2px 3px 9px rgba(0, 0, 0, .5); }
  .soft { flex: none; position: relative; z-index: 25; display: flex; justify-content: space-between; height: 22px; color: #fff; background: linear-gradient(#3f78b8, #143a68); } .soft button { min-width: 42%; border: 0; background: transparent; padding: 0 8px; text-align: left; font-weight: 600; } .soft button + button { text-align: right; }
  .vh { position: absolute; inset: 0; z-index: 9; display: flex; flex-direction: column; justify-content: center; gap: 8px; color: #fff; background: radial-gradient(80% 60% at 50% 45%, #38608f, #0a1a30); text-align: center; overflow: hidden; } .vh-s { display: flex; gap: 8px; margin-left: -20px; transition: transform .2s ease-out; } .vh-s button { flex: none; width: 96px; height: 124px; padding: 0; border: 2px solid rgba(255, 255, 255, .45); background: #fff; overflow: hidden; opacity: .6; transform: scale(.82); transition: transform .2s, opacity .2s; } .vh-s .sel { opacity: 1; transform: scale(1.12); border-color: #8cc6ff; box-shadow: 0 6px 16px #000; } .vh-s .cur { border-style: double; } .vh-n { display: grid; place-items: center; height: 100%; color: #2f6db5; } .vh b { margin-top: 10px; padding: 0 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .vh small { opacity: .75; }
  .info { position: absolute; inset: 0; z-index: 8; margin: 0; padding: 8px 10px; background: linear-gradient(#fff, #dbe8f6); } .info dt { color: #2f6db5; } .info dd { margin: 0 0 8px; overflow-wrap: anywhere; }
  .en { position: absolute; left: 5px; right: 5px; bottom: 5px; z-index: 22; padding: 6px; border: 1px solid #24517f; border-radius: 5px; background: linear-gradient(#fdfeff, #cfe1f4); box-shadow: 0 0 0 400px rgba(8, 20, 40, .3), 2px 3px 9px rgba(0, 0, 0, .5); } .en-t { display: flex; justify-content: space-between; margin-bottom: 4px; font-weight: 600; } .en-t em, .fd em { font-style: normal; font-weight: 400; opacity: .75; } .en-f { padding: 4px 5px; border: 1px solid #5d87b5; background: #fff; color: #000; } .en button { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 21px; padding: 0 4px; border: 0; background: transparent; text-align: left; } .en button.sel { background: linear-gradient(#a9d0fa, #5b9ce4); }
  .fd { position: absolute; left: 0; right: 0; bottom: 0; z-index: 12; display: flex; align-items: center; gap: 6px; padding: 5px 7px; background: linear-gradient(#e9f2fc, #b7d0ea); border-top: 1px solid #24517f; } .fd div { flex: 1; padding: 3px 5px; background: #fff; border: 1px solid #5d87b5; }
  .tb { position: absolute; left: 50%; bottom: 10px; z-index: 11; transform: translateX(-50%); text-align: center; color: #fff; text-shadow: 0 1px 2px #000; } .tb b { display: inline-block; margin-bottom: 4px; padding: 2px 9px; border-radius: 4px; background: rgba(10, 25, 50, .8); white-space: nowrap; } .tb div { display: flex; padding: 4px; gap: 2px; border-radius: 7px; background: rgba(15, 40, 75, .82); box-shadow: 0 0 0 1px rgba(255, 255, 255, .35), 0 3px 8px rgba(0, 0, 0, .5); } .tb button { width: 34px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 4px; background: transparent; color: #fff; } .tb .sel { background: linear-gradient(#a9d0fa, #4b90e0); color: #04172e; }
  .note { position: absolute; left: 50%; top: 42%; z-index: 30; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 8px 14px; border: 1px solid #24517f; border-radius: 5px; background: linear-gradient(#fdfeff, #cfe1f4); box-shadow: 2px 3px 9px rgba(0, 0, 0, .5); }
</style>
