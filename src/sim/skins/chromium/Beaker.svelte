<!--
  Beaker Browser 1.1 (Blue Link Labs, December 2020) on macOS: an Electron window with a light tab
  strip whose active tab has a blue line on top, a toolbar with Back, Forward, Reload, Up and Home,
  a rounded address bar with the site-info chip on the left (a drive's title, a pencil on your own
  drives), the peer count, a bookmark star and the site menu chevron, and the three-line browser
  menu (New Hyperdrive, My Private Drive, My Library, History, Settings, Print, Help, network status).
  Hyperdrives live in beaker/drives.svelte.ts and are served on the .ice web at hyper.ice while
  Beaker runs; the address bar shows them as hyper://<key>/. The editor pane (Cmd+B) opens beside
  the page, Webterm (Ctrl+`) on the other side. Peers are simulated, with documentation addresses.
  Sources: app/fg/shell-window, app/fg/shell-menus, app/bg/ui/window-menu.js and
  app/userland/desktop of the 1.x source, and the 1.0 release post.
-->
<script lang="ts">
  import "./cr.css";
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { LOCAL } from "$lib/web/web.js";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_MAC, type CrItem, type Fork } from "./kit.svelte";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrMenu from "./CrMenu.svelte";
  import CrPop from "./CrPop.svelte";
  import CrFav from "./CrFav.svelte";
  import { Drives, HOST, toHyper, fromHyper, split, short, page, type Drive, type Mode } from "./beaker/drives.svelte";
  import BkEditor from "./beaker/BkEditor.svelte";
  import BkTerm from "./beaker/BkTerm.svelte";
  import BkDesktop from "./beaker/BkDesktop.svelte";
  import BkLibrary from "./beaker/BkLibrary.svelte";
  import BkCreate from "./beaker/BkCreate.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = "newtab";
  const cfg: Fork = {
    scheme: "beaker", product: "Beaker Browser", short: "Beaker", google: false, translate: false,
    pages: ["settings", "help", "history", "library"], lastTabCloses: true,
    own: { library: { n: ["Библиотека", "Library"], icon: "hard-drives" } },
  };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  // svelte-ignore state_referenced_locally
  const drives = new Drives(sim);
  const t = (ru: string, en: string) => cr.t(ru, en);

  // ---------- hyperdrives on the .ice web, while Beaker runs ----------
  LOCAL[HOST] = (ctx, path, q) => page(drives, ctx, path, q);
  $effect(() => () => { delete LOCAL[HOST]; });
  // The address bar speaks hyper://.
  const baseAddr = cr.addr.bind(cr);
  cr.addr = (url = sim.url) => toHyper(url) ?? baseAddr(url);

  // The hovered link in the status bubble, too.
  $effect(() => { const s = sim.status; if (s?.startsWith(HOST + "/")) sim.status = toHyper(s) ?? s; });

  const here = $derived(split(sim.url));
  const drive = $derived(here ? drives.get(here.key) : undefined);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const priv = (d: Drive) => d.key === "private";
  function titleOf(d: Drive) {
    if (priv(d)) return t("Мой приватный драйв", "My Private Drive");
    try { return JSON.parse(d.files["/index.json"] ?? "{}").title || d.title; } catch { return d.title; }
  }

  // ---------- editor and terminal ----------
  let edOpen = $state(false);
  let edKey = $state("private");
  let edFile = $state<string | null>(null);
  let term = $state(false);
  function pick(d: Drive, path: string) {
    const dir = path.replace(/\/?$/, "/");
    return path in d.files ? path : [dir + "index.html", dir + "index.md"].find((f) => f in d.files) ?? null;
  }
  function toggleEditor(on = !edOpen) {
    cr.close();
    if (on && here) { const d = drives.get(here.key); if (d) { edKey = d.key; edFile = pick(d, here.path); } }
    edOpen = on;
  }
  function toggleTerm(on = !term) { cr.close(); term = on; }
  // The editor follows the page.
  $effect(() => {
    const h = here;
    if (!h) return;
    untrack(() => {
      if (!edOpen) return;
      const d = drives.get(h.key);
      if (!d) return;
      if (edKey !== h.key) { edKey = h.key; edFile = null; }
      const f = pick(d, h.path);
      if (f) edFile = f;
    });
  });
  // "Create an index.md or index.html": the page made the file, open it in the editor.
  $effect(() => {
    const c = drives.created;
    if (!c) return;
    untrack(() => {
      edKey = c.key; edFile = c.path; edOpen = true; drives.created = null;
      // The file exists now: the address loses its ?new= part.
      const tb = sim.tab;
      if (tb && /\?new=/.test(tb.h[tb.i] ?? "")) tb.h[tb.i] = tb.h[tb.i].replace(/\?new=[^&#]*$/, "");
    });
  });

  // ---------- live reloading ----------
  let live = $state<Record<string, boolean>>({});
  let seenKey = "", seenFiles: unknown = null;
  $effect(() => {
    const k = here?.key, f = drive?.files;
    if (!k || !f) { seenFiles = null; return; }
    if (k === seenKey && seenFiles && f !== seenFiles && untrack(() => live[k] && !sim.tab?.busy)) untrack(() => sim.reload());
    seenKey = k; seenFiles = f;
  });

  // ---------- drives: create, fork, properties ----------
  let dlg = $state<Mode | null>(null);
  function openDrive(d: Drive, edit: boolean) {
    const url = drives.url(d);
    if (sim.url === "newtab" || !sim.url || cr.page) sim.go(url); else sim.newTab(url);
    if (edit) { edKey = d.key; edFile = null; edOpen = true; }
  }
  function done(v: { title: string; desc: string; tags: string; label: string }) {
    const m = dlg;
    dlg = null;
    if (!m) return;
    if (m.kind === "new") {
      const d = drives.create({ title: v.title, desc: v.desc, tags: v.tags });
      openDrive(d, true);
      cr.flash(t("Гипердрайв создан на этом компьютере", "Hyperdrive created on this computer"));
    } else if (m.kind === "fork") {
      openDrive(drives.fork(m.d, v.label), true);
      cr.flash(t("Форк создан: эта копия ваша", "Fork created: this copy is yours"));
    } else {
      const d = m.d;
      d.title = v.title || d.title; d.desc = v.desc; d.tags = v.tags;
      let j: Record<string, unknown> = {};
      try { j = JSON.parse(d.files["/index.json"] ?? "{}"); } catch { /* keep the rest empty */ }
      drives.write(d.key, "/index.json", JSON.stringify({ ...j, title: d.title, description: d.desc || undefined, tags: d.tags ? d.tags.split(/\s+/) : undefined }, null, 2) + "\n");
      if (here?.key === d.key) sim.reload();
    }
  }
  const newDrive = () => { cr.close(); dlg = { kind: "new" }; };
  const forkDrive = (d: Drive | undefined = drive) => { cr.close(); if (d && !priv(d)) dlg = { kind: "fork", d }; };
  const editProps = (d: Drive | undefined = drive) => { cr.close(); if (d?.own && !priv(d)) dlg = { kind: "props", d }; };
  const editDrive = (d: Drive) => { sim.go(drives.url(d)); edKey = d.key; edFile = pick(d, "/"); edOpen = true; };

  function copy(s: string, msg: string) { navigator.clipboard?.writeText(s).catch(() => {}); cr.flash(msg); }
  function copyUrl() {
    cr.close();
    copy(cr.addr(), drive?.own && !priv(drive) ? t("Адрес скопирован. Кто его откроет, станет участником сети вашего драйва.", "URL copied. Whoever opens it becomes a peer of your drive.") : t("Адрес скопирован", "URL copied"));
    if (drive?.own) drives.sharePeers(drive);
  }
  const copyKey = () => { cr.close(); if (drive) copy(drive.key, t("Ключ драйва скопирован", "Drive key copied")); };
  function toggleLive() {
    cr.close();
    if (!here) return;
    live = { ...live, [here.key]: !live[here.key] };
    cr.flash(live[here.key] ? t("Живая перезагрузка включена", "Live reloading enabled") : t("Живая перезагрузка выключена", "Live reloading disabled"));
  }
  function host(d: Drive, on: boolean) {
    drives.setHosting(d, on);
    cr.flash(on ? t("Вы раздаёте этот драйв: он останется в сети, даже когда другие уйдут", "You host this drive: it stays online when the others leave") : t("Вы больше не раздаёте этот драйв", "You no longer host this drive"));
  }

  // ---------- toolbar ----------
  const up = $derived.by(() => {
    const u = sim.url;
    if (!u || u === "newtab" || u.startsWith("about:") || u.startsWith("view-source:")) return null;
    const base = u.split(/[?#]/)[0];
    const h = split(base);
    const i = base.indexOf("/");
    const path = h ? h.path : i < 0 ? "/" : base.slice(i);
    if (path === "/") return null;
    const parent = path.replace(/\/$/, "").replace(/[^/]*$/, "") || "/";
    return h ? `${HOST}/${h.key}${parent}` : base.slice(0, i) + parent;
  });
  // A made-up public address of this computer, from the documentation range.
  // svelte-ignore state_referenced_locally
  const myAddr = sim.getState("bk.addr", `203.0.113.${20 + Math.floor(Math.random() * 200)}:${3000 + Math.floor(Math.random() * 900)}`);
  // svelte-ignore state_referenced_locally
  sim.setState("bk.addr", myAddr);

  function rewrite(q: string): boolean {
    const s = q.trim();
    const h = fromHyper(s);
    if (h) { sim.go(h); return true; }
    const m = s.match(/^beaker:\/\/([a-z-]*)/i);
    if (!m) return false;
    const id = m[1].toLowerCase();
    if (!id || id === "desktop" || id === "start") sim.go("newtab");
    else if (["library", "history", "settings"].includes(id)) sim.go("about:" + id);
    else return false;
    return true;
  }

  // ---------- menus ----------
  const browserMenu = (): CrItem[] => [
    { label: t("Новый гипердрайв...", "New Hyperdrive..."), icon: "plus", act: newDrive },
    { sep: true },
    { label: t("Мой приватный драйв", "My Private Drive"), icon: "lock-key", act: () => sim.go(`${HOST}/private/`) },
    { label: t("Моя библиотека", "My Library"), icon: "hard-drives", act: () => cr.open("library") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => cr.open("history") },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => cr.open("settings") },
    { sep: true },
    { label: t("Печать", "Print"), icon: "printer", disabled: !pageOk, act: () => (cr.printing = true) },
    { label: t("Справка", "Help"), icon: "question", act: () => cr.open("help") },
    { label: t("Карточка на айсберге", "Card on the iceberg"), icon: "info", act: () => sim.info() },
    { sep: true },
    { kind: "head", label: t("Состояние сети (симуляция)", "Network Status (simulated)") },
    { kind: "head", label: myAddr },
    { kind: "head", label: t("✓ Пробиваемость NAT есть (hole-punchable)", "✓ Hole-punchable") },
  ];
  const siteMenu = (): CrItem[] => [
    { label: t("Копировать адрес", "Copy URL"), icon: "link", act: copyUrl },
    ...(drive ? [
      { label: t("Копировать ключ драйва", "Copy Drive Key"), icon: "fingerprint", act: copyKey },
      { sep: true },
      { label: t("Живая перезагрузка", "Toggle Live Reloading"), icon: "lightning", checked: !!live[drive.key], act: toggleLive },
    ] : []),
  ];
  const editItems = (): CrItem[] => [
    { label: t("Редактор", "Toggle Editor"), icon: "code", key: "Ctrl+B", checked: edOpen, act: () => toggleEditor() },
    { label: t("Терминал", "Toggle Terminal"), icon: "terminal-window", checked: term, act: () => toggleTerm() },
  ];
  const phoneMenu = (): CrItem[] => [
    { label: t("Новая вкладка", "New tab"), icon: "plus", act: () => cr.newTab() },
    { label: t("Новый гипердрайв...", "New Hyperdrive..."), icon: "hard-drives", act: newDrive },
    { label: t("Мой приватный драйв", "My Private Drive"), icon: "lock-key", act: () => sim.go(`${HOST}/private/`) },
    { label: t("Моя библиотека", "My Library"), icon: "folder", act: () => cr.open("library") },
    { label: t("История", "History"), icon: "clock-counter-clockwise", act: () => cr.open("history") },
    { sep: true },
    { label: t("О сайте", "Site information"), icon: "info", disabled: !drive, act: () => (cr.pop = "bk-info") },
    ...editItems(),
    { label: t("Форк драйва...", "Fork Drive..."), icon: "git-fork", disabled: !drive || priv(drive), act: () => forkDrive() },
    { label: t("Копировать адрес", "Copy URL"), icon: "link", disabled: !pageOk, act: copyUrl },
    { sep: true },
    { label: t("Настройки", "Settings"), icon: "gear-six", act: () => cr.open("settings") },
    { label: t("Карточка на айсберге", "Card on the iceberg"), icon: "info", act: () => sim.info() },
  ];
  // The macOS menu bar: Beaker's Drive and Developer menus (desktops/macos.svelte reads sim.macMenus).
  const asMenu = (items: CrItem[]): any[] => items.map((x) => (x.sep ? { sep: true, label: "" } : { label: x.label, act: x.act, checked: x.checked, disabled: x.disabled, key: x.key }));
  // svelte-ignore state_referenced_locally
  (sim as any).macMenus = () => [
    { label: t("Драйв", "Drive"), items: asMenu([
      { label: t("Новый гипердрайв...", "New Hyperdrive..."), act: newDrive },
      { label: t("Форк драйва", "Fork Drive"), disabled: !drive || priv(drive), act: () => forkDrive() },
      { label: t("Свойства драйва", "Drive Properties"), disabled: !drive?.own || priv(drive), act: () => editProps() },
    ]) },
    { label: t("Разработка", "Developer"), items: asMenu([...editItems(), ...(drive ? [{ label: t("Живая перезагрузка", "Toggle Live Reloading"), checked: !!live[drive.key], act: toggleLive }] : [])]) },
  ];
  $effect(() => () => { delete (sim as any).macMenus; });
  const ctxExtra = (): CrItem[] => (drive ? [{ label: t("Править исходник", "Edit Source"), icon: "code", act: () => toggleEditor(true) }, { label: t("Открыть терминал", "Open Terminal"), icon: "terminal-window", act: () => toggleTerm(true) }, { sep: true }] : []);

  function keys(e: KeyboardEvent): boolean {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") { toggleEditor(); return true; }
    if (e.ctrlKey && (e.key === "`" || e.key === "~")) { toggleTerm(); return true; }
    return false;
  }
  $effect(() => {
    compact;
    const inner = sim.onKey;
    sim.onKey = (e, typing) => {
      if (e.key === "Escape" && dlg && !sim.dialog) { dlg = null; return true; }
      return inner?.(e, typing) ?? false;
    };
  });
