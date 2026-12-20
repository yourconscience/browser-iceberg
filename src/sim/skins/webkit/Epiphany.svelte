<!--
  GNOME Web (Epiphany) in 2026 style: one Adwaita header bar with a centred address entry, tabs that
  appear only when there are two, the tab overview grid, most visited thumbnails on a new tab, reader
  mode, sites installed as web apps in their own windows, a bookmarks sidebar with tags, incognito,
  History, Preferences, Keyboard Shortcuts and About dialogs, Web Inspector. Phones get the bottom
  action bar. The window shows only a close button, as GNOME does by default.
-->
<script lang="ts">
  import "./wkfonts.css";
  import { untrack } from "svelte";
  import { Sim, type Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage, savePage, copySelection } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkReader from "./WkReader.svelte";
  import WkThumb from "./WkThumb.svelte";
  import LbInspector, { type LogLine } from "./lb/LbInspector.svelte";
  import GnPanels from "./gn/GnPanels.svelte";
  import { GnStore } from "./gn/state.svelte";
  import { shortcuts, below, tileOf, hostOf, suggest, trackersFor, copyText, readerOf, makeTab, TILES } from "./wk.svelte";
  import { load } from "$lib/web/web.js";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const st = new GnStore(sim);
  const HOME = { top: "newtab", blank: "about:blank", floe: "home.ice/" };
  // svelte-ignore state_referenced_locally
  const old = sim.getState<string[]>("last", []);
  // svelte-ignore state_referenced_locally
  sim.start = st.prefs.restore && old[0] ? old[0] : HOME[st.prefs.home];
  $effect(() => { const h = HOME[st.prefs.home]; sim.homeUrl = h; if (booted) sim.start = h === "home.ice/" ? "newtab" : h; });
  let booted = $state(false);
  $effect(() => { if (sim.tabs.length && !booted) untrack(() => { booted = true; if (st.prefs.restore) old.slice(1).forEach((u) => sim.newTab(u)); if (st.prefs.zoom !== 100) sim.setZoom(st.prefs.zoom / 100); }); });

  let root = $state<HTMLDivElement>();
  let pageEl = $state<HTMLDivElement>();
  let urlIn = $state<HTMLInputElement>();
  let findEl = $state<HTMLInputElement>();
  let open = $state<string | null>(null);
  let at = $state("");
  let panel = $state<string | null>(null);
  let editing = $state(false);
  let addr = $state("");
  let sel = $state(0);
  let overview = $state(false);
  let oq = $state("");
  let osearch = $state(false);
  let side = $state(false);
  let bq = $state("");
  let reader = $state(false);
  let finding = $state(false);
  let full = $state(false);
  let toast = $state("");
  let tt: ReturnType<typeof setTimeout> | undefined;
  const flash = (m: string) => { toast = m; clearTimeout(tt); tt = setTimeout(() => (toast = ""), 2400); };
  const winEv = (detail: string) => root?.dispatchEvent(new CustomEvent("simwindow", { detail, bubbles: true }));
  let small = $state(false);

  const url = $derived(sim.url);
  const isNew = $derived(url === "newtab" || url === "about:newtab");
  const isBlank = $derived(url === "about:blank");
  const isWeb = $derived(!!url && !isNew && !isBlank && !!sim.page);
  const host = $derived(hostOf(url));
  const canRead = $derived(isWeb && sim.page?.kind !== "error" && !url.startsWith("view-source:") && !!readerOf(sim.page?.html ?? ""));
  const titleOf = (t: Tab) => { const u = t.h[t.i] ?? ""; return u === "newtab" ? T("Новая вкладка", "New Tab") : u === "about:blank" ? T("Пустая страница", "Blank page") : t.title || hostOf(u); };
  $effect(() => { if (!editing) addr = isWeb ? sim.displayUrl(false) : ""; });
  $effect(() => { url; untrack(() => { reader = false; }); });
  $effect(() => { const l = sim.tabs.map((t) => t.h[t.i]).filter((u) => u && u !== "newtab" && u !== "about:blank"); if (!incog && l.length) sim.setState("last", l); });
  $effect(() => { if (isNew && sim.page && !compact) untrack(() => { if (!panel && !open) queueMicrotask(() => urlIn?.focus({ preventScroll: true })); }); });

  const sugs = $derived(editing && st.prefs.sugg ? (addr.trim() && addr !== sim.displayUrl(false) ? suggest(sim, addr.replace(/^https?:\/\//, ""), 7, true) : []) : []);
  function choose(s: { kind: string; url: string }) { if (s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); if (i >= 0) sim.switchTab(i); } else sim.go(s.url); editing = false; urlIn?.blur(); }
  function submit(e: SubmitEvent) { e.preventDefault(); if (sugs[sel] && sel > 0) choose(sugs[sel]); else if (addr.trim()) { sim.go(addr); editing = false; urlIn?.blur(); } }
  function pop(n: string, e: Event, align: "left" | "right" | "center" = "right") { if (open === n) { open = null; return; } at = compact ? "" : below(e.currentTarget as Element, root ?? null, align, 8); open = n; }

  // ---------- most visited ----------
  const thumb = (u: string, title: string): Tab => { const t = makeTab(u, title); t.page = load(u, { b, lang: sim.lang, caps: sim.caps, sim: b.sim }) as Tab["page"]; return t; };
  const tops = $derived.by(() => { const seen = new Set(st.hidden), out: [string, string][] = []; for (const v of [...sim.visits].reverse()) if (!seen.has(v.url) && out.length < 8) { seen.add(v.url); out.push([v.url, v.title]); } for (const [u, ru, en] of TILES) if (!seen.has(u) && out.length < 8) { seen.add(u); out.push([u, T(ru, en)]); } return out; });
  const topTabs = $derived(isNew ? tops.map(([u, t]) => thumb(u, t)) : []);

  // ---------- incognito ----------
  let incog = $state(false);
  let stash: { tabs: Tab[]; ti: number } | null = null;
  function incognito() { if (!stash) stash = { tabs: sim.tabs, ti: sim.ti }; incog = true; sim.tabs = []; sim.ti = 0; sim.boot("newtab"); }
  function leaveIncog() { if (!stash) return; incog = false; sim.tabs = stash.tabs; sim.ti = stash.ti; stash = null; }
  function close(i = sim.ti) { if (incog && sim.tabs.length === 1) leaveIncog(); else sim.closeTab(i); }

  // ---------- web apps ----------
  let app = $state.raw<{ name: string; url: string; color: string; sim: Sim } | null>(null);
  let appMax = $state(false);
  function install(name: string) { const t = tileOf(url, name); st.apps = [...st.apps.filter((x) => x.url !== url), { name, url, color: t.color }]; st.save(); panel = null; flash(T(`«${name}» установлено`, `“${name}” installed`)); openApp(url); }
  function openApp(u: string) { const a = st.apps.find((x) => x.url === u); if (!a) return; panel = null; overview = false; const s = new Sim(b); s.boot(a.url); app?.sim.destroy(); app = { ...a, sim: s }; }
  function shutApp() { app?.sim.destroy(); app = null; }
  $effect(() => () => app?.sim.destroy());

  // ---------- page actions ----------
  function save() { if (!isWeb) return; savePage(sim); const kb = new Blob([sim.page!.html]).size / 1024; st.files = [{ name: (sim.tab.title || host).replace(/[/:]/g, "-") + ".html", url, kb, at: Date.now() }, ...st.files].slice(0, 12); st.save(); flash(T("Страница сохранена", "Page saved")); }
  function openFind() { if (!isWeb) return; reader = false; finding = true; queueMicrotask(() => findEl?.focus()); }
  function fullscreen() { full = !full; winEv(full ? "fullscreen" : "unfullscreen"); if (full) flash(T("F11: выйти из полного экрана", "Press F11 to leave fullscreen")); }
  const blocked = $derived(st.prefs.ads && isWeb ? trackersFor(url) : []);

  // ---------- Web Inspector ----------
  let ins = $state(false);
  let insTab = $state("dom");
  let dock = $state<"right" | "bottom">("bottom");
  let el = $state<Element | null>(null);
  let hov = $state<Element | null>(null);
  let picking = $state(false);
  let ver = $state(0);
  let log = $state<LogLine[]>([{ k: "info", t: "Web Inspector" }]);
  let pr = $state.raw<Element | null>(null);
  $effect(() => { sim.page; sim.tab?.id; sim.zoom; pageEl; reader; untrack(() => { el = hov = null; requestAnimationFrame(() => { pr = pageEl?.querySelector(".pr") ?? null; ver++; }); }); });
  const boxOf = $derived.by(() => { ver; const t = ins ? hov ?? el : null; if (!t || !pageEl || !pr?.contains(t)) return null; const o = pageEl.getBoundingClientRect(), r = t.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, n: t === pr ? "body" : t.tagName.toLowerCase() }; });
  function editText() { const t = el; if (!t) return; sim.prompt(T("Текст элемента", "Text of the element"), (t.textContent ?? "").trim(), (v) => { const n = [...t.childNodes].find((c) => c.nodeType === 3 && c.textContent!.trim()); if (n) n.textContent = v; else t.append(v); ver++; }, { title: T("Править текст", "Edit Text") }); }

  // ---------- menus ----------
  const zoomRow = $derived<WkItem>({ label: "", row: [{ label: T("Уменьшить", "Zoom Out"), icon: "minus", act: () => sim.zoomOut() }, { label: Math.round(sim.zoom * 100) + "%", wide: true, act: () => sim.setZoom(1) }, { label: T("Увеличить", "Zoom In"), icon: "plus", act: () => sim.zoomIn() }, ...(compact ? [] : [{ label: T("Полный экран", "Fullscreen"), icon: full ? "corners-in" : "corners-out", act: () => { open = null; fullscreen(); } }])] });
  const main = $derived<WkItem[]>([
    zoomRow, { label: "", sep: true },
    { label: T("Новая вкладка", "New Tab"), key: "Ctrl+T", act: () => sim.newTab() }, incog ? { label: T("Закрыть приватное окно", "Close Incognito Window"), act: leaveIncog } : { label: T("Новое приватное окно", "New Incognito Window"), key: "Shift+Ctrl+N", act: incognito }, { label: T("Вернуть закрытую вкладку", "Reopen Closed Tab"), key: "Shift+Ctrl+T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { label: "", sep: true },
    { label: T("Закладки", "Bookmarks"), key: "Ctrl+Alt+D", checked: side, act: () => (side = !side) }, { label: T("История", "History"), key: "Ctrl+H", act: () => (panel = "history") }, { label: T("Веб-приложения", "Web Apps"), act: () => (panel = "apps") },
    { label: "", sep: true },
    { label: T("Найти на странице...", "Find in Page..."), key: "Ctrl+F", disabled: !isWeb, act: openFind }, { label: T("Печать...", "Print..."), key: "Ctrl+P", disabled: !isWeb, act: () => printPage(sim) }, { label: T("Сохранить страницу...", "Save Page..."), key: "Shift+Ctrl+S", disabled: !isWeb, act: save }, { label: T("Установить как приложение...", "Install as Web App..."), key: "Shift+Ctrl+A", disabled: !isWeb || sim.page?.kind === "error", act: () => (panel = "install") },
    { label: "", sep: true },
    { label: T("Параметры", "Preferences"), act: () => (panel = "prefs") }, { label: T("Комбинации клавиш", "Keyboard Shortcuts"), key: "Ctrl+?", act: () => (panel = "keys") }, { label: T("О приложении «Веб»", "About Web"), act: () => (panel = "about") },
  ]);
  let link = $state("");
  let ctxEl: Element | null = null;
  const pageMenu = $derived<WkItem[]>([
    ...(link ? [{ label: T("Открыть ссылку в новой вкладке", "Open Link in New Tab"), act: () => sim.newTab(link) }, { label: T("Копировать адрес ссылки", "Copy Link Address"), act: () => { copyText("http://" + link); flash(T("Адрес скопирован", "Address copied")); } }, { label: "", sep: true }] : []),
    { label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, { label: "", sep: true },
    { label: T("Копировать", "Copy"), act: copySelection }, { label: T("Выбрать всё", "Select All"), act: () => sim.selectAll() }, { label: "", sep: true },
    { label: T("Исходный код страницы", "View Page Source"), act: () => sim.newTab("view-source:" + url) }, { label: T("Проверить элемент", "Inspect Element"), act: () => { ins = true; insTab = "dom"; el = ctxEl; ver++; } },
  ]);
  function context(e: MouseEvent) {
    if (!isWeb || reader) return;
    e.preventDefault();
    const t = e.target as Element, r = root!.getBoundingClientRect();
    ctxEl = pr?.contains(t) ? t : null; link = t.closest("a[href]")?.getAttribute("href") ?? "";
    at = `left:${Math.min(e.clientX - r.left, r.width - 270)}px;top:${Math.min(e.clientY - r.top, r.height - 330)}px`; open = "page";
  }
  let ti = $state(0);
  const tabMenu = $derived<WkItem[]>([
    { label: T("Обновить", "Reload"), act: () => { sim.switchTab(ti); sim.reload(); } }, { label: T("Дублировать", "Duplicate"), act: () => sim.duplicateTab(ti) }, { label: sim.tabs[ti]?.pinned ? T("Открепить", "Unpin") : T("Закрепить", "Pin"), act: () => { const t = sim.tabs[ti]; t.pinned = !t.pinned; if (t.pinned) sim.moveTab(ti, sim.tabs.filter((x) => x.pinned).length - 1); } }, { label: sim.tabs[ti]?.muted ? T("Включить звук", "Unmute") : T("Выключить звук", "Mute"), act: () => { const t = sim.tabs[ti]; t.muted = !t.muted; } },
    { label: "", sep: true }, { label: T("Закрыть другие вкладки", "Close Other Tabs"), disabled: sim.tabs.length < 2, act: () => { const id = sim.tabs[ti].id; for (let i = sim.tabs.length - 1; i >= 0; i--) if (sim.tabs[i].id !== id && !sim.tabs[i].pinned) sim.closeTab(i); } }, { label: T("Закрыть", "Close"), act: () => close(ti) },
  ]);
  const TAGS = $derived<[string, string][]>([["fav", T("Избранное", "Favorites")], ["read", T("Прочитать", "To read")], ["work", T("Работа", "Work")]]);
  const groups = $derived.by(() => { const m = sim.bookmarks.filter((x) => (x.title + x.url).toLowerCase().includes(bq.trim().toLowerCase())); const g = TAGS.map(([k, l]) => ({ l, items: m.filter((x) => st.tags[x.url]?.includes(k)) })); return [...g, { l: T("Без меток", "Untagged"), items: m.filter((x) => !st.tags[x.url]?.length) }].filter((x) => x.items.length); });
  const shown = $derived(sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => (titleOf(t) + (t.h[t.i] ?? "")).toLowerCase().includes(oq.trim().toLowerCase())));
  function go(i: number) { sim.switchTab(i); overview = false; oq = ""; osearch = false; }
  let drag = -1;

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    const s = app?.sim;
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (open) { open = null; return true; }
      if (panel) { panel = null; return true; }
      if (s) { shutApp(); return true; }
      if (picking) { picking = false; return true; }
      if (editing) { editing = false; urlIn?.blur(); return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (overview) { overview = false; return true; }
      if (reader) { reader = false; return true; }
      if (side) { side = false; return true; }
      if (ins) { ins = false; return true; }
      if (full) { fullscreen(); return true; }
      return false;
    }
    const alt = (e.ctrlKey || e.metaKey) && e.altKey;
    if (alt && e.code === "KeyD") { side = !side; return true; }
    if (e.altKey && e.key === "Home") { sim.home(); return true; }
    return shortcuts(sim, { focusUrl: () => { urlIn?.focus(); urlIn?.select(); }, find: openFind, extra: { "mod+w": () => close(), "mod+shift+n": incognito, "mod+h": () => (panel = "history"), "mod+p": () => printPage(sim), "mod+shift+s": save, "mod+shift+a": () => { if (isWeb) panel = "install"; }, "mod+shift+o": () => (overview = !overview), "mod+shift+r": () => { if (canRead) reader = !reader; }, "mod+shift+i": () => { if (isWeb) ins = !ins; }, "mod+?": () => (panel = "keys"), "mod+shift+?": () => (panel = "keys"), F11: fullscreen, F12: () => { if (isWeb) ins = !ins; } } })(e);
  };
</script>

{#snippet fav(u: string, title: string, t?: Tab)}
  {#if t?.busy}<i class="spin"></i>{:else if !u || u === "newtab" || u === "about:blank"}<Icon name="globe-simple" size="16px" />{:else}{@const f = tileOf(u, title)}<i class="fv" style:--c={f.color}>{f.letter}</i>{/if}
{/snippet}
{#snippet btn(icon: string, label: string, act: (e: MouseEvent) => void, o: { off?: boolean; on?: boolean; anchor?: boolean } = {})}<button class="hb" class:on={o.on} disabled={o.off} data-wkm-anchor={o.anchor ? "" : undefined} onclick={act} aria-label={label} title={label}><Icon name={icon} size="17px" /></button>{/snippet}
{#snippet entry()}
  <form class="ent" class:ed={editing} onsubmit={submit} role="search">
    <div class="er">
      {#if isWeb && !editing}<button type="button" class="eb" data-wkm-anchor class:on={open === "site"} onclick={(e) => pop("site", e, "left")} aria-label={T("Соединение и разрешения", "Connection and permissions")} title={T("Соединение и разрешения", "Connection and permissions")}><Icon name={sim.page?.kind === "error" ? "warning" : "shield-slash"} size="16px" /></button>{:else}<span class="eb"><Icon name="magnifying-glass" size="16px" /></span>{/if}
      <div class="ef"><input bind:this={urlIn} bind:value={addr} class:hide={!editing && isWeb} placeholder={T("Искать сайты, закладки и открытые вкладки", "Search for websites, bookmarks, and open tabs")} aria-label={T("Адрес", "Address")} spellcheck="false" autocomplete="off" autocapitalize="off" onfocus={() => { editing = true; sel = 0; queueMicrotask(() => urlIn?.select()); }} onblur={() => setTimeout(() => (editing = false), 160)} oninput={() => (sel = 0)} onkeydown={(e) => { if (sugs.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + sugs.length) % sugs.length; } }} />{#if !editing && isWeb}<button type="button" class="face" onclick={() => urlIn?.focus()} aria-label={T("Изменить адрес", "Edit address")}>{#if url.startsWith("view-source:")}{url}{:else}<b>{host}</b>{sim.displayUrl(true).slice(host.length).replace(/^\/$/, "")}{/if}</button>{/if}</div>
      {#if canRead && !editing}<button type="button" class="eb" class:on={reader} onclick={() => (reader = !reader)} aria-pressed={reader} aria-label={T("Режим чтения", "Reader mode")} title={T("Режим чтения", "Reader mode")}><Icon name="book-open-text" size="17px" /></button>{/if}
      {#if isWeb && !editing}<button type="button" class="eb" class:star={sim.isBookmarked()} data-wkm-anchor onclick={(e) => { if (!sim.isBookmarked()) sim.toggleBookmark(); pop("bm", e, "right"); }} aria-label={T("Закладка", "Bookmark")} title={T("Закладка", "Bookmark")}><Icon name="star" size="17px" /></button>{/if}
      {#if editing && addr}<button type="button" class="eb" onpointerdown={(e) => e.preventDefault()} onclick={() => { addr = ""; urlIn?.focus(); }} aria-label={T("Очистить", "Clear")}><Icon name="x-circle" size="16px" /></button>{/if}
    </div>
    {#if sim.tab?.busy}<i class="pb" style:width="{Math.round(sim.tab.progress * 100)}%"></i>{/if}
    {#if sugs.length}<div class="sg" role="listbox">{#each sugs as s, i (s.kind + s.url)}<button type="button" role="option" aria-selected={i === sel} class:on={i === sel} onpointerdown={(e) => e.preventDefault()} onclick={() => choose(s)}>{#if s.kind === "search"}<Icon name="magnifying-glass" size="17px" />{:else}{@render fav(s.url, s.title)}{/if}<span>{s.title}<small>{s.kind === "tab" ? T("Перейти на вкладку", "Switch to tab") : s.kind === "search" ? T(`Искать в ${st.prefs.engine}`, `${st.prefs.engine} search`) : s.url.replace(/\/$/, "")}</small></span>{#if s.kind === "bm"}<Icon name="star" size="14px" />{/if}</button>{/each}</div>{/if}
  </form>
{/snippet}
{#snippet dl()}{#if st.files.length}{@render btn("download-simple", T("Загрузки", "Downloads"), (e) => pop("dl", e), { on: open === "dl", anchor: true })}{/if}{/snippet}

<div class="gw" class:compact class:incog data-dark={sim.dark || incog} bind:this={root}>
  {#if !overview}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header class="hd" ondblclick={(e) => { if (!(e.target as Element).closest("button, input, form")) { small = !small; winEv(small ? "restore" : "maximize"); } }}>
      {#if !compact}<div class="hs">{@render btn("caret-left", T("Назад", "Back"), () => sim.back(), { off: !sim.canBack })}{@render btn("caret-right", T("Вперёд", "Forward"), () => sim.fwd(), { off: !sim.canFwd })}{@render btn(sim.tab?.busy ? "x" : "arrow-clockwise", sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload"), () => (sim.tab?.busy ? sim.stop() : sim.reload()))}{#if st.prefs.homeBtn}{@render btn("house", T("Домой", "Homepage"), () => sim.home())}{/if}</div>{/if}
      {#if incog}<span class="inc" title={T("Приватный режим", "Incognito")}><Icon name="mask-happy" size="18px" /></span>{/if}
      {@render entry()}
      {#if !compact}<div class="hs end">{@render dl()}{@render btn("plus", T("Новая вкладка", "New Tab"), () => sim.newTab())}<button class="hb ov" onclick={() => (overview = true)} aria-label={T("Обзор вкладок", "Tab overview")} title={T("Обзор вкладок", "Tab overview")}><i>{sim.tabs.length}</i></button>{@render btn("list", T("Главное меню", "Main Menu"), (e) => pop("main", e), { on: open === "main", anchor: true })}<button class="cl" onclick={() => (incog ? leaveIncog() : sim.exit())} aria-label={T("Закрыть", "Close")}><Icon name="x" size="13px" /></button></div>{/if}
    </header>
    {#if sim.tabs.length > 1 && !compact}
      <div class="tabs" role="tablist">{#each sim.tabs as t, i (t.id)}<div class="tab" class:on={i === sim.ti} class:pin={t.pinned} role="tab" tabindex="0" aria-selected={i === sim.ti} title={titleOf(t)} draggable="true" onclick={() => sim.switchTab(i)} onkeydown={(e) => e.key === "Enter" && sim.switchTab(i)} onauxclick={(e) => { if (e.button === 1) close(i); }} ondragstart={() => (drag = i)} ondragover={(e) => e.preventDefault()} ondrop={() => { if (drag >= 0 && drag !== i) sim.moveTab(drag, i); drag = -1; }} oncontextmenu={(e) => { e.preventDefault(); ti = i; at = below(e.currentTarget, root ?? null, "left", 4); open = "tab"; }}>{@render fav(t.h[t.i] ?? "", t.title, t)}{#if t.muted}<Icon name="speaker-slash" size="14px" />{/if}{#if !t.pinned}<span>{titleOf(t)}</span><button class="tx" onclick={(e) => { e.stopPropagation(); close(i); }} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="12px" /></button>{/if}</div>{/each}</div>
    {/if}
    {#if finding}<form class="fnd" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><label><Icon name="magnifying-glass" size="16px" /><input bind:this={findEl} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти", "Find")} /><small>{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1}/${sim.find.count}` : "0/0") : ""}</small></label>{@render btn("caret-up", T("Предыдущее", "Previous"), () => sim.findStep(-1), { off: !sim.find?.count })}{@render btn("caret-down", T("Следующее", "Next"), () => sim.findStep(1), { off: !sim.find?.count })}{@render btn("x", T("Закрыть поиск", "Close"), () => { finding = false; sim.find = null; })}</form>{/if}
    <div class="body">
      {#if side}<aside class="sb" aria-label={T("Закладки", "Bookmarks")}><div class="sh"><b>{T("Закладки", "Bookmarks")}</b>{@render btn("x", T("Закрыть", "Close"), () => (side = false))}</div><label class="sq"><Icon name="magnifying-glass" size="15px" /><input bind:value={bq} placeholder={T("Искать закладки", "Search bookmarks")} aria-label={T("Искать", "Search")} /></label><div class="sl">{#each groups as g (g.l)}<h4>{g.l}</h4>{#each g.items as m (m.url)}<div class="bm"><button onclick={() => { sim.go(m.url); if (compact) side = false; }}>{@render fav(m.url, m.title)}<span>{m.title}</span></button><button class="rm" onclick={() => { sim.toggleBookmark(m.url); flash(T("Закладка удалена", "Bookmark removed")); }} aria-label={T("Удалить", "Remove")}><Icon name="trash" size="15px" /></button></div>{/each}{:else}<p>{bq ? T("Ничего не найдено", "No results") : T("Звезда в адресной строке добавляет страницу сюда.", "The star in the address bar adds a page here.")}</p>{/each}</div></aside>{/if}
      <div class="ct" class:right={dock === "right" && !compact}>
        <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
        <div class="pg" class:pick={picking} bind:this={pageEl} oncontextmenu={context} onpointermove={(e) => { if (picking) { const t = e.target as Element; hov = pr?.contains(t) ? t : null; ver++; } }} onclickcapture={(e) => { if (!picking) return; e.preventDefault(); e.stopPropagation(); const t = e.target as Element; if (pr?.contains(t)) el = t; picking = false; hov = null; ver++; }}>
          {#if isBlank}<button class="blank" onclick={() => urlIn?.focus()} aria-label={T("Пустая страница: ввести адрес", "Blank page: enter an address")}></button>
          {:else if isNew}
            <div class="top">{#if incog}<div class="im"><Icon name="mask-happy" size="64px" /><h1>{T("Приватный просмотр", "Private Browsing")}</h1><p>{T("Вкладки этого окна не сохранятся после закрытия. Ваш провайдер всё равно видит, куда вы заходите.", "Tabs in this window are forgotten when you close it. Your internet provider can still see where you go.")}</p></div>{:else}<h1>{T("Часто посещаемые", "Most Visited")}</h1>{/if}<div class="tg">{#each topTabs as t, i (t.h[0])}<div class="tc"><button class="tb" onclick={() => sim.go(t.h[0])}><span class="ti"><WkThumb {sim} tab={t} scale={0.3} /></span><b>{tops[i][1]}</b></button><button class="tr" onclick={() => { st.hidden = [...st.hidden, t.h[0]]; st.save(); }} aria-label={T("Убрать из обзора", "Remove from overview")} title={T("Убрать из обзора", "Remove from overview")}><Icon name="x" size="12px" /></button></div>{/each}</div>{#if st.hidden.length}<button class="un" onclick={() => { st.hidden = []; st.save(); }}>{T("Вернуть убранные сайты", "Restore removed sites")}</button>{/if}</div>
          {:else if reader}<WkReader {sim} variant="gnome" onexit={() => (reader = false)} />
          {:else if sim.page?.kind === "error"}<div class="err"><Icon name="cloud" size="88px" /><h1>{T("Не удалось открыть сайт", "Unable to display this website")}</h1><p>{T(`Сайт ${host} недоступен. Возможно, адрес введён с ошибкой.`, `The site at ${host} seems to be unavailable. The address may have a typo.`)}</p><div><button class="pill" onclick={() => sim.reload()}>{T("Обновить", "Reload")}</button><button class="pill s" onclick={() => sim.go("home.ice/")}>{T("На Льдину", "Go to the Floe")}</button></div></div>
          {:else}<Viewport {sim} ua="modern" />{/if}
          {#if boxOf && !reader}<div class="hl" style:left="{boxOf.x}px" style:top="{boxOf.y}px" style:width="{boxOf.w}px" style:height="{boxOf.h}px"><span>{boxOf.n} {Math.round(boxOf.w)} x {Math.round(boxOf.h)}</span></div>{/if}
          {#if sim.status && !compact}<div class="st">{sim.status}</div>{/if}
        </div>
        {#if ins}<div class="in"><LbInspector {sim} root={isWeb && !reader ? pr : null} version={ver} sel={el} onsel={(e) => { el = e; ver++; }} onhover={(e) => { hov = e; ver++; }} {picking} onpick={() => (picking = !picking)} tab={insTab} ontab={(t) => (insTab = t)} {log} dump={null} onclose={() => { ins = false; hov = null; }} onedit={editText} blocked={blocked} {compact} {dock} ondock={() => (dock = dock === "right" ? "bottom" : "right")} noDump /></div>{/if}
      </div>
    </div>
    {#if compact}<nav class="ab">{@render btn("caret-left", T("Назад", "Back"), () => sim.back(), { off: !sim.canBack })}{@render btn("caret-right", T("Вперёд", "Forward"), () => sim.fwd(), { off: !sim.canFwd })}{@render btn(sim.tab?.busy ? "x" : "arrow-clockwise", T("Обновить", "Reload"), () => (sim.tab?.busy ? sim.stop() : sim.reload()))}{@render dl()}<button class="hb ov" onclick={() => (overview = true)} aria-label={T("Обзор вкладок", "Tab overview")}><i>{sim.tabs.length}</i></button>{@render btn("list", T("Главное меню", "Main Menu"), (e) => pop("main", e), { on: open === "main", anchor: true })}</nav>{/if}
  {:else}
    <div class="ovw">
      <header class="hd">{@render btn("magnifying-glass", T("Искать вкладки", "Search tabs"), () => { osearch = !osearch; oq = ""; }, { on: osearch })}<b class="ot">{T(`Вкладок: ${sim.tabs.length}`, sim.tabs.length === 1 ? "1 Tab" : `${sim.tabs.length} Tabs`)}</b>{@render btn("list", T("Главное меню", "Main Menu"), (e) => pop("main", e), { on: open === "main", anchor: true })}{#if !compact}<button class="cl" onclick={() => (overview = false)} aria-label={T("Закрыть обзор", "Close overview")}><Icon name="x" size="13px" /></button>{/if}</header>
      {#if osearch}
        <!-- svelte-ignore a11y_autofocus -->
        <label class="sq o"><Icon name="magnifying-glass" size="16px" /><input bind:value={oq} autofocus placeholder={T("Искать вкладки", "Search tabs")} aria-label={T("Искать вкладки", "Search tabs")} /></label>{/if}
      <div class="og">{#each shown as { t, i } (t.id)}<div class="oc" class:on={i === sim.ti}><button class="tb" onclick={() => go(i)}><span class="ti"><WkThumb {sim} tab={t} scale={0.34} /></span><b>{#if t.pinned}<Icon name="push-pin" size="13px" />{/if}{@render fav(t.h[t.i] ?? "", t.title, t)}<span>{titleOf(t)}</span></b></button><button class="tr" onclick={() => close(i)} aria-label={T("Закрыть вкладку", "Close Tab")}><Icon name="x" size="13px" /></button></div>{:else}<div class="err"><Icon name="magnifying-glass" size="72px" /><h1>{T("Вкладки не найдены", "No tabs found")}</h1><p>{T("Попробуйте другой запрос", "Try a different search")}</p></div>{/each}</div>
      <button class="fab" onclick={() => { sim.newTab(); overview = false; }}><Icon name="plus" size="17px" />{T("Новая вкладка", "New Tab")}</button>
    </div>
  {/if}

  {#if open === "main" || open === "page" || open === "tab"}<div class:mm={compact}><WkMenu items={open === "main" ? main : open === "page" ? pageMenu : tabMenu} variant="gnome" style={compact ? "left:8px;right:8px;bottom:62px;max-width:none" : at} onclose={() => (open = null)} label={T("Меню", "Menu")} /></div>{/if}
  {#if open === "site" || open === "bm" || open === "dl"}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="out" onclick={() => (open = null)}></div>
    <div class="pop" style={compact ? (open === "dl" ? "left:8px;right:8px;bottom:62px" : "left:8px;right:8px;top:54px") : at} role="dialog" aria-label={T("Сведения", "Details")}>
      {#if open === "site"}<h3><Icon name="shield-slash" size="17px" />{T("Соединение не защищено", "Connection Not Secure")}</h3><p>{T(`${host} открыт по обычному HTTP. Не вводите здесь пароли и номера карт.`, `${host} is loaded over plain HTTP. Do not enter passwords or card numbers here.`)}</p>
        {#each [["geo", T("Местоположение", "Location access")], ["mic", T("Микрофон", "Microphone")], ["cam", T("Веб-камера", "Webcam")], ["ntf", T("Уведомления", "Notifications")]] as [k, l] (k)}<label class="prm"><span>{l}</span><select value={st.perms[host + k] ?? "ask"} onchange={(e) => { st.perms = { ...st.perms, [host + k]: (e.target as HTMLSelectElement).value as "ask" }; st.save(); }}><option value="ask">{T("Спрашивать", "Ask")}</option><option value="allow">{T("Разрешить", "Allow")}</option><option value="deny">{T("Запретить", "Deny")}</option></select></label>{/each}
        <button class="prm" onclick={() => st.set({ ads: !st.prefs.ads })}><span>{T("Блокировка рекламы", "Advertisements")}<small>{st.prefs.ads ? T(`Заблокировано: ${blocked.length}`, `Blocked: ${blocked.length}`) : T("Разрешена", "Allowed")}</small></span><i class="sw" class:on={st.prefs.ads}><u></u></i></button>
      {:else if open === "bm"}{@const m = sim.bookmarks.find((x) => x.url === url)}<h3>{m ? T("Закладка добавлена", "Bookmark") : T("Закладка удалена", "Bookmark removed")}</h3>{#if m}<label class="nm"><small>{T("Название", "Name")}</small><input value={m.title} oninput={(e) => { m.title = (e.target as HTMLInputElement).value; sim.setState("bookmarks", $state.snapshot(sim.bookmarks)); }} /></label><div class="tgs">{#each TAGS as [k, l] (k)}<button class:on={st.tags[url]?.includes(k)} aria-pressed={!!st.tags[url]?.includes(k)} onclick={() => st.tag(url, k)}>{#if st.tags[url]?.includes(k)}<Icon name="check" size="13px" />{/if}{l}</button>{/each}</div><button class="pill red" onclick={() => { sim.toggleBookmark(); open = null; flash(T("Закладка удалена", "Bookmark removed")); }}>{T("Удалить закладку", "Remove Bookmark")}</button>{/if}
      {:else}<h3>{T("Загрузки", "Downloads")}</h3>{#each st.files as f (f.at)}<div class="dlr"><Icon name="file-text" size="22px" /><button onclick={() => { open = null; sim.go(f.url); }}>{f.name}<small>{f.kb.toFixed(1)} {T("кБ", "kB")}</small></button><button class="rm" onclick={() => { st.files = st.files.filter((x) => x.at !== f.at); st.save(); if (!st.files.length) open = null; }} aria-label={T("Убрать из списка", "Remove from list")}><Icon name="x" size="14px" /></button></div>{/each}<button class="pill s" onclick={() => { st.files = []; st.save(); open = null; }}>{T("Очистить всё", "Clear All")}</button>{/if}
    </div>
  {/if}
  {#if panel}{#key panel}<GnPanels {sim} {b} {st} which={panel} {compact} onclose={() => (panel = null)} {flash} oninstall={install} onopenapp={openApp} />{/key}{/if}
  {#if app}<div class="aw" class:max={appMax || compact}><!-- svelte-ignore a11y_no_static_element_interactions --><header ondblclick={() => (appMax = !appMax)}>{@render btn("caret-left", T("Назад", "Back"), () => app?.sim.back(), { off: !app.sim.canBack })}{@render btn("arrow-clockwise", T("Обновить", "Reload"), () => app?.sim.reload())}<b>{app.name}<small>{hostOf(app.sim.url)}</small></b>{@render btn("browser", T("Открыть в браузере", "Open in Web"), () => { const u = app!.sim.url; shutApp(); sim.newTab(u); })}<button class="cl" onclick={shutApp} aria-label={T("Закрыть приложение", "Close app")}><Icon name="x" size="13px" /></button></header><div class="pg"><Viewport sim={app.sim} ua="modern" /></div></div>{/if}
  {#if toast}<div class="toast" role="status">{toast}</div>{/if}
  <Dialog {sim} variant="modern" />
</div>

<style>
  .gw { --win: #fafafb; --hd: #ebebed; --view: #fff; --card: #fff; --dlgbg: #fafafb; --popbg: #fff; --ink: #2e3436; --dim: #6c6f75; --line: rgba(0, 0, 0, .08); --h0: rgba(0, 0, 0, .04); --h1: rgba(0, 0, 0, .08); --h2: rgba(0, 0, 0, .15); --acc: #3584e4; --link: #0461be; --red: #c01c28;
    --page: var(--view); --text: var(--ink); --muted: var(--dim); --icon: var(--ink); --sep: var(--line); --sep-soft: var(--line); --ctl: var(--h0); --press: var(--h1); --hover: var(--h0); --strip: var(--hd); --toolbar: var(--win); --sidebar: var(--win); --field: var(--h0); --divider: var(--line); --separator: var(--line); --track: var(--h2); --segon: var(--card); --pop: var(--popbg); --edge: var(--line); --warnf: #fdf0c8; --warni: #7a4b00; --tag: #8a1f6a; --attr: #8a5a00; --val: #0a58b8; --errc: #c01c28;
    --dlg-bg: var(--dlgbg); --dlg-ink: var(--ink); --dlg-accent: var(--acc); position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--win-r, 0); background: var(--win); color: var(--ink); font: 15px/1.3 "Adwaita Sans", Inter, Cantarell, system-ui, sans-serif; }
  .gw[data-dark="true"] { --win: #222226; --hd: #2e2e32; --view: #1d1d20; --card: #323236; --dlgbg: #222226; --popbg: #36363a; --ink: #f6f5f4; --dim: #a7a7ad; --line: rgba(255, 255, 255, .1); --h0: rgba(255, 255, 255, .06); --h1: rgba(255, 255, 255, .11); --h2: rgba(255, 255, 255, .2); --link: #81bcff; --red: #ff938c; --warnf: #4b3a10; --warni: #ffd76a; --tag: #f09bd5; --attr: #f2c46e; --val: #8ab8ff; --errc: #ff938c; }
  .gw.incog { --hd: #1f2f4d; --win: #18233a; --popbg: #2a3b5c; --dlgbg: #18233a; --card: #22314e; }
  button, input, select { font: inherit; color: inherit; } button { cursor: default; } small { display: block; color: var(--dim); font-size: 12.500px; }
  .hd { position: relative; z-index: 12; flex: none; height: 47px; display: flex; align-items: center; gap: 8px; padding: 0 7px; background: var(--hd); } .hs { flex: 1 1 0; display: flex; align-items: center; gap: 4px; } .hs.end { justify-content: flex-end; }
  .hb { position: relative; flex: none; width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 9px; background: none; } .hb:hover:not(:disabled) { background: var(--h1); } .hb.on, .hb:active:not(:disabled) { background: var(--h2); } .hb:disabled { opacity: .4; } .ov i { min-width: 18px; height: 18px; padding: 0 3px; border: 2px solid currentColor; border-radius: 5px; font: 800 10px/14px "Adwaita Sans", sans-serif; text-align: center; box-shadow: 2px 2px 0 -1px var(--hd), 3px 3px 0 -.5px currentColor; }
  .cl { flex: none; width: 24px; height: 24px; margin: 0 5px 0 6px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: var(--h1); } .cl:hover { background: var(--h2); } .inc { display: grid; place-items: center; color: #9cc1ff; }
  .ent { position: relative; z-index: 13; flex: 0 1 620px; min-width: 0; height: 34px; } .er { position: relative; z-index: 2; height: 34px; display: flex; align-items: center; padding: 0 4px; border-radius: 9px; background: var(--h1); } .ent.ed .er { background: var(--view); box-shadow: 0 0 0 2px color-mix(in srgb, var(--acc) 70%, transparent); }
  .eb { flex: none; width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--dim); } button.eb:hover, .eb.on { background: var(--h1); color: var(--ink); } .eb.star { color: #e5a50a; } [data-dark="true"] .eb.star { color: #f8e45c; }
  .ef { position: relative; flex: 1; min-width: 0; height: 100%; } .ef input { width: 100%; height: 100%; padding: 0 6px; border: 0; outline: 0; background: none; } .ef input.hide { opacity: 0; } .ef input::placeholder { color: var(--dim); } .face { position: absolute; inset: 0; padding: 0 6px; border: 0; background: none; color: var(--dim); text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: text; } .face b { color: var(--ink); font-weight: 500; }
  .pb { position: absolute; z-index: 3; left: 5px; bottom: 0; height: 2px; max-width: calc(100% - 10px); border-radius: 2px; background: var(--acc); }
  .sg { position: absolute; left: 0; right: 0; top: 40px; padding: 6px; border-radius: 14px; background: var(--popbg); box-shadow: 0 0 0 1px var(--line), 0 8px 26px rgba(0, 0, 0, .24); } .sg button { width: 100%; min-height: 48px; display: flex; align-items: center; gap: 12px; padding: 4px 12px; border: 0; border-radius: 9px; background: none; text-align: left; } .sg button:hover { background: var(--h0); } .sg .on { background: var(--h1); } .sg span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fv { flex: none; width: 17px; height: 17px; display: grid; place-items: center; border-radius: 4px; background: var(--c); color: #fff; font: 700 10px/1 "Adwaita Sans", sans-serif; } .spin { flex: none; width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--h2); border-top-color: var(--acc); animation: s .9s linear infinite; } @keyframes s { to { transform: rotate(1turn); } }
  .tabs { flex: none; display: flex; gap: 5px; padding: 0 6px 6px; background: var(--hd); overflow: hidden; } .tab { position: relative; flex: 1 1 0; min-width: 44px; height: 34px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 30px; border-radius: 9px; font-size: 14px; } .tab span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tab:hover { background: var(--h0); } .tab.on { background: var(--h1); } .tab.pin { flex: none; width: 44px; padding: 0; } .tx { position: absolute; right: 5px; top: 5px; width: 24px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; opacity: 0; } .tab:hover .tx, .tab.on .tx, .tx:focus-visible { opacity: 1; } .tx:hover { background: var(--h1); }
  .fnd { flex: none; display: flex; justify-content: center; align-items: center; gap: 4px; padding: 0 6px 6px; background: var(--hd); } .fnd label { flex: 0 1 420px; height: 34px; display: flex; align-items: center; gap: 8px; padding: 0 10px; border-radius: 9px; background: var(--h1); } .fnd input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; } .fnd label:focus-within { box-shadow: 0 0 0 2px color-mix(in srgb, var(--acc) 70%, transparent); }
  .body { flex: 1; min-height: 0; display: flex; border-top: 1px solid var(--line); } .ct { flex: 1; min-width: 0; display: flex; flex-direction: column; } .ct.right { flex-direction: row; } .pg { position: relative; flex: 1; min-width: 0; min-height: 0; container-type: inline-size; background: var(--view); overflow: hidden; } .pg.pick :global(*) { cursor: crosshair !important; } .in { position: relative; flex: 0 0 46%; min-width: 0; min-height: 0; border-top: 1px solid var(--line); } .right .in { border: 0; border-left: 1px solid var(--line); }
  .blank { position: absolute; inset: 0; width: 100%; border: 0; background: var(--view); }
  .top { height: 100%; overflow: auto; padding: 34px 24px 40px; background: var(--win); } .top > h1 { margin: 0 0 26px; text-align: center; font-size: 23px; font-weight: 800; } .tg { max-width: 1060px; margin: 0 auto; display: grid; grid-template-columns: repeat(4, 1fr); gap: 26px 22px; } .tc { position: relative; } .tb { width: 100%; display: block; padding: 0; border: 0; background: none; } .tb .ti { display: block; aspect-ratio: 16/11; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px var(--line), 0 2px 8px rgba(0, 0, 0, .12); transition: transform .16s, box-shadow .16s; text-align: left; } .tb:hover .ti { transform: translateY(-2px); box-shadow: 0 0 0 1px var(--line), 0 8px 20px rgba(0, 0, 0, .2); } .tb > b { display: block; margin-top: 10px; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tr { position: absolute; right: 8px; top: 8px; width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: rgba(30, 30, 34, .78); color: #fff; opacity: 0; transition: opacity .12s; } .tc:hover .tr, .tr:focus-visible, .oc .tr { opacity: 1; } .tr:hover { background: #1c1c20; } .un { display: block; margin: 28px auto 0; padding: 8px 18px; border: 0; border-radius: 99px; background: var(--h1); }
  .im { max-width: 520px; margin: 0 auto 34px; text-align: center; } .im h1 { margin: 10px 0 4px; font-size: 24px; } .im p { margin: 0; color: var(--dim); line-height: 1.45; }
  .err { height: 100%; display: grid; place-content: center; justify-items: center; gap: 8px; padding: 24px; text-align: center; background: var(--win); color: var(--dim); } .err h1 { margin: 12px 0 0; font-size: 24px; font-weight: 800; color: var(--ink); } .err p { margin: 0 0 12px; max-width: 420px; } .err div { display: flex; gap: 10px; } .pill { min-height: 38px; padding: 0 22px; border: 0; border-radius: 99px; background: var(--acc); color: #fff; font-weight: 700; font-size: 14px; } .pill.s { background: var(--h1); color: var(--ink); } .pill.red { background: color-mix(in srgb, #e01b24 15%, transparent); color: var(--red); } .pop .pill { width: 100%; margin-top: 10px; border-radius: 9px; min-height: 36px; }
  .sb { flex: none; width: 290px; display: flex; flex-direction: column; background: var(--win); border-right: 1px solid var(--line); } .sh { display: flex; align-items: center; padding: 6px 7px 0 18px; } .sh b { flex: 1; font-weight: 800; } .sq { display: flex; align-items: center; gap: 8px; height: 34px; margin: 8px 10px; padding: 0 10px; border-radius: 9px; background: var(--h1); } .sq input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; } .sl { flex: 1; min-height: 0; overflow: auto; padding: 0 8px 12px; } .sl h4 { margin: 14px 10px 6px; font-size: 13px; color: var(--dim); } .sl p { margin: 24px 12px; text-align: center; color: var(--dim); } .bm { display: flex; border-radius: 9px; } .bm:hover { background: var(--h0); } .bm button:first-child { flex: 1; min-width: 0; height: 38px; display: flex; align-items: center; gap: 10px; padding: 0 10px; border: 0; background: none; text-align: left; } .bm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rm { flex: none; width: 36px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 9px; background: none; color: var(--dim); } .rm:hover { background: var(--h1); color: var(--ink); }
  .hl { position: absolute; z-index: 5; pointer-events: none; background: rgba(111, 168, 220, .5); outline: 1px solid #3584e4; } .hl span { position: absolute; left: 0; top: 100%; padding: 2px 7px; background: #ffffc2; color: #222; font: 11px/1.4 ui-monospace, monospace; white-space: nowrap; } .st { position: absolute; z-index: 6; left: 0; bottom: 0; max-width: 60%; padding: 4px 11px; border-radius: 0 9px 0 0; background: var(--popbg); box-shadow: 0 0 0 1px var(--line); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ovw { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--hd); animation: in .18s; } @keyframes in { from { opacity: 0; transform: scale(1.03); } } .ot { flex: 1; text-align: center; font-weight: 800; } .sq.o { width: min(420px, 90%); margin: 4px auto 8px; } .og { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); align-content: start; gap: 26px; padding: 16px 30px 90px; } .oc { position: relative; } .oc.on .ti { box-shadow: 0 0 0 3px var(--acc); } .oc .tb > b { display: flex; justify-content: center; align-items: center; gap: 7px; } .oc .tb > b span { overflow: hidden; text-overflow: ellipsis; } .og .err { grid-column: 1 / -1; background: none; } .fab { position: absolute; right: 26px; bottom: 24px; height: 46px; display: flex; align-items: center; gap: 9px; padding: 0 22px; border: 0; border-radius: 99px; background: var(--acc); color: #fff; font-weight: 700; box-shadow: 0 4px 14px rgba(0, 0, 0, .28); } .fab:hover { filter: brightness(1.08); }
  .out { position: absolute; inset: 0; z-index: 40; } .pop { position: absolute; z-index: 41; width: 330px; padding: 14px; border-radius: 15px; background: var(--popbg); box-shadow: 0 0 0 1px var(--line), 0 8px 28px rgba(0, 0, 0, .28); } .compact .pop { width: auto; } .pop h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; font-size: 15px; font-weight: 800; } .pop p { margin: 0 0 10px; color: var(--dim); font-size: 13.500px; line-height: 1.4; } .prm { width: 100%; min-height: 40px; display: flex; align-items: center; gap: 10px; padding: 0; border: 0; border-top: 1px solid var(--line); background: none; text-align: left; } .prm span { flex: 1; } .prm select { height: 30px; padding: 0 6px; border: 0; border-radius: 8px; background: var(--h1); font-size: 13.500px; } .prm option { color: #222; background: #fff; }
  .sw { flex: none; width: 44px; height: 25px; padding: 3px; border-radius: 13px; background: var(--h2); } .sw u { display: block; width: 19px; height: 19px; border-radius: 50%; background: #fff; transition: transform .12s; } .sw.on { background: var(--acc); } .sw.on u { transform: translateX(19px); } .nm { display: block; padding: 7px 11px; border-radius: 10px; background: var(--h0); } .nm input { width: 100%; border: 0; outline: 0; background: none; } .tgs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; } .tgs button { display: flex; align-items: center; gap: 5px; min-height: 30px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--h1); font-size: 13.500px; } .tgs .on { background: color-mix(in srgb, var(--acc) 26%, transparent); } .dlr { display: flex; align-items: center; gap: 8px; min-height: 46px; border-top: 1px solid var(--line); } .dlr button:nth-of-type(1) { flex: 1; min-width: 0; padding: 0; border: 0; background: none; text-align: left; overflow: hidden; text-overflow: ellipsis; } .dlr .rm { height: 36px; }
  .aw { position: absolute; z-index: 60; inset: 9% 17% 8%; display: flex; flex-direction: column; border-radius: 14px; overflow: hidden; background: var(--win); box-shadow: 0 0 0 1px rgba(0, 0, 0, .2), 0 24px 70px rgba(0, 0, 0, .45); animation: in .2s; } .aw.max { inset: 0; border-radius: 0; } .aw header { flex: none; height: 47px; display: flex; align-items: center; gap: 4px; padding: 0 7px; background: var(--hd); } .aw header b { flex: 1; min-width: 0; text-align: center; font-weight: 700; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toast { position: absolute; z-index: 80; left: 50%; bottom: 26px; transform: translateX(-50%); max-width: 92%; padding: 10px 20px; border-radius: 99px; background: #2b2b2f; color: #fff; font-weight: 500; box-shadow: 0 4px 16px rgba(0, 0, 0, .3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ab { position: relative; z-index: 12; flex: none; height: 54px; display: flex; justify-content: space-around; align-items: center; background: var(--hd); border-top: 1px solid var(--line); } .compact .hb { width: 46px; height: 44px; } .compact .hd { height: 52px; } .compact .ent { flex: 1; height: 42px; } .compact .er { height: 42px; } .compact .eb { width: 36px; height: 40px; } .compact .ef input { font-size: 16px; } .compact .sg { top: 47px; } .compact .tg { grid-template-columns: repeat(2, 1fr); gap: 18px 14px; } .compact .top { padding: 22px 14px; } .compact .tr { opacity: 1; width: 34px; height: 34px; } .compact .og { grid-template-columns: repeat(2, 1fr); gap: 18px 14px; padding: 12px 14px 90px; } .compact .sb { position: absolute; z-index: 30; inset: 0 0 54px; width: auto; } .compact .bm button, .compact .prm, .compact .tgs button { min-height: 42px; } .compact .rm { width: 44px; } .compact .aw .cl { width: 36px; height: 36px; } .compact .toast { bottom: 70px; } .compact .sq { height: 42px; } .compact .sq input { font-size: 16px; } .compact .fnd label { height: 42px; } .compact .in { flex-basis: 56%; }
  .mm :global(.wkm) { max-height: 78%; overflow: auto !important; } .mm :global(.wkm-it) { min-height: 42px; } .mm :global(.wkm-k:not(.wkm-arr)) { display: none; } .mm :global(.wkm-rb) { height: 40px; }
  @media (prefers-reduced-motion: reduce) { .ovw, .aw, .spin { animation: none; } }
</style>
