<!--
  Ekioh Flow, the technology preview: one page, one thin bar with back, forward, reload and the
  address. No tabs, no bookmarks, no settings, and a mistyped address gives an error page instead of
  a search. The start page is a welcome page with its own address field. The button with bars opens
  the site's illustration of parallel layout (mini/FlowCores.svelte), drawn over the live page.
-->
<script lang="ts">
  import "./wkfonts.css";
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import LayoutOverlay, { type Box } from "./LayoutOverlay.svelte";
  import Titlebar from "./mini/Titlebar.svelte";
  import FlowCores, { COLORS, plan } from "./mini/FlowCores.svelte";
  import { hostOf, shortcuts } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const HOME = "about:flow", BAD = "about:flow-error?";
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = HOME;

  let root = $state<HTMLDivElement>();
  let pageEl = $state<HTMLDivElement>();
  let urlIn = $state<HTMLInputElement>();
  let addr = $state("");
  let mine = $state("");
  let editing = $state(false);
  let full = $state(false);
  // svelte-ignore state_referenced_locally
  let warned = $state(sim.getState("warned", false));
  let panel = $state<"cores" | "fps" | null>(null);

  const welcome = $derived(sim.url === HOME);
  const bad = $derived(sim.url.startsWith(BAD) ? decodeURIComponent(sim.url.slice(BAD.length)) : sim.page?.kind === "error" && !sim.tab?.busy ? hostOf(sim.url) : null);
  const show = $derived(welcome ? "" : sim.url.startsWith(BAD) ? bad! : sim.url.startsWith("about:") ? sim.url : sim.url ? "https://" + sim.url : "");
  const title = $derived(welcome ? T("Добро пожаловать во Flow", "Welcome to Flow") : bad !== null ? T("Ошибка", "Error") : sim.tab?.title ?? "");
  $effect(() => { const u = show; if (!editing) addr = u; });

  /** An address must look like one: Flow has no search to fall back to. */
  function go(v: string) {
    const s = v.trim();
    if (!s) return;
    const host = s.replace(/^[a-z-]+:\/\//i, "").split(/[/?#]/)[0];
    if (/^about:/i.test(s)) sim.go(s); else if (/\s/.test(host) || !/\w\.\w/.test(host)) sim.go(BAD + encodeURIComponent(s)); else sim.go(s);
  }
  function submit(e: SubmitEvent) { e.preventDefault(); go(addr); editing = false; urlIn?.blur(); }
  function fullscreen() { full = !full; root?.dispatchEvent(new CustomEvent("simwindow", { detail: full ? "fullscreen" : "unfullscreen", bubbles: true })); }

  // ---------- parallel layout: real boxes of the page, a modelled schedule ----------
  let boxes = $state.raw<Box[]>([]);
  let cores = $state(4);
  let paint = $state(true);
  let t = $state(0);
  let playing = $state(false);
  const now = $derived(plan(boxes, cores));
  const one = $derived(plan(boxes, 1).end);
  const at = $derived(new Map(now.tasks.map((x) => [x.n, x])));
  const canLay = $derived(!welcome && bad === null && !!sim.page?.html);
  let timer: ReturnType<typeof setInterval> | undefined;
  function play() {
    clearInterval(timer);
    const end = now.end;
    if (!end || prefs.reducedMotion) { t = end; playing = false; return; }
    // One core always takes four seconds, so more cores finish visibly earlier.
    const t0 = performance.now(), speed = one / 4000;
    t = 0; playing = true;
    timer = setInterval(() => { t = Math.min(end, (performance.now() - t0) * speed); if (t >= end) { clearInterval(timer); playing = false; } }, 40);
  }
  $effect(() => () => clearInterval(timer));
  let key = "";
  function read(l: Box[]) { boxes = l; const k = sim.url + cores + l.length; if (k !== key) { key = k; untrack(play); } }
  function setCores(n: number) { cores = n; key = sim.url + n + boxes.length; play(); }
  function toggle() { panel = panel ? null : "cores"; key = ""; }

  const LINKS: [string, string, string, string, string][] = [
    ["news.ice/", "Ледовые ведомости", "The Ice Gazette", "Длинная страница: ядрам есть чем заняться", "A long page: plenty for the cores to do"],
    ["wiki.ice/flow", "Flow в энциклопедии", "Flow in the encyclopedia", "Кто такие Ekioh и зачем им свой движок", "Who Ekioh are and why they built an engine"],
    ["test.ice/", "Тест рендеринга", "Rendering test", "Что умеет движок", "What the engine can do"],
    ["home.ice/", "Льдина", "The Floe", "Стартовая страница сети .ice", "The start page of the .ice network"],
  ];
  // svelte-ignore state_referenced_locally
  const keys = shortcuts(sim, { focusUrl: () => { urlIn?.focus(); urlIn?.select(); }, extra: { "mod+t": () => sim.home(), "mod+w": () => sim.exit(), "mod+d": () => {}, "mod+u": () => { if (canLay) sim.go("view-source:" + sim.url); }, "mod+alt+u": () => {}, F11: fullscreen } });
  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (e.key === "Escape") {
      if (sim.dialog) return false;
      if (editing) { editing = false; urlIn?.blur(); return true; }
      if (panel) { panel = null; return true; }
      if (full) { fullscreen(); return true; }
      return false;
    }
    return keys(e);
  };
