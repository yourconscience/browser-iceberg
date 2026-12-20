<!-- "Delete browsing data": really clears this browser's history, closed tabs and download list. -->
<script lang="ts">
  import type { Cr } from "./kit.svelte";
  let { cr }: { cr: Cr } = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  let history = $state(true);
  let cookies = $state(true);
  let cache = $state(true);
  let downloads = $state(false);
  let adv = $state(false);
  const n = $derived(cr.sim.visits.length);
</script>

<div class="scrim" role="dialog" aria-modal="true" aria-label={t("Удалить данные о работе в браузере", "Delete browsing data")}>
  <div class="dlg">
    <h2>{t("Удалить данные о работе в браузере", "Delete browsing data")}</h2>
    <div class="tabs"><button class:on={!adv} onclick={() => (adv = false)}>{t("Основные настройки", "Basic")}</button><button class:on={adv} onclick={() => (adv = true)}>{t("Дополнительные", "Advanced")}</button></div>
    <label class="tr">{t("Временной диапазон", "Time range")}
      <select><option>{t("Всё время", "All time")}</option><option>{t("Последний час", "Last hour")}</option><option>{t("Последние 24 часа", "Last 24 hours")}</option></select></label>
    <label class="ck"><input type="checkbox" bind:checked={history} /><span><b>{t("История браузера", "Browsing history")}</b><small>{n ? t(`Записей: ${n}`, `${n} ${n === 1 ? "item" : "items"}`) : t("Нет записей", "None")}</small></span></label>
    <label class="ck"><input type="checkbox" bind:checked={cookies} /><span><b>{t("Файлы cookie и другие данные сайтов", "Cookies and other site data")}</b><small>{t("Выход из аккаунтов на большинстве сайтов", "Signs you out of most sites")}</small></span></label>
    <label class="ck"><input type="checkbox" bind:checked={cache} /><span><b>{t("Изображения и другие файлы, сохранённые в кеше", "Cached images and files")}</b><small>{t("Освобождает место на диске", "Frees up disk space")}</small></span></label>
    {#if adv}
      <label class="ck"><input type="checkbox" bind:checked={downloads} /><span><b>{t("История скачиваний", "Download history")}</b><small>{cr.downloads.length ? t(`Записей: ${cr.downloads.length}`, `${cr.downloads.length} items`) : t("Нет записей", "None")}</small></span></label>
    {/if}
    <div class="ft">
      <button class="sec" onclick={() => (cr.clearing = false)}>{t("Отмена", "Cancel")}</button>
      <button class="pri" onclick={() => cr.clearData({ history, downloads, cache })}>{t("Удалить данные", "Delete data")}</button>
    </div>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(0, 0, 0, .4); padding: 12px; }
  .dlg { width: min(480px, 100%); padding: 22px 0 18px; border-radius: 12px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: 0 24px 60px -12px rgba(0, 0, 0, .5); font: 13px/1.35 var(--cr-font, system-ui); }
  h2 { margin: 0 24px 12px; font: 400 20px/1.25 var(--cr-font, system-ui); }
  .tabs { display: flex; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); margin-bottom: 12px; }
  .tabs button { flex: 1; height: 40px; border: 0; background: transparent; color: var(--cr-muted, #5e5e5e); font: 500 13px/1 var(--cr-font, system-ui); border-bottom: 2px solid transparent; cursor: default; }
  .tabs button.on { color: var(--cr-accent, #0b57d0); border-bottom-color: var(--cr-accent, #0b57d0); }
  .tr { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 24px 10px; }
  select { height: 32px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 6px; background: var(--cr-menu-bg, #fff); color: inherit; font: inherit; padding: 0 6px; }
  .ck { display: flex; gap: 14px; padding: 8px 24px; align-items: flex-start; }
  .ck input { accent-color: var(--cr-accent, #0b57d0); width: 18px; height: 18px; margin: 2px 0 0; flex: none; }
  .ck span { display: grid; gap: 2px; }
  .ck b { font-weight: 500; font-size: 14px; }
  .ck small { color: var(--cr-muted, #5e5e5e); }
  .ft { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 24px 0; }
  .ft button { height: 34px; padding: 0 18px; border-radius: 17px; font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .pri { border: 0; background: var(--cr-accent, #0b57d0); color: #fff; }
  .sec { border: 1px solid var(--cr-sep-soft, #c4c7c5); background: transparent; color: var(--cr-accent, #0b57d0); }
</style>
