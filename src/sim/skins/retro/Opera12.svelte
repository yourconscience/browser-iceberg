<!--
  Opera 12.16 on Windows 7, 2013, the last Presto one: the red O button with the whole menu, tabs on
  the glass, the address field with its badge, the search field, panels (bookmarks, mail, notes,
  downloads, history, links, info), Speed Dial, Turbo, private tabs, the trash of closed tabs,
  mouse gestures with hints, tab thumbnails, tab bar on any side, Dragonfly.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import { printPage, copySelection } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import RWin from "./parts/RWin.svelte";
  import OpDial from "./parts/OpDial.svelte";
  import OpPanels from "./parts/OpPanels.svelte";
  import OpFly from "./parts/OpFly.svelte";
  import OpPrefs from "./parts/OpPrefs.svelte";
  import WinCascade from "./parts/WinCascade.svelte";
  import { os, dragBy, resizeBy } from "./os.svelte";
  import type { Cascade } from "./win.svelte";
  import { Op, GESTURES } from "./opera.svelte";
  import { OP_ICONS as I } from "./icons-op";
  import { pageClasses } from "./pageutil";
  import { W7 } from "./glyphs";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const op = new Op(sim);
  if (op.opt.startup !== "dial") { sim.start = op.opt.startup === "home" ? op.opt.home : "about:blank"; queueMicrotask(() => queueMicrotask(() => (sim.start = "newtab"))); }
  const SEP: Cascade = { label: "", sep: true };
  let root: HTMLDivElement;
  let content = $state<HTMLDivElement>();
  let dial = $state<ReturnType<typeof OpDial>>();
  const isDial = $derived(sim.page?.kind === "newtab");
  const place = $derived(compact ? "top" : op.opt.place);

  // Private tabs leave no history.
  $effect(() => { const tab = sim.tab, p = sim.page; if (p && tab && !tab.busy && op.priv.includes(tab.id) && sim.visits.some((v) => v.url === sim.url && Date.now() - v.at < 1500)) sim.visits = sim.visits.filter((v) => v.url !== sim.url); });

  // ---------- menu ----------
  let menu = $state(false);
  let pop = $state<{ x: number; y: number; items: Cascade[] } | null>(null);
  let zoomPop = $state(false);
  let dlg = $state<"" | "prefs" | "look">("");
  let rect = $state({ x: 430, y: 100, w: 500, h: 430 });
  let full = $state(false);
  function fullscreen() { full = !full; root.dispatchEvent(new CustomEvent("simwindow", { detail: full ? "fullscreen" : "unfullscreen", bubbles: true })); }
  const C = (label: string, act: () => void, x: Partial<Cascade> = {}): Cascade => ({ label, act, ...x });
  const closedItems = $derived<Cascade[]>([...sim.closed.map((c, i) => ({ label: sim.visits.find((v) => v.url === c.h[c.i])?.title || display(c.h[c.i], true) || t("Экспресс-панель", "Speed Dial"), act: () => { const [x] = sim.closed.splice(i, 1); sim.closed.push(x); sim.reopenClosed(); } })).reverse(), SEP, C(t("Очистить корзину", "Empty closed tabs"), () => (sim.closed = []), { disabled: !sim.closed.length })]);
  const bmItems = $derived<Cascade[]>([C(sim.isBookmarked() ? t("Удалить закладку", "Remove bookmark") : t("Добавить в закладки...", "Bookmark page..."), () => bookmark(), { disabled: sim.url === "newtab" }), C(t("Управление закладками", "Manage bookmarks"), () => (op.panel = "bookmarks")), SEP, ...sim.bookmarks.map((m) => C(m.title, () => sim.go(m.url)))]);
  const main = $derived<Cascade[]>([
    C(t("Новая вкладка", "New Tab"), () => sim.newTab()), C(t("Новая приватная вкладка", "New Private Tab"), () => op.privateTab()), C(t("Открыть...", "Open..."), () => sim.openLocation()),
    { label: t("Страница", "Page"), items: [
      C(t("Сохранить как...", "Save As..."), () => op.save(), { disabled: isDial }), C(t("Найти на странице...", "Find in Page..."), openFind, { disabled: isDial }), C(t("Выделить всё", "Select All"), () => sim.selectAll(), { disabled: isDial }), C(t("Копировать", "Copy"), copySelection), SEP,
      { label: t("Масштаб", "Zoom"), items: [50, 80, 100, 120, 150, 200].map((z) => C(z + "%", () => sim.setZoom(z / 100), { checked: Math.round(sim.zoom * 100) === z })) }, C(t("Во весь экран", "Full Screen"), fullscreen, { checked: full }), SEP,
      { label: t("Средства разработки", "Developer Tools"), items: [C("Opera Dragonfly", () => (op.fly = !op.fly), { checked: op.fly }), C(t("Исходный код", "Source"), () => sim.newTab("view-source:" + sim.url), { disabled: isDial })] },
    ] },
    C(t("Печать...", "Print..."), () => printPage(sim), { disabled: isDial }), SEP,
    { label: t("Вкладки и окна", "Tabs and Windows"), items: [...sim.tabs.map((x, i) => C(op.title(i), () => sim.switchTab(i), { checked: i === sim.ti })), SEP, { label: t("Закрытые вкладки", "Closed Tabs"), items: closedItems, disabled: !sim.closed.length }] },
    { label: t("Закладки", "Bookmarks"), items: bmItems },
    C(t("Почта", "Mail"), () => (op.panel = "mail")), C(t("Заметки", "Notes"), () => (op.panel = "notes")), C(t("История", "History"), () => (op.panel = "history")), C(t("Загрузки", "Downloads"), () => (op.panel = "downloads")), SEP,
    { label: t("Настройки", "Settings"), items: [
      C(t("Общие настройки...", "Preferences..."), () => (dlg = "prefs")), C(t("Оформление...", "Appearance..."), () => (dlg = "look")), SEP,
      { label: t("Быстрые настройки", "Quick Preferences"), items: quick() }, C("Opera Turbo", () => op.setTurbo(!op.turbo), { checked: op.turbo }),
      { label: t("Панели инструментов", "Toolbars"), items: [C(t("Адресная строка", "Address Bar"), () => op.set("addr", !op.opt.addr), { checked: op.opt.addr }), C(t("Строка состояния", "Status Bar"), () => op.set("status", !op.opt.status), { checked: op.opt.status }), C(t("Боковая панель", "Panels"), () => (op.panel = op.panel ? "" : "bookmarks"), { checked: !!op.panel })] },
    ] },
    C(t("Показать строку меню", "Show Menu Bar"), () => op.set("menuBar", !op.opt.menuBar), { checked: op.opt.menuBar }),
    { label: t("Справка", "Help"), items: helpItems() }, SEP, C(t("Выход", "Exit"), () => sim.exit()),
  ]);
  function helpItems(): Cascade[] { return [C(t("Справка по Opera", "Opera Help"), () => sim.go("wiki.ice/presto")), C(t("Жесты мышью", "Mouse gestures"), () => { op.panel = "notes"; }), SEP, C(t("Карточка на айсберге", "Card on the iceberg"), () => sim.info()), C(t("О программе Opera", "About Opera"), () => sim.go("about:"))]; }
  function quick(): Cascade[] { return [C(t("Включить JavaScript", "Enable JavaScript"), () => op.set("js", !op.opt.js), { checked: op.opt.js }), C(t("Показывать рисунки", "Show images"), () => op.set("images", !op.opt.images), { checked: op.opt.images }), C(t("Жесты мышью", "Mouse gestures"), () => op.set("gestures", !op.opt.gestures), { checked: op.opt.gestures }), SEP, C(t("Общие настройки...", "Preferences..."), () => (dlg = "prefs"))]; }
  const BAR = $derived<[string, Cascade[]][]>([[t("Файл", "File"), [...main.slice(0, 3), C(t("Сохранить как...", "Save As..."), () => op.save(), { disabled: isDial }), main[4], SEP, main[main.length - 1]]], [t("Правка", "Edit"), [C(t("Копировать", "Copy"), copySelection), C(t("Выделить всё", "Select All"), () => sim.selectAll(), { disabled: isDial }), C(t("Найти...", "Find..."), openFind, { disabled: isDial })]], [t("Вид", "View"), (main[3].items ?? []).slice(5, 9)], [t("Закладки", "Bookmarks"), bmItems], [t("Инструменты", "Tools"), [...main.slice(8, 12), SEP, ...(main[13].items ?? [])]], [t("Справка", "Help"), helpItems()]]);
  let barOpen = $state(-1);

  function bookmark() { sim.toggleBookmark(); op.say(sim.isBookmarked() ? t("Страница добавлена в закладки", "Page bookmarked") : t("Закладка удалена", "Bookmark removed")); }
  $effect(() => {
    if (!menu && !pop && !zoomPop && barOpen < 0 && !drop) return;
    const away = (e: PointerEvent) => { const el = e.target as Element; if (!el.closest?.(".om")) menu = false; if (!el.closest?.(".ctx")) pop = null; if (!el.closest?.(".zw")) zoomPop = false; if (!el.closest?.(".mbar")) barOpen = -1; if (!el.closest?.(".field")) drop = false; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  function at(e: MouseEvent) { const r = root.getBoundingClientRect(), k = r.width / root.offsetWidth || 1; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; }
  const popup = (e: MouseEvent, items: Cascade[]) => { e.preventDefault(); e.stopPropagation(); pop = { ...at(e), items }; };

  // ---------- tabs ----------
  const pins = $derived(sim.tabs.filter((x) => x.pinned).length);
  const tabMenu = (i: number): Cascade[] => [
    C(t("Новая вкладка", "New Tab"), () => sim.newTab()), SEP, C(t("Обновить", "Reload"), () => { sim.switchTab(i); sim.reload(); }), C(t("Дублировать вкладку", "Duplicate Tab"), () => sim.duplicateTab(i)), C(t("Закрепить вкладку", "Pin Tab"), () => pin(i), { checked: sim.tabs[i].pinned }),
    C(t("Копировать адрес", "Copy Address"), () => { navigator.clipboard?.writeText(display(sim.tabs[i].h[sim.tabs[i].i] ?? "", false)).catch(() => {}); op.say(t("Адрес скопирован", "Address copied")); }), SEP,
    C(t("Закрыть вкладку", "Close Tab"), () => sim.closeTab(i)), C(t("Закрыть другие", "Close Others"), () => { const keep = sim.tabs[i]; for (let j = sim.tabs.length - 1; j >= 0; j--) if (sim.tabs[j] !== keep && !sim.tabs[j].pinned) sim.closeTab(j); }, { disabled: sim.tabs.length < 2 }), C(t("Вернуть закрытую", "Reopen Last Closed"), () => sim.reopenClosed(), { disabled: !sim.closed.length }),
  ];
  function pin(i: number) { const x = sim.tabs[i]; x.pinned = !x.pinned; const to = sim.tabs.filter((y) => y.pinned && y !== x).length; sim.moveTab(i, Math.min(to, sim.tabs.length - 1)); }
  let peek = $state<{ i: number; x: number; y: number } | null>(null);
  let pt: ReturnType<typeof setTimeout> | undefined;
  function hover(e: PointerEvent, i: number) { if (e.pointerType !== "mouse" || !op.opt.thumbs || compact) return; const el = e.currentTarget as HTMLElement; clearTimeout(pt); pt = setTimeout(() => { const r = el.getBoundingClientRect(), o = root.getBoundingClientRect(), k = o.width / root.offsetWidth || 1; peek = { i, x: Math.min((r.left - o.left) / k, root.offsetWidth - 216), y: place === "bottom" ? (r.top - o.top) / k - 168 : (r.bottom - o.top) / k + 4 }; }, peek ? 60 : 500); }
  const unhover = () => { clearTimeout(pt); peek = null; };
  $effect(() => () => clearTimeout(pt));
  let dragI = $state(-1);

  // ---------- address ----------
  let addr = $state("");
  let typing = $state(false);
  let drop = $state(false);
  let q = $state("");
  const shownUrl = $derived(op.opt.fullUrl ? sim.displayUrl(false) : sim.displayUrl(true));
  $effect(() => { const u = shownUrl; if (!typing) addr = u; });
  const host = $derived(shownUrl.split("/")[0]);
  const sug = $derived(drop ? [...new Map([...[...sim.visits].reverse(), ...sim.bookmarks].map((v) => [v.url, v.title])).entries()].filter(([u, n]) => !typing || (u + n).toLowerCase().includes(addr.trim().toLowerCase())).slice(0, 8) : []);
  function submit(e?: Event) { e?.preventDefault(); typing = drop = false; op.go(addr); (document.activeElement as HTMLElement)?.blur(); }
  let badge = $state(false);

  // ---------- find ----------
  let finding = $state(false);
  let fq = $state("");
  let fEl = $state<HTMLInputElement>();
  function openFind() { finding = true; queueMicrotask(() => fEl?.select()); }
  function closeFind() { finding = false; sim.find = null; }

  // ---------- mouse gestures and right click ----------
  let trail = $state<[number, number][]>([]);
  let gest = $state("");
  let blockCtx = false;
  function down(e: PointerEvent) {
    if (e.button !== 2 || e.pointerType !== "mouse" || !op.opt.gestures) return;
    const p0 = at(e); let last = p0; trail = [[p0.x, p0.y]]; gest = "";
    const mv = (ev: PointerEvent) => {
      const p = at(ev), dx = p.x - last.x, dy = p.y - last.y;
      trail = [...trail, [p.x, p.y] as [number, number]].slice(-200);
      if (Math.hypot(dx, dy) < 34) return;
      const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : dy > 0 ? "D" : "U";
      if (gest.at(-1) !== d) gest += d;
      last = p;
    };
    const up = () => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      const g = gest; trail = []; gest = "";
      if (!g) return;
      blockCtx = true; setTimeout(() => (blockCtx = false), 80);
      ({ L: () => sim.back(), R: () => sim.fwd(), D: () => sim.newTab(), DR: () => sim.closeTab(), U: () => sim.stop(), UD: () => sim.reload(), DU: () => sim.duplicateTab() } as Record<string, () => void>)[g]?.();
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }
  let held: MouseEvent | null = null;
  function context(e: MouseEvent) {
    if ((e.target as Element).closest("input, textarea")) return;
    e.preventDefault();
    const show = () => {
      const a = (e.target as Element).closest?.("a[href]"), h = a?.getAttribute("href");
      pop = { ...at(e), items: h && !/^https?:/.test(h) ? [
        C(t("Открыть", "Open"), () => sim.go(h), { bold: true }), C(t("Открыть в новой вкладке", "Open in New Tab"), () => sim.newTab(h)), C(t("Открыть в фоновой вкладке", "Open in Background Tab"), () => { const i = sim.ti; sim.newTab(h); sim.later(() => sim.switchTab(i), 260); }), C(t("Открыть в приватной вкладке", "Open in Private Tab"), () => { op.privateTab(); sim.go(h); }), SEP,
        C(t("Добавить ссылку в закладки", "Bookmark Link"), () => { const u = normalize(h) ?? h; if (!sim.isBookmarked(u)) sim.toggleBookmark(u, a!.textContent?.trim() || u); op.panel = "bookmarks"; }), C(t("Копировать адрес ссылки", "Copy Link Address"), () => { navigator.clipboard?.writeText(display(normalize(h) ?? h, false)).catch(() => {}); op.say(t("Адрес скопирован", "Address copied")); }),
      ] : [
        C(t("Назад", "Back"), () => sim.back(), { disabled: !sim.canBack }), C(t("Вперёд", "Forward"), () => sim.fwd(), { disabled: !sim.canFwd }), C(t("Обновить", "Reload"), () => sim.reload()), SEP,
        C(t("Добавить в закладки", "Bookmark Page"), bookmark), C(t("Добавить в Экспресс-панель", "Add to Speed Dial"), () => { op.dials.push({ url: sim.url, title: sim.tab.title }); op.saveDials(); op.say(t("Добавлено в Экспресс-панель", "Added to Speed Dial")); }, { disabled: op.dials.some((d) => d.url === sim.url) }), C(t("Копировать в заметку", "Copy to Note"), () => { op.addNote(String(getSelection()) || `${sim.tab.title}\n${display(sim.url, true)}`, sim.url); op.panel = "notes"; }), SEP,
        C(t("Исходный код", "Source"), () => sim.newTab("view-source:" + sim.url)), C(t("Проинспектировать элемент", "Inspect Element"), () => (op.fly = true)), C(t("Печать...", "Print..."), () => printPage(sim)),
      ] };
    };
    // On macOS the menu event comes on press; wait for the release so a gesture can win.
    if (trail.length) { held = e; const up = () => { removeEventListener("pointerup", up); setTimeout(() => { if (held && !blockCtx) show(); held = null; }); }; addEventListener("pointerup", up); }
    else if (!blockCtx) show();
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    const k = e.key.toLowerCase();
    if (e.key === "Escape") {
      if (menu || pop || zoomPop || drop || barOpen >= 0 || badge) { menu = zoomPop = drop = badge = false; pop = null; barOpen = -1; return true; }
      if (dlg) { dlg = ""; return true; }
      if (finding) { closeFind(); return true; }
      if (full) { fullscreen(); return true; }
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (e.key === "F12") { if (e.ctrlKey || e.metaKey) dlg = "prefs"; else if (e.shiftKey) dlg = "look"; else pop = { x: 60, y: 70, items: quick() }; return true; }
    if (e.key === "F11") { fullscreen(); return true; }
    if (e.key === "F4") { op.panel = op.panel ? "" : "bookmarks"; return true; }
    if (e.key === "F5") { sim.reload(); return true; }
    if (e.key === "F8") { document.getElementById("op-a")?.focus(); return true; }
    if (e.key === "F3") { if (sim.find) sim.findStep(e.shiftKey ? -1 : 1); else openFind(); return true; }
    if (!typingNow && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (k === "z") { sim.back(); return true; } if (k === "x") { sim.fwd(); return true; }
      if (e.key === "1" || e.key === "2") { sim.switchTab((sim.ti + (e.key === "2" ? 1 : -1) + sim.tabs.length) % sim.tabs.length); return true; }
      if (e.key === "+" || e.key === "0") { sim.zoomIn(); return true; } if (e.key === "-" || e.key === "9") { sim.zoomOut(); return true; } if (e.key === "6") { sim.setZoom(1); return true; }
      if (e.key === "/") { openFind(); return true; }
    }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    if (e.shiftKey) { const s: Record<string, () => void> = { n: () => op.privateTab(), t: () => sim.reopenClosed(), i: () => (op.fly = !op.fly), b: () => (op.panel = "bookmarks"), h: () => (op.panel = "history"), m: () => (op.panel = "notes") }; if (s[k]) { s[k](); return true; } return false; }
    const m: Record<string, () => void> = { t: () => sim.newTab(), n: () => sim.newTab(), w: () => sim.closeTab(), l: () => document.getElementById("op-a")?.focus(), f: openFind, r: () => sim.reload(), d: bookmark, s: () => op.save(), p: () => printPage(sim), u: () => sim.newTab("view-source:" + sim.url), j: () => (op.panel = "downloads"), "0": () => sim.setZoom(1), "+": () => sim.zoomIn(), "=": () => sim.zoomIn(), "-": () => sim.zoomOut() };
    if (m[k]) { m[k](); return true; }
    return false;
  };
  const minimize = () => (os.min = true);
  const openUrl = (u: string, tab?: boolean) => { if (tab) sim.newTab(u); else sim.go(u); if (compact) op.panel = ""; };
  const pageEl = () => content?.querySelector<HTMLElement>(".pr") ?? null;
</script>

{#snippet tabbar()}
  <div class="tabs p-{place}" role="tablist" aria-label={t("Вкладки", "Tabs")}>
    <div class="tl">
      {#each sim.tabs as x, i (x.id)}
        <div class="tab" class:on={i === sim.ti} class:pin={x.pinned} class:priv={op.isPriv(x.id)} role="presentation" draggable="true" ondragstart={(e) => { dragI = i; e.dataTransfer?.setData("text/plain", op.title(i)); }} ondragover={(e) => { e.preventDefault(); if (dragI >= 0 && dragI !== i) { sim.moveTab(dragI, i); dragI = i; } }} ondragend={() => (dragI = -1)} onpointerenter={(e) => hover(e, i)} onpointerleave={unhover} oncontextmenu={(e) => popup(e, tabMenu(i))}>
          <button class="tb" role="tab" aria-selected={i === sim.ti} title={op.opt.thumbs ? undefined : op.title(i)} aria-label={op.title(i)} onclick={() => { unhover(); sim.switchTab(i); }} onauxclick={(e) => { if (e.button === 1) sim.closeTab(i); }}><span class="fi" class:spin={x.busy}>{@html x.busy ? I.reload : op.isPriv(x.id) ? I.mask : x.h[x.i] === "newtab" ? I.star : I.web}</span>{#if !x.pinned}<span class="tt">{op.title(i)}</span>{/if}</button>
          {#if !x.pinned}<button class="cx" aria-label="{t('Закрыть', 'Close')}: {op.title(i)}" onclick={() => { unhover(); sim.closeTab(i); }}>{@html I.stop}</button>{/if}
        </div>
      {/each}
      <button class="nt" title={t("Новая вкладка", "New tab")} aria-label={t("Новая вкладка", "New tab")} onclick={() => sim.newTab()}>{@html I.plus}</button>
    </div>
    <button class="tr" disabled={!sim.closed.length} title={t("Закрытые вкладки", "Closed tabs")} aria-label={t("Закрытые вкладки", "Closed tabs")} onclick={(e) => popup(e, closedItems)}>{@html I.trash}</button>
  </div>
{/snippet}

<div class="op w7" class:compact class:full bind:this={root} data-ul={op.opt.underline ? undefined : "off"} data-turbo={op.turbo || undefined} style:--sch={op.opt.scheme || "#dfe8f3"}>
  <div class="frame w7-glass" class:max={os.max || compact || full} class:gone={os.min} style:z-index={os.appZ}>
    <div class="cap" role="presentation" onpointerdown={(e) => { if (!os.max && !compact && !(e.target as Element).closest(".tab")) dragBy(e, os.rect, { bounds: { w: 1366, h: 728 } }); }} ondblclick={(e) => { if (!compact && !(e.target as Element).closest("button, .tab")) os.max = !os.max; }}>
      {#if !op.opt.menuBar || compact}<div class="om"><button class="ob" class:on={menu} aria-haspopup="true" aria-expanded={menu} onclick={() => (menu = !menu)}>{@html I.o}<span>Opera</span><i></i></button>{#if menu}<div class="omd"><WinCascade items={main} os="w7" {compact} onrun={() => (menu = false)} /></div>{/if}</div>
      {:else}<div class="mbar">{#each BAR as [l, items], i (l)}<span><button class:on={barOpen === i} aria-expanded={barOpen === i} onclick={() => (barOpen = barOpen === i ? -1 : i)} onpointerenter={() => { if (barOpen >= 0) barOpen = i; }}>{l}</button>{#if barOpen === i}<div class="omd"><WinCascade {items} os="w7" {compact} onrun={() => (barOpen = -1)} /></div>{/if}</span>{/each}</div>{/if}
      {#if place === "top"}{@render tabbar()}{:else}<span class="ttl">{op.title(sim.ti)} - Opera</span>{/if}
      {#if !compact}<div class="w7-caps"><button class="w7-cap" aria-label="Minimize" onclick={minimize}>{@html W7.min}</button><button class="w7-cap" aria-label={os.max ? "Restore" : "Maximize"} onclick={() => (os.max = !os.max)}>{@html os.max ? W7.restore : W7.max}</button><button class="w7-cap x" aria-label="Close" onclick={() => sim.exit()}>{@html W7.close}</button></div>{/if}
    </div>

    <div class="win">
      {#if op.opt.addr}
        <div class="bar">
          <button class="nb" disabled={!sim.canBack} title={t("Назад", "Back")} aria-label={t("Назад", "Back")} onclick={() => sim.back()} oncontextmenu={(e) => popup(e, sim.tab.h.slice(0, sim.tab.i).map((u, i) => C(sim.visits.find((v) => v.url === u)?.title || display(u, true) || t("Экспресс-панель", "Speed Dial"), () => { sim.tab.i = i; sim.load(); })).reverse())}>{@html I.back}</button>
          <button class="nb" disabled={!sim.canFwd} title={t("Вперёд", "Forward")} aria-label={t("Вперёд", "Forward")} onclick={() => sim.fwd()}>{@html I.fwd}</button>
          <button class="nb" title={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")} onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())}>{@html sim.tab?.busy ? I.stop : I.reload}</button>
          {#if op.opt.homeBtn}<button class="nb" title={t("Домой", "Home")} aria-label={t("Домой", "Home")} onclick={() => sim.home()}>{@html I.home}</button>{/if}
          <form class="field" onsubmit={submit}>
            {#if !isDial}<button type="button" class="badge" class:tu={op.turbo} aria-expanded={badge} onclick={() => (badge = !badge)}>{@html op.turbo ? I.turbo : op.isPriv() ? I.mask : I.web}{#if !compact}<span>{op.turbo ? "Turbo" : op.isPriv() ? t("Приватная", "Private") : t("Веб", "Web")}</span>{/if}</button>{/if}
            <div class="inp">
              <input id="op-a" bind:value={addr} class:ghost={!typing && !isDial} placeholder={t("Введите адрес или запрос", "Enter web address or search")} aria-label={t("Адрес", "Address")} oninput={() => { typing = drop = true; }} onfocus={(e) => { typing = true; e.currentTarget.select(); }} onblur={() => setTimeout(() => { typing = false; drop = false; }, 170)} spellcheck="false" autocomplete="off" autocapitalize="off" />
              {#if !typing && !isDial}<span class="pretty" aria-hidden="true">{shownUrl.startsWith("http://") ? "http://" : ""}<b>{shownUrl.startsWith("http://") ? shownUrl.slice(7).split("/")[0] : host}</b>{shownUrl.startsWith("http://") ? shownUrl.slice(7 + shownUrl.slice(7).split("/")[0].length) : shownUrl.slice(host.length)}</span>{/if}
            </div>
            {#if sim.tab?.busy}<span class="pg"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}
            {#if !isDial}<button type="button" class="st" title={t("Закладка", "Bookmark")} aria-label={t("Закладка", "Bookmark")} aria-pressed={sim.isBookmarked()} onclick={bookmark}>{@html sim.isBookmarked() ? I.starOn : I.star}</button>{/if}
            {#if drop && sug.length}<div class="ddl">{#each sug as [u, n] (u)}<button type="button" onclick={() => { typing = drop = false; sim.go(u); }}>{@html I.web}<span>{n || u}</span><small>{display(u, true)}</small></button>{/each}</div>{/if}
            {#if badge}<div class="bdg"><b>{display(sim.url, false)}</b><p>{t("Соединение с этим сайтом не защищено. Оно обычное для большинства веб-страниц.", "The connection to this site is not secure. This is normal for most web pages.")}</p>{#if op.turbo}<p>{t("Opera Turbo сжимает рисунки.", "Opera Turbo compresses images.")}</p>{/if}{#if op.isPriv()}<p>{t("Приватная вкладка: история не сохраняется.", "Private tab: no history is kept.")}</p>{/if}<button type="button" class="w7-btn" onclick={() => { badge = false; op.panel = "info"; }}>{t("Подробнее", "Details")}</button> <button type="button" class="w7-btn" onclick={() => (badge = false)}>{t("Закрыть", "Close")}</button></div>{/if}
          </form>
          {#if !compact}<form class="field se" onsubmit={(e) => { e.preventDefault(); if (q.trim()) { if (op.opt.engine === "wiki") op.go(q); else sim.go("search.ice/?q=" + encodeURIComponent(q.trim())); } }}><button type="button" class="badge" title={t("Служба поиска", "Search engine")} aria-label={t("Служба поиска", "Search engine")} onclick={(e) => popup(e, [C(t("Ледоруб", "Icepick"), () => op.set("engine", "ice"), { checked: op.opt.engine === "ice" }), C(t("Энциклопедия", "Encyclopedia"), () => op.set("engine", "wiki"), { checked: op.opt.engine === "wiki" })])}>{@html I.search}<i class="v"></i></button><div class="inp"><input bind:value={q} placeholder={op.opt.engine === "ice" ? t("Поиск в Ледорубе", "Search with Icepick") : t("Искать в энциклопедии", "Search the encyclopedia")} aria-label={t("Поиск", "Search")} /></div></form>{/if}
        </div>
      {/if}
      {#if finding && !isDial}<form class="fb" onsubmit={(e) => { e.preventDefault(); if (sim.find?.q !== fq) sim.findIn(fq); else sim.findStep(1); }}><span>{t("Найти", "Find")}</span><input class="w7-field" bind:this={fEl} bind:value={fq} oninput={() => sim.findIn(fq)} aria-label={t("Найти на странице", "Find in page")} /><button type="button" class="w7-btn" disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}>{t("Назад", "Previous")}</button><button type="submit" class="w7-btn" disabled={!fq}>{t("Далее", "Next")}</button><em>{fq ? (sim.find?.count ? `${sim.find.index + 1} / ${sim.find.count}` : t("Не найдено", "Not found")) : ""}</em><button type="button" class="cx" aria-label={t("Закрыть поиск", "Close find")} onclick={closeFind}>{@html I.stop}</button></form>{/if}

      <div class="mid">
        {#if place === "left"}{@render tabbar()}{/if}
        {#if op.panel}<div class="pw"><OpPanels {op} onopen={openUrl} /></div>{/if}
        <div class="content" bind:this={content} onpointerdown={down} oncontextmenu={context} role="presentation">
          <div class="pgw">{#if isDial}{#if op.isPriv()}<div class="pv">{@html I.mask}<h2>{t("Приватный просмотр", "Private browsing")}</h2><p>{t("Страницы, открытые в этой вкладке, не попадут в историю. Закройте вкладку, и от них не останется следа.", "Pages you open in this tab will not appear in History. Close the tab and no trace of them remains.")}</p><button class="w7-btn" onclick={() => sim.go("home.ice/")}>{t("Открыть «Льдину»", "Open The Floe")}</button></div>{:else}<OpDial bind:this={dial} {op} {compact} oncontext={(e, i) => popup(e, [C(t("Открыть", "Open"), () => sim.go(op.dials[i].url), { bold: true }), C(t("Открыть в новой вкладке", "Open in New Tab"), () => sim.newTab(op.dials[i].url)), SEP, C(t("Изменить...", "Edit..."), () => dial?.open(i)), C(t("Удалить", "Remove"), () => { op.dials.splice(i, 1); op.saveDials(); })])} />{/if}{:else}<Viewport {sim} ua="classic" />{/if}</div>
          {#if op.fly}<OpFly {op} page={pageEl} />{/if}
        </div>
        {#if place === "right"}{@render tabbar()}{/if}
      </div>
      {#if place === "bottom"}{@render tabbar()}{/if}

      {#if op.opt.status}
        <div class="sb">
          <button class="si" class:on={!!op.panel} aria-pressed={!!op.panel} title={t("Панели (F4)", "Panels (F4)")} aria-label={t("Панели", "Panels")} onclick={() => (op.panel = op.panel ? "" : "bookmarks")}>{@html I.panel}</button>
          <button class="si" class:on={op.turbo} aria-pressed={op.turbo} title="Opera Turbo" aria-label="Opera Turbo" onclick={() => op.setTurbo(!op.turbo)}>{@html I.turbo}</button>
          <button class="si" class:on={op.opt.images} aria-pressed={op.opt.images} title={t("Показывать рисунки", "Show images")} aria-label={t("Показывать рисунки", "Show images")} onclick={() => op.set("images", !op.opt.images)}><svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.400"><rect x="2.500" y="4" width="13" height="10" rx="1"/><path d="M3 12.500l3.500-4 3 3 2-2 4 3.500"/><circle cx="12" cy="7" r="1"/></svg></button>
          <span class="tx">{op.toast || (sim.tab?.busy ? `${t("Загрузка", "Loading")} ${display(sim.url, true)}` : sim.status)}</span>
          <span class="zw"><button class="zb" aria-expanded={zoomPop} onclick={() => (zoomPop = !zoomPop)}>{@html I.search}{Math.round(sim.zoom * 100)}% <i class="v"></i></button>{#if zoomPop}<div class="zp"><input type="range" min="0.3" max="3" step="0.1" value={sim.zoom} oninput={(e) => sim.setZoom(+e.currentTarget.value)} aria-label={t("Масштаб", "Zoom")} /><button class="w7-btn" disabled={sim.zoom === 1} onclick={() => sim.setZoom(1)}>100%</button></div>{/if}</span>
        </div>
      {/if}
    </div>
    {#if !os.max && !compact}<span class="grip" role="presentation" onpointerdown={(e) => resizeBy(e, os.rect, { w: 640, h: 400 })}></span>{/if}
  </div>

  {#if peek && sim.tabs[peek.i]}<div class="peek" style:left="{peek.x}px" style:top="{peek.y}px"><span class="pm">{#if sim.tabs[peek.i].page?.kind === "newtab"}<span class="pd">{@html I.star}</span>{:else}<span class="mini {pageClasses(sim, 'classic')}" inert>{@html sim.tabs[peek.i].page?.html.slice(0, 9000) ?? ""}</span>{/if}</span><b>{op.title(peek.i)}</b><small>{display(sim.tabs[peek.i].h[sim.tabs[peek.i].i] ?? "", true)}</small></div>{/if}
  {#if trail.length > 1}<svg class="gs" aria-hidden="true"><polyline points={trail.map((p) => p.join(",")).join(" ")} /></svg>{#if op.opt.hints && gest}<div class="gh" style:left="{trail[0][0]}px" style:top="{trail[0][1]}px">{GESTURES[gest] ? t(...GESTURES[gest]) : t("Нет такого жеста", "No such gesture")}</div>{/if}{/if}
  {#if pop}<div class="ctx"><WinCascade items={pop.items} os="w7" {compact} x={pop.x} y={pop.y} onrun={() => (pop = null)} /></div>{/if}
  {#if dlg}<div class="dz"><RWin os="w7" title={dlg === "prefs" ? t("Общие настройки", "Preferences") : t("Оформление", "Appearance")} rect={rect} z={2} dialog cls={compact ? "dsheet" : ""} onclose={() => (dlg = "")}>{#key dlg}<OpPrefs {op} kind={dlg} onclose={() => (dlg = "")} />{/key}</RWin></div>{/if}
  <RDialog {sim} os="w7" title="Opera" />
</div>

<style>
  .op { position: relative; width: 100%; height: 100%; } .frame { position: absolute; inset: 0; display: flex; flex-direction: column; border-radius: 7px 7px 0 0; border: 1px solid rgba(0, 0, 0, .6); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .45), 0 8px 30px rgba(0, 0, 0, .5); padding: 0 7px 7px; box-sizing: border-box; } .frame.max { border: 0; border-radius: 0; padding: 0; box-shadow: none; } .frame.gone { visibility: hidden; }
  .cap { display: flex; align-items: flex-end; gap: 6px; height: 33px; flex: none; padding-right: 4px; touch-action: none; position: relative; z-index: 30; } .frame:not(.max) .cap { height: 38px; } .cap .w7-caps { margin-left: auto; } .ttl { flex: 1; min-width: 0; align-self: center; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 0 8px #fff, 0 0 6px #fff; }
  .om { position: relative; align-self: flex-start; } .ob { display: flex; align-items: center; gap: 5px; height: 25px; padding: 0 9px; border: 1px solid #5e0b12; border-top: 0; border-radius: 0 0 5px 5px; color: #fff; font: 600 12px/1 "Segoe UI", system-ui, sans-serif; cursor: default; background: linear-gradient(#e8505a, #c81d2b 48%, #a50f1b 50%, #c42632); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .28), 0 1px 3px rgba(0, 0, 0, .45); text-shadow: 0 1px 1px rgba(0, 0, 0, .5); } .ob:hover, .ob.on { filter: brightness(1.14); } .ob i, .v { width: 0; height: 0; border: 3.500px solid transparent; border-top-color: currentColor; border-bottom: 0; display: inline-block; } .omd { position: absolute; left: 0; top: 100%; z-index: 60; }
  .mbar { display: flex; align-self: flex-start; padding-top: 2px; } .mbar span { position: relative; } .mbar button { border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; color: #000; padding: 3px 8px; cursor: default; text-shadow: 0 0 6px #fff; } .mbar button:hover, .mbar .on { background: rgba(255, 255, 255, .6); border-color: #8fb3dc; }
  .tabs { display: flex; align-items: flex-end; flex: 1; min-width: 0; gap: 4px; } .tl { display: flex; flex: 0 1 auto; min-width: 0; gap: 2px; align-items: flex-end; overflow: hidden; padding-top: 2px; } .tab { position: relative; display: flex; align-items: center; flex: 0 1 190px; min-width: 60px; height: 26px; border: 1px solid rgba(40, 60, 90, .55); border-bottom: 0; border-radius: 4px 4px 0 0; background: linear-gradient(rgba(255, 255, 255, .5), rgba(205, 220, 238, .55)); box-sizing: border-box; } .tab:hover { background: linear-gradient(rgba(255, 255, 255, .8), rgba(220, 232, 246, .85)); } .tab.on { height: 28px; background: linear-gradient(#fff, color-mix(in srgb, var(--sch) 55%, #fff)); border-color: rgba(40, 60, 90, .75); } .tab.pin { flex: 0 0 34px; min-width: 34px; } .tab.priv { background: linear-gradient(#5a5f68, #3c4048); color: #fff; } .tab.priv.on { background: linear-gradient(#747a85, #555a64); }
  .tb { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 5px; border: 0; background: none; font: inherit; color: inherit; padding: 0 4px 0 7px; cursor: default; text-align: left; } .tt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fi { width: 16px; height: 16px; flex: none; color: #55708f; } .priv .fi { color: #fff; } .fi :global(svg) { width: 16px; height: 16px; display: block; } .spin :global(svg) { animation: sp 1s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } } @media (prefers-reduced-motion: reduce) { .spin :global(svg) { animation: none; } } .cx { width: 18px; height: 18px; flex: none; margin-right: 4px; padding: 3px; border: 0; border-radius: 3px; background: none; color: inherit; opacity: .6; cursor: default; } .cx:hover { background: #cf2030; color: #fff; opacity: 1; } .cx :global(svg) { width: 100%; height: 100%; display: block; }
  .nt, .tr { width: 26px; height: 24px; flex: none; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 4px; background: none; color: #23364f; cursor: default; } .nt:hover, .tr:hover:not(:disabled) { background: rgba(255, 255, 255, .65); border-color: rgba(40, 60, 90, .4); } .tr { margin-left: auto; } .tr:disabled { opacity: .35; } .nt :global(svg), .tr :global(svg) { width: 16px; height: 16px; }
  .p-bottom { flex: none; background: var(--sch); border-top: 1px solid #a3b1c2; padding: 0 4px 3px; align-items: flex-start; } .p-bottom .tab { border: 1px solid rgba(40, 60, 90, .55); border-top: 0; border-radius: 0 0 4px 4px; } .p-bottom .tl { align-items: flex-start; padding: 0; } .p-left, .p-right { flex: none; width: 168px; flex-direction: column; align-items: stretch; background: var(--sch); border-right: 1px solid #a3b1c2; padding: 5px; } .p-right { border-right: 0; border-left: 1px solid #a3b1c2; } .p-left .tl, .p-right .tl { flex-direction: column; align-items: stretch; overflow: auto; } .p-left .tab, .p-right .tab { flex: none; border: 1px solid rgba(40, 60, 90, .45); border-radius: 4px; height: 28px; min-width: 0; width: 100%; } .p-left .tr, .p-right .tr { margin: auto 0 0; }
  .win { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--sch); position: relative; z-index: 1; } .frame:not(.max) .win { border: 1px solid rgba(0, 0, 0, .5); }
  .bar { display: flex; align-items: center; gap: 3px; padding: 4px 6px 5px; flex: none; background: linear-gradient(color-mix(in srgb, var(--sch) 55%, #fff), var(--sch)); border-bottom: 1px solid #9fafc2; position: relative; z-index: 20; } .nb { width: 28px; height: 26px; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; color: #3d4b5c; cursor: default; } .nb:hover:not(:disabled) { border-color: #9fb3ca; background: linear-gradient(#fff, #dde7f2); } .nb:active:not(:disabled) { background: #c9d7e7; } .nb:disabled { color: #a9b5c3; }
  .field { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; height: 25px; margin: 0 0 0 4px; border: 1px solid #8b9db3; border-radius: 3px; background: #fff; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .12); } .field:focus-within { border-color: #3d7bad; box-shadow: 0 0 0 2px rgba(80, 150, 220, .35); } .se { flex: 0 0 210px; } .badge { height: 19px; margin: 0 3px; display: flex; align-items: center; gap: 4px; padding: 0 7px 0 4px; border: 1px solid #c0cad6; border-radius: 3px; background: linear-gradient(#fafbfd, #e4eaf1); color: #526173; font: 11px/1 inherit; font-family: inherit; cursor: default; } .badge:hover { border-color: #8fa5bf; } .badge.tu { background: linear-gradient(#e3f5d8, #b9e29e); border-color: #86b866; color: #2d6a12; } .badge :global(svg) { width: 14px; height: 14px; } .inp { position: relative; flex: 1; min-width: 0; height: 100%; } .inp input { width: 100%; height: 100%; border: 0; outline: 0; padding: 0 5px; background: none; font: 13px/1 "Segoe UI", system-ui, sans-serif; box-sizing: border-box; color: #111; } .inp input.ghost { color: transparent; } .pretty { position: absolute; inset: 0; padding: 0 5px; line-height: 23px; pointer-events: none; color: #7c8896; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pretty b { font-weight: 400; color: #111; } .st { width: 24px; height: 22px; padding: 2px; border: 0; background: none; color: #7c8896; cursor: default; } .st:hover { color: #d99a00; } .pg { width: 90px; height: 11px; margin-right: 4px; border: 1px solid #a9b7c8; border-radius: 2px; overflow: hidden; flex: none; } .pg i { display: block; height: 100%; background: linear-gradient(#9fe07c, #4cb02a); }
  .ddl, .bdg { position: absolute; left: -1px; right: -1px; top: calc(100% + 2px); z-index: 40; background: #fff; border: 1px solid #8b9db3; border-radius: 3px; box-shadow: 0 5px 16px rgba(0, 0, 0, .3); display: flex; flex-direction: column; padding: 3px; } .ddl button { display: flex; align-items: center; gap: 7px; border: 0; border-radius: 3px; background: none; font: inherit; padding: 5px 7px; text-align: left; cursor: default; color: #111; } .ddl button:hover { background: #d5e7fb; } .ddl span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ddl small { margin-left: auto; color: #3f7f2d; white-space: nowrap; } .bdg { right: auto; width: 290px; padding: 12px; display: block; max-width: 92vw; } .bdg p { margin: 8px 0; color: #445; }
  .fb { display: flex; align-items: center; gap: 6px; padding: 4px 8px; margin: 0; background: color-mix(in srgb, var(--sch) 60%, #fff); border-bottom: 1px solid #a3b1c2; flex: none; flex-wrap: wrap; } .fb input { width: 200px; } .fb em { flex: 1; font-style: normal; color: #667; }
  .mid { flex: 1; min-height: 0; display: flex; position: relative; } .content { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; } .pgw { flex: 1; min-height: 0; } .pw { display: flex; min-height: 0; } .pv { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 20px; box-sizing: border-box; background: radial-gradient(70% 70% at 50% 40%, #4a505a, #23262b); color: #fff; } .pv :global(svg) { width: 84px; height: 84px; opacity: .8; } .pv h2 { margin: 0; font: 300 26px/1.2 "Segoe UI", system-ui, sans-serif; } .pv p { max-width: 420px; margin: 0 0 8px; opacity: .85; font-size: 13px; }
  .sb { display: flex; align-items: center; gap: 2px; height: 25px; flex: none; padding: 0 5px; background: linear-gradient(color-mix(in srgb, var(--sch) 50%, #fff), var(--sch)); border-top: 1px solid #a3b1c2; position: relative; z-index: 15; } .si, .zb { height: 21px; min-width: 24px; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 0 3px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; color: #66778b; cursor: default; white-space: nowrap; } .si:hover, .zb:hover { border-color: #a5b7cc; background: #f5f9fd; } .si.on { color: #1f5fa8; background: #fff; border-color: #b7c6d8; } .si :global(svg), .si svg, .zb :global(svg) { width: 16px; height: 16px; } .tx { flex: 1; min-width: 0; padding: 0 8px; color: #3d4b5c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .zw { position: relative; } .zp { position: absolute; right: 0; bottom: calc(100% + 4px); display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: #f2f5f9; border: 1px solid #8b9db3; border-radius: 4px; box-shadow: 0 4px 14px rgba(0, 0, 0, .3); } .zp input { width: 170px; accent-color: #cf2030; } .zp button { min-width: 0; }
  .peek { position: absolute; z-index: 700; width: 204px; padding: 5px; background: #fff; border: 1px solid #7f90a6; border-radius: 4px; box-shadow: 0 5px 18px rgba(0, 0, 0, .4); pointer-events: none; display: flex; flex-direction: column; gap: 2px; } .pm { display: block; position: relative; width: 204px; height: 120px; overflow: hidden; background: #eee; } .pm .mini { display: block; position: absolute; width: 816px; min-height: 480px !important; transform: scale(.25); transform-origin: 0 0; } .pd { display: grid; place-items: center; height: 100%; color: #8a97a8; } .pd :global(svg) { width: 48px; height: 48px; } .peek b, .peek small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .peek small { color: #667; }
  .gs { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 760; pointer-events: none; } .gs polyline { fill: none; stroke: #cf2030; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; opacity: .75; } .gh { position: absolute; z-index: 761; transform: translate(-50%, 18px); padding: 7px 13px; border-radius: 5px; background: rgba(20, 22, 26, .86); color: #fff; font-size: 14px; pointer-events: none; white-space: nowrap; }
  .ctx { position: absolute; inset: 0; z-index: 800; pointer-events: none; } .ctx > :global(*) { pointer-events: auto; } .dz { position: absolute; inset: 0; z-index: 850; } .op :global(.rw.dsheet) { left: 3% !important; top: 8% !important; width: 94% !important; height: 74% !important; } .grip { position: absolute; right: 0; bottom: 0; width: 14px; height: 14px; cursor: nwse-resize; touch-action: none; z-index: 40; }
  .op[data-ul="off"] :global(.pr a) { text-decoration: none; } .op[data-turbo] :global(.vp img) { filter: blur(.7px) contrast(.92) saturate(.85); image-rendering: pixelated; } .op :global(.mini.pr) { zoom: 1; }
  .compact .cap { height: 46px; align-items: center; background: linear-gradient(#7fa7d4, #a9c6e6); } .compact .om { align-self: center; padding-left: 4px; } .compact .ob { height: 40px; border-top: 1px solid #5e0b12; border-radius: 5px; padding: 0 11px; } .compact .ob span, .compact .ob i { display: none; } .compact .omd { position: fixed; left: 0; right: 0; top: 46px; max-height: calc(100% - 92px); overflow: auto; } .compact .tl { overflow-x: auto; } .compact .tab { flex: 0 0 132px; height: 40px; } .compact .tab.on { height: 42px; } .compact .tab.pin { flex-basis: 42px; } .compact .tabs .cx { width: 30px; height: 36px; padding: 10px 7px; } .compact .nt, .compact .tr { width: 40px; height: 40px; } .compact .nb { width: 38px; height: 40px; } .compact .field { height: 38px; } .compact .inp input { font-size: 16px; } .compact .pretty { line-height: 36px; font-size: 16px; } .compact .badge { height: 30px; padding: 0 6px; } .compact .st { width: 36px; height: 36px; padding: 9px; } .compact .pg { width: 40px; } .compact .sb { height: 44px; } .compact .si, .compact .zb { min-width: 42px; height: 40px; } .compact .pw { position: absolute; inset: 0; z-index: 10; } .compact .pw > :global(*) { flex: 1; } .compact .ddl button { min-height: 40px; } .compact .ddl small { display: none; }
</style>
