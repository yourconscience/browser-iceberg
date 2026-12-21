<!--
  Camino 1.5 Preferences: the panes General, Tabs, Web Features and Privacy, picked from the
  window's toolbar. Every setting changes the browser: the home page and new tabs, remembering
  open pages, the search engine, background tabs, single-window mode, JavaScript, pop-up, ad and
  Flash blocking with the list of allowed sites, and clearing history.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AquaPanel from "./AquaPanel.svelte";

  export interface CmCfg {
    home: string; newTab: "blank" | "home"; remember: boolean; engine: "icepick" | "wiki" | "gazette";
    background: boolean; single: boolean; js: boolean; plugins: boolean; popups: boolean; ads: boolean; flash: boolean; allow: string[];
    toolbar: boolean; bmbar: boolean; status: boolean; labels: boolean;
  }
  interface Props { sim: Sim; cfg: CmCfg; compact: boolean; onset: (p: Partial<CmCfg>, reload?: boolean) => void; onclose: () => void }
  let { sim, cfg, compact, onset, onclose }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let pane = $state<"general" | "tabs" | "web" | "privacy">("general");
  let rect = $state({ x: 330, y: 70, w: 560, h: 430 });
  let home = $state("");
  $effect(() => { home = display(cfg.home, false); });
  let cleared = $state(false);
  let exc = $state(false);
  const PANES = [["general", T("Основные", "General"), "gear"], ["tabs", T("Вкладки", "Tabs"), "tabs"], ["web", T("Веб-функции", "Web Features"), "shield-check"], ["privacy", T("Приватность", "Privacy"), "lock-simple"]] as const;
</script>

