<!--
  Netscape Navigator 3.0 on Windows 95, 1996: the labelled toolbar, the Location bar (it says
  "Go to:" while you type), the Directory buttons and the big N throbber with meteors, the status
  bar with the security key, the progress meter and the mail icon. Options toggles the bars and
  image loading for real; Window > Netscape Mail opens a mail window with letters from the .ice web.
-->
<script lang="ts">
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Viewport from "$sim/Viewport.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, savePage, printPage, findDialog, copySelection, type Menu, type MenuItem } from "$sim/parts/menus";
  import RDialog from "./parts/RDialog.svelte";
  import RWin from "./parts/RWin.svelte";
  import NsMail from "./parts/NsMail.svelte";
  import { os, dragBy, resizeBy, type Rect } from "./os.svelte";
  import { W95 } from "./glyphs";
  import { NS_ICONS } from "./icons-ns";
  import { recodeHtml, type Enc } from "./pageutil";
  import "./retro.css";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const en = (ru: string, e: string) => sim.t(ru, e);

  // ---------- options (Options menu, General Preferences), kept after "Save Options" ----------
  const DEF = { toolbar: true, location: true, directory: true, style: "both" as "both" | "pics" | "text", startHome: true, home: "home.ice/", under: true, font: "times", bg: "gray", enc: (sim.lang === "ru" ? "cp1251" : "latin1") as Enc };
  // svelte-ignore state_referenced_locally
  let opt = $state({ ...DEF, ...sim.getState("options", {}) });
  // svelte-ignore state_referenced_locally
  sim.homeUrl = opt.home;
  // svelte-ignore state_referenced_locally
  sim.start = opt.startHome ? opt.home : "about:blank";
  // svelte-ignore state_referenced_locally
  let savedOpt = $state(JSON.stringify(opt));
  const dirtyOpt = $derived(JSON.stringify(opt) !== savedOpt);
  function saveOptions() { sim.setState("options", $state.snapshot(opt)); savedOpt = JSON.stringify(opt); }
  const autoImg = $derived(sim.caps.img === 1);

  // Document encoding: a Russian page read as Latin-1 or KOI8-R.
  const seen = new WeakSet<object>();
  $effect(() => {
    const t = sim.tab, p = sim.page, enc = opt.enc;
    if (!t || !p || t.busy || seen.has(p)) return;
    const html = recodeHtml(p.html, enc);
    if (html === p.html) { seen.add(p); return; }
    const np: Page = { ...p, html };
    seen.add(np);
    t.page = np;
  });
  function setEnc(e: Enc) { opt.enc = e; sim.reload(); }

  // ---------- windows of Navigator (mail, bookmarks, history, source, info, preferences) ----------
  const RECTS: Record<string, Rect> = {
    mail: { x: 70, y: 40, w: 620, h: 440 }, book: { x: 160, y: 70, w: 420, h: 360 }, hist: { x: 120, y: 80, w: 520, h: 360 }, addr: { x: 200, y: 110, w: 380, h: 280 },
    src: { x: 60, y: 40, w: 640, h: 460 }, info: { x: 140, y: 90, w: 480, h: 330 }, prefs: { x: 150, y: 60, w: 470, h: 420 },
  };
  let compose = $state<{ to: string; subject: string; body: string } | null>(null);
  function openWin(kind: string, title: string) { os.open(kind, title, RECTS[kind], { owner: "skin", icon: mark(b, "ns-mk") }); }
  const mine = $derived(os.wins.filter((w) => w.owner === "skin" && !w.min));
  function mail(c: typeof compose = null) { compose = c; openWin("mail", "Netscape Mail - Inbox"); }
  let srcOf = $state({ url: "", html: "" });
  function source() { srcOf = { url: sim.url, html: sim.page?.html ?? "" }; openWin("src", `Netscape - [Source of: ${display(sim.url, false)}]`); }
  let histSel = $state(-1);
  let bookSel = $state(-1);
  let prefTab = $state(0);
  let draft = $state({ ...DEF });
  function prefsOpen() { draft = { ...opt }; prefTab = 0; openWin("prefs", "Preferences"); }
  function prefsApply() { opt = { ...draft }; sim.homeUrl = opt.home; sim.start = opt.startHome ? opt.home : "about:blank"; saveOptions(); }
  function openUrl(u: string) { os.raiseApp(); sim.go(u); }
  const titleOf = (u: string) => sim.visits.find((v) => v.url === u)?.title || display(u, false);

  // ---------- menus ----------
  const goHistory = $derived<MenuItem[]>(sim.tab ? sim.tab.h.map((u, i) => ({ label: `${i}  ${titleOf(u)}`, checked: i === sim.tab.i, act: () => { sim.tab.i = i; sim.load(); } })).slice(-10) : []);
  const DIR_MENU: [string, string][] = [["Netscape's Home", "home.ice/"], ["What's New?", "news.ice/"], ["What's Cool?", "penguin.ice/"], ["", ""], ["Internet Directory", "wiki.ice/"], ["Internet Search", "search.ice/"], ["Internet White Pages", "wiki.ice/tree"], ["About the Internet", "w3.ice/"]];
  const menus = $derived<Menu[]>([
    { label: "File", items: [
      { label: "New Web Browser", key: "Ctrl+N", act: () => sim.newTab(sim.homeUrl) },
      { label: "New Mail Message", key: "Ctrl+M", act: () => mail({ to: "", subject: "", body: "" }) },
      { label: "Mail Document...", act: () => mail({ to: "", subject: sim.tab?.title ?? "", body: `${display(sim.url, false)}\n` }) },
      SEP,
      { label: "Open Location...", key: "Ctrl+L", act: () => sim.openLocation() },
      { label: "Save As...", key: "Ctrl+S", act: () => savePage(sim) },
      SEP,
      { label: "Print...", key: "Ctrl+P", act: () => printPage(sim) },
      SEP,
      { label: "Close", key: "Ctrl+W", act: closeWindow },
      { label: "Exit", act: () => sim.exit() },
    ] },
    { label: "Edit", items: [
      { label: "Cut", key: "Ctrl+X", disabled: true },
      { label: "Copy", key: "Ctrl+C", act: copySelection },
      { label: "Paste", key: "Ctrl+V", disabled: true },
      SEP,
      { label: "Select All", key: "Ctrl+A", act: () => sim.selectAll() },
      SEP,
      { label: "Find...", key: "Ctrl+F", act: () => findDialog(sim) },
      { label: "Find Again", key: "F3", act: () => sim.findStep(1), disabled: !sim.find?.count },
    ] },
    { label: "View", items: [
      { label: "Reload", key: "Ctrl+R", act: () => sim.reload() },
      { label: "Load Images", key: "Ctrl+I", act: loadImages, disabled: autoImg },
      SEP,
      { label: "Document Source", act: source },
      { label: "Document Info", act: () => openWin("info", "Netscape - [Document Info]") },
    ] },
    { label: "Go", items: [
      { label: "Back", act: () => sim.back(), disabled: !sim.canBack },
      { label: "Forward", act: () => sim.fwd(), disabled: !sim.canFwd },
      { label: "Home", act: () => sim.home() },
      { label: "Stop Loading", key: "Esc", act: () => sim.stop(), disabled: !sim.tab?.busy },
      ...(goHistory.length ? [SEP, ...goHistory] : []),
    ] },
    { label: "Bookmarks", items: [
      { label: sim.isBookmarked() ? "Remove Bookmark" : "Add Bookmark", key: "Ctrl+D", act: () => sim.toggleBookmark() },
      { label: "Go to Bookmarks...", key: "Ctrl+B", act: () => openWin("book", "Netscape Bookmarks") },
      SEP,
      ...sim.bookmarks.map((x) => ({ label: x.title, act: () => sim.go(x.url) })),
    ] },
    { label: "Options", items: [
      { label: "General Preferences...", act: prefsOpen },
      SEP,
      { label: "Show Toolbar", checked: opt.toolbar, act: () => (opt.toolbar = !opt.toolbar) },
      { label: "Show Location", checked: opt.location, act: () => (opt.location = !opt.location) },
      { label: "Show Directory Buttons", checked: opt.directory, act: () => (opt.directory = !opt.directory) },
      SEP,
      { label: "Auto Load Images", checked: autoImg, act: () => sim.setCap("img", !autoImg) },
      { label: "Document Encoding", items: [
        { label: "Western (Latin1)", checked: opt.enc === "latin1", act: () => setEnc("latin1") },
        { label: "Cyrillic (KOI8-R)", checked: opt.enc === "koi8", act: () => setEnc("koi8") },
        { label: "Cyrillic (Windows-1251)", checked: opt.enc === "cp1251", act: () => setEnc("cp1251") },
      ] },
      SEP,
      { label: "Save Options", act: saveOptions, disabled: !dirtyOpt },
    ] },
    { label: "Directory", items: DIR_MENU.map(([l, u]) => (l ? { label: l, act: () => sim.go(u) } : SEP)) },
    { label: "Window", items: [
      { label: "Netscape Mail", act: () => mail() },
      { label: "Address Book", act: () => openWin("addr", "Address Book") },
      { label: "Bookmarks", act: () => openWin("book", "Netscape Bookmarks") },
      { label: "History", key: "Ctrl+H", act: () => { histSel = -1; openWin("hist", "Netscape History"); } },
      SEP,
      ...sim.tabs.map((t, i) => ({ label: `${i + 1} Netscape - [${t.title || "Untitled"}]`, checked: i === sim.ti, act: () => { sim.switchTab(i); os.raiseApp(); } })),
    ] },
    { label: "Help", items: [
      { label: "About Netscape...", act: () => sim.go("about:") },
      SEP,
      { label: "Handbook", act: () => sim.go("wiki.ice/netscape") },
      { label: "Release Notes", act: () => sim.go("news.ice/") },
      { label: "On Security", act: security },
      SEP,
      { label: en("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ] },
  ]);
  const DIR: [string, string][] = [["What's New?", "news.ice/"], ["What's Cool?", "penguin.ice/"], ["Destinations", "home.ice/"], ["Net Search", "search.ice/"], ["People", "wiki.ice/tree"], ["Software", "wiki.ice/netscape"]];

  function loadImages() { sim.setCap("img", true); }
  function security() {
    sim.alert(en("Этот документ не зашифрован. Ключ в левом нижнем углу сломан: соединение не защищено. Синий целый ключ означал бы защищённый документ.", "This is an insecure document that is not encrypted. The key in the lower left corner is broken: the connection is not secure. A whole key on a blue background would mean a secure document."), { title: "Netscape: Security Information", icon: "info" });
  }
  function closeWindow() { if (sim.tabs.length > 1) sim.closeTab(sim.ti); else sim.exit(); }

  // ---------- location ----------
  let addr = $state("");
  let typing = $state(false);
  let drop = $state(false);
  $effect(() => { const u = sim.displayUrl(false); if (!typing) addr = u; });
  function submit(e: SubmitEvent) { e.preventDefault(); typing = false; drop = false; sim.go(addr); (document.activeElement as HTMLElement)?.blur(); }
  const recent = $derived([...new Set([...sim.visits].reverse().map((v) => v.url))].slice(0, 10));
  $effect(() => {
    if (!drop) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".loc")) drop = false; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });

  // ---------- status ----------
  const host = $derived(sim.url.split("/")[0]);
  const statusText = $derived(
    sim.tab?.busy
      ? sim.tab.progress < 0.25 ? `Connect: Contacting host: ${host}...` : sim.tab.progress < 0.5 ? `Connect: Host contacted. Waiting for reply...` : `Transferring data from ${host}...`
      : sim.status || (sim.page ? "Document: Done." : ""),
  );
  // svelte-ignore state_referenced_locally
  let mailUnread = $state(((m) => (m ? m.inbox.some((l) => !l.read) : true))(sim.getState<{ inbox: { read?: boolean }[] } | null>("mail", null)));

  const TOOLS: [string, string, () => void, () => boolean][] = [
    ["back", "Back", () => sim.back(), () => !sim.canBack],
    ["fwd", "Forward", () => sim.fwd(), () => !sim.canFwd],
    ["home", "Home", () => sim.home(), () => false],
    ["reload", "Reload", () => sim.reload(), () => false],
    ["images", "Images", loadImages, () => autoImg],
    ["open", "Open", () => sim.openLocation(), () => false],
    ["print", "Print", () => printPage(sim), () => false],
    ["find", "Find", () => findDialog(sim), () => false],
    ["stop", "Stop", () => sim.stop(), () => !sim.tab?.busy],
  ];
  const click = () => sim.sound("click-retro");

  // ---------- keys ----------
  let root = $state<HTMLDivElement>();
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typingNow) => {
    if (e.key === "Escape") {
      if (drop) { drop = false; return true; }
      if (root?.querySelector(".mb-dd")) return true;
      if (sim.tab?.busy) { sim.stop(); return true; }
      return false;
    }
    if (e.key === "F3") { sim.findStep(1); return true; }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    const k = e.key.toLowerCase();
    const map: Record<string, () => void> = {
      n: () => sim.newTab(sim.homeUrl), m: () => mail({ to: "", subject: "", body: "" }), l: () => sim.openLocation(), s: () => savePage(sim), p: () => printPage(sim),
      w: closeWindow, f: () => findDialog(sim), d: () => sim.toggleBookmark(), b: () => openWin("book", "Netscape Bookmarks"), r: () => sim.reload(), i: loadImages, h: () => openWin("hist", "Netscape History"),
    };
    if (typingNow && (k === "c" || k === "v" || k === "x" || k === "a")) return false;
    if (map[k]) { map[k](); return true; }
    return false;
  };
  const anyBar = $derived(opt.toolbar || opt.location || opt.directory);
  const bars = $derived((opt.toolbar ? 1 : 0) + (opt.location ? 1 : 0) + (opt.directory ? 1 : 0));
</script>

{#snippet throbber(size: string)}
  <button class="thr {size}" class:busy={sim.tab?.busy} onclick={() => sim.go("home.ice/")} title={en("Домашняя страница Netscape", "Netscape's home page")} aria-label="Netscape">
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="ns-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020617"/><stop offset=".7" stop-color="#0b2155"/><stop offset="1" stop-color="#1d4a9a"/></linearGradient>
        <linearGradient id="ns-n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#b9dcff"/><stop offset="1" stop-color="#4f8fe0"/></linearGradient>
        <radialGradient id="ns-pl" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#7fc4ff"/><stop offset=".25" stop-color="#2a66c4"/><stop offset="1" stop-color="#061a40"/></radialGradient>
      </defs>
      <rect width="64" height="64" fill="url(#ns-sky)"/>
      <g fill="#fff">{#each [[8, 9], [20, 5], [50, 8], [57, 20], [11, 28], [42, 4], [30, 14]] as [x, y] (x + "-" + y)}<circle cx={x} cy={y} r=".8"/>{/each}</g>
      <ellipse cx="32" cy="78" rx="52" ry="30" fill="url(#ns-pl)"/>
      <path d="M-20 48 Q32 38 84 48" fill="none" stroke="#9fd6ff" stroke-width=".8" opacity=".8"/>
      <g class="meteors">
        <path class="m1" d="M0 0l-14-6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>
        <path class="m2" d="M0 0l-10-4" stroke="#cfe8ff" stroke-width="1.1" stroke-linecap="round"/>
        <path class="m3" d="M0 0l-12-5" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
      </g>
      <text x="32" y="47" text-anchor="middle" font-family="Times New Roman, Times, serif" font-weight="700" font-size="44" fill="url(#ns-n)" stroke="#000" stroke-width="1.2">N</text>
    </svg>
  </button>
{/snippet}

<div class="ns w95" class:compact bind:this={root} data-under={opt.under} data-font={opt.font} data-bg={opt.bg} data-style={opt.style}>
  <div class="frame w95-win" class:max={os.max || compact} class:gone={os.min} style:z-index={os.appZ}>
    <div class="w95-title" class:off={!os.appFront || os.active !== "app"} role="presentation" onpointerdown={(e) => { if (!os.max && !compact) dragBy(e, os.rect, { bounds: { w: 800, h: 572 } }); }} ondblclick={() => !compact && (os.max = !os.max)}>
      <span class="ico">{@html mark(b, "ns-mk")}</span>
      <span class="t">Netscape - [{sim.tab?.title || (sim.tab?.busy ? "" : "Untitled")}]</span>
      {#if !compact}
        <button class="w95-cap" aria-label="Minimize" onclick={() => (os.min = true)}>{@html W95.min}</button>
        <button class="w95-cap" aria-label={os.max ? "Restore" : "Maximize"} onclick={() => (os.max = !os.max)}>{@html os.max ? W95.restore : W95.max}</button>
      {/if}
      <button class="w95-cap x" aria-label="Close" onclick={closeWindow}>{@html W95.close}</button>
    </div>

    <div class="mbrow">
      <MenuBar {menus} class="ns-mb" onplay={click} />
      {#if !anyBar}{@render throbber("tiny")}{/if}
    </div>

    {#if anyBar}
      <div class="bars" style:--rows={bars}>
        {#if opt.toolbar}
          <div class="tools">
            {#each TOOLS as [k, label, act, dis] (k)}
              <button class="tbtn" disabled={dis()} onclick={() => { click(); act(); }} title={label}>
                {#if opt.style !== "text"}{@html NS_ICONS[k]}{/if}
                {#if opt.style !== "pics"}<span>{label}</span>{/if}
              </button>
            {/each}
          </div>
        {/if}
        {#if opt.location}
          <form class="loc" onsubmit={submit}>
            <label for="ns-loc">{typing ? "Go to:" : "Location:"}</label>
            <div class="combo w95-field">
              <input id="ns-loc" bind:value={addr} oninput={() => (typing = true)} onblur={() => setTimeout(() => (typing = false), 150)} spellcheck="false" autocomplete="off" autocapitalize="off" />
              <button type="button" class="dd w95-btn" aria-label={en("Недавние адреса", "Recent locations")} aria-expanded={drop} onclick={() => (drop = !drop)}>{@html `<svg viewBox="0 0 7 4" width="7" height="4"><path d="M0 0h7L3.5 4z"/></svg>`}</button>
            </div>
            {#if drop}
              <div class="ddl" role="listbox">
                {#each recent as u (u)}<button role="option" aria-selected={u === sim.url} onclick={() => { drop = false; sim.go(u); }}>{display(u, false)}</button>{/each}
                {#if !recent.length}<span class="none">{en("Пока пусто", "Nothing yet")}</span>{/if}
              </div>
            {/if}
          </form>
        {/if}
        {#if opt.directory}
          <div class="dir">
            {#each DIR as [l, u] (l)}<button class="w95-btn" onclick={() => { click(); sim.go(u); }}>{l}</button>{/each}
          </div>
        {/if}
        {#if !compact}{@render throbber("big")}{/if}
      </div>
    {/if}

    <div class="content w95-sunken w95-sb">
      <Viewport {sim} ua="ns" />
    </div>

    <div class="status">
      <button class="cell key" onclick={() => openWin("info", "Netscape - [Document Info]")} title={en("Документ не защищён", "Insecure document")} aria-label={en("Сведения о безопасности", "Security information")}>
        <span class="broken">{@html NS_ICONS.key}</span>
      </button>
      <span class="cell text">{statusText}</span>
      <span class="cell prog"><i style:width="{sim.tab?.busy ? Math.round(sim.tab.progress * 100) : 0}%"></i></span>
      <button class="cell mailic" onclick={() => mail()} title="Netscape Mail" aria-label="Netscape Mail">{@html mailUnread ? NS_ICONS.mailNew : NS_ICONS.mail}</button>
    </div>
    {#if !os.max && !compact}<div class="grip" role="presentation" onpointerdown={(e) => resizeBy(e, os.rect, { w: 420, h: 300 })}></div>{/if}
  </div>

  {#each mine as w (w.id)}
    <RWin os="w95" title={w.title} rect={w.rect} z={w.z} {compact} fixed icon={mark(b, "ns-mk")} active={os.isFront(w.id)} resizable
      onclose={() => os.close(w.id)} onmin={() => (w.min = true)} onfocus={() => os.raise(w.id)}>
      {#if w.kind === "mail"}
        <NsMail {sim} {b} bind:compose onopen={openUrl} onunread={(n) => (mailUnread = n > 0)} />
      {:else if w.kind === "book"}
        <div class="pane">
          <div class="list w95-sunken" role="listbox">
            <div class="tree-h"><svg viewBox="0 0 16 14" aria-hidden="true"><path d="M1 3h5l1 1h8v9H1z" fill="#f2cf54" stroke="#000"/></svg>{en("Закладки пользователя", "Bookmarks for You")}</div>
            {#each sim.bookmarks as x, i (x.url)}
              <button role="option" aria-selected={bookSel === i} class:on={bookSel === i} onclick={() => (bookSel = i)} ondblclick={() => openUrl(x.url)}>
                <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1h7l3 3v9H2z" fill="#fff" stroke="#000"/><path d="M4 6h6M4 8h6M4 10h4" stroke="#00a"/></svg>{x.title}
              </button>
            {/each}
          </div>
          <div class="row">
            <button class="w95-btn" disabled={bookSel < 0} onclick={() => openUrl(sim.bookmarks[bookSel].url)}>Go To</button>
            <button class="w95-btn" disabled={sim.isBookmarked()} onclick={() => sim.toggleBookmark()}>{en("Добавить текущую", "Add Current")}</button>
            <button class="w95-btn" disabled={bookSel < 0} onclick={() => { sim.toggleBookmark(sim.bookmarks[bookSel].url); bookSel = -1; }}>Delete</button>
          </div>
        </div>
      {:else if w.kind === "hist"}
        <div class="pane">
          <div class="list w95-sunken grid3" role="listbox">
            <div class="hh"><span>Title</span><span>Location</span><span>Last Visited</span></div>
            {#each [...sim.visits].reverse() as v, i (v.url)}
              <button role="option" aria-selected={histSel === i} class:on={histSel === i} onclick={() => (histSel = i)} ondblclick={() => openUrl(v.url)}>
                <span>{v.title}</span><span>{display(v.url, false)}</span><span>{new Date(v.at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-US", { hour: "2-digit", minute: "2-digit" })}</span>
              </button>
            {/each}
          </div>
          <div class="row">
            <button class="w95-btn" disabled={histSel < 0} onclick={() => openUrl([...sim.visits].reverse()[histSel].url)}>Go to</button>
            <button class="w95-btn" disabled={histSel < 0} onclick={() => { const v = [...sim.visits].reverse()[histSel]; if (!sim.isBookmarked(v.url)) sim.toggleBookmark(v.url, v.title); }}>Create Bookmark</button>
            <button class="w95-btn" onclick={() => os.close(w.id)}>Close</button>
          </div>
        </div>
      {:else if w.kind === "addr"}
        <div class="pane">
          <div class="list w95-sunken grid2" role="listbox">
            <div class="hh"><span>Name</span><span>E-Mail Address</span></div>
            {#each [[en("Пингвин", "Penguin"), "penguin@penguin.ice"], [en("Морж", "Walrus"), "walrus@floe7.ice"], [en("Тюлень", "Seal"), "seal@floe7.ice"], [en("Ледовые ведомости", "The Ice Gazette"), "editor@news.ice"]] as [n, a] (a)}
              <button role="option" aria-selected={compose?.to === a} ondblclick={() => mail({ to: a, subject: "", body: "" })} onclick={() => mail({ to: a, subject: "", body: "" })}><span>{n}</span><span>{a}</span></button>
            {/each}
          </div>
          <p class="hint">{en("Щёлкните по имени, чтобы написать письмо.", "Click a name to write a letter.")}</p>
        </div>
      {:else if w.kind === "src"}
        <pre class="src w95-sunken w95-sb">{srcOf.html.trim()}</pre>
      {:else if w.kind === "info"}
        <div class="pane info w95-sunken">
          <p><b>{sim.tab?.title}</b></p>
          <p>{en("Адрес", "Location")}: {display(sim.url, false)}<br />{en("Последнее изменение", "Last Modified")}: {en("неизвестно", "Unknown")}<br />Content-Type: text/html<br />{en("Размер", "Content-Length")}: {(sim.page?.html.length ?? 0).toLocaleString()} bytes</p>
          <hr />
          <p><span class="broken">{@html NS_ICONS.key}</span> {en("Этот документ не защищён: он передаётся без шифрования.", "This is an insecure document that is not encrypted and offers no security protection.")}</p>
        </div>
      {:else if w.kind === "prefs"}
        <div class="pane prefs">
          <div class="tabs" role="tablist">
            {#each ["Appearance", "Fonts", "Colors"] as t, i (t)}<button role="tab" aria-selected={prefTab === i} class:on={prefTab === i} onclick={() => (prefTab = i)}>{t}</button>{/each}
          </div>
          <div class="sheet">
            {#if prefTab === 0}
              <fieldset class="w95-group"><legend>Toolbars</legend>
                <span>Show Main Toolbar as:</span>
                {#each [["pics", "Pictures"], ["text", "Text"], ["both", "Pictures and Text"]] as [v, l] (v)}
                  <button class="w95-check radio" role="radio" aria-checked={draft.style === v} onclick={() => (draft.style = v as typeof draft.style)}><i></i>{l}</button>
                {/each}
              </fieldset>
              <fieldset class="w95-group"><legend>Startup</legend>
                <span>Browser Starts With:</span>
                <button class="w95-check radio" role="radio" aria-checked={!draft.startHome} onclick={() => (draft.startHome = false)}><i></i>Blank Page</button>
                <button class="w95-check radio" role="radio" aria-checked={draft.startHome} onclick={() => (draft.startHome = true)}><i></i>Home Page Location:</button>
                <input class="w95-field" bind:value={draft.home} spellcheck="false" />
              </fieldset>
              <fieldset class="w95-group"><legend>Link Styles</legend>
                <button class="w95-check" role="checkbox" aria-checked={draft.under} onclick={() => (draft.under = !draft.under)}><i></i>Links are: Underlined</button>
              </fieldset>
            {:else if prefTab === 1}
              <fieldset class="w95-group"><legend>Fonts and Encodings</legend>
                <span>Proportional Font:</span>
                {#each [["times", "Times New Roman"], ["arial", "Arial"], ["courier", "Courier New"]] as [v, l] (v)}
                  <button class="w95-check radio" role="radio" aria-checked={draft.font === v} onclick={() => (draft.font = v)}><i></i>{l}</button>
                {/each}
              </fieldset>
            {:else}
              <fieldset class="w95-group"><legend>Colors</legend>
                <span>Background:</span>
                <button class="w95-check radio" role="radio" aria-checked={draft.bg === "gray"} onclick={() => (draft.bg = "gray")}><i></i>Default (gray)</button>
                <button class="w95-check radio" role="radio" aria-checked={draft.bg === "white"} onclick={() => (draft.bg = "white")}><i></i>White</button>
              </fieldset>
            {/if}
          </div>
          <div class="row end">
            <button class="w95-btn def" onclick={() => { prefsApply(); os.close(w.id); }}>OK</button>
            <button class="w95-btn" onclick={() => os.close(w.id)}>{en("Отмена", "Cancel")}</button>
            <button class="w95-btn" disabled={JSON.stringify(draft) === JSON.stringify(opt)} onclick={prefsApply}>{en("Применить", "Apply")}</button>
          </div>
        </div>
      {/if}
    </RWin>
  {/each}

  <RDialog {sim} os="w95" title="Netscape" />
</div>

<style>
  .ns { position: relative; width: 100%; height: 100%; }
  .frame { position: absolute; inset: 0; }
  .frame.max { padding: 2px; }
  .frame.gone { visibility: hidden; }
  .grip { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; touch-action: none; }
  .ns :global(.ns-mk) { width: 16px; height: 16px; display: grid; place-items: center; background: var(--mk-bg); color: var(--mk-fg); font: 700 10px/1 "Times New Roman", serif; }
  .mbrow { display: flex; align-items: center; flex: none; }
  .mbrow :global(.ns-mb) { flex: 1; --mb-font: 11px/1.2 "MS Sans Serif", Tahoma, sans-serif; --mb-pad: 3px 7px; }
  .bars { display: grid; grid-template-columns: 1fr auto; flex: none; border-top: 1px solid #808080; box-shadow: inset 0 1px #fff; }
  .bars > :not(.thr) { grid-column: 1; }
  .thr.big { grid-column: 2; grid-row: 1 / span var(--rows); margin: 3px 3px 3px 6px; align-self: center; }
  .thr { padding: 0; border: 0; background: #000; box-shadow: inset -1px -1px #fff, inset 1px 1px #808080, inset -2px -2px #dfdfdf, inset 2px 2px #000; padding: 2px; cursor: default; display: block; }
  .thr.big { width: 64px; height: 64px; }
  .bars[style*="--rows:1"] .thr.big, .bars[style*="--rows: 1"] .thr.big { width: 40px; height: 40px; }
  .thr.tiny { width: 24px; height: 22px; margin-right: 3px; }
  .thr svg { width: 100%; height: 100%; display: block; }
  .thr .meteors path { opacity: 0; }
  .thr.busy .m1 { animation: met 1s linear infinite; }
  .thr.busy .m2 { animation: met 1s linear .33s infinite; }
  .thr.busy .m3 { animation: met 1s linear .66s infinite; }
  @keyframes met { 0% { opacity: 0; transform: translate(10px, 4px); } 15% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(62px, 26px); } }
  .thr.busy .m2 { animation-name: met2; }
  @keyframes met2 { 0% { opacity: 0; transform: translate(30px, -2px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translate(70px, 16px); } }
  .thr.busy .m3 { animation-name: met3; }
  @keyframes met3 { 0% { opacity: 0; transform: translate(0, 18px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translate(50px, 40px); } }
  @media (prefers-reduced-motion: reduce) { .thr.busy .meteors path { animation: none; opacity: .8; } }
  .tools { display: flex; gap: 1px; padding: 3px 3px 2px; border-bottom: 1px solid #808080; box-shadow: 0 1px #fff; }
  .tbtn { min-width: 46px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 2px 3px; border: 0; background: transparent; font: inherit; cursor: default; color: #000; }
  [data-style="both"] .tbtn { min-height: 42px; }
  .tbtn:hover:not(:disabled) { box-shadow: inset -1px -1px #808080, inset 1px 1px #fff; }
  .tbtn:active:not(:disabled) { box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; padding: 3px 2px 1px 4px; }
  .tbtn:disabled { color: #808080; text-shadow: 1px 1px #fff; }
  .tbtn:disabled :global(svg) { filter: grayscale(1) contrast(.5) brightness(1.25); opacity: .65; }
  .tbtn :global(svg) { width: 26px; height: 24px; }
  .loc { position: relative; display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-bottom: 1px solid #808080; box-shadow: 0 1px #fff; margin: 0; }
  .loc label { width: 52px; flex: none; text-align: right; }
  .combo { flex: 1; min-width: 0; display: flex; padding: 2px; }
  .combo input { flex: 1; min-width: 0; border: 0; outline: 0; font: inherit; padding: 1px 3px; background: transparent; }
  .combo .dd { min-width: 16px; width: 16px; min-height: 17px; height: 17px; padding: 0; display: grid; place-items: center; }
  .ddl { position: absolute; left: 64px; right: 6px; top: calc(100% - 4px); z-index: 40; background: #fff; border: 1px solid #000; display: flex; flex-direction: column; max-height: 200px; overflow: auto; }
  .ddl button { border: 0; background: none; text-align: left; font: inherit; padding: 2px 4px; cursor: default; color: #000; }
  .ddl button:hover { background: #000080; color: #fff; }
  .none { padding: 2px 4px; color: #808080; }
  .dir { display: flex; gap: 2px; padding: 3px 4px 4px; }
  .dir .w95-btn { min-width: 0; flex: 1; padding: 0 4px; white-space: nowrap; }
  .content { flex: 1; min-height: 0; margin-top: 2px; padding: 2px; display: flex; }
  .content :global(.vp) { flex: 1; }
  .ns :global(.ua-ns) { font-size: 16px; }
  .ns :global(.pr input) { border: 0; border-radius: 0; background: #fff; color: #000; padding: 3px 4px; font: 13px/1.2 "Courier New", Courier, monospace; box-shadow: inset -1px -1px #fff, inset 1px 1px #808080, inset -2px -2px #dfdfdf, inset 2px 2px #000; }
  .ns :global(.pr input[type="submit"]) { background: #c0c0c0; padding: 4px 12px; font: 12px/1.2 "MS Sans Serif", Tahoma, sans-serif; box-shadow: inset -1px -1px #000, inset 1px 1px #fff, inset -2px -2px #808080, inset 2px 2px #dfdfdf; }
  .ns :global(.pr input[type="submit"]:active) { box-shadow: inset -1px -1px #fff, inset 1px 1px #000; }
  .ns[data-font="arial"] :global(.pr) { font-family: Arial, Helvetica, sans-serif; }
  .ns[data-font="courier"] :global(.pr) { font-family: "Courier New", Courier, monospace; }
  .ns[data-under="false"] :global(.pr a) { text-decoration: none; }
  .ns[data-bg="white"] :global(.ua-ns) { background: #fff; }
  .status { display: flex; gap: 2px; height: 20px; flex: none; margin-top: 2px; }
  .cell { display: flex; align-items: center; padding: 0 4px; box-shadow: inset -1px -1px #fff, inset 1px 1px #808080; white-space: nowrap; overflow: hidden; min-width: 0; }
  button.cell { border: 0; background: #c0c0c0; cursor: default; justify-content: center; }
  button.cell:active { box-shadow: inset 1px 1px #000, inset -1px -1px #fff; }
  .key { width: 30px; }
  .broken { display: inline-block; vertical-align: middle; width: 24px; height: 14px; }
  .broken :global(svg) { display: block; }
  .text { flex: 1; text-overflow: ellipsis; }
  .prog { width: 130px; padding: 3px; }
  .prog i { display: block; height: 100%; background: #000080; transition: width .1s linear; }
  .mailic { width: 30px; }
  .pane { display: flex; flex-direction: column; gap: 6px; padding: 6px; flex: 1; min-height: 0; }
  .list { flex: 1; min-height: 0; overflow: auto; background: #fff; padding: 2px; display: flex; flex-direction: column; }
  .list button { display: flex; align-items: center; gap: 4px; border: 0; background: none; font: inherit; padding: 1px 4px; text-align: left; cursor: default; color: #000; }
  .list button svg { width: 14px; height: 14px; flex: none; }
  .list button.on { background: #000080; color: #fff; }
  .tree-h { display: flex; align-items: center; gap: 4px; padding: 1px 2px; font-weight: 700; }
  .tree-h svg { width: 16px; height: 14px; }
  .grid3 .hh, .grid3 button { display: grid; grid-template-columns: 1.2fr 1fr 80px; gap: 6px; }
  .grid2 .hh, .grid2 button { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .hh { background: #c0c0c0; box-shadow: inset -1px -1px #808080, inset 1px 1px #fff; padding: 1px 4px; }
  .list button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; }
  .row.end { justify-content: flex-end; }
  .hint { margin: 0; color: #404040; }
  .src { flex: 1; margin: 4px; overflow: auto; background: #fff; padding: 6px; font: 12px/1.4 "Courier New", Courier, monospace; white-space: pre-wrap; word-break: break-word; }
  .info { background: #fff; margin: 4px; padding: 10px; overflow: auto; }
  .info p { margin: 0 0 8px; }
  .prefs .tabs { display: flex; gap: 0; padding-left: 2px; margin-bottom: -1px; position: relative; z-index: 1; }
  .prefs .tabs button { border: 0; background: #c0c0c0; font: inherit; padding: 3px 10px; box-shadow: inset 1px 1px #fff, inset -1px 0 #000, inset -2px 0 #808080; border-radius: 3px 3px 0 0; cursor: default; color: #000; margin-top: 2px; }
  .prefs .tabs button.on { margin-top: 0; padding-bottom: 5px; }
  .sheet { flex: 1; min-height: 0; overflow: auto; padding: 8px 10px; display: flex; flex-direction: column; gap: 8px; box-shadow: inset -1px -1px #000, inset 1px 1px #fff, inset -2px -2px #808080; }
  .sheet fieldset { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
  .sheet fieldset input { align-self: stretch; margin-left: 20px; }

  .compact .frame { padding: 0; }
  .compact .w95-title { height: 32px; }
  .compact .w95-cap { width: 36px; height: 26px; }
  .compact .mbrow :global(.ns-mb) { flex-wrap: wrap; }
  .compact .mbrow :global(.ns-mb .mb-l) { padding: 10px 7px; }
  .compact .bars { grid-template-columns: 1fr; }
  .compact .tools { flex-wrap: wrap; justify-content: space-between; }
  .compact .tbtn { min-width: 40px; min-height: 42px; flex: 1; }
  .compact .tbtn span { display: none; }
  .compact .loc label { width: auto; }
  .compact .combo { min-height: 36px; }
  .compact .combo .dd { width: 30px; height: 30px; min-height: 30px; }
  .compact .dir { flex-wrap: wrap; }
  .compact .dir .w95-btn { flex: 1 1 30%; min-height: 36px; }
  .compact .status { height: 28px; }
  .compact .prog { width: 70px; }
</style>
