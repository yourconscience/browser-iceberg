<!--
  A desktop Chromium window: title bar with tabs and window buttons, the toolbar with the omnibox,
  extensions, downloads, profile and the app menu, the bookmarks bar, the page, the side panel,
  find bar, print preview, dialogs and notices. Skins theme it with --cr-* variables on a wrapper
  and add their own pieces through snippets.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import type { Cr, CrItem, Sugg } from "./kit.svelte";
  import { allExts } from "./kit.svelte";
  import CrTabs from "./CrTabs.svelte";
  import CrOmni from "./CrOmni.svelte";
  import CrMenu from "./CrMenu.svelte";
  import CrPop from "./CrPop.svelte";
  import CrFav from "./CrFav.svelte";
  import CrSide from "./CrSide.svelte";
  import CrFind from "./CrFind.svelte";
  import CrPrint from "./CrPrint.svelte";
  import CrClear from "./CrClear.svelte";
  import CrCaption from "./CrCaption.svelte";
  import CrContent from "./CrContent.svelte";

  interface NavExtra { id: string; icon: string; label: string }
  interface Props {
    cr: Cr;
    frame: "win11" | "win7" | "gnome" | "mac";
    shape?: "chrome" | "trap" | "pill" | "flat" | "trans" | "outline";
    menu: () => CrItem[];
    menuIcon?: string;
    menuLabel?: string;
    /** Where the app menu button sits: in the toolbar, or in the title bar next to the window buttons (Yandex, 360). */
    menuAt?: "tool" | "top";
    ntp: Snippet;
    placeholder?: string;
    avatar?: boolean;
    tabSearch?: "left" | "right" | false;
    /** No tab strip: the tabs live in a side panel; the title bar shows this instead. */
    noTabs?: boolean;
    topBar?: Snippet;
    /** One slim row: window buttons, navigation, a small address field, tabs, tools (Helium). */
    oneRow?: boolean;
    sideCustomize?: boolean;
    /** The bookmarks bar shows on the new tab page even when it is off. */
    barOnNtp?: boolean;
    ua?: string;
    translator?: string;
    keys?: (e: KeyboardEvent, typing: boolean) => boolean;
    omniExtra?: (q: string) => Sugg[];
    omniRewrite?: (q: string) => boolean;
    omniTitle?: boolean;
    skinPages?: string[];
    skinPage?: Snippet<[string]>;
    settingsExtra?: Snippet<[string]>;
    settingsNav?: NavExtra[];
    aboutNote?: string;
    os?: string;
    ctxExtra?: (link: string | null) => CrItem[];
    class?: string;
    // slots
    tabsLead?: Snippet;
    tabsTail?: Snippet;
    toolLead?: Snippet;
    omniLead?: Snippet;
    omniTail?: Snippet;
    toolTail?: Snippet;
    below?: Snippet;
    left?: Snippet;
    right?: Snippet;
    over?: Snippet;
    view?: Snippet;
    footer?: Snippet;
    sideOverride?: Snippet;
  }
  let p: Props = $props();
  const cr = $derived(p.cr);
  const sim = $derived(p.cr.sim);
  const t = (ru: string, en: string) => p.cr.t(ru, en);

  let root: HTMLDivElement;
  $effect(() => { cr.root = root; });
  // svelte-ignore state_referenced_locally
  p.cr.sim.onKey = (e, typing) => p.cr.onKey(e, typing, p.keys);

  // Popups close on a press anywhere else.
  $effect(() => {
    if (!cr.pop) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-popkeep]")) cr.close(); };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  // Remember tabs for "Continue where you left off"; restore them once after start.
  let restored = false;
  $effect(() => {
    sim.tabs.map((x) => x.h[x.i]);
    if (!restored && sim.tabs.length) { restored = true; queueMicrotask(() => cr.restoreTabs()); }
    cr.rememberTabs();
  });
  $effect(() => { sim.tabs.length; cr.tidyGroups(); });

  const flag = (k: string) => cr.flags[k];
  const showAvatar = $derived((p.avatar ?? true) && !["never", "incognito-and-guest"].includes(flag("show-avatar-button") ?? ""));
  const showExt = $derived(flag("hide-extensions-menu") !== "Enabled" && cr.cfg.pages.includes("extensions"));
  const showCaps = $derived(flag("hide-window-buttons") !== "Enabled");
  const bar = $derived(cr.set.bar || ((p.barOnNtp ?? true) && sim.url === "newtab" && flag("bookmark-bar-ntp") !== "never"));
  const pinned = $derived(allExts(cr).filter((e) => cr.extOn(e.id) && cr.ext[e.id].pin && showExt));
  const recentDl = $derived(cr.downloads.some((d) => Date.now() - d.at < 864e5));
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const tintStyle = $derived(cr.tint);

  // Context menus at the pointer: tabs, the page, bookmarks.
  const ctxTab = $derived(cr.pop?.startsWith("tab:") ? sim.tabs.findIndex((x) => "tab:" + x.id === cr.pop) : -1);
  const ctxItems = $derived<CrItem[]>(ctxTab >= 0 ? cr.tabMenu(ctxTab) : cr.pop === "page" ? cr.pageMenu() : cr.pop?.startsWith("bm:") ? bmMenu(cr.pop.slice(3)) : []);
  let ctxEl = $state<HTMLDivElement>();
  let ctxPos = $state({ x: 0, y: 0, side: "right" as "left" | "right" });
  $effect(() => {
    const at = cr.popAt;
    if (!at || !ctxItems.length) return;
    const W = root.offsetWidth, H = root.offsetHeight;
    ctxPos = { x: Math.min(at.x, W - 268), y: at.y, side: at.x > W - 540 ? "left" : "right" };
    queueMicrotask(() => { const h = ctxEl?.querySelector<HTMLElement>(".crm")?.offsetHeight ?? 0; if (at.y + h > H - 4) ctxPos = { ...ctxPos, y: Math.max(4, H - h - 4) }; });
  });
  function bmMenu(url: string): CrItem[] {
    const b = sim.bookmarks.find((x) => x.url === url);
    if (!b) return [];
    return [
      { label: t("Открыть", "Open"), act: () => sim.go(url) },
      { label: t("Открыть в новой вкладке", "Open in new tab"), act: () => sim.newTab(url) },
      { sep: true },
      { label: t("Изменить...", "Edit..."), act: () => sim.prompt(t("Название", "Name"), b.title, (v) => v.trim() && cr.renameBookmark(url, v.trim()), { title: t("Изменить закладку", "Edit bookmark") }) },
      { label: t("Удалить", "Delete"), act: () => cr.setBookmarks(sim.bookmarks.filter((x) => x.url !== url)) },
      { sep: true },
      { label: t("Показывать панель закладок", "Show bookmarks bar"), checked: cr.set.bar, act: () => cr.save("bar", !cr.set.bar) },
      { label: t("Диспетчер закладок", "Bookmark manager"), act: () => cr.open("bookmarks") },
    ];
  }
  function bmCtx(e: MouseEvent, url: string) {
    e.preventDefault();
    const r = root.getBoundingClientRect(), s = r.width / (root.offsetWidth || 1) || 1;
    cr.pop = "bm:" + url;
    cr.popAt = { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  const allBm = $derived<CrItem[]>([
    ...sim.bookmarks.map((b) => ({ label: b.title, icon: "globe", act: () => sim.go(b.url) })),
    ...(sim.bookmarks.length ? [{ sep: true }] : []),
    { label: t("Диспетчер закладок", "Bookmark manager"), icon: "star", act: () => cr.open("bookmarks") },
  ]);
  function star() {
    if (!pageOk) return;
    if (!sim.isBookmarked()) sim.toggleBookmark();
    cr.toggle("star");
  }
  const sideIcon = $derived(({ reading: "book-open", bookmarks: "star", history: "clock-counter-clockwise", customize: "paint-brush" } as Record<string, string>)[cr.panel ?? ""] ?? "sidebar-simple");
</script>

{#snippet appMenu()}
      <div class="pw">
        <button class="tb" class:on={cr.pop === "app"} data-popkeep onclick={() => cr.toggle("app")} aria-label={p.menuLabel ?? t("Настройка и управление", "Customize and control")} title={p.menuLabel ?? t("Настройка и управление", "Customize and control")}><Icon name={p.menuIcon ?? "dots-three-vertical"} size="18px" /></button>
        {#if cr.pop === "app"}
          <div data-popkeep><CrMenu items={p.menu()} onclose={() => cr.close()} {sim} side="left" onfull={() => cr.setFull(true)} zoomLabel={t("Во весь экран", "Full screen")} style="right:4px;top:calc(100% + 4px);min-width:{cr.ru ? 340 : 300}px" /></div>
        {/if}
      </div>
{/snippet}

{#snippet nav()}
      <button class="tb" onclick={() => sim.back()} disabled={!sim.canBack} aria-label={t("Назад", "Back")} title={t("Назад", "Back")}><Icon name="arrow-left" size="18px" /></button>
      <button class="tb" onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")} title={t("Вперёд", "Forward")}><Icon name="arrow-right" size="18px" /></button>
      {#if sim.tab?.busy}
        <button class="tb" onclick={() => sim.stop()} aria-label={t("Остановить", "Stop")} title={t("Остановить загрузку", "Stop loading")}><Icon name="x" size="18px" /></button>
      {:else}
        <button class="tb" onclick={() => sim.reload()} aria-label={t("Обновить", "Reload")} title={t("Обновить", "Reload")}><Icon name="arrow-clockwise" size="18px" /></button>
      {/if}
      {#if cr.set.homeBtn}<button class="tb" onclick={() => sim.home()} aria-label={t("Главная страница", "Home")} title={t("Главная страница", "Home")}><Icon name="house" size="18px" /></button>{/if}
      {@render p.toolLead?.()}
{/snippet}

{#snippet omni()}
      <CrOmni {cr} placeholder={p.placeholder ?? t(`Введите запрос или URL`, `Search ${cr.engineName} or type a URL`)} extra={p.omniExtra} rewrite={p.omniRewrite} titleMode={p.omniTitle}>
        {#snippet lead()}
          {#if p.omniLead}{@render p.omniLead()}{:else}
            <div class="pw">
              {#if cr.page}
                <button class="chip" data-popkeep onclick={() => cr.toggle("info")}><CrFav {cr} url="newtab" size={16} />{cr.cfg.short}</button>
              {:else if sim.url === "newtab"}
                <span class="oi"><Icon name="magnifying-glass" size="16px" /></span>
              {:else}
                <button class="oi b" data-popkeep onclick={() => cr.toggle("info")} aria-label={t("Сведения о сайте", "View site information")} title={t("Сведения о сайте", "View site information")}><Icon name="sliders-horizontal" size="16px" /></button>
              {/if}
              <CrPop {cr} which="info" align="left" />
            </div>
          {/if}
        {/snippet}
        {#snippet tail()}
          {#if sim.zoom !== 1}
            <div class="pw"><button class="oi b" data-popkeep onclick={() => cr.toggle("zoom")} aria-label={t("Масштаб", "Zoom")} title={t("Масштаб", "Zoom")}><Icon name={sim.zoom > 1 ? "magnifying-glass-plus" : "magnifying-glass-minus"} size="16px" /></button><CrPop {cr} which="zoom" /></div>
          {/if}
          {#if cr.set.translate && pageOk}
            <div class="pw"><button class="oi b" class:on={!!sim.pageLang} data-popkeep onclick={() => cr.toggle("translate")} aria-label={t("Перевести страницу", "Translate this page")} title={t("Перевести страницу", "Translate this page")}><Icon name="translate" size="16px" /></button><CrPop {cr} which="translate" translator={p.translator} /></div>
          {/if}
          {@render p.omniTail?.()}
          {#if pageOk}
            <div class="pw"><button class="oi b" class:on={sim.isBookmarked()} data-popkeep onclick={star} aria-label={sim.isBookmarked() ? t("Изменить закладку", "Edit bookmark") : t("Добавить в закладки", "Bookmark this tab")} title={sim.isBookmarked() ? t("Изменить закладку", "Edit bookmark") : t("Добавить в закладки", "Bookmark this tab")}>
              {#if sim.isBookmarked()}<svg class="fs" viewBox="0 0 24 24"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" /></svg>{:else}<Icon name="star" size="16px" />{/if}
            </button><CrPop {cr} which="star" /></div>
          {/if}
        {/snippet}
      </CrOmni>
{/snippet}

{#snippet tail()}
      {@render p.toolTail?.()}
      {#each pinned as e (e.id)}
        <div class="pw"><button class="tb ext" data-popkeep onclick={() => cr.toggle(e.id)} aria-label={cr.tt(e.name)} title={cr.tt(e.name)}>
          <span class="exi" style:background={e.color}><Icon name={e.icon} size="12px" /></span>
          {#if e.id === "owl" && cr.owl}<b class="badge">ON</b>{/if}
          {#if e.id === "words" && pageOk}<b class="badge">{cr.words().mins}m</b>{/if}
        </button><CrPop {cr} which={e.id} /></div>
      {/each}
      {#if showExt}
        <div class="pw"><button class="tb" data-popkeep onclick={() => cr.toggle("ext")} aria-label={t("Расширения", "Extensions")} title={t("Расширения", "Extensions")}><Icon name="puzzle-piece" size="18px" /></button><CrPop {cr} which="ext" /></div>
      {/if}
      {#if cr.panel}
        <button class="tb on" onclick={() => (cr.panel = null)} aria-label={t("Закрыть боковую панель", "Close side panel")} title={t("Боковая панель", "Side panel")}><Icon name={sideIcon} size="18px" /></button>
      {/if}
      {#if recentDl}
        <div class="pw"><button class="tb" data-popkeep onclick={() => cr.toggle("dl")} aria-label={t("Скачанные файлы", "Downloads")} title={t("Скачанные файлы", "Downloads")}><Icon name="download-simple" size="18px" /></button><CrPop {cr} which="dl" /></div>
      {/if}
      {#if cr.inc}
        <div class="pw"><button class="inc" data-popkeep onclick={() => cr.toggle("profile")}><Icon name="detective" size="18px" />{t("Инкогнито", "Incognito")}</button><CrPop {cr} which="profile" /></div>
      {:else if showAvatar}
        <div class="pw"><button class="tb av" data-popkeep onclick={() => cr.toggle("profile")} aria-label={cr.profile.name} title={cr.profile.name}><span style:background={cr.profile.color}>{cr.profile.name.slice(0, 1).toUpperCase()}</span></button><CrPop {cr} which="profile" /></div>
      {/if}
      {#if p.menuAt !== "top"}{@render appMenu()}{/if}
{/snippet}

<div class="crw frame-{p.frame} {p.class ?? ''}" class:dark={cr.dark} class:full={cr.full} bind:this={root} style={tintStyle}>
  {#if !cr.full}
    <div class="top" class:one={p.oneRow}>
      {#if p.frame === "mac" && showCaps}<CrCaption {cr} kind="mac" />{/if}
      {#if p.oneRow}{@render nav()}{@render omni()}{/if}
      {#if p.noTabs && p.oneRow}<!-- the tabs live in the side panel -->{:else if p.noTabs}<div class="drag" role="presentation" ondblclick={() => cr.win("maximize")}>{@render p.topBar?.()}</div>{:else}
      <CrTabs {cr} shape={p.shape ?? "chrome"} closeButtons={flag("hide-tab-close-buttons") !== "Enabled"} grab={flag("remove-grab-handle") !== "Enabled"}>
        {#snippet lead()}
          {@render p.tabsLead?.()}
          {#if p.tabSearch === "left"}
            <div class="pw tsw"><button class="tsb" data-popkeep onclick={() => cr.toggle("tabs")} aria-label={t("Поиск вкладок", "Search tabs")} title={t("Поиск вкладок", "Search tabs")}><Icon name="caret-down" size="16px" /></button><CrPop {cr} which="tabs" align="left" /></div>
          {/if}
        {/snippet}
      </CrTabs>
      {/if}
      {@render p.tabsTail?.()}
      {#if p.tabSearch === "right"}
        <div class="pw tsw"><button class="tsb" data-popkeep onclick={() => cr.toggle("tabs")} aria-label={t("Поиск вкладок", "Search tabs")} title={t("Поиск вкладок", "Search tabs")}><Icon name="caret-down" size="16px" /></button><CrPop {cr} which="tabs" /></div>
      {/if}
      {#if p.oneRow}{@render tail()}{/if}
      {#if p.menuAt === "top"}<span class="topm">{@render appMenu()}</span>{/if}
      {#if p.frame !== "mac" && showCaps}<CrCaption {cr} kind={p.frame} />{/if}
    </div>

    {#if !p.oneRow}<div class="tool">{@render nav()}{@render omni()}{@render tail()}</div>{/if}

    {#if bar}
      <div class="bar" role="toolbar" aria-label={t("Панель закладок", "Bookmarks bar")}>
        {#each sim.bookmarks.filter((x) => cr.folderOf(x.url) === "bar") as b (b.url)}
          <button class="bm" onclick={() => sim.go(b.url)} oncontextmenu={(e) => bmCtx(e, b.url)} title={b.title + "\n" + b.url}><CrFav {cr} url={b.url} size={16} /><span>{b.title}</span></button>
        {:else}
          <span class="bmh">{t("Чтобы быстро открывать страницы, добавьте их в закладки на этой панели.", "For quick access, place your bookmarks here on the bookmarks bar.")}</span>
        {/each}
        <span class="sp"></span>
        <div class="pw"><button class="bm" data-popkeep onclick={() => cr.toggle("allbm")}><Icon name="folder" size="16px" /><span>{t("Все закладки", "All Bookmarks")}</span></button>
          {#if cr.pop === "allbm"}<div data-popkeep><CrMenu items={allBm} onclose={() => cr.close()} style="right:0;top:calc(100% + 2px)" /></div>{/if}
        </div>
      </div>
    {/if}
    {@render p.below?.()}
  {/if}

  <div class="mid">
    {@render p.left?.()}
    <div class="content">
      <CrContent {cr} ntp={p.ntp} ua={p.ua} skinPages={p.skinPages} skinPage={p.skinPage} settingsExtra={p.settingsExtra} settingsNav={p.settingsNav} aboutNote={p.aboutNote} os={p.os} view={p.view} ctxExtra={p.ctxExtra} />
      {#if cr.findOpen}<CrFind {cr} />{/if}
      {@render p.over?.()}
      {#if cr.full}
        <button class="exitfs" onclick={() => cr.setFull(false)} aria-label={t("Выйти из полноэкранного режима", "Exit full screen")} title={t("Выйти из полноэкранного режима (F11)", "Exit full screen (F11)")}><Icon name="x" size="20px" /></button>
      {/if}
    </div>
    {#if cr.panel}
      {#if p.sideOverride}{@render p.sideOverride()}{:else}<CrSide {cr} customize={p.sideCustomize ?? true} />{/if}
    {/if}
    {@render p.right?.()}
  </div>
  {@render p.footer?.()}

  {#if ctxItems.length && cr.popAt}
    <div class="ctx" data-popkeep bind:this={ctxEl}><CrMenu items={ctxItems} onclose={() => cr.close()} {sim} side={ctxPos.side} style="left:{ctxPos.x}px;top:{ctxPos.y}px" /></div>
  {/if}
  {#if cr.printing}<CrPrint {cr} />{/if}
  {#if cr.clearing}<CrClear {cr} />{/if}
  {#if cr.note}<div class="note" role="status">{cr.note}</div>{/if}
  <div class="dlgw"><Dialog {sim} variant="modern" /></div>
</div>

<style>
  .crw { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; background: var(--cr-frame, #dfe3e7); color: var(--cr-ink, #1f1f1f);
    font: 13px/1.3 var(--cr-font, system-ui); user-select: none; -webkit-user-select: none; border-radius: var(--win-r, 0); }
  .top { flex: none; display: flex; align-items: stretch; height: var(--strip-h, 41px); color: var(--cr-frame-ink, #1f1f1f); background: var(--cr-frame-bg, transparent); }
  .drag { flex: 1; min-width: 0; display: flex; align-items: center; }
  .frame-mac .top { --tabs-pad: 4px; }
  .tool { flex: none; position: relative; z-index: 5; display: flex; align-items: center; gap: 2px; height: var(--tool-h, 46px); padding: 0 6px 0 6px; background: var(--cr-tool, #fff); color: var(--cr-icon, #474747); }
  .tb { position: relative; flex: none; width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; padding: 0; }
  .tb:hover:not(:disabled), .tb.on { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .tb:disabled { opacity: .38; }
  .tb.av span { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 600 12px/1 var(--cr-font, system-ui); }
  .inc { display: flex; align-items: center; gap: 6px; height: 28px; margin: 0 4px; padding: 0 12px 0 8px; border: 0; border-radius: 14px; background: var(--cr-hover, rgba(255, 255, 255, .1)); color: var(--cr-ink, #e3e3e3); font: 12px/1 var(--cr-font, system-ui); cursor: default; }
  .exi { width: 18px; height: 18px; border-radius: 5px; display: grid; place-items: center; color: #fff; }
  .badge { position: absolute; right: 0; bottom: 2px; padding: 1px 3px; border-radius: 4px; background: var(--cr-accent, #0b57d0); color: #fff; font: 700 8px/1 var(--cr-font, system-ui); }
  .pw { position: relative; display: flex; align-items: center; }
  .tool :global(.omni), .one > :global(.omni) { margin: 0 6px; }
  .one { position: relative; z-index: 5; align-items: center; gap: 2px; padding-right: 6px; background: var(--cr-tool, #fff); color: var(--cr-icon, #474747); }
  .one > :global(.omni) { flex: 0 1 var(--omni-w, 300px); } .one > :global(.omni.focus) { flex-basis: var(--omni-w-focus, 460px); } .one > :global(.omni) { transition: flex-basis .18s; }
  .one > :global(.strip) { align-self: stretch; }
  .oi { width: 28px; height: 28px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); flex: none; padding: 0; }
  .oi.b { cursor: default; }
  .oi.b:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .oi.on { color: var(--cr-accent, #0b57d0); }
  .fs { width: 18px; height: 18px; fill: var(--cr-accent, #0b57d0); }
  .chip { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 6px; border-radius: 14px; border: 0; background: var(--cr-chip, rgba(31, 31, 31, .06)); color: var(--cr-ink, #1f1f1f); font: inherit; font-size: 13px; cursor: default; }
  .tsw { align-self: center; }
  .topm { align-self: center; display: flex; --cr-icon: var(--cr-frame-icon, var(--cr-frame-ink)); }
  .tsb { width: 28px; height: 28px; margin: 0 2px 0 6px; border-radius: 8px; border: 0; display: grid; place-items: center; background: var(--cr-tsb, transparent); color: var(--cr-frame-icon, var(--cr-icon, #474747)); cursor: default; }
  .tsb:hover { background: var(--cr-frame-hover, rgba(31, 31, 31, .1)); }
  .bar { flex: none; display: flex; align-items: center; gap: 2px; height: var(--bar-h, 32px); padding: 0 8px 2px; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); border-bottom: 1px solid var(--cr-sep-soft, #e3e3e3); }
  .bm { display: flex; align-items: center; gap: 8px; height: 28px; max-width: 180px; padding: 0 8px; border: 0; border-radius: 14px; background: transparent; color: inherit; font: 12px/1 var(--cr-font, system-ui); cursor: default; flex: none; }
  .bm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bm:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .bmh { color: var(--cr-muted, #5e5e5e); font-size: 12px; padding-left: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sp { flex: 1; }
  .mid { flex: 1; min-height: 0; display: flex; position: relative; background: var(--cr-tool, #fff); }
  .content { position: relative; flex: 1; min-width: 0; display: flex; border-top: 1px solid var(--cr-content-line, transparent); }
  .ctx { position: absolute; inset: 0; pointer-events: none; z-index: 90; }
  .ctx :global(.crm) { pointer-events: auto; }
  .note { position: absolute; z-index: 95; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 12px 20px; border-radius: 8px; background: var(--cr-note-bg, #303030); color: var(--cr-note-ink, #f2f2f2); font: 14px/1.3 var(--cr-font, system-ui); box-shadow: 0 4px 16px rgba(0, 0, 0, .3); white-space: nowrap; pointer-events: none; }
  .dlgw { display: contents; --dlg-bg: var(--cr-menu-bg, #fff); --dlg-ink: var(--cr-menu-ink, #1f1f1f); --dlg-accent: var(--cr-accent, #0b57d0); --dlg-scrim: rgba(0, 0, 0, .35); --dlg-font: 14px/1.45 var(--cr-font, system-ui); }
  .dark .dlgw :global(.dlg-modern .dlg-f button:not(.primary)) { background: #3c3c3c; color: #e3e3e3; }
  .dark .dlgw :global(.dlg-c input) { background: #1f1f1f; color: #e3e3e3; border-color: #5f5f5f; }
  .exitfs { position: absolute; z-index: 50; top: 10px; left: 50%; transform: translate(-50%, -70px); width: 48px; height: 48px; border-radius: 50%; border: 0; display: grid; place-items: center; background: rgba(32, 33, 36, .85); color: #fff; transition: transform .2s; cursor: default; }
  .content:hover .exitfs:hover, .full .content:has(.exitfs:hover) .exitfs { transform: translate(-50%, 0); }
  .full .exitfs { transform: translate(-50%, -38px); }
  .full .exitfs:hover { transform: translate(-50%, 0); }
  @media (pointer: coarse) { .tb { width: 40px; height: 40px; } .oi { width: 36px; height: 36px; } }
</style>
