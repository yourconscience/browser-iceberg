<!--
  Safari on iPhone OS 1 (2007). The whole desktop page, laid out 980 pixels wide and shrunk to the
  320-pixel screen; a double tap on a column zooms to it, two fingers (or Ctrl and the wheel, or the
  buttons under the phone) zoom freely, a drag scrolls with inertia and the edges stretch like
  rubber. The address bar scrolls away with the page; the blue toolbar stays. Up to eight pages,
  flicked through as cards. No copy, no paste, no tabs: they were not there.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { TILES, hostOf } from "$sim/skins/webkit/wk.svelte";
  import IosKeyboard from "./parts/IosKeyboard.svelte";
  import { phoneOf, drag, hold, seedTab } from "./parts/phone.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  // svelte-ignore state_referenced_locally
  sim.start = "home.ice/";

  const W = 320, VIEW = 416, BAR = 60, PAGE = 980, FIT = W / PAGE, MAX = 8;
  type Mode = "page" | "edit" | "marks" | "history" | "add" | "pages";
  let mode = $state<Mode>("page");
  let q = $state("");
  let find = $state("");
  let field = $state<"url" | "search" | "name" | "page" | null>(null);
  let urlEl = $state<HTMLInputElement>();
  let searchEl = $state<HTMLInputElement>();
  let nameEl = $state<HTMLInputElement>();
  let name = $state("");
  let edit = $state(false);
  let bubble = $state<{ x: number; y: number; url: string } | null>(null);
  let pagesX = $state(0);
  let pagesLive = $state(false);

  // ---------- scrolling and zooming ----------
  let k = $state(FIT), sx = $state(0), sy = $state(0);
  let anim = $state(false);
  let box = $state<HTMLDivElement>();
  let layer = $state<HTMLDivElement>();
  let ph = $state(1200);
  const kb = $derived(field && field !== "url" && field !== "search" && field !== "name" ? 216 + 40 : 0);
  const view = $derived(VIEW - kb);
  const maxX = $derived(Math.max(0, PAGE * k - W));
  const maxY = $derived(Math.max(0, BAR + ph * k - view));
  let raf = 0, vx = 0, vy = 0;
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const clampX = (v: number) => Math.min(maxX, Math.max(0, v));
  const clampY = (v: number) => Math.min(maxY, Math.max(0, v));
  function glide(x: number, y: number, nk = k) { halt(); anim = !prefs.reducedMotion; k = nk; sx = Math.min(Math.max(0, PAGE * nk - W), Math.max(0, x)); sy = Math.min(Math.max(0, BAR + ph * nk - view), Math.max(0, y)); }
  function settle() { if (sx !== clampX(sx) || sy !== clampY(sy)) glide(sx, sy); }
  function inertia() {
    halt(); anim = false;
    if (prefs.reducedMotion) return settle();
    const step = () => {
      vx *= 0.95; vy *= 0.95;
      // Past the edge the page keeps a little of its speed, then springs back.
      if (sx < 0 || sx > maxX) vx *= 0.6;
      if (sy < 0 || sy > maxY) vy *= 0.6;
      sx += vx; sy += vy;
      if (Math.hypot(vx, vy) > 0.4) raf = requestAnimationFrame(step); else { raf = 0; settle(); }
    };
    raf = requestAnimationFrame(step);
  }
  $effect(() => () => cancelAnimationFrame(raf));
  $effect(() => { if (!layer) return; const el = layer; const ro = new ResizeObserver(() => (ph = Math.max(el.offsetHeight, 400))); ro.observe(el); return () => ro.disconnect(); });
  /** Page coordinates of a point on the screen. */
  function scaleOf() { const r = layer!.getBoundingClientRect(); return { r, s: r.width / PAGE, d: r.width / PAGE / k }; }

  const pts = new Map<number, [number, number]>();
  let px = 0, py = 0, moved = false, pd = 0, pk = 1, lastTap = 0, tapX = 0, tapY = 0, holdT: ReturnType<typeof setTimeout> | undefined;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function down(e: PointerEvent) {
    if (e.button) return;
    halt(); anim = false; vx = vy = 0; bubble = null;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    px = e.clientX; py = e.clientY; moved = false;
    if (pts.size === 2) { pd = dist(); pk = k; moved = true; clearTimeout(holdT); }
    const a = (e.target as Element).closest?.("a[href]");
    clearTimeout(holdT);
    if (a && pts.size === 1) holdT = setTimeout(() => { const r = box!.getBoundingClientRect(), d = r.width / W; bubble = { x: Math.min(250, Math.max(70, (e.clientX - r.left) / d)), y: (e.clientY - r.top) / d, url: "http://" + a.getAttribute("href") }; moved = true; }, 700);
  }
  function move(e: PointerEvent) {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const d = box!.getBoundingClientRect().width / W;
    if (pts.size === 2) { const r = box!.getBoundingClientRect(), [a, b] = [...pts.values()]; zoomAt(pk * (dist() / pd), ((a[0] + b[0]) / 2 - r.left) / d, ((a[1] + b[1]) / 2 - r.top) / d); return; }
    const dx = (e.clientX - px) / d, dy = (e.clientY - py) / d;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) { moved = true; clearTimeout(holdT); bubble = null; try { box!.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }
    px = e.clientX; py = e.clientY; vx = -dx; vy = -dy;
    sx -= sx < 0 || sx > maxX || maxX === 0 ? dx * 0.4 : dx;
    sy -= sy < 0 || sy > maxY ? dy * 0.4 : dy;
  }
  function up(e: PointerEvent) {
    if (!pts.delete(e.pointerId)) return;
    clearTimeout(holdT); bubble = null;
    if (pts.size) return;
    if (moved) { if (e.pointerType !== "" && Math.hypot(vx, vy) > 1) inertia(); else settle(); return; }
    const now = e.timeStamp;
    if (now - lastTap < 360 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 24) { lastTap = 0; doubleTap(e.target as Element, e.clientX, e.clientY); }
    else { lastTap = now; tapX = e.clientX; tapY = e.clientY; }
  }
  function eat(e: MouseEvent) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }
  /** Zoom keeping the point (x, y) of the screen in place. */
  function zoomAt(nk: number, x: number, y: number) { const t = Math.min(1.6, Math.max(FIT * 0.85, nk)), wx = (sx + x) / k, wy = (sy + y - BAR) / k; k = t; sx = wx * t - x; sy = wy * t + BAR - y; }
  function doubleTap(el: Element, cx: number, cy: number) {
    if (k > FIT * 1.2) { const { r, s } = scaleOf(); const wy = (cy - r.top) / s; glide(0, BAR + wy * FIT - view / 2, FIT); return; }
    let t = el.closest?.<HTMLElement>(".infobox, p, li, dl, table, h1, h2, h3, form, .floe-h, .site") ?? layer!;
    const { r, s } = scaleOf();
    // A short line belongs to a wider column: zoom to the column, never past it.
    while (t !== layer && !t.matches(".infobox") && t.getBoundingClientRect().width / s < 560 && t.parentElement && layer!.contains(t.parentElement)) t = t.parentElement;
    const b = t.getBoundingClientRect();
    const w = Math.max(260, b.width / s), left = (b.left - r.left) / s, wy = (cy - r.top) / s;
    const nk = Math.min(1.1, W / (w + 24));
    glide((left - 12) * nk, BAR + wy * nk - view / 2, nk);
  }
  function wheel(e: WheelEvent) {
    e.preventDefault(); halt(); anim = false;
    const r = box!.getBoundingClientRect(), d = r.width / W;
    if (e.ctrlKey) { zoomAt(k * Math.exp(-e.deltaY / 180), (e.clientX - r.left) / d, (e.clientY - r.top) / d); clearTimeout(wt); wt = setTimeout(snapBack, 220); return; }
    sx = clampX(sx + e.deltaX / d); sy = clampY(sy + e.deltaY / d);
  }
  let wt: ReturnType<typeof setTimeout> | undefined;
  function snapBack() { if (k < FIT) glide(0, sy, FIT); else settle(); }
  const wheelOn = (n: HTMLElement) => { n.addEventListener("wheel", wheel, { passive: false }); return { destroy: () => n.removeEventListener("wheel", wheel) }; };
  phone.toTop = () => { if (mode === "page") glide(sx, 0); };
  phone.pinch = (d) => { if (mode !== "page") return; const nk = Math.min(1.6, Math.max(FIT, d > 0 ? k * 1.5 : k / 1.5)), cx = (sx + W / 2) / k, cy = (sy + view / 2 - BAR) / k; glide(cx * nk - W / 2, cy * nk + BAR - view / 2, nk); };
  $effect(() => () => { phone.toTop = null; phone.pinch = null; });

  // ---------- pages ----------
  const blank = $derived(sim.url === "about:blank" || sim.url === "newtab");
  const title = (t?: Tab) => (!t || t.h[t.i] === "about:blank" ? T("Без названия", "Untitled") : t.busy && !t.page ? T("Загрузка...", "Loading...") : t.title || t.h[t.i]);
  const full = $derived(sim.tabs.length >= MAX);
  $effect(() => {
    sim.page;
    untrack(() => {
      halt(); anim = false; k = FIT; sx = 0; sy = 0; bubble = null;
      // Fields of the page use the phone's own keyboard.
      setTimeout(() => layer?.querySelectorAll("input").forEach((i) => i.setAttribute("inputmode", "none")), 0);
    });
  });
  $effect(() => { const t = sim.tab; if (t && !t.page && !t.busy && t.h.length) untrack(() => sim.load()); });

  function focusin(e: FocusEvent) {
    const t = e.target as HTMLElement;
    if (t === urlEl) field = "url"; else if (t === searchEl) field = "search"; else if (t === nameEl) field = "name";
    else if (t instanceof HTMLInputElement && layer?.contains(t) && t.type !== "submit") { field = "page"; setTimeout(() => { const { r, s } = scaleOf(), b = t.getBoundingClientRect(); const nk = Math.min(1.1, W / (b.width / s + 60)); glide(((b.left - r.left) / s - 30) * nk, BAR + ((b.top - r.top) / s) * nk - 90, nk); }, 30); }
  }
  function focusout() { setTimeout(() => { const a = document.activeElement; if (!(a instanceof HTMLInputElement) || a.type === "submit") field = null; }, 30); }
  function nextField(d: 1 | -1) { const l = [...(layer?.querySelectorAll<HTMLInputElement>("input:not([type=submit])") ?? [])]; const i = l.indexOf(document.activeElement as HTMLInputElement); l[(i + d + l.length) % l.length]?.focus(); }
  const blur = () => (document.activeElement as HTMLElement)?.blur?.();
  function open() { q = blank ? "" : "http://" + sim.url.replace(/\/$/, ""); find = ""; mode = "edit"; setTimeout(() => { urlEl?.focus(); urlEl?.select(); }, 40); }
  function go(u: string) { blur(); field = null; mode = "page"; if (u.trim()) sim.go(u); }
  function add() { name = sim.tab?.title ?? ""; mode = "add"; setTimeout(() => nameEl?.focus(), 60); }
  function save() { if (sim.isBookmarked()) sim.toggleBookmark(); sim.toggleBookmark(sim.url, name.trim() || sim.url); blur(); mode = "page"; }
  function newPage() { if (full) return; sim.newTab("about:blank"); blur(); mode = "page"; open(); }
  function closePage(i: number) { if (sim.tabs.length === 1) { sim.tabs = [seedTab(sim, "about:blank")]; sim.ti = 0; return; } sim.closeTab(i); }
  const match = $derived.by(() => { const s = q.replace(/^https?:\/\//, "").trim().toLowerCase(); if (!s) return []; const all = [...sim.bookmarks, ...[...sim.visits].reverse(), ...TILES.map(([url, ru, en]) => ({ url, title: T(ru, en) }))]; return all.filter((x, i) => (x.url + x.title).toLowerCase().includes(s) && all.findIndex((y) => y.url === x.url) === i).slice(0, 6); });
  const flick = {
    axis: "x" as const,
    move: (d: number) => { pagesLive = true; pagesX = (d > 0 && sim.ti === 0) || (d < 0 && sim.ti === sim.tabs.length - 1) ? d / 3 : d; },
    end: (d: number, _a: "x" | "y", v: number) => { pagesLive = false; pagesX = 0; if (d < -60 || v < -0.4) sim.switchTab(sim.ti + 1); else if (d > 60 || v > 0.4) sim.switchTab(sim.ti - 1); },
  };
  const caps = $derived(sim.caps);
  const cls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((c) => caps[c]).map((c) => "f-" + c)].join(" "));

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.key === "Escape") { if (sim.dialog || mode === "page") { if (field) { blur(); return true; } return false; } blur(); mode = "page"; return true; }
    if (typing || mode === "marks" || mode === "history") return false;
    if (mode === "pages") { if (e.key === "ArrowLeft") sim.switchTab(sim.ti - 1); else if (e.key === "ArrowRight") sim.switchTab(sim.ti + 1); else if (e.key === "Enter") mode = "page"; else return false; return true; }
    const d = { ArrowDown: 60, ArrowUp: -60, PageDown: 360, PageUp: -360, " ": 360 }[e.key];
    if (d && !e.altKey) { glide(sx, sy + d); return true; }
    if (e.key === "Home") { glide(sx, 0); return true; }
    if (e.key === "End") { glide(sx, 1e6); return true; }
    return false;
  };
