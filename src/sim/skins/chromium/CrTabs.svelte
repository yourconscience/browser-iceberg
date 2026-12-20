<!--
  The Chromium tab strip: tabs that drag to reorder, close, pin, mute, hover cards, tab groups
  (chips with a name and colour, collapse on click, an editor bubble), a right-click menu and the
  new tab button. Shapes: chrome (2023 refresh), trap (trapezoids of 2010-2018), pill, flat,
  and Supermium's transparent and outlined tabs.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";
  import { GROUP_COLORS } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props {
    cr: Cr;
    shape?: "chrome" | "trap" | "pill" | "flat" | "trans" | "outline";
    lead?: Snippet;
    tail?: Snippet;
    /** Text of the new-tab button tooltip. */
    closeButtons?: boolean;
    newTabLabel?: string;
    /** Keep empty space after the tabs for moving the window. */
    grab?: boolean;
  }
  let { cr, shape = "chrome", lead, tail, closeButtons = true, newTabLabel, grab = true }: Props = $props();
  const sim = $derived(cr.sim);

  let strip: HTMLDivElement;
  let list: HTMLDivElement;
  let drag = $state<{ i: number; x0: number; dx: number; on: boolean; to: number; shift: Record<number, number> } | null>(null);
  let swallow = false;
  let hover = $state<{ i: number; x: number } | null>(null);
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  const cards = $derived(cr.flags["tab-hover-cards"] ?? "Default");

  const scale = () => { const r = strip.getBoundingClientRect(); return r.width / (strip.offsetWidth || 1) || 1; };
  function rel(el: Element) {
    const s = scale(), a = strip.getBoundingClientRect(), b = el.getBoundingClientRect();
    return { x: (b.left - a.left) / s, y: (b.bottom - a.top) / s, w: b.width / s };
  }

  function down(e: PointerEvent, i: number) {
    if (e.button !== 0 || (e.target as Element).closest(".x")) return;
    clearTimeout(hoverTimer); hover = null;
    sim.switchTab(i);
    const tabs = [...list.querySelectorAll<HTMLElement>(".tab")];
    const s = scale();
    const rects = tabs.map((el) => ({ i: +el.dataset.i!, c: (el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2) / s, w: el.getBoundingClientRect().width / s }));
    const me = rects.find((r) => r.i === i);
    if (!me || sim.tabs[i]?.pinned) return;
    drag = { i, x0: e.clientX, dx: 0, on: false, to: i, shift: {} };
    const move = (ev: PointerEvent) => {
      if (!drag) return;
      drag.dx = (ev.clientX - drag.x0) / s;
      if (!drag.on && Math.abs(drag.dx) > 6) drag.on = true;
      if (!drag.on) return;
      const c = me.c + drag.dx;
      const movable = rects.filter((r) => !sim.tabs[r.i]?.pinned);
      let to = i;
      for (const r of movable) {
        if (r.i < i && c < r.c) { to = Math.min(to, r.i); }
        if (r.i > i && c > r.c) { to = Math.max(to, r.i); }
      }
      drag.to = to;
      const sh: Record<number, number> = {};
      for (const r of rects) {
        if (to > i && r.i > i && r.i <= to) sh[r.i] = -me.w;
        if (to < i && r.i < i && r.i >= to) sh[r.i] = me.w;
      }
      drag.shift = sh;
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      const d = drag;
      drag = null;
      if (d?.on) {
        swallow = true;
        setTimeout(() => (swallow = false), 0);
        if (d.to !== d.i) { sim.moveTab(d.i, d.to); cr.fixGroupAfterMove(d.to); }
      }
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }

  function ctx(e: MouseEvent, i: number) {
    e.preventDefault();
    hover = null;
    const r = cr.root!.getBoundingClientRect();
    const s = r.width / (cr.root!.offsetWidth || 1) || 1;
    cr.pop = "tab:" + sim.tabs[i].id;
    cr.popAt = { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  function enter(e: PointerEvent, i: number) {
    if (cards !== "Default" || e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer);
    const el = e.currentTarget as HTMLElement;
    hoverTimer = setTimeout(() => { if (!drag && !cr.pop) hover = { i, x: rel(el).x }; }, hover ? 60 : 650);
  }
  function leave() { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => (hover = null), 80); }
  $effect(() => () => clearTimeout(hoverTimer));

  // The group editor bubble
  const editing = $derived(cr.pop?.startsWith("group:") ? cr.groups.find((g) => "group:" + g.id === cr.pop) : undefined);
  let chipAt = $state(0);
  $effect(() => {
    if (!editing) return;
    queueMicrotask(() => {
      const el = strip?.querySelector(`[data-chip="${editing.id}"]`);
      chipAt = el ? rel(el).x : 0;
    });
  });
  const hoverTab = $derived(hover ? sim.tabs[hover.i] : undefined);
</script>

<div class="strip shape-{shape}" class:dragging={drag?.on} bind:this={strip}>
  {@render lead?.()}
  <div class="list" role="tablist" tabindex="-1" bind:this={list}
    ondblclick={(e) => { if (e.target === list) cr.win("maximize"); }}>
    {#each sim.tabs as t, i (t.id)}
      {@const g = cr.groupOf(t)}
      {@const first = g && (i === 0 || cr.tg[sim.tabs[i - 1].id] !== g.id)}
      {#if g && first}
        <button class="chip" class:collapsed={g.collapsed} class:named={!!g.name} data-chip={g.id} data-popkeep style:--g={g.color}
          onclick={() => cr.collapse(g)} oncontextmenu={(e) => { e.preventDefault(); cr.pop = "group:" + g.id; }}
          title={cr.t("Нажмите, чтобы свернуть; правая кнопка: изменить", "Click to collapse; right-click to edit")}
          aria-expanded={!g.collapsed} aria-label={g.name || cr.t("Группа вкладок", "Tab group")}>
          {#if g.name}<span>{g.name}</span>{:else}<i></i>{/if}
          {#if g.collapsed}<b>{cr.groupTabs(g.id).length}</b>{/if}
        </button>
      {/if}
      {#if !g?.collapsed}
        <div class="tab {cr.tabClass?.(t) ?? ''}" class:on={i === sim.ti} class:pinned={t.pinned} class:grouped={!!g} class:gend={g && cr.tg[sim.tabs[i + 1]?.id] !== g.id}
          class:lifted={drag?.on && drag.i === i}
          style:--g={g?.color} data-i={i} role="tab" tabindex="-1" aria-selected={i === sim.ti}
          title={cards === "tooltip" ? cr.tabTitle(t) : undefined}
          style:transform={drag?.on ? (drag.i === i ? `translateX(${drag.dx}px)` : drag.shift[i] ? `translateX(${drag.shift[i]}px)` : null) : null}
          onpointerdown={(e) => down(e, i)} onclick={() => { if (!swallow) sim.switchTab(i); }}
          onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); cr.closeTab(i); } }}
          oncontextmenu={(e) => ctx(e, i)} onpointerenter={(e) => enter(e, i)} onpointerleave={leave}
          onkeydown={(e) => { if (e.key === "Enter") sim.switchTab(i); }}>
          <span class="bg" aria-hidden="true"></span>
          <span class="in">
            <CrFav {cr} url={cr.tabUrl(t)} busy={t.busy} />
            {#if !t.pinned}<span class="tt">{cr.tabTitle(t)}</span>{/if}
            {#if t.muted}<span class="mu" title={cr.t("Звук отключён", "Muted")}><Icon name="speaker-slash" size="14px" /></span>{/if}
            {#if closeButtons && !t.pinned}
              <button class="x" onclick={(e) => { e.stopPropagation(); cr.closeTab(i); }} aria-label={cr.t("Закрыть вкладку", "Close tab")} title={cr.t("Закрыть", "Close")}>
                <Icon name="x" size="12px" />
              </button>
            {/if}
          </span>
        </div>
      {/if}
    {/each}
    <button class="nt" onclick={() => cr.newTab()} aria-label={newTabLabel ?? cr.t("Новая вкладка", "New tab")} title={newTabLabel ?? cr.t("Новая вкладка", "New tab")}>
      <Icon name="plus" size="16px" />
    </button>
    {#if grab}<span class="grab" aria-hidden="true" ondblclick={() => cr.win("maximize")}></span>{/if}
  </div>
  {@render tail?.()}

  {#if hover && hoverTab && !cr.pop}
    <div class="card" style:left="{Math.max(4, hover.x)}px" role="tooltip">
      <b>{cr.tabTitle(hoverTab)}</b>
      <span>{cr.addr(cr.tabUrl(hoverTab)) || cr.t("Новая вкладка", "New Tab")}</span>
    </div>
  {/if}

  {#if editing}
    <div class="ged" data-popkeep style:left="{Math.max(4, chipAt)}px" role="dialog" aria-label={cr.t("Группа вкладок", "Tab group")}>
      <!-- svelte-ignore a11y_autofocus -->
      <input value={editing.name} autofocus placeholder={cr.t("Название группы", "Name this group")} aria-label={cr.t("Название группы", "Group name")}
        oninput={(e) => (editing.name = (e.target as HTMLInputElement).value)} onkeydown={(e) => { if (e.key === "Enter") cr.close(); }} />
      <div class="sw">
        {#each GROUP_COLORS as c (c.c)}
          <button class:on={editing.color === c.c} style:--c={c.c} onclick={() => (editing.color = c.c)} aria-label={cr.tt(c.n)} title={cr.tt(c.n)}></button>
        {/each}
      </div>
      <div class="ga">
        <button onclick={() => cr.newTabInGroup(editing.id)}><Icon name="plus" size="18px" />{cr.t("Новая вкладка в группе", "New tab in group")}</button>
        <button onclick={() => { for (const [t] of cr.groupTabs(editing.id)) delete cr.tg[t.id]; cr.close(); cr.tidyGroups(); }}><Icon name="squares-four" size="18px" />{cr.t("Разгруппировать", "Ungroup")}</button>
        <button onclick={() => cr.closeGroup(editing.id)}><Icon name="x-square" size="18px" />{cr.t("Закрыть группу", "Close group")}</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .strip { position: relative; display: flex; align-items: flex-end; min-width: 0; flex: 1; height: 100%; }
  .list { display: flex; align-items: flex-end; flex: 1; min-width: 0; height: 100%; padding-left: var(--tabs-pad, 8px); overflow: hidden; }
  .grab { flex: 1 0 var(--grab, 40px); align-self: stretch; }
  .tab { --h: var(--tab-h, 34px); position: relative; flex: 0 1 var(--tab-w, 240px); min-width: var(--tab-min, 36px); height: var(--h); display: flex; color: var(--cr-tab-ink, var(--cr-frame-ink, #1f1f1f));
    font: var(--tab-font, 12px/1.2 var(--cr-font, system-ui)); cursor: default; user-select: none; outline: 0; transition: transform .18s ease; }
  .tab.pinned { flex: 0 0 var(--tab-pin, 40px); min-width: 0; }
  .tab.lifted { transition: none; z-index: 3; }
  .dragging .tab { cursor: grabbing; }
  .in { position: relative; z-index: 2; flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 0 var(--tab-pad, 10px) 0 var(--tab-pad-l, 12px); }
  .pinned .in { justify-content: center; padding: 0; }
  .tt { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 18px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 18px), transparent); }
  .mu { display: grid; color: var(--cr-icon, #474747); }
  .x { flex: none; width: 18px; height: 18px; border-radius: 50%; border: 0; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; padding: 0; }
  .x:hover { background: var(--cr-hover-strong, rgba(31, 31, 31, .12)); }
  .bg { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
  .nt { flex: none; width: 28px; height: 28px; margin: 0 0 3px 6px; align-self: center; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--cr-frame-icon, var(--cr-icon, #474747)); cursor: default; }
  .nt:hover { background: var(--cr-frame-hover, rgba(31, 31, 31, .1)); }

  /* Chrome 2023 refresh: rounded active tab with outward curves, separators between inactive tabs */
  .shape-chrome .tab { margin-right: 0; }
  .shape-chrome .tab .bg { inset: 0; border-radius: 10px 10px 0 0; }
  .shape-chrome .tab:not(.on):hover .bg { inset: 4px 2px 6px; border-radius: 8px; background: var(--cr-tab-hover, rgba(255, 255, 255, .55)); }
  .shape-chrome .tab.on .bg { background: var(--cr-tool, #fff); }
  .shape-chrome .tab.on .bg::before, .shape-chrome .tab.on .bg::after { content: ""; position: absolute; bottom: 0; width: 10px; height: 10px; }
  .shape-chrome .tab.on .bg::before { left: -10px; background: radial-gradient(circle at 0 0, transparent 9.5px, var(--cr-tool, #fff) 10px); }
  .shape-chrome .tab.on .bg::after { right: -10px; background: radial-gradient(circle at 100% 0, transparent 9.5px, var(--cr-tool, #fff) 10px); }
  .shape-chrome .tab::after { content: ""; position: absolute; right: 0; top: 50%; width: 1px; height: 18px; transform: translateY(-50%); background: var(--cr-sep, #b9bdc3); }
  .shape-chrome .tab.on::after, .shape-chrome .tab:hover::after, .shape-chrome .tab:has(+ .tab.on)::after, .shape-chrome .tab:has(+ .tab:hover)::after, .shape-chrome .tab:has(+ .nt)::after, .shape-chrome .tab.gend::after { opacity: 0; }
  .shape-chrome .tab.on { z-index: 2; }
  .shape-chrome .tab.grouped::before { content: ""; position: absolute; z-index: 3; left: 0; right: 0; bottom: 0; height: 2px; background: var(--g); }
  .shape-chrome .tab.grouped.on::before { left: 6px; right: 6px; border-radius: 2px 2px 0 0; height: 3px; }

  /* Trapezoids: Chrome before 2018, Amigo, Supermium */
  .shape-trap .list { padding-left: var(--tabs-pad, 12px); }
  .shape-trap .tab { margin-right: -14px; --tab-pad-l: 20px; --tab-pad: 18px; }
  .shape-trap .tab .bg { inset: 0; background: var(--cr-tab-off, rgba(255, 255, 255, .5)); clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 100%, 0 100%); border-radius: 4px 4px 0 0;
    filter: drop-shadow(0 0 0 var(--cr-sep, rgba(0, 0, 0, .3))); }
  .shape-trap .tab .bg::before { content: ""; position: absolute; inset: 1px 1px 0; clip-path: polygon(12.5px 0, calc(100% - 12.5px) 0, 100% 100%, 0 100%); background: var(--cr-tab-off-in, rgba(240, 244, 250, .85)); }
  .shape-trap .tab:hover .bg::before { background: var(--cr-tab-hover, rgba(250, 252, 255, .95)); }
  .shape-trap .tab .bg { background: var(--cr-tab-line, rgba(0, 0, 0, .28)); }
  .shape-trap .tab.on { z-index: 2; }
  .shape-trap .tab.on .bg::before { background: var(--cr-tool, #f2f2f2); bottom: -1px; }
  .shape-trap .nt { margin-left: 20px; width: 28px; height: 18px; border-radius: 3px; transform: skewX(20deg); background: var(--cr-tab-off-in, rgba(240, 244, 250, .7)); box-shadow: inset 0 0 0 1px var(--cr-tab-line, rgba(0, 0, 0, .28)); }
  .shape-trap .nt :global(svg) { transform: skewX(-20deg); }
  .shape-trap .tab.grouped .in::after { content: ""; position: absolute; left: 16px; right: 16px; bottom: 0; height: 2px; background: var(--g); }

  /* Supermium: transparent tabs and outlined tabs */
  .shape-trans .tab, .shape-outline .tab { margin-right: 2px; }
  .shape-trans .tab .bg { border-radius: 6px 6px 0 0; }
  .shape-trans .tab.on .bg { background: color-mix(in srgb, var(--cr-tool, #fff) 55%, transparent); }
  .shape-trans .tab:not(.on):hover .bg { background: rgba(255, 255, 255, .25); }
  .shape-outline .tab .bg { border-radius: 6px 6px 0 0; border: 1px solid var(--cr-tab-line, rgba(0, 0, 0, .35)); border-bottom: 0; }
  .shape-outline .tab.on .bg { background: var(--cr-tool, #fff); }
  .shape-trans .tab.grouped .in::after, .shape-outline .tab.grouped .in::after { content: ""; position: absolute; left: 8px; right: 8px; bottom: 0; height: 2px; background: var(--g); }

  /* Pills: Yandex, Atom, QQ */
  .shape-pill .list { align-items: center; gap: var(--pill-gap, 4px); }
  .shape-pill .tab { height: var(--tab-h, 32px); }
  .shape-pill .tab .bg { border-radius: var(--pill-r, 10px); }
  .shape-pill .tab:not(.on):hover .bg { background: var(--cr-tab-hover, rgba(0, 0, 0, .06)); }
  .shape-pill .tab.on .bg { background: var(--cr-tab-on, var(--cr-tool, #fff)); box-shadow: var(--pill-shadow, 0 1px 3px rgba(0, 0, 0, .14)); }
  .shape-pill .tab.grouped .bg { box-shadow: inset 0 -2px 0 var(--g); }
  .shape-pill .nt { margin-bottom: 0; }

  /* Flat rectangles: 360 */
  .shape-flat .tab { margin-right: 1px; }
  .shape-flat .tab .bg { background: var(--cr-tab-off, transparent); }
  .shape-flat .tab:not(.on):hover .bg { background: var(--cr-tab-hover, rgba(0, 0, 0, .05)); }
  .shape-flat .tab.on .bg { background: var(--cr-tool, #fff); border-radius: 6px 6px 0 0; box-shadow: inset 0 2px 0 var(--cr-accent, #18b04c); }
  .shape-flat .tab.grouped .in::after { content: ""; position: absolute; left: 6px; right: 6px; bottom: 0; height: 2px; background: var(--g); }

  .chip { flex: none; align-self: center; margin: 0 4px 2px 6px; height: 22px; min-width: 16px; padding: 0 8px; border: 0; border-radius: 6px; display: flex; align-items: center; gap: 6px;
    background: var(--g); color: #fff; font: 600 12px/1 var(--cr-font, system-ui); cursor: default; max-width: 160px; }
  .chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chip i { width: 8px; height: 8px; border-radius: 50%; background: #fff; opacity: .85; }
  .chip:not(.named) { padding: 0 7px; }
  .chip b { font-weight: 600; background: rgba(255, 255, 255, .3); border-radius: 8px; padding: 2px 5px; font-size: 11px; }

  .card { position: absolute; z-index: 70; top: calc(100% - 2px); width: 240px; padding: 10px 12px; border-radius: 8px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f);
    box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); display: grid; gap: 4px; font: 12px/1.3 var(--cr-font, system-ui); pointer-events: none; }
  .card b { font-weight: 600; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .card span { color: var(--cr-menu-muted, #5e5e5e); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .ged { position: absolute; z-index: 70; top: calc(100% + 2px); width: 260px; padding: 14px 0 8px; border-radius: 8px; background: var(--cr-menu-bg, #fff); color: var(--cr-menu-ink, #1f1f1f);
    box-shadow: 0 2px 6px 2px rgba(60, 64, 67, .15), 0 1px 2px rgba(60, 64, 67, .3); font: 13px/1.3 var(--cr-font, system-ui); }
  .ged input { display: block; width: calc(100% - 32px); margin: 0 16px 12px; padding: 8px 10px; border: 1px solid var(--cr-field-line, #c4c7c5); border-radius: 6px; font: inherit; background: transparent; color: inherit; outline: 0; box-sizing: border-box; }
  .ged input:focus { border-color: var(--cr-accent, #0b57d0); box-shadow: 0 0 0 1px var(--cr-accent, #0b57d0); }
  .sw { display: flex; gap: 6px; padding: 0 16px 10px; flex-wrap: wrap; }
  .sw button { width: 22px; height: 22px; border-radius: 50%; border: 0; background: var(--c); cursor: default; padding: 0; }
  .sw button.on { box-shadow: 0 0 0 2px var(--cr-menu-bg, #fff), 0 0 0 4px var(--c); }
  .ga { border-top: 1px solid var(--cr-menu-sep, #e3e3e3); padding-top: 6px; }
  .ga button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 34px; padding: 0 16px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .ga button:hover { background: var(--cr-menu-hi, rgba(31, 31, 31, .08)); }
  @media (pointer: coarse) { .x { width: 28px; height: 28px; } }
</style>
