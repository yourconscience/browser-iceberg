<!-- History, downloads and bookmarks lists, for side panels, flyouts and full pages. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { fav, fmtTime, fmtDay, download, type Dl } from "./kit";

  interface Props {
    sim: Sim;
    mode: "history" | "downloads" | "bookmarks";
    dls?: Dl[];
    ondls?: (v: Dl[]) => void;
    onopen?: () => void;
    page?: boolean;
    title?: string;
    class?: string;
  }
  let { sim, mode, dls = [], ondls, onopen, page = false, title, class: cls = "" }: Props = $props();
  let q = $state("");
  const s = $derived(q.trim().toLowerCase());
  const visits = $derived([...sim.visits].reverse().filter((v) => !s || v.title.toLowerCase().includes(s) || v.url.includes(s)));
  const days = $derived.by(() => {
    const out: { day: string; list: typeof visits }[] = [];
    for (const v of visits) { const d = fmtDay(v.at, sim.lang); const l = out[out.length - 1]; if (l?.day === d) l.list.push(v); else out.push({ day: d, list: [v] }); }
    return out;
  });
  const marks = $derived(sim.bookmarks.filter((b) => !s || b.title.toLowerCase().includes(s) || b.url.includes(s)));
  const files = $derived([...dls].reverse().filter((d) => !s || d.file.toLowerCase().includes(s) || d.title.toLowerCase().includes(s)));
  const canSave = $derived(!!sim.page && sim.page.kind !== "newtab" && !sim.url.startsWith("about:"));
  const canMark = $derived(canSave && !sim.isBookmarked());
  const heads = { history: ["Журнал", "History"], downloads: ["Загрузки", "Downloads"], bookmarks: ["Закладки", "Bookmarks"] } as const;

  function open(url: string) { sim.go(url); onopen?.(); }
  function rename(url: string, old: string) {
    sim.prompt(sim.t("Название", "Name"), old, (v) => { if (!v.trim()) return; sim.toggleBookmark(url); sim.toggleBookmark(url, v.trim()); }, { title: sim.t("Изменить закладку", "Edit bookmark") });
  }
</script>

