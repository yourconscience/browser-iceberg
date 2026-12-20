<!--
  Customize Toolbar: the palette of items not on the toolbar. Drag items between the palette and
  the toolbar above, or click to add; click an item on the toolbar to take it off. Density,
  bookmarks toolbar, menu bar and themes sit at the bottom, as in the real mode.
-->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { tool, TOOL_IDS } from "../gktools";
  import GkIcon from "./GkIcon.svelte";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  const pal = $derived([...TOOL_IDS.filter((id) => !gk.classic || !["sidebar", "shot", "theme", "account"].includes(id)), "back", "fwd", "reload", ...(gk.classic ? ["stop", "search"] : []), "security", "identity"].filter((id) => (id === "spring" || !gk.bar.includes(id)) && tool(gk, id)));
  let over = $state(false);
  function add(id: string) {
    const b = [...gk.bar];
    const u = b.lastIndexOf("url");
    b.splice(Math.max(0, u) + 1, 0, id);
    gk.setBar(b);
  }
  function drop(e: DragEvent) {
    e.preventDefault(); over = false;
    const i = Number(e.dataTransfer?.getData("gk/bar"));
    if (e.dataTransfer?.types.includes("gk/bar") && gk.bar[i] && gk.bar[i] !== "url") gk.setBar(gk.bar.filter((_, k) => k !== i));
  }
  function done() { const t = gk.sim; if (t.canBack) t.back(); else gk.closeTab(); }
  const vis = $derived(gk.pref<string>("browser.toolbars.bookmarks.visibility"));
  const DENS = $derived([[1, T("Компактная", "Compact")], [0, T("Обычная", "Normal")], [2, T("Для касаний", "Touch")]] as const);
</script>

<div class="gk-ic cz">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="pal" class:over ondragover={(e) => { if (e.dataTransfer?.types.includes("gk/bar")) { e.preventDefault(); over = true; } }} ondragleave={() => (over = false)} ondrop={drop}>
    <p>{T("Перетащите понравившиеся элементы на панель инструментов или щёлкните по ним. Щелчок по кнопке на панели убирает её.", "Drag your favorite items into the toolbar, or click them. Click a button on the toolbar to remove it.")}</p>
    <div class="items">
      {#each pal as id (id)}
        {@const t = tool(gk, id)!}
        <button class="it" draggable="true" ondragstart={(e) => e.dataTransfer?.setData("gk/pal", id)} onclick={() => add(id)}>
          <span class="ic" class:spr={id === "spring"}>{#if id !== "spring"}<GkIcon n={t.icon} size="20px" />{:else}<i></i>{/if}</span><span>{t.label}</span>
        </button>
      {/each}
    </div>
  </div>
  <div class="ft">
    <label><input type="checkbox" checked={gk.menubar} onchange={() => (gk.menubar = !gk.menubar)} /> {T("Панель меню", "Menu bar")}</label>
    {#if vis !== undefined}
      <label>{T("Панель закладок", "Bookmarks toolbar")}
        <select value={vis} onchange={(e) => gk.setPref("browser.toolbars.bookmarks.visibility", (e.target as HTMLSelectElement).value)}>
          <option value="always">{T("Всегда", "Always show")}</option><option value="newtab">{T("На новой вкладке", "Only show on New Tab")}</option><option value="never">{T("Никогда", "Never show")}</option>
        </select></label>
    {/if}
    {#if gk.classic}<label><input type="checkbox" checked={gk.x.bm !== false} onchange={() => gk.setX("bm", gk.x.bm === false)} /> {T("Панель закладок", "Bookmarks toolbar")}</label>{:else}<label>{T("Плотность", "Density")}
      <select value={String(gk.pref("browser.uidensity"))} onchange={(e) => gk.setPref("browser.uidensity", Number((e.target as HTMLSelectElement).value))}>{#each DENS as [v, l] (v)}<option value={String(v)}>{l}</option>{/each}</select></label>{/if}
    <span class="sp"></span>
    <button class="ic-btn" onclick={() => gk.openAbout("about:addons#themes")}>{T("Темы", "Manage themes")}</button>
    <button class="ic-btn" onclick={() => { gk.resetBar(); if (!gk.classic) { gk.setPref("browser.uidensity", 0); gk.menubar = false; } gk.say(T("Панель инструментов восстановлена.", "Toolbar restored to defaults.")); }}>{T("По умолчанию", "Restore Defaults")}</button>
    <button class="ic-btn primary" onclick={done}>{T("Готово", "Done")}</button>
  </div>
</div>

<style>
  .cz { display: flex; flex-direction: column; background: var(--f-frame); color: var(--f-frame-ink); }
  .pal { flex: 1; margin: 20px 24px 0; padding: 18px 22px; border-radius: 10px; border: 2px dashed transparent; overflow: auto; background: var(--ic-card); color: var(--ic-ink); }
  .pal.over { border-color: var(--ic-acc); }
  .pal p { margin: 0 0 16px; font-size: 15px; }
  .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 10px; }
  .it { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 6px 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; font-size: 13px; line-height: 1.25; text-align: center; cursor: grab; }
  .it:hover { background: var(--ic-hover); }
  .ic { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 6px; border: 1px solid var(--ic-line); }
  .ic.spr { width: 76px; border-style: dashed; } .ic i { width: 60px; height: 0; border-top: 2px dotted currentColor; }
  .ft { display: flex; align-items: center; gap: 16px; padding: 14px 24px; font-size: 13px; flex-wrap: wrap; }
  .ft label { display: inline-flex; align-items: center; gap: 8px; } .sp { flex: 1; }
</style>
