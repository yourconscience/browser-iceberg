<!--
  A tab strip, horizontal or vertical: favicon or spinner, title, close box, drag to reorder, middle
  click to close, optional groups (Opera tab islands, Vivaldi stacks). Skins restyle it with :global.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { fav, tabTitle, type Group } from "./kit";

  interface Props {
    sim: Sim;
    names: Record<string, [string, string]>;
    items?: number[];
    vertical?: boolean;
    /** Icons only (a collapsed vertical strip). */
    narrow?: boolean;
    groupOf?: (i: number) => Group | null;
    ongroup?: (g: Group, e: MouseEvent) => void;
    badge?: Snippet<[number]>;
    onctx?: (i: number, e: MouseEvent) => void;
    /** Return true to stop the default switch (Ctrl+click selection). */
    onpick?: (i: number, e: MouseEvent) => boolean;
    onnew?: () => void;
    selected?: number[];
    newLabel?: string;
    class?: string;
    /** Rendered before the new tab button. */
    tail?: Snippet;
    /** Show the close box only on hover and on the active tab (Chromium) or always. */
    closeAlways?: boolean;
  }
  let { sim, names, items, vertical = false, narrow = false, groupOf, ongroup, badge, onctx, onpick, onnew, selected = [], newLabel, class: cls = "", tail, closeAlways = false }: Props = $props();

  const ICONS: Record<string, string> = { settings: "gear-six", history: "clock-counter-clockwise", downloads: "download-simple", favorites: "star", bookmarks: "bookmark-simple", extensions: "puzzle-piece", "gx-corner": "game-controller", rewards: "coins", wallet: "wallet", notes: "note-pencil", mail: "envelope-simple", calendar: "calendar-blank", feeds: "rss" };
  let drag = $state(-1);
  let over = $state(-1);

  const list = $derived(items ?? sim.tabs.map((_, i) => i));
  const runs = $derived.by(() => {
    const out: { key: string; g: Group | null; list: number[] }[] = [];
    for (const i of list) {
      const g = groupOf?.(i) ?? null;
      const last = out[out.length - 1];
      if (last && g && last.g?.id === g.id) last.list.push(i);
      else out.push({ key: g ? "g" + g.id + ":" + i : "t" + sim.tabs[i]?.id, g, list: [i] });
    }
    return out;
  });
  const markHtml = $derived(mark(sim.b, "dx-fmk"));
</script>

