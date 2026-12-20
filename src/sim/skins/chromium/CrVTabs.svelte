<!--
  Vertical tabs: the tab list as a column on the left (Yandex, Helium, QQ's workbench, 360). Drag to
  reorder, pinned tabs on top, optional grouping by site, right click for the tab menu.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props { cr: Cr; byHost?: boolean; head?: Snippet; foot?: Snippet; newTop?: boolean; class?: string }
  let { cr, byHost = false, head, foot, newTop = false, class: cls = "" }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  let folded = $state<Record<string, boolean>>({});
  let from = $state(-1);
  let over = $state(-1);

  const hostOf = (i: number) => { const u = cr.tabUrl(sim.tabs[i]); return !u || u === "newtab" ? t("Новые вкладки", "New tabs") : u.startsWith("about:") ? cr.cfg.short : u.replace(/^view-source:/, "").split(/[/?]/)[0]; };
  const list = $derived.by(() => {
    const all = sim.tabs.map((tab, i) => ({ tab, i }));
    if (!byHost) return [{ host: "", items: [...all.filter((x) => x.tab.pinned), ...all.filter((x) => !x.tab.pinned)] }];
    const m = new Map<string, typeof all>();
    for (const x of all) { const h = hostOf(x.i); m.set(h, [...(m.get(h) ?? []), x]); }
    return [...m].map(([host, items]) => ({ host, items }));
  });
  function ctx(e: MouseEvent, i: number) {
    e.preventDefault();
    const r = cr.root!.getBoundingClientRect(), s = r.width / (cr.root!.offsetWidth || 1) || 1;
    cr.pop = "tab:" + sim.tabs[i].id;
    cr.popAt = { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
</script>

{#snippet add()}<button class="nt" onclick={() => cr.newTab()}><Icon name="plus" size="16px" /><span>{t("Новая вкладка", "New tab")}</span></button>{/snippet}

<nav class="vt {cls}" aria-label={t("Вертикальные вкладки", "Vertical tabs")}>
  {@render head?.()}
  {#if newTop}{@render add()}{/if}
  <div class="ls" role="tablist" aria-orientation="vertical">
    {#each list as g (g.host)}
      {#if byHost}
        <button class="gh" onclick={() => (folded[g.host] = !folded[g.host])} aria-expanded={!folded[g.host]}><Icon name={folded[g.host] ? "caret-right" : "caret-down"} size="12px" /><span>{g.host}</span><b>{g.items.length}</b></button>
      {/if}
      {#if !folded[g.host]}
        {#each g.items as { tab, i } (tab.id)}
          <div class="r" class:on={i === sim.ti} class:over={over === i && from !== i} class:ind={byHost} role="tab" tabindex="0" aria-selected={i === sim.ti} title={cr.tabTitle(tab)} draggable="true"
            ondragstart={(e) => { from = i; e.dataTransfer?.setData("text/plain", String(i)); }} ondragover={(e) => { e.preventDefault(); over = i; }} ondragend={() => { from = over = -1; }}
            ondrop={(e) => { e.preventDefault(); if (from >= 0 && from !== i) sim.moveTab(from, i); from = over = -1; }}
            onclick={() => sim.switchTab(i)} onkeydown={(e) => { if (e.key === "Enter") sim.switchTab(i); }} oncontextmenu={(e) => ctx(e, i)} onauxclick={(e) => { if (e.button === 1) cr.closeTab(i); }}>
            <CrFav {cr} url={cr.tabUrl(tab)} busy={tab.busy} />
            <span class="tt">{cr.tabTitle(tab)}</span>
            {#if tab.pinned}<Icon name="push-pin" size="13px" />{/if}{#if tab.muted}<Icon name="speaker-slash" size="13px" />{/if}
            <button class="x" onclick={(e) => { e.stopPropagation(); cr.closeTab(i); }} aria-label={t("Закрыть вкладку", "Close tab")} title={t("Закрыть", "Close")}><Icon name="x" size="12px" /></button>
          </div>
        {/each}
      {/if}
    {/each}
    {#if !newTop}{@render add()}{/if}
  </div>
  {@render foot?.()}
</nav>

<style>
  .vt { width: var(--vt-w, 240px); flex: none; display: flex; flex-direction: column; min-height: 0; padding: 6px; gap: 2px; box-sizing: border-box; background: var(--vt-bg, transparent); color: var(--cr-frame-ink, var(--cr-ink, #1f1f1f)); font: 13px/1.2 var(--cr-font, system-ui); }
  .ls { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 2px; }
  .r { position: relative; flex: none; display: flex; align-items: center; gap: 10px; height: var(--vt-h, 36px); padding: 0 6px 0 10px; border-radius: var(--vt-r, 8px); cursor: default; outline: 0; }
  .r.ind { margin-left: 8px; }
  .r:hover { background: var(--cr-tab-hover, rgba(127, 127, 127, .14)); }
  .r.on { background: var(--vt-on, var(--cr-tool, #fff)); color: var(--cr-ink, #1f1f1f); box-shadow: var(--vt-shadow, 0 1px 2px rgba(0, 0, 0, .12)); }
  .r.over::before { content: ""; position: absolute; left: 8px; right: 8px; top: -2px; height: 2px; border-radius: 1px; background: var(--cr-accent, #0b57d0); }
  .r:focus-visible { box-shadow: 0 0 0 2px var(--cr-accent, #0b57d0); }
  .tt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .x { width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; display: grid; place-items: center; background: transparent; color: inherit; opacity: 0; cursor: default; }
  .r:hover .x, .r.on .x, .x:focus-visible { opacity: .8; } .x:hover { background: var(--cr-hover-strong, rgba(127, 127, 127, .22)); }
  .nt, .gh { flex: none; display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; }
  .nt:hover, .gh:hover { background: var(--cr-tab-hover, rgba(127, 127, 127, .14)); }
  .gh { height: 28px; font-size: 12px; opacity: .75; } .gh span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .gh b { font-weight: 600; }
  @media (pointer: coarse) { .r, .nt { height: 44px; } .x { width: 32px; height: 32px; opacity: .8; } }
</style>
