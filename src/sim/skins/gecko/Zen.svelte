<!--
  Zen Browser on macOS: everything lives in the sidebar. Essentials shared by all spaces, each
  space with its pinned tabs, tabs and colour gradient, a floating address bar for new tabs,
  compact mode that hides the sidebar until the pointer reaches the edge, split view and Glance.
-->
<script lang="ts">
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { fly } from "svelte/transition";
  import { display } from "$lib/sim.svelte";
  import { prefs as site } from "$lib/prefs.svelte";
  import { Gk, BRANDS, hostOf, isHttp, isWeb, readerable, type Item } from "./gecko.svelte";
  import { gkKeys, shot, toggleReader, translateItem } from "./gkmenus";
  import { Spaces, EVERYWHERE, type Space } from "./spaces.svelte";
  import "./gecko.css";
  import Dialog from "$sim/parts/Dialog.svelte";
  import GkPanes from "./parts/GkPanes.svelte";
  import GkPanels from "./parts/GkPanels.svelte";
  import GkMenu from "./parts/GkMenu.svelte";
  import GkPhone from "./parts/GkPhone.svelte";
  import GkUrl from "./parts/GkUrl.svelte";
  import GkBm from "./parts/GkBm.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  import GkFav from "./parts/GkFav.svelte";
  import GkSidePanel from "./parts/GkSidePanel.svelte";
  import GkBackWin from "./parts/GkBackWin.svelte";
  import ZnGlance from "./parts/ZnGlance.svelte";
  import ZnTheme, { gradient, PRESETS, type Theme } from "./parts/ZnTheme.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.zen);
  const T = (ru: string, en: string) => gk.t(ru, en);
  interface Pin { id: string; url: string; title: string }
  const pin = (url: string, title: string): Pin => ({ id: "p" + Math.random().toString(36).slice(2, 9), url, title });

  if (!gk.x.ess) gk.x.ess = [pin("wiki.ice/", T("Энциклопедия", "Encyclopedia")), pin("news.ice/", T("Ледовые ведомости", "The Ice Gazette")), pin("search.ice/", T("Ледоруб", "Icepick"))];
  const sp = new Spaces(gk, [
    { id: "s1", name: T("Льдина", "Floe"), icon: "planet", theme: PRESETS[2], pins: [pin("wiki.ice/zen", "Zen Browser"), pin("wiki.ice/tree", T("Древо браузеров", "Browser family tree"))] },
    { id: "s2", name: T("Ретро", "Retro"), icon: "game-controller", theme: PRESETS[4], pins: [pin("penguin.ice/", T("Страничка Пингвина", "Penguin's Home Page")), pin("w3.ice/", "World Wide Web")] },
  ]);
  const ICONS = ["planet", "game-controller", "briefcase", "leaf", "rocket", "star-four", "heart", "lightbulb", "music-notes", "graduation-cap", "fire", "moon-stars"];

  let root = $state<HTMLDivElement>();
  $effect(() => { gk.root = root ?? null; });
  $effect(() => { gk.compact = compact; });
  const cur = $derived(sp.cur);
  const theme = $derived((cur.theme ?? PRESETS[0]) as Theme);
  const dark = $derived(gk.priv || (theme.scheme === "auto" ? gk.dark : theme.scheme === "dark"));
  const bg = $derived(gk.priv ? "linear-gradient(-45deg, #25003e, #4b1a72)" : gradient(theme, dark));
  const hideSide = $derived(!!gk.x.compact && gk.pref("zen.view.compact.hide-tabbar") !== false);
  let peek = $state(false);
  let glance = $state<string | null>(null);
  let floating = $state<null | "new" | "edit">(null);
  let dir = $state(1);

  // ---------- pins and essentials: an entry that may or may not have a live tab ----------
  let bound = $state<Record<string, number>>({});
  const tabOf = (p: Pin) => sim.tabs.find((t) => t.id === bound[p.id]);
  const pinOf = (t: Tab) => [...(gk.x.ess as Pin[]), ...sp.list.flatMap((s) => s.pins as Pin[])].find((p) => bound[p.id] === t.id);
  const urlOf = (t: Tab) => t.h[t.i] ?? "";
  const tabs = $derived(sim.tabs.filter((t) => sp.show(t.id) && !pinOf(t)));
  const isEss = (p: Pin) => (gk.x.ess as Pin[]).some((x) => x.id === p.id);
  function openPin(p: Pin) {
    const t = tabOf(p);
    if (t) sp.focus(t); else bound[p.id] = sp.open(p.url, isEss(p) ? EVERYWHERE : cur.id).id;
    peek = false;
  }
  function unload(p: Pin) { const t = tabOf(p); delete bound[p.id]; if (t) gk.closeTab(sim.tabs.indexOf(t)); }
  function dropPin(p: Pin) {
    gk.x.ess = (gk.x.ess as Pin[]).filter((x) => x.id !== p.id);
    for (const s of sp.list) s.pins = (s.pins as Pin[]).filter((x) => x.id !== p.id);
    gk.saveX();
  }
  function unpin(p: Pin) { const t = tabOf(p); dropPin(p); if (t) sp.own[t.id] = cur.id; delete bound[p.id]; }
  function addPin(t: Tab | null, to: "ess" | "space", from?: Pin) {
    const p = from ?? pin(urlOf(t!), t!.title);
    if (to === "ess" && (gk.x.ess as Pin[]).length >= 12) { gk.say(T("В Essentials не больше 12 сайтов.", "Essentials hold up to 12 sites.")); return; }
    if (from) dropPin(from);
    if (to === "ess") gk.x.ess = [...gk.x.ess, p]; else cur.pins = [...cur.pins, p];
    const live = t ?? tabOf(p);
    if (live) { bound[p.id] = live.id; sp.own[live.id] = to === "ess" ? EVERYWHERE : cur.id; }
    gk.saveX();
  }

  function pinMenu(p: Pin): Item[] {
    const t = tabOf(p), ess = isEss(p);
    return [
      { label: t ? T("Выгрузить вкладку", "Unload tab") : T("Открыть", "Open"), act: () => (t ? unload(p) : openPin(p)) },
      { label: T("Вернуть закреплённый адрес", "Reset pinned tab"), disabled: !t || urlOf(t) === p.url, act: () => { if (t) { sp.focus(t); sim.go(p.url); } } },
      { label: T("Запомнить текущий адрес", "Replace pinned URL with current"), disabled: !t || urlOf(t) === p.url, act: () => { if (t) { p.url = urlOf(t); p.title = t.title; gk.saveX(); } } },
      { sep: true },
      { label: ess ? T("Убрать из Essentials", "Remove from Essentials") : T("Добавить в Essentials", "Add to Essentials"), act: () => addPin(null, ess ? "space" : "ess", p) },
      { label: T("Переименовать...", "Change label..."), act: () => sim.prompt(T("Название", "Label"), p.title, (v) => { if (v.trim()) { p.title = v.trim(); gk.saveX(); } }, { title: T("Закреплённая вкладка", "Pinned tab") }) },
      { label: T("Открепить", "Unpin tab"), act: () => unpin(p) },
      { sep: true },
      { label: T("Открыть рядом", "Open in split view"), disabled: !t || t === sim.tab || !!gk.splitOf(t.id), act: () => t && gk.splitWith(t.id) },
    ];
  }
  function tabMenu(t: Tab): Item[] {
    const i = sim.tabs.indexOf(t), s = gk.splitOf(t.id), others = sp.list.filter((x) => x.id !== cur.id);
    return [
      { label: T("Добавить в Essentials", "Add to Essentials"), disabled: !isWeb(urlOf(t)), act: () => addPin(t, "ess") },
      { label: T("Закрепить вкладку", "Pin tab"), disabled: !isWeb(urlOf(t)), act: () => addPin(t, "space") },
      { label: T("Перенести в пространство", "Move to space"), sub: [...others.map((x) => ({ label: x.name, icon: x.icon, act: () => sp.moveTab(t, x.id) })), { label: T("Новое пространство...", "New space..."), icon: "plus", act: () => newSpace(t) }] },
      { sep: true },
      ...(s ? [{ label: T("Разделить вкладки", "Unsplit tabs"), act: () => (gk.splits = gk.splits.filter((x) => x.id !== s.id)) }] : t === sim.tab ? [{ label: T("Разделить экран", "Split view with new tab"), act: () => gk.splitNew() }] : [{ label: T("Открыть рядом с текущей", "Split with current tab"), act: () => gk.splitWith(t.id) }]),
      { label: T("Обновить вкладку", "Reload tab"), key: "⌘R", act: () => { sp.focus(t); sim.reload(); } },
      { label: t.muted ? T("Включить звук", "Unmute tab") : T("Отключить звук", "Mute tab"), act: () => (t.muted = !t.muted) },
      { label: T("Дублировать вкладку", "Duplicate tab"), act: () => sim.duplicateTab(i) },
      { sep: true },
      { label: T("Закрыть другие вкладки", "Close other tabs"), disabled: tabs.length < 2, act: () => gk.closeTabs(tabs.filter((x) => x !== t).map((x) => x.id)) },
      { label: T("Вернуть закрытую вкладку", "Reopen closed tab"), key: "⇧⌘T", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
      { label: T("Закрыть вкладку", "Close tab"), key: "⌘W", act: () => gk.closeTab(i) },
    ];
  }

  // ---------- spaces ----------
  function go(id: string) { dir = sp.list.findIndex((s) => s.id === id) > sp.list.findIndex((s) => s.id === cur.id) ? 1 : -1; sp.go(id); }
  function newSpace(t?: Tab) {
    sim.prompt(T("Название пространства", "Space name"), "", (v) => {
      const n = sp.list.length;
      dir = 1;
      const s = { name: v.trim() || T("Новое пространство", "New space"), icon: ICONS[n % ICONS.length], theme: PRESETS[1 + (n % (PRESETS.length - 1))], pins: [] };
      if (t) { sp.moveTab(t, "moving"); const made = sp.add(s); const blank = sim.tab; sp.own[t.id] = made.id; sp.focus(t); if (blank !== t && sim.tabs.includes(blank)) sim.closeTab(sim.tabs.indexOf(blank)); } else sp.add(s);
    }, { title: T("Новое пространство", "Create a space") });
  }
  function spaceMenu(e: MouseEvent, s: Space) {
    gk.openMenu(e, [
      { label: T("Изменить тему...", "Edit theme..."), icon: "palette", act: () => { go(s.id); gk.openPanel("zn-theme", "zn-space"); } },
      { label: T("Переименовать...", "Rename space..."), icon: "pencil-simple", act: () => sim.prompt(T("Название", "Name"), s.name, (v) => { if (v.trim()) { s.name = v.trim(); gk.saveX(); } }, { title: T("Пространство", "Space") }) },
      { label: T("Значок", "Change icon"), sub: ICONS.map((ic) => ({ label: ic.replace("-", " "), icon: ic, act: () => { s.icon = ic; gk.saveX(); } })) },
      { sep: true },
      { label: T("Новое пространство...", "Create space..."), icon: "plus", act: () => newSpace() },
      { label: T("Удалить пространство", "Delete space"), icon: "trash", disabled: sp.list.length < 2, act: () => sim.confirm(T(`Удалить «${s.name}» и его вкладки?`, `Delete “${s.name}” and its tabs?`), () => sp.remove(s.id), { title: T("Удаление пространства", "Delete space"), icon: "question" }) },
    ]);
  }
  let wheel = 0;
  function onwheel(e: WheelEvent) { if (Math.abs(e.deltaX) < 25 || Math.abs(e.deltaY) > Math.abs(e.deltaX) || Date.now() - wheel < 500) return; wheel = Date.now(); dir = e.deltaX > 0 ? 1 : -1; sp.step(dir as 1 | -1); }

  // ---------- floating address bar, compact mode ----------
  gk.newTabHook = () => { floating = "new"; focusUrl(); };
  function focusUrl() { gk.urlMode = null; queueMicrotask(() => setTimeout(() => gk.urlFocus++, 0)); }
  let lastFocus = gk.urlFocus;
  $effect(() => { if (gk.urlFocus !== lastFocus) { lastFocus = gk.urlFocus; if (!floating && !compact) { const m = gk.urlMode; floating = "edit"; queueMicrotask(() => setTimeout(() => { gk.urlMode = m; gk.urlFocus++; }, 0)); } } });
  function nav(u: string) { if (floating === "new" && sim.url !== "newtab") sp.open(u); else sim.go(u); floating = null; }
  function toggleCompact() { gk.setX("compact", !gk.x.compact); peek = false; if (gk.x.compact) gk.say(T("Компактный режим: подведите указатель к краю окна, чтобы увидеть панель.", "Compact mode: move the pointer to the window edge to see the sidebar.")); }

  // svelte-ignore state_referenced_locally
  sim.onKey = gkKeys(gk, (e) => {
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === "Escape") { if (glance) { glance = null; return true; } if (floating) { floating = null; return true; } return false; }
    if (c && e.altKey && e.code === "KeyC") { toggleCompact(); return true; }
    if (c && e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { dir = e.key === "ArrowRight" ? 1 : -1; sp.step(dir as 1 | -1); return true; }
    if (e.ctrlKey && /^[1-9]$/.test(k) && sp.list[+k - 1]) { go(sp.list[+k - 1].id); return true; }
    if (c && k === "t" && !e.shiftKey) { gk.newTab(); return true; }
    return false;
  });
  const onlink = (e: MouseEvent, href: string) => { if (!e.altKey || !gk.pref("zen.glance.enabled")) return false; glance = href; return true; };
  const menuExtra = (link: string | null): Item[] => (link && !/^https?:/.test(link) && gk.pref("zen.glance.enabled") ? [{ label: T("Открыть ссылку в Glance", "Open link in Glance"), act: () => (glance = link) }] : []);
  function siteMenu(e: MouseEvent) {
    const tr = translateItem(gk), w = isWeb(sim.url);
    const r = (e.currentTarget as Element).getBoundingClientRect();
    gk.openMenu({ clientX: r.left, clientY: r.bottom + 4 }, [
      { label: sim.isBookmarked() ? T("Изменить закладку", "Edit bookmark") : T("Добавить в закладки", "Bookmark this page"), icon: "star", disabled: !w, act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); gk.openPanel("bookmark", "zn-url"); } },
      { label: T("Вид для чтения", "Reader View"), icon: "article", disabled: !readerable(sim), act: () => toggleReader(gk) },
      ...(tr ? [{ ...tr, act: () => gk.openPanel("translate", "zn-url") }] : []),
      { label: T("Скриншот", "Screenshot"), icon: "scissors", disabled: !w, act: () => shot(gk) },
      { label: T("Защита от отслеживания", "Tracking protection"), icon: "shield-check", disabled: !w, act: () => gk.openPanel("etp", "zn-url") },
      { sep: true },
      { label: T("Расширения", "Extensions"), icon: "puzzle-piece", act: () => gk.openPanel("extensions", "zn-url") },
    ]);
  }

  // ---------- drag tabs between the sections ----------
  let over = $state("");
  const dragT = (e: DragEvent, v: string) => e.dataTransfer?.setData("zn/item", v);
  const allow = (e: DragEvent, z: string) => { if (e.dataTransfer?.types.includes("zn/item")) { e.preventDefault(); over = z; } };
  function drop(e: DragEvent, to: "ess" | "space" | "tabs", before?: Tab) {
    const v = e.dataTransfer?.getData("zn/item") ?? "";
    over = "";
    if (!v) return;
    e.preventDefault();
    const p = v[0] === "p" ? [...(gk.x.ess as Pin[]), ...(cur.pins as Pin[])].find((x) => x.id === v) : undefined;
    const t = p ? undefined : sim.tabs.find((x) => x.id === +v);
    if (to === "tabs") { if (p) unpin(p); else if (t && before && t !== before) sim.moveTab(sim.tabs.indexOf(t), sim.tabs.indexOf(before)); return; }
    if (p) { if (isEss(p) !== (to === "ess")) addPin(null, to, p); } else if (t && isWeb(urlOf(t))) addPin(t, to);
  }
  const vis = $derived(gk.pref<string>("browser.toolbars.bookmarks.visibility"));
  const win = (what: string) => (what === "full" ? gk.setFull(!gk.fullscreen) : gk.minimize());
  const label = $derived(isWeb(sim.url) ? display(gk.hostLabel(hostOf(sim.url)), true) : sim.url === "newtab" ? "" : sim.url);
