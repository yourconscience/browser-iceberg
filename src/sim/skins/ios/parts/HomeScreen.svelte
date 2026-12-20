<!--
  The Home Screen of the 2026 iPhone: two widgets from the catalogue, the browsers installed on the
  phone, web clips added from any of them, Notes, Settings, a folder with every other mobile browser
  of the iceberg, a glass Dock, and Search. Icons open their browser through the site's own address.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { nameOf, BROWSERS, type Browser } from "$lib/catalog";
  import { searchIx } from "$sim/skins/ai/shared/brain";
  import { phoneOf, PHONE_APPS, OTHER_PHONES, hold, suggestions } from "./phone.svelte";
  import IosFav from "./IosFav.svelte";

  interface Props { sim: Sim; clock: Date; onapp: (a: "settings" | "notes") => void }
  let { sim, clock, onapp }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  let folder = $state(false);
  let search = $state(false);
  let q = $state("");
  let jiggle = $state(false);
  let input = $state<HTMLInputElement>();
  // svelte-ignore state_referenced_locally
  let pick = $state(Math.floor(Math.random() * BROWSERS.length));
  const fact = $derived(BROWSERS[pick % BROWSERS.length]);
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  const short = (b: Browser) => nameOf(b, sim.lang).replace(/ \(.*/, "");
  const dock = PHONE_APPS.slice(0, 3);
  const rest = PHONE_APPS.slice(3);
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return { apps: PHONE_APPS, pages: [] as ReturnType<typeof searchIx> };
    return { apps: [...PHONE_APPS, ...OTHER_PHONES].filter((b) => nameOf(b, sim.lang).toLowerCase().includes(s)).slice(0, 8), pages: searchIx(q, sim.lang, 4) };
  });
  // The wide widget: pages to go back to, then things not opened yet.
  const cont = $derived([...[...sim.visits].reverse().slice(0, 2).map((v) => ({ url: v.url, title: v.title })), ...suggestions(sim, 4)].slice(0, 4));
  function open(b: Browser) {
    if (jiggle) { jiggle = false; return; }
    search = folder = false;
    if (b.id === sim.b.id) phone.home = false; else location.hash = "#/run/" + b.id;
  }
  function openSearch() { search = true; q = ""; setTimeout(() => input?.focus(), 80); }
</script>

