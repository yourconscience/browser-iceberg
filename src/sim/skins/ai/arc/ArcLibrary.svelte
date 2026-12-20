<!-- Arc's Library: archived tabs (restorable), saved pages, spaces and boosts, in one place. -->
<script lang="ts" module>
  export interface Archived { url: string; title: string; at: number; space: string; auto: boolean }
  export interface Saved { url: string; title: string; at: number; file: string }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import { tr, prefs } from "$lib/prefs.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { ago } from "../shared/util";
  import type { Boost } from "./boost";

  interface SpaceRow { id: string; name: string; icon: string; bg: string; tabs: number }
  interface Props {
    title?: string; archiveName?: string; spacesName?: string; canBoost?: boolean; canAfter?: boolean;
    archive: Archived[]; saved: Saved[]; spaces: SpaceRow[]; boosts: Record<string, Boost>; after: number; afterOpts: [number, string][];
    onrestore: (i: number) => void; onclear: () => void; onspace: (id: string) => void; onafter: (ms: number) => void;
    onboost: (host: string) => void; onunboost: (host: string) => void; onsave: () => void; onopen: (url: string) => void; onclose: () => void;
  }
  let { title = tr("Библиотека", "Library"), archiveName = tr("Архив", "Archive"), spacesName = tr("Пространства", "Spaces"), canBoost = true, canAfter = true, archive, saved, spaces, boosts, after, afterOpts, onrestore, onclear, onspace, onafter, onboost, onunboost, onsave, onopen, onclose }: Props = $props();
  let sec = $state<"archive" | "saved" | "spaces" | "boosts">("archive");
  const now = Date.now();
  const nav = $derived([
    ["archive", "archive", archiveName, archive.length],
    ["saved", "download-simple", tr("Загрузки", "Downloads"), saved.length],
    ["spaces", "squares-four", spacesName, spaces.length],
    ...(canBoost ? [["boosts", "paint-brush", tr("Бусты", "Boosts"), Object.keys(boosts).length]] : []),
  ] as [typeof sec, string, string, number][]);
</script>

