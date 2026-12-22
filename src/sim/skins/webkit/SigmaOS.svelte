<!--
  SigmaOS on macOS: one window, a rail of workspaces on the left and the pages of the current
  workspace listed like tasks. A page is not closed but marked done (D, or the tick), brought back
  with Z, locked (L), snoozed (H) or moved to another workspace (M). Cmd+click on a link opens it
  as a subpage under its parent. The space bar opens Lazy Search over open pages, workspaces,
  commands, history and the web; Option replaces the page, Shift opens it in a split screen.
  F hides everything but the page. Airis answers questions about the open page, here only from the
  page's own sentences. Quick Search (Q) and Shared with me are workspaces at the bottom of the rail.
  On phones the same window with the sidebar in a drawer (SigmaOS itself was Mac only).
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab, Page } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import type { Menu } from "$sim/parts/menus";
  import { load } from "$lib/web/web.js";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiPageView from "$sim/skins/ai/shared/AiPageView.svelte";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import WkLights from "./WkLights.svelte";
  import WkDockTile from "./WkDockTile.svelte";
  import { MacWin, shortcuts, below, tileOf, hostOf, summaryOf, copyText, makeTab } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = "newtab";

  // ---------- workspaces ----------
  type Name = string | [string, string];
  interface Gone { url: string; title: string; at: number; until?: number; label?: string }
  interface Ws { id: number; name: Name; icon: string; tint: string; kind?: "shared" | "quick"; tabs: Tab[]; ti: number; done: Gone[]; snoozed: Gone[] }
  interface SavedPg { url: string; title?: string; lock?: boolean; sub?: number; from?: [string, string] }
  interface SavedWs { id: number; name: Name; icon: string; tint: string; kind?: "shared" | "quick"; pages: SavedPg[]; ti: number; done?: Gone[]; snoozed?: Gone[] }
  const SEED: SavedWs[] = [
    { id: 1, name: ["Айсберг", "Iceberg"], icon: "🧊", tint: "#7aa7f0", ti: 1, pages: [
      { url: "wiki.ice/", lock: true }, { url: "wiki.ice/sigmaos" }, { url: "wiki.ice/arc", sub: 1 }, { url: "wiki.ice/tree" }, { url: "news.ice/" },
    ] },
    { id: 2, name: ["Чтение", "Reading"], icon: "📚", tint: "#6cc49a", ti: 0, pages: [{ url: "penguin.ice/" }, { url: "w3.ice/" }, { url: "tv.ice/" }] },
    { id: 3, name: ["Поделились со мной", "Shared with me"], icon: "", tint: "#f2766b", kind: "shared", ti: 0, pages: [
      { url: "tv.ice/watch?v=aurora", from: ["Сообщения, от Моржа", "Messages, from Walrus"] }, { url: "news.ice/", from: ["Почта, от Тюленя", "Mail, from Seal"] },
    ] },
    { id: 4, name: ["Быстрый поиск", "Quick Search"], icon: "", tint: "#e0b04f", kind: "quick", ti: 0, pages: [] },
  ];
  const ICONS = ["🧊", "📚", "🎬", "🧪", "🗂️", "✈️", "🎨", "💼", "🍳", "🪐"];
  const TINTS = ["#7aa7f0", "#6cc49a", "#f2766b", "#e0b04f", "#b48ef0", "#ef8fbf"];
  const nm = (n: Name) => (typeof n === "string" ? n : T(n[0], n[1]));
  const pageOf = (u: string) => load(u, { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as Page;

  let locked = $state<Record<number, boolean>>({});
  let parentOf = $state<Record<number, number>>({});
  let fromOf = $state<Record<number, [string, string]>>({});
  function build(s: SavedWs): Ws {
    const tabs = s.pages.map((p) => makeTab(p.url, p.title || pageOf(p.url).title));
    s.pages.forEach((p, i) => {
      const id = tabs[i].id;
      if (p.lock) locked[id] = true;
      if (p.sub != null && tabs[p.sub]) parentOf[id] = tabs[p.sub].id;
      if (p.from) fromOf[id] = p.from;
    });
    return { id: s.id, name: s.name, icon: s.icon, tint: s.tint, kind: s.kind, tabs, ti: Math.max(0, Math.min(s.ti, tabs.length - 1)), done: s.done ?? [], snoozed: s.snoozed ?? [] };
  }
  // svelte-ignore state_referenced_locally
  const saved = sim.getState<SavedWs[] | null>("spaces", null);
  let spaces = $state<Ws[]>((Array.isArray(saved) && saved.some((w) => !w.kind) ? saved : SEED).map(build));
  // svelte-ignore state_referenced_locally
  let cur = $state<number>(sim.getState("cur", 1));
  // svelte-ignore state_referenced_locally
  if (!spaces.some((w) => w.id === cur)) cur = spaces[0].id;
  const ws = (id: number) => spaces.find((w) => w.id === id);
  const W = $derived(ws(cur) ?? spaces[0]);
  // The current workspace's pages are the window's tabs; the others wait in their workspaces.
  {
    // svelte-ignore state_referenced_locally
    const w = ws(cur)!;
    // svelte-ignore state_referenced_locally
    if (w.tabs.length) { sim.tabs = w.tabs; sim.ti = w.ti; w.tabs = []; }
  }
  const tabsOf = (w: Ws) => (w.id === cur ? sim.tabs : w.tabs);
  $effect(() => {
    const snap: SavedWs[] = spaces.map((w) => {
      const list = tabsOf(w).filter((t) => !isNew(t));
      return {
        id: w.id, name: $state.snapshot(w.name), icon: w.icon, tint: w.tint, kind: w.kind, ti: Math.max(0, list.indexOf(tabsOf(w)[w.id === cur ? sim.ti : w.ti])),
        pages: list.map((t) => ({ url: urlOf(t), title: t.title, lock: locked[t.id] || undefined, sub: parentOf[t.id] != null && list.some((x) => x.id === parentOf[t.id]) ? list.findIndex((x) => x.id === parentOf[t.id]) : undefined, from: fromOf[t.id] ? $state.snapshot(fromOf[t.id]) : undefined })),
        done: $state.snapshot(w.done), snoozed: $state.snapshot(w.snoozed),
      };
    });
    sim.setState("spaces", snap);
    sim.setState("cur", cur);
  });

  function toWs(id: number) {
    const n = ws(id), a = ws(cur);
    if (!n || !a) return;
    menu = null; drawer = false;
    if (id === cur) return;
    a.tabs = sim.tabs; a.ti = sim.ti;
    sim.stop(); sim.find = null; split = null; finding = false;
    sim.tabs = n.tabs.length ? n.tabs : [makeTab("newtab")];
    sim.ti = Math.min(n.ti, sim.tabs.length - 1);
    n.tabs = [];
    cur = id;
  }
  // A tab restored without a page loads when it is shown.
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });

  // ---------- pages as tasks ----------
  const urlOf = (t: Tab) => t.h[t.i] ?? "";
  function isNew(t: Tab | undefined) { const u = t ? urlOf(t) : ""; return !u || u === "newtab"; }
  const titleOf = (t: Tab) => (isNew(t) ? T("Новая страница", "New page") : t.title || (t.busy ? T("Загрузка...", "Loading...") : hostOf(urlOf(t))));
  const rows = $derived.by(() => {
    const list = sim.tabs.filter((t) => !isNew(t) && t.id !== split?.b);
    const ids = new Set(list.map((t) => t.id));
    const out: { t: Tab; depth: number }[] = [];
    const add = (t: Tab, d: number) => { out.push({ t, depth: d }); for (const c of list) if (parentOf[c.id] === t.id) add(c, Math.min(d + 1, 3)); };
    for (const t of list) if (!(parentOf[t.id] != null && ids.has(parentOf[t.id]))) add(t, 0);
    return out;
  });
  const count = (w: Ws) => tabsOf(w).filter((t) => !isNew(t)).length;

  function pick(t: Tab) { const i = sim.tabs.indexOf(t); if (i >= 0) sim.switchTab(i); drawer = false; }
  function forget(t: Tab) {
    delete locked[t.id]; delete fromOf[t.id]; delete parentOf[t.id];
    for (const k in parentOf) if (parentOf[k] === t.id) delete parentOf[k];
    if (split && (split.a === t.id || split.b === t.id)) split = null;
  }
  /** Take a page out of the window without filling "reopen closed tab". */
  function drop(t: Tab) {
    const i = sim.tabs.indexOf(t);
    if (i < 0) return;
    const n = sim.closed.length;
    sim.closeTab(i);
    if (sim.closed.length > n) sim.closed.pop();
    forget(t);
  }
  function revive(g: Gone, w: Ws = W, show = true) {
    const t = makeTab(g.url, g.title);
    if (w.id !== cur) { w.tabs = [...w.tabs, t]; return; }
    if (sim.tabs.length === 1 && isNew(sim.tabs[0])) { sim.tabs = [t]; sim.ti = 0; return; }
    sim.tabs.push(t);
    if (show) sim.ti = sim.tabs.length - 1;
  }
  function done(t: Tab | undefined = sim.tab) {
    if (!t || isNew(t)) return;
    if (locked[t.id]) { say(T("Страница заперта: сначала откройте замок (L)", "This page is locked: unlock it first (L)")); return; }
    const title = titleOf(t);
    W.done = [{ url: urlOf(t), title, at: Date.now() }, ...W.done].slice(0, 30);
    drop(t);
    say(T(`Сделано: ${title}`, `Done: ${title}`), true);
  }
  function undo(i = 0) {
    const g = W.done[i];
    if (!g) { say(T("Возвращать нечего", "Nothing to bring back")); return; }
    W.done = W.done.filter((_, j) => j !== i);
    revive(g);
    toast = null;
  }
  function lock(t: Tab | undefined = sim.tab) {
    if (!t || isNew(t)) return;
    if (locked[t.id]) { delete locked[t.id]; say(T("Замок снят", "Unlocked")); }
    else { locked[t.id] = true; say(T("Заперто: страница останется в списке", "Locked: the page stays in the list")); }
  }
  const SNOOZE = $derived<[string, number][]>([[T("Через минуту", "In a minute"), 60e3], [T("До завтра", "Until tomorrow"), 864e5], [T("На неделю", "For a week"), 6048e5]]);
  function snooze(t: Tab, ms: number, label: string) {
    if (isNew(t)) return;
    if (locked[t.id]) { say(T("Запертую страницу нельзя отложить", "A locked page cannot be snoozed")); return; }
    const title = titleOf(t);
    W.snoozed = [...W.snoozed, { url: urlOf(t), title, at: Date.now(), until: Date.now() + ms, label }];
    drop(t);
    say(T(`Отложено: ${title}`, `Snoozed: ${title}`));
  }
  function wake(only?: Gone) {
    for (const w of spaces) {
      const due = w.snoozed.filter((g) => (only ? g === only : (g.until ?? 0) <= Date.now()));
      if (!due.length) continue;
      w.snoozed = w.snoozed.filter((g) => !due.includes(g));
      for (const g of due) revive(g, w, !!only);
      if (!only) say(T(`Вернулась после паузы: ${due[0].title}`, `Back from snooze: ${due[0].title}`));
    }
  }
  $effect(() => { const id = setInterval(() => untrack(() => wake()), 3000); return () => clearInterval(id); });
  function moveTo(t: Tab, id: number) {
    const w = ws(id);
    if (!w || id === cur || isNew(t)) return;
    const k = makeTab(urlOf(t), t.title);
    k.h = [...t.h]; k.i = t.i; k.page = t.page; k.sc = t.sc;
    if (locked[t.id]) locked[k.id] = true;
    w.tabs = [...w.tabs, k];
    drop(t);
    say(T(`Перенесено в «${nm(w.name)}»`, `Moved to ${nm(w.name)}`));
  }
  /** Cmd+click: the link opens as a subpage under the page it came from, in the background. */
  function subpage(u: string, parent: Tab) {
    const t = makeTab(u, "");
    const p = pageOf(u);
    t.page = p; t.title = p.title;
    sim.tabs.push(t);
    parentOf[t.id] = parent.id;
    say(T(`Подстраница: ${p.title}`, `Subpage: ${p.title}`));
  }
  function stageClick(e: MouseEvent) {
    if (!(e.metaKey || e.ctrlKey)) return;
    const a = (e.target as Element).closest?.("a[href]");
    const href = a?.getAttribute("href") ?? "";
    if (!a || /^https?:/.test(href) || !sim.tab) return;
    const u = normalize(href);
    if (!u) return;
    e.preventDefault(); e.stopPropagation();
    subpage(u, sim.tab);
  }

  // ---------- workspaces: make, rename, delete ----------
  function newWs() {
    sim.prompt(T("Название", "Name"), "", (v) => {
      const id = Math.max(...spaces.map((x) => x.id)) + 1;
      const n = spaces.filter((x) => !x.kind).length;
      spaces = [...spaces.filter((x) => !x.kind), { id, name: v.trim() || T("Без названия", "Untitled"), icon: ICONS[(n + 2) % ICONS.length], tint: TINTS[(n + 2) % TINTS.length], tabs: [], ti: 0, done: [], snoozed: [] }, ...spaces.filter((x) => x.kind)];
      toWs(id);
      openLazy("open");
    }, { title: T("Новое пространство", "New workspace") });
  }
  function wsItems(w: Ws): WkItem[] {
    return [
      { label: nm(w.name), header: true },
      { label: T("Переименовать", "Rename"), icon: "pencil", disabled: !!w.kind, act: () => sim.prompt(T("Название", "Name"), nm(w.name), (v) => { if (v.trim()) w.name = v.trim(); }, { title: T("Переименовать пространство", "Rename workspace") }) },
      { label: T("Другой значок", "Change icon"), icon: "smiley", disabled: !!w.kind, act: () => (w.icon = ICONS[(ICONS.indexOf(w.icon) + 1) % ICONS.length]) },
      { label: T("Другой цвет", "Change colour"), icon: "palette", act: () => (w.tint = TINTS[(TINTS.indexOf(w.tint) + 1) % TINTS.length]) },
      { label: T("Отметить все страницы сделанными", "Mark all pages done"), icon: "list-checks", disabled: !count(w), act: () => allDone(w) },
      { label: "", sep: true },
      { label: T("Удалить пространство", "Delete workspace"), icon: "trash", disabled: !!w.kind || spaces.filter((x) => !x.kind).length < 2, act: () => sim.confirm(T(`Удалить «${nm(w.name)}» вместе со страницами?`, `Delete ${nm(w.name)} with its pages?`), () => {
        if (w.id === cur) toWs(spaces.find((x) => !x.kind && x.id !== w.id)!.id);
        spaces = spaces.filter((x) => x.id !== w.id);
      }, { title: T("Удалить пространство", "Delete workspace") }) },
    ];
  }
  function allDone(w: Ws) {
    if (w.id !== cur) toWs(w.id);
    for (const t of [...sim.tabs]) if (!isNew(t) && !locked[t.id]) { W.done = [{ url: urlOf(t), title: titleOf(t), at: Date.now() }, ...W.done].slice(0, 30); drop(t); }
    say(T("Всё сделано, остались только запертые", "All done, only locked pages are left"));
  }

  // ---------- Lazy Search ----------
  type Mode = "open" | "replace" | "sub" | "quick" | "split";
  interface Hit { id: string; kind: "page" | "ws" | "cmd" | "hist" | "web" | "go" | "ask"; label: string; sub?: string; icon?: string; url?: string; t?: Tab; w?: Ws; run?: () => void }
  let lazy = $state<Mode | null>(null);
  let lazyFor = $state<number | null>(null);
  let lq = $state("");
  let lsel = $state(0);
  let lazyIn = $state<HTMLInputElement>();
  function openLazy(m: Mode = "open", q = "") {
    lazy = m; lq = q; lsel = 0; menu = null; drawer = false; cheat = false;
    queueMicrotask(() => { lazyIn?.focus(); lazyIn?.select(); });
  }
  const MODES = $derived<Record<Mode, string>>({ open: "", replace: T("Заменить страницу", "Replace page"), sub: T("Подстраница", "Subpage"), quick: T("Быстрый поиск", "Quick Search"), split: T("Разделить экран", "Split screen") });
  const CMDS = $derived<{ label: string; icon: string; key?: string; run: () => void }[]>([
    { label: T("Отметить страницу сделанной", "Mark page as done"), icon: "check-circle", key: "D", run: () => done() },
    { label: T("Вернуть последнюю сделанную", "Undo done"), icon: "arrow-counter-clockwise", key: "Z", run: () => undo() },
    { label: sim.tab && locked[sim.tab.id] ? T("Открыть замок страницы", "Unlock page") : T("Запереть страницу", "Lock page"), icon: "lock-simple", key: "L", run: () => lock() },
    { label: T("Новое пространство", "New workspace"), icon: "plus-circle", key: "W", run: newWs },
    { label: T("Режим фокуса", "Focus mode"), icon: "corners-out", key: "F", run: toggleFocus },
    { label: T("Разделить экран", "Split screen"), icon: "square-half", key: "⌘→", run: toggleSplit },
    { label: T("Спросить Airis о странице", "Ask Airis about this page"), icon: "sparkle", run: () => openAiris("") },
    { label: T("Шпаргалка по клавишам", "Keyboard cheat sheet"), icon: "command", run: () => (cheat = true) },
  ]);
  const hits = $derived.by(() => {
    if (!lazy) return [] as { head: string; items: Hit[] }[];
    const q = lq.trim().toLowerCase();
    const has = (...s: string[]) => s.some((x) => x.toLowerCase().includes(q));
    const wsHit = (w: Ws): Hit => ({ id: "w" + w.id, kind: "ws", label: nm(w.name), sub: T(`страниц: ${count(w)}`, `${count(w)} pages`), w });
    if (!q) return [
      { head: T("Недавние пространства", "Recent workspaces"), items: spaces.filter((w) => w.id !== cur && !w.kind).slice(0, 4).map(wsHit) },
      { head: T("Недавние страницы", "Recent pages"), items: [...sim.visits].reverse().slice(0, 5).map((v): Hit => ({ id: "v" + v.url, kind: "hist", label: v.title, sub: hostOf(v.url), url: v.url })) },
    ].filter((s) => s.items.length);
    const top: Hit[] = [];
    if (/^[^\s?]+\.[a-z]{2,}(\/\S*)?$/i.test(q)) top.push({ id: "go", kind: "go", icon: "globe-simple", label: lq.trim(), sub: T("Открыть адрес", "Go to address"), url: lq.trim() });
    for (const w of spaces) for (const t of tabsOf(w)) if (!isNew(t) && has(titleOf(t), urlOf(t))) top.push({ id: "p" + t.id, kind: "page", label: titleOf(t), sub: w.id === cur ? T("Открыта здесь", "Open here") : nm(w.name), t, w });
    for (const w of spaces) if (w.id !== cur && has(nm(w.name))) top.push(wsHit(w));
    for (const c of CMDS) if (has(c.label)) top.push({ id: "c" + c.label, kind: "cmd", icon: c.icon, label: c.label, sub: c.key, run: c.run });
    const shown = top.slice(0, 7);
    const hist = [...sim.visits].reverse().filter((v) => has(v.title, v.url) && !shown.some((h) => (h.t ? urlOf(h.t) : h.url) === v.url)).slice(0, 3)
      .map((v): Hit => ({ id: "v" + v.url, kind: "hist", label: v.title, sub: hostOf(v.url), url: v.url }));
    const more: Hit[] = [];
    if (q.endsWith("?") || /^(что|как|кто|когда|почему|зачем|сколько|what|how|who|when|why|which|does|is)\s/i.test(q)) more.push({ id: "ask", kind: "ask", icon: "sparkle", label: lq.trim(), sub: T("Спросить Airis об этой странице", "Ask Airis about this page") });
    more.push({ id: "web", kind: "web", icon: "magnifying-glass", label: lq.trim(), sub: T("Искать в Ледорубе", "Search with Icepick"), url: "search.ice/?q=" + encodeURIComponent(lq.trim()) });
    return [
      { head: T("Лучшие совпадения", "Top hits"), items: shown },
      { head: T("История", "History"), items: hist },
      { head: T("Ещё", "More"), items: more },
    ].filter((s) => s.items.length);
  });
  const flat = $derived(hits.flatMap((s) => s.items));
  const openable = (h: Hit) => h.kind === "hist" || h.kind === "web" || h.kind === "go" || h.kind === "page";
  function act(h: Hit, how?: "replace" | "split") {
    const m: Mode = how ?? lazy ?? "open";
    const parent = lazyFor;
    lazy = null; lazyFor = null;
    if (h.kind === "cmd") { h.run?.(); return; }
    if (h.kind === "ask") { openAiris(h.label); return; }
    if (h.kind === "ws") { toWs(h.w!.id); return; }
    if (h.kind === "page") {
      if (how === "split" && h.w!.id === cur && h.t !== sim.tab && !compact) { pair(h.t!); return; }
      if (how === "replace" || how === "split") { openUrl(urlOf(h.t!), how); return; }
      toWs(h.w!.id); pick(h.t!); return;
    }
    openUrl(h.url!, m, parent);
  }
  function openUrl(u: string, m: Mode, parent: number | null = null) {
    if (m === "quick") { const q = spaces.find((x) => x.kind === "quick"); if (q) toWs(q.id); m = "open"; }
    if (m === "replace" || isNew(sim.tab)) { sim.go(u); return; }
    if (m === "split" && !compact) {
      const t = makeTab(u, "");
      sim.tabs.push(t);
      const side = sim.tabs[sim.tabs.length - 1];
      ensurePage(side);
      split = { a: sim.tab.id, b: side.id };
      return;
    }
    const p = m === "sub" ? sim.tabs.find((x) => x.id === parent) ?? sim.tab : null;
    sim.newTab(u);
    if (p) parentOf[sim.tab.id] = p.id;
  }
  function lazyKey(e: KeyboardEvent) {
    const n = Math.max(1, flat.length);
    if (e.key === "ArrowDown") { e.preventDefault(); lsel = (lsel + 1) % n; }
    else if (e.key === "ArrowUp") { e.preventDefault(); lsel = (lsel - 1 + n) % n; }
    else if (e.key === "Enter") { e.preventDefault(); const h = flat[lsel]; if (h) act(h, e.altKey ? "replace" : e.shiftKey ? "split" : undefined); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); lazy = null; }
  }

  // ---------- split screen, focus, Airis, find ----------
  let split = $state<{ a: number; b: number } | null>(null);
  const sA = $derived(split ? sim.tabs.find((t) => t.id === split!.a) : undefined);
  const sB = $derived(split ? sim.tabs.find((t) => t.id === split!.b) : undefined);
  const inSplit = $derived(!compact && !!sA && !!sB && (sim.tab === sA || sim.tab === sB));
  $effect(() => { if (split && (!sA || !sB)) untrack(() => (split = null)); });
  function ensurePage(t: Tab) { if (!t.page && t.h.length && !isNew(t)) { const p = pageOf(urlOf(t)); t.page = p; t.title = p.title; } }
  function pair(t: Tab) { if (!sim.tab || t === sim.tab) return; ensurePage(t); split = { a: sim.tab.id, b: t.id }; }
  function toggleSplit() {
    if (compact) return;
    if (split) { split = null; return; }
    if (!sim.tab || isNew(sim.tab)) { openLazy("split"); return; }
    const other = rows.map((r) => r.t).find((x) => x !== sim.tab);
    if (other) pair(other); else openLazy("split");
  }
  let focus = $state(false);
  let reveal = $state(false);
  function toggleFocus() { focus = !focus; reveal = false; if (focus) say(T("Режим фокуса: F или Esc, чтобы выйти", "Focus mode: F or Esc to leave")); }
  let airis = $state<{ q: string; a: string[] } | null>(null);
  let aq = $state("");
  const STOP = new Set(["what", "this", "that", "about", "page", "does", "have", "with", "from", "there", "which", "когда", "какой", "какая", "какие", "этой", "этом", "странице", "страница", "почему", "зачем", "сколько", "было", "есть"]);
  function answer(q: string): string[] {
    const p = sim.page;
    if (!p || isNew(sim.tab)) return [T("Откройте страницу, и Airis ответит по ней.", "Open a page and Airis will answer from it.")];
    const text = (new DOMParser().parseFromString(p.html, "text/html").body.textContent ?? "").replace(/\s+/g, " ");
    const sents = (text.match(/[^.!?]{25,300}[.!?]/g) ?? []).map((s) => s.trim());
    const words = (q.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5));
    const found = words.length ? sents.filter((s) => words.some((w) => s.toLowerCase().includes(w))) : [];
    return found.length ? found.slice(0, 3) : summaryOf(p.html, 3);
  }
  function openAiris(q: string) { aq = ""; menu = null; drawer = false; airis = { q, a: q ? answer(q) : [] }; }
  function ask(q: string) { if (q.trim()) { airis = { q: q.trim(), a: answer(q.trim()) }; aq = ""; } }
  let cheat = $state(false);
  let finding = $state(false);
  let findIn = $state<HTMLInputElement>();
  function openFind() { finding = true; queueMicrotask(() => findIn?.focus()); }

  // ---------- menus, drawer, toast ----------
  let root = $state<HTMLDivElement>();
  let side = $state(true);
  let drawer = $state(false);
  let showDone = $state(false);
  let showZ = $state(true);
  let menu = $state<{ items: WkItem[]; style: string; label: string } | null>(null);
  const win = new MacWin();
  function popAt(items: WkItem[], label: string, anchor: Element | null) {
    menu = { items, label, style: below(anchor, root ?? null, "left", 2) };
  }
  function rowItems(t: Tab, only?: "snooze" | "move"): WkItem[] {
    const snoozeIt: WkItem[] = SNOOZE.map(([l, ms]) => ({ label: l, icon: "clock", act: () => snooze(t, ms, l) }));
    const moveIt: WkItem[] = spaces.filter((w) => w.id !== cur).map((w) => ({ label: (w.icon ? w.icon + " " : "") + nm(w.name), act: () => moveTo(t, w.id) }));
    if (only === "snooze") return [{ label: T("Отложить", "Snooze"), header: true }, ...snoozeIt];
    if (only === "move") return [{ label: T("Перенести в", "Move to"), header: true }, ...moveIt];
    return [
      { label: locked[t.id] ? T("Открыть замок", "Unlock") : T("Запереть", "Lock"), icon: locked[t.id] ? "lock-simple-open" : "lock-simple", key: "L", act: () => lock(t) },
      { label: T("Сделано", "Done"), icon: "check-circle", key: "D", disabled: !!locked[t.id], act: () => done(t) },
      { label: T("Отложить", "Snooze"), icon: "clock", key: "H", disabled: !!locked[t.id], items: snoozeIt },
      { label: T("Перенести в", "Move to"), icon: "arrow-right", key: "M", items: moveIt },
      { label: T("Добавить подстраницу", "Add subpage"), icon: "tree-structure", act: () => { pick(t); lazyFor = t.id; openLazy("sub"); } },
      { label: T("Открыть рядом", "Open in split screen"), icon: "square-half", disabled: compact || t === sim.tab, act: () => pair(t) },
      { label: T("Скопировать ссылку", "Copy link"), icon: "link", act: () => { copyText("http://" + urlOf(t)); say(T("Ссылка скопирована", "Link copied")); } },
    ];
  }
  function rowMenu(t: Tab | undefined, only?: "snooze" | "move", anchor?: Element | null) {
    if (!t || isNew(t)) return;
    if (only === "snooze" && locked[t.id]) { say(T("Запертую страницу нельзя отложить", "A locked page cannot be snoozed")); return; }
    if (compact && !anchor) drawer = true;
    queueMicrotask(() => popAt(rowItems(t, only), titleOf(t), anchor ?? root?.querySelector(`[data-tab="${t.id}"]`) ?? null));
  }
  let toast = $state<{ text: string; undo?: boolean } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  function say(text: string, undoable = false) { toast = { text, undo: undoable }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), undoable ? 4200 : 2200); }

  const appMenus = $derived<Menu[]>([
    { label: "SigmaOS", items: [{ label: T("О SigmaOS", "About SigmaOS"), act: () => sim.go("about:") }, { label: T("Карточка на айсберге", "Its card on the iceberg"), act: () => sim.info() }, { label: T("Завершить SigmaOS", "Quit SigmaOS"), key: "⌘Q", act: () => sim.exit() }] },
    { label: T("Файл", "File"), items: [
      { label: T("Новая страница", "New Page"), key: "⌘T", act: () => openLazy("open") },
      { label: T("Новое пространство", "New Workspace"), key: "W", act: newWs },
      { label: T("Сделано", "Done"), key: "D", act: () => done() },
      { label: T("Вернуть сделанную", "Undo Done"), key: "Z", act: () => undo() },
    ] },
    { label: T("Вид", "View"), items: [
      { label: T("Боковая панель", "Sidebar"), checked: side, act: () => (side = !side) },
      { label: T("Режим фокуса", "Focus Mode"), key: "F", checked: focus, act: toggleFocus },
      { label: T("Разделить экран", "Split Screen"), key: "⌘→", checked: !!split, act: toggleSplit },
      { label: T("Найти на странице", "Find on Page"), key: "⌘F", act: openFind },
      { label: T("Шпаргалка по клавишам", "Keyboard Cheat Sheet"), act: () => (cheat = true) },
    ] },
    { label: T("Пространства", "Workspaces"), items: spaces.map((w, i) => ({ label: (w.icon ? w.icon + " " : "") + nm(w.name), key: i < 9 ? "⌘" + (i + 1) : undefined, checked: w.id === cur, act: () => toWs(w.id) })) },
  ]);
  $effect(() => { (sim as unknown as { appMenus: Menu[] }).appMenus = appMenus; });

  // ---------- keys: single letters, no Cmd ----------
  const ONE: Record<string, () => void> = {
    Space: () => openLazy("open"), KeyD: () => done(), KeyZ: () => undo(), KeyL: () => lock(), KeyH: () => rowMenu(sim.tab, "snooze"),
    KeyM: () => rowMenu(sim.tab, "move"), KeyW: newWs, KeyQ: () => openLazy("quick"), KeyF: toggleFocus,
  };
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.key === "Escape") {
      if (menu) { menu = null; return true; }
      if (lazy) { lazy = null; return true; }
      if (cheat) { cheat = false; return true; }
      if (airis) { airis = null; return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (drawer) { drawer = false; return true; }
      if (focus) { focus = false; return true; }
      if (win.full) { win.full = false; return true; }
      return false;
    }
    if (typing || sim.dialog) return false;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && /^Digit[1-9]$/.test(e.code)) { const w = spaces[+e.code.slice(5) - 1]; if (w) toWs(w.id); return true; }
    if (mod && e.key === "ArrowRight") { toggleSplit(); return true; }
    if (mod && e.code === "KeyT") { openLazy("open"); return true; }
    if (mod && e.code === "KeyL") { openLazy("replace", isNew(sim.tab) ? "" : sim.displayUrl(false)); return true; }
    if (!mod && !e.altKey && !e.shiftKey && ONE[e.code]) { ONE[e.code](); return true; }
    return shortcuts(sim, { find: openFind })(e);
  };

  const fav = (u: string, title?: string) => tileOf(u, title);
  const host = $derived(hostOf(sim.url));
  const path = $derived(sim.url.slice(host.length).replace(/^\/$/, ""));
  const fresh = $derived(isNew(sim.tab));
