<!-- Preferences (Ctrl+F12) and Appearance (Shift+F12) of Opera 12. Every setting changes the browser at once. -->
<script lang="ts">
  import type { Op, OpOpt } from "../opera.svelte";
  import { OP_DEF } from "../opera.svelte";
  import { display, normalize } from "$lib/sim.svelte";

  let { op, kind, tab = 0, onclose }: { op: Op; kind: "prefs" | "look"; tab?: number; onclose: () => void } = $props();
  const t = (ru: string, en: string) => op.sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  let cur = $state(tab);
  // svelte-ignore state_referenced_locally
  let home = $state(display(op.opt.home, true));
  const TABS = $derived(kind === "prefs" ? [t("Основные", "General"), t("Поиск", "Search"), t("Веб-страницы", "Web Pages"), t("Расширенные", "Advanced")] : [t("Темы", "Skin"), t("Панели", "Toolbars")]);
  const SCHEMES: [string, string, string, string][] = [["", "Стандартная", "Standard", "#dfe8f3"], ["#f3d9dc", "Красная", "Red", "#f3d9dc"], ["#d9ecd9", "Зелёная", "Green", "#d9ecd9"], ["#e8e0f3", "Сиреневая", "Lilac", "#e8e0f3"], ["#f3ead2", "Песочная", "Sand", "#f3ead2"]];
  const flip = (k: keyof OpOpt) => op.set(k, !op.opt[k] as never);
  const setHome = () => { const u = normalize(home); if (u) op.set("home", u); home = display(op.opt.home, true); };
</script>

