<!-- Notes with a little Markdown: list, editor, preview, a link to the page they were made on. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { fmtDay } from "./kit";
  import type { Notes } from "./office.svelte";
  interface Props { sim: Sim; notes: Notes; title: string; onclose?: () => void; class?: string }
  let { sim, notes, title, onclose, class: cls = "" }: Props = $props();
  let q = $state("");
  let preview = $state(false);
  let w = $state(0);
  let area = $state<HTMLTextAreaElement>();
  const wide = $derived(w > 640);
  const list = $derived(notes.list.v.filter((n) => !q || n.text.toLowerCase().includes(q.toLowerCase())));
  const head = (t: string) => t.split("\n")[0].replace(/^#+\s*|\*\*/g, "").trim() || sim.t("Новая заметка", "New note");
  const web = $derived(sim.url && sim.url !== "newtab" && !sim.url.startsWith("about:"));
  $effect(() => { if (wide && notes.cur === null && notes.list.v.length) notes.cur = notes.list.v[0].id; });
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const inl = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\b([a-z0-9]+\.ice(?:\/[^\s<]*)?)/g, '<a href="$1">$1</a>');
  const html = (t: string) => t.split("\n").map((l) => (/^#+ /.test(l) ? `<h3>${inl(l.replace(/^#+ /, ""))}</h3>` : /^- /.test(l) ? `<p class="li">${inl(l.slice(2))}</p>` : `<p>${inl(l) || "&nbsp;"}</p>`)).join("");
  function wrap(a: string, z = "", line = false) {
    const n = notes.note;
    if (!n || !area) return;
    let [s, e] = [area.selectionStart, area.selectionEnd];
    if (line) s = e = n.text.lastIndexOf("\n", s - 1) + 1;
    notes.edit(n.id, n.text.slice(0, s) + a + n.text.slice(s, e) + z + n.text.slice(e));
    queueMicrotask(() => { area?.focus(); area?.setSelectionRange(s + a.length, e + a.length); });
  }
</script>

<section class="nt-p {cls}" class:wide bind:clientWidth={w} aria-label={title}>
  <header><b>{title}</b>
    {#if web}<button class="ib" aria-label={sim.t("Заметка об этой странице", "Note about this page")} title={sim.t("Заметка об этой странице", "Note about this page")} onclick={() => { notes.add(`# ${sim.tab.title}\n`, sim.url); preview = false; }}><Icon name="link-simple" /></button>{/if}
    <button class="ib" aria-label={sim.t("Новая заметка", "New note")} title={sim.t("Новая заметка", "New note")} onclick={() => { notes.add(); preview = false; q = ""; }}><Icon name="plus" /></button>
    {#if onclose}<button class="ib" aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}
  </header>
  <div class="cols">
    <div class="list">
      <label><Icon name="magnifying-glass" /><input bind:value={q} placeholder={sim.t("Поиск заметок", "Search notes")} aria-label={sim.t("Поиск заметок", "Search notes")} /></label>
      {#each list as n (n.id)}<button class="n" class:on={n.id === notes.cur} onclick={() => (notes.cur = n.id === notes.cur && !wide ? null : n.id)}><Icon name="note" /><span><b>{head(n.text)}</b><small>{fmtDay(n.at, sim.lang)}</small></span></button>{:else}<p class="e">{q ? sim.t("Ничего не найдено.", "Nothing found.") : sim.t("Заметок нет. Нажмите «+», чтобы начать.", "No notes yet. Press + to start one.")}</p>{/each}
    </div>
    {#if notes.note}
      {@const n = notes.note}
      <div class="ed">
        <div class="tb">
          <button class="ib" aria-label={sim.t("Заголовок", "Heading")} disabled={preview} onclick={() => wrap("# ", "", true)}><Icon name="text-t" /></button>
          <button class="ib" aria-label={sim.t("Жирный", "Bold")} disabled={preview} onclick={() => wrap("**", "**")}><Icon name="text-b" /></button>
          <button class="ib" aria-label={sim.t("Список", "List")} disabled={preview} onclick={() => wrap("- ", "", true)}><Icon name="list-bullets" /></button>
          <button class="ib" class:on={preview} aria-pressed={preview} aria-label={sim.t("Просмотр", "Preview")} title={sim.t("Просмотр", "Preview")} onclick={() => (preview = !preview)}><Icon name="eye" /></button>
          <span></span>
          <button class="ib" aria-label={sim.t("Удалить заметку", "Delete note")} onclick={() => notes.remove(n.id)}><Icon name="trash" /></button>
        </div>
        {#if preview}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <div class="pv" onclick={(e) => { const a = (e.target as Element).closest("a"); if (a) { e.preventDefault(); sim.go(a.getAttribute("href")!); } }}>{@html html(n.text)}</div>
        {:else}<textarea bind:this={area} value={n.text} oninput={(e) => notes.edit(n.id, e.currentTarget.value)} aria-label={sim.t("Текст заметки", "Note text")} placeholder={sim.t("Пишите здесь", "Write here")}></textarea>{/if}
        {#if n.url}<button class="u" onclick={() => sim.go(n.url!)}><Icon name="globe" />{display(n.url, true)}</button>{/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .nt-p { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg); color: var(--k-ink); font-size: 13.5px; }
  header { display: flex; align-items: center; min-height: 50px; padding: 6px 8px 6px 14px; font-size: 15px; } header b { flex: 1; }
  .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: var(--k-r, 8px); background: transparent; font-size: 16px; cursor: pointer; } .ib:hover:not(:disabled) { background: var(--k-hi); } .ib:disabled { opacity: .35; } .ib.on { color: var(--k-acc); background: var(--k-hi); }
  .cols { flex: 1; min-height: 0; display: flex; flex-direction: column; } .wide .cols { flex-direction: row; }
  .list { flex: 1 1 45%; min-height: 110px; overflow: auto; padding: 0 8px 8px; } .wide .list { flex: 0 0 280px; border-right: 1px solid var(--k-line); }
  label { display: flex; align-items: center; gap: 8px; height: 34px; margin: 2px 2px 8px; padding: 0 10px; border-radius: var(--k-r, 8px); background: var(--k-field); border: 1px solid var(--k-line); color: var(--k-mut); } input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; }
  .n { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 5px 10px; border: 0; border-radius: var(--k-r, 8px); background: transparent; text-align: left; font-size: 17px; cursor: pointer; } .n:hover { background: var(--k-hi); } .n.on { background: var(--k-sel, var(--k-hi)); }
  .n span { min-width: 0; display: flex; flex-direction: column; font-size: 13.5px; } .n b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } small, .e { color: var(--k-mut); font-size: 12px; } .e { padding: 10px; }
  .ed { flex: 1 1 55%; min-height: 0; min-width: 0; display: flex; flex-direction: column; border-top: 1px solid var(--k-line); } .wide .ed { border-top: 0; } .tb { display: flex; padding: 4px 8px; border-bottom: 1px solid var(--k-line); } .tb span { flex: 1; }
  textarea, .pv { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; border: 0; outline: 0; resize: none; background: transparent; color: var(--k-ink); font: 14.5px/1.55 var(--dx-win); }
  .pv :global(h3) { margin: 0 0 8px; font-size: 18px; } .pv :global(p) { margin: 0 0 4px; } .pv :global(.li)::before { content: "•"; display: inline-block; width: 16px; color: var(--k-acc); } .pv :global(a) { color: var(--k-acc); }
  .u { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border: 0; border-top: 1px solid var(--k-line); background: transparent; color: var(--k-acc) !important; text-align: left; cursor: pointer; }
  @media (pointer: coarse) { .ib { width: 42px; height: 42px; } }
</style>
