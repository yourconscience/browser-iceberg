<!--
  The content area: one page, or a split view of up to four tabs. The active pane is the live
  viewport; the others show their tab's page and take over when you click into them. Dividers drag.
-->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import { tick } from "svelte";
  import { isWeb, type Gk } from "../gecko.svelte";
  import { display } from "$lib/sim.svelte";
  import GkContent from "./GkContent.svelte";
  import GkStatic from "./GkStatic.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk, ...rest }: ComponentProps<typeof GkContent> = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const s = $derived(gk.compact ? undefined : gk.split);
  let el = $state<HTMLDivElement>();
  const tabOf = (id: number) => sim.tabs.find((t) => t.id === id);

  async function pick(id: number, pane?: HTMLElement | null) {
    const top = pane?.querySelector(".gk-static")?.scrollTop ?? 0;
    sim.switchTab(sim.tabs.findIndex((t) => t.id === id));
    if (!top) return;
    await tick(); await tick();
    const v = el?.querySelector(".pane.on .vp");
    if (v) v.scrollTop = top;
  }
  function drag(e: PointerEvent, k: number) {
    if (!s || !el) return;
    e.preventDefault();
    const r = el.getBoundingClientRect(), row = s.dir !== "col";
    const sum = s.w.reduce((a, b) => a + b, 0), w0 = [...s.w], p0 = row ? e.clientX : e.clientY, size = row ? r.width : r.height;
    const mv = (ev: PointerEvent) => {
      const d = (((row ? ev.clientX : ev.clientY) - p0) / size) * sum, min = sum * 0.15;
      const a = Math.max(min, Math.min(w0[k] + w0[k + 1] - min, w0[k] + d));
      s!.w = w0.map((x, i) => (i === k ? a : i === k + 1 ? w0[k] + w0[k + 1] - a : x));
    };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  function menu(e: MouseEvent, id: number) {
    gk.openMenu(e, [
      ...(s && s.ids.length === 2 ? [{ label: s.dir === "row" ? T("Расположить друг под другом", "Stack vertically") : T("Расположить рядом", "Place side by side"), icon: s.dir === "row" ? "rows" : "columns", act: () => (s!.dir = s!.dir === "row" ? "col" : "row") }, { label: T("Поменять местами", "Reverse tabs"), icon: "arrows-clockwise", act: () => { s!.ids = [...s!.ids].reverse(); s!.w = [...s!.w].reverse(); } }] : []),
      { label: T("Выровнять размеры", "Equal sizes"), icon: "square-half", act: () => (s!.w = s!.ids.map(() => 1)) },
      { sep: true },
      { label: T("Разделить вкладки", "Separate tabs"), icon: "arrows-out", act: () => (gk.splits = gk.splits.filter((x) => x !== s)) },
      { label: T("Закрыть вкладку", "Close tab"), icon: "x", act: () => gk.closeTab(sim.tabs.findIndex((t) => t.id === id)) },
    ]);
  }
</script>

{#if !s}
  <GkContent {gk} {...rest} />
{:else}
  <div class="panes d-{s.dir}" bind:this={el} data-n={s.ids.length}>
    {#each s.ids as id, k (id)}
      {@const t = tabOf(id)}
      {#if t}
        {@const u = t.h[t.i] ?? ""}
        {@const on = id === sim.tab.id}
        {#if k && s.dir !== "grid"}<div class="dv" role="separator" aria-orientation={s.dir === "row" ? "vertical" : "horizontal"} onpointerdown={(e) => drag(e, k - 1)}></div>{/if}
        <section class="pane" class:on style:flex={s.dir === "grid" ? null : `${s.w[k]} 1 0`} aria-label={t.title}>
          <div class="ph">
            <button class="pt" onclick={(e) => pick(id, (e.currentTarget as Element).closest<HTMLElement>(".pane"))}><GkFav {gk} url={u} busy={t.busy} size={14} /><span>{u && u !== "newtab" && !u.startsWith("about:") ? display(u, true) : gk.titleOf(t)}</span></button>
            <button class="pb" onclick={(e) => menu(e, id)} aria-label={T("Действия", "Options")}><GkIcon n="dots-three" /></button>
            <button class="pb" onclick={() => gk.unsplit(id)} title={T("Убрать из разделённого экрана", "Remove from split view")} aria-label={T("Убрать из разделённого экрана", "Remove from split view")}><GkIcon n="x" size="12px" /></button>
          </div>
          <div class="pc">
            {#if on}<GkContent {gk} {...rest} />
            {:else if !isWeb(u)}
              <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
              <div class="nt0" onclick={() => pick(id)}><div class="in" inert><GkContent {gk} {...rest} at={u || "newtab"} /></div></div>
            {:else}<GkStatic {gk} url={u} page={t.page ?? undefined} onpick={() => {}} onnav={(h) => { pick(id); sim.go(h); }} />{/if}
          </div>
        </section>
      {/if}
    {/each}
  </div>
{/if}

<svelte:window onpointerdowncapture={(e) => {
  // a click anywhere in a background pane makes it the active one
  const p = (e.target as Element).closest?.(".pane:not(.on)");
  if (!p || !el?.contains(p) || (e.target as Element).closest(".ph, a[href], .nt0")) return;
  const id = s?.ids[[...el.querySelectorAll(".pane")].indexOf(p)];
  if (id !== undefined) pick(id, p as HTMLElement);
}} />

<style>
  .panes { flex: 1; min-width: 0; min-height: 0; display: flex; padding: 4px; background: var(--f-frame); }
  .panes.d-col { flex-direction: column; }
  .panes.d-grid { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: minmax(0, 1fr); gap: 6px; } .panes.d-grid[data-n="3"] .pane:first-child { grid-row: span 2; }
  .pane { min-width: 0; min-height: 0; display: flex; flex-direction: column; border-radius: 8px; overflow: hidden; background: var(--f-content); box-shadow: 0 0 0 1px var(--f-sep); }
  .pane.on { box-shadow: 0 0 0 2px var(--f-accent); }
  .dv { flex: none; width: 8px; cursor: ew-resize; position: relative; } .d-col > .dv { width: auto; height: 8px; cursor: ns-resize; } .dv:hover::after { content: ""; position: absolute; inset: 30% 3px; border-radius: 2px; background: var(--f-accent); } .d-col > .dv:hover::after { inset: 3px 30%; }
  .ph { flex: none; display: flex; align-items: center; height: 30px; padding: 0 4px; background: var(--f-tool); color: var(--f-ink); border-bottom: 1px solid var(--f-line); }
  .pt { flex: 1; min-width: 0; height: 24px; display: flex; align-items: center; gap: 6px; border: 0; border-radius: 4px; background: transparent; padding: 0 6px; text-align: left; } .pt span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pb { width: 26px; height: 24px; border: 0; border-radius: 4px; background: transparent; display: grid; place-items: center; } .pb:hover, .pt:hover { background: var(--f-hover); }
  .pc { flex: 1; min-height: 0; display: flex; position: relative; } .nt0, .in { flex: 1; min-width: 0; min-height: 0; display: flex; } .in { pointer-events: none; }
</style>
