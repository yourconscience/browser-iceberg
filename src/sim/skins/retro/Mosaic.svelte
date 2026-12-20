<!--
  NCSA Mosaic 2.7 for X11 and Motif, 1995. Each window has a Motif menu bar (Help on the right),
  the Title and URL fields with the spinning globe, the document view, a status line and the row of
  buttons at the bottom. Clone and New Window open more windows; Annotate adds a personal
  annotation to the page (kept between visits and shown at the bottom of that page); the hotlist,
  the window history and the source view are real Motif dialogs.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Viewport from "$sim/Viewport.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, savePage, printPage, findDialog, copySelection, type Menu } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import RWin from "./parts/RWin.svelte";
  import { os, dragBy, resizeBy, type Rect } from "./os.svelte";
  import { MO } from "./glyphs";
  import { pageClasses, esc, simDate } from "./pageutil";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const en = (ru: string, e: string) => sim.t(ru, e);

  // ---------- windows ----------
  const AREA = { w: 1024, h: 676 };
  let geo = $state<Record<number, Rect>>({});
  let order = $state<number[]>([]);
  let icons = $state<number[]>([]);
  let maxed = $state<number[]>([]);
  const restore = new Map<number, Rect>();
  function geoOf(id: number): Rect {
    if (!geo[id]) { const n = Object.keys(geo).length % 6; geo[id] = { x: 8 + n * 30, y: 6 + n * 28, w: 860, h: 662 - n * 28 }; }
    return geo[id];
  }
  $effect(() => { for (const t of sim.tabs) { geoOf(t.id); if (!order.includes(t.id)) order = [...order, t.id]; } });
  $effect(() => { const id = sim.tab?.id; if (id && order[order.length - 1] !== id) order = [...order.filter((x) => x !== id), id]; });
  const stack = $derived(order.map((id) => sim.tabs.findIndex((t) => t.id === id)).filter((i) => i >= 0));
  function focusWin(i: number) { if (i !== sim.ti) sim.switchTab(i); }
  function iconify(i = sim.ti) {
    const id = sim.tabs[i]?.id;
    if (!id || icons.includes(id)) return;
    icons = [...icons, id];
    const other = stack.slice().reverse().find((j) => !icons.includes(sim.tabs[j].id));
    if (other !== undefined) sim.switchTab(other);
  }
  function deiconify(id: number) { icons = icons.filter((x) => x !== id); const i = sim.tabs.findIndex((t) => t.id === id); if (i >= 0) sim.switchTab(i); }
  function maximize(i = sim.ti) {
    const id = sim.tabs[i].id, g = geoOf(id);
    if (maxed.includes(id)) { Object.assign(g, restore.get(id)); maxed = maxed.filter((x) => x !== id); }
    else { restore.set(id, { ...g }); Object.assign(g, { x: 0, y: 0, w: AREA.w, h: AREA.h }); maxed = [...maxed, id]; }
  }
  function clone() { sim.duplicateTab(); const p = geo[sim.tabs[sim.ti - 1]?.id]; if (p) geo[sim.tab.id] = { x: Math.min(p.x + 30, 200), y: Math.min(p.y + 28, 120), w: p.w, h: Math.max(420, p.h - 28) }; }
  function newWindow() { sim.newTab(sim.homeUrl); }
  function closeWindow(i = sim.ti) {
    if (sim.tabs.length > 1) { icons = icons.filter((x) => x !== sim.tabs[i].id); sim.closeTab(i); return; }
    exitProgram();
  }
  function exitProgram() {
    sim.dialog = { title: "NCSA Mosaic: Exit", icon: "question", text: en("Вы уверены, что хотите выйти из NCSA Mosaic?", "Are you sure you want to exit NCSA Mosaic?"),
      buttons: [{ label: en("Да", "Yes"), primary: true, act: () => sim.exit() }, { label: en("Нет", "No") }] };
  }

  // ---------- options ----------
  // svelte-ignore state_referenced_locally
  let opt = $state(sim.getState("opts", { font: "times", size: "m", under: "default" }));
  const saveOpt = () => sim.setState("opts", $state.snapshot(opt));
  const delay = $derived(sim.caps.img === 0);
  let message = $state("");
  let msgTimer: ReturnType<typeof setTimeout> | undefined;
  function say(m: string) { message = m; clearTimeout(msgTimer); msgTimer = setTimeout(() => (message = ""), 3200); }

  // ---------- annotations and news posts, kept per page ----------
  interface Ann { author: string; title: string; text: string; date: string }
  // svelte-ignore state_referenced_locally
  let anns = $state<Record<string, Ann[]>>(sim.getState("annotations", {}));
  // svelte-ignore state_referenced_locally
  let posts = $state<Ann[]>(sim.getState("posts", []));
  const mine = new WeakSet<object>();
  const annHtml = (list: Ann[]) => `<div class="mos-ann"><hr><h3>${en("Личные заметки", "Personal Annotations")}</h3><ul>${list.map((a) => `<li><b>${esc(a.title)}</b> <i>(${esc(a.author)}, ${esc(a.date)})</i><p>${esc(a.text).replace(/\n/g, "<br>")}</p></li>`).join("")}</ul></div>`;
  const postHtml = (list: Ann[]) => `<div class="mos-ann"><h2>ice.misc: ${en("сообщения читателей", "readers' posts")}</h2><dl>${list.map((a) => `<dt><b>${esc(a.title)}</b> <i>${esc(a.author)}, ${esc(a.date)}</i></dt><dd>${esc(a.text).replace(/\n/g, "<br>")}</dd>`).join("")}</dl><hr></div>`;
  function overlay() {
    const t = sim.tab, p = t?.page;
    if (!t || !p || t.busy || p.kind === "newtab") return;
    const base = (p as Page & { base?: string }).base ?? p.html;
    const list = anns[sim.url] ?? [];
    const news = sim.url === "news.ice/" && posts.length ? postHtml(posts) : "";
    const html = (news ? base.replace(/(<div class="site gz">)/, `$1${news}`) : base) + (list.length ? annHtml(list) : "");
    if (html === p.html) return;
    const np = { ...p, html, base } as Page;
    mine.add(np);
    t.page = np;
  }
  $effect(() => { sim.page; sim.tab?.busy; anns; posts; overlay(); });

  // ---------- dialogs of the skin ----------
  let dlg = $state<{ kind: "annotate" | "hotlist" | "history" | "source" | "about" | "post" | "window"; edit?: number } | null>(null);
  const dRect = $state<Record<string, Rect>>({
    annotate: { x: 210, y: 120, w: 520, h: 380 }, hotlist: { x: 240, y: 110, w: 460, h: 360 }, history: { x: 260, y: 130, w: 460, h: 320 },
    source: { x: 150, y: 60, w: 680, h: 520 }, about: { x: 300, y: 170, w: 420, h: 260 }, post: { x: 220, y: 120, w: 520, h: 360 }, window: { x: 0, y: 0, w: 0, h: 0 },
  });
  // svelte-ignore state_referenced_locally
  let author = $state(sim.getState("author", sim.lang === "ru" ? "Морж" : "Walrus"));
  let aTitle = $state("");
  let aText = $state("");
  let hotSel = $state(-1);
  let histSel = $state(-1);
  function annotate(edit?: number) {
    const list = anns[sim.url] ?? [];
    if (edit !== undefined && list[edit]) { aTitle = list[edit].title; aText = list[edit].text; }
    else { aTitle = en(`Заметка: ${author}`, `Annotation by ${author}`); aText = ""; }
    dlg = { kind: "annotate", edit };
  }
  function commit() {
    if (!aText.trim()) return;
    const list = [...(anns[sim.url] ?? [])];
    const a: Ann = { author: author.trim() || "?", title: aTitle.trim() || en("Без названия", "Untitled"), text: aText.trim(), date: simDate(b.sim.year, sim.lang) };
    if (dlg?.edit !== undefined && list[dlg.edit]) list[dlg.edit] = a; else list.push(a);
    anns = { ...anns, [sim.url]: list };
    sim.setState("annotations", $state.snapshot(anns));
    sim.setState("author", author);
    dlg = null;
    say(en("Заметка сохранена.", "Annotation committed."));
  }
  function deleteAnn() {
    const list = anns[sim.url] ?? [];
    if (!list.length) return;
    sim.confirm(en("Удалить последнюю заметку к этому документу?", "Delete the last annotation of this document?"), () => {
      const rest = list.slice(0, -1);
      const next = { ...anns };
      if (rest.length) next[sim.url] = rest; else delete next[sim.url];
      anns = next;
      sim.setState("annotations", $state.snapshot(anns));
    }, { title: "NCSA Mosaic: Delete Annotation" });
  }
  function post() {
    if (!aText.trim()) return;
    posts = [{ author: author.trim() || "?", title: aTitle.trim() || "(no subject)", text: aText.trim(), date: simDate(b.sim.year, sim.lang) }, ...posts].slice(0, 12);
    sim.setState("posts", $state.snapshot(posts));
    dlg = null;
    sim.go("news.ice/");
  }
  function article(d: 1 | -1) {
    if (!sim.url.startsWith("news.ice")) { sim.go("news.ice/"); return; }
    const sc = host?.querySelector<HTMLElement>(".mw.key .vp");
    if (!sc) return;
    const hs = [...sc.querySelectorAll<HTMLElement>("h3")];
    const top = sc.scrollTop + 4;
    const tgt = d > 0 ? hs.find((h) => h.offsetTop > top + 8) : [...hs].reverse().find((h) => h.offsetTop < top - 8);
    if (tgt) sc.scrollTo({ top: tgt.offsetTop - 6 });
    else say(d > 0 ? en("Это последняя статья.", "No more articles.") : en("Это первая статья.", "This is the first article."));
  }

  // ---------- menus ----------
  const fonts: [string, string, string][] = [["times", "s", "Times Small"], ["times", "m", "Times Regular"], ["times", "l", "Times Large"], ["helv", "s", "Helvetica Small"], ["helv", "m", "Helvetica Regular"], ["helv", "l", "Helvetica Large"], ["schoolbook", "m", "New Century Regular"], ["lucida", "m", "Lucida Bright Regular"]];
  const unders: [string, string][] = [["default", "Default Underlines"], ["light", "Light Underlines"], ["medium", "Medium Underlines"], ["heavy", "Heavy Underlines"], ["none", "No Underlines"]];
  const hasAnn = $derived((anns[sim.url] ?? []).length > 0);
  const menus = $derived<Menu[]>([
    { label: "File", items: [
      { label: "New Window", key: "N", act: newWindow },
      { label: "Clone Window", key: "C", act: clone },
      SEP,
      { label: "Open URL...", key: "O", act: () => sim.openLocation() },
      { label: "Reload Current", key: "R", act: () => sim.reload() },
      { label: "Reload Images", act: () => { sim.reload(); say(en("Изображения загружены заново.", "Images reloaded.")); } },
      SEP,
      { label: "Find In Current...", key: "F", act: () => findDialog(sim) },
      { label: "View Source...", key: "V", act: () => (dlg = { kind: "source" }) },
      SEP,
      { label: "Save As...", key: "S", act: () => { savePage(sim); say(en("Документ сохранён.", "Document saved.")); } },
      { label: "Print...", key: "P", act: () => printPage(sim) },
      SEP,
      { label: "Close Window", key: "W", act: () => closeWindow() },
      { label: "Exit Program...", key: "Q", act: exitProgram },
    ] },
    { label: "Options", items: [
      { label: "Delay Image Loading", checked: delay, act: () => sim.setCap("img", delay) },
      { label: "Load Images In Current", disabled: !delay, act: () => sim.setCap("img", true) },
      SEP,
      { label: "Flush Image Cache", act: () => say(en("Кэш изображений очищен.", "Image cache flushed.")) },
      { label: "Clear Global History...", disabled: !sim.visits.length, act: () => sim.confirm(en("Очистить глобальную историю?", "Clear the global history?"), () => { sim.visits = []; say(en("История очищена.", "Global history cleared.")); }, { title: "NCSA Mosaic" }) },
      SEP,
      { label: "Fonts", items: fonts.map(([f, sz, l]) => ({ label: l, checked: opt.font === f && opt.size === sz, act: () => { opt.font = f; opt.size = sz; saveOpt(); } })) },
      { label: "Anchor Underlines", items: unders.map(([u, l]) => ({ label: l, checked: opt.under === u, act: () => { opt.under = u; saveOpt(); } })) },
    ] },
    { label: "Navigate", items: [
      { label: "Back", act: () => sim.back(), disabled: !sim.canBack },
      { label: "Forward", act: () => sim.fwd(), disabled: !sim.canFwd },
      { label: "Home Document", act: () => sim.home() },
      SEP,
      { label: "Window History...", key: "H", act: () => { histSel = sim.tab.i; dlg = { kind: "history" }; } },
      { label: "Hotlist...", act: () => { hotSel = -1; dlg = { kind: "hotlist" }; } },
      { label: "Add Current To Hotlist", act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); say(en("Добавлено в хотлист.", "Added to the hotlist.")); }, disabled: sim.isBookmarked() },
      SEP,
      { label: "Internet Starting Points", act: () => sim.go("home.ice/") },
      { label: "Internet Resources Meta-Index", act: () => sim.go("wiki.ice/") },
    ] },
    { label: "Annotate", items: [
      { label: "Annotate...", key: "A", act: () => annotate() },
      { label: "Edit This Annotation...", disabled: !hasAnn, act: () => annotate((anns[sim.url] ?? []).length - 1) },
      { label: "Delete This Annotation...", disabled: !hasAnn, act: deleteAnn },
    ] },
    { label: "News", items: [
      { label: "Group Index", act: () => sim.go("news.ice/") },
      { label: "Next Article", act: () => article(1) },
      { label: "Previous Article", act: () => article(-1) },
      SEP,
      { label: "Post Article...", act: () => { aTitle = ""; aText = ""; dlg = { kind: "post" }; } },
    ] },
    { label: "Help", items: [
      { label: "About...", act: () => (dlg = { kind: "about" }) },
      { label: "Manual...", act: () => sim.go("wiki.ice/mosaic") },
      { label: "What's New...", act: () => sim.go("news.ice/") },
      { label: "On Window...", act: () => sim.alert(en("Сверху меню, под ним заголовок и адрес документа. Глобус крутится, пока идёт загрузка: щёлкните по нему, чтобы её прервать. Внизу кнопки: назад, вперёд, домой, обновить, открыть, сохранить, клонировать окно, новое окно, закрыть окно.", "Menus on top, then the document's title and URL. The globe spins while a document loads: click it to interrupt. The buttons at the bottom: back, forward, home, reload, open, save, clone window, new window, close window."), { title: "NCSA Mosaic: On Window", icon: "info" }) },
      SEP,
      { label: en("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);

  // ---------- window manager menu ----------
  let wmMenu = $state<number | null>(null);
  $effect(() => {
    if (wmMenu === null) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".wm-menu, .wb-menu")) wmMenu = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });

  // ---------- address ----------
  let addr = $state("");
  let editing = $state(false);
  $effect(() => { const u = sim.displayUrl(false); if (!editing) addr = u; });
  const status = $derived(
    sim.tab?.busy
      ? sim.tab.progress < 0.3 ? `${en("Соединение с", "Connecting to")} ${sim.url.split("/")[0]}...` : `${en("Передача данных", "Transferring data")}: ${Math.round(sim.tab.progress * 100)}%`
      : message || sim.status,
  );

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape" && (wmMenu !== null || dlg || host?.querySelector(".mb-dd"))) { wmMenu = null; if (!host?.querySelector(".mb-dd")) dlg = null; return true; }
    if (e.key === "F5") { sim.reload(); return true; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") { (host?.querySelector(".mw.key .url input") as HTMLInputElement)?.select(); return true; }
    return false;
  };
  let host = $state<HTMLDivElement>();

  const BTNS: [string, () => void, () => boolean][] = [
    ["Back", () => sim.back(), () => !sim.canBack], ["Forward", () => sim.fwd(), () => !sim.canFwd], ["Home", () => sim.home(), () => false],
    ["Reload", () => sim.reload(), () => false], ["Open...", () => sim.openLocation(), () => false], ["Save As...", () => { savePage(sim); say(en("Документ сохранён.", "Document saved.")); }, () => false],
    ["Clone", clone, () => false], ["New Window", newWindow, () => false], ["Close Window", () => closeWindow(), () => false],
  ];
  const click = () => sim.sound("click-retro");
  const sourceText = $derived(((sim.page as Page & { base?: string })?.base ?? sim.page?.html ?? "").trim());
</script>

{#snippet globe(busy: boolean)}
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <radialGradient id="mos-sea" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#9fd0ff"/><stop offset=".55" stop-color="#2f6fd0"/><stop offset="1" stop-color="#0c2a6e"/></radialGradient>
      <clipPath id="mos-clip"><circle cx="32" cy="32" r="25"/></clipPath>
    </defs>
    <circle cx="32" cy="32" r="25" fill="url(#mos-sea)"/>
    <g clip-path="url(#mos-clip)">
      <g class="land" class:spin={busy}>
        {#each [0, 64] as dx (dx)}
          <g transform="translate({dx} 0)" fill="#3c9a3a" stroke="#1f5a1f" stroke-width=".6">
            <path d="M6 18c5-3 11-2 13 2s-1 8 3 10 2 8-3 9-6-4-9-5-7-2-7-7 0-7 3-9z"/>
            <path d="M30 12c6-2 14 0 18 4s0 6-4 6-6 4-9 3-7-4-7-7 0-4 2-6z"/>
            <path d="M38 34c4-1 9 1 10 6s-3 10-7 10-6-5-5-9 0-6 2-7z"/>
            <path d="M14 46c3 0 6 2 6 5s-3 4-5 3-3-6-1-8z"/>
          </g>
        {/each}
      </g>
      <g fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".8"><ellipse cx="32" cy="32" rx="10" ry="25"/><ellipse cx="32" cy="32" rx="19" ry="25"/><path d="M7 32h50M10 20h44M10 44h44M32 7v50"/></g>
    </g>
    <circle cx="32" cy="32" r="25" fill="none" stroke="#000" stroke-width="1.5"/>
    <ellipse cx="24" cy="21" rx="9" ry="5" fill="#fff" opacity=".25"/>
  </svg>
{/snippet}

<div class="mos mo" class:compact bind:this={host} data-font={opt.font} data-size={opt.size} data-under={opt.under}>
  {#each stack as i (sim.tabs[i].id)}
    {@const t = sim.tabs[i]}
    {@const g = geoOf(t.id)}
    {@const isKey = i === sim.ti}
    {#if !icons.includes(t.id) && (!compact || isKey)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="mw" class:key={isKey} style={compact ? "" : `left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px`} onpointerdown={() => focusWin(i)}>
        <div class="ttl" onpointerdown={(e) => { focusWin(i); if (!compact) dragBy(e, g, { bounds: AREA }); }} ondblclick={() => maximize(i)}>
          <button class="wb wb-menu" aria-label={en("Меню окна", "Window menu")} onclick={() => (wmMenu = wmMenu === i ? null : i)}>{@html MO.menu}</button>
          <span class="tt">NCSA Mosaic: Document View</span>
          {#if !compact}
            <button class="wb" aria-label={en("Свернуть", "Minimize")} onclick={() => iconify(i)}>{@html MO.min}</button>
            <button class="wb" aria-label={en("Развернуть", "Maximize")} onclick={() => maximize(i)}>{@html MO.max}</button>
          {/if}
        </div>
        {#if wmMenu === i}
          <div class="wm-menu mo-raised" role="menu">
            <button role="menuitem" disabled={!maxed.includes(t.id)} onclick={() => { maximize(i); wmMenu = null; }}><u>R</u>estore</button>
            {#if !compact}<button role="menuitem" onclick={() => { iconify(i); wmMenu = null; }}>Mi<u>n</u>imize</button>{/if}
            <button role="menuitem" disabled={maxed.includes(t.id)} onclick={() => { maximize(i); wmMenu = null; }}>Ma<u>x</u>imize</button>
            <button role="menuitem" disabled={sim.tabs.length < 2} onclick={() => { order = [t.id, ...order.filter((x) => x !== t.id)]; const o = stack.find((j) => j !== i); if (o !== undefined) sim.switchTab(o); wmMenu = null; }}><u>L</u>ower</button>
            <div class="wsep"></div>
            <button role="menuitem" onclick={() => { os.allWs = !os.allWs; wmMenu = null; }}><i class="ind" class:on={os.allWs}></i>Occupy <u>A</u>ll Workspaces</button>
            <div class="wsep"></div>
            <button role="menuitem" onclick={() => { wmMenu = null; closeWindow(i); }}><u>C</u>lose <span>Alt+F4</span></button>
          </div>
        {/if}
        <div class="client">
          {#if isKey}
            <MenuBar {menus} class="mos-mb" onplay={click} />
          {:else}
            <div class="mb static">{#each menus as m (m.label)}<span>{m.label}</span>{/each}</div>
          {/if}
          <div class="top">
            <div class="rows">
              <div class="row"><span class="lb">Title:</span><span class="fld ttlf">{t.busy && !t.page ? "" : t.title}</span></div>
              {#if isKey}
                <form class="row url" onsubmit={(e) => { e.preventDefault(); editing = false; sim.go(addr); (e.currentTarget.querySelector("input") as HTMLInputElement)?.blur(); }}>
                  <label class="lb" for="mos-url">URL:</label>
                  <input id="mos-url" class="fld" bind:value={addr} onfocus={() => (editing = true)} onblur={() => (editing = false)} spellcheck="false" autocomplete="off" autocapitalize="off" />
                </form>
              {:else}
                <div class="row"><span class="lb">URL:</span><span class="fld">{t.h[t.i] ? "http://" + t.h[t.i] : ""}</span></div>
              {/if}
            </div>
            {#if isKey}
              <button class="globe" class:busy={t.busy} disabled={!t.busy} onclick={() => { sim.stop(); say(en("Передача прервана.", "Transfer interrupted.")); }} title={t.busy ? en("Прервать загрузку", "Interrupt the transfer") : "NCSA Mosaic"} aria-label={en("Прервать загрузку", "Interrupt the transfer")}>{@render globe(t.busy)}</button>
            {:else}
              <span class="globe">{@render globe(false)}</span>
            {/if}
          </div>
          <div class="doc">
            {#if isKey}
              <Viewport {sim} ua="x" class="mo-sb" />
            {:else}
              <div class="stat mo-sb"><div class={pageClasses(sim, "x")}>{@html t.page?.html ?? ""}</div></div>
            {/if}
          </div>
          <div class="tracker">{isKey ? status : ""}</div>
          <div class="btns">
            {#each BTNS as [label, act, dis] (label)}
              {#if isKey}
                <button class="mo-btn" disabled={dis()} onclick={() => { click(); act(); }}>{label}</button>
              {:else}
                <span class="mo-btn">{label}</span>
              {/if}
            {/each}
          </div>
        </div>
        {#if !compact}<!-- svelte-ignore a11y_no_static_element_interactions --><div class="rz" onpointerdown={(e) => resizeBy(e, g, { w: 520, h: 360 })}></div>{/if}
      </div>
    {/if}
  {/each}

  {#if icons.length && !compact}
    <div class="icons">
      {#each icons as id (id)}
        {@const t = sim.tabs.find((x) => x.id === id)}
        {#if t}
          <button class="ico" onclick={() => deiconify(id)} title={t.title}>
            <span class="ico-img">{@render globe(false)}</span>
            <span class="ico-l">{t.title || "Mosaic"}</span>
          </button>
        {/if}
      {/each}
    </div>
  {/if}

  {#if dlg?.kind === "annotate"}
    <RWin os="motif" title="NCSA Mosaic: Annotate Window" rect={dRect.annotate} z={300} {compact} onclose={() => (dlg = null)}>
      <div class="dl">
        <label class="lr">Author: <input class="mo-field" bind:value={author} spellcheck="false" /></label>
        <label class="lr">Title: <input class="mo-field" bind:value={aTitle} spellcheck="false" /></label>
        <textarea class="mo-field ta" bind:value={aText} placeholder={en("Ваша заметка к этому документу", "Your note on this document")}></textarea>
        <div class="dlb">
          <button class="mo-btn def" disabled={!aText.trim()} onclick={commit}>Commit</button>
          <button class="mo-btn" onclick={() => { aText = ""; }}>Clear Slate</button>
          <button class="mo-btn" disabled={dlg.edit === undefined} onclick={() => { dlg = null; deleteAnn(); }}>Delete</button>
          <button class="mo-btn" onclick={() => (dlg = null)}>Dismiss</button>
        </div>
      </div>
    </RWin>
  {:else if dlg?.kind === "post"}
    <RWin os="motif" title="NCSA Mosaic: News Post" rect={dRect.post} z={300} {compact} onclose={() => (dlg = null)}>
      <div class="dl">
        <span class="lr">Newsgroups: <b>ice.misc</b></span>
        <label class="lr">From: <input class="mo-field" bind:value={author} spellcheck="false" /></label>
        <label class="lr">Subject: <input class="mo-field" bind:value={aTitle} spellcheck="false" /></label>
        <textarea class="mo-field ta" bind:value={aText}></textarea>
        <div class="dlb">
          <button class="mo-btn def" disabled={!aText.trim()} onclick={post}>Post</button>
          <button class="mo-btn" onclick={() => (dlg = null)}>Dismiss</button>
        </div>
      </div>
    </RWin>
  {:else if dlg?.kind === "hotlist"}
    <RWin os="motif" title="NCSA Mosaic: Hotlist View" rect={dRect.hotlist} z={300} {compact} onclose={() => (dlg = null)}>
      <div class="dl">
        <div class="list mo-sunken" role="listbox">
          {#each sim.bookmarks as h, k (h.url)}
            <button role="option" aria-selected={hotSel === k} class:sel={hotSel === k} onclick={() => (hotSel = k)} ondblclick={() => { sim.go(h.url); dlg = null; }}>{h.title}</button>
          {/each}
        </div>
        <div class="dlb">
          <button class="mo-btn def" disabled={hotSel < 0} onclick={() => { sim.go(sim.bookmarks[hotSel].url); dlg = null; }}>Go To</button>
          <button class="mo-btn" disabled={sim.isBookmarked()} onclick={() => sim.toggleBookmark()}>Add Current</button>
          <button class="mo-btn" disabled={hotSel < 0} onclick={() => { sim.toggleBookmark(sim.bookmarks[hotSel].url); hotSel = -1; }}>Remove</button>
          <button class="mo-btn" disabled={hotSel < 0} onclick={() => { const u = sim.bookmarks[hotSel].url; sim.prompt("Title:", sim.bookmarks[hotSel].title, (v) => { if (v.trim()) { sim.toggleBookmark(u); sim.toggleBookmark(u, v.trim()); hotSel = sim.bookmarks.length - 1; } }, { title: "NCSA Mosaic: Edit Title" }); }}>Edit Title</button>
          <button class="mo-btn" onclick={() => (dlg = null)}>Dismiss</button>
        </div>
      </div>
    </RWin>
  {:else if dlg?.kind === "history"}
    <RWin os="motif" title="NCSA Mosaic: Window History" rect={dRect.history} z={300} {compact} onclose={() => (dlg = null)}>
      <div class="dl">
        <div class="list mo-sunken" role="listbox">
          {#each sim.tab.h as u, k (k)}
            <button role="option" aria-selected={histSel === k} class:sel={histSel === k} onclick={() => (histSel = k)} ondblclick={() => { sim.tab.i = k; sim.load(); dlg = null; }}>{k === sim.tab.i ? "> " : ""}http://{u}</button>
          {/each}
        </div>
        <div class="dlb">
          <button class="mo-btn def" disabled={histSel < 0} onclick={() => { sim.tab.i = histSel; sim.load(); dlg = null; }}>Go To</button>
          <button class="mo-btn" onclick={() => (dlg = null)}>Dismiss</button>
        </div>
      </div>
    </RWin>
  {:else if dlg?.kind === "source"}
    <RWin os="motif" title="NCSA Mosaic: Source View" rect={dRect.source} z={300} {compact} resizable onclose={() => (dlg = null)}>
      <div class="dl">
        <span class="lr">Source for: http://{sim.url}</span>
        <pre class="src mo-sunken mo-sb">{sourceText}</pre>
        <div class="dlb"><button class="mo-btn" onclick={() => { copySelection(); }}>Copy</button><button class="mo-btn def" onclick={() => (dlg = null)}>Dismiss</button></div>
      </div>
    </RWin>
  {:else if dlg?.kind === "about"}
    <RWin os="motif" title="NCSA Mosaic: About" rect={dRect.about} z={300} {compact} onclose={() => (dlg = null)}>
      <div class="dl about">
        <div class="ab-h"><span class="ab-g">{@render globe(false)}</span><div><b>{b.sim.ver}</b><span>{b.by}</span><span>X Window System, Motif</span></div></div>
        <p>{sim.lang === "ru" ? b.ru.h : b.en.h}</p>
        <div class="dlb"><button class="mo-btn" onclick={() => sim.go("wiki.ice/mosaic")}>{en("Подробнее", "More")}</button><button class="mo-btn def" onclick={() => (dlg = null)}>OK</button></div>
      </div>
    </RWin>
  {/if}

  <RDialog {sim} os="motif" title="NCSA Mosaic" />
</div>

<style>
  .mos { position: relative; width: 100%; height: 100%; overflow: hidden; }
  .mw { position: absolute; display: flex; flex-direction: column; padding: 5px; min-width: 0;
    background: var(--cde-frame-off, #aeb2c3); box-shadow: inset 2px 2px rgba(255, 255, 255, .55), inset -2px -2px rgba(0, 0, 0, .45), 4px 4px 0 rgba(0, 0, 0, .28); }
  .mw.key { background: var(--cde-frame, #ae6d70); }
  .ttl { height: 24px; flex: none; display: flex; margin-bottom: 3px; color: #000; user-select: none; touch-action: none; }
  .key .ttl { color: #fff; }
  .ttl > * { box-shadow: inset 1px 1px rgba(255, 255, 255, .5), inset -1px -1px rgba(0, 0, 0, .4); }
  .tt { flex: 1; min-width: 0; display: grid; place-items: center; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wb { width: 24px; flex: none; display: grid; place-items: center; border: 0; padding: 0; background: transparent; cursor: default; }
  .wb:active { box-shadow: inset 1px 1px rgba(0, 0, 0, .4), inset -1px -1px rgba(255, 255, 255, .5); }
  .wm-menu { position: absolute; left: 5px; top: 29px; z-index: 50; width: 230px; padding: 4px 2px; display: flex; flex-direction: column; }
  .wm-menu button { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border: 0; background: transparent; font: inherit; text-align: left; cursor: default; color: #000; }
  .wm-menu button:hover:not(:disabled) { box-shadow: inset 2px 2px var(--mo-hi), inset -2px -2px var(--mo-lo); }
  .wm-menu button:disabled { color: #8a8a8a; }
  .wm-menu button span { margin-left: auto; font-weight: 400; }
  .wsep { margin: 3px 2px; border-top: 1px solid var(--mo-lo); border-bottom: 1px solid var(--mo-hi); }
  .ind { width: 10px; height: 10px; box-shadow: inset 2px 2px var(--mo-hi), inset -2px -2px var(--mo-lo); }
  .ind.on { background: #e6c838; box-shadow: inset 2px 2px var(--mo-lo), inset -2px -2px var(--mo-hi); }
  .client { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--mo-bg); box-shadow: inset 2px 2px var(--mo-hi), inset -2px -2px var(--mo-lo); padding: 2px; }

  .client :global(.mos-mb) { --mb-bg: var(--mo-bg); --mb-ink: #000; --mb-font: 700 12px/1.2 Helvetica, Arial, sans-serif; --mb-hi: var(--mo-bg); --mb-hi-ink: #000;
    --mb-dd-bg: var(--mo-bg); --mb-dd-ink: #000; --mb-dd-border: 0; --mb-dd-shadow: inset 2px 2px #f0f0f0, inset -2px -2px #5d5d5d, 2px 2px 0 rgba(0, 0, 0, .25);
    --mb-dis: #8a8a8a; --mb-dis-shadow: none; --mb-sep: 1px solid #5d5d5d; --mb-sep2: 1px solid #f0f0f0; --mb-pad: 4px 9px; --mb-dd-pad: 4px 2px;
    border-bottom: 2px solid #5d5d5d; box-shadow: inset 0 -1px #f0f0f0; padding: 2px; flex: none; }
  .client :global(.mos-mb .mb-l::first-letter), .client :global(.mos-mb .mb-tx::first-letter) { text-decoration: underline; }
  .client :global(.mos-mb .mb-l:hover:not(.on)) { background: transparent; }
  .client :global(.mos-mb .mb-l.on), .client :global(.mos-mb .mb-it:hover:not(:disabled)), .client :global(.mos-mb .mb-it.hi:not(:disabled)) { background: var(--mo-bg); box-shadow: inset 2px 2px #f0f0f0, inset -2px -2px #5d5d5d; }
  .client :global(.mos-mb .mb-slot:last-child) { margin-left: auto; }
  .client :global(.mos-mb .mb-slot:last-child .mb-dd) { left: auto; right: 0; }
  .mb.static { display: flex; gap: 0; padding: 2px; border-bottom: 2px solid #5d5d5d; flex: none; }
  .mb.static span { padding: 4px 9px; }
  .mb.static span:last-child { margin-left: auto; }

  .top { display: flex; gap: 8px; align-items: center; padding: 6px 8px; flex: none; border-bottom: 2px solid var(--mo-lo); box-shadow: 0 1px var(--mo-hi); }
  .rows { flex: 1; min-width: 0; display: grid; gap: 5px; }
  .row { display: flex; align-items: center; gap: 6px; min-width: 0; margin: 0; }
  .lb { width: 38px; flex: none; text-align: right; }
  .fld { flex: 1; min-width: 0; height: 26px; padding: 0 6px; display: flex; align-items: center; background: #d4d4d4; border: 0; font: 400 13px/1 Helvetica, Arial, sans-serif; white-space: nowrap; overflow: hidden; box-shadow: inset 2px 2px var(--mo-lo), inset -2px -2px var(--mo-hi); outline: 0; color: #000; }
  input.fld { background: #e4e4e4; }
  input.fld:focus { background: #f2f2f2; }
  .globe { width: 62px; height: 62px; flex: none; padding: 3px; border: 0; background: var(--mo-bg); box-shadow: inset 2px 2px var(--mo-lo), inset -2px -2px var(--mo-hi); display: grid; place-items: center; cursor: default; }
  .globe:disabled { color: inherit; }
  .globe :global(svg) { width: 56px; height: 56px; }
  .globe :global(.land.spin) { animation: spin-land 1.6s linear infinite; }
  @keyframes spin-land { from { transform: translateX(0); } to { transform: translateX(-64px); } }
  @media (prefers-reduced-motion: reduce) { .globe :global(.land.spin) { animation: none; } }
  .doc { flex: 1; min-height: 0; margin: 6px 6px 0; padding: 2px; box-shadow: inset 2px 2px var(--mo-lo), inset -2px -2px var(--mo-hi); display: flex; }
  .doc > :global(.vp), .stat { flex: 1; min-width: 0; }
  .stat { overflow-y: scroll; background: #bfbfbf; }
  .mos :global(.ua-x) { background: #bfbfbf; font-size: 16px; }
  .mos :global(.pr input) { border: 0; border-radius: 0; background: #c9b9b1; color: #000; padding: 4px 6px; font: 13px/1.2 "Courier New", Courier, monospace; box-shadow: inset 2px 2px #5d5d5d, inset -2px -2px #f0f0f0; }
  .mos :global(.pr input[type="submit"]) { background: #c2c2c2; padding: 5px 12px; font: 700 12px/1.2 Helvetica, Arial, sans-serif; box-shadow: inset 2px 2px #f0f0f0, inset -2px -2px #5d5d5d; }
  .mos :global(.pr input[type="submit"]:active) { box-shadow: inset 2px 2px #5d5d5d, inset -2px -2px #f0f0f0; }
  .mos :global(.ua-x .mos-ann) { margin-top: 18px; }
  .mos :global(.ua-x .mos-ann li) { margin-bottom: 10px; }
  .mos :global(.ua-x .mos-ann p) { margin: 4px 0 0; }
  .mos[data-font="helv"] :global(.pr) { font-family: Helvetica, Arial, sans-serif; }
  .mos[data-font="schoolbook"] :global(.pr) { font-family: "New Century Schoolbook", "Century Schoolbook", Georgia, serif; }
  .mos[data-font="lucida"] :global(.pr) { font-family: "Lucida Bright", Georgia, serif; }
  .mos[data-size="s"] :global(.pr) { font-size: 13px; }
  .mos[data-size="l"] :global(.pr) { font-size: 19px; }
  .mos[data-under="light"] :global(.pr a) { text-decoration-thickness: 1px; text-decoration-style: dotted; }
  .mos[data-under="medium"] :global(.pr a) { text-decoration-thickness: 2px; }
  .mos[data-under="heavy"] :global(.pr a) { text-decoration: underline double; text-decoration-thickness: 2px; }
  .mos[data-under="none"] :global(.pr a) { text-decoration: none; }
  .tracker { height: 20px; flex: none; margin: 4px 6px 0; padding: 0 6px; font: 400 12px/20px Helvetica, Arial, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .btns { display: grid; grid-template-columns: repeat(9, 1fr); gap: 6px; padding: 6px 6px 6px; flex: none; }
  .btns .mo-btn { padding: 0 4px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: grid; place-items: center; }
  .rz { position: absolute; right: 0; bottom: 0; width: 22px; height: 22px; cursor: nwse-resize; touch-action: none; }

  .icons { position: absolute; right: 10px; top: 10px; display: flex; flex-direction: column; gap: 10px; z-index: 5; }
  .ico { width: 84px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 0; border: 0; background: none; cursor: default; font: inherit; }
  .ico-img { width: 56px; height: 56px; display: grid; place-items: center; background: var(--cde-frame-off, #aeb2c3); box-shadow: inset 2px 2px rgba(255, 255, 255, .55), inset -2px -2px rgba(0, 0, 0, .45); }
  .ico-img :global(svg) { width: 46px; height: 46px; }
  .ico-l { max-width: 84px; padding: 1px 4px; background: var(--cde-frame-off, #aeb2c3); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .dl { display: flex; flex-direction: column; gap: 8px; padding: 10px; flex: 1; min-height: 0; }
  .lr { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  .lr input { flex: 1; min-width: 0; }
  .ta { flex: 1; min-height: 80px; resize: none; font: 400 13px/1.4 Helvetica, Arial, sans-serif; }
  .dlb { display: flex; justify-content: space-around; gap: 6px; flex-wrap: wrap; border-top: 2px groove #f0f0f0; padding-top: 8px; }
  .list { flex: 1; min-height: 0; overflow: auto; background: #d4d4d4; padding: 3px; display: flex; flex-direction: column; }
  .list button { text-align: left; border: 0; background: transparent; font: 400 13px/1.2 Helvetica, Arial, sans-serif; padding: 4px 6px; cursor: default; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #000; }
  .list button.sel { background: #5d6e86; color: #fff; }
  .src { flex: 1; min-height: 0; margin: 0; overflow: auto; background: #d4d4d4; padding: 8px; font: 12px/1.4 "Courier New", Courier, monospace; white-space: pre-wrap; word-break: break-word; }
  .about .ab-h { display: flex; gap: 12px; align-items: center; }
  .ab-g :global(svg) { width: 64px; height: 64px; }
  .about .ab-h div { display: grid; gap: 2px; }
  .about b { font-size: 18px; }
  .about p { margin: 0; font-weight: 400; font-size: 13px; }

  .compact .mw { inset: 0; padding: 0; box-shadow: none; }
  .compact .ttl { height: 32px; margin: 0; }
  .compact .wb { width: 40px; }
  .compact .top { padding: 6px; }
  .compact .lb { width: 34px; }
  .compact .fld { height: 34px; }
  .compact .globe { width: 50px; height: 50px; }
  .compact .globe :global(svg) { width: 44px; height: 44px; }
  .compact .doc { margin: 4px 4px 0; }
  .compact .btns { grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; }
  .compact .btns .mo-btn { min-height: 40px; }
  .compact .client :global(.mos-mb) { flex-wrap: wrap; }
  .compact .client :global(.mos-mb .mb-l) { padding: 10px 7px; }
</style>