<section class="ls {cls}" class:page>
  <header>
    <b>{title ?? sim.t(heads[mode][0], heads[mode][1])}</b>
    {#if mode === "history"}
      <button class="lnk" disabled={!sim.visits.length} onclick={() => sim.confirm(sim.t("Удалить весь журнал посещений?", "Delete all browsing history?"), () => (sim.visits = []), { title: sim.t("Очистить журнал", "Clear history") })}>{sim.t("Очистить", "Clear")}</button>
    {:else if mode === "downloads"}
      <button class="lnk" disabled={!canSave} onclick={() => { const d = download(sim); if (d) ondls?.([...dls, d]); }}>{sim.t("Сохранить страницу", "Save this page")}</button>
    {:else}
      <button class="lnk" disabled={!canMark} onclick={() => sim.toggleBookmark()}>{sim.t("Добавить эту страницу", "Add this page")}</button>
    {/if}
  </header>
  <label class="q"><Icon name="magnifying-glass" /><input bind:value={q} placeholder={sim.t("Поиск", "Search")} aria-label={sim.t("Поиск", "Search")} /></label>
  <div class="body">
    {#if mode === "history"}
      {#if !days.length}<p class="empty">{s ? sim.t("Ничего не найдено.", "Nothing found.") : sim.t("Журнал пуст. Здесь появятся страницы, которые вы откроете.", "History is empty. Pages you open will show up here.")}</p>{/if}
      {#each days as d (d.day)}
        <h3>{d.day}</h3>
        {#each d.list as v (v.url + v.at)}
          {@render item(v.url, v.title, fmtTime(v.at, sim.lang), () => (sim.visits = sim.visits.filter((x) => x !== v)), sim.t("Удалить из журнала", "Remove from history"))}
        {/each}
      {/each}
    {:else if mode === "downloads"}
      {#if !files.length}<p class="empty">{sim.t("Загрузок пока нет. Сохраните страницу (Ctrl+S), и она появится здесь.", "No downloads yet. Save a page (Ctrl+S) and it will appear here.")}</p>{/if}
      {#each files as d (d.at)}
        <div class="it">
          <button class="main" onclick={() => open(d.url)}>
            <span class="fi"><Icon name="file-text" /></span>
            <span class="tx"><b>{d.file}</b><small>{d.kb} {sim.t("КБ", "KB")} · {fmtTime(d.at, sim.lang)} · {sim.t("Готово", "Done")}</small></span>
          </button>
          <button class="x" aria-label={sim.t("Убрать из списка", "Remove from list")} onclick={() => ondls?.(dls.filter((x) => x.at !== d.at))}><Icon name="x" /></button>
        </div>
      {/each}
    {:else}
      {#if !marks.length}<p class="empty">{sim.t("Закладок нет.", "No bookmarks.")}</p>{/if}
      {#each marks as b (b.url)}
        <div class="it">
          <button class="main" onclick={() => open(b.url)}>
            {@render icon(b.url)}
            <span class="tx"><b>{b.title}</b><small>{display(b.url, true)}</small></span>
          </button>
          <button class="x" aria-label={sim.t("Переименовать", "Rename")} onclick={() => rename(b.url, b.title)}><Icon name="pencil-simple" /></button>
          <button class="x" aria-label={sim.t("Удалить закладку", "Delete bookmark")} onclick={() => sim.toggleBookmark(b.url)}><Icon name="trash" /></button>
        </div>
      {/each}
    {/if}
  </div>
</section>

{#snippet icon(url: string)}
  {@const f = fav(url, sim.lang)}
  <span class="fi">{#if f}<span class="fl" style:background={f.color}>{f.letter}</span>{:else}<Icon name="globe" />{/if}</span>
{/snippet}

{#snippet item(url: string, t: string, meta: string, remove: () => void, rl: string)}
  <div class="it">
    <button class="main" onclick={() => open(url)}>
      {@render icon(url)}
      <span class="tx"><b>{t || display(url, true)}</b><small>{display(url, true)}</small></span>
      <span class="tm">{meta}</span>
    </button>
    <button class="x" aria-label={rl} onclick={remove}><Icon name="x" /></button>
  </div>
{/snippet}

<style>
  .ls { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--ls-bg, var(--k-bg, #fff)); color: var(--k-ink, #1b1b1b); font-size: 13.5px; }
  .ls.page { max-width: 820px; width: 100%; margin: 0 auto; padding: 18px 16px 0; background: transparent; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px 6px; font-size: 15px; }
  .page header { font-size: 22px; padding: 6px 6px 12px; }
  .lnk { border: 0; background: transparent; color: var(--k-acc); cursor: pointer; font-size: 13px; padding: 6px 8px; border-radius: 6px; }
  .lnk:hover:not(:disabled) { background: var(--k-hi); }
  .lnk:disabled { opacity: .4; cursor: default; }
  .q { display: flex; align-items: center; gap: 8px; margin: 4px 12px 8px; padding: 0 12px; height: 34px; border-radius: var(--ls-q-r, 8px); background: var(--k-field, #f3f3f3); color: var(--k-mut); border: 1px solid var(--k-line, transparent); }
  .q input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; }
  .body { flex: 1; min-height: 0; overflow: auto; padding: 0 6px 12px; }
  .page .body { background: var(--k-pop, #fff); border-radius: 12px; border: 1px solid var(--k-line); padding: 6px; margin-bottom: 16px; }
  h3 { font-size: 12px; font-weight: 600; color: var(--k-mut); margin: 12px 8px 4px; text-transform: capitalize; }
  .empty { color: var(--k-mut); padding: 10px 10px; line-height: 1.45; }
  .it { display: flex; align-items: center; border-radius: 8px; }
  .it:hover { background: var(--k-hi, rgba(0, 0, 0, .05)); }
  .main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 7px 8px; border: 0; background: transparent; text-align: left; cursor: pointer; }
  .fi { flex: none; width: 20px; display: grid; place-items: center; font-size: 18px; color: var(--k-mut); }
  .fl { width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tx b, .tx small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tx b { font-weight: 500; }
  .tx small { color: var(--k-mut); font-size: 12px; }
  .tm { flex: none; color: var(--k-mut); font-size: 12px; }
  .x { flex: none; width: 30px; height: 30px; margin-right: 4px; display: grid; place-items: center; border: 0; background: transparent; border-radius: 6px; opacity: .55; cursor: pointer; }
  .it:hover .x { opacity: 1; }
  .x:hover { background: var(--k-hi); }
  @media (pointer: coarse) { .x { opacity: 1; width: 40px; height: 40px; } .main { min-height: 44px; } }
</style>
