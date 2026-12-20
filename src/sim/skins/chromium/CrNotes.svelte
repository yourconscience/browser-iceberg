<!-- Notes beside the page (Yandex, QQ, 360): kept in this browser, with a link back to the page they came from. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";

  interface Note { id: number; text: string; url?: string; title?: string; at: number }
  let { cr }: { cr: Cr } = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  // svelte-ignore state_referenced_locally
  let notes = $state<Note[]>(cr.sim.getState<Note[]>("cr.notes", []));
  $effect(() => { sim.setState("cr.notes", $state.snapshot(notes)); });
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  function add(link: boolean) {
    const sel = getSelection()?.toString().trim() ?? "";
    notes = [{ id: Date.now(), text: link ? sel : "", at: Date.now(), ...(link ? { url: sim.url, title: sim.tab?.title } : {}) }, ...notes];
  }
  const when = (at: number) => new Date(at).toLocaleTimeString(cr.ru ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" });
</script>

<aside class="side nt" aria-label={t("Заметки", "Notes")}>
  <header><Icon name="note" size="18px" /><b>{t("Заметки", "Notes")}</b><button class="ib" onclick={() => (cr.panel = null)} aria-label={t("Закрыть заметки", "Close notes")}><Icon name="x" size="18px" /></button></header>
  <div class="bt"><button onclick={() => add(false)}><Icon name="plus" size="15px" />{t("Новая", "New note")}</button><button disabled={!pageOk} onclick={() => add(true)}><Icon name="link" size="15px" />{t("О странице", "About this page")}</button></div>
  <div class="sc">
    {#each notes as n (n.id)}
      <div class="n">
        <textarea bind:value={n.text} rows={Math.min(8, Math.max(3, n.text.split("\n").length + Math.floor(n.text.length / 38)))} placeholder={t("Текст заметки", "Write something")} aria-label={t("Текст заметки", "Note text")}></textarea>
        {#if n.url}<button class="ln" onclick={() => sim.go(n.url!)}><Icon name="globe" size="14px" /><span>{n.title}</span></button>{/if}
        <div class="nf"><small>{when(n.at)}</small><button class="ib" onclick={() => (notes = notes.filter((x) => x.id !== n.id))} aria-label={t("Удалить заметку", "Delete note")} title={t("Удалить", "Delete")}><Icon name="trash" size="16px" /></button></div>
      </div>
    {:else}<div class="em"><Icon name="note-pencil" size="44px" /><p>{t("Запишите мысль или сохраните цитату: выделите текст на странице и нажмите «О странице».", "Jot something down, or select text on the page and press “About this page” to keep a quote.")}</p></div>{/each}
  </div>
</aside>

<style>
  .side { width: var(--side-w, 320px); flex: none; display: flex; flex-direction: column; min-height: 0; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); border-left: 1px solid var(--cr-sep-soft, #e3e3e3); font: 13px/1.4 var(--cr-font, system-ui); }
  header { display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 8px 0 18px; flex: none; } header b { flex: 1; font-weight: 500; font-size: 14px; }
  .ib { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; } .ib:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .bt { display: flex; gap: 8px; padding: 0 12px 10px; } .bt button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 34px; border: 0; border-radius: 10px; background: var(--cr-omni, #f1f3f4); color: inherit; font: inherit; cursor: default; } .bt button:hover:not(:disabled) { background: var(--cr-omni-hover, #e6e8ea); } .bt button:disabled { opacity: .45; }
  .sc { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 16px; display: grid; gap: 10px; align-content: start; }
  .n { display: grid; gap: 4px; padding: 10px 12px 6px; border-radius: 14px; background: var(--note-bg, #fff6cf); color: #2b2716; }
  textarea { width: 100%; box-sizing: border-box; resize: none; border: 0; outline: 0; background: transparent; color: inherit; font: 14px/1.4 var(--cr-font, system-ui); }
  .ln { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border: 0; border-radius: 8px; background: rgba(0, 0, 0, .07); color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; } .ln span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nf { display: flex; align-items: center; justify-content: space-between; } .nf small { opacity: .6; } .nf .ib { color: inherit; opacity: .7; width: 28px; height: 28px; }
  .em { display: grid; justify-items: center; gap: 10px; padding: 48px 16px; text-align: center; color: var(--cr-muted, #5e5e5e); } .em p { margin: 0; }
</style>
