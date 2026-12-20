<!-- Edit > Preferences: the category tree on the left, every control wired to the simulation. -->
<script lang="ts">
  import type { Suite, Kind } from "../sm.svelte";
  import { clearHistory } from "../gkmenus";
  let { suite, onclose }: { suite: Suite; onclose: () => void } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  const gk = $derived(suite.gk);
  let tab = $state("appearance");
  // svelte-ignore state_referenced_locally
  let home = $state(String(suite.gk.pref("browser.startup.homepage")));
  const CATS = $derived([["appearance", T("Вид", "Appearance")], ["browser", T("Браузер", "Browser")], ["tabs", T("Вкладки", "Tabbed Browsing")], ["privacy", T("Приватность", "Privacy & Security")], ["advanced", T("Дополнительно", "Advanced")]] as const);
  const START = $derived([["mail", T("Почта и новости", "Mail & Newsgroups")], ["editor", "Composer"], ["book", T("Адресная книга", "Address Book")], ["chat", T("Чат ChatZilla", "IRC Chat")]] as [Kind, string][]);
  const start = $derived((gk.x.start ?? []) as Kind[]);
</script>

{#snippet ck(label: string, on: boolean, set: (v: boolean) => void)}<label class="ck"><input type="checkbox" checked={on} onchange={(e) => set(e.currentTarget.checked)} /> {label}</label>{/snippet}

<div class="sc"><div class="op" role="dialog" aria-label={T("Настройки", "Preferences")}>
  <div class="ttl"><span class="tx">{T("Настройки", "Preferences")}</span><div class="gk-wc" data-os="win"><button class="x" onclick={onclose} aria-label={T("Закрыть", "Close")}><svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.500.5l-9 9" stroke="currentColor" fill="none" /></svg></button></div></div>
  <div class="bd">
    <div class="lst ct"><b>{T("Категория", "Category")}</b>{#each CATS as [k, l] (k)}<button class="it" class:sel={tab === k} onclick={() => (tab = k)}><span>{l}</span></button>{/each}</div>
    <div class="pg">
      {#if tab === "appearance"}
        <fieldset><legend>{T("При запуске SeaMonkey открывать", "When SeaMonkey starts up, open")}</legend><label class="ck"><input type="checkbox" checked disabled /> {T("Браузер", "Browser")}</label>{#each START as [k, l] (k)}{@render ck(l, start.includes(k), (v) => gk.setX("start", v ? [...start, k] : start.filter((x) => x !== k)))}{/each}</fieldset>
        <fieldset><legend>{T("Показывать панели инструментов как", "Show toolbars as")}</legend>{#each [["both", T("Значки и текст", "Pictures and text")], ["pics", T("Только значки", "Pictures only")], ["text", T("Только текст", "Text only")]] as [k, l] (k)}<label class="ck"><input type="radio" name="smtb" checked={(gk.x.style ?? "both") === k} onchange={() => gk.setX("style", k)} /> {l}</label>{/each}</fieldset>
        <fieldset><legend>{T("Тема", "Theme")}</legend>{#each [["default", "SeaMonkey Default"], ["modern", "SeaMonkey Modern"]] as [k, l] (k)}<label class="ck"><input type="radio" name="smth" checked={(gk.x.theme ?? "default") === k} onchange={() => gk.setX("theme", k)} /> {l}</label>{/each}</fieldset>
      {:else if tab === "browser"}
        <fieldset><legend>{T("Домашняя страница", "Home Page")}</legend><p>{T("Кнопка «Домой» открывает эту страницу.", "Clicking the Home button takes you to this page.")}</p><input class="tf" bind:value={home} onchange={() => gk.setPref("browser.startup.homepage", home.trim() || "home.ice/")} aria-label={T("Адрес домашней страницы", "Home page location")} /><div class="bs"><button class="pb" onclick={() => { home = gk.sim.url; gk.setPref("browser.startup.homepage", home); }}>{T("Текущая страница", "Use Current Page")}</button><button class="pb" onclick={() => { home = "home.ice/"; gk.setPref("browser.startup.homepage", home); }}>{T("По умолчанию", "Restore Default")}</button></div></fieldset>
      {:else if tab === "tabs"}
        {@render ck(T("Скрывать панель вкладок, когда открыта одна вкладка", "Hide the tab bar when only one tab is open"), !!gk.pref("browser.tabs.autoHide"), (v) => gk.setPref("browser.tabs.autoHide", v))}
        {@render ck(T("Закрывать окно вместе с последней вкладкой", "Close the window when the last tab is closed"), gk.pref("browser.tabs.closeWindowWithLastTab") !== false, (v) => gk.setPref("browser.tabs.closeWindowWithLastTab", v))}
        <label class="ln">{T("Новая вкладка:", "New tab shows:")} <select class="tf" value={gk.pref("browser.newtab.url")} onchange={(e) => gk.setPref("browser.newtab.url", e.currentTarget.value)}><option value="about:blank">{T("Пустая страница", "Blank page")}</option><option value="home.ice/">{T("Домашняя страница", "Home page")}</option></select></label>
      {:else if tab === "privacy"}
        {@render ck(T("Запоминать посещённые страницы", "Remember visited pages"), gk.pref("places.history.enabled") !== false, (v) => gk.setPref("places.history.enabled", v))}
        <p>{T(`Страниц в журнале: ${gk.sim.visits.length}`, `Pages in history: ${gk.sim.visits.length}`)}</p><div class="bs"><button class="pb" onclick={() => { onclose(); clearHistory(gk); }}>{T("Очистить журнал...", "Clear History...")}</button></div>
      {:else}
        {@render ck(T("Включить JavaScript", "Enable JavaScript"), gk.pref("javascript.enabled") !== false, (v) => gk.setPref("javascript.enabled", v))}
        {@render ck(T("Загружать изображения", "Load images"), gk.pref("permissions.default.image") === 1, (v) => gk.setPref("permissions.default.image", v ? 1 : 2))}
        {@render ck(T("Разрешить страницам свои шрифты", "Allow documents to use other fonts"), gk.pref("browser.display.use_document_fonts") === 1, (v) => gk.setPref("browser.display.use_document_fonts", v ? 1 : 0))}
        <div class="bs"><button class="pb" onclick={() => { onclose(); gk.openAbout("about:config"); }}>about:config</button></div>
      {/if}
    </div>
  </div>
  <div class="ft"><button class="pb def" onclick={onclose}>OK</button></div>
</div></div>

<style>
  .sc { position: absolute; inset: 0; z-index: 45; display: grid; place-items: center; padding: 8px; } .op { width: min(640px, 100%); max-height: 100%; display: flex; flex-direction: column; background: #f0f0f0; color: #000; border: 1px solid #6b7a90; box-shadow: 0 14px 44px rgba(0, 0, 0, .4); } .bd { flex: 1; min-height: 320px; display: flex; gap: 10px; padding: 10px; overflow: hidden; } .ct { flex: 0 0 180px; } .ct b { display: block; padding: 4px 8px; border-bottom: 1px solid #d8d8d8; } .pg { flex: 1; min-width: 0; overflow: auto; }
  fieldset { margin: 0 0 10px; padding: 6px 12px 10px; border: 1px solid #c8c8c8; } .ck { display: flex; align-items: center; gap: 7px; min-height: 25px; } .ck input { margin: 0; } p { margin: 4px 0 8px; } fieldset > .tf { width: 100%; } .bs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; } .ln { display: flex; align-items: center; gap: 8px; margin-top: 8px; } .ft { padding: 0 10px 10px; display: flex; justify-content: flex-end; } .ft .pb { min-width: 80px; }
  :global(.sm.compact) .bd { flex-direction: column; min-height: 0; overflow: auto; } :global(.sm.compact) .ct { flex: none; display: flex; overflow-x: auto; } :global(.sm.compact) .ct b { display: none; } :global(.sm.compact) .ct .it { width: auto; padding: 0 12px; } :global(.sm.compact) .pg { overflow: visible; } :global(.sm.compact) .ck { min-height: 42px; } :global(.sm.compact) .ck input { width: 20px; height: 20px; }
</style>
