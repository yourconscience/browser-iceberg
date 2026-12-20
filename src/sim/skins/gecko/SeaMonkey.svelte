<!--
  SeaMonkey 2.53 on Windows 11, the suite that still looks like Netscape: labelled toolbars that
  fold up by their left edge, the sidebar, tabs only when there are two, and the component bar in
  the corner that opens Mail, Composer, the Address Book and ChatZilla. All five programs work.
  Drawn after the project's own screenshots; the toolbar pictures are made for this site.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import { Gk, BRANDS, hostOf, isHttp, isWeb, type Item } from "./gecko.svelte";
  import { Suite, type Kind } from "./sm.svelte";
  import { SM } from "./sm-icons";
  import { smMenus } from "./sm-menus";
  import { bgTab, gkKeys, hasSession, restoreSession, saveSession } from "./gkmenus";
  import "./gecko.css";
  import "./sm.css";
  import Dialog from "$sim/parts/Dialog.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import GkAppMenu from "./parts/GkAppMenu.svelte";
  import GkBackWin from "./parts/GkBackWin.svelte";
  import GkContent from "./parts/GkContent.svelte";
  import GkFav from "./parts/GkFav.svelte";
  import GkMenu from "./parts/GkMenu.svelte";
  import GkPanels from "./parts/GkPanels.svelte";
  import GkWinCtl from "./parts/GkWinCtl.svelte";
  import SmBar from "./parts/SmBar.svelte";
  import SmBook from "./parts/SmBook.svelte";
  import SmChat from "./parts/SmChat.svelte";
  import SmCompose from "./parts/SmCompose.svelte";
  import SmEditor from "./parts/SmEditor.svelte";
  import SmMail from "./parts/SmMail.svelte";
  import SmPrefs from "./parts/SmPrefs.svelte";
  import SmSide from "./parts/SmSide.svelte";
  import SmUrl from "./parts/SmUrl.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.seamonkey);
  const suite = new Suite(gk);
  gk.menubar = true;
  const T = (ru: string, en: string) => gk.t(ru, en);

  let root = $state<HTMLDivElement>(), prefsOpen = $state(false), typed = $state(""), phoneSide = $state(false);
  $effect(() => { gk.root = root ?? null; });
  $effect(() => { gk.compact = compact; });

  // ---------- toolbars: hidden from the menu, or folded by the grip ----------
  const off = $derived((gk.x.off ?? []) as string[]);
  const fold = $derived((compact ? [] : gk.x.fold ?? []) as string[]);
  const BAR = $derived({ menu: T("Строка меню", "Menu Bar"), nav: T("Панель навигации", "Navigation Toolbar"), pers: T("Личная панель", "Bookmarks Toolbar") } as Record<string, string>);
  const setFold = (k: string) => gk.setX("fold", fold.includes(k) ? fold.filter((x) => x !== k) : [...fold, k]);
  const shown = (k: string) => !off.includes(k) && !fold.includes(k);

  // ---------- sidebar ----------
  const sideOpen = $derived(compact ? phoneSide : gk.x.side !== false);
  function setSide(v: boolean) { if (compact) phoneSide = v; else gk.setX("side", v); }
  function side(panel?: string) { if (panel) { gk.setX("panel", panel); setSide(true); } else setSide(!sideOpen); }
  // Shared menus ask for the Firefox sidebar; here that is a panel of this one.
  $effect(() => { const s = gk.sidebar; if (s) untrack(() => { gk.sidebar = null; side(s === "history" ? "history" : "bookmarks"); }); });

  const menus = $derived(smMenus(suite, { prefs: () => (prefsOpen = true), side, sideOpen, home: () => sim.home() }));
  const appItems = $derived([...menus.slice(0, 6), menus[7]].map((m): Item => ({ label: m.label, sub: m.items.map((x) => (x.sep ? { sep: true } : { ...x, sub: x.items as Item[] | undefined })) })));
  function drop(e: MouseEvent, items: Item[]) { const r = (e.currentTarget as Element).getBoundingClientRect(); gk.openMenu({ clientX: r.left, clientY: r.bottom + 1 }, items); }
  function hist(e: MouseEvent, dir: 1 | -1) {
    const t = sim.tab, title = (u: string) => sim.visits.find((v) => v.url === u)?.title ?? u;
    const items = t.h.map((u, i): Item => ({ label: title(u), icon: "fav:" + u, act: () => { t.i = i; sim.reload(); } }));
    drop(e, dir < 0 ? items.slice(0, t.i).reverse() : items.slice(t.i + 1));
  }
  function search() { const q = typed.trim(), own = isWeb(sim.url) && q.includes(hostOf(sim.url)); sim.go(q && !own && !q.startsWith("about:") ? "search.ice/?q=" + encodeURIComponent(q) : "search.ice/"); }

  // ---------- tabs ----------
  const strip = $derived(sim.tabs.length > 1 || gk.pref("browser.tabs.autoHide") === false);
  const tabMenu = (i: number): Item[] => [
    { label: T("Новая вкладка", "New Tab"), act: () => gk.newTab() }, { sep: true },
    { label: T("Обновить вкладку", "Reload Tab"), act: () => { sim.switchTab(i); sim.reload(); } }, { label: T("Закрыть другие вкладки", "Close Other Tabs"), disabled: sim.tabs.length < 2, act: () => gk.closeTabs(sim.tabs.filter((_, k) => k !== i).map((t) => t.id)) }, { label: T("Вернуть закрытую вкладку", "Undo Close Tab"), disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { sep: true }, { label: T("Закрыть вкладку", "Close Tab"), act: () => gk.closeTab(i) },
  ];

  const status = $derived.by(() => {
    if (sim.status) return sim.status;
    const t = sim.tab;
    if (t?.busy && isWeb(sim.url)) return [T("Поиск узла", "Resolving host"), T("Соединение с", "Connecting to"), T("Ожидание", "Waiting for"), T("Передача данных с", "Transferring data from")][Math.min(3, Math.floor(t.progress * 4.4))] + " " + hostOf(sim.url) + "...";
    return T("Готово", "Done");
  });
  const name = $derived(gk.titleOf(sim.tab));
  const title = $derived((sim.url === "about:blank" ? "" : name + " - ") + "SeaMonkey" + (gk.priv ? T(" (приватный просмотр)", " (Private Browsing)") : ""));
  const n = $derived(gk.cascade);
  const bookmarks = $derived(sim.bookmarks.filter((x) => (gk.bmFolder[x.url] ?? "toolbar") === "toolbar"));

  // Programs chosen in Preferences > Appearance open with the browser, behind it.
  let booted = false;
  $effect(() => {
    if (booted || !sim.tabs.length) return; booted = true;
    untrack(() => { if (gk.pref("browser.startup.page") === 3 && hasSession(gk)) restoreSession(gk); for (const k of (gk.x.start ?? []) as Kind[]) suite.open(k); suite.navigator(); });
  });
  $effect(() => () => { if (!gk.priv) saveSession(gk); });

  // svelte-ignore state_referenced_locally
  sim.onKey = gkKeys(gk, (e, typing) => {
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === "Escape") {
      if (prefsOpen) { prefsOpen = false; return true; }
      if (!gk.menu && !gk.panel && !sim.dialog) { const w = suite.wins.find((x) => suite.front(x.kind)); if (w && compact) { suite.close(w.kind); return true; } if (phoneSide && compact) { phoneSide = false; return true; } }
      return false;
    }
    if (e.key === "F9") { side(); return true; }
    if (e.key === "F1") { sim.newTab("wiki.ice/" + b.id); return true; }
    if (!c || e.altKey) return false;
    const inEditor = suite.front("editor") && typing;
    const map: Record<string, () => void> = e.shiftKey ? { f: () => sim.go("search.ice/"), l: () => sim.openLocation() }
      : { "1": () => suite.navigator(), "2": () => suite.open("mail"), "4": () => suite.open("editor"), "5": () => suite.open("book"), m: () => suite.compose(), h: () => side("history"), b: () => side("bookmarks"), e: () => isWeb(sim.url) && suite.editPage(), q: () => gk.quit(), w: () => { const w = suite.wins.find((x) => suite.front(x.kind)); if (w) suite.close(w.kind); else gk.closeTab(); } };
    if (inEditor && /^[biueh]$/.test(k)) return false;
    if (map[k]) { map[k](); return true; }
    return false;
  });
