<!-- The bookmarks toolbar: bookmarks from the toolbar folder, overflow menu, Other Bookmarks. -->
<script lang="ts">
  import type { Gk, Item } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  import { bgTab } from "../gkmenus";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const bar = $derived(sim.bookmarks.filter((b) => (gk.bmFolder[b.url] ?? "toolbar") === "toolbar"));
  const other = $derived(sim.bookmarks.filter((b) => (gk.bmFolder[b.url] ?? "toolbar") !== "toolbar"));
  let w = $state(0);
  const fit = $derived(Math.max(1, Math.floor((w - (other.length ? 150 : 40)) / 150)));
  const item = (b: { url: string; title: string }): Item => ({ label: b.title, icon: "fav:" + b.url, act: () => sim.go(b.url) });
  function menu(e: MouseEvent, b: { url: string; title: string }) {
    gk.openMenu(e, [
      { label: T("Открыть в новой вкладке", "Open in new tab"), act: () => bgTab(gk, b.url) },
      { label: T("Открыть в новом окне", "Open in new window"), act: () => { gk.newWindow(false); sim.go(b.url); } },
      { sep: true },
      { label: T("Переименовать...", "Edit bookmark..."), act: () => sim.prompt(T("Имя", "Name"), b.title, (v) => { sim.toggleBookmark(b.url); sim.toggleBookmark(b.url, v || b.title); }, { title: T("Изменить закладку", "Edit bookmark") }) },
      { label: T("Убрать с панели", "Move to Other Bookmarks"), act: () => (gk.bmFolder = { ...gk.bmFolder, [b.url]: "other" }) },
      { label: T("Удалить закладку", "Delete bookmark"), act: () => sim.toggleBookmark(b.url) },
      { sep: true },
      { label: T("Управление закладками", "Manage bookmarks"), act: () => { gk.launcher = true; gk.sidebar = "bookmarks"; } },
    ]);
  }
  function drop(e: MouseEvent, items: Item[]) { const r = (e.currentTarget as Element).getBoundingClientRect(); gk.openMenu({ clientX: r.left, clientY: r.bottom + 2 }, items); }
</script>

<div class="gk-bm" bind:clientWidth={w}>
  {#each bar.slice(0, fit) as b (b.url)}
    <button onclick={(e) => (e.ctrlKey || e.metaKey ? bgTab(gk, b.url) : sim.go(b.url))} oncontextmenu={(e) => menu(e, b)} title={b.url}><GkFav {gk} url={b.url} /><span>{b.title}</span></button>
  {:else}<span class="none">{T("Добавьте закладку (Ctrl+D), и она появится здесь.", "Bookmark a page (Ctrl+D) and it will appear here.")}</span>{/each}
  {#if bar.length > fit}<button class="other" onclick={(e) => drop(e, bar.slice(fit).map(item))} aria-label={T("Остальные закладки", "More bookmarks")}><GkIcon n="caret-double-right" size="13px" /></button>{/if}
  {#if other.length}<button class:other={bar.length <= fit} onclick={(e) => drop(e, other.map(item))}><GkIcon n="folder" /><span>{T("Другие закладки", "Other Bookmarks")}</span></button>{/if}
</div>

<style>
  .gk-bm span:not(:global(.gk-fav)) { overflow: hidden; text-overflow: ellipsis; }
  .none { color: var(--f-ink2); padding: 0 6px; }
</style>