<div class="tabs {cls}" class:vert={vertical} class:narrow role="tablist" aria-orientation={vertical ? "vertical" : "horizontal"}>
  {#each runs as run (run.key)}
    {#if run.g}
      <div class="grp" class:collapsed={run.g.collapsed} style:--g={run.g.color}>
        {#if ongroup}
          <button class="grp-chip" onclick={(e) => ongroup?.(run.g!, e)} title={run.g.label}
            aria-label={(run.g.label ?? "") + (run.g.collapsed ? sim.t(": развернуть", ": expand") : sim.t(": свернуть", ": collapse"))}>
            {#if run.g.label}<span class="grp-l">{run.g.label}</span>{/if}
            {#if run.g.collapsed}<span class="grp-n">{run.list.length}</span>{/if}
          </button>
        {/if}
        {#if !run.g.collapsed}
          {#each run.list as i (sim.tabs[i].id)}{@render tab(i)}{/each}
        {/if}
      </div>
    {:else}
      {#each run.list as i (sim.tabs[i].id)}{@render tab(i)}{/each}
    {/if}
  {/each}
  {#if tail}{@render tail()}{/if}
  <button class="tnew" aria-label={newLabel ?? sim.t("Новая вкладка", "New tab")} title={newLabel ?? sim.t("Новая вкладка", "New tab")} onclick={() => (onnew ? onnew() : sim.newTab())}>
    <Icon name="plus" />{#if vertical && !narrow}<span>{newLabel ?? sim.t("Новая вкладка", "New tab")}</span>{/if}
  </button>
</div>

{#snippet tab(i: number)}
  {@const t = sim.tabs[i]}
  {@const u = t.h[t.i] ?? ""}
  {@const f = fav(u, sim.lang)}
  {@const title = tabTitle(sim, i, names)}
  {@const internal = u.startsWith("about:") ? ICONS[u.slice(6).split(/[/#]/)[0]] : null}
  <div class="tab" class:on={i === sim.ti} class:pin={t.pinned} class:sel={selected.includes(t.id)} class:over={over === i && drag !== i} class:always={closeAlways}
    role="tab" tabindex="0" aria-selected={i === sim.ti} draggable="true" title={title}
    onclick={(e) => { if (onpick?.(i, e)) return; sim.switchTab(i); }}
    onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); sim.closeTab(i); } }}
    oncontextmenu={(e) => { if (onctx) { e.preventDefault(); onctx(i, e); } }}
    onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sim.switchTab(i); } }}
    ondragstart={(e) => { drag = i; e.dataTransfer?.setData("text/plain", String(i)); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; }}
    ondragover={(e) => { e.preventDefault(); over = i; }}
    ondragleave={() => { if (over === i) over = -1; }}
    ondragend={() => { drag = -1; over = -1; }}
    ondrop={(e) => { e.preventDefault(); if (drag >= 0 && drag !== i) sim.moveTab(drag, i); drag = -1; over = -1; }}>
    <span class="fv">
      {#if t.busy}<span class="spin"></span>
      {:else if u === "newtab" || (!u && !f)}{@html markHtml}
      {:else if internal}<Icon name={internal} />
      {:else if f}<span class="fl" style:background={f.color}>{f.letter}</span>
      {:else}<Icon name="globe" />{/if}
    </span>
    {#if !narrow && !t.pinned}<span class="tt">{title}</span>{/if}
    {#if badge}{@render badge(i)}{/if}
    {#if !t.pinned && !narrow}
      <button class="tx" aria-label={sim.t("Закрыть вкладку", "Close tab")} title={sim.t("Закрыть", "Close")} onclick={(e) => { e.stopPropagation(); sim.closeTab(i); }}><Icon name="x" /></button>
    {/if}
  </div>
{/snippet}

<style>
  .tabs { display: flex; align-items: flex-end; min-width: 0; flex: 1; gap: var(--tab-gap, 0); }
  .tabs.vert { flex-direction: column; align-items: stretch; overflow-y: auto; overflow-x: hidden; }
  .tab { position: relative; display: flex; align-items: center; gap: 8px; flex: 0 1 var(--tab-w, 240px); min-width: var(--tab-min, 44px); height: var(--tab-h, 34px); padding: 0 6px 0 10px;
    color: var(--tab-ink, inherit); cursor: default; user-select: none; container-type: inline-size; }
  .vert .tab { flex: none; width: auto; }
  .tab.pin { flex: 0 0 var(--tab-pin, 40px); justify-content: center; padding: 0; }
  .narrow .tab { padding: 0; justify-content: center; }
  .tab.over { box-shadow: inset 2px 0 0 var(--k-acc, #0f6cbd); }
  .vert .tab.over { box-shadow: inset 0 2px 0 var(--k-acc, #0f6cbd); }
  .fv { flex: none; width: 16px; height: 16px; display: grid; place-items: center; font-size: 16px; }
  .fl { width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 var(--font-d, system-ui); }
  .fv :global(.dx-fmk) { --s: 16px; font-size: 7.5px; }
  .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--k-acc, #0f6cbd) 25%, transparent); border-top-color: var(--k-acc, #0f6cbd); animation: dx-spin .7s linear infinite; }
  .tt { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; font-size: var(--tab-fs, 12px); mask-image: linear-gradient(90deg, #000 calc(100% - 18px), transparent); }
  .tx { flex: none; width: 22px; height: 22px; display: grid; place-items: center; border: 0; background: transparent; border-radius: var(--tab-x-r, 6px); font-size: 12px; opacity: 0; cursor: default; }
  .tab:hover .tx, .tab.on .tx, .tab.always .tx { opacity: .8; }
  .tx:hover { background: var(--k-hi, rgba(0, 0, 0, .08)); opacity: 1 !important; }
  @container (max-width: 72px) { .tt { display: none; } .tab:not(.on) .tx { display: none; } }
  .tnew { flex: none; display: flex; align-items: center; gap: 10px; justify-content: center; width: var(--tnew-w, 32px); height: var(--tnew-h, 32px); margin: var(--tnew-m, 0 0 1px 4px);
    border: 0; background: transparent; border-radius: var(--tnew-r, 8px); font-size: 16px; cursor: default; }
  .vert .tnew { width: auto; justify-content: flex-start; padding: 0 12px; margin: 4px 0; font-size: 13px; }
  .vert .tnew :global(.ic) { font-size: 16px; }
  .narrow .tnew { justify-content: center; padding: 0; }
  .tnew:hover { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  .grp { display: flex; align-items: flex-end; min-width: 0; flex: 0 1 auto; position: relative; }
  /* A tab is a size container, so a group has to be told how wide its tabs want to be. */
  .tabs:not(.vert) .grp .tab:not(.pin) { width: var(--tab-w, 240px); }
  .vert .grp { flex-direction: column; align-items: stretch; }
  .grp-chip { flex: none; display: flex; align-items: center; gap: 4px; border: 0; cursor: default; }
  .grp-n { font-size: 11px; font-weight: 700; }
  @media (pointer: coarse) { .tx { width: 32px; height: 32px; opacity: .8; } }
</style>
