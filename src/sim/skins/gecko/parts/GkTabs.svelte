<!-- The horizontal tab strip: Firefox View, tabs and tab groups, new tab, list of all tabs. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { groupColor } from "../gecko.svelte";
  import { groupMenu } from "../gkmenus";
  import { classicMenus } from "../classic";
  import GkTab from "./GkTab.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkWinCtl from "./GkWinCtl.svelte";
  let { gk, start, show, winctl = true }: { gk: Gk; start?: Snippet; /** Which tabs belong here (workspaces). */ show?: (id: number) => boolean; winctl?: boolean } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const rows = $derived.by(() => {
    const out: ({ g: number } | { i: number; id: number })[] = [];
    const seen = new Set<number>();
    sim.tabs.forEach((t, i) => {
      if (show && !show(t.id)) return;
      const g = gk.groupOf(t.id);
      if (g && !seen.has(g.id)) { seen.add(g.id); out.push({ g: g.id }); }
      if (g?.collapsed && i !== sim.ti) return;
      out.push({ i, id: t.id });
    });
    return out;
  });
  function stripMenu(gk: Gk): Item[] {
    if (gk.classic) return [{ label: T("Новая вкладка", "New Tab"), act: () => gk.newTab() }, { label: T("Вернуть закрытую вкладку", "Undo Close Tab"), disabled: !gk.sim.closed.length, act: () => gk.sim.reopenClosed() }, { sep: true }, ...(classicMenus(gk, { options: () => {} })[2].items[0].items as Item[])];
    const vis = gk.pref<string>("browser.toolbars.bookmarks.visibility");
    const v = (k: string, l: string): Item => ({ label: l, checked: vis === k, act: () => gk.setPref("browser.toolbars.bookmarks.visibility", k) });
    return [
      { label: T("Новая вкладка", "New tab"), act: () => gk.newTab() },
      { label: T("Закладки для всех вкладок", "Bookmark all tabs"), act: () => { let n = 0; for (const t of gk.sim.tabs) { const u = t.h[t.i] ?? ""; if (u && u !== "newtab" && !u.startsWith("about:") && !gk.sim.isBookmarked(u)) { gk.sim.toggleBookmark(u, t.title); n++; } } gk.say(T(`Добавлено закладок: ${n}`, `Bookmarks added: ${n}`)); } },
      { label: T("Восстановить закрытую вкладку", "Reopen closed tab"), disabled: !gk.sim.closed.length, act: () => gk.sim.reopenClosed() },
      { sep: true },
      ...(gk.brand.os !== "mac" ? [{ label: T("Панель меню", "Menu bar"), checked: gk.menubar, act: () => (gk.menubar = !gk.menubar) }] : []),
      { label: T("Панель закладок", "Bookmarks toolbar"), sub: [v("always", T("Всегда", "Always show")), v("newtab", T("На новой вкладке", "Only show on New Tab")), v("never", T("Никогда", "Never show"))] },
      ...(gk.defaults["sidebar.verticalTabs"] !== undefined ? [{ label: gk.vertical ? T("Горизонтальные вкладки", "Turn off vertical tabs") : T("Вертикальные вкладки", "Turn on vertical tabs"), act: () => gk.setPref("sidebar.verticalTabs", !gk.vertical) }] : []),
      { label: T("Настроить панель инструментов...", "Customize toolbar..."), act: () => gk.openAbout("about:customizing") },
    ];
  }
</script>

<div class="gk-tbar" role="presentation" oncontextmenu={(e) => gk.openMenu(e, stripMenu(gk))} ondblclick={(e) => { if (e.target === e.currentTarget || (e.target as Element).classList.contains("gk-tabs")) gk.toggleMax(); }}>
  {@render start?.()}
  {#if gk.brand.view && !gk.priv}
    <button class="gk-tb fv" class:on={sim.url.startsWith("about:firefoxview")} onclick={() => gk.openAbout("about:firefoxview")} title={T("Firefox View: недавний просмотр", "View recent browsing across windows and devices")} aria-label="Firefox View"><GkIcon n="ff-view" size="18px" /></button>
    <span class="vs"></span>
  {/if}
  <div class="gk-tabs" role="tablist">
    {#each rows as r ("g" in r ? "g" + r.g : r.id)}
      {#if "g" in r}
        {@const g = gk.groups.find((x) => x.id === r.g)!}
        <button class="gk-glabel" class:empty={!g.name} class:collapsed={g.collapsed} data-anchor="group-{g.id}" style:--g={groupColor(g.color)} onclick={() => (g.collapsed = !g.collapsed)} oncontextmenu={(e) => { e.stopPropagation(); gk.openMenu(e, groupMenu(gk, g.id)); }} title={g.collapsed ? T("Развернуть группу", "Expand group") : T("Свернуть группу", "Collapse group")} aria-label={g.name || T("Безымянная группа", "Unnamed group")}>{g.name}</button>
      {:else}<GkTab {gk} t={sim.tabs[r.i]} i={r.i} />{/if}
    {/each}
    <button class="gk-tb gk-newtab" onclick={() => { gk.newTab(); gk.urlFocus++; }} oncontextmenu={(e) => { e.stopPropagation(); gk.openMenu(e, [{ label: T("Новая вкладка", "New tab"), act: () => gk.newTab() }, ...(gk.brand.privateTabs ? [{ label: T("Новая приватная вкладка", "New private tab"), act: () => gk.newPrivateTab() }] : []), { label: T("Новое окно", "New window"), act: () => gk.newWindow(false) }]); }} title={T("Открыть новую вкладку (Ctrl+T)", "Open a new tab (Ctrl+T)")} aria-label={T("Новая вкладка", "New tab")}><GkIcon n="plus" /></button>
  </div>
  {#if gk.priv}<span class="gk-privmask"><GkIcon n="mask" size="18px" />{T("Приватный просмотр", "Private browsing")}</span>{/if}
  <button class="gk-tb" class:open={gk.panel?.id === "alltabs"} data-anchor="alltabs" onclick={() => gk.openPanel("alltabs")} title={T("Список всех вкладок", "List all tabs")} aria-label={T("Список всех вкладок", "List all tabs")}><GkIcon n="caret-down" /></button>
  {#if winctl}<GkWinCtl {gk} />{/if}
</div>

<style>
  .fv { margin: 0 2px 0 6px; } .vs { width: 1px; height: 20px; align-self: center; background: currentColor; opacity: .25; margin: 0 4px; }
</style>
