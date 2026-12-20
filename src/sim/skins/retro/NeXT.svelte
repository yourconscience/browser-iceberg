<!--
  WorldWideWeb on NeXTSTEP, 1991: the first browser, which was also an editor. The application's
  menu hangs in the top left corner (NeXT vertical menus, submenus stay attached), every document
  is its own window with the scroller on the left and a resize bar at the bottom. Pages are
  editable; links open on double click, in a new window. You can save edited pages, mark a place
  and link selected text to it (Links menu), restyle paragraphs (Style menu) and find and replace.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import { printPage, savePage } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import RWin from "./parts/RWin.svelte";
  import { os, dragBy, resizeBy, type Rect } from "./os.svelte";
  import { NX } from "./glyphs";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();

  const en = (ru: string, e: string) => sim.t(ru, e);

  // ---------- preferences kept between visits ----------
  // svelte-ignore state_referenced_locally
  let prefs = $state(sim.getState("prefs", { home: "w3.ice/", newWindow: true, underline: true }));
  // svelte-ignore state_referenced_locally
  sim.start = prefs.home;
  // svelte-ignore state_referenced_locally
  sim.homeUrl = prefs.home;
  function savePrefs() { sim.setState("prefs", $state.snapshot(prefs)); sim.homeUrl = prefs.home; }

  /** Saved documents: the edited HTML of an address, shown instead of the network copy. */
  // svelte-ignore state_referenced_locally
  let docs = $state<Record<string, { title: string; html: string }>>(sim.getState("docs", {}));
  const mine = new WeakSet<object>();

  // ---------- windows: one per tab ----------
  let host: HTMLDivElement;
  let geo = $state<Record<number, Rect>>({});
  let order = $state<number[]>([]);
  let mini = $state<number[]>([]);
  let dirty = $state<number[]>([]);
  let noWindows = $state(false);
  /** Hyperlinks of each loaded page, for Navigate > Next and Previous. */
  let links = $state<Record<string, string[]>>({});
  let marked = $state<string | null>(null);
  let clip = $state("");
  let pendingNew = $state<number | null>(null);
  let untitled = 0;

  const W = $derived(compact ? 0 : 1048);
  function geoOf(id: number): Rect {
    if (!geo[id]) {
      const n = Object.keys(geo).length;
      geo[id] = { x: 178 + (n % 7) * 28, y: 26 + (n % 7) * 30, w: 700, h: 730 };
    }
    return geo[id];
  }
  $effect(() => {
    for (const t of sim.tabs) {
      geoOf(t.id);
      if (!order.includes(t.id)) order = [...order, t.id];
    }
  });
  $effect(() => { const id = sim.tab?.id; if (id && order[order.length - 1] !== id) order = [...order.filter((x) => x !== id), id]; });
  const stack = $derived(order.map((id) => sim.tabs.findIndex((t) => t.id === id)).filter((i) => i >= 0));
  const isDirty = (id: number) => dirty.includes(id);
  const key = $derived(os.active === "app" && !noWindows && !!sim.tab && !mini.includes(sim.tab.id));

  // Saved copies replace the network copy; links of every page are remembered.
  $effect(() => {
    const t = sim.tab, p = sim.page, url = sim.url;
    if (!t || !p || t.busy || mine.has(p)) return;
    const d = docs[url];
    if (d && p.html !== d.html) {
      const np: Page = { ...p, title: d.title, html: d.html };
      mine.add(np);
      t.page = np; t.title = d.title;
      return;
    }
    const hrefs = [...p.html.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => normalize(m[1]) ?? m[1]);
    links[url] = hrefs;
  });
  // A new file: an empty page in a new window.
  $effect(() => {
    const t = sim.tabs.find((x) => x.id === pendingNew);
    if (!t || t.busy || !t.page) return;
    untitled++;
    const title = `UNTITLED${untitled > 1 ? untitled : ""}`;
    const np: Page = { title, kind: "page", html: `<h1>${title}</h1><p>${en("Пишите здесь.", "Type here.")}</p>` };
    mine.add(np);
    t.page = np; t.title = title;
    pendingNew = null;
    if (!dirty.includes(t.id)) dirty = [...dirty, t.id];
  });

  function keyRoot(): HTMLElement | null { return host?.querySelector(".win.key .vp .pr") ?? null; }
  /** Keep the edits of the key window before another window becomes key. */
  function keep() {
    const root = keyRoot(), t = sim.tab;
    if (!root || !t?.page || !isDirty(t.id)) return;
    const np: Page = { ...t.page, html: root.innerHTML };
    mine.add(np);
    t.page = np;
  }
  function focusWin(i: number) {
    os.active = "app";
    if (i === sim.ti) return;
    keep();
    sim.switchTab(i);
  }
  function openWin(url: string, from = sim.ti) {
    keep();
    if (noWindows) { noWindows = false; sim.go(url); return; }
    const g = geo[sim.tabs[from]?.id];
    sim.duplicateTab(from);
    if (g) geo[sim.tab.id] = { x: Math.min(g.x + 28, W - 300), y: Math.min(g.y + 30, 500), w: g.w, h: g.h };
    sim.go(url);
  }
  function follow(href: string) {
    if (/^https?:/.test(href)) { window.open(href, "_blank", "noopener"); return; }
    if (prefs.newWindow && !compact) openWin(href); else sim.go(href);
  }
  function ondblclickcapture(e: MouseEvent) {
    const a = (e.target as Element).closest?.("a[href]");
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    follow(a.getAttribute("href")!);
  }
  function oninput() { const id = sim.tab?.id; if (id && !isDirty(id)) dirty = [...dirty, id]; }

  // ---------- saving ----------
  function saveDoc(i = sim.ti, as?: string) {
    const t = sim.tabs[i];
    if (!t?.page) return;
    if (i === sim.ti) keep();
    const url = as ?? t.h[t.i];
    const d = { title: t.title || t.page.title, html: t.page.html };
    docs = { ...docs, [url]: d };
    sim.setState("docs", $state.snapshot(docs));
    dirty = dirty.filter((x) => x !== t.id);
    sim.sound("done");
  }
  function saveAll() { sim.tabs.forEach((t, i) => { if (isDirty(t.id)) saveDoc(i); }); }
  function saveAs() {
    const base = (sim.tab?.title || "page").toLowerCase().replace(/[^a-z0-9а-яё]+/gi, "-").replace(/^-|-$/g, "") || "page";
    sim.prompt(en("Сохранить по адресу:", "Save to address:"), `w3.ice/~you/${base}.html`, (v) => {
      const u = normalize(v);
      if (!u) return;
      saveDoc(sim.ti, u);
      const t = sim.tab;
      t.h = [...t.h.slice(0, t.i + 1), u]; t.i = t.h.length - 1;
    }, { title: "Save" });
  }
  function closeWin(i = sim.ti) {
    const t = sim.tabs[i];
    if (!t) return;
    const go = () => {
      dirty = dirty.filter((x) => x !== t.id);
      mini = mini.filter((x) => x !== t.id);
      if (sim.tabs.length === 1) { noWindows = true; return; }
      sim.closeTab(i);
    };
    if (isDirty(t.id)) {
      sim.dialog = {
        title: "Close", icon: "warn", text: en(`Сохранить изменения в «${t.title}»?`, `Save changes to "${t.title}"?`),
        buttons: [
          { label: en("Сохранить", "Save"), primary: true, act: () => { saveDoc(i); go(); } },
          { label: en("Не сохранять", "Don't Save"), act: go },
          { label: en("Отмена", "Cancel") },
        ],
      };
    } else go();
  }
  function miniaturize(i = sim.ti) {
    const t = sim.tabs[i];
    if (!t || mini.includes(t.id)) return;
    if (i === sim.ti) keep();
    mini = [...mini, t.id];
    const other = stack.slice().reverse().find((j) => !mini.includes(sim.tabs[j].id));
    if (other !== undefined) sim.switchTab(other);
  }
  function deminiaturize(id: number) {
    mini = mini.filter((x) => x !== id);
    const i = sim.tabs.findIndex((t) => t.id === id);
    if (i >= 0) focusWin(i);
  }
  function quit() {
    if (dirty.length) {
      sim.dialog = {
        title: "Quit", icon: "warn", text: en("Есть несохранённые документы. Выйти всё равно?", "There are edited windows. Quit anyway?"),
        buttons: [{ label: en("Сохранить все", "Save All"), primary: true, act: () => { saveAll(); sim.exit(); } }, { label: en("Выйти", "Quit Anyway"), act: () => sim.exit() }, { label: en("Отмена", "Cancel") }],
      };
    } else sim.exit();
  }
  function newFile() {
    keep();
    if (noWindows || !sim.tab?.page) { noWindows = false; sim.go("about:blank"); } else sim.newTab("about:blank");
    pendingNew = sim.tab.id;
    const g = geo[sim.tab.id];
    if (g) { g.x = Math.min(W - 660, g.x + 40); }
  }
  function openAddress() {
    sim.prompt(en("Адрес документа:", "Document address:"), sim.displayUrl(false) || "http://", (v) => { if (v.trim()) openWin(v); }, { title: en("Открыть", "Open") });
  }
  function arrange() {
    stack.forEach((i, n) => { const g = geoOf(sim.tabs[i].id); g.x = 178 + n * 28; g.y = 26 + n * 30; g.w = 700; g.h = 730; });
    mini = [];
  }

  // ---------- editing ----------
  function sel(): Range | null {
    const s = getSelection(), root = keyRoot();
    if (!s || !s.rangeCount || !root) return null;
    const r = s.getRangeAt(0);
    return root.contains(r.commonAncestorContainer) ? r : null;
  }
  const exec = (cmd: string, v?: string) => { keyRoot()?.focus(); document.execCommand(cmd, false, v); oninput(); };
  function copy(cut = false) {
    const r = sel();
    const text = r?.toString() ?? "";
    if (!text) return;
    clip = text;
    navigator.clipboard?.writeText(text).catch(() => {});
    if (cut) exec("delete");
  }
  function paste() { if (clip) exec("insertText", clip); }
  function selectAll() {
    const root = keyRoot();
    if (!root) return;
    const r = document.createRange();
    r.selectNodeContents(root);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(r);
  }
  let zN = 0;
  function markSelection() {
    const r = sel();
    if (!r || r.collapsed) { needSel(); return; }
    const a = document.createElement("a");
    a.name = `z${Date.now().toString(36)}${zN++}`;
    try { r.surroundContents(a); } catch { a.append(r.extractContents()); r.insertNode(a); }
    marked = sim.url + "#" + a.name;
    oninput();
  }
  function linkTo(url: string | null) {
    const r = sel();
    if (!url) return;
    if (!r || r.collapsed) { needSel(); return; }
    exec("createLink", url.replace(/#.*$/, (h) => h));
  }
  function linkToNew() {
    const r = sel();
    if (!r || r.collapsed) { needSel(); return; }
    const saved = r.cloneRange();
    sim.prompt(en("Адрес нового документа:", "Address of the new document:"), "w3.ice/~you/new.html", (v) => {
      const u = normalize(v);
      if (!u) return;
      getSelection()?.removeAllRanges(); getSelection()?.addRange(saved);
      exec("createLink", u);
      docs = { ...docs, [u]: docs[u] ?? { title: v, html: `<h1>${v}</h1><p></p>` } };
      openWin(u);
    }, { title: "Link to New" });
  }
  function followSel() {
    const s = getSelection();
    const n = s?.anchorNode;
    const a = (n instanceof Element ? n : n?.parentElement)?.closest("a[href]");
    if (a && keyRoot()?.contains(a)) follow(a.getAttribute("href")!);
    else sim.alert(en("Курсор стоит не на ссылке. Поставьте его внутрь подчёркнутого текста.", "The selection is not on a link. Put the cursor inside underlined text."), { title: "Links", icon: "info" });
  }
  function needSel() { sim.alert(en("Сначала выделите текст в документе.", "Select some text in the document first."), { title: "Links", icon: "info" }); }
  let copiedStyle = $state<string | null>(null);
  function blockOf(): string {
    const n = getSelection()?.anchorNode;
    let e = n instanceof Element ? n : n?.parentElement;
    const root = keyRoot();
    while (e && e !== root) { if (/^(P|H[1-6]|ADDRESS|PRE|LI|DT|DD|DIV)$/.test(e.tagName)) return e.tagName.toLowerCase(); e = e.parentElement; }
    return "p";
  }
  const style = (tag: string) => () => { if (tag === "ul") exec("insertUnorderedList"); else exec("formatBlock", tag); };

  // ---------- navigation ----------
  const parent = $derived(sim.tab && sim.tab.i > 0 ? sim.tab.h[sim.tab.i - 1] : null);
  function sibling(d: 1 | -1) {
    if (!parent) return null;
    const l = links[parent];
    if (!l) return null;
    const i = l.indexOf(sim.url);
    const j = i + d;
    return i >= 0 && j >= 0 && j < l.length ? l[j] : null;
  }
  const nextLink = $derived(sibling(1));
  const prevLink = $derived(sibling(-1));
  function step(d: 1 | -1) { const u = d > 0 ? nextLink : prevLink; if (u) { sim.back(); sim.go(u); } }

  // ---------- find ----------
  let findQ = $state("");
  let replQ = $state("");
  function findGo(d: 1 | -1) {
    if (!findQ) return;
    if (sim.find?.q !== findQ) sim.findIn(findQ); else sim.findStep(d);
  }
  function ranges(): Range[] {
    const root = keyRoot(), q = findQ.toLowerCase();
    if (!root || !q) return [];
    const out: Range[] = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent!.toLowerCase();
      for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + q.length); out.push(r); }
    }
    return out;
  }
  function replace(all: boolean) {
    const rs = ranges();
    if (!rs.length) return;
    const list = all ? rs.reverse() : [rs[Math.min(sim.find?.index ?? 0, rs.length - 1)]];
    for (const r of list) { r.deleteContents(); r.insertNode(document.createTextNode(replQ)); }
    keyRoot()?.normalize();
    oninput();
    sim.findIn(findQ);
  }
  function enterSelection() { const t = getSelection()?.toString(); if (t) { findQ = t.trim(); panels.find = true; sim.findIn(findQ); } }
  function jumpToSelection() { const r = sel(); (r?.startContainer.parentElement ?? null)?.scrollIntoView({ block: "center" }); }

  // ---------- panels ----------
  let panels = $state({ info: false, prefs: false, nav: false, find: false, inspect: false, layout: false });
  const prect = $state<Record<string, Rect>>({
    info: { x: 300, y: 160, w: 380, h: 220 }, prefs: { x: 320, y: 200, w: 400, h: 260 }, nav: { x: 820, y: 60, w: 200, h: 200 },
    find: { x: 640, y: 420, w: 380, h: 170 }, inspect: { x: 800, y: 300, w: 240, h: 230 }, layout: { x: 360, y: 260, w: 330, h: 230 }, index: { x: 790, y: 6, w: 250, h: 112 },
  });
  let pz = $state<Record<string, number>>({});
  let ptop = 20;
  function showPanel(k: keyof typeof panels) { panels[k] = true; pz[k] = ++ptop; }
  // svelte-ignore state_referenced_locally
  let paper = $state(sim.getState("paper", { size: "A4", land: false }));
  let inspTitle = $state("");
  $effect(() => { if (panels.inspect) inspTitle = sim.tab?.title ?? ""; });
  function setTitle() {
    const t = sim.tab;
    if (!t?.page || !inspTitle.trim()) return;
    keep();
    const np: Page = { ...t.page, title: inspTitle.trim() };
    mine.add(np);
    t.page = np; t.title = np.title;
    oninput();
  }
  let idxQ = $state("");
  const isIndex = $derived(sim.url.startsWith("search.ice"));

  // ---------- menus ----------
  interface It { label: string; key?: string; sub?: string; act?: () => void; disabled?: boolean; checked?: boolean }
  const MAIN: It[] = [
    { label: "Info", sub: "Info" }, { label: "Navigate", sub: "Navigate" }, { label: "Document", sub: "Document" }, { label: "Edit", sub: "Edit" },
    { label: "Find", sub: "Find" }, { label: "Links", sub: "Links" }, { label: "Style", sub: "Style" },
    { label: "Print...", key: "p", act: () => printPage(sim) }, { label: "Page layout...", act: () => showPanel("layout") },
    { label: "Windows", sub: "Windows" }, { label: "Services", sub: "Services" },
    { label: "Hide", key: "h", act: () => { os.hidden = true; openSub = null; } }, { label: "Quit", key: "q", act: quit },
  ];
  const subs = $derived<Record<string, It[]>>({
    Info: [
      { label: "Panel...", act: () => showPanel("info") },
      { label: "Help", key: "?", act: () => openWin("wiki.ice/www") },
      { label: "Preferences...", act: () => showPanel("prefs") },
    ],
    Navigate: [
      { label: "Back up", key: "^", act: () => sim.back(), disabled: !sim.canBack || noWindows },
      { label: "Previous", key: "<", act: () => step(-1), disabled: !prevLink },
      { label: "Next", key: ">", act: () => step(1), disabled: !nextLink },
      { label: "Home", act: () => { noWindows ? openWin(prefs.home) : sim.home(); } },
      { label: "Panel...", act: () => showPanel("nav") },
    ],
    Document: [
      { label: "Open given document address...", key: "o", act: openAddress },
      { label: "New file...", key: "n", act: newFile },
      { label: "Save", key: "s", act: () => saveDoc(), disabled: noWindows },
      { label: "Save all edited windows", key: "S", act: saveAll, disabled: !dirty.length },
      { label: "Save as...", act: saveAs, disabled: noWindows },
      { label: "Save a copy in...", act: () => savePage(sim), disabled: noWindows },
      { label: "Inspect...", key: "3", act: () => showPanel("inspect"), disabled: noWindows },
      { label: "Miniaturize", key: "m", act: () => miniaturize(), disabled: noWindows },
      { label: "Close all other windows", act: () => { keep(); const keepId = sim.tab.id; for (let i = sim.tabs.length - 1; i >= 0; i--) if (sim.tabs[i].id !== keepId) sim.closeTab(i); mini = []; }, disabled: sim.tabs.length < 2 },
      { label: "Close", key: "w", act: () => closeWin(), disabled: noWindows },
    ],
    Edit: [
      { label: "Undo", key: "z", act: () => exec("undo") },
      { label: "Cut", key: "x", act: () => copy(true) },
      { label: "Copy", key: "c", act: () => copy() },
      { label: "Paste", key: "v", act: paste, disabled: !clip },
      { label: "Select All", key: "a", act: selectAll },
    ],
    Find: [
      { label: "Find Panel...", key: "f", act: () => showPanel("find") },
      { label: "Find Next", key: "g", act: () => findGo(1), disabled: !findQ },
      { label: "Find Previous", key: "d", act: () => findGo(-1), disabled: !findQ },
      { label: "Enter Selection", key: "e", act: enterSelection },
      { label: "Jump to Selection", key: "j", act: jumpToSelection },
    ],
    Links: [
      { label: "Mark all", key: "M", act: () => (marked = sim.url) },
      { label: "Mark selection", act: markSelection },
      { label: "Link to marked", key: "L", act: () => linkTo(marked), disabled: !marked },
      { label: "Link to New", key: "N", act: linkToNew },
      { label: "Follow link", act: followSel },
      { label: "Unlink", act: () => exec("unlink") },
    ],
    Style: [
      { label: "Copy style", key: "1", act: () => (copiedStyle = blockOf()) },
      { label: "Apply style", key: "2", act: () => copiedStyle && style(copiedStyle)(), disabled: !copiedStyle },
      { label: "Normal", act: style("p") }, { label: "Heading 1", act: style("h1") }, { label: "Heading 2", act: style("h2") },
      { label: "Heading 3", act: style("h3") }, { label: "Heading 4", act: style("h4") }, { label: "Address", act: style("address") },
      { label: "List", act: style("ul") }, { label: "Glossary", act: style("dd") }, { label: "Example", act: style("pre") },
    ],
    Windows: [
      { label: "Arrange in Front", act: arrange, disabled: noWindows },
      { label: "Miniaturize Window", key: "m", act: () => miniaturize(), disabled: noWindows },
      { label: "Close Window", key: "w", act: () => closeWin(), disabled: noWindows },
      ...(noWindows ? [] : sim.tabs.map((t, i) => ({ label: (isDirty(t.id) ? "* " : "") + (t.title || "Connecting..."), checked: i === sim.ti && key, act: () => { mini = mini.filter((x) => x !== t.id); focusWin(i); } }))),
    ],
    Services: [
      { label: "Librarian: Search", act: () => { const q = getSelection()?.toString().trim(); if (q) openWin("search.ice/?q=" + encodeURIComponent(q)); else openWin("search.ice/"); } },
      { label: "Open Selection as Address", act: () => { const q = getSelection()?.toString().trim(); if (q) openWin(q); else openAddress(); } },
      { label: "Mail Document", act: () => sim.alert(en(`Документ «${sim.tab?.title}» поставлен в очередь почты.`, `"${sim.tab?.title}" was queued in Mail.`), { title: "Mail", icon: "info" }) },
    ],
  });

  let openSub = $state<string | null>(null);
  let subTop = $state(0);
  let menuOpen = $state(false);
  function main(it: It, e: MouseEvent) {
    sim.sound("click-retro");
    if (it.sub) {
      if (openSub === it.sub) { openSub = null; return; }
      openSub = it.sub;
      subTop = (e.currentTarget as HTMLElement).offsetTop - 23;
      return;
    }
    openSub = null;
    if (compact) menuOpen = false;
    it.act?.();
  }
  function run(it: It) {
    if (it.disabled) return;
    sim.sound("click-retro");
    if (compact) { menuOpen = false; openSub = null; }
    it.act?.();
  }

  // ---------- keys: Command (or Alt) + letter ----------
  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape" && (openSub || menuOpen)) { openSub = null; menuOpen = false; return true; }
    if (!(e.metaKey || e.altKey) || e.ctrlKey) return false;
    const k = e.key.length === 1 ? (e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase()) : "";
    if (!k) return false;
    for (const list of [MAIN, ...Object.values(subs)]) {
      const it = list.find((x) => x.key === k && !x.disabled && x.act);
      if (it) { it.act!(); return true; }
    }
    return false;
  };

  function classes() {
    const c = sim.caps;
    return ["pr", "ua-next", ...Object.keys(c).filter((k) => c[k]).map((k) => "f-" + k)].join(" ");
  }
  const titleOf = (i: number) => {
    const t = sim.tabs[i];
    return t.busy && !t.page ? "Connecting..." : t.title || "WorldWideWeb";
  };
