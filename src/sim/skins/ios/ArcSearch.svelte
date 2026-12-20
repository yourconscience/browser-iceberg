<!--
  Arc Search. Opens on the search field with the keyboard up; favourites and suggestions sit right
  above it, each with "Browse for Me". Pages run full screen over a three-button toolbar (tabs,
  search, page menu) that never shows the address. Tabs are big cards flicked up to close, idle ones
  move to a searchable archive. A pinch, or the button in the page menu, folds a page into a summary.
  Settings switch between January 2024 and December 2026, when the AI had been turned off.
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
  import { phoneOf, seedTab, seedBehind, drag, hold } from "./parts/phone.svelte";
  import ArcBrowse from "./parts/ArcBrowse.svelte";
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
  onDestroy(seedBehind(sim, ["news.ice/", "wiki.ice/arc"]));

  interface Old { url: string; title: string; at: number }
  interface Cfg { era: 2024 | 2026; hours: number; ads: boolean; cookies: boolean; trackers: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ era: 2024, hours: 24, ads: true, cookies: true, trackers: true, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let archive = $state<Old[]>(sim.getState<Old[]>("archive", [{ url: "w3.ice/", title: "The World Wide Web project", at: Date.now() - 2 * 864e5 }, { url: "wiki.ice/mosaic", title: "NCSA Mosaic", at: Date.now() - 3 * 864e5 }]));
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  $effect(() => sim.setState("archive", $state.snapshot(archive)));
  const ai = $derived(cfg.era === 2024);

  // Questions answered with Browse for Me live in tabs of their own: address -> question as typed.
  let asked = $state<Record<string, string>>({});
  let seen = $state<Record<string, boolean>>({});
  /** Hours each tab has been idle; "skip a day" adds to it. */
  let idle = $state<Record<number, number>>({});
  let lastTab = $state(-1);

  let search = $state(true);
  let q = $state("");
  let sheet = $state<"page" | "share" | "settings" | "archive" | null>(null);
  let tabs = $state(false);
  let call = $state(false);
  let callQ = $state("");
  let said = $state<{ q: string; a: Answer } | null>(null);
  let fold = $state<Answer | null>(null);
  let reader = $state(false);
  let finding = $state(false);
  let fq = $state("");
  let aq = $state("");
  let small = $state(false);
  let up = $state<Record<number, number>>({});
  let squeeze = $state(0);
  let toast = $state<{ m: string; act?: { label: string; run: () => void } } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let callInput = $state<HTMLInputElement>();
  let strip = $state<HTMLDivElement>();

  phone.settings = () => (sheet = "settings");
  const isStart = $derived(sim.page ? sim.page.kind === "newtab" : sim.url === "newtab");
  const bfm = $derived(sim.url.startsWith("about:browse") ? asked[sim.url] ?? decodeURIComponent(sim.url.split("q=")[1] ?? "") : null);
  const host = $derived(hostOf(sim.url));
  const art = $derived(sim.page && !isStart && bfm === null ? readerOf(sim.page.html) : null);
  const favs = $derived([...sim.bookmarks, ...TILES.filter(([u]) => !sim.bookmarks.some((b) => b.url === u)).map(([url, ru, en]) => ({ url, title: T(ru, en) }))].slice(0, 8));
  const s = $derived(q.trim());
  const ix = $derived(s.length > 1 ? searchIx(s, sim.lang, 4) : []);
  const open = $derived(s ? suggest(sim, s, 5, true).filter((x) => x.kind !== "search").slice(0, 2) : []);
  const recent = $derived([...sim.visits].reverse().filter((v) => v.url !== sim.url).slice(0, 4));
  const blocked = $derived(sim.visits.reduce((n, v) => n + trackersFor(v.url).length, 0));
  const title = (t: Tab) => { const u = t.h[t.i] ?? ""; return u.startsWith("about:browse") ? asked[u] ?? "Browse for Me" : t.page?.kind === "newtab" ? T("Поиск", "Search") : t.title || hostOf(u); };
  const prev = $derived(sim.tabs.find((t) => t.id === lastTab && t.id !== sim.tab?.id) ?? sim.tabs.find((t, i) => i !== sim.ti));

  $effect(() => { phone.tint = tabs || call || search || sheet ? (sim.dark || call ? "light" : null) : host === "penguin.ice" && !reader ? "light" : null; return () => { phone.tint = null; }; });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  let curId = -1;
  $effect(() => { const id = sim.tab?.id; if (id === undefined) return; untrack(() => { if (curId !== id) { if (curId >= 0) lastTab = curId; curId = id; } idle[id] = 0; }); });
  $effect(() => { sim.page; untrack(() => { reader = false; fold = null; small = false; }); });
  $effect(() => { if (search) setTimeout(() => { input?.focus(); input?.select(); }, 60); });
  $effect(() => { if (tabs) setTimeout(() => strip?.querySelector(".cur")?.scrollIntoView({ inline: "center", block: "nearest" }), 30); });

  function flash(m: string, act?: { label: string; run: () => void }) { toast = { m, act }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), act ? 4200 : 1900); }
  function openSearch(v = "") { tabs = false; sheet = null; call = false; finding = false; sim.find = null; q = v; search = true; }
  function land(u: string) { search = false; tabs = false; sheet = null; input?.blur(); if (isStart) sim.go(u); else sim.newTab(u); }
  function submit() { if (s) land(q); }
  function browse(v: string) {
    const t = v.trim();
    if (!t) return;
    const u = ("about:browse?q=" + encodeURIComponent(t)).toLowerCase();
    asked[u] = t; delete seen[u];
    call = false;
    land(u);
  }
  function openFind() { sheet = null; reader = false; finding = true; fq = ""; setTimeout(() => findInput?.focus(), 60); }
  function endFind() { finding = false; sim.find = null; }
  function summarise() {
    sheet = null;
    const d = readPage(sim.page, sim.url, sim.tab?.id);
    if (!ai || !d || bfm !== null) return;
    fold = respond("summary", [d], sim.lang, ["summary"]);
    sim.sound("whoosh");
  }
  function talk(v: string) { const t = v.trim(); if (!t) return; said = { q: t, a: answerIndex(t, sim.lang) }; callQ = ""; callInput?.blur(); }
  function back() { if (sim.canBack) sim.back(); else openSearch(); }

  // ---------- idle tabs ----------
  function skip(h: number) {
    const cur = sim.tab?.id;
    for (const t of sim.tabs) idle[t.id] = t.id === cur ? 0 : (idle[t.id] ?? 0) + h;
    const old = sim.tabs.filter((t) => t.id !== cur && idle[t.id] >= cfg.hours);
    for (const t of old) {
      const u = t.h[t.i];
      if (u !== "newtab") archive = [{ url: u, title: title(t), at: Date.now() }, ...archive.filter((x) => x.url !== u)];
      sim.closeTab(sim.tabs.findIndex((x) => x.id === t.id));
    }
    flash(old.length ? T(`В архив ушло вкладок: ${old.length}`, `${old.length} ${old.length === 1 ? "tab" : "tabs"} archived`) : T("Прошли сутки, архивировать нечего", "A day went by, nothing to archive"), old.length ? { label: T("Архив", "Archive"), run: () => (sheet = "archive") } : undefined);
  }
  const card = (t: Tab) => ({
    axis: "y" as const,
    move: (d: number) => (up[t.id] = Math.min(0, d)),
    end: (d: number, _a: "x" | "y", v: number) => { if (d < -90 || v < -0.6) { up[t.id] = -900; setTimeout(() => { sim.closeTab(sim.tabs.findIndex((x) => x.id === t.id)); delete up[t.id]; }, 200); } else up[t.id] = 0; },
  });
  // A flick up on the tab button swaps the two latest pages.
  const flick = { axis: "y" as const, end: (d: number) => { if (d < -20) swap(); } };
  function swap() { const i = sim.tabs.findIndex((t) => t.id === prev?.id); if (i >= 0) sim.switchTab(i); }

  // ---------- pinch: two fingers, or Ctrl and the wheel on a computer ----------
  const pts = new Map<number, [number, number]>();
  let d0 = 0, wheel = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function pd(e: PointerEvent) { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) d0 = dist(); }
  function pm(e: PointerEvent) { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && d0) { squeeze = Math.max(0, Math.min(1, 1 - dist() / d0)); if (squeeze > 0.45) { d0 = 0; pts.clear(); squeeze = 0; summarise(); } } }
  function pu(e: PointerEvent) { pts.delete(e.pointerId); d0 = 0; squeeze = 0; }
  function wh(e: WheelEvent) { if (!e.ctrlKey || !ai) return; e.preventDefault(); wheel = Math.max(0, wheel + e.deltaY); squeeze = Math.min(1, wheel / 160); if (wheel > 110) { wheel = 0; squeeze = 0; summarise(); } clearTimeout(wt); wt = setTimeout(() => { wheel = 0; squeeze = 0; }, 260); }
  let wt: ReturnType<typeof setTimeout> | undefined;
  const pinch = (n: HTMLElement) => { n.addEventListener("wheel", wh, { passive: false }); return { destroy: () => n.removeEventListener("wheel", wh) }; };

  const groups = $derived<PrefGroup[]>([
    { h: T("Какой это Arc Search", "Which Arc Search"), f: ai ? T("Январь 2024 года: приложение вышло, ИИ работает.", "January 2024: the app is out and its AI works.") : T("23 ноября 2026 года ИИ и синхронизацию отключили, остался обычный браузер.", "On 23 November 2026 the AI and sync were switched off; a plain browser is what remains."), rows: [{ k: "pick", label: T("Январь 2024", "January 2024"), on: ai, act: () => (cfg.era = 2024) }, { k: "pick", label: T("Декабрь 2026", "December 2026"), on: !ai, act: () => { cfg.era = 2026; fold = null; } }] },
    { h: T("Архивировать вкладки через", "Archive Inactive Tabs After"), rows: ([[12, T("12 часов", "12 hours")], [24, T("1 день", "1 day")], [72, T("3 дня", "3 days")], [168, T("7 дней", "7 days")], [720, T("30 дней", "30 days")]] as const).map(([h, label]) => ({ k: "pick" as const, label, on: cfg.hours === h, act: () => (cfg.hours = h) })) },
    { h: T("Блокировка", "Blocking"), f: T(`Остановлено трекеров: ${cfg.trackers ? blocked : 0}`, `Trackers stopped: ${cfg.trackers ? blocked : 0}`), rows: [{ k: "switch", label: T("Реклама", "Ads"), on: cfg.ads, set: (v) => (cfg.ads = v) }, { k: "switch", label: T("Трекеры", "Trackers"), on: cfg.trackers, set: (v) => (cfg.trackers = v) }, { k: "switch", label: T("Окна про cookie", "Cookie Banners"), on: cfg.cookies, set: (v) => (cfg.cookies = v) }] },
    { h: T("Данные", "Data"), rows: [{ k: "btn", label: T("Стереть всё", "Clear All Browsing Data"), danger: true, act: () => sim.confirm(T("Удалить вкладки, архив и историю? Выбрать что-то одно нельзя.", "Delete tabs, archive and history? There is no way to pick only some of it."), () => { archive = []; sim.visits = []; sim.closed = []; sheet = null; sim.tabs = []; sim.boot("newtab"); openSearch(); }, { title: T("Стереть всё?", "Clear everything?") }) }] },
  ]);
  const arch = $derived(archive.filter((x) => !aq || (x.title + x.url).toLowerCase().includes(aq.toLowerCase())));

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (sheet) sheet = null; else if (fold) fold = null; else if (call) call = false; else if (finding) endFind(); else if (reader) reader = false; else if (search && !isStart) search = false; else if (tabs) tabs = false; else return false;
      return true;
    }
    return shortcuts(sim, { focusUrl: () => openSearch(), find: openFind, extra: { "mod+t": () => openSearch(), "mod+shift+s": summarise } })(e);
  };
