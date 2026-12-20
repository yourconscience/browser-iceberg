<!--
  Chrome's New Tab page: the search engine's wordmark, a search box, editable shortcuts
  (add, edit, remove, or most visited sites) and the "Customize Chrome" button.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Cr, Shortcut } from "./kit.svelte";
  import { siteName } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props { cr: Cr; search?: boolean; customize?: boolean; brand?: string; placeholder?: string; incognito?: boolean }
  let { cr, search = true, customize = true, brand, placeholder, incognito = false }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  let q = $state("");
  let menu = $state(-1);
  let edit = $state<{ i: number; title: string; url: string } | null>(null);
  const most = $derived(cr.set.x.mostVisited === true);
  const hidden = $derived(cr.set.x.hideShortcuts === true);
  const tiles = $derived<Shortcut[]>(most
    ? [...sim.visits].reverse().filter((v) => !v.url.startsWith("search.ice")).slice(0, 8).map((v) => ({ title: v.title, url: v.url }))
    : cr.shortcuts);

  function save() {
    if (!edit) return;
    let url = edit.url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./, "");
    if (!url) { edit = null; return; }
    if (!url.includes("/")) url += "/";
    const title = edit.title.trim() || siteName(url, cr.ru);
    const list = [...cr.shortcuts];
    if (edit.i < 0) list.push({ title, url }); else list[edit.i] = { title, url };
    cr.setShortcuts(list);
    edit = null;
  }
</script>

