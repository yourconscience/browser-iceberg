<!-- The navigation toolbar of the XUL skins, from gk.bar; in Customize mode items drag and click away. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { EXT_INFO } from "../gecko.svelte";
  import { tool } from "../gktools";
  import GkIcon from "./GkIcon.svelte";
  import ClUrl from "./ClUrl.svelte";
  import ClSearch from "./ClSearch.svelte";
  let { gk, size = 18, inlineReload = false, searchWidth = 210, end }: { gk: Gk; size?: number; inlineReload?: boolean; searchWidth?: number; end?: Snippet } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const cz = $derived(gk.customizing);
  let over = $state(-1);
  const exts = $derived(Object.keys(gk.ext).filter((k) => (k === "abl" || k === "stylem") && gk.ext[k] && !gk.troubleshoot));
  const n = $derived(gk.blocking().blocked.length);
  function hist(e: MouseEvent) {
    const t = sim.tab; if (!t) return;
    const items: Item[] = t.h.map((u, i) => ({ label: sim.visits.find((v) => v.url === u)?.title ?? (u === "newtab" ? T("Новая вкладка", "New Tab") : u), icon: i === t.i ? "check" : "fav:" + u, act: () => { t.i = i; sim.reload(); } })).reverse();
    gk.openMenu(e, items);
  }
  function drop(e: DragEvent, to: number) {
    over = -1; const dt = e.dataTransfer; if (!dt) return;
    const b = [...gk.bar];
    if (dt.types.includes("gk/pal")) b.splice(to, 0, dt.getData("gk/pal")); else if (dt.types.includes("gk/bar")) { const f = Number(dt.getData("gk/bar")); const [x] = b.splice(f, 1); b.splice(f < to ? to - 1 : to, 0, x); } else return;
    e.preventDefault(); gk.setBar(b);
  }
  const remove = (i: number) => gk.setBar(gk.bar.filter((_, k) => k !== i));
</script>

<div class="cb" class:cz role="toolbar" tabindex="-1" aria-label={T("Панель навигации", "Navigation Toolbar")}>
  {#each gk.bar as id, i (id + i)}
    {@const t = tool(gk, id)}
    {#if t}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="sl {id}" class:over={over === i} draggable={cz && id !== "url" ? "true" : undefined} ondragstart={(e) => e.dataTransfer?.setData("gk/bar", String(i))} ondragover={(e) => { if (cz && e.dataTransfer?.types.some((x) => x.startsWith("gk/"))) { e.preventDefault(); over = i; } }} ondragleave={() => (over = -1)} ondrop={(e) => drop(e, i)}>
        {#if id === "url"}<ClUrl {gk} reload={inlineReload} search={gk.bar.includes("search")} />
        {:else if id === "search" && !cz}<ClSearch {gk} width={searchWidth} />
        {:else if id === "spring" && !cz}<span class="spr"></span>
        {:else if id === "zoom" && !cz}<button class="cbt" onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="magnifying-glass-minus" size="{size}px" /></button><button class="cbt" onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="magnifying-glass-plus" size="{size}px" /></button>
        {:else}<button class="cbt t-{id}" class:open={gk.panel?.id === id || gk.panel?.id === "sub-" + id} data-anchor={id} disabled={!cz && t.disabled} onclick={(e) => (cz ? remove(i) : t.act(e.currentTarget))} oncontextmenu={(e) => { if (id === "back" || id === "fwd") { e.stopPropagation(); hist(e); } }} title={t.label} aria-label={t.label}><GkIcon n={t.icon} size="{id === 'back' ? size + 3 : size}px" /></button>{/if}
      </div>
    {/if}
  {/each}
  {#each exts as k (k)}<button class="cbt" data-anchor="x-{k}" onclick={() => (k === "abl" ? gk.openPanel("ublock", "x-abl") : gk.openAbout("about:addons"))} title={EXT_INFO[k].name} aria-label={EXT_INFO[k].name} style:color={EXT_INFO[k].color}><GkIcon n={EXT_INFO[k].icon} size="{size}px" />{#if k === "abl" && n}<span class="bd">{n}</span>{/if}</button>{/each}
  {@render end?.()}
</div>

<style>
  .cb { display: flex; align-items: center; gap: 2px; padding: 4px 6px; min-width: 0; } .sl { display: flex; align-items: center; flex: none; } .sl.url { flex: 1 1 auto; min-width: 0; margin: 0 4px; } .sl.search { flex: 0 1 auto; margin: 0 4px; } .spr { width: 40px; }
  .cbt { position: relative; flex: none; width: var(--cl-b, 30px); height: var(--cl-b, 30px); padding: 0; border: 1px solid transparent; border-radius: 3px; background: transparent; color: var(--cl-ic, #35598a); display: grid; place-items: center; } .cbt:hover:not(:disabled), .cbt.open { border-color: var(--cl-hl, #9dbbe0); background: linear-gradient(#fff, #d8e8fa); } .cbt:active:not(:disabled) { background: #c3d9f3; } .cbt:disabled { opacity: .38; }
  .bd { position: absolute; right: -1px; bottom: -1px; min-width: 13px; padding: 0 3px; border-radius: 6px; background: #c70d2c; color: #fff; font: 700 9px/12px sans-serif; }
  .cz .sl:not(.url) { border: 1px dashed #6d83a0; border-radius: 3px; cursor: grab; } .cz .sl.url { opacity: .55; pointer-events: none; } .cz .sl.over { box-shadow: -3px 0 0 var(--f-accent); }
</style>
