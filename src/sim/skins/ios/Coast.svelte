<!--
  Opera Coast 3.0 on an iPhone with iOS 7 (2014): no address bar, no Back button, no tabs bar.
  The home screen holds sites as tiles in pages of nine over a photo, "Search the web" at the top
  (pull it down, or tap it), recent sites at the bottom. A site fills the screen; the thin bar under
  it has two buttons: Home and the recent pages. Swipe from the left or right edge to go back or
  forward (the edge tabs are the visible way to do the same), pull a page down to reload (Reload is
  also on the page card). Recent pages are cards: swipe sideways, push one up to close it, the "i"
  shows how safe the site is, the arrow shares it. Long press a tile to edit the home screen, a link
  or a picture for its menu (a picture can become the wallpaper).
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { phoneOf, hold, drag } from "./parts/phone.svelte";
  import { hostOf, copyText, searchHits } from "$sim/skins/webkit/wk.svelte";
  import { artOf, HOME, LIKE, WALLS, type Tile } from "./coast/tiles";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = "newtab";
  const ru = $derived(sim.lang === "ru");

  // ---------- kept between visits ----------
  // svelte-ignore state_referenced_locally
  let tiles = $state<Tile[]>(sim.getState("tiles", HOME));
  // svelte-ignore state_referenced_locally
  let wall = $state<number>(sim.getState("wall", 0));
  // svelte-ignore state_referenced_locally
  let custom = $state<string>(sim.getState("custom", ""));
  // svelte-ignore state_referenced_locally
  let tour = $state(sim.getState("tour", false) ? -1 : 0);
  $effect(() => sim.setState("tiles", $state.snapshot(tiles)));
  $effect(() => sim.setState("wall", wall));
  $effect(() => sim.setState("custom", custom));
  const bg = $derived(wall < 0 && custom ? `linear-gradient(rgba(0,0,0,.25), rgba(0,0,0,.55)), url("${custom}") center / cover` : (WALLS[wall] ?? WALLS[0])[2]);

  // ---------- where we are ----------
  let hs = $state(true);
  let hp = $state(0);
  let edit = $state(false);
  let search = $state(false);
  let tabs = $state(false);
  let ci = $state(0);
  let sheet = $state<"info" | "share" | "about" | "msg" | null>(null);
  let ctx = $state<{ href?: string; text?: string; img?: string } | null>(null);
  let toast = $state("");
  let flip = $state(false);
  let toastT: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { toast = s; clearTimeout(toastT); toastT = setTimeout(() => (toast = ""), 2200); }
  const busy = $derived(!!sim.tab?.busy);
  const onPage = $derived(!hs && !tabs && !search);
  $effect(() => { phone.tint = onPage ? "dark" : "light"; });
  $effect(() => () => { phone.tint = null; });

  const pages = $derived(Array.from({ length: Math.max(1, Math.ceil(tiles.length / 9)) }, (_, i) => tiles.slice(i * 9, i * 9 + 9)));
  $effect(() => { if (hp > pages.length - 1) hp = pages.length - 1; });
  const titleOf = (t: Tile) => T(t.ru, t.en);
  const recents = $derived.by(() => {
    const out: { url: string; title: string }[] = [];
    for (const v of [...sim.visits].reverse()) {
      if (out.length >= 4) break;
      if (v.url.startsWith("search.ice/?") || tiles.some((x) => x.url === v.url) || out.some((o) => o.url === v.url)) continue;
      out.push(v);
    }
    return out;
  });

  /** A tile brings back the page already open at its address; anything else opens a new page. */
  function open(url: string, reuse = true) {
    search = false; tabs = false; edit = false; sheet = null;
    const i = reuse ? sim.tabs.findIndex((x) => x.h[x.i] === url) : -1;
    if (i >= 0) sim.switchTab(i);
    else if (!sim.url || sim.url === "newtab") sim.go(url);
    else sim.newTab(url);
    hs = false; flip = true; setTimeout(() => (flip = false), 380);
  }
  function goHome() { tabs = false; search = false; sheet = null; hs = true; }
  function keep(url: string, title: string) {
    if (tiles.some((x) => x.url === url)) { say(T("Уже на главном экране", "Already on the home screen")); return; }
    tiles = [...tiles, { url, ru: title, en: title }];
    say(T("Добавлено на главный экран", "Added to the home screen"));
  }

  // ---------- home screen gestures ----------
  let sx = 0, sy = 0, swiped = false;
  function homeDown(e: PointerEvent) { sx = e.clientX; sy = e.clientY; swiped = false; }
  function homeUp(e: PointerEvent) {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (edit) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped = true; hp = Math.max(0, Math.min(pages.length - 1, hp + (dx < 0 ? 1 : -1))); }
    else if (dy > 60 && Math.abs(dy) > Math.abs(dx) && sy - (e.currentTarget as HTMLElement).getBoundingClientRect().top < 260) { swiped = true; openSearch(); }
  }
  // Reorder by dragging a tile in edit mode, delete by dropping it on the bar at the top.
  let dragging = $state<{ url: string; x: number; y: number; ox: number; oy: number } | null>(null);
  let overDel = $state(false);
  function tileDown(e: PointerEvent, t: Tile) {
    if (!edit) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    dragging = { url: t.url, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY };
  }
  function tileMove(e: PointerEvent) {
    if (!dragging) return;
    dragging = { ...dragging, x: e.clientX, y: e.clientY };
    const at = document.elementsFromPoint(e.clientX, e.clientY);
    overDel = at.some((x) => (x as HTMLElement).classList?.contains("del"));
  }
  function tileUp(e: PointerEvent) {
    if (!dragging) return;
    const d = dragging; dragging = null;
    if (overDel) { overDel = false; tiles = tiles.filter((x) => x.url !== d.url); return; }
    const target = document.elementsFromPoint(e.clientX, e.clientY).map((x) => (x as HTMLElement).closest?.("[data-tile]") as HTMLElement | null).find(Boolean);
    const to = target ? tiles.findIndex((x) => x.url === target.dataset.tile) : -1;
    const from = tiles.findIndex((x) => x.url === d.url);
    if (to >= 0 && from >= 0 && to !== from) { const l = [...tiles]; const [m] = l.splice(from, 1); l.splice(to, 0, m); tiles = l; }
  }

  // ---------- search ----------
  let q = $state("");
  let qEl = $state<HTMLInputElement>();
  function openSearch() { search = true; q = ""; setTimeout(() => qEl?.focus(), 30); }
  const words = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [] as string[];
    const pool = new Set<string>();
    for (const x of BROWSERS) for (const w of nameOf(x, sim.lang).split(/\s+/)) if (w.toLowerCase().startsWith(s) && w.length > s.length) pool.add(w);
    for (const w of ["браузер", "движок", "история", "видео", "browser", "engine", "history", "video", "iceberg", "айсберг", "penguin", "пингвин"]) if (w.startsWith(s) && w !== s) pool.add(w);
    return [...pool].slice(0, 4);
  });
  const sites = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [] as { url: string; title: string }[];
    const out: { url: string; title: string }[] = [];
    const add = (url: string, title: string) => { if (out.length < 6 && !out.some((o) => o.url === url) && (url + " " + title).toLowerCase().includes(s)) out.push({ url, title }); };
    for (const t of tiles) add(t.url, titleOf(t));
    for (const v of [...sim.visits].reverse()) add(v.url, v.title);
    for (const h of searchHits(sim, q.trim()).slice(0, 6)) add(h.url, h.title);
    return out;
  });
  function submit() {
    const v = q.trim();
    if (!v) return;
    (document.activeElement as HTMLElement | null)?.blur();
    open(/^[^\s]+\.[a-z]{2,}(\/|$)/i.test(v) ? v : "search.ice/?q=" + encodeURIComponent(v), false);
  }

  // ---------- page gestures ----------
  let vpw = $state<HTMLDivElement>();
  const vpEl = () => vpw?.querySelector<HTMLElement>(".vp") ?? null;
  let pull = $state(0);
  let edge = $state<{ side: "l" | "r"; d: number } | null>(null);
  // Swipe in from an edge; the tab on the edge is the same thing as a button.
  function edgeDown(e: PointerEvent, side: "l" | "r") {
    const el = e.currentTarget as HTMLElement;
    const x0 = e.clientX, k = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
    edge = { side, d: 0 };
    const mv = (m: PointerEvent) => { if (edge) edge.d = Math.max(0, ((side === "l" ? 1 : -1) * (m.clientX - x0)) / k); };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const d = edge?.d ?? 0; edge = null;
      if (d > 70) { if (side === "l") back(); else fwd(); }
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  function back() { if (sim.canBack) sim.back(); else goHome(); }
  function fwd() { if (sim.canFwd) sim.fwd(); }
  function reload() { pull = 0; sheet = null; tabs = false; hs = false; sim.reload(); say(T("Страница обновляется", "Reloading the page")); }
  let ty = -1;
  function touchStart(e: TouchEvent) { ty = (vpEl()?.scrollTop ?? 1) <= 0 ? e.touches[0].clientY : -1; }
  function touchMove(e: TouchEvent) { if (ty < 0) return; pull = Math.max(0, Math.min(120, (e.touches[0].clientY - ty) * 0.6)); }
  function touchEnd() { if (ty >= 0 && pull > 70) reload(); ty = -1; pull = 0; }
  let my = -1;
  function mouseDown(e: PointerEvent) { if (e.pointerType === "mouse" && e.button === 0 && (vpEl()?.scrollTop ?? 1) <= 0) my = e.clientY; }
  function mouseMove(e: PointerEvent) { if (my < 0 || !e.buttons) return; const d = (e.clientY - my) * 0.6; if (d > 8) { pull = Math.min(120, d); getSelection()?.removeAllRanges(); } }
  function mouseUp() { if (my >= 0 && pull > 70) reload(); my = -1; pull = 0; }
  let wheelT: ReturnType<typeof setTimeout> | undefined;
  function wheel(e: WheelEvent) {
    if ((vpEl()?.scrollTop ?? 1) > 0 || e.deltaY >= 0) return;
    pull = Math.min(120, pull - e.deltaY * 0.25);
    clearTimeout(wheelT);
    wheelT = setTimeout(() => { if (pull > 70) reload(); pull = 0; }, 180);
  }
  // A link blinks while its page loads; a long press opens the link or picture menu.
  let pressT: ReturnType<typeof setTimeout> | undefined, fired = false;
  function pageDown(e: PointerEvent) {
    mouseDown(e);
    fired = false; clearTimeout(pressT);
    const el = e.target as Element;
    const a = el.closest<HTMLAnchorElement>("a[href]"), img = el.closest<HTMLImageElement>("img");
    if (!a && !img) return;
    const x = e.clientX, y = e.clientY;
    const cancel = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 8) clearTimeout(pressT); };
    window.addEventListener("pointermove", cancel, { once: false });
    setTimeout(() => window.removeEventListener("pointermove", cancel), 700);
    pressT = setTimeout(() => { fired = true; menuFor(a, img); }, 520);
  }
  function menuFor(a: HTMLAnchorElement | null, img: HTMLImageElement | null) { ctx = { href: a?.getAttribute("href") ?? undefined, text: a?.textContent?.trim() || undefined, img: img?.src || undefined }; }
  function pageClick(e: MouseEvent) {
    if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; return; }
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (a && !/^https?:/.test(a.getAttribute("href") ?? "")) a.classList.add("co-blink");
  }
  function pageMenu(e: MouseEvent) {
    const el = e.target as Element;
    const a = el.closest<HTMLAnchorElement>("a[href]"), img = el.closest<HTMLImageElement>("img");
    if (!a && !img) return;
    e.preventDefault(); clearTimeout(pressT); menuFor(a, img);
  }

  // ---------- recent pages ----------
  function openTabs() { search = false; sheet = null; ci = sim.ti; tabs = true; }
  const urlOf = (i: number) => sim.tabs[i]?.h[sim.tabs[i].i] ?? "";
  const cardTitle = (i: number) => (urlOf(i) === "newtab" || !urlOf(i) ? T("Главный экран", "Home screen") : sim.tabs[i]?.title || T("Загрузка...", "Loading..."));
  let cd = $state<{ x: number; y: number } | null>(null);
  const card = { axis: "both" as const, move: (d: number, a: "x" | "y") => (cd = a === "x" ? { x: d, y: 0 } : { x: 0, y: Math.min(0, d) }), end: (d: number, a: "x" | "y") => { cd = null; if (a === "y" && d < -90) closeCard(ci); else if (a === "x" && Math.abs(d) > 60) ci = Math.max(0, Math.min(sim.tabs.length - 1, ci + (d < 0 ? 1 : -1))); } };
  function closeCard(i: number) {
    const last = sim.tabs.length === 1;
    sim.closeTab(i);
    if (last) { tabs = false; hs = true; return; }
    ci = Math.min(ci, sim.tabs.length - 1);
  }
  function enter(i: number) { sim.switchTab(i); tabs = false; hs = urlOf(i) === "newtab" || !urlOf(i); }

  // ---------- page safety ----------
  const safety = $derived.by(() => {
    const h = hostOf(sim.url);
    const known = /\.ice$/.test(h) && sim.page?.kind !== "error";
    return { h, known };
  });
  const FRIENDS = $derived([T("Морж", "Walrus"), T("Пингвин", "Penguin"), T("Тюлень", "Seal")]);

  // ---------- tour ----------
  const TOUR = $derived([
    ["arrows-in", T("Без кнопок", "No buttons"), T("Проведите от левого края, чтобы вернуться назад, от правого, чтобы пойти вперёд.", "Swipe in from the left edge to go back, from the right edge to go forward.")],
    ["arrow-clockwise", T("Обновить", "Reload"), T("Потяните страницу вниз, и она обновится.", "Pull a page down to reload it.")],
    ["dots-nine", T("Две кнопки", "Two buttons"), T("Внизу только «Домой» и недавние страницы. Сайты живут плитками на главном экране.", "At the bottom: only Home and your recent pages. Sites live as tiles on the home screen.")],
  ] as [string, string, string][]);
  function endTour() { tour = -1; sim.setState("tour", true); }

  // The page's alert, confirm and prompt as an iOS 7 alert: Cancel on the left, the main button bold.
  const dbtn = $derived([...(sim.dialog?.buttons ?? [{ label: "OK", primary: true }])].sort((a, b) => +!!a.primary - +!!b.primary));

  // ---------- keys ----------
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.key === "Escape") {
      if (ctx) { ctx = null; return true; }
      if (sheet) { sheet = null; return true; }
      if (tour >= 0) { endTour(); return true; }
      if (search) { search = false; return true; }
      if (edit) { edit = false; return true; }
      if (tabs) { tabs = false; return true; }
      if (!hs) { goHome(); return true; }
      return false;
    }
    if (typing) return false;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "l") { goHome(); openSearch(); return true; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "r") { reload(); return true; }
    if (e.key === "Backspace" && onPage) { back(); return true; }
    if (tabs && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { ci = Math.max(0, Math.min(sim.tabs.length - 1, ci + (e.key === "ArrowLeft" ? -1 : 1))); return true; }
    if (tabs && e.key === "Enter") { enter(ci); return true; }
    return false;
  };
  $effect(() => { sim.page; untrack(() => { ctx = null; }); });