<div class="ntp" class:inc={incognito}>
  {#if incognito}
    <div class="incog">
      <Icon name="detective" size="72px" />
      <h1>{t("Вы перешли в режим инкогнито", "You've gone Incognito")}</h1>
      <p>{t("Другие пользователи этого устройства не увидят ваши действия. История, файлы cookie и данные форм не сохранятся.", "Others who use this device won't see your activity. Your history, cookies and form data won't be saved.")}</p>
    </div>
  {:else}
    {#if search}
      <div class="brand">{brand ?? cr.engineName}</div>
      <form class="box" onsubmit={(e) => { e.preventDefault(); if (q.trim()) cr.navigate(q); }}>
        <Icon name="magnifying-glass" size="20px" />
        <input bind:value={q} placeholder={placeholder ?? t(`Введите поисковый запрос или URL`, `Search ${cr.engineName} or type a URL`)} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" />
      </form>
    {/if}
    {#if !hidden}
      <div class="tiles" class:nosearch={!search}>
        {#each tiles as s, i (s.url + i)}
          <div class="tile">
            <a href={"http://" + s.url} onclick={(e) => { e.preventDefault(); sim.go(s.url); }} title={s.title}>
              <span class="ic"><CrFav {cr} url={s.url} size={24} /></span>
              <span class="tt">{s.title}</span>
            </a>
            {#if !most}
              <button class="dots" onclick={() => (menu = menu === i ? -1 : i)} aria-label={t("Изменить ярлык", "Edit shortcut")} title={t("Изменить ярлык", "Edit shortcut")}><Icon name="dots-three-vertical" size="16px" /></button>
              {#if menu === i}
                <div class="mm">
                  <button onclick={() => { menu = -1; edit = { i, title: s.title, url: display(s.url, true) }; }}>{t("Изменить ярлык", "Edit shortcut")}</button>
                  <button onclick={() => { menu = -1; cr.setShortcuts(cr.shortcuts.filter((_, k) => k !== i)); cr.flash(t("Ярлык удалён", "Shortcut removed")); }}>{t("Удалить", "Remove")}</button>
                </div>
              {/if}
            {/if}
          </div>
        {/each}
        {#if !most && cr.shortcuts.length < 10}
          <div class="tile">
            <button class="add" onclick={() => (edit = { i: -1, title: "", url: "" })}>
              <span class="ic"><Icon name="plus" size="22px" /></span>
              <span class="tt">{t("Добавить ярлык", "Add shortcut")}</span>
            </button>
          </div>
        {/if}
      </div>
    {/if}
    {#if customize}
      <button class="cust" onclick={() => (cr.panel = cr.panel === "customize" ? null : "customize")}><Icon name="pencil-simple" size="16px" /><span>{t(`Настроить ${cr.cfg.short}`, `Customize ${cr.cfg.short}`)}</span></button>
    {/if}
  {/if}

  {#if edit}
    <div class="scrim" role="dialog" aria-modal="true" aria-label={edit.i < 0 ? t("Добавить ярлык", "Add shortcut") : t("Изменить ярлык", "Edit shortcut")}>
      <form class="dlg" onsubmit={(e) => { e.preventDefault(); save(); }}>
        <h2>{edit.i < 0 ? t("Добавить ярлык", "Add shortcut") : t("Изменить ярлык", "Edit shortcut")}</h2>
        <!-- svelte-ignore a11y_autofocus -->
        <label>{t("Название", "Name")}<input bind:value={edit.title} autofocus /></label>
        <label>URL<input bind:value={edit.url} placeholder="wiki.ice" /></label>
        <div class="ft"><button type="button" class="sec" onclick={() => (edit = null)}>{t("Отмена", "Cancel")}</button><button class="pri" disabled={!edit.url.trim()}>{t("Готово", "Done")}</button></div>
      </form>
    </div>
  {/if}
</div>

<style>
  .ntp { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 11vh 16px 40px; background: var(--ntp-bg, var(--cr-tool, #fff)); color: var(--cr-ink, #1f1f1f); font: 13px/1.3 var(--cr-font, system-ui); box-sizing: border-box; }
  .brand { font: 600 54px/1 "Onest", var(--cr-font, system-ui); letter-spacing: -.035em; color: var(--ntp-brand, var(--cr-accent, #0b57d0)); margin-bottom: 26px; user-select: none; }
  .box { width: min(584px, 100%); height: 46px; display: flex; align-items: center; gap: 12px; padding: 0 20px; border-radius: 23px; background: var(--ntp-box, var(--cr-omni, #edf2fa)); color: var(--cr-muted, #5e5e5e); box-sizing: border-box; }
  .box:hover { background: var(--cr-omni-hover, #e3e8ef); }
  .box:focus-within { background: var(--cr-omni-focus, #fff); box-shadow: 0 1px 6px rgba(32, 33, 36, .28); }
  .box input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-ink, #1f1f1f); font: inherit; font-size: 16px; }
  .tiles { display: grid; grid-template-columns: repeat(5, 112px); gap: 4px 0; margin-top: 28px; }
  .tiles.nosearch { margin-top: 0; }
  .tile { position: relative; width: 112px; height: 112px; }
  .tile a, .add { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 10px; padding-top: 16px; border-radius: 8px; border: 0; background: transparent; color: inherit; text-decoration: none; font: inherit; cursor: pointer; box-sizing: border-box; }
  .tile a:hover, .add:hover { background: var(--cr-hover, rgba(31, 31, 31, .06)); }
  .ic { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: var(--ntp-tile, var(--cr-omni, #edf2fa)); color: var(--cr-icon, #474747); }
  .tt { max-width: 96px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dots { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); opacity: 0; cursor: default; }
  .tile:hover .dots, .dots:focus-visible { opacity: 1; }
  @media (pointer: coarse) { .dots { opacity: .7; } }
  .dots:hover { background: var(--cr-hover, rgba(31, 31, 31, .1)); }
  .mm { position: absolute; z-index: 5; top: 32px; right: 4px; min-width: 170px; padding: 6px 0; border-radius: 8px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); display: flex; flex-direction: column; }
  .mm button { height: 32px; padding: 0 16px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .mm button:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .cust { position: absolute; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px; border-radius: 18px; border: 0; background: var(--ntp-cust, color-mix(in srgb, var(--cr-accent, #0b57d0) 14%, var(--cr-tool, #fff))); color: var(--cr-ink, #1f1f1f); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .cust:hover { filter: brightness(.96); }
  .scrim { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; background: rgba(0, 0, 0, .35); }
  .dlg { width: min(400px, calc(100% - 24px)); padding: 22px 24px 18px; border-radius: 12px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f); box-shadow: 0 24px 60px -12px rgba(0, 0, 0, .5); display: grid; gap: 14px; box-sizing: border-box; }
  .dlg h2 { margin: 0; font: 400 20px/1.2 var(--cr-font, system-ui); }
  .dlg label { display: grid; gap: 6px; font-size: 12px; color: var(--cr-muted, #5e5e5e); }
  .dlg input { height: 36px; padding: 0 10px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 6px; background: transparent; color: var(--cr-menu-ink, #1f1f1f); font: 14px/1 var(--cr-font, system-ui); outline: 0; }
  .dlg input:focus { border-color: var(--cr-accent, #0b57d0); box-shadow: 0 0 0 1px var(--cr-accent, #0b57d0); }
  .ft { display: flex; justify-content: flex-end; gap: 8px; }
  .pri, .sec { height: 34px; padding: 0 18px; border-radius: 17px; font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .pri { border: 0; background: var(--cr-accent, #0b57d0); color: #fff; }
  .pri:disabled { opacity: .45; }
  .sec { border: 1px solid var(--cr-sep-soft, #c4c7c5); background: transparent; color: var(--cr-accent, #0b57d0); }
  .inc { background: #1f1f1f; color: #e3e3e3; padding-top: 14vh; }
  .incog { max-width: 560px; text-align: left; display: grid; gap: 14px; }
  .incog :global(svg) { color: #9aa0a6; }
  .incog h1 { margin: 0; font: 400 28px/1.2 var(--cr-font, system-ui); }
  .incog p { margin: 0; line-height: 1.6; font-size: 14px; color: #c4c7c5; }
  @media (max-width: 700px) {
    .ntp { padding-top: 7vh; }
    .brand { font-size: 40px; }
    .tiles { grid-template-columns: repeat(4, minmax(72px, 1fr)); width: 100%; }
    .tile { width: auto; height: 96px; }
    .tt { max-width: 72px; font-size: 12px; }
    .cust { position: static; margin-top: 24px; }
  }
</style>