{#snippet check(on: boolean, label: string, f: () => void, note = "")}
  <button class="aq-check" role="checkbox" aria-checked={on} onclick={f}><i></i><span>{label}{#if note}<small>{note}</small>{/if}</span></button>
{/snippet}

<AquaPanel title={PANES.find((p) => p[0] === pane)![1]} {rect} {compact} z={340} done={T("Готово", "Done")} {onclose}>
  <div class="pt">
    {#each PANES as [k, l, ic] (k)}<button class:on={pane === k} aria-current={pane === k} onclick={() => { pane = k; exc = false; }}><Icon name={ic} size="24px" /><span>{l}</span></button>{/each}
  </div>
  <div class="pb aq-sb">
    {#if pane === "general"}
      <div class="row"><span class="lb">{T("Домашняя страница:", "Home Page:")}</span><input class="aq-field" bind:value={home} onchange={() => onset({ home: home.trim().replace(/^https?:\/\//, "") || "home.ice/" })} aria-label={T("Домашняя страница", "Home Page")} /></div>
      <div class="row"><span class="lb"></span><button class="aq-btn" disabled={!sim.url || sim.url.startsWith("about:")} onclick={() => onset({ home: sim.url })}>{T("Текущая страница", "Use Current Page")}</button></div>
      <div class="row"><span class="lb">{T("Новые вкладки:", "New tabs open with:")}</span>
        <select class="aq-pop" value={cfg.newTab} onchange={(e) => onset({ newTab: e.currentTarget.value as "blank" | "home" })} aria-label={T("Новые вкладки", "New tabs")}><option value="blank">{T("Пустая страница", "Blank Page")}</option><option value="home">{T("Домашняя страница", "Home Page")}</option></select></div>
      <div class="row"><span class="lb">{T("Поиск:", "Search engine:")}</span>
        <select class="aq-pop" value={cfg.engine} onchange={(e) => onset({ engine: e.currentTarget.value as CmCfg["engine"] })} aria-label={T("Поисковая система", "Search engine")}><option value="icepick">{T("Ледоруб", "Icepick")}</option><option value="wiki">{T("Энциклопедия", "Encyclopedia")}</option><option value="gazette">{T("Ледовые ведомости", "Ice Gazette")}</option></select></div>
      <div class="row"><span class="lb"></span>{@render check(cfg.remember, T("Помнить открытые окна и вкладки", "Remember open windows and tabs"), () => onset({ remember: !cfg.remember }), T("При следующем запуске они откроются снова.", "They come back the next time Camino opens."))}</div>
    {:else if pane === "tabs"}
      {@render check(cfg.background, T("Открывать вкладки в фоне", "Load tabs in the background"), () => onset({ background: !cfg.background }))}
      {@render check(cfg.single, T("Открывать ссылки, которые просят новое окно, во вкладке", "Open links that would open new windows in a new tab"), () => onset({ single: !cfg.single }), T("Режим одного окна.", "Single-window mode."))}
      <p class="mut">{T("Закрыли вкладку, открытую по ссылке, и Camino вернётся туда, откуда вы пришли.", "Close a tab you opened from a link and Camino jumps back to the tab you came from.")}</p>
    {:else if pane === "web"}
      {#if exc}
        <b>{T("Разрешены всплывающие окна:", "Allow pop-ups from these sites:")}</b>
        <div class="aq-list exc">{#each cfg.allow as h (h)}<div class="row2"><span>{h}</span><button class="aq-btn" onclick={() => onset({ allow: cfg.allow.filter((x) => x !== h) })}>{T("Удалить", "Remove")}</button></div>{:else}<p class="mut">{T("Список пуст.", "No exceptions.")}</p>{/each}</div>
        <button class="aq-btn" onclick={() => (exc = false)}>{T("Готово", "Done")}</button>
      {:else}
        {@render check(cfg.js, T("Включить JavaScript", "Enable JavaScript"), () => { sim.setCap("js", !cfg.js); onset({ js: !cfg.js }); })}
        {@render check(cfg.plugins, T("Включить плагины", "Enable plug-ins"), () => onset({ plugins: !cfg.plugins }, true), T("Без плагинов не будет и Flash.", "Without plug-ins there is no Flash either."))}
        <div class="row">{@render check(cfg.popups, T("Блокировать всплывающие окна", "Block pop-up windows"), () => onset({ popups: !cfg.popups }))}<button class="aq-btn" onclick={() => (exc = true)}>{T("Исключения...", "Exceptions...")}</button></div>
        {@render check(cfg.ads, T("Блокировать рекламу", "Block web advertisements"), () => onset({ ads: !cfg.ads }, true))}
        {@render check(cfg.flash, T("Блокировать Flash-анимацию", "Block Flash animations"), () => onset({ flash: !cfg.flash }, true), T("Flash запустится по щелчку.", "Flash starts when you click it."))}
      {/if}
    {:else}
      <b>{T("История", "History")}</b>
      <p class="mut">{T("Страниц в истории", "Pages in history")}: {sim.visits.length}</p>
      <button class="aq-btn" disabled={!sim.visits.length} onclick={() => { sim.visits = []; cleared = true; }}>{T("Очистить историю", "Clear History")}</button>
      {#if cleared}<p class="mut">{T("История очищена.", "History cleared.")}</p>{/if}
      <b>{T("Закладки", "Bookmarks")}</b>
      <p class="mut">{T("Закладок", "Bookmarks")}: {sim.bookmarks.length}</p>
    {/if}
  </div>
</AquaPanel>

<style>
  .pt { flex: none; display: flex; gap: 2px; padding: 4px 8px; background: linear-gradient(#ececec, #d2d2d2); border-bottom: 1px solid #9a9a9a; overflow-x: auto; scrollbar-width: none; }
  .pt button { min-width: 78px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 6px; border: 0; border-radius: 4px; background: none; font: 11px/1.2 var(--aq-font); color: #222; cursor: default; }
  .pt button.on { background: rgba(0, 0, 0, .13); box-shadow: inset 0 1px 3px rgba(0, 0, 0, .25); }
  .pb { flex: 1; overflow: auto; padding: 16px 22px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; background: #ececec; }
  .row { display: flex; align-items: center; gap: 10px; width: 100%; flex-wrap: wrap; }
  .lb { width: 150px; text-align: right; flex: none; }
  .row input { flex: 1; min-width: 140px; }
  .aq-check span { display: flex; flex-direction: column; } .aq-check small { color: #666; font-size: 11px; }
  .exc { width: 100%; min-height: 120px; }
  .row2 { display: flex; justify-content: space-between; align-items: center; padding: 4px 8px; }
  .pb p { margin: 0; }
  :global(.ap.compact) .lb { width: auto; text-align: left; }
</style>
