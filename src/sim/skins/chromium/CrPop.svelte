<!--
  Chromium's toolbar bubbles, each anchored under its button: bookmark star, translate, page info,
  zoom, downloads, profile, extensions, tab search, and the demo extensions' popups.
  Render inside a position:relative wrapper; it shows itself when cr.pop === which.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Cr } from "./kit.svelte";
  import { ACCENTS, allExts } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props { cr: Cr; which: string; align?: "left" | "right"; translator?: string }
  let { cr, which, align = "right", translator }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const open = $derived(cr.pop === which);

  // star
  // svelte-ignore state_referenced_locally
  let name = $state(cr.sim.bookmarks.find((b) => b.url === cr.sim.url)?.title ?? cr.sim.tab?.title ?? "");
  $effect(() => { if (open && which === "star") name = sim.bookmarks.find((b) => b.url === sim.url)?.title ?? sim.tab?.title ?? ""; });
  function done() { const b = sim.bookmarks.find((x) => x.url === sim.url); if (b && name.trim() && name !== b.title) cr.renameBookmark(sim.url, name.trim()); cr.close(); }

  // tab search
  let tq = $state("");
  const found = $derived(sim.tabs.map((tab, i) => ({ tab, i })).filter(({ tab }) => !tq || (cr.tabTitle(tab) + cr.tabUrl(tab)).toLowerCase().includes(tq.toLowerCase())));

  const pageLang = $derived(sim.pageLang ?? sim.lang);
  const exts = $derived(allExts(cr).filter((e) => cr.extOn(e.id)));
  const w = $derived(which === "words" ? cr.words() : null);
  const host = $derived(sim.url.split("/")[0]);
</script>