</script>

{#snippet infoBody(d: Drive)}
  {@const forks = drives.list.filter((x) => x.forkOf === d.key)}
  {@const parent = d.forkOf ? drives.get(d.forkOf) : undefined}
  <div class="bp si" data-popkeep role="dialog" aria-label={t("О сайте", "Site information")}>
    <header>
      <span class="dic" class:priv={priv(d)}><Icon name={priv(d) ? "lock-key" : "hard-drives"} size="18px" /></span>
      <div><b>{titleOf(d)}</b>{#if d.desc}<small>{d.desc}</small>{/if}</div>
    </header>
    <code class="key">hyper://{d.key}/</code>
    <p class="own">{#if priv(d)}{t("Системный драйв: виден только вам.", "System drive: only you can see it.")}{:else if d.own}<Icon name="pencil-simple" size="13px" />{t("Это ваш драйв: вы можете его править.", "This is your drive: you can edit it.")}{:else}{t("Чужой драйв: только для чтения.", "Someone else's drive: read-only.")}{/if}</p>
    {#if parent}<p class="own">{t("Форк драйва", "Forked from")} <button class="lnk" onclick={() => { cr.close(); sim.go(drives.url(parent)); }}>{titleOf(parent)}</button></p>{/if}
    <div class="acts">
      <button onclick={copyUrl}><Icon name="link" size="14px" />{t("Копировать адрес", "Copy URL")}</button>
      <button onclick={copyKey}><Icon name="fingerprint" size="14px" />{t("Копировать ключ", "Copy Drive Key")}</button>
      {#if !priv(d)}<button onclick={() => forkDrive(d)}><Icon name="git-fork" size="14px" />{t("Форк драйва", "Fork Drive")}</button>{/if}
      {#if d.own && !priv(d)}<button onclick={() => editProps(d)}><Icon name="sliders-horizontal" size="14px" />{t("Свойства", "Properties")}</button>{/if}
      <button onclick={() => toggleEditor(true)}><Icon name="code" size="14px" />{t("Редактор", "Editor")}</button>
    </div>
    {#if forks.length}
      <h4>{t("Форки", "Forks")}</h4>
      {#each forks as f (f.key)}<button class="fk" onclick={() => { cr.close(); sim.go(drives.url(f)); }}><Icon name="git-fork" size="13px" /><span>{f.label || titleOf(f)}</span><code>{short(f.key)}</code></button>{/each}
    {/if}
  </div>
{/snippet}

{#snippet peersBody(d: Drive)}
  <div class="bp pp" data-popkeep role="dialog" aria-label={t("Участники сети", "Peers")}>
    <div class="pc">{t(`Подключено участников: ${d.peers.length}.`, `${d.peers.length} ${d.peers.length === 1 ? "peer" : "peers"} connected.`)}</div>
    {#if !d.own}
      <label class="tg"><input type="checkbox" checked={d.hosting} onchange={(e) => host(d, e.currentTarget.checked)} /><i></i><span>{t("Раздавать этот гипердрайв", "Host This Hyperdrive")}</span></label>
    {/if}
    <div class="addrs">
      {#each d.peers as p (p)}<div>{p}</div>{/each}
      {#if !d.peers.length}<em>{t("Нет подключённых участников", "No peers connected")}</em>{/if}
    </div>
    {#if d.own && !priv(d) && !d.peers.length}
      <p class="hint">{t("Драйв раздаётся с этого компьютера. Отправьте кому-нибудь адрес, и он станет участником.", "This computer serves the drive. Send someone its URL and they become a peer.")}</p>
      <button class="cp" onclick={copyUrl}><Icon name="link" size="14px" />{t("Копировать адрес", "Copy URL")}</button>
    {/if}
    <p class="simn">{t("Участники здесь выдуманные: адреса из диапазона для документации.", "The peers here are made up: their addresses come from the documentation range.")}</p>
  </div>
{/snippet}

{#snippet chip()}
  <div class="pw">
    {#if drive}
      <button class="chip" class:on={cr.pop === "bk-info"} data-popkeep onclick={() => cr.toggle("bk-info")} title={t("О сайте", "Site information")}>
        <Icon name={priv(drive) ? "lock-key" : "hard-drives"} size="14px" /><span>{titleOf(drive)}</span>{#if drive.own && !priv(drive)}<Icon name="pencil-simple" size="12px" />{/if}
      </button>
      {#if cr.pop === "bk-info"}{@render infoBody(drive)}{/if}
    {:else if cr.page}
      <button class="chip" data-popkeep onclick={() => cr.toggle("info")}><CrFav {cr} url="newtab" size={16} />Beaker</button>
      <CrPop {cr} which="info" align="left" />
    {:else if sim.url === "newtab"}
      <span class="oic"><Icon name="magnifying-glass" size="15px" /></span>
    {:else}
      <button class="oic b" data-popkeep onclick={() => cr.toggle("info")} aria-label={t("Сведения о сайте", "View site information")} title={t("Сведения о сайте", "View site information")}><Icon name="info" size="15px" /></button>
      <CrPop {cr} which="info" align="left" />
    {/if}
  </div>
{/snippet}

{#snippet peers(big: boolean)}
  {#if drive && !priv(drive)}
    <div class="pw">
      <button class="peer" class:big class:on={cr.pop === "bk-peers"} data-popkeep onclick={() => cr.toggle("bk-peers")} aria-label={t(`Участники сети: ${drive.peers.length}`, `Peers: ${drive.peers.length}`)} title={t("Участники сети", "Peers")}>
        <Icon name="share-network" size="14px" />{drive.peers.length}{#if drive.hosting}<i class="hd" title={t("Вы раздаёте", "Hosting")}></i>{/if}
      </button>
      {#if cr.pop === "bk-peers" && !compact}{@render peersBody(drive)}{/if}
    </div>
  {/if}
{/snippet}

{#snippet desktop()}<BkDesktop {cr} {drives} oncreate={newDrive} />{/snippet}
{#snippet skinPage(id: string)}{#if id === "library"}<BkLibrary {cr} {drives} oncreate={newDrive} onedit={editDrive} onfork={(d) => forkDrive(d)} />{/if}{/snippet}

{#snippet overlays()}
  {#if compact}
    {#if edOpen}<BkEditor {cr} {drives} dkey={edKey} file={edFile} compact onfile={(f) => (edFile = f)} onclose={() => (edOpen = false)} onfork={() => forkDrive(drives.get(edKey))} />{/if}
    {#if term}<BkTerm {cr} {drives} compact onclose={() => (term = false)} onedit={(k, f) => { edKey = k; edFile = f; edOpen = true; }} />{/if}
    {#if drive && cr.pop === "bk-info"}<div class="sheet">{@render infoBody(drive)}</div>{/if}
    {#if drive && cr.pop === "bk-peers"}<div class="sheet">{@render peersBody(drive)}</div>{/if}
  {/if}
{/snippet}

<div class="bk" class:dark={cr.dark} style:--cr-font={FONT_MAC}>
  {#if compact}
    <CrPhone {cr} ntp={desktop} {keys} menu={phoneMenu} omniRewrite={rewrite} skinPages={["library"]} {skinPage} over={overlays} os="macOS"
      placeholder={t("Поиск или адрес", "Search or enter an address")} aboutNote={t("Версия 1.1 (декабрь 2020), последний выпуск Beaker.", "Version 1.1 (December 2020), the last Beaker release.")}>
      {#snippet barExtra()}{@render peers(true)}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="mac" shape="flat" menu={browserMenu} menuIcon="list" menuLabel={t("Меню браузера", "Browser menu")} ntp={desktop} barOnNtp={false} {keys} avatar={false} tabSearch={false} os="macOS"
      omniRewrite={rewrite} skinPages={["library"]} {skinPage} {ctxExtra} over={overlays} placeholder={t("Поиск или адрес", "Search or enter an address")}
      aboutNote={t("Версия 1.1 (декабрь 2020), последний выпуск Beaker.", "Version 1.1 (December 2020), the last Beaker release.")}>
      {#snippet toolLead()}
        <button class="tbb" onclick={() => up && sim.go(up)} disabled={!up} aria-label={t("Вверх", "Up")} title={t("На уровень вверх", "Go up a level")}><Icon name="arrow-up" size="17px" /></button>
        <button class="tbb" onclick={() => sim.home()} aria-label={t("Домой", "Home")} title={t("Домой", "Home")}><Icon name="house" size="17px" /></button>
      {/snippet}
      {#snippet omniLead()}{@render chip()}{/snippet}
      {#snippet omniTail()}
        {#if drive && live[drive.key]}<button class="oic b bolt" onclick={toggleLive} aria-label={t("Живая перезагрузка включена", "Live reloading enabled")} title={t("Живая перезагрузка включена", "Live reloading enabled")}><Icon name="lightning" size="15px" /></button>{/if}
        {@render peers(false)}
        {#if pageOk}
          <div class="pw last">
            <button class="oic b" class:on={cr.pop === "bk-site"} data-popkeep onclick={() => cr.toggle("bk-site")} aria-label={t("Меню сайта", "Site menu")} title={t("Меню сайта", "Site menu")}><Icon name="caret-down" size="14px" /></button>
            {#if cr.pop === "bk-site"}<div data-popkeep><CrMenu items={siteMenu()} {sim} onclose={() => cr.close()} style="right:-4px;top:calc(100% + 8px);min-width:230px" /></div>{/if}
          </div>
        {/if}
      {/snippet}
      {#snippet left()}{#if edOpen}<BkEditor {cr} {drives} dkey={edKey} file={edFile} onfile={(f) => (edFile = f)} onclose={() => (edOpen = false)} onfork={() => forkDrive(drives.get(edKey))} />{/if}{/snippet}
      {#snippet right()}{#if term}<BkTerm {cr} {drives} onclose={() => (term = false)} onedit={(k, f) => { edKey = k; edFile = f; edOpen = true; }} />{/if}{/snippet}
    </CrWindow>
  {/if}
  {#if dlg}<BkCreate {cr} mode={dlg} onclose={() => (dlg = null)} ondone={done} />{/if}
</div>

<style>
  /* Beaker 1.x: a light Electron frame, flat tabs with a blue line on the active one, a white toolbar */
  .bk { position: relative; width: 100%; height: 100%; container-type: inline-size;
    --bk-blue: #2864dc; --bk-page: #fff; --bk-ink: #333; --bk-muted: #667; --bk-line: #dcdce3; --bk-hover: rgba(0, 0, 0, .05); --bk-dlg: #fff; --bk-field: #fff; --bk-btn: #fafafa;
    --bk-banner: #f4f6fb; --bk-notice: #f2f6ff; --bk-notice-line: #d8e2fb; --bk-thumb: #f7f7fa; --bk-pane-border: #d4d4dc; --bk-omni-line: #d0d0d8;
    --cr-frame: #f0f0f4; --cr-frame-ink: #333; --cr-tool: #fff; --cr-ink: #333; --cr-icon: #555; --cr-muted: #888;
    --cr-omni: #fff; --cr-omni-hover: #fff; --cr-omni-focus: #fff; --cr-accent: #2864dc; --cr-on-accent: #fff;
    --cr-sep: #c4c4cc; --cr-sep-soft: #e2e2e8; --cr-hover: rgba(0, 0, 0, .06); --cr-tab-hover: rgba(0, 0, 0, .04); --cr-frame-hover: rgba(0, 0, 0, .06);
    --cr-menu-bg: #fff; --cr-menu-ink: #333; --cr-menu-hi: rgba(40, 100, 220, .08); --cr-menu-sep: #e5e5ea; --cr-menu-muted: #777; --cr-chip: rgba(0, 0, 0, .05); --cr-status-bg: #f5f5f8;
    --cr-menu-radius: 4px; --cr-menu-row: 28px;
    --ip-bg: #f7f7fa; --ip-card: #fff; --ip-ink: #333; --ip-muted: #666; --ip-line: #e5e5ea; --ip-field: #f1f1f5; --ip-accent: #2864dc; --ip-nav-hi: #e7eefc; --ip-nav-ink: #2050b8; --ip-hover: rgba(0, 0, 0, .04);
    --strip-h: 36px; --tab-h: 36px; --tool-h: 38px; --omni-h: 28px; --omni-r: 14px; --omni-font: 13px/1 var(--cr-font); }
  .bk.dark { --bk-page: #1f1f22; --bk-ink: #ddd; --bk-muted: #9a9aa6; --bk-line: #3a3a40; --bk-hover: rgba(255, 255, 255, .07); --bk-dlg: #2a2a2e; --bk-field: #1f1f22; --bk-btn: #333338;
    --bk-banner: #26262b; --bk-notice: #1e2840; --bk-notice-line: #2f3d63; --bk-thumb: #26262b; --bk-pane-border: #3a3a40; --bk-omni-line: #45454c;
    --cr-frame: #18181b; --cr-frame-ink: #ddd; --cr-tool: #26262a; --cr-ink: #e4e4e8; --cr-icon: #c4c4cc; --cr-muted: #9a9aa6;
    --cr-omni: #1c1c1f; --cr-omni-hover: #1c1c1f; --cr-omni-focus: #1c1c1f; --cr-accent: #6d97ef; --cr-on-accent: #111;
    --cr-sep: #55555c; --cr-sep-soft: #38383e; --cr-hover: rgba(255, 255, 255, .08); --cr-tab-hover: rgba(255, 255, 255, .05); --cr-frame-hover: rgba(255, 255, 255, .08);
    --cr-menu-bg: #2a2a2e; --cr-menu-ink: #e4e4e8; --cr-menu-hi: rgba(109, 151, 239, .16); --cr-menu-sep: #3a3a40; --cr-menu-muted: #9a9aa6; --cr-chip: rgba(255, 255, 255, .07); --cr-status-bg: #26262a; --cr-status-ink: #ddd;
    --ip-bg: #1f1f22; --ip-card: #2a2a2e; --ip-ink: #e4e4e8; --ip-muted: #9a9aa6; --ip-line: #3a3a40; --ip-field: #333338; --ip-accent: #6d97ef; --ip-on-accent: #111; --ip-nav-hi: #2c3a5c; --ip-nav-ink: #c9d8fb; --ip-hover: rgba(255, 255, 255, .05); --ip-tg-off: transparent; --ip-tg-ring: #8e8e96;
    --ntp-tile: #333338; --ntp-box: #333338; --cr-note-bg: #e4e4e8; --cr-note-ink: #1f1f22; --cr-page-bg: #1f1f22; }
  .bk :global(.shape-flat .tab .bg) { border-right: 1px solid var(--bk-line); }
  .bk :global(.shape-flat .tab.on .bg) { border-radius: 0; box-shadow: inset 0 2px 0 var(--bk-blue); }
  .bk.dark :global(.shape-flat .tab.on .bg) { box-shadow: inset 0 2px 0 var(--cr-accent); }
  .bk :global(.crw .tool) { border-bottom: 1px solid var(--bk-line); z-index: 8; }
  .bk :global(.omni:not(.focus)) { box-shadow: inset 0 0 0 1px var(--bk-omni-line); }
  /* pages of your drives */
  .bk :global(.bk-site .bk-ls) { list-style: none; padding: 0; margin: 8px 0; }
  .bk :global(.bk-site .bk-ls li) { padding: 3px 0; }
  .bk :global(.bk-site .bk-ls small) { color: #888; margin-left: 6px; }
  .bk :global(.bk-site .bk-make) { padding: 10px 12px; border-radius: 4px; background: rgba(40, 100, 220, .08); }

  .pw { position: relative; display: flex; align-items: center; }
  .pw.last { order: 1; }
  .tbb { flex: none; width: 30px; height: 30px; border: 0; border-radius: 4px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; padding: 0; }
  .tbb:hover:not(:disabled) { background: var(--cr-hover); }
  .tbb:disabled { opacity: .38; }
  .chip { display: flex; align-items: center; gap: 5px; height: 22px; max-width: 220px; margin-left: 2px; padding: 0 8px; border: 0; border-radius: 11px; background: var(--cr-chip); color: var(--cr-ink); font: 500 12px/1 var(--cr-font); white-space: nowrap; cursor: default; }
  .chip span { overflow: hidden; text-overflow: ellipsis; }
  .chip:hover, .chip.on { background: color-mix(in srgb, var(--bk-blue) 14%, transparent); }
  .oic { width: 26px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 4px; background: transparent; color: var(--cr-icon); padding: 0; }
  .oic.b { cursor: default; }
  .oic.b:hover, .oic.on { background: var(--cr-hover); }
  .bolt { color: #e6a700; }
  .peer { position: relative; display: flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border: 0; border-radius: 11px; background: transparent; color: var(--cr-icon); font: 12px/1 var(--cr-font); cursor: default; }
  .peer:hover, .peer.on { background: var(--cr-hover); }
  .peer.big { height: 40px; padding: 0 10px; border-radius: 20px; font-size: 13px; }
  .hd { width: 6px; height: 6px; border-radius: 50%; background: #1e9e50; }

  .bp { position: absolute; z-index: 80; top: calc(100% + 8px); width: 320px; max-width: calc(100vw - 24px); box-sizing: border-box; padding: 12px 14px; border-radius: 4px; background: var(--cr-menu-bg); color: var(--cr-menu-ink);
    box-shadow: 0 6px 24px rgba(0, 0, 0, .22), 0 0 0 1px rgba(0, 0, 0, .08); font: 12px/1.4 var(--cr-font); user-select: text; cursor: default; }
  .si { left: -4px; } .pp { right: -4px; width: 280px; }
  .si header { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; }
  .si header div { display: grid; min-width: 0; } .si header b { font-size: 14px; } .si header small { color: var(--cr-menu-muted); }
  .dic { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: 6px; background: linear-gradient(160deg, #3a7bf0, #1f4fbf); color: #fff; }
  .dic.priv { background: #6b7280; }
  .key { display: block; padding: 5px 7px; border-radius: 3px; background: var(--cr-chip); font: 11px/1.4 ui-monospace, Menlo, monospace; word-break: break-all; }
  .own { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin: 8px 0 0; color: var(--cr-menu-muted); }
  .lnk { padding: 0; border: 0; background: none; color: var(--cr-accent); font: inherit; text-decoration: underline; cursor: pointer; }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .acts button, .cp { display: flex; align-items: center; gap: 5px; min-height: 26px; padding: 0 9px; border: 1px solid var(--cr-sep-soft); border-radius: 4px; background: transparent; color: inherit; font: inherit; cursor: default; }
  .acts button:hover, .cp:hover { border-color: var(--cr-accent); }
  .si h4 { margin: 12px 0 4px; font-size: 12px; }
  .fk { width: 100%; display: flex; align-items: center; gap: 6px; min-height: 26px; padding: 0 4px; border: 0; border-radius: 3px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .fk:hover { background: var(--cr-menu-hi); } .fk span { flex: 1; } .fk code { color: var(--cr-menu-muted); font-size: 11px; }
  .pc { font-size: 13px; font-weight: 600; margin-bottom: 8px; }
  .tg { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; cursor: default; }
  .tg input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .tg i { position: relative; width: 28px; height: 16px; flex: none; border-radius: 8px; background: #bbb; transition: background .15s; }
  .tg i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; transition: left .15s; }
  .tg input:checked + i { background: var(--bk-blue); } .tg input:checked + i::after { left: 14px; }
  .tg input:focus-visible + i { outline: 2px solid var(--cr-accent); outline-offset: 2px; }
  .addrs { padding: 6px 8px; border-radius: 3px; background: var(--cr-chip); font: 11px/1.5 ui-monospace, Menlo, monospace; }
  .addrs em { font-family: var(--cr-font); color: var(--cr-menu-muted); }
  .hint { margin: 8px 0 6px; }
  .simn { margin: 8px 0 0; color: var(--cr-menu-muted); font-size: 11px; }
  .sheet { position: absolute; z-index: 80; left: 8px; right: 8px; top: 8px; }
  .sheet .bp { position: static; width: 100%; max-width: none; }
  @media (pointer: coarse) { .acts button, .cp, .fk { min-height: 40px; } .tg { min-height: 40px; } .tbb { width: 40px; height: 40px; } }
</style>
