<!--
  The phone layout of a Chromium browser (Chrome for Android and its relatives): an omnibox bar
  on top (or at the bottom, like Yandex), a tab counter that opens the tab switcher grid, and the
  app menu with its row of quick icons. Internal pages and dialogs work as on the desktop.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import type { Cr, CrItem, Sugg } from "./kit.svelte";
  import CrOmni from "./CrOmni.svelte";
  import CrMenu from "./CrMenu.svelte";
  import CrFav from "./CrFav.svelte";
  import CrFind from "./CrFind.svelte";
  import CrPrint from "./CrPrint.svelte";
  import CrClear from "./CrClear.svelte";
  import CrSide from "./CrSide.svelte";
  import CrContent from "./CrContent.svelte";
  import CrPop from "./CrPop.svelte";

  interface NavExtra { id: string; icon: string; label: string }
  interface Props {
    cr: Cr;
    ntp: Snippet;
    menu?: () => CrItem[];
    bottom?: boolean;
    placeholder?: string;
    ua?: string;
    keys?: (e: KeyboardEvent, typing: boolean) => boolean;
    omniExtra?: (q: string) => Sugg[];
    omniRewrite?: (q: string) => boolean;
    skinPages?: string[];
    skinPage?: Snippet<[string]>;
    settingsExtra?: Snippet<[string]>;
    settingsNav?: NavExtra[];
    aboutNote?: string;
    os?: string;
    view?: Snippet;
    /** Extra button next to the omnibox (Alice, an AI assistant). */
    barExtra?: Snippet;
    over?: Snippet;
    home?: boolean;
    class?: string;
  }
  let p: Props = $props();
  const cr = $derived(p.cr);
  const sim = $derived(p.cr.sim);
  const t = (ru: string, en: string) => p.cr.t(ru, en);
  let root: HTMLDivElement;
  let switcher = $state(false);
  $effect(() => { cr.root = root; });
  // svelte-ignore state_referenced_locally
  p.cr.sim.onKey = (e, typing) => {
    if (e.key === "Escape" && switcher) { switcher = false; return true; }
    return p.cr.onKey(e, typing, p.keys);
  };
  $effect(() => {
    if (!cr.pop) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-popkeep]")) cr.close(); };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });

  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  function defMenu(): CrItem[] {
    return [
      { label: t("Новая вкладка", "New tab"), icon: "plus", act: () => cr.newTab() },
      cr.inc ? { label: t("Закрыть вкладки инкогнито", "Close Incognito tabs"), icon: "detective", act: () => cr.closeIncognito() } : { label: t("Новая вкладка инкогнито", "New Incognito tab"), icon: "detective", act: () => cr.openIncognito() },
      { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => cr.open("history") },
      { label: t("Удалить данные...", "Delete browsing data"), icon: "trash", act: () => (cr.clearing = true) },
      { label: t("Скачанные файлы", "Downloads"), icon: "download-simple", act: () => cr.open("downloads") },
      { label: t("Закладки", "Bookmarks"), icon: "star", act: () => cr.open("bookmarks") },
      { label: t("Список для чтения", "Reading list"), icon: "book-open", act: () => (cr.panel = "reading") },
      { sep: true },
      { label: t("Найти на странице", "Find in page"), icon: "magnifying-glass", disabled: !pageOk, act: () => (cr.findOpen = true) },
      ...(cr.set.translate ? [{ label: t("Перевести...", "Translate..."), icon: "translate", disabled: !pageOk, act: () => sim.translate(sim.pageLang ? null : sim.lang === "ru" ? "en" : "ru") }] : []),
      { label: t("Копировать ссылку", "Copy link"), icon: "link", disabled: !pageOk, act: () => cr.copyLink() },
      { label: t("Печать...", "Print..."), icon: "printer", disabled: !pageOk, act: () => (cr.printing = true) },
      { sep: true },
      { label: t("Настройки", "Settings"), icon: "gear-six", act: () => cr.open("settings") },
      { label: t("Справка", "Help & feedback"), icon: "question", act: () => cr.open("help") },
    ];
  }
  const items = $derived(p.menu ? p.menu() : defMenu());

  const caps = $derived(sim.caps);
  const thumbCls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k] && k !== "dark").map((k) => "f-" + k)].join(" "));
</script>

