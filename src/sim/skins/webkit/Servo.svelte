<!--
  servoshell, the plain window around the Servo engine: one egui toolbar (back, forward, reload,
  the address, the switch for experimental features), a row of tabs below it, and the page. No
  bookmarks, no menus. The switch and servo:preferences really change pages: CSS Grid and columns
  apply to the .ice sites. The project's own warning about passwords greets the first run.
-->
<script lang="ts">
  import "./wkfonts.css";
  import { untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { copySelection } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import LayoutOverlay, { type Box } from "./LayoutOverlay.svelte";
  import Titlebar from "./mini/Titlebar.svelte";
  import ServoPages, { PREFS } from "./mini/ServoPages.svelte";
  import { copyText, hash, hostOf, shortcuts } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const S = "about:servo/";

  let root = $state<HTMLDivElement>();
  let pageEl = $state<HTMLDivElement>();
  let urlIn = $state<HTMLInputElement>();
  let findEl = $state<HTMLInputElement>();
  // svelte-ignore state_referenced_locally
  let on = $state<Record<string, boolean>>(sim.getState("prefs", {}));
  // svelte-ignore state_referenced_locally
  let workers = $state(sim.getState("workers", false));
  // svelte-ignore state_referenced_locally
  let warned = $state(sim.getState("warned", false));
  let addr = $state("");
  let editing = $state(false);
  let finding = $state(false);
  let full = $state(false);
  let toast = $state<{ t: string; n?: boolean } | null>(null);
  let menu = $state<{ at: string; items: WkItem[] } | null>(null);
  let tally = $state<number[]>([]);
  let tt: ReturnType<typeof setTimeout> | undefined;
  const flash = (t: string, n = false) => { toast = { t, n }; clearTimeout(tt); tt = setTimeout(() => (toast = null), n ? 5000 : 2600); };

  const all = $derived(PREFS.every(([k]) => on[k]));
  const some = $derived(PREFS.filter(([k]) => on[k]).length);
  function setPref(k: string, v: boolean) { on = { ...on, [k]: v }; sim.setState("prefs", on); }
  function setAll(v: boolean) { on = Object.fromEntries(PREFS.map(([k]) => [k, v])); sim.setState("prefs", on); flash(v ? T("Экспериментальные возможности включены", "Experimental features are on") : T("Экспериментальные возможности выключены", "Experimental features are off")); }
  function setWorkers(v: boolean) { workers = v; sim.setState("workers", v); }

  // ---------- addresses: servo:newtab and servo:preferences live under about: ----------
  const inner = (u: string) => (u.startsWith(S) ? u.slice(S.length) : null);
  const page = $derived(inner(sim.url));
  const show = (u: string) => (inner(u) !== null ? "servo:" + inner(u) : u.startsWith("about:") ? u : u.startsWith("view-source:") ? "view-source:https://" + u.slice(12) : u ? "https://" + u : "");
  const titleOf = (t: Tab) => { const u = t.h[t.i] ?? ""; return inner(u) === "newtab" ? T("Новая вкладка", "New Tab") : inner(u) !== null ? T("Настройки Servo", "Servo preferences") : t.title || hostOf(u) || "Servo"; };
  function go(u: string) { const s = u.trim(); if (!s) return; sim.go(/^servo:/i.test(s) ? S + (/pref/i.test(s) ? "preferences" : "newtab") : s); }
  const newTab = () => sim.newTab(S + "newtab");
  function closeTab(i = sim.ti) { if (sim.tabs.length === 1) sim.exit(); else sim.closeTab(i); }
  $effect(() => { const u = show(sim.url); if (!editing) addr = u; });
  $effect(() => { if (finding) findEl?.focus(); });
  function submit(e: SubmitEvent) { e.preventDefault(); go(addr); editing = false; urlIn?.blur(); }
  function focusUrl() { urlIn?.focus(); urlIn?.select(); }
  function fullscreen() { full = !full; root?.dispatchEvent(new CustomEvent("simwindow", { detail: full ? "fullscreen" : "unfullscreen", bubbles: true })); }

  // ---------- the worker overlay: real boxes, a modelled split between the threads ----------
  const CORES = ["#e4572e", "#17a398", "#4d7cfe", "#c18c00"];
  const workerOf = (x: Box) => hash(Math.floor(x.n / 3) + "s") % 4;
  const overlay = $derived(workers && page === null && sim.page?.kind !== "error" && !!sim.page?.html);

  function context(e: MouseEvent) {
    if ((e.target as Element).closest("input")) return;
    e.preventDefault();
    const r = root!.getBoundingClientRect(), link = (e.target as Element).closest("a[href]")?.getAttribute("href");
    menu = { at: `left:${Math.max(4, Math.min(e.clientX - r.left, r.width - 260))}px;top:${Math.min(e.clientY - r.top, r.height - 210)}px`, items: [
      ...(link ? [{ label: T("Открыть ссылку в новой вкладке", "Open Link in New Tab"), act: () => sim.newTab(link) }, { label: T("Копировать ссылку", "Copy Link"), act: () => { copyText(/^https?:/.test(link) ? link : "https://" + link); flash(T("Ссылка скопирована", "Link copied")); } }, { label: "", sep: true }] : []),
      { label: T("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: T("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: T("Обновить", "Reload"), act: () => sim.reload() }, { label: "", sep: true },
      { label: T("Копировать", "Copy"), disabled: !String(getSelection()), act: copySelection }, { label: T("Выделить всё", "Select All"), disabled: page !== null, act: () => sim.selectAll() },
    ] };
  }
  // svelte-ignore state_referenced_locally
  const keys = shortcuts(sim, { focusUrl, find: () => { if (page === null) finding = true; }, extra: { "mod+t": newTab, "mod+w": () => closeTab(), F11: fullscreen, F12: () => setWorkers(!workers) } });
  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (menu) { menu = null; return true; }
      if (editing) { editing = false; urlIn?.blur(); return true; }
      if (finding) { finding = false; sim.find = null; return true; }
      if (full) { fullscreen(); return true; }
      return false;
    }
    return keys(e);
  };
  $effect(() => { sim.url; untrack(() => { finding = false; }); });
