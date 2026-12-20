<!--
  Internet Explorer 10 Mobile on Windows Phone 8. One bar at the bottom: a round button that Settings
  can turn into refresh, favourites or tabs, the address, and three dots that slide the bar up with
  its text menu. Tabs (six at most), recent, favourites, find on page in the accent colour, share,
  pin to Start, settings. There is no Forward button, as in the real one: Recent leads there.
  The phone's Back key arrives as the key "GoBack".
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { suggest, hostOf, copyText, ago } from "$sim/skins/webkit/wk.svelte";
  import { wpOf } from "./parts/wp.svelte";
  import { phoneOf, PHONE_APPS, seedTab, hold } from "./parts/phone.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const wp = wpOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = "home.ice/";

  interface Cfg { button: "refresh" | "favorites" | "tabs"; desktop: boolean; suggest: boolean; dnt: boolean }
  // svelte-ignore state_referenced_locally
  let cfg = $state<Cfg>({ button: "refresh", desktop: false, suggest: true, dnt: true, ...sim.getState<Partial<Cfg>>("cfg", {}) });
  $effect(() => sim.setState("cfg", $state.snapshot(cfg)));
  interface Msg { text: string; at: number; me: boolean }
  // svelte-ignore state_referenced_locally
  let msgs = $state<Msg[]>(sim.getState<Msg[]>("msgs", []));
  $effect(() => sim.setState("msgs", $state.snapshot(msgs)));

  type View = "tabs" | "recent" | "favorites" | "add" | "share" | "msg" | "send" | "settings" | "advanced";
  let view = $state<View | null>(null);
  let up = $state(false);
  let editing = $state(false);
  let finding = $state(false);
  let q = $state("");
  let fq = $state("");
  let name = $state("");
  let text = $state("");
  let pick = $state<"pref" | "btn" | null>(null);
  let row = $state<string | null>(null);
  let toast = $state("");
  let toastT: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement>();
  let findEl = $state<HTMLInputElement>();
  let w = $state(480);
  let h = $state(728);

  const blank = $derived(sim.url === "about:blank" || sim.url === "newtab");
  const addr = $derived(blank ? "" : "http://" + sim.url.replace(/\/$/, ""));
  const sugs = $derived(editing && q.trim() && q !== addr ? suggest(sim, q, 5).filter((s) => cfg.suggest || s.kind === "search") : []);
  const k = $derived(cfg.desktop ? w / 980 : 1);
  const title = (t: Tab) => (t.h[t.i] === "about:blank" ? T("новая вкладка", "new tab") : t.title || hostOf(t.h[t.i] ?? ""));
  const cls = $derived(["pr", "ua-modern", ...Object.keys(sim.caps).filter((c) => sim.caps[c]).map((c) => "f-" + c)].join(" "));

  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });
  function flash(m: string) { toast = m; clearTimeout(toastT); toastT = setTimeout(() => (toast = ""), 2000); }
  function open(v: View | null) { up = false; row = null; pick = null; (document.activeElement as HTMLElement)?.blur?.(); view = v; }
  function edit() { up = false; editing = true; q = addr; setTimeout(() => { input?.focus(); input?.select(); }, 20); }
  function go(u: string) { editing = false; input?.blur(); view = null; if (u.trim()) sim.go(u); }
  function newTab() { if (sim.tabs.length >= 6) { flash(T("открыто шесть вкладок: закройте одну", "six tabs are open: close one first")); return; } sim.newTab("about:blank"); open(null); edit(); }
  function close(i: number) { if (sim.tabs.length === 1) { sim.tabs = [seedTab(sim, "about:blank")]; sim.ti = 0; } else sim.closeTab(i); }
  function find() { open(null); finding = true; fq = ""; setTimeout(() => findEl?.focus(), 40); }
  function endFind() { finding = false; sim.find = null; findEl?.blur(); }
  function add() { name = sim.tab?.title ?? ""; open("add"); }
  function save() { if (!sim.isBookmarked()) sim.toggleBookmark(sim.url, name.trim() || sim.url); else { sim.toggleBookmark(); sim.toggleBookmark(sim.url, name.trim() || sim.url); } open(null); flash(T("добавлено в избранное", "added to favorites")); }
  function pin() { wp.pin(sim.url, (sim.tab?.title ?? sim.url).split(":")[0]); open(null); setTimeout(() => (wp.start = true), 150); }
  function say() { const t = text.trim(); if (!t) return; msgs = [...msgs, { text: t, at: Date.now(), me: true }]; text = ""; const m = t; sim.later(() => { msgs = [...msgs, { text: /\.ice/.test(m) ? T("Открыл. Ветер на льдине сильный, грузится медленно, но красиво.", "Opened it. Windy on the floe, loads slowly, looks great.") : T("Принято. Отвечу, как сойдёт лёд.", "Got it. More when the ice melts."), at: Date.now(), me: false }]; }, 1400); }

  const MENU = $derived<[string, () => void, boolean?][]>([
    ...(cfg.button === "tabs" ? [] : [[T(`вкладки (${sim.tabs.length})`, `tabs (${sim.tabs.length})`), () => open("tabs")] as [string, () => void]]),
    ...(cfg.button === "refresh" ? [] : [[sim.tab?.busy ? T("остановить", "stop") : T("обновить", "refresh"), () => { up = false; if (sim.tab?.busy) sim.stop(); else sim.reload(); }, blank] as [string, () => void, boolean]]),
    [T("последние", "recent"), () => open("recent")],
    ...(cfg.button === "favorites" ? [] : [[T("избранное", "favorites"), () => open("favorites")] as [string, () => void]]),
    [T("добавить в избранное", "add to favorites"), add, blank],
    [T("найти на странице", "find on page"), find, blank],
    [T("отправить страницу", "share page"), () => open("share"), blank],
    [T("на рабочий стол", "pin to start"), pin, blank || wp.pins.some((p) => p.url === sim.url)],
    [T("параметры", "settings"), () => open("settings")],
  ]);
  const BTN = $derived<[Cfg["button"], string][]>([["refresh", T("остановить/обновить", "stop/refresh")], ["favorites", T("избранное", "favorites")], ["tabs", T("вкладки", "tabs")]]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const gb = e.key === "GoBack";
    if (!gb && e.key !== "Escape") {
      if (typing) return false;
      if ((e.ctrlKey || e.metaKey) && e.key === "l") { edit(); return true; }
      if ((e.ctrlKey || e.metaKey) && e.key === "f" && !blank) { find(); return true; }
      return false;
    }
    if (sim.dialog) { if (gb) sim.closeDialog(); return gb; }
    if (pick) pick = null; else if (up) up = false; else if (editing) { editing = false; input?.blur(); } else if (finding) endFind();
    else if (view === "msg" || view === "send") view = "share"; else if (view === "advanced") view = "settings"; else if (view) view = null;
    else if (gb && sim.canBack) sim.back(); else return false;
    return true;
  };