</script>

<div class="nxs nx" class:compact class:hide={os.hidden} class:nounder={!prefs.underline} bind:this={host} data-active={os.active}>
  <!-- the application menu, top left -->
  {#if !os.hidden && os.active === "app"}
    {#if compact}
      <button class="nx-mbtn" aria-expanded={menuOpen} onclick={() => { menuOpen = !menuOpen; openSub = null; }}>WorldWideWeb <i>{menuOpen ? "▴" : "▾"}</i></button>
    {/if}
    {#if !compact || menuOpen}
      <div class="menus">
        <div class="menu main" role="menu" aria-label="WorldWideWeb">
          <div class="mt">WorldWideWeb</div>
          {#each MAIN as it (it.label)}
            <button class="mi" class:on={openSub === it.sub && !!it.sub} role="menuitem" onmousedown={(e) => e.preventDefault()} onclick={(e) => main(it, e)}>
              <span>{it.label}</span>
              {#if it.sub}<i class="arr" aria-hidden="true"></i>{:else if it.key}<kbd>{it.key}</kbd>{/if}
            </button>
          {/each}
        </div>
        {#if openSub}
          <div class="menu sub" role="menu" aria-label={openSub} style:top="{compact ? 0 : subTop}px">
            <div class="mt">{openSub}{#if compact}<button class="mt-x" aria-label="Close" onclick={() => (openSub = null)}>{@html NX.close}</button>{/if}</div>
            {#each subs[openSub] as it, j (openSub + j)}
              <button class="mi" role="menuitem" disabled={it.disabled} onmousedown={(e) => e.preventDefault()} onclick={() => run(it)}>
                <span>{it.checked ? "✓ " : ""}{it.label}</span>{#if it.key}<kbd>{it.key}</kbd>{/if}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/if}

  <!-- document windows -->
  {#if !noWindows && !os.hidden}
    {#each stack as i (sim.tabs[i].id)}
      {@const t = sim.tabs[i]}
      {@const g = geoOf(t.id)}
      {@const isKey = i === sim.ti}
      {#if !mini.includes(t.id) && (!compact || isKey)}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="win" class:key={isKey && key} class:main={isKey} style={compact ? "" : `left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px`}
          onpointerdown={() => focusWin(i)} role="document" aria-label={titleOf(i)}>
          <div class="tb" onpointerdown={(e) => { focusWin(i); if (!compact) dragBy(e, g); }}>
            <button class="tbb" aria-label="Miniaturize" onclick={(e) => { e.stopPropagation(); miniaturize(i); }}>{@html NX.mini}</button>
            <span class="tt">{titleOf(i)}</span>
            <button class="tbb" aria-label="Close" onclick={(e) => { e.stopPropagation(); closeWin(i); }}>{@html isDirty(t.id) ? NX.dirty : NX.close}</button>
          </div>
          <div class="body">
            {#if isKey}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div class="vpw" ondblclickcapture={ondblclickcapture} {oninput}>
                <Viewport {sim} ua="next" editable class="nx-sb nx-vp" />
              </div>
            {:else}
              <div class="vpw static nx-sb"><div class={classes()}>{@html t.page?.html ?? ""}</div></div>
            {/if}
          </div>
          {#if !compact}<!-- svelte-ignore a11y_no_static_element_interactions --><div class="rz" onpointerdown={(e) => resizeBy(e, g, { w: 260, h: 160 })}><i></i><i></i></div>{/if}
        </div>
      {/if}
    {/each}
  {/if}

  <!-- miniwindows along the bottom -->
  {#if !os.hidden && mini.length && !compact}
    <div class="minis">
      {#each mini as id (id)}
        {@const t = sim.tabs.find((x) => x.id === id)}
        {#if t}
          <button class="miniw" onclick={() => deminiaturize(id)} title={t.title}>
            <span class="mw-t"></span><span class="mw-p"><i></i><i></i><i></i></span><span class="mw-l">{t.title}</span>
          </button>
        {/if}
      {/each}
    </div>
  {/if}

  {#if !os.hidden}
    <!-- the index panel appears by itself when an index is the main window -->
    {#if isIndex && key && !compact}
      <RWin os="next" title="Search" rect={prect.index} z={60} dialog>
        <form class="pn" onsubmit={(e) => { e.preventDefault(); if (idxQ.trim()) sim.go("search.ice/?q=" + encodeURIComponent(idxQ.trim())); }}>
          <label class="row">Keywords: <input class="nx-field" bind:value={idxQ} spellcheck="false" /></label>
          <div class="btns"><button class="nx-btn def" type="submit">Search</button></div>
        </form>
      </RWin>
    {/if}
    {#if panels.info}
      <RWin os="next" title="Info" rect={prect.info} z={pz.info} {compact} onclose={() => (panels.info = false)} onfocus={() => (pz.info = ++ptop)}>
        <div class="pn info">
          <div class="info-h">
            <span class="appic" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#aaa" stroke="#000"/><ellipse cx="24" cy="24" rx="8" ry="19" fill="none" stroke="#000"/><path d="M5 24h38M8 14h32M8 34h32" stroke="#000"/><circle cx="24" cy="24" r="19" fill="none" stroke="#fff" stroke-dasharray="2 4"/></svg></span>
            <div><b class="big">WorldWideWeb</b><span>{b.by}</span></div>
          </div>
          <p>{sim.lang === "ru" ? b.ru.h : b.en.h}</p>
          <p class="small">{en("Браузер и редактор гипертекста для NeXTSTEP.", "A hypertext browser and editor for NeXTSTEP.")}</p>
          <div class="btns"><button class="nx-btn" onclick={() => sim.info()}>{en("Карточка на айсберге", "Card on the iceberg")}</button></div>
        </div>
      </RWin>
    {/if}
    {#if panels.prefs}
      <RWin os="next" title="Preferences" rect={prect.prefs} z={pz.prefs} {compact} onclose={() => (panels.prefs = false)} onfocus={() => (pz.prefs = ++ptop)}>
        <div class="pn">
          <label class="row">Home document: <input class="nx-field" bind:value={prefs.home} spellcheck="false" /></label>
          <div class="grp">
            <span>{en("Ссылки открываются", "Follow links into")}</span>
            <button class="nx-check radio" role="radio" aria-checked={prefs.newWindow} onclick={() => { prefs.newWindow = true; savePrefs(); }}><i></i>{en("в новом окне", "a new window")}</button>
            <button class="nx-check radio" role="radio" aria-checked={!prefs.newWindow} onclick={() => { prefs.newWindow = false; savePrefs(); }}><i></i>{en("в том же окне", "the same window")}</button>
          </div>
          <button class="nx-check" role="checkbox" aria-checked={prefs.underline} onclick={() => { prefs.underline = !prefs.underline; savePrefs(); }}><i></i>{en("Подчёркивать ссылки", "Underline anchors")}</button>
          <div class="btns"><button class="nx-btn def" onclick={() => { prefs.home = normalize(prefs.home) ?? "w3.ice/"; savePrefs(); panels.prefs = false; }}>Set</button></div>
        </div>
      </RWin>
    {/if}
    {#if panels.nav}
      <RWin os="next" title="Navigate" rect={prect.nav} z={pz.nav} {compact} onclose={() => (panels.nav = false)} onfocus={() => (pz.nav = ++ptop)}>
        <div class="pn navp">
          <button class="nx-btn" disabled={!sim.canBack} onclick={() => sim.back()}>Back up</button>
          <button class="nx-btn" disabled={!prevLink} onclick={() => step(-1)}>Previous</button>
          <button class="nx-btn" disabled={!nextLink} onclick={() => step(1)}>Next</button>
          <button class="nx-btn" onclick={() => sim.home()}>Home</button>
        </div>
      </RWin>
    {/if}
    {#if panels.find}
      <RWin os="next" title="Find" rect={prect.find} z={pz.find} {compact} onclose={() => (panels.find = false)} onfocus={() => (pz.find = ++ptop)}>
        <form class="pn" onsubmit={(e) => { e.preventDefault(); findGo(1); }}>
          <label class="row">Find: <input class="nx-field" bind:value={findQ} spellcheck="false" /></label>
          <label class="row">Replace with: <input class="nx-field" bind:value={replQ} spellcheck="false" /></label>
          <div class="btns">
            <span class="cnt">{sim.find?.q === findQ && findQ ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</span>
            <button class="nx-btn" type="button" disabled={!findQ} onclick={() => replace(true)}>Replace All</button>
            <button class="nx-btn" type="button" disabled={!findQ} onclick={() => replace(false)}>Replace</button>
            <button class="nx-btn" type="button" disabled={!findQ} onclick={() => findGo(-1)}>Previous</button>
            <button class="nx-btn def" type="submit" disabled={!findQ}>Next</button>
          </div>
        </form>
      </RWin>
    {/if}
    {#if panels.inspect}
      <RWin os="next" title="Inspector" rect={prect.inspect} z={pz.inspect} {compact} onclose={() => (panels.inspect = false)} onfocus={() => (pz.inspect = ++ptop)}>
        <div class="pn">
          <span class="lbl">Address</span><span class="val">{display(sim.url, false)}</span>
          <label class="row col">Title <input class="nx-field" bind:value={inspTitle} spellcheck="false" /></label>
          <span class="lbl">{en("Отмечено", "Marked")}</span><span class="val">{marked ? display(marked, false) : en("ничего", "nothing")}</span>
          <div class="btns"><button class="nx-btn def" onclick={setTitle}>Set</button></div>
        </div>
      </RWin>
    {/if}
    {#if panels.layout}
      <RWin os="next" title="Page Layout" rect={prect.layout} z={pz.layout} {compact} onclose={() => (panels.layout = false)} onfocus={() => (pz.layout = ++ptop)}>
        <div class="pn">
          <div class="grp"><span>Paper</span>
            {#each ["A4", "Letter", "Legal"] as s (s)}<button class="nx-check radio" role="radio" aria-checked={paper.size === s} onclick={() => (paper.size = s)}><i></i>{s}</button>{/each}
          </div>
          <div class="grp"><span>Orientation</span>
            <button class="nx-check radio" role="radio" aria-checked={!paper.land} onclick={() => (paper.land = false)}><i></i>Portrait</button>
            <button class="nx-check radio" role="radio" aria-checked={paper.land} onclick={() => (paper.land = true)}><i></i>Landscape</button>
          </div>
          <div class="btns">
            <button class="nx-btn" onclick={() => { paper = sim.getState("paper", { size: "A4", land: false }); panels.layout = false; }}>Cancel</button>
            <button class="nx-btn def" onclick={() => { sim.setState("paper", $state.snapshot(paper)); panels.layout = false; }}>OK</button>
          </div>
        </div>
      </RWin>
    {/if}
  {/if}

  <RDialog {sim} os="next" title="WorldWideWeb" />
</div>

<style>
  .nxs { position: relative; width: 100%; height: 100%; overflow: hidden; }
  .menus { position: absolute; left: 0; top: 0; z-index: 80; display: flex; align-items: flex-start; }
  .menu { width: 150px; background: #aaa; border: 1px solid #000; box-shadow: 2px 2px 0 rgba(0, 0, 0, .3); display: flex; flex-direction: column; }
  .menu.sub { position: absolute; left: 149px; width: 214px; }
  .mt { height: 23px; display: flex; align-items: center; justify-content: center; position: relative; background: #000; color: #fff; font-weight: 700; padding: 0 6px; white-space: nowrap; }
  .mt-x { position: absolute; right: 3px; top: 3px; width: 17px; height: 17px; padding: 0; border: 0; display: grid; place-items: center; background: #aaa; box-shadow: inset 1px 1px #fff, inset -1px -1px #555; cursor: default; }
  .mi { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 23px; padding: 0 6px 0 8px; border: 0; border-top: 1px solid #fff; border-bottom: 1px solid #555; background: #aaa; color: #000; font: inherit; text-align: left; cursor: default; white-space: nowrap; }
  .mi:hover:not(:disabled), .mi.on { background: #fff; }
  .mi:active:not(:disabled) { background: #fff; }
  .mi:disabled { color: #555; }
  .mi span { overflow: hidden; text-overflow: ellipsis; }
  .mi kbd { font: inherit; color: #000; }
  .arr { width: 0; height: 0; border-left: 7px solid #000; border-top: 4px solid transparent; border-bottom: 4px solid transparent; }
  .mi.on .arr { border-left-color: #000; }

  .win { position: absolute; display: flex; flex-direction: column; background: #aaa; border: 1px solid #000; box-shadow: 3px 3px 0 rgba(0, 0, 0, .35); min-width: 0; }
  .tb { height: 23px; flex: none; display: flex; align-items: center; gap: 4px; padding: 0 3px; background: #555; color: #aaa; font-weight: 700; user-select: none; touch-action: none; border-bottom: 1px solid #000; }
  .win.main .tb { background: #555; color: #fff; }
  .win.key .tb { background: #000; color: #fff; }
  .tt { flex: 1; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tbb { width: 17px; height: 17px; flex: none; display: grid; place-items: center; padding: 0; border: 0; background: #aaa; box-shadow: inset 1px 1px #fff, inset -1px -1px #000, inset -2px -2px #555; cursor: default; }
  .tbb:active { background: #fff; }
  .body { flex: 1; min-height: 0; display: flex; border-top: 1px solid #aaa; }
  .vpw { flex: 1; min-width: 0; min-height: 0; position: relative; }
  .vpw.static { overflow-y: scroll; direction: rtl; background: #fff; }
  .vpw.static > :global(.pr) { direction: ltr; }
  .vpw :global(.nx-vp) { direction: rtl; overflow-y: scroll; }
  .vpw :global(.nx-vp > .pr) { direction: ltr; padding-left: 16px; }
  .nxs :global(.ua-next) { font: 15px/1.45 Helvetica, "Helvetica Neue", Arial, sans-serif; }
  .nxs :global(.ua-next a) { color: #000; text-decoration: underline; }
  .nxs.nounder :global(.ua-next a) { text-decoration: none; }
  .nxs :global(.ua-next h1) { font-size: 22px; }
  .nxs :global(.ua-next h2) { font-size: 18px; }
  .rz { height: 9px; flex: none; display: flex; justify-content: space-between; border-top: 1px solid #000; background: #aaa; box-shadow: inset 0 1px #fff; cursor: nwse-resize; touch-action: none; }
  .rz i { width: 26px; border-left: 1px solid #000; border-right: 1px solid #000; }
  .rz i:first-child { border-left: 0; }
  .rz i:last-child { border-right: 0; }

  .minis { position: absolute; left: 4px; bottom: 4px; display: flex; gap: 4px; z-index: 5; }
  .miniw { width: 64px; height: 64px; padding: 3px; border: 0; background: #aaa; box-shadow: inset 1px 1px #fff, inset -1px -1px #000, inset -2px -2px #555; display: flex; flex-direction: column; align-items: stretch; gap: 2px; cursor: default; font: inherit; }
  .mw-t { height: 6px; background: #000; }
  .mw-p { flex: 1; background: #fff; border: 1px solid #000; display: flex; flex-direction: column; gap: 3px; padding: 3px; }
  .mw-p i { height: 1px; background: #555; }
  .mw-l { font-size: 9px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .pn { display: flex; flex-direction: column; gap: 10px; padding: 12px; flex: 1; min-height: 0; overflow: auto; }
  .row { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  .row input { flex: 1; min-width: 0; }
  .row.col { flex-direction: column; align-items: stretch; }
  .grp { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; padding: 8px; box-shadow: inset 1px 1px #555, inset -1px -1px #fff; }
  .grp > span { width: 100%; font-weight: 700; }
  .btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: auto; flex-wrap: wrap; align-items: center; }
  .cnt { margin-right: auto; color: #333; }
  .navp { align-items: stretch; gap: 6px; }
  .lbl { font-weight: 700; margin-bottom: -6px; }
  .val { background: #fff; padding: 3px 5px; box-shadow: inset 1px 1px #555, inset -1px -1px #fff; word-break: break-all; }
  .info-h { display: flex; gap: 12px; align-items: center; }
  .appic { width: 56px; height: 56px; flex: none; }
  .appic svg { width: 100%; height: 100%; }
  .info-h div { display: grid; }
  .big { font: 700 22px/1.1 Helvetica, Arial, sans-serif; }
  .info p { margin: 0; }
  .small { color: #333; font-size: 11px; }

  .compact .win { inset: 44px 0 0 0; box-shadow: none; border-width: 1px 0 0; }
  .nx-mbtn { position: absolute; top: 0; left: 0; right: 0; height: 44px; z-index: 81; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; border: 0; background: #000; color: #fff; font: 700 15px/1 Helvetica, Arial, sans-serif; cursor: pointer; }
  .nx-mbtn i { font-style: normal; }
  .compact .menus { top: 44px; }
  .compact .menu { width: 168px; }
  .compact .menu.sub { left: 167px; width: min(222px, calc(100vw - 168px)); }
  .compact .mi { height: 42px; }
  .compact .mi kbd { display: none; }
</style>
