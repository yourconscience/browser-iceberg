<!-- about:downloads: the files this browser saved, searchable, openable, removable. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { hostOf } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  let q = $state("");
  const list = $derived(gk.downloads.filter((d) => !q.trim() || (d.name + d.url).toLowerCase().includes(q.trim().toLowerCase())));
  const size = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
  const when = (at: number) => new Date(at).toLocaleTimeString(gk.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const last = $derived([...gk.sim.visits].reverse()[0]);
</script>

<div class="gk-ic dl">
  <div class="top">
    <h1>{T("Загрузки", "Downloads")}</h1>
    <label class="q"><GkIcon n="magnifying-glass" /><input bind:value={q} placeholder={T("Поиск загрузок", "Search downloads")} aria-label={T("Поиск загрузок", "Search downloads")} /></label>
    <button class="ic-btn" disabled={!gk.downloads.length} onclick={() => (gk.downloads = [])}>{T("Очистить список загрузок", "Clear Downloads")}</button>
  </div>
  {#each list as d (d.id)}
    <div class="row ic-card">
      <GkIcon n={d.kind === "shot" ? "image" : "file-text"} size="30px" />
      <div class="m"><b>{d.name}</b><span class="ic-muted">{size(d.size)}, {hostOf(d.url)}, {when(d.at)}</span></div>
      <button class="ib" onclick={() => gk.redownload(d)} title={T("Открыть файл", "Open file")} aria-label={T("Открыть файл", "Open file")}><GkIcon n="folder-open" size="18px" /></button>
      <button class="ib" onclick={() => { navigator.clipboard?.writeText("https://" + d.url).catch(() => {}); gk.say(T("Ссылка скопирована", "Link copied")); }} title={T("Копировать ссылку", "Copy download link")} aria-label={T("Копировать ссылку", "Copy download link")}><GkIcon n="link" size="18px" /></button>
      <button class="ib" onclick={() => (gk.downloads = gk.downloads.filter((x) => x.id !== d.id))} title={T("Удалить из истории", "Remove from history")} aria-label={T("Удалить из истории", "Remove from history")}><GkIcon n="x" size="18px" /></button>
    </div>
  {:else}
    <div class="empty">
      <GkIcon n="download-simple" size="48px" />
      <p>{q ? T("Ничего не найдено.", "No matching downloads.") : T("Загрузок пока нет. Сохраните страницу (Ctrl+S) или сделайте скриншот: файл появится здесь.", "There are no downloads yet. Save a page (Ctrl+S) or take a screenshot and the file will show up here.")}</p>
      {#if last && !q}<button class="ic-btn primary" onclick={() => gk.sim.go(last.url)}>{T(`Вернуться к «${last.title}»`, `Go back to “${last.title}”`)}</button>{/if}
    </div>
  {/each}
</div>

<style>
  .dl { padding: 28px max(24px, calc(50% - 420px)) 60px; }
  .top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
  h1 { flex: 1; margin: 0; font: 600 22px/1.2 var(--gk-font); }
  .q { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; border: 1px solid var(--ic-line); border-radius: 4px; background: var(--ic-card); }
  .q input { border: 0; outline: 0; background: transparent; color: inherit; font-size: 14px; width: 190px; }
  .row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; margin-bottom: 8px; }
  .m { flex: 1; min-width: 0; display: grid; font-size: 14px; } .m b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .m span { font-size: 13px; }
  .ib { width: 36px; height: 36px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; } .ib:hover { background: var(--ic-hover); }
  .empty { display: grid; justify-items: center; gap: 12px; padding: 12vh 20px; text-align: center; color: var(--ic-ink2); } .empty p { max-width: 420px; margin: 0; }
</style>
