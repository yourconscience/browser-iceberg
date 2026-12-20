<!--
  The navigation toolbar, drawn from gk.bar. In Customize mode its items can be dragged around,
  dropped back into the palette or clicked away. Pinned extensions and the menu button close it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { EXT_INFO } from "../gecko.svelte";
  import { tool } from "../gktools";
  import { zoomPct } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  import GkUrl from "./GkUrl.svelte";
  import GkWinCtl from "./GkWinCtl.svelte";
  let { gk, end, winctl = false, urlEnd }: { gk: Gk; end?: Snippet; winctl?: boolean; urlEnd?: Snippet } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let over = $state(-1);
  const cz = $derived(gk.customizing);
  // Firefox hides the Downloads button until there is a download.
  const hidden = (id: string) => id === "downloads" && !cz && gk.brand.kind === "firefox" && gk.pref("browser.download.autohideButton") !== false && !gk.downloads.length;
  const pinned = $derived(Object.keys(gk.ext).filter((k) => gk.ext[k] && !gk.troubleshoot && (k === "ublock" || k === "noscript" || k === "abl")));
  const blocked = $derived(gk.blocking().blocked.length);

  function hist(e: MouseEvent) {
    const t = sim.tab;
    if (!t) return;
    const items: Item[] = t.h.map((u, i) => ({ label: sim.visits.find((v) => v.url === u)?.title ?? (u === "newtab" ? T("Новая вкладка", "New Tab") : u), icon: i === t.i ? "check" : "fav:" + u, act: () => { t.i = i; sim.reload(); } })).reverse();
    gk.openMenu(e, items);
  }
  function drop(e: DragEvent, to: number) {
    over = -1;
    const dt = e.dataTransfer;
    if (!dt) return;
    const b = [...gk.bar];
    if (dt.types.includes("gk/pal")) b.splice(to, 0, dt.getData("gk/pal"));
    else if (dt.types.includes("gk/bar")) { const from = Number(dt.getData("gk/bar")); const [x] = b.splice(from, 1); b.splice(from < to ? to - 1 : to, 0, x); }
    else return;
    e.preventDefault();
    gk.setBar(b);
  }
  const dnd = (e: DragEvent) => !!e.dataTransfer && (e.dataTransfer.types.includes("gk/pal") || e.dataTransfer.types.includes("gk/bar"));
  const remove = (i: number) => gk.setBar(gk.bar.filter((_, k) => k !== i));
</script>

<div class="gk-nav" class:cz role="toolbar" tabindex="-1" aria-label={T("Навигация", "Navigation")}>
  {#each gk.bar as id, i (id + i)}
    {@const t = tool(gk, id)}
    {#if t && !hidden(id)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="sl" class:url={id === "url"} class:spr={id === "spring"} class:over={over === i} draggable={cz && id !== "url" ? "true" : undefined}
        ondragstart={(e) => e.dataTransfer?.setData("gk/bar", String(i))} ondragover={(e) => { if (cz && dnd(e)) { e.preventDefault(); over = i; } }} ondragleave={() => (over = -1)} ondrop={(e) => drop(e, i)}>
        {#if id === "url"}<GkUrl {gk} end={urlEnd} />
        {:else if id === "spring"}{#if cz}<button class="sb" onclick={() => remove(i)} aria-label={t.label}></button>{/if}
        {:else if id === "zoom" && !cz}
          <span class="zm"><button class="gk-tb" onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" /></button><button class="gk-tb wide" onclick={() => sim.setZoom(1)} aria-label={T("Сбросить масштаб", "Reset zoom")}>{zoomPct(gk)}</button><button class="gk-tb" onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" /></button></span>
        {:else}
          <button class="gk-tb" class:on={t.on} class:open={gk.panel?.id === id} data-anchor={id} disabled={!cz && t.disabled} onclick={(e) => (cz ? remove(i) : t.act(e.currentTarget))} oncontextmenu={(e) => { if (id === "back" || id === "fwd") { e.stopPropagation(); hist(e); } }} title={t.label} aria-label={t.label}>
            <GkIcon n={t.icon} class={id === "security" && gk.level === 1 ? "lv1" : ""} />
            {#if id === "account" && gk.account}<span class="av">{gk.account.slice(0, 1).toUpperCase()}</span>{/if}
            {#if id === "downloads" && gk.downloads.length}<span class="dlb"></span>{/if}
          </button>
        {/if}
      </div>
    {/if}
  {/each}
  {#each pinned as k (k)}
    <button class="gk-tb" class:open={gk.panel?.id === k} data-anchor="x-{k}" onclick={() => gk.openPanel(k === "abl" ? "ublock" : k, "x-" + k)} title={EXT_INFO[k].name} aria-label={EXT_INFO[k].name}><span style:color={EXT_INFO[k].color} class="xi"><GkIcon n={EXT_INFO[k].icon} size="18px" /></span>{#if k !== "noscript" && blocked}<span class="badge">{blocked}</span>{/if}</button>
  {/each}
  <button class="gk-tb" class:open={gk.panel?.id === "extensions"} data-anchor="ext" onclick={() => gk.openPanel("extensions", "ext")} title={T("Расширения", "Extensions")} aria-label={T("Расширения", "Extensions")}><GkIcon n="puzzle-piece" size="17px" /></button>
  {@render end?.()}
  <button class="gk-tb" class:open={gk.panel?.id === "appmenu"} data-anchor="appmenu" onclick={() => gk.openPanel("appmenu")} title={T("Открыть меню приложения", "Open application menu")} aria-label={T("Открыть меню приложения", "Open application menu")}><GkIcon n="list" size="18px" /></button>
  {#if winctl}<GkWinCtl {gk} />{/if}
</div>

<style>
  .sl { display: contents; }
  .sl.url { display: flex; flex: 1 1 auto; min-width: 0; }
  .sl.spr { display: block; flex: 1 1 0; max-width: 112px; min-width: 0; height: 100%; }
  .cz .sl:not(.url) { display: grid; place-items: center; padding: 1px; border: 1px dashed var(--f-ink2); border-radius: 4px; cursor: grab; }
  .cz .sl.spr { height: 30px; min-width: 30px; background: repeating-linear-gradient(90deg, var(--f-hover) 0 4px, transparent 4px 8px); }
  .cz .sl.url { opacity: .6; pointer-events: none; }
  .cz .sl.over { box-shadow: -3px 0 0 var(--f-accent); }
  .sb { width: 100%; height: 100%; border: 0; background: transparent; }
  .zm { display: flex; align-items: center; }
  .av { position: absolute; inset: 5px; border-radius: 50%; display: grid; place-items: center; background: var(--f-accent); color: var(--f-accent-ink); font-weight: 700; font-size: 11px; }
  .dlb { position: absolute; left: 25%; right: 25%; bottom: 4px; height: 2px; border-radius: 1px; background: var(--f-accent); }
  .xi { display: grid; } :global(.gk.dark) .xi { filter: brightness(2) saturate(.75); }
  .gk-tb :global(.lv1) { color: #e22850; }
  .gk-nav :global(.gk-wc) { margin: 0 -6px 0 6px; }
</style>
