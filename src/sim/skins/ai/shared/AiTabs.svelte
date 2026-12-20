<!--
  The tab strip of the chat browsers, across the top or down the side: favicons, close boxes, drag to
  reorder, middle click, pinned tabs, coloured groups that fold. Skins restyle it through --tb-*.
-->
<script lang="ts">
  import type { Tab } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "./AiFavicon.svelte";
  import { urlOf, type AiBase, type Group } from "./base.svelte";

  interface Props {
    base: AiBase;
    vertical?: boolean;
    /** Only these tabs (Neon shows one task at a time). */
    only?: (t: Tab) => boolean;
    onctx: (i: number, e: MouseEvent) => void;
    onnew?: () => void;
    onclose?: (i: number) => void;
    onpick?: () => void;
    /** Where the "+" sits; Atlas keeps it at the start. */
    plus?: "start" | "end" | "none";
    newLabel?: string;
    groups?: boolean;
    big?: boolean;
  }
  let { base, vertical = false, only, onctx, onnew, onclose, onpick, plus = "end", newLabel, groups = false, big = false }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let drag = $state(-1), over = $state(-1);
  const runs = $derived.by(() => {
    const out: { key: string; g?: Group; ids: number[] }[] = [];
    sim.tabs.forEach((x, i) => {
      if (only && !only(x)) return;
      const g = groups && !x.pinned ? base.groupOf(x) : undefined;
      const last = out[out.length - 1];
      if (g && last?.g?.id === g.id) last.ids.push(i);
      else out.push({ key: (g ? g.id + ":" : "t") + x.id, g, ids: [i] });
    });
    return out;
  });
  const close = (i: number) => (onclose ? onclose(i) : sim.closeTab(i));
  function groupMenu(e: MouseEvent, g: Group) {
    base.popAt(e, [
      { label: t("Переименовать...", "Rename..."), icon: "pencil-simple", act: () => sim.prompt(t("Название группы", "Group name"), g.name, (v) => { if (v.trim()) g.name = v.trim(); }, { title: g.name }) },
      { label: g.fold ? t("Развернуть", "Expand") : t("Свернуть", "Collapse"), icon: g.fold ? "caret-down" : "caret-up", act: () => (g.fold = !g.fold) },
      { label: t("Разгруппировать", "Ungroup"), icon: "x", act: () => { for (const x of sim.tabs) if (base.inGroup[x.id] === g.id) base.ungroup(x.id); } },
    ]);
  }
</script>

