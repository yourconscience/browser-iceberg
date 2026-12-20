<!--
  Floorp on Windows 11: Firefox with workspaces, a panel sidebar of web panels on the edge, split
  view of up to four pages, a status bar, and Floorp Hub, where the tabs and the toolbar move to
  other sides of the window.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { normalize } from "$lib/sim.svelte";
  import { Gk, BRANDS, hostOf, isWeb, type Item } from "./gecko.svelte";
  import { Spaces, type Space } from "./spaces.svelte";
  import GkWindow from "./parts/GkWindow.svelte";
  import GkStatic from "./parts/GkStatic.svelte";
  import GkDownloads from "./parts/GkDownloads.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  import GkFav from "./parts/GkFav.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS.floorp);
  const T = (ru: string, en: string) => gk.t(ru, en);
  const sp = new Spaces(gk, [
    { id: "w1", name: T("По умолчанию", "Default"), icon: "house", color: "#5b5bd6" },
    { id: "w2", name: T("Работа", "Work"), icon: "briefcase", color: "#e8590c" },
  ]);
  interface Panel { id: string; url?: string; tool?: "bookmarks" | "history" | "downloads"; w: number }
  if (!gk.x.panels) gk.x.panels = [{ id: "bm", tool: "bookmarks", w: 320 }, { id: "hi", tool: "history", w: 320 }, { id: "dl", tool: "downloads", w: 380 }, { id: "p1", url: "news.ice/", w: 400 }, { id: "p2", url: "wiki.ice/", w: 400 }];
  const panels = $derived(gk.x.panels as Panel[]);
  const layout = $derived((gk.x.layout ?? "normal") as "normal" | "tabs-bottom" | "nav-bottom");
  const onRight = $derived(gk.x.panelRight !== false);
  const ICONS = ["house", "briefcase", "game-controller", "graduation-cap", "shopping-cart", "music-notes", "leaf", "rocket", "heart", "code"];
  const COLORS = ["#5b5bd6", "#e8590c", "#2b8a3e", "#c2255c", "#0b7285", "#b08900"];

  // ---------- panel sidebar ----------
  let open = $state<string | null>(null);
  /** Where each web panel has navigated to, and its own back list. */
  let at = $state<Record<string, string[]>>({});
  let zoom = $state<Record<string, number>>({});
  const cur = $derived(panels.find((p) => p.id === open));
  const addr = $derived(cur?.url ? at[cur.id]?.at(-1) ?? cur.url : "");
  const TOOL = $derived({ bookmarks: [T("Закладки", "Bookmarks"), "star"], history: [T("История", "History"), "clock-counter-clockwise"], downloads: [T("Загрузки", "Downloads"), "download-simple"] } as Record<string, [string, string]>);
  const nameOfPanel = (p: Panel) => (p.tool ? TOOL[p.tool][0] : hostOf(p.url ?? ""));
  function toggle(p: Panel) { open = open === p.id ? null : p.id; if (open && p.tool && p.tool !== "downloads") gk.sidebar = null; }
  function go(u: string) { if (cur) at[cur.id] = [...(at[cur.id] ?? [cur.url!]), u]; }
  function back() { if (cur) at[cur.id] = (at[cur.id] ?? []).slice(0, -1); }
  function addPanel() {
    sim.prompt(T("Адрес страницы", "Page address"), isWeb(sim.url) ? sim.url : "", (v) => {
      const u = normalize(v);
      if (!u || !isWeb(u)) return;
      const p: Panel = { id: "p" + Date.now().toString(36), url: u, w: 400 };
      gk.setX("panels", [...panels, p]); open = p.id;
    }, { title: T("Новая веб-панель", "Add web panel") });
  }
  function panelMenu(e: MouseEvent, p: Panel) {
    const i = panels.indexOf(p);
    const move = (d: number) => { const a = [...panels]; a.splice(i, 1); a.splice(i + d, 0, p); gk.setX("panels", a); };
    gk.openMenu(e, [
      { label: open === p.id ? T("Закрыть панель", "Close panel") : T("Открыть панель", "Open panel"), act: () => toggle(p) },
      ...(p.url ? [{ label: T("Открыть во вкладке", "Open in a tab"), act: () => sp.open(at[p.id]?.at(-1) ?? p.url!) }] : []),
      { sep: true },
      { label: T("Выше", "Move up"), disabled: !i, act: () => move(-1) },
      { label: T("Ниже", "Move down"), disabled: i === panels.length - 1, act: () => move(1) },
      { label: T("Удалить панель", "Delete panel"), act: () => { if (open === p.id) open = null; gk.setX("panels", panels.filter((x) => x.id !== p.id)); } },
    ]);
  }
  function resize(e: PointerEvent) {
    if (!cur) return;
    const p = cur, x0 = e.clientX, w0 = p.w, s = gk.scale(), d = onRight ? -1 : 1;
    const mv = (ev: PointerEvent) => (p.w = Math.max(240, Math.min(640, w0 + ((ev.clientX - x0) / s) * d)));
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); gk.saveX(); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }

  // ---------- workspaces ----------
  function rename(s: Space) { sim.prompt(T("Название", "Name"), s.name, (v) => { if (v.trim()) { s.name = v.trim(); gk.saveX(); } }, { title: T("Рабочее пространство", "Workspace") }); }
  function create() { sim.prompt(T("Название", "Name"), "", (v) => { const n = sp.list.length; sp.add({ name: v.trim() || T(`Пространство ${n + 1}`, `Workspace ${n + 1}`), icon: ICONS[n % ICONS.length], color: COLORS[n % COLORS.length] }); gk.panel = null; }, { title: T("Новое рабочее пространство", "New workspace") }); }
  const wsItems = (s: Space): Item[] => [
    { label: T("Переименовать...", "Rename..."), act: () => rename(s) },
    { label: T("Значок", "Change icon"), sub: ICONS.map((ic) => ({ label: ic.replace("-", " "), icon: ic, act: () => { s.icon = ic; gk.saveX(); } })) },
    { label: T("Перенести сюда текущую вкладку", "Move current tab here"), disabled: s.id === sp.cur.id, act: () => { const t = sim.tab; sp.moveTab(t, s.id); sp.focus(t); } },
    { sep: true },
    { label: T("Удалить", "Delete"), disabled: sp.list.length < 2, act: () => sim.confirm(T(`Удалить «${s.name}» и его вкладки?`, `Delete “${s.name}” and its tabs?`), () => sp.remove(s.id), { title: T("Удаление пространства", "Delete workspace"), icon: "question" }) },
  ];

  const hubCat = $derived(sim.url.startsWith("about:hub") ? sim.url.split("#")[1] ?? "design" : "design");
  const HUB = $derived([["design", "paint-brush", T("Внешний вид", "Design")], ["panels", "sidebar", T("Боковая панель", "Panel Sidebar")], ["workspaces", "stack", T("Рабочие пространства", "Workspaces")], ["split", "split", T("Разделённый экран", "Split View")]] as const);
  const LAY = $derived([["normal", T("Вкладки сверху", "Tabs on top"), ["t", "n", "p"]], ["tabs-bottom", T("Вкладки снизу", "Tabs at the bottom"), ["n", "p", "t"]], ["nav-bottom", T("Панель адреса снизу", "Address bar at the bottom"), ["t", "p", "n"]]] as const);
  const status = $derived(sim.status || (sim.tab?.busy && isWeb(sim.url) ? T("Загрузка ", "Loading ") + hostOf(sim.url) + "..." : ""));
