<!--
  iCab's Filter Manager (since 2.8): image filters made by Control-clicking a picture, and settings
  that apply only to some sites: pictures, JavaScript and pop-up windows. Every change shows on the
  page at once.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Rect } from "$sim/skins/retro/os.svelte";
  import AquaPanel from "./AquaPanel.svelte";

  export interface SiteRule { img: boolean; js: boolean; pop: boolean }
  export interface Filters { images: { alt: string; host: string }[]; sites: Record<string, SiteRule> }
  interface Props { sim: Sim; filters: Filters; host: string; compact: boolean; rect: Rect; onchange: (f: Filters) => void; onclose: () => void }
  let { sim, filters, host, compact, rect, onchange, onclose }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let tab = $state<"img" | "sites">("img");
  const sites = $derived(Object.entries(filters.sites));
  const set = (h: string, p: Partial<SiteRule>) => onchange({ ...filters, sites: { ...filters.sites, [h]: { ...filters.sites[h], ...p } } });
</script>

{#snippet ck(on: boolean, label: string, f: () => void)}<button class="aq-check" role="checkbox" aria-checked={on} onclick={f}><i></i>{label}</button>{/snippet}

<AquaPanel title={T("Менеджер фильтров", "Filter Manager")} {rect} {compact} z={349} done={T("Готово", "Done")} {onclose}>
  <div class="seg" role="tablist">
    <button role="tab" aria-selected={tab === "img"} class:on={tab === "img"} onclick={() => (tab = "img")}>{T("Картинки", "Images")}</button>
    <button role="tab" aria-selected={tab === "sites"} class:on={tab === "sites"} onclick={() => (tab = "sites")}>{T("Сайты", "Sites")}</button>
  </div>
  <div class="bd aq-sb">
    {#if tab === "img"}
      <p class="mut">{T("Щёлкните по картинке с нажатой Control (или правой кнопкой) и выберите «Фильтровать картинку».", "Control-click (or right-click) a picture on a page and choose Filter This Image.")}</p>
      {#each filters.images as f, i (f.alt + f.host)}
        <div class="row"><span><b>{f.alt}</b><small>{f.host}</small></span><button class="aq-btn" onclick={() => onchange({ ...filters, images: filters.images.filter((_, k) => k !== i) })}>{T("Удалить", "Remove")}</button></div>
      {:else}<p class="none">{T("Фильтров картинок пока нет.", "No image filters yet.")}</p>{/each}
    {:else}
      {#each sites as [h, r] (h)}
        <div class="site"><b>{h}</b>
          {@render ck(!r.img, T("Загружать картинки", "Load images"), () => set(h, { img: !r.img }))}
          {@render ck(!r.js, "JavaScript", () => set(h, { js: !r.js }))}
          {@render ck(!r.pop, T("Всплывающие окна", "Pop-up windows"), () => set(h, { pop: !r.pop }))}
          <button class="aq-btn" onclick={() => { const s = { ...filters.sites }; delete s[h]; onchange({ ...filters, sites: s }); }}>{T("Удалить", "Remove")}</button>
        </div>
      {:else}<p class="none">{T("Особых настроек для сайтов нет.", "No site-specific settings.")}</p>{/each}
      <button class="aq-btn" disabled={!host || !!filters.sites[host]} onclick={() => onchange({ ...filters, sites: { ...filters.sites, [host]: { img: false, js: false, pop: true } } })}>{T("Добавить сайт", "Add Site")}{host ? `: ${host}` : ""}</button>
    {/if}
  </div>
</AquaPanel>

<style>
  .seg { flex: none; display: flex; justify-content: center; gap: 0; padding: 8px; }
  .seg button { min-width: 110px; height: 22px; border: 1px solid rgba(0, 0, 0, .45); background: linear-gradient(#fff, #e3e3e3 50%, #d6d6d6 50%, #f0f0f0); font: 12px/1 var(--aq-font); cursor: default; }
  .seg button:first-child { border-radius: 11px 0 0 11px; } .seg button:last-child { border-radius: 0 11px 11px 0; border-left: 0; }
  .seg button.on { background: var(--aq-gel); border-color: var(--aq-gel-line); }
  .bd { flex: 1; overflow: auto; padding: 8px 14px 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .bd p { margin: 0; } .none { color: #777; font-size: 12px; }
  .row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 8px; background: #fff; border: 1px solid #c4c4c4; }
  .row span { display: flex; flex-direction: column; font-size: 12px; } .row small { color: #777; }
  .site { width: 100%; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 6px 8px; background: #fff; border: 1px solid #c4c4c4; font-size: 12px; }
  .site b { min-width: 90px; }
  @media (pointer: coarse) { .seg button { height: 40px; } }
</style>
