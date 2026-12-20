<!--
  The browser of the first Android phone, 2008: a title bar that scrolls away with the page, the Menu
  key panel with six icons (Go to URL, Search, Bookmarks, Windows, Refresh, More), the windows list, bookmarks
  with page pictures, most visited and history, zoom buttons that appear over the page, the whole-page
  overview, and long-press menus. Labels follow the Android 1.6 sources (Browser/res/values).
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { MenuCtl, type Item } from "./kit/menu.svelte";
  import { bytes } from "./kit/traffic.svelte";
  import { host, peek } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import PageThumb from "./kit/PageThumb.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = sim.getState("home", "home.ice/");

  const nav = new LinkNav();
  nav.native = true;
  const pop = new MenuCtl();
  type View = "page" | "go" | "windows" | "marks" | "settings" | "downloads";
  let view = $state<View>("page");
  let panel = $state(false);
  let pSel = $state(-1);
  let mode = $state<"fit" | "wide" | "over">("fit");
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let root: HTMLDivElement;
  let top = $state(0);
  let zoomUi = $state(false);
  let zoomId: ReturnType<typeof setTimeout> | undefined;
  let toast = $state("");
  let toastId: ReturnType<typeof setTimeout> | undefined;
  let finding = $state(false);
  let info = $state(false);
  let share = $state("");
  let choice = $state<{ title: string; key: "text" | "zoom"; items: string[] } | null>(null);
  let edit = $state<{ url: string; name: string; loc: string } | null>(null);
  function say(s: string) { toast = s; clearTimeout(toastId); toastId = setTimeout(() => (toast = ""), 2200); }
  const keyboard = (on: boolean) => root.dispatchEvent(new CustomEvent("simkeyboard", { bubbles: true, detail: on }));
  function showZoom() { zoomUi = true; clearTimeout(zoomId); zoomId = setTimeout(() => (zoomUi = false), 3200); }

  interface Opts { text: number; zoom: number; popups: boolean; fit: boolean; bg: boolean; cookies: boolean; pass: boolean; form: boolean; warn: boolean }
  const DEF: Opts = { text: 2, zoom: 1, popups: true, fit: true, bg: false, cookies: true, pass: true, form: true, warn: true };
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", DEF));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  const TEXT = [0.7, 0.85, 1, 1.25, 1.5];

  const busy = $derived(!!sim.tab?.busy);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); top = 0; sim.zoom = TEXT[opts.text]; mode = opts.zoom === 0 ? "over" : opts.fit ? "fit" : "wide"; if (mode !== "over") showZoom(); });
  });

  // ---------- go ----------
  let q = $state("");
  let goEl = $state<HTMLInputElement>();
  function openGo() { panel = false; q = sim.displayUrl(false); view = "go"; keyboard(true); }
  $effect(() => { if (view === "go" && goEl) { goEl.focus({ preventScroll: true }); goEl.select(); } });
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase().replace(/^https?:\/\//, "");
    const all = [...sim.bookmarks.map((x) => ({ ...x, m: true })), ...[...sim.visits].reverse().map((x) => ({ url: x.url, title: x.title, m: false }))];
    const same = s === host(sim.url);
    const out: typeof all = [];
    for (const x of all) if (!out.some((o) => o.url === x.url) && (!s || same || (x.url + " " + x.title).toLowerCase().includes(s))) out.push(x);
    return out.slice(0, 7);
  });
  function go(u: string) { view = "page"; keyboard(false); (document.activeElement as HTMLElement | null)?.blur(); if (u.trim()) sim.go(u); }

  // ---------- windows, bookmarks ----------
  function openWin(i: number) { view = "page"; sim.switchTab(i); }
  function newWin(u?: string) { if (sim.tabs.length >= 8) { say(t("Открыто максимальное число окон", "The maximum number of windows is open")); return; } const cur = sim.ti; sim.newTab(u); if (u && opts.bg) { sim.switchTab(cur); say(t("Открыто в фоне", "Opened in background")); } view = "page"; }
  let tabOf = $state<"marks" | "most" | "history">("marks");
  const most = $derived(Object.values(Object.fromEntries([...sim.visits].map((v) => [v.url, v]))).slice(-10).reverse());
  const rows = $derived(tabOf === "marks" ? sim.bookmarks : tabOf === "most" ? most : [...sim.visits].reverse());
  function rowMenu(x: { url: string; title: string }) {
    pop.show([
      { label: t("Открыть", "Open"), act: () => go(x.url) },
      { label: t("Открыть в новом окне", "Open in new window"), act: () => newWin(x.url) },
      ...(tabOf === "marks" ? [{ label: t("Изменить закладку", "Edit bookmark"), act: () => { edit = { url: x.url, name: x.title, loc: x.url }; keyboard(true); } }]
        : [{ label: sim.isBookmarked(x.url) ? t("Удалить закладку", "Remove from bookmarks") : t("Добавить в закладки", "Add to bookmarks"), act: () => { const on = sim.isBookmarked(x.url); sim.toggleBookmark(x.url, x.title); say(on ? t("Закладка удалена", "Removed from bookmarks") : t("Добавлено в закладки", "Added to bookmarks")); } }]),
      { label: t("Отправить ссылку", "Share link"), act: () => (share = x.url) },
      { label: t("Копировать URL ссылки", "Copy link URL"), act: () => copy("http://" + x.url) },
      tabOf === "marks" ? { label: t("Удалить закладку", "Delete bookmark"), act: () => sim.confirm(`${t("Закладка", "Bookmark")} "${x.title}" ${t("будет удалена.", "will be deleted.")}`, () => sim.toggleBookmark(x.url), { title: t("Удалить", "Delete") }) }
        : { label: t("Удалить из истории", "Remove from history"), act: () => { sim.visits = sim.visits.filter((v) => v.url !== x.url); } },
      { label: t("Сделать главной", "Set as homepage"), act: () => setHome(x.url) },
    ], x.title);
  }
  function setHome(u: string) { sim.homeUrl = u; sim.setState("home", u); say(`${t("Главная страница", "Home page")}: ${host(u)}`); }
  function copy(s: string) { navigator.clipboard?.writeText(s).catch(() => {}); say(t("Скопировано в буфер обмена", "Text copied to clipboard.")); }
  function saveEdit() {
    const x = edit!;
    if (!x.name.trim() || !x.loc.trim()) { say(!x.name.trim() ? t("У закладки должно быть имя.", "Bookmark must have a name.") : t("У закладки должен быть адрес.", "Bookmark must have a location.")); return; }
    if (x.url) sim.bookmarks.some((m) => m.url === x.url) && sim.toggleBookmark(x.url);
    const u = x.loc.replace(/^https?:\/\//, "");
    if (!sim.isBookmarked(u)) sim.toggleBookmark(u, x.name.trim());
    edit = null;
    keyboard(false);
    say(t("Сохранено в закладках.", "Saved to bookmarks."));
  }

  // ---------- downloads ----------
  interface Dl { name: string; url: string; size: number; got: number }
  // svelte-ignore state_referenced_locally
  let dls = $state<Dl[]>(sim.getState<Dl[]>("downloads", []));
  function download(u: string) {
    const name = (u.replace(/^https?:\/\//, "").replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html";
    dls = [{ name, url: u, size: new TextEncoder().encode(peek(sim, u.replace(/^https?:\/\//, "")).html).length, got: 0 }, ...dls.filter((d) => d.name !== name)];
    say(t("Загрузка началась...", "Starting download..."));
  }
  $effect(() => {
    if (!dls.some((d) => d.got < d.size)) return;
    const id = setInterval(() => { for (const d of dls) d.got = Math.min(d.size, d.got + 2600); untrack(() => sim.setState("downloads", $state.snapshot(dls))); }, 180);
    return () => clearInterval(id);
  });

  // ---------- menus ----------
  const main = $derived<{ l: string; i: string; off?: boolean; act: () => void }[]>([
    { l: t("Перейти по URL", "Go to URL"), i: "globe", act: openGo },
    { l: t("Поиск", "Search"), i: "magnifying-glass", act: () => go("search.ice/") },
    { l: t("Закладки", "Bookmarks"), i: "bookmark-simple", act: () => { tabOf = "marks"; view = "marks"; } },
    { l: t("Окна", "Windows"), i: "cards", act: () => (view = "windows") },
    busy ? { l: t("Стоп", "Stop"), i: "x", act: () => sim.stop() } : { l: t("Обновить", "Refresh"), i: "arrow-clockwise", act: () => sim.reload() },
    { l: t("Ещё", "More"), i: "dots-three-vertical", act: () => pop.show(more) },
  ]);
  const more = $derived<Item[]>([
    { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
    { label: t("Найти на странице", "Find on page"), act: () => { finding = true; mode = mode === "over" ? "fit" : mode; sim.findIn(""); keyboard(true); } },
    { label: t("Выбрать текст", "Select text"), act: selectText },
    { label: t("Информация о странице", "Page info"), act: () => (info = true) },
    { label: t("Отправить страницу", "Share page"), act: () => (share = sim.url) },
    { label: t("Загрузки", "Downloads"), act: () => (view = "downloads") },
    { label: t("Настройки", "Settings"), act: () => (view = "settings") },
  ]);
  const panelItems = $derived(view === "marks" ? [
    { l: t("Последняя страница", "Bookmark page"), i: "star", act: () => { edit = { url: "", name: sim.tab.title, loc: sim.url }; keyboard(true); } },
    { l: t("Стереть историю", "Clear history"), i: "trash", off: !sim.visits.length, act: clearHistory },
  ] : view === "windows" ? [{ l: t("Новое окно", "New window"), i: "plus", act: () => newWin() }] : view === "downloads" ? [{ l: t("Очистить список", "Clear list"), i: "trash", off: !dls.length, act: () => { dls = []; sim.setState("downloads", []); } }] : main);
  function clearHistory() { sim.confirm(t("История браузера будет очищена.", "The browser navigation history will be cleared."), () => { sim.visits = []; say(t("История очищена", "History cleared")); }, { title: t("Очистить историю", "Clear history") }); }
  function pick(i: number) { const x = panelItems[i]; if (!x || (x as { off?: boolean }).off) return; panel = false; x.act(); }
  function selectText() {
    const vp = nav.vp;
    if (!vp) return;
    if (mode === "over") mode = "fit";
    setTimeout(() => {
      const r = vp.getBoundingClientRect(), y = r.top + r.height * 0.4;
      const p = [...vp.querySelectorAll<HTMLElement>("p, li, h1, h2, dd, td")].filter((e) => e.getClientRects().length && e.textContent!.trim()).sort((a, c) => Math.abs(a.getBoundingClientRect().top - y) - Math.abs(c.getBoundingClientRect().top - y))[0];
      if (!p) return;
      const s = getSelection()!, g = document.createRange();
      g.selectNodeContents(p); s.removeAllRanges(); s.addRange(g);
      copy(p.textContent!.trim());
    }, 30);
  }
  function linkMenu(a: HTMLAnchorElement) {
    const u = a.getAttribute("href")!;
    pop.show([
      { label: t("Открыть", "Open"), act: () => a.click() },
      { label: t("Открыть в новом окне", "Open in new window"), act: () => newWin(u) },
      { label: t("В закладки", "Bookmark link"), act: () => { edit = { url: "", name: a.textContent!.trim(), loc: u }; keyboard(true); } },
      { label: t("Сохранить ссылку", "Save link"), act: () => download(u) },
      { label: t("Отправить ссылку", "Share link"), act: () => (share = u) },
      { label: t("Копировать URL ссылки", "Copy link URL"), act: () => copy(u) },
    ], a.textContent!.trim());
  }
  const FRIENDS = $derived([t("Морж", "Walrus"), t("Пингвин", "Penguin"), t("Тюлень", "Seal")]);

  // ---------- settings ----------
  const textNames = $derived([t("Мельчайший", "Tiny"), t("Мелкий", "Small"), t("Обычный", "Normal"), t("Крупный", "Large"), t("Огромный", "Huge")]);
  const zoomNames = $derived([t("Далеко", "Far"), t("Средне", "Medium"), t("Близко", "Close")]);
  const flip = (k: "popups" | "fit" | "bg" | "cookies" | "pass" | "form" | "warn") => () => { opts[k] = !opts[k]; save(); if (k === "fit") mode = opts.fit ? "fit" : "wide"; };
  const cleared = (msg: string, act?: () => void, title?: string) => () => sim.confirm(msg, () => { act?.(); say(t("Готово", "Done")); }, { title: title ?? t("Очистить", "Clear") });
  interface S { h?: string; l?: string; s?: string; on?: boolean; act?: () => void }
  const settings = $derived<S[]>([
    { h: t("Настройки содержания страницы", "Page content settings") },
    { l: t("Размер текста", "Text size"), s: textNames[opts.text], act: () => (choice = { title: t("Размер текста", "Text size"), key: "text", items: textNames }) },
    { l: t("Масштаб по умолчанию", "Default zoom"), s: zoomNames[opts.zoom], act: () => (choice = { title: t("Масштаб по умолчанию", "Default zoom"), key: "zoom", items: zoomNames }) },
    { l: t("Блокировать всплывающие окна", "Block pop-up windows"), on: opts.popups, act: flip("popups") },
    { l: t("Загружать картинки", "Load images"), s: t("Показывать картинки на веб-страницах", "Display images on Web pages"), on: sim.caps.img === 1, act: () => sim.setCap("img", sim.caps.img !== 1) },
    { l: t("Подгонять страницы", "Auto-fit pages"), s: t("Подгонять веб-страницы под размер экрана", "Format Web pages to fit the screen"), on: opts.fit, act: flip("fit") },
    { l: t("Включить JavaScript", "Enable JavaScript"), on: sim.caps.js === 1, act: () => sim.setCap("js", sim.caps.js !== 1) },
    { l: t("Открывать в фоновом режиме", "Open in background"), s: t("Новые окна открываются позади текущего", "New windows open behind the current one"), on: opts.bg, act: flip("bg") },
    { l: t("Выбрать главную страницу", "Set home page"), s: host(sim.homeUrl), act: () => { keyboard(true); sim.prompt(t("Главная страница", "Set home page"), sim.homeUrl, (v) => { keyboard(false); if (v.trim()) setHome(v.trim()); }, { title: t("Главная страница", "Set home page") }); } },
    { h: t("Настройки конфиденциальности", "Privacy settings") },
    { l: t("Очистить кэш", "Clear cache"), s: t("Удалить все кэшированное содержание страницы", "Delete all cached page content"), act: cleared(t("Кэш будет очищен.", "The cache will be cleared."), () => sim.reload()) },
    { l: t("Очистить историю", "Clear history"), s: t("Очистить историю браузера", "Clear the browser navigation history"), act: clearHistory },
    { l: t("Разрешить cookie", "Accept cookies"), s: t("Разрешить сайтам сохранять и читать файлы cookie", "Allow sites to save and read \"cookie\" data"), on: opts.cookies, act: flip("cookies") },
    { l: t("Сохранять данные форм", "Remember form data"), s: t("Запоминать введённые данные", "Remember data I type in forms for later use"), on: opts.form, act: flip("form") },
    { h: t("Настройки безопасности", "Security settings") },
    { l: t("Сохранять пароли", "Remember passwords"), s: t("Сохранять имена и пароли для веб-сайтов", "Save usernames and passwords for Web sites"), on: opts.pass, act: flip("pass") },
    { l: t("Показывать предупреждения", "Show security warnings"), s: t("Сообщать о проблемах с безопасностью сайта", "Show warning if there is a problem with a site's security"), on: opts.warn, act: flip("warn") },
    { h: t("Расширенные настройки", "Advanced settings") },
    { l: t("О браузере", "About the browser"), s: sim.b.sim.ver, act: () => go("about:") },
    { l: t("Настройки по умолчанию", "Reset to default"), s: t("Очистить данные и восстановить настройки", "Clear all browser data and reset all settings"), act: cleared(t("Все данные браузера будут удалены.", "All browser data will be cleared and settings will revert to default values."), () => { opts = { ...DEF }; save(); sim.visits = []; dls = []; sim.setState("downloads", []); setHome("home.ice/"); sim.capsOverride = {}; sim.reload(); }, t("Настройки по умолчанию", "Reset to default")) },
  ]);
  function choose(i: number) { const c = choice!; opts[c.key] = i; save(); choice = null; if (c.key === "text") sim.zoom = TEXT[i]; else if (i === 0) { view = "page"; void pv?.zoomOut(); } else { mode = opts.fit ? "fit" : "wide"; sim.zoom = TEXT[opts.text] * (i === 2 ? 1.3 : 1); } }

  // ---------- keys ----------
  function back(): boolean {
    if (pop.open) pop.close(); else if (panel) panel = false; else if (choice) choice = null; else if (share) share = ""; else if (info) info = false;
    else if (edit) { edit = null; keyboard(false); } else if (finding) { finding = false; sim.find = null; keyboard(false); }
    else if (view === "go") { view = "page"; keyboard(false); } else if (view !== "page") view = "page"; else if (busy && sim.page) sim.stop(); else if (sim.canBack) sim.back(); else return false;
    return true;
  }
  // D-pad of a list: the trackball moves the focus between its buttons.
  function roll(k: string, box: Element | null): boolean {
    if (!box) return false;
    const l = [...box.querySelectorAll<HTMLElement>("button:not(:disabled), input")];
    const i = l.indexOf(document.activeElement as HTMLElement);
    if (k === "ArrowDown" || k === "ArrowRight") l[Math.min(l.length - 1, i + 1)]?.focus(); else if (k === "ArrowUp" || k === "ArrowLeft") l[Math.max(0, i - 1)]?.focus();
    else if (k === "Enter") { if (i < 0) return false; l[i].click(); } else return false;
    return true;
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) { if (k === "GoBack") { sim.closeDialog(); keyboard(false); return true; } return dlg?.key(k, typing) ?? false; }
    if (k === "GoBack" || (k === "Escape" && !typing)) { if (back()) return true; if (k === "Escape") return false; root.dispatchEvent(new CustomEvent("simhome", { bubbles: true })); return true; }
    if (k === "Escape") return back();
    if (k === "ContextMenu") { if (pop.open || choice || share || info || edit) return back(); if (view === "go" || view === "settings") { view = "page"; keyboard(false); return true; } panel = !panel; pSel = -1; return true; }
    if (k === "Enter" && view === "go") { const f = document.activeElement; if (f instanceof HTMLButtonElement && f.closest(".go")) f.click(); else go(q); return true; }
    if (k === "Enter" && edit) { saveEdit(); return true; }
    if (k === "Enter" && finding) { sim.findStep(1); return true; }
    if (typing && !/^Arrow(Up|Down)$/.test(k)) { if (k === "Enter") { const i = e.target as HTMLInputElement; i.form?.requestSubmit?.(); i.blur(); keyboard(false); return true; } return false; }
    if (pop.open) return pop.key(k);
    if (panel) {
      const n = panelItems.length;
      if (k === "ArrowRight") pSel = (pSel + 1) % n; else if (k === "ArrowLeft") pSel = (pSel + n - 1) % n; else if (k === "ArrowDown" || k === "ArrowUp") pSel = pSel < 0 ? 0 : (pSel + 3) % n; else if (k === "Enter" && pSel >= 0) pick(pSel); else return false;
      return true;
    }
    const over = root.querySelector(".dlgl");
    if (over) return roll(k, over);
    if (view !== "page") return roll(k, root.querySelector(".scrn"));
    const f = document.activeElement;
    if (k === "Enter" && f instanceof HTMLInputElement && nav.vp?.contains(f)) { f.form?.requestSubmit(); f.blur(); keyboard(false); return true; }
    if (pv?.key(k)) return true;
    if (/^Arrow/.test(k)) { nav.go(k); showZoom(); return true; }
    if (k === "Enter") { nav.click(); return !!nav.cur; }
    if (k === "HoldEnter" && nav.cur instanceof HTMLAnchorElement) { linkMenu(nav.cur); return true; }
    if (k === " ") { nav.page(1); return true; }
    return false;
  };
  nav.onEdit = () => keyboard(true);

  // Long press (or a right click) on a link of the page.
  let press: ReturnType<typeof setTimeout> | undefined;
  let fired = false;
  function down(e: PointerEvent) {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    fired = false;
    clearTimeout(press);
    showZoom();
    if (a) press = setTimeout(() => { fired = true; nav.set(a, false); linkMenu(a); }, 550);
  }
  const rowHold = (x: { url: string; title: string }) => (el: HTMLElement) => {
    let id: ReturnType<typeof setTimeout> | undefined, held = false;
    const d = () => { held = false; id = setTimeout(() => { held = true; rowMenu(x); }, 550); }, u = () => clearTimeout(id);
    const c = (e: MouseEvent) => { if (held) { e.stopImmediatePropagation(); e.preventDefault(); held = false; } };
    const m = (e: MouseEvent) => { e.preventDefault(); u(); rowMenu(x); };
    el.addEventListener("pointerdown", d); el.addEventListener("pointerup", u); el.addEventListener("pointercancel", u); el.addEventListener("click", c, true); el.addEventListener("contextmenu", m);
    return () => { u(); el.removeEventListener("pointerdown", d); el.removeEventListener("pointerup", u); el.removeEventListener("pointercancel", u); el.removeEventListener("click", c, true); el.removeEventListener("contextmenu", m); };
  };
</script>

<div class="op ab" bind:this={root}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="pg" onpointerdown={down} onpointerup={() => clearTimeout(press)} onpointermove={(e) => { if (Math.abs(e.movementY) + Math.abs(e.movementX) > 3) clearTimeout(press); }} onpointercancel={() => clearTimeout(press)}
    onclickcapture={(e) => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }} oncontextmenu={(e) => { const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]"); if (a) { e.preventDefault(); clearTimeout(press); linkMenu(a); } }}>
    <PageView bind:this={pv} bind:mode {sim} {nav} ua="classic" wide={800} pointer={false} onscroll={(y) => { top = y; }} class="ab-pv" />
  </div>
  <button type="button" tabindex="-1" class="ttl" style:transform={mode === "over" ? null : `translateY(${-Math.min(top, 34)}px)`} onclick={openGo} aria-label="{t('Адрес', 'Address')}: {sim.displayUrl(false)}">
    {#if busy}<i class="bar" style:width="{Math.round(sim.tab.progress * 100)}%"></i>{/if}
    {@html mark(b, "ab-mk")}<span>{busy ? sim.displayUrl(false) : sim.tab?.title}</span>
    {#if busy}<em class="spin"></em>{/if}
  </button>

  {#if view === "page" && !panel && !finding}
    {#if mode === "over"}<div class="tip">{t("Коснитесь места, которое хотите приблизить", "Tap the part you want to zoom in on")}</div>
    {:else if zoomUi}
      <div class="zm"><button type="button" tabindex="-1" aria-label={t("Мельче", "Zoom out")} disabled={sim.zoom <= 0.6} onclick={() => { sim.setZoom(sim.zoom - 0.2); showZoom(); }}>&minus;</button><button type="button" tabindex="-1" aria-label={t("Крупнее", "Zoom in")} disabled={sim.zoom >= 2.4} onclick={() => { sim.setZoom(sim.zoom + 0.2); showZoom(); }}>+</button></div>
      <button type="button" tabindex="-1" class="ov" aria-label={t("Вся страница", "Page overview")} onclick={() => { sim.setZoom(TEXT[opts.text]); void pv?.zoomOut(); }}><Icon name="frame-corners" size="24px" /></button>
    {/if}
  {/if}
  {#if finding && sim.find !== undefined}
    <div class="fnd"><button type="button" tabindex="-1" aria-label={t("Назад", "Previous")} disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}><Icon name="caret-left" size="18px" /></button>
      <!-- svelte-ignore a11y_autofocus -->
      <span><input autofocus inputmode="none" aria-label={t("Найти на странице", "Find on page")} oninput={(e) => sim.findIn(e.currentTarget.value)} /><small>{sim.find?.count ?? 0} {t("совпадений", "matches")}</small></span>
      <button type="button" tabindex="-1" aria-label={t("Далее", "Next")} disabled={!sim.find?.count} onclick={() => sim.findStep(1)}><Icon name="caret-right" size="18px" /></button><button type="button" tabindex="-1" aria-label={t("Закрыть поиск", "Close find")} onclick={back}><Icon name="x" size="16px" /></button></div>
  {/if}

  {#if view === "go"}
    <div class="veil"><div class="go">
      <form onsubmit={(e) => { e.preventDefault(); go(q); }}><input bind:this={goEl} bind:value={q} inputmode="none" spellcheck="false" autocomplete="off" aria-label={t("Адрес или запрос", "Type to search or URL")} /><button type="submit" class="btn"><Icon name="arrow-right" size="18px" /></button></form>
      <div class="go-l">{#each hits as x (x.url)}<button type="button" onclick={() => go(x.url)}><Icon name={x.m ? "star" : "clock"} size="20px" /><span><b>{x.title}</b><small>http://{host(x.url)}</small></span></button>{/each}
        {#if q.trim() && q !== sim.displayUrl(false)}<button type="button" onclick={() => go("search.ice/?q=" + encodeURIComponent(q.trim()))}><Icon name="magnifying-glass" size="20px" /><span><b>{q}</b><small>{t("Искать в Ледорубе", "Search with Icepick")}</small></span></button>{/if}</div>
    </div></div>
  {:else if view === "windows"}
    <div class="scrn"><div class="wt">{t("Открытые окна", "Current windows")}</div>
      <div class="lst"><button type="button" class="r new" onclick={() => newWin()}><span class="ic"><Icon name="plus" size="26px" /></span><span><b>{t("Новое окно", "New window")}</b></span></button>
        {#each sim.tabs as x, i (x.id)}<div class="r" class:cur={i === sim.ti}><button type="button" class="m" onclick={() => openWin(i)}><span class="ph"><PageThumb {sim} page={x.page} ua="classic" w={420} scale={0.2} /></span><span><b>{x.title || t("Загрузка...", "Loading...")}</b><small>{host(x.h[x.i] ?? "")}</small></span></button><button type="button" class="x" aria-label={t("Закрыть окно", "Close window")} onclick={() => { if (sim.tabs.length === 1) { sim.closeTab(0); view = "page"; } else sim.closeTab(i); }}><Icon name="x-circle" size="24px" /></button></div>{/each}</div></div>
  {:else if view === "marks"}
    <div class="scrn"><div class="tabs">{#each [["marks", t("Закладки", "Bookmarks"), "star"], ["most", t("Часто посещаемые", "Most visited"), "fire"], ["history", t("История", "History"), "clock"]] as const as [id, l, ic] (id)}<button type="button" class:on={tabOf === id} onclick={() => (tabOf = id)}><Icon name={ic} size="20px" /><span>{l}</span></button>{/each}</div>
      <div class="lst">
        {#if tabOf === "marks" && !sim.isBookmarked()}<button type="button" class="r new" onclick={() => { edit = { url: "", name: sim.tab.title, loc: sim.url }; keyboard(true); }}><span class="ic"><Icon name="star" size="26px" /></span><span><b>{t("Добавить последнюю страницу", "Bookmark last-viewed page")}</b><small>{t("из", "from")} {host(sim.url)}</small></span></button>{/if}
        {#each rows as x (x.url)}<div class="r"><button type="button" class="m" onclick={() => go(x.url)} {@attach rowHold(x)}><span class="ph"><PageThumb {sim} url={x.url} ua="classic" w={420} scale={0.2} /></span><span><b>{x.title}</b><small>http://{host(x.url)}</small></span></button>
          <button type="button" class="x" class:st={sim.isBookmarked(x.url)} aria-label="{t('Действия', 'Options')}: {x.title}" onclick={() => rowMenu(x)}><Icon name="dots-three-vertical" size="22px" /></button></div>
        {:else}<p class="none">{t("Здесь появятся посещённые страницы.", "Pages you visit will appear here.")}</p>{/each}
      </div></div>
  {:else if view === "downloads"}
    <div class="scrn"><div class="wt">{t("Загрузки", "Download history")}</div><div class="lst">
      {#each dls as d (d.name)}<button type="button" class="r" onclick={() => go(d.url)}><span class="ic"><Icon name="file-text" size="26px" /></span><span><b>{d.name}</b>{#if d.got < d.size}<u><i style:width="{(d.got / d.size) * 100}%"></i></u>{/if}<small>{d.got < d.size ? `${bytes(d.got, sim.lang === "ru")} / ` : ""}{bytes(d.size, sim.lang === "ru")}{d.got < d.size ? "" : `, ${t("загружено", "download complete")}`}</small></span></button>
      {:else}<p class="none">{t("Загрузок ещё не было. Нажмите и удерживайте ссылку, затем «Сохранить ссылку».", "No downloads yet. Press and hold a link, then Save link.")}</p><button type="button" class="r new" onclick={() => download(sim.url)}><span class="ic"><Icon name="download-simple" size="26px" /></span><span><b>{t("Сохранить открытую страницу", "Save the open page")}</b><small>{host(sim.url)}</small></span></button>{/each}</div></div>
  {:else if view === "settings"}
    <div class="scrn"><div class="wt">{t("Настройки", "Settings")}</div><div class="lst set">
      {#each settings as s, i (i)}{#if s.h}<h4>{s.h}</h4>{:else}<button type="button" class="r" role={s.on === undefined ? undefined : "switch"} aria-checked={s.on} onclick={s.act}><span><b>{s.l}</b>{#if s.s}<small>{s.s}</small>{/if}</span>{#if s.on !== undefined}<i class="ck" class:on={s.on}></i>{:else}<i class="ar"></i>{/if}</button>{/if}{/each}</div></div>
  {/if}

  {#if panel}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="pnl-v" onclick={() => (panel = false)}></div>
    <div class="pnl" role="menu" style:grid-template-columns="repeat({Math.min(3, panelItems.length)}, 1fr)">{#each panelItems as x, i (x.l)}<button type="button" role="menuitem" tabindex="-1" class:sel={i === pSel} disabled={(x as { off?: boolean }).off} onclick={() => pick(i)}><Icon name={x.i} size="30px" /><span>{x.l}</span></button>{/each}</div>
  {/if}
  {#if pop.open}
    <div class="veil c"><div class="dl" role="menu">{#if pop.top!.title}<h3>{pop.top!.title}</h3>{/if}{#each pop.top!.items as x, i (x.label)}<button type="button" role="menuitem" tabindex="-1" class:sel={i === pop.top!.sel} disabled={x.disabled} onclick={() => pop.pick(i)}>{x.label}</button>{/each}</div></div>
  {/if}
  {#if choice}
    <div class="veil c"><div class="dl dlgl"><h3>{choice.title}</h3>{#each choice.items as x, i (x)}<button type="button" class="rd" aria-pressed={opts[choice.key] === i} onclick={() => choose(i)}>{x}<i class:on={opts[choice.key] === i}></i></button>{/each}<div class="bts"><button type="button" class="btn" onclick={() => (choice = null)}>{t("Отмена", "Cancel")}</button></div></div></div>
  {:else if share}
    <div class="veil c"><div class="dl dlgl"><h3>{t("Отправить сообщением", "Share via Messaging")}</h3>{#each FRIENDS as x (x)}<button type="button" onclick={() => { share = ""; say(`${t("Ссылка отправлена", "Link sent")}: ${x}`); }}>{x}</button>{/each}<div class="bts"><button type="button" class="btn" onclick={() => (share = "")}>{t("Отмена", "Cancel")}</button></div></div></div>
  {:else if info}
    <div class="veil c"><div class="dl dlgl"><h3>{t("Информация о странице", "Page info")}</h3><p><b>{sim.tab.title}</b></p><p>{t("Адрес", "Address")}:<br />{sim.displayUrl(false)}</p><div class="bts"><button type="button" class="btn" onclick={() => (info = false)}>OK</button></div></div></div>
  {:else if edit}
    <div class="veil c"><div class="dl dlgl"><h3>{edit.url ? t("Изменить закладку", "Edit bookmark") : t("Закладка", "Bookmark")}</h3><label>{t("Имя", "Name")}<input bind:value={edit.name} inputmode="none" {@attach (el) => el.focus()} /></label><label>{t("Адрес", "Location")}<input bind:value={edit.loc} inputmode="none" spellcheck="false" /></label><div class="bts"><button type="button" class="btn" onclick={saveEdit}>OK</button><button type="button" class="btn" onclick={back}>{t("Отмена", "Cancel")}</button></div></div></div>
  {/if}
  <PhoneDialog bind:this={dlg} {sim} soft={false} native class="ab-d" />
  {#if toast}<div class="toast" role="status">{toast}</div>{/if}
</div>

<style>
  .ab { background: #fff; color: #000; font: 15px/1.25 var(--op-noto);
    --opf: 3px solid #ff9500; --opf-off: 1px; --opf-bg: #ffd98c; --opf-r: 4px; --lens: 3px solid #ff9500; --lens-dim: rgba(0, 0, 0, .3);
    --d-bg: #fff; --d-border: 2px solid #fff; --d-r: 7px; --d-m: auto 14px; --d-t-bg: linear-gradient(#4c4c4c, #1c1c1c); --d-t-ink: #fff; --d-scrim: rgba(0, 0, 0, .55); --d-sh: 0 0 0 1px #555, 0 8px 22px #000; --d-b-bg: linear-gradient(#fdfdfd, #bcbcbc); --d-b-border: 1px solid #8a8a8a; --d-b-r: 4px; --d-b-h: 42px; --d-b-on: linear-gradient(#ffd071, #ff9500); --d-ic: #e88800; }
  .ab :global(.pd) { justify-content: center; } .ab :global(.pd-b) { margin: 0 14px; } .ab :global(.pd-t) { padding: 10px 12px; font-size: 17px; } .ab :global(.pd-c) { padding: 14px 12px; } .ab :global(.pd-bs) { padding: 8px; background: #c9c9c9; border-radius: 0 0 5px 5px; } .ab :global(.pd-btn) { flex: 1; } .ab :global(.pd-f) { padding: 8px; font-size: 16px; border: 2px solid #ff9500; border-radius: 3px; }
  .pg { position: absolute; inset: 0; }
  .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 15px; } .pg :global(.op-narrow .pr) { padding: 42px 8px 16px !important; } .pg :global(.op-narrow .pr .gc) { margin: 0 -8px -16px !important; min-height: calc(100% + 16px) !important; } .pg :global(.wide .pr) { padding-top: 46px; }
  .pg :global(.over) { margin-top: 34px; }
  .ttl { position: absolute; left: 0; right: 0; top: 0; z-index: 3; display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 8px; border: 0; border-bottom: 1px solid #4a4a4a; color: #fff !important; text-align: left; text-shadow: 0 1px 1px rgba(0, 0, 0, .7); background: linear-gradient(#a5a5a5, #7a7a7a 48%, #686868 50%, #7d7d7d); overflow: hidden; }
  .ttl:active { background: #ff9500; } .ttl span { position: relative; flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ttl :global(.ab-mk) { --s: 20px; position: relative; }
  .bar { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(#ffd86b, #ffab00 50%, #ff9500); opacity: .85; } .spin { position: relative; width: 16px; height: 16px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, .4); border-top-color: #fff; animation: sp .9s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .zm { position: absolute; left: 50%; bottom: 8px; z-index: 4; display: flex; transform: translateX(-50%); filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .45)); } .zm button { width: 74px; height: 44px; border: 1px solid #777; background: linear-gradient(#fff, #cfcfcf 50%, #b4b4b4); font: 700 26px/1 var(--op-noto); color: #333; } .zm button:first-child { border-radius: 12px 0 0 12px; border-right: 0; } .zm button:last-child { border-radius: 0 12px 12px 0; } .zm button:active, .ov:active { background: #ff9500; } .zm button:disabled { color: #aaa; }
  .ov { position: absolute; right: 8px; bottom: 8px; z-index: 4; display: grid; place-items: center; width: 44px; height: 44px; border: 1px solid #777; border-radius: 12px; background: linear-gradient(#fff, #cfcfcf 50%, #b4b4b4); color: #333; box-shadow: 0 2px 4px rgba(0, 0, 0, .45); }
  .tip { position: absolute; left: 50%; bottom: 10px; z-index: 4; transform: translateX(-50%); width: max-content; max-width: 92%; padding: 7px 12px; border-radius: 6px; background: rgba(20, 20, 20, .82); color: #fff; font-size: 13px; pointer-events: none; text-align: center; }
  .fnd { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; display: flex; align-items: center; gap: 4px; padding: 5px; background: linear-gradient(#6e6e6e, #3a3a3a); border-top: 1px solid #222; } .fnd button { width: 40px; height: 42px; border: 1px solid #666; border-radius: 4px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #333; display: grid; place-items: center; } .fnd button:disabled { opacity: .5; } .fnd span { flex: 1; min-width: 0; display: grid; } .fnd input { min-width: 0; height: 26px; padding: 0 6px; border: 2px solid #ff9500; background: #fff; font: inherit; outline: 0; } .fnd small { color: #fff; font-size: 12px; }

  .veil { position: absolute; inset: 0; z-index: 12; background: rgba(0, 0, 0, .55); } .veil.c { z-index: 22; display: grid; place-items: center; }
  .go { background: #fff; box-shadow: 0 4px 12px #000; max-height: 100%; display: flex; flex-direction: column; } .go form { display: flex; gap: 5px; padding: 7px; background: linear-gradient(#8b8b8b, #5c5c5c); } .go input { flex: 1; min-width: 0; height: 42px; padding: 0 8px; border: 2px solid #ff9500; border-radius: 4px; background: #fff; color: #000; font: 17px/1 var(--op-noto); outline: 0; user-select: text; } .go form .btn { width: 48px; display: grid; place-items: center; padding: 0; }
  .go-l { overflow-y: auto; } .go-l button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 4px 10px; border: 0; border-bottom: 1px solid #ddd; background: #fff; text-align: left; } .go-l :global(svg) { color: #e88800; } .go-l span { min-width: 0; display: grid; } .go-l b, .go-l small { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .go-l small { color: #5b7f1e; font-size: 13px; }
  .go-l button:active, .go-l button:focus, .r:active, .m:focus, .r:focus, .dl > button:active, .dl > button:focus, .dl .sel { background: linear-gradient(#ffd071, #ff9500) !important; color: #000 !important; outline: 0; }
  .btn { min-height: 42px; padding: 0 14px; border: 1px solid #8a8a8a; border-radius: 4px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #111; } .btn:active, .btn:focus { background: linear-gradient(#ffd071, #ff9500); outline: 0; }
  .scrn { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; background: #000; color: #fff; } .wt { flex: none; padding: 4px 9px; font-weight: 700; background: linear-gradient(#9b9b9b, #6c6c6c); text-shadow: 0 1px 1px #000; }
  .tabs { flex: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; background: #222; border-bottom: 4px solid #9a9a9a; } .tabs button { display: grid; justify-items: center; align-content: center; gap: 2px; height: 56px; border: 0; border-radius: 6px 6px 0 0; background: linear-gradient(#5f5f5f, #333); color: #ddd; font-size: 12.500px; } .tabs button.on { background: linear-gradient(#e4e4e4, #9a9a9a); color: #111; } .tabs span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lst { flex: 1; min-height: 0; overflow-y: auto; } .r { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 64px; border: 0; border-bottom: 1px solid #333; background: transparent; text-align: left; } button.r { padding: 4px 10px; } .m { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 64px; padding: 4px 0 4px 10px; border: 0; background: transparent; text-align: left; }
  .ph { flex: none !important; width: 72px; height: 52px; border: 2px solid #777; background: #fff; overflow: hidden; } .cur .ph { border-color: #ff9500; } .ic { flex: none !important; display: grid !important; place-items: center; width: 72px; height: 52px; color: #ffb640; } .r span, .m > span { flex: 1; min-width: 0; display: grid; gap: 2px; } .r b, .r small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .r b { font-weight: 400; font-size: 16px; } .r small { color: #a9a9a9; font-size: 13px; } .r:active small, .m:focus small, button.r:focus small { color: #333; }
  .x { flex: none; width: 48px; height: 64px; display: grid; place-items: center; border: 0; background: transparent; color: #bbb !important; } .x.st { color: #ffb640 !important; } .x:active { color: #ff9500 !important; } .none { margin: 18px 14px; color: #aaa; } .r u { display: block; height: 8px; background: #444; border-radius: 3px; overflow: hidden; } .r u i { display: block; height: 100%; background: linear-gradient(#ffd86b, #ff9500); }
  .set h4 { margin: 0; padding: 3px 10px; font: 700 13px/1.4 var(--op-noto); background: linear-gradient(#4b4b4b, #2d2d2d); color: #ddd; } .set .r small { white-space: normal; } .ck, .ar { flex: none; width: 26px; height: 26px; } .ck { position: relative; border: 2px solid #999; border-radius: 4px; background: linear-gradient(#eee, #bbb); } .ck.on::after { content: ""; position: absolute; left: 7px; top: 1px; width: 7px; height: 14px; border: solid #4f9c1c; border-width: 0 4px 4px 0; transform: rotate(42deg); } .ar { border-radius: 50%; background: linear-gradient(#888, #444); position: relative; } .ar::after { content: ""; position: absolute; left: 8px; top: 10px; border: 5px solid transparent; border-top: 7px solid #fff; }
  .pnl-v { position: absolute; inset: 0; z-index: 13; } .pnl { position: absolute; left: 0; right: 0; bottom: 0; z-index: 14; display: grid; gap: 1px; background: #a7a7a7; border-top: 2px solid #555; box-shadow: 0 -4px 14px rgba(0, 0, 0, .5); animation: up .16s ease-out; } @keyframes up { from { transform: translateY(60%); opacity: 0; } }
  .pnl button { display: grid; justify-items: center; align-content: center; gap: 5px; min-width: 0; height: 68px; border: 0; background: linear-gradient(#fcfcfc, #dcdcdc); color: #3a3a3a; font-size: 14px; } .pnl button span { max-width: 100%; padding: 0 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pnl button:disabled { color: #b3b3b3; } .pnl button.sel, .pnl button:not(:disabled):active { background: linear-gradient(#ffd071, #ff9500); color: #000; }
  .dl { width: calc(100% - 28px); max-height: calc(100% - 20px); overflow-y: auto; border-radius: 7px; background: #fff; border: 2px solid #fff; box-shadow: 0 0 0 1px #555, 0 8px 22px #000; } .dl h3 { margin: 0; padding: 9px 12px; border-radius: 5px 5px 0 0; background: linear-gradient(#4c4c4c, #1c1c1c); color: #fff; font: 700 16px/1.25 var(--op-noto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dl > button { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 48px; padding: 0 14px; border: 0; border-bottom: 1px solid #ddd; background: #fff; text-align: left; font-size: 16px; } .dl > button:disabled { color: #aaa; } .dl p { margin: 12px; overflow-wrap: anywhere; }
  .dl label { display: grid; gap: 4px; margin: 10px 12px; font-size: 14px; } .dl input { min-width: 0; height: 40px; padding: 0 8px; border: 2px solid #aaa; border-radius: 3px; font: 16px/1 var(--op-noto); outline: 0; background: #fff; color: #000; } .dl input:focus { border-color: #ff9500; } .bts { display: flex; gap: 6px; padding: 8px; background: #c9c9c9; border-radius: 0 0 5px 5px; } .bts .btn { flex: 1; }
  .rd i { width: 24px; height: 24px; border-radius: 50%; border: 2px solid #888; background: linear-gradient(#eee, #bbb); } .rd i.on { box-shadow: inset 0 0 0 5px #eee; background: #4f9c1c; }
  .toast { position: absolute; left: 50%; bottom: 62px; z-index: 50; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 10px 15px; border-radius: 5px; background: rgba(45, 45, 45, .93); box-shadow: 0 0 0 2px rgba(255, 255, 255, .35); color: #fff; text-align: center; pointer-events: none; }
</style>