</script>

{#snippet wsButton()}
  <button class="wsb" data-anchor="fl-ws" class:open={gk.panel?.id === "fl-ws"} onclick={() => gk.openPanel("fl-ws")} title={T("Рабочие пространства", "Workspaces")} style:--c={sp.cur.color}><GkIcon n={sp.cur.icon} size="15px" /><span>{sp.cur.name}</span></button>
{/snippet}

{#snippet strip()}
  {#if gk.x.panelOff !== true}
    {#if cur}
      <section class="pw" class:l={!onRight} style:width="{cur.w}px" aria-label={nameOfPanel(cur)}>
        <div class="rz" role="presentation" onpointerdown={resize}></div>
        {#if cur.url}
          <header><button class="gk-tb" disabled={(at[cur.id]?.length ?? 0) < 2} onclick={back} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" size="14px" /></button><button class="gk-tb" onclick={() => { at[cur!.id] = [cur!.url!]; zoom[cur!.id] = 1; }} title={T("На исходную страницу", "Back to the panel's page")} aria-label={T("На исходную страницу", "Back to the panel's page")}><GkIcon n="house" size="14px" /></button><span class="ad">{addr}</span>
            <button class="gk-tb" onclick={() => (zoom[cur!.id] = Math.max(.5, (zoom[cur!.id] ?? 1) - .1))} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" size="13px" /></button><button class="gk-tb" onclick={() => (zoom[cur!.id] = Math.min(1.6, (zoom[cur!.id] ?? 1) + .1))} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" size="13px" /></button>
            <button class="gk-tb" onclick={() => { sp.open(addr); }} title={T("Открыть во вкладке", "Open in a tab")} aria-label={T("Открыть во вкладке", "Open in a tab")}><GkIcon n="arrow-square-out" size="14px" /></button><button class="gk-tb" onclick={() => (open = null)} aria-label={T("Закрыть панель", "Close panel")}><GkIcon n="x" size="13px" /></button></header>
          <div class="pb"><GkStatic {gk} url={addr} scale={zoom[cur.id] ?? 1} onnav={go} /></div>
        {:else}
          <header><b>{TOOL[cur.tool!][0]}</b><span class="ad"></span><button class="gk-tb" onclick={() => (open = null)} aria-label={T("Закрыть панель", "Close panel")}><GkIcon n="x" size="13px" /></button></header>
          <div class="pb tool">
            {#if cur.tool === "downloads"}<GkDownloads {gk} />
            {:else if cur.tool === "bookmarks"}{#each sim.bookmarks as m (m.url)}<button class="gk-pi" onclick={() => sim.go(m.url)}><GkFav {gk} url={m.url} /><span class="lbl">{m.title}</span></button>{:else}<p>{T("Закладок пока нет.", "No bookmarks yet.")}</p>{/each}
            {:else}{#each [...sim.visits].reverse() as v (v.url)}<button class="gk-pi" onclick={() => sim.go(v.url)}><GkFav {gk} url={v.url} /><span class="lbl">{v.title}<small>{v.url}</small></span></button>{:else}<p>{T("Здесь появятся посещённые страницы.", "Pages you visit will show up here.")}</p>{/each}{/if}
          </div>
        {/if}
      </section>
    {/if}
    <nav class="ps" class:l={!onRight} aria-label={T("Веб-панели", "Web panels")}>
      {#each panels as p (p.id)}<button class:on={open === p.id} onclick={() => toggle(p)} oncontextmenu={(e) => { e.stopPropagation(); panelMenu(e, p); }} title={nameOfPanel(p)} aria-label={nameOfPanel(p)}>{#if p.tool}<GkIcon n={TOOL[p.tool][1]} size="18px" />{:else}<GkFav {gk} url={p.url!} size={20} />{/if}</button>{/each}
      <button onclick={addPanel} title={T("Добавить веб-панель", "Add web panel")} aria-label={T("Добавить веб-панель", "Add web panel")}><GkIcon n="plus" size="16px" /></button>
      <span class="sp"></span>
      <button onclick={() => gk.openAbout("about:hub")} title="Floorp Hub" aria-label="Floorp Hub"><GkIcon n="sliders" size="18px" /></button>
    </nav>
  {/if}
{/snippet}

{#snippet bar()}
  {#if gk.x.status && !gk.fullscreen}<div class="gk-status"><span class="st">{status}</span><button onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" size="11px" /></button><button onclick={() => sim.setZoom(1)} aria-label={T("Сбросить масштаб", "Reset zoom")}>{Math.round(sim.zoom * 100)}%</button><button onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" size="11px" /></button></div>{/if}
{/snippet}

{#snippet panel(id: string)}
  {#if id === "fl-ws"}
    <div class="gk-pn-h plain"><span class="ttl">{T("Рабочие пространства", "Workspaces")}</span></div>
    {#each sp.list as s (s.id)}
      <div class="wr"><button class="gk-pi" class:hi={s.id === sp.cur.id} onclick={() => { sp.go(s.id); gk.panel = null; }}><span class="wi" style:background={s.color}><GkIcon n={s.icon} size="14px" /></span><span class="lbl">{s.name}</span><span class="key">{sp.tabsOf(s.id).length}</span></button><button class="gk-tb" onclick={(e) => gk.openMenu(e, wsItems(s))} aria-label={T("Действия", "Options") + ": " + s.name}><GkIcon n="dots-three" /></button></div>
    {/each}
    <div class="gk-psep"></div>
    <button class="gk-pi" onclick={create}><GkIcon n="plus" /><span class="lbl">{T("Новое пространство...", "New workspace...")}</span></button>
    <button class="gk-pi" onclick={() => gk.openAbout("about:hub#workspaces")}><GkIcon n="gear-six" /><span class="lbl">{T("Управление пространствами", "Manage workspaces")}</span></button>
  {/if}
{/snippet}

{#snippet own(_route: string)}
  <div class="gk-ic hub">
    <aside><h1>Floorp Hub</h1>{#each HUB as [id, ic, l] (id)}<button class:on={hubCat === id} onclick={() => sim.go("about:hub#" + id)}><GkIcon n={ic} size="19px" /><span>{l}</span></button>{/each}</aside>
    <main>
      <h2>{HUB.find((h) => h[0] === hubCat)?.[2]}</h2>
      {#if hubCat === "panels"}
        <label class="rw"><input type="checkbox" checked={gk.x.panelOff !== true} onchange={(e) => gk.setX("panelOff", !e.currentTarget.checked)} /> {T("Показывать боковую панель с веб-панелями", "Show the panel sidebar")}</label>
        <div class="rw"><span>{T("Положение", "Position")}</span><span class="seg"><button class:on={!onRight} onclick={() => gk.setX("panelRight", false)}>{T("Слева", "Left")}</button><button class:on={onRight} onclick={() => gk.setX("panelRight", true)}>{T("Справа", "Right")}</button></span></div>
        <h3>{T("Панели", "Panels")}</h3>
        {#each panels as p (p.id)}<div class="ic-card it">{#if p.tool}<GkIcon n={TOOL[p.tool][1]} size="20px" />{:else}<GkFav {gk} url={p.url!} size={20} />{/if}<b>{nameOfPanel(p)}</b><span class="ic-muted">{p.url ?? T("встроенная", "built-in")}</span><button class="ic-btn small" onclick={() => { if (open === p.id) open = null; gk.setX("panels", panels.filter((x) => x.id !== p.id)); }}>{T("Удалить", "Delete")}</button></div>{/each}
        <button class="ic-btn primary" onclick={addPanel}>{T("Добавить веб-панель", "Add web panel")}</button>
      {:else if hubCat === "workspaces"}
        <p class="ic-muted">{T("У каждого пространства свои вкладки. Переключатель стоит слева от вкладок.", "Each workspace keeps its own tabs. The switcher sits to the left of the tabs.")}</p>
        {#each sp.list as s (s.id)}<div class="ic-card it"><span class="wi" style:background={s.color}><GkIcon n={s.icon} size="15px" /></span><input class="ic-field" value={s.name} aria-label={T("Название", "Name")} onchange={(e) => { if (e.currentTarget.value.trim()) { s.name = e.currentTarget.value.trim(); gk.saveX(); } }} /><span class="sw">{#each COLORS as c (c)}<button style:background={c} class:on={s.color === c} onclick={() => { s.color = c; gk.saveX(); }} aria-label={T("Цвет", "Color") + " " + c}></button>{/each}</span><button class="ic-btn small" disabled={sp.list.length < 2} onclick={() => sp.remove(s.id)}>{T("Удалить", "Delete")}</button></div>{/each}
        <button class="ic-btn primary" onclick={create}>{T("Новое пространство", "New workspace")}</button>
      {:else if hubCat === "split"}
        <p class="ic-muted">{T("До четырёх вкладок в одном окне. Границы между ними можно двигать.", "Up to four tabs in one window. Drag the borders between them.")}</p>
        {#each sim.tabs.filter((t) => sp.show(t.id) && !sim.url.includes(t.h[t.i] ?? "-")) as t (t.id)}<div class="ic-card it"><GkFav {gk} url={t.h[t.i] ?? ""} size={20} /><b>{gk.titleOf(t)}</b><span class="ic-muted"></span><button class="ic-btn small" onclick={() => (gk.splitOf(t.id) ? gk.unsplit(t.id) : gk.splitWith(t.id))}>{gk.splitOf(t.id) ? T("Убрать", "Remove") : T("Поставить рядом", "Place beside this page")}</button></div>{/each}
        <button class="ic-btn primary" disabled={(gk.split?.ids.length ?? 1) >= 4} onclick={() => gk.splitNew()}>{T("Добавить новую страницу рядом", "Add a new page beside")}</button>
      {:else}
        <h3>{T("Расположение панелей", "Toolbar layout")}</h3>
        <div class="lays">{#each LAY as [k, l, rows] (k)}<button class="ic-card lay" class:on={layout === k} onclick={() => gk.setX("layout", k)}><span class="mini">{#each rows as r (r)}<i class={r}></i>{/each}</span>{l}</button>{/each}</div>
        <div class="rw"><span>{T("Вкладки", "Tab bar")}</span><span class="seg"><button class:on={!gk.vertical} onclick={() => gk.setPref("sidebar.verticalTabs", false)}>{T("Горизонтальные", "Horizontal")}</button><button class:on={gk.vertical} onclick={() => gk.setPref("sidebar.verticalTabs", true)}>{T("Вертикальные", "Vertical")}</button></span></div>
        <label class="rw"><input type="checkbox" checked={!!gk.x.status} onchange={(e) => gk.setX("status", e.currentTarget.checked)} /> {T("Показывать строку состояния", "Show the status bar")}</label>
        <div class="rw"><span>{T("Тема", "Theme")}</span><span class="seg">{#each [["auto", T("Авто", "Auto")], ["light", T("Светлая", "Light")], ["dark", T("Тёмная", "Dark")]] as [k, l] (k)}<button class:on={gk.theme === k} onclick={() => gk.setTheme(k as typeof gk.theme)}>{l}</button>{/each}</span></div>
      {/if}
    </main>
  </div>
{/snippet}

<GkWindow {gk} {compact} {layout} tabsStart={wsButton} sideTop={wsButton} left={onRight ? undefined : strip} right={onRight ? strip : undefined} bottom={gk.x.status ? bar : undefined} {panel} {own} has={(r) => r === "hub"} show={sp.show} phoneTop={wsButton} />

<style>
  .wsb { align-self: center; flex: none; height: 30px; margin: 0 4px 0 6px; padding: 0 10px; display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 6px; background: color-mix(in srgb, var(--c) 18%, transparent); font-weight: 600; max-width: 170px; } .wsb:hover, .wsb.open { background: color-mix(in srgb, var(--c) 32%, transparent); } .wsb span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.gk.compact) .wsb { height: 40px; width: 40px; padding: 0; margin: 0; justify-content: center; } :global(.gk.compact) .wsb span { display: none; } :global(.gk-vt) .wsb { align-self: stretch; margin: 6px 6px 0; max-width: none; } :global(.gk-vt.narrow) .wsb span { display: none; } :global(.gk-vt.narrow) .wsb { padding: 0; justify-content: center; }
  .ps { flex: none; width: 46px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 0; background: var(--f-tool); color: var(--f-ink); border-left: 1px solid var(--f-line); } .ps.l { border-left: 0; border-right: 1px solid var(--f-line); order: -2; } .ps button { width: 36px; height: 36px; padding: 0; border: 0; border-radius: 8px; background: transparent; display: grid; place-items: center; } .ps button:hover { background: var(--f-hover); } .ps button.on { background: var(--f-accent-soft); color: var(--f-accent); } .sp { flex: 1; }
  .pw { position: relative; flex: none; max-width: 60%; display: flex; flex-direction: column; background: var(--f-tool); color: var(--f-ink); border-left: 1px solid var(--f-line); } .pw.l { order: -1; border-left: 0; border-right: 1px solid var(--f-line); } .rz { position: absolute; left: -3px; top: 0; bottom: 0; width: 7px; cursor: ew-resize; z-index: 3; } .pw.l .rz { left: auto; right: -3px; } header { flex: none; display: flex; align-items: center; height: 36px; padding: 0 4px; } header b { padding: 0 8px; } header .gk-tb { width: 28px; height: 28px; } .ad { flex: 1; min-width: 0; padding: 0 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--f-ink2); } .pb { flex: 1; min-height: 0; container-type: size; } .tool { overflow: auto; padding: 4px 0; } .tool p { padding: 10px 16px; color: var(--f-ink2); }
  .wr { display: flex; align-items: center; padding-right: 8px; } .wr .gk-pi { flex: 1; min-width: 0; } .wi { flex: none; width: 24px; height: 24px; border-radius: 7px; display: grid; place-items: center; color: #fff; }
  .hub { display: flex; } aside { flex: none; width: 250px; padding: 30px 10px 20px 22px; display: flex; flex-direction: column; gap: 2px; } h1 { margin: 0 0 18px 10px; font: 700 22px/1.2 var(--gk-font); color: var(--ic-acc); } aside button { display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; font-size: 14px; text-align: left; } aside button:hover { background: var(--ic-hover); } aside button.on { background: color-mix(in srgb, var(--ic-acc) 15%, transparent); color: var(--ic-acc); font-weight: 600; }
  main { flex: 1; min-width: 0; max-width: 800px; padding: 30px 30px 60px; } h2 { margin: 0 0 14px; font: 600 22px/1.2 var(--gk-font); } h3 { margin: 18px 0 10px; font: 600 15px/1.2 var(--gk-font); } .rw { display: flex; align-items: center; gap: 12px; min-height: 46px; font-size: 14px; } div.rw { justify-content: space-between; } .seg { display: inline-flex; padding: 3px; border-radius: 8px; background: var(--ic-hover); } .seg button { min-height: 30px; padding: 0 14px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: 600 13px/1 var(--gk-font); } .seg button.on { background: var(--ic-card); box-shadow: 0 1px 3px rgba(0, 0, 0, .2); }
  .it { display: flex; align-items: center; gap: 12px; padding: 10px 14px; margin-bottom: 8px; font-size: 14px; } .it b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .it .ic-muted { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .it .ic-field { flex: 1; } .sw { display: flex; gap: 6px; } .sw button { width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; } .sw button.on { box-shadow: 0 0 0 2px var(--ic-card), 0 0 0 4px var(--ic-ink2); }
  .lays { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 10px; } .lay { display: grid; gap: 10px; padding: 12px; border: 2px solid transparent; color: inherit; font: 600 13px/1.2 var(--gk-font); } .lay.on { border-color: var(--ic-acc); } .mini { display: flex; flex-direction: column; gap: 3px; height: 92px; padding: 6px; border-radius: 6px; background: var(--ic-hover); } .mini i { border-radius: 3px; height: 10px; background: var(--ic-ink2); opacity: .55; } .mini i.t { width: 55%; background: var(--ic-acc); opacity: 1; } .mini i.p { flex: 1; height: auto; background: var(--ic-card); opacity: 1; }
  @container (max-width: 760px) { .hub { flex-direction: column; } aside { width: auto; flex-direction: row; flex-wrap: wrap; padding: 14px 10px 0; } h1 { width: 100%; margin: 0 6px 8px; } main { padding: 16px 14px 50px; } .it { flex-wrap: wrap; } .lays { grid-template-columns: 1fr; } .mini { height: 60px; } div.rw { flex-wrap: wrap; } }
</style>
