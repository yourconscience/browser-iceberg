<!-- Pale Moon's Preferences: a separate window with icon tabs, every control wired to the simulation. -->
<script lang="ts">
  import type { Gk, PV } from "../gecko.svelte";
  import { clearHistory } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  let { gk, onclose }: { gk: Gk; onclose: () => void } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const TABS = $derived([["general", "sliders", T("Основные", "General")], ["tabs", "tabs", T("Вкладки", "Tabs")], ["content", "globe", T("Содержимое", "Content")], ["privacy", "mask", T("Приватность", "Privacy")], ["security", "lock-simple", T("Защита", "Security")], ["advanced", "gear-six", T("Дополнительные", "Advanced")]] as const);
  let tab = $state<string>("general");
  const st = (k: string, d: PV) => gk.prefs[k] ?? d;
  let home = $state(String(gk.pref("browser.startup.homepage")));
  let pos = $state({ x: 0, y: 0 });
  function drag(e: PointerEvent) {
    if ((e.target as Element).closest("button")) return;
    const s = gk.scale(), x0 = e.clientX, y0 = e.clientY, p0 = { ...pos };
    const mv = (ev: PointerEvent) => (pos = { x: p0.x + (ev.clientX - x0) / s, y: Math.max(-60, p0.y + (ev.clientY - y0) / s) });
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
</script>

{#snippet ck(label: string, on: boolean, set: (v: boolean) => void, dis = false)}<label class="ck"><input type="checkbox" checked={on} disabled={dis} onchange={(e) => set(e.currentTarget.checked)} /> {label}</label>{/snippet}

<div class="sc">
  <div class="op" role="dialog" aria-label={T("Настройки Pale Moon", "Pale Moon Preferences")} style:transform="translate({pos.x}px, {pos.y}px)">
    <div class="tt" role="presentation" onpointerdown={drag}><span>{T("Настройки Pale Moon", "Pale Moon Preferences")}</span><button onclick={onclose} aria-label={T("Закрыть", "Close")}><svg viewBox="0 0 10 10" width="10" height="10"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" fill="none" /></svg></button></div>
    <div class="ic" role="tablist">{#each TABS as [k, ic, l] (k)}<button role="tab" aria-selected={tab === k} class:on={tab === k} onclick={() => (tab = k)}><GkIcon n={ic} size="26px" /><span>{l}</span></button>{/each}</div>
    <div class="bd">
      {#if tab === "general"}
        <fieldset><legend>{T("Запуск", "Startup")}</legend>
          <label class="ln"><span>{T("При запуске:", "When Pale Moon starts:")}</span><select value={String(gk.pref("browser.startup.page"))} onchange={(e) => gk.setPref("browser.startup.page", +e.currentTarget.value)}><option value="1">{T("Показать домашнюю страницу", "Show my home page")}</option><option value="3">{T("Показать окна и вкладки прошлого раза", "Show my windows and tabs from last time")}</option></select></label>
          <label class="ln"><span>{T("Домашняя страница:", "Home Page:")}</span><input bind:value={home} onchange={() => gk.setPref("browser.startup.homepage", home.trim() || "home.ice/")} /></label>
          <div class="bs"><button onclick={() => { home = sim.url; gk.setPref("browser.startup.homepage", home); }}>{T("Текущая страница", "Use Current Page")}</button><button onclick={() => { home = String(gk.defaults["browser.startup.homepage"]); gk.setPref("browser.startup.homepage", home); }}>{T("По умолчанию", "Restore to Default")}</button></div></fieldset>
        <fieldset><legend>{T("Загрузки", "Downloads")}</legend>
          <label class="ck"><input type="radio" name="pmdl" checked={st("browser.download.useDownloadDir", true) === true} onchange={() => gk.setPref("browser.download.useDownloadDir", true)} /> {T("Сохранять файлы в «Загрузки»", "Save files to Downloads")}</label>
          <label class="ck"><input type="radio" name="pmdl" checked={st("browser.download.useDownloadDir", true) === false} onchange={() => gk.setPref("browser.download.useDownloadDir", false)} /> {T("Всегда спрашивать, куда сохранять", "Always ask me where to save files")}</label></fieldset>
      {:else if tab === "tabs"}
        {@render ck(T("Предупреждать при закрытии нескольких вкладок", "Warn me when closing multiple tabs"), !!gk.pref("browser.tabs.warnOnClose"), (v) => gk.setPref("browser.tabs.warnOnClose", v))}
        {@render ck(T("Закрывать окно вместе с последней вкладкой", "Close the window when closing the last tab"), !!gk.pref("browser.tabs.closeWindowWithLastTab"), (v) => gk.setPref("browser.tabs.closeWindowWithLastTab", v))}
        {@render ck(T("Вкладки сверху", "Tabs on top"), !!gk.pref("browser.tabs.onTop"), (v) => gk.setPref("browser.tabs.onTop", v))}
        <label class="ln"><span>{T("Новая вкладка:", "Open a new tab with:")}</span><select value={String(gk.pref("browser.newtab.url"))} onchange={(e) => gk.setPref("browser.newtab.url", e.currentTarget.value)}><option value="about:logopage">{T("Логотип Pale Moon", "Pale Moon logo page")}</option><option value="about:blank">{T("Пустая страница", "Blank page")}</option><option value="home.ice/">{T("Льдина", "The Floe")}</option></select></label>
      {:else if tab === "content"}
        {@render ck(T("Блокировать всплывающие окна", "Block pop-up windows"), st("dom.disable_open_during_load", true) === true, (v) => gk.setPref("dom.disable_open_during_load", v))}
        {@render ck(T("Загружать изображения автоматически", "Load images automatically"), gk.pref("permissions.default.image") === 1, (v) => gk.setPref("permissions.default.image", v ? 1 : 2))}
        {@render ck(T("Включить JavaScript", "Enable JavaScript"), !!gk.pref("javascript.enabled"), (v) => gk.setPref("javascript.enabled", v))}
        {@render ck(T("Разрешить сайтам свои шрифты", "Allow pages to choose their own fonts"), gk.pref("browser.display.use_document_fonts") === 1, (v) => gk.setPref("browser.display.use_document_fonts", v ? 1 : 0))}
        <label class="ln"><span>{T("Язык:", "Language:")}</span><b>{sim.lang === "ru" ? "Русский" : "English"}</b></label>
      {:else if tab === "privacy"}
        <label class="ln"><span>{T("Pale Moon:", "Pale Moon will:")}</span><select value={gk.pref("places.history.enabled") ? "y" : "n"} onchange={(e) => gk.setPref("places.history.enabled", e.currentTarget.value === "y")}><option value="y">{T("будет помнить историю", "Remember history")}</option><option value="n">{T("не будет помнить историю", "Never remember history")}</option></select></label>
        <p>{gk.noHistory ? T("История посещений не сохраняется.", "Your browsing history is not being kept.") : T(`Сейчас в журнале страниц: ${sim.visits.length}.`, `Pages in your history now: ${sim.visits.length}.`)}</p>
        <div class="bs"><button onclick={() => { onclose(); clearHistory(gk); }}>{T("Стереть недавнюю историю...", "Clear your recent history...")}</button></div>
      {:else if tab === "security"}
        {@render ck(T("Предупреждать, когда сайты пытаются установить дополнения", "Warn me when sites try to install add-ons"), st("xpinstall.whitelist.required", true) === true, (v) => gk.setPref("xpinstall.whitelist.required", v))}
        {@render ck(T("Запоминать пароли для сайтов", "Remember passwords for sites"), st("signon.rememberSignons", true) === true, (v) => gk.setPref("signon.rememberSignons", v))}
        <div class="bs"><button onclick={() => { onclose(); gk.openAbout("about:logins"); }}>{T("Сохранённые пароли...", "Saved Passwords...")}</button></div>
      {:else}
        {@render ck(T("Плавная прокрутка", "Use smooth scrolling"), !!gk.pref("general.smoothScroll"), (v) => gk.setPref("general.smoothScroll", v))}
        {@render ck(T("Скрывать https:// в адресной строке", "Hide https:// in the address bar"), !!gk.pref("browser.urlbar.trimURLs"), (v) => gk.setPref("browser.urlbar.trimURLs", v))}
        {@render ck(T("Показывать строку состояния", "Show the status bar"), gk.x.status !== false, (v) => gk.setX("status", v))}
        <div class="bs"><button onclick={() => { onclose(); gk.openAbout("about:config"); }}>{T("Редактор настроек...", "Config Editor...")}</button></div>
      {/if}
    </div>
    <div class="ft"><button class="ok" onclick={onclose}>OK</button></div>
  </div>
</div>

<style>
  .sc { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; padding: 10px; } .op { width: min(600px, 100%); max-height: 100%; display: flex; flex-direction: column; background: #f0f0f0; color: #000; border: 1px solid #5c7da6; box-shadow: 0 14px 44px rgba(0, 0, 0, .4); font: 12px/1.4 "Segoe UI", "GkSelawik", Tahoma, sans-serif; } .tt { display: flex; align-items: center; height: 30px; padding-left: 10px; background: #fff; touch-action: none; } .tt span { flex: 1; } .tt button { width: 44px; height: 100%; border: 0; background: transparent; display: grid; place-items: center; } .tt button:hover { background: #c42b1c; color: #fff; }
  .ic { display: flex; padding: 6px 8px; background: #fff; border-bottom: 1px solid #c9c9c9; flex-wrap: wrap; } .ic button { min-width: 78px; min-height: 58px; padding: 5px 6px; display: grid; justify-items: center; gap: 3px; border: 1px solid transparent; border-radius: 3px; background: transparent; color: #35598a; } .ic button span { color: #000; } .ic button:hover { background: #e8f1fb; } .ic button.on { background: #d3e5f9; border-color: #8fb3dd; }
  .bd { flex: 1; min-height: 232px; overflow: auto; padding: 14px 16px; } fieldset { margin: 0 0 12px; padding: 8px 12px 12px; border: 1px solid #d0d0d0; } legend { padding: 0 4px; color: #1e4e8c; } .ck { display: flex; align-items: center; gap: 7px; min-height: 28px; } .ck input { margin: 0; } .ln { display: flex; align-items: center; gap: 10px; min-height: 32px; } .ln span { flex: none; min-width: 150px; } .ln select, .ln input { flex: 1; min-width: 0; height: 24px; border: 1px solid #7a7a7a; background: #fff; color: #000; user-select: text; } .bs { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; flex-wrap: wrap; } .bs button, .ft button { min-height: 24px; padding: 0 14px; border: 1px solid #adadad; background: #e1e1e1; color: #000; } .bs button:hover, .ft button:hover { border-color: #0078d7; background: #e5f1fb; } .ft { display: flex; justify-content: flex-end; padding: 10px 12px; border-top: 1px solid #dfdfdf; } .ft .ok { min-width: 80px; outline: 1px solid #0078d7; }
  :global(.gk.compact) .op :is(.ck, .ln, button) { min-height: 40px; } :global(.gk.compact) .ln { flex-wrap: wrap; } :global(.gk.compact) .ic button { min-width: 30%; }
</style>
