<!--
  Safari > Settings: a macOS settings window with General, Tabs, Search, Privacy, Websites and
  Advanced panes. Every option changes the running browser.
-->
<script lang="ts" module>
  export interface SafariCfg {
    layout: "separate" | "compact";
    tint: boolean;
    titles: boolean;
    favBar: boolean;
    alwaysTabs: boolean;
    status: boolean;
    fullUrl: boolean;
    dev: boolean;
    suggestions: boolean;
    showFavs: boolean;
    tracking: boolean;
    hideIp: boolean;
    newWin: "start" | "home" | "empty";
    newTab: "start" | "home" | "empty";
    home: string;
    readerSites: Record<string, boolean>;
    zoomSites: Record<string, number>;
  }
  export const SAFARI_DEFAULTS: SafariCfg = {
    layout: "separate", tint: true, titles: false, favBar: false, alwaysTabs: false, status: false, fullUrl: false, dev: false,
    suggestions: true, showFavs: true, tracking: true, hideIp: true, newWin: "start", newTab: "start", home: "home.ice/",
    readerSites: {}, zoomSites: {},
  };
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { hostOf } from "./wk.svelte";

  interface Props { sim: Sim; cfg: SafariCfg; pane: string; onclose: () => void; compact: boolean }
  let { sim, cfg = $bindable(), pane = $bindable(), onclose, compact }: Props = $props();
  let removed = $state<string[]>([]);

  const PANES = $derived<[string, string, string][]>([
    ["general", "gear", sim.t("Основные", "General")],
    ["tabs", "tabs", sim.t("Вкладки", "Tabs")],
    ["search", "magnifying-glass", sim.t("Поиск", "Search")],
    ["privacy", "hand-waving", sim.t("Конфиденциальность", "Privacy")],
    ["websites", "globe", sim.t("Веб-сайты", "Websites")],
    ["advanced", "gear-six", sim.t("Дополнения", "Advanced")],
  ]);
  const hosts = $derived([...new Set(sim.visits.map((v) => hostOf(v.url)))].filter((h) => h && !removed.includes(h)));
  const title = $derived(PANES.find((p) => p[0] === pane)?.[2] ?? "");
  const opts = $derived<[string, string][]>([["start", sim.t("Начальная страница", "Start Page")], ["home", sim.t("Домашняя страница", "Homepage")], ["empty", sim.t("Пустая страница", "Empty Page")]]);
  const ZOOMS = [0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2];
</script>

