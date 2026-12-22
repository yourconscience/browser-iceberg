<!--
  Erwise 0.1 Alpha, Helsinki University of Technology, 1992: the first graphical browser for the X
  Window System. Labels, dialogs and messages are those of its source code (erwise-0.1.tar.Z at
  FUNET), behaviour follows Tim Berners-Lee's review of 29 April 1992: a panel of four big buttons,
  a window of its own for every document, links that open on a double click, a box around the active
  tag, a Find field only on searchable documents. Documents opened from one another form a
  "hierarchy": Back leads to the parent, Prev page and Next page to the parent's neighbouring links.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Page } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { load, HOSTS } from "$lib/web/web.js";
  import { isReal } from "$lib/web/real";
  import Viewport from "$sim/Viewport.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, copySelection, printPage, type Menu } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import ErWin from "./erwise/ErWin.svelte";
  import type { Rect } from "./os.svelte";
  import { pageClasses } from "./pageutil";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const en = (ru: string, e: string) => sim.t(ru, e);
  const AREA = { w: 1152, h: 900 };
  const click = () => sim.sound("click-retro");

  // ---------- windows: documents ("t12") and dialogs ("info") share one stack ----------
  type Dlg = "top" | "info" | "file" | "search" | "recall" | "list" | "panel" | "settings" | "print" | "defaults" | "conns" | "help";
  let geo = $state<Record<number, Rect>>({});
  let icons = $state<number[]>([]);
  let stack = $state<string[]>(["top"]);
  /** Every document was closed: only the panel is left, as right after the start. */
  let none = $state(false);
  let big = $state<number | null>(null);
  const small = new Map<number, Rect>();
  const rects = $state<Record<Dlg, Rect>>({
    top: { x: 836, y: 34, w: 302, h: 112 }, info: { x: 600, y: 420, w: 520, h: 330 }, file: { x: 620, y: 180, w: 460, h: 470 },
    search: { x: 700, y: 180, w: 420, h: 250 }, recall: { x: 640, y: 210, w: 470, h: 330 }, list: { x: 620, y: 240, w: 490, h: 380 },
    panel: { x: 740, y: 180, w: 390, h: 260 }, settings: { x: 690, y: 200, w: 420, h: 330 }, print: { x: 690, y: 220, w: 420, h: 380 },
    defaults: { x: 720, y: 240, w: 400, h: 290 }, conns: { x: 660, y: 260, w: 460, h: 270 }, help: { x: 600, y: 300, w: 500, h: 250 },
  });
  const raise = (k: string) => { if (stack[stack.length - 1] !== k) stack = [...stack.filter((x) => x !== k), k]; };
  const lower = (k: string) => (stack = [k, ...stack.filter((x) => x !== k)]);
  const shut = (k: Dlg) => (stack = stack.filter((x) => x !== k));
  const zOf = (k: string) => 10 + stack.indexOf(k);
  const front = $derived([...stack].reverse().find((k) => k === "top" || k[0] !== "t" || (!none && !icons.includes(+k.slice(1)) && sim.tabs.some((t) => "t" + t.id === k))) ?? "top");
  const has = (k: Dlg) => stack.includes(k);
  $effect(() => {
    for (const t of sim.tabs) if (!geo[t.id]) {
      const n = untrack(() => Object.keys(geo).length) % 7;
      geo[t.id] = { x: 14 + n * 26, y: 12 + n * 30, w: 756, h: 800 - n * 30 };
    }
  });
  $effect(() => { const id = sim.tab?.id; if (id) untrack(() => raise("t" + id)); });
  function focusTab(i: number) { if (i !== sim.ti) sim.switchTab(i); raise("t" + sim.tabs[i].id); }
  function iconify(id: number) { icons = [...icons, id]; }
  function deiconify(id: number) { icons = icons.filter((x) => x !== id); focusTab(sim.tabs.findIndex((t) => t.id === id)); }
  function maximize(id: number) {
    const g = geo[id];
    if (big === id) { Object.assign(g, small.get(id)); big = null; }
    else { small.set(id, { ...g }); Object.assign(g, { x: 0, y: 0, w: AREA.w, h: AREA.h }); big = id; }
  }

  // The "Follow pointer" defaults: a dialog opens under the mouse instead of its fixed place.
  let host = $state<HTMLDivElement>();
  let mouse = { x: 500, y: 300 };
  function track(e: PointerEvent) {
    const r = host!.getBoundingClientRect(), s = r.width / host!.offsetWidth || 1;
    mouse = { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  const FOLLOW: [Dlg, string][] = [["settings", "Page Settings window"], ["recall", "Recall window"], ["list", "List window"], ["panel", "Control panel"], ["search", "Search window"]];
  // svelte-ignore state_referenced_locally
  let follow = $state<Partial<Record<Dlg, boolean>>>(sim.getState("follow", {}));
  function show(k: Dlg) {
    const r = rects[k];
    if (follow[k]) { r.x = Math.round(Math.max(0, Math.min(mouse.x - 40, AREA.w - r.w))); r.y = Math.round(Math.max(0, Math.min(mouse.y - 12, AREA.h - r.h))); }
    raise(k);
  }

  // ---------- hierarchies: a top document and everything opened from it ----------
  interface Hier { top: string; pages: string[]; parent: Record<string, string | null> }
  let hiers = $state<Record<number, Hier>>({});
  let hierOf = $state<Record<number, number>>({});
  let nextHier = 1;
  let picked = $state<number | null>(null);
  const hid = $derived(hierOf[sim.tab?.id] ?? 0);
  const hier = $derived(hiers[hid] as Hier | undefined);
  // The first document, and any address opened from outside (the terminal, the address dialog).
  $effect(() => {
    const id = sim.tab?.id, u = sim.url;
    if (!id || !u) return;
    untrack(() => {
      const h = hiers[hierOf[id]];
      if (!h) { const n = nextHier++; hiers[n] = { top: u, pages: [u], parent: { [u]: null } }; hierOf[id] = n; }
      else if (!h.pages.includes(u)) { h.pages.push(u); h.parent[u] ??= h.top; }
    });
  });
  const MAX = 12;
  function visit(url: string, from: string | null, h = hid) {
    const u = normalize(url);
    if (!u) return;
    const H = hiers[h];
    if (H) { if (!H.pages.includes(u)) H.pages.push(u); if (!(u in H.parent)) H.parent[u] = from; }
    const at = none ? -1 : sim.tabs.findIndex((t) => hierOf[t.id] === h && t.h[t.i] === u);
    if (at >= 0) { icons = icons.filter((x) => x !== sim.tabs[at].id); focusTab(at); return; }
    if (none) { none = false; hierOf[sim.tab.id] = h; sim.go(u); raise("t" + sim.tab.id); return; }
    if (opt.single) { sim.go(u); return; }
    if (sim.tabs.length >= MAX) { sim.alert("No swap, buy a computer", { title: "erwise: fatal", icon: "error" }); return; }
    sim.newTab(u);
    hierOf[sim.tab.id] = h;
  }
  function openTop(url: string) {
    const u = normalize(url);
    if (!u) return;
    const n = nextHier++;
    hiers[n] = { top: u, pages: [u], parent: { [u]: null } };
    if (none) { none = false; hierOf[sim.tab.id] = n; sim.go(u); raise("t" + sim.tab.id); }
    else if (sim.tabs.length >= MAX) sim.alert("No swap, buy a computer", { title: "erwise: fatal", icon: "error" });
    else { sim.newTab(u); hierOf[sim.tab.id] = n; }
  }
  function closePage(i = sim.ti) {
    const h = hierOf[sim.tabs[i].id];
    if (sim.tabs.length === 1) { none = true; stack = stack.filter((k) => k === "top" || k === "info"); delete hiers[h]; return; }
    sim.closeTab(i);
    if (!sim.tabs.some((t) => hierOf[t.id] === h)) delete hiers[h];
  }
  function closeHier(h: number) {
    sim.dialog = { title: "WarningDialog_popup", icon: "warn", text: "Close hierarchy?", buttons: [{ label: "Ok", primary: true, act: () => {
      for (let i = sim.tabs.length - 1; i >= 0; i--) if (hierOf[sim.tabs[i].id] === h) closePage(i);
    } }, { label: "Cancel" }] };
  }

  // ---------- tags: what Erwise called links ----------
  const doc = () => host?.querySelector<HTMLElement>(".er-key .vp") ?? null;
  const tags = () => [...(doc()?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])];
  let tag = $state<Record<number, number>>({});
  function setTag(n: number) {
    const all = tags();
    all.forEach((a, i) => a.classList.toggle("er-tag", i === n));
    tag[sim.tab.id] = n;
    all[n]?.scrollIntoView({ block: "nearest" });
  }
  const clearTag = () => { if (sim.tab) tag[sim.tab.id] = -1; };
  let lastPage: unknown = null;
  $effect(() => {
    const p = sim.page, id = sim.tab?.id;
    if (!p || !id) return;
    untrack(() => { if (p !== lastPage && !sim.tab.busy) lastPage = p; });
    queueMicrotask(() => { const n = tag[id] ?? -1; if (n >= 0) tags().forEach((a, i) => a.classList.toggle("er-tag", i === n)); });
  });
  function openTag(a: HTMLAnchorElement) {
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href) && !isReal(sim.url)) { window.open(href, "_blank", "noopener"); return; }
    click();
    visit(href, sim.url);
  }
  function onlink(a: HTMLAnchorElement, double: boolean) {
    if (helping) { helping = false; tell("Get page"); return; }
    setTag(tags().indexOf(a));
    // A finger has no double click to spare: on a phone one tap opens the tag.
    if (double || compact) openTag(a);
  }
  function step(d: 1 | -1) { const n = tags().length, at = tag[sim.tab.id] ?? -1; if (n) setTag(Math.max(0, Math.min(n - 1, at < 0 ? (d > 0 ? 0 : n - 1) : at + d))); }
  const active = () => tags()[tag[sim.tab.id] ?? -1] as HTMLAnchorElement | undefined;

  /** The .ice page behind an address, without opening it: the parent's links, a search in depth. */
  const peek = (u: string) => (isReal(u) ? null : (load(u, { b, lang: sim.lang, caps: sim.caps, sim: b.sim } as never) as Page));
  function linksIn(html: string) {
    const t = document.createElement("template");
    t.innerHTML = html;
    return [...new Set([...t.content.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!).filter((h) => !/^https?:/.test(h)).map((h) => normalize(h)!).filter(Boolean))];
  }
  const parent = $derived(hier?.parent[sim.url] ?? null);
  const around = $derived.by(() => {
    const p = parent && peek(parent);
    if (!p) return { prev: null, next: null };
    const l = linksIn(p.html), i = l.indexOf(sim.url);
    return i < 0 ? { prev: null, next: null } : { prev: l[i - 1] ?? null, next: l[i + 1] ?? null };
  });

  // ---------- page settings ----------
  const FRESH = { l: 14, r: 14, t: 8, b: 16, fixed: false, width: 560, single: false };
  // svelte-ignore state_referenced_locally
  let opt = $state({ ...FRESH, ...sim.getState<Partial<typeof FRESH>>("page", {}) });
  let draft = $state({ ...FRESH });
  function apply() { opt = { ...$state.snapshot(draft) }; sim.setState("page", $state.snapshot(opt)); }

  // ---------- search, also through the links ----------
  let q = $state("");
  let depth = $state(0);
  let caseOn = $state(false);
  let note = $state("");
  let noteT: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { note = s; clearTimeout(noteT); noteT = setTimeout(() => (note = ""), 2600); }
  const plain = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.textContent ?? ""; };
  const inText = (s: string) => (caseOn ? s.includes(q) : s.toLowerCase().includes(q.toLowerCase()));
  function search(d: 1 | -1) {
    if (!q.trim() || !sim.page) return;
    if (inText(plain(sim.page.html))) {
      if (sim.find?.q === q) sim.findStep(d); else sim.findIn(q);
      return;
    }
    let ring = [sim.url];
    const been = new Set(ring);
    const from: Record<string, string> = {};
    for (let n = 0; n < depth; n++) {
      const next: string[] = [];
      for (const u of ring) for (const l of linksIn(peek(u)?.html ?? "")) {
        if (been.has(l)) continue;
        been.add(l); from[l] = u; next.push(l);
        const p = peek(l);
        if (p && p.kind !== "error" && inText(plain(p.html))) { visit(l, u); say(en(`Нашлось на глубине ${n + 1}`, `Found at depth ${n + 1}`)); return; }
      }
      ring = next;
    }
    sim.alert(en(`«${q}» не найдено.`, `"${q}" not found.`), { title: "WarningDialog_popup", icon: "warn" });
  }

  // ---------- files and paper ----------
  function save(name: string, text: string, type = "text/plain") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function loadToFile() {
    const a = active(), u = a && normalize(a.getAttribute("href")!);
    const p = u && peek(u);
    if (!a) { sim.alert("No active tag", { title: "WarningDialog_popup", icon: "warn" }); return; }
    if (!u || !p) { sim.alert("Load to file not supported for this tag", { title: "WarningDialog_popup", icon: "warn" }); return; }
    sim.prompt("Selection", u.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") + ".html", (v) => { if (v.trim()) { save(v.trim(), p.html, "text/html"); say(v.trim()); } }, { title: "FileSelection_popup" });
  }
  function copy() {
    if (getSelection()?.toString()) copySelection();
    else navigator.clipboard?.writeText(plain(sim.page?.html ?? "").trim()).catch(() => {});
    say(en("Скопировано", "Copied"));
  }
  let pr = $state({ l: 0, r: 0, t: 0, b: 0, cmd: "lpr", toFile: false, file: "foobar.www", width: 80 });
  function print() {
    shut("print");
    if (!pr.toFile) { printPage(sim); return; }
    const room = Math.max(20, pr.width - pr.l - pr.r), pad = " ".repeat(pr.l), out: string[] = Array(pr.t).fill("");
    for (const para of plain((sim.page?.html ?? "").replace(/<\/(p|h\d|li|dt|dd|tr|div|ul|dl)>|<br\s*\/?>/gi, "\n$&")).split(/\n+/)) {
      let line = "";
      for (const w of para.trim().split(/\s+/)) { if (line && (line + " " + w).length > room) { out.push(pad + line); line = w; } else line = line ? line + " " + w : w; }
      if (line) out.push(pad + line, "");
    }
    save(pr.file.trim() || "foobar.www", [...out, ...Array(pr.b).fill("")].join("\n"));
    say(pr.file);
  }

  // ---------- the file box ----------
  const DIRS = { "/p/www/.": HOSTS.map((h) => h.replace(".ice", ".html")), "/p/lib/erwise/help/.": ["help1.html", "browserwin.html"] } as Record<string, string[]>;
  let dir = $state("/p/www/.");
  let filter = $state("*.html");
  let mask = $state("*.html");
  let sel = $state("");
  const files = $derived(DIRS[dir].filter((f) => new RegExp("^" + mask.trim().replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i").test(f)));
  const pickFile = (f: string) => (sel = dir.slice(0, -1) + f);
  function openFile() {
    const s = sel.trim();
    if (!s) return;
    shut("file");
    if (s.startsWith("/p/lib/erwise/help/")) openTop("wiki.ice/erwise");
    else openTop(s.startsWith("/p/www/") ? s.slice(7).replace(/\.html$/, ".ice") + "/" : s);
  }

  // ---------- help on a function: the next button or menu item explains itself ----------
  let helping = $state(false);
  let topic = $state("");
  const HELP: Record<string, [string, string]> = {
    "Info": ["Кто написал программу и какая это версия.", "Who wrote the program, and its version."],
    "Open": ["Открывает документ из файла. С него начинается новая иерархия.", "Opens a document from a file. It starts a new hierarchy."],
    "Quit": ["Закрывает Erwise со всеми окнами.", "Leaves Erwise and closes all of its windows."],
    "Get page": ["Двойной щелчок по подчёркнутой метке открывает её документ в новом окне.", "A double click on an underlined tag opens its document in a new window."],
    "Search": ["Ищет текст в документе. С глубиной больше нуля ищет и в документах, на которые он ссылается.", "Finds text in the document. With a depth above zero it also looks in the documents it links to."],
    "Copy": ["Копирует выделенный текст, а без выделения весь документ.", "Copies the selected text, or the whole document if nothing is selected."],
    "List": ["Список всех меток документа.", "A list of all the tags of the document."],
    "Load to file": ["Сохраняет документ активной метки в файл. Активная метка обведена рамкой.", "Saves the document of the active tag to a file. The active tag has a box around it."],
    "Print": ["Печатает документ командой lpr или в файл.", "Prints the document with lpr or to a file."],
    "Settings": ["Поля, постоянная ширина строки и режим одного окна.", "Margins, a fixed line width and single page mode."],
    "Close": ["Закрывает это окно. Остальные документы остаются.", "Closes this window. The other documents stay."],
    "Top": ["В начало документа. То же делает клавиша <.", "To the top of the document. The < key does the same."],
    "Bottom": ["В конец документа. То же делает клавиша >.", "To the bottom of the document. The > key does the same."],
    "Prev tag": ["Переносит рамку на предыдущую метку. Enter открывает её.", "Moves the box to the previous tag. Return opens it."],
    "Next tag": ["Переносит рамку на следующую метку. Enter открывает её.", "Moves the box to the next tag. Return opens it."],
    "Home": ["К верхнему документу иерархии.", "To the top document of the hierarchy."],
    "Recall": ["Список документов, открытых в этой иерархии.", "A list of the documents opened in this hierarchy."],
    "Back": ["К документу, из которого открыт этот.", "To the document this one was opened from."],
    "Prev page": ["Открывает документ, ссылка на который стоит в родительском документе перед этой.", "Opens the document whose link comes before this one in the parent document."],
    "Next page": ["Открывает документ, ссылка на который стоит в родительском документе после этой.", "Opens the document whose link comes after this one in the parent document."],
    "Close hierarchy": ["Закрывает верхний документ и всё, что из него открыто.", "Closes the top document and everything opened from it."],
    "Connections": ["Показывает открытые соединения. Любое можно прервать.", "Shows the open connections. Any of them can be killed."],
    "Controlpanel": ["Панель со всеми иерархиями.", "A panel with all the hierarchies."],
    "Defaults": ["Какие окна открывать под указателем мыши.", "Which windows open under the mouse pointer."],
    "Help": ["Руководство. «On function» объясняет одну кнопку: ту, что вы нажмёте следующей.", "The manual. “On function” explains one button: the next one you press."],
  };
  function tell(k: string) { topic = k; show("help"); }
  const act = (k: string, f: () => void) => () => { click(); if (helping) { helping = false; tell(k); } else f(); };
  const manual = () => openTop("wiki.ice/erwise");
  const scroll = (y: number) => doc()?.scrollTo({ top: y });

  const DO: Record<string, () => void> = {
    "Info": act("Info", () => show("info")), "Open": act("Open", () => show("file")), "Quit": act("Quit", () => sim.exit()), "Help": act("Help", manual),
    "Search": act("Search", () => show("search")), "Copy": act("Copy", copy), "List": act("List", () => { at = -1; show("list"); }), "Load to file": act("Load to file", loadToFile),
    "Print": act("Print", () => show("print")), "Settings": act("Settings", () => { draft = { ...$state.snapshot(opt) }; show("settings"); }), "Close": act("Close", () => closePage()),
    "Top": act("Top", () => scroll(0)), "Bottom": act("Bottom", () => scroll(1e6)), "Prev tag": act("Prev tag", () => step(-1)), "Next tag": act("Next tag", () => step(1)),
    "Home": act("Home", () => { if (hier) visit(hier.top, null); }), "Recall": act("Recall", () => { at = -1; show("recall"); }), "Back": act("Back", () => { if (parent) visit(parent, null); }),
    "Prev page": act("Prev page", () => { if (around.prev) visit(around.prev, parent); }), "Next page": act("Next page", () => { if (around.next) visit(around.next, parent); }),
    "Close hierarchy": act("Close hierarchy", () => closeHier(hid)), "Connections": act("Connections", () => show("conns")), "Controlpanel": act("Controlpanel", () => { picked = hid; show("panel"); }), "Defaults": act("Defaults", () => show("defaults")),
  };
  const off = $derived<Record<string, boolean>>(helping ? {} : { "Back": !parent, "Prev page": !around.prev, "Next page": !around.next });
  const it = (k: string, label = k) => ({ label, disabled: off[k], act: DO[k] });
  const menus = $derived<Menu[]>([
    { label: "Page", items: [it("Search"), it("Copy"), it("List"), it("Load to file"), it("Print"), it("Settings"), SEP, it("Close")] },
    { label: "Movement", items: [it("Top"), it("Bottom"), it("Prev tag"), it("Next tag")] },
    { label: "Hierarchy", items: [it("Home"), it("Recall"), it("Back"), it("Prev page"), it("Next page"), SEP, it("Close hierarchy")] },
    { label: "Misc", items: [it("Connections"), it("Controlpanel"), it("Defaults")] },
    { label: "Help", items: [{ label: "On function", act: () => { helping = true; } }, it("Help", "Manual"), SEP, { label: en("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }] },
  ]);
  const BTNS = ["Prev tag", "Next tag", "Prev page", "Back", "Next page", "Close"];
  const indexed = $derived(/^(home|search|wiki)\.ice\//.test(sim.url));
  let find = $state("");
  /** The row picked in a list dialog. */
  let at = $state(-1);
  const refs = $derived.by(() => { if (!sim.page) return []; const t = document.createElement("template"); t.innerHTML = sim.page.html; return [...t.content.querySelectorAll("a[href]")].map((a) => ({ t: a.textContent!.trim() || a.getAttribute("href")!, h: a.getAttribute("href")! })); });

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.key === "Escape") {
      if (helping) { helping = false; return true; }
      if (front !== "top" && front[0] !== "t") { shut(front as Dlg); return true; }
      return false;
    }
    if (typing || none || e.ctrlKey || e.metaKey || e.altKey) return false;
    const d = doc();
    if (!d) return false;
    if (e.key === " " && !(e.target as Element).closest?.("button")) { d.scrollBy({ top: d.clientHeight - 40 }); return true; }
    if (e.key === "Delete" || e.key === "Backspace") { d.scrollBy({ top: 40 - d.clientHeight }); return true; }
    if (e.key === "<") { scroll(0); return true; }
    if (e.key === ">") { scroll(1e6); return true; }
    if (e.key === "Enter" && !(e.target as Element).closest?.("button, a")) { const a = active(); if (a) { openTag(a); return true; } }
    return false;
  };
  const W = $derived({ menu: en("Меню окна", "Window menu"), min: en("Свернуть", "Minimize"), max: en("Развернуть", "Maximize") });
  const wm = (k: Dlg) => [{ label: "Lower", act: () => lower(k) }, k === "top" ? { label: "Quit", key: "Alt+F4", act: () => sim.exit() } : { label: "Close", key: "Alt+F4", act: () => shut(k) }];
</script>

{#snippet btn(k: string, label = k)}<button class="eb" disabled={off[k]} onclick={DO[k]}>{label}</button>{/snippet}
{#snippet four()}<div class="four">{#each ["Info", "Open", "Quit", "Help"] as k (k)}{@render btn(k)}{/each}</div>{/snippet}
{#snippet arrows(label: string, v: number, set: (n: number) => void, d = 1)}
  <div class="num"><span>{label}</span><button class="ar" aria-label="{label} -" onclick={() => set(Math.max(0, v - d))}><i class="dn"></i></button><button class="ar" aria-label="{label} +" onclick={() => set(v + d)}><i class="up"></i></button><output>{v}</output></div>
{/snippet}
{#snippet check(label: string, on: boolean, set: (v: boolean) => void)}<button class="ck" role="checkbox" aria-checked={on} onclick={() => set(!on)}><i></i>{label}</button>{/snippet}
{#snippet rows(list: string[], pick: (i: number) => void, open: (i: number) => void, cur: number)}
  <div class="ls" role="listbox" tabindex="-1">
    {#each list as l, i (i)}<button role="option" aria-selected={cur === i} class:on={cur === i} onclick={() => pick(i)} ondblclick={() => open(i)}>{l}</button>{/each}
  </div>
{/snippet}
{#snippet logo()}
  <svg class="logo" viewBox="0 0 112 112" aria-hidden="true">
    <circle cx="56" cy="56" r="52" fill="none" stroke="#000" stroke-width="2.5" />
    <path d="M30 14c9-7 24-9 33-8 4 4-3 6-7 9s1 7-6 9-6 8-11 9-9-3-15-1-9-4-6-9 7-6 12-9zM70 8c12 3 24 12 29 22-5 2-8-2-13-1s-9 5-12 2 1-6-3-9-6-9-1-14zM48 74c7-3 17-1 22 4s4 12-2 17-5 12-12 12-6-8-8-14-7-14 0-19zM88 76c5-2 10-1 11 1-3 8-9 15-15 19-3-6-2-17 4-20z" fill="#000" />
    <path d="M4 56h104" stroke="#000" /><ellipse cx="56" cy="56" rx="24" ry="52" fill="none" stroke="#000" />
    <rect x="0" y="42" width="112" height="28" fill="var(--er-bg)" />
    <text x="56" y="66" text-anchor="middle" textLength="110" lengthAdjust="spacingAndGlyphs" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="27">ERWISE</text>
  </svg>
{/snippet}

<div class="er" class:compact class:helping bind:this={host} onpointerdowncapture={track} role="presentation" style="--l:{opt.l}px;--r:{opt.r}px;--t:{opt.t}px;--b:{opt.b}px;--fw:{opt.fixed ? opt.width + 'px' : 'none'}">
  {#if !none}
    {#each sim.tabs as t, i (t.id)}
      {@const key = i === sim.ti}
      {#if geo[t.id] && !icons.includes(t.id) && (!compact || key)}
        <ErWin title="Erwise - {t.title || t.h[t.i] || ''}" rect={geo[t.id]} z={zOf("t" + t.id)} active={front === "t" + t.id} {compact} bounds={AREA} label={W} onfocus={() => focusTab(i)} onmin={() => iconify(t.id)} onmax={() => maximize(t.id)}
          menu={[{ label: "Restore", off: big !== t.id, act: () => maximize(t.id) }, ...(compact ? [] : [{ label: "Minimize", act: () => iconify(t.id) }]), { label: "Maximize", off: big === t.id, act: () => maximize(t.id) }, { label: "Lower", off: sim.tabs.length < 2, act: () => { const o = sim.tabs.findIndex((x) => x !== t); if (key) sim.switchTab(o); lower("t" + t.id); } }, { label: "Close", key: "Alt+F4", act: () => closePage(i) }]}>
          {#if compact}{@render four()}{/if}
          {#if key}<MenuBar {menus} class="er-mb" onplay={click} />{:else}<div class="mb er-mb static">{#each menus as m (m.label)}<span>{m.label}</span>{/each}</div>{/if}
          <div class="pg" class:er-key={key}>
            {#if key}<Viewport {sim} ua="erwise" class="er-sb" {onlink} />
            {:else}<div class="vp er-sb"><div class={pageClasses(sim, "erwise")}>{@html t.page?.html ?? ""}</div></div>{/if}
          </div>
          {#if key && indexed}
            <form class="find" onsubmit={(e) => { e.preventDefault(); if (find.trim()) visit("search.ice/?q=" + encodeURIComponent(find.trim()), sim.url); }}>
              <button class="eb" type="submit">Find:</button><input aria-label="Find" bind:value={find} spellcheck="false" autocomplete="off" autocapitalize="off" />
            </form>
          {/if}
          <div class="lbl" aria-live="polite">{key && helping ? en("Нажмите кнопку или пункт меню", "Press a button or a menu item") : key && t.busy ? `${t.h[t.i]}...` : (key && note) || t.title}</div>
          <div class="ctl">{#each BTNS as k (k)}{#if key}{@render btn(k)}{:else}<span class="eb">{k}</span>{/if}{/each}</div>
        </ErWin>
      {/if}
    {/each}
  {/if}

  {#if !compact || none}
    <ErWin title="erwise" rect={rects.top} z={zOf("top")} active={front === "top"} {compact} bounds={AREA} label={W} onfocus={() => raise("top")} menu={wm("top")}>{@render four()}</ErWin>
  {/if}

  {#each stack.filter((k) => k !== "top" && k[0] !== "t") as k (k)}
    {@const d = k as Dlg}
    <ErWin title={d === "info" ? "InfoDialog_popup" : { file: "FileSelection", search: "Search", recall: "Recall", list: "List", panel: "ControlPanel", settings: "PageSettings", print: "Print", defaults: "Defaults", conns: "Connections", help: "Help" }[d as "file"]} rect={rects[d]} z={zOf(d)} active={front === d} {compact} bounds={AREA} label={W} onfocus={() => raise(d)} menu={wm(d)}>
      <div class="dg dg-{d}">
        {#if d === "info"}
          <div class="inf">{@render logo()}<pre>WorldWideWeb
browser
for the X Window System

Version 0.1 Alpha</pre></div>
          <!-- The brace is how Finnish seven-bit terminals wrote the letter "ä"; the original has it too. -->
          <pre>Authors:
Kim Nyberg, Teemu Rantanen,
Kati Suominen, Kari Syd&#123;nmaanlakka

E-mail: erwise@cs.hut.fi</pre>
          <div class="ft end"><button class="eb def" onclick={() => shut("info")}>Ok</button></div>
        {:else if d === "file"}
          <label>Filter<input bind:value={filter} spellcheck="false" onkeydown={(e) => { if (e.key === "Enter") mask = filter; }} /></label>
          <div class="two">
            <div><span>Directories</span>{@render rows(Object.keys(DIRS), (i) => { dir = Object.keys(DIRS)[i]; sel = ""; }, () => {}, Object.keys(DIRS).indexOf(dir))}</div>
            <div><span>Files</span>{@render rows(files, (i) => pickFile(files[i]), (i) => { pickFile(files[i]); openFile(); }, files.findIndex((f) => sel.endsWith("/" + f)))}</div>
          </div>
          <label>Selection<input bind:value={sel} spellcheck="false" autocapitalize="off" onkeydown={(e) => { if (e.key === "Enter") openFile(); }} /></label>
          <div class="ft"><button class="eb def" disabled={!sel.trim()} onclick={openFile}>OK</button><button class="eb" disabled={mask === filter} onclick={() => (mask = filter)}>Filter</button><button class="eb" onclick={() => shut("file")}>Cancel</button><button class="eb" onclick={() => tell("Open")}>Help</button></div>
        {:else if d === "search"}
          <label>Search for:<input bind:value={q} spellcheck="false" onkeydown={(e) => { if (e.key === "Enter") search(1); }} /></label>
          {@render arrows("Depth of search:", depth, (n) => (depth = Math.min(3, n)))}
          {@render check("Case sensitive", caseOn, (v) => (caseOn = v))}
          <div class="ft"><button class="eb" disabled={!q.trim()} onclick={() => search(-1)}>Search backward</button><button class="eb" disabled={!q.trim()} onclick={() => search(1)}>Search forward</button></div>
          <div class="ft end"><button class="eb" onclick={() => { sim.find = null; shut("search"); }}>Close</button></div>
        {:else if d === "recall"}
          <span>List of documents</span>
          {@render rows((hier?.pages ?? []).map((u) => "http://" + u), (i) => (at = i), (i) => visit(hier!.pages[i], null), at)}
          <div class="ft"><button class="eb" disabled={!hier?.pages[at]} onclick={() => visit(hier!.pages[at], null)}>Open</button><button class="eb" onclick={() => shut("recall")}>Close</button></div>
        {:else if d === "list"}
          <span>List of references</span>
          {@render rows(refs.map((r) => r.t), (i) => { at = i; setTag(i); }, (i) => { const a = tags()[i]; if (a) openTag(a); }, at)}
          <div class="ft"><button class="eb" disabled={!refs[at]} onclick={() => { const a = tags()[at]; if (a) openTag(a); }}>Open</button><button class="eb" onclick={() => shut("list")}>Close</button></div>
        {:else if d === "panel"}
          {@const ids = Object.keys(hiers).map(Number)}
          {@const h = picked !== null && hiers[picked] ? picked : ids[0]}
          <div class="four sm">
            <button class="eb" onclick={() => { visit(hiers[h].top, null, h); show("search"); }}>Search</button><button class="eb" onclick={() => visit(hiers[h].top, null, h)}>Home</button>
            <button class="eb" onclick={() => { visit(hiers[h].top, null, h); at = -1; show("recall"); }}>Recall</button><button class="eb" onclick={() => closeHier(h)}>Close hierarchy</button>
          </div>
          {@render rows(ids.map((n) => "http://" + hiers[n].top), (i) => (picked = ids[i]), (i) => visit(hiers[ids[i]].top, null, ids[i]), ids.indexOf(h))}
          <div class="ft end"><span class="grow">{hiers[h]?.pages.length ?? 0} {en("док.", "documents")}</span><button class="eb" onclick={() => shut("panel")}>Close</button></div>
        {:else if d === "settings"}
          <span>Define Margins:</span>
          <div class="mg">{@render arrows("Left", draft.l, (n) => (draft.l = Math.min(200, n)), 10)}{@render arrows("Top", draft.t, (n) => (draft.t = Math.min(200, n)), 10)}{@render arrows("Right", draft.r, (n) => (draft.r = Math.min(200, n)), 10)}{@render arrows("Bottom", draft.b, (n) => (draft.b = Math.min(200, n)), 10)}</div>
          <hr />
          <div class="row">{@render check("Use Fixed Width", draft.fixed, (v) => (draft.fixed = v))}{@render arrows("", draft.width, (n) => (draft.width = Math.max(200, Math.min(1000, n))), 20)}</div>
          {@render check("Single Page Mode", draft.single, (v) => (draft.single = v))}
          <div class="ft"><button class="eb def" onclick={() => { apply(); shut("settings"); }}>Ok</button><button class="eb" onclick={apply}>Apply</button><button class="eb" onclick={() => shut("settings")}>Close</button></div>
        {:else if d === "print"}
          <div class="mg">{@render arrows("Left", pr.l, (n) => (pr.l = Math.min(20, n)))}{@render arrows("Top", pr.t, (n) => (pr.t = Math.min(20, n)))}{@render arrows("Right", pr.r, (n) => (pr.r = Math.min(20, n)))}{@render arrows("Bottom", pr.b, (n) => (pr.b = Math.min(20, n)))}</div>
          <hr />
          <label>Print command<input bind:value={pr.cmd} spellcheck="false" disabled={pr.toFile} /></label>
          <div class="row">{@render check("Print to a file:", pr.toFile, (v) => (pr.toFile = v))}<input aria-label="Print to a file" bind:value={pr.file} spellcheck="false" disabled={!pr.toFile} /></div>
          {@render arrows("Width", pr.width, (n) => (pr.width = Math.max(40, Math.min(132, n))), 4)}
          <div class="ft"><button class="eb def" onclick={print}>Print</button><button class="eb" onclick={() => shut("print")}>Close</button></div>
        {:else if d === "defaults"}
          <span>Follow pointer</span>
          {#each FOLLOW as [f, label] (f)}{@render check(label, !!follow[f], (v) => { follow[f] = v; sim.setState("follow", $state.snapshot(follow)); })}{/each}
          <div class="ft end"><button class="eb" onclick={() => shut("defaults")}>Close</button></div>
        {:else if d === "conns"}
          <span>Open connections</span>
          {@render rows(sim.tab?.busy ? [`http://${sim.url}  ${Math.round(sim.tab.progress * 100)}%`] : [], () => {}, () => {}, sim.tab?.busy ? 0 : -1)}
          <div class="ft"><button class="eb" disabled={!sim.tab?.busy} onclick={() => sim.stop()}>Kill</button><button class="eb" onclick={() => shut("conns")}>Close</button></div>
        {:else}
          <span>{topic}</span>
          <p>{HELP[topic] ? en(...HELP[topic]) : ""}</p>
          <div class="ft end"><button class="eb def" onclick={() => shut("help")}>Close</button></div>
        {/if}
      </div>
    </ErWin>
  {/each}

  {#if icons.length && !compact}
    <div class="ics">{#each icons as id (id)}{@const t = sim.tabs.find((x) => x.id === id)}{#if t}<button ondblclick={() => deiconify(id)} onclick={() => deiconify(id)} title={t.title}>{@render logo()}<span>{t.title || "Erwise"}</span></button>{/if}{/each}</div>
  {/if}
  <RDialog {sim} os="motif" title="erwise" />
</div>

<style>
  .er { --er-bg: #769cff; --er-hi: #b8d7fe; --er-lo: #4e6cc3; --er-f: 700 15px/1.25 "Courier New", Courier, monospace; position: absolute; inset: 0; overflow: hidden; pointer-events: none; color: #000; font: var(--er-f); letter-spacing: .06em; }
  .er :global(.rd-scrim) { pointer-events: auto; letter-spacing: 0; } .er :global(.rd) { --mo-bg: #769cff; --mo-hi: #b8d7fe; --mo-lo: #4e6cc3; background: #769cff; }
  .helping :global(*) { cursor: help !important; }
  .eb { min-width: 0; padding: 5px 10px; border: 0; background: var(--er-bg); color: #000; font: inherit; letter-spacing: inherit; text-align: center; cursor: default; box-shadow: inset 2px 2px var(--er-hi), inset -2px -2px var(--er-lo); }
  button.eb:active:not(:disabled) { box-shadow: inset 2px 2px var(--er-lo), inset -2px -2px var(--er-hi); }
  .eb:disabled { color: #3d56a0; }
  .eb.def { outline: 1px solid var(--er-lo); outline-offset: 3px; }
  .er button:focus-visible { outline: 2px solid #000; outline-offset: -5px; }
  .four { display: grid; grid-template-columns: repeat(4, 1fr); flex: 1; gap: 3px; padding: 3px; }
  .four .eb { padding: 4px 2px; } .four.sm { flex: none; font-size: 13px; letter-spacing: 0; }

  .er :global(.er-mb) { --mb-bg: #769cff; --mb-ink: #000; --mb-font: 700 16px/1.2 "Courier New", Courier, monospace; --mb-hi: #769cff; --mb-hi-ink: #000; --mb-dd-bg: #769cff; --mb-dd-ink: #000; --mb-dd-border: 0;
    --mb-dd-shadow: inset 2px 2px #b8d7fe, inset -2px -2px #4e6cc3; --mb-dis: #3d56a0; --mb-dis-shadow: none; --mb-sep: 1px solid #4e6cc3; --mb-sep2: 1px solid #b8d7fe; --mb-pad: 5px 10px; --mb-dd-pad: 3px;
    flex: none; padding: 3px 6px; letter-spacing: .12em; box-shadow: inset 1px 1px #b8d7fe, inset -1px -1px #4e6cc3; }
  .er :global(.er-mb .mb-l) { letter-spacing: inherit; }
  .er :global(.er-mb .mb-l.on), .er :global(.er-mb .mb-it:hover:not(:disabled)), .er :global(.er-mb .mb-it.hi:not(:disabled)) { background: #769cff; box-shadow: inset 1px 1px #b8d7fe, inset -1px -1px #4e6cc3; }
  .er :global(.er-mb .mb-slot:last-child), .er-mb.static span:last-child { margin-left: auto; }
  .er-mb.static { display: flex; background: var(--er-bg); font: 700 16px/1.2 "Courier New", Courier, monospace; } .er-mb.static span { padding: 5px 10px; }

  .pg { flex: 1; min-height: 0; letter-spacing: 0; }
  .pg :global(.vp) { height: 100%; overflow: auto; background: var(--er-bg); }
  .pg :global(.pr) { background: transparent; color: #000; font: 15px/1.45 "Times New Roman", Times, serif; padding: var(--t) var(--r) var(--b) var(--l); max-width: var(--fw); }
  .pg :global(.pr a) { color: #000; text-decoration: underline; cursor: default; }
  .pg :global(.pr a.er-tag) { outline: 1px solid #000; outline-offset: 1px; }
  /* The style sheet of the source: a centred first heading, plain weights, indented first lines, lists in a fixed font. */
  .pg :global(.pr h1) { font: 23px/1.3 "Times New Roman", Times, serif; text-align: center; margin: 14px 0 20px; }
  .pg :global(.pr h2) { font: 20px/1.3 "Times New Roman", Times, serif; margin: 20px 0 14px; }
  .pg :global(.pr :is(h3, h4, h5, h6)) { font: 18px/1.3 "Times New Roman", Times, serif; margin: 16px 0 10px 18px; }
  .pg :global(.pr p) { text-indent: 3em; margin: 12px 0; }
  .pg :global(.pr :is(ul, ol)) { font: 14px/1.4 "Courier New", Courier, monospace; padding-left: 50px; }
  .pg :global(.pr :is(b, strong, th)) { font-weight: 400; } .pg :global(.pr th) { text-align: left; }
  .pg :global(.pr :is(.ok, .no, .img-alt)) { color: #000; } .pg :global(.pr .img-alt) { padding: 0; border: 0; font: inherit; }
  .er :global(.er-sb::-webkit-scrollbar) { width: 18px; height: 18px; }
  .er :global(.er-sb::-webkit-scrollbar-track) { background: #6485de; box-shadow: inset 2px 2px #4e6cc3, inset -2px -2px #b8d7fe; }
  .er :global(.er-sb::-webkit-scrollbar-thumb) { background: #769cff; box-shadow: inset 2px 2px #b8d7fe, inset -2px -2px #4e6cc3; border: 2px solid transparent; background-clip: padding-box; }

  .find { flex: none; display: flex; gap: 6px; padding: 4px 6px; box-shadow: inset 1px 1px var(--er-lo), inset -1px -1px var(--er-hi); }
  .er input { flex: 1; min-width: 0; padding: 5px 7px; border: 0; border-radius: 0; outline: 0; background: #6b90f3; color: #000; font: inherit; letter-spacing: 0; box-shadow: inset 2px 2px var(--er-lo), inset -2px -2px var(--er-hi); }
  .er input:focus { background: #8db0ff; } .er input:disabled { color: #3d56a0; }
  .lbl { flex: none; min-height: 28px; padding: 5px 10px 3px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ctl { flex: none; display: grid; grid-template-columns: 16fr 16fr 2fr 16fr 16fr 16fr 2fr 15fr; gap: 0 5px; padding: 3px 8px 8px; }
  .ctl .eb { padding: 4px 2px; white-space: nowrap; } .ctl .eb:nth-child(3) { grid-column: 4; } .ctl .eb:nth-child(6) { grid-column: 8; }

  .dg { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 9px; padding: 11px; overflow: auto; font-size: 14px; letter-spacing: .02em; }
  .dg pre { margin: 0; text-align: center; font: var(--er-f); white-space: pre-wrap; } .dg p { margin: 0; font: 16px/1.4 "Times New Roman", Times, serif; letter-spacing: 0; } .dg hr { width: 100%; margin: 2px 0; border: 0; border-top: 1px solid var(--er-lo); border-bottom: 1px solid var(--er-hi); }
  .inf { display: flex; align-items: center; gap: 12px; } .inf pre { flex: 1; } .logo { width: 104px; height: 104px; flex: none; }
  .dg label { display: flex; flex-direction: column; gap: 4px; } .dg-print label { flex-direction: row; align-items: center; gap: 10px; }
  .row { display: flex; align-items: center; gap: 10px; }
  .ft { display: flex; justify-content: space-around; gap: 12px; margin-top: auto; padding: 5px 4px 4px; } .ft.end { justify-content: flex-end; } .ft .eb { min-width: 84px; } .grow { flex: 1; align-self: center; }
  .two { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .two > div { display: flex; flex-direction: column; gap: 4px; min-height: 0; min-width: 0; }
  .ls { flex: 1; min-height: 60px; overflow: auto; padding: 3px; background: #6b90f3; box-shadow: inset 2px 2px var(--er-lo), inset -2px -2px var(--er-hi); }
  .ls button { display: block; width: 100%; padding: 2px 6px; border: 0; background: none; color: #000; font: 14px/1.4 "Courier New", Courier, monospace; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: default; }
  .ls button.on { background: #000; color: #769cff; }
  .mg { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 14px; }
  .num { display: flex; align-items: center; gap: 5px; } .num span { flex: 1; } .num output { min-width: 42px; text-align: right; }
  .ar { width: 26px; height: 24px; display: grid; place-items: center; border: 0; background: var(--er-bg); padding: 0; box-shadow: inset 1px 1px var(--er-hi), inset -1px -1px var(--er-lo); }
  .ar:active { box-shadow: inset 1px 1px var(--er-lo), inset -1px -1px var(--er-hi); }
  .ar i { border: 6px solid transparent; } .ar .up { border-bottom: 9px solid #26408f; border-top: 0; } .ar .dn { border-top: 9px solid #26408f; border-bottom: 0; }
  .ck { display: flex; align-items: center; gap: 9px; padding: 2px 0; border: 0; background: none; color: #000; font: inherit; letter-spacing: inherit; text-align: left; cursor: default; }
  .ck i { width: 14px; height: 14px; flex: none; box-shadow: inset 2px 2px var(--er-hi), inset -2px -2px var(--er-lo); } .ck[aria-checked="true"] i { background: #26408f; box-shadow: inset 2px 2px var(--er-lo), inset -2px -2px var(--er-hi); }
  .ics { position: absolute; left: 12px; bottom: 10px; display: flex; gap: 10px; pointer-events: auto; }
  .ics button { width: 92px; padding: 6px 4px 4px; border: 0; background: #80807f; box-shadow: inset 2px 2px #b9b9b6, inset -2px -2px #3f3f42; color: #000; font: italic 12px/1.2 Helvetica, Arial, sans-serif; letter-spacing: 0; }
  .ics .logo { width: 48px; height: 48px; background: var(--er-bg); padding: 3px; } .ics span { display: block; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .compact { letter-spacing: 0; }
  .compact .four { flex: none; } .compact .four .eb, .compact .ft .eb, .compact .find .eb { min-height: 42px; } .compact .er-mb.static { display: none; }
  .compact :global(.er-mb) { --mb-font: 700 14px/1.2 "Courier New", Courier, monospace; --mb-pad: 12px 6px; letter-spacing: 0; padding: 0; }
  .compact :global(.er-mb .mb-it) { min-height: 42px; }
  .compact .ctl { grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 3px 4px 5px; } .compact .ctl .eb:nth-child(n) { grid-column: auto; min-height: 42px; }
  .compact .er input, .compact input { font-size: 16px; min-height: 42px; }
  .compact .ls button { min-height: 42px; } .compact .ck { min-height: 42px; } .compact .ar { width: 42px; height: 42px; } .compact .mg { grid-template-columns: 1fr; }
  .compact .ft { flex-wrap: wrap; } .compact .inf { flex-wrap: wrap; justify-content: center; }
</style>