</script>

{#snippet row(url: string, title: string, t: Tab | undefined, act: () => void, menu: () => Item[], key: string, close: (() => void) | null, reset: (() => void) | null)}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="zt" class:on={!!t && t === sim.tab} class:off={!t} role="tab" tabindex="0" aria-selected={!!t && t === sim.tab} {title} draggable="true" ondragstart={(e) => dragT(e, key)}
    onclick={act} onkeydown={(e) => { if (e.key === "Enter") act(); }} onauxclick={(e) => { if (e.button === 1 && close) { e.preventDefault(); close(); } }} oncontextmenu={(e) => { e.stopPropagation(); gk.openMenu(e, menu()); }}>
    <GkFav {gk} url={t ? urlOf(t) : url} busy={t?.busy} />
    {#if t?.muted}<button class="zx sn" onclick={(e) => { e.stopPropagation(); t.muted = false; }} aria-label={T("Включить звук", "Unmute tab")}><GkIcon n="speaker-slash" size="13px" /></button>{/if}
    <span class="tt">{title}</span>
    {#if t && gk.splitOf(t.id)}<GkIcon n="split" size="12px" />{/if}
    {#if reset}<button class="zx" onclick={(e) => { e.stopPropagation(); reset(); }} title={T("Вернуть закреплённый адрес", "Back to pinned URL")} aria-label={T("Вернуть закреплённый адрес", "Back to pinned URL")}><GkIcon n="arrow-u-up-left" size="12px" /></button>{/if}
    {#if close}<button class="zx" onclick={(e) => { e.stopPropagation(); close(); }} title={key[0] === "p" ? T("Выгрузить вкладку", "Unload tab") : T("Закрыть вкладку", "Close tab")} aria-label={key[0] === "p" ? T("Выгрузить вкладку", "Unload tab") : T("Закрыть вкладку", "Close tab")}><GkIcon n={key[0] === "p" ? "minus" : "x"} size="11px" /></button>{/if}
  </div>
{/snippet}

{#snippet side()}
  <aside class="zs" {onwheel} oncontextmenu={(e) => spaceMenu(e, cur)}>
    <div class="top">
      <div class="lt" role="group" aria-label={T("Окно", "Window")}>
        <button class="r" onclick={() => gk.closeWindow()} aria-label={T("Закрыть", "Close")}><svg viewBox="0 0 10 10"><path d="M3 3l4 4M7 3l-4 4" /></svg></button>
        <button class="y" onclick={() => win("min")} aria-label={T("Свернуть", "Minimize")}><svg viewBox="0 0 10 10"><path d="M2.5 5h5" /></svg></button>
        <button class="g" onclick={() => win("full")} aria-label={T("Во весь экран", "Full Screen")}><svg viewBox="0 0 10 10"><path d="M5 2.5v5M2.5 5h5" /></svg></button>
      </div>
      <span class="sp"></span>
      <button class="gk-tb" class:on={!!gk.x.compact} onclick={toggleCompact} title={T("Компактный режим", "Toggle compact mode")} aria-label={T("Компактный режим", "Toggle compact mode")}><GkIcon n="compact" /></button>
      <button class="gk-tb" disabled={!sim.canBack} onclick={() => sim.back()} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" /></button>
      <button class="gk-tb" disabled={!sim.canFwd} onclick={() => sim.fwd()} aria-label={T("Вперёд", "Forward")}><GkIcon n="arrow-right" /></button>
      <button class="gk-tb" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? T("Остановить", "Stop") : T("Обновить", "Reload")}><GkIcon n={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button>
    </div>
    <div class="ub" data-anchor="zn-url">
      {#if isWeb(sim.url)}<button class="ui" data-anchor="identity" onclick={() => gk.openPanel("identity")} aria-label={T("Сведения о сайте", "Site information")}><GkIcon n={isHttp(sim.url) ? "lock-simple-open" : "lock-simple"} size="14px" /></button>{/if}
      <button class="uh" onclick={() => { floating = "edit"; focusUrl(); }} title={label}>{#if label}{label}{:else}<GkIcon n="magnifying-glass" size="14px" /> {T("Поиск...", "Search...")}{/if}</button>
      {#if isWeb(sim.url)}<button class="ui" onclick={() => { navigator.clipboard?.writeText("https://" + sim.url).catch(() => {}); gk.say(T("Ссылка скопирована", "Copied current URL!")); }} title={T("Скопировать ссылку", "Copy URL")} aria-label={T("Скопировать ссылку", "Copy URL")}><GkIcon n="link" size="14px" /></button>
        {#if sim.zoom !== 1}<button class="ui zm" onclick={() => sim.setZoom(1)}>{Math.round(sim.zoom * 100)}%</button>{/if}{/if}
      <button class="ui" onclick={siteMenu} aria-label={T("Управление сайтом", "Site controls")}><GkIcon n="sliders-horizontal" size="14px" /></button>
    </div>
    <div class="es" class:over={over === "ess"} role="group" aria-label="Essentials" ondragover={(e) => allow(e, "ess")} ondragleave={() => (over = "")} ondrop={(e) => drop(e, "ess")}>
      {#each gk.x.ess as p (p.id)}
        {@const t = tabOf(p)}
        <button class="eb" class:on={!!t && t === sim.tab} class:off={!t} draggable="true" ondragstart={(e) => dragT(e, p.id)} onclick={() => openPin(p)} oncontextmenu={(e) => { e.stopPropagation(); gk.openMenu(e, pinMenu(p)); }} title={p.title} aria-label={p.title}><GkFav {gk} url={t ? urlOf(t) : p.url} busy={t?.busy} size={20} /></button>
      {:else}<p class="hint">{T("Перетащите сюда вкладки, нужные во всех пространствах.", "Drag tabs here to keep them in every space.")}</p>{/each}
    </div>
    {#key cur.id}
      <div class="sc" in:fly={{ x: 60 * dir, duration: site.reducedMotion ? 0 : 200 }}>
        <div class="sh" role="presentation" ondragover={(e) => allow(e, "space")} ondragleave={() => (over = "")} ondrop={(e) => drop(e, "space")} class:over={over === "space"}><button class="sn0" data-anchor="zn-space" onclick={(e) => spaceMenu(e, cur)}><GkIcon n={cur.icon} size="15px" /><b>{cur.name}</b></button><button class="gk-tb" onclick={() => gk.openPanel("zn-theme", "zn-space")} title={T("Тема пространства", "Space theme")} aria-label={T("Тема пространства", "Space theme")}><GkIcon n="palette" size="15px" /></button></div>
        <div class="ls" role="tablist">
          {#each cur.pins as p (p.id)}
            {@const t = tabOf(p)}
            {@render row(p.url, p.title, t, () => openPin(p), () => pinMenu(p), p.id, t ? () => unload(p) : null, t && urlOf(t) !== p.url ? () => { sp.focus(t); sim.go(p.url); } : null)}
          {/each}
          <div class="sep"><i></i>{#if tabs.length > 1 || (tabs.length === 1 && urlOf(tabs[0]) !== "newtab")}<button onclick={() => { const ids = tabs.map((t) => t.id); sp.open("newtab"); gk.closeTabs(ids); }} title={T("Закрыть незакреплённые вкладки", "Close all unpinned tabs")}><GkIcon n="arrow-down" size="11px" />{T("Очистить", "Clear")}</button>{/if}</div>
          <button class="zt nt" onclick={() => gk.newTab()}><GkIcon n="plus" /><span class="tt">{T("Новая вкладка", "New Tab")}</span></button>
          {#each tabs as t (t.id)}
            <div role="presentation" class="dz" class:over={over === "t" + t.id} ondragover={(e) => allow(e, "t" + t.id)} ondragleave={() => (over = "")} ondrop={(e) => drop(e, "tabs", t)}>{@render row(urlOf(t), gk.titleOf(t), t, () => { sp.focus(t); peek = false; }, () => tabMenu(t), String(t.id), () => gk.closeTab(sim.tabs.indexOf(t)), null)}</div>
          {/each}
        </div>
      </div>
    {/key}
    <div class="bt">
      <button class="gk-tb" data-anchor="appmenu" class:open={gk.panel?.id === "appmenu"} onclick={() => gk.openPanel("appmenu")} title={T("Меню", "Open application menu")} aria-label={T("Открыть меню приложения", "Open application menu")}><GkIcon n="list" /></button>
      <div class="sw" role="tablist" aria-label={T("Пространства", "Spaces")}>{#each sp.list as s (s.id)}<button role="tab" aria-selected={s.id === cur.id} class:on={s.id === cur.id} onclick={() => go(s.id)} oncontextmenu={(e) => { e.stopPropagation(); spaceMenu(e, s); }} title={s.name} aria-label={s.name}>{#if sp.list.length > 7 && s.id !== cur.id}<i></i>{:else}<GkIcon n={s.icon} size="15px" />{/if}</button>{/each}</div>
      <button class="gk-tb" onclick={(e) => { const r = e.currentTarget.getBoundingClientRect(); gk.openMenu({ clientX: r.left, clientY: r.top - 4 }, [{ label: T("Новая вкладка", "New tab"), icon: "plus", key: "⌘T", act: () => gk.newTab() }, { label: T("Новое пространство...", "New space..."), icon: "stack", act: () => newSpace() }, { label: T("Разделить экран", "New split view"), icon: "split", disabled: (gk.split?.ids.length ?? 0) >= 4, act: () => gk.splitNew() }]); }} title={T("Создать", "Create new")} aria-label={T("Создать", "Create new")}><GkIcon n="plus" /></button>
    </div>
  </aside>
{/snippet}

<div class="gk gk-proton os-mac kind-zen zen" class:dark class:priv={gk.priv} class:compact bind:this={root} style:--zbg={bg} style:color-scheme={dark ? "dark" : "light"}>
  {#if compact}
    <GkPhone {gk} {menuExtra} {onlink} show={(id) => sp.show(id) || sp.own[id] === EVERYWHERE}>
      {#snippet trayTop()}<div class="mz">{#each sp.list as s (s.id)}<button class:on={s.id === cur.id} onclick={() => go(s.id)}><GkIcon n={s.icon} size="16px" />{s.name}</button>{/each}<button onclick={() => newSpace()} aria-label={T("Новое пространство", "New space")}><GkIcon n="plus" size="16px" /></button></div>{/snippet}
    </GkPhone>
    <ZnGlance {gk} bind:url={glance} onopen={(u) => sp.open(u)} onsplit={() => {}} />
  {:else}
    {#each gk.wins as w, k (w.id)}<GkBackWin {gk} {w} {k} />{/each}
    <div class="gk-win zw" class:restored={gk.cascade > 0 || !gk.maximized} class:min={gk.minimized} class:rt={!!gk.x.right} class:full={gk.fullscreen} style:left={gk.cascade ? gk.cascade * 26 + "px" : gk.maximized ? null : "6%"} style:top={gk.cascade ? gk.cascade * 30 + "px" : gk.maximized ? null : "5%"} style:right={gk.cascade || gk.maximized ? null : "8%"} style:bottom={gk.cascade || gk.maximized ? null : "7%"}>
      {#if theme.tex}<div class="grain" style:opacity={theme.tex / 260}></div>{/if}
      {#if !hideSide}{@render side()}{:else}
        <button class="edge" onpointerenter={() => (peek = true)} onclick={() => (peek = !peek)} aria-label={T("Показать боковую панель", "Show sidebar")}></button>
        <div class="fl" class:show={peek} inert={!peek} role="presentation" onpointerleave={() => { if (!gk.menu && !gk.panel) peek = false; }}>{@render side()}</div>
      {/if}
      {#if gk.sidebar}<div class="zp"><GkSidePanel {gk} width={280} /></div>{/if}
      <div class="zc" class:nopad={gk.fullscreen}>
        {#if vis === "always" || (vis === "newtab" && sim.url === "newtab")}<div class="zb"><GkBm {gk} /></div>{/if}
        <div class="zv"><GkPanes {gk} {menuExtra} {onlink} /><ZnGlance {gk} bind:url={glance} onopen={(u) => sp.open(u)} onsplit={(u) => gk.splitNew(4, u)} /></div>
        {#if sim.status}<div class="lk">{sim.status}</div>{/if}
      </div>
      {#if floating}
        <div class="fb" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) floating = null; }}><div class="fu"><GkUrl {gk} minimal shield={false} {nav} fresh={floating === "new"} placeholder={T("Искать в Ледорубе или ввести адрес", "Search with Icepick or enter address")} onsubmit={() => (floating = null)} /></div></div>
      {/if}
    </div>
  {/if}
  <GkPanels {gk}>
    {#snippet extra(id)}{#if id === "zn-theme"}<ZnTheme {gk} {theme} {dark} onchange={(t) => { cur.theme = t; gk.saveX(); }} />{/if}{/snippet}
  </GkPanels>
  <GkMenu {gk} />
  {#if gk.toast}<div class="gk-toast" role="status">{gk.toast}</div>{/if}
  <Dialog {sim} title="Zen" />
</div>

<style>
  .zen { --f-accent: #5b6ee1; --f-accent-soft: rgba(91, 110, 225, .18); --f-frame: transparent; background: var(--zbg); } .zen.dark { --f-accent: #a9b6ff; --f-accent-soft: rgba(169, 182, 255, .18); --f-frame: transparent; }
  .zw { flex-direction: row; background: var(--zbg); color: var(--f-ink); } .zw.rt { flex-direction: row-reverse; }
  .grain { position: absolute; inset: 0; pointer-events: none; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.4 -.3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"); mix-blend-mode: overlay; }
  .zs { position: relative; width: 246px; flex: none; display: flex; flex-direction: column; gap: 8px; padding: 8px 4px 6px 8px; min-height: 0; --zh: color-mix(in srgb, var(--f-ink) 9%, transparent); --zo: color-mix(in srgb, #fff 72%, transparent); } .dark .zs { --zo: rgba(255, 255, 255, .15); } .rt .zs { padding: 8px 8px 6px 4px; }
  .top { display: flex; align-items: center; height: 28px; } .sp { flex: 1; } .zs .gk-tb { width: 28px; height: 28px; border-radius: 7px; } .zs .gk-tb:hover:not(:disabled) { background: var(--zh); }
  .lt { display: flex; gap: 8px; padding: 0 6px; } .lt button { width: 12px; height: 12px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .2); } .lt .r { background: #ff5f57; } .lt .y { background: #febc2e; } .lt .g { background: #28c840; } .lt svg { width: 8px; height: 8px; stroke: rgba(0, 0, 0, .6); stroke-width: 1.4; fill: none; opacity: 0; } .lt:hover svg { opacity: 1; }
  .ub { display: flex; align-items: center; height: 38px; padding: 0 5px; border-radius: 9px; background: var(--zh); } .uh { flex: 1; min-width: 0; height: 28px; display: flex; align-items: center; gap: 6px; padding: 0 5px; border: 0; background: transparent; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: text; } .ui { flex: none; min-width: 26px; height: 26px; padding: 0; border: 0; border-radius: 6px; background: transparent; display: grid; place-items: center; opacity: .75; } .ui:hover { background: var(--zh); opacity: 1; } .zm { font-size: 11px; padding: 0 4px; }
  .es { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; border-radius: 10px; } .eb { height: 44px; border: 0; border-radius: 9px; background: var(--zh); display: grid; place-items: center; } .eb:hover { background: color-mix(in srgb, var(--f-ink) 15%, transparent); } .eb.on { background: var(--zo); box-shadow: 0 1px 4px rgba(0, 0, 0, .18); } .eb.off { opacity: .72; } .hint { grid-column: 1 / -1; margin: 0; padding: 10px; border: 1px dashed color-mix(in srgb, var(--f-ink) 30%, transparent); border-radius: 9px; text-align: center; opacity: .75; } .over { outline: 2px solid var(--f-accent); }
  .sc { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 2px; } .sh { display: flex; align-items: center; border-radius: 7px; } .sn0 { flex: 1; min-width: 0; height: 30px; display: flex; align-items: center; gap: 8px; padding: 0 10px; border: 0; border-radius: 7px; background: transparent; text-align: left; opacity: .85; } .sn0:hover { background: var(--zh); } .sn0 b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ls { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 2px; scrollbar-width: none; } .zt { flex: none; width: 100%; height: 36px; display: flex; align-items: center; gap: 9px; padding: 0 6px 0 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; text-align: left; cursor: default; } .zt:hover { background: var(--zh); } .zt.on { background: var(--zo); box-shadow: 0 1px 4px rgba(0, 0, 0, .16); } .zt.off { opacity: .68; } .tt { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .nt { opacity: .75; }
  .zx { flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: transparent; display: grid; place-items: center; opacity: 0; } .zt:hover .zx, .zt.on .zx, .zx.sn, .zx:focus-visible { opacity: .8; } .zx:hover { background: var(--zh); } .dz.over { outline: 0; box-shadow: 0 -2px 0 var(--f-accent); }
  .sep { display: flex; align-items: center; gap: 6px; height: 18px; padding: 0 8px; } .sep i { flex: 1; height: 1px; background: color-mix(in srgb, var(--f-ink) 18%, transparent); } .sep button { display: inline-flex; align-items: center; gap: 3px; border: 0; background: transparent; padding: 0 2px; font-size: 11px; opacity: .65; } .sep button:hover { opacity: 1; }
  .bt { display: flex; align-items: center; gap: 4px; } .sw { flex: 1; min-width: 0; display: flex; justify-content: center; gap: 2px; } .sw button { width: 28px; height: 28px; padding: 0; border: 0; border-radius: 7px; background: transparent; display: grid; place-items: center; opacity: .5; } .sw button:hover { background: var(--zh); } .sw button.on { opacity: 1; background: var(--zh); } .sw i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .zc { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 8px; } .zc.nopad { padding: 0; } .zv { position: relative; flex: 1; min-height: 0; display: flex; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 12px rgba(0, 0, 0, .22); } .nopad .zv { border-radius: 0; } .zv :global(.panes) { padding: 2px; gap: 0; background: var(--zbg); } .zb { margin-bottom: 8px; border-radius: 8px; overflow: hidden; }
  .lk { position: absolute; left: 14px; bottom: 14px; max-width: 60%; padding: 4px 10px; border-radius: 7px; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: 0 2px 8px rgba(0, 0, 0, .25); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .zp { display: flex; margin: 8px 0 8px 4px; border-radius: 10px; overflow: hidden; }
  .edge { position: absolute; left: 0; top: 0; bottom: 0; width: 10px; padding: 0; border: 0; background: transparent; z-index: 20; } .edge::after { content: ""; position: absolute; left: 2px; top: 44%; height: 12%; width: 4px; border-radius: 2px; background: var(--f-ink); opacity: .28; } .rt .edge { left: auto; right: 0; }
  .fl { position: absolute; left: 6px; top: 6px; bottom: 6px; z-index: 30; display: flex; border-radius: 12px; background: var(--zbg); box-shadow: 0 12px 40px rgba(0, 0, 0, .4), 0 0 0 1px color-mix(in srgb, var(--f-ink) 14%, transparent); transform: translateX(calc(-100% - 14px)); transition: transform .2s cubic-bezier(.2, .9, .3, 1); } .fl.show { transform: none; } .rt .fl { left: auto; right: 6px; transform: translateX(calc(100% + 14px)); } .rt .fl.show { transform: none; }
  .fb { position: absolute; inset: 0; z-index: 45; display: flex; justify-content: center; align-items: flex-start; padding: 17vh 20px 0; background: rgba(0, 0, 0, .12); } .fu { width: min(640px, 100%); --tb: 46px; font-size: 15px; } .fu :global(.gk-url) { height: 46px; } .fu :global(.gk-url-box) { border-radius: 14px; background: var(--f-panel); box-shadow: 0 24px 70px rgba(0, 0, 0, .4), 0 0 0 1px var(--f-panel-line); outline: 0; } .fu :global(.gk-url-row) { padding: 0 8px; outline: 0 !important; } .fu :global(.gk-res-i) { height: 38px; border-radius: 8px; }
  .mz { display: flex; gap: 6px; padding: 0 12px 8px; overflow-x: auto; flex: none; } .mz button { flex: none; min-height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 0 14px; border: 0; border-radius: 20px; background: var(--f-hover); } .mz button.on { background: var(--f-accent); color: var(--f-accent-ink); }
  .zen.compact :global(.gk-m-top), .zen.compact :global(.gk-m-bot), .zen.compact :global(.gk-tray) { background: var(--zbg); border: 0; }
  @media (prefers-reduced-motion: reduce) { .fl { transition: none; } }
</style>
