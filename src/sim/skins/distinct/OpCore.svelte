<!--
  Opera One R3 and Opera GX, 2026. One window, two characters: the modular sidebar (workspaces,
  messengers, player, calendar), tab islands with names and colours, split screen for up to four tabs,
  Easy Setup, the Opera AI side panel, ad blocker, VPN and page capture are shared. Opera gets the
  Orbit/Radiance/Sonic themes; GX gets GX Control, GX Corner, Twitch, mods, sounds and the panic button.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { field } from "$lib/catalog";
  import { display } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { printPage } from "$sim/parts/menus";
  import DxTabs from "./DxTabs.svelte";
  import DxOmni from "./DxOmni.svelte";
  import DxPop from "./DxPop.svelte";
  import DxMenu from "./DxMenu.svelte";
  import DxCtx from "./DxCtx.svelte";
  import DxFind from "./DxFind.svelte";
  import DxCaption from "./DxCaption.svelte";
  import DxAssistant from "./DxAssistant.svelte";
  import DxSettings from "./DxSettings.svelte";
  import DxLists from "./DxLists.svelte";
  import DxMobile from "./DxMobile.svelte";
  import DxChat from "./DxChat.svelte";
  import DxDial, { type Tile } from "./DxDial.svelte";
  import DxTiles from "./DxTiles.svelte";
  import DxSelect from "./DxSelect.svelte";
  import DxCapture from "./DxCapture.svelte";
  import DxTabSearch from "./DxTabSearch.svelte";
  import DxPlayer from "./DxPlayer.svelte";
  import DxMail from "./DxMail.svelte";
  import DxCal from "./DxCal.svelte";
  import OpBackdrop from "./OpBackdrop.svelte";
  import GxControl from "./GxControl.svelte";
  import GxCorner from "./GxCorner.svelte";
  import GxLive, { CHANS } from "./GxLive.svelte";
  import GxVideo from "./GxVideo.svelte";
  import { Gx, MODS, ACCENTS } from "./gx.svelte";
  import { Music } from "./music.svelte";
  import { Mail, Cal } from "./office.svelte";
  import { Persist, WinState, Incognito, tidyTabs } from "./store.svelte";
  import { chromeKeys, internalOf, fav, iceNews, download, hostOf, hash, tabTitle, gather, openBehind, pageMenu, floeContacts, translateText, setLatency, baseLatency, SEP, type MItem, type SSection, type SRow, type MAction, type AskKind, type Dl, type Group, type Ctx } from "./kit";

  let { sim, b, compact, gx = false }: { sim: Sim; b: Browser; compact: boolean; gx?: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  const L = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const GX = gx;
  const NAMES: Record<string, [string, string]> = { settings: ["Настройки", "Settings"], history: ["История", "History"], downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"], ...(GX ? { "gx-corner": ["GX Corner", "GX Corner"] as [string, string] } : {}) };
  const KNOWN = Object.keys(NAMES);
  const APP = GX ? "Opera GX" : "Opera";

  type Ws = { id: string; name: string; icon: string };
  // svelte-ignore state_referenced_locally
  const p = new Persist(sim, "prefs", {
    mode: (GX ? "dark" : "system") as "system" | "light" | "dark", theme: "", anim: true,
    side: GX ? ["control", "twitch", "discord", "player", "bookmarks", "history"] : ["messenger", "whatsapp", "telegram", "player", "bookmarks", "history"],
    sideOn: true, ads: true, trackers: true, adsOff: [] as string[], vpn: false, region: "eu", used: 0,
    ai: true, aiBtn: true, aiPrompts: true, bmBar: false, news: true, recent: true, search: true, islands: true,
  });
  // svelte-ignore state_referenced_locally
  const wss = new Persist<Ws[]>(sim, "workspaces", [{ id: "a", name: L("Главное", "Main"), icon: "house-simple" }, GX ? { id: "b", name: L("Игры", "Games"), icon: "game-controller" } : { id: "b", name: L("Исследования", "Research"), icon: "compass" }]);
  // svelte-ignore state_referenced_locally
  const dial = new Persist<Tile[]>(sim, "dial", ["home.ice/", "wiki.ice/", "news.ice/", "test.ice/", "wiki.ice/tree", "penguin.ice/", "search.ice/"].map((url) => ({ url })));
  // svelte-ignore state_referenced_locally
  const dls = new Persist<Dl[]>(sim, "downloads", []);
  // svelte-ignore state_referenced_locally
  const priv = new Incognito(sim);
  const win = new WinState();
  // svelte-ignore state_referenced_locally
  tidyTabs(sim);
  // svelte-ignore state_referenced_locally
  const music = new Music(sim);
  // svelte-ignore state_referenced_locally
  const mail = new Mail(sim);
  // svelte-ignore state_referenced_locally
  const cal = new Cal(sim);
  // svelte-ignore state_referenced_locally
  const g = new Gx(sim);
  // svelte-ignore state_referenced_locally
  const bgm = new Music(sim, true, g.p.v.mvol);

  const dark = $derived(priv.on || (p.v.mode === "system" ? sim.dark : p.v.mode === "dark"));
  const wall = $derived(GX ? g.p.v.wall : p.v.theme === "classic" || p.v.theme === "sonic" ? p.v.theme : dark ? "radiance" : "orbit");
  let fly = $state<string | null>(null);
  let panel = $state<string | null>(null);
  let pin = $state(true);
  let setup = $state(false);
  let ai = $state(false);
  let ask = $state<{ kind: AskKind; text: string; id: number } | null>(null);
  let findOpen = $state(false);
  let shoot = $state(false);
  let ctx = $state<Ctx | null>(null);
  let split = $state<{ ids: number[]; layout: "cols" | "rows" | "grid" } | null>(null);
  let sel = $state<number[]>([]);
  let section = $state("basic");
  let msheet = $state<string | null>(null);
  let island = $state<string | null>(null);
  let wsEdit = $state<Ws | null>(null);
  let panic = $state<{ back: number; id: number } | null>(null);
  let live = $state<string[]>(["walrus", "gull"]);
  let watch = $state<string | null>(null);
  let popped = $state(false);
  let popAt = $state({ x: 40, y: 60 });
  let toast = $state<{ t: string; d: string; act?: () => void; label?: string } | null>(null);
  let omni = $state<ReturnType<typeof DxOmni>>();
  let mobile = $state<ReturnType<typeof DxMobile>>();
  let q = $state("");

  const internal = $derived(internalOf(sim.url, KNOWN));
  $effect(() => { const n = internal; if (n?.startsWith("settings/")) section = n.slice(9); });
  const isNtp = $derived(sim.url === "newtab");
  const web = $derived(!!sim.page && sim.page.kind !== "newtab" && sim.page.kind !== "error" && !internal && !sim.url.startsWith("view-source:"));
  const readable = $derived(web && !sim.tab?.busy);
  const host = $derived(hostOf(sim.url));
  const fv = $derived(fav(sim.url, sim.lang));
  const adsOk = $derived(p.v.ads && !p.v.adsOff.includes(host));
  const blocked = $derived(web && adsOk ? 2 + (hash(sim.url) % 6) + (p.v.trackers ? 3 : 0) : 0);
  const REG = $derived([["eu", L("Европа", "Europe")], ["am", L("Америка", "Americas")], ["as", L("Азия", "Asia")]] as const);
  const markHtml = $derived(mark(b, "o-mk"));

  // ---------- workspaces: each tab belongs to one ----------
  let tw = $state<Record<number, string>>({});
  let ws = $state("a");
  let count = 0;
  $effect(() => {
    const ids = sim.tabs.map((t) => t.id), cur = sim.tab?.id;
    untrack(() => {
      const closed = ids.length < count;
      count = ids.length;
      const m = { ...tw };
      let ch = false;
      for (const id of ids) if (!m[id]) { m[id] = ws; ch = true; }
      if (ch) tw = m;
      if (!cur || m[cur] === ws) return;
      const mine = ids.filter((id) => m[id] === ws);
      if (!closed) ws = m[cur];
      else if (mine.length) sim.switchTab(ids.indexOf(mine[mine.length - 1]));
      else sim.newTab();
    });
  });
  const items = $derived(panic ? sim.tabs.flatMap((t, i) => (t.id === panic!.id ? [i] : [])) : sim.tabs.flatMap((t, i) => ((tw[t.id] ?? ws) === ws ? [i] : [])));
  const lastIn: Record<string, number> = {};
  function goWs(id: string) {
    if (id === ws) return;
    lastIn[ws] = sim.tab.id;
    ws = id;
    const mine = sim.tabs.filter((t) => tw[t.id] === id);
    const to = mine.find((t) => t.id === lastIn[id]) ?? mine[0];
    if (to) sim.switchTab(sim.tabs.indexOf(to)); else sim.newTab();
  }
  function saveWs(e: Event) {
    e.preventDefault();
    if (!wsEdit?.name.trim()) return;
    const w = { ...wsEdit, name: wsEdit.name.trim() };
    wss.v = wss.v.some((x) => x.id === w.id) ? wss.v.map((x) => (x.id === w.id ? w : x)) : [...wss.v, w];
    const fresh = ws !== w.id && !sim.tabs.some((t) => tw[t.id] === w.id);
    wsEdit = null;
    if (fresh) goWs(w.id);
  }
  function dropWs(id: string) {
    if (wss.v.length < 2) return;
    const to = wss.v.find((x) => x.id !== id)!.id;
    tw = Object.fromEntries(Object.entries(tw).map(([k, v]) => [k, v === id ? to : v]));
    wss.v = wss.v.filter((x) => x.id !== id);
    if (ws === id) ws = to;
    wsEdit = null;
  }
  const WS_ICONS = ["house-simple", "compass", "briefcase", "game-controller", "book-open", "heart", "music-notes", "airplane", "code", "palette", "graduation-cap", "shopping-bag"];

  // ---------- tab islands ----------
  const COLORS = ["#8b6cff", "#ff5fa2", "#ff9a3d", "#2fc58a", "#33a9ff", "#c9a227"];
  type Isl = { id: string; color: string; name: string; collapsed: boolean };
  let isl = $state<Isl[]>([]);
  let tisl = $state<Record<number, string>>({});
  const sizeOf = (id: string) => sim.tabs.filter((t) => tisl[t.id] === id).length;
  const groupOf = (i: number): Group | null => {
    const it = isl.find((x) => x.id === tisl[sim.tabs[i]?.id]);
    return it && sizeOf(it.id) > 1 ? { id: it.id, color: it.color, label: it.name || L("Остров", "Island"), collapsed: it.collapsed } : null;
  };
  function makeIsland(ids: number[]) {
    const id = "i" + Date.now();
    isl = [...isl, { id, color: COLORS[isl.length % COLORS.length], name: "", collapsed: false }];
    tisl = { ...tisl, ...Object.fromEntries(ids.map((x) => [x, id])) };
    gather(sim, ids);
    sel = [];
    island = id;
  }
  function openIsland(href: string) {
    const cur = sim.tab.id, id = openBehind(sim, href);
    if (!p.v.islands) return;
    if (tisl[cur] && isl.some((x) => x.id === tisl[cur])) { tisl = { ...tisl, [id]: tisl[cur] }; gather(sim, sim.tabs.filter((t) => tisl[t.id] === tisl[cur]).map((t) => t.id)); }
    else { makeIsland([cur, id]); island = null; }
  }
  const patchIsl = (id: string, x: Partial<Isl>) => (isl = isl.map((i) => (i.id === id ? { ...i, ...x } : i)));
  const unIsland = (id: string) => { tisl = Object.fromEntries(Object.entries(tisl).filter(([, v]) => v !== id)); isl = isl.filter((x) => x.id !== id); island = null; };
  $effect(() => { const it = tisl[sim.tab?.id]; untrack(() => { if (it && isl.find((x) => x.id === it)?.collapsed) patchIsl(it, { collapsed: false }); }); });
  // An island stays in one piece, whatever was opened or dragged into the middle of it.
  $effect(() => {
    const order = sim.tabs.map((t) => t.id);
    untrack(() => { for (const x of isl) { const at = order.flatMap((id, i) => (tisl[id] === x.id ? [i] : [])); if (at.length > 1 && at[at.length - 1] - at[0] !== at.length - 1) { gather(sim, at.map((i) => order[i])); return; } } });
  });
  const editIsl = $derived(isl.find((x) => x.id === island && sizeOf(x.id) > 1) ?? null);

  // ---------- split screen ----------
  const splitOn = $derived(!!split && split.ids.includes(sim.tab?.id) && !panic);
  $effect(() => { const s = split; if (!s) return; const ids = s.ids.filter((id) => sim.tabs.some((t) => t.id === id)); untrack(() => { if (ids.length < 2) split = null; else if (ids.length !== s.ids.length) split = { ...s, ids }; }); });
  function splitWith(layout: "cols" | "rows" | "grid", n = 2) {
    const ids = sel.length > 1 ? sel.slice(0, 4) : split && splitOn ? [...split.ids] : [sim.tab.id];
    const cur = sim.tab.id;
    if (sel.length < 2) { const open = new Set(sim.tabs.map((t) => t.h[t.i])), fresh = dial.v.map((t) => t.url).filter((u) => !open.has(u)); while (ids.length < n) ids.push(openBehind(sim, fresh.shift() ?? "newtab")); }
    gather(sim, ids);
    sim.switchTab(sim.tabs.findIndex((t) => t.id === cur));
    if (!ids.includes(cur)) sim.switchTab(sim.tabs.findIndex((t) => t.id === ids[0]));
    split = { ids: ids.slice(0, layout === "grid" ? 4 : Math.max(n, ids.length)), layout };
    sel = []; fly = null;
  }
  const splitItems = $derived<MItem[]>([
    { icon: "columns", label: L("Рядом", "Side by side"), act: () => splitWith("cols"), checked: splitOn && split?.layout === "cols" },
    { icon: "rows", label: L("Одна над другой", "One above the other"), act: () => splitWith("rows"), checked: splitOn && split?.layout === "rows" },
    { icon: "squares-four", label: L("Сетка из четырёх", "Grid of four"), act: () => splitWith("grid", 4), checked: splitOn && split?.layout === "grid" },
    ...(splitOn ? [SEP, { icon: "x", label: L("Закрыть разделение", "Close split screen"), act: () => { split = null; } }] : []),
  ]);

  // ---------- network: VPN and the GX limiters set the real latency ----------
  $effect(() => {
    const extra = (p.v.vpn ? { eu: 160, am: 320, as: 420 }[p.v.region] ?? 160 : 0) + (GX ? g.delay : 0);
    setLatency(sim, extra ? baseLatency(sim) + extra : null);
  });
  $effect(() => () => { setLatency(sim, null); music.destroy(); bgm.destroy(); g.stop(); });
  if (GX) g.start();
  $effect(() => { g.keep = split?.ids ?? []; });
  $effect(() => { if (GX) { sim.tab?.id; untrack(() => g.wake()); } });
  let seen: unknown = null;
  $effect(() => {
    const pg = sim.page;
    untrack(() => {
      if (!pg || pg === seen || sim.tab?.busy) return;
      seen = pg;
      if (p.v.vpn && web) p.patch({ used: p.v.used + Math.max(1, Math.round(pg.html.length / 1024)) });
    });
  });
  // GX sounds: $lib/audio plays only when the visitor has sound on.
  $effect(() => { if (GX) { sim.tabs.length; untrack(() => { if (seen && g.p.v.sfx) sim.sound("whoosh"); }); } });
  $effect(() => { if (GX && g.p.v.music) { bgm.vol = g.p.v.mvol; if (!untrack(() => bgm.on)) bgm.play(Math.max(0, MODS.find((m) => m.id === g.p.v.mod)?.track ?? 2)); } else if (untrack(() => bgm.on)) bgm.pause(); });
  // Twitch: channels go live and offline by themselves.
  $effect(() => {
    if (!GX) return;
    let k = 0;
    const id = setInterval(() => {
      const c = CHANS[[1, 0, 3, 2][k++ % 4]];
      if (c.id === watch) return;
      const on = live.includes(c.id);
      live = on ? live.filter((x) => x !== c.id) : [...live, c.id];
      if (!on && !priv.on) say(L(`${c.ru} в эфире`, `${c.en} is live`), L(...c.what), () => { watch = c.id; if (compact) msheet = "twitch"; else panel = "twitch"; }, L("Смотреть", "Watch"));
    }, 26000);
    return () => clearInterval(id);
  });
  function say(t: string, d: string, act?: () => void, label?: string) { const x = { t, d, act, label }; toast = x; sim.later(() => { if (toast?.t === x.t) toast = null; }, 6000); }

  // ---------- actions ----------
  function closeAll() {
    const was = !!fly || findOpen || !!msheet || setup || shoot || !!ctx || !!island || !!wsEdit || !!mobile?.closeAll();
    fly = null; msheet = null; setup = false; shoot = false; ctx = null; island = null; wsEdit = null;
    if (findOpen) { findOpen = false; sim.find = null; }
    return was;
  }
  function openFind() { closeAll(); findOpen = true; }
  function openInternal(n: string) { fly = null; msheet = null; setup = false; if (isNtp || internal) sim.go("about:" + n); else sim.newTab("about:" + n); }
  function side(id: string) { if (compact) { msheet = id; return; } panel = panel === id ? null : id; }
  function addDl(d: Dl) { dls.v = [...dls.v, d]; if (compact) msheet = "downloads"; else fly = "downloads"; }
  function save() { const d = download(sim); if (d) addDl(d); }
  function chat(kind?: AskKind, text = "") { if (!p.v.ai) p.patch({ ai: true }); if (compact) msheet = "ai"; else ai = true; if (kind) ask = { kind, text, id: Date.now() }; }
  function hitPanic() {
    if (panic) { const i = sim.tabs.findIndex((t) => t.id === panic!.back), k = sim.tabs.findIndex((t) => t.id === panic!.id); panic = null; if (i >= 0) sim.switchTab(i); if (k >= 0) sim.closeTab(k); sim.closed.pop(); return; }
    const back = sim.tab.id;
    closeAll(); panel = null; ai = false; watch = null; popped = false; music.pause();
    sim.newTab(g.p.v.panic);
    panic = { back, id: sim.tab.id };
  }
  function pickTab(i: number, e: MouseEvent) {
    const id = sim.tabs[i].id;
    if (GX && g.p.v.sfx) sim.sound("click");
    if (e.ctrlKey || e.metaKey) { const base = sel.length ? sel : [sim.tab.id]; sel = base.includes(id) ? base.filter((x) => x !== id) : [...base, id]; return true; }
    if (e.shiftKey) { const a = items.indexOf(sim.ti), z = items.indexOf(i); sel = items.slice(Math.min(a, z), Math.max(a, z) + 1).map((x) => sim.tabs[x].id); return true; }
    sel = [];
    return false;
  }
  function tabMenu(i: number, e: MouseEvent) {
    const t = sim.tabs[i], many = sel.length > 1 && sel.includes(t.id) ? sel : null, mine = many ?? (t.id === sim.tab.id ? [t.id] : [sim.tab.id, t.id]), gr = groupOf(i);
    ctx = { x: e.clientX, y: e.clientY, items: [
      { icon: "arrow-clockwise", label: L("Обновить", "Reload"), act: () => { sim.switchTab(i); sim.reload(); } },
      { icon: "copy", label: L("Дублировать вкладку", "Duplicate tab"), act: () => sim.duplicateTab(i) },
      { icon: "push-pin", label: t.pinned ? L("Открепить вкладку", "Unpin tab") : L("Закрепить вкладку", "Pin tab"), act: () => { t.pinned = !t.pinned; } },
      { icon: t.muted ? "speaker-high" : "speaker-slash", label: t.muted ? L("Включить звук", "Unmute tab") : L("Отключить звук", "Mute tab"), act: () => { t.muted = !t.muted; } },
      SEP,
      { icon: "cards", label: L("Создать остров вкладок", "Create tab island"), act: () => makeIsland(mine), disabled: mine.length < 2 },
      ...(gr ? [{ icon: "palette", label: L("Имя и цвет острова", "Name and colour of the island"), act: () => { island = gr.id; } }, { icon: "minus-circle", label: L("Убрать из острова", "Remove from island"), act: () => { const m = { ...tisl }; delete m[t.id]; tisl = m; } }] : []),
      { icon: "columns", label: L("Создать разделение экрана", "Create Split Screen"), act: () => { if (mine.length < 2) splitWith("cols"); else { sel = mine; splitWith(mine.length > 3 ? "grid" : "cols"); } } },
      { icon: "stack", label: L("Перенести в пространство", "Move to workspace"), items: wss.v.filter((w) => w.id !== (tw[t.id] ?? ws)).map((w) => ({ icon: w.icon, label: w.name, act: () => { const ids = many ?? [t.id], left = items.filter((x) => !ids.includes(sim.tabs[x].id)); if (!left.length) sim.newTab(); else if (ids.includes(sim.tab.id)) sim.switchTab(left[0]); tw = { ...tw, ...Object.fromEntries(ids.map((x) => [x, w.id])) }; sel = []; } })) },
      SEP,
      { icon: "x", label: many ? L(`Закрыть вкладки (${many.length})`, `Close ${many.length} tabs`) : L("Закрыть вкладку", "Close tab"), key: "Ctrl+W", act: () => { for (const id of many ?? [t.id]) sim.closeTab(sim.tabs.findIndex((x) => x.id === id)); sel = []; } },
      { label: L("Закрыть другие вкладки", "Close other tabs"), disabled: items.length < 2, act: () => { const keep = t.id; for (const id of items.map((x) => sim.tabs[x].id)) if (id !== keep) sim.closeTab(sim.tabs.findIndex((x) => x.id === id)); } },
      { icon: "arrow-counter-clockwise", label: L("Открыть закрытую вкладку", "Reopen closed tab"), key: "Ctrl+Shift+T", act: () => sim.reopenClosed(), disabled: !sim.closed.length },
    ] };
  }
  function pageCtx(e: MouseEvent) {
    if (!web || !(e.target as Element).closest(".pr")) return;
    e.preventDefault();
    ctx = pageMenu(sim, e, {
      save,
      link: (href) => [{ icon: "cards", label: L("Открыть в острове вкладок", "Open in a tab island"), act: () => openIsland(href) }, { icon: "columns", label: L("Открыть в разделённом экране", "Open in Split Screen"), act: () => { const id = openBehind(sim, href); split = { ids: [sim.tab.id, id], layout: "cols" }; } }],
      sel: (text) => (p.v.ai ? [{ icon: "sparkle", label: L("Спросить Opera AI", "Ask Opera AI"), act: () => chat("ask", text) }] : []),
      page: [{ icon: "camera", label: L("Моментальный снимок", "Snapshot"), key: "Ctrl+Shift+5", act: () => { shoot = true; } }, { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести страницу", "Translate page"), act: translate }],
    });
  }
  function translate() { sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru"); }

  // svelte-ignore state_referenced_locally
  sim.onKey = chromeKeys(sim, {
    find: openFind, focusUrl: () => (compact ? mobile?.focusUrl() : omni?.focus()),
    history: () => side("history"), downloads: () => (compact ? (msheet = "downloads") : (fly = "downloads")), bookmarks: () => side("bookmarks"),
    priv: () => priv.enter(), save, escape: closeAll,
    extra: (e, typing) => {
      const mod = e.ctrlKey || e.metaKey;
      if (GX && typing && e.key.length === 1 && !mod) { if (g.p.v.keys) sim.sound("key"); bgm.stir(); }
      if (GX && e.key === "F12") { hitPanic(); return true; }
      if (mod && e.key === "Tab") { const k = items.indexOf(sim.ti); sim.switchTab(items[(k + (e.shiftKey ? -1 : 1) + items.length) % items.length]); return true; }
      if (mod && e.shiftKey && e.code === "Digit5" && web) { shoot = true; return true; }
      if (mod && e.code === "Space") { fly = fly === "tabs" ? null : "tabs"; return true; }
      if (mod && e.shiftKey && e.key.toLowerCase() === "e") { side("ext"); return true; }
      return false;
    },
  });

  const bind = (k: string) => ({ get: () => fly === k, set: (v: boolean) => { fly = v ? k : fly === k ? null : fly; } });
  const bMenu = bind("menu"), bTabs = bind("tabs"), bShield = bind("shield"), bVpn = bind("vpn"), bDl = bind("downloads"), bSite = bind("site");
  const flip = (k: string) => (fly = fly === k ? null : k);

  // ---------- sidebar ----------
  type Side = { id: string; icon: string; label: string; group: string };
  const SIDE = $derived<Side[]>([
    ...(GX ? [{ id: "control", icon: "cpu", label: "GX Control", group: "gx" }, { id: "twitch", icon: "television", label: "Twitch", group: "gx" }, { id: "discord", icon: "headphones", label: "Discord", group: "msg" }] : []),
    { id: "messenger", icon: "chat-circle-dots", label: "Messenger", group: "msg" }, { id: "whatsapp", icon: "chat-teardrop-text", label: "WhatsApp", group: "msg" }, { id: "telegram", icon: "navigation-arrow", label: "Telegram", group: "msg" },
    { id: "player", icon: "music-notes", label: L("Плеер", "Player"), group: "tool" }, { id: "mail", icon: "envelope-simple", label: "Gmail", group: "goo" }, { id: "calendar", icon: "calendar-blank", label: L("Google Календарь", "Google Calendar"), group: "goo" },
    { id: "bookmarks", icon: "heart", label: L("Закладки", "Bookmarks"), group: "tool" }, { id: "history", icon: "clock-counter-clockwise", label: L("История", "History"), group: "tool" }, { id: "downloads", icon: "download-simple", label: L("Загрузки", "Downloads"), group: "tool" },
  ]);
  const shown = $derived(SIDE.filter((s) => p.v.side.includes(s.id)));
  const GROUPS = $derived<[string, string][]>([...(GX ? [["gx", "GX"] as [string, string]] : []), ["msg", L("Мессенджеры", "Messengers")], ["goo", L("Сервисы Google", "Google services")], ["tool", L("Инструменты Opera", "Opera tools")]]);
  const toggleSide = (id: string) => { p.patch({ side: p.v.side.includes(id) ? p.v.side.filter((x) => x !== id) : [...p.v.side, id] }); if (panel === id) panel = null; };

  // ---------- menus and settings ----------
  const menu = $derived<MItem[]>([
    { icon: "browser", label: L("Новая вкладка", "New tab"), key: "Ctrl+T", act: () => sim.newTab() },
    { icon: "stack", label: L("Новое пространство", "New workspace"), act: () => { wsEdit = { id: "w" + Date.now(), name: "", icon: "compass" }; } },
    { icon: "detective", label: priv.on ? L("Закрыть приватное окно", "Close private window") : L("Новое приватное окно", "New private window"), key: "Ctrl+Shift+N", act: () => (priv.on ? priv.exit() : priv.enter()) },
    SEP,
    { zoom: true, label: L("Масштаб", "Zoom") },
    { icon: "columns", label: L("Разделение экрана", "Split Screen"), items: splitItems },
    { icon: "wrench", label: L("Страница", "Page"), items: [
      { icon: "magnifying-glass", label: L("Найти на странице", "Find in page"), key: "Ctrl+F", act: openFind },
      { icon: "camera", label: L("Моментальный снимок", "Snapshot"), key: "Ctrl+Shift+5", act: () => { shoot = true; }, disabled: !web },
      { icon: "floppy-disk", label: L("Сохранить как", "Save as"), key: "Ctrl+S", act: save, disabled: !readable },
      { icon: "printer", label: L("Печать", "Print"), key: "Ctrl+P", act: () => printPage(sim) },
      { icon: "translate", label: sim.pageLang ? L("Показать оригинал", "Show original") : L("Перевести", "Translate"), act: translate, disabled: !readable },
      { icon: "code", label: L("Исходный код", "Page source"), key: "Ctrl+U", act: () => sim.newTab("view-source:" + sim.url), disabled: !readable },
    ] },
    SEP,
    { icon: "heart", label: L("Закладки", "Bookmarks"), key: "Ctrl+Shift+O", act: () => openInternal("bookmarks") },
    { icon: "clock-counter-clockwise", label: L("История", "History"), key: "Ctrl+H", act: () => openInternal("history") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), key: "Ctrl+J", act: () => openInternal("downloads") },
    ...(GX ? [SEP, { icon: "game-controller", label: "GX Corner", act: () => openInternal("gx-corner") }, { icon: "paint-brush", label: L("Моды GX", "GX Mods"), act: () => openInternal("settings/mods") }, { icon: "warning-circle", label: panic ? L("Вернуть вкладки", "Bring my tabs back") : L("Тревожная кнопка", "Panic button"), key: "F12", act: hitPanic }] : []),
    SEP,
    { icon: "sliders-horizontal", label: L("Простая настройка", "Easy setup"), act: () => { setup = true; } },
    { icon: "gear-six", label: L("Настройки", "Settings"), key: "Alt+P", act: () => openInternal("settings") },
    { icon: "question", label: L("Справка", "Help"), items: [
      { icon: "info", label: L(`О программе ${APP}`, `About ${APP}`), act: () => openInternal("settings/about") },
      { icon: "book-open", label: L("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/" + b.id) },
      { icon: "iceberg", label: L("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
    { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const THEMES = $derived([
    ["orbit", "Orbit", "radial-gradient(circle at 50% 55%, #fff 8%, #b7a4ff 34%, #e6dcff 58%)"], ["radiance", "Radiance", "radial-gradient(circle at 50% 55%, #ffb25a 6%, #16b3b0 26%, #123c8a 42%, #0a0d1e 62%)"],
    ["classic", L("Классика", "Classic"), dark ? "linear-gradient(135deg,#5b2036,#22243a)" : "linear-gradient(135deg,#ffd3dc,#dfe4f5)"], ["sonic", "Sonic", "linear-gradient(0deg,#1ed79a,#0c4a55 60%,#091724)"],
  ] as [string, string, string][]);
  function setTheme(id: string) { p.patch({ theme: id, ...(id === "orbit" ? { mode: "light" as const } : id === "radiance" || id === "sonic" ? { mode: "dark" as const } : {}) }); }
  function setMod(id: string) { const m = MODS.find((x) => x.id === id)!; g.p.patch(g.p.v.mod === id ? { mod: "", shader: "" } : { mod: id, accent: m.accent, wall: m.wall, shader: m.shader }); if (g.p.v.music) bgm.go(m.track); }
  const soundRow = $derived<SRow[]>(prefs.sound ? [] : [{ kind: "button", label: L("Звук сайта выключен", "Sound is off on this site"), desc: L("Без него звуки браузера не слышны", "Browser sounds stay silent until it is on"), button: L("Включить звук", "Turn sound on"), act: () => prefs.setSound(true) }]);
  const tog = (label: string, desc: string, get: () => boolean, set: (v: boolean) => void): SRow => ({ kind: "toggle", label, desc, get, set });
  const sections = $derived<SSection[]>([
    { id: "basic", label: L("Основные", "Basic"), icon: "gear-six", rows: [
      { kind: "choice", label: L("Оформление", "Appearance"), style: "select", get: () => p.v.mode, set: (v) => p.patch({ mode: v as typeof p.v.mode, ...(GX ? {} : { theme: p.v.theme === "orbit" || p.v.theme === "radiance" ? "" : p.v.theme }) }), options: [{ v: "system", label: L("Как в системе", "System") }, { v: "light", label: L("Светлое", "Light") }, { v: "dark", label: L("Тёмное", "Dark") }] },
      ...(GX ? [] : [{ kind: "choice", style: "cards", label: L("Темы", "Themes"), get: () => wall, set: setTheme, options: THEMES.map(([v, label, preview]) => ({ v, label, preview })) } as SRow]),
      tog(L("Анимация темы", "Theme animation"), "", () => (GX ? g.p.v.anim : p.v.anim), (v) => (GX ? g.p.patch({ anim: v }) : p.patch({ anim: v }))),
      tog(L("Боковая панель", "Show sidebar"), "", () => p.v.sideOn, (v) => p.patch({ sideOn: v })),
      tog(L("Панель закладок", "Show bookmarks bar"), "", () => p.v.bmBar, (v) => p.patch({ bmBar: v })),
      tog(L("Острова вкладок", "Tab islands"), L("Ссылки, открытые в новой вкладке, собираются в остров", "Links opened in a new tab join an island"), () => p.v.islands, (v) => p.patch({ islands: v })),
      { kind: "choice", style: "select", label: L("Язык интерфейса", "Language"), get: () => prefs.lang, set: (v) => prefs.setLang(v as "ru" | "en"), options: [{ v: "ru", label: "Русский" }, { v: "en", label: "English" }] },
      { kind: "choice", style: "select", label: L("Масштаб страниц", "Page zoom"), get: () => String(Math.round(sim.zoom * 100)), set: (v) => sim.setZoom(+v / 100), options: ["75", "90", "100", "110", "125", "150"].map((z) => ({ v: z, label: z + "%" })) },
    ] },
    ...(GX ? [{ id: "gx", label: "GX", icon: "game-controller", rows: [
      { kind: "choice", style: "swatch", label: L("Цвет браузера", "Browser colour"), get: () => g.p.v.accent, set: (v) => g.p.patch({ accent: v, mod: "" }), options: ACCENTS.map((c) => ({ v: c, label: c, color: c })) },
      { kind: "color", label: L("Свой цвет", "Custom colour"), get: () => g.p.v.accent, set: (v) => g.p.patch({ accent: v, mod: "" }) },
      { kind: "choice", style: "select", label: L("Обои", "Wallpaper"), get: () => g.p.v.wall, set: (v) => g.p.patch({ wall: v }), options: [["grid", L("Неоновая сетка", "Neon grid")], ["hex", L("Соты", "Honeycomb")], ["matrix", L("Дождь символов", "Raining glyphs")], ["shards", L("Осколки", "Shards")], ["none", L("Без обоев", "None")]].map(([v, label]) => ({ v, label })) },
      tog(L("Тёмные страницы", "Force dark pages"), L("Затемнять сайты без тёмной темы", "Darken sites that have no dark theme"), () => g.p.v.force, (v) => g.p.patch({ force: v })),
      tog("GX Corner", L("Вкладка GX Corner слева от остальных", "The GX Corner button left of the tabs"), () => g.p.v.corner, (v) => g.p.patch({ corner: v })),
      { kind: "choice", style: "select", label: L("Тревожная кнопка (F12) открывает", "Panic button (F12) opens"), get: () => g.p.v.panic, set: (v) => g.p.patch({ panic: v }), options: [["wiki.ice/", L("Энциклопедию", "The encyclopedia")], ["news.ice/", L("Новости", "The news")], ["search.ice/", L("Поиск", "A search page")]].map(([v, label]) => ({ v, label })) },
    ] as SRow[] }, { id: "sound", label: L("Звуки и музыка", "Sounds and music"), icon: "speaker-high", rows: [
      ...soundRow,
      tog(L("Звуки браузера", "Browser sounds"), L("Вкладки и кнопки", "Tabs and buttons"), () => g.p.v.sfx, (v) => { g.p.patch({ sfx: v }); if (v) sim.sound("whoosh"); }),
      tog(L("Звуки клавиатуры", "Keyboard sounds"), L("Щелчок на каждую букву", "A click for every letter"), () => g.p.v.keys, (v) => { g.p.patch({ keys: v }); if (v) sim.sound("key"); }),
      tog(L("Фоновая музыка", "Background music"), L("Становится живее, когда вы печатаете и листаете", "Gets livelier as you type and browse"), () => g.p.v.music, (v) => g.p.patch({ music: v })),
      { kind: "range", label: L("Громкость музыки", "Music volume"), min: 0, max: 1, step: 0.05, get: () => g.p.v.mvol, set: (v) => g.p.patch({ mvol: v }), fmt: (v) => Math.round(v * 100) + "%" },
    ] as SRow[] }, { id: "mods", label: L("Моды", "Mods"), icon: "paint-brush", intro: L("Мод меняет цвет, обои, музыку и шейдер страниц. Одновременно работает один.", "A mod changes the colour, wallpaper, music and page shader. One runs at a time."), rows: MODS.map((m) => tog(L(m.ru, m.en), `${L(...m.about)} ${L("Автор", "By")}: ${L(...m.by)}`, () => g.p.v.mod === m.id, () => setMod(m.id))) }] : []),
    { id: "privacy", label: L("Конфиденциальность", "Privacy & security"), icon: "shield-check", rows: [
      tog(L("Блокировать рекламу", "Block ads"), L("Сайты открываются без баннеров", "Pages open without banners"), () => p.v.ads, (v) => p.patch({ ads: v })),
      tog(L("Блокировать трекеры", "Block trackers"), "", () => p.v.trackers, (v) => p.patch({ trackers: v })),
      tog("VPN", L("Бесплатный, включается одной кнопкой. Страницы идут дольше", "Free, one switch. Pages take longer to arrive"), () => p.v.vpn, (v) => p.patch({ vpn: v })),
      { kind: "button", label: L("Данные браузера", "Browsing data"), desc: L(`В истории записей: ${sim.visits.length}`, `${sim.visits.length} items in history`), button: L("Очистить", "Clear"), act: () => sim.confirm(L("Удалить историю и список закрытых вкладок?", "Clear history and closed tabs?"), () => { sim.visits = []; sim.closed = []; }, { title: L("Очистить данные", "Clear browsing data") }) },
    ] },
    { id: "ai", label: "Opera AI", icon: "sparkle", rows: [
      tog("Opera AI", L("Главный выключатель всех функций", "The main switch for every AI feature"), () => p.v.ai, (v) => { p.patch({ ai: v }); if (!v) ai = false; }),
      tog(L("Кнопка на панели", "Button in the toolbar"), "", () => p.v.aiBtn, (v) => p.patch({ aiBtn: v })),
      tog(L("Подсказки при выделении", "Prompts on highlighted text"), "", () => p.v.aiPrompts, (v) => p.patch({ aiPrompts: v })),
    ] },
    { id: "start", label: L("Начальная страница", "Start page"), icon: "house-line", rows: [
      tog(L("Поле поиска", "Search box"), "", () => p.v.search, (v) => p.patch({ search: v })),
      tog(L("Продолжить просмотр", "Continue browsing"), "", () => p.v.recent, (v) => p.patch({ recent: v })),
      tog(L("Новости", "News"), "", () => p.v.news, (v) => p.patch({ news: v })),
    ] },
    { id: "about", label: L(`О программе ${APP}`, `About ${APP}`), icon: "info", rows: [
      { kind: "info", label: APP, desc: `${L("Движок", "Engine")}: ${field(b, "eng", sim.lang)}. ${L("Создатель", "Made by")}: ${field(b, "by", sim.lang)}.` },
      { kind: "button", label: L("Статья в энциклопедии", "Encyclopedia article"), button: L("Открыть", "Open"), act: () => sim.go("wiki.ice/" + b.id) },
      { kind: "button", label: L("Карточка на айсберге браузеров", "Card on the browser iceberg"), button: L("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const news = $derived(iceNews(sim, 12));
  const recent = $derived([...sim.visits].reverse().filter((v) => !dial.v.some((t) => t.url === v.url)).slice(0, 4));
  function search(e: Event) { e.preventDefault(); const t = q.trim(); if (t) { q = ""; sim.go(t); } }

  const mobileBar = $derived<MAction[]>([
    { icon: "arrow-left", label: L("Назад", "Back"), act: () => sim.back(), disabled: !sim.canBack },
    { icon: "arrow-right", label: L("Вперёд", "Forward"), act: () => sim.fwd(), disabled: !sim.canFwd },
    GX ? { icon: "lightning", label: L("Кнопка быстрых действий: новая вкладка", "Fast Action Button: new tab"), act: () => sim.newTab(), big: true } : { icon: "squares-four", label: L("Экспресс-панель", "Speed Dial"), act: () => sim.go("newtab"), on: isNtp },
    { icon: "tabs", label: L("Вкладки", "Tabs"), kind: "tabs" },
    { icon: "list", label: L("Меню", "Menu"), kind: "menu" },
  ]);
  const mobileMenu = $derived<MAction[]>([
    { icon: "sparkle", label: "Opera AI", act: () => chat() },
    ...(GX ? [{ icon: "cpu", label: "GX Control", act: () => side("control") }, { icon: "game-controller", label: "GX Corner", act: () => openInternal("gx-corner") }, { icon: "television", label: "Twitch", act: () => side("twitch") }] : [{ icon: "chat-circle-dots", label: "Messenger", act: () => side("messenger") }]),
    { icon: "music-notes", label: L("Плеер", "Player"), act: () => side("player") },
    { icon: "heart", label: L("Закладки", "Bookmarks"), act: () => side("bookmarks") },
    { icon: "clock-counter-clockwise", label: L("История", "History"), act: () => side("history") },
    { icon: "download-simple", label: L("Загрузки", "Downloads"), act: () => side("downloads") },
    { icon: sim.isBookmarked() ? "check" : "plus-circle", label: L("В закладки", "Bookmark"), act: () => sim.toggleBookmark(), disabled: !readable, on: sim.isBookmarked() },
    { icon: "magnifying-glass", label: L("Найти", "Find in page"), act: openFind, disabled: !readable },
    { icon: "translate", label: sim.pageLang ? L("Оригинал", "Original") : L("Перевести", "Translate"), act: translate, disabled: !readable, on: !!sim.pageLang },
    { icon: "camera", label: L("Снимок", "Snapshot"), act: () => { shoot = true; }, disabled: !web },
    { icon: "shield-check", label: "VPN", act: () => p.patch({ vpn: !p.v.vpn }), on: p.v.vpn },
    { icon: "detective", label: priv.on ? L("Выйти", "Leave private") : L("Приватно", "Private tab"), act: () => (priv.on ? priv.exit() : priv.enter()), on: priv.on },
    { icon: "sliders-horizontal", label: L("Оформление", "Easy setup"), act: () => { msheet = "setup"; } },
    { icon: "gear-six", label: L("Настройки", "Settings"), act: () => openInternal("settings") },
    { icon: "sign-out", label: L("Выход", "Exit"), act: () => sim.exit() },
  ]);
  const accentInk = $derived.by(() => { const n = parseInt(g.p.v.accent.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? "#0b0914" : "#fff"; });
  const AD: [string, string][] = [["Льдина Экспресс: лёд с доставкой за 5 минут", "Ice Express: ice delivered in 5 minutes"], ["Новый термос! Держит тепло до весны", "A new thermos! Stays warm until spring"], ["Вам письмо от Моржа. Нет, правда", "You have a letter from Walrus. Really"]];
  const ad = $derived(AD[hash(sim.url) % AD.length]);
  let drag: { x: number; y: number } | null = null;
</script>

<div class="op dx" class:gx class:dark class:priv={priv.on} class:compact data-wall={wall} style:--k-acc={gx ? g.p.v.accent : null} style:--k-acc-ink={gx ? accentInk : null}>
  {#if compact}
    <DxMobile bind:this={mobile} {sim} scheme="opera" internals={NAMES} placeholder={L("Поиск или адрес", "Search or enter address")} page={pageArea} bar={mobileBar} menu={mobileMenu} urlBottom={gx}
      sheet={sheetBody} sheetOpen={!!msheet} onsheetclose={() => (msheet = null)} ontype={gx && g.p.v.keys ? () => sim.sound("key") : undefined}>
      {#snippet urlLead()}<span class="m-lead">{#if priv.on}<Icon name="detective" />{:else if p.v.vpn}<em class="vb">VPN</em>{:else if fv}<span class="fl" style:background={fv.color}>{fv.letter}</span>{:else}<Icon name="magnifying-glass" />{/if}</span>{/snippet}
      {#snippet urlTrail()}{#if blocked}<button type="button" class="m-sh" aria-label={L("Защита", "Protection")} onclick={() => (msheet = "shield")}><Icon name="shield-check" /><i>{blocked}</i></button>{/if}{/snippet}
    </DxMobile>
    {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} class="m-find" />{/if}
  {:else}
    <div class="win">
      <div class="frame-bd"><OpBackdrop kind={priv.on ? "none" : wall} anim={false} {music} /></div>
      <header class="tb" role="presentation" ondblclick={(e) => { if (!(e.target as HTMLElement).closest("button, .tab")) win.toggleMax(); }}>
        <DxPop bind:open={bMenu.get, bMenu.set} align="left" label={L("Меню", "Menu")}>
          {#snippet trigger()}<button class="obtn" class:act={fly === "menu"} aria-label={L("Настройка и управление", "Customize and control") + " " + APP} title={APP} onclick={() => flip("menu")}>{@html markHtml}</button>{/snippet}
          <DxMenu items={menu} {sim} side="right" onclose={() => (fly = null)} />
        </DxPop>
        {#if gx && g.p.v.corner && !panic}<button class="corner" class:act={internal === "gx-corner"} aria-label="GX Corner" title="GX Corner" onclick={() => openInternal("gx-corner")}><Icon name="game-controller" /></button>{/if}
        {#if priv.on}<span class="ppill"><Icon name="detective" />{L("Приватное", "Private")}</span>{/if}
        <DxTabs {sim} names={NAMES} {items} {groupOf} selected={sel} onpick={pickTab} onctx={tabMenu} {badge} ongroup={(gr, e) => { if (e.detail > 1 || e.altKey) island = gr.id; else if (island === gr.id) patchIsl(gr.id, { collapsed: !gr.collapsed }); else island = gr.id; }} class="o-tabs" />
        <DxPop bind:open={bTabs.get, bTabs.set} label={L("Поиск вкладок", "Search tabs")}>
          {#snippet trigger()}<button class="ic-b" class:act={fly === "tabs"} aria-label={L("Поиск вкладок (Ctrl+Пробел)", "Search tabs (Ctrl+Space)")} title={L("Поиск вкладок", "Search tabs")} onclick={() => flip("tabs")}><Icon name="caret-down" /></button>{/snippet}
          <DxTabSearch {sim} names={NAMES} onpick={(i) => { sim.switchTab(i); fly = null; }} note={(i) => (tw[sim.tabs[i].id] !== ws ? wss.v.find((w) => w.id === tw[sim.tabs[i].id])?.name ?? "" : "")} />
        </DxPop>
        <DxCaption {sim} {win} onclose={() => (priv.on ? priv.exit() : sim.exit())} />
      </header>
      {#if editIsl}
        <div class="isl" role="dialog" aria-label={L("Остров вкладок", "Tab island")} style:--g={editIsl.color}>
          <input value={editIsl.name} placeholder={L("Имя острова", "Island name")} aria-label={L("Имя острова", "Island name")} oninput={(e) => patchIsl(editIsl!.id, { name: e.currentTarget.value })} onkeydown={(e) => { if (e.key === "Enter") island = null; }} {@attach (el) => (el as HTMLInputElement).focus()} />
          <span class="sw">{#each COLORS as c (c)}<button style:background={c} class:on={editIsl.color === c} aria-label={L("Цвет ", "Colour ") + c} aria-pressed={editIsl.color === c} onclick={() => patchIsl(editIsl!.id, { color: c })}></button>{/each}</span>
          <button class="txb" onclick={() => { patchIsl(editIsl!.id, { collapsed: !editIsl!.collapsed }); island = null; }}><Icon name={editIsl.collapsed ? "arrows-out" : "arrows-in"} />{editIsl.collapsed ? L("Развернуть", "Expand") : L("Свернуть", "Collapse")}</button>
          <button class="txb" onclick={() => unIsland(editIsl!.id)}><Icon name="x" />{L("Разобрать", "Ungroup")}</button>
          <button class="txb pri" onclick={() => (island = null)}>{L("Готово", "Done")}</button>
        </div>
      {/if}

      <div class="mid">
        {#if p.v.sideOn && !panic}
          <nav class="side" aria-label={L("Боковая панель", "Sidebar")}>
            {#if !priv.on}
              {#each wss.v as w (w.id)}<button class="sb ws" class:on={ws === w.id} title={w.name} aria-label={L("Пространство: ", "Workspace: ") + w.name} aria-pressed={ws === w.id} onclick={() => (ws === w.id ? (wsEdit = { ...w }) : goWs(w.id))}><Icon name={w.icon} /></button>{/each}
              <button class="sb add" title={L("Новое пространство", "New workspace")} aria-label={L("Новое пространство", "New workspace")} onclick={() => (wsEdit = { id: "w" + Date.now(), name: "", icon: "compass" })}><Icon name="plus" /></button>
              <i class="dv"></i>
            {/if}
            {#each shown as s (s.id)}<button class="sb" class:on={panel === s.id} class:go={(s.id === "player" && music.on) || (s.id === "twitch" && live.length > 0)} title={s.label} aria-label={s.label} aria-pressed={panel === s.id} onclick={() => side(s.id)}><Icon name={s.icon} />{#if s.id === "mail" && mail.unread}<em>{mail.unread}</em>{/if}{#if s.id === "control" && (g.p.v.ramOn || g.p.v.cpuOn || g.p.v.netOn)}<em class="dot"></em>{/if}</button>{/each}
            <span class="gap"></span>
            {#if panel}<button class="sb" class:on={pin} aria-pressed={pin} title={pin ? L("Открепить панель", "Unpin panel") : L("Закрепить панель", "Pin panel")} aria-label={pin ? L("Открепить панель", "Unpin panel") : L("Закрепить панель", "Pin panel")} onclick={() => (pin = !pin)}><Icon name="push-pin" /></button>{/if}
            <button class="sb" title={L("Настройки", "Settings")} aria-label={L("Настройки", "Settings")} onclick={() => openInternal("settings")}><Icon name="gear-six" /></button>
            <button class="sb" class:on={panel === "setup"} title={L("Настройка боковой панели", "Sidebar setup")} aria-label={L("Настройка боковой панели", "Sidebar setup")} onclick={() => side("setup")}><Icon name="dots-three" /></button>
          </nav>
        {/if}
        {#if panel && p.v.sideOn && !panic}<aside class="pnl" class:float={!pin}>{@render sideBody(panel, () => (panel = null))}</aside>{/if}
        <div class="stage">
          <div class="tool">
            <button class="ic-b" aria-label={L("Назад", "Back")} title={L("Назад", "Back")} disabled={!sim.canBack} onclick={() => sim.back()}><Icon name="caret-left" /></button>
            <button class="ic-b" aria-label={L("Вперёд", "Forward")} title={L("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => sim.fwd()}><Icon name="caret-right" /></button>
            {#if sim.tab?.busy}<button class="ic-b" aria-label={L("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" /></button>{:else}<button class="ic-b" aria-label={L("Обновить", "Reload")} title={L("Обновить", "Reload")} onclick={() => sim.reload()}><Icon name="arrow-clockwise" /></button>{/if}
            <DxOmni bind:this={omni} {sim} scheme="opera" internals={NAMES} placeholder={L("Введите запрос или адрес", "Enter search or web address")} class="o-om">
              {#snippet lead()}
                <DxPop bind:open={bVpn.get, bVpn.set} align="left" label="VPN">
                  {#snippet trigger()}<button type="button" class="vb" class:on={p.v.vpn} aria-label="VPN" title="VPN" onclick={() => flip("vpn")}>VPN</button>{/snippet}
                  <div class="pop-b">
                    <div class="sw-l"><b>VPN</b><button type="button" class="sw1" class:on={p.v.vpn} role="switch" aria-checked={p.v.vpn} aria-label="VPN" onclick={() => p.patch({ vpn: !p.v.vpn })}><i></i></button></div>
                    <p>{p.v.vpn ? L(`Подключено: ${REG.find((r) => r[0] === p.v.region)?.[1]}. Передано ${p.v.used} КБ.`, `Connected: ${REG.find((r) => r[0] === p.v.region)?.[1]}. ${p.v.used} KB transferred.`) : L("Выключено. Сайты видят ваш обычный адрес.", "Off. Sites see your usual address.")}</p>
                    <div class="rg" role="radiogroup" aria-label={L("Расположение", "Location")}>{#each REG as [k, lab] (k)}<button type="button" role="radio" aria-checked={p.v.region === k} class:on={p.v.region === k} onclick={() => p.patch({ region: k, vpn: true })}>{lab}</button>{/each}</div>
                  </div>
                </DxPop>
                <DxPop bind:open={bSite.get, bSite.set} align="left" label={L("О сайте", "Site info")}>
                  {#snippet trigger()}<button type="button" class="om-b" aria-label={L("Сведения о сайте", "Site information")} onclick={() => flip("site")}>{#if web}<Icon name="lock-simple" />{:else}<Icon name="magnifying-glass" />{/if}</button>{/snippet}
                  <div class="pop-b"><b>{web ? host : APP}</b><p>{web ? L("Соединение защищено.", "The connection is secure.") : L("Страница самого браузера.", "This page is part of the browser.")}</p>{#if web}<p>{L(`Посещений в истории: ${sim.visits.filter((v) => hostOf(v.url) === host).length}`, `Pages of this site in your history: ${sim.visits.filter((v) => hostOf(v.url) === host).length}`)}</p>{/if}<button type="button" class="txb" onclick={() => openInternal("settings/privacy")}>{L("Настройки конфиденциальности", "Privacy settings")}</button></div>
                </DxPop>
              {/snippet}
              {#snippet trail()}
                {#if web}
                  <DxPop bind:open={bShield.get, bShield.set} label={L("Защита от рекламы и трекеров", "Ad and tracker protection")}>
                    {#snippet trigger()}<button type="button" class="om-b sh" class:off={!adsOk} aria-label={L("Блокировка рекламы", "Ad blocker")} title={L("Блокировка рекламы", "Ad blocker")} onclick={() => flip("shield")}><Icon name={adsOk ? "shield-check" : "shield-slash"} />{#if blocked}<i>{blocked}</i>{/if}</button>{/snippet}
                    {@render shieldBody()}
                  </DxPop>
                  <button type="button" class="om-b" class:on={shoot} aria-label={L("Моментальный снимок", "Snapshot")} title={L("Моментальный снимок", "Snapshot")} onclick={() => (shoot = !shoot)}><Icon name="camera" /></button>
                  <button type="button" class="om-b" class:on={!!sim.pageLang} aria-label={L("Перевести", "Translate")} title={L("Перевести", "Translate")} onclick={translate}><Icon name="translate" /></button>
                  <button type="button" class="om-b" class:hrt={sim.isBookmarked()} aria-pressed={sim.isBookmarked()} aria-label={L("В закладки", "Add to bookmarks")} title={L("В закладки", "Add to bookmarks")} onclick={() => sim.toggleBookmark()}><Icon name="heart" /></button>
                {/if}
              {/snippet}
            </DxOmni>
            <DxPop bind:open={bDl.get, bDl.set} label={L("Загрузки", "Downloads")}>
              {#snippet trigger()}<button class="ic-b" class:act={fly === "downloads"} aria-label={L("Загрузки", "Downloads")} title={L("Загрузки", "Downloads")} onclick={() => flip("downloads")}><Icon name="download-simple" /></button>{/snippet}
              <div class="flyl"><DxLists {sim} mode="downloads" dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => (fly = null)} /></div>
            </DxPop>
            {#if gx}<button class="ic-b" class:act={!!panic} aria-pressed={!!panic} aria-label={panic ? L("Вернуть вкладки", "Bring tabs back") : L("Тревожная кнопка (F12)", "Panic button (F12)")} title={L("Тревожная кнопка (F12)", "Panic button (F12)")} onclick={hitPanic}><Icon name="warning-circle" /></button>{/if}
            <button class="ic-b" class:act={setup} aria-label={L("Простая настройка", "Easy setup")} title={L("Простая настройка", "Easy setup")} onclick={() => (setup = !setup)}><Icon name="sliders-horizontal" /></button>
            {#if p.v.ai && p.v.aiBtn}<button class="aib" class:on={ai} aria-pressed={ai} title="Opera AI" aria-label="Opera AI" onclick={() => (ai = !ai)}><Icon name="sparkle" /><span>{L("ИИ", "AI")}</span></button>{/if}
          </div>
          {#if p.v.bmBar}
            <nav class="bmb" aria-label={L("Панель закладок", "Bookmarks bar")}>{#each sim.bookmarks as m (m.url)}{@const f = fav(m.url, sim.lang)}<button onclick={() => sim.go(m.url)} title={display(m.url, true)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}{m.title}</button>{:else}<span>{L("Нажмите на сердце в адресной строке, и страница появится здесь.", "Press the heart in the address bar and the page will appear here.")}</span>{/each}</nav>
          {/if}
          <div class="body">
            <div class="content" class:fx-invert={gx && g.p.v.force && !sim.dark} role="presentation" oncontextmenu={pageCtx}>
              {#if splitOn && split}<DxTiles {sim} names={NAMES} ids={split.ids} layout={split.layout} area={pageArea} {special} onclose={(id) => { const ids = split!.ids.filter((x) => x !== id); if (sim.tab.id === id) sim.switchTab(sim.tabs.findIndex((t) => t.id === ids[0])); split = ids.length > 1 ? { ...split!, ids } : null; }} />{:else}{@render pageArea()}{/if}
              {#if findOpen}<DxFind {sim} onclose={() => (findOpen = false)} />{/if}
              {#if sim.tab?.busy}<div class="prog" style:transform="scaleX({sim.tab.progress})"></div>{/if}
              {#if sim.status}<div class="st">{sim.status}</div>{/if}
              {#if popped && watch}
                <div class="vpop" style:right="{popAt.x}px" style:bottom="{popAt.y}px" role="group" aria-label={L("Видео поверх страницы", "Video pop-out")}
                  onpointerdown={(e) => { if ((e.target as Element).closest("button")) return; drag = { x: e.clientX + popAt.x, y: e.clientY + popAt.y }; e.currentTarget.setPointerCapture(e.pointerId); }} onpointermove={(e) => { if (drag) popAt = { x: Math.max(0, drag.x - e.clientX), y: Math.max(0, drag.y - e.clientY) }; }} onpointerup={() => (drag = null)}>
                  <GxVideo id={watch} /><button aria-label={L("Вернуть в панель", "Back to the panel")} onclick={() => { popped = false; panel = "twitch"; }}><Icon name="picture-in-picture" /></button><button class="vx" aria-label={L("Закрыть видео", "Close video")} onclick={() => { popped = false; watch = null; }}><Icon name="x" /></button>
                </div>
              {/if}
            </div>
            {#if ai && p.v.ai}<aside class="ai"><DxAssistant {sim} name="Opera AI" internal={internal ? `opera://${internal}` : null} queue={ask} {glyph} greeting={L("Я Opera AI. Читаю открытую вкладку и отвечаю её же словами. Доступ к странице можно выключить кнопкой ниже.", "I'm Opera AI. I read the tab you have open and answer in its own words. You can turn page access off with the button below.")} onclose={() => (ai = false)} placeholder={L("Спросите о вкладке", "Ask about this tab")} /></aside>{/if}
          </div>
        </div>
        {#if setup}<aside class="setup" aria-label={L("Простая настройка", "Easy setup")}>{@render setupBody(() => (setup = false))}</aside>{/if}
      </div>
    </div>
  {/if}

  {#if wsEdit}
    <div class="scrim" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) wsEdit = null; }}>
      <form class="wsf" onsubmit={saveWs}>
        <b>{wss.v.some((w) => w.id === wsEdit!.id) ? L("Изменить пространство", "Edit workspace") : L("Новое пространство", "New workspace")}</b>
        <input bind:value={wsEdit.name} placeholder={L("Название", "Name")} aria-label={L("Название", "Name")} {@attach (el) => (el as HTMLInputElement).focus()} />
        <div class="wsi">{#each WS_ICONS as ic (ic)}<button type="button" class:on={wsEdit.icon === ic} aria-label={ic} aria-pressed={wsEdit.icon === ic} onclick={() => { wsEdit = { ...wsEdit!, icon: ic }; }}><Icon name={ic} /></button>{/each}</div>
        <div class="wsb">{#if wss.v.some((w) => w.id === wsEdit!.id)}<button type="button" class="txb" disabled={wss.v.length < 2} onclick={() => dropWs(wsEdit!.id)}>{L("Удалить", "Delete")}</button>{/if}<span></span><button type="button" class="txb" onclick={() => (wsEdit = null)}>{L("Отмена", "Cancel")}</button><button class="txb pri" disabled={!wsEdit.name.trim()}>{L("Сохранить", "Save")}</button></div>
      </form>
    </div>
  {/if}
  {#if toast}<div class="toast" role="status"><span><b>{toast.t}</b><small>{toast.d}</small></span>{#if toast.act}<button class="txb pri" onclick={() => { toast?.act?.(); toast = null; }}>{toast.label}</button>{/if}<button class="tx" aria-label={L("Скрыть", "Dismiss")} onclick={() => (toast = null)}><Icon name="x" /></button></div>{/if}
  <DxCtx {sim} bind:at={ctx} />
  <Dialog {sim} variant="modern" />
</div>

{#snippet glyph()}<span class="aig"><Icon name="sparkle" /></span>{/snippet}
{#snippet badge(i: number)}{#if sim.tabs[i].muted}<span class="bdg" title={L("Звук выключен", "Muted")}><Icon name="speaker-slash" /></span>{/if}{#if gx && g.asleep.includes(sim.tabs[i].id)}<span class="bdg" title={L("Выгружена ограничителем", "Dropped by the RAM limiter")}><Icon name="moon" /></span>{/if}{/snippet}
{#snippet special(i: number)}<div class="own"><span>{@html markHtml}</span><b>{tabTitle(sim, i, NAMES)}</b></div>{/snippet}

{#snippet shieldBody()}
  <div class="pop-b"><b>{L(`Заблокировано на странице: ${blocked}`, `Blocked on this page: ${blocked}`)}</b>
    {#each [[L("Реклама", "Ads"), p.v.ads, () => p.patch({ ads: !p.v.ads })], [L("Трекеры", "Trackers"), p.v.trackers, () => p.patch({ trackers: !p.v.trackers })]] as [lab, on, act] (lab)}<div class="sw-l"><span>{lab}</span><button type="button" class="sw1" class:on={on as boolean} role="switch" aria-checked={on as boolean} aria-label={lab as string} onclick={act as () => void}><i></i></button></div>{/each}
    <button type="button" class="txb" disabled={!p.v.ads} onclick={() => p.patch({ adsOff: adsOk ? [...p.v.adsOff, host] : p.v.adsOff.filter((x) => x !== host) })}>{adsOk ? L(`Выключить для ${host}`, `Turn off for ${host}`) : L(`Включить для ${host}`, `Turn on for ${host}`)}</button></div>
{/snippet}

{#snippet sideBody(id: string, close: () => void)}
  {#if id === "control"}<GxControl {sim} gx={g} names={NAMES} dls={dls.v.length} onclose={close} onclean={(w) => { if (w.hist) sim.visits = []; if (w.closed) sim.closed = []; if (w.dls) dls.v = []; }} />
  {:else if id === "twitch"}<GxLive {sim} {live} {watch} {popped} onwatch={(x) => { watch = x; popped = false; }} onpop={() => (popped = !popped)} onclose={close} />
  {:else if id === "player"}<DxPlayer {sim} m={music} title={L("Плеер", "Player")} onclose={close} />
  {:else if id === "mail"}<DxMail {sim} {mail} title="Gmail" onclose={close} />
  {:else if id === "calendar"}<DxCal {sim} {cal} title={L("Google Календарь", "Google Calendar")} onclose={close} />
  {:else if id === "bookmarks" || id === "history" || id === "downloads"}<DxLists {sim} mode={id} dls={dls.v} ondls={(v) => (dls.v = v)} onopen={() => { if (compact) close(); }} class="o-ls" />
  {:else if id === "setup"}
    <section class="ss"><header><b>{L("Настройка боковой панели", "Sidebar setup")}</b></header>
      {#each GROUPS as [k, lab] (k)}<h3>{lab}</h3>{#each SIDE.filter((s) => s.group === k) as s (s.id)}{@const on = p.v.side.includes(s.id)}<button class="sr" role="checkbox" aria-checked={on} onclick={() => toggleSide(s.id)}><i class:on>{#if on}<Icon name="check" />{/if}</i><Icon name={s.icon} /><span>{s.label}</span></button>{/each}{/each}
    </section>
  {:else}<DxChat {sim} room={id} title={SIDE.find((s) => s.id === id)?.label ?? "Messenger"} contacts={floeContacts(sim, id === "telegram" || id === "discord" ? "b" : "a")} onclose={close} class="c-{id}" />{/if}
{/snippet}

{#snippet setupBody(close: () => void)}
  <header><b>{L("Простая настройка", "Easy setup")}</b><button class="ic-b" aria-label={L("Закрыть", "Close")} onclick={close}><Icon name="x" /></button></header>
  {#if gx}
    <h3>{L("Цвет", "Colour")}</h3>
    <div class="acc">{#each ACCENTS as c (c)}<button style:background={c} class:on={g.p.v.accent === c} aria-label={L("Цвет ", "Colour ") + c} aria-pressed={g.p.v.accent === c} onclick={() => g.p.patch({ accent: c, mod: "" })}></button>{/each}<label class="pick" title={L("Свой цвет", "Custom colour")}><Icon name="eyedropper" /><input type="color" value={g.p.v.accent} oninput={(e) => g.p.patch({ accent: e.currentTarget.value, mod: "" })} aria-label={L("Свой цвет", "Custom colour")} /></label></div>
    <h3>{L("Моды", "Mods")}</h3>
    <div class="thm">{#each MODS as m (m.id)}<button class:on={g.p.v.mod === m.id} onclick={() => setMod(m.id)}><span class="md" style="--k-acc:{m.accent}"><OpBackdrop kind={m.wall} anim={false} /></span>{L(m.ru, m.en)}</button>{/each}</div>
  {:else}
    <h3>{L("Темы", "Themes")}</h3>
    <div class="thm">{#each THEMES as [k, lab, bg] (k)}<button class:on={wall === k} onclick={() => setTheme(k)}><span style:background={bg}></span>{lab}</button>{/each}</div>
  {/if}
  <div class="rg big" role="radiogroup" aria-label={L("Оформление", "Appearance")}>{#each [["light", "sun", L("Светлое", "Light")], ["dark", "moon", L("Тёмное", "Dark")], ["system", "circle-half", L("Система", "System")]] as [k, ic, lab] (k)}<button role="radio" aria-checked={p.v.mode === k} class:on={p.v.mode === k} onclick={() => p.patch({ mode: k as "light", theme: p.v.theme === "orbit" || p.v.theme === "radiance" || (p.v.theme === "sonic" && k === "light") ? "" : p.v.theme })}><Icon name={ic} />{lab}</button>{/each}</div>
  {#each [
    [L("Анимация темы", "Theme animation"), gx ? g.p.v.anim : p.v.anim, () => (gx ? g.p.patch({ anim: !g.p.v.anim }) : p.patch({ anim: !p.v.anim }))],
    ...(gx ? [[L("Фоновая музыка", "Background music"), g.p.v.music, () => g.p.patch({ music: !g.p.v.music })], [L("Звуки браузера", "Browser sounds"), g.p.v.sfx, () => g.p.patch({ sfx: !g.p.v.sfx })], [L("Звуки клавиатуры", "Keyboard sounds"), g.p.v.keys, () => g.p.patch({ keys: !g.p.v.keys })], [L("Тёмные страницы", "Force dark pages"), g.p.v.force, () => g.p.patch({ force: !g.p.v.force })]] : []),
    ["Opera AI", p.v.ai, () => { p.patch({ ai: !p.v.ai }); if (!p.v.ai) ai = false; }], [L("Подсказки ИИ при выделении", "AI prompts on selected text"), p.v.aiPrompts, () => p.patch({ aiPrompts: !p.v.aiPrompts })],
    [L("Блокировать рекламу", "Block ads"), p.v.ads, () => p.patch({ ads: !p.v.ads })], [L("Блокировать трекеры", "Block trackers"), p.v.trackers, () => p.patch({ trackers: !p.v.trackers })], ["VPN", p.v.vpn, () => p.patch({ vpn: !p.v.vpn })],
    ...(compact ? [] : [[L("Боковая панель", "Sidebar"), p.v.sideOn, () => p.patch({ sideOn: !p.v.sideOn })], [L("Панель закладок", "Bookmarks bar"), p.v.bmBar, () => p.patch({ bmBar: !p.v.bmBar })]]),
    [L("Поле поиска на начальной странице", "Search box on the start page"), p.v.search, () => p.patch({ search: !p.v.search })], [L("Новости на начальной странице", "News on the start page"), p.v.news, () => p.patch({ news: !p.v.news })],
  ] as [lab, on, act] (lab)}<div class="sw-l"><span>{lab}</span><button class="sw1" class:on={on as boolean} role="switch" aria-checked={on as boolean} aria-label={lab as string} onclick={act as () => void}><i></i></button></div>{/each}
  {#if gx && !prefs.sound}<button class="txb wide" onclick={() => prefs.setSound(true)}><Icon name="speaker-slash" />{L("Звук выключен. Включить", "Sound is off. Turn it on")}</button>{/if}
  <button class="txb wide" onclick={() => { close(); openInternal("settings"); }}><Icon name="gear-six" />{L("Все настройки", "Go to full settings")}</button>
{/snippet}

{#snippet sheetBody()}
  {#if msheet === "ai"}<DxAssistant {sim} name="Opera AI" internal={internal ? `opera://${internal}` : null} queue={ask} {glyph} greeting={L("Читаю открытую вкладку и отвечаю её же словами.", "I read the open tab and answer in its own words.")} onclose={() => (msheet = null)} />
  {:else if msheet === "setup"}<div class="setup m">{@render setupBody(() => (msheet = null))}</div>
  {:else if msheet === "shield"}{@render shieldBody()}
  {:else if msheet}{@render sideBody(msheet, () => (msheet = null))}{/if}
{/snippet}

{#snippet pageArea()}
  {#if internal?.startsWith("settings")}
    <DxSettings {sim} title={L("Настройки", "Settings")} {sections} bind:section class="o-set" />
  {:else if internal === "gx-corner"}<div class="cq"><GxCorner {sim} /></div>
  {:else if internal === "history" || internal === "downloads" || internal === "bookmarks"}<div class="ipage"><DxLists {sim} page mode={internal} dls={dls.v} ondls={(v) => (dls.v = v)} title={sim.t(...NAMES[internal])} /></div>
  {:else if isNtp && priv.on}
    <div class="pv"><span><Icon name="detective" /></span><h1>{L("Приватный режим", "Private mode")}</h1><p>{L("Когда закроете приватное окно, Opera удалит его историю и закрытые вкладки. Закладки и загрузки останутся.", "When you close the private window, Opera removes its history and closed tabs. Bookmarks and downloads stay.")}</p><form onsubmit={search}><Icon name="magnifying-glass" /><input bind:value={q} placeholder={L("Поиск в интернете", "Search the web")} aria-label={L("Поиск", "Search")} /></form>
      <div class="sw-l"><span>VPN</span><button class="sw1" class:on={p.v.vpn} role="switch" aria-checked={p.v.vpn} aria-label="VPN" onclick={() => p.patch({ vpn: !p.v.vpn })}><i></i></button></div><button class="txb" onclick={() => priv.exit()}>{L("Закрыть приватное окно", "Close private window")}</button></div>
  {:else if isNtp}
    <div class="ntp">
      <div class="ntp-bd"><OpBackdrop kind={wall} anim={(gx ? g.p.v.anim : p.v.anim) && !prefs.reducedMotion} {music} /></div>
      <div class="ntp-s">
        {#if p.v.search}<form class="srch" onsubmit={search}><span class="sg"><Icon name="magnifying-glass" /></span><input bind:value={q} placeholder={L("Поиск в интернете", "Search the web")} aria-label={L("Поиск в интернете", "Search the web")} oninput={() => { if (gx && g.p.v.keys) sim.sound("key"); bgm.stir(); }} />{#if p.v.ai}<button type="button" class="sai" onclick={() => { const t = q.trim(); q = ""; if (t) { sim.go("search.ice/?q=" + encodeURIComponent(t)); chat("ask", t); } else chat(); }}><Icon name="sparkle" /><span>{L("Спросить ИИ", "Ask AI")}</span></button>{/if}<button class="sgo" aria-label={L("Найти", "Search")} disabled={!q.trim()}><Icon name="arrow-right" /></button></form>{/if}
        <DxDial {sim} {dial} class="o-dial" />
        {#if p.v.recent && recent.length}
          <h2>{L("Продолжить просмотр", "Continue browsing")}</h2>
          <div class="rec">{#each recent as v (v.url)}{@const f = fav(v.url, sim.lang)}<button onclick={() => sim.go(v.url)}>{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}<span><b>{v.title}</b><small>{display(v.url, true)}</small></span></button>{/each}</div>
        {/if}
        {#if p.v.news}
          <h2>{gx ? L("Новости", "News feed") : L("Новости", "News")}</h2>
          <div class="nws">{#each news as n (n.href + n.title)}<button onclick={() => sim.go(n.href)}><span class="nt" style:background={n.b ? n.b.mk[0] : `hsl(${hash(n.title) % 360} 50% 42%)`}>{#if n.b}<b style:color={n.b.mk[1]}>{n.b.mk[2]}</b>{:else}<Icon name="newspaper" size="28px" />{/if}</span><span class="nx"><small>{n.y}</small><b>{n.title}</b></span></button>{/each}</div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="web">
      {#if web && !sim.tab?.busy && !adsOk}<button class="ad" onclick={() => sim.go("home.ice/")}><em>{L("Реклама", "Ad")}</em><b>{L(...ad)}</b><span>{L("Перейти", "Visit")}</span></button>{/if}
      <div class="web-v"><Viewport {sim} ua="modern" />{#if gx && g.p.v.shader}<div class="shd {g.p.v.shader}" aria-hidden="true"></div>{/if}</div>
      <DxSelect on={p.v.ai && p.v.aiPrompts}>
        {#snippet children(text, done)}
          {@const tr = translateText(sim, text)}
          <div class="aip"><button onclick={() => { chat("ask", text); done(); }}><Icon name="sparkle" />{L("Объяснить", "Explain")}</button><button onclick={() => { chat("summary", L("Кратко о странице", "Summarize the page")); done(); }}>{L("Кратко", "Summary")}</button><button onclick={() => { sim.newTab("search.ice/?q=" + encodeURIComponent(text.slice(0, 80))); done(); }} aria-label={L("Искать", "Search")}><Icon name="magnifying-glass" /></button>{#if tr.how !== "none"}<p>{tr.out}</p>{/if}</div>
        {/snippet}
      </DxSelect>
    </div>
  {/if}
  {#if shoot}<DxCapture {sim} onclose={() => (shoot = false)} onsaved={addDl} />{/if}
{/snippet}

<style>
  .op { position: relative; width: 100%; height: 100%; color: var(--k-ink); overflow: hidden;
    --k-ink: #1d1a2b; --k-mut: #6a6580; --k-line: rgba(40, 24, 90, .12); --k-hi: rgba(70, 50, 140, .08); --k-sel: rgba(90, 60, 190, .14); --k-acc: #7a4df0; --k-acc-ink: #fff;
    --k-bg: #fbfaff; --k-field: #f1eefb; --k-pop: #fff; --k-pop-line: rgba(40, 24, 90, .1); --k-r: 10px; --k-r-lg: 16px; --k-shadow: 0 20px 50px -14px rgba(50, 30, 110, .38), 0 2px 8px rgba(40, 24, 90, .08);
    --veil: rgba(246, 243, 255, .74); --tab-ink: var(--k-ink); --dlg-accent: #7a4df0; --dlg-bg: #fff; --c0: #f3eef2; --c1: #ffc9d5; --c2: #d4dcf7; }
  .op.dark { --k-ink: #f2f0fa; --k-mut: #a39dbb; --k-line: rgba(255, 255, 255, .11); --k-hi: rgba(255, 255, 255, .08); --k-sel: rgba(150, 120, 255, .24); --k-acc: #a98bff; --k-acc-ink: #160c33;
    --k-bg: #171526; --k-field: #221f35; --k-pop: #211e33; --k-pop-line: rgba(255, 255, 255, .1); --veil: rgba(16, 15, 30, .72); --dlg-accent: #8f6cf5; --dlg-bg: #211e33; --dlg-ink: #f2f0fa; --c0: #1b1a29; --c1: #5b2036; --c2: #28304f; }
  .op.priv { --k-acc: #8fa3c4; --k-bg: #16181f; --k-pop: #22252f; --k-field: #262a35; --veil: rgba(18, 20, 26, .9); }
  .op.gx { font-family: var(--dx-inter); --k-ink: #ece9f5; --k-mut: #9a94ad; --k-line: rgba(255, 255, 255, .1); --k-hi: color-mix(in srgb, var(--k-acc) 14%, transparent); --k-sel: color-mix(in srgb, var(--k-acc) 22%, transparent);
    --k-bg: #121019; --k-field: #1c1925; --k-pop: #1c1925; --k-pop-line: color-mix(in srgb, var(--k-acc) 45%, transparent); --k-r: 4px; --k-r-lg: 6px; --k-shadow: 0 20px 50px -14px #000, 0 0 24px -10px var(--k-acc); --veil: rgba(18, 16, 25, .95); --tab-ink: #ece9f5; --dlg-accent: var(--k-acc); --dlg-bg: #1c1925; --dlg-ink: #ece9f5; --st-btn-r: 3px; --st-card-r: 4px; }
  .op.gx:not(.dark) { --k-ink: #1b1822; --k-mut: #6c6679; --k-line: rgba(0, 0, 0, .13); --k-bg: #f4f2f7; --k-field: #fff; --k-pop: #fff; --veil: rgba(236, 233, 241, .96); --tab-ink: #1b1822; --dlg-bg: #fff; --dlg-ink: #1b1822; --k-shadow: 0 20px 50px -14px rgba(0, 0, 0, .4); }

  .win { position: absolute; inset: 0; display: flex; flex-direction: column; }
  .frame-bd { position: absolute; inset: 0; } .frame-bd::after { content: ""; position: absolute; inset: 0; background: var(--veil); backdrop-filter: blur(40px) saturate(1.3); }
  .tb { position: relative; z-index: 22; display: flex; align-items: stretch; height: 44px; padding-left: 6px; gap: 4px; user-select: none; } .tb > :global(.pop-host) { align-self: center; }
  .obtn, .corner { width: 44px; height: 34px; display: grid; place-items: center; align-self: center; flex: none; border: 0; border-radius: var(--k-r); background: transparent; font-size: 19px; cursor: default; } .obtn:hover, .obtn.act, .corner:hover, .corner.act { background: var(--k-hi); } .obtn :global(.o-mk) { --s: 26px; font-size: 11px; } .corner { color: var(--k-acc) !important; width: 36px; }
  .ppill { align-self: center; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 999px; background: #3a4254; color: #fff; font-size: 12px; font-weight: 600; }
  .op :global(.o-tabs) { --tab-h: 34px; --tab-w: 216px; --tnew-r: var(--k-r); gap: 4px; align-items: center; }
  .op :global(.o-tabs .tab) { border-radius: 10px; background: color-mix(in srgb, var(--k-pop) 34%, transparent); } .op :global(.o-tabs .tab:hover) { background: color-mix(in srgb, var(--k-pop) 70%, transparent); } .op :global(.o-tabs .tab.on) { background: var(--k-pop); box-shadow: 0 2px 10px -4px rgba(40, 20, 90, .35), inset 0 0 0 1px var(--k-line); } .op :global(.o-tabs .tab.sel) { box-shadow: inset 0 0 0 2px var(--k-acc); }
  .op :global(.o-tabs .grp) { align-items: center; gap: 3px; padding: 3px; border-radius: 12px; background: color-mix(in srgb, var(--g) 24%, transparent); } .op :global(.o-tabs .grp-chip) { align-self: stretch; min-width: 14px; padding: 0 8px; border-radius: 9px; background: var(--g); color: #fff; font: 700 11.5px/1 var(--dx-win); max-width: 110px; } .op :global(.o-tabs .grp .tab) { height: 30px; } .op :global(.o-tabs .grp-l) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .op.gx :global(.o-tabs) { gap: 1px; } .op.gx :global(.o-tabs .tab) { border-radius: 0; clip-path: polygon(0 0, calc(100% - 9px) 0, 100% 9px, 100% 100%, 0 100%); background: color-mix(in srgb, var(--k-pop) 60%, transparent); } .op.gx :global(.o-tabs .tab.on) { background: linear-gradient(180deg, color-mix(in srgb, var(--k-acc) 30%, var(--k-pop)), var(--k-pop)); box-shadow: inset 0 2px 0 var(--k-acc); } .op.gx :global(.o-tabs .grp), .op.gx :global(.o-tabs .grp-chip) { border-radius: 2px; }
  .bdg { flex: none; font-size: 13px; color: var(--k-mut); display: grid; }
  .ic-b { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; font-size: 17px; cursor: default; } .ic-b:hover:not(:disabled), .ic-b.act { background: var(--k-hi); } .ic-b.act { color: var(--k-acc); } .ic-b:disabled { opacity: .32; }
  .isl { position: absolute; z-index: 30; top: 48px; left: 60px; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 10px; border-radius: 14px; background: var(--k-pop); border: 1px solid var(--k-pop-line); border-top: 3px solid var(--g); box-shadow: var(--k-shadow); animation: dx-pop .14s; } .isl input { width: 160px; height: 34px; padding: 0 12px; border: 1px solid var(--k-line); border-radius: var(--k-r); background: var(--k-field); color: var(--k-ink); font: inherit; outline: 0; } .isl .sw { display: flex; gap: 6px; } .isl .sw button { width: 22px; height: 22px; border: 0; border-radius: 50%; cursor: pointer; } .isl .sw .on { box-shadow: 0 0 0 2px var(--k-pop), 0 0 0 4px var(--k-ink); }
  .txb { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 34px; padding: 0 14px; border: 1px solid var(--k-line); border-radius: var(--k-r); background: transparent; font-size: 13px; cursor: pointer; } .txb:hover:not(:disabled) { border-color: var(--k-acc); } .txb:disabled { opacity: .4; cursor: default; } .txb.pri { background: var(--k-acc); color: var(--k-acc-ink) !important; border-color: transparent; font-weight: 600; } .txb.wide { width: 100%; margin-top: 10px; }

  .mid { position: relative; flex: 1; min-height: 0; display: flex; }
  .side { width: 52px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 2px 0 8px; overflow-y: auto; scrollbar-width: none; }
  .sb { position: relative; width: 38px; height: 38px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: transparent; font-size: 20px; cursor: default; color: var(--k-ink); } .sb:hover { background: var(--k-hi); } .sb.on { background: var(--k-pop); color: var(--k-acc) !important; box-shadow: 0 2px 10px -4px rgba(40, 20, 90, .35), inset 0 0 0 1px var(--k-line); } .sb.ws { font-size: 18px; } .sb.add { height: 26px; font-size: 13px; opacity: .65; } .sb em { position: absolute; right: 1px; top: 1px; min-width: 16px; padding: 0 4px; border-radius: 8px; background: var(--k-acc); color: var(--k-acc-ink); font: 700 10px/16px system-ui; text-align: center; } .sb em.dot { min-width: 8px; height: 8px; padding: 0; right: 4px; top: 4px; } .sb.go::after { content: ""; position: absolute; right: 5px; top: 5px; width: 8px; height: 8px; border-radius: 50%; background: #2fc58a; box-shadow: 0 0 0 2px var(--k-bg); } .gx .sb.go::after { background: var(--k-acc); }
  .gx .sb { border-radius: 2px; } .gx .sb.on { background: var(--k-hi); box-shadow: inset 3px 0 0 var(--k-acc); } .dv { width: 24px; height: 1px; margin: 5px 0; background: var(--k-line); flex: none; } .gap { flex: 1; min-height: 8px; }
  .pnl { position: relative; width: 350px; flex: none; margin: 0 6px 6px 0; border-radius: 14px; overflow: hidden; background: var(--k-bg); box-shadow: 0 0 0 1px var(--k-line); animation: dx-slide-r .18s ease-out; } .pnl.float { position: absolute; left: 52px; top: 0; bottom: 0; z-index: 18; box-shadow: var(--k-shadow), 0 0 0 1px var(--k-line); }
  .gx .pnl, .gx .content, .gx .ai { border-radius: 3px; }
  .op :global(.c-whatsapp) { --ch-me: #1f9d63; --ch-wall: color-mix(in srgb, #1f9d63 7%, var(--k-bg)); } .op :global(.c-telegram) { --ch-me: #2f8fd8; --ch-wall: linear-gradient(160deg, color-mix(in srgb, #2f8fd8 16%, var(--k-bg)), var(--k-bg)); } .op :global(.c-messenger) { --ch-me: #6f5bff; } .op :global(.c-discord) { --ch-me: #5f6bee; --ch-bg: color-mix(in srgb, #5f6bee 8%, var(--k-bg)); }
  .stage { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tool { position: relative; z-index: 20; display: flex; align-items: center; gap: 2px; height: 44px; padding: 0 8px 4px 2px; } .op :global(.o-om) { --om-h: 36px; --om-bg: color-mix(in srgb, var(--k-pop) 74%, transparent); --om-bg-hover: var(--k-pop); --om-r: 12px; --om-line: var(--k-line); margin: 0 6px; } .op.gx :global(.o-om) { --om-r: 3px; --om-bg: var(--k-bg); --om-ring: 0 0 0 1px var(--k-acc), 0 0 18px -4px var(--k-acc); }
  .om-b { position: relative; height: 28px; min-width: 30px; padding: 0 6px; display: flex; align-items: center; justify-content: center; gap: 4px; border: 0; border-radius: 8px; background: transparent; font-size: 16px; cursor: default; } .om-b:hover, .om-b.on { background: var(--k-hi); } .om-b.on { color: var(--k-acc); } .om-b i { font: 700 11px/1 system-ui; } .sh { color: #2a9d63 !important; } .sh.off { color: var(--k-mut) !important; } .hrt { color: #ff3b6b !important; } .hrt :global(svg path) { stroke: currentColor; stroke-width: 14; }
  .vb { height: 22px; padding: 0 8px; border: 0; border-radius: 6px; background: var(--k-hi); color: var(--k-mut) !important; font: 700 10.5px/22px var(--dx-win); cursor: default; font-style: normal; } .vb.on, em.vb { background: #2f7bff; color: #fff !important; }
  .aib { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px 0 10px; margin-left: 4px; border: 0; border-radius: 12px; background: linear-gradient(120deg, #7a4df0, #d14fd0 60%, #ff6f91); color: #fff !important; font-size: 13px; font-weight: 700; cursor: default; } .aib:hover { filter: brightness(1.1); } .aib.on { box-shadow: 0 0 0 2px var(--k-bg), 0 0 0 4px var(--k-acc); } .gx .aib { border-radius: 3px; background: var(--k-acc); color: var(--k-acc-ink) !important; }
  .pop-b { width: 290px; padding: 16px; display: flex; flex-direction: column; gap: 10px; } .pop-b p { margin: 0; color: var(--k-mut); line-height: 1.45; }
  .sw-l { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 38px; } .sw1 { flex: none; width: 40px; height: 22px; padding: 0; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--k-ink) 24%, transparent); position: relative; cursor: pointer; transition: background .15s; } .sw1 i { position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; } .sw1.on { background: var(--k-acc); } .sw1.on i { transform: translateX(18px); } .gx .sw1, .gx .sw1 i { border-radius: 2px; }
  .rg { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--k-field); } .rg button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 30px; border: 0; border-radius: 9px; background: transparent; font-size: 12.5px; cursor: pointer; } .rg button.on { background: var(--k-pop); box-shadow: 0 1px 6px -2px rgba(0, 0, 0, .3), inset 0 0 0 1px var(--k-line); color: var(--k-acc); font-weight: 600; } .rg.big { margin: 12px 0 6px; } .rg.big button { min-height: 38px; }
  .flyl { width: 350px; height: min(480px, 66vh); border-radius: inherit; overflow: hidden; } .flyl :global(.ls) { background: transparent; }
  .bmb { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 6px 4px; overflow: hidden; font-size: 12px; } .bmb button { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 9px; border: 0; border-radius: 8px; background: transparent; white-space: nowrap; cursor: default; font-size: 12px; } .bmb button:hover { background: var(--k-hi); } .bmb > span { color: var(--k-mut); padding-left: 6px; }
  .fl { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .body { flex: 1; min-height: 0; display: flex; gap: 6px; padding: 0 6px 6px 0; } .side ~ .stage .body { padding-left: 0; } .mid:not(:has(.side)) .body { padding-left: 6px; }
  .content { position: relative; flex: 1; min-width: 0; border-radius: 14px; overflow: hidden; background: var(--k-bg); box-shadow: 0 0 0 1px var(--k-line); container-type: inline-size; } .content:has(:global(.tiles)) { background: transparent; box-shadow: none; overflow: visible; } .gx .content { box-shadow: 0 0 0 1px var(--k-line), 0 -1px 0 0 var(--k-acc); }
  .prog { position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, var(--k-acc), #ff6f91); transform-origin: left; transition: transform .2s; z-index: 5; } .gx .prog { background: var(--k-acc); box-shadow: 0 0 12px var(--k-acc); } .st { position: absolute; left: 8px; bottom: 8px; z-index: 6; max-width: 60%; padding: 4px 10px; border-radius: 8px; background: var(--k-pop); border: 1px solid var(--k-line); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ai { width: 372px; flex: none; border-radius: 14px; overflow: hidden; box-shadow: 0 0 0 1px var(--k-line); animation: dx-slide-l .18s ease-out; } .op { --as-grad: linear-gradient(135deg, #7a4df0, #d14fd0 60%, #ff6f91); } .op.gx { --as-grad: var(--k-acc); } .aig { display: grid; place-items: center; }
  .setup { position: absolute; right: 8px; top: 46px; bottom: 8px; z-index: 25; width: 340px; overflow: auto; padding: 0 18px 18px; border-radius: 16px; background: var(--k-pop); border: 1px solid var(--k-pop-line); box-shadow: var(--k-shadow); font-size: 13.5px; animation: dx-slide-l .18s ease-out; } .setup.m { position: static; width: auto; height: 100%; border: 0; box-shadow: none; animation: none; } .gx .setup { border-radius: 3px; } .setup > :global(header) { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; min-height: 52px; margin-right: -8px; background: var(--k-pop); font-size: 16px; } h3 { margin: 10px 0 8px; font-size: 12.5px; color: var(--k-mut); font-weight: 600; }
  .thm { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .thm button { display: flex; flex-direction: column; gap: 6px; padding: 4px 4px 8px; border: 2px solid var(--k-line); border-radius: 14px; background: transparent; font-size: 12.5px; cursor: pointer; } .thm .on { border-color: var(--k-acc); } .thm span { position: relative; height: 70px; border-radius: 10px; overflow: hidden; } .gx .thm button, .gx .thm span { border-radius: 2px; }
  .acc { display: flex; flex-wrap: wrap; gap: 8px; } .acc > * { width: 30px; height: 30px; border: 0; border-radius: 3px; cursor: pointer; transform: skewX(-10deg); } .acc .on { box-shadow: 0 0 0 2px var(--k-pop), 0 0 0 4px var(--k-ink); } .pick { position: relative; display: grid; place-items: center; background: var(--k-field); box-shadow: inset 0 0 0 1px var(--k-line); } .pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
  .ss { height: 100%; overflow: auto; padding: 0 14px 20px; } .ss header { min-height: 50px; display: flex; align-items: center; font-size: 15px; } .sr { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 8px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; font-size: 18px; cursor: pointer; } .sr span { font-size: 13.5px; } .sr:hover { background: var(--k-hi); } .sr i { width: 20px; height: 20px; display: grid; place-items: center; border: 1.5px solid var(--k-mut); border-radius: 50%; font-size: 12px; } .sr i.on { background: var(--k-acc); border-color: var(--k-acc); color: var(--k-acc-ink); }
  .scrim { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(10, 6, 30, .45); animation: dx-fade .12s; } .wsf { width: min(360px, 92%); display: flex; flex-direction: column; gap: 14px; padding: 20px; border-radius: 18px; background: var(--k-pop); box-shadow: var(--k-shadow); } .gx .wsf { border-radius: 3px; } .wsf > input { height: 40px; padding: 0 14px; border: 1px solid var(--k-line); border-radius: var(--k-r); background: var(--k-field); color: var(--k-ink); font: inherit; outline: 0; } .wsf > input:focus { border-color: var(--k-acc); } .wsi { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; } .wsi button { height: 42px; display: grid; place-items: center; border: 1px solid transparent; border-radius: var(--k-r); background: var(--k-hi); font-size: 19px; cursor: pointer; } .wsi .on { border-color: var(--k-acc); color: var(--k-acc); } .wsb { display: flex; gap: 8px; } .wsb span { flex: 1; }
  .toast { position: absolute; right: 18px; bottom: 18px; z-index: 62; display: flex; align-items: center; gap: 12px; max-width: calc(100% - 36px); padding: 12px 10px 12px 16px; border-radius: var(--k-r-lg); background: var(--k-pop); border: 1px solid var(--k-pop-line); box-shadow: var(--k-shadow); animation: dx-slide-l .2s; } .toast span { display: flex; flex-direction: column; } .toast small { color: var(--k-mut); } .tx { width: 30px; height: 30px; display: grid; place-items: center; border: 0; background: transparent; cursor: pointer; } .compact .toast { bottom: 74px; right: 10px; }
  .vpop { position: absolute; z-index: 45; width: 320px; aspect-ratio: 16 / 9; border: 1px solid var(--k-acc); box-shadow: 0 18px 50px -12px #000; cursor: grab; touch-action: none; overflow: hidden; } .vpop button { position: absolute; top: 6px; right: 40px; width: 30px; height: 30px; display: grid; place-items: center; border: 0; background: rgba(0, 0, 0, .65); color: #fff !important; cursor: pointer; } .vpop .vx { right: 6px; }
  .own { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--k-mut); background: var(--k-bg); } .own :global(.o-mk) { --s: 54px; } .ipage { height: 100%; overflow: auto; background: var(--k-bg); } .cq { height: 100%; container-type: inline-size; }

  .web { position: relative; height: 100%; display: flex; flex-direction: column; } .web-v { position: relative; flex: 1; min-height: 0; } .ad { flex: none; display: flex; align-items: center; gap: 14px; min-height: 52px; padding: 6px 18px; border: 0; background: linear-gradient(90deg, #ffe27a, #ffb347); color: #2b1a00 !important; text-align: left; cursor: pointer; } .ad em { font: 700 10px/1 system-ui; padding: 4px 6px; border-radius: 4px; background: rgba(0, 0, 0, .16); } .ad b { flex: 1; } .ad span { padding: 7px 16px; border-radius: 999px; background: #2b1a00; color: #fff; font-size: 13px; }
  .shd { position: absolute; inset: 0; pointer-events: none; z-index: 3; } .shd.crt { background: repeating-linear-gradient(0deg, rgba(0, 0, 0, .2) 0 1px, transparent 1px 3px), radial-gradient(120% 110% at 50% 50%, transparent 55%, rgba(0, 0, 0, .55)), rgba(60, 255, 110, .1); } .shd.starlight { mix-blend-mode: soft-light; background: linear-gradient(120deg, #ff3df0, #8f5bff, #2bb7ff, #19e3b1, #ffc531, #ff3df0); background-size: 300% 300%; animation: sl 9s linear infinite; } @keyframes sl { to { background-position: 300% 0; } }
  .aip { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 5px; } .aip button { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; } .aip button:hover { background: var(--k-hi); color: var(--k-acc); } .aip p { flex-basis: 100%; margin: 2px 8px 6px; padding-top: 6px; border-top: 1px solid var(--k-line); color: var(--k-mut); line-height: 1.4; max-height: 110px; overflow: auto; }
  .pv { height: 100%; overflow: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px; text-align: center; background: radial-gradient(80% 80% at 50% 20%, #2a3040, #14161c); color: #eef1f7; } .pv > span { width: 72px; height: 72px; display: grid; place-items: center; border-radius: 50%; background: #3a4254; font-size: 36px; } .pv h1 { margin: 0; font-size: 28px; } .pv p { margin: 0; max-width: 460px; line-height: 1.5; color: #aeb6c7; } .pv form { display: flex; align-items: center; gap: 10px; width: min(480px, 100%); height: 46px; padding: 0 16px; border-radius: 14px; background: #262b37; } .pv input { flex: 1; border: 0; outline: 0; background: transparent; color: #fff; font: inherit; } .pv .sw-l { width: 180px; }

  .ntp { position: relative; height: 100%; overflow: auto; } .ntp-bd { position: sticky; top: 0; height: 100%; margin-bottom: -100cqh; z-index: 0; } .ntp { container-type: size; } .ntp-s { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 26px; max-width: 1080px; margin: 0 auto; padding: 9cqh 24px 48px; }
  .srch { display: flex; align-items: center; gap: 10px; align-self: center; width: min(640px, 100%); height: 54px; padding: 0 8px 0 18px; border-radius: 18px; background: color-mix(in srgb, var(--k-pop) 84%, transparent); backdrop-filter: blur(22px) saturate(1.4); box-shadow: 0 20px 50px -22px rgba(30, 10, 90, .6), inset 0 0 0 1px var(--k-line); font-size: 18px; } .srch input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; font-size: 16px; } .srch input::placeholder { color: var(--k-mut); opacity: 1; } .sg { display: grid; color: var(--k-mut); } .sai, .sgo { display: flex; align-items: center; gap: 6px; height: 38px; padding: 0 14px; border: 0; border-radius: 12px; background: var(--k-hi); font-size: 13px; font-weight: 600; cursor: pointer; } .sai { color: var(--k-acc) !important; } .sgo { background: var(--k-acc); color: var(--k-acc-ink) !important; font-size: 16px; } .sgo:disabled { opacity: .35; cursor: default; } .gx .srch, .gx .sai, .gx .sgo { border-radius: 3px; } .gx .srch { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--k-acc) 60%, transparent), 0 0 34px -12px var(--k-acc); }
  .op :global(.o-dial) { --dial-w: 112px; --dial-h: 78px; --dial-r: 20px; --dial-gap: 16px; --dial-add: color-mix(in srgb, var(--k-pop) 62%, transparent); } .op.gx :global(.o-dial) { --dial-r: 3px; --dial-shadow: 0 1px 6px #000; --dial-ink: #fff; } .op.gx :global(.o-dial .d-i) { background: linear-gradient(155deg, color-mix(in srgb, var(--c) 62%, #17131f), #15121d 78%); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 60%, #3a3448), 0 12px 24px -14px #000; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%); } .op.gx :global(.o-dial .d-add .d-i) { background: rgba(21, 18, 29, .8); } .op.gx :global(.o-dial .d-b:hover .d-i) { box-shadow: 0 0 0 1px var(--k-acc), 0 0 26px -4px var(--k-acc); } .op.dark :global(.o-dial) { --dial-shadow: 0 1px 8px rgba(0, 0, 0, .8); }
  h2 { margin: 8px 0 -12px; font-size: 15px; font-weight: 700; } .dark h2, .gx h2 { text-shadow: 0 1px 8px rgba(0, 0, 0, .8); } .gx h2 { color: #fff; } .rec { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; } .rec button { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 14px; border: 0; border-radius: 16px; background: color-mix(in srgb, var(--k-pop) 80%, transparent); backdrop-filter: blur(18px); box-shadow: inset 0 0 0 1px var(--k-line); text-align: left; cursor: pointer; } .rec button:hover { background: var(--k-pop); } .rec span:last-child { min-width: 0; display: flex; flex-direction: column; } .rec b, .rec small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .rec b { font-weight: 600; font-size: 13.5px; } .rec small { color: var(--k-mut); }
  .nws { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; } .nws button { display: flex; flex-direction: column; padding: 0; border: 0; border-radius: 18px; overflow: hidden; background: color-mix(in srgb, var(--k-pop) 90%, transparent); backdrop-filter: blur(18px); box-shadow: inset 0 0 0 1px var(--k-line); text-align: left; cursor: pointer; transition: transform .15s; } .nws button:hover { transform: translateY(-3px); } .nt { height: 104px; display: grid; place-items: center; color: #fff; } .gx .nt { filter: saturate(.85) brightness(.82); } .nt b { font: 800 40px/1 var(--font-d, system-ui); } .nx { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px 16px; } .nx small { color: var(--k-mut); } .nx b { font-size: 14px; line-height: 1.35; font-weight: 600; } .gx .rec button, .gx .nws button { border-radius: 3px; } .gx .nws button:hover { box-shadow: inset 0 0 0 1px var(--k-acc); }

  .compact :global(.mo) { --mo-bg: var(--k-bg); } .compact :global(.mo-om) { --om-bg: var(--k-field); --om-line: var(--k-line); --om-r: 14px; } .compact.gx :global(.mo-bar button.big) { background: var(--k-acc); color: var(--k-acc-ink); border-radius: 4px; transform: skewX(-8deg); box-shadow: 0 0 22px -4px var(--k-acc); } .m-lead { min-width: 28px; display: grid; place-items: center; color: var(--k-mut); font-size: 18px; } .m-sh { display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 10px; border: 0; background: transparent; color: #2a9d63 !important; font-size: 19px; } .m-sh i { font: 700 12px/1 system-ui; } .compact :global(.m-find) { top: 64px; }
  .compact .ntp-s { padding: 5cqh 16px 30px; gap: 22px; } .compact :global(.o-dial) { --dial-w: 76px; --dial-h: 64px; --dial-gap: 14px; --dial-fs: 12px; --dial-r: 18px; } .compact .sai span { display: none; } .compact .rec { grid-template-columns: 1fr; } .compact .nws { grid-template-columns: 1fr; } .compact .nws button { flex-direction: row; } .compact .nt { width: 92px; flex: none; height: auto; min-height: 84px; } .compact .nt b { font-size: 26px; } .compact .sw-l { min-height: 46px; } .compact .pop-b { width: auto; } .compact .txb, .compact .rg button { min-height: 42px; }
</style>