<div class="crp {p.class ?? ''}" class:dark={cr.dark} class:inc={cr.inc} class:bottom={p.bottom} bind:this={root} style={cr.tint}>
  <div class="bar">
    {#if p.home}<button class="tb" onclick={() => sim.home()} aria-label={t("Главная", "Home")}><Icon name="house" size="22px" /></button>{/if}
    <CrOmni {cr} placeholder={p.placeholder ?? t("Введите запрос или URL", "Search or type URL")} extra={p.omniExtra} rewrite={p.omniRewrite}>
      {#snippet lead()}
        <div class="pw">
          <button class="oi" data-popkeep onclick={() => cr.toggle("info")} aria-label={t("Сведения о сайте", "Site information")}>
            {#if sim.tab?.busy}<CrFav {cr} url={sim.url} busy />{:else if sim.url === "newtab"}<Icon name="magnifying-glass" size="18px" />{:else}<Icon name="sliders-horizontal" size="18px" />{/if}
          </button>
          <CrPop {cr} which="info" align="left" />
        </div>
      {/snippet}
    </CrOmni>
    {@render p.barExtra?.()}
    <button class="tb cnt" onclick={() => (switcher = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span>{sim.tabs.length > 99 ? ":D" : sim.tabs.length}</span></button>
    <div class="pw">
      <button class="tb" data-popkeep onclick={() => cr.toggle("app")} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" size="22px" /></button>
      {#if cr.pop === "app"}
        <div class="menu" data-popkeep>
          <div class="qrow">
            <button onclick={() => { cr.close(); sim.fwd(); }} disabled={!sim.canFwd} aria-label={t("Вперёд", "Forward")}><Icon name="arrow-right" size="22px" /></button>
            <button onclick={() => { cr.close(); if (pageOk) sim.toggleBookmark(); }} disabled={!pageOk} aria-label={t("Закладка", "Bookmark")} class:on={sim.isBookmarked()}><Icon name="star" size="22px" /></button>
            <button onclick={() => cr.savePage()} disabled={!pageOk} aria-label={t("Скачать страницу", "Download page")}><Icon name="download-simple" size="22px" /></button>
            <button onclick={() => (cr.pop = "info")} aria-label={t("Сведения о странице", "Page info")}><Icon name="info" size="22px" /></button>
            <button onclick={() => { cr.close(); sim.reload(); }} aria-label={t("Обновить", "Reload")}><Icon name="arrow-clockwise" size="22px" /></button>
          </div>
          <CrMenu {items} onclose={() => cr.close()} {sim} style="position:static;box-shadow:none;min-width:0;max-width:none;padding-top:0" />
        </div>
      {/if}
    </div>
  </div>

  <div class="content">
    <CrContent {cr} ntp={p.ntp} compact ua={p.ua} skinPages={p.skinPages} skinPage={p.skinPage} settingsExtra={p.settingsExtra} settingsNav={p.settingsNav} aboutNote={p.aboutNote} os={p.os} view={p.view} />
    {#if cr.findOpen}<CrFind {cr} />{/if}
    {@render p.over?.()}
    {#if sim.tab?.busy}<div class="prog" style:width="{Math.round(sim.tab.progress * 100)}%"></div>{/if}
    {#if cr.panel}<div class="sheet"><CrSide {cr} customize={false} /></div>{/if}
  </div>

  {#if switcher}
    <div class="sw" role="dialog" aria-label={t("Вкладки", "Tabs")}>
      <div class="swb">
        <button class="tb" onclick={() => { cr.newTab(); switcher = false; }} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" size="22px" /></button>
        <b>{t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}</b>
        <button class="tb" onclick={() => { for (let i = sim.tabs.length - 1; i > 0; i--) sim.closeTab(i); switcher = false; }} aria-label={t("Закрыть остальные", "Close others")} title={t("Закрыть остальные", "Close others")}><Icon name="trash-simple" size="22px" /></button>
        <button class="tb" onclick={() => (switcher = false)} aria-label={t("Готово", "Done")}><Icon name="check" size="22px" /></button>
      </div>
      <div class="grid">
        {#each sim.tabs as tab, i (tab.id)}
          <div class="card" class:on={i === sim.ti}>
            <div class="ch"><CrFav {cr} url={cr.tabUrl(tab)} busy={tab.busy} /><span>{cr.tabTitle(tab)}</span>
              <button onclick={() => cr.closeTab(i)} aria-label={t("Закрыть вкладку", "Close tab")}><Icon name="x" size="16px" /></button></div>
            <button class="th" onclick={() => { sim.switchTab(i); switcher = false; }} aria-label={cr.tabTitle(tab)}>
              {#if tab.page && cr.tabUrl(tab) !== "newtab" && !cr.pageOf(cr.tabUrl(tab))}
                <div class="mini"><div class={thumbCls}>{@html tab.page.html}</div></div>
              {:else}
                <span class="ph"><CrFav {cr} url={cr.tabUrl(tab)} size={32} /></span>
              {/if}
            </button>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if cr.printing}<CrPrint {cr} />{/if}
  {#if cr.clearing}<CrClear {cr} />{/if}
  {#if cr.note}<div class="note" role="status">{cr.note}</div>{/if}
  <div class="dlgw"><Dialog {sim} variant="modern" /></div>
</div>

<style>
  .crp { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); font: 14px/1.3 var(--cr-font, system-ui); }
  .crp.bottom { flex-direction: column-reverse; }
  .bar { flex: none; position: relative; z-index: 10; display: flex; align-items: center; gap: 2px; height: 56px; padding: 0 4px 0 8px; background: var(--cr-tool, #fff); }
  .bottom .bar { border-top: 1px solid var(--cr-sep-soft, #e3e3e3); padding-bottom: env(safe-area-inset-bottom); }
  .bar :global(.omni) { --omni-h: 44px; --omni-r: 22px; margin-right: 4px; }
  .tb { width: 44px; height: 44px; flex: none; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); }
  .tb:active { background: var(--cr-hover, rgba(31, 31, 31, .1)); }
  .cnt span { min-width: 20px; height: 20px; padding: 0 2px; border: 2px solid currentColor; border-radius: 5px; display: grid; place-items: center; font: 700 11px/1 var(--cr-font, system-ui); box-sizing: border-box; }
  .oi { width: 36px; height: 36px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); padding: 0; }
  .pw { position: relative; display: flex; align-items: center; }
  .menu { position: absolute; right: 0; top: 4px; z-index: 60; width: min(290px, calc(100vw - 16px)); padding-top: 4px; border-radius: 12px; overflow: hidden; background: var(--cr-menu-bg, #fff); box-shadow: 0 4px 24px rgba(0, 0, 0, .28); }
  .bottom .menu { top: auto; bottom: 48px; }
  .qrow { display: flex; justify-content: space-around; padding: 4px 4px 8px; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); }
  .qrow button { width: 44px; height: 44px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-menu-ink, #1f1f1f); }
  .qrow button:disabled { opacity: .35; }
  .qrow button.on { color: var(--cr-accent, #0b57d0); }
  .menu :global(.crm) { position: static !important; border-radius: 0; }
  .menu :global(.it) { min-height: 46px; }
  .content { position: relative; flex: 1; min-height: 0; display: flex; }
  .prog { position: absolute; top: 0; left: 0; height: 3px; background: var(--cr-accent, #0b57d0); z-index: 20; transition: width .2s; }
  .bottom .prog { top: auto; bottom: 0; }
  .sheet { position: absolute; inset: 0; z-index: 25; display: flex; background: var(--cr-tool, #fff); }
  .sheet :global(.side) { width: 100%; border: 0; }
  .sw { position: absolute; inset: 0; z-index: 70; display: flex; flex-direction: column; background: var(--sw-bg, #f1f3f8); color: var(--cr-ink, #1f1f1f); }
  .dark .sw { --sw-bg: #131314; }
  .swb { display: flex; align-items: center; gap: 4px; height: 56px; padding: 0 6px; flex: none; }
  .swb b { flex: 1; text-align: center; font: 500 16px/1 var(--cr-font, system-ui); }
  .grid { flex: 1; overflow: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 8px 12px 24px; align-content: start; }
  .card { border-radius: 16px; overflow: hidden; background: var(--cr-tool, #fff); box-shadow: 0 1px 3px rgba(0, 0, 0, .2); display: flex; flex-direction: column; }
  .card.on { box-shadow: 0 0 0 3px var(--cr-accent, #0b57d0); }
  .ch { display: flex; align-items: center; gap: 8px; padding: 6px 4px 6px 10px; font-size: 12px; }
  .ch span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ch button { width: 32px; height: 32px; border: 0; border-radius: 50%; background: transparent; color: var(--cr-icon, #474747); display: grid; place-items: center; }
  .th { position: relative; height: 170px; border: 0; padding: 0; background: var(--cr-page-bg, #fff); overflow: hidden; display: block; width: 100%; }
  .mini { position: absolute; left: 0; top: 0; width: 400%; transform: scale(.25); transform-origin: 0 0; pointer-events: none; text-align: left; }
  .ph { position: absolute; inset: 0; display: grid; place-items: center; background: var(--cr-omni, #edf2fa); }
  .note { position: absolute; z-index: 95; left: 50%; bottom: 72px; transform: translateX(-50%); padding: 12px 18px; border-radius: 8px; background: #303030; color: #f2f2f2; font: 14px/1.3 var(--cr-font, system-ui); white-space: nowrap; pointer-events: none; }
  .dlgw { display: contents; --dlg-bg: var(--cr-menu-bg, #fff); --dlg-ink: var(--cr-menu-ink, #1f1f1f); --dlg-accent: var(--cr-accent, #0b57d0); --dlg-scrim: rgba(0, 0, 0, .35); }
  .dark .dlgw :global(.dlg-modern .dlg-f button:not(.primary)) { background: #3c3c3c; color: #e3e3e3; }
  .dark .dlgw :global(.dlg-c input) { background: #1f1f1f; color: #e3e3e3; border-color: #5f5f5f; }
  .crp :global(.find) { right: 0; width: 100%; border-radius: 0; }
</style>
