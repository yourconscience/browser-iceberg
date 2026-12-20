<!--
  The Firefox address bar: shield and padlock, the trimmed address, suggestions from search,
  bookmarks, history and open tabs, search shortcuts (* % ^ @icepick), quick actions, and the
  page buttons on the right (reader, translate, zoom, bookmark star).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { hostOf, isHttp, isWeb, readerable, SITE_FAV } from "../gecko.svelte";
  import { toggleReader, shot, clearHistory, zoomPct } from "../gkmenus";
  import { display } from "$lib/sim.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";

  interface Props { gk: Gk; end?: Snippet; placeholder?: string; shield?: boolean; minimal?: boolean; onsubmit?: () => void;
    /** Where an address goes; by default the current tab. fresh: start empty. */
    nav?: (url: string) => void; fresh?: boolean }
  let { gk, end, placeholder, shield = true, minimal = false, onsubmit, nav, fresh = false }: Props = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const go = (u: string) => (nav ? nav(u) : sim.go(u));
  type Mode = "all" | "search" | "bookmarks" | "tabs" | "history";
  let text = $state("");
  let focus = $state(false);
  let open = $state(false);
  let typed = $state(false);
  let hi = $state(0);
  let mode = $state<Mode>("all");
  let input = $state<HTMLInputElement>();
  let box = $state<HTMLDivElement>();

  const url = $derived(sim.url);
  const blank = $derived(!url || url === "newtab" || ["about:home", "about:blank", "about:privatebrowsing", "about:newtab", "about:logopage", "about:tor"].includes(url.split("#")[0]) || (gk.brand.kind === "tor" && !gk.connected && !url.startsWith("about:")));
  const web = $derived(isWeb(url));
  const host = $derived(hostOf(url));
  const insecure = $derived(web && isHttp(url));
  const full = $derived(blank || fresh ? "" : web ? (gk.pref("browser.urlbar.trimURLs") === false || insecure ? (insecure ? "http://" : "https://") : "") + display(url, true) : url);
  const parts = $derived.by(() => {
    if (!web) return { pre: "", host: full, rest: "" };
    const i = full.indexOf(host);
    const h = gk.hostLabel(host);
    return { pre: full.slice(0, i), host: h.length > 30 ? h.slice(0, 14) + "..." + h.slice(-14) : h, rest: full.slice(i + host.length) };
  });
  const reader = $derived(readerable(sim) && gk.pref("reader.parse-on-load.enabled") !== false);
  const inReader = $derived(!!gk.reader && gk.reader.id === sim.tab?.id);
  const translated = $derived(!!sim.pageLang && sim.pageLang !== sim.lang);
  const MODES = $derived({ search: [T("Ледоруб", "Icepick"), "magnifying-glass"], bookmarks: [T("Закладки", "Bookmarks"), "star"], tabs: [T("Вкладки", "Tabs"), "tabs"], history: [T("История", "History"), "clock-counter-clockwise"] } as Record<Mode, [string, string]>);

  interface Res { icon?: string; fav?: string; title: string; url?: string; note?: string; act: () => void; q?: boolean }
  const results = $derived.by((): Res[] => {
    const q = text.trim();
    if (!open || !typed || (!q && mode === "all")) return [];
    if (!q) {
      if (mode === "tabs") return sim.tabs.map((t, i) => ({ fav: t.h[t.i] ?? "", title: gk.titleOf(t), note: T("Перейти на вкладку", "Switch to Tab"), act: () => sim.switchTab(i) })).slice(0, 8);
      if (mode === "bookmarks") return sim.bookmarks.slice(0, 8).map((b) => ({ fav: b.url, title: b.title, url: b.url, act: () => go(b.url) }));
      if (mode === "history") return [...sim.visits].reverse().slice(0, 8).map((v) => ({ fav: v.url, title: v.title, url: v.url, act: () => go(v.url) }));
      return [];
    }
    if (mode === "search") return [{ icon: "magnifying-glass", title: q, note: T("Искать в Ледорубе", "Search with Icepick"), act: () => search(q) }];
    return gk.suggest(q, mode === "all" ? "all" : mode).map((s): Res => {
      if (s.kind === "search") return { icon: "magnifying-glass", title: s.title, note: T("Искать в Ледорубе", "Search with Icepick"), act: () => search(s.url) };
      if (s.kind === "suggest") return { icon: "magnifying-glass", title: s.title, q: true, act: () => search(s.url) };
      if (s.kind === "visit") return { icon: "globe", title: s.title, note: T("Перейти", "Visit"), act: () => go(s.url) };
      if (s.kind === "tab") return { fav: s.url, title: s.title, url: "", note: T("Перейти на вкладку", "Switch to Tab"), act: () => sim.switchTab(s.i!) };
      return { fav: s.url, title: s.title, url: display(s.url, true), act: () => go(s.url) };
    });
  });
  // Quick actions, matched by their words the way Firefox does.
  const actions = $derived.by(() => {
    const q = text.trim().toLowerCase();
    if (!open || !typed || mode !== "all" || q.length < 3) return [];
    const A: [string, string, string, () => void][] = [
      ["download-simple", T("Загрузки", "View downloads"), "загрузки downloads скачать", () => gk.openAbout("about:downloads")],
      ["puzzle-piece", T("Управление расширениями", "Manage extensions"), "расширения дополнения extensions addons add-ons themes темы", () => gk.openAbout("about:addons")],
      ["gear-six", T("Настройки", "Manage settings"), "настройки параметры settings preferences options", () => gk.openAbout("about:preferences")],
      ["trash", T("Удалить историю", "Clear recent history"), "удалить очистить историю clear history cache cookies delete", () => clearHistory(gk)],
      ["scissors", T("Сделать скриншот", "Take a screenshot"), "скриншот снимок screenshot", () => shot(gk)],
      ["printer", T("Печать", "Print page"), "печать print", () => gk.openPanel("print", null)],
      ["code", T("Исходный код", "View page source"), "исходный код view source", () => isWeb(sim.url) && sim.newTab("view-source:" + sim.url)],
      ...(!gk.brand.alwaysPrivate ? [["mask", T("Приватное окно", "Open private window"), "приватное окно private incognito инкогнито window", () => gk.newWindow(true)] as [string, string, string, () => void]] : []),
    ];
    return A.filter(([, l, k]) => (l.toLowerCase() + " " + k).split(" ").some((w) => w.startsWith(q))).slice(0, 2);
  });
  const tops = $derived.by(() => {
    if (!open || typed || gk.priv || gk.brand.alwaysPrivate) return [];
    const seen = new Set<string>();
    return [...[...sim.visits].reverse().map((v) => [v.url, v.title]), ...sim.bookmarks.map((b) => [b.url, b.title]), ["search.ice/", T("Ледоруб", "Icepick")]].filter(([u]) => !seen.has(hostOf(u)) && SITE_FAV[hostOf(u)] && !!seen.add(hostOf(u))).slice(0, 8) as [string, string][];
  });
  const showPop = $derived(open && (results.length > 0 || tops.length > 0 || actions.length > 0));
  $effect(() => { results; hi = 0; });

  function search(q: string) { go("search.ice/?q=" + encodeURIComponent(q)); }
  function onfocus() {
    focus = true; typed = false;
    text = full;
    queueMicrotask(() => { if (focus) input?.select(); });
  }
  function shut() { open = false; focus = false; mode = "all"; input?.blur(); }
  function onblur(e: FocusEvent) { if (box?.contains(e.relatedTarget as Node)) return; focus = false; open = false; mode = "all"; }
  function run(r: Res) { shut(); r.act(); onsubmit?.(); }
  function submit() {
    const r = results[hi];
    if (typed && r) { run(r); return; }
    const t = text.trim();
    if (!t) return;
    shut();
    if (t !== full) go(t); else sim.reload();
    onsubmit?.();
  }
  function oninput() {
    typed = true; open = true;
    const m = /^(\*|%|\^|\?|@icepick|@ледоруб)\s(.*)$/i.exec(text);
    if (m) { mode = ({ "*": "bookmarks", "%": "tabs", "^": "history" } as Record<string, Mode>)[m[1]] ?? "search"; text = m[2]; }
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); submit(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!open) { open = true; typed = true; } else if (results.length) hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length; }
    else if (e.key === "Backspace" && !text && mode !== "all") mode = "all";
    else if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); if (open) { open = false; text = full; typed = false; } else shut(); }
  }
  // Ctrl+L, menus and the tabs panel ask for focus through the store.
  // svelte-ignore state_referenced_locally
  let last = gk.urlFocus;
  $effect(() => {
    const n = gk.urlFocus;
    if (n === last) return;
    last = n;
    untrack(() => {
      const m = gk.urlMode as Mode | null;
      gk.urlMode = null;
      input?.focus();
      onfocus();
      if (m) { mode = m; text = ""; typed = true; open = true; }
    });
  });
  function pickMode(e: MouseEvent) {
    const items: Item[] = [{ header: T("Искать сейчас в:", "This time search with:") }, ...(["search", "bookmarks", "tabs", "history"] as Mode[]).map((m) => ({ label: MODES[m][0], icon: MODES[m][1], act: () => { gk.urlMode = m; gk.urlFocus++; } })), { sep: true }, { label: T("Настройки поиска", "Search settings"), icon: "gear-six", act: () => gk.openAbout("about:preferences#search") }];
    const r = (e.currentTarget as Element).getBoundingClientRect();
    gk.openMenu({ clientX: r.left, clientY: r.bottom + 4 }, items);
  }
  const mark = (t: string) => { const q = text.trim(); const i = t.toLowerCase().indexOf(q.toLowerCase()); return i < 0 || !q ? [t, "", ""] : [t.slice(0, i), t.slice(i, i + q.length), t.slice(i + q.length)]; };
  const blk = $derived(gk.blocking());