{#snippet add()}
  <button class="tb-new" onclick={() => (onnew ? onnew() : sim.newTab())} title={(newLabel ?? t("Новая вкладка", "New Tab")) + " (⌘T)"} aria-label={newLabel ?? t("Новая вкладка", "New Tab")}><Icon name="plus" />{#if vertical}<span>{newLabel ?? t("Новая вкладка", "New Tab")}</span>{/if}</button>
{/snippet}

{#snippet one(i: number)}
  {@const x = sim.tabs[i]}
  {@const u = urlOf(x)}
  {@const ic = base.icon(u)}
  <div class="tb-t" class:on={i === sim.ti} class:pin={x.pinned} class:over={over === i && drag !== i} data-tab={x.id} role="tab" tabindex="0" aria-selected={i === sim.ti} draggable="true" title={base.title(x)}
    onclick={() => { sim.switchTab(i); onpick?.(); }} onkeydown={(e) => { if (e.key === "Enter") { sim.switchTab(i); onpick?.(); } }}
    onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); close(i); } }} oncontextmenu={(e) => onctx(i, e)}
    ondragstart={() => (drag = i)} ondragend={() => { drag = over = -1; }} ondragover={(e) => { if (drag >= 0) { e.preventDefault(); over = i; } }}
    ondrop={(e) => { e.preventDefault(); if (drag >= 0) sim.moveTab(drag, i); drag = over = -1; }}>
    {#if ic && !x.busy}<span class="tb-ic"><Icon name={ic} /></span>{:else}<AiFavicon url={u} size={16} busy={x.busy} fallback={base.names.newtab?.[2] ?? "globe"} />{/if}
    {#if !x.pinned || vertical}<span class="tb-l">{base.title(x)}</span>{/if}
    {#if big}<button class="tb-x" onclick={(e) => { e.stopPropagation(); onctx(i, e); }} aria-label={t("Действия с вкладкой", "Tab actions")}><Icon name="dots-three" /></button>{/if}
    {#if !x.pinned}<button class="tb-x" onclick={(e) => { e.stopPropagation(); close(i); }} aria-label={t("Закрыть вкладку", "Close tab")} title={t("Закрыть вкладку", "Close tab")}><Icon name="x" /></button>{/if}
  </div>
{/snippet}

<div class="tb" class:vert={vertical} class:big role="tablist" aria-orientation={vertical ? "vertical" : "horizontal"}>
  {#if plus === "start"}{@render add()}{/if}
  {#each runs as r (r.key)}
    {#if r.g}
      <div class="tb-g" class:fold={r.g.fold} style:--g={r.g.color}>
        <button class="tb-gn" onclick={() => (r.g!.fold = !r.g!.fold)} oncontextmenu={(e) => groupMenu(e, r.g!)} aria-expanded={!r.g.fold} title={t("Свернуть или развернуть группу", "Fold or unfold the group")}>{r.g.name}{#if r.g.fold}<i>{r.ids.length}</i>{/if}</button>
        {#if !r.g.fold}{#each r.ids as i (sim.tabs[i].id)}{@render one(i)}{/each}{/if}
      </div>
    {:else}{@render one(r.ids[0])}{/if}
  {/each}
  {#if plus === "end"}{@render add()}{/if}
</div>

<style>
  .tb { display: flex; align-items: center; gap: var(--tb-gap, 4px); min-width: 0; flex: 1; height: 100%; overflow: hidden; }
  .tb-t { position: relative; flex: 0 1 var(--tb-w, 208px); min-width: 38px; height: var(--tb-h, 30px); display: flex; align-items: center; gap: 8px; padding: 0 6px 0 10px; border-radius: var(--tb-r, 9px); color: var(--tb-ink, inherit); cursor: default; overflow: hidden; transition: background .12s; }
  .tb-t:hover { background: var(--tb-hov, rgba(127, 127, 127, .14)); }
  .tb-t.on { background: var(--tb-on, #fff); color: var(--tb-on-ink, inherit); box-shadow: var(--tb-shadow, none); }
  .tb-t.pin { flex: none; min-width: 0; padding: 0 9px; }
  .tb-t.over { box-shadow: inset 3px 0 0 var(--ai-acc, #2563eb); }
  .tb-ic { width: 16px; height: 16px; display: grid; place-items: center; flex: none; font-size: 15px; opacity: .8; }
  .tb-l { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; -webkit-mask: linear-gradient(90deg, #000 calc(100% - 16px), transparent); mask: linear-gradient(90deg, #000 calc(100% - 16px), transparent); }
  .tb-x { flex: none; width: 20px; height: 20px; display: none; place-items: center; border: 0; border-radius: 6px; background: none; color: inherit; font-size: 12px; opacity: .65; cursor: pointer; }
  .tb-t:hover .tb-x, .tb-t.on .tb-x { display: grid; }
  .tb-x:hover { background: rgba(127, 127, 127, .24); opacity: 1; }
  .tb-new { flex: none; display: flex; align-items: center; justify-content: center; gap: 9px; width: 28px; height: 28px; border: 0; border-radius: var(--tb-r, 9px); background: none; color: inherit; font: inherit; font-size: 14px; opacity: .75; cursor: pointer; }
  .tb-new:hover { background: var(--tb-hov, rgba(127, 127, 127, .14)); opacity: 1; }
  .tb-g { display: flex; align-items: center; gap: var(--tb-gap, 4px); min-width: 0; flex: 0 1 auto; padding: 0 3px 0 0; border-radius: 10px; background: color-mix(in srgb, var(--g) 16%, transparent); }
  .tb-gn { flex: none; display: inline-flex; align-items: center; gap: 6px; max-width: 130px; height: 22px; margin: 0 2px 0 4px; padding: 0 9px; border: 0; border-radius: 7px; background: var(--g); color: #fff; font: inherit; font-weight: 600; font-size: 12px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tb-gn i { font-style: normal; opacity: .85; }
  /* down the side */
  .vert { flex-direction: column; align-items: stretch; height: auto; overflow: visible; flex: none; }
  .vert .tb-t, .vert .tb-t.pin { flex: none; width: 100%; padding: 0 6px 0 10px; height: var(--tb-vh, 34px); }
  .vert .tb-new { width: 100%; justify-content: flex-start; padding: 0 12px; height: var(--tb-vh, 34px); font-size: inherit; }
  .vert .tb-g { flex-direction: column; align-items: stretch; padding: 4px; border-radius: 12px; }
  .vert .tb-gn { align-self: flex-start; margin: 2px 0 2px 4px; max-width: 90%; }
  .big { --tb-vh: 46px; }
  .big .tb-x { display: grid; width: 38px; height: 38px; font-size: 16px; }
</style>
