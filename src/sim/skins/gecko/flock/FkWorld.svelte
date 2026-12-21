<!--
  My World, Flock's start page: favourite sites, the latest from your feeds, media from your
  friends and what your friends are doing, with a search box on top.
-->
<script lang="ts">
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { photo, type Service } from "./social.svelte";
  import type { Fk } from "./api";
  let { fk, compact, onsearch }: { fk: Fk; compact: boolean; onsearch: (q: string) => void } = $props();
  const T = (ru: string, en: string) => fk.sim.t(ru, en);
  const so = $derived(fk.so);
  const sim = $derived(fk.sim);
  let q = $state("");
  const hour = new Date().getHours();
  const hello = $derived(hour < 12 ? T("Доброе утро", "Good morning") : hour < 18 ? T("Добрый день", "Good afternoon") : T("Добрый вечер", "Good evening"));
  const news = $derived(so.feeds.flatMap((u) => fk.feed(u).slice(0, 4).map((x) => ({ ...x, f: u }))).slice(0, 8));
  const streams = $derived((["snaps", "reel"] as Service[]).filter((s) => so.accounts[s]));
  const media = $derived(streams.flatMap((s) => so.media(s).slice(0, 4).map((m) => ({ m, s }))).slice(0, 8));
</script>

<div class="mw" class:compact>
  <header>
    <div class="hi"><b>{T("Мой мир", "My World")}</b><span>{hello}, {T("Морж", "Walrus")}!</span></div>
    <form onsubmit={(e) => { e.preventDefault(); if (q.trim()) onsearch(q.trim()); }}><input bind:value={q} placeholder={T("Искать в сети", "Search the web")} aria-label={T("Искать в сети", "Search the web")} /><button type="submit" disabled={!q.trim()}>{T("Найти", "Search")}</button></form>
  </header>
  <div class="cols">
    <section>
      <h2><Icon name="star" size="14px" />{T("Избранные сайты", "Favorite Sites")}<button onclick={() => fk.toggle("favs")}>{T("Все", "All")}</button></h2>
      <div class="tiles">{#each sim.bookmarks.slice(0, 8) as x (x.url)}<button onclick={() => fk.open(x.url)}><span class="fv">{x.title.slice(0, 1)}</span><b>{x.title}</b><small>{display(x.url, false).replace(/^http:\/\//, "")}</small></button>{:else}<p class="mut">{T("Нажмите звезду, чтобы добавить страницу в избранное.", "Click the star to add a page to your favorites.")}</p>{/each}</div>
    </section>
    <section>
      <h2><Icon name="users" size="14px" />{T("Что делают друзья", "Friends Activity")}<button onclick={() => fk.toggle("people")}>{T("Люди", "People")}</button></h2>
      <ul class="act">{#each so.friends.slice(0, 5) as f (f.id)}<li><span class="ava" style:background={f.color}>{so.name(f).slice(0, 1)}</span><span><b>{so.name(f)}</b> {sim.t(...f.status)} <small>{so.ago(f.ago)}</small></span></li>{:else}<li class="mut">{T("Подключите сервисы в «Учётных записях».", "Connect services in Accounts.")} <button onclick={() => fk.toggle("accounts")}>{T("Открыть", "Open")}</button></li>{/each}</ul>
    </section>
    <section>
      <h2><Icon name="rss" size="14px" />{T("Свежее из лент", "Latest from Feeds")}<button onclick={() => fk.toggle("feeds")}>{T("Ленты", "Feeds")}</button></h2>
      <ul class="nw">{#each news as x (x.f + x.u + x.t)}<li><button class:read={so.read.includes(x.u)} onclick={() => { if (!so.read.includes(x.u)) { so.read = [...so.read, x.u]; so.save(); } fk.open(x.u); }}>{x.t}</button></li>{:else}<li class="mut">{T("Нет подписок на ленты.", "No feed subscriptions.")}</li>{/each}</ul>
    </section>
    <section>
      <h2><Icon name="images" size="14px" />{T("Медиа друзей", "Friends' Media")}{#if streams.length}<button onclick={() => fk.media(streams[0])}>{T("В медиабар", "Media bar")}</button>{/if}</h2>
      <div class="ph">{#each media as { m, s } (s + m.n)}<button onclick={() => fk.open(`${s}.ice/${s === "reel" ? "v" : "photo"}/${m.n}`)} title={T(m.ru, m.en)}><img src={photo(m.n)} alt={T(m.ru, m.en)} width="160" height="110" />{#if m.kind === "video"}<i class="pl"><Icon name="play" size="14px" /></i>{/if}</button>{:else}<p class="mut">{T("Подключите Snaps или Reel.", "Connect Snaps or Reel.")}</p>{/each}</div>
    </section>
  </div>
</div>

<style>
  .mw { position: absolute; inset: 0; overflow: auto; padding: 14px 18px 24px; background: linear-gradient(#e8f0fb, #fff 180px); font: 12px/1.4 Tahoma, Verdana, sans-serif; color: #1a1a1a; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
  .hi { display: flex; flex-direction: column; } .hi b { font: 700 24px/1.1 "Trebuchet MS", Tahoma, sans-serif; color: #2f6fd0; } .hi span { color: #4a5568; }
  form { display: flex; gap: 4px; flex: 0 1 360px; } form input { flex: 1; min-width: 0; height: 24px; padding: 0 6px; border: 1px solid #7f9db9; font: inherit; } form button { height: 26px; padding: 0 12px; border: 1px solid #2f5ea8; border-radius: 3px; background: linear-gradient(#5d9bf0, #2f6fd0); color: #fff; font: 700 11px/1 Tahoma, sans-serif; cursor: default; } form button:disabled { opacity: .5; }
  .cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  section { min-width: 0; border: 1px solid #c3cfdf; border-radius: 6px; background: #fff; box-shadow: 0 1px 2px rgba(30, 60, 110, .12); overflow: hidden; }
  h2 { display: flex; align-items: center; gap: 6px; margin: 0; padding: 5px 8px; background: linear-gradient(#f9fbfe, #e2e9f3); border-bottom: 1px solid #c3cfdf; font: 700 12px/1.2 Tahoma, sans-serif; color: #12263f; } h2 :global(svg) { color: #2f6fd0; }
  h2 button { margin-left: auto; padding: 1px 8px; border: 1px solid #9fb3cc; border-radius: 9px; background: #fff; font: 11px/1.3 Tahoma, sans-serif; color: #2f6fd0; cursor: pointer; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px; padding: 8px; }
  .tiles button { display: grid; grid-template-columns: 26px 1fr; grid-template-rows: auto auto; column-gap: 6px; padding: 5px; border: 1px solid #dde4ee; border-radius: 4px; background: #f8fafd; text-align: left; font: inherit; cursor: pointer; } .tiles button:hover { border-color: #2f6fd0; }
  .fv { grid-row: span 2; width: 26px; height: 26px; display: grid; place-items: center; border-radius: 4px; background: #2f6fd0; color: #fff; font-weight: 700; } .tiles b, .tiles small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tiles small { color: #6b7480; font-size: 10px; }
  ul { list-style: none; margin: 0; padding: 6px 8px; }
  .act li { display: flex; gap: 8px; align-items: flex-start; padding: 4px 0; border-bottom: 1px solid #eef1f5; } .act small { color: #6b7480; }
  .act li button { padding: 0 6px; border: 1px solid #9fb3cc; border-radius: 3px; background: #fff; font: inherit; cursor: pointer; }
  .ava { width: 24px; height: 24px; flex: none; display: grid; place-items: center; border-radius: 4px; color: #fff; font-weight: 700; text-shadow: 0 1px 1px rgba(0, 0, 0, .4); }
  .nw button { width: 100%; padding: 3px 0; border: 0; background: none; text-align: left; font: inherit; font-weight: 700; color: #1d4f9c; cursor: pointer; } .nw button.read { font-weight: 400; color: #555; } .nw button:hover { text-decoration: underline; }
  .ph { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding: 8px; }
  .ph button { position: relative; padding: 0; border: 1px solid #c3cfdf; background: #fff; cursor: pointer; line-height: 0; } .ph img { width: 100%; height: auto; } .ph button:hover { border-color: #2f6fd0; }
  .pl { position: absolute; left: 50%; top: 50%; width: 24px; height: 24px; margin: -12px; display: grid; place-items: center; border-radius: 50%; background: rgba(0, 0, 0, .55); color: #fff; }
  .mut { margin: 4px 0; color: #6b7480; }
  .compact { padding: 10px; } .compact .cols { grid-template-columns: minmax(0, 1fr); } .compact form { flex-basis: 100%; } .compact form input, .compact form button { height: 40px; } .compact h2 button { min-height: 32px; } .compact .nw button { min-height: 36px; } .compact .ph { grid-template-columns: repeat(2, minmax(0, 1fr)); }
</style>
