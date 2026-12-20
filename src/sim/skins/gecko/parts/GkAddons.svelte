<!--
  about:addons: recommendations you can install, installed extensions with working switches,
  themes that repaint the browser, plugins, and the settings gear. The extensions are real
  features of the simulation: uBlock Origin hides ads, Dark Reader darkens pages, NoScript
  carries the security levels.
-->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { EXT_INFO, EXT_FOR } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  // svelte-ignore state_referenced_locally
  const classic = gk.brand.kind === "palemoon" || gk.brand.kind === "basilisk";
  const cats = $derived([
    { id: "discover", icon: "star-four", label: classic ? T("Получить дополнения", "Get Add-ons") : T("Рекомендации", "Recommendations") },
    { id: "extensions", icon: "puzzle-piece", label: T("Расширения", "Extensions") },
    { id: "themes", icon: "paint-brush", label: classic ? T("Внешний вид", "Appearance") : T("Темы", "Themes") },
    { id: "plugins", icon: "plugs", label: T("Плагины", "Plugins") },
  ]);
  const hash = $derived(sim.url.split("#")[1] ?? "extensions");
  const cat = $derived(cats.some((c) => c.id === hash) ? hash : "extensions");
  const offered = $derived(EXT_FOR(gk.brand.kind));
  const installed = $derived(Object.keys(gk.ext).filter((k) => EXT_INFO[k]));
  const enabled = $derived(installed.filter((k) => gk.ext[k]));
  const disabled = $derived(installed.filter((k) => !gk.ext[k]));
  let detail = $state<string | null>(null);
  let removed = $state<string | null>(null);
  let pdf = $state(sim.getState("gk.pdf", true));
  const d = $derived(detail && detail in gk.ext ? detail : null);

  const THEMES = $derived([
    ["auto", T("Системная тема: авто", "System theme: auto"), T("Следует настройкам операционной системы.", "Follow the operating system setting for buttons, menus, and windows."), "linear-gradient(90deg,#f9f9fb 50%,#2b2a33 50%)"],
    ["light", T("Светлая", "Light"), T("Светлая цветовая схема.", "A theme with a light color scheme."), "linear-gradient(#f0f0f4 40%,#f9f9fb 40%)"],
    ["dark", T("Тёмная", "Dark"), T("Тёмная цветовая схема.", "A theme with a dark color scheme."), "linear-gradient(#1c1b22 40%,#2b2a33 40%)"],
    ["alpenglow", `${gk.brand.name} Alpenglow`, T("Красочное оформление.", "Use a colorful appearance for buttons, menus, and windows."), "linear-gradient(110deg,#ffd9e8,#e8d6ff 40%,#d7e6ff 70%,#fff1d1)"],
  ] as const);
  function install(id: string) { removed = null; gk.setExt(id, true); gk.say(T(`${EXT_INFO[id].name} добавлено в ${gk.brand.name}.`, `${EXT_INFO[id].name} was added to ${gk.brand.name}.`)); }
  function remove(id: string) {
    sim.confirm(T(`Удалить ${EXT_INFO[id].name} из ${gk.brand.name}?`, `Remove ${EXT_INFO[id].name} from ${gk.brand.name}?`), () => { gk.removeExt(id); removed = id; detail = null; },
      { title: T("Удаление расширения", "Remove extension"), icon: "question", buttons: [{ label: T("Удалить", "Remove"), primary: true, act: () => { gk.removeExt(id); removed = id; detail = null; } }, { label: T("Отмена", "Cancel") }] });
  }
  function rowMenu(e: MouseEvent, id: string) {
    gk.openMenu(e, [
      { label: gk.ext[id] ? T("Отключить", "Disable") : T("Включить", "Enable"), icon: "power", act: () => gk.setExt(id, !gk.ext[id]) },
      { label: T("Подробнее", "Details"), icon: "info", act: () => (detail = id) },
      { label: T("Удалить", "Remove"), icon: "trash", act: () => remove(id) },
    ]);
  }
  function go(id: string) { detail = null; sim.go("about:addons#" + id); }
