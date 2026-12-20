<!-- The contents of the sidebar: history, bookmarks, synced tabs, and Customize sidebar. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isWeb } from "../gecko.svelte";
  import { clearHistory } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk, width = 300 }: { gk: Gk; width?: number } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let q = $state("");
  let sort = $state<"date" | "site" | "last">("date");
  let folded = $state<Record<string, boolean>>({});
  let syncing = $state(false);
  const id = $derived(gk.sidebar ?? "history");
  const TITLE = $derived({ history: T("История", "History"), bookmarks: T("Закладки", "Bookmarks"), synced: T("Вкладки с других устройств", "Tabs from other devices"), customize: T("Настройка боковой панели", "Customize sidebar") } as Record<string, string>);
  const hit = (a: string, b: string) => !q.trim() || (a + " " + b).toLowerCase().includes(q.trim().toLowerCase());
  const visits = $derived([...sim.visits].reverse().filter((v) => hit(v.title, v.url)));
  const groups = $derived.by(() => {
    if (!visits.length) return [];
    if (sort === "last") return [["", visits] as [string, typeof visits]];
    if (sort === "date") return [[T("Сегодня", "Today"), visits] as [string, typeof visits]];
    const m = new Map<string, typeof visits>();
    for (const v of visits) m.set(hostOf(v.url), [...(m.get(hostOf(v.url)) ?? []), v]);
    return [...m].sort((a, b) => a[0].localeCompare(b[0]));
  });
  const FOLD = $derived([["toolbar", T("Панель закладок", "Bookmarks Toolbar")], ["menu", T("Меню закладок", "Bookmarks Menu")], ["other", T("Другие закладки", "Other Bookmarks")]] as const);
  const inFold = (f: string) => sim.bookmarks.filter((b) => (gk.bmFolder[b.url] ?? "toolbar") === f && hit(b.title, b.url));
  function bmMenu(e: MouseEvent, b: { url: string; title: string }) {
    gk.openMenu(e, [
      { label: T("Открыть в новой вкладке", "Open in new tab"), act: () => sim.newTab(b.url) },
      { label: T("Переименовать...", "Edit bookmark..."), act: () => sim.prompt(T("Имя", "Name"), b.title, (v) => { sim.toggleBookmark(b.url); sim.toggleBookmark(b.url, v || b.title); }, { title: T("Изменить закладку", "Edit bookmark") }) },
      { label: T("Переместить в папку", "Move to folder"), sub: FOLD.map(([f, l]) => ({ label: l, checked: (gk.bmFolder[b.url] ?? "toolbar") === f, act: () => (gk.bmFolder = { ...gk.bmFolder, [b.url]: f }) })) },
      { label: T("Удалить", "Delete"), act: () => sim.toggleBookmark(b.url) },
    ]);
  }
  const TOOLS = $derived([["history", T("История", "History")], ["bookmarks", T("Закладки", "Bookmarks")], ...(gk.brand.sync ? [["synced", TITLE.synced]] : [])] as [string, string][]);
  const off = $derived((gk.x.sideOff ?? []) as string[]);
</script>