</script>

{#snippet tool(icon: string, label: string, act: () => void, off = false)}<button class="tb" disabled={off} onclick={act} aria-label={label} title={label}><Icon name={icon} size={compact ? "21px" : "17px"} /></button>{/snippet}

<div class="fl" class:compact data-dark={sim.dark} bind:this={root}>
  {#if !compact && !full}<Titlebar title={title ? title + " - Flow" : "Flow"} dark={sim.dark} onclose={() => sim.exit()} close={T("Закрыть", "Close")} />{/if}
  {#if !full}
    <div class="bar">
      {@render tool("arrow-left", T("Назад", "Back"), () => sim.back(), !sim.canBack)}
      {@render tool("arrow-right", T("Вперёд", "Forward"), () => sim.fwd(), !sim.canFwd)}
      {#if sim.tab?.busy}{@render tool("x", T("Остановить", "Stop"), () => sim.stop())}{:else}{@render tool("arrow-clockwise", T("Обновить", "Reload"), () => { key = ""; sim.reload(); })}{/if}
      <form onsubmit={submit}><input bind:this={urlIn} bind:value={addr} onfocus={(e) => { editing = true; e.currentTarget.select(); }} onblur={() => (editing = false)} placeholder={T("Введите адрес", "Enter a URL")} aria-label={T("Адрес", "URL")} inputmode="url" spellcheck="false" autocapitalize="off" autocomplete="off" />{#if sim.tab?.busy}<i style:width="{sim.tab.progress * 100}%"></i>{/if}</form>
      <button class="tb cores" class:on={!!panel} onclick={toggle} aria-pressed={!!panel} aria-label={T("Иллюстрация: раскладка по ядрам", "Illustration: layout on cores")} title={T("Иллюстрация этого сайта: раскладка по ядрам", "This site's illustration: layout on cores")}><span aria-hidden="true"><i></i><i></i><i></i><i></i></span>{#if !compact}{T("Ядра", "Cores")}{/if}</button>
    </div>
  {/if}
  {#if !warned}<div class="warn" role="status"><Icon name="warning" size="18px" /><span>{T("Это технологическое превью: часть защиты ещё не готова. Не вводите здесь важные пароли.", "This is a technology preview and some security features are missing. Be careful with your passwords.")}</span><button onclick={() => { warned = true; sim.setState("warned", true); }}>{T("Понятно", "Got it")}</button></div>{/if}
  <div class="page" bind:this={pageEl}>
    {#if welcome}
      <div class="wl"><div style:zoom={sim.zoom}>
        <h1>Flow</h1>
        <p class="lead">{T("Движок, написанный с нуля: он раскладывает страницу на всех ядрах сразу и рисует её прямо на видеокарте.", "An engine written from scratch: it lays out a page on every core at once and draws it directly on the GPU.")}</p>
        <form onsubmit={(e) => { e.preventDefault(); if (mine.trim()) go(mine); else e.currentTarget.querySelector("input")?.focus(); }}><input bind:value={mine} placeholder={T("Адрес, например news.ice", "A URL, for example news.ice")} aria-label={T("Адрес страницы", "Page URL")} inputmode="url" spellcheck="false" autocapitalize="off" /><button type="submit">{T("Открыть", "Go")}</button></form>
        <ul>{#each LINKS as [u, ru, en, dru, den]}<li><button onclick={() => sim.go(u)}><b>{T(ru, en)}</b><span>{T(dru, den)}</span></button></li>{/each}</ul>
        <div class="two"><button onclick={() => { panel = "cores"; key = ""; sim.go("news.ice/"); }}>{T("Посмотреть, как работают ядра", "Watch the cores at work")}</button><button onclick={() => (panel = "fps")}>{T("Запустить анимацию", "Run the animation")}</button></div>
        <p class="sm">{T("Превью для Raspberry Pi 400 вышло 29 декабря 2020 года. В апреле 2025 года Flow прошёл 90% Web Platform Tests.", "The Raspberry Pi 400 preview came out on 29 December 2020. In April 2025 Flow passed 90% of the Web Platform Tests.")} <button class="lk" onclick={() => sim.info()}>{T("Карточка Flow на айсберге", "Flow's card on the iceberg")}</button></p>
      </div></div>
    {:else if bad !== null}
      <div class="er"><h1>{T("Страница не открылась", "This page could not be loaded")}</h1><p><code>{bad}</code></p><p>{T("Такого адреса нет. Поиска во Flow нет: нужен полный адрес, например", "There is no such address. Flow does not search: it needs a full address, for example")} <button class="lk" onclick={() => sim.go("home.ice/")}>home.ice</button>.</p><div><button onclick={() => { urlIn?.focus(); urlIn?.select(); }}>{T("Исправить адрес", "Edit the address")}</button><button onclick={() => sim.home()}>{T("На первую страницу", "Welcome page")}</button></div></div>
    {:else}<Viewport {sim} ua="modern" />{/if}
    {#if canLay && panel === "cores"}<div class="ov" class:hide={!paint}><LayoutOverlay host={pageEl} kind="blocks" version={[sim.page, sim.zoom, compact, sim.tab?.busy]} color={(x) => { const j = at.get(x.n); return j && t >= j.to ? COLORS[j.core] : "#777"; }} tag={(x) => { const j = at.get(x.n); return j && t >= j.to ? String(j.core + 1) : "..."; }} onboxes={read} /></div>{/if}
    {#if sim.status && !compact}<div class="st">{sim.status.includes("://") ? sim.status : "https://" + sim.status}</div>{/if}
  </div>
  {#if panel}<FlowCores {sim} tab={panel} plan={now} {one} {cores} {t} {playing} {paint} empty={!canLay} ontab={(x) => { panel = x; key = ""; }} oncores={setCores} onplay={play} onpaint={(v) => (paint = v)} onclose={() => (panel = null)} onopen={() => { key = ""; sim.go("news.ice/"); }} />{/if}
  <Dialog {sim} variant="modern" />
</div>

<style>
  .fl { --bg: #efefef; --ink: #111; --dim: #626262; --line: #cfcfcf; --field: #fff; --hov: #dedede; --page: #fff; --acc: #c4006b; --card: #f6f6f6; position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--win-r, 0); background: var(--bg); color: var(--ink); font: 14px/1.4 "Wk Noto Sans", "Noto Sans", system-ui, sans-serif; }
  .fl[data-dark="true"] { --bg: #2a2a2c; --ink: #f0f0f0; --dim: #a9a9a9; --line: #47474b; --field: #18181a; --hov: #3c3c40; --page: #1b1b1d; --acc: #ff6bb5; --card: #262629; color-scheme: dark; }
  button, input { font: inherit; color: inherit; }
  .bar { flex: none; display: flex; align-items: center; gap: 3px; height: 38px; padding: 0 6px; border-bottom: 1px solid var(--line); } .bar form { position: relative; flex: 1; min-width: 0; margin: 0 5px; overflow: hidden; border-radius: 3px; } .bar input { display: block; width: 100%; height: 27px; padding: 0 8px; border: 1px solid var(--line); border-radius: 3px; background: var(--field); outline: 0; } .bar input:focus { border-color: var(--acc); } .bar form > i { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--acc); }
  .tb { flex: none; min-width: 30px; height: 29px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 0 5px; border: 0; border-radius: 4px; background: none; } .tb:hover:not(:disabled) { background: var(--hov); } .tb:disabled { opacity: .35; } .cores { padding: 0 10px; } .cores.on { background: var(--hov); } .cores span { display: flex; align-items: flex-end; gap: 2px; height: 14px; } .cores i { width: 4px; height: 100%; border-radius: 1px; background: #e4007c; } .cores i:nth-child(2) { height: 65%; background: #1f8fd1; } .cores i:nth-child(3) { height: 85%; background: #2a9d4f; } .cores i:nth-child(4) { height: 50%; background: #d98200; }
  .warn { flex: none; display: flex; align-items: center; gap: 10px; padding: 7px 12px; background: #fde7f2; color: #4b0a2c; border-bottom: 1px solid #efb9d4; } .warn span { flex: 1; } .warn button { flex: none; min-height: 28px; padding: 2px 12px; border: 1px solid #d989b1; border-radius: 4px; background: #fff; color: inherit; } .warn button:hover { background: #fff5fa; } [data-dark="true"] .warn { background: #3d1a2c; color: #ffd9eb; border-color: #64304a; } [data-dark="true"] .warn button { background: #562640; border-color: #8a4a6b; }
  .page { position: relative; flex: 1; min-height: 0; background: var(--page); container-type: inline-size; } .ov.hide { display: none; }
  .wl, .er { height: 100%; overflow: auto; background: var(--page); } .wl > div { max-width: 760px; margin: 0 auto; padding: 7vh 24px 40px; } .wl h1 { margin: 0; font-size: 54px; line-height: 1.1; font-weight: 700; color: var(--acc); } .lead { margin: 10px 0 22px; font-size: 18px; max-width: 52ch; }
  .wl form { display: flex; gap: 8px; } .wl form input { flex: 1; min-width: 0; height: 42px; padding: 0 12px; border: 1px solid var(--line); border-radius: 4px; background: var(--field); outline-color: var(--acc); } .wl form button, .two button, .er div button { min-height: 42px; padding: 0 18px; border: 1px solid var(--line); border-radius: 4px; background: var(--card); } .wl form button { border-color: var(--acc); background: var(--acc); color: #fff; } [data-dark="true"] .wl form button { color: #2b0018; } .two button:hover, .er div button:hover { border-color: var(--dim); }
  .wl ul { list-style: none; margin: 24px 0; padding: 0; border-top: 1px solid var(--line); } .wl li button { width: 100%; display: grid; grid-template-columns: 220px 1fr; gap: 4px 16px; padding: 11px 4px; border: 0; border-bottom: 1px solid var(--line); background: none; text-align: left; } .wl li b { color: var(--acc); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; } .wl li span, .sm { color: var(--dim); } .wl li button:hover { background: var(--card); } .two { display: flex; flex-wrap: wrap; gap: 8px; } .sm { margin: 22px 0 0; font-size: 13px; } .lk { padding: 0; border: 0; background: none; color: var(--acc); text-decoration: underline; text-underline-offset: 3px; }
  .er { padding: 12vh 24px 40px; box-sizing: border-box; } .er > * { max-width: 620px; margin-left: auto; margin-right: auto; } .er h1 { margin-block: 0 12px; font-size: 26px; } .er code { font: 600 16px/1.4 ui-monospace, "DejaVu Sans Mono", Menlo, monospace; overflow-wrap: anywhere; } .er div { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
  .st { position: absolute; z-index: 6; left: 0; bottom: 0; max-width: 60%; padding: 3px 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: var(--bg); border: 1px solid var(--line); border-width: 1px 1px 0 0; pointer-events: none; }
  .compact .bar { height: 52px; gap: 1px; } .compact .tb { min-width: 42px; height: 42px; } .compact .bar input { height: 42px; font-size: 16px; } .compact .warn button { min-height: 40px; } .compact .wl > div { padding: 26px 18px 34px; } .compact .wl h1 { font-size: 42px; } .compact .lead { font-size: 16px; } .compact .wl form input { font-size: 16px; } .compact .wl li button { grid-template-columns: 1fr; } .compact .two button { width: 100%; } .compact .er { padding: 40px 18px; }
</style>
