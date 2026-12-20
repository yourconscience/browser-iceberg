<!--
  Chrome on the iPhone. Two toolbars exist side by side in December 2026 and both are here: the new
  one (back and forward by the address, "Ask Gemini", New Tab, All Tabs below) and the classic
  five-button one, switched on the chrome://flags page. The address bar sits at the top or the bottom;
  the tab grid has Incognito, tabs and groups; the three-dot menu opens as a sheet.
  Ask Gemini answers honestly: it quotes the open page and the .ice index, no model involved.
-->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { hostOf, suggest, shortcuts, trackersFor, copyText, TILES } from "$sim/skins/webkit/wk.svelte";
  import { readPage, respond, searchIx, type Answer } from "$sim/skins/ai/shared/brain";
  import { showCite } from "$sim/skins/ai/shared/util";
  import AiAnswer from "$sim/skins/ai/shared/AiAnswer.svelte";
  import { phoneOf, TabSets, seedBehind, drag, hold } from "./parts/phone.svelte";
  import IosPage from "./parts/IosPage.svelte";
  import IosDeck from "./parts/IosDeck.svelte";
  import IosSheet from "./parts/IosSheet.svelte";
  import IosMenu, { type IosItem } from "./parts/IosMenu.svelte";
  import IosAlert from "./parts/IosAlert.svelte";
  import IosShare from "./parts/IosShare.svelte";
  import IosMarks, { type ReadItem } from "./parts/IosMarks.svelte";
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
  const sets = new TabSets(sim, "Incognito");
  // svelte-ignore state_referenced_locally
  onDestroy(seedBehind(sim, ["wiki.ice/chrome-ios", "penguin.ice/"]));

  interface Cfg { bar: "top" | "bottom"; next: "default" | "enabled" | "disabled"; bg: string; discover: boolean; tiles: boolean; desktop: string[]; hide: string[] }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ bar: "top", next: "default", bg: "", discover: true, tiles: true, desktop: [], hide: [], ...sim.getState<Partial<Cfg>>("cfg", {}) });
  // svelte-ignore state_referenced_locally
  let reading = $state<ReadItem[]>(sim.getState<ReadItem[]>("reading", []));
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  $effect(() => sim.setState("reading", $state.snapshot(reading)));
  /** The flag takes effect after a relaunch, as in the real browser. */
  // svelte-ignore state_referenced_locally
  let next = $state(cfg.next !== "disabled");

  type Sheet = "menu" | "share" | "marks" | "reading" | "history" | "recent" | "site" | "settings" | "ntp" | "gemini" | "voice";
  let sheet = $state<Sheet | null>(null);
  let menu = $state<"addr" | "back" | "fwd" | "plus" | "edit" | "tabs" | number | null>(null);
  let grid = $state<"tabs" | "groups" | null>(null);
  let select = $state<number[] | null>(null);
  let gq = $state("");
  let editing = $state(false);
  let q = $state("");
  let finding = $state(false);
  let fq = $state("");
  let min = $state(false);
  let toast = $state<{ m: string; act?: { label: string; run: () => void } } | null>(null);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findInput = $state<HTMLInputElement>();
  let askQ = $state("");
  let chat = $state<{ q: string; a: Answer }[]>([]);
  let chatEl = $state<HTMLDivElement>();
  let vq = $state("");
  let deck = $state<ReturnType<typeof IosDeck>>();

  phone.settings = () => (sheet = "settings");
  const isStart = $derived(sim.page ? sim.page.kind === "newtab" : sim.url === "newtab");
  const isFlags = $derived(sim.url === "about:flags");
  const priv = $derived(sets.priv);
  const dark = $derived(sim.dark || priv);
  const host = $derived(isFlags ? "chrome://flags" : hostOf(sim.url));
  const bottom = $derived(cfg.bar === "bottom");
  const desktop = $derived(cfg.desktop.includes(host));
  const folded = $derived(min && !isStart && !editing && !finding);
  const sugs = $derived(q.trim() ? suggest(sim, q, 6, true) : []);
  const ix = $derived(q.trim().length > 1 ? searchIx(q, sim.lang, 5).filter((d) => !sugs.some((s) => s.url === d.url)).slice(0, 4) : []);
  const tiles = $derived([...[...sim.visits].reverse().filter((v, i, a) => a.findIndex((x) => hostOf(x.url) === hostOf(v.url)) === i && v.url !== "about:flags"), ...TILES.map(([url, ru, en]) => ({ url, title: T(ru, en) }))].filter((x, i, a) => a.findIndex((y) => hostOf(y.url) === hostOf(x.url)) === i).slice(0, 4));
  const BGS: [string, string, string][] = [["", "#eef1f8", "#1b1c1f"], ["blue", "#d7e6ff", "#16243c"], ["green", "#d8f0dc", "#16291c"], ["rose", "#ffe0e6", "#33191f"], ["sand", "#fbebcf", "#2d2415"], ["violet", "#e9e0ff", "#231a3a"]];
  const bg = $derived((BGS.find((x) => x[0] === cfg.bg) ?? BGS[0])[dark ? 2 : 1]);
  // The feed: articles of the encyclopedia, a different hand every time the feed is refreshed.
  let deal = $state(0);
  const feed = $derived.by(() => { const l = BROWSERS.filter((x) => !cfg.hide.includes(x.id) && x[sim.lang].s[0]?.length > 60); return Array.from({ length: 8 }, (_, i) => l[(deal * 8 + i * 7 + 3) % l.length]).filter((x, i, a) => x && a.indexOf(x) === i); });

  $effect(() => { phone.tint = dark ? "light" : null; return () => { phone.tint = null; }; });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  $effect(() => { sim.page; untrack(() => { min = false; }); });

  function flash(m: string, act?: { label: string; run: () => void }) { toast = { m, act }; clearTimeout(toastT); toastT = setTimeout(() => (toast = null), act ? 4200 : 1900); }
  function edit() { menu = null; sheet = null; q = isStart ? "" : isFlags ? "chrome://flags" : sim.displayUrl(true); editing = true; setTimeout(() => { input?.focus(); input?.select(); }, 30); }
  function done() { editing = false; input?.blur(); }
  function go(u: string) { done(); sheet = null; const s = u.trim(); if (!s) return; sim.go(/^chrome:\/\/flags/i.test(s) ? "about:flags" : /^chrome:\/\//i.test(s) ? "about:version" : s); }
  function openFind() { sheet = null; finding = true; fq = ""; setTimeout(() => findInput?.focus(), 60); }
  function endFind() { finding = false; sim.find = null; }
  function bookmark() { const was = sim.isBookmarked(); sim.toggleBookmark(); flash(was ? T("Закладка удалена", "Bookmark removed") : T("Закладка сохранена", "Bookmark saved"), was ? undefined : { label: T("Показать", "View"), run: () => (sheet = "marks") }); }
  function read() { if (!reading.some((r) => r.url === sim.url)) reading = [{ url: sim.url, title: sim.tab?.title ?? sim.url, at: Date.now(), read: false }, ...reading]; flash(T("Добавлено в список для чтения", "Added to Reading List"), { label: T("Показать", "View"), run: () => (sheet = "reading") }); }
  function ask(s: string) {
    const t = s.trim();
    if (!t) return;
    const d = readPage(sim.page, sim.url, sim.tab?.id);
    chat = [...chat, { q: t, a: respond(t, d ? [d] : [], sim.lang) }];
    askQ = "";
    setTimeout(() => chatEl?.lastElementChild?.scrollIntoView({ block: "start", behavior: "smooth" }), 40);
  }
  function relaunch() { next = cfg.next !== "disabled"; const u = sim.url; sim.stop(); flash(T("Chrome перезапущен", "Chrome relaunched")); if (u) sim.reload(); }
  const swipe = { move: (d: number, a: "x" | "y") => { if (a === "x") deck?.move(d); }, end: (d: number, a: "x" | "y", v: number) => { if (a === "x") deck?.end(d, v); else if (Math.abs(d) > 30) grid = "tabs"; } };
  const title = (t: Tab) => (t.page?.kind === "newtab" ? T("Новая вкладка", "New Tab") : t.h[t.i] === "about:flags" ? "Experiments" : t.title || hostOf(t.h[t.i] ?? ""));
  const count = $derived(sim.tabs.length > 99 ? ":)" : String(sim.tabs.length));

  // ---------- menus ----------
  const jump = (dir: -1 | 1): IosItem[] => {
    const t = sim.tab;
    if (!t) return [];
    const l = t.h.map((u, i) => ({ u, i })).filter(({ i }) => (dir < 0 ? i < t.i : i > t.i));
    if (dir < 0) l.reverse();
    return l.slice(0, 8).map(({ u, i }) => ({ label: u === "newtab" ? T("Новая вкладка", "New Tab") : sim.visits.find((v) => v.url === u)?.title ?? u, icon: "clock", act: () => { t.i = i; sim.load(); } }));
  };
  const addrMenu = $derived<IosItem[]>([
    { label: T("Копировать ссылку", "Copy Link"), icon: "link", disabled: isStart, act: () => { copyText("http://" + sim.url); flash(T("Ссылка скопирована", "Link copied")); } },
    { label: bottom ? T("Адресная строка вверху", "Move Address Bar to Top") : T("Адресная строка внизу", "Move Address Bar to Bottom"), icon: bottom ? "arrow-up" : "arrow-down", act: () => (cfg.bar = bottom ? "top" : "bottom") },
    { label: "", row: [{ label: T("Предыдущая вкладка", "Previous Tab"), icon: "caret-left", disabled: sim.ti === 0, act: () => deck?.slide(1) }, { label: T("Следующая вкладка", "Next Tab"), icon: "caret-right", disabled: sim.ti >= sim.tabs.length - 1, act: () => deck?.slide(-1) }] },
  ]);
  const plusMenu = $derived<IosItem[]>([
    { label: T("Новая вкладка", "New Tab"), icon: "plus", act: () => { sets.toMain(); sim.newTab(); } },
    { label: T("Новая вкладка инкогнито", "New Incognito Tab"), icon: "detective", act: incognito },
    { label: T("Новый поиск", "New Search"), icon: "magnifying-glass", act: () => { sim.newTab(); edit(); } },
    { label: T("Голосовой поиск", "Voice Search"), icon: "microphone", act: () => (sheet = "voice") },
  ]);
  function incognito() { if (priv) sim.newTab(); else { const had = sets.tabsOf(1).length; sets.toPrivate(); if (had) sim.newTab(); } grid = null; }
  function newGroup(urls: string[]) { sim.prompt(T("Название группы", "Group name"), "", (v) => { const c = ["#1a73e8", "#d93025", "#188038", "#f9ab00", "#a142f4"]; sets.addGroup(v || T("Без названия", "Untitled"), urls, c[sets.groups.length % c.length]); grid = "groups"; select = null; }, { title: T("Новая группа вкладок", "New Tab Group") }); }
  const cardMenu = (i: number): IosItem[] => {
    const t = sim.tabs[i];
    if (!t) return [];
    const u = t.h[t.i];
    return [
      { label: T("Поделиться", "Share"), icon: "export", disabled: u === "newtab", act: () => { grid = null; sim.switchTab(i); sheet = "share"; } },
      { label: T("Добавить в новую группу", "Add Tab to New Group"), icon: "squares-four", act: () => newGroup(u === "newtab" ? [] : [u]) },
      ...sets.groups.map(({ s, i: j }) => ({ label: T("В группу: ", "Add to: ") + s.name, icon: "squares-four", act: () => { sets.move(i, j); flash(T("Вкладка в группе", "Tab added to group")); } })),
      { label: T("Выбрать вкладки", "Select Tabs"), icon: "check-circle", act: () => (select = [t.id]) },
      { label: "", sep: true },
      { label: T("Закрыть другие вкладки", "Close Other Tabs"), icon: "x-square", danger: true, disabled: sim.tabs.length < 2, act: () => { for (let j = sim.tabs.length - 1; j >= 0; j--) if (sim.tabs[j].id !== t.id) sim.closeTab(j); } },
      { label: T("Закрыть вкладку", "Close Tab"), icon: "x", danger: true, act: () => sim.closeTab(i) },
    ];
  };
  const editMenu = $derived<IosItem[]>([
    { label: T("Выбрать вкладки", "Select Tabs"), icon: "check-circle", act: () => (select = []) },
    { label: T("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { label: T("Закрыть все вкладки", "Close All Tabs"), icon: "x", danger: true, act: () => { const n = sim.tabs.length; for (let i = 0; i < n; i++) sim.closeTab(0); flash(T(`Закрыто вкладок: ${n}`, `${n} tabs closed`)); } },
  ]);
  const DEST = $derived<[string, string, string, () => void][]>([
    ["star", T("Закладки", "Bookmarks"), "#1a73e8", () => (sheet = "marks")],
    ["clock-counter-clockwise", T("История", "History"), "#188038", () => (sheet = "history")],
    ["list-bullets", T("Список для чтения", "Reading List"), "#d93025", () => (sheet = "reading")],
    ["desktop", T("Недавние вкладки", "Recent Tabs"), "#a142f4", () => (sheet = "recent")],
    ...(isStart || isFlags ? [] : [["info", T("Сведения о сайте", "Site Information"), "#e37400", () => (sheet = "site")] as [string, string, string, () => void]]),
    ["gear", T("Настройки", "Settings"), "#5f6368", () => (sheet = "settings")],
  ]);
  const dis = $derived(isStart || isFlags);
  const LIST = $derived<[string, string, () => void, boolean?][][]>([
    [
      sim.tab?.busy ? ["x", T("Остановить", "Stop"), () => { sheet = null; sim.stop(); }] : ["arrow-clockwise", T("Обновить", "Reload"), () => { sheet = null; sim.reload(); }],
      ["plus-circle", T("Новая вкладка", "New Tab"), () => { sheet = null; sets.toMain(); sim.newTab(); }],
      ["detective", T("Новая вкладка инкогнито", "New Incognito Tab"), () => { sheet = null; incognito(); }],
    ],
    [
      ["star", sim.isBookmarked() ? T("Удалить закладку", "Remove Bookmark") : T("Добавить в закладки", "Add to Bookmarks"), () => { sheet = null; bookmark(); }, dis],
      ["list-bullets", T("Добавить в список для чтения", "Add to Reading List"), () => { sheet = null; read(); }, dis],
    ],
    [
      ["translate", sim.pageLang ? T("Показать оригинал", "Show Original") : T("Перевести на английский", "Translate to Russian"), () => { sheet = null; sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru"); }, dis],
      [desktop ? "device-mobile" : "desktop", desktop ? T("Мобильная версия", "Request Mobile Site") : T("Версия для ПК", "Request Desktop Site"), () => { sheet = null; cfg.desktop = desktop ? cfg.desktop.filter((h) => h !== host) : [...cfg.desktop, host]; }, dis],
      ["magnifying-glass", T("Найти на странице", "Find in Page"), openFind, dis],
    ],
    [["export", T("Поделиться", "Share"), () => (sheet = "share"), dis]],
  ]);
  const prefs = $derived<PrefGroup[]>([
    { h: T("Адресная строка", "Address Bar"), rows: (["top", "bottom"] as const).map((k) => ({ k: "pick", label: k === "top" ? T("Вверху", "Top") : T("Внизу", "Bottom"), on: cfg.bar === k, act: () => (cfg.bar = k) })) },
    { h: T("Поисковая система", "Search Engine"), rows: [{ k: "val", label: T("По умолчанию", "Default"), value: T("Ледоруб", "Icepick") }] },
    { h: T("Новая вкладка", "New Tab Page"), rows: [{ k: "switch", label: T("Частые сайты", "Most Visited Sites"), on: cfg.tiles, set: (v) => (cfg.tiles = v) }, { k: "switch", label: T("Рекомендации", "Discover"), on: cfg.discover, set: (v) => (cfg.discover = v) }] },
    { h: T("Содержание", "Content Settings"), rows: [{ k: "switch", label: T("Показывать картинки", "Show Images"), on: sim.caps.img === 1, set: (v) => sim.setCap("img", v) }] },
    { h: T("Экспериментальные функции", "Experiments"), f: T("Переключателя новой панели в настройках нет: она включается и выключается на странице флагов.", "There is no switch for the new toolbar in Settings: it lives on the flags page."), rows: [{ k: "btn", label: "chrome://flags", icon: "wrench", act: () => { sheet = null; sim.go("about:flags"); } }] },
    { h: T("Данные браузера", "Privacy and Security"), rows: [{ k: "btn", label: T("Удалить данные браузера...", "Delete Browsing Data..."), danger: true, disabled: !sim.visits.length, act: () => sim.confirm(T("История и недавно закрытые вкладки будут удалены.", "Browsing history and recently closed tabs will be deleted."), () => { sim.visits = []; sim.closed = []; flash(T("Данные удалены", "Browsing data deleted")); }, { title: T("Удалить данные?", "Delete browsing data?") }) }] },
  ]);
  // "From your computer": what the desktop Chrome of this site has bookmarked.
  const synced = $derived.by(() => { sheet; try { const r = JSON.parse(localStorage.getItem("sim.chrome.bookmarks") ?? "null"); if (Array.isArray(r) && r.length) return r.slice(0, 5) as { url: string; title: string }[]; } catch { /* ignore */ } return TILES.slice(0, 3).map(([url, ru, en]) => ({ url, title: T(ru, en) })); });
  const PHRASES = $derived([T("новости", "news"), T("кто сделал Chrome", "who made Chrome"), "Netscape", T("древо браузеров", "family tree")]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (menu !== null) menu = null; else if (editing) done(); else if (finding) endFind(); else if (sheet) sheet = null; else if (select) select = null; else if (grid) grid = null; else return false;
      return true;
    }
    return shortcuts(sim, { focusUrl: edit, find: openFind, extra: { "mod+shift+n": incognito, "mod+d": () => { if (!dis) bookmark(); } } })(e);
  };
</script>

{#snippet omni()}
  <div class="omni" class:folded use:drag={swipe}>
    {#if !folded && !dis}<button class="o-i" onclick={() => (sheet = "site")} aria-label={T("Сведения о сайте", "Site information")}><Icon name="sliders-horizontal" size="18px" /></button>{/if}
    <button class="o-t" use:hold={() => (menu = "addr")} onclick={() => (folded ? (min = false) : edit())} aria-label={isStart ? T("Введите запрос или URL", "Search or type URL") : T("Адрес", "Address") + ": " + host}>{#if isStart}<span>{T("Введите запрос или URL", "Search or type URL")}</span>{:else}{host}{/if}</button>
    {#if !folded && !dis}
      {#if sim.tab?.busy}<button class="o-i" onclick={() => sim.stop()} aria-label={T("Остановить", "Stop")}><Icon name="x" size="18px" /></button>
      {:else if next}<button class="o-i" onclick={() => sim.reload()} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="18px" /></button>
      {:else}<button class="o-i" onclick={() => (sheet = "share")} aria-label={T("Поделиться", "Share")}><Icon name="export" size="19px" /></button>{/if}
    {/if}
  </div>
{/snippet}
{#snippet nav()}
  <button class="tb" use:hold={() => (menu = "back")} onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><Icon name="arrow-left" size="23px" /></button>
  <button class="tb" use:hold={() => (menu = "fwd")} onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><Icon name="arrow-right" size="23px" /></button>
{/snippet}
{#snippet dots()}<button class="tb" onclick={() => (sheet = "menu")} aria-label={T("Меню", "Menu")}><Icon name="dots-three" size="26px" /></button>{/snippet}
{#snippet tabsBtn()}<button class="tb" use:hold={() => (menu = "tabs")} onclick={() => (grid = "tabs")} aria-label={T("Все вкладки", "All tabs") + ": " + count}><span class="sq">{count}</span></button>{/snippet}

<div class="cr i26" class:dark class:priv style:--ntp={bg}>
  <div class="top" class:folded class:bare={bottom}>
    {#if !bottom}
      <div class="trow">{#if next && !folded}{@render nav()}{/if}{@render omni()}{#if next && !folded}{@render dots()}{/if}</div>
    {/if}
    {#if sim.tab?.busy}<i class="prog" style:width="{sim.tab.progress * 100}%"></i>{/if}
  </div>
  <div class="mid">
    <IosDeck {sim} {dark} bind:this={deck}>
      {#if isFlags}
        <div class="flags">
          <h1>{T("Эксперименты", "Experiments")}</h1>
          <p class="warn"><b>{T("ОСТОРОЖНО, ЭКСПЕРИМЕНТАЛЬНЫЕ ФУНКЦИИ!", "WARNING: EXPERIMENTAL FEATURES AHEAD!")}</b> {T("Изменения вступят в силу после перезапуска.", "Your changes take effect the next time you relaunch Chrome.")}</p>
          <div class="fl"><b>Chrome Next IA</b><p>{T("Новая нижняя панель из трёх кнопок, назад и вперёд рядом с адресом.", "The new three-button bottom bar, with back and forward next to the address.")}</p><code>#chrome-next-ia</code>
            <select bind:value={cfg.next} aria-label="Chrome Next IA"><option value="default">Default</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></div>
          <div class="fl"><b>Bottom omnibox</b><p>{T("Адресная строка над нижней панелью.", "The address bar above the bottom toolbar.")}</p><code>#bottom-omnibox</code>
            <select value={cfg.bar === "bottom" ? "enabled" : "disabled"} onchange={(e) => (cfg.bar = e.currentTarget.value === "enabled" ? "bottom" : "top")} aria-label="Bottom omnibox"><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></div>
          {#if next !== (cfg.next !== "disabled")}<div class="rel"><span>{T("Нужен перезапуск", "Relaunch to apply")}</span><button onclick={relaunch}>{T("Перезапустить", "Relaunch")}</button></div>{/if}
        </div>
      {:else if isStart && priv}
        <div class="ntp inc"><Icon name="detective" size="64px" /><h1>{T("Вы в режиме инкогнито", "You've gone Incognito")}</h1><p>{T("Другие люди, у которых есть доступ к этому телефону, не увидят, что вы делали. Загрузки, закладки и список для чтения сохранятся.", "Others who use this device won't see your activity, so you can browse more privately. Bookmarks and reading list items will be saved.")}</p><button class="sbox" onclick={edit}><Icon name="magnifying-glass" size="20px" /><span>{T("Введите запрос или URL", "Search or type URL")}</span></button><button class="lv" onclick={() => sets.toMain()}>{T("Выйти из инкогнито", "Leave Incognito")}</button></div>
      {:else if isStart}
        <div class="ntp">
          <div class="lg">{#each T("Ледоруб", "Icepick") as c, i (i)}<span style:color={["#1a73e8", "#d93025", "#f29900", "#1a73e8", "#188038", "#d93025", "#1a73e8"][i % 7]}>{c}</span>{/each}</div>
          <div class="sbox"><button class="s" onclick={edit}><Icon name="magnifying-glass" size="20px" /><span>{T("Введите запрос или URL", "Search or type URL")}</span></button><button onclick={() => (sheet = "voice")} aria-label={T("Голосовой поиск", "Voice search")}><Icon name="microphone" size="21px" /></button><button onclick={incognito} aria-label={T("Вкладка инкогнито", "Incognito tab")}><Icon name="detective" size="22px" /></button></div>
          {#if cfg.tiles}<div class="tiles">{#each tiles as t (t.url)}<button onclick={() => sim.go(t.url)}><span class="tr"><IosFav url={t.url} size={30} /></span><span>{t.title}</span></button>{/each}</div>{/if}
          <div class="dest">{#each DEST.slice(0, 4) as [ic, label, c, act] (ic)}<button onclick={act}><span style:--c={c}><Icon name={ic} size="22px" /></span>{label}</button>{/each}</div>
          {#if sim.closed.length}{@const c = sim.closed[sim.closed.length - 1]}<button class="res" onclick={() => { sim.closed = sim.closed.slice(0, -1); sim.go(c.h[c.i]); }}><IosFav url={c.h[c.i]} size={42} /><span><small>{T("Продолжить с этой вкладки", "Continue with this tab")}</small><b>{c.h[c.i] === "newtab" ? T("Новая вкладка", "New Tab") : c.h[c.i]}</b></span></button>{/if}
          {#if cfg.discover}
            <div class="dh"><b>{T("Рекомендации", "Discover")}</b><button onclick={() => deal++} aria-label={T("Обновить ленту", "Refresh feed")}><Icon name="arrow-clockwise" size="19px" /></button></div>
            {#each feed as f, i (f.id)}
              <article class:big={i % 3 === 0}><button class="ar" onclick={() => sim.go("wiki.ice/" + f.id)}><span class="pic" style:background={f.mk[0]} style:color={f.mk[1]}>{f.mk[2]}</span><span class="tx"><b>{nameOf(f, sim.lang)}: {f[sim.lang].h}</b><small><IosFav url="wiki.ice/" size={15} /> {T("Энциклопедия", "Encyclopedia")} · {f.born}</small></span></button><button class="nx" onclick={() => { cfg.hide = [...cfg.hide, f.id]; flash(T("Показываем реже", "You'll see less like this"), { label: T("Отменить", "Undo"), run: () => (cfg.hide = cfg.hide.filter((h) => h !== f.id)) }); }} aria-label={T("Не интересует", "Not interested") + ": " + nameOf(f, sim.lang)}><Icon name="x" size="17px" /></button></article>
            {/each}
          {/if}
          <button class="cust" onclick={() => (sheet = "ntp")}><Icon name="pencil-simple" size="18px" /> {T("Настроить", "Customize")}</button>
        </div>
      {:else}
        <IosPage {sim} top="0px" bottom="16px" {desktop} dark={sim.dark} ondir={(d) => (min = d)} />
      {/if}
    </IosDeck>
  </div>
  <div class="bot">
    {#if finding}
      <form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><label><Icon name="magnifying-glass" size="18px" /><input bind:this={findInput} bind:value={fq} oninput={() => sim.findIn(fq)} placeholder={T("Найти на странице", "Find in page")} autocomplete="off" spellcheck="false" /><small>{sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small></label><button type="button" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="caret-up" size="20px" /></button><button type="button" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="caret-down" size="20px" /></button><button type="button" class="ok" onclick={endFind}>{T("Готово", "Done")}</button></form>
    {:else}
      {#if bottom}<div class="trow b">{#if next && !folded}{@render nav()}{/if}{@render omni()}{#if next && !folded}{@render dots()}{/if}</div>{/if}
      {#if next}
        <div class="bar3"><button class="gem" onclick={() => (sheet = "gemini")}><Icon name="sparkle" size="20px" /> {T("Спросить Gemini", "Ask Gemini")}</button><button class="new" use:hold={() => (menu = "plus")} onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="24px" /></button><span class="r">{@render tabsBtn()}</span></div>
      {:else}
        <div class="bar5">{@render nav()}<button class="new" use:hold={() => (menu = "plus")} onclick={() => sim.newTab()} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="24px" /></button>{@render tabsBtn()}{@render dots()}</div>
      {/if}
    {/if}
  </div>

  {#if editing}
    <div class="sug" class:low={bottom}>
      <form onsubmit={(e) => { e.preventDefault(); go(q); }} role="search"><label><Icon name="magnifying-glass" size="19px" /><input bind:this={input} bind:value={q} inputmode="url" enterkeyhint="go" placeholder={T("Введите запрос или URL", "Search or type URL")} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Адрес", "Address")} />{#if q}<button type="button" onclick={() => { q = ""; input?.focus(); }} aria-label={T("Стереть", "Clear text")}><Icon name="x-circle" size="20px" /></button>{/if}</label><button type="button" class="ok" onclick={done}>{T("Отмена", "Cancel")}</button></form>
      <div class="sl">
        {#if !isStart && !q.trim()}<p>{T("Начните вводить запрос", "Start typing to search")}</p>{/if}
        {#each sugs as s (s.kind + s.url)}
          <div><button class="g" onclick={() => { if (s.kind === "tab") { const i = sim.tabs.findIndex((t) => t.h[t.i] === s.url); done(); if (i >= 0) sim.switchTab(i); } else go(s.url); }}><span class="si"><Icon name={s.kind === "search" ? "magnifying-glass" : s.kind === "bm" ? "star" : s.kind === "tab" ? "browsers" : "clock-counter-clockwise"} size="19px" /></span><span class="gt">{s.title}<small>{s.kind === "search" ? T("Поиск: Ледоруб", "Icepick Search") : s.kind === "tab" ? T("Перейти на эту вкладку", "Switch to this tab") : s.url}</small></span></button><button class="rf" onclick={() => { q = s.kind === "search" ? s.title + " " : s.url; input?.focus(); }} aria-label={T("Вставить в строку", "Edit query") + ": " + s.title}><Icon name="arrow-up" size="18px" /></button></div>
        {/each}
        {#each ix as d (d.url)}<div><button class="g" onclick={() => go(d.url)}><IosFav url={d.url} size={34} round /><span class="gt">{d.title}<small>{d.lead}</small></span></button></div>{/each}
        {#if !q.trim()}{#each [...sim.visits].reverse().slice(0, 5) as v (v.url)}<div><button class="g" onclick={() => go(v.url)}><span class="si"><Icon name="clock-counter-clockwise" size="19px" /></span><span class="gt">{v.title}<small>{v.url}</small></span></button></div>{/each}{#each TILES.slice(0, 6) as [u, ru, en] (u)}{#if !sim.visits.some((v) => v.url === u)}<div><button class="g" onclick={() => go(u)}><IosFav url={u} size={34} round /><span class="gt">{T(ru, en)}<small>{u}</small></span></button></div>{/if}{/each}{/if}
      </div>
      <div class="acc">{#each [":", "-", "/", ".ice", "chrome://"] as k (k)}<button onpointerdown={(e) => e.preventDefault()} onclick={() => { const el = input; if (!el) return; el.focus(); el.setRangeText(k, el.selectionStart ?? q.length, el.selectionEnd ?? q.length, "end"); q = el.value; }}>{k}</button>{/each}<button onpointerdown={(e) => e.preventDefault()} onclick={() => { done(); sheet = "voice"; }} aria-label={T("Голосовой поиск", "Voice search")}><Icon name="microphone" size="20px" /></button></div>
    </div>
  {/if}

  {#if grid}
    <div class="grid" role="dialog" aria-label={T("Все вкладки", "Tab grid")}>
      <header>
        <div class="seg i26-glass" role="tablist"><button role="tab" aria-selected={priv && grid === "tabs"} onclick={() => { sets.toPrivate(); grid = "tabs"; }} aria-label={T("Вкладки инкогнито", "Incognito tabs")}><Icon name="detective" size="21px" /></button><button role="tab" aria-selected={!priv && grid === "tabs"} onclick={() => { if (priv) sets.toMain(); grid = "tabs"; }} aria-label={T("Открытые вкладки", "Open tabs")}><span class="sq">{sets.tabsOf(sets.set.kind === "group" ? sets.cur : 0).length}</span></button><button role="tab" aria-selected={grid === "groups"} onclick={() => { if (priv) sets.toMain(); grid = "groups"; }} aria-label={T("Группы вкладок", "Tab groups")}><Icon name="squares-four" size="21px" /></button></div>
      </header>
      <div class="gs">
        {#if grid === "groups"}
          {#each sets.groups as { s, i } (i)}{@const ts = sets.tabsOf(i)}<div class="grp"><button class="go" onclick={() => { sets.to(i); grid = "tabs"; }}><i style:background={s.color}></i><span><b>{s.name}</b><small>{T("Вкладок: ", "Tabs: ")}{ts.length}{sets.cur === i ? T(" · открыта", " · open") : ""}</small></span><span class="fs">{#each ts.slice(0, 4) as t (t.id)}<IosFav url={t.h[t.i]} size={24} />{/each}</span></button><button class="gx" onclick={() => sets.removeGroup(i)} aria-label={T("Удалить группу", "Delete group") + ": " + s.name}><Icon name="trash" size="19px" /></button></div>
          {:else}<div class="none"><Icon name="squares-four" size="50px" /><b>{T("Групп пока нет", "No tab groups yet")}</b><span>{T("Создайте группу, чтобы держать вкладки по темам.", "Create a group to keep related tabs together.")}</span></div>{/each}
          <button class="mk" onclick={() => newGroup([])}><Icon name="plus" size="19px" /> {T("Создать группу", "Create New Group")}</button>
        {:else}
          <label class="gq"><Icon name="magnifying-glass" size="18px" /><input bind:value={gq} placeholder={T("Поиск вкладок", "Search your tabs")} autocomplete="off" spellcheck="false" /></label>
          {#if sets.set.kind === "group"}<div class="gh"><i style:background={sets.set.color}></i><b>{sets.set.name}</b><button onclick={() => sets.toMain()}>{T("Все вкладки", "All tabs")}</button></div>{/if}
          <div class="cards">{#each sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => !gq || (title(t) + t.h[t.i]).toLowerCase().includes(gq.toLowerCase())) as { t, i } (t.id)}
            <div class="cd" class:on={i === sim.ti && !select} class:sel={select?.includes(t.id)}><div class="ct"><IosFav url={t.h[t.i]} size={18} /><b>{title(t)}</b>{#if !select}<button onclick={() => { sim.closeTab(i); flash(T("Вкладка закрыта", "Tab closed"), { label: T("Отменить", "Undo"), run: () => sim.reopenClosed() }); }} aria-label={T("Закрыть вкладку", "Close tab") + ": " + title(t)}><Icon name="x" size="16px" /></button>{:else}<span class="ckb">{#if select.includes(t.id)}<Icon name="check" size="14px" />{/if}</span>{/if}</div><button class="pv" use:hold={() => (menu = i)} onclick={() => { if (select) select = select.includes(t.id) ? select.filter((x) => x !== t.id) : [...select, t.id]; else { sim.switchTab(i); grid = null; } }} aria-label={title(t)}><IosThumb {sim} tab={t} {dark} accent="#1a73e8" /></button></div>
          {/each}</div>
        {/if}
      </div>
      <footer>
        {#if select}
          <button class="txb i26-glass" disabled={!select.length} onclick={() => { const ids = select ?? []; for (const id of ids) sim.closeTab(sim.tabs.findIndex((t) => t.id === id)); flash(T(`Закрыто вкладок: ${ids.length}`, `${ids.length} tabs closed`)); select = null; }}>{T("Закрыть", "Close")}</button>
          <button class="txb i26-glass" disabled={!select.length} onclick={() => newGroup(sim.tabs.filter((t) => select?.includes(t.id) && t.h[t.i] !== "newtab").map((t) => t.h[t.i]))}>{T("В группу", "Add to Group")}</button>
          <button class="txb i26-glass" onclick={() => (select = null)}>{T("Отмена", "Cancel")}</button>
        {:else}
          <button class="txb i26-glass" onclick={() => (menu = "edit")}>{T("Править", "Edit")}</button>
          <button class="add" onclick={() => { if (grid === "groups") sets.toMain(); sim.newTab(); grid = null; }} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="27px" /></button>
          <button class="txb i26-glass" onclick={() => (grid = null)}>{T("Готово", "Done")}</button>
        {/if}
      </footer>
    </div>
  {/if}

  {#if menu === "addr"}<IosMenu items={addrMenu} at={bottom ? "bottom:calc(var(--ios-bottom) + 116px);left:50px" : "top:calc(var(--ios-top) + 54px);left:50px"} origin={bottom ? "bottom" : "top"} width={290} onclose={() => (menu = null)} />
  {:else if menu === "plus"}<IosMenu items={plusMenu} at="bottom:calc(var(--ios-bottom) + 62px);left:60px" origin="bottom" width={280} onclose={() => (menu = null)} />
  {:else if menu === "tabs"}<IosMenu items={[{ label: T("Новая вкладка", "New Tab"), icon: "plus", act: () => sim.newTab() }, { label: T("Новая вкладка инкогнито", "New Incognito Tab"), icon: "detective", act: incognito }, { label: T("Закрыть вкладку", "Close This Tab"), icon: "x", danger: true, act: () => sim.closeTab() }]} at="bottom:calc(var(--ios-bottom) + 62px);right:14px" width={280} onclose={() => (menu = null)} />
  {:else if menu === "edit"}<IosMenu items={editMenu} at="bottom:calc(var(--ios-bottom) + 62px);left:16px" origin="bottom left" width={280} onclose={() => (menu = null)} />
  {:else if menu === "back" || menu === "fwd"}<IosMenu items={jump(menu === "back" ? -1 : 1)} at={next && !bottom ? "top:calc(var(--ios-top) + 54px);left:10px" : "bottom:calc(var(--ios-bottom) + 62px);left:10px"} origin={next && !bottom ? "top left" : "bottom left"} width={300} onclose={() => (menu = null)} />
  {:else if typeof menu === "number"}<IosMenu items={cardMenu(menu)} at="top:26%;left:56px" origin="center" width={290} onclose={() => (menu = null)} />{/if}

  {#if sheet === "menu"}
    <IosSheet label={T("Меню", "Menu")} title="Chrome" onclose={() => (sheet = null)}>
      <div class="car">{#each DEST as [ic, label, c, act] (ic)}<button onclick={act}><span style:--c={c}><Icon name={ic} size="24px" /></span>{label}</button>{/each}</div>
      {#each LIST as g, i (i)}<div class="i26-list tight">{#each g as [ic, label, act, off] (label)}<button class="i26-row" onclick={act} disabled={off} class:off><span class="grow">{label}</span><Icon name={ic} size="22px" /></button>{/each}</div>{/each}
    </IosSheet>
  {:else if sheet === "share"}<IosShare {sim} onclose={() => (sheet = null)} {flash} onfind={openFind} extra={[{ label: T("Добавить в список для чтения", "Add to Reading List"), icon: "list-bullets", act: () => { sheet = null; read(); } }]} />
  {:else if sheet === "marks"}<IosMarks {sim} view="marks" views={["marks"]} title={T("Закладки", "Bookmarks")} {reading} onread={(r) => (reading = r)} onopen={go} onclose={() => (sheet = null)} />
  {:else if sheet === "reading"}<IosMarks {sim} view="reading" views={["reading"]} {reading} onread={(r) => (reading = r)} onopen={go} onclose={() => (sheet = null)} />
  {:else if sheet === "history"}<IosMarks {sim} view="history" views={["history"]} {reading} onread={(r) => (reading = r)} onopen={go} onclose={() => (sheet = null)} />
  {:else if sheet === "recent"}
    <IosSheet full title={T("Недавние вкладки", "Recent Tabs")} onclose={() => (sheet = null)}>
      <p class="i26-h">{T("Недавно закрытые", "Recently Closed")}</p>
      <div class="i26-list">{#each [...sim.closed].reverse().slice(0, 6) as c (c)}<button class="i26-row" onclick={() => { sim.closed = sim.closed.filter((x) => x !== c); sheet = null; sim.newTab(c.h[c.i]); }}><IosFav url={c.h[c.i]} size={30} /><span class="grow">{c.h[c.i] === "newtab" ? T("Новая вкладка", "New Tab") : c.h[c.i]}</span></button>{/each}<button class="i26-row blue" onclick={() => (sheet = "history")}><span class="grow">{T("Показать всю историю", "Show Full History")}</span></button></div>
      <p class="i26-h"><Icon name="desktop" size="15px" /> {T("Chrome на компьютере", "Chrome on the computer")}</p>
      <div class="i26-list">{#each synced as s (s.url)}<button class="i26-row" onclick={() => { sheet = null; sim.newTab(s.url); }}><IosFav url={s.url} size={30} /><span class="grow">{s.title}<small>{s.url}</small></span></button>{/each}</div>
    </IosSheet>
  {:else if sheet === "site"}
    <IosSheet title={T("Сведения о сайте", "Site Information")} onclose={() => (sheet = null)}>
      <div class="i26-list"><div class="i26-row"><IosFav url={sim.url} size={34} /><span class="grow">{host}<small>{sim.tab?.title}</small></span></div><div class="i26-row"><span class="grow">{T("Сторонние трекеры на странице", "Third-party trackers on this page")}</span><span class="val">{trackersFor(sim.url).length}</span></div><div class="i26-row"><span class="grow">{T("Посещений в этом браузере", "In this browser's history")}</span><span class="val">{sim.visits.filter((v) => hostOf(v.url) === host).length}</span></div></div>
      <IosPrefs groups={[{ h: T("Разрешения", "Permissions"), rows: [{ k: "switch", label: T("Картинки", "Images"), on: sim.caps.img === 1, set: (v) => sim.setCap("img", v) }, { k: "switch", label: "JavaScript", on: sim.caps.js === 1, set: (v) => sim.setCap("js", v) }] }, { rows: [{ k: "btn", label: T("Удалить данные сайта", "Delete this site's history"), danger: true, act: () => { sim.visits = sim.visits.filter((v) => hostOf(v.url) !== host); flash(T("Данные сайта удалены", "Site data deleted")); } }] }]} />
    </IosSheet>
  {:else if sheet === "settings"}<IosSheet full title={T("Настройки", "Settings")} onclose={() => (sheet = null)}><IosPrefs groups={prefs} /></IosSheet>
  {:else if sheet === "ntp"}
    <IosSheet title={T("Настроить новую вкладку", "Customize New Tab Page")} onclose={() => (sheet = null)}>
      <div class="bgs">{#each BGS as x (x[0])}<button style:background={x[dark ? 2 : 1]} class:on={cfg.bg === x[0]} onclick={() => (cfg.bg = x[0])} aria-label={x[0] || "default"} aria-pressed={cfg.bg === x[0]}></button>{/each}</div>
      <IosPrefs groups={[{ rows: [{ k: "switch", label: T("Частые сайты", "Most Visited Sites"), on: cfg.tiles, set: (v) => (cfg.tiles = v) }, { k: "switch", label: T("Рекомендации", "Discover"), on: cfg.discover, set: (v) => (cfg.discover = v) }, { k: "btn", label: T("Вернуть скрытые статьи", "Restore Hidden Stories"), disabled: !cfg.hide.length, act: () => (cfg.hide = []) }] }]} />
    </IosSheet>
  {:else if sheet === "voice"}
    <IosSheet title={T("Говорите", "Speak now")} onclose={() => (sheet = null)}>
      <div class="vo"><span class="mic"><Icon name="microphone" size="36px" /></span><p>{T("Микрофон не включается: произнесённую фразу здесь заменяет нажатие или текст.", "The microphone stays off: tap or type what you would have said.")}</p><div>{#each PHRASES as p (p)}<button onclick={() => { sheet = null; sim.go(p); }}>“{p}”</button>{/each}</div><form onsubmit={(e) => { e.preventDefault(); if (vq.trim()) { sheet = null; sim.go("search.ice/?q=" + encodeURIComponent(vq.trim())); vq = ""; } }}><input bind:value={vq} placeholder={T("Или напишите", "Or type it")} autocomplete="off" /><button aria-label={T("Искать", "Search")}><Icon name="arrow-right" size="20px" /></button></form></div>
    </IosSheet>
  {:else if sheet === "gemini"}
    <IosSheet full title="Gemini" onclose={() => (sheet = null)}>
      <div class="gm" bind:this={chatEl}>
        {#if !chat.length}<div class="hi"><Icon name="sparkle" size="34px" /><h2>{T("О чём спросить эту страницу?", "What would you like to know?")}</h2><p>{isStart ? T("Отвечаю цитатами из сети .ice.", "Answers are quoted from the .ice web.") : T("Отвечаю цитатами из открытой страницы: ", "Answers are quoted from the open page: ") + (sim.tab?.title ?? "")}</p></div>{/if}
        {#each chat as c, i (i)}<div class="tn"><p class="me">{c.q}</p><AiAnswer a={c.a} oncite={(x) => { sheet = null; showCite(sim, x); }} onlink={go} onfollow={ask} /></div>{/each}
      </div>
      {#snippet foot()}
        <div class="qs">{#each isStart || isFlags ? [T("Что такое Blink?", "What is Blink?"), T("Сравни Chrome и Safari", "Compare Chrome and Safari")] : [T("Перескажи страницу", "Summarise this page"), T("Какие тут ссылки?", "List the links"), T("Структура страницы", "Outline this page")] as s (s)}<button onclick={() => ask(s)}>{s}</button>{/each}</div>
        <form class="gf" onsubmit={(e) => { e.preventDefault(); ask(askQ); }}><input bind:value={askQ} placeholder={T("Спросить Gemini", "Ask Gemini")} autocomplete="off" aria-label={T("Вопрос", "Question")} /><button disabled={!askQ.trim()} aria-label={T("Отправить", "Send")}><Icon name="arrow-up" size="20px" /></button></form>
      {/snippet}
    </IosSheet>
  {/if}
  {#if toast}<div class="toast" role="status"><span>{toast.m}</span>{#if toast.act}<button onclick={() => { const a = toast?.act; toast = null; a?.run(); }}>{toast.act.label}</button>{/if}</div>{/if}
  <IosAlert {sim} />
</div>

<style>
  .cr { --c-blue: #0b57d0; --cr-bar: #fff; --cr-pill: #e9eef6; --cr-card: #fff; position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; background: var(--cr-bar); }
  .cr.dark { --c-blue: #a8c7fa; --cr-bar: #1f1f1f; --cr-pill: #33353a; --cr-card: #2b2c30; } .cr.dark :global(.i26-blue), .cr.dark .ok { color: #062e6f !important; }
  .top { position: relative; z-index: 5; flex: none; padding: calc(var(--ios-top) - 4px) 8px 6px; background: var(--cr-bar); } .top.bare { padding-bottom: 0; } .top.folded { padding-bottom: 2px; }
  .trow { display: flex; align-items: center; gap: 2px; min-height: 48px; } .folded .trow, .trow:has(.folded) { min-height: 24px; justify-content: center; } .trow.b { padding: 6px 8px 0; }
  .omni { flex: 1; min-width: 0; display: flex; align-items: center; height: 44px; margin: 0 4px; border-radius: 99px; background: var(--cr-pill); overflow: hidden; transition: height .2s; } .omni.folded { flex: none; height: 24px; background: none; }
  .omni button { border: 0; background: none; padding: 0; } .o-i { flex: none; width: 42px; height: 44px; display: grid; place-items: center; color: var(--c-ink2) !important; } .o-t { flex: 1; min-width: 0; height: 100%; padding: 0 12px !important; text-align: center; font-size: 16px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .folded .o-t { font-size: 13px !important; color: var(--c-ink2) !important; } .o-t span { color: var(--c-ink2); }
  .prog { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--c-blue); transition: width .12s; }
  .tb { flex: none; width: 44px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .tb:disabled { color: var(--c-ink3) !important; }
  .sq { min-width: 23px; height: 23px; padding: 0 3px; border: 2px solid currentColor; border-radius: 6px; display: grid; place-items: center; font: 700 12px/1 var(--ios-font); }
  .mid { position: relative; flex: 1; min-height: 0; }
  .bot { position: relative; z-index: 5; flex: none; padding-bottom: calc(var(--ios-bottom) - 4px); background: var(--cr-bar); box-shadow: 0 -.5px 0 var(--c-sep); }
  .bar3 { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; padding: 8px 14px 2px; } .bar3 .r { justify-self: end; }
  .gem { justify-self: start; display: flex; align-items: center; gap: 6px; height: 44px; padding: 0 14px 0 11px; border: 0; border-radius: 99px; background: linear-gradient(100deg, #d3e3fd, #eadcff 70%, #ffdfe6); color: #0b2a5c !important; font-size: 14px !important; font-weight: 600 !important; white-space: nowrap; }
  .new { width: 62px; height: 44px; padding: 0; border: 0; border-radius: 99px; background: var(--cr-pill); display: grid; place-items: center; } .bar5 { display: flex; align-items: center; justify-content: space-between; padding: 6px 18px 2px; }
  .ntp { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; padding: 34px 16px 26px; background: var(--ntp); } .lg { text-align: center; font: 700 50px/1 "Onest", var(--ios-font); letter-spacing: -.05em; margin: 8px 0 26px; }
  .sbox { width: 100%; display: flex; align-items: center; height: 58px; padding: 0 8px; border: 0; border-radius: 99px; background: var(--cr-card); box-shadow: 0 2px 10px rgba(20, 40, 90, .08); } .sbox button { width: 44px; height: 48px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .sbox .s { flex: 1; display: flex; justify-content: flex-start; gap: 12px; padding-left: 12px; color: var(--c-ink2); }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 18px; } .tiles button { display: grid; justify-items: center; gap: 8px; min-width: 0; padding: 12px 4px; border: 0; background: none; font-size: 12px; } .tiles button > span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tr { width: 58px; height: 58px; border-radius: 50%; background: var(--cr-card); display: grid; place-items: center; }
  .dest, .car { display: flex; gap: 6px; } .dest { justify-content: space-between; margin-top: 8px; } .dest button, .car button { flex: 1 1 0; min-width: 74px; display: grid; justify-items: center; align-content: start; gap: 7px; padding: 6px 0; border: 0; background: none; font-size: 12px; line-height: 1.15; text-align: center; } .dest span, .car span { width: 52px; height: 52px; border-radius: 17px; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 16%, var(--cr-card)); color: var(--c); } .dark .dest span, .dark .car span { color: color-mix(in srgb, var(--c) 45%, #fff); }
  .car { overflow-x: auto; scrollbar-width: none; padding: 0 12px 16px; } .car button { flex: 0 0 76px; } .tight { margin-bottom: 12px; } .off { color: var(--c-ink3) !important; }
  .res { width: 100%; display: flex; align-items: center; gap: 14px; margin-top: 16px; padding: 14px; border: 0; border-radius: 24px; background: var(--cr-card); text-align: left; } .res span { min-width: 0; } .res small, .res b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .res small { font-size: 13px; color: var(--c-ink2); } .res b { font-weight: 600; font-size: 15px; }
  .dh { display: flex; align-items: center; justify-content: space-between; margin: 20px 6px 6px; font-size: 18px; } .dh button { width: 44px; height: 44px; border: 0; background: none; display: grid; place-items: center; }
  article { position: relative; margin-bottom: 10px; border-radius: 24px; background: var(--cr-card); overflow: hidden; } .ar { width: 100%; display: flex; flex-direction: row-reverse; gap: 14px; padding: 14px; border: 0; background: none; text-align: left; } .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; padding-right: 0; } .tx b { font-weight: 600; font-size: 16px; line-height: 1.28; } .tx small { display: flex; align-items: center; gap: 6px; color: var(--c-ink2); font-size: 13px; } .pic { flex: none; width: 92px; height: 92px; border-radius: 16px; display: grid; place-items: center; font: 800 32px/1 var(--ios-font); } .big .ar { flex-direction: column; padding: 0 0 14px; } .big .pic { width: 100%; height: 168px; border-radius: 0; font-size: 60px; } .big .tx { padding: 0 16px; } .nx { position: absolute; right: 4px; bottom: 2px; width: 44px; height: 44px; border: 0; background: none; display: grid; place-items: center; color: var(--c-ink2) !important; }
  .cust { display: flex; align-items: center; gap: 8px; margin: 14px auto 0; min-height: 44px; padding: 0 18px; border: 0; border-radius: 99px; background: var(--cr-card); font-size: 15px !important; } .inc { background: #1b1c1f; display: grid; align-content: center; justify-items: center; gap: 14px; text-align: center; } .inc h1 { margin: 0; font: 600 24px/1.2 var(--ios-font); } .inc p { margin: 0 12px 8px; font-size: 15px; color: var(--c-ink2); } .inc .sbox { justify-content: flex-start; gap: 12px; padding: 0 20px; color: var(--c-ink2) !important; } .lv { min-height: 44px; border: 0; background: none; color: var(--c-blue) !important; }
  .flags { position: absolute; inset: 0; overflow: auto; padding: 22px 18px; background: var(--cr-bar); font-size: 15px; } .flags h1 { margin: 0 0 12px; font: 500 28px/1.2 var(--ios-font); } .warn { margin: 0 0 18px; color: var(--c-ink2); } .warn b { color: var(--c-red); } .fl { padding: 16px 0; border-top: .5px solid var(--c-sep); } .fl p { margin: 4px 0 8px; color: var(--c-ink2); } .fl code { display: block; margin-bottom: 10px; color: var(--c-blue); font-size: 13px; } .fl select { height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--c-sep); background: var(--cr-pill); color: var(--c-ink); font: inherit; font-size: 16px; } .rel { position: sticky; bottom: 0; display: flex; align-items: center; justify-content: space-between; margin: 10px -4px 0; padding: 10px 10px 10px 18px; border-radius: 20px; background: var(--cr-pill); } .rel button { min-height: 44px; padding: 0 18px; border: 0; border-radius: 99px; background: #0b57d0; color: #fff; }
  .find { display: flex; align-items: center; gap: 2px; padding: 8px 8px 2px; margin-bottom: max(0px, calc(var(--kb) - 22px)); } .find label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; border-radius: 99px; background: var(--cr-pill); } .find input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; outline: 0 !important; font-size: 16px; } .find small { color: var(--c-ink2); } .find button { min-width: 42px; height: 44px; border: 0; background: none; display: grid; place-items: center; } .find button:disabled { color: var(--c-ink3); } .ok { color: var(--c-blue) !important; } .dark .ok { color: #a8c7fa !important; }
  .sug { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; padding: calc(var(--ios-top) - 2px) 0 max(var(--kb), var(--ios-bottom)); background: var(--cr-bar); transition: padding .25s; } .sug form { flex: none; display: flex; align-items: center; gap: 4px; padding: 0 6px 8px 12px; } .sug.low form { order: 2; padding-top: 6px; } .sug.low .acc { order: 3; } .sug label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 4px 0 14px; border-radius: 99px; background: var(--cr-pill); } .sug input { flex: 1; min-width: 0; height: 100%; border: 0; background: none; color: inherit; outline: 0 !important; } .sug form button { min-width: 42px; height: 44px; border: 0; background: none; padding: 0 8px; display: grid; place-items: center; }
  .sl { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; } .sl p { margin: 12px 20px; color: var(--c-ink2); font-size: 14px; } .sl > div { display: flex; align-items: center; } .g { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; min-height: 60px; padding: 6px 16px; border: 0; background: none; text-align: left; } .si { flex: none; width: 34px; height: 34px; border-radius: 50%; background: var(--cr-pill); display: grid; place-items: center; } .gt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gt small { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--c-blue); font-size: 13px; } .rf { width: 48px; height: 48px; border: 0; background: none; display: grid; place-items: center; transform: rotate(-45deg); color: var(--c-ink2) !important; }
  .acc { flex: none; display: flex; gap: 6px; padding: 6px 8px; } .acc button { flex: 1; height: 42px; padding: 0 4px; border: 0; border-radius: 12px; background: var(--cr-pill); display: grid; place-items: center; font-size: 15px !important; }
  .grid { position: absolute; inset: 0; z-index: 22; background: color-mix(in srgb, var(--cr-bar) 88%, transparent); backdrop-filter: blur(30px); animation: f .2s; } @keyframes f { from { opacity: 0; } } .grid header { position: absolute; z-index: 2; top: var(--ios-top); left: 0; right: 0; display: grid; place-items: center; pointer-events: none; } .seg { pointer-events: auto; display: flex; padding: 4px; border-radius: 99px; } .seg button { width: 70px; height: 42px; padding: 0; border: 0; border-radius: 99px; background: none; display: grid; place-items: center; } .seg [aria-selected="true"] { background: #0b57d0; color: #fff !important; } .dark .seg [aria-selected="true"] { background: #a8c7fa; color: #062e6f !important; }
  .gs { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; padding: calc(var(--ios-top) + 64px) 14px calc(var(--ios-bottom) + 74px); } .gq { display: flex; align-items: center; gap: 8px; height: 44px; margin-bottom: 14px; padding: 0 14px; border-radius: 99px; background: var(--cr-pill); color: var(--c-ink2); } .gq input { flex: 1; min-width: 0; border: 0; background: none; color: var(--c-ink); outline: 0 !important; font-size: 16px; } .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .cd { min-width: 0; border-radius: 20px; padding: 0 5px 5px; background: var(--cr-pill); box-shadow: 0 2px 10px rgba(0, 0, 0, .06); animation: in .22s; } @keyframes in { from { transform: scale(.94); opacity: 0; } } .cd.on, .cd.sel { box-shadow: 0 0 0 3px #1a73e8; } .ct { display: flex; align-items: center; gap: 7px; height: 42px; padding-left: 8px; } .ct b { flex: 1; min-width: 0; font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ct button { width: 42px; height: 42px; margin-right: -5px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .ckb { width: 22px; height: 22px; margin-right: 8px; border-radius: 50%; border: 1.5px solid var(--c-ink3); display: grid; place-items: center; } .sel .ckb { background: #1a73e8; border-color: #1a73e8; color: #fff; } .pv { display: block; width: 100%; height: 196px; padding: 0; border: 0; border-radius: 15px; overflow: hidden; }
  .gh { display: flex; align-items: center; gap: 10px; margin: 0 4px 10px; } .gh i, .go i { width: 14px; height: 14px; border-radius: 50%; } .gh b { flex: 1; } .gh button { min-height: 44px; border: 0; background: none; color: var(--c-blue) !important; } .grp { display: flex; align-items: center; margin-bottom: 10px; border-radius: 22px; background: var(--cr-pill); } .go { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 68px; padding: 8px 16px; border: 0; background: none; text-align: left; } .go span { min-width: 0; } .go b, .go small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .go small { color: var(--c-ink2); font-size: 13px; } .fs { margin-left: auto; display: flex; gap: 4px; } .gx { width: 48px; height: 48px; border: 0; background: none; display: grid; place-items: center; } .mk { display: flex; align-items: center; gap: 8px; margin: 16px auto; min-height: 46px; padding: 0 20px; border: 0; border-radius: 99px; background: var(--cr-pill); } .none { display: grid; justify-items: center; gap: 8px; margin: 90px 30px 20px; text-align: center; color: var(--c-ink2); } .none b { color: var(--c-ink); font-size: 19px; } .none span { font-size: 15px; }
  .grid footer { position: absolute; left: 16px; right: 16px; bottom: var(--ios-bottom); display: flex; align-items: center; justify-content: space-between; } .txb { min-height: 46px; padding: 0 20px; border: 0; border-radius: 99px; font-weight: 500 !important; } .txb:disabled { color: var(--c-ink3) !important; } .add { width: 56px; height: 56px; padding: 0; border: 0; border-radius: 50%; background: #1a73e8; color: #fff !important; display: grid; place-items: center; box-shadow: var(--g-shadow); }
  .bgs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin: 4px 18px 20px; } .bgs button { aspect-ratio: 1; border: 1px solid var(--c-sep); border-radius: 50%; } .bgs button.on { box-shadow: 0 0 0 3px var(--c-group), 0 0 0 5.5px #1a73e8; }
  .vo { display: grid; justify-items: center; gap: 16px; padding: 6px 20px 10px; text-align: center; } .mic { width: 88px; height: 88px; border-radius: 50%; background: #d93025; color: #fff; display: grid; place-items: center; animation: pu 1.4s infinite; } @keyframes pu { 0% { box-shadow: 0 0 0 0 rgba(217, 48, 37, .45); } 100% { box-shadow: 0 0 0 30px rgba(217, 48, 37, 0); } } .vo p { margin: 0; color: var(--c-ink2); font-size: 14px; } .vo > div { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .vo div button { min-height: 44px; padding: 0 16px; border: 0; border-radius: 99px; background: var(--c-cell); } .vo form { width: 100%; display: flex; gap: 8px; } .vo input { flex: 1; min-width: 0; height: 48px; padding: 0 18px; border: 0; border-radius: 99px; background: var(--c-cell); color: inherit; outline: 0 !important; } .vo form button { width: 48px; height: 48px; border: 0; border-radius: 50%; background: #1a73e8; color: #fff; display: grid; place-items: center; }
  .gm { padding: 0 18px; font-size: 16px; user-select: text; -webkit-user-select: text; --ai-acc: var(--c-blue); --ai-line: var(--c-sep); --ai-card: var(--c-cell); --ai-muted: var(--c-ink2); } .hi { padding: 60px 14px 0; text-align: center; color: #7b61ff; } .hi h2 { margin: 12px 0 8px; font: 600 24px/1.2 var(--ios-font); color: var(--c-ink); } .hi p { color: var(--c-ink2); font-size: 15px; } .me { width: fit-content; max-width: 85%; margin: 18px 0 12px auto; padding: 10px 16px; border-radius: 20px 20px 6px 20px; background: var(--c-cell); } .qs { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-bottom: 10px; } .qs button { flex: none; min-height: 42px; padding: 0 16px; border: 0; border-radius: 99px; background: var(--c-cell); font-size: 14px !important; } .gf { display: flex; gap: 8px; } .gf input { flex: 1; min-width: 0; height: 50px; padding: 0 20px; border: 0; border-radius: 99px; background: var(--c-cell); color: inherit; outline: 0 !important; } .gf button { width: 50px; height: 50px; border: 0; border-radius: 50%; background: #0b57d0; color: #fff; display: grid; place-items: center; } .gf button:disabled { opacity: .35; }
  .toast { position: absolute; z-index: 80; left: 14px; right: 14px; bottom: calc(var(--ios-bottom) + 64px); display: flex; align-items: center; justify-content: space-between; min-height: 50px; padding: 2px 10px 2px 20px; border-radius: 16px; background: #303134; color: #fff; font-size: 15px; animation: up .25s; } .toast button { min-height: 44px; padding: 0 12px; border: 0; background: none; color: #a8c7fa !important; font-weight: 600 !important; } @keyframes up { from { transform: translateY(20px); opacity: 0; } }
</style>
