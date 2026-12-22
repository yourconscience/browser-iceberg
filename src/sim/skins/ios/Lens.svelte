<!--
  Lens 1.3 (Maximos Angelakis), iPhone, December 2026. Opens straight to search with the pins one tap
  away; typing a site's name and two spaces searches inside it. Pages run edge to edge over three glass
  buttons (tabs, search, page menu). Ads, trackers and cookie boxes never load, Hide Elements zaps
  anything on a page for good, tabs left for a day slip into the Archive, and a pinch asks Apple
  Intelligence for a summary only when you want one. Ask AI stays off until you pick a provider.
-->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hostOf, suggest, shortcuts, trackersFor, readerOf, copyText, TILES } from "$sim/skins/webkit/wk.svelte";
  import WkReader from "$sim/skins/webkit/WkReader.svelte";
  import { answerIndex, readPage, respond, searchIx, type Answer } from "$sim/skins/ai/shared/brain";
  import { showCite } from "$sim/skins/ai/shared/util";
  import AiAnswer from "$sim/skins/ai/shared/AiAnswer.svelte";
  import { phoneOf, seedBehind } from "./parts/phone.svelte";
  import IosPage from "./parts/IosPage.svelte";
  import IosSheet from "./parts/IosSheet.svelte";
  import IosAlert from "./parts/IosAlert.svelte";
  import IosShare from "./parts/IosShare.svelte";
  import IosPrefs, { type PrefGroup } from "./parts/IosPrefs.svelte";
  import IosFav from "./parts/IosFav.svelte";
  import IosThumb from "./parts/IosThumb.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  onDestroy(seedBehind(sim, ["news.ice/", "wiki.ice/lens"]));

  const ENGINES = ["DuckDuckGo", "Brave", "Kagi", "Ecosia", "Google", "Bing"];
  const AIS = ["Perplexity", "ChatGPT", "Claude", "Google AI Mode"];
  interface Old { url: string; title: string; at: number }
  interface Cfg { engine: string; ai: string; hours: number; block: boolean; cookies: boolean; view: "stack" | "grid" | "list"; off: string[]; zap: Record<string, string[]> }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ engine: "DuckDuckGo", ai: "", hours: 24, block: true, cookies: true, view: "stack", off: [], zap: {}, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let archive = $state<Old[]>(sim.getState<Old[]>("archive", [{ url: "w3.ice/", title: "The World Wide Web project", at: Date.now() - 2 * 864e5 }]));
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  $effect(() => sim.setState("archive", $state.snapshot(archive)));

  let idle = $state<Record<number, number>>({});
  let search = $state(true);
  let q = $state("");
  /** Site Search: the host typed before two spaces. */
  let inSite = $state<string | null>(null);
  let sheet = $state<"page" | "share" | "settings" | "archive" | "site" | null>(null);
  let tabs = $state(false);
  let asked = $state<{ q: string; a: Answer } | null>(null);
  let fold = $state<Answer | null>(null);
  let reader = $state(false);
  let finding = $state(false);
  let zapping = $state(false);
  let fq = $state("");
  let aq = $state("");
  let small = $state(false);
  let squeeze = $state(0);
  let toast = $state<{ m: string; act?: { label: string; run: () => void } } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  /** What Hide Elements took away in this visit, newest last, for Undo. */
  let undo = $state<string[]>([]);

  phone.settings = () => (sheet = "settings");
  const isStart = $derived(sim.page ? sim.page.kind === "newtab" : sim.url === "newtab");
  const host = $derived(hostOf(sim.url));
  const art = $derived(sim.page && !isStart ? readerOf(sim.page.html) : null);
  const pins = $derived([...sim.bookmarks, ...TILES.filter(([u]) => !sim.bookmarks.some((b) => b.url === u)).map(([url, ru, en]) => ({ url, title: T(ru, en) }))].slice(0, 8));
  const s = $derived(q.trim());
  const ix = $derived(s.length > 1 ? searchIx(s, sim.lang, inSite ? 6 : 3) : []);
  const open = $derived(s && !inSite ? suggest(sim, s, 5, true).filter((x) => x.kind !== "search").slice(0, 2) : []);
  /** The sites you visit most, under the pins. */
  const most = $derived(Object.entries(sim.visits.reduce<Record<string, number>>((m, v) => { const h = hostOf(v.url); if (h && h !== "newtab") m[h] = (m[h] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3));
  const blocking = $derived(cfg.block && !cfg.off.includes(host));
  const blocked = $derived(sim.visits.reduce((n, v) => n + (cfg.off.includes(hostOf(v.url)) ? 0 : trackersFor(v.url).length), 0));
  const hidden = $derived(cfg.zap[host] ?? []);
  const zapCss = $derived(hidden.map((p) => `.lz .lzp .pr > ${p}`).join(",\n") + (hidden.length ? " { display: none !important; }" : ""));
  const title = (t: Tab) => (t.page?.kind === "newtab" ? T("Поиск", "Search") : t.title || hostOf(t.h[t.i] ?? ""));

  $effect(() => { phone.tint = tabs || search || sheet ? (sim.dark ? "light" : null) : host === "penguin.ice" && !reader ? "light" : null; return () => { phone.tint = null; }; });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  $effect(() => { const id = sim.tab?.id; if (id !== undefined) untrack(() => (idle[id] = 0)); });
  $effect(() => { sim.page; untrack(() => { reader = false; fold = null; small = false; zapping = false; undo = []; }); });
  $effect(() => { if (search) setTimeout(() => { input?.focus(); input?.select(); }, 60); });

  function flash(m: string, act?: { label: string; run: () => void }) { toast = { m, act }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), act ? 4200 : 1900); }
  function openSearch(v = "") { tabs = false; sheet = null; finding = false; zapping = false; sim.find = null; q = v; inSite = null; asked = null; search = true; }
  function land(u: string) { search = false; tabs = false; sheet = null; inSite = null; input?.blur(); if (isStart) sim.go(u); else sim.newTab(u); }
  function submit() {
    if (!s) return;
    if (inSite) { const d = ix[0]; if (d) land(d.url); else flash(T("На этом сайте ничего не нашлось", "Nothing found on this site")); return; }
    land(q);
  }
  // Site Search: a site's name, then a space twice.
  function typed() {
    if (inSite || !/\S {2}$/.test(q)) return;
    const w = q.trim().toLowerCase();
    if (["wiki", "wiki.ice", "энциклопедия", "encyclopedia"].includes(w)) { inSite = "wiki.ice"; q = ""; }
  }
  function ask(v: string) { const t = v.trim(); if (t) asked = { q: t, a: answerIndex(t, sim.lang) }; }
  function openFind() { sheet = null; reader = false; finding = true; fq = ""; setTimeout(() => findInput?.focus(), 60); }
  function endFind() { finding = false; sim.find = null; }
  function summarise() {
    sheet = null;
    const d = readPage(sim.page, sim.url, sim.tab?.id);
    if (!d) return;
    fold = respond("summary", [d], sim.lang, ["summary"]);
    sim.sound("whoosh");
  }
  function back() { if (sim.canBack) sim.back(); else openSearch(); }

  // ---------- Hide Elements: tap a block on the page and it stays hidden on that site ----------
  function zapAt(e: MouseEvent) {
    if (!zapping) return;
    e.preventDefault(); e.stopPropagation();
    const root = (e.currentTarget as HTMLElement).querySelector(".pr");
    let el = e.target as Element | null;
    if (!root || !el || el === root || !root.contains(el)) return;
    const path: string[] = [];
    while (el && el !== root) { const p: Element = el.parentElement!; path.unshift(`${el.tagName.toLowerCase()}:nth-child(${[...p.children].indexOf(el) + 1})`); el = p; }
    const sel = path.join(" > ");
    cfg.zap = { ...cfg.zap, [host]: [...hidden, sel] };
    undo = [...undo, sel];
    sim.sound("click");
  }
  function unzap() { const last = undo.at(-1); if (!last) return; undo = undo.slice(0, -1); cfg.zap = { ...cfg.zap, [host]: hidden.filter((x) => x !== last) }; }
  function resetZap() { const { [host]: _, ...rest } = cfg.zap; cfg.zap = rest; undo = []; flash(T("Всё скрытое вернулось", "Everything hidden is back")); }

  // ---------- tabs left alone ----------
  function skip(h: number) {
    const cur = sim.tab?.id;
    for (const t of sim.tabs) idle[t.id] = t.id === cur ? 0 : (idle[t.id] ?? 0) + h;
    const old = sim.tabs.filter((t) => t.id !== cur && idle[t.id] >= cfg.hours);
    for (const t of old) {
      const u = t.h[t.i];
      if (u !== "newtab") archive = [{ url: u, title: title(t), at: Date.now() }, ...archive.filter((x) => x.url !== u)];
      sim.closeTab(sim.tabs.findIndex((x) => x.id === t.id));
    }
    flash(old.length ? T(`В архив ушло вкладок: ${old.length}`, `${old.length} ${old.length === 1 ? "tab" : "tabs"} moved to the Archive`) : T("Прошли сутки, убирать нечего", "A day went by, nothing to tidy"), old.length ? { label: T("Архив", "Archive"), run: () => (sheet = "archive") } : undefined);
  }

  // ---------- pinch: two fingers, or Ctrl and the wheel on a computer ----------
  const pts = new Map<number, [number, number]>();
  let d0 = 0, wheel = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function pd(e: PointerEvent) { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) d0 = dist(); }
  function pm(e: PointerEvent) { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && d0) { squeeze = Math.max(0, Math.min(1, 1 - dist() / d0)); if (squeeze > 0.45) { d0 = 0; pts.clear(); squeeze = 0; summarise(); } } }
  function pu(e: PointerEvent) { pts.delete(e.pointerId); d0 = 0; squeeze = 0; }
  function wh(e: WheelEvent) { if (!e.ctrlKey || isStart) return; e.preventDefault(); wheel = Math.max(0, wheel + e.deltaY); squeeze = Math.min(1, wheel / 160); if (wheel > 110) { wheel = 0; squeeze = 0; summarise(); } clearTimeout(wt); wt = setTimeout(() => { wheel = 0; squeeze = 0; }, 260); }
  let wt: ReturnType<typeof setTimeout> | undefined;
  const pinch = (n: HTMLElement) => { n.addEventListener("wheel", wh, { passive: false }); return { destroy: () => n.removeEventListener("wheel", wh) }; };

  const groups = $derived<PrefGroup[]>([
    { h: T("Поисковик", "Search Engine"), rows: ENGINES.map((x) => ({ k: "pick" as const, label: x, on: cfg.engine === x, act: () => (cfg.engine = x) })) },
    { h: T("Спросить ИИ", "Ask AI"), f: T("Строка под поиском. Пока ничего не выбрано, её нет, и ничего никуда не уходит.", "A row under the search bar. Until you pick one there is no row, and nothing is sent anywhere."), rows: [{ k: "pick" as const, label: T("Выключено", "Off"), on: !cfg.ai, act: () => (cfg.ai = "") }, ...AIS.map((x) => ({ k: "pick" as const, label: x, on: cfg.ai === x, act: () => (cfg.ai = x) }))] },
    { h: T("Вкладки", "Tabs"), rows: ([["stack", T("Стопка", "Stack")], ["grid", T("Сетка", "Grid")], ["list", T("Список", "List")]] as const).map(([v, label]) => ({ k: "pick" as const, label, on: cfg.view === v, act: () => (cfg.view = v) })) },
    { h: T("Убирать вкладки в архив через", "Move Tabs to Archive After"), rows: ([[24, T("1 день", "1 day")], [168, T("1 неделю", "1 week")], [720, T("1 месяц", "1 month")]] as const).map(([h, label]) => ({ k: "pick" as const, label, on: cfg.hours === h, act: () => (cfg.hours = h) })) },
    { h: T("Приватность и защита", "Privacy & Security"), f: T(`Остановлено трекеров: ${cfg.block ? blocked : 0}. Списки обновляются каждый день.`, `Trackers stopped: ${cfg.block ? blocked : 0}. The lists update every day.`), rows: [{ k: "switch", label: T("Блокировать рекламу и трекеры", "Block Ads & Trackers"), on: cfg.block, set: (v) => (cfg.block = v) }, { k: "switch", label: T("Прятать окна про cookie", "Hide Cookie Pop-ups"), on: cfg.cookies, set: (v) => (cfg.cookies = v) }] },
    { h: T("История", "History"), rows: [{ k: "btn", label: T("Очистить историю", "Clear History"), danger: true, act: () => sim.confirm(T("Удалить историю на этом iPhone?", "Delete the history on this iPhone?"), () => { sim.visits = []; sim.closed = []; flash(T("История очищена", "History cleared")); }, { title: "Lens" }) }] },
  ]);
  const arch = $derived(archive.filter((x) => !aq || (x.title + x.url).toLowerCase().includes(aq.toLowerCase())));

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (sheet) sheet = null; else if (zapping) zapping = false; else if (fold) fold = null; else if (finding) endFind(); else if (reader) reader = false; else if (search && !isStart) search = false; else if (tabs) tabs = false; else return false;
      return true;
    }
    return shortcuts(sim, { focusUrl: () => openSearch(), find: openFind, extra: { "mod+t": () => openSearch() } })(e);
  };