</script>

<div class="gk-url" class:focus class:open={showPop}>
  <div class="gk-url-box" bind:this={box}>
    <div class="gk-url-row">
      {#if mode !== "all"}
        <span class="gk-mode-chip"><GkIcon n={MODES[mode][1]} size="12px" />{MODES[mode][0]}<button class="cx" onclick={() => { mode = "all"; input?.focus(); }} aria-label={T("Убрать режим поиска", "Exit search mode")}><GkIcon n="x" size="10px" /></button></span>
      {:else if blank || focus}
        <button class="gk-ub" onclick={pickMode} onpointerdown={(e) => e.preventDefault()} title={T("Выбрать, где искать", "Switch search engine")} aria-label={T("Выбрать, где искать", "Switch search engine")}><GkIcon n="magnifying-glass" />{#if !minimal}<GkIcon n="caret-down" size="9px" />{/if}</button>
      {:else if web}
        {#if shield && !gk.brand.alwaysPrivate}<button class="gk-ub" data-anchor="etp" onclick={() => gk.openPanel("etp")} title={blk.etpOn ? T("Защита от отслеживания включена", "Tracking protection is on") : T("Защита на этом сайте выключена", "Protections are off for this site")} aria-label={T("Защита от отслеживания", "Tracking protection")}><GkIcon n={blk.etpOn ? "shield-check" : "shield-slash"} class={blk.blocked.length && blk.etpOn ? "acc" : ""} /></button>{/if}
        {#if gk.brand.kind === "tor"}<button class="gk-ub" data-anchor="url-circuit" onclick={() => gk.openPanel("circuit", "url-circuit")} title={T("Цепочка Tor", "Tor circuit")} aria-label={T("Цепочка Tor", "Tor circuit")}><GkIcon n="graph" /></button>{/if}
        <button class="gk-ub" class:label={insecure} data-anchor="identity" onclick={() => gk.openPanel("identity")} title={T("Сведения о сайте", "Site information")} aria-label={T("Сведения о сайте", "Site information")}>
          <GkIcon n={insecure ? "lock-simple-open" : gk.onion[host] ? "onion" : "lock-simple"} class={insecure ? "warn" : ""} />{#if insecure && !minimal}{T("Не защищено", "Not Secure")}{/if}</button>
      {:else}
        <button class="gk-ub label" data-anchor="identity" onclick={() => gk.openPanel("identity")} aria-label={T("Сведения о сайте", "Site information")}>{gk.brand.name}</button>
      {/if}
      <div class="gk-url-in">
        <input bind:this={input} value={focus ? text : full} class:hide={!focus && !!full} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Адресная строка", "Address bar")}
          placeholder={placeholder ?? (mode !== "all" ? T("Введите запрос", "Enter search terms") : T("Искать в Ледорубе или ввести адрес", "Search with Icepick or enter address"))}
          oninput={(e) => { text = e.currentTarget.value; oninput(); if (text !== e.currentTarget.value) e.currentTarget.value = text; }} {onfocus} {onblur} {onkeydown} onpointerdown={() => { if (!focus) open = true; }} />
        {#if !focus && full}<span class="gk-url-show"><span class="scheme">{parts.pre}</span>{parts.host}<span class="rest">{parts.rest}</span></span>{/if}
      </div>
      {#if !focus}
        {#if reader && !minimal}<button class="gk-ub" class:on={inReader} onclick={() => toggleReader(gk)} title={inReader ? T("Закрыть вид для чтения (F9)", "Close Reader View (F9)") : T("Открыть в виде для чтения (F9)", "Enter Reader View (F9)")} aria-label={T("Вид для чтения", "Reader View")}><GkIcon n="article" /></button>{/if}
        {#if gk.brand.translations && gk.pref("browser.translations.enable") !== false && web && !minimal}<button class="gk-ub" class:on={translated} data-anchor="url-translate" onclick={() => gk.openPanel("translate", "url-translate")} title={T("Перевести страницу", "Translate this page")} aria-label={T("Перевести страницу", "Translate this page")}><GkIcon n="translate" />{#if translated}<span class="lng">{sim.pageLang}</span>{/if}</button>{/if}
        {#if sim.zoom !== 1}<button class="gk-ub zoom" onclick={() => sim.setZoom(1)} title={T("Сбросить масштаб", "Reset zoom level")}>{zoomPct(gk)}</button>{/if}
        {@render end?.()}
        {#if web && !minimal}<button class="gk-ub" class:on={sim.isBookmarked()} data-anchor="star" onclick={() => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "star"); }} title={sim.isBookmarked() ? T("Изменить закладку (Ctrl+D)", "Edit this bookmark (Ctrl+D)") : T("Добавить в закладки (Ctrl+D)", "Bookmark this page (Ctrl+D)")} aria-label={T("Закладка", "Bookmark this page")}>{#if sim.isBookmarked()}<svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor"><path d="M234.5 114.4l-45.1 39.4 13.5 58.5a16 16 0 0 1-23.8 17.3L128 198.6l-51.1 31a16 16 0 0 1-23.8-17.3l13.5-58.5-45.1-39.4a16 16 0 0 1 9.1-28.1l59.2-4.8 23.2-55.4a16 16 0 0 1 29.6 0l23.2 55.4 59.2 4.8a16 16 0 0 1 9.1 28.1z"/></svg>{:else}<GkIcon n="star" />{/if}</button>{/if}
      {:else if typed && text.trim()}
        <button class="gk-ub go" onpointerdown={(e) => e.preventDefault()} onclick={submit} aria-label={T("Перейти", "Go")} title={T("Перейти", "Go")}><GkIcon n="arrow-right" /></button>
      {/if}
    </div>
    {#if showPop}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="gk-res" onpointerdown={(e) => e.preventDefault()}>
        {#if tops.length}
          <div class="gk-res-top">{#each tops as [u, t] (u)}<button onclick={() => { shut(); go(u); onsubmit?.(); }}><GkFav {gk} url={u} size={28} /><span>{t}</span></button>{/each}</div>
        {/if}
        {#if actions.length}<div class="gk-res-act">{#each actions as [ic, l, , act] (l)}<button onclick={() => { shut(); act(); }}><GkIcon n={ic} size="14px" />{l}</button>{/each}</div>{/if}
        {#each results as r, i (i)}
          <button class="gk-res-i" class:sel={i === hi} onclick={() => run(r)} onpointerenter={() => (hi = i)}>
            {#if r.fav}<GkFav {gk} url={r.fav} />{:else}<GkIcon n={r.icon ?? "globe"} />{/if}
            <span class="t">{#if r.q}{@const m = mark(r.title)}{m[0]}{m[1]}<b>{m[2]}</b>{:else}{@const m = mark(r.title)}{m[0]}<b>{m[1]}</b>{m[2]}{/if}</span>
            {#if r.url}<span class="u">{r.url}</span>{/if}
            {#if r.note}<span class="a">{r.note}</span>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .gk-url-in { position: relative; flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; }
  .gk-url-in input { position: absolute; inset: 0; width: 100%; }
  .gk-url-in input.hide { color: transparent; caret-color: transparent; }
  .gk-url-show { position: relative; pointer-events: none; }
  .gk-ub :global(.acc) { color: var(--f-accent); }
  .gk-ub :global(.warn) { color: #e22850; }
  .lng { font-size: 10px; font-weight: 700; text-transform: uppercase; }
  .cx { width: 16px; height: 16px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: inherit; display: grid; place-items: center; }
  .gk-res-act { display: flex; gap: 8px; padding: 4px 8px 6px; flex-wrap: wrap; }
  .gk-res-act button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 4px; background: var(--f-hover); }
  .gk-res-act button:hover { background: var(--f-active); }
</style>
