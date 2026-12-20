<!--
  Opera Mini 4 on a Java phone: the start page with address, search, bookmarks and history; pages come
  from the server as a whole-page overview with a zoom lens; 5 zooms, # and * open the shortcut lists,
  the toolbar counts the data received.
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
  import SoftMenu from "../kit/SoftMenu.svelte";
  import PhoneDialog from "../kit/PhoneDialog.svelte";
  import EntryScreen from "../kit/EntryScreen.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = "newtab";

  const nav = new LinkNav();
  const startNav = new LinkNav();
  const menu = new MenuCtl();
  const list = new MenuCtl();
  list.wrap = false;
  // svelte-ignore state_referenced_locally
  const net = new Traffic(sim);

  interface Opts { images: boolean; quality: 0 | 1 | 2; font: 0 | 1 | 2; mobile: boolean; full: boolean; clock: boolean; skin: number }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { images: true, quality: 1, font: 1, mobile: false, full: false, clock: false, skin: 0 }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  let land = $state(false);
  let mode = $state<"fit" | "wide" | "over">("over");
  let view = $state<"page" | "list" | "info" | "help">("page");
  let hint = $state<"" | "#" | "*">("");
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let root: HTMLDivElement;
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 10000); return () => clearInterval(id); });

  const SKINS = [
    { n: ["Серебро", "Silver"], bar: "linear-gradient(#fdfdfd, #c9ccd0 48%, #a9adb3)", ink: "#111", sel: "#b5121b" },
    { n: ["Синяя ночь", "Midnight blue"], bar: "linear-gradient(#3e6ea8, #1d3f6e 50%, #122a4c)", ink: "#fff", sel: "#2a66ae" },
    { n: ["Зелень", "Green"], bar: "linear-gradient(#9ccf5d, #5c9a27 50%, #3f7417)", ink: "#fff", sel: "#4d8a1e" },
    { n: ["Чёрный", "Black"], bar: "linear-gradient(#565656, #1d1d1d 50%, #000)", ink: "#fff", sel: "#b5121b" },
  ];
  const skin = $derived(SKINS[opts.skin % SKINS.length]);
  const start = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  const saved = $derived(net.saved(net.page));

  // A page arrived: count its bytes and show it whole, unless the mobile view is on.
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => {
      nav.reset();
      mode = opts.mobile || p.kind === "error" || sim.url.startsWith("about:") ? "fit" : "over";
      if (p.kind !== "newtab") void net.count(p);
    });
  });
  $effect(() => { if (start && view === "page") queueMicrotask(() => { if (!startNav.cur?.isConnected) startNav.reset(true); }); });
  $effect(() => { if (opts.images !== (sim.caps.img === 1)) untrack(() => { if (sim.page) sim.setCap("img", opts.images); else sim.capsOverride = { img: opts.images ? 1 : 0 }; }); });

  // ---------- text entry ----------
  // svelte-ignore state_referenced_locally
  const entry = new EntryCtl(sim);
  entry.oncancel = () => { if (view === "list") reopen(); };
  entry.bind(nav, () => t("Текст", "Edit text"));
  function ask(title: string, value: string, done: (v: string) => void, url = false) { menu.close(); hint = ""; entry.ask(title, value, done, url); }
  const address = () => ask(t("Введите адрес", "Enter address"), "", (v) => { if (v.trim()) open(v); }, true);
  const search = () => ask(t("Поиск: Ледоруб", "Icepick search"), "", (v) => { if (v.trim()) open("search.ice/?q=" + encodeURIComponent(v.trim())); });
  function open(u: string) { view = "page"; list.close(); sim.go(u); }

  // ---------- lists ----------
  type Copy = { url: string; title: string; size: number };
  // svelte-ignore state_referenced_locally
  let copies = $state<Copy[]>(sim.getState<Copy[]>("saved", []));
  let which = $state<"bookmarks" | "history" | "saved" | "settings">("bookmarks");
  const toggle = (label: string, on: boolean, act: () => void): Item => ({ label, checked: on, act: () => { act(); save(); reopen(); } });
  function rows(): Item[] {
    if (which === "bookmarks") return sim.bookmarks.map((x, i) => ({ label: x.title, sub: host(x.url), icon: "bookmark-simple", id: x.url, value: i < 9 ? `*${i + 1}` : undefined, act: () => open(x.url) }));
    if (which === "history") return [...sim.visits].reverse().map((v) => ({ label: v.title, sub: `${host(v.url)}, ${ago(sim, v.at)}`, icon: "clock-counter-clockwise", id: v.url, act: () => open(v.url) }));
    if (which === "saved") return copies.map((c) => ({ label: c.title, sub: `${host(c.url)}, ${bytes(c.size, ru)}`, icon: "floppy-disk", id: c.url, act: () => open(c.url) }));
    const q = [t("низкое", "Low"), t("среднее", "Medium"), t("высокое", "High")], f = [t("мелкий", "Small"), t("средний", "Medium"), t("крупный", "Large")];
    return [
      toggle(t("Загружать картинки", "Load images"), opts.images, () => (opts.images = !opts.images)),
      { label: t("Качество картинок", "Image quality"), value: q[opts.quality], act: () => { opts.quality = ((opts.quality + 1) % 3) as 0; save(); reopen(); } },
      { label: t("Размер шрифта", "Font size"), value: f[opts.font], act: () => { opts.font = ((opts.font + 1) % 3) as 0; save(); reopen(); } },
      toggle(t("Мобильный вид", "Mobile view"), opts.mobile, () => { opts.mobile = !opts.mobile; mode = opts.mobile ? "fit" : "over"; }),
      toggle(t("Во весь экран", "Full-screen"), opts.full, () => (opts.full = !opts.full)),
      toggle(t("Альбомный вид", "Landscape mode"), land, () => turn()),
      toggle(t("Часы на панели", "Show clock"), opts.clock, () => (opts.clock = !opts.clock)),
      { label: t("Оформление", "Skin"), value: skin.n[ru ? 0 : 1], act: () => { opts.skin = (opts.skin + 1) % SKINS.length; save(); reopen(); } },
      { label: t("Обнулить счётчик данных", "Reset data counter"), value: bytes(net.total.got, ru), act: () => { net.reset(); reopen(); } },
    ];
  }
  const names = $derived({ bookmarks: t("Закладки", "Bookmarks"), history: t("История", "History"), saved: t("Сохранённые страницы", "Saved pages"), settings: t("Настройки", "Settings") });
  function show(w: typeof which, sel = 0) {
    menu.close(); hint = ""; which = w; view = "list";
    list.stack = [{ title: names[w], items: rows(), sel }];
  }
  function reopen() { const s = lastSel; show(which, Math.min(s, rows().length - 1)); }
  let lastSel = 0;
  $effect(() => { if (list.top) lastSel = list.top.sel; });
  list.onclose = () => { if (view === "list") view = "page"; };

  const manage = $derived<Item[]>(which === "bookmarks" ? [
    { label: t("Открыть", "Open"), act: () => list.pick(), disabled: !list.item },
    { label: t("Добавить страницу", "Add this page"), act: addMark, disabled: start },
    { label: t("Изменить", "Edit"), disabled: !list.item, act: () => { const x = sim.bookmarks.find((y) => y.url === list.item!.id)!; const i = lastSel; ask(t("Название", "Title"), x.title, (v) => { if (v.trim()) { sim.toggleBookmark(x.url); sim.toggleBookmark(x.url, v.trim()); } show("bookmarks", i); }); } },
    { label: t("Удалить", "Delete"), disabled: !list.item, act: () => { sim.toggleBookmark(list.item!.id!); reopen(); } },
  ] : which === "history" ? [
    { label: t("Открыть", "Open"), act: () => list.pick(), disabled: !list.item },
    { label: t("Очистить историю", "Clear history"), disabled: !sim.visits.length, act: () => { sim.visits = []; reopen(); } },
  ] : [
    { label: t("Открыть", "Open"), act: () => list.pick(), disabled: !list.item },
    { label: t("Сохранить страницу", "Save this page"), act: keep, disabled: start },
    { label: t("Скачать файлом", "Save as a file"), act: () => { savePage(sim); sim.alert(t("Файл страницы сохранён на компьютер.", "The page file was saved to your computer."), { title: "Opera Mini" }); }, disabled: start },
    { label: t("Удалить", "Delete"), disabled: !list.item, act: () => { copies = copies.filter((c) => c.url !== list.item!.id); sim.setState("saved", copies); reopen(); } },
  ]);

  function addMark() {
    if (sim.isBookmarked()) { sim.alert(t("Эта страница уже в закладках.", "This page is already bookmarked."), { title: names.bookmarks }); return; }
    sim.toggleBookmark();
    sim.alert(`${t("Закладка добавлена", "Bookmark added")}: ${sim.tab.title}`, { title: names.bookmarks });
    if (view === "list") reopen();
  }
  function keep() {
    copies = [{ url: sim.url, title: sim.tab.title, size: net.page.got }, ...copies.filter((c) => c.url !== sim.url)];
    sim.setState("saved", $state.snapshot(copies));
    show("saved");
  }
  function find() { ask(t("Найти на странице", "Find in page"), sim.find?.q ?? "", (v) => { mode = "fit"; sim.findIn(v); }); }
  function turn() { land = !land; nav.rot = startNav.rot = land; root.dispatchEvent(new CustomEvent("simrotate", { bubbles: true, detail: land })); }
  function jump() {
    const v = nav.vp;
    if (!v) return;
    if (mode === "over") void pv?.zoomIn();
    else if (v.scrollTop < 8) nav.bottom(); else nav.top();
  }

  // ---------- menus ----------
  const main = $derived<Item[]>([
    { label: t("Ввести адрес", "Enter address"), key: "#1", act: address },
    { label: t("Закладки", "Bookmarks"), key: "#2", act: () => show("bookmarks") },
    { label: t("Стартовая страница", "Start page"), key: "#4", act: () => { view = "page"; sim.home(); }, disabled: start },
    { label: t("Страница", "Page"), disabled: start, items: [
      { label: t("Обновить", "Reload"), key: "#0", act: () => sim.reload() },
      { label: t("Вперёд", "Forward"), key: "##", act: () => sim.fwd(), disabled: !sim.canFwd },
      { label: t("Найти на странице", "Find in page"), act: find },
      { label: t("Добавить закладку", "Add bookmark"), key: "#7", act: addMark },
      { label: t("Сохранить страницу", "Save page"), act: keep },
      { label: t("Информация", "Page information"), key: "#6", act: () => (view = "info") },
      { label: t("Мобильный вид", "Mobile view"), checked: opts.mobile, act: () => { opts.mobile = !opts.mobile; save(); mode = opts.mobile ? "fit" : "over"; } },
    ] },
    { label: t("Инструменты", "Tools"), items: [
      { label: t("История", "History"), key: "#5", act: () => show("history") },
      { label: t("Сохранённые страницы", "Saved pages"), act: () => show("saved") },
      { label: t("Настройки", "Settings"), key: "#8", act: () => show("settings") },
      { label: t("Справка", "Help"), act: () => (view = "help") },
      { label: t("О программе", "About Opera Mini"), act: () => open("about:") },
    ] },
    { label: t("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const ctx = $derived<Item[]>([
    ...(nav.cur instanceof HTMLAnchorElement ? [
      { label: t("Открыть ссылку", "Open link"), act: () => nav.click() },
      { label: t("Открыть без картинок", "Open without images"), act: () => { opts.images = false; save(); nav.click(); } },
      { label: t("Адрес ссылки", "Link address"), act: () => sim.alert("http://" + nav.cur!.getAttribute("href"), { title: t("Адрес ссылки", "Link address") }) },
    ] : []),
    { label: t("Мобильный вид", "Mobile view"), checked: opts.mobile, act: () => { opts.mobile = !opts.mobile; save(); mode = opts.mobile ? "fit" : "over"; } },
    { label: t("Обновить", "Reload"), act: () => sim.reload() },
    { label: t("Информация", "Page information"), act: () => (view = "info") },
  ]);
  const hash = $derived<[string, string, () => void][]>([
    ["1", t("Ввести адрес", "Enter address"), address], ["2", t("Закладки", "Bookmarks"), () => show("bookmarks")], ["3", t("К началу текста", "Jump to content"), jump],
    ["4", t("Стартовая страница", "Start page"), () => { view = "page"; sim.home(); }], ["5", t("История", "History"), () => show("history")], ["6", t("Информация", "Page information"), () => (view = "info")],
    ["7", t("Добавить закладку", "Add bookmark"), addMark], ["8", t("Настройки", "Settings"), () => show("settings")], ["0", t("Обновить", "Reload"), () => sim.reload()], ["#", t("Вперёд", "Forward"), () => sim.fwd()],
  ]);
  const star = $derived<[string, string, () => void][]>([
    ...sim.bookmarks.slice(0, 7).map((x, i) => [String(i + 1), x.title, () => open(x.url)] as [string, string, () => void]),
    ["*", t("Во весь экран", "Full-screen"), () => { opts.full = !opts.full; save(); }], ["#", t("Альбомный вид", "Landscape mode"), turn],
  ]);
  const combos = $derived(hint === "#" ? hash : star);
  const needPage = (k: string) => start && hint === "#" && ["3", "6", "7", "0"].includes(k);

  // ---------- soft keys ----------
  const softL = $derived(entry.open ? "OK" : hint ? "" : menu.open ? t("Выбрать", "Select") : view === "list" ? (which === "settings" ? t("Изменить", "Change") : t("Действия", "Manage")) : view !== "page" ? t("Меню", "Menu") : sim.find ? t("Далее", "Next") : t("Меню", "Menu"));
  const softR = $derived(entry.open ? (entry.value ? t("Стереть", "Clear") : t("Отмена", "Cancel")) : hint ? t("Отмена", "Cancel") : menu.open || view !== "page" ? t("Назад", "Back") : busy ? t("Отмена", "Cancel") : sim.find ? t("Готово", "Done") : sim.canBack ? t("Назад", "Back") : start ? t("Выход", "Exit") : "");
  const barMid = $derived(
    menu.open ? (menu.item?.key ?? "") : entry.open ? entry.tap!.mode : busy ? bytes(Math.round(net.page.got * 0.2 + sim.tab.progress * 4600), ru)
    : sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : opts.clock ? now.toTimeString().slice(0, 5) : start || view !== "page" ? "" : `${bytes(net.page.got, ru)}  -${saved}%`);

  function doLeft() {
    if (entry.open) return entry.enter();
    if (hint) { hint = ""; return; }
    if (menu.open) return menu.pick();
    if (view === "list") { if (which === "settings") list.pick(); else menu.show(manage); return; }
    if (view === "page" && sim.find) return sim.findStep(1);
    menu.show(main);
  }
  function doRight() {
    if (entry.open) return entry.clear();
    if (hint) { hint = ""; return; }
    if (menu.open) return menu.back();
    if (view === "list") return list.close();
    if (view !== "page") { view = "page"; return; }
    if (busy) return sim.stop();
    if (sim.find) { sim.find = null; return; }
    if (sim.canBack) return sim.back();
    if (start) sim.exit();
  }

  // The pad of a turned phone: the top of the picture is on its right side.
  const TURN: Record<string, string> = { ArrowUp: "ArrowLeft", ArrowRight: "ArrowUp", ArrowDown: "ArrowRight", ArrowLeft: "ArrowDown" };

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    let k = e.key;
    if (land && !e.isTrusted && TURN[k]) k = TURN[k];
    if (sim.dialog) return dlg?.key(k, typing) ?? false;
    if (entry.open) return entry.key(k, typing);
    if (typing) return false;
    if (hint) {
      const c = combos.find(([x]) => x === k);
      hint = "";
      if (c && !needPage(k)) c[2]();
      return true;
    }
    if (menu.open) return menu.key(k);
    if (k === "SoftLeft") { doLeft(); return true; }
    if (k === "SoftRight" || k === "GoBack" || k === "Backspace") { doRight(); return true; }
    if (view === "list") { if (k === "#" || k === "*") { hint = k; return true; } if (k === "Escape") { list.close(); return true; } return list.key(k); }
    if (view !== "page") {
      if (k === "Escape" || k === "Enter") { view = "page"; return true; }
      const el = root.querySelector<HTMLElement>(".sheet");
      if (el && /^Arrow(Up|Down)$/.test(k)) el.scrollTop += k === "ArrowDown" ? 40 : -40;
      return true;
    }
    if (k === "#" || k === "*") { hint = k; return true; }
    if (k === "ContextMenu") { menu.show(main); return true; }
    if (start) {
      if (k === "ArrowDown" || k === "8") startNav.step(1); else if (k === "ArrowUp" || k === "2") startNav.step(-1);
      else if (k === "Enter" || k === "5") startNav.click();
      else if (k === "ArrowRight" || k === "6") startNav.page(1); else if (k === "ArrowLeft" || k === "4") startNav.page(-1);
      else return false;
      return true;
    }
    if (k === "1") { menu.show(ctx); return true; }
    if (pv?.key(k)) return true;
    switch (k) {
      case "ArrowDown": nav.step(1); break;
      case "ArrowUp": nav.step(-1); break;
      case "ArrowRight": case "8": nav.page(1); break;
      case "ArrowLeft": case "2": nav.page(-1); break;
      case "4": nav.top(); break;
      case "6": nav.bottom(); break;
      case "5": if (!opts.mobile) void pv?.zoomOut(); else nav.page(1); break;
      case "Enter": if (!nav.click() && !opts.mobile) void pv?.zoomOut(); break;
      default: return false;
    }
    return true;
  };
  const recent = $derived([...sim.visits].reverse().slice(0, 3));
</script>

<div class="op om op-pix" bind:this={root} style:--bar={skin.bar} style:--bar-ink={skin.ink} style:--acc={skin.sel}>
  <div class="cv" class:land class:full={opts.full && view === "page" && !menu.open && !entry.open && !hint} data-font={opts.font} data-q={opts.quality}>
    <div class="main">
      {#if start}
        <div class="sp" {@attach startNav.attach}>
          <div class="sp-in" data-nav>
            <div class="sp-h">{@html mark(b, "sp-mk")}<b>Opera Mini</b></div>
            <button type="button" tabindex="-1" class="sp-f" onclick={address}><Icon name="globe-simple" size="15px" /><span>{t("Введите адрес", "Enter address")}</span></button>
            <button type="button" tabindex="-1" class="sp-f" onclick={search}><Icon name="magnifying-glass" size="15px" /><span>{t("Поиск: Ледоруб", "Icepick search")}</span></button>
            <h4>{names.bookmarks}</h4>
            {#each sim.bookmarks as m, i (m.url)}
              <button type="button" tabindex="-1" class="sp-l" onclick={() => open(m.url)}><Icon name="star" size="13px" /><span>{m.title}</span>{#if i < 9}<em>*{i + 1}</em>{/if}</button>
            {/each}
            <button type="button" tabindex="-1" class="sp-l dim" onclick={() => show("bookmarks")}><Icon name="folder" size="13px" /><span>{t("Все закладки", "All bookmarks")}</span><em>#2</em></button>
            <h4>{names.history}</h4>
            {#each recent as v (v.url)}
              <button type="button" tabindex="-1" class="sp-l" onclick={() => open(v.url)}><Icon name="clock-counter-clockwise" size="13px" /><span>{v.title}</span></button>
            {:else}<p class="sp-n">{t("Здесь появятся открытые страницы.", "Pages you open appear here.")}</p>{/each}
            <h4>{t("Трафик", "Data")}</h4>
            <button type="button" tabindex="-1" class="sp-d" onclick={() => (view = "info")}>
              <span>{t("Получено", "Received")} <b>{bytes(net.total.got, ru)}</b> {t("вместо", "instead of")} {bytes(net.total.full, ru)}</span>
              <i><u style:width="{net.total.full ? 100 - net.saved(net.total) : 0}%"></u></i>
            </button>
          </div>
        </div>
      {:else}
        {#if !opts.full}<div class="ttl"><Icon name={copies.some((c) => c.url === sim.url) ? "floppy-disk" : "globe-simple"} size="12px" /><span>{busy ? t("Подключение...", "Connecting...") : sim.tab.title}</span></div>{/if}
        <div class="pg"><PageView bind:this={pv} bind:mode {sim} {nav} ua="mini" wide={620} /></div>
      {/if}
      {#if busy}<div class="prog"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}

      {#if view === "list" && list.open}
        <div class="scr"><div class="scr-h">{names[which]}</div>
          {#if list.top!.items.length}<SoftMenu menu={list} class="om-list" />
          {:else}<p class="none">{which === "saved" ? t("Откройте страницу и выберите «Действия», «Сохранить страницу».", "Open a page and choose Manage, Save this page.") : which === "history" ? t("История пуста.", "History is empty.") : t("Закладок нет. Добавьте открытую страницу через «Действия».", "No bookmarks. Add the open page through Manage.")}</p>{/if}
        </div>
      {:else if view === "info"}
        <div class="scr"><div class="scr-h">{t("Информация о странице", "Page information")}</div>
          <dl class="sheet">
            {#if !start}<dt>{t("Название", "Title")}</dt><dd>{sim.tab.title}</dd><dt>{t("Адрес", "Address")}</dt><dd>{sim.displayUrl(false)}</dd>
            <dt>{t("Размер страницы", "Page size")}</dt><dd>{bytes(net.page.full, ru)}</dd><dt>{t("Получено телефоном", "Received by the phone")}</dt><dd>{bytes(net.page.got, ru)} (-{saved}%)</dd>{/if}
            <dt>{t("Всего получено", "Total received")}</dt><dd>{bytes(net.total.got, ru)}</dd><dt>{t("Сэкономлено", "Saved")}</dt><dd>{bytes(Math.max(0, net.total.full - net.total.got), ru)} ({net.saved(net.total)}%)</dd>
          </dl>
        </div>
      {:else if view === "help"}
        <div class="scr"><div class="scr-h">{t("Клавиши", "Shortcut keys")}</div>
          <dl class="sheet keys"><dt>2 4 6 8</dt><dd>{t("листать страницу", "scroll the page")}</dd><dt>5</dt><dd>{t("приблизить или показать всю страницу", "zoom in or show the whole page")}</dd><dt>1</dt><dd>{t("меню ссылки и страницы", "link and page menu")}</dd>
            <dt>* 1-9</dt><dd>{t("закладки", "bookmarks")}</dd><dt>* *</dt><dd>{t("во весь экран", "full-screen")}</dd><dt>* #</dt><dd>{t("альбомный вид", "landscape mode")}</dd>
            {#each hash as [k, l] (k)}<dt># {k}</dt><dd>{l}</dd>{/each}</dl>
        </div>
      {/if}

      <EntryScreen {entry} />
      {#if hint}
        <div class="hint"><div class="scr-h">{hint === "#" ? t("Нажмите клавишу", "Press a key") : t("Быстрый набор", "Speed Dial")}</div>
          {#each combos as [k, l, act] (k)}<button type="button" tabindex="-1" disabled={needPage(k) || (k === "#" && hint === "#" && !sim.canFwd)} onclick={() => { hint = ""; act(); }}><b>{hint} {k}</b><span>{l}</span></button>{/each}
        </div>
      {/if}
      {#if menu.open}<div class="veil" aria-hidden="true"></div><SoftMenu {menu} class="om-menu" />{/if}
    </div>
    <div class="bar">
      <button type="button" tabindex="-1" onclick={doLeft} disabled={!softL}>{softL}</button><span>{barMid}</span><button type="button" tabindex="-1" onclick={doRight} disabled={!softR}>{softR}</button>
    </div>
    <PhoneDialog bind:this={dlg} {sim} />
  </div>
</div>

<style>
  .om { background: #fff; color: #000; font: 12px/1.2 var(--op-12);
    --d-s-bg: var(--bar); --d-s-ink: var(--bar-ink); --d-s-h: 21px; --d-t-bg: var(--acc); --d-t-ink: #fff; --d-border: 1px solid #555; --d-scrim: rgba(0, 0, 0, .4); --d-ic: var(--acc);
    --e-h: var(--acc); --opf: 2px solid #3b7ddb; --opf-off: 1px; --opf-bg: #dcebff; --opf-r: 2px; }
  .cv { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: flex; flex-direction: column; }
  .cv.land { width: 320px; height: 240px; transform-origin: 0 0; transform: translateX(240px) rotate(90deg); }
  .main { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .pg { position: relative; flex: 1; min-height: 0; }
  .pg :global(.op-narrow) { --ff: var(--op-12); --fs: 12px; }
  [data-font="0"] .pg :global(.op-narrow) { --ff: var(--op-10); --fs: 10px; }
  [data-font="2"] .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 15px; -webkit-font-smoothing: antialiased; }
  [data-q="0"] .pg :global(img) { image-rendering: pixelated; filter: contrast(1.25) saturate(.45); }
  [data-q="2"] .pg :global(img) { filter: none; } [data-q="1"] .pg :global(img) { filter: saturate(.85); }
  .ttl { flex: none; display: flex; align-items: center; gap: 4px; height: 17px; padding: 0 5px; background: var(--bar); color: var(--bar-ink); border-bottom: 1px solid #8a8a8a; }
  .ttl span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar { flex: none; position: relative; z-index: 25; display: grid; grid-template-columns: 1fr auto 1fr; align-items: stretch; height: 21px; background: var(--bar); color: var(--bar-ink); border-top: 1px solid #7b7b7b; }
  .bar button { border: 0; background: transparent; padding: 0 7px; text-align: left; font-weight: 700; } .bar button:last-child { text-align: right; } .bar button:disabled { color: inherit; }
  .bar span { align-self: center; white-space: pre; font: 10px/1 var(--op-10); }
  .full .bar { position: absolute; left: 0; right: 0; bottom: 0; opacity: 0; } .full .bar:hover { opacity: 1; }
  .prog { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; height: 5px; background: #d9d9d9; border-top: 1px solid #888; } .prog i { display: block; height: 100%; background: linear-gradient(#ff6a72, #c4001f); }

  .sp { flex: 1; min-height: 0; position: relative; }
  .sp-in { position: absolute; inset: 0; overflow-y: auto; scrollbar-width: none; background: linear-gradient(#fff, #eef0f2); padding-bottom: 8px; }
  .sp-in::-webkit-scrollbar { display: none; }
  .sp-h { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 9px; color: #fff; background: radial-gradient(120% 160% at 12% 0, #ff5a62, #c4001f 45%, #7c0012); border-bottom: 1px solid #5b000d; }
  .sp-h :global(.sp-mk) { --s: 28px; box-shadow: 0 0 0 2px #fff; } .sp-h b { font: 700 18px/1 var(--op-noto); -webkit-font-smoothing: antialiased; text-shadow: 0 1px 1px rgba(0, 0, 0, .4); }
  .sp-in button { position: relative; display: flex; align-items: center; gap: 6px; border: 0; background: transparent; text-align: left; width: 100%; padding: 3px 9px; min-height: 19px; }
  .sp-in button.sp-f { width: calc(100% - 16px); margin: 7px 8px 0; padding: 0 6px; min-height: 23px; background: #fff; border: 1px solid #9aa0a6; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .2); color: #6a6f75; }
  .sp-in h4 { margin: 9px 0 2px; padding: 2px 9px; font: inherit; color: #a50d1a; border-bottom: 1px solid #d7d9dc; }
  .sp-l span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #0a3e9e; } .sp-l em { font-style: normal; color: #8a8f96; }
  .sp-l :global(svg) { color: #d99a00; } .sp-l.dim span { color: #444; }
  .sp-n { margin: 3px 9px; color: #666; }
  .sp-in button.sp-d { display: grid; gap: 4px; } .sp-d i { display: block; height: 6px; width: 100%; background: #cfd4d9; } .sp-d u { display: block; height: 100%; background: #c4001f; }

  .scr { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; background: #fff; }
  .scr-h { flex: none; padding: 4px 8px; background: var(--acc); color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .scr :global(.om-list) { position: relative; flex: 1; border: 0; --m-row: 30px; --m-line: #e2e4e7; --m-sel: #dcebff; --m-sel-ink: #000; --m-ic: #a50d1a; }
  .none { margin: 10px 9px; color: #555; }
  .sheet { flex: 1; margin: 0; padding: 6px 9px; overflow-y: auto; } .sheet dt { color: #a50d1a; } .sheet dd { margin: 0 0 6px; overflow-wrap: anywhere; }
  .keys { display: grid; grid-template-columns: 52px 1fr; align-content: start; } .keys dd { margin: 0 0 3px; }
  .hint { position: absolute; left: 0; right: 0; bottom: 0; z-index: 21; background: #fff; border-top: 1px solid #555; box-shadow: 0 -3px 8px rgba(0, 0, 0, .35); }
  .hint button { display: flex; gap: 8px; width: 100%; min-height: 20px; align-items: center; padding: 0 8px; border: 0; border-bottom: 1px solid #e6e8ea; background: transparent; text-align: left; white-space: nowrap; } .hint button:hover { background: #dcebff; } .hint button:disabled { color: #aaa; }
  .hint b { width: 24px; color: #a50d1a; } .hint button:disabled b { color: inherit; } .hint span { overflow: hidden; text-overflow: ellipsis; }
  .veil { position: absolute; inset: 0; z-index: 18; background: rgba(0, 0, 0, .28); }
  .main :global(.om-menu) { left: 0; bottom: 0; min-width: 156px; max-width: 92%; max-height: 100%; --m-border: 1px solid #444; --m-sel: var(--acc); --m-line: #e6e8ea; --m-row: 23px; --m-pad: 2px 8px; box-shadow: 3px -2px 8px rgba(0, 0, 0, .35); }
</style>