{#snippet check(k: keyof OpOpt, label: string)}<button class="w7-check" role="checkbox" aria-checked={!!op.opt[k]} onclick={() => flip(k)}><i></i>{label}</button>{/snippet}
{#snippet radio(on: boolean, label: string, f: () => void)}<button class="w7-check radio" role="radio" aria-checked={on} onclick={f}><i></i>{label}</button>{/snippet}

<div class="pf w7">
  <div class="tabs" role="tablist">{#each TABS as l, i (l)}<button role="tab" aria-selected={cur === i} class:on={cur === i} onclick={() => (cur = i)}>{l}</button>{/each}</div>
  <div class="sheet">
    {#if kind === "prefs" && cur === 0}
      <b>{t("При запуске", "Startup")}</b>
      {@render radio(op.opt.startup === "dial", t("Открывать Экспресс-панель", "Start with Speed Dial"), () => op.set("startup", "dial"))}{@render radio(op.opt.startup === "home", t("Открывать домашнюю страницу", "Start with home page"), () => op.set("startup", "home"))}{@render radio(op.opt.startup === "blank", t("Открывать пустую вкладку", "Start with a blank tab"), () => op.set("startup", "blank"))}
      <form class="row" onsubmit={(e) => { e.preventDefault(); setHome(); }}><label for="op-h">{t("Домашняя", "Home page")}</label><input id="op-h" class="w7-field" bind:value={home} spellcheck="false" onblur={setHome} /><button class="w7-btn" type="button" disabled={op.sim.url === "newtab"} onclick={() => { op.set("home", op.sim.url); home = display(op.sim.url, true); }}>{t("С текущей", "Use Current")}</button></form>
      {@render check("homeBtn", t("Показывать кнопку «Домой» в адресной строке", "Show the Home button in the address bar"))}
    {:else if kind === "prefs" && cur === 1}
      <b>{t("Служба поиска", "Search engine")}</b><p>{t("Слова из адресной строки и поля поиска ищет выбранная служба.", "Words typed in the address and search fields go to this engine.")}</p>
      {@render radio(op.opt.engine === "ice", t("Ледоруб (search.ice)", "Icepick (search.ice)"), () => op.set("engine", "ice"))}{@render radio(op.opt.engine === "wiki", t("Энциклопедия (wiki.ice): сразу статья", "Encyclopedia (wiki.ice): straight to the article"), () => op.set("engine", "wiki"))}
    {:else if kind === "prefs" && cur === 2}
      <label class="row">{t("Масштаб страниц", "Page zoom")}: {Math.round(op.sim.zoom * 100)}%<input type="range" min="0.5" max="2" step="0.1" value={op.sim.zoom} oninput={(e) => op.sim.setZoom(+e.currentTarget.value)} /></label>
      {@render check("images", t("Показывать рисунки", "Show images"))}{@render check("underline", t("Подчёркивать ссылки", "Underline links"))}
    {:else if kind === "prefs"}
      <b>{t("Вкладки", "Tabs")}</b>{@render check("thumbs", t("Показывать эскизы вкладок при наведении", "Show thumbnails when hovering over tabs"))}
      <b>{t("Навигация", "Browsing")}</b>{@render check("fullUrl", t("Показывать полный адрес в адресной строке", "Show full web address in address field"))}
      <b>{t("Содержимое", "Content")}</b>{@render check("js", t("Включить JavaScript", "Enable JavaScript"))}
      <b>{t("Быстрые клавиши и мышь", "Shortcuts")}</b>{@render check("gestures", t("Включить жесты мышью", "Enable mouse gestures"))}{@render check("hints", t("Показывать подсказки жестов", "Show gesture hints"))}
    {:else if cur === 0}
      <b>{t("Цветовая схема", "Color scheme")}</b><div class="sch">{#each SCHEMES as [id, r, e, c] (r)}<button class:on={op.opt.scheme === id} aria-pressed={op.opt.scheme === id} onclick={() => op.set("scheme", id)}><i style:background="linear-gradient(#fff, {c})"></i>{t(r, e)}</button>{/each}</div>
    {:else}
      <b>{t("Показывать панели", "Show toolbars")}</b>{@render check("menuBar", t("Главное меню", "Menu Bar"))}{@render check("addr", t("Адресная строка", "Address Bar"))}{@render check("status", t("Строка состояния", "Status Bar"))}
      <b>{t("Расположение панели вкладок", "Tab bar placement")}</b>{#each [["top", t("Сверху", "Top")], ["bottom", t("Снизу", "Bottom")], ["left", t("Слева", "Left")], ["right", t("Справа", "Right")]] as [v, l] (v)}{@render radio(op.opt.place === v, l, () => op.set("place", v as OpOpt["place"]))}{/each}
    {/if}
  </div>
  <div class="btns"><button class="w7-btn" onclick={() => { for (const k of Object.keys(OP_DEF) as (keyof OpOpt)[]) if (op.opt[k] !== OP_DEF[k]) op.set(k, OP_DEF[k] as never); home = display(OP_DEF.home, true); op.say(t("Восстановлены исходные настройки", "Default settings restored")); }}>{t("По умолчанию", "Defaults")}</button><button class="w7-btn def" onclick={onclose}>OK</button></div>
</div>

<style>
  .pf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 10px; } .tabs { display: flex; flex-wrap: wrap; margin-bottom: -11px; z-index: 1; padding-left: 2px; } .tabs button { border: 1px solid #a9b2bd; border-bottom: 0; background: linear-gradient(#f7f7f7, #e2e2e2); font: inherit; color: #000; padding: 4px 12px; margin: 2px -1px 0 0; cursor: default; border-radius: 2px 2px 0 0; } .tabs .on { background: #fff; margin-top: 0; padding-bottom: 6px; }
  .sheet { flex: 1; min-height: 0; overflow: auto; background: #fff; border: 1px solid #a9b2bd; padding: 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 7px; } .sheet b { margin-top: 6px; } .sheet b:first-child { margin-top: 0; } .sheet p { margin: 0; color: #556; } .row { display: flex; align-items: center; gap: 8px; align-self: stretch; margin: 4px 0; flex-wrap: wrap; } .row input { flex: 1; min-width: 100px; } .btns { display: flex; justify-content: flex-end; gap: 8px; }
  .sch { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; align-self: stretch; } .sch button { display: grid; justify-items: center; gap: 5px; border: 1px solid #ccd3dc; border-radius: 4px; background: #fff; font: inherit; padding: 7px; cursor: default; color: #000; } .sch i { width: 100%; height: 34px; border: 1px solid #a9b2bd; border-radius: 3px; } .sch .on { border-color: #cf2030; box-shadow: 0 0 0 1px #cf2030; }
  :global(.compact) .tabs button { min-height: 40px; }
</style>