</script>

{#snippet head(over: string, t: string)}<p class="wp-over">{over}</p><h1 class="wp-h1" class:long={t.length > 11}>{t}</h1>{/snippet}
{#snippet toggle(label: string, on: boolean, set: (v: boolean) => void)}<div class="tg"><span>{label}<b>{on ? T("Вкл.", "On") : T("Откл.", "Off")}</b></span><button role="switch" aria-checked={on} aria-label={label} onclick={() => set(!on)}><i></i></button></div>{/snippet}

<div class="iem">
  <div class="page" bind:clientWidth={w} bind:clientHeight={h}>
    <div class="in" class:desk={cfg.desktop} style:width={k === 1 ? "100%" : "980px"} style:height={k === 1 ? "100%" : `${h / k}px`} style:transform={k === 1 ? null : `scale(${k})`}><Viewport {sim} ua="modern" /></div>
    {#if blank && !editing}<button class="hint" onclick={edit}>{T("нажмите на адрес внизу", "tap the address below")}</button>{/if}
  </div>

  {#if editing}
    <button class="scrim" onclick={() => { editing = false; input?.blur(); }} aria-label={T("Закрыть", "Close")} tabindex="-1"></button>
    <div class="sg">{#each sugs as s (s.kind + s.url)}<button onclick={() => go(s.url)}><b>{s.title}</b>{#if s.kind !== "search"}<span>{s.url}</span>{:else}<span>{T("искать в Ледорубе", "search Icepick")}</span>{/if}</button>{/each}</div>
  {:else if up}<button class="scrim" onclick={() => (up = false)} aria-label={T("Закрыть меню", "Close menu")} tabindex="-1"></button>{/if}

  <div class="bar" class:up class:kb={editing || finding}>
    {#if sim.tab?.busy}<div class="dots prog" aria-hidden="true">{#each { length: 5 } as _, i (i)}<i style:animation-delay="{i * 0.14}s"></i>{/each}</div>{/if}
    {#if finding}
      <form class="line" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><input bind:this={findEl} bind:value={fq} oninput={() => sim.findIn(fq)} inputmode="none" autocomplete="off" spellcheck="false" placeholder={T("найти на странице", "find on page")} aria-label={T("Найти на странице", "Find on page")} /><small>{sim.find ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small><button type="button" class="rb" onclick={() => sim.findStep(-1)} disabled={!sim.find?.count} aria-label={T("Предыдущее", "Previous")}><Icon name="arrow-left" size="26px" /></button><button type="button" class="rb" onclick={() => sim.findStep(1)} disabled={!sim.find?.count} aria-label={T("Следующее", "Next")}><Icon name="arrow-right" size="26px" /></button><button type="button" class="rb" onclick={endFind} aria-label={T("Закрыть поиск", "Close find")}><Icon name="x" size="25px" /></button></form>
    {:else}
      <form class="line" onsubmit={(e) => { e.preventDefault(); go(q); }}>
        {#if !editing}
          {#if cfg.button === "refresh"}<button type="button" class="rb" disabled={blank} onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Refresh")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} size="27px" /></button>
          {:else if cfg.button === "favorites"}<button type="button" class="rb" onclick={() => open("favorites")} aria-label={T("Избранное", "Favorites")}><Icon name="star" size="27px" /></button>
          {:else}<button type="button" class="rb tn" onclick={() => open("tabs")} aria-label={T("Вкладки", "Tabs") + ": " + sim.tabs.length}><span>{sim.tabs.length}</span></button>{/if}
          <button type="button" class="ad" onclick={edit} aria-label={T("Адрес", "Address") + ": " + addr}>{addr || T("введите адрес или запрос", "enter address or search")}</button>
          <button type="button" class="dt" onclick={() => (up = !up)} aria-expanded={up} aria-label={T("Ещё", "More")}><i></i><i></i><i></i></button>
        {:else}<input data-url bind:this={input} bind:value={q} inputmode="none" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Адрес", "Address")} /><button class="rb" aria-label={T("Перейти", "Go")}><Icon name="arrow-right" size="28px" /></button>{/if}
      </form>
    {/if}
    {#if up}<div class="mn" role="menu">{#each MENU as [l, act, off] (l)}<button role="menuitem" disabled={off} onclick={act}>{l}</button>{/each}</div>{/if}
  </div>

  {#if view}
    {#key view}
      <div class="vw" role="dialog" aria-label={view}>
        <div class="bd">
          {#if view === "tabs"}
            {@render head("INTERNET EXPLORER", T("вкладки", "tabs"))}
            <div class="tabs">{#each sim.tabs as t, i (t.id)}<div class="tb" class:on={i === sim.ti}><button class="pv" onclick={() => { sim.switchTab(i); open(null); }} aria-label={title(t)}><span class="mini">{#if t.page}<span class={cls}>{@html t.page.html}</span>{/if}</span></button><button class="cx" onclick={() => close(i)} aria-label={T("Закрыть вкладку", "Close tab") + ": " + title(t)}><span><Icon name="x" size="18px" /></span></button><b>{title(t)}</b></div>{/each}</div>
          {:else if view === "recent" || view === "favorites"}
            {@render head("INTERNET EXPLORER", view === "recent" ? T("последние", "recent") : T("избранное", "favorites"))}
            {#each view === "recent" ? [...sim.visits].reverse().map((v) => ({ url: v.url, title: v.title, sub: ago(sim, v.at) })) : sim.bookmarks.map((x) => ({ url: x.url, title: x.title, sub: "http://" + x.url })) as x (x.url)}
              <div class="ls"><button class="li" use:hold={() => (row = x.url)} onclick={() => go(x.url)}><b>{x.title}</b><span>{x.sub}</span></button><button class="de" onclick={() => { if (view === "recent") sim.visits = sim.visits.filter((v) => v.url !== x.url); else sim.toggleBookmark(x.url); row = null; }} class:show={row === x.url} aria-label={T("Удалить", "Delete") + ": " + x.title}><Icon name="trash" size="27px" /></button></div>
            {:else}<p class="no">{view === "recent" ? T("Здесь появятся открытые страницы.", "Pages you open will be here.") : T("Избранного пока нет.", "No favorites yet.")}</p>{/each}
          {:else if view === "add"}
            {@render head(T("ДОБАВИТЬ В ИЗБРАННОЕ", "ADD TO FAVORITES"), T("избранное", "favorites"))}
            <label class="fd">{T("Название", "Name")}<input bind:value={name} inputmode="none" autocomplete="off" spellcheck="false" /></label><p class="fd">{T("Веб-адрес", "Web address")}<span>http://{sim.url}</span></p>
          {:else if view === "share"}
            {@render head(T("ОТПРАВИТЬ", "SHARE"), sim.tab?.title?.split(":")[0].toLowerCase() ?? "")}
            <button class="big" onclick={() => { text = `${sim.tab?.title} http://${sim.url}`; open("msg"); }}>{T("сообщения", "messaging")}<span>{T("Пингвину, он на связи", "to Penguin, who is online")}</span></button>
            <button class="big" onclick={() => open("send")}>{T("касание+отправка", "tap+send")}<span>{T("на телефон, который лежит рядом", "to a phone lying next to yours")}</span></button>
            <button class="big" onclick={() => { copyText("http://" + sim.url); open(null); flash(T("ссылка скопирована", "link copied")); }}>{T("скопировать ссылку", "copy link")}<span>http://{sim.url}</span></button>
          {:else if view === "msg"}
            {@render head(T("СООБЩЕНИЯ", "MESSAGING"), T("пингвин", "penguin"))}
            <div class="ms">{#each msgs as m (m.at + m.text)}<p class:me={m.me}>{m.text}<small>{new Date(m.at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</small></p>{/each}</div>
            <textarea bind:value={text} rows="3" inputmode="none" aria-label={T("Сообщение", "Message")} placeholder={T("напишите сообщение", "type a message")}></textarea>
          {:else if view === "send"}
            {@render head(T("КАСАНИЕ+ОТПРАВКА", "TAP+SEND"), T("рядом", "nearby"))}
            <p class="no">{T("Выберите телефон: страница откроется на нём.", "Choose a phone: the page opens on it.")}</p>
            {#each PHONE_APPS as p (p.id)}<button class="big" onclick={() => phoneOf(sim).openIn(p.id, sim.url)}>iPhone<span>{p.name.replace(/ \(.*/, "")}</span></button>{/each}
          {:else if view === "settings"}
            {@render head(T("НАСТРОЙКИ", "SETTINGS"), "internet explorer")}
            <p class="lb">{T("Версия сайтов", "Website preference")}</p><button class="sel" onclick={() => (pick = pick === "pref" ? null : "pref")} aria-expanded={pick === "pref"}>{cfg.desktop ? T("версия для компьютера", "desktop version") : T("мобильная версия", "mobile version")}</button>
            {#if pick === "pref"}<div class="op">{#each [false, true] as d (d)}<button class:on={cfg.desktop === d} onclick={() => { cfg.desktop = d; pick = null; }}>{d ? T("версия для компьютера", "desktop version") : T("мобильная версия", "mobile version")}</button>{/each}</div>{/if}
            <p class="lb">{T("Кнопка у адресной строки", "Use address bar button for")}</p><button class="sel" onclick={() => (pick = pick === "btn" ? null : "btn")} aria-expanded={pick === "btn"}>{BTN.find((x) => x[0] === cfg.button)?.[1]}</button>
            {#if pick === "btn"}<div class="op">{#each BTN as [v, l] (v)}<button class:on={cfg.button === v} onclick={() => { cfg.button = v; pick = null; }}>{l}</button>{/each}</div>{/if}
            <p class="lb">{T("Журнал посещённых страниц", "Browsing history")}</p><button class="bt" disabled={!sim.visits.length} onclick={() => sim.confirm(T("Удалить весь журнал с телефона?", "Delete all browsing history from your phone?"), () => { sim.visits = []; sim.closed = []; flash(T("журнал удалён", "history deleted")); }, { title: T("Удалить журнал?", "Delete history?") })}>{T("удалить журнал", "delete history")}</button>
            <button class="bt" onclick={() => open("advanced")}>{T("дополнительно", "advanced settings")}</button>
          {:else}
            {@render head(T("НАСТРОЙКИ", "SETTINGS"), T("дополнительно", "advanced"))}
            {@render toggle(T("Подсказки при вводе адреса", "Get suggestions as I type"), cfg.suggest, (v) => (cfg.suggest = v))}
            {@render toggle(T("Показывать картинки", "Show pictures"), sim.caps.img === 1, (v) => sim.setCap("img", v))}
            {@render toggle(T("Запрет отслеживания", "Send Do Not Track requests"), cfg.dnt, (v) => (cfg.dnt = v))}
          {/if}
        </div>
        {#if view === "tabs"}<footer><button class="rb" onclick={newTab} aria-label={T("Новая вкладка", "New tab")}><Icon name="plus" size="28px" /></button><span>{T(`${sim.tabs.length} из 6`, `${sim.tabs.length} of 6`)}</span></footer>
        {:else if view === "recent" && sim.visits.length}<footer><button class="rb" onclick={() => (sim.visits = [])} aria-label={T("Удалить всё", "Delete all")}><Icon name="trash" size="27px" /></button><span>{T("удалить всё", "delete all")}</span></footer>
        {:else if view === "add"}<footer><button class="rb" onclick={save} aria-label={T("Сохранить", "Save")}><Icon name="check" size="28px" /></button><button class="rb" onclick={() => open(null)} aria-label={T("Отмена", "Cancel")}><Icon name="x" size="27px" /></button></footer>
        {:else if view === "msg"}<footer><button class="rb" onclick={say} disabled={!text.trim()} aria-label={T("Отправить", "Send")}><Icon name="envelope-simple" size="27px" /></button></footer>{/if}
      </div>
    {/key}
  {/if}
  {#if toast}<div class="ts" role="status">{toast}</div>{/if}
  {#if sim.dialog}<div class="dl"><div role="alertdialog" aria-label={sim.dialog.title ?? sim.dialog.text}><h2>{sim.dialog.title ?? "Internet Explorer"}</h2><p>{sim.dialog.text}</p><div>{#each sim.dialog.buttons ?? [{ label: "OK", primary: true }] as x, i (i)}<button onclick={() => sim.closeDialog(x)}>{x.label.toLowerCase()}</button>{/each}</div></div></div>{/if}
</div>

<style>
  .iem { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--wp-bg); color: var(--wp-ink); perspective: 1400px; } .iem button { font: inherit; color: inherit; cursor: pointer; } .iem button:disabled { cursor: default; opacity: .4; }
  .page { color-scheme: light; position: absolute; inset: 0 0 72px; overflow: hidden; background: #fff; } .in { container-type: inline-size; transform-origin: 0 0; } .in :global(.vp) { scrollbar-width: none; } .in :global(.vp > .pr) { padding: 16px 16px 40px; user-select: text; -webkit-user-select: text; } .in:not(.desk) :global(.f-css3 .site:not(.gc)) { font-size: 21px; } .in :global(.floe-search), .in :global(.ip-form) { display: flex; gap: 8px; } .in :global(.floe-search input[name="q"]), .in :global(.ip-form input[name="q"]) { flex: 1; width: auto !important; font-size: 20px !important; } .in :global(.pr .gc) { margin: -16px -16px -40px; font-size: 21px; }
  :global(.iem .pr ::highlight(sim-find)) { background: color-mix(in srgb, var(--acc) 35%, transparent); } :global(.iem .pr ::highlight(sim-find-cur)) { background: var(--acc); color: #fff; }
  .hint { position: absolute; inset: 0; border: 0; background: #fff; color: #8a8a8a !important; font-size: 26px !important; font-weight: 300; }
  .bar { position: absolute; z-index: 12; left: 0; right: 0; bottom: 0; min-height: 72px; background: var(--wp-bar); transition: transform .22s cubic-bezier(.1, .8, .2, 1); } .bar.kb { bottom: var(--kb); } .line { display: flex; align-items: center; gap: 10px; height: 72px; padding: 0 8px 0 12px; } .bar.up { animation: bu .24s cubic-bezier(.1, .8, .2, 1); } @keyframes bu { from { transform: translateY(60%); } }
  .rb { flex: none; width: 50px; height: 50px; padding: 0; border: 3px solid var(--wp-ink) !important; border-radius: 50%; background: none; display: grid; place-items: center; } .rb:active:not(:disabled) { background: var(--acc); color: #fff; } .tn span { font-size: 22px; font-weight: 600; } .ad { flex: 1; min-width: 0; height: 50px; padding: 0 12px; border: 0; background: var(--wp-box); text-align: left; font-size: 22px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dt { flex: none; align-self: stretch; width: 54px; padding: 20px 0 0; border: 0; background: none; display: flex; justify-content: center; gap: 6px; } .dt i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .line input { flex: 1; min-width: 0; height: 54px; padding: 0 12px; border: 3px solid var(--acc); border-radius: 0; background: #fff; color: #000; font: inherit; font-size: 23px; outline: 0; } .line small { font-size: 18px; color: var(--wp-dim); }
  .dots { position: absolute; top: -3px; left: 0; right: 0; height: 6px; overflow: hidden; } .dots i { position: absolute; top: 0; left: -8px; width: 6px; height: 6px; background: var(--acc); animation: run 2.3s infinite cubic-bezier(.1, .7, .9, .3); } @keyframes run { to { left: 104%; } }
  .mn { max-height: 560px; overflow: auto; scrollbar-width: none; padding: 4px 0 18px; } .mn button { display: block; width: 100%; min-height: 55px; padding: 2px 22px; border: 0; background: none; text-align: left; font-size: 30px !important; font-weight: 300; } .mn button:active:not(:disabled), .big:active, .li:active { color: var(--acc); }
  .scrim { position: absolute; inset: 0; z-index: 10; border: 0; padding: 0; background: rgba(0, 0, 0, .35); } .sg { position: absolute; z-index: 11; left: 0; right: 0; bottom: calc(var(--kb) + 72px); background: var(--wp-bg); } .sg button { display: block; width: 100%; padding: 9px 22px; border: 0; background: none; text-align: left; } .sg b { display: block; font-size: 25px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg span { font-size: 18px; color: var(--acc); }
  .vw { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--wp-bg); transform-origin: 0 50%; animation: turn .34s cubic-bezier(.1, .7, .2, 1); } @keyframes turn { from { transform: rotateY(-75deg); opacity: 0; } } .bd { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: 14px 24px calc(var(--kb) + 24px); } .bd :global(.wp-h1) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .vw footer { flex: none; display: flex; align-items: center; justify-content: center; gap: 20px; height: 76px; background: var(--wp-bar); margin-bottom: var(--kb); } .vw footer span { font-size: 19px; color: var(--wp-dim); }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 22px 18px; } .tb { position: relative; min-width: 0; } .pv { display: block; width: 100%; height: 176px; padding: 0; border: 0; background: #fff; overflow: hidden; box-shadow: 0 0 0 1px rgba(127, 127, 127, .4); } .tb.on .pv { box-shadow: 0 0 0 5px var(--acc); } .mini { display: block; width: 480px; height: 420px; transform: scale(.44); transform-origin: 0 0; text-align: left; pointer-events: none; } .mini > span { display: block; padding: 14px; min-height: 420px; } .cx { position: absolute; top: -8px; right: -8px; width: 58px; height: 58px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .cx span { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: #000; color: #fff; box-shadow: 0 0 0 2px #fff; } .tb b { display: block; margin-top: 8px; font-size: 20px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ls { display: flex; align-items: center; } .li { flex: 1; min-width: 0; padding: 10px 0; border: 0; background: none; text-align: left; } .li b { display: block; font-size: 31px; font-weight: 300; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .li span { display: block; font-size: 20px; color: var(--acc); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .de { width: 56px; height: 62px; border: 0; background: none; opacity: .55; display: grid; place-items: center; } .de.show { opacity: 1; background: var(--acc); color: #fff; } .no { color: var(--wp-dim); font-size: 22px; }
  .fd { display: block; margin: 0 0 22px; font-size: 20px; color: var(--wp-dim); } .fd input, .bd textarea { display: block; width: 100%; box-sizing: border-box; min-height: 62px; margin-top: 6px; padding: 10px 12px; border: 3px solid var(--acc); border-radius: 0; background: #fff; color: #000; font: inherit; font-size: 25px; outline: 0; resize: none; } .fd span { display: block; margin-top: 6px; font-size: 25px; color: var(--wp-ink); overflow-wrap: anywhere; } .big { display: block; width: 100%; padding: 12px 0; border: 0; background: none; text-align: left; font-size: 36px !important; font-weight: 300; line-height: 1.2; } .big span { display: block; font-size: 20px; color: var(--wp-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ms { display: grid; gap: 14px; margin-bottom: 18px; } .ms p { position: relative; justify-self: start; max-width: 80%; margin: 0; padding: 12px 14px 8px; background: color-mix(in srgb, var(--acc) 75%, #000); color: #fff; font-size: 22px; overflow-wrap: anywhere; } .ms .me { justify-self: end; background: var(--acc); } .ms small { display: block; text-align: right; font-size: 16px; opacity: .8; }
  .lb { margin: 18px 0 6px; font-size: 20px; color: var(--wp-dim); } .sel { width: 100%; min-height: 62px; padding: 0 14px; border: 3px solid var(--wp-ink) !important; background: none; text-align: left; font-size: 26px !important; } .op { border: 3px solid var(--acc); border-top: 0; } .op button { display: block; width: 100%; min-height: 58px; padding: 0 14px; border: 0; background: none; text-align: left; font-size: 26px !important; } .op .on { color: var(--acc); } .bt { display: block; min-height: 60px; margin-top: 10px; padding: 0 22px; border: 3px solid var(--wp-ink) !important; background: none; font-size: 24px !important; } .bt:active:not(:disabled) { background: var(--acc); } .lb + .bt { margin-top: 0; }
  .tg { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; } .tg span { font-size: 20px; color: var(--wp-dim); } .tg b { display: block; font-size: 30px; font-weight: 300; color: var(--wp-ink); } .tg button { position: relative; flex: none; width: 84px; height: 40px; padding: 0; border: 3px solid var(--wp-ink); background: linear-gradient(var(--acc), var(--acc)) 4px 4px / 0 26px no-repeat; transition: background-size .18s; } .tg button[aria-checked="true"] { background-size: 60px 26px; } .tg i { position: absolute; top: -5px; left: -4px; width: 18px; height: 44px; background: var(--wp-ink); transition: left .18s; } .tg button[aria-checked="true"] i { left: 64px; }
  .ts { position: absolute; z-index: 40; inset: 0 0 auto; padding: 14px 22px; background: var(--acc); color: #fff; font-size: 23px; animation: td .22s; } @keyframes td { from { transform: translateY(-100%); } } .dl { position: absolute; inset: 0; z-index: 50; background: rgba(0, 0, 0, .55); } .dl > div { padding: 26px 24px 24px; background: var(--wp-bar); } .dl h2 { margin: 0 0 8px; font-size: 32px; font-weight: 400; } .dl p { margin: 0 0 20px; font-size: 23px; } .dl > div > div { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 14px; } .dl button { height: 60px; border: 3px solid var(--wp-ink) !important; background: none; }
  @media (prefers-reduced-motion: reduce) { .vw, .bar.up, .ts { animation: none; } .dots i { animation-duration: 6s; } }
</style>