<div class="gk-sp" style:width="{width}px">
  <div class="gk-sp-h"><span class="ttl">{TITLE[id] ?? ""}</span>
    {#if id === "history"}<button class="gk-tb" onclick={(e) => gk.openMenu(e, [{ label: T("По дате", "Sort by date"), checked: sort === "date", act: () => (sort = "date") }, { label: T("По сайту", "Sort by site"), checked: sort === "site", act: () => (sort = "site") }, { label: T("По последнему посещению", "Sort by last visited"), checked: sort === "last", act: () => (sort = "last") }, { sep: true }, { label: T("Удалить историю...", "Clear history..."), act: () => clearHistory(gk) }])} aria-label={T("Параметры", "Options")}><GkIcon n="dots-three" size="18px" /></button>{/if}
    <button class="gk-tb" onclick={() => (gk.sidebar = null)} aria-label={T("Закрыть боковую панель", "Close sidebar")}><GkIcon n="x" size="14px" /></button></div>
  {#if id === "history" || id === "bookmarks"}
    <div class="gk-sp-s"><input class="gk-field" bind:value={q} placeholder={id === "history" ? T("Поиск в истории", "Search history") : T("Поиск в закладках", "Search bookmarks")} aria-label={T("Поиск", "Search")} /></div>
  {/if}
  <div class="gk-sp-list">
    {#if id === "history"}
      {#each groups as [g, list] (g)}
        {#if g}<button class="gk-sp-grp fold" onclick={() => (folded[g] = !folded[g])}><GkIcon n={folded[g] ? "caret-right" : "caret-down"} size="11px" />{g}</button>{/if}
        {#if !folded[g]}{#each list as v (v.url)}
          <div class="rw"><button class="gk-pi" class:hi={v.url === sim.url} onclick={() => sim.go(v.url)} title={v.url}><GkFav {gk} url={v.url} /><span class="lbl">{v.title || v.url}</span></button><button class="gk-tb del" onclick={() => (sim.visits = sim.visits.filter((x) => x.url !== v.url))} aria-label={T("Удалить из истории", "Delete from history")}><GkIcon n="x" size="12px" /></button></div>
        {/each}{/if}
      {:else}<p class="nil">{gk.noHistory ? T(`${gk.brand.name} не запоминает историю в этом окне.`, `${gk.brand.name} does not remember history in this window.`) : q ? T("Ничего не найдено.", "No results.") : T("Здесь появятся посещённые страницы.", "Pages you visit will show up here.")}</p>{/each}
    {:else if id === "bookmarks"}
      {#each FOLD as [f, l] (f)}
        {@const list = inFold(f)}
        <button class="gk-pi" onclick={() => (folded[f] = !folded[f])}><GkIcon n={folded[f] ? "caret-right" : "caret-down"} size="11px" /><GkIcon n={folded[f] ? "folder" : "folder-open"} /><span class="lbl">{l}</span><span class="key">{list.length}</span></button>
        {#if !folded[f]}{#each list as b (b.url)}<button class="gk-pi in" class:hi={b.url === sim.url} onclick={() => sim.go(b.url)} oncontextmenu={(e) => bmMenu(e, b)} title={b.url}><GkFav {gk} url={b.url} /><span class="lbl">{b.title}</span></button>{/each}{/if}
      {/each}
      {#if isWeb(sim.url) && !sim.isBookmarked()}<button class="gk-pi add" onclick={() => sim.toggleBookmark()}><GkIcon n="plus" /><span class="lbl">{T("Добавить текущую страницу", "Bookmark this page")}</span></button>{/if}
    {:else if id === "synced"}
      {#if gk.account}
        <p class="nil"><b>{gk.account}</b><br />{syncing ? T("Синхронизация...", "Syncing...") : T("Это устройство: вкладки ниже видны на других ваших устройствах.", "This device: the tabs below are visible on your other devices.")}</p>
        <div class="gk-sp-grp">{{ win: "Windows 11", linux: "Linux", mac: "Mac" }[gk.brand.os]}</div>
        {#each sim.tabs.filter((t) => isWeb(t.h[t.i] ?? "")) as t (t.id)}<button class="gk-pi" onclick={() => sim.switchTab(sim.tabs.indexOf(t))}><GkFav {gk} url={t.h[t.i]} /><span class="lbl">{t.title}</span></button>{/each}
        <div class="bt"><button class="gk-btn" disabled={syncing} onclick={() => { syncing = true; setTimeout(() => { syncing = false; gk.syncedAt = Date.now(); }, 1000); }}>{T("Синхронизировать", "Sync now")}</button></div>
      {:else}
        <div class="sg"><GkIcon n="device-mobile" size="44px" /><b>{T("Вкладки со всех устройств", "See tabs from all your devices")}</b><p>{T("Войдите в аккаунт, чтобы видеть вкладки с телефона и других компьютеров.", "Sign in to see tabs from your phone and other computers.")}</p><button class="gk-btn primary" onclick={() => gk.openAbout("about:preferences#sync")}>{T("Войти", "Sign in")}</button></div>
      {/if}
    {:else}
      <div class="cs">
        {#if gk.defaults["sidebar.verticalTabs"] !== undefined}<label><input type="checkbox" checked={gk.vertical} onchange={() => gk.setPref("sidebar.verticalTabs", !gk.vertical)} /> {T("Вертикальные вкладки", "Vertical tabs")}</label>{/if}
        <h4>{T("Положение боковой панели", "Sidebar position")}</h4>
        <label><input type="radio" name="sidepos" checked={!gk.x.sideRight} onchange={() => gk.setX("sideRight", false)} /> {T("Слева", "Show on the left")}</label>
        <label><input type="radio" name="sidepos" checked={!!gk.x.sideRight} onchange={() => gk.setX("sideRight", true)} /> {T("Справа", "Show on the right")}</label>
        <h4>{T("Инструменты", "Firefox tools").replace("Firefox", gk.brand.name)}</h4>
        {#each TOOLS as [t, l] (t)}<label><input type="checkbox" checked={!off.includes(t)} onchange={() => gk.setX("sideOff", off.includes(t) ? off.filter((x) => x !== t) : [...off, t])} /> {l}</label>{/each}
        <button class="gk-btn" onclick={() => gk.openAbout("about:addons")}>{T("Управление расширениями", "Manage extensions")}</button>
        <button class="gk-btn" onclick={() => gk.openAbout("about:preferences")}>{T("Настройки", "Manage settings")}</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .gk-sp { max-width: 100%; }
  .fold { width: 100%; border: 0; background: transparent; display: flex; align-items: center; gap: 6px; text-align: left; }
  .rw { display: flex; align-items: center; } .rw .gk-pi { flex: 1; min-width: 0; } .del { opacity: 0; } .rw:hover .del, .del:focus { opacity: 1; }
  :global(.gk.compact) .del { opacity: 1; width: 40px; height: 40px; } :global(.gk.compact) .gk-sp-list .gk-pi { min-height: 44px; }
  .in { padding-left: 34px; } .add { color: var(--f-accent); margin-top: 8px; }
  .nil { margin: 12px 14px; color: var(--f-ink2); line-height: 1.45; } .bt { padding: 12px 8px; }
  .sg { display: grid; justify-items: center; gap: 10px; padding: 28px 18px; text-align: center; } .sg p { margin: 0 0 8px; color: var(--f-ink2); line-height: 1.45; }
  .cs { display: grid; gap: 10px; padding: 4px 10px; } .cs label { display: flex; align-items: center; gap: 8px; min-height: 24px; } .cs h4 { margin: 10px 0 0; } .cs .gk-btn { justify-self: start; } .cs input { accent-color: var(--f-accent); width: 16px; height: 16px; margin: 0; }
</style>
