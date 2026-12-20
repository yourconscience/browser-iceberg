<!--
  qutebrowser in 2026 with its default configuration: a thin tab bar on top, a black status bar at
  the bottom, everything else is keys. Modes, key chains, :commands, completion, hints, quickmarks
  and settings live in qute/core.svelte.ts, qute:// pages in qute/QutePages.svelte. The row of keys
  under the window is for the mouse and for phones: its buttons press the same keys.
-->
<script lang="ts">
  import "./wkfonts.css";
  import { flushSync, tick, untrack } from "svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Dialog from "$sim/parts/Dialog.svelte";
  import { copySelection } from "$sim/parts/menus";
  import WkMenu, { type WkItem } from "./WkMenu.svelte";
  import Titlebar from "./mini/Titlebar.svelte";
  import QutePages from "./qute/QutePages.svelte";
  import { Qute, type Row } from "./qute/core.svelte";
  import { copyText, hostOf, makeTab, tileOf } from "./wk.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const q = new Qute(sim);

  let root = $state<HTMLDivElement>();
  let area = $state<HTMLDivElement>();
  let cmdIn = $state<HTMLInputElement>();
  let askIn = $state<HTMLInputElement>();
  let list = $state<HTMLDivElement>();
  let menu = $state<{ at: string; items: WkItem[] } | null>(null);
  // svelte-ignore state_referenced_locally
  let keysOn = $state(sim.getState("keys", true));
  const keyrow = (on: boolean) => { keysOn = on; sim.setState("keys", on); };

  $effect(() => { q.area = area ?? null; });
  q.winEv = (d) => root?.dispatchEvent(new CustomEvent("simwindow", { detail: d, bubbles: true }));

  // The first start opens the help in a second tab, like the quick start page of the real one.
  let booted = false;
  $effect(() => { if (sim.tabs.length && !booted) untrack(() => { booted = true; if (!sim.getState("ran", false)) { sim.setState("ran", true); sim.tabs.push(makeTab("about:qute/help")); } }); });

  // ---------- page ----------
  const internal = $derived(q.inner());
  const scheme = $derived(q.get("colors.webpage.preferred_color_scheme"));
  const dk = $derived(scheme === "auto" ? sim.dark : scheme === "dark");
  const invert = $derived(q.on("colors.webpage.darkmode.enabled") && !(dk && (internal !== null || !!sim.caps.dark)));
  $effect(() => { const on = dk; sim.page; sim.caps; sim.dark; internal; area; tick().then(() => area?.querySelector(".pr")?.classList.toggle("dk", on && !!sim.caps.dark)); });
  $effect(() => {
    sim.page; sim.url; sim.zoom; sim.ti; internal; compact;
    if (!area) return;
    const a = area;
    untrack(() => { if (q.mode === "hint" || q.mode === "insert") q.leave(); });
    const id = requestAnimationFrame(q.measure), ro = new ResizeObserver(q.measure);
    ro.observe(a);
    a.addEventListener("scroll", scrolled, { capture: true, passive: true });
    return () => { cancelAnimationFrame(id); ro.disconnect(); a.removeEventListener("scroll", scrolled, { capture: true }); };
  });
  function scrolled() { q.measure(); if (q.mode === "hint") q.leave(); }
  const field = (t: EventTarget | null) => !!(t as Element | null)?.closest?.("input:not([type=submit], [type=checkbox], [type=button]), textarea, select");
  function linkClick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]"), h = a?.getAttribute("href");
    if (!h || /^https?:/.test(h)) return;
    const tab = e.ctrlKey || e.metaKey || e.button === 1;
    if (!tab && !a!.closest(".qp")) return;
    e.preventDefault(); e.stopPropagation();
    if (tab) q.openTab(h); else q.open(h);
  }
  function context(e: MouseEvent) {
    if (field(e.target)) return;
    e.preventDefault();
    const r = root!.getBoundingClientRect(), link = (e.target as Element).closest("a[href]")?.getAttribute("href");
    const items: WkItem[] = [
      ...(link ? [{ label: T("Открыть ссылку в новой вкладке", "Open link in new tab"), key: "F", act: () => q.openTab(link) }, { label: T("Копировать адрес ссылки", "Copy link address"), key: ";y", act: () => { const u = /^https?:|^qute:/.test(link) ? link : q.show(link); copyText(u); q.info(T("Скопировано в буфер: ", "Yanked to clipboard: ") + u); } }, { label: "", sep: true }] : []),
      { label: T("Назад", "Back"), key: "H", disabled: !sim.canBack, act: () => q.run("back") }, { label: T("Вперёд", "Forward"), key: "L", disabled: !sim.canFwd, act: () => q.run("forward") }, { label: T("Обновить", "Reload"), key: "r", act: () => q.run("reload") },
      { label: "", sep: true },
      { label: T("Копировать выделенное", "Copy selection"), disabled: !String(getSelection()), act: copySelection },
      { label: T("Сохранить страницу", "Save page"), key: "gd", disabled: internal !== null, act: () => q.run("download") }, { label: T("Исходный код страницы", "View page source"), key: "gf", disabled: internal !== null, act: () => q.run("view-source") },
    ];
    menu = { at: `left:${Math.max(4, Math.min(e.clientX - r.left, r.width - 290))}px;top:${Math.min(e.clientY - r.top, r.height - 270)}px`, items };
  }

  // ---------- tabs ----------
  const pos = $derived(q.get("tabs.position"));
  const vert = $derived(pos === "left" || pos === "right");
  const tabsOn = $derived(q.get("tabs.show") === "always" || (q.get("tabs.show") === "multiple" && sim.tabs.length > 1));
  const favs = $derived(q.get("tabs.favicons.show"));
  const label = (t: Tab, i: number) => q.get("tabs.title.format").replace("{audio}", t.muted ? "[M] " : "").replace("{index}", String(i + 1)).replace("{current_title}", q.titleOf(t)).replace("{host}", q.inner(t.h[t.i] ?? "") !== null ? "qute" : hostOf(t.h[t.i] ?? ""));
  const ind = (t: Tab) => (t.page?.kind === "error" ? "#ff0000" : t.busy ? `rgb(0, ${Math.round(170 * t.progress)}, ${Math.round(170 * (1 - t.progress))})` : t.page ? "#00aa00" : "#0000aa");
  $effect(() => { sim.ti; sim.tabs.length; pos; tick().then(() => root?.querySelector('.tab.on')?.scrollIntoView({ block: "nearest", inline: "nearest" })); });
  let drag = -1;
  let wheelAt = 0;
  function wheel(e: WheelEvent) { if (Date.now() - wheelAt < 160 || sim.tabs.length < 2) return; wheelAt = Date.now(); q.run((e.deltaY || e.deltaX) > 0 ? "tab-next" : "tab-prev"); }

  // ---------- status bar, command line, completion ----------
  const widgets = $derived(q.get("statusbar.widgets").split(/[\s,]+/).filter(Boolean));
  const barOn = $derived(q.get("statusbar.show") === "always" || q.mode !== "normal");
  const line = $derived(q.mode === "command" ? q.line : "");
  const cats = $derived(q.cats);
  const starts = $derived(cats.map((_, i) => cats.slice(0, i).reduce((n, c) => n + c.rows.length, 0)));
  const words = $derived(q.typed.slice(1).split(/\s+/).slice(/\s/.test(q.typed) ? 1 : 0).filter((w) => w && !/^-[tbr]$/.test(w)));
  const wide = $derived(/^:(o|open|bookmark-(load|del)|tab-\w+)\s/.test(q.typed));
  function parts(s: string): [string, boolean][] {
    if (!words.length) return [[s, false]];
    const re = new RegExp("(" + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    return s.split(re).filter(Boolean).map((x) => [x, words.some((w) => w.toLowerCase() === x.toLowerCase())]);
  }
  $effect(() => { if (q.mode === "command" && cmdIn) { const el = cmdIn; untrack(() => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }); } });
  $effect(() => { if (q.mode === "prompt" && askIn) { askIn.focus(); askIn.select(); } });
  $effect(() => { const i = q.sel; if (i >= 0) tick().then(() => list?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" })); });
  const modeText = $derived(q.mode === "insert" ? "-- INSERT MODE --" : q.mode === "passthrough" ? `-- PASSTHROUGH MODE -- (${T("выход", "to leave")}: <Shift-Escape>)` : q.mode === "hint" ? T("Наберите буквы метки...", "Follow hint...") : "");
  const urlCls = $derived(sim.status ? "hov" : sim.tab?.busy ? "" : sim.page?.kind === "error" ? "bad" : internal === null && /^(?!about:)/.test(sim.url) ? "ok" : "");

  // ---------- touch keys ----------
  const NORMAL: [string, string, string][] = [
    [":", "команда", "cmd"], ["o", "открыть", "open"], ["O", "в новой", "open tab"], ["f", "ссылки", "hints"], ["H", "назад", "back"], ["L", "вперёд", "forward"], ["r", "обновить", "reload"], ["/", "поиск", "search"], ["n", "дальше", "next"],
    ["J", "след.", "tab >"], ["K", "пред.", "< tab"], ["d", "закрыть", "close"], ["u", "вернуть", "undo"], ["ga", "вкладка", "new tab"], ["yy", "адрес", "copy"], ["m", "метка", "mark"], ["gg", "вверх", "top"], ["G", "вниз", "bottom"],
  ];
  const pad = $derived.by((): [string, string, string][] => {
    const esc: [string, string, string] = ["<Escape>", "отмена", "cancel"];
    switch (q.mode) {
      case "hint": return [...[...q.get("hints.chars")].map((c): [string, string, string] => [c, "", ""]), ["<Backspace>", "стереть", "erase"], esc];
      case "insert": return [["<Escape>", "обычный режим", "normal mode"]];
      case "passthrough": return [["<Shift-Escape>", "обычный режим", "normal mode"]];
      case "command": return [esc, ...(cats.length ? ([["<Tab>", "ниже", "next"], ["<Shift-Tab>", "выше", "previous"]] as [string, string, string][]) : []), ["<Return>", "выполнить", "run"]];
      case "prompt": return [esc, ["<Return>", "готово", "accept"]];
      case "yesno": return [["y", "да", "yes"], ["n", "нет", "no"], esc];
    }
    return NORMAL;
  });
  const live = (k: string) => q.mode !== "hint" || k[0] === "<" || q.hints.some((h) => h.code.startsWith(q.hintKeys + k));
  const cap = (k: string) => ({ "<Escape>": "Esc", "<Return>": "Enter", "<Tab>": "Tab", "<Shift-Tab>": "Shift Tab", "<Backspace>": "⌫", "<Shift-Escape>": "Shift Esc" })[k] ?? k;
  function touch(k: string) {
    if (k[0] === "<") q.press(k);
    else { if (q.mode === "normal") q.leave(); for (const c of k) q.press(c); }
    flushSync();
    (q.mode === "command" ? cmdIn : q.mode === "prompt" ? askIn : null)?.focus();
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e) => {
    if (sim.dialog) return false;
    if (menu) { if (e.key !== "Escape") return false; menu = null; return true; }
    return q.onkey(e);
  };
</script>

{#snippet tabbar()}
  {#if tabsOn}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="tabs {pos}" class:vert style:width={vert ? q.get("tabs.width") : null} role="tablist" tabindex="-1" onwheel={wheel} onauxclick={(e) => { if (e.button === 1 && e.target === e.currentTarget) q.run("open -t"); }}>
      {#each sim.tabs as t, i (t.id)}
        <div class="tab" class:on={i === sim.ti} class:pin={t.pinned} role="tab" tabindex="-1" aria-selected={i === sim.ti} title={q.show(t.h[t.i])} draggable="true" style:--ind={ind(t)} style:--iw="{q.num("tabs.indicator.width")}px"
          onclick={() => q.focusTab(i)} onkeydown={(e) => { if (e.key === "Enter") q.focusTab(i); }} onauxclick={(e) => { if (e.button === 1) { e.stopPropagation(); q.closeTab(i); } }} ondragstart={() => (drag = i)} ondragover={(e) => e.preventDefault()} ondrop={() => { if (drag >= 0) sim.moveTab(drag, i); drag = -1; }}>
          <i class="ind"></i>{#if favs === "always" || (favs === "pinned" && t.pinned)}{#if q.inner(t.h[t.i] ?? "") !== null}<i class="fv" style:--c="#1d3557">q</i>{:else}{@const f = tileOf(t.h[t.i] ?? "", t.title)}<i class="fv" style:--c={f.color}>{f.letter}</i>{/if}{/if}<span>{t.pinned && !vert ? i + 1 : label(t, i)}</span>
        </div>
      {/each}
    </div>
  {/if}
{/snippet}
{#snippet dls()}{#if q.files.length}<div class="dls">{#each q.files as f, i (i)}<button onclick={() => { q.files = q.files.filter((x) => x !== f); }} title={T("Убрать из списка", "Remove from the list")}>{i + 1}: {f.name} [{f.kb.toFixed(1)}K]</button>{/each}</div>{/if}{/snippet}
{#snippet status()}
  <div class="over" class:up={q.get("statusbar.position") === "top"}>
    {#if cats.length}
      <div class="comp" class:wide bind:this={list} style:--ch={q.num("completion.height")} role="listbox" aria-label={T("Подсказки", "Completion")}>
        {#each cats as c, ci (c.t)}<div class="cat">{c.t}</div>
          {#each c.rows as r, ri (ri)}{@const i = starts[ci] + ri}<div class="row" class:sel={i === q.sel} data-i={i} role="option" tabindex="-1" aria-selected={i === q.sel} onpointerdown={(e) => e.preventDefault()} onclick={() => { q.pick(i); flushSync(); if (q.mode === "command") cmdIn?.focus(); }} onkeydown={() => {}}>{#each r.cells as s, k}<span class="c{k}">{#each parts(s) as [x, hit]}{#if hit}<em>{x}</em>{:else}{x}{/if}{/each}</span>{/each}</div>{/each}
        {/each}
      </div>
    {:else if q.mode === "command" && q.typed[0] === ":" && /\s/.test(q.typed.trim()) && q.get("completion.show") === "always"}<div class="msg">{T("Enter: выполнить", "Enter: run")} {line}</div>{/if}
    {#if q.prompt}
      <form class="ask" onsubmit={(e) => { e.preventDefault(); q.answer(true); }}>
        <b>{q.prompt.title}</b><p>{q.prompt.text}</p>
        {#if q.mode === "prompt"}<input bind:this={askIn} bind:value={q.prompt.value} aria-label={q.prompt.title} spellcheck="false" autocapitalize="off" /><div class="kb"><button type="submit"><em>&lt;Return&gt;</em> {T("принять", "accept")}</button><button type="button" onclick={() => q.answer(false)}><em>&lt;Escape&gt;</em> {T("отмена", "abort")}</button></div>
        {:else}<div class="kb"><button type="submit"><em>y</em> {T("да", "yes")}</button><button type="button" onclick={() => q.answer(false)}><em>n</em> {T("нет", "no")}</button></div>{/if}
      </form>
    {/if}
    {#if q.keyhint && q.keys}<div class="khint">{#each q.pending as k (k.rest)}<button onclick={() => { for (const c of k.rest) q.press(c); }}><b>{q.keys}<em>{k.rest}</em></b><span>{k.cmd.replace(/^cmd-set-text (-s )?/, "")}</span></button>{/each}</div>{/if}
    {#each q.msgs as m (m.id)}<div class="msg {m.lvl}" role={m.lvl === "error" ? "alert" : "status"}>{m.t}</div>{/each}
  </div>
  {#if barOn}
    <div class="bar m-{q.mode}">
      {#if q.mode === "command"}<input class="cmd" bind:this={cmdIn} value={line} oninput={(e) => q.type(e.currentTarget.value)} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Командная строка", "Command line")} />
      {:else}<span class="mode">{modeText}</span>{/if}
      {#each widgets as w, i (i)}
        {#if w === "keypress"}{#if q.count || q.keys || q.hintKeys}<span class="kp">{q.count}{q.keys}{q.hintKeys}</span>{/if}
        {:else if w === "search_match"}{#if sim.find?.q}<span>{T("Найдено", "Match")} [{sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}]</span>{/if}
        {:else if w === "url"}{#if q.mode !== "command"}<span class="url {urlCls}">{sim.status ? (sim.status.includes("://") ? sim.status : "https://" + sim.status) : q.show()}</span>{/if}
        {:else if w === "scroll"}<span>{q.perc}</span>
        {:else if w === "history"}{#if sim.canBack || sim.canFwd}<span>[{sim.canBack ? "<" : ""}{sim.canFwd ? ">" : ""}]</span>{/if}
        {:else if w === "tabs"}<span>[{sim.ti + 1}/{sim.tabs.length}]</span>
        {:else if w === "progress"}{#if sim.tab?.busy}<span class="prog"><i style:width="{sim.tab.progress * 100}%"></i></span>{/if}
        {:else if w === "clock"}<span>{new Date().toTimeString().slice(0, 5)}</span>{/if}
      {/each}
    </div>
  {/if}
{/snippet}

<div class="qt sb-{q.get("scrolling.bar")}" class:compact class:found={!!sim.find} style:--fs={q.get("fonts.default_size")} bind:this={root}>
  {#if !compact && !q.full && !q.on("window.hide_decoration")}<Titlebar title={(sim.zoom !== 1 ? `[${Math.round(sim.zoom * 100)}%] ` : "") + (sim.tab ? q.titleOf(sim.tab) + " - " : "") + "qutebrowser"} dark={sim.dark} onclose={() => sim.exit()} close={T("Закрыть", "Close")} />{/if}
  <div class="stack">
    {#if q.get("statusbar.position") === "top"}{@render status()}{/if}
    {#if pos === "top"}{@render tabbar()}{/if}
    {#if q.get("downloads.position") === "top"}{@render dls()}{/if}
    <div class="mid">
      {#if pos === "left"}{@render tabbar()}{/if}
      <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
      <div class="area" class:invert bind:this={area} onclickcapture={linkClick} onauxclickcapture={(e) => { if (e.button === 1) linkClick(e); }} oncontextmenu={context} onfocusin={(e) => { if (field(e.target) && (q.mode === "normal" || q.mode === "hint")) { q.hints = []; q.mode = "insert"; } }} onfocusout={(e) => { if (q.mode === "insert" && field(e.target) && !field(e.relatedTarget)) q.mode = "normal"; }}>
        {#if internal !== null}<QutePages {q} />{:else}<Viewport {sim} ua="modern" />{/if}
        {#if q.hints.length}<div class="hs">{#each q.hints as h (h.code)}{#if h.code.startsWith(q.hintKeys)}<button class="qh" class:big={compact} style:left="{h.x}px" style:top="{h.y}px" class:uc={q.on("hints.uppercase")} onpointerdown={(e) => e.preventDefault()} onclick={() => q.follow(h)} aria-label={T("Метка", "Hint") + " " + h.code}><em>{h.code.slice(0, q.hintKeys.length)}</em>{h.code.slice(q.hintKeys.length)}</button>{/if}{/each}</div>{/if}
      </div>
      {#if pos === "right"}{@render tabbar()}{/if}
    </div>
    {#if q.get("downloads.position") === "bottom"}{@render dls()}{/if}
    {#if pos === "bottom"}{@render tabbar()}{/if}
    {#if q.get("statusbar.position") === "bottom"}{@render status()}{/if}
  </div>
  {#if keysOn || compact}
    <div class="pad m-{q.mode}" role="toolbar" aria-label={T("Клавиши", "Keys")}>
      {#each pad as [k, ru, en] (k)}<button onpointerdown={(e) => e.preventDefault()} onclick={() => touch(k)} disabled={!live(k)} title={T(ru, en)} aria-label={`${cap(k)} ${T(ru, en)}`.trim()}><kbd>{cap(k)}</kbd>{#if ru}<small>{T(ru, en)}</small>{/if}</button>{/each}
      {#if !compact}<button class="hide" onclick={() => keyrow(false)} title={T("Спрятать ряд клавиш", "Hide the row of keys")} aria-label={T("Спрятать ряд клавиш", "Hide the row of keys")}><Icon name="caret-down" size="15px" /></button>{/if}
    </div>
  {:else}<button class="showk" onclick={() => keyrow(true)} title={T("Показать ряд клавиш", "Show the row of keys")} aria-label={T("Показать ряд клавиш", "Show the row of keys")}><Icon name="keyboard" size="16px" /></button>{/if}
  {#if menu}<WkMenu items={menu.items} variant="plain" style={menu.at} onclose={() => (menu = null)} label={T("Меню страницы", "Page menu")} />{/if}
  <Dialog {sim} variant="modern" />
</div>

<style>
  .qt { --mono: "DejaVu Sans Mono", "Adwaita Mono", ui-monospace, Menlo, Consolas, monospace; position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--win-r, 0); background: #000; color: #fff; font: var(--fs)/1.5 var(--mono); }
  button, input { font: inherit; color: inherit; }
  .stack { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; container-type: size; }
  .mid { flex: 1; min-height: 0; display: flex; }
  .area { position: relative; flex: 1; min-width: 0; background: #fff; overflow: hidden; container-type: inline-size; }
  .area.invert :global(.vp), .area.invert :global(.qp) { filter: invert(1) hue-rotate(180deg); } .area.invert { background: #000; }
  .sb-never .area :global(:is(.vp, .qp)), .sb-when-searching:not(.found) .area :global(:is(.vp, .qp)) { scrollbar-width: none; }
  .sb-overlay .area :global(:is(.vp, .qp)) { scrollbar-width: thin; } .sb-always .area :global(:is(.vp, .qp)) { overflow-y: scroll; scrollbar-width: auto; scrollbar-color: #888 #ddd; }

  .tabs { flex: none; display: flex; overflow: auto hidden; scrollbar-width: none; background: #555; user-select: none; outline: 0; } .tabs.vert { flex-direction: column; min-width: 92px; overflow: hidden auto; }
  .tab { position: relative; flex: 1 1 0; min-width: 34px; height: calc(1.5em + 2px); display: flex; align-items: center; gap: 5px; padding: 0 5px 0 calc(var(--iw) + 6px); background: #808080; color: #fff; white-space: nowrap; } .tab:nth-child(even) { background: #a9a9a9; } .tab.on { background: #000; } .tab.pin:not(.vert *) { flex: 0 0 auto; } .vert .tab { flex: none; }
  .tab span { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .ind { position: absolute; left: 2px; top: 2px; bottom: 2px; width: var(--iw); background: var(--ind); }
  .fv { flex: none; width: 16px; height: 16px; display: grid; place-items: center; border-radius: 2px; background: var(--c); color: #fff; font: 700 10px/1 "Arimo", Arial, sans-serif; }
  .dls { flex: none; display: flex; flex-wrap: wrap; gap: 1px; background: #000; } .dls button { padding: 0 8px; border: 0; background: #00aa00; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dls button:hover { text-decoration: line-through; }

  .bar { flex: none; min-height: calc(1.5em + 4px); display: flex; align-items: center; gap: .7em; padding: 0 4px; background: #000; white-space: nowrap; } .bar.m-insert { background: #006400; } .bar.m-passthrough { background: #00008b; }
  .bar span { flex: none; } .bar .mode { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .bar .url { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; direction: ltr; } .url.ok { color: #00ff00; } .url.hov { color: #00ffff; } .url.bad { color: #ffa500; }
  .cmd { flex: 1; min-width: 0; height: calc(1.5em + 2px); padding: 0; border: 0; outline: 0; background: none; caret-color: #fff; } .prog { width: 100px; height: 12px; } .prog i { display: block; height: 100%; background: #fff; }
  .over { position: relative; z-index: 14; flex: none; height: 0; display: flex; flex-direction: column; justify-content: flex-end; } .over.up { order: 0; justify-content: flex-start; } .qt .over.up { transform: translateY(calc(1.5em + 4px)); } .over > * { flex: none; }
  .msg { padding: 0 4px; background: #000; overflow-wrap: anywhere; } .msg.error { background: #f00; border: solid #b00; border-width: 1px 0; } .msg.warning { background: #ff8c00; border: solid #d47500; border-width: 1px 0; }
  .comp { max-height: calc(var(--ch) * 1cqh - 2em); overflow: auto; scrollbar-width: thin; scrollbar-color: #fff #333; background: #333; }
  .cat { padding: 0 4px; background: linear-gradient(#888, #505050); border: solid #000; border-width: 1px 0; font-weight: 700; }
  .row { display: grid; grid-template-columns: 24% 1fr 17%; padding: 0 4px; background: #444; border: solid transparent; border-width: 1px 0; cursor: default; } .wide .row { grid-template-columns: 38% 1fr 17%; } .row:nth-child(even) { background: #333; } .row.sel { background: #e8c000; border-color: #bb0; color: #000; } .row span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; padding-right: 10px; } em { font-style: normal; } .row em { color: #ff4444; } .row.sel em { color: #b00000; }
  .ask { width: max-content; max-width: min(100%, 720px); padding: 8px 10px; background: #444; border: 1px solid #808080; border-radius: 0 8px 0 0; } .ask p { margin: 4px 0 8px; overflow-wrap: anywhere; } .ask input { width: 100%; height: 28px; padding: 0 6px; border: 1px solid #808080; border-radius: 2px; background: #222; outline-color: #e8c000; } .kb { display: flex; gap: 8px; margin-top: 8px; } .kb button { padding: 2px 8px; border: 1px solid #777; border-radius: 3px; background: #333; } .kb button:hover { background: #222; } .kb em { color: #ff0; }
  .khint { align-self: flex-start; max-width: 100%; max-height: 60vh; overflow: auto; padding: 6px; border-radius: 0 6px 0 0; background: rgba(0, 0, 0, .85); } .khint button { width: 100%; display: flex; gap: 14px; padding: 0 4px; border: 0; background: none; text-align: left; } .khint button:hover { background: #444; } .khint b { min-width: 34px; font-weight: 400; } .khint em { color: #ff0; } .khint span { color: #ddd; overflow-wrap: anywhere; }

  .hs { position: absolute; inset: 0; z-index: 6; overflow: hidden; pointer-events: none; }
  .qh { position: absolute; padding: 0 3px; border: 1px solid #e3be23; border-radius: 3px; background: linear-gradient(rgba(255, 247, 133, .93), rgba(255, 197, 66, .93)); color: #000; font: 700 var(--fs)/1.2 var(--mono); pointer-events: auto; box-shadow: 0 1px 3px rgba(0, 0, 0, .35); } .qh em { color: #008000; } .uc { text-transform: uppercase; } .qh.big { padding: 4px 7px; font-size: 14px; }

  .pad { flex: none; display: flex; align-items: stretch; gap: 4px; padding: 5px 6px; background: #1c1c1f; border-top: 1px solid #3a3a3f; font: 12px/1.1 "Adwaita Sans", Cantarell, system-ui, sans-serif; container-type: inline-size; }
  .pad button { flex: 1 1 auto; min-width: 0; min-height: 30px; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 3px 4px; border: 0; border-radius: 6px; background: #2e2e33; color: #f1f1f1; white-space: nowrap; } .pad button:hover:not(:disabled) { background: #404048; } .pad button:active:not(:disabled) { background: #55555f; } .pad button:disabled { opacity: .35; } .pad:not(.m-normal) button { flex: 0 1 auto; min-width: 44px; padding: 3px 12px; }
  .pad kbd { font: 700 13px/1 var(--mono); } .pad small { color: #b9b9c0; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; } .pad .hide { flex: 0 0 30px !important; min-width: 30px !important; padding: 0 !important; background: none; margin-left: auto; }
  @container (max-width: 1250px) { .pad button { flex-direction: column; gap: 3px; } .pad small { font-size: 10.5px; max-width: 100%; } }
  .showk { position: absolute; z-index: 13; right: 8px; bottom: calc(1.5em + 12px); width: 32px; height: 28px; display: grid; place-items: center; padding: 0; border: 1px solid #555; border-radius: 6px; background: rgba(28, 28, 31, .88); } .showk:hover { background: #404048; }

  .compact .tab { height: 40px; min-width: 104px; } .compact .tab.pin { min-width: 48px; } .compact .bar { min-height: 30px; } .compact .cmd { height: 40px; font-size: 16px; } .compact .row { grid-template-columns: 42% 1fr; min-height: 40px; align-items: center; } .compact .wide .row { grid-template-columns: 52% 1fr; } .compact .c2 { display: none; } .compact .ask { width: 100%; border-radius: 0; } .compact .ask input { height: 40px; font-size: 16px; } .compact .kb button, .compact .khint button { min-height: 40px; padding: 4px 12px; align-items: center; } .compact .dls button { min-height: 32px; }
  .compact .pad { display: grid; grid-template-columns: repeat(9, 1fr); gap: 3px; padding: 4px 4px calc(4px + env(safe-area-inset-bottom)); } .compact .pad button { min-height: 42px; flex-direction: column; gap: 4px; padding: 2px 0; border-radius: 5px; } .compact .pad small { max-width: 100%; font-size: 9px; letter-spacing: -.02em; } .compact .pad kbd { font-size: 14px; } .compact .pad:not(.m-normal) { grid-template-columns: repeat(auto-fit, minmax(58px, 1fr)); } .compact .pad.m-hint { grid-template-columns: repeat(6, 1fr); }
</style>