</script>

{#snippet nav(t: string, left?: [string, () => void], right?: [string, () => void])}
  <header class="nav"><span>{#if left}<button class="nb" onclick={left[1]}>{left[0]}</button>{/if}</span><b>{t}</b><span>{#if right}<button class="nb blue" onclick={right[1]}>{right[0]}</button>{/if}</span></header>
{/snippet}

<div class="ip1" onfocusin={focusin} onfocusout={focusout}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="view" bind:this={box} use:wheelOn onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={eat} style:height="{view}px">
    <div class="top" class:anim style:transform="translateY({-sy}px)" onpointerdown={(e) => e.stopPropagation()}>
      <div class="ttl">{title(sim.tab)}</div>
      <div class="row">
        <button class="pl" onclick={add} disabled={blank || !sim.page} aria-label={T("Добавить закладку", "Add Bookmark")}><Icon name="plus" size="19px" /></button>
        <div class="ad"><i style:width="{sim.tab?.busy ? sim.tab.progress * 100 : 0}%"></i><button class="u" onclick={open} aria-label={T("Адрес", "Address") + ": " + sim.url}>{blank ? "" : "http://" + sim.url}</button>{#if sim.tab?.busy}<button class="rl" onclick={() => sim.stop()} aria-label={T("Остановить", "Stop")}><Icon name="x" size="15px" /></button>{:else}<button class="rl" onclick={() => sim.reload()} disabled={blank} aria-label={T("Обновить", "Reload")}><Icon name="arrow-clockwise" size="17px" /></button>{/if}</div>
      </div>
    </div>
    <div class="layer" class:anim bind:this={layer} style:transform="translate({-sx}px, {BAR - sy}px) scale({k})"><Viewport {sim} ua="modern" /></div>
    {#if bubble}<div class="bub" style:left="{bubble.x}px" style:top="{Math.max(10, bubble.y - 64)}px">{bubble.url}</div>{/if}
  </div>
  {#if field === "page"}
    <div class="acc"><button class="nb" onclick={() => nextField(-1)} onpointerdown={(e) => e.preventDefault()}>{T("Назад", "Previous")}</button><button class="nb" onclick={() => nextField(1)} onpointerdown={(e) => e.preventDefault()}>{T("Далее", "Next")}</button><button class="nb blue" onclick={() => { blur(); settle(); }}>{T("Готово", "Done")}</button></div>
    <IosKeyboard look="i1" go={T("Найти", "Go")} />
  {/if}
  <footer class="tool">
    <button onclick={() => sim.back()} disabled={!sim.canBack} aria-label={T("Назад", "Back")}><svg viewBox="0 0 30 30" width="28" height="28"><path d="M20 6v18L7 15z" fill="currentColor" /></svg></button>
    <button onclick={() => sim.fwd()} disabled={!sim.canFwd} aria-label={T("Вперёд", "Forward")}><svg viewBox="0 0 30 30" width="28" height="28"><path d="M10 6v18l13-9z" fill="currentColor" /></svg></button>
    <button onclick={() => { mode = "marks"; edit = false; }} aria-label={T("Закладки", "Bookmarks")}><svg viewBox="0 0 34 30" width="33" height="29" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M17 8C13 5 8 5 3 6v17c5-1 10-1 14 2 4-3 9-3 14-2V6c-5-1-10-1-14 2zm0 0v17" /></svg></button>
    <button onclick={() => (mode = "pages")} aria-label={T("Страницы", "Pages") + ": " + sim.tabs.length}><svg viewBox="0 0 32 30" width="31" height="29" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 8V4h19v17h-5" /><rect x="4" y="9" width="19" height="17" /></svg>{#if sim.tabs.length > 1}<em>{sim.tabs.length}</em>{/if}</button>
  </footer>

  {#if mode === "edit"}
    <div class="ed">
      <div class="etop"><div class="ttl">{title(sim.tab)}</div>
        <form onsubmit={(e) => { e.preventDefault(); go(q); }}><label><input bind:this={urlEl} bind:value={q} inputmode="none" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label={T("Адрес", "Address")} />{#if q}<button type="button" class="cl" onclick={() => { q = ""; urlEl?.focus(); }} aria-label={T("Стереть", "Clear")}><Icon name="x" size="11px" /></button>{/if}</label></form>
        <form onsubmit={(e) => { e.preventDefault(); if (find.trim()) go("search.ice/?q=" + encodeURIComponent(find.trim())); }}><label class="se"><Icon name="magnifying-glass" size="16px" /><input bind:this={searchEl} bind:value={find} inputmode="none" autocomplete="off" spellcheck="false" placeholder={T("Ледоруб", "Icepick")} aria-label={T("Поиск", "Search")} /></label><button type="button" class="nb" onclick={() => { blur(); mode = "page"; }}>{T("Отменить", "Cancel")}</button></form>
      </div>
      <div class="list">{#each match as m (m.url)}<button onclick={() => go(m.url)}><b>{m.title}</b><small>http://{m.url}</small></button>{/each}</div>
      {#key field === "search"}<IosKeyboard look="i1" url={field !== "search"} go={field === "search" ? T("Найти", "Search") : T("Перейти", "Go")} />{/key}
    </div>
  {:else if mode === "add"}
    <div class="sheet add">{@render nav(T("Закладка", "Add Bookmark"), [T("Отменить", "Cancel"), () => { blur(); mode = "page"; }], [T("Сохранить", "Save"), save])}
      <div class="pin"><form class="grp" onsubmit={(e) => { e.preventDefault(); save(); }}><input bind:this={nameEl} bind:value={name} inputmode="none" autocomplete="off" spellcheck="false" aria-label={T("Название", "Name")} /><span>http://{sim.url}</span></form></div>
      <IosKeyboard look="i1" go={T("Готово", "Done")} /></div>
  {:else if mode === "marks" || mode === "history"}
    <div class="sheet">
      {#if mode === "marks"}{@render nav(T("Закладки", "Bookmarks"), undefined, [T("Готово", "Done"), () => (mode = "page")])}{:else}{@render nav(T("История", "History"), [T("Закладки", "Bookmarks"), () => { mode = "marks"; edit = false; }], [T("Готово", "Done"), () => (mode = "page")])}{/if}
      <div class="list tall">
        {#if mode === "marks"}<button class="it" onclick={() => { mode = "history"; edit = false; }}><Icon name="clock" size="22px" /><b>{T("История", "History")}</b><Icon name="caret-right" size="14px" /></button>{/if}
        {#each mode === "marks" ? sim.bookmarks : [...sim.visits].reverse() as m (m.url)}
          <div class="rw">{#if edit && mode === "marks"}<button class="del" onclick={() => sim.toggleBookmark(m.url)} aria-label={T("Удалить", "Delete") + ": " + m.title}><i></i></button>{/if}<button class="it" onclick={() => go(m.url)}><Icon name={mode === "marks" ? "book-open" : "globe"} size="21px" /><b>{m.title}</b></button></div>
        {:else}<p>{mode === "marks" ? T("Закладок нет", "No bookmarks") : T("История пуста", "No history")}</p>{/each}
      </div>
      <footer class="tool two">{#if mode === "marks"}<button class="nb" onclick={() => (edit = !edit)} disabled={!sim.bookmarks.length}>{edit ? T("Готово", "Done") : T("Изменить", "Edit")}</button>{:else}<button class="nb" onclick={() => (sim.visits = [])} disabled={!sim.visits.length}>{T("Очистить", "Clear")}</button>{/if}</footer>
    </div>
  {:else if mode === "pages"}
    <div class="pgs">
      <div class="pt"><b>{title(sim.tab)}</b><span>{blank ? "" : "http://" + sim.url}</span></div>
      <div class="deck" use:drag={flick}>
        {#each sim.tabs as t, i (t.id)}
          <div class="pg" class:live={pagesLive} style:transform="translateX({(i - sim.ti) * 236 + pagesX}px) scale({i === sim.ti ? 1 : 0.92})" style:opacity={i === sim.ti ? 1 : 0.65}>
            <button class="pv" use:hold={() => {}} onclick={() => { if (i === sim.ti) mode = "page"; else sim.switchTab(i); }} aria-label={title(t)}><span class="mini layer">{#if t.page}<span class={cls}>{@html t.page.html}</span>{/if}</span></button>
            {#if i === sim.ti}<button class="rx" onclick={() => closePage(i)} aria-label={T("Закрыть страницу", "Close page") + ": " + title(t)}><i></i></button>{/if}
          </div>
        {/each}
      </div>
      <div class="dots">{#if sim.tabs.length > 1}{#each sim.tabs as t, i (t.id)}<button class:on={i === sim.ti} onclick={() => sim.switchTab(i)} aria-label={T("Страница", "Page") + " " + (i + 1)}></button>{/each}{/if}</div>
      <footer class="tool two"><button class="nb" onclick={newPage} disabled={full}>{full ? T("Не больше восьми", "Eight pages at most") : T("Новая страница", "New Page")}</button><button class="nb blue" onclick={() => (mode = "page")}>{T("Готово", "Done")}</button></footer>
    </div>
  {/if}
  {#if sim.dialog}<div class="al"><div role="alertdialog" aria-label={sim.dialog.title ?? sim.dialog.text}><b>{sim.dialog.title ?? "Safari"}</b><p>{sim.dialog.text}</p><button onclick={() => sim.closeDialog(sim.dialog?.buttons?.find((x) => x.primary))}>OK</button></div></div>{/if}
</div>

<style>
  .ip1 { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; color: #000; font: 17px/1.25 Helvetica, "IosArimo", Arial, sans-serif; user-select: none; -webkit-user-select: none; } .ip1 button { font: inherit; color: inherit; cursor: pointer; } .ip1 button:disabled { cursor: default; }
  .view { position: relative; overflow: hidden; touch-action: none; cursor: grab; background: conic-gradient(#e9eaec 25%, #fff 0 50%, #e9eaec 0 75%, #fff 0) 0 0 / 20px 20px; }
  .layer { position: absolute; top: 0; left: 0; width: 980px; transform-origin: 0 0; } .anim { transition: transform .3s ease-out; }
  .layer :global(.vp) { height: auto; overflow: visible; } .layer :global(.pr) { display: block; width: 980px; min-height: 1090px; padding: 22px 0 60px; text-align: left; }
  /* a 2007 page: one column in the middle of a wide window */
  .layer :global(.f-css .site:not(.gc)) { display: block; max-width: none; width: 640px; margin: 0 auto; font-size: 22px; line-height: 1.45; } .layer :global(.f-css .gc) { margin: -22px 0 -60px; padding: 22px 170px 60px; font-size: 22px; min-height: 1090px; } .layer :global(.pr input) { font-size: 20px; } .layer :global(.f-css .wk .infobox) { font-size: 19px; }
  .top { position: absolute; z-index: 2; inset: 0 0 auto; height: 60px; box-sizing: border-box; padding: 4px 6px; background: linear-gradient(#c9d2de, #9aabc0 50%, #8ea1b9 50%, #7d92ad); border-bottom: 1px solid #46566b; cursor: default; } .ttl { height: 17px; padding: 0 40px; text-align: center; font-size: 12px; font-weight: 700; color: #37445a; text-shadow: 0 1px 0 rgba(255, 255, 255, .55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; gap: 6px; } .pl { flex: none; width: 34px; height: 31px; padding: 0; border: 1px solid #40597c; border-radius: 6px; background: linear-gradient(#92a7c4, #6482aa 50%, #50709c 50%, #5c7aa4); color: #fff !important; display: grid; place-items: center; box-shadow: 0 1px 0 rgba(255, 255, 255, .4); } .pl:disabled { opacity: .5; } .ad { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; height: 31px; box-sizing: border-box; border: 1px solid #4d5f78; border-radius: 6px; background: #fff; box-shadow: inset 0 2px 3px rgba(0, 0, 0, .25); overflow: hidden; } .ad i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(#c5dcf8, #8dbbf1 50%, #78aeee 50%, #a5cbf6); transition: width .12s; } .u { position: relative; flex: 1; min-width: 0; height: 100%; padding: 0 0 0 7px; border: 0; background: none; text-align: left; font-size: 15px !important; overflow: hidden; text-overflow: clip; white-space: nowrap; } .rl { position: relative; flex: none; width: 34px; height: 31px; padding: 0; border: 0; background: none; color: #5b6d86 !important; display: grid; place-items: center; } .rl:disabled { opacity: .4; }
  .tool { position: absolute; inset: auto 0 0; height: 44px; display: grid; grid-template-columns: repeat(4, 1fr); background: linear-gradient(#b2bfd0, #889bb3 50%, #8195ae 50%, #6d84a2); border-top: 1px solid #2d3642; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35); color: #fff; box-sizing: border-box; } .tool > button:not(.nb) { position: relative; border: 0; background: none; display: grid; place-items: center; padding: 0; filter: drop-shadow(0 -1px 0 rgba(0, 0, 0, .45)); } .tool > button:disabled:not(.nb) { opacity: .38; } .tool > button:active:not(:disabled):not(.nb) { background: radial-gradient(circle, rgba(255, 255, 255, .7), transparent 60%); } .tool em { position: absolute; left: 50%; top: 50%; margin: -5px 0 0 -10px; width: 16px; text-align: center; font: 700 13px/16px Helvetica, Arial, sans-serif; } .tool.two { display: flex; align-items: center; justify-content: space-between; padding: 0 6px; }
  .nb { min-height: 31px; padding: 0 10px; border: 1px solid #3f5878; border-radius: 6px; background: linear-gradient(#8ba1c0, #5f7da6 50%, #4d6d99 50%, #56749d); color: #fff !important; font-size: 13px !important; font-weight: 700 !important; text-shadow: 0 -1px 0 rgba(0, 0, 0, .45); box-shadow: 0 1px 0 rgba(255, 255, 255, .35); white-space: nowrap; } .nb.blue { border-color: #1d3f86; background: linear-gradient(#88aef0, #3f78dd 50%, #2462d0 50%, #3673dc); } .nb:disabled { opacity: .55; } .nb:active:not(:disabled) { filter: brightness(.75); }
  .nav { flex: none; display: grid; grid-template-columns: minmax(64px, auto) minmax(0, 1fr) minmax(64px, auto); gap: 4px; align-items: center; height: 44px; padding: 0 5px; background: linear-gradient(#b2bfd0, #889bb3 50%, #8195ae 50%, #6d84a2); border-bottom: 1px solid #2d3642; color: #fff; text-align: center; text-shadow: 0 -1px 0 rgba(0, 0, 0, .45); box-sizing: border-box; } .nav b { font-size: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .nav span:first-child { text-align: left; } .nav span:last-child { text-align: right; }
  .ed, .sheet, .pgs { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; background: #fff; } .sheet { animation: up .3s ease-out; } @keyframes up { from { transform: translateY(100%); } } .ed { background: rgba(40, 46, 54, .55); animation: fd .18s; } @keyframes fd { from { opacity: 0; } }
  .etop { flex: none; padding: 4px 6px 7px; background: linear-gradient(#c9d2de, #9aabc0 45%, #7d92ad); border-bottom: 1px solid #46566b; } .etop form { display: flex; gap: 6px; } .etop form + form { margin-top: 7px; } .etop label { flex: 1; min-width: 0; display: flex; align-items: center; height: 31px; box-sizing: border-box; border: 1px solid #4d5f78; border-radius: 6px; background: #fff; box-shadow: inset 0 2px 3px rgba(0, 0, 0, .25); } .etop .se { border-radius: 16px; padding-left: 9px; color: #7d8794; } .etop input { flex: 1; min-width: 0; height: 100%; padding: 0 7px; border: 0; background: none; font: 16px Helvetica, "IosArimo", Arial, sans-serif; color: #000; outline: 0; } .cl { width: 20px; height: 20px; margin-right: 6px; padding: 0; border: 0; border-radius: 50%; background: #9aa4b1; color: #fff !important; display: grid; place-items: center; }
  .list { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; } .ed .list { margin-bottom: 216px; } .ed .list button { display: block; width: 100%; height: 44px; padding: 3px 10px; border: 0; border-bottom: 1px solid #d5d8dc; background: #fff; text-align: left; overflow: hidden; } .list b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .list small { display: block; font-size: 13px; color: #7b828c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .list button:active { background: linear-gradient(#5d9bef, #1a66d6) !important; color: #fff !important; }
  .tall { margin-bottom: 44px; } .rw { display: flex; } .it { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; width: 100%; height: 44px; padding: 0 12px; border: 0; border-bottom: 1px solid #d5d8dc; background: #fff; text-align: left; } .it b { flex: 1; min-width: 0; } .it :global(.ic) { color: #5c7aa4; flex: none; } .del { width: 44px; height: 44px; padding: 0; border: 0; border-bottom: 1px solid #d5d8dc; background: #fff; display: grid; place-items: center; } .del i { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #fff; box-sizing: border-box; background: linear-gradient(90deg, transparent 4px, #fff 4px 14px, transparent 14px) center / 18px 3px no-repeat, linear-gradient(#f26a5c, #c4190f); box-shadow: 0 1px 3px rgba(0, 0, 0, .5); } .list p { text-align: center; color: #7b828c; margin-top: 60px; }
  .pin { flex: 1; padding: 20px 10px; background: repeating-linear-gradient(90deg, #c5ccd4 0 5px, #cbd2d8 5px 7px); } .grp { border: 1px solid #a8abae; border-radius: 10px; background: #fff; overflow: hidden; } .grp input, .grp span { display: block; width: 100%; box-sizing: border-box; height: 44px; padding: 0 12px; border: 0; font: 17px/44px Helvetica, "IosArimo", Arial, sans-serif; color: #000; outline: 0; } .grp span { border-top: 1px solid #c8cacd; color: #7b828c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pgs { background: linear-gradient(#7c8ea4, #4b5a6d 60%, #36424f); color: #fff; text-align: center; overflow: hidden; animation: fd .2s; } .pt { flex: none; height: 52px; padding: 10px 20px 0; text-shadow: 0 -1px 0 rgba(0, 0, 0, .5); } .pt b, .pt span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pt span { font-size: 13px; color: #cfd7e1; } .deck { position: relative; flex: 1; } .pg { position: absolute; left: 50%; top: 8px; width: 208px; height: 270px; margin-left: -104px; transition: transform .3s ease-out, opacity .3s; } .pg.live { transition: none; } .pv { display: block; position: relative; width: 208px; height: 270px; padding: 0; border: 0; background: #fff; overflow: hidden; box-shadow: 0 6px 18px rgba(0, 0, 0, .55); } .mini { display: block; transform: scale(.2122); pointer-events: none; } .mini :global(.pr) { min-height: 1280px; }
  .rx { position: absolute; left: -17px; top: -17px; width: 40px; height: 40px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .rx i { width: 27px; height: 27px; border-radius: 50%; border: 2.5px solid #fff; box-sizing: border-box; background: linear-gradient(45deg, transparent 43%, #fff 43% 57%, transparent 57%), linear-gradient(-45deg, transparent 43%, #fff 43% 57%, transparent 57%), linear-gradient(#f26a5c, #c4190f); background-size: 14px 14px, 14px 14px, 100%; background-position: center; background-repeat: no-repeat; box-shadow: 0 2px 5px rgba(0, 0, 0, .6); } .dots { flex: none; height: 62px; padding-bottom: 44px; display: flex; align-items: center; justify-content: center; } .dots button { width: 18px; height: 26px; padding: 0; border: 0; background: radial-gradient(circle, rgba(255, 255, 255, .4) 3.4px, transparent 4px); } .dots .on { background: radial-gradient(circle, #fff 3.4px, transparent 4px); }
  .acc { position: absolute; left: 0; right: 0; bottom: 216px; z-index: 71; display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 6px; background: linear-gradient(#b2bfd0, #7d92ad); border-top: 1px solid #2d3642; box-sizing: border-box; } .acc .blue { margin-left: auto; }
  .bub { position: absolute; z-index: 3; transform: translateX(-50%); max-width: 280px; padding: 8px 14px; border-radius: 10px; background: linear-gradient(rgba(90, 96, 106, .95), rgba(20, 24, 30, .95) 50%); color: #fff; font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: 0 3px 10px rgba(0, 0, 0, .5); pointer-events: none; }
  .al { position: absolute; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(0, 0, 0, .45); } .al > div { width: 280px; padding: 16px 12px 12px; border-radius: 16px; border: 2px solid #dfe4ec; background: radial-gradient(120% 60% at 50% -10%, rgba(255, 255, 255, .55), transparent 70%), rgba(24, 42, 84, .92); color: #fff; text-align: center; box-shadow: 0 6px 20px rgba(0, 0, 0, .6); } .al p { margin: 8px 0 14px; font-size: 15px; white-space: pre-wrap; } .al button { width: 100%; height: 42px; border: 1px solid #101a33; border-radius: 8px; background: linear-gradient(#a6b3cf, #5a6d99 50%, #45598a 50%, #5c6f9c); color: #fff; font-weight: 700; }
  @media (prefers-reduced-motion: reduce) { .anim, .pg { transition: none; } .sheet, .ed, .pgs { animation: none; } }
</style>
