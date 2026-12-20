<!--
  Dolphin Browser HD 8.8 on Android 4 (2012). Tabs on top, the address between a star and a search
  button, a dolphin button in the corner for gestures and Sonar. The page slides aside and shows the
  bookmarks (swipe from the left edge) or the add-ons (from the right edge). The menu slides up from
  the bottom (the menu button or F10). Gestures are recognised for real, dolphin/gesture.ts; add-ons
  work on the open page: notes, form filling, a PDF file, a measured speed test, translation.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { Mob, phone } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Find from "./parts/Find.svelte";
  import { host, ago } from "../oldphones/kit/pages";
  import { PAGES } from "$sim/skins/distinct/kit";
  import Holo from "./dolphin/Holo.svelte";
  import Pad from "./dolphin/Pad.svelte";
  import Sonar from "./dolphin/Sonar.svelte";
  import Gestures from "./dolphin/Gestures.svelte";
  import Side, { type AddOn } from "./dolphin/Side.svelte";
  import Dial, { type Tile } from "./dolphin/Dial.svelte";
  import Webzine from "./dolphin/Webzine.svelte";
  import { DEFAULTS, type Gesture } from "./dolphin/gesture";
  import { pagePdf } from "./dolphin/pdf";
  import { edgeSwipe } from "./dolphin/edge";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Over = "pad" | "sonar" | "gestures" | "zine" | "settings" | "downloads" | "notes" | "fill" | "speed" | "share" | "themes" | null;
  interface Note { url: string; title: string; text: string; at: number }
  const site = (url: string, ru: string, en: string): Tile => ({ id: url, url, title: sim.lang === "ru" ? ru : en });
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "dolphin",
    set: {
      theme: "graphite", gestures: DEFAULTS as Gesture[], hidden: [] as string[], notes: [] as Note[], name: "", hello: "", night: false, swipe: true, shake: true, text: 1, right: false, fast: [] as number[],
      dial: [site("home.ice/", "Льдина", "The Floe"), site("news.ice/", "Ведомости", "Gazette"), { id: "dir", dir: sim.lang === "ru" ? "Справка" : "Reference", items: [{ url: "wiki.ice/", title: sim.lang === "ru" ? "Энциклопедия" : "Encyclopedia" }, { url: "wiki.ice/tree", title: sim.lang === "ru" ? "Древо браузеров" : "Family tree" }, { url: "w3.ice/", title: "W3" }] }, site("penguin.ice/", "Пингвин", "Penguin"), site("test.ice/", "Тест", "Test")] as Tile[],
    },
    closeFirst: () => { if (over === "gestures" || over === "sonar") { over = null; return true; } if (over) { over = null; return true; } if (side) { side = null; return true; } if (full) { full = false; return true; } return false; },
    keys: (e) => { if (e.key === "ContextMenu" || e.key === "F10") { m.menu = !m.menu; return true; } return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let over = $state<Over>(null);
  let side = $state<"l" | "r" | null>(null);
  let full = $state(false);
  let page2 = $state(false);
  let q = $state("");
  let teach = $state<string | undefined>();
  let priv = $state(false);
  let root: HTMLDivElement;
  let input = $state<HTMLInputElement>();
  let strip = $state<HTMLDivElement>();
  const busy = $derived(!!sim.tab?.busy);
  $effect(() => phone.bars(true, true));
  $effect(() => { const z = p.v.text; if (sim.zoom !== z) sim.setZoom(z); });
  $effect(() => { sim.ti; sim.tabs.length; untrack(() => strip?.querySelector(".tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" })); });
  $effect(() => { if (m.edit !== null) { const x = m.edit; untrack(() => { over = null; side = null; full = false; q = x; }); setTimeout(() => { input?.focus(); input?.select(); }, 20); } });
  // Private mode keeps no history.
  let kept: Sim["visits"] = [];
  $effect(() => { if (priv && sim.visits !== kept) { const v = sim.visits; untrack(() => { if (v.length > kept.length || v.some((x, i) => x !== kept[i])) sim.visits = kept; kept = sim.visits; }); } });
  function setPriv(on: boolean) { kept = sim.visits; priv = on; m.menu = false; m.say(on ? t("Приватный режим: история не ведётся", "Private mode: no history is kept") : t("Приватный режим выключен", "Private mode is off")); }
  function show(o: Over) { m.menu = false; m.snack = null; m.edit = null; m.sheet = null; side = null; over = o; }
  const vp = () => root.querySelector<HTMLElement>(".an-vp");
  const pr = () => root.querySelector<HTMLElement>(".an-vp .pr");

  // ---------- themes: the colours of the bars ----------
  const THEMES: [string, string, string, string, string, string, string][] = [
    ["graphite", "Графит", "Graphite", "#2b2d2a", "#4a4d48", "#6cc24a", "#fff"], ["ice", "Лёд", "Ice", "#1d4f70", "#2f7ba8", "#2f9fd8", "#fff"], ["sunset", "Закат", "Sunset", "linear-gradient(90deg,#4a1942,#8c2f4b)", "linear-gradient(90deg,#8c2f4b,#e0703c)", "#e8703a", "#fff"],
    ["leaf", "Лист", "Leaf", "#2d5a27", "#4c8a3c", "#5aa845", "#fff"], ["paper", "Бумага", "Paper", "#c9c4b8", "#e6e2d8", "#8a6d3b", "#33302a"], ["night", "Полночь", "Midnight", "radial-gradient(circle at 12% 40%,#fff 0 1px,transparent 1.5px) 0 0/34px 22px,#0d1026", "radial-gradient(circle at 60% 30%,#fff 0 1px,transparent 1.5px) 0 0/46px 30px,#1a1f45", "#7d7bff", "#fff"],
  ];
  const th = $derived(THEMES.find((x) => x[0] === p.v.theme) ?? THEMES[0]);

  // ---------- commands for gestures and Sonar ----------
  const CMDS = $derived<{ id: string; label: string; icon: string; run: () => void }[]>([
    { id: "reload", label: t("Обновить", "Refresh"), icon: "arrow-clockwise", run: () => (m.page ? sim.reload() : m.say(t("Обновлять нечего", "Nothing to refresh"))) },
    { id: "newtab", label: t("Новая вкладка", "New tab"), icon: "plus", run: () => m.newTab() }, { id: "close", label: t("Закрыть вкладку", "Close tab"), icon: "x", run: () => m.shut(sim.ti) },
    { id: "back", label: t("Назад", "Back"), icon: "arrow-left", run: () => (sim.canBack ? sim.back() : m.say(t("Это первая страница вкладки", "This is the first page of the tab"))) }, { id: "fwd", label: t("Вперёд", "Forward"), icon: "arrow-right", run: () => (sim.canFwd ? sim.fwd() : m.say(t("Вперёд идти некуда", "There is no next page"))) },
    { id: "top", label: t("В начало", "Go to top"), icon: "arrow-up", run: () => (vp() ?? root.querySelector(".dial"))?.scrollTo({ top: 0, behavior: "smooth" }) }, { id: "bottom", label: t("В конец", "Go to bottom"), icon: "arrow-down", run: () => { const v = vp() ?? root.querySelector(".dial"); v?.scrollTo({ top: v.scrollHeight, behavior: "smooth" }); } },
    { id: "search", label: t("Поиск", "Search"), icon: "magnifying-glass", run: () => m.focus("") }, { id: "star", label: t("В закладки", "Bookmark"), icon: "star", run: () => (m.page ? star() : m.say(t("Сначала откройте страницу", "Open a page first"))) },
    { id: "marks", label: t("Закладки", "Bookmarks"), icon: "bookmark-simple", run: () => (side = "l") }, { id: "addons", label: t("Дополнения", "Add-ons"), icon: "puzzle-piece", run: () => (side = "r") },
    { id: "home", label: "Speed Dial", icon: "squares-four", run: () => m.go("newtab") }, { id: "full", label: t("На весь экран", "Full screen"), icon: "arrows-out", run: () => fullscreen() }, { id: "zine", label: "Webzine", icon: "newspaper", run: () => show("zine") },
  ]);
  const actName = (a: string) => (a.startsWith("url:") ? m.pageName(a.slice(4)) : (CMDS.find((c) => "cmd:" + c.id === a)?.label ?? a));
  function run(a: string) { if (a.startsWith("url:")) m.go(a.slice(4)); else CMDS.find((c) => "cmd:" + c.id === a)?.run(); }
  function star() { m.menu = false; const on = sim.isBookmarked(); sim.toggleBookmark(); m.say(on ? t("Закладка удалена", "Bookmark removed") : t("Закладка добавлена", "Bookmark added"), t("Закладки", "Bookmarks"), () => (side = "l")); }
  function fullscreen() { m.menu = false; full = !full; if (full) m.say(t("Выход: язычок сверху или «Назад»", "To leave: the tab at the top or Back")); }
  /** Sonar: "open news", "new tab", "search penguin"; anything else is searched for. */
  function obey(s: string): { say: string; act: () => void } {
    const x = s.toLowerCase().replace(/[.,!?]+$/, "");
    const has = (...w: string[]) => w.some((k) => x.includes(k));
    const cmd = (id: string) => { const c = CMDS.find((k) => k.id === id)!; return { say: c.label, act: c.run }; };
    const open = x.match(/^(?:открой|открыть|зайди на|покажи|open|go to|show)\s+(.+)$/)?.[1], find = x.match(/^(?:найди|найти|искать|поищи|search for|search|find|google)\s+(.+)$/)?.[1];
    if (has("нов") && has("вкладк") || has("new tab")) return cmd("newtab");
    if (has("закр") && has("вкладк") || has("close tab", "close the tab")) return cmd("close");
    if (/^(обнови|refresh|reload)/.test(x)) return cmd("reload"); if (/^(назад|go back|back$)/.test(x)) return cmd("back"); if (/^(впер[её]д|forward|go forward)/.test(x)) return cmd("fwd");
    if (/^(добавь|сохрани) в закладки|^(bookmark|add bookmark)/.test(x)) return cmd("star"); if (/^(закладки|bookmarks|show bookmarks)/.test(x)) return cmd("marks"); if (/^(вверх|в начало|top|go to top)/.test(x)) return cmd("top"); if (/^(вниз|в конец|bottom|go to bottom)/.test(x)) return cmd("bottom");
    const want = open ?? (find ? null : x), stem = (w: string) => w.slice(0, Math.max(4, w.length - 2));
    const known = want && [...PAGES.map((k) => ({ url: k[0], names: `${k[0]} ${k[1]} ${k[2]}` })), ...sim.bookmarks.map((k) => ({ url: k.url, names: k.url + " " + k.title })), { url: "news.ice/", names: "новости news" }].find((k) => k.names.toLowerCase().includes(stem(want)));
    if (known) return { say: t("Открываю: ", "Opening: ") + m.pageName(known.url), act: () => m.go(known.url) };
    if (want && /^[\w-]+\.ice/.test(want)) return { say: t("Открываю: ", "Opening: ") + want, act: () => m.go(want) };
    const w = find ?? open ?? x;
    return { say: t("Ищу: ", "Searching: ") + w, act: () => m.go("search.ice/?q=" + encodeURIComponent(w)) };
  }
  // Shaking the phone calls Sonar, where the visitor's phone reports its motion.
  $effect(() => {
    if (!p.v.shake) return;
    let last = 0;
    const on = (e: DeviceMotionEvent) => { const a = e.accelerationIncludingGravity; if (a && Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) > 27 && Date.now() - last > 1500) { last = Date.now(); if (!over) show("sonar"); } };
    addEventListener("devicemotion", on);
    return () => removeEventListener("devicemotion", on);
  });

  // ---------- add-ons ----------
  let making = $state(false);
  async function pdf() {
    const el = pr();
    if (!el || making) return;
    side = null; making = true;
    m.say(t("Собираю PDF...", "Making a PDF..."));
    try {
      const r = await pagePdf(el), file = sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") + ".pdf", a = document.createElement("a");
      a.href = URL.createObjectURL(r.blob); a.download = file; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      m.dls.v = [...m.dls.v, { title: m.title(), url: sim.url, file, at: Date.now(), kb: Math.max(1, Math.round(r.blob.size / 1024)) }];
      m.say(t(`PDF готов, листов: ${r.sheets}`, `The PDF is ready, ${r.sheets} pages`), t("Загрузки", "Downloads"), () => show("downloads"));
    } catch { m.say(t("Не получилось сделать PDF этой страницы", "This page could not be made into a PDF")); }
    making = false;
  }
  const form = () => [...(pr()?.querySelectorAll<HTMLInputElement>("form input:not([type=submit]):not([type=hidden]):not([name=q])") ?? [])];
  const canFill = $derived(m.web && /<input name="(?!q")/.test(sim.page?.html ?? ""));
  function fill() { form().forEach((x, i) => { x.value = i === 0 ? p.v.name : p.v.hello; x.dispatchEvent(new Event("input", { bubbles: true })); }); form()[0]?.scrollIntoView({ block: "center" }); over = null; m.say(t("Поля заполнены", "The form is filled in")); }
  let clip = $state("");
  function openNotes() { clip = String(getSelection() ?? "").trim().slice(0, 400); show("notes"); }
  function keep() { p.patch({ notes: [{ url: sim.url, title: m.title(), text: clip.trim(), at: Date.now() }, ...p.v.notes].slice(0, 30) }); clip = ""; m.say(t("Заметка сохранена", "Note saved")); }
  // The speed test downloads a real file of this site and times it.
  let test = $state<{ run: boolean; v: number; kb: number; ms: number; bad?: boolean }>({ run: false, v: 0, kb: 0, ms: 0 });
  async function speed() {
    if (test.run) return;
    test = { run: true, v: 0, kb: 0, ms: 0 };
    try {
      const t0 = performance.now(), r = await fetch("/fonts/ui/noto-sans-wdth-wght.woff2?speed=" + Date.now(), { cache: "no-store" });
      if (!r.ok || !r.body) throw new Error();
      const rd = r.body.getReader();
      let n = 0;
      for (;;) { const x = await rd.read(); if (x.done) break; n += x.value.length; const s = performance.now() - t0; test = { run: true, v: (n * 8) / 1e3 / s, kb: n / 1024, ms: s }; }
      test.run = false;
      p.patch({ fast: [Math.round(test.v * 10) / 10, ...p.v.fast].slice(0, 5) });
    } catch { test = { run: false, v: 0, kb: 0, ms: 0, bad: true }; }
  }
  const addons = $derived<AddOn[]>([
    { id: "pdf", name: "Web to PDF", icon: "file-text", color: "#c0392b", about: t("Сохраняет страницу в файл PDF", "Saves the page as a PDF file"), off: !m.web, act: () => void pdf() },
    { id: "ever", name: "Evernote", icon: "note-pencil", color: "#5aa83a", about: t("Вырезки со страниц в блокноте", "Clips from pages in a notebook"), act: openNotes },
    { id: "pass", name: "LastPass", icon: "lock-key", color: "#b0202b", about: t("Заполняет поля на странице", "Fills in forms on the page"), act: () => show("fill") },
    { id: "speed", name: "Speed Test", icon: "lightning", color: "#2f7ba8", about: t("Измеряет скорость связи", "Measures the connection"), act: () => { show("speed"); void speed(); } },
    { id: "trans", name: "Translate", icon: "translate", color: "#3f6fd0", about: t("Переводит страницу", "Translates the page"), on: !!sim.pageLang, off: !m.web, act: () => { side = null; sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru"); } },
    { id: "zine", name: "Webzine", icon: "newspaper", color: "#8a5bb5", about: t("Сайты в виде журнала", "Sites as a magazine"), act: () => show("zine") },
  ]);

  // ---------- menu ----------
  interface MI { icon: string; label: string; act: () => void; off?: boolean; on?: boolean }
  const menu = $derived<MI[][]>([[
    { icon: "star", label: sim.isBookmarked() ? t("Из закладок", "Unbookmark") : t("В закладки", "Add bookmark"), off: !m.page, on: sim.isBookmarked(), act: star }, { icon: "bookmark-simple", label: t("Закладки", "Bookmarks"), act: () => { m.menu = false; side = "l"; } },
    { icon: "puzzle-piece", label: t("Дополнения", "Add-ons"), act: () => { m.menu = false; side = "r"; } }, { icon: "share-network", label: t("Поделиться", "Share"), off: !m.page, act: () => show("share") },
    { icon: busy ? "x" : "arrow-clockwise", label: busy ? t("Стоп", "Stop") : t("Обновить", "Refresh"), off: !m.page && !busy, act: () => { m.menu = false; if (busy) sim.stop(); else sim.reload(); } }, { icon: full ? "arrows-in" : "arrows-out", label: t("Весь экран", "Full screen"), on: full, act: fullscreen },
    { icon: "gear", label: t("Настройки", "Settings"), act: () => show("settings") }, { icon: "sign-out", label: t("Выход", "Exit"), act: () => { m.clear(); phone.goHome(); } },
  ], [
    { icon: "magnifying-glass", label: t("Найти", "Find in page"), off: !m.page, act: () => { full = false; m.find(); } }, { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => show("downloads") },
    { icon: "floppy-disk", label: t("Сохранить", "Save page"), off: !m.web, act: () => { m.save(); m.snack = { text: m.snack?.text ?? "", label: t("Загрузки", "Downloads"), act: () => show("downloads") }; } }, { icon: "paint-brush", label: t("Темы", "Themes"), act: () => show("themes") },
    { icon: "hand-pointing", label: t("Жесты", "Gestures"), act: () => { teach = undefined; show("gestures"); } }, { icon: "desktop", label: t("Вид для ПК", "Desktop"), off: !m.page, on: m.desktop, act: () => m.toggleDesktop() },
    { icon: "detective", label: t("Приватно", "Private"), on: priv, act: () => setPriv(!priv) }, { icon: "device-mobile", label: t("На экран", "To home screen"), off: !m.web, act: () => m.pin() },
  ]]);

  // ---------- address ----------
  const sugs = $derived.by(() => {
    const s = q.trim().toLowerCase(), out: { url: string; title: string; icon: string }[] = [];
    const put = (l: { url: string; title: string }[], icon: string) => { for (const x of l) if (x.url !== "newtab" && !out.some((o) => o.url === x.url) && (!s || s === m.addr() || (x.url + x.title).toLowerCase().includes(s))) out.push({ url: x.url, title: x.title, icon }); };
    put(sim.bookmarks, "star"); put([...sim.visits].reverse(), "clock"); put(m.top(8), "globe-simple");
    return out.slice(0, 7);
  });
  function go(v = q) { if (!v.trim()) return; input?.blur(); m.go(v.trim()); }

  // ---------- swipes from the edges ----------
  let pull = $state(0);
  const edge = (e: PointerEvent, s: "l" | "r") => edgeSwipe(e, root, s, W(s), (d) => (pull = s === "l" ? d : -d), () => { m.menu = false; side = s; });
  const W = (s: "l" | "r") => (s === "l" ? 272 : 236);
  const shiftX = $derived(side ? (side === "l" ? W("l") : -W("r")) : pull);
  const SETS = $derived<{ label: string; about?: string; on: boolean; set: (v: boolean) => void }[]>([
    { label: t("Боковые панели жестом", "Swipe for sidebars"), about: t("Провести от левого или правого края", "Swipe from the left or right edge"), on: p.v.swipe, set: (v) => p.patch({ swipe: v }) }, { label: t("Встряхнуть для Sonar", "Shake for Sonar"), about: t("На телефоне с датчиком движения", "On a phone with a motion sensor"), on: p.v.shake, set: (v) => p.patch({ shake: v }) },
    { label: t("Кнопка жестов справа", "Gesture button on the right"), on: p.v.right, set: (v) => p.patch({ right: v }) }, { label: t("Ночной режим", "Night mode"), about: t("Приглушённые цвета страницы", "Dimmed page colours"), on: p.v.night, set: (v) => p.patch({ night: v }) },
    { label: t("Загружать картинки", "Load images"), on: sim.caps.img === 1, set: (v) => m.setCap("img", v) }, { label: "JavaScript", on: sim.caps.js === 1, set: (v) => m.setCap("js", v) },
  ]);
  const SIZES: [number, string, string][] = [[0.85, "Мелкий", "Small"], [1, "Обычный", "Normal"], [1.2, "Крупный", "Large"], [1.45, "Огромный", "Huge"]];
</script>

{#snippet top(title: string)}<div class="h-top"><button onclick={() => (over = null)}><Icon name="caret-left" size="20px" />{title}</button></div>{/snippet}

<div class="an holo dol" bind:this={root} style:--t1={th[3]} style:--t2={th[4]} style:--h-acc={th[5]} style:--t-ink={th[6]}>
  {#if side || pull}<Side {m} side={side ?? (pull > 0 ? "l" : "r")} {addons} hidden={p.v.hidden} sethidden={(hidden) => p.patch({ hidden })} go={(u) => { side = null; m.go(u); }} fresh={(u) => { side = null; m.newTab(u); }} />{/if}

  <div class="main" class:drag={!!pull} style:transform={shiftX ? `translateX(${shiftX}px)` : null}>
    {#if !full}
      <div class="strip"><div class="tabs" role="tablist" bind:this={strip}>{#each sim.tabs as x, i (x.id)}<div class="tab" class:on={i === sim.ti}><button role="tab" aria-selected={i === sim.ti} onclick={() => { if (i === sim.ti) m.focus(m.ntp ? "" : m.addr()); else { m.clear(); sim.switchTab(i); } }} use:hold={() => (m.sheet = "tab" + i)}>{x.busy ? t("Загрузка...", "Loading...") : m.title(x)}</button>{#if i === sim.ti}<button class="cx" onclick={() => m.shut(i)} aria-label="{t('Закрыть вкладку', 'Close tab')}: {m.title(x)}"><Icon name="x" size="14px" /></button>{/if}</div>{/each}</div><button class="plus" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" size="20px" /></button></div>
      {#if m.findOpen}<Find {m} />
      {:else}
        <form class="abar" onsubmit={(e) => { e.preventDefault(); go(); }}>
          <button type="button" disabled={!m.page} class:on={sim.isBookmarked()} onclick={star} aria-label={sim.isBookmarked() ? t("Убрать закладку", "Remove bookmark") : t("Добавить закладку", "Add bookmark")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.700 5.700 6.300.800-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.800z" /></svg></button>
          {#if m.edit !== null}<input bind:this={input} bind:value={q} autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder={t("Поиск или адрес", "Search or type a URL")} aria-label={t("Поиск или адрес", "Search or type a URL")} />
          {:else}<button type="button" class="url" onclick={() => m.focus(m.ntp ? "" : m.addr())}>{#if priv}<Icon name="detective" size="16px" />{/if}<span class:em={m.ntp}>{m.ntp ? t("Поиск или адрес", "Search or type a URL") : m.addr()}</span></button>{/if}
          {#if m.edit !== null}<button aria-label={t("Перейти", "Go")} disabled={!q.trim()}><Icon name="arrow-right" size="23px" /></button>
          {:else}<button type="button" onclick={() => m.focus("")} aria-label={t("Поиск", "Search")}><Icon name="magnifying-glass" size="22px" /></button>{/if}
          <button type="button" class="mn" onclick={() => { m.edit = null; m.menu = !m.menu; }} aria-expanded={m.menu} aria-label={t("Меню", "Menu")}><i></i><i></i><i></i></button>
        </form>
      {/if}
    {/if}
    <div class="body">
      {#if busy}<div class="pb"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}
      {#if m.ntp && sim.page}<Dial {m} tiles={p.v.dial} set={(dial) => p.patch({ dial })} onzine={() => show("zine")} />{:else}<Page {m} pull={false} filter={p.v.night ? "brightness(.62) sepia(.25)" : ""} />{/if}
      {#if full}<button class="tongue" onclick={() => (full = false)} aria-label={t("Выйти из полного экрана", "Leave full screen")}><Icon name="caret-down" size="18px" /></button>{/if}
      {#if m.edit !== null}<div class="sugg">{#if q.trim() && q !== m.addr()}<button class="h-row" onclick={() => m.go("search.ice/?q=" + encodeURIComponent(q.trim()))}><Icon name="magnifying-glass" size="22px" /><span class="tx"><b>{q}</b><small>{t("Искать в Ледорубе", "Search Icepick")}</small></span></button>{/if}{#each sugs as s (s.url)}<div class="h-row"><button class="h-go" onclick={() => m.go(s.url)}><Icon name={s.icon} size="22px" /><span class="tx"><b>{s.title}</b><small>{host(s.url)}</small></span></button><button class="h-x" onclick={() => { q = host(s.url); input?.focus(); }} aria-label="{t('Вставить в строку', 'Edit')}: {host(s.url)}"><Icon name="pencil-simple" size="18px" /></button></div>{/each}</div>{/if}
    </div>
    {#if p.v.swipe && !side && m.edit === null}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="edge l" onpointerdown={(e) => edge(e, "l")}></div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="edge r" onpointerdown={(e) => edge(e, "r")}></div>
    {/if}
    {#if !m.menu && !over && m.edit === null}<button class="dolphin" class:right={p.v.right} onclick={() => show("pad")} use:hold={() => show("sonar")} aria-label={t("Жесты и Sonar", "Gestures and Sonar")}><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 25c2-11 11-17 21-15l5-4c.500 3 0 5-1 7 4 3 6 8 5 13-2-3-5-5-8-5-1 5-5 9-10 10l-5 3c0-2 .500-3.500 1.500-5C9 29 7 27 5 25z" /></svg></button>{/if}
    {#if side}<button class="cover" onclick={() => (side = null)} aria-label={t("Закрыть панель", "Close the sidebar")}></button>{/if}
  </div>

  {#if m.menu}
    <button class="h-scrim lite" onclick={() => (m.menu = false)} aria-label={t("Закрыть меню", "Close the menu")}></button>
    <div class="menu" role="menu"><div class="mt">{#each [t("Основное", "Common"), t("Инструменты", "Tools")] as x, i (i)}<button class:on={page2 === !!i} onclick={() => (page2 = !!i)}>{x}</button>{/each}</div>
      <div class="mg">{#each menu[+page2] as x (x.icon + x.label)}<button role="menuitem" disabled={x.off} class:on={x.on} onclick={x.act}><Icon name={x.icon} size="27px" /><span>{x.label}</span></button>{/each}</div></div>
  {/if}

  {#if m.sheet?.startsWith("tab")}{@const i = +m.sheet.slice(3)}
    <button class="h-scrim" onclick={() => (m.sheet = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={m.title(sim.tabs[i])}><h2>{m.title(sim.tabs[i])}</h2><div class="h-list"><button class="h-row" onclick={() => { m.sheet = null; m.shut(i); }}><b>{t("Закрыть вкладку", "Close tab")}</b></button><button class="h-row" disabled={sim.tabs.length < 2} onclick={() => { m.sheet = null; for (let k = sim.tabs.length - 1; k >= 0; k--) if (k !== i) sim.closeTab(k); }}><b>{t("Закрыть остальные", "Close other tabs")}</b></button><button class="h-row" onclick={() => { m.sheet = null; sim.duplicateTab(i); }}><b>{t("Повторить вкладку", "Duplicate tab")}</b></button><button class="h-row" disabled={!sim.closed.length} onclick={() => { m.sheet = null; sim.reopenClosed(); }}><b>{t("Вернуть закрытую", "Reopen closed tab")}</b></button></div></div>
  {/if}

  {#if over === "pad"}<Pad {m} list={p.v.gestures} name={actName} {run} close={() => (over = null)} onlist={() => { teach = undefined; over = "gestures"; }} onsonar={() => (over = "sonar")} />
  {:else if over === "sonar"}<Sonar {m} {obey} close={() => (over = null)} samples={sim.lang === "ru" ? ["Открой новости", "Новая вкладка", "Найди Firefox", "В закладки", "Обнови", "В конец"] : ["Open news", "New tab", "Search Firefox", "Bookmark", "Refresh", "Go to bottom"]} />
  {:else if over === "gestures"}<Gestures {m} list={p.v.gestures} set={(gestures) => p.patch({ gestures })} name={actName} cmds={CMDS} first={teach} close={() => (over = null)} />
  {:else if over === "zine"}<Webzine {m} close={() => (over = null)} />
  {:else if over === "downloads"}
    <div class="h-view">{@render top(t("Загрузки", "Downloads"))}<div class="h-list">{#each [...m.dls.v].reverse() as d (d.at)}<div class="h-row"><button class="h-go" onclick={() => { over = null; m.go(d.url); }}><Icon name={d.file.endsWith("pdf") ? "file-text" : "file"} size="26px" /><span class="tx"><b>{d.file}</b><small>{d.kb} KB, {ago(sim, d.at)}</small></span></button><button class="h-x" onclick={() => (m.dls.v = m.dls.v.filter((x) => x.at !== d.at))} aria-label="{t('Удалить', 'Delete')}: {d.file}"><Icon name="x" /></button></div>{:else}<p class="h-none">{t("Сохраните страницу из меню, и файл появится здесь.", "Save a page from the menu and the file will be listed here.")}</p>{/each}</div></div>
  {:else if over === "settings"}
    <div class="h-view">{@render top(t("Настройки", "Settings"))}<div class="h-list">
      <p class="h-sec">{t("Управление", "Controls")}</p>
      {#each SETS as s, i (s.label)}{#if i === 3}<p class="h-sec">{t("Страницы", "Pages")}</p>{/if}<button class="h-row" role="checkbox" aria-checked={s.on} onclick={() => s.set(!s.on)}><span class="tx"><b>{s.label}</b>{#if s.about}<small class="wrap">{s.about}</small>{/if}</span><span class="h-chk"></span></button>{/each}
      <div class="h-row"><span class="tx"><b>{t("Размер текста", "Text size")}</b></span><span class="sz">{#each SIZES as z (z[0])}<button class:on={p.v.text === z[0]} onclick={() => p.patch({ text: z[0] })} aria-label={t(z[1], z[2])} style:font-size="{12 + z[0] * 6}px">A</button>{/each}</span></div>
      <p class="h-sec">{t("Данные", "Data")}</p>
      <button class="h-row" onclick={() => { teach = undefined; over = "gestures"; }}><span class="tx"><b>{t("Жесты", "Gestures")}</b><small>{t("Сохранено", "Saved")}: {p.v.gestures.length}</small></span></button>
      <button class="h-row" disabled={!sim.visits.length} onclick={() => sim.confirm(t("Удалить историю?", "Clear the history?"), () => { sim.visits = []; m.say(t("История удалена", "History cleared")); }, { title: t("История", "History") })}><span class="tx"><b>{t("Очистить историю", "Clear history")}</b><small>{t("Страниц", "Pages")}: {sim.visits.length}</small></span></button>
      <button class="h-row" onclick={() => sim.info()}><span class="tx"><b>{t("О браузере", "About")}</b><small>{b.sim.ver}</small></span></button>
    </div></div>
  {:else if over === "notes"}
    <div class="h-view">{@render top("Evernote")}<div class="h-list">
      {#if m.page}<form class="clip" onsubmit={(e) => { e.preventDefault(); keep(); }}><b>{m.title()}</b><textarea rows="3" bind:value={clip} placeholder={t("Выделенный текст или своя заметка", "Selected text or your own note")} aria-label={t("Заметка", "Note")}></textarea><button class="h-btn pri">{t("Сохранить страницу", "Clip this page")}</button></form>{/if}
      <p class="h-sec">{t("Блокнот", "Notebook")}</p>
      {#each p.v.notes as n (n.at)}<div class="h-row"><button class="h-go" onclick={() => { over = null; m.go(n.url); }}><span class="tx"><b>{n.title}</b><small class="wrap">{n.text || host(n.url)}</small></span></button><button class="h-x" onclick={() => p.patch({ notes: p.v.notes.filter((x) => x.at !== n.at) })} aria-label="{t('Удалить', 'Delete')}: {n.title}"><Icon name="x" /></button></div>{:else}<p class="h-none">{t("Заметок пока нет.", "No notes yet.")}</p>{/each}
    </div></div>
  {:else if over === "fill"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <form class="h-dlg" aria-label="LastPass" onsubmit={(e) => { e.preventDefault(); fill(); }}><h2>LastPass</h2><div class="bd"><p>{canFill ? t("На этой странице есть поля для заполнения.", "This page has fields to fill in.") : t("На этой странице нечего заполнять. Гостевая книга есть у Пингвина.", "There is nothing to fill in here. Penguin has a guestbook.")}</p><label>{t("Имя", "Name")}<input class="h-inp" value={p.v.name} oninput={(e) => p.patch({ name: e.currentTarget.value })} autocomplete="off" /></label><label>{t("Сообщение", "Message")}<input class="h-inp" value={p.v.hello} oninput={(e) => p.patch({ hello: e.currentTarget.value })} autocomplete="off" /></label></div>
      <div class="bt">{#if canFill}<button type="button" onclick={() => (over = null)}>{t("Отмена", "Cancel")}</button><button disabled={!p.v.name}>{t("Заполнить", "Fill in")}</button>{:else}<button type="button" onclick={() => { over = null; m.go("penguin.ice/"); }}>{t("К Пингвину", "To Penguin")}</button>{/if}</div></form>
  {:else if over === "speed"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label="Speed Test"><h2>Speed Test</h2><div class="bd sp"><div class="gauge" style:--v={Math.min(1, Math.log10(1 + test.v) / 3)}><i></i></div><b>{test.bad ? t("Нет связи", "No connection") : `${test.v < 10 ? test.v.toFixed(1) : Math.round(test.v)} ${t("Мбит/с", "Mbps")}`}</b><small>{test.kb ? t(`Загружено ${Math.round(test.kb)} КБ за ${Math.round(test.ms)} мс`, `${Math.round(test.kb)} KB in ${Math.round(test.ms)} ms`) : t("Измеряется настоящая загрузка файла", "A real file download is measured")}</small>{#if p.v.fast.length > 1}<small>{t("Раньше", "Before")}: {p.v.fast.slice(1).join(", ")}</small>{/if}</div><div class="bt"><button onclick={() => (over = null)}>{t("Закрыть", "Close")}</button><button disabled={test.run} onclick={() => void speed()}>{t("Ещё раз", "Again")}</button></div></div>
  {:else if over === "share"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={t("Отправить через", "Share via")}><h2>{t("Отправить через", "Share via")}</h2><div class="h-list">
      <button class="h-row" onclick={() => { over = null; m.copy(m.link()); }}><Icon name="copy" size="24px" /><b>{t("Копировать ссылку", "Copy link")}</b></button><button class="h-row" onclick={openNotes}><Icon name="note-pencil" size="24px" /><b>Evernote</b></button>
      <button class="h-row" disabled={p.v.dial.some((x) => x.url === m.url)} onclick={() => { over = null; p.patch({ dial: [...p.v.dial, { id: "t" + Date.now(), url: m.url, title: m.title() }] }); m.say(t("Сайт на Speed Dial", "Added to Speed Dial")); }}><Icon name="squares-four" size="24px" /><b>Speed Dial</b></button><button class="h-row" disabled={!m.web} onclick={() => { over = null; teach = "url:" + m.url; over = "gestures"; }}><Icon name="hand-pointing" size="24px" /><b>{t("Открывать жестом", "Open with a gesture")}</b></button>
    </div></div>
  {:else if over === "themes"}
    <button class="h-scrim lite" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="menu th" role="dialog" aria-label={t("Темы", "Themes")}><p>{t("Темы", "Themes")}</p><div>{#each THEMES as x (x[0])}<button class:on={p.v.theme === x[0]} onclick={() => p.patch({ theme: x[0] })}><span style:background={x[3]}></span><span class="two" style:background={x[4]}></span><i style:background={x[5]}></i><b>{t(x[1], x[2])}</b></button>{/each}</div></div>
  {/if}
  <Holo {m} link={(href) => [{ label: t("На Speed Dial", "Add to Speed Dial"), act: () => { p.patch({ dial: [...p.v.dial, { id: "t" + Date.now(), url: href, title: m.pageName(href) }] }); m.say(t("Сайт на Speed Dial", "Added to Speed Dial")); } }, { label: t("Открывать жестом", "Open with a gesture"), act: () => { teach = "url:" + href; over = "gestures"; } }]} />
</div>

<style>
  .dol { background: #000; --a-bar: #ededed; --a-bg: #f4f4f4; --a-ink: #222; --a-mut: #777; }
  .dol :global(.vp input:not([type=submit])) { color: #222; }
  .main { position: absolute; inset: 0; display: flex; flex-direction: column; padding: var(--sb, 0) 0 var(--nb, 0); background: #000; transition: transform .22s cubic-bezier(.2, .8, .2, 1); z-index: 5; } .main.drag { transition: none; }
  .strip { flex: none; display: flex; height: 38px; padding-top: 5px; background: var(--t1); } .tabs { flex: 1; min-width: 0; display: flex; overflow-x: auto; } .tab { flex: 0 0 auto; display: flex; align-items: center; width: 116px; margin-left: 3px; border-radius: 4px 4px 0 0; background: rgba(255, 255, 255, .17); color: var(--t-ink); } .tab.on { width: 152px; background: var(--t2); } .tab > button:first-child { flex: 1; min-width: 0; height: 100%; padding: 0 9px; border: 0; background: transparent; text-align: left; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tab:not(.on) { opacity: .78; } .cx { flex: none; width: 36px; height: 33px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; } .plus { flex: none; width: 48px; border: 0; padding: 0; background: transparent; color: var(--t-ink); display: grid; place-items: center; } .plus:active, .cx:active { background: rgba(255, 255, 255, .25); }
  .abar { flex: none; display: flex; align-items: center; height: 50px; background: var(--t2); color: var(--t-ink); box-shadow: 0 1px 3px rgba(0, 0, 0, .5); position: relative; z-index: 3; } .abar > button { flex: none; width: 44px; height: 50px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; } .abar > button:disabled { opacity: .4; } .abar > button:active:not(:disabled) { background: rgba(255, 255, 255, .2); } .abar svg { width: 25px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; } .abar .on svg { fill: #ffd24a; stroke: #ffd24a; } .abar .mn { width: 34px; align-content: center; gap: 4px; } .mn i { width: 4.5px; height: 4.5px; background: currentColor; }
  .abar .url, .abar input { flex: 1; min-width: 0; width: auto; height: 35px; padding: 0 10px; border: 0; border-radius: 3px; background: #fff; color: #222; font-size: 15px; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .45); } .abar .url { display: flex; align-items: center; gap: 6px; text-align: left; } .url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .url .em { color: #888; } .abar input { outline: 2px solid var(--h-acc); }
  .body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #f4f4f4; } .pb { position: absolute; left: 0; right: 0; top: 0; z-index: 6; height: 4px; background: rgba(0, 0, 0, .25); } .pb i { display: block; height: 100%; background: var(--h-acc); box-shadow: 0 0 6px var(--h-acc); }
  .sugg { position: absolute; inset: 0; z-index: 8; overflow-y: auto; background: #f4f4f4; color: #222; } .tongue { position: absolute; left: 50%; top: 0; z-index: 7; width: 64px; height: 30px; margin-left: -32px; border: 0; border-radius: 0 0 8px 8px; background: rgba(40, 40, 40, .7); color: #fff; display: grid; place-items: center; } .tongue::after { content: ""; position: absolute; inset: 0 -8px -14px; }
  .edge { position: absolute; top: calc(var(--sb, 0px) + 92px); bottom: calc(var(--nb, 0px) + 70px); z-index: 6; width: 15px; touch-action: none; } .edge.l { left: 0; } .edge.r { right: 0; } .cover { position: absolute; inset: 0; z-index: 30; border: 0; background: rgba(0, 0, 0, .45); box-shadow: 0 0 22px #000; }
  .dolphin { position: absolute; left: 10px; bottom: calc(var(--nb, 0px) + 10px); z-index: 7; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(40, 44, 40, .72); color: #fff; box-shadow: 0 2px 7px rgba(0, 0, 0, .5), inset 0 0 0 2px rgba(255, 255, 255, .35); } .dolphin.right { left: auto; right: 10px; } .dolphin:active { background: var(--h-acc); } .dolphin svg { width: 33px; fill: currentColor; }
  .lite.lite { background: rgba(0, 0, 0, .35); z-index: 20; } .menu { position: absolute; left: 0; right: 0; bottom: var(--nb, 0); z-index: 21; background: #2b2d2a; color: #f2f2f2; box-shadow: 0 -3px 14px rgba(0, 0, 0, .6); animation: up .2s cubic-bezier(.2, .8, .2, 1); } @keyframes up { from { transform: translateY(100%); } }
  .mt { display: flex; } .mt button { flex: 1; height: 42px; border: 0; border-bottom: 3px solid transparent; background: #1f211e; font-size: 14.5px; opacity: .7; } .mt .on { opacity: 1; border-color: var(--h-acc); } .mg { display: grid; grid-template-columns: repeat(4, 1fr); padding: 6px 4px 8px; } .mg button { display: grid; justify-items: center; align-content: center; gap: 5px; height: 78px; padding: 0 2px; border: 0; border-radius: 3px; background: transparent; } .mg span { max-width: 100%; font-size: 12px; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; } .mg button:active:not(:disabled) { background: var(--h-acc); } .mg button:disabled { opacity: .35; } .mg .on { color: var(--h-acc); }
  .th p { margin: 0; padding: 12px 14px 0; font-size: 17px; } .th div { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 12px 14px 16px; } .th button { position: relative; padding: 0 0 6px; border: 2px solid transparent; border-radius: 3px; background: #1a1c19; overflow: hidden; } .th .on { border-color: var(--h-acc); } .th span { display: block; height: 20px; } .th .two { height: 28px; } .th i { position: absolute; right: 8px; top: 40px; width: 18px; height: 18px; border-radius: 50%; border: 2px solid #fff; } .th b { display: block; padding-top: 8px; font-weight: 400; font-size: 13px; }
  .sz { display: flex; } .sz button { min-width: 40px; height: 42px; padding: 0; border: 0; border-bottom: 3px solid transparent; background: transparent; } .sz .on { border-color: var(--h-acc); color: var(--h-acc); font-weight: 700; }
  .clip { display: grid; gap: 9px; padding: 14px 12px 4px; } .clip b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .clip textarea { width: 100%; padding: 8px; border: 1px solid #bbb; border-radius: 2px; background: #fff; color: #222; font: inherit; resize: none; user-select: text; -webkit-user-select: text; } label { display: block; margin-top: 10px; color: #777; font-size: 14px; } label input { color: #222; }
  .bd.sp { display: grid; justify-items: center; gap: 4px; } .sp b { font: 300 30px/1.2 var(--a-font); } .sp small { color: #777; font-size: 13px; } .gauge { position: relative; width: 170px; height: 88px; overflow: hidden; } .gauge::before { content: ""; position: absolute; left: 0; top: 0; width: 170px; height: 170px; border-radius: 50%; background: conic-gradient(from -90deg, var(--h-acc) calc(var(--v) * 180deg), #d8d8d8 0 180deg, transparent 0); mask: radial-gradient(circle, transparent 62px, #000 63px); -webkit-mask: radial-gradient(circle, transparent 62px, #000 63px); } .gauge i { position: absolute; left: 83px; bottom: 2px; width: 4px; height: 70px; background: #333; border-radius: 3px; transform-origin: 50% 100%; transform: rotate(calc(-90deg + var(--v) * 180deg)); transition: transform .12s; }
</style>