</script>

{#snippet tool(icon: string, label: string, act: () => void, off = false, lit = false)}<button class="tb" class:lit disabled={off} onclick={act} aria-label={label} aria-pressed={lit || undefined} title={label}><Icon name={icon} size={compact ? "20px" : "15px"} /></button>{/snippet}

<div class="sv" class:compact class:grid={on.layout_grid_enabled} class:cols={on.layout_columns_enabled} data-dark={sim.dark} bind:this={root}>
  {#if !compact && !full}<Titlebar title={sim.tab ? titleOf(sim.tab) : "Servo"} dark={sim.dark} onclose={() => sim.exit()} close={T("Закрыть", "Close")} />{/if}
  {#if !full}
    <div class="tools">
      {@render tool("caret-left", T("Назад", "Back"), () => sim.back(), !sim.canBack)}
      {@render tool("caret-right", T("Вперёд", "Forward"), () => sim.fwd(), !sim.canFwd)}
      {#if sim.tab?.busy}{@render tool("x", T("Остановить", "Stop"), () => sim.stop())}{:else}{@render tool("arrow-clockwise", T("Обновить", "Reload"), () => sim.reload())}{/if}
      <form onsubmit={submit}><input bind:this={urlIn} bind:value={addr} onfocus={(e) => { editing = true; e.currentTarget.select(); }} onblur={() => (editing = false)} aria-label={T("Адрес", "Location")} spellcheck="false" autocapitalize="off" autocomplete="off" /></form>
      <button class="tb exp" class:lit={all} class:part={some > 0 && !all} onclick={() => setAll(!all)} aria-pressed={all} aria-label={T("Экспериментальные возможности", "Experimental features")} title={all ? T("Выключить экспериментальные возможности", "Disable experimental features") : T("Включить экспериментальные возможности", "Enable experimental features")}><Icon name="atom" size={compact ? "21px" : "16px"} /></button>
    </div>
    <div class="tabs" role="tablist">
      {#each sim.tabs as t, i (t.id)}<div class="tab" class:on={i === sim.ti}><button class="tt" role="tab" aria-selected={i === sim.ti} title={titleOf(t)} onclick={() => sim.switchTab(i)} onauxclick={(e) => { if (e.button === 1) closeTab(i); }}>{#if t.busy}<i class="spin"></i>{/if}<span>{titleOf(t)}</span></button><button class="tx" onclick={() => closeTab(i)} aria-label={T(`Закрыть вкладку ${i + 1}`, `Close tab ${i + 1}`)} title={T("Закрыть вкладку", "Close tab")}><Icon name="x" size="11px" /></button></div>{/each}
      <button class="tb" onclick={newTab} aria-label={T("Новая вкладка", "New tab")} title={T("Новая вкладка", "New tab")}><Icon name="plus" size="14px" /></button>
      <button class="pref" class:on={page === "preferences"} onclick={() => { if (page === "preferences") { if (sim.canBack) sim.back(); else go("servo:newtab"); } else go("servo:preferences"); }}>{T("Настройки", "Preferences")}{#if some}<b>{some}</b>{/if}</button>
    </div>
  {/if}
  {#if !warned}<div class="warn" role="status"><Icon name="warning" size="18px" /><span>{T("Servo ещё экспериментальный. Авторы просят: пока не входите через него в свой банк.", "Servo is still experimental. Its authors ask: please don't log into your bank with it just yet.")}</span><button onclick={() => { warned = true; sim.setState("warned", true); }}>{T("Понятно", "Got it")}</button></div>{/if}
  {#if finding}<form class="find" onsubmit={(e) => { e.preventDefault(); sim.findStep(1); }}><input bind:this={findEl} value={sim.find?.q ?? ""} oninput={(e) => sim.findIn(e.currentTarget.value)} placeholder={T("Найти на странице", "Find in page")} aria-label={T("Найти", "Find")} /><small>{sim.find?.q ? `${sim.find.count ? sim.find.index + 1 : 0}/${sim.find.count}` : ""}</small>{@render tool("caret-up", T("Предыдущее", "Previous"), () => sim.findStep(-1), !sim.find?.count)}{@render tool("caret-down", T("Следующее", "Next"), () => sim.findStep(1), !sim.find?.count)}{@render tool("x", T("Закрыть поиск", "Close find"), () => { finding = false; sim.find = null; })}</form>{/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="page" bind:this={pageEl} oncontextmenu={context} onauxclick={(e) => { const h = (e.target as Element).closest("a[href]")?.getAttribute("href"); if (e.button === 1 && h && !/^https?:/.test(h)) { e.preventDefault(); sim.newTab(h); } }}>
    {#if page !== null}<ServoPages {sim} page={page === "preferences" ? "preferences" : "newtab"} {on} {all} {workers} onset={setPref} onall={setAll} onworkers={setWorkers} notify={(t) => flash(t, true)} {go} />
    {:else}<Viewport {sim} ua="modern" />{/if}
    {#if overlay}<LayoutOverlay host={pageEl} kind="blocks" version={[sim.page, sim.zoom, on, compact]} color={(x) => CORES[workerOf(x)]} onboxes={(l) => (tally = CORES.map((_, i) => l.filter((x) => workerOf(x) === i).length))} />
      <div class="leg"><b>{T("Блоки по рабочим потокам", "Blocks by worker thread")}</b>{#each CORES as c, i}<span><i style:background={c}></i>{i + 1}: {tally[i] ?? 0}</span>{/each}<small>{T("Иллюстрация: распределение смоделировано", "Illustration: the split is modelled")}</small><button onclick={() => setWorkers(false)}>{T("Убрать", "Hide")}</button></div>{/if}
    {#if sim.status && !compact}<div class="st">{sim.status.includes("://") ? sim.status : "https://" + sim.status}</div>{/if}
    {#if toast}<div class="toast" class:n={toast.n} role="status">{#if toast.n}<Icon name="bell" size="18px" />{/if}{toast.t}</div>{/if}
  </div>
  {#if menu}<WkMenu items={menu.items} variant="egui" style={menu.at} onclose={() => (menu = null)} label={T("Меню страницы", "Page menu")} />{/if}
  <Dialog {sim} variant="modern" />
</div>

<style>
  .sv { --bg: #f8f8f8; --ink: #3c3c3c; --strong: #000; --btn: #e6e6e6; --hov: #dcdcdc; --line: #bebebe; --field: #fff; --sel: #90d1ff; --dim: #6a6a6a; --acc: #0e8587; position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--win-r, 0); background: var(--bg); color: var(--ink); font: 400 13.5px/1.3 "Wk Open Sans", "Open Sans", Ubuntu, sans-serif; }
  .sv[data-dark="true"] { --bg: #1b1b1b; --ink: #c4c4c4; --strong: #fff; --btn: #3c3c3c; --hov: #464646; --line: #4a4a4a; --field: #0a0a0a; --sel: #005c80; --dim: #9c9c9c; --acc: #4cc9cb; }
  button, input { font: inherit; color: inherit; }
  .tools { flex: none; display: flex; align-items: center; gap: 6px; padding: 6px 8px 5px; } .tools form { flex: 1; min-width: 0; } .tools input { width: 100%; height: 24px; padding: 0 6px; border: 1px solid transparent; border-radius: 3px; background: var(--field); color: var(--strong); box-shadow: inset 0 0 0 1px var(--line); outline: 0; } .tools input:focus { box-shadow: inset 0 0 0 1.5px var(--acc); } .tools input::selection { background: var(--sel); }
  .tb { flex: none; min-width: 26px; height: 24px; display: grid; place-items: center; padding: 0 5px; border: 0; border-radius: 3px; background: var(--btn); color: var(--ink); } .tb:hover:not(:disabled) { background: var(--hov); color: var(--strong); box-shadow: 0 0 0 1px var(--line); } .tb:disabled { opacity: .45; } .tb.lit { background: var(--acc); color: #fff; } [data-dark="true"] .tb.lit { color: #04292a; } .exp.part { color: var(--acc); box-shadow: inset 0 0 0 1.5px var(--acc); }
  .tabs { flex: none; display: flex; align-items: center; gap: 4px; padding: 0 8px 6px; overflow: hidden; } .tab { flex: 0 1 210px; min-width: 40px; display: flex; align-items: center; height: 24px; border-radius: 3px; background: var(--btn); } .tab.on { background: var(--sel); color: var(--strong); } .tab:hover:not(.on) { background: var(--hov); }
  .tt { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 6px; padding: 0 4px 0 8px; border: 0; background: none; text-align: left; } .tt span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx { flex: none; width: 22px; height: 100%; display: grid; place-items: center; padding: 0; border: 0; border-radius: 3px; background: none; } .tx:hover { background: rgba(127, 127, 127, .3); }
  .spin { flex: none; width: 11px; height: 11px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: sp .8s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .pref { margin-left: auto; flex: none; height: 24px; display: flex; align-items: center; gap: 6px; padding: 0 9px; border: 0; border-radius: 3px; background: none; } .pref:hover, .pref.on { background: var(--btn); color: var(--strong); } .pref b { padding: 0 5px; border-radius: 8px; background: var(--acc); color: #fff; font-size: 11px; line-height: 15px; } [data-dark="true"] .pref b { color: #04292a; }
  .warn { flex: none; display: flex; align-items: center; gap: 10px; padding: 7px 12px; background: #fff2c9; color: #4a3800; border-block: 1px solid #e6cf86; } .warn span { flex: 1; } .warn button { flex: none; min-height: 26px; padding: 2px 12px; border: 1px solid #c9ae58; border-radius: 4px; background: #fffaf0; color: inherit; } .warn button:hover { background: #fff; } [data-dark="true"] .warn { background: #3a3010; color: #ffe9a8; border-color: #5d4e1d; } [data-dark="true"] .warn button { background: #54461a; border-color: #7d6929; }
  .find { flex: none; display: flex; align-items: center; gap: 6px; padding: 0 8px 6px; } .find input { width: 240px; min-width: 0; height: 24px; padding: 0 6px; border: 1px solid var(--line); border-radius: 3px; background: var(--field); outline-color: var(--acc); } .find small { min-width: 38px; color: var(--dim); }
  .page { position: relative; flex: 1; min-height: 0; container-type: inline-size; background: #fff; border-top: 1px solid var(--line); }
  .st { position: absolute; z-index: 6; left: 0; bottom: 0; max-width: 60%; padding: 3px 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: var(--bg); color: var(--ink); border: 1px solid var(--line); border-width: 1px 1px 0 0; border-radius: 0 4px 0 0; pointer-events: none; }
  .toast { position: absolute; z-index: 8; left: 50%; bottom: 20px; transform: translateX(-50%); width: max-content; max-width: calc(100% - 24px); display: flex; align-items: center; gap: 9px; padding: 9px 14px; border-radius: 6px; background: var(--bg); color: var(--strong); border: 1px solid var(--line); box-shadow: 0 6px 20px rgba(0, 0, 0, .3); } .toast.n { left: auto; right: 14px; bottom: auto; top: 12px; transform: none; padding: 13px 16px; }
  .leg { position: absolute; z-index: 6; right: 14px; bottom: 14px; max-width: calc(100% - 28px); display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); box-shadow: 0 4px 16px rgba(0, 0, 0, .25); } .leg b { font-weight: 600; color: var(--strong); } .leg span { display: flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; } .leg i { width: 11px; height: 11px; border-radius: 2px; } .leg small { color: var(--dim); } .leg button { padding: 3px 10px; border: 0; border-radius: 3px; background: var(--btn); } .leg button:hover { background: var(--hov); }

  /* Features that are off by default and change the .ice pages once they are on. */
  .grid .page :global(.floe-grid tbody) { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; } .grid .page :global(.floe-grid tr) { display: block; padding: 10px 12px; border: 1px solid var(--pg-line, #cde); border-radius: 10px; } .grid .page :global(.floe-grid td) { display: block; border: 0; padding: 2px 0; }
  .cols .page :global(.gz > ul), .cols .page :global(.wk > p), .cols .page :global(.w3 > p) { column-width: 260px; column-gap: 28px; }

  .compact .tools { gap: 4px; padding: 5px 6px; } .compact .tb { min-width: 42px; height: 42px; } .compact .tools input { height: 42px; padding: 0 10px; font-size: 16px; } .compact .tabs { padding: 0 6px 6px; overflow-x: auto; scrollbar-width: none; } .compact .tab { flex: 1 0 96px; max-width: 190px; height: 40px; } .compact .tx { width: 40px; } .compact .pref { height: 40px; } .compact .warn button, .compact .leg button { min-height: 40px; } .compact .find input { flex: 1; width: auto; height: 42px; font-size: 16px; }
</style>
