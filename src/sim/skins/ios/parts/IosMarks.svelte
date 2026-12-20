<!-- Bookmarks, Reading List and History in one sheet, with search, editing and clearing. -->
<script lang="ts" module>
  export interface ReadItem { url: string; title: string; at: number; read: boolean }
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { ago, hostOf } from "$sim/skins/webkit/wk.svelte";
  import IosSheet from "./IosSheet.svelte";
  import IosFav from "./IosFav.svelte";
  type View = "marks" | "reading" | "history";
  interface Props { sim: Sim; view?: View; reading: ReadItem[]; onread: (r: ReadItem[]) => void; onopen: (url: string) => void; onclose: () => void; views?: View[]; title?: string }
  let { sim, view = $bindable("marks"), reading, onread, onopen, onclose, views = ["marks", "reading", "history"], title }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const NAMES = $derived<Record<View, [string, string]>>({ marks: [T("Закладки", "Bookmarks"), "book-open"], reading: [T("Список для чтения", "Reading List"), "book-open-text"], history: [T("История", "History"), "clock"] });
  let q = $state("");
  let edit = $state(false);
  const ok = (u: string, t: string) => !q || (u + " " + t).toLowerCase().includes(q.toLowerCase());
  const list = $derived(
    view === "marks" ? sim.bookmarks.filter((b) => ok(b.url, b.title)).map((b) => ({ url: b.url, title: b.title, sub: hostOf(b.url), dim: false }))
    : view === "reading" ? reading.filter((r) => ok(r.url, r.title)).map((r) => ({ url: r.url, title: r.title, sub: hostOf(r.url) + (r.read ? "" : T(" · не прочитано", " · unread")), dim: r.read }))
    : [...sim.visits].reverse().filter((v) => ok(v.url, v.title)).map((v) => ({ url: v.url, title: v.title, sub: `${hostOf(v.url)} · ${ago(sim, v.at)}`, dim: false })),
  );
  function del(u: string) {
    if (view === "marks") sim.toggleBookmark(u);
    else if (view === "reading") onread(reading.filter((r) => r.url !== u));
    else sim.visits = sim.visits.filter((v) => v.url !== u);
  }
  function open(u: string) {
    if (view === "reading") onread(reading.map((r) => (r.url === u ? { ...r, read: true } : r)));
    onopen(u); onclose();
  }
  function clear() { sim.confirm(T("История этого браузера будет удалена с iPhone.", "This browser's history will be removed from the iPhone."), () => { sim.visits = []; }, { title: T("Очистить историю?", "Clear history?"), buttons: [{ label: T("Очистить", "Clear"), primary: true, act: () => (sim.visits = []) }, { label: T("Отмена", "Cancel") }] }); }
</script>

<IosSheet full title={title ?? NAMES[view][0]} {onclose}>
  {#snippet left()}<button class="ed" onclick={() => (edit = !edit)} disabled={!list.length}>{edit ? T("Готово", "Done") : T("Править", "Edit")}</button>{/snippet}
  {#if views.length > 1}
    <div class="seg" role="tablist">{#each views as v (v)}<button role="tab" aria-selected={view === v} aria-label={NAMES[v][0]} onclick={() => { view = v; edit = false; }}><Icon name={NAMES[v][1]} size="21px" /></button>{/each}</div>
  {/if}
  <label class="q"><Icon name="magnifying-glass" size="17px" /><input bind:value={q} placeholder={T("Поиск", "Search") + ": " + NAMES[view][0].toLowerCase()} autocomplete="off" spellcheck="false" /></label>
  {#if list.length}
    <div class="i26-list">
      {#each list as x (x.url)}
        <div class="i26-row" class:dim={x.dim}>
          {#if edit}<button class="del" onclick={() => del(x.url)} aria-label={T("Удалить", "Delete") + " " + x.title}><Icon name="minus-circle" size="24px" /></button>{/if}
          <button class="op" onclick={() => open(x.url)}><IosFav url={x.url} size={32} /><span class="grow"><b>{x.title}</b><small>{x.sub}</small></span></button>
        </div>
      {/each}
    </div>
    {#if view === "history"}<div class="i26-list"><button class="i26-row red" onclick={clear}><span class="grow">{T("Очистить историю...", "Clear History...")}</span></button></div>{/if}
  {:else}
    <div class="none"><Icon name={NAMES[view][1]} size="46px" /><b>{q ? T("Ничего не найдено", "No Results") : view === "marks" ? T("Закладок нет", "No Bookmarks") : view === "reading" ? T("Список пуст", "No Reading List Items") : T("Истории нет", "No History")}</b><span>{view === "reading" ? T("Добавляйте страницы из меню «Поделиться».", "Add pages from the Share menu.") : view === "marks" ? T("Добавляйте закладки из меню страницы.", "Add bookmarks from the page's menu.") : T("Здесь появятся открытые страницы.", "Pages you visit appear here.")}</span></div>
  {/if}
</IosSheet>

<style>
  .ed { justify-self: start; min-width: 44px; height: 44px; padding: 0 2px; border: 0; background: none; color: var(--c-blue) !important; font-size: 15px !important; white-space: nowrap; }
  .ed:disabled { color: var(--c-ink3) !important; }
  .seg { display: flex; margin: 0 16px 12px; padding: 3px; border-radius: 99px; background: var(--c-fill); }
  .seg button { flex: 1; height: 40px; display: grid; place-items: center; border: 0; border-radius: 99px; background: none; } .seg [aria-selected="true"] { background: var(--c-cell); box-shadow: 0 1px 4px rgba(0, 0, 0, .12); }
  .q { display: flex; align-items: center; gap: 8px; height: 44px; margin: 0 16px 14px; padding: 0 14px; border-radius: 99px; background: var(--c-fill); color: var(--c-ink2); }
  .q input { flex: 1; min-width: 0; border: 0; background: none; color: var(--c-ink); outline: 0 !important; font-size: 16px; }
  .i26-row { padding: 0; } .i26-row.red { padding: 0 16px; }
  .op { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 6px 16px; border: 0; background: none; text-align: left; } .op:active { background: var(--c-fill2); }
  .op b { display: block; font-weight: 500; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .op .grow { flex: 1; min-width: 0; }
  .dim .op { opacity: .55; }
  .del { width: 48px; height: 48px; margin-right: -12px; display: grid; place-items: center; border: 0; background: none; color: var(--c-red) !important; }
  .none { margin: 16vh 40px 0; display: grid; justify-items: center; gap: 8px; text-align: center; color: var(--c-ink2); } .none b { color: var(--c-ink); font-size: 20px; } .none span { font-size: 15px; }
</style>
