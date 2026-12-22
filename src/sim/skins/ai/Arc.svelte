<!--
  Arc (The Browser Company), macOS, 2026, and the browsers that carry it on: Ardia, Bark, Cra, Crest,
  Dew, Nook, Ora, Yab, Zephium. What each of them does differently is in arc/kin.ts. The sidebar is the browser: Favorites shared by every
  space, then the space's Pinned tabs, then Today tabs that archive themselves after a set time.
  Spaces have their own colours and are switched by swiping. Cmd+T opens the command bar; Split
  View, Peek, Little Arc, Boosts and the Library all work on the simulated web.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import { fly } from "svelte/transition";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { savePage } from "$sim/parts/menus";
  import AiFavicon from "./shared/AiFavicon.svelte";
  import AiPageView from "./shared/AiPageView.svelte";
  import ArcCommandBar, { type CmdAction } from "./arc/ArcCommandBar.svelte";
  import ArcBoost from "./arc/ArcBoost.svelte";
  import ArcLibrary, { type Archived, type Saved } from "./arc/ArcLibrary.svelte";
  import ArcMini from "./arc/ArcMini.svelte";
  import ArcMenu, { type AItem } from "./arc/ArcMenu.svelte";
  import { boostCss, newBoost, hostOf, pageKey, pathOf, type Boost } from "./arc/boost";
  import { copyText } from "./shared/util";
  import { trackersFor } from "$sim/skins/webkit/wk.svelte";
  import { kinOf, type Pair } from "./arc/kin";
  import KinAsk from "./arc/KinAsk.svelte";
  import ZephHome from "./arc/ZephHome.svelte";
  import ZephWork from "./arc/ZephWork.svelte";
  import BarkAgents from "./arc/BarkAgents.svelte";
  import { seedTab } from "$sim/skins/ios/parts/phone.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();

  interface Space { id: string; name: string; icon: string; h1: number; h2: number; s: number; bg?: Pair }
  interface Pin { id: string; url: string; title: string; space?: string; folder?: string }
  interface Folder { id: string; name: string; space: string; open: boolean }
  interface Meta { space: string; pin?: string; seen: number; born: number; agent?: string }

  // svelte-ignore state_referenced_locally
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const k = kinOf(b.id);
  /** What the browser calls two pages side by side. */
  const sv = k.splitName ?? "Split View";
  const tt = (p: Pair) => t(p[0], p[1]);
  // svelte-ignore state_referenced_locally
  sim.start = k.work ? "newtab" : "home.ice/";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "home.ice/";

  const THEMES: { ru: string; en: string; h1: number; h2: number; s: number }[] = [
    { ru: "Лёд", en: "Ice", h1: 205, h2: 186, s: 1 },
    { ru: "Лаванда", en: "Lavender", h1: 262, h2: 312, s: 1 },
    { ru: "Закат", en: "Sunset", h1: 26, h2: 344, s: 1 },
    { ru: "Мята", en: "Mint", h1: 152, h2: 178, s: .9 },
    { ru: "Роза", en: "Rose", h1: 338, h2: 14, s: .95 },
    { ru: "Солнце", en: "Sun", h1: 44, h2: 80, s: .95 },
    { ru: "Графит", en: "Graphite", h1: 220, h2: 230, s: .12 },
  ];
  const ICONS = ["planet", "game-controller", "briefcase", "leaf", "rocket", "star-four", "heart", "lightbulb", "music-notes", "graduation-cap", "fire", "moon-stars"];
  const AFTER: [number, string, string][] = [
    [60e3, "1 минуту (ускорено)", "1 minute (sped up)"], [5 * 60e3, "5 минут (ускорено)", "5 minutes (sped up)"],
    [12 * 3600e3, "12 часов", "12 hours"], [24 * 3600e3, "24 часа", "24 hours"], [7 * 86400e3, "7 дней", "7 days"], [30 * 86400e3, "30 дней", "30 days"],
  ];

  // ---------- persistent state ----------
  // svelte-ignore state_referenced_locally
  const g = <T,>(k: string, d: T): T => sim.getState(k, d);
  let spaces = $state<Space[]>(g("spaces", k.spaces.map((x) => ({ ...x, name: tt(x.name) }))));
  let favs = $state<Pin[]>(g("favs", k.favs.map((x) => ({ ...x, title: tt(x.title) }))));
  let pins = $state<Pin[]>(g("pins", k.pins.map((x) => ({ ...x, title: tt(x.title) }))));
  let folders = $state<Folder[]>(g("folders", k.folder ? [{ ...k.folder, name: tt(k.folder.name), open: true }] : []));
  /** Address in the sidebar or in a bar over the page. */
  let bar = $state<"side" | "top">(g("bar", k.bar));
  let unblocked = $state<string[]>(g("unblocked", []));
  let blockedTotal = $state<number>(g("blocked", 0));
  /** Crest: sites opened in WebKit instead of Chromium. */
  let inWebkit = $state<string[]>(g("webkit", []));
  let archive = $state<Archived[]>(g("archive", []));
  let saved = $state<Saved[]>(g("saved", []));
  let boosts = $state<Record<string, Boost>>(g("boosts", {}));
  let after = $state<number>(g("after", 12 * 3600e3));
  let space = $state<string>(g("space", "s1"));
  let showSide = $state<boolean>(g("side", true));
  // svelte-ignore state_referenced_locally
  if (!spaces.some((s) => s.id === space)) space = spaces[0].id;
  $effect(() => sim.setState("spaces", $state.snapshot(spaces)));
  $effect(() => sim.setState("favs", $state.snapshot(favs)));
  $effect(() => sim.setState("pins", $state.snapshot(pins)));
  $effect(() => sim.setState("archive", $state.snapshot(archive)));
  $effect(() => sim.setState("saved", $state.snapshot(saved)));
  $effect(() => sim.setState("boosts", $state.snapshot(boosts)));
  $effect(() => sim.setState("after", after));
  $effect(() => sim.setState("space", space));
  $effect(() => sim.setState("side", showSide));
  $effect(() => sim.setState("folders", $state.snapshot(folders)));
  $effect(() => sim.setState("bar", bar));
  $effect(() => sim.setState("unblocked", $state.snapshot(unblocked)));
  $effect(() => sim.setState("blocked", blockedTotal));
  $effect(() => sim.setState("webkit", $state.snapshot(inWebkit)));

  // ---------- tabs in spaces ----------
  let meta = $state<Record<number, Meta>>({});
  const urlOf = (x: Tab) => x.h[x.i] ?? "";
  const isFav = (id?: string) => !!id && favs.some((f) => f.id === id);
  const bound = (pinId: string) => sim.tabs.find((x) => meta[x.id]?.pin === pinId);
  const nid = (p: string) => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
  const spaceName = (id?: string) => spaces.find((s) => s.id === id)?.name ?? "";

  $effect(() => {
    for (const x of sim.tabs) if (!meta[x.id]) meta[x.id] = { space: untrack(() => space), seen: Date.now(), born: Date.now() };
  });
  // The active tab decides the space (picking another space's tab from the command bar moves there).
  $effect(() => {
    const x = sim.tab;
    const m = x && meta[x.id];
    if (!m) return;
    m.seen = Date.now();
    const cur = untrack(() => space);
    if (!isFav(m.pin) && m.space !== cur) { dir = spaces.findIndex((s) => s.id === m.space) > spaces.findIndex((s) => s.id === cur) ? 1 : -1; space = m.space; }
  });
  // Pinned titles follow the page while it is on the pinned address.
  $effect(() => {
    for (const x of sim.tabs) {
      const p = [...favs, ...pins].find((q) => q.id === meta[x.id]?.pin);
      if (p && x.title && !x.busy && urlOf(x) === p.url && p.title !== x.title) p.title = x.title;
    }
  });

  const cur = $derived(spaces.find((s) => s.id === space) ?? spaces[0]);
  const today = $derived(sim.tabs.filter((x) => { const m = meta[x.id]; return m && m.space === space && !m.pin && !m.agent && urlOf(x) !== "newtab"; }).sort((a, z) => meta[z.id].born - meta[a.id].born));
  const agentTabs = $derived(sim.tabs.filter((x) => meta[x.id]?.agent && meta[x.id].space === space));
  const agentGroups = $derived([...new Set(agentTabs.map((x) => meta[x.id].agent!))].map((g) => ({ g, tabs: agentTabs.filter((x) => meta[x.id].agent === g) })));
  const spacePins = $derived(pins.filter((p) => p.space === space && !folders.some((f) => f.id === p.folder)));
  const spaceFolders = $derived(folders.filter((f) => f.space === space));
  const host = $derived(hostOf(sim.url));
  const pathLabel = $derived(display(sim.url, true).replace(/^[^/?]+/, "").replace(/^\/$/, ""));
  const isSite = $derived(!!sim.url && sim.url !== "newtab" && !sim.url.startsWith("about:"));

  // ---------- the blocker (Ardia, Zephium) and the engine of a site (Crest) ----------
  const blocking = $derived(!unblocked.includes(host));
  const hits = $derived(k.blocker && isSite && blocking ? trackersFor(sim.url) : []);
  let counted = "";
  $effect(() => {
    const key = sim.tab?.busy || !isSite ? "" : sim.url + "#" + sim.visits.length;
    if (!key || key === counted) return;
    counted = key;
    if (hits.length) blockedTotal = untrack(() => blockedTotal) + hits.length;
  });
  function toggleBlock() { unblocked = blocking ? [...unblocked, host] : unblocked.filter((h) => h !== host); sim.reload(); }
  const webkit = $derived(inWebkit.includes(host));
  function setEngine(wk: boolean) {
    if (wk === webkit) return;
    inWebkit = wk ? [...inWebkit, host] : inWebkit.filter((h) => h !== host);
    sim.reload();
    say(wk ? t(`${host} теперь открывается в WebKit`, `${host} now opens in WebKit`) : t(`${host} теперь открывается в Chromium`, `${host} now opens in Chromium`));
  }
  function engineMenu(e: MouseEvent) {
    e.stopPropagation();
    const o = root!.getBoundingClientRect(), q = (e.currentTarget as HTMLElement).getBoundingClientRect();
    menu = { x: Math.min(q.left - o.left, o.width - 240), y: q.bottom - o.top + 6, items: [
      { label: t(`Движок для ${host}`, `Engine for ${host}`), disabled: true },
      { label: "Chromium", checked: !webkit, act: () => setEngine(false) },
      { label: "WebKit", checked: webkit, act: () => setEngine(true) },
      { sep: true },
      { label: t("Скопировать ссылку", "Copy URL"), icon: "link", act: copyUrl },
      { label: t("Найти на странице", "Find on Page"), icon: "magnifying-glass", act: () => (finding = true) },
    ] };
  }

  function bindNew(url: string, pin?: Pin, sp = space) {
    sim.newTab(url);
    meta[sim.tab.id] = { space: pin?.space ?? sp, pin: pin?.id, seen: Date.now(), born: Date.now() };
  }
  function openPin(p: Pin) {
    const x = bound(p.id);
    if (x) sim.switchTab(sim.tabs.indexOf(x)); else bindNew(p.url, p);
    drawer = false;
  }
  function select(x: Tab) { sim.switchTab(sim.tabs.indexOf(x)); drawer = false; }
  function open(url: string, mode: "new" | "edit" = "new") {
    if (mode === "edit" || sim.url === "newtab") sim.go(url); else bindNew(url);
  }
  function closeTab(x: Tab, auto = false) {
    const m = meta[x.id];
    const u = urlOf(x);
    if (u && u !== "newtab" && !m?.pin) archive = [...archive, { url: u, title: x.title, at: Date.now(), space: spaceName(m?.space), auto }].slice(-60);
    if (split && (split.a === x.id || split.b === x.id)) split = null;
    if (sim.tab === x) {
      const next = sim.tabs.filter((y) => y !== x && meta[y.id]?.space === (m?.space ?? space) && !isFav(meta[y.id]?.pin) && urlOf(y) !== "newtab").sort((a, z) => meta[z.id].seen - meta[a.id].seen)[0];
      if (next) sim.switchTab(sim.tabs.indexOf(next)); else bindNew("newtab", undefined, m?.space ?? space);
    }
    const i = sim.tabs.indexOf(x);
    if (i >= 0 && sim.tabs.length > 1) sim.closeTab(i);
    delete meta[x.id];
  }
  function goSpace(id: string, d?: number) {
    if (id === space || !spaces.some((s) => s.id === id)) return;
    const leaving = sim.tab;
    dir = d ?? (spaces.findIndex((s) => s.id === id) > spaces.findIndex((s) => s.id === space) ? 1 : -1);
    space = id;
    const mine = sim.tabs.filter((x) => meta[x.id]?.space === id && !isFav(meta[x.id]?.pin)).sort((a, z) => meta[z.id].seen - meta[a.id].seen);
    if (mine[0]) sim.switchTab(sim.tabs.indexOf(mine[0])); else bindNew("newtab", undefined, id);
    if (leaving && urlOf(leaving) === "newtab" && sim.tabs.length > 1 && leaving !== sim.tab) { sim.closeTab(sim.tabs.indexOf(leaving)); delete meta[leaving.id]; }
  }
  const stepSpace = (d: number) => { const i = spaces.findIndex((s) => s.id === space) + d; if (spaces[i]) goSpace(spaces[i].id, d); };

  // pin / favorite / unpin
  function pinTab(x: Tab, sp = space) {
    const p: Pin = { id: nid("p"), url: urlOf(x), title: x.title, space: sp };
    pins = [...pins, p];
    meta[x.id] = { ...meta[x.id], pin: p.id, space: sp };
    say(t("Вкладка закреплена", "Tab pinned"));
  }
  function favTab(x: Tab) {
    if (favs.length >= 12) { say(t("Избранное заполнено", "Favorites are full")); return; }
    const p: Pin = { id: nid("f"), url: urlOf(x), title: x.title };
    favs = [...favs, p];
    meta[x.id] = { ...meta[x.id], pin: p.id };
  }
  function unpin(p: Pin) {
    const x = bound(p.id);
    pins = pins.filter((q) => q.id !== p.id);
    favs = favs.filter((q) => q.id !== p.id);
    if (x) meta[x.id] = { ...meta[x.id], pin: undefined, space, born: Date.now() };
  }
  function pinToFav(p: Pin) {
    pins = pins.filter((q) => q.id !== p.id);
    favs = [...favs, { id: p.id, url: p.url, title: p.title }];
  }
  function favToPin(p: Pin) {
    favs = favs.filter((q) => q.id !== p.id);
    pins = [...pins, { ...p, space }];
    const x = bound(p.id);
    if (x) meta[x.id].space = space;
  }
  function newFolder(p?: Pin) {
    sim.prompt(t("Название папки", "Folder name"), "", (v) => {
      const f: Folder = { id: nid("d"), name: v.trim() || t("Новая папка", "New Folder"), space: p?.space ?? space, open: true };
      folders = [...folders, f];
      if (p) p.folder = f.id;
    }, { title: t("Новая папка", "New Folder") });
  }
  const toFolder = (p: Pin): AItem[] => [
    ...folders.filter((f) => f.space === p.space).map((f) => ({ label: f.name, icon: "folder-open", checked: p.folder === f.id, act: () => (p.folder = p.folder === f.id ? undefined : f.id) })),
    { label: t("Новая папка...", "New Folder..."), icon: "plus", act: () => newFolder(p) },
  ];
  function folderMenu(e: MouseEvent, f: Folder) {
    ctx(e, [
      { label: t("Переименовать...", "Rename..."), icon: "pencil-simple", act: () => sim.prompt(t("Название папки", "Folder name"), f.name, (v) => { if (v.trim()) f.name = v.trim(); }, { title: k.name }) },
      { label: t("Открыть все вкладки", "Open All Tabs"), icon: "tabs", act: () => { for (const p of pins.filter((q) => q.folder === f.id)) openPin(p); } },
      { label: t("Убрать папку, вкладки оставить", "Remove Folder, Keep Tabs"), icon: "trash", act: () => { for (const p of pins) if (p.folder === f.id) p.folder = undefined; folders = folders.filter((x) => x.id !== f.id); } },
    ]);
  }
  function togglePin() {
    const x = sim.tab;
    if (!x || urlOf(x) === "newtab") return;
    const m = meta[x.id];
    const p = [...favs, ...pins].find((q) => q.id === m?.pin);
    if (p) { unpin(p); say(t("Откреплено", "Unpinned")); } else pinTab(x);
  }

  // ---------- archive timer ----------
  let now = $state(Date.now());
  $effect(() => {
    if (!k.timer) return;
    const id = setInterval(() => {
      now = Date.now();
      const act = sim.tab;
      if (act && meta[act.id]) meta[act.id].seen = now;
      if (split) for (const sid of [split.a, split.b]) if (meta[sid]) meta[sid].seen = now;
      for (const x of [...sim.tabs]) {
        const m = meta[x.id];
        if (!m || m.pin || x === sim.tab || urlOf(x) === "newtab") continue;
        if (now - m.seen > after) { closeTab(x, true); say(t(`«${x.title}» ушла в архив`, `“${x.title}” was archived`)); }
      }
    }, 1000);
    return () => clearInterval(id);
  });
  const left = (x: Tab) => { const s = Math.max(0, Math.ceil((after - (now - (meta[x.id]?.seen ?? now))) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const afterLabel = $derived(t(...(AFTER.find(([ms]) => ms === after) ?? AFTER[2]).slice(1) as [string, string]));
  const afterShort = $derived(after < 3600e3 ? `${after / 60e3} ${t("мин", "min")}` : after < 86400e3 * 2 ? `${after / 3600e3} ${t("ч", "h")}` : `${after / 86400e3} ${t("дн", "d")}`);

  // ---------- overlays ----------
  let cmd = $state<null | "new" | "edit">(null);
  let lib = $state(false);
  let boostOpen = $state(false);
  let zapping = $state(false);
  let zapBox = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let peek = $state<string | null>(null);
  let little = $state<string | null>(null);
  let menu = $state<{ x: number; y: number; items: AItem[] } | null>(null);
  let toast = $state("");
  let finding = $state(false);
  let findQ = $state("");
  let split = $state<{ a: number; b: number; r: number } | null>(null);
  let drawer = $state(false);
  let reveal = $state(false);
  let dir = $state(1);
  let asking = $state(false);
  let working = $state(false);
  // Bark: agents work in tabs of their own, opened in the background; the sidebar shows them apart.
  let agentsOpen = $state(false);
  const agentsWere = () => sim.getState("agents.on", false);
  let agentsOn = $state(agentsWere());
  let agentLive = $state(false);
  let agentPanel = $state<{ stop: () => void }>();
  $effect(() => sim.setState("agents.on", agentsOn));
  function spawnAgentTab(url: string, group: string) {
    if (sim.tabs.some((y) => meta[y.id]?.agent && urlOf(y) === url)) return;
    sim.tabs.push(Object.assign(seedTab(sim, url), { busy: true, progress: .35 }));
    const x = sim.tabs[sim.tabs.length - 1];
    meta[x.id] = { space, seen: Date.now(), born: Date.now(), agent: group };
    sim.later(() => { x.busy = false; x.progress = 1; }, 700);
  }
  let guard = $state(false);
  let root = $state<HTMLDivElement>();
  let toastT: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { toast = s; clearTimeout(toastT); toastT = setTimeout(() => (toast = ""), 2000); }

  function copyUrl() { if (isSite) { copyText(display(sim.url, false)); say(t("Ссылка скопирована", "Copied URL to clipboard")); } }
  function toggleSide() { if (compact) drawer = !drawer; else { showSide = !showSide; reveal = false; } }
  function openBoost() {
    if (!isSite) return;
    if (!boosts[host]) boosts[host] = newBoost();
    boostOpen = true; cmd = null;
  }
  function savePg() {
    if (!isSite) return;
    savePage(sim);
    saved = [...saved, { url: sim.url, title: sim.tab.title, at: Date.now(), file: (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html" }];
    say(t("Страница сохранена в «Загрузки»", "Page saved to Downloads"));
  }
  function newSplit() {
    const a = sim.tab;
    if (!a) return;
    bindNew("newtab", undefined, meta[a.id]?.space ?? space);
    split = { a: a.id, b: sim.tab.id, r: 0.5 };
    cmd = "edit";
  }
  function splitWith(x: Tab) {
    const a = sim.tab;
    if (!a || a === x) return;
    if (meta[x.id] && !isFav(meta[x.id].pin)) meta[x.id].space = meta[a.id]?.space ?? space;
    split = { a: a.id, b: x.id, r: 0.5 };
  }
  function newSpace() {
    sim.prompt(t("Название", "Name"), "", (v) => {
      const name = v.trim() || tt(k.w.newOne);
      const th = THEMES[spaces.length % THEMES.length];
      const s: Space = { id: nid("s"), name, icon: ICONS[spaces.length % ICONS.length], h1: th.h1, h2: th.h2, s: th.s };
      spaces = [...spaces, s];
      goSpace(s.id, 1);
    }, { title: tt(k.w.newOne) });
  }
  function deleteSpace(s: Space) {
    if (spaces.length < 2) return;
    sim.confirm(t(`Удалить «${s.name}» и все вкладки внутри?`, `Delete “${s.name}” and its tabs?`), () => {
      const other = spaces.find((x) => x.id !== s.id)!;
      goSpace(other.id);
      for (const x of [...sim.tabs]) if (meta[x.id]?.space === s.id && !isFav(meta[x.id]?.pin)) closeTab(x);
      pins = pins.filter((p) => p.space !== s.id);
      folders = folders.filter((f) => f.space !== s.id);
      spaces = spaces.filter((x) => x.id !== s.id);
    }, { title: k.name });
  }
  function reopen() {
    const a = archive[archive.length - 1];
    if (a) { archive = archive.slice(0, -1); bindNew(a.url); } else sim.reopenClosed();
  }
  function restore(i: number) {
    const a = archive[i];
    archive = archive.filter((_, k) => k !== i);
    bindNew(a.url);
    lib = false;
  }
  function clearToday() {
    for (const x of [...today]) closeTab(x);
    say(tt(k.w.archived));
  }

  const actions = $derived<CmdAction[]>([
    ...(k.split ? [{ id: "split", label: t(`Новый ${sv}`, `New ${sv}`), icon: "columns", keys: "⌃⇧=", run: newSplit }] : []),
    ...(k.little ? [{ id: "little", label: t(`Новое окно ${k.little}`, `New ${k.little}`), icon: "app-window", keys: "⌥⌘N", run: () => (little = "") }] : []),
    ...(k.ask ? [{ id: "ask", label: t(`Спросить ${k.ask} о странице`, `Ask ${k.ask} about this page`), icon: "sparkle", keys: "⌘E", run: () => (asking = true) }] : []),
    ...(k.work ? [{ id: "work", label: t("Открыть Work", "Open Work"), icon: "briefcase", run: () => (working = true) }] : []),
    ...(k.agents ? [{ id: "agents", label: agentsOn ? t("Агенты", "Agents") : t("Включить управление агентами", "Turn On Agent Control"), icon: "robot", run: () => (agentsOpen = true) }] : []),
    ...(k.barMoves ? [{ id: "bar", label: bar === "top" ? t("Адрес в боковую панель", "Move Address Bar to Sidebar") : t("Адрес над страницей", "Move Address Bar over the Page"), icon: "layout", run: () => (bar = bar === "top" ? "side" : "top") }] : []),
    ...(isSite ? [
      ...(k.boosts ? [{ id: "boost", label: t("Буст для этого сайта", "Boost this site"), icon: "paint-brush", run: openBoost }] : []),
      ...(k.engines ? [{ id: "engine", label: webkit ? t("Открыть сайт в Chromium", "Open Site in Chromium") : t("Открыть сайт в WebKit", "Open Site in WebKit"), icon: "cpu", run: () => setEngine(!webkit) }] : []),
      ...(k.blocker ? [{ id: "guard", label: blocking ? t("Не блокировать рекламу на этом сайте", "Allow Ads on This Site") : t("Блокировать рекламу на этом сайте", "Block Ads on This Site"), icon: "shield", run: toggleBlock }] : []),
      { id: "copy", label: t("Скопировать ссылку", "Copy URL"), icon: "link", keys: "⇧⌘C", run: copyUrl },
      { id: "pin", label: meta[sim.tab?.id]?.pin ? t("Открепить вкладку", "Unpin Tab") : t("Закрепить вкладку", "Pin Tab"), icon: "push-pin", keys: "⌘D", run: togglePin },
      { id: "save", label: t("Сохранить страницу", "Save Page"), icon: "download-simple", run: savePg },
      { id: "find", label: t("Найти на странице", "Find on Page"), icon: "magnifying-glass", keys: "⌘F", run: () => (finding = true) },
    ] : []),
    { id: "side", label: showSide ? t("Скрыть боковую панель", "Hide Sidebar") : t("Показать боковую панель", "Show Sidebar"), icon: "sidebar-simple", keys: "⌘S", run: toggleSide },
    { id: "lib", label: tt(k.w.library), icon: "archive", run: () => (lib = true) },
    { id: "space", label: tt(k.w.newOne), icon: "plus-circle", run: newSpace },
    { id: "reopen", label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", keys: "⇧⌘T", run: reopen },
    ...spaces.filter((s) => s.id !== space).map((s, i) => ({ id: "go-" + s.id, label: t(`Перейти в «${s.name}»`, `Switch to ${s.name}`), icon: s.icon, keys: `⌃${spaces.indexOf(s) + 1}`, run: () => goSpace(s.id) })),
  ]);

  // ---------- context menus ----------
  function ctx(e: MouseEvent, items: AItem[]) {
    e.preventDefault();
    const o = root!.getBoundingClientRect();
    menu = { x: e.clientX - o.left, y: e.clientY - o.top, items };
  }
  const moveTo = (x: Tab): AItem[] => spaces.filter((s) => s.id !== meta[x.id]?.space).map((s) => ({ label: s.name, icon: s.icon, act: () => { meta[x.id].space = s.id; if (sim.tab === x) { dir = 1; space = s.id; } } }));
  function tabMenu(e: MouseEvent, x: Tab) {
    const active = sim.tab === x;
    ctx(e, [
      ...(k.split ? [{ label: t(`Открыть в ${sv}`, `Open in ${sv}`), icon: "columns", disabled: active || !!split, act: () => splitWith(x) }] : []),
      { label: t("Закрепить", "Pin Tab"), icon: "push-pin", act: () => pinTab(x) },
      { label: t("В избранное", "Add to Favorites"), icon: "star", act: () => favTab(x) },
      { label: tt(k.w.into), icon: "squares-four", disabled: spaces.length < 2, sub: moveTo(x) },
      { sep: true },
      { label: t("Скопировать ссылку", "Copy Link"), icon: "link", act: () => { copyText(display(urlOf(x), false)); say(t("Ссылка скопирована", "Copied URL to clipboard")); } },
      { label: t("Дублировать", "Duplicate"), icon: "copy", act: () => sim.duplicateTab(sim.tabs.indexOf(x)) },
      { sep: true },
      { label: t("Закрыть вкладку", "Close Tab"), icon: "x", act: () => closeTab(x) },
    ]);
  }
  function pinMenu(e: MouseEvent, p: Pin, fav: boolean) {
    const x = bound(p.id);
    ctx(e, [
      ...(k.split ? [{ label: t(`Открыть в ${sv}`, `Open in ${sv}`), icon: "columns", disabled: !x || sim.tab === x || !!split, act: () => x && splitWith(x) }] : []),
      ...(x && urlOf(x) !== p.url ? [{ label: t("Вернуть закреплённый адрес", "Back to Pinned URL"), icon: "arrow-u-up-left", act: () => { select(x); sim.go(p.url); } }] : []),
      { label: t("Переименовать...", "Rename..."), icon: "pencil-simple", act: () => sim.prompt(t("Название", "Title"), p.title, (v) => { if (v.trim()) p.title = v.trim(); }, { title: k.name }) },
      fav ? { label: t("Убрать из избранного", "Remove from Favorites"), icon: "star", act: () => unpin(p) } : { label: t("В избранное", "Add to Favorites"), icon: "star", act: () => pinToFav(p) },
      ...(k.folders && !fav ? [{ label: t("В папку", "Move to Folder"), icon: "folder-open", sub: toFolder(p) }] : []),
      fav ? { label: t("Закрепить здесь", "Pin to This Space"), icon: "push-pin", act: () => favToPin(p) } : { label: t("Открепить", "Unpin Tab"), icon: "push-pin-simple", act: () => unpin(p) },
      { sep: true },
      { label: t("Скопировать ссылку", "Copy Link"), icon: "link", act: () => { copyText(display(p.url, false)); say(t("Ссылка скопирована", "Copied URL to clipboard")); } },
      { label: t("Выгрузить вкладку", "Close Tab"), icon: "x", disabled: !x, act: () => x && closeTab(x) },
    ]);
  }
  function spaceMenu(e: MouseEvent) {
    const s = cur;
    ctx(e, [
      { label: t("Переименовать...", "Rename..."), icon: "pencil-simple", act: () => sim.prompt(t("Название", "Name"), s.name, (v) => { if (v.trim()) s.name = v.trim(); }, { title: k.name }) },
      { label: t("Значок", "Icon"), icon: s.icon, sub: ICONS.map((ic) => ({ label: ic.replace(/-/g, " "), icon: ic, checked: s.icon === ic, act: () => (s.icon = ic) })) },
      { label: k.name === "Crest" ? "Crest Studio" : t("Тема", "Theme"), icon: "palette", sub: THEMES.map((th) => ({ label: t(th.ru, th.en), icon: "circle", checked: !s.bg && s.h1 === th.h1 && s.h2 === th.h2, act: () => { s.h1 = th.h1; s.h2 = th.h2; s.s = th.s; s.bg = undefined; } })) },
      { sep: true },
      { label: tt(k.w.newOne), icon: "plus-circle", act: newSpace },
      ...(k.folders ? [{ label: t("Новая папка...", "New Folder..."), icon: "folder-open", act: () => newFolder() }] : []),
      ...(k.barMoves ? [{ label: t("Адрес в боковой панели", "Address Bar in Sidebar"), icon: "layout", checked: bar === "side", act: () => (bar = bar === "side" ? "top" : "side") }] : []),
      { label: k.name === "Arc" ? t("Очистить «Сегодня»", "Clear Today") : t("Закрыть все вкладки", "Close All Tabs"), icon: "archive", disabled: !today.length, act: clearToday },
      { label: t("Удалить", "Delete"), icon: "trash", danger: true, disabled: spaces.length < 2, act: () => deleteSpace(s) },
    ]);
  }
  function plusMenu(e: MouseEvent) {
    const o = root!.getBoundingClientRect(), r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: AItem[] = [
      { label: tt(k.w.newOne), icon: "squares-four", act: newSpace },
      ...(k.folders ? [{ label: t("Новая папка...", "New Folder..."), icon: "folder-open", act: () => newFolder() }] : []),
      ...(k.split ? [{ label: t(`Новый ${sv}`, `New ${sv}`), icon: "columns", act: newSplit }] : []),
      ...(k.little ? [{ label: t(`Новое окно ${k.little}`, `New ${k.little}`), icon: "app-window", act: () => (little = "") }] : []),
      { label: t("Новая вкладка", "New Tab"), icon: "plus", act: () => (cmd = "new") },
    ];
    const h = items.length * 32 + 22;
    menu = { x: r.left - o.left, y: r.top - o.top > h + 8 ? r.top - o.top - h : r.bottom - o.top + 4, items };
  }
  function afterMenu(e: MouseEvent) {
    const o = root!.getBoundingClientRect(), r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    menu = { x: r.left - o.left, y: r.bottom - o.top + 4, items: [
      { label: t("Убирать открытые вкладки через:", "Archive open tabs after:"), disabled: true },
      ...AFTER.map(([ms, ru, en]) => ({ label: t(ru, en), checked: after === ms, act: () => { after = ms; for (const x of sim.tabs) if (meta[x.id]) meta[x.id].seen = Date.now(); } })),
      { sep: true },
      { label: tt(k.w.archive), icon: "archive", act: () => (lib = true) },
    ] };
  }

  // ---------- drag and drop between Favorites, Pinned and Today ----------
  let drag: { kind: "tab"; id: number } | { kind: "pin"; id: string } | null = null;
  let over = $state<"" | "fav" | "pin" | "today">("");
  function dropOn(zone: "fav" | "pin" | "today") {
    const d = drag;
    drag = null; over = "";
    if (!d) return;
    if (d.kind === "tab") {
      const x = sim.tabs.find((y) => y.id === d.id);
      if (!x) return;
      if (zone === "fav") favTab(x); else if (zone === "pin") pinTab(x);
      return;
    }
    const p = [...favs, ...pins].find((q) => q.id === d.id);
    if (!p) return;
    const fav = isFav(p.id);
    if (zone === "today") unpin(p);
    else if (zone === "fav" && !fav) pinToFav(p);
    else if (zone === "pin" && fav) favToPin(p);
  }
  const dz = (zone: "fav" | "pin" | "today") => ({
    ondragover: (e: DragEvent) => { if (drag) { e.preventDefault(); over = zone; } },
    ondragleave: () => { if (over === zone) over = ""; },
    ondrop: (e: DragEvent) => { e.preventDefault(); dropOn(zone); },
  });

  // ---------- swiping between spaces ----------
  let sw: { x: number; y: number } | null = null;
  let swiped = false, acc = 0, lastWheel = 0;
  function swDown(e: PointerEvent) { if (e.button === 0) { sw = { x: e.clientX, y: e.clientY }; swiped = false; } }
  function swMove(e: PointerEvent) {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { swiped = true; sw = null; stepSpace(dx < 0 ? 1 : -1); }
  }
  function swWheel(e: WheelEvent) {
    if (Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5) return;
    acc += e.deltaX;
    const n = performance.now();
    if (Math.abs(acc) > 90 && n - lastWheel > 500) { stepSpace(acc > 0 ? 1 : -1); acc = 0; lastWheel = n; }
  }

  // ---------- page panes: Peek, Zap ----------
  function paneClick(e: MouseEvent) {
    if (zapping) {
      e.preventDefault(); e.stopPropagation();
      const pr = (e.currentTarget as HTMLElement).querySelector(".vp .pr");
      const el = e.target as Element;
      if (!pr || !pr.contains(el) || el === pr) return;
      const p = pathOf(el, pr);
      const bst = boosts[host];
      if (!p || !bst) return;
      const k = pageKey(sim.url);
      bst.zaps = { ...bst.zaps, [k]: [...(bst.zaps[k] ?? []), p] };
      zapBox = null;
      return;
    }
    const a = (e.target as Element).closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) return;
    const u = normalize(href);
    if (!u) return;
    const m = meta[sim.tab?.id];
    if (e.shiftKey || (m?.pin && hostOf(u) !== host)) { e.preventDefault(); e.stopPropagation(); peek = u; }
  }
  function paneMove(e: PointerEvent) {
    if (!zapping) return;
    const pane = e.currentTarget as HTMLElement;
    const pr = pane.querySelector(".vp .pr");
    const el = e.target as Element;
    if (!pr || !pr.contains(el) || el === pr) { zapBox = null; return; }
    const r = el.getBoundingClientRect(), o = pane.getBoundingClientRect();
    zapBox = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
  }
  const css = $derived(boostCss(boosts));

  // split view resizing
  let stage = $state<HTMLElement>();
  function resize(e: PointerEvent) {
    if (!split || !stage) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const r = stage.getBoundingClientRect();
    const mv = (ev: PointerEvent) => { if (split) split.r = Math.min(.8, Math.max(.2, compact ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width)); };
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", up);
  }
  const splitTabs = $derived(split ? [split.a, split.b].map((id) => sim.tabs.find((x) => x.id === id)).filter((x): x is Tab => !!x) : []);
  const inSplit = $derived(splitTabs.length === 2 && splitTabs.includes(sim.tab));
  $effect(() => { if (split && splitTabs.length < 2) split = null; });

  // find bar
  $effect(() => { if (finding) queueMicrotask(() => root?.querySelector<HTMLInputElement>(".fb input")?.focus()); });

  // ---------- keys ----------
  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (menu) { menu = null; return true; }
      if (cmd) { cmd = null; return true; }
      if (zapping) { zapping = false; zapBox = null; return true; }
      if (boostOpen) { boostOpen = false; return true; }
      if (peek) { peek = null; return true; }
      if (little !== null) { little = null; return true; }
      if (lib) { lib = false; return true; }
      if (guard) { guard = false; return true; }
      if (asking) { asking = false; return true; }
      if (working) { working = false; return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (drawer) { drawer = false; return true; }
      return false;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (!mod) return false;
    const c = e.code;
    if (c === "KeyT") { if (e.shiftKey) reopen(); else cmd = "new"; return true; }
    if (c === "KeyL") { cmd = "edit"; return true; }
    if (c === "KeyS" && !e.shiftKey) { toggleSide(); return true; }
    if (c === "KeyC" && e.shiftKey) { copyUrl(); return true; }
    if (c === "KeyN" && e.altKey && k.little) { little = ""; return true; }
    if (c === "KeyE" && k.ask) { asking = !asking; return true; }
    if (c === "Equal" && e.shiftKey && e.ctrlKey && k.split) { newSplit(); return true; }
    if (c === "KeyD") { togglePin(); return true; }
    if (c === "KeyW") { if (sim.tab) closeTab(sim.tab); return true; }
    if (c === "KeyF") { finding = true; return true; }
    if (c === "KeyR") { sim.reload(); return true; }
    if (c === "BracketLeft") { sim.back(); return true; }
    if (c === "BracketRight") { sim.fwd(); return true; }
    if (e.ctrlKey && /^Digit[1-9]$/.test(c)) { const s = spaces[+c.slice(5) - 1]; if (s) goSpace(s.id); return true; }
    return false;
  };

  // ---------- look ----------
  function themeOf(s: Space, dark: boolean) {
    const q = s.s, deep = dark || !!k.darkSide;
    if (s.bg) return { bg: s.bg[dark ? 1 : 0], dot: `hsl(${s.h1} ${Math.round(68 * q)}% ${deep ? 68 : 46}%)` };
    return deep
      ? { bg: `linear-gradient(170deg, hsl(${s.h1} ${Math.round(38 * q)}% 21%), hsl(${s.h2} ${Math.round(44 * q)}% 13%))`, dot: `hsl(${s.h1} ${Math.round(70 * q)}% 68%)` }
      : { bg: `linear-gradient(170deg, hsl(${s.h1} ${Math.round(72 * q)}% ${Math.round(85 + (1 - q) * 5)}%), hsl(${s.h2} ${Math.round(74 * q)}% ${Math.round(79 + (1 - q) * 8)}%))`, dot: `hsl(${s.h1} ${Math.round(68 * q)}% 46%)` };
  }
  const th = $derived(themeOf(cur, sim.dark));
  const spaceRows = $derived(spaces.map((s) => ({ id: s.id, name: s.name, icon: s.icon, bg: themeOf(s, sim.dark).bg, tabs: sim.tabs.filter((x) => meta[x.id]?.space === s.id && urlOf(x) !== "newtab").length + pins.filter((p) => p.space === s.id && !bound(p.id)).length })));
</script>

{#snippet row(x: Tab, title: string, opts: { pin?: Pin; fav?: boolean; timer?: boolean })}
  {@const active = sim.tab === x}
  <div class="row" class:on={active} role="button" tabindex="0" draggable="true"
    ondragstart={() => (drag = opts.pin ? { kind: "pin", id: opts.pin.id } : { kind: "tab", id: x.id })} ondragend={() => { drag = null; over = ""; }}
    onclick={() => select(x)} onkeydown={(e) => { if (e.key === "Enter") select(x); }}
    oncontextmenu={(e) => (opts.pin ? pinMenu(e, opts.pin, false) : tabMenu(e, x))} title={title}>
    <AiFavicon url={urlOf(x)} size={16} busy={x.busy} />
    <span class="rt">{title || t("Новая вкладка", "New Tab")}</span>
    {#if opts.pin && urlOf(x) !== opts.pin.url}
      <button class="ri" onclick={(e) => { e.stopPropagation(); select(x); sim.go(opts.pin!.url); }} title={t("Вернуть закреплённый адрес", "Back to Pinned URL")} aria-label={t("Вернуть закреплённый адрес", "Back to Pinned URL")}><Icon name="arrow-u-up-left" /></button>
    {/if}
    {#if opts.timer && after <= 5 * 60e3 && !active}<span class="tm" title={t("До архива", "Until archived")}>{left(x)}</span>{/if}
    {#if compact}<button class="ri more" onclick={(e) => { e.stopPropagation(); opts.pin ? pinMenu(e, opts.pin, false) : tabMenu(e, x); }} aria-label={t("Ещё", "More")}><Icon name="dots-three" /></button>{/if}
    <button class="ri x" onclick={(e) => { e.stopPropagation(); closeTab(x); }} aria-label={t("Закрыть", "Close")} title={opts.pin ? t("Выгрузить", "Close") : t("В архив", "Archive")}><Icon name="x" /></button>
  </div>
{/snippet}

{#snippet sideBtn()}<button class="ib" onclick={toggleSide} title={t("Боковая панель (⌘S)", "Toggle Sidebar (⌘S)")} aria-label={t("Боковая панель", "Toggle Sidebar")}><Icon name="sidebar-simple" /></button>{/snippet}
{#snippet navBtns()}
  <button class="ib" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
  <button class="ib" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" /></button>
  <button class="ib" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Стоп", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
{/snippet}
{#snippet libBtn()}<button class="ib" onclick={() => { lib = true; drawer = false; }} title={tt(k.w.library)} aria-label={tt(k.w.library)}><Icon name="archive" /></button>{/snippet}
{#snippet newRow()}<button class="row newt" onclick={() => (cmd = "new")}><Icon name="plus" /><span class="rt">{t("Новая вкладка", "New Tab")}</span></button>{/snippet}
{#snippet siteBtns()}
  {#if isSite}
    <button class="url-i" onclick={copyUrl} title={t("Скопировать ссылку (⇧⌘C)", "Copy URL (⇧⌘C)")} aria-label={t("Скопировать ссылку", "Copy URL")}><Icon name="link" /></button>
    {#if k.boosts}<button class="url-i" class:lit={boosts[host]?.on} onclick={openBoost} title={t("Буст для сайта", "Boost this site")} aria-label={t("Буст", "Boost")}><Icon name="paint-brush" /></button>{/if}
    {#if k.engines}<button class="url-i eng" class:wk={webkit} onclick={engineMenu} title={t("Движок сайта", "Engine for this site")} aria-label={t("Движок сайта", "Engine for this site")}>{#if webkit}WK{:else}<Icon name="sliders-horizontal" />{/if}</button>{/if}
    {#if k.blocker}<button class="url-i shown" class:off={!blocking} onclick={() => (guard = !guard)} title={t("Блокировщик", "Blocker")} aria-label={t("Блокировщик", "Blocker")}><Icon name={blocking ? "shield-check" : "shield-slash"} />{#if hits.length}<em>{hits.length}</em>{/if}</button>{/if}
  {/if}
{/snippet}
{#snippet pinRow(p: Pin)}
  {@const x = bound(p.id)}
  {#if x}{@render row(x, x.title || p.title, { pin: p })}
  {:else}
    <div class="row idle" role="button" tabindex="0" draggable="true" ondragstart={() => (drag = { kind: "pin", id: p.id })} ondragend={() => { drag = null; over = ""; }}
      onclick={() => openPin(p)} onkeydown={(e) => { if (e.key === "Enter") openPin(p); }} oncontextmenu={(e) => pinMenu(e, p, false)} title={p.title}>
      <AiFavicon url={p.url} size={16} /><span class="rt">{p.title}</span>
      {#if compact}<button class="ri more" onclick={(e) => { e.stopPropagation(); pinMenu(e, p, false); }} aria-label={t("Ещё", "More")}><Icon name="dots-three" /></button>{/if}
    </div>
  {/if}
{/snippet}

{#snippet sidebar()}
  <aside class="side" class:dk={k.darkSide} style:--th={th.bg} style:--dot={th.dot}>
    <div class="s-top">
      {#if !compact}<span class="lights"><button class="l-r" onclick={() => sim.exit()} aria-label={t("Закрыть окно", "Close window")}></button><i class="l-y"></i><i class="l-g"></i></span>{/if}
      {#if k.head === "left"}{@render sideBtn()}{/if}
      <span class="sp"></span>
      {#if bar === "side"}
        {#if k.head === "arc" || (k.head === "bare" && k.foot === "arc")}{@render sideBtn()}{/if}
        {@render navBtns()}
      {:else if compact}{@render sideBtn()}{/if}
    </div>
    {#if k.work}
      <div class="modes" role="radiogroup" aria-label={t("Режим", "Mode")}>
        <button role="radio" aria-checked={!working} class:on={!working} onclick={() => (working = false)}><Icon name="globe-simple" />Browse</button>
        <button role="radio" aria-checked={working} class:on={working} onclick={() => { working = true; drawer = false; }}><Icon name="briefcase" />Work</button>
      </div>
    {/if}
    {#if bar === "side"}
      <div class="url" class:busy={sim.tab?.busy}>
        {#if k.engines && isSite}<span class="url-l" title={t("Соединение защищено", "Connection is secure")}><Icon name="lock-simple" /></span>{/if}
        <button class="url-t" onclick={() => (cmd = isSite ? "edit" : "new")} title={isSite ? display(sim.url, false) : ""}>
          {#if isSite}<span><b>{host}</b>{#if k.engines || k.name === "Nook"}<i>{pathLabel}</i>{/if}</span>{:else}<span class="ph">{tt(k.field)}</span>{/if}
        </button>
        {@render siteBtns()}
        {#if sim.tab?.busy}<i class="url-p" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}
      </div>
    {/if}
    {#if !k.favDock}
    <div class="favs" class:drop={over === "fav"} {...dz("fav")} style:--fc={k.favCols}>
      {#each favs as f (f.id)}
        {@const x = bound(f.id)}
        <button class="fav" class:on={!!x && sim.tab === x} class:idle={!x} draggable="true" title={f.title}
          ondragstart={() => (drag = { kind: "pin", id: f.id })} ondragend={() => { drag = null; over = ""; }}
          onclick={() => openPin(f)} oncontextmenu={(e) => pinMenu(e, f, true)}><AiFavicon url={f.url} size={20} busy={x?.busy} /></button>
      {/each}
      {#if !favs.length}<span class="fav-hint">{t("Перетащите сюда вкладку", "Drag a tab here")}</span>{/if}
    </div>
    {/if}
    <div class="spv-wrap" onpointerdown={swDown} onpointermove={swMove} onpointerup={() => (sw = null)} onwheel={swWheel} onclickcapture={(e) => { if (swiped) { e.stopPropagation(); swiped = false; } }} role="presentation">
      {#key space}
        <div class="spv" in:fly={{ x: dir * 90, duration: 220, opacity: 0 }}>
          <div class="sp-w"><button class="sp-h" onclick={spaceMenu} oncontextmenu={spaceMenu}><Icon name={cur.icon} /><b>{cur.name}</b><Icon name="dots-three" /></button>
            {#if k.work}<button class="ib" onclick={() => (cmd = "new")} title={t("Новая вкладка", "New Tab")} aria-label={t("Новая вкладка", "New Tab")}><Icon name="plus" /></button>{/if}</div>
          <div class="pins" class:drop={over === "pin"} {...dz("pin")}>
            {#each spacePins as p (p.id)}{@render pinRow(p)}{/each}
            {#each spaceFolders as f (f.id)}
              {@const inside = pins.filter((p) => p.folder === f.id)}
              <div class="row fold" role="button" tabindex="0" aria-expanded={f.open} onclick={() => (f.open = !f.open)} onkeydown={(e) => { if (e.key === "Enter") f.open = !f.open; }} oncontextmenu={(e) => folderMenu(e, f)}
                ondragover={(e) => { if (drag?.kind === "pin") e.preventDefault(); }} ondrop={(e) => { const p = drag?.kind === "pin" && pins.find((q) => q.id === (drag as { id: string }).id); if (p) { e.preventDefault(); e.stopPropagation(); p.folder = f.id; p.space = f.space; f.open = true; drag = null; over = ""; } }}>
                <Icon name={f.open ? "folder-open" : "folder"} /><span class="rt">{f.name}</span><small>{inside.length}</small>
                {#if compact}<button class="ri more" onclick={(e) => { e.stopPropagation(); folderMenu(e, f); }} aria-label={t("Ещё", "More")}><Icon name="dots-three" /></button>{/if}
              </div>
              {#if f.open}<div class="inside">{#each inside as p (p.id)}{@render pinRow(p)}{:else}<div class="pin-hint">{t("Папка пуста", "Empty folder")}</div>{/each}</div>{/if}
            {/each}
            {#if !spacePins.length && !spaceFolders.length}<div class="pin-hint">{t("Перетащите вкладку сюда, чтобы закрепить", "Drag a tab here to pin it")}</div>{/if}
          </div>
          <div class="divider">
            <i></i>
            {#if k.timer}<button class="tmr" onclick={afterMenu} title={t(`Архивировать через ${afterLabel}`, `Archive after ${afterLabel}`)}><Icon name="clock" />{afterShort}</button>{/if}
            {#if today.length}<button class="clr" onclick={clearToday}><Icon name="arrow-down" />{tt(k.w.clear)}</button>{/if}
          </div>
          <div class="today" class:drop={over === "today"} {...dz("today")}>
            {#if !k.newTabLast}{@render newRow()}{/if}
            {#each agentGroups as a (a.g)}
              <div class="agent-g"><div class="agent-h"><i></i><span>{a.g}</span><small>{a.tabs.length}</small></div>
                {#each a.tabs as x (x.id)}{@render row(x, x.title, {})}{/each}</div>
            {/each}
            {#if inSplit || splitTabs.length === 2}
              <div class="row split" class:on={inSplit}>
                {#each splitTabs as x, k (x.id)}
                  {#if k}<i class="sdiv"></i>{/if}
                  <button class="half" class:cur={sim.tab === x} onclick={() => select(x)} title={x.title}><AiFavicon url={urlOf(x)} size={14} busy={x.busy} /><span>{urlOf(x) === "newtab" ? t("Новая вкладка", "New Tab") : x.title}</span></button>
                {/each}
                <button class="ri x" onclick={() => (split = null)} title={t("Разделить", "Separate tabs")} aria-label={t("Разделить", "Separate tabs")}><Icon name="x" /></button>
              </div>
            {/if}
            {#each today.filter((x) => !splitTabs.includes(x)) as x (x.id)}
              {@render row(x, x.title, { timer: true })}
            {/each}
            {#if k.newTabLast}{@render newRow()}{/if}
          </div>
        </div>
      {/key}
    </div>
    {#if k.agents && agentLive}
      <div class="agent-s"><button class="agent-st" onclick={() => (agentsOpen = true)}><Icon name="robot" />{t(`Агент подключён · вкладок: ${agentTabs.length}`, `Agent connected · ${agentTabs.length} tabs`)}</button><button class="agent-stop" onclick={() => agentPanel?.stop()}>Stop</button></div>
    {/if}
    <div class="s-bot">
      {#if k.foot === "crest"}{@render sideBtn()}
      {:else if k.favDock}<button class="ib" onclick={spaceMenu} title={cur.name} aria-label={tt(k.w.one)}><Icon name="user" /></button>
      {:else}{@render libBtn()}{/if}
      {#if k.agents}<button class="ib" class:lit={agentsOpen} onclick={() => { agentsOpen = !agentsOpen; drawer = false; }} title={t("Агенты", "Agents")} aria-label={t("Агенты", "Agents")}><Icon name="robot" /></button>{/if}
      {#if k.ask && !k.favDock}<button class="ib" class:lit={asking} onclick={() => { asking = !asking; drawer = false; }} title={t("Чат о странице", "Chat about the page")} aria-label={t("Чат о странице", "Chat about the page")}><Icon name="star-four" /></button>{/if}
      <div class="dots">
        {#if k.favDock}
          {#each favs as f (f.id)}<button class="dot" class:on={bound(f.id) === sim.tab} onclick={() => { working = false; openPin(f); }} oncontextmenu={(e) => pinMenu(e, f, true)} title={f.title} aria-label={f.title}><AiFavicon url={f.url} size={16} /></button>{/each}
        {/if}
        {#each k.favDock ? spaces.filter((x) => x.id !== space) : spaces as s (s.id)}
          <button class="dot" class:on={s.id === space} onclick={() => goSpace(s.id)} title={`${s.name} (⌃${spaces.indexOf(s) + 1})`} aria-label={s.name}><Icon name={s.icon} /></button>
        {/each}
      </div>
      {#if k.foot === "crest"}{@render libBtn()}{:else}<button class="ib" onclick={plusMenu} title={t("Создать", "New")} aria-label={t("Создать", "New")}><Icon name="plus" /></button>{/if}
    </div>
  </aside>
{/snippet}

{#snippet empty()}
  {#if k.work}
    <ZephHome {sim} {blockedTotal} onask={() => (cmd = sim.url === "newtab" ? "new" : "edit")} ongo={(u) => sim.go(u)} />
  {:else}
    <div class="empty" style:background={k.name === "Ora" ? null : th.bg} class:dk={k.darkSide}>
      {#if k.name === "Ora"}
        <svg class="oralogo" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true"><g transform="rotate(12 32 32)" fill="currentColor"><path d="M15 15a26 26 0 0 1 34 0z" /><rect x="6" y="20" width="52" height="24" rx="5" /><path d="M15 49a26 26 0 0 0 34 0z" /></g></svg>
      {:else if k.name === "Ardia"}
        <svg class="hills" viewBox="0 0 120 92" width="132" height="101" aria-hidden="true"><circle cx="62" cy="24" r="15" fill="#e2b03c" /><path d="M8 58c14-22 30-22 44-8 8 8 16 8 24 2l36 14v10a14 14 0 0 1-14 14H22A14 14 0 0 1 8 76z" fill="#f2f6fa" /><path d="M8 78c34-8 46-40 72-38 16 1 24 14 32 24v12a14 14 0 0 1-14 14H22A14 14 0 0 1 8 78z" fill="#24566f" /></svg>
      {:else}<span class="e-ic"><Icon name={cur.icon} size="30px" /></span>{/if}
      <h2 class:quiet={k.name === "Ora"}>{k.empty.h ? tt(k.empty.h) : cur.name}</h2>
      {#if tt(k.empty.p)}<p>{tt(k.empty.p)}</p>{/if}
      <button class="e-cb" onclick={() => (cmd = sim.url === "newtab" ? "new" : "edit")}><Icon name="magnifying-glass" /><span>{tt(k.field)}</span><kbd>⌘T</kbd></button>
    </div>
  {/if}
{/snippet}

{#snippet pane(x: Tab)}
  {@const active = sim.tab === x}
  {@const u = urlOf(x)}
  <div class="card" class:focus={inSplit && active} data-host={hostOf(u)} data-page={pageKey(u)}
    onclickcapture={active ? paneClick : undefined} onpointermove={active ? paneMove : undefined} onpointerleave={() => (zapBox = null)} class:zap={zapping && active} role="presentation">
    {#if x.busy}<i class="prog" style:width="{Math.round((x.progress || .05) * 100)}%"></i>{/if}
    {#if u === "newtab"}
      {#if active}{@render empty()}{:else}<button class="empty idle" onclick={() => select(x)} style:background={th.bg}><Icon name="plus" size="26px" /></button>{/if}
    {:else if active}
      <Viewport {sim} ua="modern" />
    {:else}
      <AiPageView {sim} page={x.page} onfocus={() => select(x)} onlink={(url) => { select(x); sim.go(url); }} />
    {/if}
    {#if active && zapping && zapBox}<i class="zapbox" style:left="{zapBox.x}px" style:top="{zapBox.y}px" style:width="{zapBox.w}px" style:height="{zapBox.h}px"></i>{/if}
    {#if active && sim.status}<span class="status">{sim.status}</span>{/if}
  </div>
{/snippet}

<div class="arc k-{b.id}" class:dark={sim.dark} class:topbar={bar === "top" && !compact} class:compact class:noside={!showSide && !compact} bind:this={root} style:--th={th.bg} style:--dot={th.dot}>
  <svelte:element this={"style"}>{css}</svelte:element>
  {#if !compact && (showSide || reveal)}
    <div class="side-slot" class:float={!showSide} role="presentation" onpointerleave={() => (reveal = false)}>{@render sidebar()}</div>
  {/if}
  {#if !compact && !showSide && !reveal}<div class="edge" role="presentation" onpointerenter={() => (reveal = true)}></div>{/if}

  <main class="stage" bind:this={stage}>
    {#if bar === "top" && !compact}
      <div class="tbar" class:mid={k.mid}>
        {@render sideBtn()}{@render navBtns()}
        <div class="tb-u">
          {#if k.mid && isSite}<Icon name="link-simple" />{/if}
          <button class="tb-t" onclick={() => (cmd = isSite ? "edit" : "new")} title={isSite ? display(sim.url, false) : ""}>{#if isSite}{host}{:else}<span class="ph">{tt(k.field)}</span>{/if}</button>
          {#if !k.mid}{@render siteBtns()}{/if}
        </div>
        {#if k.mid}<span class="tb-r">{@render siteBtns()}</span>{/if}
        {#if k.split}<button class="ib" class:lit={inSplit} onclick={() => (split ? (split = null) : newSplit())} title={sv} aria-label={sv}><Icon name="square-half" /></button>{/if}
        {#if sim.tab?.busy}<i class="url-p" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}
      </div>
    {/if}
    {#if working}
      <ZephWork {sim} {compact} onopen={(u) => { working = false; open(u); }} />
    {:else if inSplit}
      <div class="panes" style:--r={split!.r}>
        {@render pane(splitTabs[0])}
        <div class="handle" onpointerdown={resize} role="separator" aria-orientation={compact ? "horizontal" : "vertical"}></div>
        {@render pane(splitTabs[1])}
      </div>
    {:else if sim.tab}
      {@render pane(sim.tab)}
    {/if}

    {#if guard && isSite}
      <div class="guard" role="dialog" aria-label={t("Блокировщик", "Blocker")}>
        <header><Icon name={blocking ? "shield-check" : "shield-slash"} size="20px" /><b>{k.name === "Ardia" ? "uBlock Origin" : t("Блокировщик рекламы", "Ad blocker")}</b><button class="ib" onclick={() => (guard = false)} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header>
        <label><span>{t("Блокировать на", "Block on")} <b>{host}</b></span><input type="checkbox" checked={blocking} onchange={toggleBlock} /></label>
        <dl><dt>{t("На этой странице", "On this page")}</dt><dd>{hits.length}</dd><dt>{t("С установки", "Since install")}</dt><dd>{blockedTotal}</dd></dl>
        {#if hits.length}<ul>{#each hits as [d, n] (d)}<li><span>{d}</span><small>{n}</small></li>{/each}</ul>{/if}
      </div>
    {/if}
    {#if finding}
      <form class="fb" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}>
        <Icon name="magnifying-glass" />
        <input bind:value={findQ} oninput={() => sim.findIn(findQ)} placeholder={t("Найти на странице", "Find on page")} aria-label={t("Найти на странице", "Find on page")} />
        <span class="fc">{sim.find?.q ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</span>
        <button type="button" onclick={() => sim.findStep(-1)} aria-label={t("Предыдущее", "Previous")}><Icon name="caret-up" /></button>
        <button type="button" onclick={() => sim.findStep(1)} aria-label={t("Следующее", "Next")}><Icon name="caret-down" /></button>
        <button type="button" onclick={() => { finding = false; sim.find = null; }} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button>
      </form>
    {/if}
    {#if zapping}<div class="zapbar"><Icon name="lightning" />{t("Zap: щёлкните по элементу страницы, чтобы убрать его", "Zap: click anything on the page to remove it")}<button onclick={() => { zapping = false; zapBox = null; }}>{t("Готово", "Done")}</button></div>{/if}
    {#if lib}
      <ArcLibrary title={tt(k.w.library)} archiveName={tt(k.w.archive)} spacesName={tt(k.w.many)} canBoost={k.boosts} canAfter={k.timer} {archive} {saved} spaces={spaceRows} {boosts} {after} afterOpts={AFTER.map(([ms, ru, en]) => [ms, t(ru, en)] as [number, string])}
        onrestore={restore} onclear={() => (archive = [])} onspace={(id) => goSpace(id)} onafter={(ms) => (after = ms)}
        onboost={(h) => (boosts[h].on = !boosts[h].on)} onunboost={(h) => { delete boosts[h]; if (h === host) { boostOpen = false; zapping = false; } }}
        onsave={savePg} onopen={(u) => { lib = false; open(u); }} onclose={() => (lib = false)} />
    {/if}
    {#if boostOpen && boosts[host]}
      <ArcBoost bind:boost={boosts[host]} {host} page={pageKey(sim.url)} {zapping} onzap={() => { zapping = !zapping; zapBox = null; }}
        ondelete={() => { delete boosts[host]; boostOpen = false; zapping = false; }} onclose={() => { boostOpen = false; zapping = false; }} />
    {/if}
    {#if peek}<ArcMini {sim} name={k.little ?? ""} host={k.name} mode="peek" url={peek} {compact} onopen={(u) => bindNew(u)} onclose={() => (peek = null)} />{/if}
    {#if little !== null}<ArcMini {sim} name={k.little ?? ""} host={k.name} mode="little" url={little} {compact} onopen={(u) => bindNew(u)} onclose={() => (little = null)} />{/if}
    {#if toast}<div class="toast" role="status">{toast}</div>{/if}
  </main>
  {#if asking}<KinAsk {sim} name={k.ask!} {compact} onclose={() => (asking = false)} onopen={(u) => { working = false; open(u); }} />{/if}
  {#if k.agents}<BarkAgents bind:this={agentPanel} {sim} {compact} open={agentsOpen} on={agentsOn} ontoggle={(v) => (agentsOn = v)} onspawn={spawnAgentTab}
    onlive={(v) => { agentLive = v; if (!v) say(t("Агенты отключены", "Agents disconnected")); }} onneed={() => { agentsOpen = true; drawer = false; }} onclose={() => (agentsOpen = false)} />{/if}

  {#if compact}
    <nav class="cbar">
      <button class="cb-b" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")}><Icon name="caret-left" /></button>
      <button class="cb-url" onclick={() => (cmd = isSite ? "edit" : "new")}>
        {#if sim.tab?.busy}<i class="url-p" style:width="{Math.round((sim.tab.progress || .05) * 100)}%"></i>{/if}
        <AiFavicon url={sim.url} size={14} busy={sim.tab?.busy} /><span>{isSite ? host : tt(k.field)}</span>
      </button>
      <button class="cb-b" onclick={() => (cmd = "new")} aria-label={t("Новая вкладка", "New Tab")}><Icon name="plus" /></button>
      <button class="cb-b" onclick={() => (drawer = true)} aria-label={t("Вкладки и пространства", "Tabs and spaces")}><Icon name="sidebar-simple" /></button>
      <button class="cb-b" onclick={(e) => { const o = root!.getBoundingClientRect(); menu = { x: o.width - 230, y: o.height - 380, items: [
        ...(k.boosts ? [{ label: t("Буст для этого сайта", "Boost this site"), icon: "paint-brush", disabled: !isSite, act: openBoost }] : []),
        ...(k.ask ? [{ label: t(`Спросить ${k.ask}`, `Ask ${k.ask}`), icon: "sparkle", act: () => (asking = true) }] : []),
        ...(k.engines ? [{ label: webkit ? t("Открыть сайт в Chromium", "Open Site in Chromium") : t("Открыть сайт в WebKit", "Open Site in WebKit"), icon: "cpu", disabled: !isSite, act: () => setEngine(!webkit) }] : []),
        ...(k.blocker ? [{ label: t(`Заблокировано на странице: ${hits.length}`, `Blocked on this page: ${hits.length}`), icon: "shield", disabled: !isSite, act: () => (guard = true) }] : []),
        { label: t("Найти на странице", "Find on Page"), icon: "magnifying-glass", disabled: !isSite, act: () => (finding = true) },
        { label: t("Скопировать ссылку", "Copy URL"), icon: "link", disabled: !isSite, act: copyUrl },
        { label: t("Закрепить или открепить", "Pin or Unpin Tab"), icon: "push-pin", disabled: !isSite, act: togglePin },
        ...(k.split ? [{ label: t(`Новый ${sv}`, `New ${sv}`), icon: "columns", act: newSplit }] : []),
        ...(k.little ? [{ label: k.little, icon: "app-window", act: () => (little = "") }] : []),
        { sep: true },
        { label: tt(k.w.library), icon: "archive", act: () => (lib = true) },
        { label: t("Обновить", "Reload"), icon: "arrow-clockwise", act: () => sim.reload() },
      ] }; e.stopPropagation(); }} aria-label={t("Ещё", "More")}><Icon name="dots-three" /></button>
    </nav>
    {#if drawer}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="drawer" onclick={(e) => { if (e.target === e.currentTarget) drawer = false; }} transition:fly={{ x: -40, duration: 160, opacity: 0 }}>{@render sidebar()}</div>
    {/if}
  {/if}

  {#if cmd}
    <ArcCommandBar {sim} mode={cmd} {actions} spaceOf={(id) => spaceName(meta[id]?.space)}
      ongo={(u) => open(u, cmd ?? "new")} onswitch={(i) => { sim.switchTab(i); drawer = false; }} onclose={() => (cmd = null)} />
  {/if}
  {#if menu}<ArcMenu items={menu.items} x={menu.x} y={menu.y} onclose={() => (menu = null)} />{/if}
  <Dialog {sim} variant="modern" title={k.name} />
</div>

<style>
  .arc { --ink: rgba(0, 0, 0, .84); --ink2: rgba(0, 0, 0, .5); --hov: rgba(255, 255, 255, .34); --act: rgba(255, 255, 255, .88); --line: rgba(0, 0, 0, .1);
    position: relative; width: 100%; height: 100%; display: flex; overflow: hidden; border-radius: 10px; background: var(--th); color: var(--ink);
    font: 13px/1.25 -apple-system, "SF Pro Text", "Helvetica Neue", "Onest", system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
  .arc::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5; mix-blend-mode: overlay;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .35 0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E"); }
  .arc.dark { --ink: rgba(255, 255, 255, .92); --ink2: rgba(255, 255, 255, .5); --hov: rgba(255, 255, 255, .08); --act: rgba(255, 255, 255, .17); --line: rgba(255, 255, 255, .12); }
  button { font: inherit; color: inherit; }

  /* sidebar */
  .side-slot { position: relative; z-index: 5; flex: none; width: 252px; display: flex; }
  .side-slot.float { position: absolute; left: 0; top: 0; bottom: 0; z-index: 40; padding: 6px 0 6px 6px; animation: s-in .16s ease-out; }
  .side-slot.float .side { border-radius: 10px; background: var(--th); box-shadow: 0 20px 50px -10px rgba(0, 0, 0, .45), 0 0 0 .5px rgba(0, 0, 0, .15); }
  @keyframes s-in { from { transform: translateX(-24px); opacity: 0; } }
  .edge { position: absolute; left: 0; top: 0; bottom: 0; width: 12px; z-index: 30; }
  .side { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 0 8px 8px; }
  .s-top { display: flex; align-items: center; gap: 2px; height: 42px; padding: 0 2px 0 6px; flex: none; }
  .lights { display: flex; gap: 8px; }
  .lights > * { width: 12px; height: 12px; border-radius: 50%; border: 0; padding: 0; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .18); }
  .l-r { background: #ff5f57; cursor: pointer; } .l-y { background: #febc2e; } .l-g { background: #28c840; }
  .sp { flex: 1; }
  .ib { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: 7px; background: none; color: var(--ink2); cursor: pointer; font-size: 15px; }
  .ib:hover:not(:disabled) { background: var(--hov); color: var(--ink); }
  .ib:disabled { opacity: .35; cursor: default; }
  .url { position: relative; flex: none; display: flex; align-items: center; height: 36px; margin: 2px 0 10px; padding: 0 4px 0 0; border-radius: 10px; background: var(--hov); overflow: hidden; }
  .url-t { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; padding: 0 12px; border: 0; background: none; text-align: left; cursor: text; font-weight: 550; font-size: 13.5px; }
  .url-t span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .url-t .ph { color: var(--ink2); font-weight: 450; }
  .url-i { width: 26px; height: 26px; display: none; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--ink2); cursor: pointer; }
  .url:hover .url-i, .url-i.lit { display: grid; }
  .url-i:hover { background: var(--hov); color: var(--ink); }
  .url-i.lit { color: #ff5f3a; }
  .url-p { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--dot); transition: width .2s; }
  .favs { flex: none; display: grid; grid-template-columns: repeat(var(--fc, 4), 1fr); gap: 7px; margin-bottom: 12px; border-radius: 12px; }
  .fav { height: 46px; display: grid; place-items: center; border: 0; border-radius: 11px; background: var(--hov); cursor: pointer; transition: background .12s, box-shadow .12s; }
  .fav:hover { background: color-mix(in srgb, var(--act) 60%, transparent); }
  .fav.on { background: var(--act); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 .5px rgba(0, 0, 0, .06); }
  .fav.idle :global(.fi) { filter: saturate(.55); opacity: .8; }
  .fav-hint, .pin-hint { grid-column: 1 / -1; padding: 10px; border: 1.5px dashed var(--line); border-radius: 10px; color: var(--ink2); font-size: 12px; text-align: center; }
  .drop { outline: 2px dashed var(--dot); outline-offset: 2px; }
  .spv-wrap { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; margin: 0 -4px; padding: 0 4px; scrollbar-width: none; }
  .spv { display: flex; flex-direction: column; gap: 1px; padding-bottom: 12px; }
  .sp-h { display: flex; align-items: center; gap: 7px; height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: none; cursor: pointer; text-align: left; color: var(--ink); margin-bottom: 2px; }
  .sp-h b { flex: 1; font-size: 13px; font-weight: 650; }
  .sp-h :global(svg:last-child) { opacity: 0; color: var(--ink2); }
  .sp-h:hover { background: var(--hov); } .sp-h:hover :global(svg:last-child) { opacity: 1; }
  .pins, .today { display: flex; flex-direction: column; gap: 1px; border-radius: 9px; min-height: 8px; }
  .row { position: relative; display: flex; align-items: center; gap: 9px; height: 36px; padding: 0 6px 0 10px; border: 0; border-radius: 9px; background: none; cursor: default; text-align: left; width: 100%; }
  .row:hover { background: var(--hov); }
  .row.on { background: var(--act); box-shadow: 0 1px 2px rgba(0, 0, 0, .1), 0 0 0 .5px rgba(0, 0, 0, .05); }
  .row.idle { color: var(--ink2); }
  .row.idle :global(.fi) { filter: saturate(.5); opacity: .8; }
  .rt { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
  .ri { width: 22px; height: 22px; display: none; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--ink2); cursor: pointer; flex: none; }
  .ri:hover { background: rgba(127, 127, 127, .2); color: var(--ink); }
  .row:hover .ri, .row.on .ri.x, .ri.more { display: grid; }
  .tm { font: 500 11px/1 -apple-system, system-ui, sans-serif; font-variant-numeric: tabular-nums; color: var(--ink2); padding: 2px 5px; border-radius: 5px; background: var(--hov); }
  .row:hover .tm { display: none; }
  .newt { color: var(--ink2); }
  .newt :global(svg) { width: 16px; }
  .divider { display: flex; align-items: center; gap: 6px; height: 26px; margin: 4px 2px; }
  .divider i { flex: 1; height: 1px; background: var(--line); }
  .agent-g { margin: 4px 0; padding-left: 4px; border-left: 2px solid #9b7bf0; }
  .agent-h { display: flex; align-items: center; gap: 7px; height: 26px; padding: 0 8px; font-size: 12px; font-weight: 600; } .agent-h i { width: 6px; height: 6px; border-radius: 50%; background: #9b7bf0; } .agent-h span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .agent-h small { color: var(--ink2); font-weight: 500; }
  .agent-s { flex: none; display: flex; align-items: center; gap: 6px; margin: 6px 0 4px; padding: 4px 4px 4px 8px; border-radius: 10px; background: var(--hov); }
  .agent-st { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; height: 26px; border: 0; background: none; color: var(--ink); font-size: 12px; cursor: pointer; text-align: left; white-space: nowrap; overflow: hidden; }
  .agent-stop { height: 24px; padding: 0 9px; border: 0; border-radius: 6px; background: #e0784a; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; }
  .tmr, .clr { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 6px; border: 0; border-radius: 6px; background: none; color: var(--ink2); font-size: 11.5px; font-weight: 550; cursor: pointer; }
  .tmr:hover, .clr:hover { background: var(--hov); color: var(--ink); }
  .split { display: flex; padding: 0 4px 0 4px; gap: 0; }
  .split .half { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 6px; border: 0; border-radius: 6px; background: none; cursor: pointer; }
  .split .half span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; font-size: 12.5px; }
  .split .half.cur { background: var(--hov); }
  .sdiv { width: 1px; height: 18px; background: var(--line); margin: 0 2px; flex: none; }
  .s-bot { flex: none; display: flex; align-items: center; gap: 4px; padding-top: 6px; }
  .dots { flex: 1; display: flex; justify-content: center; gap: 2px; overflow-x: auto; scrollbar-width: none; }
  .dot { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--ink2); cursor: pointer; font-size: 13px; flex: none; }
  .dot:hover { color: var(--ink); background: var(--hov); }
  .dot.on { color: var(--ink); background: var(--act); }

  /* page */
  .stage { position: relative; flex: 1; min-width: 0; display: flex; padding: 8px 8px 8px 0; z-index: 2; }
  .noside .stage { padding-left: 8px; }
  .card { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; border-radius: 9px; overflow: hidden; background: #fff;
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12), 0 1px 3px rgba(0, 0, 0, .08), 0 8px 24px -12px rgba(0, 0, 0, .25); }
  .dark .card { background: #1c1c1e; box-shadow: 0 0 0 .5px rgba(255, 255, 255, .1), 0 8px 24px -12px rgba(0, 0, 0, .6); }
  .card > :global(.vp), .card > :global(.aipv) { flex: 1; min-height: 0; height: auto; }
  .card.zap :global(.vp) { cursor: crosshair; }
  .zapbox { position: absolute; z-index: 5; pointer-events: none; border: 2px solid #ff3b30; background: rgba(255, 59, 48, .12); border-radius: 3px; transition: all .06s; }
  .zapbar { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); z-index: 50; display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; border-radius: 999px; background: #ff3b30; color: #fff; font-weight: 600; box-shadow: 0 8px 24px -8px rgba(0, 0, 0, .5); white-space: nowrap; }
  .zapbar button { border: 0; border-radius: 999px; padding: 4px 12px; background: rgba(255, 255, 255, .25); color: #fff; font-weight: 700; cursor: pointer; }
  .prog { position: absolute; left: 0; top: 0; height: 2px; z-index: 6; background: var(--dot); transition: width .2s; }
  .status { position: absolute; left: 8px; bottom: 8px; z-index: 6; max-width: 60%; padding: 4px 9px; border-radius: 7px; background: rgba(250, 250, 250, .95); color: #333; font-size: 11.5px; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .15), 0 2px 8px rgba(0, 0, 0, .12); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .dark .status { background: rgba(40, 40, 42, .95); color: #eee; }
  .panes { flex: 1; display: flex; min-width: 0; }
  .panes > .card:first-child { flex: var(--r) 1 0; }
  .panes > .card:last-child { flex: calc(1 - var(--r)) 1 0; }
  .card.focus { box-shadow: 0 0 0 2px var(--dot), 0 8px 24px -12px rgba(0, 0, 0, .25); }
  .handle { flex: none; width: 8px; cursor: col-resize; position: relative; }
  .handle::after { content: ""; position: absolute; left: 3px; top: 50%; width: 2px; height: 36px; margin-top: -18px; border-radius: 2px; background: var(--ink2); opacity: .4; }
  .empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--ink); text-align: center; padding: 24px; border: 0; }
  .empty.idle { cursor: pointer; color: var(--ink2); }
  .e-ic { width: 60px; height: 60px; display: grid; place-items: center; border-radius: 18px; background: var(--act); box-shadow: 0 6px 18px -8px rgba(0, 0, 0, .3); }
  .empty h2 { margin: 6px 0 0; font: 700 26px/1.1 -apple-system, "SF Pro Display", "Onest", system-ui, sans-serif; letter-spacing: -.01em; }
  .empty p { margin: 0 0 10px; color: var(--ink2); font-size: 14px; }
  .e-cb { display: flex; align-items: center; gap: 10px; width: min(440px, 100%); height: 48px; padding: 0 12px 0 16px; border: 0; border-radius: 12px; background: var(--act); color: var(--ink2); font-size: 15px; cursor: text; box-shadow: 0 1px 3px rgba(0, 0, 0, .1); }
  .e-cb span { flex: 1; text-align: left; }
  .e-cb kbd { font: 600 12px/1 -apple-system, system-ui, sans-serif; padding: 4px 7px; border-radius: 6px; background: var(--hov); }
  .fb { position: absolute; right: 22px; top: 18px; z-index: 45; display: flex; align-items: center; gap: 4px; height: 38px; padding: 0 6px 0 12px; border-radius: 10px; background: rgba(255, 255, 255, .97); color: #1d1d1f; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .15), 0 12px 30px -10px rgba(0, 0, 0, .35); }
  .dark .fb { background: rgba(44, 44, 46, .97); color: #f2f2f7; }
  .fb input { width: 180px; border: 0; outline: 0; background: none; color: inherit; font: inherit; font-size: 13.5px; padding: 0 4px; }
  .fb .fc { min-width: 36px; color: #86868b; font-size: 12px; font-variant-numeric: tabular-nums; }
  .fb button { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; cursor: pointer; }
  .fb button:hover { background: rgba(127, 127, 127, .18); }
  .toast { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 90; padding: 9px 16px; border-radius: 999px; background: rgba(30, 30, 32, .92); color: #fff; font-weight: 550; box-shadow: 0 10px 30px -10px rgba(0, 0, 0, .5); white-space: nowrap; animation: t-in .18s ease-out; }
  @keyframes t-in { from { transform: translate(-50%, 8px); opacity: 0; } }
  .arc :global(.am) { --am-hi: var(--dot); }
  .dark :global(.am) { --am-bg: rgba(40, 40, 44, .94); --am-ink: #f2f2f7; }
  .dark :global(.am-sep) { background: rgba(255, 255, 255, .12); }
  .dark :global(.cb) { --cb-bg: rgba(36, 36, 40, .97); --cb-ink: #f2f2f7; --cb-muted: #98989f; --cb-line: rgba(255, 255, 255, .08); --cb-hint: rgba(255, 255, 255, .08); }
  .arc :global(.cb) { --cb-hi: color-mix(in srgb, var(--dot) 18%, transparent); }
  .dark :global(.bz) { --bz-bg: rgba(40, 40, 44, .97); --bz-ink: #f2f2f7; --bz-muted: #98989f; }
  .dark :global(.dlg) { --dlg-bg: #2c2c2e; --dlg-ink: #f2f2f7; }

  /* ---------- the kin ---------- */
  .dk, .k-crest .side { --ink: rgba(255, 255, 255, .94); --ink2: rgba(255, 255, 255, .56); --hov: rgba(255, 255, 255, .1); --act: rgba(255, 255, 255, .2); --line: rgba(255, 255, 255, .14); color: var(--ink); }
  .ib.lit { color: var(--dot); }
  .sp-w { display: flex; align-items: center; } .sp-w .sp-h { flex: 1; min-width: 0; }
  .fold { font-weight: 600; cursor: pointer; } .fold :global(svg) { width: 16px; height: 16px; } .fold small { color: var(--ink2); font-weight: 500; padding-right: 6px; }
  .inside { display: flex; flex-direction: column; gap: 1px; padding-left: 18px; } .inside .pin-hint { padding: 6px; }
  .url-t span > b { font-weight: inherit; } .url-t span > i { font-style: normal; color: var(--ink2); }
  .url-l { display: grid; padding-left: 10px; color: var(--ink2); }
  .url-i.shown { display: inline-flex; align-items: center; gap: 3px; width: auto; padding: 0 5px; } .url-i em { font: 650 11px/1 -apple-system, system-ui, sans-serif; } .url-i.off { opacity: .5; }
  .url-i.eng { display: grid; } .url-i.wk { width: auto; padding: 0 6px; font: 700 10.5px/1 -apple-system, system-ui, sans-serif; background: var(--hov); color: var(--ink); }
  .topbar .stage { flex-direction: column; }
  .topbar .card { border-radius: 0 0 9px 9px; min-height: 0; }
  .topbar .panes { min-height: 0; }
  .tbar { position: relative; z-index: 3; flex: none; display: flex; align-items: center; gap: 2px; height: 40px; padding: 0 8px; border-radius: 9px 9px 0 0; background: #fff; color: #1d1d1f; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12); --ink: rgba(0, 0, 0, .84); --ink2: rgba(0, 0, 0, .5); --hov: rgba(0, 0, 0, .06); }
  .dark .tbar { background: #1c1c1e; color: #f2f2f7; --ink: rgba(255, 255, 255, .92); --ink2: rgba(255, 255, 255, .5); --hov: rgba(255, 255, 255, .1); }
  .tb-u { flex: 1; min-width: 0; display: flex; align-items: center; height: 28px; margin-left: 6px; border-radius: 8px; background: var(--hov); }
  .mid .tb-u { justify-content: center; gap: 2px; background: none; color: var(--ink2); }
  .tb-t { flex: 1; min-width: 0; height: 100%; padding: 0 10px; border: 0; background: none; text-align: left; font-size: 13px; font-weight: 550; color: var(--ink); cursor: text; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mid .tb-t { flex: 0 1 auto; padding: 0 4px; border-radius: 6px; } .mid .tb-t:hover { background: var(--hov); }
  .tb-t .ph { color: var(--ink2); font-weight: 450; }
  .tb-r { display: flex; } .tbar .url-i { display: grid; } .tbar .url-i.shown { display: inline-flex; }
  .guard { position: absolute; right: 18px; top: 48px; z-index: 46; width: 290px; border-radius: 13px; background: rgba(255, 255, 255, .98); color: #1d1d1f; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .15), 0 18px 44px -12px rgba(0, 0, 0, .4); overflow: hidden; --ink2: #6e6e73; --hov: rgba(0, 0, 0, .06); }
  .dark .guard { background: rgba(44, 44, 46, .98); color: #f2f2f7; --ink2: #a1a1a6; --hov: rgba(255, 255, 255, .1); }
  .guard header { display: flex; align-items: center; gap: 8px; padding: 10px 8px 6px 14px; } .guard header b { flex: 1; }
  .guard label { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 40px; padding: 4px 14px; cursor: pointer; } .guard input { width: 18px; height: 18px; accent-color: #2f8f5b; }
  .guard dl { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; margin: 0; padding: 8px 14px 12px; color: var(--ink2); } .guard dd { margin: 0; font-weight: 650; }
  .guard ul { list-style: none; margin: 0; padding: 6px 14px 12px; border-top: 1px solid var(--hov); display: grid; gap: 5px; max-height: 180px; overflow: auto; } .guard li { display: flex; justify-content: space-between; gap: 8px; } .guard small { color: var(--ink2); }
  .empty h2.quiet { font-size: 17px; font-weight: 600; opacity: .28; margin: 0 0 14px; } .oralogo { opacity: .22; margin-bottom: 4px; } .hills { margin-bottom: 4px; }
  .modes { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 2px; margin: 0 0 8px; padding: 3px; border-radius: 10px; background: var(--hov); }
  .modes button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 28px; border: 0; border-radius: 8px; background: none; color: var(--ink2); font-weight: 600; cursor: pointer; } .modes .on { background: var(--act); color: var(--ink); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); }

  .k-cra .side-slot { width: 244px; } .k-cra .fav { height: 44px; background: rgba(255, 255, 255, .42); } .k-cra .sp-h { color: var(--ink2); } .k-cra .tbar { background: #eef0ff; } .k-cra.dark .fav { background: rgba(255, 255, 255, .08); } .k-cra.dark .tbar { background: #24242c; }
  .k-ardia::before, .k-nook::before, .k-ora::before, .k-crest::before, .k-zephium::before { display: none; }
  .k-ardia .side-slot { width: 224px; } .k-ardia .fav { height: 40px; background: rgba(255, 255, 255, .3); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .35); } .k-ardia .row { height: 34px; border-radius: 8px; } .k-ardia.dark .fav { background: rgba(255, 255, 255, .06); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .06); }
  .k-crest .side-slot { width: 248px; } .k-crest .url { height: 42px; } .k-crest .url-t { justify-content: center; text-align: center; } .k-crest .url-t span { display: grid; line-height: 1.2; font-weight: 650; } .k-crest .url-t span > i { font-size: 11px; font-weight: 450; overflow: hidden; text-overflow: ellipsis; }
  .k-crest .sp-h > :global(svg:first-child) { color: #e8694a; } .k-crest .sp-h :global(svg:last-child) { opacity: 1; } .k-crest .row.on { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .3); } .k-crest .dots { flex: 0 auto; margin: 0 auto; padding: 2px; border-radius: 9px; background: rgba(0, 0, 0, .25); } .k-crest .dot { width: 34px; height: 24px; border-radius: 7px; }
  .k-crest :global(.cb) { --cb-bg: rgba(70, 69, 67, .97); --cb-ink: #fff; --cb-muted: #b5b3af; --cb-line: rgba(255, 255, 255, .1); --cb-hi: rgba(92, 118, 158, .75); --cb-hint: rgba(255, 255, 255, .12); --cb-tile: rgba(255, 255, 255, .12); } .k-crest :global(.cb-scrim) { align-items: center; padding: 0; }
  .k-nook .side-slot { width: 258px; } .k-nook .url { background: rgba(60, 70, 130, .1); border-radius: 12px; height: 38px; } .k-nook .fav { background: rgba(80, 90, 150, .08); border-radius: 13px; } .k-nook .row { border-radius: 11px; } .k-nook .row:not(.on) .rt { color: var(--ink2); } .k-nook .fold .rt { color: var(--ink) !important; } .k-nook .fold :global(svg) { color: #3b82f6; } .k-nook .stage { padding: 6px; } .k-nook .card { border-radius: 14px; } .k-nook.dark .url, .k-nook.dark .fav { background: rgba(255, 255, 255, .07); }
  .k-ora .side-slot { width: 240px; } .k-ora .fav { border-radius: 10px; background: rgba(20, 20, 20, .07); } .k-ora .row { border-radius: 10px; } .k-ora:not(.dark) .row.on, .k-ora:not(.dark) .fav.on { background: rgba(20, 20, 20, .82); color: #fff; --ink2: rgba(255, 255, 255, .7); } .k-ora .empty { background: #fff; } .k-ora.dark .empty { background: #0f0e0e; } .k-ora.dark .fav { background: rgba(255, 255, 255, .1); } .k-ora .e-cb { order: -1; margin-bottom: 70px; height: 54px; border-radius: 16px; background: rgba(255, 255, 255, .9); box-shadow: 0 0 0 1px rgba(0, 0, 0, .08), 0 16px 40px -16px rgba(0, 0, 0, .35); } .k-ora.dark .e-cb { background: #242424; }
  .k-zephium .side-slot { width: 236px; } .k-zephium { --hov: rgba(255, 255, 255, .3); --act: rgba(255, 255, 255, .6); } .k-zephium.dark { --hov: rgba(255, 255, 255, .08); --act: rgba(255, 255, 255, .16); } .k-zephium .url { height: 34px; background: var(--hov); } .k-zephium .url-t { justify-content: center; } .k-zephium .row { height: 33px; border-radius: 8px; } .k-zephium .dots { justify-content: flex-start; }

  /* phone */
  .compact { flex-direction: column; border-radius: 0; }
  .compact .stage { padding: 0; min-height: 0; }
  .compact .card { border-radius: 0; box-shadow: none; min-height: 0; }
  .compact .panes { flex-direction: column; min-height: 0; }
  .compact .handle { width: auto; height: 10px; cursor: row-resize; }
  .compact .handle::after { left: 50%; top: 4px; width: 36px; height: 2px; margin: 0 0 0 -18px; }
  .cbar { flex: none; display: flex; align-items: center; gap: 4px; padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); background: var(--th); position: relative; z-index: 3; }
  .cb-b { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: none; font-size: 20px; cursor: pointer; }
  .cb-b:disabled { opacity: .35; }
  .cb-url { position: relative; flex: 1; min-width: 0; height: 42px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 12px; border: 0; border-radius: 12px; background: var(--act); font-size: 15px; font-weight: 550; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, .08); }
  .cb-url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .drawer { position: absolute; inset: 0; z-index: 55; background: rgba(0, 0, 0, .32); display: flex; }
  .drawer .side { flex: none; width: min(320px, 86%); background: var(--th); padding-top: 6px; box-shadow: 12px 0 40px -10px rgba(0, 0, 0, .4); }
  .compact .row { height: 44px; }
  .compact .ib { width: 40px; height: 40px; font-size: 18px; }
  .compact .fav { height: 52px; }
  .compact .dot { width: 40px; height: 40px; font-size: 16px; }
  .compact .ri { width: 34px; height: 34px; }
  .compact .row .ri.x { display: grid; }
  .compact .url { height: 44px; }
  .compact .fb { left: 8px; right: 8px; top: 8px; }
  .compact .fb input { flex: 1; width: auto; }
  .compact .zapbar { top: auto; bottom: 12px; white-space: normal; width: calc(100% - 24px); }
  @media (prefers-reduced-motion: reduce) { .side-slot.float, .toast { animation: none; } }
</style>