</script>

{#snippet favicon(u: string, title?: string)}
  {@const f = fav(u, title)}
  <span class="fi" style:--c={f.color}>{f.letter}</span>
{/snippet}

{#snippet wsIcon(w: Ws, size = 18)}
  {#if w.kind === "quick"}<Icon name="lightning" size="{size}px" />{:else if w.kind === "shared"}<Icon name="tray" size="{size}px" />{:else}<span class="emo" style:font-size="{size}px">{w.icon}</span>{/if}
{/snippet}

{#snippet row(t: Tab, depth: number, isSide = false)}
  {@const on = t === sim.tab}
  <div class="pg" class:on class:lk={locked[t.id]} style:--d={depth} data-tab={t.id} role="listitem">
    <button type="button" class="pg-m" onclick={() => pick(t)} oncontextmenu={(e) => { e.preventDefault(); rowMenu(t, undefined, e.currentTarget); }} aria-current={on || undefined}>
      {#if t.busy}<span class="spin"></span>{:else}{@render favicon(urlOf(t), t.title)}{/if}
      <span class="pt"><span>{titleOf(t)}</span>{#if fromOf[t.id]}<small>{T(fromOf[t.id][0], fromOf[t.id][1])}</small>{/if}</span>
    </button>
    {#if isSide}
      <button type="button" class="pa show" onclick={() => (split = null)} aria-label={T("Закрыть разделённый экран", "Close split screen")} title={T("Закрыть разделённый экран", "Close split screen")}><Icon name="x" size="12px" /></button>
    {:else}
      <button type="button" class="pa" class:show={locked[t.id]} onclick={() => lock(t)} aria-pressed={!!locked[t.id]} aria-label="{locked[t.id] ? T('Открыть замок', 'Unlock') : T('Запереть', 'Lock')}: {titleOf(t)}" title="{locked[t.id] ? T('Открыть замок', 'Unlock') : T('Запереть', 'Lock')} (L)"><Icon name="lock-simple" size="13px" /></button>
      {#if !locked[t.id]}<button type="button" class="pa tick" onclick={() => done(t)} aria-label="{T('Сделано', 'Done')}: {titleOf(t)}" title="{T('Сделано', 'Done')} (D)"><Icon name="check" size="13px" /></button>{/if}
      <button type="button" class="pa" data-wkm-anchor onclick={(e) => rowMenu(t, undefined, e.currentTarget)} aria-label="{T('Ещё', 'More')}: {titleOf(t)}" title={T("Ещё", "More")}><Icon name="dots-three-vertical" size="13px" /></button>
    {/if}
  </div>
{/snippet}

{#snippet sidebar()}
  <nav class="rail" aria-label={T("Пространства", "Workspaces")}>
    {#each spaces.filter((w) => !w.kind) as w (w.id)}
      <button type="button" class="ws" class:on={w.id === cur} style:--t={w.tint} onclick={() => toWs(w.id)} oncontextmenu={(e) => { e.preventDefault(); popAt(wsItems(w), nm(w.name), e.currentTarget); }}
        title="{nm(w.name)} (⌘{spaces.indexOf(w) + 1})" aria-label={nm(w.name)} aria-current={w.id === cur || undefined}>{@render wsIcon(w)}</button>
    {/each}
    <button type="button" class="ws add" onclick={newWs} title="{T('Новое пространство', 'New workspace')} (W)" aria-label={T("Новое пространство", "New workspace")}><Icon name="plus" size="16px" /></button>
    <span class="sp"></span>
    {#each spaces.filter((w) => w.kind) as w (w.id)}
      <button type="button" class="ws sys" class:on={w.id === cur} style:--t={w.tint} onclick={() => toWs(w.id)} title="{nm(w.name)} (⌘{spaces.indexOf(w) + 1})" aria-label={nm(w.name)} aria-current={w.id === cur || undefined}>
        {@render wsIcon(w, 17)}{#if count(w) && w.id !== cur}<i class="badge">{count(w)}</i>{/if}
      </button>
    {/each}
    <button type="button" class="ws sys" onclick={() => (cheat = true)} title={T("Шпаргалка по клавишам", "Keyboard cheat sheet")} aria-label={T("Шпаргалка по клавишам", "Keyboard cheat sheet")}><Icon name="command" size="16px" /></button>
  </nav>
  <aside class="list" style:--t={W.tint} aria-label={nm(W.name)}>
    <div class="lh">
      <span class="lh-i">{@render wsIcon(W, 20)}</span><b>{nm(W.name)}</b>
      <button type="button" class="ib sm" data-wkm-anchor onclick={(e) => popAt(wsItems(W), nm(W.name), e.currentTarget)} aria-label={T("Настройки пространства", "Workspace options")}><Icon name="dots-three-vertical" size="14px" /></button>
    </div>
    {#if W.kind === "shared"}<p class="note">{T("Сюда попадают ссылки, открытые из других программ, чтобы не мешать работе.", "Links opened from other apps land here, out of the way of your work.")}</p>{/if}
    {#if W.kind === "quick"}<p class="note">{T("Страницы из быстрого поиска (Q): посмотреть и забыть.", "Pages from Quick Search (Q): look and forget.")}</p>{/if}
    <button type="button" class="newp" onclick={() => openLazy(W.kind === "quick" ? "quick" : "open")}><Icon name="plus" size="14px" /><span>{T("Новая страница", "New page")}</span><kbd>␣</kbd></button>
    <div class="pages" role="list">
      {#each rows as r (r.t.id)}{@render row(r.t, r.depth)}{:else}<p class="none">{W.done.length ? T("Всё сделано.", "All done.") : T("Здесь пока пусто.", "Nothing here yet.")}</p>{/each}
    </div>
    {#if sB && !compact}
      <h4>{T("Сбоку", "Side")}</h4>
      <div class="pages" role="list">{@render row(sB, 0, true)}</div>
    {/if}
    <div class="foot">
      {#if W.snoozed.length}
        <button type="button" class="fh" onclick={() => (showZ = !showZ)} aria-expanded={showZ}><Icon name="clock" size="13px" />{T("Отложено", "Snoozed")}<i>{W.snoozed.length}</i></button>
        {#if showZ}{#each W.snoozed as g, i (i)}<div class="gone"><span><b>{g.title}</b><small>{g.label}</small></span><button type="button" onclick={() => wake(g)}>{T("Вернуть", "Wake")}</button></div>{/each}{/if}
      {/if}
      {#if W.done.length}
        <button type="button" class="fh" onclick={() => (showDone = !showDone)} aria-expanded={showDone}><Icon name="check-circle" size="13px" />{T("Сделано", "Done")}<i>{W.done.length}</i></button>
        {#if showDone}
          {#each W.done as g, i (i)}<div class="gone"><span><s>{g.title}</s></span><button type="button" onclick={() => undo(i)}>{T("Вернуть", "Undo")}</button></div>{/each}
          <button type="button" class="clr" onclick={() => { W.done = []; showDone = false; }}>{T("Очистить список", "Clear the list")}</button>
        {/if}
      {/if}
    </div>
  </aside>
{/snippet}

{#snippet empty()}
  <div class="empty" style:--t={W.tint}>
    <span class="big">{@render wsIcon(W, 44)}</span>
    <h2>{W.done.length ? T("Всё сделано", "All done") : nm(W.name)}</h2>
    <p>{compact ? T("Найдите страницу или задайте вопрос.", "Find a page or ask a question.") : T("Нажмите пробел, чтобы найти страницу или задать вопрос.", "Press space to find a page or ask a question.")}</p>
    <button type="button" onclick={() => openLazy(W.kind === "quick" ? "quick" : "open")}><Icon name="magnifying-glass" size="15px" />Lazy Search{#if !compact}<kbd>␣</kbd>{/if}</button>
  </div>
{/snippet}

{#snippet pane(t: Tab)}
  <div class="sheet" class:act={inSplit && t === sim.tab}>
    {#if t === sim.tab}
      {#if t.busy}<i class="prog" style:width="{Math.round((t.progress || .05) * 100)}%"></i>{/if}
      {#if isNew(t)}{@render empty()}{:else}<Viewport {sim} ua="modern" />{/if}
    {:else}
      <AiPageView {sim} page={t.page} onfocus={() => pick(t)} onlink={(u) => { pick(t); sim.go(u); }} />
    {/if}
  </div>
{/snippet}

<div class="sg" class:compact class:focus data-dark={sim.dark} bind:this={root} style:--t={W.tint}>
  <div class="win" class:min={win.min} class:full={win.full}>
    {#if focus}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="hot" onpointerenter={() => (reveal = true)} onpointerleave={() => (reveal = false)}>
        <button type="button" class="fx" class:on={reveal || compact} onclick={toggleFocus}><Icon name="corners-in" size="14px" />{T("Выйти из фокуса", "Leave Focus")}{#if !compact}<kbd>F</kbd>{/if}</button>
      </div>
    {:else}
      <div class="top">
        {#if !compact}<WkLights {sim} {win} size={12} />{/if}
        <button type="button" class="ib" onclick={() => (compact ? (drawer = !drawer) : (side = !side))} aria-pressed={compact ? drawer : side} aria-label={T("Боковая панель", "Sidebar")} title={T("Боковая панель", "Sidebar")}><Icon name="sidebar" size="16px" /></button>
        {#if !compact}
          <button type="button" class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")} title={T("Назад", "Back")}><Icon name="caret-left" size="15px" /></button>
          <button type="button" class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")} title={T("Вперёд", "Forward")}><Icon name="caret-right" size="15px" /></button>
        {/if}
        <button type="button" class="addr" onclick={() => openLazy("replace", fresh ? "" : sim.displayUrl(false))} aria-label="{T('Адрес', 'Address')}: {fresh ? '' : sim.displayUrl(false)}">
          {#if fresh}<Icon name="magnifying-glass" size="13px" /><span class="ph">{T("Поиск или вопрос", "Search or ask")}</span>
          {:else}{@render favicon(sim.url, sim.tab?.title)}<span class="h">{host}</span><span class="p">{path}</span>{/if}
          {#if sim.tab?.busy}<i class="aprog" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}
        </button>
        {#if !fresh}<button type="button" class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} size="15px" /></button>{/if}
        <button type="button" class="ib" class:lit={!!airis} onclick={() => (airis ? (airis = null) : openAiris(""))} aria-pressed={!!airis} aria-label="Airis" title="Airis"><Icon name="sparkle" size="16px" /></button>
        {#if !compact}
          <button type="button" class="ib" class:lit={!!split} onclick={toggleSplit} aria-pressed={!!split} aria-label={T("Разделить экран", "Split screen")} title="{T('Разделить экран', 'Split screen')} (⌘→)"><Icon name="square-half" size="16px" /></button>
          <button type="button" class="ib" onclick={toggleFocus} aria-label={T("Режим фокуса", "Focus mode")} title="{T('Режим фокуса', 'Focus mode')} (F)"><Icon name="corners-out" size="16px" /></button>
        {/if}
        <button type="button" class="ib srch" onclick={() => openLazy("open")} aria-label="Lazy Search" title="Lazy Search ({T('пробел', 'space')})"><Icon name="magnifying-glass" size="16px" /></button>
      </div>
    {/if}
    <div class="body">
      {#if !compact && side && !focus}{@render sidebar()}{/if}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <main class="stage" onclickcapture={stageClick}>
        {#if inSplit && sA && sB}{@render pane(sA)}{@render pane(sB)}{:else if sim.tab}{@render pane(sim.tab)}{/if}
        {#if finding}
          <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
            <Icon name="magnifying-glass" size="13px" /><input bind:this={findIn} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn((e.target as HTMLInputElement).value)} placeholder={T("Найти на странице", "Find on page")} aria-label={T("Найти на странице", "Find on page")} />
            <small>{sim.find?.q ? (sim.find.count ? `${sim.find.index + 1}/${sim.find.count}` : T("нет", "none")) : ""}</small>
            <button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="12px" /></button>
            <button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="12px" /></button>
            <button type="button" onclick={() => { finding = false; sim.find = null; }}>{T("Готово", "Done")}</button>
          </form>
        {/if}
      </main>
    </div>

    {#if compact && drawer}
      <button type="button" class="scrim" onclick={() => (drawer = false)} aria-label={T("Закрыть панель", "Close the sidebar")}></button>
      <div class="drawer">{@render sidebar()}</div>
    {/if}

    {#if lazy}
      <button type="button" class="scrim clear" onclick={() => (lazy = null)} aria-label={T("Закрыть поиск", "Close search")}></button>
      <div class="lazy" role="dialog" aria-label="Lazy Search">
        <div class="lz-in">
          <Icon name={lazy === "split" ? "square-half" : lazy === "sub" ? "tree-structure" : lazy === "quick" ? "lightning" : "magnifying-glass"} size="17px" />
          {#if MODES[lazy]}<span class="mode">{MODES[lazy]}</span>{/if}
          <input bind:this={lazyIn} bind:value={lq} oninput={() => (lsel = 0)} onkeydown={lazyKey} placeholder={T("Найдите или спросите...", "Search or ask a question...")} aria-label={T("Найдите или спросите", "Search or ask a question")} autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="sg-hits" />
          <button type="button" class="ib sm" onclick={() => (lazy = null)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="13px" /></button>
        </div>
        <div class="lz-r" id="sg-hits" role="listbox">
          {#each hits as s (s.head)}
            <h5>{s.head}</h5>
            {#each s.items as h (h.id)}
              {@const i = flat.indexOf(h)}
              <div class="lr" class:on={i === lsel} role="option" aria-selected={i === lsel} tabindex="-1" onpointerenter={() => (lsel = i)}>
                <button type="button" class="lr-m" onclick={() => act(h)}>
                  {#if h.kind === "ws" && h.w}<span class="li">{@render wsIcon(h.w, 15)}</span>{:else if h.icon}<span class="li"><Icon name={h.icon} size="15px" /></span>{:else}{@render favicon(h.t ? urlOf(h.t) : h.url ?? "", h.label)}{/if}
                  <span class="lt">{h.label}</span>{#if h.sub}<small>{h.sub}</small>{/if}
                </button>
                {#if i === lsel && openable(h) && lazy === "open"}
                  <button type="button" class="lk" onclick={() => act(h, "replace")} title={T("Открыть вместо текущей", "Open in place of the current page")}>⌥ {T("Заменить", "Replace")}</button>
                  {#if !compact}<button type="button" class="lk" onclick={() => act(h, "split")} title={T("Открыть сбоку", "Open on the side")}>⇧ {T("Рядом", "Split")}</button>{/if}
                {/if}
              </div>
            {/each}
          {:else}
            <p class="none">{T("Начните печатать: страницы, пространства, команды, история и поиск.", "Start typing: pages, workspaces, commands, history and the web.")}</p>
          {/each}
        </div>
        {#if !compact}<div class="lz-f"><span><kbd>↵</kbd> {T("Открыть", "Open")}</span><span><kbd>⌥ ↵</kbd> {T("Заменить", "Replace")}</span><span><kbd>⇧ ↵</kbd> {T("Разделить экран", "Split Screen")}</span><span><kbd>↑↓</kbd></span></div>{/if}
      </div>
    {/if}

    {#if airis}
      <div class="airis" role="dialog" aria-label="Airis">
        <div class="ai-h"><Icon name="sparkle" size="16px" /><b>Airis</b><span class="sp"></span><button type="button" class="ib sm" onclick={() => (airis = null)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="13px" /></button></div>
        <div class="ai-b">
          {#if airis.q}
            <p class="q">{airis.q}</p>
            <ul>{#each airis.a as s, i (i)}<li>{s}</li>{/each}</ul>
          {:else}
            <p class="dim">{T("Спросите что-нибудь об открытой странице.", "Ask anything about the open page.")}</p>
            <button type="button" class="chip" onclick={() => ask(T("О чём эта страница?", "What is this page about?"))}>{T("О чём эта страница?", "What is this page about?")}</button>
          {/if}
          <p class="dim small">{T("Здесь Airis работает без сети и ничего не придумывает: отвечает предложениями с самой страницы.", "Here Airis works offline and makes nothing up: it answers with sentences from the page itself.")}</p>
        </div>
        <form class="ai-f" onsubmit={(e) => { e.preventDefault(); ask(aq); }}><input bind:value={aq} placeholder={T("Вопрос о странице", "Ask about this page")} aria-label={T("Вопрос о странице", "Ask about this page")} /><button type="submit" class="ib sm" aria-label={T("Спросить", "Ask")} disabled={!aq.trim()}><Icon name="arrow-right" size="14px" /></button></form>
      </div>
    {/if}

    {#if cheat}
      <button type="button" class="scrim" onclick={() => (cheat = false)} aria-label={T("Закрыть", "Close")}></button>
      <div class="cheat" role="dialog" aria-label={T("Шпаргалка по клавишам", "Keyboard cheat sheet")}>
        <div class="ai-h"><Icon name="command" size="16px" /><b>{T("Одна клавиша, без Cmd", "One key, no Cmd")}</b><span class="sp"></span><button type="button" class="ib sm" onclick={() => (cheat = false)} aria-label={T("Закрыть", "Close")}><Icon name="x" size="13px" /></button></div>
        <dl>
          {#each [["␣", "Lazy Search", "Lazy Search"], ["D", "Страница сделана", "Mark page done"], ["Z", "Вернуть сделанную", "Undo done"], ["L", "Запереть страницу", "Lock page"], ["H", "Отложить", "Snooze"], ["M", "Перенести в пространство", "Move to workspace"], ["W", "Новое пространство", "New workspace"], ["Q", "Быстрый поиск", "Quick Search"], ["F", "Режим фокуса", "Focus mode"], ["⌘1...9", "Пространство по номеру", "Workspace by number"], ["⌘→", "Разделить экран", "Split screen"], ["⌘ + клик", "Ссылка как подстраница", "Link as a subpage"]] as [k, r, e] (k)}
            <dt><kbd>{k === "⌘ + клик" ? T(k, "⌘ + click") : k}</kbd></dt><dd>{T(r, e)}</dd>
          {/each}
        </dl>
      </div>
    {/if}

    {#if menu}<WkMenu items={menu.items} variant="mac" style={menu.style} label={menu.label} onclose={() => (menu = null)} />{/if}
    {#if toast}<div class="toast" role="status"><span>{toast.text}</span>{#if toast.undo}<button type="button" onclick={() => undo()}>{T("Вернуть", "Undo")}{#if !compact}<kbd>Z</kbd>{/if}</button>{/if}</div>{/if}
    <Dialog {sim} variant="mac" />
  </div>
  {#if !compact}<WkDockTile {sim} {b} {win} />{/if}
</div>

<style>
  .sg { --bg: #fbf7f3; --tool: #f4ede6; --acc: #f2766b; --ink: #2b2622; --dim: #8c817a; --line: rgba(43, 38, 34, .1); --hov: rgba(43, 38, 34, .06); --sheet: #fff; --panel: #fffdfb;
    position: relative; width: 100%; height: 100%; color: var(--ink); font: 13px/1.3 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; text-align: left; }
  .sg[data-dark="true"] { --bg: #1f1c1a; --tool: #2a2623; --ink: #f1e9e2; --dim: #a3978e; --line: rgba(255, 255, 255, .09); --hov: rgba(255, 255, 255, .07); --sheet: #161412; --panel: #2a2623; }
  .sg button { font: inherit; color: inherit; }
  .win { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px; background: var(--bg); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35), 0 24px 60px -18px rgba(0, 0, 0, .5); transition: transform .32s cubic-bezier(.3, .9, .3, 1), opacity .25s; transform-origin: 50% 100%; }
  .win.min { transform: translateY(60%) scale(.08); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 900; border-radius: 0; }
  .compact .win { border-radius: 0; box-shadow: none; }
  kbd { display: inline-block; min-width: 16px; padding: 0 4px; border-radius: 4px; background: var(--hov); border: .5px solid var(--line); color: var(--dim); font: 500 10.5px/16px -apple-system, BlinkMacSystemFont, system-ui, sans-serif; text-align: center; }
  .sp { flex: 1; }
  .ib { width: 30px; height: 28px; flex: none; display: grid; place-items: center; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--ink); cursor: default; }
  .ib:hover:not(:disabled) { background: var(--hov); } .ib:disabled { opacity: .35; } .ib.lit { background: color-mix(in srgb, var(--acc) 18%, transparent); color: var(--acc); } .ib.sm { width: 26px; height: 24px; }
  /* top bar */
  .top { flex: none; height: 40px; display: flex; align-items: center; gap: 2px; padding: 0 8px 0 12px; background: var(--tool); border-bottom: .5px solid var(--line); }
  .top :global(.lights) { margin-right: 10px; }
  .addr { position: relative; flex: 1; min-width: 0; max-width: 520px; height: 28px; margin: 0 auto; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; border: 0; border-radius: 14px; background: var(--hov); overflow: hidden; cursor: text; }
  .addr:hover { background: color-mix(in srgb, var(--ink) 10%, transparent); }
  .addr .h { font-weight: 600; white-space: nowrap; } .addr .p { min-width: 0; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .addr .ph { color: var(--dim); }
  .aprog { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--acc); transition: width .2s; }
  .fi { width: 16px; height: 16px; flex: none; display: grid; place-items: center; border-radius: 4px; background: var(--c); color: #fff; font: 700 9.5px/1 -apple-system, system-ui, sans-serif; }
  .emo { line-height: 1; font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  /* rail and list */
  .rail { flex: none; width: 52px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 0; background: var(--tool); border-right: .5px solid var(--line); }
  .ws { position: relative; width: 36px; height: 36px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 10px; background: color-mix(in srgb, var(--t) 16%, transparent); cursor: default; transition: transform .12s; }
  .ws:hover { transform: scale(1.06); } .ws.on { background: color-mix(in srgb, var(--t) 34%, transparent); box-shadow: 0 0 0 2px var(--t); }
  .ws.add, .ws.sys:not(.on) { background: none; color: var(--dim); } .ws.add:hover, .ws.sys:hover { background: var(--hov); color: var(--ink); }
  .badge { position: absolute; right: -2px; top: -2px; min-width: 15px; height: 15px; padding: 0 3px; border-radius: 8px; background: var(--acc); color: #fff; font: 700 9.5px/15px -apple-system, system-ui, sans-serif; font-style: normal; }
  .list { flex: none; width: 250px; min-height: 0; display: flex; flex-direction: column; padding: 12px 8px 8px; background: var(--bg); border-right: .5px solid var(--line); overflow-y: auto; }
  .lh { display: flex; align-items: center; gap: 8px; padding: 0 4px 8px; } .lh b { flex: 1; min-width: 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lh-i { display: grid; color: var(--t); }
  .note { margin: -2px 6px 8px; color: var(--dim); font-size: 11.5px; }
  .newp { display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 8px; border: 0; border-radius: 7px; background: none; color: var(--dim); cursor: default; } .newp span { flex: 1; text-align: left; } .newp:hover { background: var(--hov); color: var(--ink); }
  .pages { display: grid; gap: 1px; }
  .pg { position: relative; display: flex; align-items: center; min-height: 30px; padding-left: calc(var(--d) * 16px); border-radius: 7px; }
  .pg:hover { background: var(--hov); } .pg.on { background: color-mix(in srgb, var(--t) 26%, var(--sheet)); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
  .pg-m { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 4px 4px 8px; border: 0; background: none; text-align: left; cursor: default; }
  .pt { min-width: 0; display: grid; } .pt span, .pt small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pt small { color: var(--dim); font-size: 11px; }
  .pa { width: 24px; height: 24px; flex: none; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--dim); opacity: 0; cursor: default; }
  .pg:hover .pa, .pg.on .pa, .pg:focus-within .pa, .pa.show, .compact .pa { opacity: 1; } .pa:hover { background: var(--hov); color: var(--ink); } .pa.show { color: var(--ink); } .pa.tick:hover { color: #fff; background: var(--acc); }
  .pg.lk .pa.show { color: var(--acc); }
  .spin { width: 14px; height: 14px; margin: 1px; flex: none; border-radius: 50%; border: 2px solid var(--line); border-top-color: var(--acc); animation: sp .8s linear infinite; } @keyframes sp { to { transform: rotate(360deg); } }
  .none { margin: 8px; color: var(--dim); font-size: 12px; }
  .list h4 { margin: 14px 8px 4px; color: var(--dim); font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
  .foot { margin-top: auto; padding-top: 10px; display: grid; gap: 2px; }
  .fh { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 8px; border: 0; border-radius: 7px; background: none; color: var(--dim); font-size: 12px !important; cursor: default; } .fh:hover { background: var(--hov); } .fh i { margin-left: auto; font-style: normal; }
  .gone { display: flex; align-items: center; gap: 6px; padding: 2px 4px 2px 28px; font-size: 12px; } .gone span { flex: 1; min-width: 0; display: grid; } .gone b, .gone s { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dim); } .gone small { color: var(--dim); font-size: 10.5px; }
  .gone button, .clr { flex: none; min-height: 24px; padding: 0 8px; border: 0; border-radius: 6px; background: var(--hov); font-size: 11.5px !important; cursor: default; } .gone button:hover, .clr:hover { background: color-mix(in srgb, var(--acc) 22%, transparent); }
  .clr { justify-self: start; margin: 4px 0 0 28px; color: var(--dim) !important; }
  /* the page */
  .stage { position: relative; flex: 1; min-width: 0; display: flex; gap: 8px; padding: 8px; background: color-mix(in srgb, var(--t) 22%, var(--bg)); }
  .sheet { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: 10px; background: var(--sheet); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 .5px var(--line); }
  .sheet.act { box-shadow: 0 0 0 2px var(--t), 0 1px 3px rgba(0, 0, 0, .12); }
  .sheet > :global(*:not(.prog)) { flex: 1; min-height: 0; }
  .prog { position: absolute; left: 0; top: 0; z-index: 3; height: 2px; background: var(--acc); transition: width .2s; }
  .focus .stage { padding: 0; } .focus .sheet { border-radius: 0; }
  .hot { position: absolute; left: 0; right: 0; top: 0; z-index: 20; height: 34px; display: flex; justify-content: center; align-items: flex-start; padding-top: 6px; }
  .fx { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border: 0; border-radius: 13px; background: var(--panel); box-shadow: 0 4px 14px rgba(0, 0, 0, .18), 0 0 0 .5px var(--line); opacity: .0; transition: opacity .15s; cursor: default; } .fx.on, .fx:focus-visible { opacity: 1; }
  .empty { margin: auto; display: grid; justify-items: center; gap: 8px; padding: 24px; text-align: center; }
  .empty .big { width: 84px; height: 84px; display: grid; place-items: center; border-radius: 22px; background: color-mix(in srgb, var(--t) 22%, transparent); color: var(--t); }
  .empty h2 { margin: 6px 0 0; font-size: 22px; } .empty p { margin: 0; max-width: 320px; color: var(--dim); }
  .empty button { display: flex; align-items: center; gap: 8px; min-height: 34px; margin-top: 6px; padding: 0 14px; border: 0; border-radius: 17px; background: var(--acc); color: #fff !important; font-weight: 600 !important; cursor: default; } .empty button kbd { background: rgba(255, 255, 255, .25); color: #fff; border: 0; }
  .find { position: absolute; right: 18px; top: 14px; z-index: 6; display: flex; align-items: center; gap: 4px; padding: 4px 6px 4px 10px; border-radius: 9px; background: var(--panel); box-shadow: 0 6px 20px rgba(0, 0, 0, .18), 0 0 0 .5px var(--line); }
  .find input { width: 160px; height: 24px; border: 0; background: none; color: var(--ink); font: inherit; outline: 0; } .find small { color: var(--dim); min-width: 28px; }
  .find button { min-width: 24px; height: 24px; padding: 0 6px; border: 0; border-radius: 6px; background: var(--hov); display: grid; place-items: center; }
  /* Lazy Search, Airis, cheat sheet */
  .scrim { position: absolute; inset: 0; z-index: 30; border: 0; background: rgba(0, 0, 0, .25); cursor: default; } .scrim.clear { background: rgba(0, 0, 0, .08); }
  .lazy { position: absolute; left: 50%; top: 13%; z-index: 31; width: min(620px, calc(100% - 24px)); transform: translateX(-50%); display: flex; flex-direction: column; max-height: 72%; border-radius: 14px; background: var(--panel); box-shadow: 0 24px 60px -10px rgba(0, 0, 0, .4), 0 0 0 .5px var(--line); overflow: hidden; animation: lz .16s ease-out; } @keyframes lz { from { opacity: 0; transform: translate(-50%, -8px) scale(.98); } }
  .lz-in { display: flex; align-items: center; gap: 10px; padding: 0 10px 0 16px; border-bottom: .5px solid var(--line); color: var(--dim); }
  .lz-in input { flex: 1; min-width: 0; height: 50px; border: 0; background: none; color: var(--ink); font: 400 18px/1 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; outline: 0; }
  .mode { flex: none; padding: 2px 8px; border-radius: 10px; background: color-mix(in srgb, var(--acc) 18%, transparent); color: var(--acc); font-size: 11.5px; font-weight: 600; }
  .lz-r { overflow-y: auto; padding: 4px 6px 8px; } .lz-r h5 { margin: 10px 10px 4px; color: var(--dim); font-size: 11px; font-weight: 600; }
  .lr { display: flex; align-items: center; gap: 4px; padding-right: 6px; border-radius: 8px; } .lr.on { background: color-mix(in srgb, var(--acc) 16%, transparent); }
  .lr-m { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 10px; border: 0; background: none; text-align: left; cursor: default; }
  .li { width: 18px; display: grid; place-items: center; color: var(--dim); } .lt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lr-m small { flex: none; margin-left: auto; color: var(--dim); font-size: 11.5px; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lk { flex: none; min-height: 26px; padding: 0 8px; border: 0; border-radius: 6px; background: var(--panel); box-shadow: 0 0 0 .5px var(--line); font-size: 11.5px !important; cursor: default; } .lk:hover { background: var(--acc); color: #fff !important; }
  .lz-f { display: flex; gap: 14px; padding: 8px 16px; border-top: .5px solid var(--line); color: var(--dim); font-size: 11.5px; }
  .airis { position: absolute; right: 14px; top: 50px; bottom: 14px; z-index: 25; width: 320px; display: flex; flex-direction: column; border-radius: 12px; background: var(--panel); box-shadow: 0 18px 50px -12px rgba(0, 0, 0, .35), 0 0 0 .5px var(--line); overflow: hidden; }
  .ai-h { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 14px; border-bottom: .5px solid var(--line); color: var(--acc); } .ai-h b { color: var(--ink); }
  .ai-b { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 14px; } .ai-b .q { margin: 0 0 10px auto; width: fit-content; max-width: 90%; padding: 8px 12px; border-radius: 14px 14px 4px 14px; background: var(--acc); color: #fff; }
  .ai-b ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; line-height: 1.45; } .dim { color: var(--dim); } .small { font-size: 11.5px; margin-top: 14px; }
  .chip { min-height: 30px; padding: 0 12px; border: 0; border-radius: 15px; background: var(--hov); cursor: default; } .chip:hover { background: color-mix(in srgb, var(--acc) 20%, transparent); }
  .ai-f { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 14px; border-top: .5px solid var(--line); } .ai-f input { flex: 1; min-width: 0; height: 30px; border: 0; background: none; color: var(--ink); font: inherit; outline: 0; }
  .cheat { position: absolute; left: 50%; top: 50%; z-index: 31; width: min(420px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto; transform: translate(-50%, -50%); border-radius: 14px; background: var(--panel); box-shadow: 0 24px 60px -10px rgba(0, 0, 0, .4), 0 0 0 .5px var(--line); }
  .cheat dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; margin: 0; padding: 14px 16px 16px; } .cheat dt { text-align: right; } .cheat dd { margin: 0; }
  .toast { position: absolute; left: 50%; bottom: 18px; z-index: 40; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: calc(100% - 24px); padding: 8px 8px 8px 14px; border-radius: 10px; background: rgba(30, 27, 25, .92); color: #fff; box-shadow: 0 8px 24px rgba(0, 0, 0, .3); }
  .toast span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .toast button { flex: none; display: flex; align-items: center; gap: 6px; min-height: 26px; padding: 0 10px; border: 0; border-radius: 6px; background: rgba(255, 255, 255, .16); color: #fff !important; cursor: default; } .toast kbd { background: rgba(255, 255, 255, .2); color: #fff; border: 0; }
  .sg :global(.wkm) { z-index: 50; }
  /* phones: the sidebar becomes a drawer */
  .compact { font-size: 15px; }
  .compact .top { height: 50px; gap: 4px; padding: 0 6px; } .compact .ib { width: 40px; height: 40px; } .compact .ib.sm { width: 36px; height: 36px; }
  .compact .addr { height: 36px; border-radius: 18px; } .compact .stage { padding: 6px; }
  .compact .drawer { position: absolute; left: 0; top: 0; bottom: 0; z-index: 32; width: min(330px, 88%); display: flex; background: var(--bg); box-shadow: 8px 0 30px rgba(0, 0, 0, .25); animation: dr .18s ease-out; } @keyframes dr { from { transform: translateX(-100%); } }
  .compact .rail { width: 56px; } .compact .ws { width: 42px; height: 42px; } .compact .list { flex: 1; width: auto; min-width: 0; }
  .compact .pg-m, .compact .pg { min-height: 44px; } .compact .pa { width: 36px; height: 36px; } .compact .newp, .compact .fh { min-height: 40px; } .compact .gone button, .compact .clr { min-height: 34px; }
  .compact .lazy { top: 8px; max-height: calc(100% - 16px); } .compact .lr-m { min-height: 46px; } .compact .lk { min-height: 36px; }
  .compact .airis { left: 8px; right: 8px; top: auto; bottom: 8px; width: auto; height: 62%; }
  .compact .find { left: 10px; right: 10px; } .compact .find input { width: auto; flex: 1; min-width: 0; } .compact .find button { min-width: 36px; height: 36px; }
  .compact .fx { opacity: 1; height: 36px; border-radius: 18px; } .compact .hot { height: 50px; }
  .compact .chip { min-height: 40px; } .compact .ai-f input { height: 40px; } .compact .toast button { min-height: 36px; }
</style>