</script>

<svelte:head>{@html `<style>${zapCss}</style>`}</svelte:head>

<div class="lz i26" class:dark={sim.dark}>
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="page lzp" class:zap={zapping} use:pinch onpointerdown={pd} onpointermove={pm} onpointerup={pu} onpointercancel={pu} onclickcapture={zapAt} style:transform={squeeze ? `scale(${1 - squeeze * 0.35})` : null} class:sq={squeeze > 0} class:folded={!!fold}>
    {#if isStart}
      <div class="home"><span class="logo"><Icon name="magnifying-glass" size="26px" /></span><h1>Lens</h1><p>{T("Просто начните печатать.", "Just start typing.")}</p></div>
    {:else if reader && art}
      <div class="rdw"><WkReader {sim} onexit={() => (reader = false)} /></div>
    {:else}
      <IosPage {sim} top="var(--ios-top)" bottom="calc(var(--ios-bottom) + 70px)" dark={sim.dark} ondir={(d) => (small = d)} />
    {/if}
  </div>
  {#if sim.tab?.busy && !isStart}<i class="prog" style:width="{sim.tab.progress * 100}%"></i>{/if}

  {#if fold}
    <div class="fold" role="dialog" aria-label={T("Кратко", "Summary")}><div class="fc"><header><IosFav url={sim.url} size={30} /><b>{T("Кратко", "Summary")}<small>Apple Intelligence</small></b><button onclick={() => (fold = null)} aria-label={T("Вернуть страницу", "Back to the page")}><Icon name="arrows-out" size="20px" /></button></header><AiAnswer a={fold} sources={false} oncite={(c) => { fold = null; showCite(sim, c); }} onlink={(u) => { fold = null; sim.go(u); }} /><p class="fn">{T("Нажмите на строку, чтобы увидеть, откуда она.", "Tap a line to see where it comes from.")}</p></div></div>
  {/if}

  {#if zapping}
    <div class="zbar i26-glass" role="toolbar" aria-label={T("Скрыть элементы", "Hide Elements")}><span><Icon name="magic-wand" size="18px" /> {T("Нажмите, что скрыть", "Tap what to hide")}</span><button onclick={unzap} disabled={!undo.length}>{T("Отменить", "Undo")}</button><button class="ok" onclick={() => (zapping = false)}>{T("Готово", "Done")}</button></div>
  {:else if finding}
    <form class="find i26-glass" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><input bind:this={findInput} bind:value={fq} oninput={() => sim.findIn(fq)} placeholder={T("Найти на странице", "Find on page")} autocomplete="off" spellcheck="false" /><small>{sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small><button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="19px" /></button><button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="19px" /></button><button type="button" onclick={endFind} aria-label={T("Закрыть поиск", "Close find")}><Icon name="x" size="19px" /></button></form>
  {:else if !search && !tabs}
    <div class="bar" class:small>
      <button class="rb" onclick={() => (tabs = true)} aria-label={T("Вкладки", "Tabs") + ": " + sim.tabs.length}><Icon name="copy" size="21px" /></button>
      <button class="pill" onclick={() => openSearch()} aria-label={T("Поиск", "Search")}><Icon name="magnifying-glass" size="21px" /></button>
      <button class="rb" onclick={() => (sheet = "page")} aria-label={T("Меню страницы", "Page menu")}><Icon name="dots-three" size="24px" /></button>
    </div>
  {/if}

  {#if search}
    <div class="srch" role="dialog" aria-label={T("Поиск", "Search")}>
      <div class="hd"><button onclick={() => (sheet = "settings")} aria-label={T("Настройки", "Settings")}><Icon name="gear" size="22px" /></button></div>
      <div class="ls">
        {#if asked}
          <div class="ans"><b>{asked.q}</b><small>{cfg.ai}</small><AiAnswer a={asked.a} sources={false} oncite={(c) => land(c.url)} onlink={(u) => land(u)} /></div>
        {:else if s}
          {#each open as x (x.kind + x.url)}<button class="rw" onclick={() => { if (x.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === x.url); search = false; if (i >= 0) sim.switchTab(i); } else land(x.url); }}><IosFav url={x.url} size={30} /><span><b>{x.title}</b><small>{x.kind === "tab" ? T("Открытая вкладка", "Open tab") : hostOf(x.url)}</small></span></button>{/each}
          {#if inSite}{#each ix as d (d.url)}<button class="rw" onclick={() => land(d.url)}><IosFav url={d.url} size={30} /><span><b>{d.title}</b><small>{d.url}</small></span></button>{:else}<p class="nil">{T("На этом сайте ничего не нашлось", "Nothing found on this site")}</p>{/each}
          {:else}{#each [s, ...ix.map((d) => d.title.replace(/ \(.*/, "")).filter((t) => t.toLowerCase() !== s.toLowerCase())] as t, i (t + i)}<button class="rw" onclick={() => land("search.ice/?q=" + encodeURIComponent(t))}><span class="mi"><Icon name="magnifying-glass" size="18px" /></span><span>{t}</span></button>{/each}{/if}
        {:else}
          {#if most.length}<small class="rh">{T("Чаще всего", "Most Visited")}</small>{#each most as [h] (h)}<button class="rw" onclick={() => land(h + "/")}><IosFav url={h + "/"} size={30} /><span><b>{h}</b></span></button>{/each}{/if}
          <small class="rh">{T("Закреплённые", "Pins")}</small>
          <div class="favs">{#each pins as f (f.url)}<button onclick={() => land(f.url)}><IosFav url={f.url} size={56} r={0.3} /><span>{f.title}</span></button>{/each}</div>
          <p class="tip">{T("Совет: напишите «wiki» и дважды пробел, чтобы искать прямо в энциклопедии.", "Tip: type “wiki” and space twice to search inside the encyclopedia.")}</p>
        {/if}
      </div>
      {#if cfg.ai && s && !inSite && !asked}<button class="ai" onclick={() => ask(q)}><Icon name="sparkle" size="18px" /> {T(`Спросить ${cfg.ai}`, `Ask ${cfg.ai}`)}: <b>{s}</b></button>{/if}
      <form onsubmit={(e) => { e.preventDefault(); submit(); }} role="search"><label>{#if inSite}<button type="button" class="chip" onclick={() => { inSite = null; input?.focus(); }} aria-label={T("Искать везде", "Search everywhere")}>{inSite} <Icon name="x" size="12px" /></button>{:else}<Icon name="magnifying-glass" size="20px" />{/if}<input bind:this={input} bind:value={q} oninput={typed} enterkeyhint="search" placeholder={inSite ? T("Искать на сайте", "Search this site") : T(`Поиск в ${cfg.engine} или адрес`, `Search ${cfg.engine} or enter address`)} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Запрос или адрес", "Search or address")} />{#if q}<button type="button" onclick={() => { q = ""; asked = null; input?.focus(); }} aria-label={T("Стереть", "Clear text")}><Icon name="x-circle" size="21px" /></button>{/if}</label>{#if !isStart}<button type="button" class="cx" onclick={() => { search = false; input?.blur(); }} aria-label={T("Закрыть поиск", "Close search")}><Icon name="x" size="20px" /></button>{/if}</form>
    </div>
  {/if}

  {#if tabs}
    <div class="sw" role="dialog" aria-label={T("Вкладки", "Tabs")}>
      <div class="seg" role="radiogroup" aria-label={T("Вид вкладок", "Tab view")}>{#each [["stack", T("Стопка", "Stack")], ["grid", T("Сетка", "Grid")], ["list", T("Список", "List")]] as [v, l] (v)}<button role="radio" aria-checked={cfg.view === v} class:on={cfg.view === v} onclick={() => (cfg.view = v as Cfg["view"])}>{l}</button>{/each}</div>
      <div class="tv {cfg.view}">{#each sim.tabs as t, i (t.id)}<div class="cd" class:cur={i === sim.ti}><button class="cp" onclick={() => { sim.switchTab(i); tabs = false; if (t.h[t.i] === "newtab") openSearch(); }} aria-label={title(t)}>{#if cfg.view === "list"}<IosFav url={t.h[t.i]} size={28} /><b>{title(t)}</b>{:else}<IosThumb {sim} tab={t} accent="#7a6cf0" />{/if}</button>{#if cfg.view !== "list"}<span class="ct"><b>{title(t)}</b></span>{/if}<button class="cl" onclick={() => sim.closeTab(i)} aria-label={T("Закрыть", "Close tab") + ": " + title(t)}><Icon name="x" size="16px" /></button></div>{/each}</div>
      <footer><button onclick={() => (sheet = "archive")} aria-label={T("Архив", "Archive")}><Icon name="archive" size="24px" /></button><button class="pill" onclick={() => { if (!isStart) sim.newTab(); openSearch(); }} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="24px" /></button><button onclick={() => (tabs = false)} aria-label={T("Готово", "Done")}><Icon name="check" size="24px" /></button></footer>
    </div>
  {/if}

  {#if sheet === "page"}
    <IosSheet label={T("Меню страницы", "Page menu")} title={isStart ? "Lens" : host} onclose={() => (sheet = null)}>
      {#if !isStart}
        <div class="ad"><IosFav url={sim.url} size={40} /><span><b>{sim.tab?.title}</b><small>{sim.url}</small></span><button class:on={sim.isBookmarked()} onclick={() => { const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Закладка удалена", "Bookmark removed") : T("Добавлено в закладки", "Bookmarked")); }} aria-label={T("В закладки", "Bookmark")} aria-pressed={sim.isBookmarked()}><Icon name="bookmark-simple" size="22px" /></button></div>
        <button class="sumb" onclick={summarise}><Icon name="arrows-in" size="20px" /> {T("Кратко", "Summarize")}</button>
      {/if}
      <div class="i26-list">
        <button class="i26-row" onclick={() => { sheet = null; back(); }}><span class="grow">{sim.canBack ? T("Назад", "Back") : T("К поиску", "Back to search")}</span><Icon name="arrow-left" size="22px" /></button>
        {#if sim.canFwd}<button class="i26-row" onclick={() => { sheet = null; sim.fwd(); }}><span class="grow">{T("Вперёд", "Forward")}</span><Icon name="arrow-right" size="22px" /></button>{/if}
        {#if !isStart}
          <button class="i26-row" disabled={!art} class:off={!art} onclick={() => { sheet = null; reader = !reader; }}><span class="grow">{reader ? T("Выйти из режима чтения", "Close Reader") : T("Режим чтения", "Reader")}</span><Icon name="book-open-text" size="22px" /></button>
          <button class="i26-row" onclick={openFind}><span class="grow">{T("Найти на странице", "Find on Page")}</span><Icon name="magnifying-glass" size="22px" /></button>
          <button class="i26-row" onclick={() => { sheet = null; reader = false; zapping = true; }}><span class="grow">{T("Скрыть элементы", "Hide Elements")}</span><Icon name="magic-wand" size="22px" /></button>
          <button class="i26-row" onclick={() => { copyText("http://" + sim.url); sheet = null; flash(T("Ссылка скопирована", "Link copied")); }}><span class="grow">{T("Скопировать ссылку", "Copy Link")}</span><Icon name="link" size="22px" /></button>
          <button class="i26-row" onclick={() => (sheet = "share")}><span class="grow">{T("Поделиться", "Share")}</span><Icon name="export" size="22px" /></button>
          <button class="i26-row" onclick={() => { sheet = null; sim.reload(); }}><span class="grow">{T("Обновить", "Reload")}</span><Icon name="arrow-clockwise" size="22px" /></button>
        {/if}
      </div>
      <div class="i26-list">{#if !isStart}<button class="i26-row" onclick={() => (sheet = "site")}><span class="grow">{T("Настройки сайта", "Site Settings")}</span><Icon name="sliders-horizontal" size="22px" /></button>{/if}<button class="i26-row" onclick={() => (sheet = "archive")}><span class="grow">{T("Архив", "Archive")}</span><Icon name="archive" size="22px" /></button><button class="i26-row" onclick={() => (sheet = "settings")}><span class="grow">{T("Настройки", "Settings")}</span><Icon name="gear" size="22px" /></button></div>
    </IosSheet>
  {:else if sheet === "site"}
    <IosSheet title={host} onclose={() => (sheet = null)}>
      <div class="i26-list">
        <div class="i26-row"><span class="grow">{T("Блокировать рекламу и трекеры", "Block Ads & Trackers")}<small>{cfg.block ? T(`На этой странице: ${blocking ? trackersFor(sim.url).length : 0}`, `On this page: ${blocking ? trackersFor(sim.url).length : 0}`) : T("Выключено для всех сайтов в настройках", "Off for every site in Settings")}</small></span><button class="i26-sw" role="switch" aria-checked={blocking} disabled={!cfg.block} aria-label={T("Блокировка на этом сайте", "Blocking on this site")} onclick={() => (cfg.off = blocking ? [...cfg.off, host] : cfg.off.filter((x) => x !== host))}></button></div>
        <button class="i26-row" disabled={!hidden.length} class:off={!hidden.length} onclick={resetZap}><span class="grow">{T(`Вернуть скрытое: ${hidden.length}`, `Show Hidden Elements: ${hidden.length}`)}</span><Icon name="eye" size="22px" /></button>
      </div>
      <p class="i26-f">{T("Остальные сайты остаются под защитой.", "Every other site stays protected.")}</p>
    </IosSheet>
  {:else if sheet === "share"}<IosShare {sim} onclose={() => (sheet = null)} {flash} onfind={openFind} />
  {:else if sheet === "settings"}<IosSheet full title={T("Настройки", "Settings")} onclose={() => (sheet = null)}><IosPrefs {groups} /></IosSheet>
  {:else if sheet === "archive"}
    <IosSheet full title={T("Архив", "Archive")} onclose={() => (sheet = null)}>
      <label class="aq"><Icon name="magnifying-glass" size="17px" /><input bind:value={aq} placeholder={T("Поиск в архиве", "Search the Archive")} autocomplete="off" spellcheck="false" /></label>
      {#if arch.length}<div class="i26-list">{#each arch as x (x.url)}<div class="i26-row ar"><button class="g" onclick={() => { archive = archive.filter((y) => y.url !== x.url); land(x.url); }}><IosFav url={x.url} size={32} /><span><b>{x.title}</b><small>{new Date(x.at).toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long" })}</small></span></button><button class="ax" onclick={() => (archive = archive.filter((y) => y.url !== x.url))} aria-label={T("Удалить", "Delete") + ": " + x.title}><Icon name="x" size="17px" /></button></div>{/each}</div>{:else}<p class="i26-f ce">{aq ? T("Ничего не нашлось", "Nothing found") : T("Архив пуст", "The Archive is empty")}</p>{/if}
      <div class="i26-list"><button class="i26-row blue" onclick={() => skip(24)}><span class="grow">{T("Перемотать на сутки вперёд", "Skip ahead one day")}</span><Icon name="skip-forward" size="22px" /></button></div>
      <p class="i26-f">{T("Вкладки, которые не открывали дольше срока из настроек, уходят сюда сами, ничего не теряется. Перемотка показывает это сразу.", "Tabs you have not opened for longer than Settings say slip in here on their own, and nothing is lost. Skipping a day shows it at once.")}</p>
    </IosSheet>
  {/if}
  {#if toast}<div class="toast" role="status"><span>{toast.m}</span>{#if toast.act}<button onclick={() => { const a = toast?.act; toast = null; a?.run(); }}>{toast.act.label}</button>{/if}</div>{/if}
  <IosAlert {sim} />
</div>

<style>
  .lz { --c-blue: #6b5cf0; --l-bg: #fff; --l-card: #fff; --l-tool: #f2f2f5; --l-grad: linear-gradient(180deg, #e8f0fa, #f4f3ef); position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--l-tool); } .lz.dark { --c-blue: #b3a9ff; --l-bg: #111; --l-card: #1f1f22; --l-tool: #1a1a1c; --l-grad: linear-gradient(180deg, #17202b, #161614); }
  .page { position: absolute; inset: 0; overflow: hidden; background: var(--l-bg); transition: transform .25s, border-radius .25s, filter .25s; } .page.sq { border-radius: 40px; transition: none; } .page.folded { transform: scale(.82) translateY(-6%); border-radius: 44px; filter: blur(7px) brightness(.8); }
  .page.zap :global(.pr *) { cursor: crosshair; } .page.zap :global(.pr *:hover) { outline: 2px solid #ff4d6d; outline-offset: -2px; background-color: rgba(255, 77, 109, .08); }
  .prog { position: absolute; z-index: 6; top: 0; left: 0; height: 3px; background: linear-gradient(90deg, #79a8ff, #c58cff); transition: width .12s; }
  .home { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: var(--l-grad); text-align: center; } .logo { width: 64px; height: 30px; display: grid; place-items: center; border-radius: 99px; background: linear-gradient(90deg, #8fb4ff, #d28cf4); color: #fff; } .home h1 { margin: 10px 0 0; font: 700 34px/1 var(--ios-font); letter-spacing: -.03em; } .home p { margin: 0; color: var(--c-ink2); }
  .rdw { position: absolute; inset: 0; } .rdw :global(.rd-scroll) { padding: calc(var(--ios-top) + 58px) 22px calc(var(--ios-bottom) + 90px) !important; scrollbar-width: none; } .rdw :global(.rd-tools) { top: calc(var(--ios-top) + 4px); } .rdw :global(.rd-b) { width: 44px; height: 44px; border-radius: 50%; } .rdw :global(.rd-fmt) { top: 52px; border-radius: 24px; padding: 14px; } .rdw :global(.rd-fonts button), .rdw :global(.rd-sz button) { min-height: 42px; }
  .bar { position: absolute; z-index: 10; left: 50%; bottom: var(--ios-bottom); transform: translateX(-50%); display: flex; align-items: center; gap: 8px; transition: transform .25s, opacity .25s; } .bar.small { transform: translateX(-50%) translateY(8px) scale(.88); opacity: .9; }
  .rb, .pill { height: 50px; padding: 0; border: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--l-card) 82%, transparent); backdrop-filter: blur(18px) saturate(1.6); box-shadow: 0 6px 22px rgba(20, 20, 40, .16), inset 0 0 0 .5px rgba(255, 255, 255, .6); } .rb { width: 50px; border-radius: 50%; } .pill { width: 96px; border-radius: 99px; } .dark .rb, .dark .pill { box-shadow: 0 6px 22px rgba(0, 0, 0, .5), inset 0 0 0 .5px rgba(255, 255, 255, .14); }
  .srch { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; padding: calc(var(--ios-top) - 2px) 0 max(calc(var(--kb) + 10px), calc(var(--ios-bottom) + 6px)); background: var(--l-grad); animation: f .16s; } @keyframes f { from { opacity: 0; } } .hd { flex: none; display: flex; justify-content: flex-end; padding: 0 14px; } .hd button { width: 46px; height: 46px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .55); display: grid; place-items: center; } .dark .hd button { background: rgba(255, 255, 255, .1); }
  .ls { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; display: flex; flex-direction: column; padding: 10px 14px; gap: 6px; } .ls > :first-child { margin-top: auto; }
  .rw { flex: none; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 4px 12px; border: 0; border-radius: 18px; background: rgba(255, 255, 255, .6); text-align: left; } .dark .rw { background: rgba(255, 255, 255, .08); } .rw span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rw b { display: block; font-weight: 600; font-size: 16px; overflow: hidden; text-overflow: ellipsis; } .rw small { display: block; font-size: 13px; color: var(--c-ink2); } .mi { width: 30px; display: grid; place-items: center; flex: none; color: var(--c-ink2); }
  .rh { flex: none; padding: 6px 8px 0; font-size: 13px; font-weight: 600; color: var(--c-ink2); } .nil, .tip { margin: 6px 8px; font-size: 13px; color: var(--c-ink2); }
  .favs { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 6px; padding: 4px 4px 4px; } .favs button { min-width: 0; display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; } .favs button:active { opacity: .6; } .favs span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ans { padding: 14px 16px; border-radius: 22px; background: var(--l-card); font-size: 16px; --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-muted: var(--c-ink2); } .ans > b { display: block; font-size: 18px; } .ans > small { display: block; margin-bottom: 8px; color: var(--c-ink2); }
  .ai { flex: none; display: flex; align-items: center; gap: 8px; min-height: 46px; margin: 0 14px 8px; padding: 0 16px; border: 0; border-radius: 99px; background: rgba(255, 255, 255, .7); font-size: 15px !important; text-align: left; overflow: hidden; white-space: nowrap; } .ai b { overflow: hidden; text-overflow: ellipsis; } .dark .ai { background: rgba(255, 255, 255, .12); }
  .srch form { flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px; } .srch label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 6px 0 16px; border-radius: 99px; background: var(--l-card); box-shadow: 0 6px 22px rgba(80, 90, 140, .16); } .srch input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font-size: 17px; outline: 0 !important; } .srch label > button:last-child, .cx { width: 42px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; } .cx { width: 54px; height: 54px; border-radius: 50%; background: rgba(255, 255, 255, .6); } .dark .cx { background: rgba(255, 255, 255, .12); }
  .chip { flex: none; display: flex; align-items: center; gap: 4px; height: 32px; padding: 0 10px; border: 0; border-radius: 99px; background: var(--c-blue); color: #fff !important; font-size: 14px !important; font-weight: 600 !important; }
  .sw { position: absolute; inset: 0; z-index: 18; display: flex; flex-direction: column; padding: calc(var(--ios-top) + 6px) 0 calc(var(--ios-bottom) + 2px); background: var(--l-grad); animation: f .18s; }
  .seg { flex: none; display: flex; align-self: center; gap: 2px; padding: 3px; margin-bottom: 10px; border-radius: 99px; background: rgba(120, 120, 140, .16); } .seg button { min-width: 76px; min-height: 36px; border: 0; border-radius: 99px; background: none; font-size: 14px !important; } .seg .on { background: var(--l-card); font-weight: 600 !important; box-shadow: 0 2px 8px rgba(0, 0, 0, .12); }
  .tv { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: 4px 16px 12px; } .cd { position: relative; } .cp { width: 100%; padding: 0; border: 0; border-radius: 22px; overflow: hidden; background: var(--l-card); box-shadow: 0 10px 28px rgba(40, 40, 80, .18); } .cd.cur .cp { box-shadow: 0 0 0 3px var(--c-blue), 0 10px 28px rgba(40, 40, 80, .18); } .ct { display: block; padding: 6px 4px 0; text-align: center; font-size: 13px; } .ct b { display: block; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cl { position: absolute; top: 6px; right: 6px; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; } .cl :global(svg) { padding: 6px; box-sizing: content-box; border-radius: 50%; background: rgba(0, 0, 0, .55); color: #fff; }
  .tv.stack { display: grid; gap: 18px; } .tv.stack .cp { height: 300px; } .tv.stack .cd:not(:last-child) { margin-bottom: -150px; }
  .tv.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-content: start; } .tv.grid .cp { height: 210px; }
  .tv.list { display: grid; gap: 8px; align-content: start; } .tv.list .cp { display: flex; align-items: center; gap: 12px; height: 58px; padding: 0 52px 0 14px; border-radius: 16px; text-align: left; box-shadow: none; } .tv.list .cp b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; } .tv.list .cl { top: 7px; } .tv.list .cl :global(svg) { background: none; color: var(--c-ink2); }
  .sw footer { flex: none; display: flex; align-items: center; justify-content: space-around; padding: 6px 40px 0; } .sw footer button:not(.pill) { width: 50px; height: 50px; padding: 0; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .6); display: grid; place-items: center; } .dark .sw footer button:not(.pill) { background: rgba(255, 255, 255, .12); }
  .fold { position: absolute; inset: 0; z-index: 12; display: flex; align-items: center; padding: calc(var(--ios-top) + 10px) 18px calc(var(--ios-bottom) + 76px); animation: f .2s; } .fc { width: 100%; max-height: 100%; overflow: auto; scrollbar-width: none; padding: 16px 18px; border-radius: 30px; background: var(--l-card); box-shadow: 0 30px 70px rgba(30, 30, 70, .4); font-size: 16px; --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-muted: var(--c-ink2); animation: fo .4s cubic-bezier(.2, 1.1, .4, 1); } @keyframes fo { from { transform: scaleY(.12); } } .fc header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; } .fc header b { flex: 1; font-size: 19px; } .fc header small { display: block; font-size: 12px; font-weight: 400; color: var(--c-ink2); } .fc header button { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--l-tool); display: grid; place-items: center; } .fn { margin: 10px 0 0; font-size: 13px; color: var(--c-ink2); }
  .find, .zbar { position: absolute; z-index: 14; left: 12px; right: 12px; bottom: max(calc(var(--kb) + 10px), var(--ios-bottom)); display: flex; align-items: center; height: 52px; padding: 0 4px 0 18px; border-radius: 99px; background: var(--g-solid); } .find input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; outline: 0 !important; } .find small { color: var(--c-ink2); } .find button { width: 42px; height: 46px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .find button:disabled { color: var(--c-ink3); }
  .zbar span { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; font-size: 15px; overflow: hidden; white-space: nowrap; } .zbar button { min-width: 44px; height: 44px; padding: 0 12px; border: 0; border-radius: 99px; background: none; color: var(--c-blue) !important; font-size: 15px !important; } .zbar button:disabled { color: var(--c-ink3) !important; } .zbar .ok { background: var(--c-blue); color: #fff !important; font-weight: 600 !important; }
  .ad { display: flex; align-items: center; gap: 12px; margin: 0 16px 14px; } .ad span { flex: 1; min-width: 0; } .ad b, .ad small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ad b { font-size: 16px; font-weight: 600; } .ad small { font-size: 13px; color: var(--c-ink2); } .ad button { width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: var(--c-cell); display: grid; place-items: center; } .ad button.on { background: var(--c-blue); color: #fff; } .sumb { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 32px); min-height: 52px; margin: 0 16px 14px; border: 0; border-radius: 99px; background: linear-gradient(100deg, #79a8ff, #c58cff); color: #fff !important; font-weight: 600 !important; } .off { color: var(--c-ink3) !important; }
  .aq { display: flex; align-items: center; gap: 8px; height: 44px; margin: 0 16px 14px; padding: 0 14px; border-radius: 99px; background: var(--c-fill); color: var(--c-ink2); } .aq input { flex: 1; min-width: 0; border: 0; background: none; color: var(--c-ink); outline: 0 !important; font-size: 16px; } .ar { padding: 0; } .g { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 4px 12px; border: 0; background: none; text-align: left; } .g span { min-width: 0; } .g b, .g small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .g small { font-size: 13px; color: var(--c-ink2); } .ax { width: 48px; height: 48px; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; } .ce { margin: 40px 0; text-align: center; }
  .toast { position: absolute; z-index: 80; left: 50%; bottom: calc(var(--ios-bottom) + 70px); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; min-height: 46px; max-width: 90%; padding: 2px 20px; border-radius: 99px; background: #1c1c1f; color: #fff; font-size: 15px; white-space: nowrap; animation: up .25s; } @keyframes up { from { transform: translate(-50%, 20px); opacity: 0; } } .toast button { min-height: 44px; border: 0; background: none; color: #c9c0ff !important; font-weight: 600 !important; } .dark .toast { background: #333338; }
</style>