{#snippet app(b: Browser, label = true)}
  <button class="ic" onclick={() => open(b)} aria-label={short(b)}><span class="sq" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span>{#if label}<span class="lb">{short(b)}</span>{/if}</button>
{/snippet}

<div class="home" class:blur={folder || search} class:jiggle>
  <div class="grid">
    <div class="w cal" aria-hidden="true"><b>{clock.toLocaleDateString(loc, { weekday: "long" })}</b><span>{clock.getDate()}</span><small>{clock.toLocaleDateString(loc, { month: "long" })}</small></div>
    <button class="w fact" onclick={() => pick++} aria-label={T("Другой браузер", "Another browser")}>
      <span class="fh"><i style:background={fact.mk[0]} style:color={fact.mk[1]}>{fact.mk[2]}</i><b>{nameOf(fact, sim.lang)}</b></span>
      <span class="ft">{fact[sim.lang].h}</span><small>{T("Айсберг браузеров", "Browser Iceberg")} · {fact.born}</small>
    </button>
    {#each rest as b (b.id)}{@render app(b)}{/each}
    <button class="ic" onclick={() => onapp("notes")}><span class="sq notes"><i></i></span><span class="lb">{T("Заметки", "Notes")}</span></button>
    <button class="ic" onclick={() => onapp("settings")}><span class="sq set"><Icon name="gear-six" size="40px" /></span><span class="lb">{T("Настройки", "Settings")}</span></button>
    <button class="ic" onclick={() => (folder = true)}><span class="sq fold i26-glass">{#each OTHER_PHONES.slice(0, 9) as b (b.id)}<i style:background={b.mk[0]}></i>{/each}</span><span class="lb">{T("Другие телефоны", "Other phones")}</span></button>
    <button class="ic" onclick={() => sim.exit()}><span class="sq map"><Icon name="iceberg" size="36px" /></span><span class="lb">{T("Айсберг", "Iceberg")}</span></button>
    {#each phone.clips as c, i (c.by + c.url)}
      <div class="ic clip">
        <button class="ic" use:hold={() => (jiggle = true)} onclick={() => (jiggle ? (jiggle = false) : phone.openIn(c.by, c.url))}><IosFav url={c.url} size={62} r={0.27} /><span class="lb">{c.title}</span></button>
        {#if jiggle}<button class="rm" onclick={() => { phone.removeClip(i); if (!phone.clips.length) jiggle = false; }} aria-label={T("Удалить значок", "Remove icon")}><Icon name="minus" size="14px" /></button>{/if}
      </div>
    {/each}
  </div>
  <div class="w4 i26-glass"><b>{T("Продолжить в браузере", "Continue in the browser")}</b><div>{#each cont as c (c.url)}<button onclick={() => phone.openIn(sim.b.id, c.url)}><IosFav url={c.url} size={46} /><span>{c.title}</span></button>{/each}</div></div>
  <div class="low">
    <button class="srch i26-glass" onclick={openSearch}><Icon name="magnifying-glass" size="13px" /> {T("Поиск", "Search")}</button>
    {#if phone.clips.length}<button class="srch i26-glass" onclick={() => (jiggle = !jiggle)}>{jiggle ? T("Готово", "Done") : T("Изменить", "Edit")}</button>{/if}
  </div>
  <div class="dock i26-glass">{#each dock as b (b.id)}{@render app(b, false)}{/each}<button class="ic" onclick={() => onapp("notes")} aria-label={T("Заметки", "Notes")}><span class="sq notes"><i></i></span></button></div>
</div>

{#if folder}
  <div class="over" role="dialog" aria-label={T("Другие телефоны", "Other phones")}>
    <button class="bg" onclick={() => (folder = false)} aria-label={T("Закрыть папку", "Close folder")}></button>
    <h2>{T("Другие телефоны", "Other phones")}</h2>
    <div class="fbox i26-glass">{#each OTHER_PHONES as b (b.id)}{@render app(b)}{/each}</div>
  </div>
{/if}
{#if search}
  <div class="over sp" role="dialog" aria-label={T("Поиск", "Search")}>
    <div class="res">
      {#if hits.apps.length}<h3>{T("Приложения", "Apps")}</h3><div class="row">{#each hits.apps as b (b.id)}{@render app(b)}{/each}</div>{/if}
      {#if hits.pages.length}<h3>{T("Сеть .ice", "The .ice web")}</h3><div class="pages">{#each hits.pages as p (p.url)}<button onclick={() => { search = false; phone.openIn(phone.defaultBrowser, p.url); }}><IosFav url={p.url} size={34} /><span><b>{p.title}</b><small>{p.lead}</small></span></button>{/each}</div>{/if}
      {#if q && !hits.apps.length && !hits.pages.length}<p>{T("Ничего не найдено", "No results")}</p>{/if}
    </div>
    <form onsubmit={(e) => { e.preventDefault(); if (q.trim()) { search = false; phone.openIn(phone.defaultBrowser, "search.ice/?q=" + encodeURIComponent(q.trim())); } }}>
      <label class="i26-glass"><Icon name="magnifying-glass" size="18px" /><input bind:this={input} bind:value={q} placeholder={T("Поиск", "Search")} autocomplete="off" spellcheck="false" /></label>
      <button type="button" class="i26-glass i26-round" onclick={() => (search = false)} aria-label={T("Закрыть поиск", "Close search")}><Icon name="x" size="20px" /></button>
    </form>
  </div>
{/if}

<style>
  .home { position: absolute; inset: 0; padding: calc(var(--ios-top) + 14px) 20px 0; overflow: hidden; transition: filter .3s, transform .3s; color: #fff; }
  .home.blur { filter: blur(18px) brightness(.8); transform: scale(.96); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px 10px; align-items: start; }
  .ic { position: relative; min-width: 0; display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; color: inherit; }
  .sq { width: 62px; height: 62px; border-radius: 17px; display: grid; place-items: center; font: 750 25px/1 var(--ios-font); letter-spacing: -.04em; box-shadow: inset .6px .8px .5px rgba(255, 255, 255, .5), inset -.5px -.5px .5px rgba(255, 255, 255, .22), 0 3px 10px rgba(0, 0, 0, .14); transition: transform .15s, filter .15s; }
  .ic:active .sq { filter: brightness(.75); }
  .lb { max-width: 84px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 500; text-shadow: 0 1px 4px rgba(0, 0, 0, .35); }
  .set { background: linear-gradient(#a9abb4, #6d707a); color: #f5f5f7; }
  .map { background: linear-gradient(150deg, #ff9a5c, #f2542d 60%, #7b2ff7); color: #fff; }
  .notes { background: linear-gradient(#ffd60a 0 26%, #fff 26%); overflow: hidden; }
  .notes i { width: 42px; height: 22px; margin-top: 14px; background: repeating-linear-gradient(#c9c9cf 0 1.5px, transparent 1.5px 9px); }
  .fold { grid-template-columns: repeat(3, 13px); gap: 4px; align-content: center; justify-content: center; background: rgba(255, 255, 255, .28); } .fold i { width: 13px; height: 13px; border-radius: 4px; }
  .w { grid-column: span 2; aspect-ratio: 1; border-radius: 28px; padding: 16px; border: 0; text-align: left; box-shadow: 0 6px 20px rgba(0, 0, 0, .14); overflow: hidden; }
  .cal { background: #fff; color: #111; display: flex; flex-direction: column; } .cal b { color: #ff383c; font-size: 13px; text-transform: uppercase; } .cal span { font: 300 62px/1.05 var(--ios-font); letter-spacing: -.04em; } .cal small { margin-top: auto; font-size: 15px; color: #777; }
  :global(.i26.dark) .cal { background: #1c1c1e; color: #fff; }
  .fact { display: flex; flex-direction: column; gap: 8px; background: linear-gradient(155deg, #1a2340, #40306e 60%, #b8452f); color: #fff; }
  .fh { display: flex; align-items: center; gap: 8px; min-width: 0; } .fh i { flex: none; width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font: 750 10px/1 var(--ios-font); } .fh b { font-size: 14px; font-weight: 650; line-height: 1.1; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .ft { font-size: 13px; line-height: 1.28; opacity: .92; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; }
  .fact small { margin-top: auto; font-size: 11px; opacity: .7; }
  .w4 { margin-top: 24px; padding: 14px 14px 12px; border-radius: 28px; background: rgba(255, 255, 255, .22); } .w4 > b { font-size: 13px; font-weight: 600; opacity: .9; }
  .w4 > div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; } .w4 button { min-width: 0; display: grid; justify-items: center; align-content: start; gap: 7px; padding: 0; border: 0; background: none; } .w4 button:active { opacity: .6; } .w4 span { max-width: 100%; font-size: 11.5px; line-height: 1.2; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .low { position: absolute; left: 0; right: 0; bottom: 128px; display: flex; justify-content: center; gap: 8px; }
  .srch { display: flex; align-items: center; gap: 5px; height: 40px; padding: 0 16px; border: 0; border-radius: 99px; font-size: 13px !important; font-weight: 500; background: rgba(255, 255, 255, .24); color: #fff; }
  .dock { position: absolute; left: 12px; right: 12px; bottom: 14px; height: 94px; display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; padding: 0 8px; border-radius: 40px; background: rgba(255, 255, 255, .24); }
  .clip { position: relative; } .clip .rm { position: absolute; top: -8px; left: 0; width: 26px; height: 26px; border-radius: 50%; border: 0; display: grid; place-items: center; background: rgba(225, 225, 230, .95); color: #333 !important; }
  .jiggle .clip > .ic { animation: jig .26s infinite alternate ease-in-out; } @keyframes jig { from { transform: rotate(-1.6deg); } to { transform: rotate(1.6deg); } }
  .over { position: absolute; inset: 0; z-index: 20; color: #fff; display: flex; flex-direction: column; padding: calc(var(--ios-top) + 20px) 22px 40px; animation: f .25s; }
  @keyframes f { from { opacity: 0; } }
  .bg { position: absolute; inset: 0; border: 0; background: rgba(0, 0, 0, .18); }
  .over h2 { position: relative; margin: 20px 0 16px; text-align: center; font: 600 30px/1.1 var(--ios-font); letter-spacing: -.02em; }
  .fbox { position: relative; flex: 0 1 auto; min-height: 0; overflow: auto; scrollbar-width: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 4px; padding: 22px 10px; border-radius: 42px; background: rgba(255, 255, 255, .3); }
  .sp { padding: calc(var(--ios-top) + 8px) 14px calc(var(--kb) + 14px); background: rgba(10, 12, 20, .35); transition: padding .28s; }
  .res { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; } .res h3 { margin: 10px 6px; font-size: 15px; font-weight: 600; opacity: .8; } .res p { text-align: center; opacity: .8; margin-top: 60px; }
  .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 4px; }
  .pages { border-radius: 24px; overflow: hidden; background: rgba(255, 255, 255, .16); } .pages button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 8px 14px; border: 0; background: none; text-align: left; } .pages button + button { border-top: .5px solid rgba(255, 255, 255, .2); } .pages span { min-width: 0; } .pages b, .pages small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pages b { font-size: 15px; font-weight: 600; } .pages small { font-size: 13px; opacity: .75; }
  .sp form { flex: none; display: flex; gap: 10px; padding-top: 10px; } .sp label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; border-radius: 99px; background: rgba(255, 255, 255, .24); } .sp input { flex: 1; min-width: 0; border: 0; background: none; color: #fff; outline: 0 !important; } .sp input::placeholder { color: rgba(255, 255, 255, .7); } .sp .i26-round { background: rgba(255, 255, 255, .24); }
</style>