{#if open}
  <div class="pop {which}" class:al={align === "left"} data-popkeep role="dialog" aria-label={which}>
    {#if which === "star"}
      <div class="hd"><b>{t("Закладка добавлена", "Bookmark added")}</b><button class="ib" onclick={() => cr.close()} aria-label={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button></div>
      <label class="fl"><span>{t("Название", "Name")}</span><input bind:value={name} onkeydown={(e) => { if (e.key === "Enter") done(); }} /></label>
      <label class="fl"><span>{t("Папка", "Folder")}</span><select value={cr.folderOf(sim.url)} onchange={(e) => cr.setFolder(sim.url, (e.target as HTMLSelectElement).value)}><option value="bar">{t("Панель закладок", "Bookmarks bar")}</option><option value="other">{t("Другие закладки", "Other bookmarks")}</option></select></label>
      <div class="ft">
        <button class="sec" onclick={() => { sim.toggleBookmark(); cr.close(); }}>{t("Удалить", "Remove")}</button>
        <button class="pri" onclick={done}>{t("Готово", "Done")}</button>
      </div>

    {:else if which === "translate"}
      <div class="hd"><span class="tl"><Icon name="translate" size="18px" />{translator ?? t("Переводчик", "Translate")}</span><button class="ib" onclick={() => cr.close()} aria-label={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button></div>
      <p class="mut">{sim.pageLang ? t("Страница переведена.", "This page has been translated.") : t("Перевести страницу?", "Translate this page?")}</p>
      <div class="lt" role="tablist">
        <button role="tab" aria-selected={pageLang === "ru"} class:on={pageLang === "ru"} onclick={() => sim.translate(sim.lang === "ru" ? null : "ru")}>{t("Русский", "Russian")}</button>
        <button role="tab" aria-selected={pageLang === "en"} class:on={pageLang === "en"} onclick={() => sim.translate(sim.lang === "en" ? null : "en")}>{t("Английский", "English")}</button>
      </div>
      {#if sim.pageLang}<div class="ft"><button class="sec" onclick={() => sim.translate(null)}>{t("Показать оригинал", "Show original")}</button></div>{/if}

    {:else if which === "info"}
      <div class="hd"><b>{cr.page ? cr.cfg.short : host}</b><button class="ib" onclick={() => cr.close()} aria-label={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button></div>
      {#if cr.page || sim.url === "newtab"}
        <p class="mut">{t(`Это защищённая страница ${cr.cfg.short}.`, `You're viewing a secure ${cr.cfg.short} page.`)}</p>
      {:else}
        <button class="rw" onclick={() => cr.flash(t("Сертификат действителен", "Certificate is valid"))}><Icon name="lock-simple" size="18px" /><span>{t("Безопасное подключение", "Connection is secure")}</span><Icon name="caret-right" size="14px" /></button>
        <button class="rw" onclick={() => { cr.close(); cr.clearing = true; }}><Icon name="fingerprint" size="18px" /><span>{t("Файлы cookie и данные сайтов", "Cookies and site data")}</span><Icon name="caret-right" size="14px" /></button>
        <button class="rw" onclick={() => cr.open("settings")}><Icon name="gear-six" size="18px" /><span>{t("Настройки сайтов", "Site settings")}</span><Icon name="arrow-square-out" size="14px" /></button>
      {/if}

    {:else if which === "zoom"}
      <div class="zm">
        <span>{t("Масштаб", "Zoom")}: <b>{Math.round(sim.zoom * 100)}%</b></span>
        <button class="ib" onclick={() => sim.zoomOut()} aria-label="−"><Icon name="minus" size="16px" /></button>
        <button class="ib" onclick={() => sim.zoomIn()} aria-label="+"><Icon name="plus" size="16px" /></button>
        <button class="sec" onclick={() => { sim.setZoom(1); cr.close(); }}>{t("Сбросить", "Reset")}</button>
      </div>

    {:else if which === "dl"}
      <div class="hd"><b>{t("Недавно скачанные файлы", "Recent download history")}</b><button class="ib" onclick={() => cr.close()} aria-label={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button></div>
      {#each cr.downloads.slice(0, 4) as d (d.id)}
        <div class="dli"><Icon name={d.kind === "pdf" ? "file" : d.kind === "video" ? "video-camera" : d.kind === "crx" ? "puzzle-piece" : "file-text"} size="24px" /><span><b>{d.name}</b><small>{d.size} · {t("Готово", "Done")}</small></span></div>
      {:else}
        <p class="mut">{t("Нет скачанных файлов", "No downloads")}</p>
      {/each}
      <button class="rw" onclick={() => cr.open("downloads")}><Icon name="download-simple" size="18px" /><span>{t("Все скачанные файлы", "Full download history")}</span><Icon name="arrow-square-out" size="14px" /></button>

    {:else if which === "profile" && cr.inc}
      <div class="ph" style:--pc="#5f6368"><span class="av"><Icon name="detective" size="34px" /></span><b>{t("Инкогнито", "Incognito")}</b><small>{t(`Открыто вкладок: ${sim.tabs.length}`, `${sim.tabs.length} ${sim.tabs.length === 1 ? "tab" : "tabs"} open`)}</small></div>
      <button class="rw" onclick={() => cr.closeIncognito()}><Icon name="x" size="18px" /><span>{t("Закрыть окно инкогнито", "Close Incognito window")}</span></button>

    {:else if which === "profile"}
      <div class="ph" style:--pc={cr.profile.color}>
        <span class="av">{cr.profile.name.slice(0, 1).toUpperCase()}</span>
        <b>{cr.profile.name}</b>
        <small>{cr.cfg.google ? t("Вход не выполнен", "Not signed in") : t("Локальный профиль", "Local profile")}</small>
      </div>
      <div class="sw">{#each ACCENTS.slice(0, 8) as a (a.c)}<button class:on={cr.profile.color === a.c} style:--c={a.c} onclick={() => cr.setProfile({ color: a.c })} aria-label={cr.tt(a.n)} title={cr.tt(a.n)}></button>{/each}</div>
      <button class="rw" onclick={() => { cr.close(); sim.prompt(t("Имя профиля", "Profile name"), cr.profile.name, (v) => v.trim() && cr.setProfile({ name: v.trim() }), { title: t("Настройка профиля", "Customize profile") }); }}><Icon name="pencil-simple" size="18px" /><span>{t("Изменить имя профиля", "Customize profile")}</span></button>
      <button class="rw" onclick={() => cr.open("bookmarks")}><Icon name="star" size="18px" /><span>{t("Закладки", "Bookmarks")}</span></button>
      <button class="rw" onclick={() => cr.open("history")}><Icon name="clock-counter-clockwise" size="18px" /><span>{t("История", "History")}</span></button>
      <button class="rw" onclick={() => cr.open("settings")}><Icon name="gear-six" size="18px" /><span>{t("Настройки профиля", "Profile settings")}</span></button>

    {:else if which === "ext"}
      <div class="hd"><b>{t("Расширения", "Extensions")}</b><button class="ib" onclick={() => cr.close()} aria-label={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button></div>
      <p class="mut sm">{t("Есть доступ к этому сайту", "Full access")}</p>
      {#each exts as e (e.id)}
        <div class="exr">
          <button class="rw" onclick={() => (cr.pop = e.id)}><span class="ei" style:background={e.color}><Icon name={e.icon} size="14px" /></span><span>{cr.tt(e.name)}</span></button>
          <button class="ib" class:pin={cr.ext[e.id]?.pin} onclick={() => cr.setExt(e.id, { pin: !cr.ext[e.id]?.pin })} aria-label={cr.ext[e.id]?.pin ? t("Открепить", "Unpin") : t("Закрепить", "Pin")} title={cr.ext[e.id]?.pin ? t("Открепить", "Unpin") : t("Закрепить", "Pin")}><Icon name="push-pin" size="16px" /></button>
        </div>
      {:else}
        <p class="mut">{t("Нет включённых расширений", "No extensions are on")}</p>
      {/each}
      <button class="rw" onclick={() => cr.open("extensions")}><Icon name="gear-six" size="18px" /><span>{t("Управление расширениями", "Manage extensions")}</span></button>

    {:else if which === "tabs"}
      <label class="ts"><Icon name="magnifying-glass" size="16px" />
        <!-- svelte-ignore a11y_autofocus -->
        <input bind:value={tq} autofocus placeholder={t("Поиск вкладок", "Search tabs")} aria-label={t("Поиск вкладок", "Search tabs")} /></label>
      <p class="mut sm">{t("Открытые вкладки", "Open tabs")}</p>
      {#each found as { tab, i } (tab.id)}
        <div class="tr" class:on={i === sim.ti}>
          <button class="rw" onclick={() => { sim.switchTab(i); const g = cr.groupOf(tab); if (g) g.collapsed = false; cr.close(); }}><CrFav {cr} url={cr.tabUrl(tab)} busy={tab.busy} /><span><b>{cr.tabTitle(tab)}</b><small>{cr.addr(cr.tabUrl(tab)).split("/")[0] || cr.t("Новая вкладка", "New Tab")}</small></span></button>
          <button class="ib" onclick={() => cr.closeTab(i)} aria-label={t("Закрыть вкладку", "Close tab")}><Icon name="x" size="14px" /></button>
        </div>
      {/each}
      {#if sim.closed.length}
        <p class="mut sm">{t("Недавно закрытые", "Recently closed")}</p>
        <button class="rw" onclick={() => { sim.reopenClosed(); cr.close(); }}><Icon name="arrow-counter-clockwise" size="18px" /><span>{display(sim.closed[sim.closed.length - 1].h[sim.closed[sim.closed.length - 1].i] ?? "", true) || t("Новая вкладка", "New Tab")}</span></button>
      {/if}

    {:else if which === "owl"}
      <div class="hd"><span class="tl"><span class="ei" style:background="#3f51b5"><Icon name="moon" size="14px" /></span>{t("Ночная сова", "Night Owl")}</span></div>
      <label class="tgr"><span>{t("Тёмные страницы", "Dark pages")}</span><input type="checkbox" class="tg" checked={cr.owl} onchange={(e) => cr.setOwl((e.target as HTMLInputElement).checked)} /></label>
      <p class="mut sm">{cr.owl ? t("Все сайты показываются в тёмных цветах.", "Every site is shown in dark colours.") : t("Выключено.", "Off.")}</p>

    {:else if which === "words" && w}
      <div class="hd"><span class="tl"><span class="ei" style:background="#00897b"><Icon name="text-aa" size="14px" /></span>{t("Счётчик слов", "Word Counter")}</span></div>
      <div class="stats"><div><b>{w.words}</b><small>{t("слов", "words")}</small></div><div><b>{w.mins}</b><small>{t("мин чтения", "min read")}</small></div><div><b>{w.heads}</b><small>{t("заголовков", "headings")}</small></div></div>

    {:else if which === "hello"}
      <div class="hello"><Icon name="hand-waving" size="32px" /><b>Hello Extensions</b></div>
    {/if}
  </div>
{/if}

<style>
  .pop { position: absolute; z-index: 65; top: calc(100% + 6px); right: 0; width: 320px; padding: 8px 0; border-radius: 12px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f);
    box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); font: 13px/1.35 var(--cr-font, system-ui); text-align: left; cursor: default; max-height: min(560px, 80vh); overflow: auto; }
  .pop.al { right: auto; left: 0; }
  .pop.zoom { width: auto; padding: 6px 8px 6px 16px; }
  .pop.tabs { width: 360px; }
  .hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px 6px 18px; }
  .hd b, .tl { font: 400 15px/1.3 var(--cr-font, system-ui); display: flex; align-items: center; gap: 8px; }
  .ib { width: 30px; height: 30px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; flex: none; }
  .ib:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  .ib.pin { color: var(--cr-accent, #0b57d0); }
  .fl { display: grid; grid-template-columns: 70px 1fr; align-items: center; gap: 10px; padding: 6px 18px; }
  .fl span { color: var(--cr-muted, #5e5e5e); }
  .fl input, .fl select { height: 32px; padding: 0 8px; border: 1px solid var(--cr-sep-soft, #c4c7c5); border-radius: 6px; background: transparent; color: inherit; font: inherit; min-width: 0; outline: 0; }
  .fl input:focus { border-color: var(--cr-accent, #0b57d0); box-shadow: 0 0 0 1px var(--cr-accent, #0b57d0); }
  .ft { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 18px 6px; }
  .pri, .sec { height: 32px; padding: 0 16px; border-radius: 16px; font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .pri { border: 0; background: var(--cr-accent, #0b57d0); color: var(--cr-on-accent, #fff); }
  .sec { border: 1px solid var(--cr-sep-soft, #c4c7c5); background: transparent; color: var(--cr-accent, #0b57d0); }
  .mut { color: var(--cr-muted, #5e5e5e); margin: 4px 18px 10px; }
  .mut.sm { font-size: 12px; margin: 8px 18px 4px; }
  .lt { display: flex; margin: 0 18px 8px; border-bottom: 1px solid var(--cr-menu-sep, #e3e3e3); }
  .lt button { padding: 8px 14px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--cr-muted, #5e5e5e); font: 500 13px/1 var(--cr-font, system-ui); cursor: default; }
  .lt button.on { color: var(--cr-accent, #0b57d0); border-bottom-color: var(--cr-accent, #0b57d0); }
  .rw { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 40px; padding: 4px 18px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .rw > span { flex: 1; min-width: 0; display: grid; }
  .rw b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rw small { color: var(--cr-muted, #5e5e5e); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rw:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .06)); }
  .zm { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .zm > span { margin-right: 6px; }
  .dli { display: flex; align-items: center; gap: 14px; padding: 8px 18px; color: var(--cr-accent, #0b57d0); }
  .dli span { display: grid; min-width: 0; color: var(--cr-menu-ink, #1f1f1f); }
  .dli b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dli small { color: var(--cr-muted, #5e5e5e); }
  .ph { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 18px 16px 12px; margin: -8px 0 4px; background: linear-gradient(color-mix(in srgb, var(--pc) 28%, transparent), transparent); }
  .ph .av { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: var(--pc); color: #fff; font: 500 28px/1 var(--cr-font, system-ui); margin-bottom: 6px; }
  .ph b { font: 500 15px/1.2 var(--cr-font, system-ui); }
  .ph small { color: var(--cr-muted, #5e5e5e); }
  .sw { display: flex; justify-content: center; gap: 8px; padding: 4px 16px 10px; }
  .sw button { width: 20px; height: 20px; border-radius: 50%; border: 0; padding: 0; background: var(--c); cursor: default; }
  .sw button.on { box-shadow: 0 0 0 2px var(--cr-menu-bg, #fff), 0 0 0 4px var(--c); }
  .exr { display: flex; align-items: center; padding-right: 10px; }
  .exr .rw { padding-right: 6px; }
  .ei { width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; color: #fff; flex: none !important; }
  .ts { display: flex; align-items: center; gap: 10px; height: 38px; margin: 4px 12px 6px; padding: 0 12px; border-radius: 19px; background: var(--cr-omni, #edf2fa); color: var(--cr-muted, #5e5e5e); }
  .ts input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-menu-ink, #1f1f1f); font: inherit; }
  .tr { display: flex; align-items: center; padding-right: 10px; }
  .tr.on { background: color-mix(in srgb, var(--cr-accent, #0b57d0) 8%, transparent); }
  .tgr { display: flex; align-items: center; justify-content: space-between; padding: 8px 18px; }
  .tg { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 20px; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 2px #747775; position: relative; margin: 0; }
  .tg::after { content: ""; position: absolute; left: 5px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: #747775; transition: all .15s; }
  .tg:checked { background: var(--cr-accent, #0b57d0); box-shadow: none; }
  .tg:checked::after { left: 19px; top: 3px; width: 14px; height: 14px; background: #fff; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 8px 16px 10px; text-align: center; }
  .stats div { display: grid; gap: 2px; padding: 10px 4px; border-radius: 10px; background: var(--cr-omni, #edf2fa); }
  .stats b { font: 600 22px/1 var(--cr-font, system-ui); }
  .stats small { color: var(--cr-muted, #5e5e5e); }
  .hello { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px; color: #e8710a; }
  .hello b { color: var(--cr-menu-ink, #1f1f1f); font: 600 16px/1 var(--cr-font, system-ui); }
  @media (max-width: 700px) { .pop { width: min(320px, calc(100vw - 24px)); } .pop.tabs { width: min(360px, calc(100vw - 24px)); } }
</style>