</script>

{#snippet tile(u: string, title: string, size: number)}
  {@const a = artOf(u, ru)}
  <span class="tl" style:width="{size}px" style:height="{size}px" style:background={a.bg} style:color={a.fg}>
    {#if a.browser}{@html mark(BROWSERS.find((x) => x.id === a.browser)!, "co-mk")}{:else}<b style:font={a.font.replace(/\d+px/, Math.round(a.size * size / 86) + "px")}>{a.text}</b>{/if}
    <span class="sr">{title}</span>
  </span>
{/snippet}

{#snippet bar()}
  <div class="bb">
    <button type="button" class="hb" class:on={hs && !tabs} onclick={goHome} aria-label={T("Главный экран Coast", "Coast home screen")}><Icon name="dots-nine" size="24px" /></button>
    <button type="button" class="tb" class:on={tabs} onclick={() => (tabs ? (tabs = false) : openTabs())} aria-label="{T('Недавние страницы', 'Recent pages')}: {sim.tabs.length}" aria-pressed={tabs}><svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor"><rect x="3" y="3" width="3" height="14" rx="1" /><rect x="8.500" y="3" width="3" height="14" rx="1" /><rect x="14" y="3" width="3" height="14" rx="1" /></svg></button>
  </div>
{/snippet}

<div class="co" style:--wall={bg}>
  <div class="wall"></div>

  <!-- the page -->
  <div class="pv" class:hide={hs || tabs} class:flip style:transform={edge ? `translateX(${(edge.side === "l" ? 1 : -1) * Math.min(edge.d, 140)}px)` : null}>
    <div class="sbg"></div>
    {#if busy}<i class="prog" style:width="{Math.round(sim.tab.progress * 100)}%"></i>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="vpw" bind:this={vpw} onpointerdown={pageDown} onpointermove={mouseMove} onpointerup={() => { clearTimeout(pressT); mouseUp(); }} onpointercancel={() => { clearTimeout(pressT); mouseUp(); }}
      onclickcapture={pageClick} oncontextmenu={pageMenu} ontouchstart={touchStart} ontouchmove={touchMove} ontouchend={touchEnd} onwheel={wheel} style:transform={pull ? `translateY(${pull}px)` : null}>
      {#if sim.url && sim.url !== "newtab"}<Viewport {sim} ua="modern" />{/if}
    </div>
    {#if pull}<div class="pull" style:opacity={Math.min(1, pull / 70)}><span style:transform="rotate({pull * 3}deg)"><Icon name="arrow-clockwise" size="20px" /></span>{pull > 70 ? T("Отпустите, чтобы обновить", "Release to reload") : T("Потяните, чтобы обновить", "Pull to reload")}</div>{/if}
    {#if onPage}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="edge l" onpointerdown={(e) => edgeDown(e, "l")}><button type="button" class="et" onclick={back} aria-label={sim.canBack ? T("Назад", "Back") : T("Назад на главный экран", "Back to the home screen")}><Icon name="caret-left" size="16px" /></button></div>
      {#if sim.canFwd}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="edge r" onpointerdown={(e) => edgeDown(e, "r")}><button type="button" class="et" onclick={fwd} aria-label={T("Вперёд", "Forward")}><Icon name="caret-right" size="16px" /></button></div>
      {/if}
      {@render bar()}
    {/if}
  </div>

  <!-- the home screen -->
  {#if hs && !tabs}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="hs" onpointerdown={homeDown} onpointerup={homeUp} onpointermove={tileMove} use:hold={(e) => { if (!(e.target as Element).closest("button")) sheet = "about"; }}>
      {#if edit}
        <div class="del" class:over={overDel}><Icon name="trash" size="18px" />{T("Перетащите сюда, чтобы удалить", "Drop here to delete")}<button type="button" class="done" onclick={() => (edit = false)}>{T("Готово", "Done")}</button></div>
      {:else}
        <button type="button" class="sw" onclick={openSearch}><span>{T("Поиск в сети", "Search the web")}</span><i></i></button>
      {/if}
      <div class="grid" class:edit>
        {#each pages[hp] ?? [] as x (x.url)}
          <div class="cell" data-tile={x.url} class:drag={dragging?.url === x.url} style:transform={dragging?.url === x.url ? `translate(${dragging.x - dragging.ox}px, ${dragging.y - dragging.oy}px)` : null}>
            <button type="button" class="tile" use:hold={() => { edit = true; }} onpointerdown={(e) => tileDown(e, x)} onpointerup={tileUp} onclick={() => { if (!edit && !swiped) open(x.url); }} aria-label={titleOf(x)}>{@render tile(x.url, titleOf(x), 86)}</button>
            {#if edit}<button type="button" class="xb" onclick={() => (tiles = tiles.filter((t) => t.url !== x.url))} aria-label="{T('Удалить', 'Delete')}: {titleOf(x)}"><Icon name="x" size="12px" /></button>{/if}
          </div>
        {/each}
      </div>
      <div class="dots">{#each pages as _, i (i)}<button type="button" class:on={i === hp} aria-current={i === hp ? "page" : undefined} onclick={() => (hp = i)} aria-label="{T('Страница', 'Page')} {i + 1}"><i></i></button>{/each}</div>
      <button type="button" class="brand" onclick={() => (sheet = "about")}>Coast</button>
      <div class="rc">
        {#each recents as r (r.url)}<div class="rt"><button type="button" class="tile sm" onclick={() => open(r.url)} aria-label={r.title}>{@render tile(r.url, r.title, 46)}</button><button type="button" class="pl" onclick={() => keep(r.url, r.title)} aria-label="{T('На главный экран', 'Keep on the home screen')}: {r.title}"><Icon name="plus" size="11px" /></button></div>{/each}
        {#if !recents.length}<span class="rn">{T("Здесь появятся недавние сайты", "Recent sites appear here")}</span>{/if}
        {@render bar()}
      </div>
    </div>
  {/if}

  <!-- recent pages -->
  {#if tabs}
    <div class="tv" role="dialog" aria-label={T("Недавние страницы", "Recent pages")}>
      <div class="th"><b>{cardTitle(ci)}</b><small>{urlOf(ci) === "newtab" || !urlOf(ci) ? "" : hostOf(urlOf(ci))}</small></div>
      <div class="ct">
        <button type="button" onclick={() => { sim.switchTab(ci); sheet = "info"; }} aria-label={T("Безопасность сайта", "Site safety")} disabled={urlOf(ci) === "newtab"}><Icon name="info" size="20px" /></button>
        <button type="button" onclick={() => { sim.switchTab(ci); reload(); }} aria-label={T("Обновить", "Reload")} disabled={urlOf(ci) === "newtab"}><Icon name="arrow-clockwise" size="20px" /></button>
        <button type="button" onclick={() => closeCard(ci)} aria-label={T("Закрыть страницу", "Close the page")}><Icon name="x" size="20px" /></button>
        <button type="button" onclick={() => { sim.switchTab(ci); sheet = "share"; }} aria-label={T("Поделиться", "Share")} disabled={urlOf(ci) === "newtab"}><Icon name="export" size="20px" /></button>
      </div>
      <div class="cards">
        {#each sim.tabs as x, i (x.id)}
          {#if Math.abs(i - ci) <= 1}
            <button type="button" class="cardb" class:cur={i === ci} use:drag={i === ci ? card : { axis: "x" }} style:transform="translateX(calc({(i - ci) * 84}% + {i === ci && cd ? cd.x : 0}px)) translateY({i === ci && cd ? cd.y : 0}px) scale({i === ci ? 1 : 0.9})" style:opacity={i === ci && cd ? Math.max(0.2, 1 + cd.y / 260) : null}
              onclick={() => (i === ci ? enter(i) : (ci = i))} aria-label="{i === ci ? T('Открыть', 'Open') : T('Показать', 'Show')}: {cardTitle(i)}">
              <span class="cp">{#if urlOf(i) === "newtab" || !x.page}<span class="cn" style:background={bg}></span>{:else}<span class="cpg"><span class="pr ua-modern f-img f-forms f-tables f-font f-css f-css3 f-png f-js">{@html x.page.html}</span></span>{/if}</span>
            </button>
          {/if}
        {/each}
      </div>
      <div class="cdots">{#each sim.tabs as x, i (x.id)}<i class:on={i === ci}></i>{/each}</div>
      <p class="hint">{T("Смахните карточку вверх, чтобы закрыть страницу", "Push a card up to close the page")}</p>
      {@render bar()}
    </div>
  {/if}

  <!-- search -->
  {#if search}
    <div class="se" role="dialog" aria-label={T("Поиск", "Search")}>
      <form class="sf" onsubmit={(e) => { e.preventDefault(); submit(); }}><Icon name="magnifying-glass" size="18px" /><input bind:this={qEl} bind:value={q} placeholder={T("Поиск или адрес", "Search or enter address")} aria-label={T("Поиск или адрес", "Search or enter address")} autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" /><button type="button" class="cn2" onclick={() => (search = false)}>{T("Отмена", "Cancel")}</button></form>
      {#if words.length}<div class="wd">{#each words as w (w)}<button type="button" onclick={() => { q = w; qEl?.focus(); }}>{w}</button>{/each}</div>{/if}
      <div class="sr2">
        {#if !q.trim()}
          <h4>{T("Нам нравится", "Stuff we like")}</h4>
          {#each LIKE as x (x.url)}<button type="button" class="lr" onclick={() => open(x.url, false)}>{@render tile(x.url, titleOf(x), 44)}<span><b>{titleOf(x)}</b><small>{hostOf(x.url)}</small></span></button>{/each}
        {:else}
          {#if sites.length}<div class="sg">{#each sites as s (s.url)}<button type="button" onclick={() => open(s.url, false)} aria-label={s.title}>{@render tile(s.url, s.title, 62)}<small>{s.title}</small></button>{/each}</div>{/if}
          <button type="button" class="lr" onclick={submit}><span class="gi"><Icon name="magnifying-glass" size="20px" /></span><span><b>{q}</b><small>{T("Искать в Ледорубе", "Search with Icepick")}</small></span></button>
        {/if}
      </div>
    </div>
  {/if}

  <!-- sheets -->
  {#if sheet || ctx}<button type="button" class="scrim" onclick={() => { sheet = null; ctx = null; }} aria-label={T("Закрыть", "Close")}></button>{/if}
  {#if sheet === "info"}
    <div class="sh" role="dialog" aria-label={T("Безопасность сайта", "Site safety")}>
      <h3>{safety.h || T("Страница", "Page")}</h3>
      <div class="sl"><Icon name={safety.known ? "check-circle" : "warning-circle"} size="22px" /><span><b>{T("Репутация", "Reputation")}</b><small>{safety.known ? T("Жалоб на сайт нет", "No complaints about this site") : T("Сайт не найден", "Site not found")}</small></span></div>
      <div class="sl"><Icon name="lock-simple-open" size="22px" /><span><b>{T("Шифрование", "Encryption")}</b><small>{T("Нет: страница открыта по http", "None: the page came over http")}</small></span></div>
      <div class="sl"><Icon name="shield-check" size="22px" /><span><b>{T("Защита от мошенничества", "Fraud protection")}</b><small>{T("Угроз не найдено", "No threats found")}</small></span></div>
      <button type="button" class="sbn" onclick={() => (sheet = null)}>{T("Готово", "Done")}</button>
    </div>
  {:else if sheet === "share" || sheet === "msg"}
    <div class="sh" role="dialog" aria-label={T("Поделиться", "Share")}>
      {#if sheet === "msg"}
        <h3>{T("Кому отправить", "Send to")}</h3>
        {#each FRIENDS as f (f)}<button type="button" class="sl" onclick={() => { sheet = null; say(T(`Отправлено: ${f}`, `Sent to ${f}`)); }}><Icon name="user-circle" size="22px" /><span><b>{f}</b></span></button>{/each}
      {:else}
        <h3>{sim.tab?.title}</h3>
        <div class="acts">
          <button type="button" onclick={() => (sheet = "msg")}><i style:background="#4cd964"><Icon name="chat-circle" size="24px" /></i>{T("Сообщение", "Message")}</button>
          <button type="button" onclick={() => { sheet = null; sim.prompt(T("Кому", "To"), "walrus@floe.ice", (v) => say(T(`Письмо отправлено: ${v}`, `Mail sent to ${v}`)), { title: T("Почта", "Mail") }); }}><i style:background="#1a8cff"><Icon name="envelope-simple" size="24px" /></i>{T("Почта", "Mail")}</button>
          <button type="button" onclick={() => { sheet = null; copyText("http://" + sim.url); say(T("Ссылка скопирована", "Link copied")); }}><i style:background="#8e8e93"><Icon name="copy" size="24px" /></i>{T("Копировать", "Copy")}</button>
          <button type="button" onclick={() => { sheet = null; keep(sim.url, sim.tab?.title ?? sim.url); }}><i style:background="#ff9500"><Icon name="squares-four" size="24px" /></i>{T("На главный", "Home tile")}</button>
        </div>
      {/if}
      <button type="button" class="sbn" onclick={() => (sheet = null)}>{T("Отмена", "Cancel")}</button>
    </div>
  {:else if sheet === "about"}
    <div class="sh" role="dialog" aria-label="Opera Coast">
      <h3>{b.sim.ver}</h3>
      <p class="gh">{T("Обои", "Wallpaper")}</p>
      <div class="wl">{#each WALLS as w, i (i)}<button type="button" class:on={wall === i} aria-pressed={wall === i} onclick={() => (wall = i)}><i style:background={w[2]}></i>{T(w[0], w[1])}</button>{/each}{#if custom}<button type="button" class:on={wall < 0} aria-pressed={wall < 0} onclick={() => (wall = -1)}><i style:background={`url("${custom}") center / cover`}></i>{T("Своя", "Yours")}</button>{/if}</div>
      <button type="button" class="sl" onclick={() => { sheet = null; edit = true; }}><Icon name="pencil-simple" size="22px" /><span><b>{T("Изменить главный экран", "Edit the home screen")}</b><small>{T("Или подержите палец на плитке", "Or press and hold a tile")}</small></span></button>
      <button type="button" class="sl" onclick={() => { sheet = null; tour = 0; }}><Icon name="question" size="22px" /><span><b>{T("Как пользоваться Coast", "How to use Coast")}</b></span></button>
      <button type="button" class="sl" onclick={() => { sheet = null; sim.info(); }}><Icon name="iceberg" size="22px" /><span><b>{T("Карточка на айсберге", "Its card on the iceberg")}</b></span></button>
      <button type="button" class="sbn" onclick={() => (sheet = null)}>{T("Готово", "Done")}</button>
    </div>
  {/if}
  {#if ctx}
    <div class="sh" role="dialog" aria-label={ctx.href ?? T("Картинка", "Picture")}>
      <h3>{ctx.text ?? ctx.href ?? T("Картинка", "Picture")}</h3>
      {#if ctx.href}
        {@const href = ctx.href}
        <button type="button" class="sl" onclick={() => { ctx = null; sim.go(href); }}><Icon name="arrow-square-out" size="22px" /><span><b>{T("Открыть", "Open")}</b></span></button>
        <button type="button" class="sl" onclick={() => { ctx = null; const cur = sim.ti; sim.newTab(href); sim.switchTab(cur); say(T("Открыто на новой странице", "Opened in a new page")); }}><Icon name="plus" size="22px" /><span><b>{T("Открыть в фоне", "Open in background")}</b></span></button>
        <button type="button" class="sl" onclick={() => { ctx = null; copyText("http://" + href); say(T("Ссылка скопирована", "Link copied")); }}><Icon name="link" size="22px" /><span><b>{T("Копировать ссылку", "Copy link")}</b></span></button>
      {/if}
      {#if ctx.img}
        {@const img = ctx.img}
        <button type="button" class="sl" onclick={() => { ctx = null; custom = img; wall = -1; say(T("Теперь это обои Coast", "Now it is Coast's wallpaper")); }}><Icon name="image" size="22px" /><span><b>{T("Сделать обоями", "Use as wallpaper")}</b></span></button>
      {/if}
      <button type="button" class="sbn" onclick={() => (ctx = null)}>{T("Отмена", "Cancel")}</button>
    </div>
  {/if}

  {#if tour >= 0}
    <div class="tour" role="dialog" aria-label={TOUR[tour][1]}>
      <div class="tc"><span class="ti"><Icon name={TOUR[tour][0]} size="40px" /></span><h3>{TOUR[tour][1]}</h3><p>{TOUR[tour][2]}</p>
        <div class="td">{#each TOUR as _, i (i)}<i class:on={i === tour}></i>{/each}</div>
        <div class="tbn"><button type="button" onclick={endTour}>{T("Пропустить", "Skip")}</button><button type="button" class="pri" onclick={() => (tour < TOUR.length - 1 ? tour++ : endTour())}>{tour < TOUR.length - 1 ? T("Дальше", "Next") : T("Начать", "Start")}</button></div></div>
    </div>
  {/if}
  {#if sim.dialog}
    <div class="al7" role="presentation"><div role="alertdialog" aria-modal="true" aria-label={sim.dialog.title ?? sim.dialog.text}><form onsubmit={(e) => { e.preventDefault(); sim.closeDialog(dbtn.find((x) => x.primary)); }}>
      <b>{sim.dialog.title ?? "Coast"}</b>{#if sim.dialog.text}<p>{sim.dialog.text}</p>{/if}
      {#if sim.dialog.input}<input bind:value={sim.dialog.input.value} aria-label={sim.dialog.input.label} placeholder={sim.dialog.input.label} autocomplete="off" spellcheck="false" {@attach (el) => { (el as HTMLInputElement).focus(); (el as HTMLInputElement).select(); }} />{/if}
      <div class="ab">{#each dbtn as x, i (i)}<button type={x.primary ? "submit" : "button"} class:pri={x.primary} onclick={(e) => { if (!x.primary) { e.preventDefault(); sim.closeDialog(x); } }}>{x.label}</button>{/each}</div>
    </form></div></div>
  {/if}
  {#if toast}<div class="toast" role="status">{toast}</div>{/if}
</div>

<style>
  .co { position: relative; width: 100%; height: 100%; overflow: hidden; background: #000; color: #fff; font: 400 15px/1.3 "Helvetica Neue", Helvetica, "IosArimo", Arial, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; text-align: left; }
  .co button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .wall { position: absolute; inset: 0; background: var(--wall); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  /* the page */
  .pv { position: absolute; inset: 0; display: flex; flex-direction: column; background: #fff; transition: transform .2s; perspective: 900px; }
  .pv.hide { visibility: hidden; }
  .pv.flip { animation: flp .36s cubic-bezier(.2, .8, .3, 1); } @keyframes flp { from { transform: rotateY(-80deg) scale(.4); opacity: .2; } }
  .sbg { flex: none; height: 20px; background: #f7f7f7; }
  .prog { position: absolute; left: 0; top: 18px; z-index: 6; height: 2px; background: #ff1b2d; transition: width .2s; }
  .vpw { position: relative; flex: 1; min-height: 0; transition: transform .15s; }
  .vpw :global(.vp) { padding-bottom: 44px; }
  .vpw :global(a.co-blink) { animation: blk .5s steps(1) infinite; } @keyframes blk { 50% { background: #ffe06a; color: #000; } }
  .pull { position: absolute; left: 0; right: 0; top: 24px; z-index: 5; display: flex; justify-content: center; align-items: center; gap: 8px; color: #666; font-size: 13px; pointer-events: none; } .pull span { display: grid; }
  .edge { position: absolute; top: 20px; bottom: 44px; z-index: 6; width: 16px; touch-action: none; display: grid; align-items: center; } .edge.l { left: 0; } .edge.r { right: 0; }
  .et { width: 16px; height: 48px; padding: 0; border: 0; background: rgba(0, 0, 0, .16); color: rgba(255, 255, 255, .95); display: grid; place-items: center; opacity: .55; transition: opacity .15s; } .l .et { border-radius: 0 8px 8px 0; } .r .et { border-radius: 8px 0 0 8px; } .edge:hover .et { opacity: 1; background: rgba(0, 0, 0, .4); }
  .bb { position: absolute; left: 0; right: 0; bottom: 0; z-index: 7; height: 44px; display: flex; align-items: center; justify-content: center; background: rgba(12, 12, 14, .88); backdrop-filter: blur(10px); }
  .bb button { width: 54px; height: 44px; padding: 0; border: 0; background: none; color: rgba(255, 255, 255, .85); display: grid; place-items: center; } .bb .tb { position: absolute; right: 4px; } .bb .on { color: #fff; } .bb button:active { color: #ff4f5e; }
  /* home */
  .hs { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: 20px; animation: fd .2s; } @keyframes fd { from { opacity: 0; } }
  .sw { align-self: center; display: grid; justify-items: center; gap: 6px; min-height: 64px; margin: 8px 0 4px; padding: 10px 24px 4px; border: 0; background: none; } .sw span { font: 200 23px/1.1 "Helvetica Neue", Helvetica, sans-serif; letter-spacing: .01em; } .sw i { width: 22px; height: 8px; border: 1.5px solid rgba(255, 255, 255, .8); border-top: 0; border-radius: 0 0 12px 12px; }
  .del { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 64px; margin: 8px 8px 4px; border-radius: 10px; border: 1.5px dashed rgba(255, 255, 255, .5); font-size: 13px; position: relative; padding-right: 60px; } .del.over { background: rgba(255, 59, 48, .55); border-color: #fff; }
  .done { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); min-height: 40px; padding: 0 10px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .25); font-weight: 600 !important; }
  .grid { display: grid; grid-template-columns: repeat(3, 86px); gap: 4px; justify-content: center; touch-action: pan-y; }
  .cell { position: relative; } .cell.drag { z-index: 3; opacity: .85; }
  .tile { display: block; padding: 0; border: 0; background: none; } .tile:active :global(.tl) { filter: brightness(.8); }
  .edit .tile { animation: wig .3s ease-in-out infinite alternate; touch-action: none; } @keyframes wig { from { transform: rotate(-1.6deg); } to { transform: rotate(1.6deg); } }
  .xb { position: absolute; left: -6px; top: -6px; width: 26px; height: 26px; padding: 0; border: 1.5px solid #fff; border-radius: 50%; background: #3a3a3c; display: grid; place-items: center; } .xb::after { content: ""; position: absolute; inset: -8px; }
  .tl { position: relative; display: grid; place-items: center; overflow: hidden; text-align: center; line-height: 1; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .15); } .tl b { padding: 0 4px; word-break: break-word; } .tl :global(.co-mk) { --s: 64%; width: 64% !important; height: 64% !important; }
  .dots { display: flex; justify-content: center; } .dots button { width: 22px; height: 34px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255, 255, 255, .4); } .dots .on i { background: #fff; }
  .brand { align-self: center; min-height: 34px; padding: 0 14px; border: 0; background: none; font: italic 300 20px/1 Georgia, "Times New Roman", serif !important; color: rgba(255, 255, 255, .75) !important; letter-spacing: .02em; }
  .rc { margin-top: auto; position: relative; display: flex; align-items: center; gap: 10px; min-height: 76px; padding: 8px 64px 52px 12px; }
  .rc .bb { background: rgba(0, 0, 0, .35); } .rn { font-size: 12px; color: rgba(255, 255, 255, .6); }
  .rt { position: relative; } .tile.sm :global(.tl) { border-radius: 6px; }
  .pl { position: absolute; right: -6px; top: -6px; width: 20px; height: 20px; padding: 0; border: 1.5px solid #fff; border-radius: 50%; background: #ff1b2d; display: grid; place-items: center; } .pl::after { content: ""; position: absolute; inset: -10px; }
  /* recent pages */
  .tv { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: 20px; background: rgba(8, 8, 10, .82); backdrop-filter: blur(14px); animation: fd .18s; }
  .th { display: grid; justify-items: center; padding: 10px 16px 2px; text-align: center; } .th b { max-width: 100%; font: 300 19px/1.2 "Helvetica Neue", Helvetica, sans-serif; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .th small { color: rgba(255, 255, 255, .6); font-size: 12px; min-height: 15px; }
  .ct { display: flex; justify-content: center; gap: 18px; padding: 4px 0; } .ct button { width: 44px; height: 40px; padding: 0; border: 0; border-radius: 10px; background: rgba(255, 255, 255, .1); display: grid; place-items: center; } .ct button:disabled { opacity: .3; cursor: default; } .ct button:active:not(:disabled) { background: rgba(255, 255, 255, .3); }
  .cards { position: relative; flex: 1; min-height: 0; margin: 6px 0; }
  .cardb { position: absolute; left: 50%; top: 0; bottom: 0; width: 66%; margin-left: -33%; padding: 0; border: 0; background: none; transition: transform .22s ease-out, opacity .2s; } .cardb:not(.cur) { opacity: .55; }
  .cp { display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 4px; background: #fff; box-shadow: 0 10px 26px rgba(0, 0, 0, .55); pointer-events: none; }
  .cn { display: block; width: 100%; height: 100%; }
  .cpg { display: block; width: 320px; transform: scale(.66); transform-origin: 0 0; color: #000; text-align: left; } .cpg :global(.pr) { min-height: 700px; padding: 10px; }
  .cdots { display: flex; justify-content: center; gap: 7px; padding: 4px; } .cdots i { width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .35); } .cdots i.on { background: #fff; }
  .hint { margin: 0 0 50px; text-align: center; font-size: 11.5px; color: rgba(255, 255, 255, .55); }
  /* search */
  .se { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; padding-top: 20px; background: rgba(10, 10, 12, .78); backdrop-filter: blur(18px); animation: sdn .22s cubic-bezier(.2, .8, .3, 1); } @keyframes sdn { from { transform: translateY(-40%); opacity: 0; } }
  .sf { display: flex; align-items: center; gap: 8px; margin: 6px 10px; padding: 0 0 0 4px; border-bottom: 1px solid rgba(255, 255, 255, .5); } .sf input { flex: 1; min-width: 0; height: 44px; border: 0; background: none; color: #fff; font: 300 20px/1 "Helvetica Neue", Helvetica, sans-serif; outline: 0; user-select: text; } .sf input::placeholder { color: rgba(255, 255, 255, .5); }
  .cn2 { min-height: 44px; padding: 0 4px; border: 0; background: none; font-size: 15px !important; }
  .wd { display: flex; gap: 6px; padding: 4px 10px 8px; overflow-x: auto; } .wd button { flex: none; min-height: 34px; padding: 0 12px; border: 1px solid rgba(255, 255, 255, .4); border-radius: 17px; background: rgba(255, 255, 255, .1); font-size: 14px; }
  .sr2 { flex: 1; min-height: 0; overflow-y: auto; padding: 0 10px 12px; }
  .sr2 h4 { margin: 8px 2px 6px; font: 600 12px/1 "Helvetica Neue", Helvetica, sans-serif; text-transform: uppercase; letter-spacing: .06em; color: rgba(255, 255, 255, .6); }
  .lr { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 6px 4px; border: 0; border-bottom: .5px solid rgba(255, 255, 255, .15); background: none; text-align: left; } .lr > span:last-child { min-width: 0; display: grid; } .lr b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lr small { color: rgba(255, 255, 255, .55); font-size: 12px; } .lr :global(.tl) { flex: none; border-radius: 6px; }
  .gi { flex: none; width: 44px; height: 44px; border-radius: 6px; background: rgba(255, 255, 255, .15); display: grid; place-items: center; }
  .sg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 4px; padding: 6px 0 10px; } .sg button { display: grid; justify-items: center; gap: 4px; padding: 0; border: 0; background: none; } .sg small { max-width: 92px; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg :global(.tl) { border-radius: 8px; }
  /* sheets */
  .scrim { position: absolute; inset: 0; z-index: 20; border: 0; background: rgba(0, 0, 0, .4); }
  .sh { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 21; max-height: calc(100% - 40px); overflow-y: auto; padding: 4px 0 8px; border-radius: 12px; background: rgba(248, 248, 248, .96); color: #000; animation: up .22s cubic-bezier(.2, .8, .3, 1); } @keyframes up { from { transform: translateY(100%); } }
  .sh h3 { margin: 0; padding: 12px 16px 10px; font: 400 13px/1.3 "Helvetica Neue", Helvetica, sans-serif; color: #8e8e93; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-bottom: .5px solid #d1d1d6; }
  .sl { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 6px 16px; border: 0; border-bottom: .5px solid #e0e0e4; background: none; text-align: left; color: #000; } .sl > span { min-width: 0; display: grid; } .sl b { font-weight: 400; font-size: 16px; } .sl small { color: #8e8e93; font-size: 12.5px; } .sl :global(svg) { flex: none; color: #ff1b2d; } button.sl:active { background: #e5e5ea; }
  .sbn { display: block; width: calc(100% - 16px); min-height: 48px; margin: 8px 8px 0; border: 0; border-radius: 10px; background: #fff; color: #007aff !important; font-size: 18px !important; font-weight: 600 !important; box-shadow: 0 0 0 .5px #d1d1d6; }
  .acts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 14px 8px 6px; } .acts button { display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; color: #000; font-size: 11px; } .acts i { width: 56px; height: 56px; border-radius: 13px; display: grid; place-items: center; color: #fff; }
  .gh { margin: 12px 16px 6px; color: #6d6d72; font-size: 12px; text-transform: uppercase; }
  .wl { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; padding: 0 12px 8px; } .wl button { display: grid; gap: 3px; justify-items: center; padding: 0; border: 0; background: none; color: #333; font-size: 10.5px; } .wl i { width: 100%; height: 76px; border-radius: 5px; border: 2.5px solid transparent; } .wl .on i { border-color: #ff1b2d; }
  .tour { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .66); backdrop-filter: blur(8px); }
  .tc { display: grid; justify-items: center; gap: 8px; text-align: center; } .ti { width: 84px; height: 84px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, .7); display: grid; place-items: center; } .tc h3 { margin: 6px 0 0; font: 200 26px/1.2 "Helvetica Neue", Helvetica, sans-serif; } .tc p { margin: 0; font-size: 15px; line-height: 1.4; color: rgba(255, 255, 255, .85); }
  .td { display: flex; gap: 7px; padding: 8px; } .td i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255, 255, 255, .35); } .td i.on { background: #fff; }
  .tbn { display: flex; gap: 10px; } .tbn button { min-width: 110px; min-height: 44px; border: 1px solid rgba(255, 255, 255, .6); border-radius: 22px; background: none; } .tbn .pri { background: #fff; color: #000 !important; border-color: #fff; }
  .toast { position: absolute; left: 50%; bottom: 58px; z-index: 40; transform: translateX(-50%); width: max-content; max-width: 86%; padding: 9px 14px; border-radius: 10px; background: rgba(30, 30, 32, .9); color: #fff; font-size: 13px; text-align: center; pointer-events: none; }
  .al7 { position: absolute; inset: 0; z-index: 50; display: grid; place-items: center; background: rgba(0, 0, 0, .4); }
  .al7 form { width: 270px; overflow: hidden; border-radius: 8px; background: rgba(248, 248, 248, .97); color: #000; text-align: center; }
  .al7 b { display: block; padding: 18px 16px 0; font-size: 17px; font-weight: 600; } .al7 p { margin: 4px 16px 0; font-size: 13px; line-height: 1.35; }
  .al7 input { display: block; box-sizing: border-box; width: calc(100% - 32px); height: 28px; margin: 12px 16px 0; padding: 0 6px; border: .5px solid #c7c7cc; border-radius: 4px; background: #fff; color: #000; font: inherit; font-size: 14px; user-select: text; }
  .al7 .ab { display: flex; margin-top: 18px; border-top: .5px solid #c7c7cc; } .al7 .ab button { flex: 1; min-height: 44px; border: 0; background: none; color: #007aff; font-size: 17px; } .al7 .ab button + button { border-left: .5px solid #c7c7cc; } .al7 .ab .pri { font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { .edit .tile, .vpw :global(a.co-blink) { animation: none; } .pv.flip { animation: none; } }
</style>
