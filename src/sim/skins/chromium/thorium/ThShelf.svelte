<!--
  The download shelf Thorium restores (flag download-shelf): a bar along the bottom of the window
  with the recent downloads, "Show all" and a close button, instead of the toolbar bubble.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "../kit.svelte";

  interface Props { cr: Cr; onclose: () => void }
  let { cr, onclose }: Props = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  const icon = (k: string) => ({ html: "file-text", pdf: "file", video: "video-camera", crx: "puzzle-piece" })[k] ?? "file";
  let menu = $state<number | null>(null);
</script>

<div class="shelf" role="region" aria-label={t("Панель загрузок", "Download shelf")}>
  <div class="items">
    {#each cr.downloads.slice(0, 6) as d (d.id)}
      <div class="it">
        <button class="op" onclick={() => (d.url.startsWith("about:") ? cr.open(d.url.slice(6)) : cr.sim.newTab(d.url))} title={d.name}>
          <Icon name={icon(d.kind)} size="22px" /><span><b>{d.name}</b><small>{d.size}</small></span>
        </button>
        <div class="mw">
          <button class="dd" onclick={() => (menu = menu === d.id ? null : d.id)} aria-label={t("Действия", "Actions")} aria-expanded={menu === d.id}><Icon name="caret-up" size="12px" /></button>
          {#if menu === d.id}
            <div class="pm">
              <button onclick={() => { menu = null; d.url.startsWith("about:") ? cr.open(d.url.slice(6)) : cr.sim.newTab(d.url); }}>{t("Открыть", "Open")}</button>
              <button onclick={() => { menu = null; cr.open("downloads"); }}>{t("Показать в папке", "Show in folder")}</button>
              <button onclick={() => { menu = null; cr.setDownloads(cr.downloads.filter((x) => x.id !== d.id)); }}>{t("Убрать из списка", "Remove from list")}</button>
            </div>
          {/if}
        </div>
      </div>
    {/each}
  </div>
  <button class="all" onclick={() => cr.open("downloads")}>{t("Показать все", "Show all")}</button>
  <button class="x" onclick={onclose} aria-label={t("Закрыть", "Close")} title={t("Закрыть", "Close")}><Icon name="x" size="14px" /></button>
</div>

<style>
  .shelf { flex: none; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 8px 0 10px; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); border-top: 1px solid var(--cr-sep-soft, #dadce0); font: 12px/1.25 var(--cr-font, system-ui); }
  .items { flex: 1; min-width: 0; display: flex; gap: 6px; overflow: hidden; }
  .it { flex: 0 1 220px; min-width: 0; display: flex; align-items: center; border-radius: 6px; }
  .it:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
  .op { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 6px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .op span { min-width: 0; display: grid; } .op b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .op small { color: var(--cr-muted, #5e5e5e); }
  .mw { position: relative; }
  .dd { width: 24px; height: 36px; border: 0; border-left: 1px solid var(--cr-sep-soft, #dadce0); background: transparent; color: var(--cr-icon, #474747); display: grid; place-items: center; cursor: default; }
  .pm { position: absolute; z-index: 60; left: 0; bottom: calc(100% + 6px); min-width: 180px; padding: 6px 0; border-radius: 8px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); }
  .pm button { display: block; width: 100%; min-height: 32px; padding: 0 14px; border: 0; background: transparent; color: inherit; font: 13px/1 var(--cr-font, system-ui); text-align: left; cursor: default; }
  .pm button:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .all { flex: none; min-height: 30px; padding: 0 14px; border: 1px solid var(--cr-sep-soft, #dadce0); border-radius: 15px; background: transparent; color: var(--cr-accent, #0b57d0); font: 500 12px/1 var(--cr-font, system-ui); cursor: default; }
  .x { flex: none; width: 28px; height: 28px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; }
  .x:hover, .all:hover { background: var(--cr-hover, rgba(31, 31, 31, .08)); }
</style>