<div class="lib" role="dialog" aria-label={title}>
  <nav>
    <h2>{title}</h2>
    {#each nav as [id, ic, label, n] (id)}
      <button class:on={sec === id} onclick={() => (sec = id)}><Icon name={ic} />{label}<span>{n}</span></button>
    {/each}
    <button class="close" onclick={onclose}><Icon name="x" />{tr("Закрыть", "Close")}</button>
  </nav>
  <section>
    {#if sec === "archive"}
      <header><h3>{archiveName}</h3>
        {#if canAfter}<label class="after">{tr("Архивировать вкладки через", "Archive tabs after")}
          <select value={after} onchange={(e) => onafter(+e.currentTarget.value)}>{#each afterOpts as [ms, l] (ms)}<option value={ms}>{l}</option>{/each}</select>
        </label>{/if}
      </header>
      <p class="sub">{tr("Вкладки из раздела «Сегодня», которые давно не открывали, и закрытые вкладки. Закреплённые и избранные не архивируются.", "Today tabs you have not visited for a while, and tabs you closed. Pinned tabs and favorites never archive.")}</p>
      {#if archive.length}
        <ul class="list">
          {#each [...archive].map((a, i) => ({ a, i })).reverse() as { a, i } (a.at + a.url + i)}
            <li><AiFavicon url={a.url} size={18} /><div class="tt"><b>{a.title || display(a.url, true)}</b><small>{display(a.url, true)} · {a.space} · {a.auto ? tr("авто", "auto") : tr("закрыта", "closed")} {ago(now - a.at, prefs.lang)} {tr("назад", "ago")}</small></div>
              <button onclick={() => onrestore(i)}><Icon name="arrow-counter-clockwise" />{tr("Вернуть", "Restore")}</button></li>
          {/each}
        </ul>
        <button class="ghost" onclick={onclear}><Icon name="trash" />{tr("Очистить архив", "Clear archive")}</button>
      {:else}<p class="empty">{tr("Архив пуст.", "The archive is empty.")}</p>{/if}
    {:else if sec === "saved"}
      <header><h3>{tr("Загрузки", "Downloads")}</h3><button class="pri" onclick={onsave}><Icon name="download-simple" />{tr("Сохранить текущую страницу", "Save current page")}</button></header>
      {#if saved.length}
        <ul class="list">
          {#each [...saved].reverse() as s (s.at + s.file)}
            <li><span class="file"><Icon name="file-text" /></span><div class="tt"><b>{s.file}</b><small>{s.title} · {ago(now - s.at, prefs.lang)} {tr("назад", "ago")}</small></div><button onclick={() => onopen(s.url)}><Icon name="arrow-square-out" />{tr("Открыть", "Open")}</button></li>
          {/each}
        </ul>
      {:else}<p class="empty">{tr("Здесь появятся страницы, сохранённые через «Сохранить страницу».", "Pages you save with “Save Page” show up here.")}</p>{/if}
    {:else if sec === "spaces"}
      <header><h3>{spacesName}</h3></header>
      <div class="grid">
        {#each spaces as s (s.id)}
          <button class="sp" style:background={s.bg} onclick={() => { onspace(s.id); onclose(); }}><Icon name={s.icon} size="22px" /><b>{s.name}</b><small>{s.tabs} {tr("вкл.", s.tabs === 1 ? "tab" : "tabs")}</small></button>
        {/each}
      </div>
    {:else}
      <header><h3>{tr("Бусты", "Boosts")}</h3></header>
      {#if Object.keys(boosts).length}
        <ul class="list">
          {#each Object.entries(boosts) as [host, bst] (host)}
            <li><AiFavicon url={host + "/"} size={18} /><div class="tt"><b>{host}</b><small>{bst.on ? tr("включён", "on") : tr("выключен", "off")}{bst.hue !== null ? tr(" · цвет", " · colour") : ""}{bst.font ? tr(" · шрифт", " · font") : ""}{Object.values(bst.zaps).flat().length ? ` · zap ${Object.values(bst.zaps).flat().length}` : ""}{bst.css.trim() ? tr(" · код", " · code") : ""}</small></div>
              <button onclick={() => onboost(host)}>{bst.on ? tr("Выключить", "Turn off") : tr("Включить", "Turn on")}</button>
              <button onclick={() => onopen(host + "/")}><Icon name="arrow-square-out" /></button>
              <button class="danger" onclick={() => onunboost(host)} aria-label={tr("Удалить", "Delete")}><Icon name="trash" /></button></li>
          {/each}
        </ul>
      {:else}<p class="empty">{tr("Бустов пока нет. Откройте сайт и нажмите кисточку в адресной строке.", "No boosts yet. Open a site and press the paintbrush in the address bar.")}</p>{/if}
    {/if}
  </section>
</div>

<style>
  .lib { position: absolute; inset: 0; z-index: 58; display: grid; grid-template-columns: 200px 1fr; background: var(--lib-bg, #fbfbfd); color: var(--lib-ink, #1d1d1f); font: 13.5px/1.35 -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif; border-radius: inherit; overflow: hidden; }
  nav { display: flex; flex-direction: column; gap: 2px; padding: 18px 10px; background: var(--lib-nav, #f2f2f5); border-right: 1px solid rgba(0, 0, 0, .06); }
  nav h2 { margin: 0 8px 12px; font: 700 20px/1.1 -apple-system, "SF Pro Display", system-ui, sans-serif; }
  nav button { display: flex; align-items: center; gap: 9px; padding: 7px 9px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  nav button span { margin-left: auto; color: #86868b; font-size: 12px; }
  nav button.on { background: rgba(0, 0, 0, .07); font-weight: 600; }
  nav .close { margin-top: auto; color: #6e6e73; }
  section { overflow: auto; padding: 22px 26px; }
  header { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
  h3 { margin: 0; font: 700 22px/1.2 -apple-system, "SF Pro Display", system-ui, sans-serif; margin-right: auto; }
  .sub { color: #6e6e73; margin: 0 0 14px; max-width: 60ch; }
  .after { display: inline-flex; align-items: center; gap: 8px; color: #6e6e73; }
  .after select { font: inherit; padding: 4px 8px; border-radius: 7px; border: 1px solid rgba(0, 0, 0, .18); background: var(--lib-bg, #fff); color: inherit; }
  .list { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 2px; }
  .list li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; }
  .list li:hover { background: rgba(0, 0, 0, .04); }
  .tt { flex: 1; min-width: 0; display: grid; }
  .tt b, .tt small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tt small { color: #86868b; }
  .list button, .ghost, .pri { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border: 1px solid rgba(0, 0, 0, .12); border-radius: 8px; background: var(--lib-bg, #fff); color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; white-space: nowrap; }
  .list button.danger { color: #d70015; }
  .pri { background: #0a64d8; color: #fff; border-color: #0a64d8; }
  .ghost { color: #d70015; }
  .file { width: 18px; display: grid; place-items: center; color: #6e6e73; }
  .empty { color: #86868b; padding: 30px 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin-top: 10px; }
  .sp { display: grid; justify-items: start; gap: 6px; padding: 16px; min-height: 110px; border: 0; border-radius: 14px; color: var(--sp-ink, rgba(0, 0, 0, .8)); font: inherit; text-align: left; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .06); }
  .sp b { font-size: 15px; }
  .sp small { opacity: .7; }
  :global(.arc.dark) .lib { --lib-bg: #1c1c1e; --lib-ink: #f2f2f7; --lib-nav: #232326; --sp-ink: rgba(255, 255, 255, .92); }
  :global(.arc.dark) .lib nav button.on, :global(.arc.dark) .list li:hover { background: rgba(255, 255, 255, .08); }
  :global(.arc.dark) .list button, :global(.arc.dark) .ghost, :global(.arc.dark) .after select { border-color: rgba(255, 255, 255, .16); }
  @media (max-width: 700px) {
    .lib { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    nav { flex-direction: row; overflow-x: auto; padding: 10px; border-right: 0; border-bottom: 1px solid rgba(0, 0, 0, .06); }
    nav h2 { display: none; }
    nav button { flex: none; min-height: 40px; }
    nav button span { margin-left: 4px; }
    nav .close { margin-top: 0; }
    section { padding: 16px; }
  }
</style>
