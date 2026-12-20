<!--
  BlackBerry Browser, 2007: a start page with the address field, search, bookmarks and history; column
  view and page view (whole page first, then an arrow pointer); everything else in the Menu key pop-up
  or on one letter key. The shortcuts are those of the 2007 user guide: T B G H K A I R L P S U Z O D X,
  Space and Shift+Space; in address fields Space types a dot.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { MenuCtl, type Item } from "./kit/menu.svelte";
  import { insertText } from "./kit/multitap.svelte";
  import { Pointer } from "./kit/pointer.svelte";
  import { Traffic, bytes } from "./kit/traffic.svelte";
  import { ago, host } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import PointerArrow from "./kit/PointerArrow.svelte";
  import SoftMenu from "./kit/SoftMenu.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = sim.getState("home", "newtab");

  const nav = new LinkNav();
  nav.native = true;
  const home = new LinkNav();
  home.native = true;
  const ptr = new Pointer(nav);
  const menu = new MenuCtl();
  const list = new MenuCtl();
  menu.digits = list.digits = false;
  menu.wrap = list.wrap = false;
  // svelte-ignore state_referenced_locally
  const net = new Traffic(sim);

  interface Opts { page: boolean; banner: boolean; font: 0 | 1 | 2; ask: boolean; conf: 0 | 1 }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { page: false, banner: true, font: 1, ask: false, conf: 0 }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  type View = "page" | "bookmarks" | "history" | "saved" | "options";
  let view = $state<View>("page");
  let mode = $state<"fit" | "wide" | "over">("fit");
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let note = $state("");
  let noteId: ReturnType<typeof setTimeout> | undefined;
  let root: HTMLDivElement;
  function tip(s: string) { note = s; clearTimeout(noteId); noteId = setTimeout(() => (note = ""), 1600); }

  const start = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); ptr.reset(60, 50); view = "page"; list.stack = []; mode = opts.page && p.kind === "page" ? "over" : "fit"; if (p.kind !== "newtab") void net.count(p); });
  });
  $effect(() => { if (start && view === "page") queueMicrotask(() => { if (!home.cur?.isConnected) home.reset(true); }); });

  // ---------- start page ----------
  let addr = $state("");
  let find = $state("");
  /** Space types a dot in an address, a second space makes it a slash. */
  const dots = (s: string) => s.replace(/ /g, ".").replace(/\.\./g, "/");
  let isAddr = $state(false);
  $effect(() => { if (!sim.dialog) isAddr = false; });
  function go(u: string) { blur(); view = "page"; if (u.trim()) sim.go(u); }
  const blur = () => (document.activeElement as HTMLElement | null)?.blur?.();
  const recent = $derived([...sim.visits].reverse());

  // ---------- lists ----------
  type Copy = { url: string; title: string };
  // svelte-ignore state_referenced_locally
  let copies = $state<Copy[]>(sim.getState<Copy[]>("saved", []));
  const titles = $derived<Record<View, string>>({ page: "", bookmarks: t("Закладки", "Bookmarks"), history: t("Журнал", "History"), saved: t("Сохранённые страницы", "Saved Pages"), options: t("Параметры браузера", "Browser Options") });
  function items(w: View): Item[] {
    if (w === "bookmarks") return [...sim.bookmarks.map((x) => ({ label: x.title, icon: "globe-simple", id: x.url, act: () => go(x.url) })), { label: titles.saved, icon: "folder", value: String(copies.length), act: () => show("saved") }];
    if (w === "history") return recent.map((v) => ({ label: v.title, value: ago(sim, v.at), icon: "clock", id: v.url, act: () => go(v.url) }));
    if (w === "saved") return copies.map((c) => ({ label: c.title, icon: "floppy-disk", id: c.url, act: () => go(c.url) }));
    const yes = t("Да", "Yes"), no = t("Нет", "No");
    const set = (label: string, value: string, act: () => void): Item => ({ label, value, act: () => { act(); save(); again(); } });
    return [
      set(t("Конфигурация", "Browser"), [t("Браузер BlackBerry", "BlackBerry Browser"), t("Интернет-браузер", "Internet Browser")][opts.conf], () => { opts.conf = opts.conf ? 0 : 1; }),
      set(t("Вид по умолчанию", "Default View"), opts.page ? t("Страница", "Page") : t("Колонка", "Column"), () => { opts.page = !opts.page; }),
      set(t("Поддержка JavaScript", "Support JavaScript"), sim.caps.js === 1 ? yes : no, () => sim.setCap("js", sim.caps.js !== 1)),
      set(t("Показывать изображения", "Show Images"), sim.caps.img === 1 ? yes : no, () => sim.setCap("img", sim.caps.img !== 1)),
      set(t("Размер шрифта", "Default Font Size"), ["6", "8", "10"][opts.font], () => { opts.font = ((opts.font + 1) % 3) as 0; }),
      set(t("Показывать заголовок", "Show Banner"), opts.banner ? yes : no, () => { opts.banner = !opts.banner; }),
      { label: t("Домашняя страница", "Home Page Address"), value: sim.homeUrl === "newtab" ? t("Стартовая", "Start Page") : host(sim.homeUrl), act: () => sim.prompt(t("Домашняя страница", "Home Page Address"), sim.homeUrl === "newtab" ? "home.ice" : host(sim.homeUrl), (v) => { const u = dots(v.trim()); sim.homeUrl = u || "newtab"; sim.setState("home", sim.homeUrl); again(); }, { title: titles.options }) },
      set(t("Спрашивать при выходе", "Prompt Before Closing"), opts.ask ? yes : no, () => { opts.ask = !opts.ask; }),
      set(t("Получено данных", "Data Received"), bytes(net.total.got, ru), () => net.reset()),
    ];
  }
  let keep = 0;
  $effect(() => { if (list.top) keep = list.top.sel; });
  function show(w: View, sel = 0) { blur(); view = w; list.stack = [{ title: titles[w], items: items(w), sel }]; }
  const again = () => show(view, Math.min(keep, Math.max(0, items(view).length - 1)));
  function pick(i?: number) { if (i !== undefined) list.top!.sel = i; const it = list.top?.items[i ?? keep]; it?.act?.(); }

  // ---------- actions ----------
  const goTo = () => { isAddr = true; sim.prompt(t("Перейти:", "Go To:"), "", (v) => { if (v.trim()) go(dots(v.trim())); }, { title: t("Перейти", "Go To...") }); };
  const findText = () => sim.prompt(t("Найти:", "Find:"), sim.find?.q ?? "", (v) => { if (mode === "over") mode = "fit"; sim.findIn(v); }, { title: t("Найти", "Find") });
  function addMark() { if (start) return; if (sim.isBookmarked()) { tip(t("Закладка уже есть", "Already bookmarked")); return; } sim.prompt(t("Имя:", "Name:"), sim.tab.title, (v) => { sim.toggleBookmark(sim.url, v.trim() || sim.tab.title); tip(t("Закладка добавлена", "Bookmark added")); }, { title: t("Добавить закладку", "Add Bookmark") }); }
  function keepPage() { if (start) return; copies = [{ url: sim.url, title: sim.tab.title }, ...copies.filter((c) => c.url !== sim.url)]; sim.setState("saved", $state.snapshot(copies)); tip(t("Страница сохранена", "Page saved")); }
  const pageAddr = () => sim.alert(`${sim.tab.title}\n${sim.displayUrl(false)}`, { title: t("Адрес страницы", "Page Address") });
  const linkAddr = () => { if (nav.cur instanceof HTMLAnchorElement) sim.alert("http://" + nav.cur.getAttribute("href"), { title: t("Адрес ссылки", "Link Address") }); else tip(t("Ссылка не выбрана", "No link is highlighted")); };
  const conn = () => sim.alert(`${t("Сеть", "Network")}: EDGE\n${t("Страница", "This page")}: ${bytes(net.page.got, ru)}\n${t("Всего", "Total")}: ${bytes(net.total.got, ru)}`, { title: t("Сведения о подключении", "Connection Information") });
  function views() { if (start) return; opts.page = !opts.page; save(); if (opts.page) void pv?.zoomOut(); else mode = "fit"; tip(opts.page ? t("Вид страницы", "Page view") : t("Вид колонки", "Column view")); }
  function thumb() { if (start) return; if (mode === "over") void pv?.zoomIn(); else void pv?.zoomOut(); }
  const hide = () => root.dispatchEvent(new CustomEvent("simhome", { bubbles: true }));
  const close = () => { if (opts.ask) sim.confirm(t("Закрыть браузер?", "Close the browser?"), () => sim.exit(), { title: t("Браузер", "Browser") }); else sim.exit(); };
  const banner = () => { opts.banner = !opts.banner; save(); };
  const zoom = (d: number) => { if (mode === "over") { void pv?.zoomIn(); return; } sim.setZoom(sim.zoom + d); };
  function back() { if (sim.canBack) sim.back(); else if (!start) sim.go("newtab"); else close(); }

  const pageMenu = $derived<Item[]>([
    ...(nav.cur instanceof HTMLAnchorElement && !start ? [{ label: t("Открыть ссылку", "Get Link"), act: () => nav.click() }, { label: t("Адрес ссылки", "Link Address"), act: linkAddr }] : []),
    ...(start ? [{ label: t("Выбрать", "Select"), act: () => home.click() }] : [
      { label: opts.page ? t("Вид колонки", "Column View") : t("Вид страницы", "Page View"), act: views },
      { label: t("Крупнее", "Zoom In"), act: () => zoom(0.15) }, { label: t("Мельче", "Zoom Out"), act: () => zoom(-0.15) },
      { label: t("Найти", "Find"), act: findText }, ...(sim.find?.count ? [{ label: t("Найти далее", "Find Next"), act: () => sim.findStep(1) }] : []),
    ]),
    { label: t("Домой", "Home"), act: () => sim.home() }, { label: t("Перейти...", "Go To..."), act: goTo },
    { label: t("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
    ...(start ? [] : [{ label: t("Обновить", "Refresh"), act: () => sim.reload() }, { label: t("Добавить закладку", "Add Bookmark"), act: addMark }]),
    { label: titles.bookmarks, act: () => show("bookmarks") }, { label: titles.history, act: () => show("history") },
    ...(start ? [] : [{ label: t("Адрес страницы", "Page Address"), act: pageAddr }, { label: t("Сохранить страницу", "Save Page"), act: keepPage }, { label: opts.banner ? t("Скрыть заголовок", "Hide Banner") : t("Показать заголовок", "Show Banner"), act: banner }]),
    { label: t("Параметры", "Options"), act: () => show("options") }, { label: t("Сведения о связи", "Connection Info"), act: conn },
    { label: t("Другие приложения", "Switch Application"), act: hide }, { label: t("Закрыть", "Close"), act: close },
  ]);
  const listMenu = $derived<Item[]>([
    ...(view === "options" ? [{ label: t("Изменить значение", "Change Option"), act: () => pick() }] : [{ label: t("Открыть", "Get Link"), disabled: !list.item, act: () => pick() }]),
    ...(view === "bookmarks" && list.item?.id ? [
      { label: t("Изменить закладку", "Edit Bookmark"), act: () => { const x = sim.bookmarks.find((m) => m.url === list.item!.id)!; sim.prompt(t("Имя:", "Name:"), x.title, (v) => { if (v.trim()) { sim.toggleBookmark(x.url); sim.toggleBookmark(x.url, v.trim()); } again(); }, { title: t("Изменить закладку", "Edit Bookmark") }); } },
      { label: t("Удалить закладку", "Delete Bookmark"), act: () => { sim.toggleBookmark(list.item!.id!); again(); } }] : []),
    ...(view === "history" ? [{ label: t("Очистить журнал", "Clear History"), disabled: !sim.visits.length, act: () => { sim.visits = []; again(); } }] : []),
    ...(view === "saved" && list.item ? [{ label: t("Удалить", "Delete"), act: () => { copies = copies.filter((c) => c.url !== list.item!.id); sim.setState("saved", copies); again(); } }] : []),
    { label: t("Перейти...", "Go To..."), act: goTo }, { label: t("Закрыть", "Close"), act: () => { view = "page"; list.stack = []; } },
  ]);

  const MAP: Record<string, () => void> = {
    t: () => nav.top(), b: () => nav.bottom(), g: goTo, h: () => sim.home(), k: () => show("bookmarks"), a: addMark, i: () => show("history"), r: () => sim.reload(), l: linkAddr, p: pageAddr, s: keepPage,
    u: banner, z: views, o: () => show("options"), d: hide, x: thumb, f: findText, v: findText, c: conn, " ": () => nav.page(1), "/": () => nav.page(-1),
  };
  // Russian layout of the computer keyboard: the same keys.
  const LAT: Record<string, string> = Object.fromEntries([..."йцукенгшщзфывапролдячсмить"].map((c, i) => [c, "qwertyuiopasdfghjklzxcvbnm"[i]]));

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    const field = document.activeElement;
    if (k === " " && e.shiftKey && field instanceof HTMLInputElement) { insertText(field, "/"); return true; }
    if (sim.dialog) { if (k === "ContextMenu") return true; return dlg?.key(k, typing) ?? false; }
    if (menu.open) { if (k === "ContextMenu") { menu.close(); return true; } return menu.key(k === " " ? "Enter" : k); }
    if (k === "ContextMenu") { menu.show(view === "page" ? pageMenu : listMenu); return true; }
    const f = document.activeElement instanceof HTMLInputElement && root.contains(document.activeElement) ? document.activeElement : null;
    if (f) {
      if (k === "Enter") { if (f.name === "addr") go(dots(addr)); else if (f.name === "find") { if (find.trim()) go("search.ice/?q=" + encodeURIComponent(find.trim())); } else { f.form?.requestSubmit(); f.blur(); } return true; }
      if (k === "GoBack" || k === "Escape") { f.blur(); return true; }
      if (k === "ArrowDown" || k === "ArrowUp") { f.blur(); (start ? home : nav).step(k === "ArrowDown" ? 1 : -1); return true; }
      return false;
    }
    if (typing) return false;
    if (k === "HoldGoBack") { close(); return true; }
    if (k === "GoBack" || (k === "Escape" && (view !== "page" || busy || !!sim.find))) {
      if (view !== "page") { view = "page"; list.stack = []; } else if (busy && sim.page) sim.stop(); else if (sim.find) sim.find = null; else if (k === "Escape") return false; else back();
      return true;
    }
    if (view !== "page") {
      if (k === "Backspace") { if (view === "bookmarks" && list.item?.id) { sim.toggleBookmark(list.item.id); again(); } else { view = "page"; list.stack = []; } return true; }
      if (k === "Enter" || k === " ") { pick(); return true; }
      return /^Arrow(Up|Down)$/.test(k) ? list.key(k) : false;
    }
    if (k === "Backspace") { back(); return true; }
    const c = (LAT[k.toLowerCase()] ?? k).toLowerCase();
    if (start) {
      if (k === "ArrowDown" || k === "ArrowRight") { home.step(1); return true; }
      if (k === "ArrowUp" || k === "ArrowLeft") { home.step(-1); return true; }
      if (k === "Enter") return home.click();
      if ("ghkiodc".includes(c) && c.length === 1) { MAP[c](); return true; }
      return false;
    }
    if (pv?.key(k)) return true;
    if (k === " " && e.shiftKey) { nav.page(-1); return true; }
    if (c.length === 1 && MAP[c]) { MAP[c](); return true; }
    if (mode === "wide") { if (/^Arrow/.test(k)) { ptr.move(k, e.repeat); return true; } if (k === "Enter") return nav.click(); return false; }
    if (k === "ArrowDown" || k === "ArrowRight") { nav.step(1); return true; }
    if (k === "ArrowUp" || k === "ArrowLeft") { nav.step(-1); return true; }
    if (k === "Enter") return nav.click();
    return false;
  };
</script>

<div class="op bb" bind:this={root} data-font={opts.font}>
  {#if opts.banner || start || view !== "page"}
    <div class="ban"><b>{view !== "page" ? titles[view] : start ? t("Браузер", "Browser") : busy ? t("Загрузка страницы", "Loading page") : sim.tab.title}</b>{#if sim.find}<em>{sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}</em>{/if}<span class="sg"><i></i><i></i><i></i><i></i><i></i></span><small>EDGE</small></div>
  {/if}
  <div class="main">
    {#if start}
      <div class="st" {@attach home.attach}><div class="st-in" data-nav>
        <label><span>{t("Адрес", "Address")}:</span><span class="pre">http://</span><input name="addr" bind:value={addr} inputmode="none" autocomplete="off" spellcheck="false" oninput={(e) => { addr = dots(e.currentTarget.value); }} /></label>
        <label><span>{t("Поиск", "Search")}:</span><input name="find" bind:value={find} inputmode="none" autocomplete="off" spellcheck="false" /></label>
        <h4>{titles.bookmarks}</h4>
        {#each sim.bookmarks.slice(0, 5) as m (m.url)}<button type="button" tabindex="-1" onclick={() => go(m.url)}><Icon name="globe-simple" size="15px" /><span>{m.title}</span></button>{/each}
        <h4>{titles.history}</h4>
        {#each recent.slice(0, 5) as v (v.url)}<button type="button" tabindex="-1" onclick={() => go(v.url)}><Icon name="clock" size="15px" /><span>{v.title}</span></button>{:else}<p>{t("Здесь появятся посещённые страницы.", "Pages you visit appear here.")}</p>{/each}
      </div></div>
    {:else}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="pg" bind:clientWidth={ptr.w} bind:clientHeight={ptr.h} onpointerdown={(e) => { const r = e.currentTarget.getBoundingClientRect(); ptr.put((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}>
        <PageView bind:this={pv} bind:mode {sim} {nav} ua="classic" wide={640} into={opts.page ? "wide" : "fit"} vp="bb-vp" />
        {#if mode === "wide" && !busy}<PointerArrow p={ptr} />{/if}
      </div>
    {/if}
    {#if busy}<div class="load"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i><span>{sim.tab.progress < 0.25 ? t("Запрос...", "Requesting...") : `${t("Получено", "Receiving")} ${bytes(Math.round(sim.tab.progress * Math.max(1400, net.page.got)), ru)}`}</span></div>{/if}
    {#if view !== "page"}
      <div class="scr">{#if list.top?.items.length}<SoftMenu menu={list} class="bb-list" />{:else}<p>{view === "saved" ? t("Страниц нет. Откройте страницу и нажмите S.", "No pages. Open a page and press S.") : t("Журнал пуст.", "No pages in history.")}</p>{/if}</div>
    {/if}
    {#if note}<div class="note" role="status"><Icon name="check-circle" size="20px" />{note}</div>{/if}
  </div>
  {#if menu.open}<div class="veil" aria-hidden="true"></div><SoftMenu {menu} class="bb-menu" />{/if}
  <PhoneDialog bind:this={dlg} {sim} soft={false} native fix={isAddr ? dots : undefined} class="bb-d" />
</div>

<style>
  .bb { display: flex; flex-direction: column; background: #fff; color: #000; font: 600 14px/1.25 var(--op-noto);
    --opf: 2px solid #2d68c4; --opf-off: 0px; --opf-bg: #2d68c4; --opf-ink: #fff; --opf-r: 2px; --lens: 2px solid #2d68c4; --lens-dim: rgba(10, 20, 45, .22);
    --d-border: 2px solid #5a6474; --d-r: 7px; --d-m: auto 22px; --d-t-bg: linear-gradient(#3a4457, #141a26); --d-t-ink: #fff; --d-b-bg: linear-gradient(#fff, #cfd5de); --d-b-border: 1px solid #77808e; --d-b-r: 5px; --d-b-h: 27px; --d-b-on: linear-gradient(#5b9bf0, #2360bd); --d-b-on-ink: #fff; --d-sh: 0 4px 14px rgba(0, 0, 0, .6); }
  .bb :global(.pd) { justify-content: center; } .bb :global(.pd-b) { margin: 0 22px; } .bb :global(.pd-f) { border: 2px solid #2d68c4; }
  .ban { flex: none; display: flex; align-items: center; gap: 7px; height: 23px; padding: 0 7px; color: #fff; background: linear-gradient(#4a566c, #1d2534 55%, #0e131d); } .ban b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ban small { font-size: 10px; } .ban em { font-style: normal; font-size: 12px; } .sg { display: flex; align-items: flex-end; gap: 1px; height: 13px; } .sg i { width: 3px; height: 4px; background: #fff; } .sg i:nth-child(2) { height: 6px; } .sg i:nth-child(3) { height: 8px; } .sg i:nth-child(4) { height: 11px; } .sg i:nth-child(5) { height: 13px; opacity: .4; }
  .main { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; }
  .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 14px; } [data-font="0"] .pg :global(.op-narrow) { --fs: 12px; } [data-font="2"] .pg :global(.op-narrow) { --fs: 17px; } .pg :global(.op-narrow .pr) { font-weight: 500; }
  .st { position: absolute; inset: 0; } .st-in { position: absolute; inset: 0; overflow-y: auto; scrollbar-width: none; padding: 5px 8px 8px; } .st-in::-webkit-scrollbar { display: none; }
  .st label { display: flex; align-items: center; gap: 5px; min-height: 27px; } .st label > span:first-child { min-width: 62px; } .pre { color: #6b7686; margin-right: -4px; } .st input { flex: 1; min-width: 0; height: 22px; padding: 0 4px; border: 1px solid #77808e; font: 500 14px/1 var(--op-noto); background: #fff; color: #000; outline: 0; } .st input:global(.opf), .st input:focus { border-color: #2d68c4; background: #eaf2ff !important; color: #000 !important; }
  .st h4 { margin: 6px -8px 2px; padding: 1px 8px; font: 600 13px/1.4 var(--op-noto); color: #24324a; background: linear-gradient(#e6ebf2, #c5cedb); } .st button { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 23px; padding: 0 4px; border: 0; background: transparent; text-align: left; } .st button:global(.opf) { background: linear-gradient(#5b9bf0, #2360bd); outline-offset: -2px; } .st button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .st p { margin: 4px; color: #5a6474; font-weight: 500; }
  .load { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; height: 18px; background: #dfe4eb; border-top: 1px solid #77808e; text-align: center; font: 600 12px/17px var(--op-noto); } .load i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(#a8cbfa, #5b9bf0); } .load span { position: relative; }
  .scr { position: absolute; inset: 0; z-index: 8; background: #fff; } .scr p { margin: 12px; color: #5a6474; } .scr :global(.bb-list) { inset: 0; border: 0; --m-row: 25px; --m-line: #e3e7ed; --m-sel: linear-gradient(#5b9bf0, #2360bd); --m-ic: #39507a; --m-pad: 1px 8px; }
  .veil { position: absolute; inset: 0; z-index: 18; background: rgba(8, 14, 26, .28); }
  .bb :global(.bb-menu) { right: 7px; top: 7px; width: 186px; max-height: 226px; border-radius: 8px; --m-border: 2px solid #5a6474; --m-bg: linear-gradient(90deg, #fff, #eef1f6); --m-row: 22px; --m-pad: 0 10px; --m-sel: linear-gradient(#5b9bf0, #2360bd); --m-dis: #9aa3b0; box-shadow: 0 4px 14px rgba(0, 0, 0, .6); }
  .note { position: absolute; left: 50%; top: 50%; z-index: 30; display: flex; align-items: center; gap: 8px; width: max-content; max-width: 88%; padding: 9px 15px; transform: translate(-50%, -50%); border: 2px solid #5a6474; border-radius: 7px; background: #fff; box-shadow: 0 4px 14px rgba(0, 0, 0, .6); } .note :global(svg) { color: #2d68c4; }
</style>
