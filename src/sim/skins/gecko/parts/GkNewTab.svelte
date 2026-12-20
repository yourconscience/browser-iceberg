<!--
  The new tab page of the Firefox family: logo, search, shortcuts (pin, edit, dismiss, add),
  Firefox's sponsored shortcuts and stories, wallpapers and the personalise panel. Mullvad Browser
  gets its own home; Basilisk the Firefox 41-56 tile grid with page thumbnails.
-->
<script lang="ts">
  import type { Gk, Item } from "../gecko.svelte";
  import { hostOf } from "../gecko.svelte";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  import GkStatic from "./GkStatic.svelte";
  let { gk }: { gk: Gk } = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);
  const B = gk.brand;

  interface Site { url: string; ru: string; en: string; pinned?: boolean; sponsor?: boolean }
  const DEFAULTS: Site[] = [
    { url: "home.ice/", ru: "Льдина", en: "The Floe" }, { url: "wiki.ice/", ru: "Энциклопедия", en: "Encyclopedia" },
    { url: "news.ice/", ru: "Ведомости", en: "Gazette" }, { url: "search.ice/", ru: "Ледоруб", en: "Icepick" },
    { url: "test.ice/", ru: "Тест", en: "Test" }, { url: "penguin.ice/", ru: "Пингвин", en: "Penguin" },
    { url: "w3.ice/", ru: "W3", en: "W3" }, { url: "wiki.ice/tree", ru: "Древо", en: "Family tree" },
  ];
  const SPONSORED: Site[] = [
    { url: "search.ice/?q=skates", ru: "Коньки", en: "Skates", sponsor: true },
    { url: "search.ice/?q=mittens", ru: "Варежки", en: "Mittens", sponsor: true },
  ];
  let custom = $state<Site[]>(sim.getState("gk.topsites", []));
  let dismissed = $state<string[]>(sim.getState("gk.dismissed", []));
  $effect(() => { sim.setState("gk.topsites", $state.snapshot(custom)); sim.setState("gk.dismissed", $state.snapshot(dismissed)); });

  const showSearch = $derived(gk.pref("browser.newtabpage.activity-stream.showSearch") !== false);
  const showTop = $derived(gk.pref("browser.newtabpage.activity-stream.feeds.topsites") !== false);
  const showSponsored = $derived(!!gk.pref("browser.newtabpage.activity-stream.showSponsoredTopSites") && !gk.priv);
  const showStories = $derived(!!gk.pref("browser.newtabpage.activity-stream.feeds.section.topstories"));
  const sites = $derived.by(() => {
    const list: Site[] = [...custom];
    for (const d of DEFAULTS) if (!dismissed.includes(d.url) && !list.some((x) => x.url === d.url)) list.push(d);
    const s = showSponsored ? SPONSORED.filter((x) => !dismissed.includes(x.url)) : [];
    return [...s, ...list].slice(0, 7);
  });
  const name = (s: Site) => (sim.lang === "ru" ? s.ru : s.en);

  // Stories: articles of the encyclopedia, a different set each day.
  const stories = $derived.by(() => {
    const day = Math.floor(Date.now() / 864e5);
    const pool = BROWSERS.filter((b) => !b.retro);
    return [0, 1, 2, 3].map((k) => pool[(day * 7 + k * 11) % pool.length]);
  });

  let q = $state("");
  let edit = $state<{ i: number; title: string; url: string } | null>(null);
  let panel = $state(false);
  const WALLS: [string, string][] = [
    ["none", ""], ["aurora", "linear-gradient(160deg,#0b1f3a,#1d6f9f 55%,#5be3c6)"], ["dawn", "linear-gradient(160deg,#ffd6c2,#ff9bb3 50%,#9b7bff)"],
    ["ice", "linear-gradient(170deg,#eaf7fd,#b9e4f7 60%,#7cc3e2)"], ["forest", "linear-gradient(160deg,#0f2a1f,#1f5c3d 55%,#8dcf8a)"],
    ["dusk", "radial-gradient(120% 90% at 80% 10%,#ff7a45,#6a2c91 55%,#1c1b22)"], ["mint", "linear-gradient(160deg,#e6fff6,#b6f0dc)"],
  ];
  const wall = $derived(WALLS.find((w) => w[0] === gk.ntWall)?.[1] ?? "");
  const darkWall = $derived(["aurora", "forest", "dusk"].includes(gk.ntWall));
  function setWall(w: string) { gk.ntWall = w; sim.setState("gk.wall", w); }

  function tileMenu(e: MouseEvent, s: Site, i: number) {
    const items: Item[] = [
      { label: s.pinned ? T("Открепить", "Unpin") : T("Закрепить", "Pin"), icon: "push-pin", act: () => {
        if (s.pinned) custom = custom.filter((x) => x.url !== s.url);
        else custom = [{ ...s, pinned: true }, ...custom.filter((x) => x.url !== s.url)];
      } },
      ...(!s.sponsor ? [{ label: T("Изменить", "Edit"), icon: "pencil-simple", act: () => (edit = { i, title: name(s), url: s.url }) }] : []),
      { sep: true },
      { label: T("Открыть в новом окне", "Open in a new window"), icon: "browser", act: () => { gk.newWindow(false); sim.go(s.url); } },
      ...(!B.alwaysPrivate ? [{ label: T("Открыть в новом приватном окне", "Open in a new private window"), icon: "mask", act: () => { gk.newWindow(true); sim.go(s.url); } }] : []),
      { sep: true },
      { label: s.sponsor ? T("Скрыть спонсорский ярлык", "Dismiss sponsored shortcut") : T("Убрать", "Dismiss"), icon: "x", act: () => { dismissed = [...dismissed, s.url]; custom = custom.filter((x) => x.url !== s.url); } },
      ...(s.sponsor ? [{ label: T("Настройки спонсорских ярлыков", "Manage sponsored shortcuts"), icon: "gear-six", act: () => (panel = true) }] : []),
    ];
    gk.openMenu(e, items);
  }
  function saveEdit() {
    if (!edit) return;
    const url = edit.url.trim().replace(/^https?:\/\//, "");
    if (!url) { edit = null; return; }
    const site: Site = { url, ru: edit.title || url, en: edit.title || url, pinned: true };
    const old = edit.i >= 0 ? sites[edit.i] : null;
    custom = [site, ...custom.filter((x) => x.url !== old?.url && x.url !== url)];
    edit = null;
  }
  function submit(e: SubmitEvent) { e.preventDefault(); if (q.trim()) sim.go(q); }
</script>

{#if B.kind === "mullvad"}
  <div class="mv">
    <div class="mv-in">
      <div class="mv-mk">{@html mark(gk.b)}</div>
      <h1>Mullvad Browser</h1>
      <form class="mv-s" onsubmit={submit}><GkIcon n="magnifying-glass" /><input bind:value={q} placeholder={T("Искать в Ледорубе или ввести адрес", "Search with Icepick or enter address")} aria-label={T("Поиск", "Search")} /></form>
      <p>{T("Приватный режим включён всегда: история и куки не сохраняются между сеансами.", "Private mode is always on: no history or cookies are kept between sessions.")}</p>
      <div class="mv-links">
        <button onclick={() => gk.openPanel("security", "security")}><GkIcon n={"lv-" + gk.level} /> {T("Уровень безопасности", "Security level")}</button>
        <button onclick={() => sim.go("wiki.ice/mullvad")}><GkIcon n="book-open" /> {T("О браузере", "About the browser")}</button>
      </div>
    </div>
  </div>
{:else if B.kind === "basilisk"}
  <div class="bk">
    <div class="bk-top">
      <form class="bk-s" onsubmit={submit}><span class="eng"><GkIcon n="magnifying-glass" /></span><input bind:value={q} placeholder={T("Поиск в Ледорубе", "Search Icepick")} aria-label={T("Поиск", "Search")} /><button aria-label={T("Искать", "Search")}><GkIcon n="arrow-right" /></button></form>
      <button class="bk-gear" onclick={(e) => gk.openMenu(e, [
        { label: T("Показать самые посещаемые сайты", "Show your top sites"), checked: showTop, act: () => gk.setPref("browser.newtabpage.activity-stream.feeds.topsites", true) },
        { label: T("Показать пустую страницу", "Show blank page"), checked: !showTop, act: () => gk.setPref("browser.newtabpage.activity-stream.feeds.topsites", false) },
      ])} aria-label={T("Настройки новой вкладки", "New Tab settings")}><GkIcon n="gear-six" size="18px" /></button>
    </div>
    {#if showTop}
      <div class="bk-grid">
        {#each sites.filter((s) => !s.sponsor).slice(0, 9) as s, i (s.url)}
          <div class="bk-cell">
            <button class="bk-tile" onclick={() => sim.go(s.url)} oncontextmenu={(e) => tileMenu(e, s, i)} title={s.url}>
              <span class="bk-th"><GkStatic {gk} url={s.url} scale={0.25} inert /></span>
              <span class="bk-tt">{name(s)}</span>
            </button>
            <button class="bk-x" onclick={() => (dismissed = [...dismissed, s.url])} aria-label={T("Убрать этот сайт", "Remove this site")} title={T("Убрать этот сайт", "Remove this site")}><GkIcon n="x" size="12px" /></button>
            <button class="bk-pin" class:on={s.pinned} onclick={() => (s.pinned ? (custom = custom.filter((x) => x.url !== s.url)) : (custom = [{ ...s, pinned: true }, ...custom]))} aria-label={T("Закрепить", "Pin")} title={s.pinned ? T("Открепить", "Unpin") : T("Закрепить этот сайт", "Pin this site")}><GkIcon n="push-pin" size="12px" /></button>
          </div>
        {/each}
      </div>
    {/if}
  </div>
{:else}
  <div class="nt" class:dark={gk.dark || darkWall} class:walled={!!wall} class:priv={gk.priv} style:background={wall || null}>
    <button class="nt-cust" onclick={() => (panel = !panel)} aria-label={T("Персонализировать новую вкладку", "Personalize new tab")} title={T("Персонализировать", "Personalize")}><GkIcon n="pencil-simple" size="16px" /></button>
    <div class="nt-in">
      <div class="nt-logo">{@html mark(gk.b)}<span>{B.name}</span></div>
      {#if showSearch}
        <form class="nt-s" onsubmit={submit}>
          <span class="eng"><GkIcon n="magnifying-glass" size="18px" /></span>
          <input bind:value={q} placeholder={T("Искать в Ледорубе или ввести адрес", "Search with Icepick or enter address")} aria-label={T("Поиск", "Search")} />
        </form>
      {/if}
      {#if showTop}
        <div class="nt-top">
          {#each sites as s, i (s.url)}
            <div class="nt-tile">
              <button class="nt-tb" onclick={() => sim.go(s.url)} oncontextmenu={(e) => tileMenu(e, s, i)} title={s.url}>
                <span class="nt-ic"><GkFav {gk} url={s.sponsor ? "search.ice/" : s.url} size={34} />{#if s.pinned}<span class="pinned"><GkIcon n="push-pin" size="10px" /></span>{/if}</span>
                <span class="nt-nm">{name(s)}</span>
                {#if s.sponsor}<small>{T("Спонсор", "Sponsored")}</small>{/if}
              </button>
              <button class="nt-more" onclick={(e) => tileMenu(e, s, i)} aria-label={T("Действия", "Actions")}><GkIcon n="dots-three" /></button>
            </div>
          {/each}
          {#if custom.length < 8}
            <div class="nt-tile">
              <button class="nt-tb add" onclick={() => (edit = { i: -1, title: "", url: "" })}><span class="nt-ic"><GkIcon n="plus" size="22px" /></span><span class="nt-nm">{T("Добавить ярлык", "Add shortcut")}</span></button>
            </div>
          {/if}
        </div>
      {/if}
      {#if showStories && !gk.priv}
        <h2 class="nt-h">{T("Истории", "Stories")}</h2>
        <div class="nt-stories">
          {#each stories as b (b.id)}
            <button class="nt-story" onclick={() => sim.go("wiki.ice/" + b.id)}>
              <span class="img" style:background={b.mk[0]}>{@html mark(b)}</span>
              <span class="src">wiki.ice</span>
              <b>{nameOf(b, sim.lang)}: {b[sim.lang].h}</b>
              <span class="ex">{b[sim.lang].s[0]}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    {#if edit}
      <div class="nt-edit-scrim" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && (edit = null)}>
        <form class="nt-edit" onsubmit={(e) => { e.preventDefault(); saveEdit(); }}>
          <h3>{edit.i < 0 ? T("Добавить ярлык", "Add shortcut") : T("Изменить ярлык", "Edit shortcut")}</h3>
          <label>{T("Название", "Title")}<input class="gk-field" bind:value={edit.title} placeholder={T("Введите название", "Enter a title")} /></label>
          <label>URL<!-- svelte-ignore a11y_autofocus --><input class="gk-field" bind:value={edit.url} placeholder="wiki.ice/firefox" autofocus /></label>
          <div class="gk-pbtns"><button type="button" class="gk-btn" onclick={() => (edit = null)}>{T("Отмена", "Cancel")}</button><button class="gk-btn primary">{edit.i < 0 ? T("Добавить", "Add") : T("Сохранить", "Save")}</button></div>
        </form>
      </div>
    {/if}

    {#if panel}
      <aside class="nt-panel" aria-label={T("Персонализация", "Personalize")}>
        <div class="nt-ph"><b>{T("Персонализировать", "Personalize")}</b><button class="gk-tb" onclick={() => (panel = false)} aria-label={T("Закрыть", "Close")}><GkIcon n="x" /></button></div>
        <h4>{T("Обои", "Wallpapers")}</h4>
        <div class="walls">
          {#each WALLS as [k, bg] (k)}
            <button class:on={gk.ntWall === k} style:background={bg || "var(--f-content)"} onclick={() => setWall(k)} aria-label={k}>{#if k === "none"}<GkIcon n="prohibit" />{/if}</button>
          {/each}
        </div>
        <div class="gk-row"><span class="lbl">{T("Поиск", "Web search")}</span><button class="gk-toggle" class:on={showSearch} role="switch" aria-checked={showSearch} aria-label="search" onclick={() => gk.setPref("browser.newtabpage.activity-stream.showSearch", !showSearch)}></button></div>
        <div class="gk-row"><span class="lbl">{T("Ярлыки", "Shortcuts")}</span><button class="gk-toggle" class:on={showTop} role="switch" aria-checked={showTop} aria-label="shortcuts" onclick={() => gk.setPref("browser.newtabpage.activity-stream.feeds.topsites", !showTop)}></button></div>
        {#if gk.defaults["browser.newtabpage.activity-stream.showSponsoredTopSites"] !== undefined}
          <div class="gk-row"><span class="lbl">{T("Спонсорские ярлыки", "Sponsored shortcuts")}</span><button class="gk-toggle" class:on={!!gk.pref("browser.newtabpage.activity-stream.showSponsoredTopSites")} role="switch" aria-checked={!!gk.pref("browser.newtabpage.activity-stream.showSponsoredTopSites")} aria-label="sponsored" onclick={() => gk.setPref("browser.newtabpage.activity-stream.showSponsoredTopSites", !gk.pref("browser.newtabpage.activity-stream.showSponsoredTopSites"))}></button></div>
          <div class="gk-row"><span class="lbl">{T("Рекомендуемые истории", "Recommended stories")}</span><button class="gk-toggle" class:on={showStories} role="switch" aria-checked={showStories} aria-label="stories" onclick={() => gk.setPref("browser.newtabpage.activity-stream.feeds.section.topstories", !showStories)}></button></div>
        {/if}
        <button class="ic-link nt-more-set" onclick={() => gk.openAbout("about:preferences#home")}>{T("Другие настройки", "Manage more settings")}</button>
      </aside>
    {/if}
  </div>
{/if}

<style>
  .nt { position: relative; height: 100%; overflow: auto; background: #f9f9fb; color: #15141a; font: 14px/1.4 var(--gk-font); transition: background .3s; }
  .nt.dark { background: #2b2a33; color: #fbfbfe; }
  .nt.walled { background-size: cover; }
  .nt.priv { background: #25003e; color: #fbfbfe; }
  .nt-in { max-width: 860px; margin: 0 auto; padding: 9vh 24px 40px; display: flex; flex-direction: column; align-items: center; }
  .nt-logo { display: flex; align-items: center; gap: 14px; margin-bottom: 32px; font: 600 34px/1 var(--gk-font); letter-spacing: -.01em; }
  .nt-logo :global(.mk) { --s: 64px; }
  .nt-s { position: relative; width: min(100%, 720px); margin-bottom: 40px; }
  .nt-s .eng { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #5b5b66; display: grid; }
  .nt-s input { width: 100%; height: 52px; padding: 0 16px 0 46px; border: 0; border-radius: 8px; background: #fff; color: #15141a; font-size: 15px; box-shadow: 0 3px 8px rgba(0, 0, 0, .1), 0 0 2px rgba(0, 0, 0, .1); outline: 0; user-select: text; }
  .nt-s input:focus { box-shadow: 0 0 0 2px var(--f-accent), 0 3px 8px rgba(0, 0, 0, .1); }
  .nt.dark .nt-s input { background: #42414d; color: #fbfbfe; }
  .nt-top { display: grid; grid-template-columns: repeat(8, 104px); justify-content: center; gap: 8px 4px; width: 100%; }
  .nt-tile { position: relative; }
  .nt-tb { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 4px; border: 0; border-radius: 8px; background: transparent; color: inherit; cursor: pointer; }
  .nt-tb:hover { background: rgba(127, 127, 140, .14); }
  .nt-ic { position: relative; width: 80px; height: 80px; display: grid; place-items: center; border-radius: 8px; background: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, .15); }
  .nt.dark .nt-ic { background: #42414d; }
  .nt-ic :global(.gk-fav) { border-radius: 8px; }
  .nt-tb.add .nt-ic { background: transparent; box-shadow: inset 0 0 0 2px rgba(127, 127, 140, .35); }
  .pinned { position: absolute; left: -4px; top: -4px; width: 18px; height: 18px; border-radius: 50%; background: var(--f-accent); color: #fff; display: grid; place-items: center; }
  .nt-nm { max-width: 96px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nt-tb small { font-size: 10px; opacity: .65; margin-top: -4px; }
  .nt-more { position: absolute; right: 6px; top: 4px; width: 26px; height: 26px; border: 0; border-radius: 13px; background: rgba(127, 127, 140, .25); color: inherit; display: grid; place-items: center; opacity: 0; cursor: pointer; }
  .nt-tile:hover .nt-more, .nt-more:focus { opacity: 1; }
  .nt-h { align-self: flex-start; margin: 40px 0 12px; font: 600 17px/1.2 var(--gk-font); }
  .nt-stories { width: 100%; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
  .nt-story { display: flex; flex-direction: column; gap: 6px; padding: 0 0 12px; border: 0; border-radius: 8px; overflow: hidden; background: #fff; color: inherit; text-align: left; box-shadow: 0 2px 6px rgba(0, 0, 0, .12); cursor: pointer; }
  .nt.dark .nt-story { background: #42414d; }
  .nt-story:hover { box-shadow: 0 4px 14px rgba(0, 0, 0, .22); }
  .nt-story .img { height: 110px; display: grid; place-items: center; }
  .nt-story .img :global(.mk) { --s: 52px; box-shadow: 0 6px 20px rgba(0, 0, 0, .3); }
  .nt-story .src { padding: 0 12px; font-size: 11px; opacity: .65; }
  .nt-story b { padding: 0 12px; font-size: 13px; line-height: 1.3; }
  .nt-story .ex { padding: 0 12px; font-size: 12px; opacity: .75; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .nt-cust { position: absolute; right: 16px; top: 16px; z-index: 2; width: 36px; height: 36px; border: 0; border-radius: 8px; background: rgba(127, 127, 140, .18); color: inherit; display: grid; place-items: center; cursor: pointer; }
  .nt-cust:hover { background: rgba(127, 127, 140, .3); }
  .nt-panel { position: absolute; right: 0; top: 0; bottom: 0; z-index: 5; width: 340px; max-width: 100%; overflow: auto; padding: 0 0 16px; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: -4px 0 20px rgba(0, 0, 0, .2); animation: gk-slide .2s ease-out; }
  @keyframes gk-slide { from { transform: translateX(30px); opacity: .5; } }
  .nt-ph { display: flex; align-items: center; justify-content: space-between; height: 52px; padding: 0 8px 0 16px; }
  .nt-panel h4 { margin: 4px 16px 8px; font-size: 13px; }
  .walls { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 0 16px 12px; }
  .walls button { height: 54px; border-radius: 8px; border: 1px solid var(--f-panel-line); display: grid; place-items: center; color: var(--f-ink2); cursor: pointer; }
  .walls button.on { outline: 2px solid var(--f-accent); outline-offset: 2px; }
  .nt-more-set { margin: 12px 16px; color: var(--f-accent); background: none; border: 0; text-decoration: underline; cursor: pointer; font: inherit; }
  .nt-edit-scrim { position: absolute; inset: 0; z-index: 6; display: grid; place-items: center; background: rgba(12, 12, 13, .4); }
  .nt-edit { width: min(420px, 92%); display: grid; gap: 10px; padding: 18px; border-radius: 8px; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: 0 16px 40px rgba(0, 0, 0, .35); }
  .nt-edit h3 { margin: 0 0 4px; }
  .nt-edit label { display: grid; gap: 4px; font-size: 13px; }
  .nt-edit .gk-pbtns { padding: 6px 0 0; }
  @container (max-width: 900px) { .nt-top { grid-template-columns: repeat(4, 104px); } .nt-stories { grid-template-columns: 1fr 1fr; } }
  @container (max-width: 480px) { .nt-top { grid-template-columns: repeat(4, 1fr); } .nt-ic { width: 64px; height: 64px; } .nt-stories { grid-template-columns: 1fr; } .nt-logo { font-size: 26px; } .nt-logo :global(.mk) { --s: 48px; } .nt-in { padding-top: 5vh; } }

  .mv { height: 100%; overflow: auto; background: radial-gradient(120% 80% at 50% 0%, #2a4d75, #192e45 60%, #101e2e); color: #fff; font: 15px/1.5 var(--gk-font); }
  .mv-in { max-width: 640px; margin: 0 auto; padding: 12vh 24px 40px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
  .mv-mk :global(.mk) { --s: 84px; }
  .mv h1 { margin: 0; font: 700 32px/1.1 var(--gk-font); }
  .mv-s { position: relative; width: 100%; display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 16px; border-radius: 25px; background: #fff; color: #192e45; }
  .mv-s input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 15px; color: inherit; user-select: text; }
  .mv p { margin: 0; color: #c8d6e5; }
  .mv-links { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
  .mv-links button { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 18px; border: 1px solid rgba(255, 255, 255, .3); background: transparent; color: #fff; cursor: pointer; }
  .mv-links button:hover { background: rgba(255, 255, 255, .12); }

  .bk { height: 100%; overflow: auto; background: #f9f9f9; color: #333; font: 13px/1.4 "Segoe UI", "GkSelawik", sans-serif; }
  .bk-top { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 34px 16px 20px; position: relative; }
  .bk-s { display: flex; align-items: center; width: min(100%, 600px); height: 36px; border: 1px solid #b2b2b2; border-radius: 2px; background: #fff; box-shadow: 0 1px 0 rgba(0, 0, 0, .05); }
  .bk-s .eng { width: 36px; display: grid; place-items: center; color: #666; border-right: 1px solid #ddd; height: 100%; }
  .bk-s input { flex: 1; min-width: 0; border: 0; outline: 0; padding: 0 10px; font-size: 14px; background: transparent; user-select: text; }
  .bk-s button { width: 40px; height: 100%; border: 0; border-left: 1px solid #ddd; background: #0996f8; color: #fff; display: grid; place-items: center; cursor: pointer; }
  .bk-gear { position: absolute; right: 16px; top: 14px; width: 30px; height: 30px; border: 0; border-radius: 3px; background: transparent; color: #666; display: grid; place-items: center; cursor: pointer; }
  .bk-gear:hover { background: #e5e5e5; }
  .bk-grid { display: grid; grid-template-columns: repeat(3, 230px); justify-content: center; gap: 22px 26px; padding: 0 16px 40px; }
  .bk-cell { position: relative; }
  .bk-tile { width: 100%; display: flex; flex-direction: column; border: 0; padding: 0; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .25); border-radius: 2px; cursor: pointer; text-align: left; }
  .bk-tile:hover { box-shadow: 0 0 0 2px #0996f8, 0 1px 4px rgba(0, 0, 0, .25); }
  .bk-th { display: block; height: 136px; overflow: hidden; border-bottom: 1px solid #e5e5e5; background: #fff; pointer-events: none; }
  .bk-tt { padding: 6px 8px; font-size: 12px; color: #333; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bk-x, .bk-pin { position: absolute; top: 4px; width: 22px; height: 22px; border: 0; border-radius: 2px; background: rgba(255, 255, 255, .9); box-shadow: 0 1px 2px rgba(0, 0, 0, .3); display: grid; place-items: center; opacity: 0; cursor: pointer; color: #333; }
  .bk-x { right: 4px; }
  .bk-pin { right: 30px; }
  .bk-pin.on { opacity: 1; color: #0996f8; }
  .bk-cell:hover .bk-x, .bk-cell:hover .bk-pin { opacity: 1; }
  @container (max-width: 800px) { .bk-grid { grid-template-columns: repeat(2, minmax(0, 230px)); } }
  @container (max-width: 480px) { .bk-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } .bk-th { height: 90px; } }
</style>
