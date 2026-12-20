<!--
  The phone layout, after Firefox for Android: address bar on top, navigation bar at the bottom,
  a tab tray with normal and private tabs, and menus as bottom sheets.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { tabMenu } from "../gkmenus";
  import { display } from "$lib/sim.svelte";
  import { isWeb } from "../gecko.svelte";
  import GkContent from "./GkContent.svelte";
  import GkUrl from "./GkUrl.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  import GkStatic from "./GkStatic.svelte";
  import GkSidePanel from "./GkSidePanel.svelte";
  interface Props { gk: Gk; own?: Snippet<[string]>; has?: (route: string) => boolean; menuExtra?: (link: string | null) => Item[]; onlink?: (e: MouseEvent, href: string) => boolean; top?: Snippet; show?: (id: number) => boolean; cls?: string; trayTop?: Snippet }
  let { gk, own, has, menuExtra, onlink, top, show, cls = "", trayTop }: Props = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let tray = $state(false);
  let want = $state<"normal" | "private">("normal");
  const tabs = $derived(sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => !show || show(t.id)));
  const other = $derived(gk.wins.find((w) => w.priv !== gk.priv));
  const seg = $derived(gk.priv ? "private" : "normal");
  function openTray() { want = seg; tray = true; }
  function setSeg(s: "normal" | "private") {
    want = s;
    if (s !== seg && other) gk.focusWindow(other.id);
  }
  function add() {
    if (want === seg) gk.newTab(); else if (other) { gk.focusWindow(other.id); gk.newTab(); } else gk.newWindow(want === "private");
    tray = false;
  }
</script>

<div class="gk-win ph {cls}">
  <div class="gk-m-top">
    {@render top?.()}
    <GkUrl {gk} minimal shield={gk.brand.kind !== "zen"} placeholder={T("Искать или ввести адрес", "Search or enter address")} />
    {#if gk.brand.security}<button class="gk-tb" data-anchor="security" onclick={() => gk.openPanel("security")} aria-label={T("Уровень безопасности", "Security level")}><GkIcon n={"lv-" + gk.level} size="20px" /></button>{/if}
  </div>
  <div class="gk-main"><GkContent {gk} {own} {has} {menuExtra} {onlink} />
    {#if gk.sidebar}<div class="side"><GkSidePanel {gk} width={600} /></div>{/if}
  </div>
  <div class="gk-m-bot" role="toolbar" tabindex="-1" aria-label={T("Навигация", "Navigation")}>
    <button class="gk-tb" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" size="22px" /></button>
    <button class="gk-tb" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={T("Вперёд", "Forward")}><GkIcon n="arrow-right" size="22px" /></button>
    {#if isWeb(sim.url)}<button class="gk-tb" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><GkIcon n={sim.tab?.busy ? "x" : "arrow-clockwise"} size="22px" /></button>
    {:else}<button class="gk-tb" onclick={() => gk.urlFocus++} aria-label={T("Поиск", "Search")}><GkIcon n="magnifying-glass" size="22px" /></button>{/if}
    <button class="gk-tb" onclick={openTray} aria-label={T("Вкладки", "Tabs") + ": " + tabs.length}><span class="gk-count">{tabs.length}</span></button>
    <button class="gk-tb" data-anchor="appmenu" onclick={() => gk.openPanel("appmenu")} aria-label={T("Меню", "Menu")}><GkIcon n="dots-three-vertical" size="22px" /></button>
  </div>

  {#if tray}
    <div class="gk-tray">
      <div class="gk-tray-h">
        <button class="gk-tb" onclick={() => (tray = false)} aria-label={T("Закрыть список вкладок", "Close tabs tray")}><GkIcon n="x" size="20px" /></button>
        {#if gk.brand.alwaysPrivate}<span class="cap">{T("Вкладки", "Tabs")}: {tabs.length}</span>{:else}
          <div class="gk-tray-seg" role="tablist">
            <button role="tab" aria-selected={want === "normal"} class:on={want === "normal"} onclick={() => setSeg("normal")}><GkIcon n="tabs" size="18px" />{T("Обычные", "Normal")}</button>
            <button role="tab" aria-selected={want === "private"} class:on={want === "private"} onclick={() => setSeg("private")}><GkIcon n="mask" size="18px" />{T("Приватные", "Private")}</button>
          </div>{/if}
        <button class="gk-tb" disabled={want !== seg} onclick={() => { gk.closeTabs(tabs.map((x) => x.t.id)); }} title={T("Закрыть все", "Close all tabs")} aria-label={T("Закрыть все вкладки", "Close all tabs")}><GkIcon n="trash" size="20px" /></button>
      </div>
      {@render trayTop?.()}
      {#if want === seg}
        <div class="gk-tray-grid">
          {#each tabs as { t, i } (t.id)}
            {@const u = t.h[t.i] ?? ""}
            <div class="gk-card" class:on={i === sim.ti} role="group">
              <div class="ch"><GkFav {gk} url={u} /><span>{gk.titleOf(t)}</span><button class="cx" onclick={() => gk.closeTab(i)} aria-label={T("Закрыть вкладку", "Close tab")}><GkIcon n="x" size="14px" /></button></div>
              <button class="thumb" onclick={() => { sim.switchTab(i); tray = false; }} oncontextmenu={(e) => gk.openMenu(e, tabMenu(gk, i))} aria-label={gk.titleOf(t)}>
                {#if isWeb(u)}<GkStatic {gk} url={u} page={t.page ?? undefined} scale={0.42} inert />{:else}<GkFav {gk} url={u} />{/if}</button>
              {#if isWeb(u)}<small>{display(u, true)}</small>{/if}
            </div>
          {/each}
        </div>
      {:else}
        <div class="nop"><GkIcon n={want === "private" ? "mask" : "tabs"} size="54px" /><p>{want === "private" ? T("Приватных вкладок нет. Страницы, открытые в них, не попадают в историю.", "No private tabs. Pages you open in them stay out of your history.") : T("Обычных вкладок нет.", "No normal tabs open.")}</p></div>
      {/if}
      <button class="gk-fab" onclick={add}><GkIcon n="plus" size="18px" />{want === "private" ? T("Приватная вкладка", "Private tab") : T("Новая вкладка", "New tab")}</button>
    </div>
  {/if}
</div>

<style>
  .ph :global(.gk-ub) { min-width: 36px; height: 40px; }
  .side { position: absolute; inset: 0; z-index: 10; display: flex; background: var(--f-tool); } .side :global(.gk-sp) { border: 0; }
  .cap { flex: 1; text-align: center; font-weight: 600; font-size: 16px; }
  .thumb { border: 0; padding: 0; width: 100%; text-align: left; } .thumb :global(.gk-static) { pointer-events: none; }
  .gk-card small { padding: 6px 10px 8px; color: var(--f-ink2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cx { min-width: 40px; min-height: 36px; }
  .nop { flex: 1; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 30px 40px 120px; text-align: center; color: var(--f-ink2); line-height: 1.45; } .nop p { margin: 0; }
  .gk-tray-h .gk-tb { width: 44px; height: 44px; }
</style>