</script>

{#snippet thumb(t: Tab)}
  {#if t.h[t.i]?.startsWith("about:browse")}<span class="bt"><Icon name="sparkle" size="18px" /><b>{title(t)}</b></span>{:else}<IosThumb {sim} tab={t} accent="#3139fb" />{/if}
{/snippet}

<div class="as i26" class:dark={sim.dark}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="page" use:pinch onpointerdown={pd} onpointermove={pm} onpointerup={pu} onpointercancel={pu} style:transform={squeeze ? `scale(${1 - squeeze * 0.35})` : null} class:sq={squeeze > 0} class:folded={!!fold}>
    {#if isStart}
      <div class="home"><h1>Arc Search</h1><p>{ai ? T("Быстрее всего узнать то, что вы ищете.", "The fastest way to find what you are looking for.") : T("ИИ и вход отключены 23 ноября 2026 года. Искать и открывать страницы можно, как прежде.", "AI and sign-in were turned off on 23 November 2026. Searching and opening pages works as before.")}</p><button class="cta" onclick={() => openSearch()}><Icon name="magnifying-glass" size="20px" /> {T("Искать", "Search")}</button>
        <div class="rec">{#each sim.tabs.filter((t) => t.h[t.i] !== "newtab").slice(-2) as t (t.id)}<button onclick={() => sim.switchTab(sim.tabs.findIndex((x) => x.id === t.id))}><span class="rt">{@render thumb(t)}</span><small>{title(t)}</small></button>{/each}</div></div>
    {:else if bfm !== null}
      {#key sim.url + sim.tab?.id}<ArcBrowse {sim} q={bfm} fresh={!seen[sim.url]} onready={() => (seen[sim.url] = true)} onopen={(u) => sim.newTab(u)} onask={browse} />{/key}
    {:else if reader && art}
      <div class="rdw"><WkReader {sim} onexit={() => (reader = false)} /></div>
    {:else}
      <IosPage {sim} top="var(--ios-top)" bottom="calc(var(--ios-bottom) + 70px)" dark={sim.dark} ondir={(d) => (small = d)} />
    {/if}
  </div>
  {#if sim.tab?.busy && !isStart}<i class="prog" style:width="{sim.tab.progress * 100}%"></i>{/if}

  {#if fold}
    <div class="fold" role="dialog" aria-label={T("Краткое содержание", "Summary")}><div class="fc"><header><IosFav url={sim.url} size={30} /><b>{T("Коротко", "Summary")}</b><button onclick={() => (fold = null)} aria-label={T("Развернуть страницу", "Unfold the page")}><Icon name="arrows-out" size="20px" /></button></header><AiAnswer a={fold} sources={false} oncite={(c) => { fold = null; showCite(sim, c); }} onlink={(u) => { fold = null; sim.go(u); }} /></div></div>
  {/if}

  {#if finding}
    <form class="find i26-glass" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><input bind:this={findInput} bind:value={fq} oninput={() => sim.findIn(fq)} placeholder={T("Найти на странице", "Find on page")} autocomplete="off" spellcheck="false" /><small>{sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small><button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="19px" /></button><button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="19px" /></button><button type="button" onclick={endFind} aria-label={T("Закрыть поиск", "Close find")}><Icon name="x" size="19px" /></button></form>
  {:else if !search && !tabs && !call}
    <div class="bar" class:small>
      <button class="tb" use:drag={flick} use:hold={swap} onclick={() => (tabs = true)} aria-label={T("Вкладки", "Tabs") + ": " + sim.tabs.length} title={T("Смахните вверх, чтобы вернуться к прошлой вкладке", "Flick up to go to the previous tab")}><span class="st">{#if prev}<i class="b2">{@render thumb(prev)}</i>{/if}{#if sim.tab}<i>{@render thumb(sim.tab)}</i>{/if}</span></button>
      <button class="se" onclick={() => openSearch()} aria-label={T("Новый поиск", "New search")}><Icon name="magnifying-glass" size="25px" /></button>
      <button class="tb" onclick={() => (sheet = "page")} aria-label={T("Меню страницы", "Page menu")}><Icon name="caret-up" size="25px" /></button>
    </div>
  {/if}

  {#if search}
    <div class="srch" role="dialog" aria-label={T("Поиск", "Search")}>
      <div class="hd">{#if ai}<button onclick={() => { search = false; call = true; said = null; }}><Icon name="microphone" size="18px" /> {T("Позвонить Arc", "Call Arc")}</button>{:else}<span></span>{/if}<button onclick={() => (sheet = "settings")} aria-label={T("Настройки", "Settings")}><Icon name="gear" size="22px" /></button></div>
      <div class="ls">
        {#if s}
          {#each open as x (x.kind + x.url)}<div class="rw"><button class="g" onclick={() => { if (x.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === x.url); search = false; if (i >= 0) sim.switchTab(i); } else land(x.url); }}><IosFav url={x.url} size={30} /><span><b>{x.title}</b><small>{x.kind === "tab" ? T("Открытая вкладка", "Open tab") : hostOf(x.url)}</small></span></button></div>{/each}
          {#each [s, ...ix.map((d) => d.title.replace(/ \(.*/, "")).filter((t) => t.toLowerCase() !== s.toLowerCase())] as t, i (t + i)}<div class="rw"><button class="g" onclick={() => land("search.ice/?q=" + encodeURIComponent(t))}><span class="mi"><Icon name="magnifying-glass" size="18px" /></span><span>{t}</span></button>{#if ai}<button class="bm" onclick={() => browse(t)} aria-label={"Browse for Me: " + t}><Icon name="sparkle" size="16px" /> {T("Найди за меня", "Browse for Me")}</button>{/if}</div>{/each}
        {:else}
          {#if !ai}<p class="sun"><Icon name="info" size="18px" /> {T("Функции ИИ и вход отключены. Приложение осталось обычным браузером.", "AI features and sign-in are off. The app is a plain browser now.")}</p>{/if}
          {#if recent.length}<small class="rh">{T("Недавнее", "Recent")}</small>{#each recent as v (v.url)}<div class="rw"><button class="g" onclick={() => land(v.url)}><IosFav url={v.url} size={30} /><span><b>{v.title}</b></span></button><button class="rx" onclick={() => (sim.visits = sim.visits.filter((x) => x.url !== v.url))} aria-label={T("Забыть", "Forget") + ": " + v.title}><Icon name="x" size="16px" /></button></div>{/each}{/if}
          <div class="favs">{#each favs as f (f.url)}<button onclick={() => land(f.url)}><IosFav url={f.url} size={56} r={0.3} /><span>{f.title}</span></button>{/each}</div>
        {/if}
      </div>
      <form onsubmit={(e) => { e.preventDefault(); submit(); }} role="search"><label><Icon name="magnifying-glass" size="20px" /><input bind:this={input} bind:value={q} enterkeyhint="search" placeholder={T("Что ищем?", "Search or enter website")} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Запрос или адрес", "Search or address")} />{#if q}<button type="button" onclick={() => { q = ""; input?.focus(); }} aria-label={T("Стереть", "Clear text")}><Icon name="x-circle" size="21px" /></button>{/if}</label>{#if s && ai}<button type="button" class="big" onclick={() => browse(q)}><Icon name="sparkle" size="19px" /> {T("Найди за меня", "Browse for Me")}</button>{:else}<button type="button" class="cx" onclick={() => { search = false; input?.blur(); }} aria-label={T("Закрыть поиск", "Close search")}><Icon name="caret-down" size="22px" /></button>{/if}</form>
    </div>
  {/if}

  {#if tabs}
    <div class="sw" role="dialog" aria-label={T("Вкладки", "Tabs")}>
      <div class="strip" bind:this={strip}>{#each sim.tabs as t, i (t.id)}<div class="cd" class:cur={i === sim.ti} style:transform={up[t.id] ? `translateY(${up[t.id]}px)` : null} style:opacity={up[t.id] ? Math.max(0, 1 + up[t.id] / 500) : 1}><span class="ct"><IosFav url={t.h[t.i]} size={22} /><b>{title(t)}</b><button onclick={() => sim.closeTab(i)} aria-label={T("Закрыть", "Close tab") + ": " + title(t)}><Icon name="x" size="18px" /></button></span><button class="cp" use:drag={card(t)} onclick={() => { sim.switchTab(i); tabs = false; if (t.h[t.i] === "newtab") openSearch(); }} aria-label={title(t)}>{@render thumb(t)}</button></div>{/each}</div>
      <p>{T("Смахните карточку вверх, чтобы закрыть", "Swipe a card up to close it")}</p>
      <footer><button onclick={() => (sheet = "archive")} aria-label={T("Архив", "Archive")}><Icon name="archive" size="25px" /></button><button class="se" onclick={() => { if (!isStart) sim.newTab(); openSearch(); }} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="27px" /></button><button onclick={() => (tabs = false)} aria-label={T("Готово", "Done")}><Icon name="check" size="25px" /></button></footer>
    </div>
  {/if}

  {#if call}
    <div class="call" role="dialog" aria-label={T("Звонок Arc", "Call Arc")}>
      <div class="face" class:talk={!!said}><i></i><i></i><b></b></div>
      {#if said}<div class="cap"><p class="yq">{said.q}</p><AiAnswer a={said.a} sources={false} oncite={(c) => { call = false; land(c.url); }} onlink={(u) => { call = false; land(u); }} /><button class="rdm" onclick={() => said && browse(said.q)}><Icon name="sparkle" size="17px" /> {T("Собрать страницу", "Browse for Me")}</button></div>
      {:else}<h2>{T("Поднесите телефон к уху и спросите", "Hold the phone to your ear and ask")}</h2><p>{T("Микрофон здесь не нужен: вопрос можно написать, ответ появится титрами.", "No microphone here: type the question, the answer comes as captions.")}</p><div class="ex">{#each [T("Кто сделал Arc?", "Who made Arc?"), T("Что такое WebKit?", "What is WebKit?"), T("Чем известен Mosaic?", "What is Mosaic known for?")] as x (x)}<button onclick={() => talk(x)}>{x}</button>{/each}</div>{/if}
      <form onsubmit={(e) => { e.preventDefault(); talk(callQ); }}><input bind:this={callInput} bind:value={callQ} placeholder={T("Ваш вопрос", "Say it in text")} autocomplete="off" aria-label={T("Вопрос", "Question")} /><button type="button" class="end" onclick={() => { call = false; if (isStart) openSearch(); }} aria-label={T("Завершить звонок", "End call")}><Icon name="x" size="24px" /></button></form>
    </div>
  {/if}

  {#if sheet === "page"}
    <IosSheet label={T("Меню страницы", "Page menu")} title={bfm ?? (isStart ? "Arc Search" : host)} onclose={() => (sheet = null)}>
      {#if !isStart}
        <div class="ad"><IosFav url={sim.url} size={40} /><span><b>{bfm ?? sim.tab?.title}</b><small>{bfm !== null ? "Browse for Me" : sim.url}</small></span>{#if bfm === null}<button class:on={sim.isBookmarked()} onclick={() => { const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Убрано из избранного", "Removed from Favorites") : T("В избранном", "Added to Favorites")); }} aria-label={T("В избранное", "Favorite")} aria-pressed={sim.isBookmarked()}><Icon name="star" size="23px" /></button>{/if}</div>
      {/if}
      {#if ai && !isStart && bfm === null}<button class="sumb" onclick={summarise}><Icon name="arrows-in" size="20px" /> {T("Сжать страницу до главного", "Pinch to Summarize")}</button>{/if}
      <div class="i26-list">
        <button class="i26-row" onclick={() => { sheet = null; back(); }}><span class="grow">{sim.canBack ? T("Назад", "Back") : T("К поиску", "Back to search")}</span><Icon name="arrow-left" size="22px" /></button>
        {#if sim.canFwd}<button class="i26-row" onclick={() => { sheet = null; sim.fwd(); }}><span class="grow">{T("Вперёд", "Forward")}</span><Icon name="arrow-right" size="22px" /></button>{/if}
        {#if !isStart && bfm === null}
          <button class="i26-row" disabled={!art} class:off={!art} onclick={() => { sheet = null; reader = !reader; }}><span class="grow">{reader ? T("Выйти из режима чтения", "Exit Reader Mode") : T("Режим чтения", "Reader Mode")}</span><Icon name="book-open-text" size="22px" /></button>
          <button class="i26-row" onclick={openFind}><span class="grow">{T("Найти на странице", "Find on Page")}</span><Icon name="magnifying-glass" size="22px" /></button>
          <button class="i26-row" onclick={() => { copyText("http://" + sim.url); sheet = null; flash(T("Ссылка скопирована", "Link copied")); }}><span class="grow">{T("Скопировать ссылку", "Copy Link")}</span><Icon name="link" size="22px" /></button>
          <button class="i26-row" onclick={() => (sheet = "share")}><span class="grow">{T("Поделиться", "Share")}</span><Icon name="export" size="22px" /></button>
        {/if}
        {#if !isStart}<button class="i26-row" onclick={() => { sheet = null; if (bfm !== null) delete seen[sim.url]; sim.reload(); }}><span class="grow">{T("Обновить", "Reload")}</span><Icon name="arrow-clockwise" size="22px" /></button>{/if}
      </div>
      <div class="i26-list">{#if ai}<button class="i26-row" onclick={() => { sheet = null; call = true; said = null; }}><span class="grow">{T("Позвонить Arc", "Call Arc")}</span><Icon name="microphone" size="22px" /></button>{/if}<button class="i26-row" onclick={() => (sheet = "archive")}><span class="grow">{T("Архив вкладок", "Archived Tabs")}</span><Icon name="archive" size="22px" /></button><button class="i26-row" onclick={() => (sheet = "settings")}><span class="grow">{T("Настройки", "Settings")}</span><Icon name="gear" size="22px" /></button></div>
    </IosSheet>
  {:else if sheet === "share"}<IosShare {sim} onclose={() => (sheet = null)} {flash} onfind={openFind} />
  {:else if sheet === "settings"}<IosSheet full title={T("Настройки", "Settings")} onclose={() => (sheet = null)}><IosPrefs {groups} /></IosSheet>
  {:else if sheet === "archive"}
    <IosSheet full title={T("Архив", "Archive")} onclose={() => (sheet = null)}>
      <label class="aq"><Icon name="magnifying-glass" size="17px" /><input bind:value={aq} placeholder={T("Поиск в архиве", "Search the archive")} autocomplete="off" spellcheck="false" /></label>
      {#if arch.length}<div class="i26-list">{#each arch as x (x.url)}<div class="i26-row ar"><button class="g" onclick={() => { archive = archive.filter((y) => y.url !== x.url); land(x.url); }}><IosFav url={x.url} size={32} /><span><b>{x.title}</b><small>{new Date(x.at).toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long" })}</small></span></button><button class="ax" onclick={() => (archive = archive.filter((y) => y.url !== x.url))} aria-label={T("Удалить", "Delete") + ": " + x.title}><Icon name="x" size="17px" /></button></div>{/each}</div>{:else}<p class="i26-f ce">{aq ? T("Ничего не нашлось", "Nothing found") : T("Архив пуст", "The archive is empty")}</p>{/if}
      <div class="i26-list"><button class="i26-row blue" onclick={() => skip(24)}><span class="grow">{T("Перемотать на сутки вперёд", "Skip ahead one day")}</span><Icon name="skip-forward" size="22px" /></button></div>
      <p class="i26-f">{T("Вкладки, которые не открывали дольше срока из настроек, уходят сюда сами. Перемотка показывает это сразу.", "Tabs left alone longer than the time set in Settings move here by themselves. Skipping a day shows it at once.")}</p>
    </IosSheet>
  {/if}
  {#if toast}<div class="toast" role="status"><span>{toast.m}</span>{#if toast.act}<button onclick={() => { const a = toast?.act; toast = null; a?.run(); }}>{toast.act.label}</button>{/if}</div>{/if}
  <IosAlert {sim} />
</div>

<style>
  .as { --c-blue: #3139fb; --a-bg: #fbfaff; --a-card: #fff; --a-tool: #f3f1fb; --a-grad: linear-gradient(165deg, #ffe4ee, #e7e0ff 52%, #d6e6ff); position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--a-tool); } .as.dark { --c-blue: #9aa0ff; --a-bg: #15141f; --a-card: #23222f; --a-tool: #2a2938; --a-grad: linear-gradient(165deg, #35202f, #221f45 52%, #16243e); }
  .page { position: absolute; inset: 0; overflow: hidden; background: var(--a-bg); transition: transform .25s, border-radius .25s, filter .25s; } .page.sq { border-radius: 40px; transition: none; } .page.folded { transform: scale(.82) translateY(-6%); border-radius: 44px; filter: blur(7px) brightness(.8); }
  .prog { position: absolute; z-index: 6; top: 0; left: 0; height: 3px; background: linear-gradient(90deg, #ff5f8f, #3139fb); transition: width .12s; }
  .home { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding: calc(var(--ios-top) + 60px) 24px 0; background: var(--a-grad); text-align: center; } .home h1 { margin: 0 0 8px; font: 750 40px/1 var(--ios-font); letter-spacing: -.04em; } .home p { margin: 0 12px 22px; color: var(--c-ink2); } .cta { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 28px; border: 0; border-radius: 99px; background: #3139fb; color: #fff !important; font-weight: 600 !important; } .rec { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; width: 100%; margin-top: 46px; } .rec button { min-width: 0; padding: 0; border: 0; background: none; } .rt { display: block; height: 220px; border-radius: 26px; overflow: hidden; box-shadow: 0 10px 30px rgba(40, 30, 110, .18); } .rec small { display: block; margin-top: 8px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bt { width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; padding: 10px; background: var(--a-grad); color: var(--c-ink); overflow: hidden; } .bt b { max-width: 100%; font-size: 17px; line-height: 1.15; overflow-wrap: anywhere; }
  .rdw { position: absolute; inset: 0; } .rdw :global(.rd-scroll) { padding: calc(var(--ios-top) + 58px) 22px calc(var(--ios-bottom) + 90px) !important; scrollbar-width: none; } .rdw :global(.rd-tools) { top: calc(var(--ios-top) + 4px); } .rdw :global(.rd-b) { width: 44px; height: 44px; border-radius: 50%; } .rdw :global(.rd-fmt) { top: 52px; border-radius: 24px; padding: 14px; } .rdw :global(.rd-fonts button), .rdw :global(.rd-sz button) { min-height: 42px; }
  .bar { position: absolute; z-index: 10; left: 50%; bottom: var(--ios-bottom); transform: translateX(-50%); display: flex; align-items: center; justify-content: space-between; width: 236px; height: 60px; padding: 0 8px; border-radius: 99px; background: color-mix(in srgb, var(--a-tool) 90%, transparent); backdrop-filter: blur(20px) saturate(1.6); box-shadow: 0 8px 28px rgba(40, 30, 110, .22), inset 0 0 0 .5px rgba(255, 255, 255, .5); transition: transform .25s, opacity .25s; } .bar.small { transform: translateX(-50%) translateY(6px) scale(.86); opacity: .92; } .dark .bar { box-shadow: 0 8px 28px rgba(0, 0, 0, .5), inset 0 0 0 .5px rgba(255, 255, 255, .14); }
  .tb { width: 56px; height: 56px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .se { width: 50px; height: 50px; padding: 0; border: 0; border-radius: 50%; background: #3139fb; color: #fff !important; display: grid; place-items: center; box-shadow: 0 4px 14px rgba(49, 57, 251, .4); }
  .st { position: relative; width: 36px; height: 40px; } .st i { position: absolute; right: 0; bottom: 0; width: 27px; height: 36px; border-radius: 7px; overflow: hidden; box-shadow: 0 0 0 1.5px var(--a-card), 0 2px 6px rgba(0, 0, 0, .25); } .st .b2 { right: auto; left: 0; bottom: 3px; transform: rotate(-9deg); opacity: .8; } .st .bt { padding: 0; } .st .bt b { display: none; }
  .srch { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; padding: calc(var(--ios-top) - 2px) 0 max(calc(var(--kb) + 10px), calc(var(--ios-bottom) + 6px)); background: var(--a-grad); transition: padding .28s cubic-bezier(.2, .9, .25, 1); animation: f .16s; } @keyframes f { from { opacity: 0; } } .hd { flex: none; display: flex; justify-content: space-between; padding: 0 14px; } .hd button { display: flex; align-items: center; justify-content: center; gap: 7px; min-width: 46px; height: 46px; padding: 0 14px; border: 0; border-radius: 99px; background: rgba(255, 255, 255, .5); font-size: 15px !important; font-weight: 600 !important; } .dark .hd button { background: rgba(255, 255, 255, .12); }
  .ls { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; display: flex; flex-direction: column; justify-content: flex-end; padding: 10px 14px; gap: 6px; } .ls > :first-child { margin-top: auto; } .rw { display: flex; align-items: center; flex: none; border-radius: 20px; background: rgba(255, 255, 255, .55); } .dark .rw { background: rgba(255, 255, 255, .09); } .g { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 4px 12px; border: 0; background: none; text-align: left; } .g span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .g b { display: block; font-weight: 600; font-size: 16px; overflow: hidden; text-overflow: ellipsis; } .g small { display: block; font-size: 13px; color: var(--c-ink2); } .mi { width: 30px; display: grid; place-items: center; flex: none; color: var(--c-ink2); }
  .rh { flex: none; padding: 0 8px; font-size: 13px; font-weight: 600; color: var(--c-ink2); } .rx { flex: none; width: 46px; height: 46px; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; }
  .bm { flex: none; display: flex; align-items: center; gap: 5px; min-height: 42px; margin-right: 5px; padding: 0 12px; border: 0; border-radius: 99px; background: #fff; color: #3139fb !important; font-size: 13px !important; font-weight: 600 !important; } .dark .bm { background: #3b3a55; color: #c9ccff !important; } .favs { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 6px; padding: 4px 4px 8px; } .favs button { min-width: 0; display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; } .favs button:active { opacity: .6; } .favs span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sun { display: flex; gap: 10px; margin: auto 4px 12px; padding: 14px 16px; border-radius: 20px; background: rgba(255, 255, 255, .55); font-size: 14px; } .dark .sun { background: rgba(255, 255, 255, .1); }
  .srch form { flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px; } .srch label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 6px 0 18px; border-radius: 99px; background: var(--a-card); box-shadow: 0 6px 22px rgba(49, 57, 251, .16); } .srch input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font-size: 18px; outline: 0 !important; } .srch label button, .cx { width: 42px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; } .cx { width: 52px; height: 56px; border-radius: 99px; background: rgba(255, 255, 255, .5); } .dark .cx { background: rgba(255, 255, 255, .12); } .big { display: flex; align-items: center; gap: 6px; height: 56px; padding: 0 16px; border: 0; border-radius: 99px; background: #3139fb; color: #fff !important; font-size: 15px !important; font-weight: 600 !important; white-space: nowrap; }
  .sw { position: absolute; inset: 0; z-index: 18; display: flex; flex-direction: column; padding: calc(var(--ios-top) + 8px) 0 calc(var(--ios-bottom) + 2px); background: var(--a-grad); animation: f .18s; } .strip { flex: 1; min-height: 0; display: flex; gap: 16px; padding: 6px 17% 10px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; } .cd { flex: 0 0 100%; min-width: 0; display: flex; flex-direction: column; scroll-snap-align: center; transition: transform .2s, opacity .2s; } .ct { flex: none; display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 0 0 8px; } .ct b { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ct button { width: 44px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .cp { flex: 1; min-height: 0; padding: 0; border: 0; border-radius: 34px; overflow: hidden; box-shadow: 0 18px 44px rgba(40, 30, 110, .26); } .sw p { flex: none; margin: 4px 0 10px; text-align: center; font-size: 13px; color: var(--c-ink2); }
  .sw footer { flex: none; display: flex; align-items: center; justify-content: space-around; padding: 0 40px; } .sw footer button:not(.se) { width: 52px; height: 52px; padding: 0; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .5); display: grid; place-items: center; } .dark .sw footer button:not(.se) { background: rgba(255, 255, 255, .12); }
  .call { position: absolute; inset: 0; z-index: 22; display: flex; flex-direction: column; align-items: center; padding: calc(var(--ios-top) + 16px) 20px max(calc(var(--kb) + 10px), calc(var(--ios-bottom) + 8px)); background: linear-gradient(165deg, #2c1a5e, #3139fb 55%, #ff5f8f); color: #fff; --c-blue: #ffd7e4; text-align: center; animation: f .2s; } .face { position: relative; flex: none; width: 132px; height: 132px; margin: 10px 0 16px; border-radius: 50%; background: #ffe26b; animation: bob 2.4s infinite ease-in-out; } @keyframes bob { 50% { transform: translateY(-8px); } } .face i { position: absolute; top: 46px; left: 40px; width: 12px; height: 20px; border-radius: 9px; background: #2c1a5e; } .face i + i { left: 80px; } .face b { position: absolute; left: 42px; top: 78px; width: 48px; height: 24px; border-radius: 0 0 40px 40px; background: #2c1a5e; } .face.talk b { animation: tk .36s infinite alternate; } @keyframes tk { to { height: 10px; } }
  .call h2 { margin: 0 0 8px; font: 700 25px/1.18 var(--ios-font); letter-spacing: -.02em; } .call > p { margin: 0 10px 18px; opacity: .8; font-size: 15px; } .ex { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .ex button, .rdm { min-height: 44px; padding: 0 16px; border: 0; border-radius: 99px; background: rgba(255, 255, 255, .2); color: #fff !important; font-size: 15px !important; } .cap { flex: 1; min-height: 0; width: 100%; overflow: auto; scrollbar-width: none; text-align: left; font-size: 17px; --ai-ink: #fff; --ai-acc: #ffd7e4; --ai-chip: rgba(255, 255, 255, .22); --ai-muted: rgba(255, 255, 255, .7); --ai-line: rgba(255, 255, 255, .25); --ai-card: rgba(255, 255, 255, .12); } .yq { margin: 0 0 12px; font: 700 22px/1.2 var(--ios-font); } .rdm { display: flex; align-items: center; gap: 8px; margin: 14px 0; } .call form { margin-top: auto; width: 100%; display: flex; gap: 10px; padding-top: 12px; } .call input { flex: 1; min-width: 0; height: 56px; padding: 0 22px; border: 0; border-radius: 99px; background: rgba(255, 255, 255, .2); color: #fff; outline: 0 !important; } .call input::placeholder { color: rgba(255, 255, 255, .7); } .end { flex: none; width: 56px; height: 56px; padding: 0; border: 0; border-radius: 50%; background: #ff383c; color: #fff !important; display: grid; place-items: center; }
  .fold { position: absolute; inset: 0; z-index: 12; display: flex; align-items: center; padding: calc(var(--ios-top) + 10px) 18px calc(var(--ios-bottom) + 76px); animation: f .2s; } .fc { width: 100%; max-height: 100%; overflow: auto; scrollbar-width: none; padding: 16px 18px; border-radius: 30px; background: var(--a-card); box-shadow: 0 30px 70px rgba(30, 20, 90, .4); font-size: 16px; --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-muted: var(--c-ink2); animation: fo .4s cubic-bezier(.2, 1.1, .4, 1); } @keyframes fo { from { transform: scaleY(.12); } } .fc header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; } .fc header b { flex: 1; font-size: 19px; } .fc header button { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--a-tool); display: grid; place-items: center; }
  .find { position: absolute; z-index: 14; left: 12px; right: 12px; bottom: max(calc(var(--kb) + 10px), var(--ios-bottom)); display: flex; align-items: center; height: 52px; padding: 0 4px 0 18px; border-radius: 99px; background: var(--g-solid); } .find input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; outline: 0 !important; } .find small { color: var(--c-ink2); } .find button { width: 42px; height: 46px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .find button:disabled { color: var(--c-ink3); }
  .ad { display: flex; align-items: center; gap: 12px; margin: 0 16px 14px; } .ad span { flex: 1; min-width: 0; } .ad b, .ad small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ad b { font-size: 16px; font-weight: 600; } .ad small { font-size: 13px; color: var(--c-ink2); } .ad button { width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: var(--c-cell); display: grid; place-items: center; } .ad button.on { background: #ffcc3d; color: #5a3d00; } .sumb { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 32px); min-height: 54px; margin: 0 16px 14px; border: 0; border-radius: 99px; background: linear-gradient(100deg, #ff5f8f, #7a5bff 60%, #3139fb); color: #fff !important; font-weight: 600 !important; } .off { color: var(--c-ink3) !important; }
  .aq { display: flex; align-items: center; gap: 8px; height: 44px; margin: 0 16px 14px; padding: 0 14px; border-radius: 99px; background: var(--c-fill); color: var(--c-ink2); } .aq input { flex: 1; min-width: 0; border: 0; background: none; color: var(--c-ink); outline: 0 !important; font-size: 16px; } .ar { padding: 0; } .ax { width: 48px; height: 48px; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; } .ce { margin: 40px 0; text-align: center; }
  .toast { position: absolute; z-index: 80; left: 50%; bottom: calc(var(--ios-bottom) + 76px); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; min-height: 46px; max-width: 90%; padding: 2px 20px; border-radius: 99px; background: #1b1a2b; color: #fff; font-size: 15px; white-space: nowrap; animation: up .25s; } @keyframes up { from { transform: translate(-50%, 20px); opacity: 0; } } .toast button { min-height: 44px; border: 0; background: none; color: #b9bdff !important; font-weight: 600 !important; } .dark .toast { background: #3b3a55; }
</style>