<div class="set-scrim" role="presentation">
  <div class="set" class:compact role="dialog" aria-label={title}>
    <div class="set-top">
      <button class="set-x" onclick={onclose} aria-label={sim.t("Закрыть", "Close")}></button>
      <b>{title}</b>
    </div>
    <div class="set-tb" role="tablist">
      {#each PANES as [id, icon, label] (id)}
        <button role="tab" aria-selected={pane === id} class:on={pane === id} onclick={() => (pane = id)}><Icon name={icon} size="22px" /><span>{label}</span></button>
      {/each}
    </div>
    <div class="set-body">
      {#if pane === "general"}
        <div class="row"><span>{sim.t("Новые окна открываются с:", "New windows open with:")}</span><select bind:value={cfg.newWin}>{#each opts as [v, l] (v)}<option value={v}>{l}</option>{/each}</select></div>
        <div class="row"><span>{sim.t("Новые вкладки открываются с:", "New tabs open with:")}</span><select bind:value={cfg.newTab}>{#each opts as [v, l] (v)}<option value={v}>{l}</option>{/each}</select></div>
        <div class="row"><span>{sim.t("Домашняя страница:", "Homepage:")}</span><input bind:value={cfg.home} spellcheck="false" /></div>
        <div class="row"><span></span><button onclick={() => (cfg.home = sim.url && sim.url !== "newtab" ? sim.url : cfg.home)}>{sim.t("Текущая страница", "Set to Current Page")}</button></div>
        <div class="row"><span>{sim.t("История:", "History:")}</span><button onclick={() => sim.confirm(sim.t("Очистить всю историю?", "Clear all history?"), () => (sim.visits = []), { title: "Safari" })} disabled={!sim.visits.length}>{sim.t("Очистить историю...", "Clear History...")}</button></div>
        <p class="note">{sim.t(`В истории ${sim.visits.length} страниц.`, `${sim.visits.length} pages in history.`)}</p>
      {:else if pane === "tabs"}
        <div class="row top"><span>{sim.t("Расположение вкладок:", "Tab layout:")}</span>
          <div class="layouts">
            <button class:on={cfg.layout === "separate"} onclick={() => (cfg.layout = "separate")}>
              <span class="lay"><i class="bar"></i><i class="tabs"></i><i class="pg"></i></span>{sim.t("Отдельно", "Separate")}
            </button>
            <button class:on={cfg.layout === "compact"} onclick={() => (cfg.layout = "compact")}>
              <span class="lay"><i class="bar mix"></i><i class="pg"></i></span>{sim.t("Компактно", "Compact")}
            </button>
          </div>
        </div>
        <label class="ck"><input type="checkbox" bind:checked={cfg.tint} /> {sim.t("Показывать цвет в панели вкладок", "Show color in tab bar")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.titles} /> {sim.t("Всегда показывать названия сайтов во вкладках", "Always show website titles in tabs")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.alwaysTabs} /> {sim.t("Всегда показывать панель вкладок", "Always show tab bar")}</label>
      {:else if pane === "search"}
        <div class="row"><span>{sim.t("Поисковая система:", "Search engine:")}</span><b class="val">{sim.t("Ледоруб", "Icepick")}</b></div>
        <p class="note">{sim.t("В сети .ice есть только один поисковик.", "The .ice network has a single search engine.")}</p>
        <label class="ck"><input type="checkbox" bind:checked={cfg.suggestions} /> {sim.t("Предлагать варианты поисковой системы", "Include search engine suggestions")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.showFavs} /> {sim.t("Показывать Избранное", "Show Favorites")}</label>
      {:else if pane === "privacy"}
        <label class="ck"><input type="checkbox" bind:checked={cfg.tracking} /> {sim.t("Предотвращать перекрёстное отслеживание", "Prevent cross-site tracking")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.hideIp} /> {sim.t("Скрывать IP-адрес от трекеров", "Hide IP address from trackers")}</label>
        <h4>{sim.t("Данные веб-сайтов", "Website data")}</h4>
        <div class="list">
          {#each hosts as h (h)}
            <div class="li"><Icon name="globe" size="14px" /><span>{h}</span><small>{sim.t("Cookie и локальное хранилище", "Cookies and Local Storage")}</small><button onclick={() => (removed = [...removed, h])}>{sim.t("Удалить", "Remove")}</button></div>
          {:else}
            <p class="note">{sim.t("Сайты не хранят данных.", "No websites are storing data.")}</p>
          {/each}
        </div>
        {#if hosts.length}<button onclick={() => (removed = [...removed, ...hosts])}>{sim.t("Удалить все", "Remove All")}</button>{/if}
      {:else if pane === "websites"}
        <h4>{sim.t("Режим чтения", "Reader")}</h4>
        <p class="note">{sim.t("Автоматически включать Reader на этих сайтах:", "Automatically use Reader on these websites:")}</p>
        <div class="list">
          {#each hosts as h (h)}
            <div class="li"><Icon name="globe" size="14px" /><span>{h}</span><select value={cfg.readerSites[h] ? "on" : "off"} onchange={(e) => (cfg.readerSites = { ...cfg.readerSites, [h]: (e.currentTarget as HTMLSelectElement).value === "on" })}><option value="off">{sim.t("Выкл.", "Off")}</option><option value="on">{sim.t("Вкл.", "On")}</option></select></div>
          {:else}<p class="note">{sim.t("Вы ещё не открывали сайтов.", "You have not visited any websites yet.")}</p>{/each}
        </div>
        <h4>{sim.t("Масштаб страницы", "Page Zoom")}</h4>
        <div class="list">
          {#each hosts as h (h)}
            <div class="li"><Icon name="globe" size="14px" /><span>{h}</span><select value={String(cfg.zoomSites[h] ?? 1)} onchange={(e) => { const z = +(e.currentTarget as HTMLSelectElement).value; cfg.zoomSites = { ...cfg.zoomSites, [h]: z }; if (hostOf(sim.url) === h) sim.setZoom(z); }}>{#each ZOOMS as z (z)}<option value={String(z)}>{Math.round(z * 100)}%</option>{/each}</select></div>
          {/each}
        </div>
      {:else if pane === "advanced"}
        <label class="ck"><input type="checkbox" bind:checked={cfg.fullUrl} /> {sim.t("Показывать полный адрес веб-сайта", "Show full website address")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.status} /> {sim.t("Показывать строку состояния", "Show status bar")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.favBar} /> {sim.t("Показывать панель Избранного", "Show Favorites Bar")}</label>
        <label class="ck"><input type="checkbox" bind:checked={cfg.dev} /> {sim.t("Показывать функции для веб-разработчиков", "Show features for web developers")}</label>
        {#if cfg.dev}<p class="note">{sim.t("В меню страницы появился пункт «Показать исходный код».", "The page menu now has Show Page Source.")}</p>{/if}
      {/if}
    </div>
  </div>
</div>

<style>
  .set-scrim { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0, 0, 0, .12); }
  .set { width: min(620px, 94%); max-height: 88%; display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--set-bg, #ececec); color: var(--set-ink, #1d1d1f); font: 13px/1.35 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif;
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .25), 0 30px 70px -20px rgba(0, 0, 0, .55); animation: pop .18s ease-out; }
  @keyframes pop { from { transform: scale(.96); opacity: 0; } }
  .set-top { position: relative; height: 30px; display: grid; place-items: center; }
  .set-top b { font-weight: 600; }
  .set-x { position: absolute; left: 12px; top: 9px; width: 13px; height: 13px; border-radius: 50%; border: 0; background: #ff5f57; cursor: pointer; }
  .set-tb { display: flex; justify-content: center; gap: 2px; padding: 0 10px 8px; border-bottom: 1px solid var(--set-line, rgba(0, 0, 0, .1)); flex-wrap: wrap; }
  .set-tb button { display: grid; justify-items: center; gap: 2px; min-width: 66px; padding: 5px 6px; border: 0; border-radius: 8px; background: none; color: var(--set-dim, #6e6e73); font: 11px/1.1 inherit; font-family: inherit; cursor: pointer; }
  .set-tb button.on { background: var(--set-on, rgba(0, 0, 0, .07)); color: #0a64d6; }
  .set-body { padding: 18px 26px 22px; overflow: auto; display: grid; gap: 10px; align-content: start; background: var(--set-body, #f5f5f5); }
  .row { display: grid; grid-template-columns: 210px 1fr; gap: 10px; align-items: center; }
  .row.top { align-items: start; }
  .row > span { text-align: right; }
  .compact .row { grid-template-columns: 1fr; } .compact .row > span { text-align: left; }
  .ck { display: flex; gap: 8px; align-items: center; padding-left: 220px; }
  .compact .ck { padding-left: 0; }
  input[type="checkbox"] { accent-color: #0a84ff; width: 15px; height: 15px; }
  select, input:not([type]), button { font: inherit; }
  select, input:not([type]) { padding: 3px 8px; border-radius: 6px; border: 1px solid var(--set-line, rgba(0, 0, 0, .15)); background: var(--set-field, #fff); color: inherit; min-width: 0; }
  .set-body > button, .row button, .li button { justify-self: start; padding: 3px 12px; border-radius: 6px; border: 0; background: var(--set-field, #fff); color: inherit; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .25), 0 1px 1px rgba(0, 0, 0, .08); cursor: pointer; }
  button:disabled { opacity: .5; }
  .note { margin: 0; color: var(--set-dim, #6e6e73); font-size: 12px; }
  .row + .note { padding-left: 220px; }
  h4 { margin: 8px 0 0; font-size: 13px; }
  .val { font-weight: 600; }
  .list { border-radius: 10px; background: var(--set-field, #fff); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12); max-height: 180px; overflow: auto; }
  .li { display: grid; grid-template-columns: 18px 1fr auto auto; gap: 8px; align-items: center; padding: 6px 10px; border-bottom: 1px solid var(--set-line, rgba(0, 0, 0, .06)); }
  .li small { color: var(--set-dim, #6e6e73); }
  .list .note { padding: 10px; }
  .layouts { display: flex; gap: 14px; }
  .layouts button { display: grid; gap: 6px; justify-items: center; border: 0; background: none; color: inherit; cursor: pointer; }
  .lay { width: 110px; height: 70px; border-radius: 8px; background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, .15); display: grid; grid-template-rows: auto auto 1fr; gap: 3px; padding: 6px; }
  .layouts button.on .lay { box-shadow: 0 0 0 3px #0a84ff; }
  .lay i { display: block; border-radius: 3px; }
  .lay .bar { height: 10px; background: linear-gradient(90deg, #c7c7cc 20%, #e5e5ea 20% 75%, #c7c7cc 75%); }
  .lay .bar.mix { background: linear-gradient(90deg, #c7c7cc 15%, #0a84ff55 15% 45%, #e5e5ea 45% 62%, #e5e5ea 62% 80%, #c7c7cc 80%); }
  .lay .tabs { height: 7px; background: linear-gradient(90deg, #fff 0 50%, #e5e5ea 50%); box-shadow: inset 0 0 0 1px #e5e5ea; }
  .lay .pg { background: #f2f2f7; }
  :global([data-dark="true"]) .set { --set-bg: #2b2b2d; --set-ink: #f2f2f7; --set-body: #232325; --set-field: #3a3a3c; --set-line: rgba(255, 255, 255, .1); --set-dim: #98989d; --set-on: rgba(255, 255, 255, .1); }
  :global([data-dark="true"]) .lay { background: #3a3a3c; }
</style>
