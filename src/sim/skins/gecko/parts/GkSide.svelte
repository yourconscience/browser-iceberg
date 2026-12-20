<!--
  The sidebar: the launcher strip with its tools, and with vertical tabs on, the tab list (as a
  tree of opener and children in Waterfox). The open tool shows its panel next to the strip.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { groupColor } from "../gecko.svelte";
  import { groupMenu } from "../gkmenus";
  import type { Tab } from "$lib/sim.svelte";
  import GkTab from "./GkTab.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkSidePanel from "./GkSidePanel.svelte";
  let { gk, tree = false, top, show }: { gk: Gk; tree?: boolean; top?: Snippet; show?: (id: number) => boolean } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const off = $derived((gk.x.sideOff ?? []) as string[]);
  const tools = $derived(([["history", "clock-counter-clockwise", T("История", "History")], ...(gk.brand.sync ? [["synced", "device-mobile", T("Вкладки с других устройств", "Tabs from other devices")]] : []), ["bookmarks", "star", T("Закладки", "Bookmarks")]] as [string, string, string][]).filter(([k]) => !off.includes(k)));
  let shut = $state<number[]>([]);
  // Children sit under the tab that opened them.
  const rows = $derived.by(() => {
    const all = sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => !t.pinned && (!show || show(t.id)));
    if (!tree) return all.map((r) => ({ ...r, d: 0, kids: 0 }));
    const ids = new Set(all.map((r) => r.t.id));
    const kids = (id: number | null) => all.filter((r) => { const o = gk.opener[r.t.id]; return id === null ? o === undefined || !ids.has(o) || o === r.t.id : o === id && r.t.id !== id; });
    const out: { t: Tab; i: number; d: number; kids: number }[] = [];
    const walk = (list: typeof all, d: number) => { for (const r of list) { if (out.some((x) => x.t === r.t)) continue; const k = kids(r.t.id); out.push({ ...r, d, kids: k.length }); if (!shut.includes(r.t.id)) walk(k, d + 1); } };
    walk(kids(null), 0);
    return out;
  });
  const pins = $derived(sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => t.pinned && (!show || show(t.id))));
  let w = $state(240);
  function resize(e: PointerEvent) {
    const x0 = e.clientX, w0 = w, s = gk.scale(), dir = gk.x.sideRight ? -1 : 1;
    const mv = (ev: PointerEvent) => (w = Math.max(160, Math.min(420, w0 + ((ev.clientX - x0) / s) * dir)));
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  const seen = (gid: number, k: number) => rows.findIndex((r) => gk.groupOf(r.t.id)?.id === gid) === k;
</script>

<div class="gk-side" class:right={!!gk.x.sideRight}>
  {#if gk.vertical}
    <div class="gk-vt" class:narrow={!gk.sideWide} style:width="{gk.sideWide ? w : 48}px">
      {@render top?.()}
      {#if pins.length}<div class="gk-vt-pins" role="tablist">{#each pins as { t, i } (t.id)}<GkTab {gk} {t} {i} vertical />{/each}</div>{/if}
      <div class="gk-vt-list" role="tablist">
        {#each rows as r, k (r.t.id)}
          {@const g = gk.groupOf(r.t.id)}
          {#if g && seen(g.id, k)}<button class="gk-glabel" class:empty={!g.name} data-anchor="group-{g.id}" style:--g={groupColor(g.color)} onclick={() => (g.collapsed = !g.collapsed)} oncontextmenu={(e) => { e.stopPropagation(); gk.openMenu(e, groupMenu(gk, g.id)); }} aria-label={g.name || T("Безымянная группа", "Unnamed group")}>{g.name || "●"}</button>{/if}
          {#if !g?.collapsed || r.i === sim.ti}<GkTab {gk} t={r.t} i={r.i} vertical kid={gk.sideWide ? Math.min(r.d, 6) : 0} twist={tree && r.kids ? shut.includes(r.t.id) : null} ontwist={() => (shut = shut.includes(r.t.id) ? shut.filter((x) => x !== r.t.id) : [...shut, r.t.id])} />{/if}
        {/each}
        <button class="nw" onclick={() => { gk.newTab(); gk.urlFocus++; }} title={T("Новая вкладка", "New tab")} aria-label={T("Новая вкладка", "New tab")}><GkIcon n="plus" />{#if gk.sideWide}<span>{T("Новая вкладка", "New tab")}</span>{/if}</button>
      </div>
      <div class="gk-vt-tools">
        {#each tools as [k, ic, l] (k)}<button class="gk-tb" class:on={gk.sidebar === k} onclick={() => (gk.sidebar = gk.sidebar === k ? null : k)} title={l} aria-label={l}><GkIcon n={ic} /></button>{/each}
        <button class="gk-tb" class:on={gk.sidebar === "customize"} onclick={() => (gk.sidebar = gk.sidebar === "customize" ? null : "customize")} title={T("Настроить боковую панель", "Customize sidebar")} aria-label={T("Настроить боковую панель", "Customize sidebar")}><GkIcon n="gear-six" /></button>
      </div>
    </div>
    {#if gk.sideWide}<div class="grip" role="presentation" onpointerdown={resize}></div>{/if}
  {:else if gk.launcher}
    <div class="gk-launch">
      {#each tools as [k, ic, l] (k)}<button class="gk-tb" class:on={gk.sidebar === k} onclick={() => (gk.sidebar = gk.sidebar === k ? null : k)} title={l} aria-label={l}><GkIcon n={ic} size="18px" /></button>{/each}
      <span class="sp"></span>
      <button class="gk-tb" class:on={gk.sidebar === "customize"} onclick={() => (gk.sidebar = gk.sidebar === "customize" ? null : "customize")} title={T("Настроить боковую панель", "Customize sidebar")} aria-label={T("Настроить боковую панель", "Customize sidebar")}><GkIcon n="gear-six" size="18px" /></button>
    </div>
  {/if}
  {#if gk.sidebar}<GkSidePanel {gk} />{/if}
</div>

<style>
  .gk-side.right { order: 2; flex-direction: row-reverse; }
  .sp { flex: 1; }
  .grip { position: absolute; right: -3px; top: 0; bottom: 0; width: 6px; cursor: ew-resize; z-index: 3; } .right .grip { right: auto; left: -3px; }
  .nw { flex: none; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; } .nw:hover { background: var(--f-tab-hover); }
  .narrow .nw { width: 36px; justify-content: center; padding: 0; }
</style>
