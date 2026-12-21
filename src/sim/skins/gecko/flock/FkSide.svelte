<!--
  Flock's sidebars: People (friends from the connected services, your status, drop a link on a
  friend to send it), Feeds, the Web Clipboard (a shelf for dragged links, text and pictures),
  Accounts and Services, Favorites and History.
-->
<script lang="ts">
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { SERVICES, FRIENDS, type Service } from "./social.svelte";
  import { type Fk, type Side, dragged, carries, DT } from "./api";
  let { fk, side, compact }: { fk: Fk; side: Side; compact: boolean } = $props();
  const T = (ru: string, en: string) => fk.sim.t(ru, en);
  const so = $derived(fk.so);
  const sim = $derived(fk.sim);
  const TITLE: Record<Side, [string, string]> = { people: ["Люди", "People"], feeds: ["Ленты", "Feeds"], clip: ["Веб-буфер", "Web Clipboard"], accounts: ["Учётные записи и сервисы", "Accounts and Services"], favs: ["Избранное", "Favorites"], history: ["Журнал", "History"] };

  // People
  let only = $state<Service | "all">("all");
  let status = $state("");
  let over = $state("");
  const shown = $derived(so.friends.filter((f) => only === "all" || f.on.includes(only)));
  const profile = (id: string) => { const f = FRIENDS.find((x) => x.id === id)!; return f.on.includes("pals") && so.accounts.pals ? `pals.ice/u/${f.id}` : f.on.includes("chirp") && so.accounts.chirp ? `chirp.ice/${f.id}` : f.on.includes("snaps") ? "snaps.ice/" : "reel.ice/"; };
  function drop(e: DragEvent, id: string) { e.preventDefault(); over = ""; const c = dragged(e); if (c) fk.share(id, c); }
  // Feeds
  let openFeed = $state<string>("");
  // History
  let hq = $state("");
  const hist = $derived([...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()].filter((v) => !hq.trim() || (v.title + " " + v.url).toLowerCase().includes(hq.trim().toLowerCase())).slice(0, 40));
  // Clipboard
  let clipOver = $state(false);
  function clipDrop(e: DragEvent) { e.preventDefault(); clipOver = false; if ([...(e.dataTransfer?.types ?? [])].includes("text/x-flock-clip")) return; const c = dragged(e); if (c) { so.clip(c); fk.toast(T("Добавлено в веб-буфер", "Added to the Web Clipboard")); } }
</script>