</script>

{#snippet grip(k: string)}{#if !compact}<button class="grip" title={T("Свернуть: ", "Collapse: ") + BAR[k]} aria-label={T("Свернуть: ", "Collapse: ") + BAR[k]} onclick={() => setFold(k)}></button>{/if}{/snippet}
{#snippet throbber(size: number)}<button class="thr" class:busy={sim.tab?.busy} style:width="{size}px" style:height="{size}px" onclick={() => sim.go("wiki.ice/" + b.id)} title={T("Страница о SeaMonkey", "Page about SeaMonkey")} aria-label="SeaMonkey"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#15239c" /><path d="M3 12c5-8 11-3 13 1s7 6 13 0c1 9-5 15-13 15S2 21 3 12z" fill="#6ea8ff" /><path d="M3 17c5-5 10-1 13 2s8 3 12-1" fill="none" stroke="#fff" stroke-width="1.600" /></svg></button>{/snippet}
{#snippet panel(id: string)}{#if id === "sm-app"}<GkAppMenu {gk} items={appItems} />{/if}{/snippet}

<div class="gk sm os-win" class:priv={gk.priv} class:compact class:modern={gk.x.theme === "modern"} bind:this={root} style:color-scheme="light">
  <div class="wins">
    {#each compact ? [] : gk.wins as w, k (w.id)}<GkBackWin {gk} {w} {k} />{/each}
    <div class="gk-win" class:restored={n > 0 || !gk.maximized} class:min={gk.minimized} class:fs={gk.fullscreen && !compact} style:z-index={suite.navZ} style:left={!compact && n ? n * 26 + "px" : !gk.maximized && !compact ? "6%" : null} style:top={!compact && n ? n * 30 + "px" : !gk.maximized && !compact ? "5%" : null} style:right={!n && !gk.maximized && !compact ? "8%" : null} style:bottom={!n && !gk.maximized && !compact ? "7%" : null} role="presentation" onpointerdowncapture={() => { if (suite.wins.length) suite.navigator(); }}>
      <div class="gk-chrome">
        <div class="ttl" class:off={suite.wins.some((w) => suite.front(w.kind))} role="presentation" ondblclick={(e) => { if (!(e.target as Element).closest("button")) gk.toggleMax(); }}>
          {#if compact}<button class="app" data-anchor="appmenu" aria-label={T("Меню", "Menu")} onclick={() => gk.openPanel("sm-app", "appmenu")}><svg viewBox="0 0 20 20" width="20" height="20"><path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" stroke-width="2" /></svg></button>{:else}{@html mark(b)}{/if}
          <span class="tx">{title}</span>
          {#if compact}<button class="app" aria-label={T("Новая вкладка", "New Tab")} onclick={() => gk.newTab()}><svg viewBox="0 0 20 20" width="20" height="20"><path d="M10 3v14M3 10h14" stroke="currentColor" stroke-width="2" /></svg></button>{:else}<GkWinCtl {gk} />{/if}
        </div>
        {#if !compact && shown("menu")}<div class="row mn">{@render grip("menu")}<MenuBar {menus} />{#if !shown("nav")}<i class="sp"></i>{@render throbber(20)}{/if}</div>{/if}
        {#if shown("nav")}
          <div class="row">{@render grip("nav")}
            <div class="tbs sp nv {gk.x.style ?? 'both'}">
              <button class="tb" disabled={!sim.canBack} onclick={() => sim.back()}>{@html SM.back}<span>{T("Назад", "Back")}</span></button>{#if !compact}<button class="dr" disabled={!sim.canBack} aria-label={T("Предыдущие страницы", "Earlier pages")} onclick={(e) => hist(e, -1)}></button>{/if}
              <button class="tb" disabled={!sim.canFwd} onclick={() => sim.fwd()}>{@html SM.fwd}<span>{T("Вперёд", "Forward")}</span></button>{#if !compact}<button class="dr" disabled={!sim.canFwd} aria-label={T("Следующие страницы", "Later pages")} onclick={(e) => hist(e, 1)}></button>{/if}
              {#if !compact || !sim.tab?.busy}<button class="tb" onclick={() => sim.reload()}>{@html SM.reload}<span>{T("Обновить", "Reload")}</span></button>{/if}
              {#if !compact || sim.tab?.busy}<button class="tb" disabled={!sim.tab?.busy} onclick={() => sim.stop()}>{@html SM.stop}<span>{T("Стоп", "Stop")}</span></button>{/if}
              <SmUrl {gk} bind:text={typed} />
              {#if !compact}<button class="se" onclick={search}>{@html SM.search}<b>{T("Поиск", "Search")}</b></button>
                <button class="tb" disabled={!isWeb(sim.url)} onclick={() => gk.openPanel("print", null)}>{@html SM.print}<span>{T("Печать", "Print")}</span></button>{@render throbber(34)}{/if}
            </div>
          </div>
        {/if}
        {#if shown("pers") && !compact}
          <div class="row pb-r">{@render grip("pers")}
            <button class="bm" onclick={(e) => (e.ctrlKey || e.metaKey ? bgTab(gk, gk.homeUrl) : sim.home())}>{@html SM.home}<span>{T("Домой", "Home")}</span></button><i class="vs"></i>
            <button class="bm" onclick={(e) => drop(e, [{ label: T("Все закладки", "Manage Bookmarks"), act: () => side("bookmarks") }, { sep: true }, ...sim.bookmarks.map((x): Item => ({ label: x.title, icon: "fav:" + x.url, act: () => sim.go(x.url) }))])}>{@html SM.folder}<span>{T("Закладки", "Bookmarks")}</span></button>
            {#each bookmarks as x (x.url)}<button class="bm" title={x.url} onclick={(e) => (e.ctrlKey || e.metaKey ? bgTab(gk, x.url) : sim.go(x.url))} oncontextmenu={(e) => gk.openMenu(e, [{ label: T("Открыть в новой вкладке", "Open in New Tab"), act: () => bgTab(gk, x.url) }, { label: T("Удалить закладку", "Delete Bookmark"), act: () => sim.toggleBookmark(x.url) }])}>{@html SM.mark}<span>{x.title}</span></button>{/each}
          </div>
        {/if}
        {#if fold.some((k) => !off.includes(k))}<div class="folds">{#each fold.filter((k) => !off.includes(k)) as k (k)}<button title={T("Развернуть: ", "Expand: ") + BAR[k]} aria-label={T("Развернуть: ", "Expand: ") + BAR[k]} onclick={() => setFold(k)}></button>{/each}</div>{/if}
      </div>
      <div class="gk-main">
        {#if sideOpen}<div class="side"><SmSide {suite} onclose={() => setSide(false)} ongo={() => (phoneSide = false)} /></div>{/if}
        {#if !compact}<button class="split" title={sideOpen ? T("Свернуть боковую панель", "Collapse the sidebar") : T("Развернуть боковую панель", "Expand the sidebar")} aria-label={T("Боковая панель", "Sidebar")} aria-expanded={sideOpen} onclick={() => side()}><i class:sh={!sideOpen}></i></button>{/if}
        <div class="cnt">
          {#if strip}
            <div class="strip">
              {#if !compact}<button class="nt" onclick={() => gk.newTab()} title={T("Новая вкладка", "New Tab")} aria-label={T("Новая вкладка", "New Tab")}>{@html SM.newpage}</button>{/if}
              <div class="ts" role="tablist">{#each sim.tabs as t, i (t.id)}<button role="tab" aria-selected={i === sim.ti} class:on={i === sim.ti} onclick={() => sim.switchTab(i)} onauxclick={(e) => { if (e.button === 1) gk.closeTab(i); }} oncontextmenu={(e) => gk.openMenu(e, tabMenu(i))} title={gk.titleOf(t)}><GkFav {gk} url={t.h[t.i] ?? ""} busy={t.busy} /><span>{t.h[t.i] === "about:blank" ? T("(Без имени)", "(Untitled)") : gk.titleOf(t)}</span></button>{/each}</div>
              <button class="nt" aria-label={T("Список вкладок", "List all tabs")} title={T("Список вкладок", "List all tabs")} onclick={(e) => drop(e, sim.tabs.map((t, i): Item => ({ label: gk.titleOf(t), checked: i === sim.ti, act: () => sim.switchTab(i) })))}>▾</button>
              <button class="nt" aria-label={T("Закрыть вкладку", "Close Tab")} title={T("Закрыть вкладку", "Close Tab")} onclick={() => gk.closeTab()}>✕</button>
            </div>
          {/if}
          <GkContent {gk} findClassic />
        </div>
      </div>
      {#if !off.includes("status") && !gk.fullscreen || compact}
        <div class="stb" role="status"><SmBar {suite} here="nav" /><span class="m">{status}</span>{#if sim.tab?.busy}<span class="pg"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}<span class="cell" title={T("Вы в сети", "You are online")}>{@html SM.plug}</span><button class="ic" data-anchor="identity" title={T("Защита соединения", "Connection security")} aria-label={T("Защита соединения", "Connection security")} onclick={() => gk.openPanel("identity")}><svg viewBox="0 0 16 16"><path d={isHttp(sim.url) || !isWeb(sim.url) ? "M9 7V4.500a2.500 2.500 0 0 1 5 0V6" : "M5 7V4.500a3 3 0 0 1 6 0V7"} fill="none" stroke="#333" stroke-width="1.600" /><path d="M3 7h10v7H3z" fill="#e8b93a" stroke="#5a4208" /></svg></button></div>
      {/if}
    </div>
    {#each suite.wins.filter((w) => !w.min) as w (w.kind)}
      {#if w.kind === "mail"}<SmMail {suite} {w} />{:else if w.kind === "compose"}<SmCompose {suite} {w} />{:else if w.kind === "editor"}<SmEditor {suite} {w} />{:else if w.kind === "book"}<SmBook {suite} {w} />{:else}<SmChat {suite} {w} />{/if}
    {/each}
  </div>
  {#if prefsOpen}<SmPrefs {suite} onclose={() => (prefsOpen = false)} />{/if}
  <GkPanels {gk} extra={panel} />
  <GkMenu {gk} />
  {#if gk.toast}<div class="gk-toast" role="status">{gk.toast}</div>{/if}
  <Dialog {sim} variant="modern" title="SeaMonkey" />
</div>

<style>
  .gk-win { background: var(--sm-bar); } .gk-main { background: var(--sm-st); } .priv .ttl { background: #6c4a9c; color: #fff; }
  .mn { align-items: center; position: relative; z-index: 32; } .mn :global(.mb) { flex: none; } .nv { position: relative; z-index: 12; }
  .app { width: 44px; height: 44px; border: 0; background: transparent; display: grid; place-items: center; } .compact .ttl { padding-left: 0; }
  .se { flex: none; align-self: center; display: flex; align-items: center; gap: 3px; height: 25px; padding: 0 8px 0 4px; border: 1px solid #adadad; background: #e1e1e1; } .se:hover { background: #e5f1fb; border-color: #0078d7; } .se :global(svg) { width: 17px; height: 17px; } .se b { font-weight: 700; }
  .thr { flex: none; align-self: center; margin: 0 4px 0 8px; padding: 0; border: 0; background: transparent; } .thr svg { width: 100%; height: 100%; display: block; } .thr.busy svg { animation: spin 1.2s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }
  .pb-r { align-items: center; height: 25px; overflow: hidden; } .pb-r .grip { align-self: stretch; } .bm { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; gap: 3px; height: 22px; padding: 0 5px; border: 1px solid transparent; background: transparent; } .bm:hover { background: var(--sm-hi); border-color: var(--sm-hi-line); } .bm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px; } .bm :global(svg) { width: 15px; height: 15px; flex: none; }
  .side { flex: none; width: 200px; display: flex; min-height: 0; } .compact .side { position: absolute; inset: 0; z-index: 10; width: auto; }
  .split { flex: none; width: 7px; padding: 0; border: 0; background: var(--sm-st); display: grid; place-items: center; } .split:hover { background: var(--sm-hi); } .split i { width: 5px; height: 96px; border-top: 1px solid #999; border-bottom: 1px solid #999; background: radial-gradient(circle, #888 35%, transparent 40%) 1px 0 / 3px 4px repeat-y; position: relative; } .split i::before { content: ""; position: absolute; left: -2px; top: 42px; border: 4px solid transparent; border-right: 5px solid #222; } .split i.sh::before { border-right-color: transparent; border-left: 5px solid #222; left: 1px; }
  .cnt { flex: 1; min-width: 0; display: flex; flex-direction: column; } .strip { flex: none; display: flex; align-items: flex-end; height: 26px; background: var(--sm-st); border-bottom: 1px solid var(--sm-line); } .nt { flex: none; width: 26px; height: 24px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; } .nt:hover { background: var(--sm-hi); } .nt :global(svg) { width: 17px; height: 17px; }
  .ts { flex: 1; min-width: 0; display: flex; align-items: flex-end; overflow-x: auto; scrollbar-width: none; } .ts button { flex: 0 1 250px; min-width: 90px; height: 23px; margin-bottom: -1px; display: flex; align-items: center; gap: 5px; padding: 0 8px; border: 1px solid var(--sm-line); border-bottom: 0; border-left-width: 0; background: var(--sm-st); } .ts button:first-child { border-left-width: 1px; } .ts button.on { height: 25px; border-top: 2px solid #2a5db0; background: var(--sm-bar); } .ts span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pg { width: 110px; height: 11px; margin: 0 8px; border: 1px solid #9a9a9a; background: #fff; } .pg i { display: block; height: 100%; background: #2faa2a; }
  .compact .strip { height: 42px; } .compact .ts button { flex: none; width: 150px; height: 40px; } .compact .nt { width: 42px; height: 40px; } .compact .nv { gap: 0; padding: 2px 4px; } .compact .nv .tb { min-height: 44px; padding: 0; } .compact .nv .tb span { display: none; }
</style>