</script>

{#snippet card(id: string)}
  {@const x = EXT_INFO[id]}
  <div class="ad ic-card" class:off={!gk.ext[id]}>
    <span class="ai" style:background={x.color}><GkIcon n={x.icon} size="22px" /></span>
    <button class="ab" onclick={() => (detail = id)}><b>{x.name}{#if gk.troubleshoot} <small class="ic-muted">({T("отключено в режиме устранения неполадок", "off in Troubleshoot Mode")})</small>{/if}</b><span>{T(x.ru, x.en)}</span></button>
    <button class="gk-toggle" class:on={gk.ext[id]} role="switch" aria-checked={gk.ext[id]} aria-label={x.name} onclick={() => gk.setExt(id, !gk.ext[id])}></button>
    <button class="dots" onclick={(e) => rowMenu(e, id)} aria-label={T("Действия", "More options")}><GkIcon n="dots-three" size="20px" /></button>
  </div>
{/snippet}

<div class="gk-ic ao" class:classic>
  <nav>
    {#each cats as c (c.id)}
      <button class:on={cat === c.id} onclick={() => go(c.id)}><GkIcon n={c.icon} size="20px" /><span>{c.label}</span></button>
    {/each}
    <span class="sp"></span>
    <button onclick={() => gk.openAbout("about:preferences")}><GkIcon n="gear-six" size="20px" /><span>{T(`Настройки ${gk.brand.name}`, `${gk.brand.name} Settings`)}</span></button>
  </nav>
  <main>
    {#if d}
      {@const x = EXT_INFO[d]}
      <div class="dh"><button class="dots" onclick={() => (detail = null)} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" size="18px" /></button><h1>{x.name}</h1></div>
      <div class="dt ic-card">
        <span class="ai big" style:background={x.color}><GkIcon n={x.icon} size="34px" /></span>
        <p>{T(x.ru, x.en)}</p>
        <div class="dl"><span>{T("Состояние", "Status")}</span><b>{gk.ext[d] ? T("Включено", "Enabled") : T("Отключено", "Disabled")}</b></div>
        {#if d === "ublock" || d === "abl"}<div class="dl"><span>{T("Сайты-исключения", "Sites where it is off")}</span><b>{Object.entries(gk.site).filter(([, v]) => v.block).map(([h]) => h).join(", ") || T("нет", "none")}</b></div>
          <div class="dl"><span>{T("Заблокировано с установки", "Blocked since install")}</span><b>{gk.uboTotal}</b></div>{/if}
        {#if d === "noscript"}<div class="dl"><span>{T("JavaScript на этой вкладке", "JavaScript now")}</span><b>{gk.level === 1 ? T("запрещён", "blocked") : T("разрешён", "allowed")}</b></div>{/if}
        <div class="db">
          <button class="ic-btn" onclick={() => gk.setExt(d, !gk.ext[d])}>{gk.ext[d] ? T("Отключить", "Disable") : T("Включить", "Enable")}</button>
          <button class="ic-btn" onclick={() => remove(d)}>{T("Удалить", "Remove")}</button>
        </div>
      </div>
    {:else if cat === "discover"}
      <h1>{classic ? T("Что такое дополнения?", "What are Add-ons?") : T("Персонализируйте свой браузер", "Personalize Your Browser")}</h1>
      <p class="ic-muted">{T(`Расширения похожи на приложения для браузера: они меняют сайты и добавляют возможности ${gk.brand.name}.`, `Extensions are like apps for your browser: they change sites and add features to ${gk.brand.name}.`)}</p>
      {#each offered as id (id)}
        <div class="ad ic-card">
          <span class="ai" style:background={EXT_INFO[id].color}><GkIcon n={EXT_INFO[id].icon} size="22px" /></span>
          <div class="ab"><b>{EXT_INFO[id].name}</b><span>{T(EXT_INFO[id].ru, EXT_INFO[id].en)}</span></div>
          {#if id in gk.ext}<button class="ic-btn" onclick={() => { go("extensions"); }}>{T("Управление", "Manage")}</button>{:else}<button class="ic-btn primary" onclick={() => install(id)}><GkIcon n="plus" /> {T(`Добавить в ${gk.brand.name}`, `Add to ${gk.brand.name}`)}</button>{/if}
        </div>
      {/each}
    {:else if cat === "extensions"}
      <div class="hr"><h1>{T("Управление расширениями", "Manage Your Extensions")}</h1>
        <button class="dots" onclick={(e) => gk.openMenu(e, [
          { label: T("Включить все", "Enable all"), disabled: !disabled.length, act: () => disabled.forEach((k) => gk.setExt(k, true)) },
          { label: T("Отключить все", "Disable all"), disabled: !enabled.length, act: () => enabled.forEach((k) => gk.setExt(k, false)) },
          { sep: true },
          { label: T("Найти расширения", "Find more extensions"), act: () => go("discover") },
        ])} aria-label={T("Инструменты дополнений", "Tools for all add-ons")}><GkIcon n="gear-six" size="20px" /></button></div>
      {#if removed}<div class="rm">{T(`${EXT_INFO[removed].name} удалено.`, `${EXT_INFO[removed].name} has been removed.`)} <button class="ic-btn small" onclick={() => { if (removed) gk.setExt(removed, true); removed = null; }}>{T("Отменить", "Undo")}</button></div>{/if}
      {#if enabled.length}<h2>{T("Включены", "Enabled")}</h2>{#each enabled as id (id)}{@render card(id)}{/each}{/if}
      {#if disabled.length}<h2>{T("Отключены", "Disabled")}</h2>{#each disabled as id (id)}{@render card(id)}{/each}{/if}
      {#if !installed.length}<p class="ic-muted">{T("У вас нет установленных расширений.", "You don't have any extensions installed.")}</p>{/if}
      {#if offered.some((k) => !(k in gk.ext))}
        <h2>{T("Рекомендуемые расширения", "Recommended Extensions")}</h2>
        {#each offered.filter((k) => !(k in gk.ext)) as id (id)}
          <div class="ad ic-card"><span class="ai" style:background={EXT_INFO[id].color}><GkIcon n={EXT_INFO[id].icon} size="22px" /></span>
            <div class="ab"><b>{EXT_INFO[id].name}</b><span>{T(EXT_INFO[id].ru, EXT_INFO[id].en)}</span></div>
            <button class="ic-btn primary" onclick={() => install(id)}>{T("Добавить", "Add")}</button></div>
        {/each}
      {/if}
    {:else if cat === "themes"}
      <h1>{T("Управление темами", "Manage Your Themes")}</h1>
      <div class="ths">
        {#each THEMES as [k, n, desc, bg] (k)}
          <div class="th ic-card" class:on={gk.theme === k}>
            <div class="pv" style:background={bg}><i></i><i></i><i></i></div>
            <div class="tt"><b>{n}</b><span class="ic-muted">{desc}</span></div>
            <button class="ic-btn" disabled={gk.theme === k} onclick={() => gk.setTheme(k)}>{gk.theme === k ? T("Включена", "Enabled") : T("Включить", "Enable")}</button>
          </div>
        {/each}
      </div>
    {:else}
      <h1>{T("Управление плагинами", "Manage Your Plugins")}</h1>
      <div class="ad ic-card" class:off={!pdf}>
        <span class="ai" style:background="#5b5b66"><GkIcon n="file-text" size="22px" /></span>
        <div class="ab"><b>{T("Просмотр PDF", "PDF Viewer")}</b><span>{T("Открывает документы PDF прямо во вкладке.", "Opens PDF documents right in a tab.")}</span></div>
        <button class="gk-toggle" class:on={pdf} role="switch" aria-checked={pdf} aria-label="PDF" onclick={() => { pdf = !pdf; sim.setState("gk.pdf", pdf); }}></button>
      </div>
      {#if classic}<p class="ic-muted">{T("NPAPI-плагины, например Flash, этот браузер тоже умеет загружать. В системе их не найдено.", "This browser can still load NPAPI plugins such as Flash. None were found on this system.")}</p>{/if}
    {/if}
  </main>
</div>

<style>
  .ao { display: flex; font-size: 15px; }
  nav { width: 240px; flex: none; display: flex; flex-direction: column; gap: 2px; padding: 70px 8px 20px 24px; position: sticky; top: 0; height: 100%; }
  nav button { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border: 0; border-radius: 4px; background: transparent; color: var(--ic-ink); font: inherit; text-align: left; }
  nav button:hover { background: var(--ic-hover); }
  nav button.on { color: var(--ic-acc); }
  .sp { flex: 1; }
  main { flex: 1; min-width: 0; max-width: 720px; padding: 32px 32px 60px; }
  h1 { font: 600 22px/1.2 var(--gk-font); margin: 0 0 14px; }
  h2 { font: 600 16px/1.2 var(--gk-font); margin: 24px 0 10px; }
  .hr { display: flex; justify-content: space-between; align-items: flex-start; }
  .ad { display: flex; align-items: center; gap: 14px; padding: 14px 16px; margin-bottom: 10px; }
  .ad.off .ai { filter: grayscale(1); opacity: .6; }
  .ai { width: 36px; height: 36px; border-radius: 8px; display: grid; place-items: center; color: #fff; flex: none; }
  .ai.big { width: 56px; height: 56px; }
  .ab { flex: 1; min-width: 0; display: grid; gap: 2px; text-align: left; border: 0; background: none; color: inherit; font: inherit; padding: 0; }
  .ab span { font-size: 13px; color: var(--ic-ink2); }
  .ad .ic-btn { display: inline-flex; align-items: center; gap: 6px; flex: none; }
  .dots { width: 36px; height: 36px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; flex: none; }
  .dots:hover { background: var(--ic-hover); }
  .rm { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; margin-bottom: 10px; border-radius: 4px; background: var(--ic-hover); font-size: 14px; }
  .dh { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; } .dh h1 { margin: 0; }
  .dt { padding: 20px; display: grid; gap: 10px; } .dt p { margin: 0; }
  .dl { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0; border-top: 1px solid var(--ic-line); font-size: 14px; }
  .db { display: flex; gap: 8px; justify-content: flex-end; }
  .ths { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; }
  .th { padding: 0 0 14px; overflow: hidden; display: grid; gap: 10px; border: 2px solid transparent; }
  .th.on { border-color: var(--ic-acc); }
  .pv { height: 92px; padding: 10px; display: flex; gap: 6px; border-bottom: 1px solid var(--ic-line); }
  .pv i { width: 70px; height: 18px; border-radius: 4px; background: rgba(127, 127, 140, .35); } .pv i:first-child { background: rgba(255, 255, 255, .8); box-shadow: 0 0 3px rgba(0, 0, 0, .3); }
  .tt { padding: 0 14px; display: grid; gap: 2px; font-size: 14px; } .tt span { font-size: 13px; }
  .th .ic-btn { margin: 0 14px; justify-self: start; }
  .classic { --ic-bg: #fff; --ic-card: #fbfbfb; }
  .classic nav { background: #e9eef4; padding-top: 24px; padding-left: 8px; border-right: 1px solid #c5d0dc; }
  .classic nav button.on { background: #fff; box-shadow: 0 0 0 1px #c5d0dc; color: #333; }
  .classic .ad, .classic .dt { box-shadow: none; border: 1px solid #d8dee5; border-radius: 3px; }
  @container (max-width: 760px) { nav { width: 56px; padding: 24px 4px; } nav button { justify-content: center; padding: 0; } nav button span { display: none; } main { padding: 18px 14px 50px; } .ad { flex-wrap: wrap; } }
</style>