<div class="fs" class:compact aria-label={T(...TITLE[side])} role="region">
  <div class="fh"><b>{T(...TITLE[side])}</b><button class="x" onclick={() => fk.side(null)} title={T("Закрыть боковую панель", "Close sidebar")} aria-label={T("Закрыть боковую панель", "Close sidebar")}><Icon name="x" size="12px" /></button></div>

  {#if side === "people"}
    {#if !so.friends.length}
      <p class="mut">{T("Подключите хотя бы один сервис, и здесь появятся ваши друзья.", "Connect at least one service and your friends show up here.")}</p>
      <button class="xb" onclick={() => fk.side("accounts")}>{T("Учётные записи и сервисы", "Accounts and Services")}</button>
    {:else}
      <form class="st" onsubmit={(e) => { e.preventDefault(); if (status.trim()) { so.setStatus(status.trim()); fk.toast(T("Статус обновлён в Pals и Chirp", "Status updated on Pals and Chirp")); status = ""; if (/^(pals|chirp)\.ice/.test(sim.url)) sim.reload(); } }}>
        <span class="me"><span class="ava" style:background="#8a5a3c">{T("М", "W")}</span><span><b>{T("Морж", "Walrus")}</b><small>{so.my[0] || T("Статус не задан", "No status yet")}</small></span></span>
        <span class="row"><input class="xf" bind:value={status} placeholder={T("Что вы делаете?", "What are you doing?")} aria-label={T("Ваш статус", "Your status")} /><button class="xb" type="submit" disabled={!status.trim()}>{T("Обновить", "Update")}</button></span>
      </form>
      <div class="svc" role="tablist" aria-label={T("Сервисы", "Services")}>
        <button role="tab" aria-selected={only === "all"} class:on={only === "all"} onclick={() => (only = "all")}>{T("Все", "All")}</button>
        {#each SERVICES.filter((s) => so.accounts[s.id]) as s (s.id)}<button role="tab" aria-selected={only === s.id} class:on={only === s.id} onclick={() => (only = s.id)} style:--c={s.color}><i></i>{s.name}</button>{/each}
      </div>
      <ul class="fl">
        {#each shown as f (f.id)}
          <li class:over={over === f.id} ondragover={(e) => { if (carries(e)) { e.preventDefault(); over = f.id; } }} ondragleave={() => (over = "")} ondrop={(e) => drop(e, f.id)}>
            <button class="who" onclick={() => fk.open(profile(f.id))} title={T("Открыть профиль", "Open profile")}>
              <span class="ava" style:background={f.color}>{so.name(f).slice(0, 1)}</span>
              <span class="tx"><b>{so.name(f)}</b><small>{sim.t(...f.status)}</small><em>{f.on.filter((s) => so.accounts[s]).map((s) => SERVICES.find((x) => x.id === s)?.name).join(", ")} · {so.ago(f.ago)}</em></span>
            </button>
            <button class="sh" disabled={!sim.url || sim.url.startsWith("about:")} onclick={() => fk.share(f.id, { kind: "link", title: sim.tab?.title || sim.url, url: sim.url })} title={T("Отправить эту страницу", "Send this page")} aria-label={T(`Отправить эту страницу: ${so.name(f)}`, `Send this page to ${so.name(f)}`)}><Icon name="share-network" size="14px" /></button>
          </li>
        {/each}
      </ul>
      <p class="tip">{T("Перетащите ссылку, текст или фото на друга, чтобы отправить.", "Drag a link, text or a photo onto a friend to send it.")}</p>
    {/if}

  {:else if side === "accounts"}
    <ul class="ac">
      {#each SERVICES as s (s.id)}
        <li><span class="bd" style:background={s.color}>{s.name.slice(0, 1)}</span><span class="tx"><b>{s.name}</b><small>{T(s.ru, s.en)} · {s.host}</small><em>{so.accounts[s.id] ? T("Вы вошли как Морж", "Logged in as Walrus") : T("Не подключено", "Not connected")}</em></span>
          <button class="xb" onclick={() => { so.accounts[s.id] = !so.accounts[s.id]; so.save(); fk.toast(so.accounts[s.id] ? T(`${s.name} подключён`, `${s.name} connected`) : T(`${s.name} отключён`, `${s.name} disconnected`)); if (sim.url.startsWith(s.host)) sim.reload(); }}>{so.accounts[s.id] ? T("Выйти", "Log out") : T("Войти", "Log in")}</button></li>
      {/each}
      <li><span class="bd" style:background="#5b6f2a">F</span><span class="tx"><b>Floeblog</b><small>{T("блог", "blog")} · floeblog.ice</small><em>{T("Блог Моржа, записей: ", "Walrus's blog, posts: ")}{so.posts.length}</em></span><button class="xb" onclick={() => fk.open("floeblog.ice/")}>{T("Открыть", "Open")}</button></li>
    </ul>

  {:else if side === "feeds"}
    <ul class="fd">
      {#each so.feeds as u (u)}
        {@const items = fk.feed(u)}
        {@const unread = items.filter((x) => !so.read.includes(x.u)).length}
        <li><div class="fdh"><button class="fdt" aria-expanded={openFeed === u} onclick={() => (openFeed = openFeed === u ? "" : u)}><Icon name={openFeed === u ? "caret-down" : "caret-right"} size="10px" /><Icon name="rss" size="14px" /><span>{display(u, false).replace(/^http:\/\//, "")}</span>{#if unread}<b class="n">{unread}</b>{/if}</button>
          <button class="x" onclick={() => { so.feeds = so.feeds.filter((x) => x !== u); so.save(); }} title={T("Отписаться", "Unsubscribe")} aria-label={T("Отписаться", "Unsubscribe")}><Icon name="trash" size="12px" /></button></div>
          {#if openFeed === u}<ul class="it">{#each items as x (x.u + x.t)}<li><button class:read={so.read.includes(x.u)} onclick={() => { if (!so.read.includes(x.u)) { so.read = [...so.read, x.u]; so.save(); } fk.open(x.u); }}>{x.t}</button></li>{:else}<li class="mut">{T("Пусто", "Empty")}</li>{/each}</ul>{/if}</li>
      {:else}<li class="mut">{T("Нет подписок. Нажмите значок ленты в адресной строке.", "No subscriptions. Click the feed icon in the address bar.")}</li>{/each}
    </ul>
    {#if so.feeds.some((u) => fk.feed(u).some((x) => !so.read.includes(x.u)))}<button class="xb wide" onclick={() => { so.read = [...new Set([...so.read, ...so.feeds.flatMap((u) => fk.feed(u).map((x) => x.u))])]; so.save(); }}>{T("Отметить всё прочитанным", "Mark all as read")}</button>{/if}

  {:else if side === "clip"}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="cl" class:over={clipOver} ondragover={(e) => { if (carries(e)) { e.preventDefault(); clipOver = true; } }} ondragleave={() => (clipOver = false)} ondrop={clipDrop}>
      {#each so.clips as c (c.id)}
        <div class="cp" draggable="true" role="listitem" ondragstart={(e) => { e.dataTransfer?.setData(DT, JSON.stringify({ kind: c.kind, title: c.title, url: c.url, text: c.text, img: c.img })); e.dataTransfer?.setData("text/x-flock-clip", "1"); e.dataTransfer?.setData("text/plain", c.text ?? c.url); }}>
          {#if c.kind === "image" && c.img}<img src={c.img} alt={c.title} width="64" height="44" />{:else}<span class="ck"><Icon name={c.kind === "link" ? "link" : "text-aa"} size="16px" /></span>{/if}
          <span class="tx"><b>{c.title}</b>{#if c.text}<small>«{c.text.slice(0, 90)}»</small>{/if}{#if c.url}<em>{display(c.url, false)}</em>{/if}</span>
          <span class="ca">
            {#if c.url}<button onclick={() => fk.open(c.url)} title={T("Открыть", "Open")} aria-label={T("Открыть", "Open")}><Icon name="arrow-right" size="12px" /></button>{/if}
            <button onclick={() => fk.blog({ kind: c.kind, title: c.title, url: c.url, text: c.text, img: c.img })} title={T("В блог", "Blog it")} aria-label={T("В блог", "Blog it")}><Icon name="note-pencil" size="12px" /></button>
            <button onclick={() => so.unclip(c.id)} title={T("Удалить", "Delete")} aria-label={T("Удалить", "Delete")}><Icon name="trash" size="12px" /></button>
          </span>
        </div>
      {:else}
        <p class="mut">{T("Перетащите сюда ссылку, текст или картинку со страницы, или выберите «Добавить в веб-буфер» в контекстном меню.", "Drag a link, some text or a picture here from a page, or choose Add to Web Clipboard from the context menu.")}</p>
      {/each}
    </div>
    {#if so.clips.length}<button class="xb wide" onclick={() => sim.confirm(T("Убрать всё из веб-буфера?", "Remove everything from the Web Clipboard?"), () => { so.clips = []; so.save(); })}>{T("Очистить веб-буфер", "Clear the Web Clipboard")}</button>{/if}

  {:else if side === "favs"}
    <ul class="ls">
      {#each sim.bookmarks as x (x.url)}<li><button onclick={() => fk.open(x.url)}><Icon name="star" size="12px" /><span>{x.title}</span></button><button class="x" onclick={() => sim.toggleBookmark(x.url)} title={T("Удалить", "Delete")} aria-label={T("Удалить", "Delete")}><Icon name="trash" size="12px" /></button></li>{:else}<li class="mut">{T("В избранном пусто.", "No favorites yet.")}</li>{/each}
    </ul>

  {:else if side === "history"}
    <input class="xf wide" bind:value={hq} placeholder={T("Поиск", "Search")} aria-label={T("Поиск в журнале", "Search history")} />
    <ul class="ls">
      {#each hist as v (v.url)}<li><button onclick={() => fk.open(v.url)} title={display(v.url, false)}><Icon name="globe" size="12px" /><span>{v.title || display(v.url, false)}</span></button></li>{:else}<li class="mut">{T("Журнал пуст.", "History is empty.")}</li>{/each}
    </ul>
    {#if sim.visits.length}<button class="xb wide" onclick={() => sim.confirm(T("Очистить журнал?", "Clear history?"), () => (sim.visits = []))}>{T("Очистить журнал", "Clear history")}</button>{/if}
  {/if}
</div>

<style>
  .fs { width: 100%; height: 100%; display: flex; flex-direction: column; gap: 6px; padding: 0 0 8px; overflow: auto; background: #f4f6f9; font: 11px/1.35 Tahoma, Verdana, sans-serif; color: #1a1a1a; }
  .fh { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 6px; min-height: 24px; padding: 0 4px 0 8px; background: linear-gradient(#fdfdfe, #e3e8ef); border-bottom: 1px solid #b7c2d0; }
  .fh b { flex: 1; font-size: 11px; }
  .x { width: 22px; height: 22px; flex: none; display: grid; place-items: center; padding: 0; border: 1px solid transparent; border-radius: 3px; background: none; color: #4a5568; cursor: default; }
  .x:hover { border-color: #9fb3cc; background: #fff; }
  .mut { margin: 6px 10px; color: #6b7480; }
  .tip { margin: 2px 10px; color: #6b7480; font-size: 10px; }
  .xb { flex: none; min-height: 21px; padding: 0 8px; border: 1px solid #7d93b2; border-radius: 3px; background: linear-gradient(#fff, #dfe6ef); color: #12263f; font: inherit; cursor: default; }
  .xb:hover:not(:disabled) { border-color: #2f6fd0; } .xb:disabled { color: #9aa3ad; border-color: #c4ccd6; }
  .wide { margin: 0 8px; } input.wide { width: calc(100% - 16px); }
  .xf { min-width: 0; height: 21px; padding: 0 5px; border: 1px solid #7f9db9; font: inherit; background: #fff; }
  .st { display: flex; flex-direction: column; gap: 5px; margin: 0 8px; }
  .me { display: flex; gap: 7px; align-items: center; } .me > span:last-child { display: flex; flex-direction: column; min-width: 0; } .me small { color: #4a5568; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; gap: 4px; } .row input { flex: 1; }
  .ava { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 4px; color: #fff; font: 700 13px/1 Tahoma, sans-serif; text-shadow: 0 1px 1px rgba(0, 0, 0, .4); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .2); }
  .svc { display: flex; flex-wrap: wrap; gap: 3px; margin: 0 8px; }
  .svc button { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border: 1px solid #b7c2d0; border-radius: 10px; background: #fff; font: inherit; cursor: default; }
  .svc button i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); } .svc button.on { background: #2f6fd0; border-color: #2f6fd0; color: #fff; }
  .fl, .ac, .fd, .ls, .it { list-style: none; margin: 0; padding: 0; }
  .fl li { display: flex; align-items: flex-start; gap: 2px; margin: 0 4px; padding: 2px; border: 1px solid transparent; border-radius: 4px; }
  .fl li:hover { background: #e6eefa; } .fl li.over { border-color: #2f6fd0; background: #d6e5fb; }
  .who { flex: 1; min-width: 0; display: flex; gap: 7px; padding: 3px; border: 0; background: none; text-align: left; font: inherit; cursor: pointer; }
  .tx { display: flex; flex-direction: column; min-width: 0; } .tx b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx small { color: #333; } .tx em { color: #6b7480; font-style: normal; font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sh { width: 24px; height: 24px; flex: none; display: grid; place-items: center; margin-top: 3px; padding: 0; border: 1px solid #b7c2d0; border-radius: 3px; background: #fff; color: #2f6fd0; cursor: default; } .sh:disabled { opacity: .4; }
  .ac li { display: flex; align-items: center; gap: 8px; margin: 0 6px; padding: 6px 4px; border-bottom: 1px solid #dfe4ea; } .ac .tx { flex: 1; }
  .bd { width: 24px; height: 24px; flex: none; display: grid; place-items: center; border-radius: 5px; color: #fff; font: 700 13px/1 Georgia, serif; }
  .fd > li { margin: 0 4px; } .fdh { display: flex; align-items: center; }
  .fdt { flex: 1; min-width: 0; display: flex; align-items: center; gap: 5px; height: 24px; padding: 0 4px; border: 0; background: none; font: inherit; text-align: left; cursor: default; color: #1a1a1a; } .fdt :global(svg:nth-child(2)) { color: #e8762c; } .fdt span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fdt:hover { background: #e6eefa; } .n { padding: 0 5px; border-radius: 7px; background: #2f6fd0; color: #fff; font-size: 10px; }
  .it button { width: 100%; padding: 4px 6px 4px 26px; border: 0; background: none; font: inherit; font-weight: 700; text-align: left; cursor: pointer; color: #12263f; } .it button.read { font-weight: 400; color: #555; } .it button:hover { background: #e6eefa; text-decoration: underline; }
  .cl { flex: 1; min-height: 120px; display: flex; flex-direction: column; gap: 4px; margin: 0 6px; padding: 4px; border: 1px dashed transparent; border-radius: 4px; }
  .cl.over { border-color: #2f6fd0; background: #e6eefa; }
  .cp { display: flex; gap: 6px; align-items: flex-start; padding: 5px; border: 1px solid #c9d2de; border-radius: 4px; background: #fff; cursor: grab; }
  .cp img { flex: none; border: 1px solid #ccc; } .cp .tx { flex: 1; } .cp .tx b { white-space: normal; } .cp em { color: #2f6fd0 !important; }
  .ck { width: 24px; height: 24px; flex: none; display: grid; place-items: center; border-radius: 4px; background: #e6eefa; color: #2f6fd0; }
  .ca { display: flex; flex-direction: column; gap: 2px; } .ca button { width: 22px; height: 20px; display: grid; place-items: center; padding: 0; border: 1px solid #c9d2de; border-radius: 3px; background: #f7f9fc; color: #35598a; cursor: default; } .ca button:hover { border-color: #2f6fd0; }
  .ls li { display: flex; margin: 0 4px; } .ls li > button:first-child { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 22px; padding: 0 6px; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; } .ls li > button:first-child:hover { background: #e6eefa; } .ls span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ls :global(svg) { color: #e8a200; }
  .compact .x, .compact .sh, .compact .ca button { width: 40px; height: 40px; } .compact .xb, .compact .xf { min-height: 40px; } .compact .svc button { height: 36px; padding: 0 12px; } .compact .fdt, .compact .ls li > button:first-child { height: 40px; } .compact .it button { min-height: 40px; } .compact .fh { min-height: 44px; } .fs.compact { font-size: 13px; }
</style>
