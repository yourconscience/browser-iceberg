<!--
  The share sheet. Every row does something real: copy, save to the Reading List or bookmarks, put an
  icon on the Home Screen, find on the page, print, save a file, or open the page in another browser
  of this phone.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { nameOf } from "$lib/catalog";
  import { printPage, savePage } from "$sim/parts/menus";
  import { copyText, hostOf } from "$sim/skins/webkit/wk.svelte";
  import IosSheet from "./IosSheet.svelte";
  import IosFav from "./IosFav.svelte";
  import { phoneOf, PHONE_APPS } from "./phone.svelte";
  export interface Extra { label: string; icon: string; act: () => void }
  interface Props { sim: Sim; onclose: () => void; flash: (m: string, act?: { label: string; run: () => void }) => void; onfind: () => void; extra?: Extra[]; url?: string; title?: string }
  let { sim, onclose, flash, onfind, extra = [], url: url0, title: title0 }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // The page this sheet was opened for: it must not change while the sheet is up.
  // svelte-ignore state_referenced_locally
  const url = url0 ?? sim.url, title = title0 ?? sim.tab?.title ?? url;
  const here = $derived(url === sim.url);
  let clip = $state(false);
  let name = $state("");
  let input = $state<HTMLInputElement>();
  const short = (t: string) => t.split(/[:(]/)[0].trim().slice(0, 24) || hostOf(url);
  const others = PHONE_APPS.filter((b) => b.id !== sim.b.id);
  const run = (f: () => void) => () => { onclose(); f(); };
  const actions = $derived<Extra[]>([
    ...extra,
    { label: T("На экран «Домой»", "Add to Home Screen"), icon: "plus-circle", act: () => { name = short(title); clip = true; setTimeout(() => { input?.focus(); input?.select(); }, 60); } },
    ...(here ? [{ label: T("Найти на странице", "Find on Page"), icon: "magnifying-glass", act: run(onfind) }] : []),
    { label: sim.isBookmarked(url) ? T("Удалить закладку", "Remove Bookmark") : T("Добавить закладку", "Add Bookmark"), icon: "book-open", act: run(() => { const was = sim.isBookmarked(url); sim.toggleBookmark(url, title); flash(was ? T("Закладка удалена", "Bookmark removed") : T("Закладка добавлена", "Bookmark added")); }) },
    { label: T("Сохранить в «Заметки»", "Add to Notes"), icon: "note", act: run(() => { phone.addNote(title, url); flash(T("Сохранено в «Заметки»", "Saved to Notes")); }) },
    ...(here ? [
      { label: T("Сохранить в «Файлы»", "Save to Files"), icon: "folder", act: run(() => { savePage(sim); flash(T("Страница сохранена файлом", "Page saved as a file")); }) },
      { label: T("Напечатать", "Print"), icon: "printer", act: run(() => printPage(sim)) },
    ] : []),
  ]);
  function add() {
    phone.addClip(url, name.trim() || short(title));
    onclose();
    flash(T(`«${name.trim() || short(title)}» на экране «Домой»`, `“${name.trim() || short(title)}” is on the Home Screen`), { label: T("Показать", "Show"), run: () => (phone.home = true) });
  }
</script>

<IosSheet label={T("Поделиться", "Share")} title={T("На экран «Домой»", "Add to Home Screen")} onclose={clip ? () => (clip = false) : onclose} ondone={clip ? add : undefined} done={T("Добавить", "Add")} head={clip ? undefined : head}>
  {#if clip}
    <form class="clip" onsubmit={(e) => { e.preventDefault(); add(); }}>
      <IosFav {url} size={64} />
      <div><input bind:this={input} bind:value={name} aria-label={T("Название", "Name")} autocomplete="off" spellcheck="false" /><span>{hostOf(url)}</span></div>
    </form>
    <p class="i26-f note">{T("На экране «Домой» появится значок, который сразу откроет этот сайт.", "An icon will be added to your Home Screen so you can quickly access this website.")}</p>
  {:else}
    <div class="apps">
      <button onclick={() => { copyText("http://" + url); onclose(); flash(T("Ссылка скопирована", "Link copied")); }}><span class="ai c1"><Icon name="copy" size="28px" /></span>{T("Копировать", "Copy")}</button>
      {#each others as b (b.id)}
        <button onclick={() => { onclose(); phone.openIn(b.id, url); }}><span class="ai" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span>{nameOf(b, sim.lang).replace(/ \(.*/, "")}</button>
      {/each}
    </div>
    <div class="i26-list">
      {#each actions as a (a.label)}<button class="i26-row" onclick={a.act}><span class="grow">{a.label}</span><Icon name={a.icon} size="22px" /></button>{/each}
    </div>
  {/if}
</IosSheet>

{#snippet head()}
  <div class="hd"><IosFav {url} size={44} /><div><b>{title}</b><span>{hostOf(url)}</span></div><button onclick={onclose} aria-label={T("Закрыть", "Close")}><Icon name="x" size="18px" /></button></div>
{/snippet}

<style>
  .hd { display: flex; align-items: center; gap: 12px; padding: 0 14px 14px 18px; }
  .hd div { flex: 1; min-width: 0; display: grid; }
  .hd b, .hd span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hd b { font-size: 15px; font-weight: 600; } .hd span { font-size: 13px; color: var(--c-ink2); }
  .hd button { width: 42px; height: 42px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--c-fill); }
  .apps { display: flex; gap: 12px; padding: 4px 16px 20px; overflow-x: auto; scrollbar-width: none; }
  .apps button { flex: 0 0 76px; display: grid; justify-items: center; gap: 7px; padding: 0; border: 0; background: none; font-size: 12px; line-height: 1.15; }
  .ai { width: 62px; height: 62px; border-radius: 16px; display: grid; place-items: center; font-weight: 750; font-size: 24px; color: #fff; }
  .ai.c1 { background: var(--c-cell); color: var(--c-ink); }
  .clip { margin: 4px 16px 18px; padding: 14px; display: flex; gap: 14px; align-items: center; border-radius: 26px; background: var(--c-cell); }
  .clip div { flex: 1; min-width: 0; }
  .clip input { width: 100%; height: 40px; padding: 0; border: 0; border-bottom: .5px solid var(--c-sep); background: none; color: inherit; outline: 0 !important; font-size: 17px; }
  .clip span { display: block; padding-top: 8px; font-size: 14px; color: var(--c-ink2); }
  .note { margin-top: 0; }
</style>
