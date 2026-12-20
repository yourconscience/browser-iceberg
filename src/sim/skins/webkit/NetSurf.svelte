<!--
  NetSurf 2 on RISC OS (2009). No menu bar anywhere: the Menu button (middle or right mouse button,
  long press, or the Menu button of the phone layout) opens the NetSurf menu under the pointer.
  Every page view is its own window with RISC OS furniture, a toolbar, the address field and a
  status bar that shares its line with the horizontal scroll bar. Own windows: local history as a
  tree of thumbnails, global history, the hotlist, cookies, page info, find, scale, choices and
  the interactive help that explains whatever is under the pointer.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { load } from "$lib/web/web.js";
  import Viewport from "$sim/Viewport.svelte";
  import { copySelection, printPage, type Menu } from "$sim/parts/menus";
  import { os, type Rect } from "$sim/skins/retro/os.svelte";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkSheet from "./WkSheet.svelte";
  import WkThumb from "./WkThumb.svelte";
  import RoWin from "./ro/RoWin.svelte";
  import RoIcon from "./ro/RoIcon.svelte";
  import { discOf } from "./ro/disc.svelte";
  import { suggest, makeTab, hostOf, copyText } from "./wk.svelte";
  import "./ro/ro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const disc = discOf(sim);

  interface Cfg { buttons: boolean; url: boolean; throb: boolean; bgimg: boolean; adverts: boolean; anims: boolean; home: string; split: number; scale: number; suggest: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ buttons: true, url: true, throb: true, bgimg: true, adverts: true, anims: true, home: "home.ice/", split: 58, scale: 100, suggest: true, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  // svelte-ignore state_referenced_locally
  sim.start = "home.ice/";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = cfg.home;

  // ---------- one window per page view ----------
  let root = $state<HTMLDivElement>();
  let rects = $state<Record<number, Rect>>({});
  let full = $state<Record<number, boolean>>({});
  let stack = $state<number[]>([]);
  $effect(() => {
    const W = root?.offsetWidth ?? 1024, H = root?.offsetHeight ?? 698;
    for (const [i, t] of sim.tabs.entries()) if (!untrack(() => rects[t.id])) rects[t.id] = i === 0 ? { x: 22, y: 12, w: W - 130, h: H - 30 } : { x: 60 + (i % 6) * 34, y: 40 + (i % 6) * 28, w: W - 260, h: H - 150 };
  });
  $effect(() => { const id = sim.tab?.id; if (id) untrack(() => (stack = [...stack.filter((x) => x !== id && sim.tabs.some((t) => t.id === x)), id])); });
  const zOf = (id: number) => Math.max(0, stack.indexOf(id)) + 1;
  let lowered = $state(false);
  function toBack(i: number) {
    if (sim.tabs.length > 1) { stack = [sim.tabs[i].id, ...stack.filter((x) => x !== sim.tabs[i].id)]; const top = stack[stack.length - 1]; sim.switchTab(sim.tabs.findIndex((t) => t.id === top)); }
    else { os.appZ = Math.min(0, ...os.wins.map((w) => w.z)) - 1; lowered = true; }
  }
  $effect(() => { if (os.appFront && os.wins.length) lowered = false; });
  const hasFocus = $derived(os.appFront && !lowered);
  function closeWin(i: number) { if (sim.tabs.length > 1) sim.closeTab(i); else sim.exit(); }
  function newWin(u = sim.url || sim.homeUrl) { sim.newTab(u); }

  // ---------- address ----------
  let url = $state("");
  let editing = $state(false);
  let urlIn = $state<HTMLInputElement>();
  let drop = $state(false);
  $effect(() => { if (!editing) url = sim.displayUrl(false); });
  const sugs = $derived(cfg.suggest && editing && url.replace(/^http:\/\//, "") && url !== sim.displayUrl(false) ? suggest(sim, url.replace(/^http:\/\//, ""), 7).filter((s) => s.kind !== "search") : []);
  const recent = $derived([...sim.visits].reverse().slice(0, 12));
  function go(u: string) { editing = false; drop = false; urlIn?.blur(); if (u.trim()) sim.go(u); }
  const canUp = $derived(/^[^/?]+\/[^/?]/.test(sim.url) && !sim.url.startsWith("about:"));
  function up() { const s = sim.url.split("?")[0].replace(/\/$/, ""); sim.go(s.slice(0, s.lastIndexOf("/") + 1)); }
  const isPage = $derived(!!sim.page && !sim.url.startsWith("view-source:"));

  // ---------- auxiliary windows ----------
  type Win = "local" | "global" | "hotlist" | "cookies" | "info" | "find" | "scale" | "choices" | "help" | "save";
  let open = $state<Win[]>([]);
  let wr = $state<Record<Win, Rect>>({
    local: { x: 110, y: 120, w: 620, h: 300 }, global: { x: 260, y: 90, w: 480, h: 400 }, hotlist: { x: 300, y: 130, w: 440, h: 320 }, cookies: { x: 330, y: 160, w: 420, h: 260 }, info: { x: 220, y: 150, w: 440, h: 230 },
    find: { x: 250, y: 360, w: 420, h: 170 }, scale: { x: 420, y: 240, w: 300, h: 170 }, choices: { x: 180, y: 70, w: 560, h: 430 }, help: { x: 560, y: 440, w: 380, h: 170 }, save: { x: 380, y: 200, w: 270, h: 190 },
  });
  function show(k: Win) { open = [...open.filter((x) => x !== k), k]; }
  const hide = (k: Win) => (open = open.filter((x) => x !== k));
  const TITLE = $derived<Record<Win, string>>({ local: T("Локальная история", "Local history"), global: T("Общая история", "Global history"), hotlist: T("Избранное", "Hotlist"), cookies: "Cookies", info: T("О странице", "Page info"), find: T("Найти текст", "Find text"), scale: T("Масштаб", "Scale view"), choices: T("Параметры NetSurf", "NetSurf choices"), help: T("Интерактивная справка", "Interactive help"), save: T("Сохранить", "Save as") });
  $effect(() => { const a = os.ask; if (!a || a.startsWith("filer:") || !sim.tabs.length) return; untrack(() => { os.ask = null; if (a === "ns:new") newWin(sim.homeUrl); else if (a === "ns:open") { urlIn?.focus(); } else if (a === "ns:hotlist") show("hotlist"); else if (a === "ns:history") show("global"); else if (a === "ns:choices") show("choices"); else sim.go(a); }); });

  let hsel = $state<string | null>(null);
  const days = $derived([...sim.visits].reverse());
  const cookies = $derived([...new Set(sim.visits.map((v) => hostOf(v.url)))].filter((h) => !gone.includes(h) && h.endsWith(".ice")).map((h) => ({ h, name: h === "penguin.ice" ? "visitor" : "session", v: ((h.length * 7919) % 65521).toString(16) })));
  let gone = $state<string[]>([]);
  // Thumbnails of the local history: the pages of this window, in order, with what lies ahead.
  const thumbs = $derived(open.includes("local") && sim.tab ? sim.tab.h.map((u, i) => { const t = makeTab(u); t.page = i === sim.tab.i ? sim.page : (load(u.replace(/^view-source:/, ""), { b, lang: sim.lang, caps: sim.caps, sim: b.sim }) as Tab["page"]); t.title = t.page?.title ?? u; return t; }) : []);
  let fq = $state("");
  let saveName = $state("");
  let saveKind = $state<"html" | "text" | "link">("html");
  function askSave(k: typeof saveKind) { saveKind = k; saveName = (sim.tab.title || "Page").replace(/[^\p{L}\p{N}]+/gu, "").slice(0, 18) || "Page"; show("save"); }
  function doSave() {
    const html = sim.page?.html ?? "", d = new DOMParser().parseFromString(html, "text/html");
    d.querySelectorAll("p, li, h1, h2, h3, tr, dt, dd").forEach((e) => e.append("\n"));
    if (saveKind === "link") disc.add("$.Saved", { name: saveName, type: "url", url: sim.url }); else disc.add("$.Saved", { name: saveName, type: "text", text: saveKind === "html" ? html.trim() : (d.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim() });
    hide("save");
    os.ask = "filer:$.Saved";
  }
  const info = $derived.by(() => { const h = sim.page?.html ?? "", n = (r: RegExp) => (h.match(r) ?? []).length; return [["Title", T("Название", "Title"), sim.tab?.title ?? ""], ["URL", "URL", sim.displayUrl(false)], ["enc", T("Кодировка", "Encoding"), "UTF-8 (HTTP)"], ["type", T("Тип", "Type"), "text/html"], ["size", T("Размер", "Size"), `${(new Blob([h]).size / 1024).toFixed(1)} K`], ["img", T("Картинок, ссылок", "Images, links"), `${n(/<img/g)}, ${n(/<a /g)}`]]; });

  // ---------- the menu ----------
  let menu = $state<{ x: number; y: number } | null>(null);
  let sheet = $state(false);
  let hinted = $state(false);
  let over = $state<{ link?: string; img?: string } | null>(null);
  function openMenu(e: MouseEvent) {
    hinted = true;
    const t = e.target as Element | null, a = t?.closest?.(".pr a[href]"), im = t?.closest?.(".pr img") as HTMLImageElement | null;
    over = a || im ? { link: a?.getAttribute("href") ?? undefined, img: im?.alt || (im ? "image" : undefined) } : null;
    if (compact) { sheet = true; return; }
    const r = root!.getBoundingClientRect(), s = r.width / root!.offsetWidth || 1;
    menu = { x: Math.max(2, Math.min((e.clientX - r.left) / s - 12, root!.offsetWidth - 600)), y: Math.max(2, Math.min((e.clientY - r.top) / s - 14, root!.offsetHeight - 260)) };
  }
  const on = (k: keyof Cfg) => cfg[k] as boolean;
  const items = $derived<WkItem[]>([
    { label: T("Страница", "Page"), items: [
      { label: T("Сведения", "Page info"), act: () => show("info") }, { label: T("Сохранить...", "Save..."), key: "F3", disabled: !isPage, act: () => askSave("html") }, { label: T("Сохранить текст...", "Export text..."), disabled: !isPage, act: () => askSave("text") }, { label: T("Сохранить адрес...", "Save location..."), act: () => askSave("link") },
      { label: T("Печать...", "Print..."), key: "PRINT", disabled: !isPage, act: () => printPage(sim) }, { label: T("Новое окно", "New window"), key: "^N", act: () => newWin() }, { label: T("Найти текст...", "Find text..."), key: "F4", act: () => show("find") }, { label: T("Исходный код", "View source"), key: "F8", disabled: !isPage, act: () => newWin("view-source:" + sim.url) }] },
    { label: T("Объект", "Object"), disabled: !over, items: over ? [
      ...(over.link ? [{ label: T("Открыть ссылку в новом окне", "Open link in new window"), act: () => newWin(over!.link!) }, { label: T("Копировать адрес", "Copy link address"), act: () => copyText("http://" + over!.link) }, { label: T("Добавить в избранное", "Add link to hotlist"), act: () => { if (!sim.isBookmarked(over!.link!)) sim.toggleBookmark(over!.link!, over!.link!); show("hotlist"); } }] : []),
      ...(over.img ? [{ label: T(`Картинка: ${over.img}`, `Image: ${over.img}`), act: () => sim.alert(T(`Картинка ${over?.img ?? ""}\nСтраница: ${sim.url}`, `Image ${over?.img ?? ""}\nPage: ${sim.url}`), { title: T("Объект", "Object info") }) }] : [])] : undefined },
    { label: T("Выделение", "Selection"), items: [{ label: T("Копировать", "Copy"), key: "^C", act: copySelection }, { label: T("Выделить всё", "Select all"), key: "^A", act: () => sim.selectAll() }, { label: T("Снять", "Clear"), key: "^Z", act: () => { getSelection()?.removeAllRanges(); menu = null; } }] },
    { label: T("Переход", "Navigate"), items: [{ label: T("Домой", "Home"), key: "^F2", act: () => sim.home() }, { label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("На уровень выше", "Up one level"), disabled: !canUp, act: up }, { label: T("Обновить", "Reload"), key: "F5", act: () => sim.reload() }, { label: T("Остановить", "Stop"), key: "Esc", disabled: !sim.tab?.busy, act: () => sim.stop() }] },
    { label: T("Показ", "Display"), items: [
      { label: T("Масштаб...", "Scale view..."), key: "F11", act: () => show("scale") },
      { label: T("Картинки", "Images"), items: [{ label: T("Картинки страницы", "Foreground images"), checked: sim.caps.img === 1, act: () => sim.setCap("img", sim.caps.img !== 1) }, { label: T("Фоновые картинки", "Background images"), checked: on("bgimg"), act: () => (cfg.bgimg = !cfg.bgimg) }] },
      { label: T("Панели", "Toolbars"), items: [{ label: T("Кнопки", "Buttons"), checked: on("buttons"), act: () => (cfg.buttons = !cfg.buttons) }, { label: T("Строка адреса", "Address bar"), checked: on("url"), act: () => (cfg.url = !cfg.url) }, { label: T("Индикатор", "Throbber"), checked: on("throb"), act: () => (cfg.throb = !cfg.throb) }] },
      { label: T("Отрисовка", "Render"), items: [{ label: T("Анимация", "Animations"), checked: on("anims"), act: () => (cfg.anims = !cfg.anims) }, { label: T("Реклама", "Adverts"), checked: on("adverts"), act: () => (cfg.adverts = !cfg.adverts) }] },
      { label: T("Параметры...", "Choices..."), act: () => show("choices") }] },
    { label: T("Инструменты", "Utilities"), items: [
      { label: T("Избранное", "Hotlist"), items: [{ label: T("Добавить страницу", "Add to hotlist"), key: "^F6", disabled: sim.isBookmarked(), act: () => { sim.toggleBookmark(); show("hotlist"); } }, { label: T("Показать избранное...", "Show hotlist..."), key: "F6", act: () => show("hotlist") }] },
      { label: T("История", "History"), items: [{ label: T("Локальная история...", "Show local history..."), key: "F7", act: () => show("local") }, { label: T("Общая история...", "Show global history..."), key: "^F7", act: () => show("global") }] },
      { label: "Cookies", items: [{ label: T("Показать cookies...", "Show cookies..."), act: () => show("cookies") }, { label: T("Удалить cookies", "Delete cookies"), disabled: !cookies.length, act: () => { gone = [...gone, ...cookies.map((c) => c.h)]; show("cookies"); } }] }] },
    { label: T("Справка", "Help"), items: [{ label: T("Руководство...", "Guide..."), act: () => sim.go("wiki.ice/netsurf") }, { label: T("Сведения...", "Information..."), act: () => sim.go("about:") }, { label: T("Интерактивная справка...", "Interactive help..."), act: () => show("help") }, { label: T("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);
  const sheetMenus = $derived<Menu[]>(items.filter((i) => i.items).map((i) => ({ label: i.label, items: i.items! })));

  // ---------- status bar and scrolling ----------
  let vpW = $state({ sw: 1, cw: 1, x: 0 });
  let page = $state<HTMLDivElement>();
  function measure() { const v = page?.querySelector(".vp"); if (v) vpW = { sw: v.scrollWidth, cw: v.clientWidth, x: v.scrollLeft }; }
  $effect(() => { sim.page; sim.zoom; rects[sim.tab?.id ?? 0]?.w; const t = setTimeout(measure, 60); return () => clearTimeout(t); });
  $effect(() => { const v = page?.querySelector(".vp"); if (!v) return; v.addEventListener("scroll", measure); return () => v.removeEventListener("scroll", measure); });
  const hover = (dx: number) => page?.querySelector(".vp")?.scrollBy({ left: dx });
  let t0 = 0, took = $state(0);
  $effect(() => { if (sim.tab?.busy) t0 = performance.now(); else if (t0) { took = (performance.now() - t0) / 1000; t0 = 0; } });
  const status = $derived(sim.status ? (sim.status.startsWith("http") ? sim.status : "http://" + sim.status) : sim.tab?.busy ? T(`Загрузка: ${Math.round((sim.tab.progress ?? 0) * 100)}%`, `Loading: ${Math.round((sim.tab.progress ?? 0) * 100)}%`) : !hinted && !compact ? T("Меню: средняя или правая кнопка мыши над страницей", "Menu: middle or right mouse button over the page") : T(`Документ готов (${took.toFixed(1)} с)`, `Document done (${took.toFixed(1)}s)`));
  function dragSplit(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement, bar = el.parentElement!, r = bar.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => (cfg.split = Math.round(Math.min(85, Math.max(20, ((ev.clientX - r.left) / r.width) * 100))));
    const upp = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", upp); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", upp);
  }

  // ---------- interactive help ----------
  let tip = $state("");
  function explain(e: PointerEvent) {
    if (!open.includes("help")) return;
    const t = e.target as Element, h = t.closest?.("[data-help]")?.getAttribute("data-help");
    tip = h ?? (t.closest?.(".pr a") ? T("Ссылка. Щелчок открывает страницу, Menu показывает меню объекта.", "This is a link. Click SELECT to follow it, MENU for the Object menu.") : t.closest?.(".pr") ? T("Страница. Нажмите Menu, чтобы открыть меню NetSurf.", "This is the page. Press MENU for the NetSurf menu.") : T("Наведите указатель на кнопку или на страницу.", "Move the pointer over a button or the page."));
  }
  const TOOLS = $derived<[string, string, () => void, boolean, string][]>([
    ["back", T("Назад", "Back"), () => sim.back(), !sim.canBack, T("Возвращает к предыдущей странице локальной истории.", "Goes back to the previous page in the local history.")],
    ["fwd", T("Вперёд", "Forward"), () => sim.fwd(), !sim.canFwd, T("Переходит к следующей странице локальной истории.", "Goes forward through the local history.")],
    ["stop", T("Остановить", "Stop"), () => sim.stop(), !sim.tab?.busy, T("Останавливает загрузку.", "Stops fetching the page.")],
    ["reload", T("Обновить", "Reload"), () => sim.reload(), false, T("Загружает страницу заново.", "Fetches and redraws the page again.")],
    ["home", T("Домой", "Home"), () => sim.home(), false, T("Открывает домашнюю страницу.", "Returns to the home page.")],
    ["history", T("Локальная история", "Local history"), () => show("local"), false, T("Показывает дерево страниц этого окна.", "Shows the tree of pages visited in this window.")],
    ["save", T("Сохранить", "Save"), () => askSave("html"), !isPage, T("Сохраняет страницу на диск.", "Saves the page to disc.")],
    ["print", T("Печать", "Print"), () => printPage(sim), !isPage, T("Печатает страницу.", "Prints the page.")],
    ["hotlist", T("Избранное", "Hotlist"), () => show("hotlist"), false, T("Открывает избранное.", "Opens the hotlist.")],
    ["scale", T("Масштаб", "Scale"), () => show("scale"), false, T("Меняет масштаб страницы.", "Changes the scale of the page.")],
    ["find", T("Найти", "Find"), () => show("find"), false, T("Ищет текст на странице.", "Searches for text in the page.")],
    ["up", T("Вверх", "Up"), up, !canUp, T("Поднимается на уровень выше по адресу.", "Moves up one level in the address.")],
  ]);
  const shownTools = $derived(compact ? TOOLS.filter((t) => ["back", "fwd", "reload", "home", "history", "hotlist"].includes(t[0])) : TOOLS);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const c = (e.ctrlKey || e.metaKey ? "^" : "") + e.key;
    const keys: Record<string, () => void> = { F3: () => askSave("html"), F4: () => show("find"), F5: () => sim.reload(), F6: () => show("hotlist"), "^F6": () => { if (!sim.isBookmarked()) sim.toggleBookmark(); show("hotlist"); }, F7: () => show("local"), "^F7": () => show("global"), F8: () => newWin("view-source:" + sim.url), F11: () => show("scale"), "^F2": () => sim.home(), "^n": () => newWin(), "^l": () => urlIn?.focus(), F2: () => urlIn?.focus(), "^f": () => show("find"), "^w": () => closeWin(sim.ti) };
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (menu) menu = null; else if (sheet) sheet = false; else if (editing && typing) { editing = false; urlIn?.blur(); } else if (open.length) open = open.slice(0, -1); else if (sim.tab?.busy) sim.stop(); else return false;
      return true;
    }
    const f = keys[c];
    if (!f || (c === "F3" && !os.appFront)) return false;
    f();
    return true;
  };
  let chPage = $state("home");
  const CH = $derived<[string, string, string][]>([["home", "home", T("Домашняя страница", "Home page")], ["images", "sprite", T("Картинки", "Images")], ["iface", "display", T("Интерфейс", "Interface")], ["content", "text", T("Содержимое", "Content")], ["hist", "history", T("История", "History")]]);
</script>

{#snippet winBody(t: Tab, i: number)}
  {@const cur = i === sim.ti}
  <div class="nsw" onpointerover={explain} role="presentation">
    {#if cfg.buttons || cfg.url || cfg.throb || compact}
      <div class="tools">
        {#if compact}<button class="mbtn" onclick={(e) => openMenu(e)}>{T("Меню", "Menu")}</button>{/if}
        {#if cfg.buttons || compact}<div class="bts">{#each shownTools as [ic, l, act, dis, h] (ic)}<button class="t" disabled={dis || !cur} onclick={() => { sim.sound("click-retro"); act(); }} aria-label={l} title={l} data-help={h}><RoIcon name={ic} size={compact ? 26 : 24} /></button>{/each}</div>{/if}
        {#if cfg.url || compact}
          <form class="ub" onsubmit={(e) => { e.preventDefault(); go(url); }} data-help={T("Строка адреса. Введите адрес и нажмите Return.", "The address bar. Type an address and press RETURN.")}>
            {#if cur}<input class="ro-in" bind:this={urlIn} bind:value={url} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адрес", "Address")} onfocus={() => { editing = true; urlIn?.select(); }} onblur={() => setTimeout(() => (editing = false), 150)} />{:else}<input class="ro-in" value={"http://" + (t.h[t.i] ?? "")} readonly tabindex="-1" aria-label={T("Адрес", "Address")} />{/if}
            <button type="button" class="gr" disabled={!cur} onclick={() => (drop = !drop)} aria-expanded={drop} aria-label={T("Недавние адреса", "Recent URLs")} data-help={T("Меню недавних адресов.", "Opens a menu of recent addresses.")}><svg viewBox="0 0 14 14"><path d="M2 3h10M2 7h10M2 11h10" /></svg></button>
            {#if cur && (drop || sugs.length)}<div class="dd" role="listbox">{#each drop ? recent.map((v) => ({ url: v.url, title: v.title })) : sugs as s (s.url)}<button type="button" role="option" aria-selected="false" onpointerdown={(e) => e.preventDefault()} onclick={() => go(s.url)}>http://{s.url}</button>{:else}<p>{T("Пока пусто", "No recent URLs")}</p>{/each}</div>{/if}
          </form>
        {/if}
        {#if cfg.throb}<span class="thr" class:spin={t.busy && cfg.anims} data-help={T("Индикатор: вращается, пока идёт загрузка.", "The throbber turns while a page is being fetched.")}><svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" fill="#004499" stroke="#000" /><path d="M15 4l4 11-4 11-4-11z" fill="#fff" /><path d="M15 4l4 11h-8z" fill="#dd0000" /></svg></span>{/if}
      </div>
    {/if}
    <div class="pg" class:nobg={!cfg.bgimg} class:noad={!cfg.adverts} class:noanim={!cfg.anims}>
      {#if cur}<div class="vpw" bind:this={page}><Viewport {sim} ua="classic" class="rovp" /></div>{:else}<button class="ghost" onclick={() => sim.switchTab(i)} aria-label={t.title}><WkThumb {sim} tab={t} scale={1} /></button>{/if}
    </div>
    <div class="sb">
      <div class="st" style:width="{cfg.split}%" data-help={T("Строка состояния.", "The status bar.")}>{cur ? status : t.title}</div>
      {#if !compact}<div class="sp" onpointerdown={dragSplit} role="separator" aria-label={T("Граница строки состояния", "Status bar size")} title={T("Потяните, чтобы изменить ширину", "Drag to resize")}></div>
        <div class="hs"><button disabled={vpW.sw <= vpW.cw + 1} onclick={() => hover(-60)} aria-label={T("Влево", "Scroll left")}>◂</button><span><i style:width="{Math.min(100, (vpW.cw / vpW.sw) * 100)}%" style:margin-left="{(vpW.x / vpW.sw) * 100}%"></i></span><button disabled={vpW.sw <= vpW.cw + 1} onclick={() => hover(60)} aria-label={T("Вправо", "Scroll right")}>▸</button></div>{/if}
    </div>
  </div>
{/snippet}

<div class="ns ro" class:compact bind:this={root}>
  {#each sim.tabs as t, i (t.id)}
    {#if rects[t.id] && (!compact || i === sim.ti)}
      <RoWin {sim} title={t.title ? `NetSurf: ${t.title}` : "NetSurf"} rect={rects[t.id]} z={zOf(t.id)} active={i === sim.ti && hasFocus && !open.length} full={full[t.id]} {compact} fixed
        onback={() => toBack(i)} onclose={() => closeWin(i)} onicon={() => (os.min = true)} onsize={() => (full[t.id] = !full[t.id])} onfocus={() => { lowered = false; if (i !== sim.ti) sim.switchTab(i); }} onmenu={openMenu}>{@render winBody(t, i)}</RoWin>
    {/if}
  {/each}

  {#each open as k, zi (k)}
    <RoWin {sim} title={TITLE[k]} rect={wr[k]} z={100 + zi} active={zi === open.length - 1} {compact} dialog={!["local", "global", "hotlist"].includes(k)} fixed={!["local", "global", "hotlist", "cookies"].includes(k)} onback={zi ? () => (open = [k, ...open.filter((x) => x !== k)]) : undefined} onclose={() => hide(k)} onfocus={() => { if (open[open.length - 1] !== k) show(k); }}>
      {#if k === "local"}
        <div class="loc">{#each thumbs as t, i (i)}{#if i}<i class="ln" class:ahead={i > sim.tab.i}></i>{/if}<button class:on={i === sim.tab.i} onclick={() => { if (i !== sim.tab.i) { sim.tab.i = i; sim.load(); } else hide("local"); }}><span class="tn"><WkThumb {sim} tab={t} scale={0.16} /></span><span class="tt">{t.title}</span></button>{/each}</div>
      {:else if k === "global"}
        <div class="tree"><div class="nd"><RoIcon name="dir-open" size={20} /><b>{T("Сегодня", "Today")}</b></div>{#each days as v (v.url)}<button class:on={hsel === v.url} onclick={() => { if (hsel === v.url) { go(v.url); hide("global"); } else hsel = v.url; }}><RoIcon name="url" size={20} />{v.title}{#if hsel === v.url}<small>http://{v.url}</small>{/if}</button>{/each}</div>
        <div class="ft"><button class="ro-b" disabled={!hsel} onclick={() => { go(hsel!); hide("global"); }}>{T("Открыть", "Launch")}</button><button class="ro-b" disabled={!hsel} onclick={() => { sim.visits = sim.visits.filter((v) => v.url !== hsel); hsel = null; }}>{T("Удалить", "Delete")}</button><button class="ro-b" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{T("Очистить", "Clear")}</button></div>
      {:else if k === "hotlist"}
        <div class="tree"><div class="nd"><RoIcon name="dir-open" size={20} /><b>{T("Избранное", "Hotlist")}</b></div>{#each sim.bookmarks as m (m.url)}<button class:on={hsel === m.url} onclick={() => { if (hsel === m.url) { go(m.url); hide("hotlist"); } else hsel = m.url; }}><RoIcon name="url" size={20} />{m.title}{#if hsel === m.url}<small>http://{m.url}</small>{/if}</button>{:else}<p>{T("Избранное пусто.", "The hotlist is empty.")}</p>{/each}</div>
        <div class="ft"><button class="ro-b" disabled={!hsel} onclick={() => { go(hsel!); hide("hotlist"); }}>{T("Открыть", "Launch")}</button><button class="ro-b" disabled={!hsel || !sim.isBookmarked(hsel)} onclick={() => { sim.toggleBookmark(hsel!); hsel = null; }}>{T("Удалить", "Delete")}</button><button class="ro-b" disabled={sim.isBookmarked()} onclick={() => sim.toggleBookmark()}>{T("Добавить эту", "Add this page")}</button></div>
      {:else if k === "cookies"}
        <div class="tree">{#each cookies as c (c.h)}<div class="ck"><RoIcon name="cookie" size={20} /><span><b>{c.h}</b><small>{c.name} = {c.v}</small></span><button class="ro-b" onclick={() => (gone = [...gone, c.h])}>{T("Удалить", "Delete")}</button></div>{:else}<p>{T("Cookies нет.", "No cookies.")}</p>{/each}</div>
      {:else if k === "info"}
        <dl>{#each info as [id, l, v] (id)}<dt>{l}</dt><dd>{v}</dd>{/each}</dl>
      {:else if k === "find"}
        <form class="fm" onsubmit={(e) => { e.preventDefault(); if (sim.find?.q === fq) sim.findStep(1); else sim.findIn(fq); }}><label>{T("Искать:", "Search for:")}<input class="ro-in" bind:value={fq} oninput={() => sim.findIn(fq)} spellcheck="false" /></label><p>{sim.find ? (sim.find.count ? `${sim.find.index + 1} / ${sim.find.count}` : T("Не найдено", "Not found")) : " "}</p><div class="ft"><button type="button" class="ro-b" onclick={() => { sim.find = null; hide("find"); }}>{T("Отмена", "Cancel")}</button><button type="button" class="ro-b" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}>{T("Назад", "Previous")}</button><span class="ro-def"><button class="ro-b" type="submit" disabled={!fq}>{T("Далее", "Next")}</button></span></div></form>
      {:else if k === "scale"}
        <div class="fm"><div class="dial"><button class="ro-b" onclick={() => sim.zoomOut()} aria-label={T("Меньше", "Smaller")}>-</button><output>{Math.round(sim.zoom * 100)}%</output><button class="ro-b" onclick={() => sim.zoomIn()} aria-label={T("Больше", "Larger")}>+</button></div><div class="pre">{#each [50, 75, 100, 125, 150, 200] as z (z)}<button class="ro-b" class:on={Math.round(sim.zoom * 100) === z} onclick={() => sim.setZoom(z / 100)}>{z}%</button>{/each}</div></div>
      {:else if k === "choices"}
        <div class="ch"><nav>{#each CH as [c, ic, l] (c)}<button class:on={chPage === c} onclick={() => (chPage = c)}><RoIcon name={ic} size={30} />{l}</button>{/each}</nav><div>
          {#if chPage === "home"}<div class="ro-grp"><b>{T("Домашняя страница", "Home page")}</b><input class="ro-in" value={cfg.home} oninput={(e) => { cfg.home = (e.target as HTMLInputElement).value; sim.homeUrl = cfg.home || "home.ice/"; }} spellcheck="false" aria-label="URL" /><button class="ro-b" onclick={() => { cfg.home = sim.url; sim.homeUrl = sim.url; }}>{T("Взять текущую", "Use the current page")}</button></div>
          {:else if chPage === "images"}<div class="ro-grp"><b>{T("Картинки", "Images")}</b><label class="ro-chk"><input type="checkbox" checked={sim.caps.img === 1} onchange={() => sim.setCap("img", sim.caps.img !== 1)} />{T("Загружать картинки", "Load images")}</label><label class="ro-chk"><input type="checkbox" bind:checked={cfg.anims} />{T("Показывать анимацию", "Play animations")}</label></div>
          {:else if chPage === "iface"}<div class="ro-grp"><b>{T("Окно", "Window")}</b><label class="ro-chk"><input type="checkbox" bind:checked={cfg.buttons} />{T("Кнопки", "Buttons")}</label><label class="ro-chk"><input type="checkbox" bind:checked={cfg.url} />{T("Строка адреса", "Address bar")}</label><label class="ro-chk"><input type="checkbox" bind:checked={cfg.throb} />{T("Индикатор", "Throbber")}</label><label class="ro-chk"><input type="checkbox" bind:checked={cfg.suggest} />{T("Подсказывать адреса при вводе", "Suggest URLs while typing")}</label></div>
          {:else if chPage === "content"}<div class="ro-grp"><b>{T("Содержимое", "Content")}</b><label class="ro-chk"><input type="checkbox" checked={!cfg.adverts} onchange={() => (cfg.adverts = !cfg.adverts)} />{T("Скрывать рекламные баннеры", "Hide advertisements")}</label><label class="ro-chk"><input type="checkbox" bind:checked={cfg.bgimg} />{T("Фоновые картинки и цвета", "Background images and colours")}</label></div>
          {:else}<div class="ro-grp"><b>{T("История", "History")}</b><p>{T("Адресов", "URLs")}: {sim.visits.length}</p><button class="ro-b" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{T("Очистить", "Clear")}</button></div>{/if}
        </div></div><div class="ft"><span class="ro-def"><button class="ro-b" onclick={() => hide("choices")}>{T("Готово", "Done")}</button></span></div>
      {:else if k === "help"}<p class="hlp">{tip || T("Наведите указатель на кнопку или на страницу.", "Move the pointer over a button or the page.")}</p>
      {:else}
        <form class="fm sv" onsubmit={(e) => { e.preventDefault(); doSave(); }}><RoIcon name={saveKind === "link" ? "url" : "text"} size={52} /><input class="ro-in" bind:value={saveName} spellcheck="false" aria-label={T("Имя файла", "File name")} /><small>HardDisc4.$.Saved</small><div class="ft"><button type="button" class="ro-b" onclick={() => hide("save")}>{T("Отмена", "Cancel")}</button><span class="ro-def"><button class="ro-b" type="submit">OK</button></span></div></form>
      {/if}
    </RoWin>
  {/each}
  {#if menu}<WkMenu {items} title="NetSurf" variant="ro" style="left:{menu.x}px;top:{menu.y}px;z-index:300" onclose={() => (menu = null)} />{/if}
  {#if sheet}<WkSheet menus={sheetMenus} title="NetSurf" back={T("Назад", "Back")} variant="ro" onclose={() => (sheet = false)} />{/if}
</div>

<style>
  .ns { position: absolute; inset: 0; pointer-events: none; } .ns > :global(*) { pointer-events: auto; }
  .nsw { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .tools { flex: none; display: flex; align-items: center; gap: 8px; padding: 4px 6px; background: #ddd; border-bottom: 1px solid #000; position: relative; z-index: 8; }
  .bts { display: flex; gap: 2px; } .t { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; background: #ddd; box-shadow: inset 2px 2px #fff, inset -2px -2px #999; cursor: default; } .t:active:not(:disabled) { box-shadow: inset 2px 2px #777, inset -2px -2px #fff; background: #eec; } .t:disabled :global(svg) { opacity: .28; filter: grayscale(1); }
  .ub { position: relative; flex: 1; min-width: 0; display: flex; } .ub .ro-in { flex: 1; height: 30px; } .gr { width: 32px; border: 0; background: #ddd; box-shadow: inset 2px 2px #fff, inset -2px -2px #999; display: grid; place-items: center; padding: 0; } .gr svg { width: 14px; stroke: #000; stroke-width: 1.500; } .gr:disabled { opacity: .5; }
  .dd { position: absolute; left: 0; right: 0; top: 100%; z-index: 20; max-height: 300px; overflow: auto; background: #fff; border: 2px solid #000; box-shadow: 4px 4px 0 rgba(0, 0, 0, .25); } .dd button { display: block; width: 100%; padding: 5px 8px; border: 0; background: none; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .dd button:hover { background: #000; color: #fff; } .dd p { margin: 6px 8px; }
  .thr svg { display: block; width: 30px; height: 30px; } .thr.spin svg { animation: sp 1s steps(12) infinite; } @keyframes sp { to { transform: rotate(1turn); } } @media (prefers-reduced-motion: reduce) { .thr.spin svg { animation: none; } }
  .pg { flex: 1; min-height: 0; position: relative; background: #fff; container-type: inline-size; } .vpw { position: absolute; inset: 0; }
  .ghost { position: absolute; inset: 0; width: 100%; padding: 0; border: 0; background: #fff; text-align: left; }
  .pg :global(.rovp) { overflow-x: hidden; overflow-y: scroll; } .ns:not(.compact) .pg :global(.rovp) { overflow-x: auto; scrollbar-width: auto; } .pg :global(.rovp::-webkit-scrollbar:horizontal) { height: 0; }
  .pg :global(.pr.f-css .site:not(.gc)) { font-family: "Arimo", Helvetica, Arial, sans-serif; } .pg :global(.pr.f-css .site:not(.gc) h1), .pg :global(.pr.f-css .gz h1) { font-family: "Arimo", Helvetica, sans-serif; }
  .pg :global(.pr a) { color: #004499; }
  .nobg :global(.pr .gc) { background: #fff; color: #000; } .noad :global(.pr img[alt="[UNDER CONSTRUCTION]"]) { display: none; } .noanim :global(.pr .blink) { animation: none !important; }
  .sb { flex: none; height: 24px; display: flex; border-top: 1px solid #000; background: #ddd; } .st { flex: none; padding: 3px 8px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; box-shadow: inset 2px 2px #999, inset -2px -2px #fff; } .sp { width: 8px; flex: none; background: #bbb; border: solid #000; border-width: 0 1px; cursor: ew-resize; touch-action: none; }
  .hs { flex: 1; display: flex; min-width: 0; } .hs button { width: 22px; padding: 0; border: 0; background: #ddd; box-shadow: inset 2px 2px #fff, inset -2px -2px #999; color: #444; } .hs button:disabled { color: #aaa; } .hs span { flex: 1; background: #999; border: solid #000; border-width: 0 1px; overflow: hidden; } .hs i { display: block; height: 100%; background: #ddd; box-shadow: inset 2px 2px #fff, inset -2px -2px #777; }
  .compact .st { width: 100% !important; }
  .mbtn { min-height: 40px; padding: 0 12px; border: 0; background: #eeeebb; box-shadow: inset 2px 2px #fff, inset -2px -2px #999; font-weight: 700 !important; }
  .compact .tools { flex-wrap: wrap; gap: 4px; padding: 4px; } .compact .bts { flex: 1; } .compact .t { flex: 1; height: 40px; } .compact .ub { flex: 1 1 100%; order: 5; } .compact .ub .ro-in { height: 40px; font-size: 16px; } .compact .gr { width: 44px; }
  .loc { flex: 1; display: flex; align-items: center; overflow: auto; padding: 14px; background: #fff; } .loc button { flex: none; width: 132px; padding: 4px; border: 2px solid transparent; background: none; display: grid; gap: 5px; } .loc button.on { border-color: #dd0000; } .tn { height: 92px; border: 1px solid #000; overflow: hidden; display: block; } .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; } .ln { flex: none; width: 34px; height: 2px; background: #000; } .ln.ahead { background: repeating-linear-gradient(90deg, #999 0 4px, transparent 4px 8px); }
  .tree { flex: 1; min-height: 0; overflow-y: scroll; background: #fff; padding: 8px 10px; } .nd { display: flex; align-items: center; gap: 8px; padding: 2px 0 6px; } .tree > button { position: relative; width: calc(100% - 20px); min-height: 26px; margin-left: 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; padding: 3px 6px 3px 12px; border: 0; background: none; text-align: left; } .tree > button::before { content: ""; position: absolute; left: -10px; top: 0; bottom: 0; border-left: 1px solid #777; } .tree > button::after { content: ""; position: absolute; left: -10px; top: 13px; width: 18px; border-top: 1px solid #777; } .tree .on { background: #000; color: #fff; } .tree small { flex: 1 0 100%; padding-left: 28px; opacity: .8; } .tree p { color: #555; }
  .ck { display: flex; align-items: center; gap: 10px; padding: 4px 0; } .ck span { flex: 1; display: grid; } .ck .ro-b { min-height: 24px; }
  .ft { flex: none; display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; padding: 8px 26px 8px 8px; }
  dl { flex: 1; overflow: auto; display: grid; grid-template-columns: auto 1fr; gap: 8px 12px; margin: 0; padding: 14px; align-content: start; } dt { text-align: right; } dd { margin: 0; padding: 2px 6px; background: #fff; border: 1px solid #999; overflow-wrap: anywhere; }
  .fm { flex: 1; padding: 12px; display: grid; gap: 8px; align-content: start; } .fm label { display: grid; gap: 4px; } .fm p { margin: 0; min-height: 1.2em; } .fm .ft { padding: 0; }
  .dial { display: flex; justify-content: center; align-items: center; gap: 8px; } output { width: 90px; padding: 5px; text-align: center; background: #fff; border: 2px solid; border-color: #777 #fff #fff #777; font-size: 18px; } .pre { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .pre .ro-b { padding: 0; }
  .ch { flex: 1; min-height: 0; display: grid; grid-template-columns: 170px 1fr; } .ch nav { background: #fff; border-right: 1px solid #000; overflow: auto; } .ch nav button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 7px 8px; border: 0; background: none; text-align: left; } .ch nav .on { background: #eeeebb; } .ch > div { padding: 12px; overflow: auto; }
  .hlp { margin: 0; padding: 14px; background: #eeeebb; flex: 1; } .sv { justify-items: center; } .sv .ro-in { width: 100%; } .sv small { color: #555; } .sv .ft { justify-self: end; }
  .compact .ch { grid-template-columns: 118px 1fr; }
</style>
