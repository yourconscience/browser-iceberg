<!--
  Tabs as cards: a grid, a list or a stack. Tab groups show as one card with four miniatures and open
  in their own sheet. Swipe a card sideways to close it.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { GCOLORS, type Mob, type TGroup } from "./mob.svelte";
  import Fav from "./Fav.svelte";
  import Thumb from "./Thumb.svelte";
  import Sheet from "./Sheet.svelte";
  interface Props { m: Mob<any>; layout?: "grid" | "list" | "stack"; filter?: string; dark?: boolean; groups?: boolean; /** Selection mode: ids of the chosen tabs. */ picked?: number[] | null; onpicked?: (ids: number[]) => void; only?: "groups" | null; class?: string }
  let { m, layout = "grid", filter = "", dark = false, groups = true, picked = null, onpicked, only = null, class: cls = "" }: Props = $props();
  const sim = $derived(m.sim);
  let open = $state<number | null>(null);
  let swipe = $state<{ id: number; x: number; from: number } | null>(null);
  const q = $derived(filter.trim().toLowerCase());
  type Cell = { g: TGroup; list: { i: number }[] } | { g?: undefined; i: number };
  const cells = $derived.by(() => {
    const out: Cell[] = [], seen = new Set<number>();
    sim.tabs.forEach((t, i) => {
      if (q && !(m.title(t) + m.tabUrl(t)).toLowerCase().includes(q)) return;
      const g = groups && !q && picked === null ? m.groupOf(t) : undefined;
      if (g) { if (!seen.has(g.id)) { seen.add(g.id); out.push({ g, list: m.tabsIn(g.id) }); } }
      else if (!only) out.push({ i });
    });
    return out;
  });
  const grp = $derived(open === null ? null : m.groups.find((g) => g.id === open) ?? null);
  function tap(i: number) {
    const t = sim.tabs[i];
    if (picked) { onpicked?.(picked.includes(t.id) ? picked.filter((x) => x !== t.id) : [...picked, t.id]); return; }
    sim.switchTab(i); m.clear();
  }
  function down(e: PointerEvent, id: number) { if (e.pointerType !== "mouse") swipe = { id, x: 0, from: e.clientX }; }
  function move(e: PointerEvent) { if (swipe) swipe.x = e.clientX - swipe.from; }
  function up(i: number) { if (swipe && Math.abs(swipe.x) > 90) m.shut(i); swipe = null; }
</script>

{#snippet card(i: number)}
  {@const t = sim.tabs[i]}
  {#if t}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="tc" class:on={i === sim.ti && !picked} class:sel={picked?.includes(t.id)} onpointerdown={(e) => down(e, t.id)} onpointermove={move} onpointerup={() => up(i)} onpointercancel={() => (swipe = null)}
      style:transform={swipe?.id === t.id && Math.abs(swipe.x) > 8 ? `translateX(${swipe.x}px)` : null} style:opacity={swipe?.id === t.id ? 1 - Math.min(0.7, Math.abs(swipe.x) / 220) : null}>
      <div class="h"><Fav {m} url={m.tabUrl(t)} size={layout === "list" ? 26 : 16} busy={t.busy} />
        <button class="nm" onclick={() => tap(i)}><span>{m.title(t)}</span>{#if layout === "list"}<small>{m.addr(m.tabUrl(t)) || m.t("новая вкладка", "new tab")}</small>{/if}</button>
        {#if picked}<button class="x" class:on={picked.includes(t.id)} onclick={() => tap(i)} aria-label={m.t("Выбрать вкладку", "Select tab")}><i class="chk"><Icon name="check" /></i></button>
        {:else}<button class="x" onclick={() => m.shut(i)} aria-label={m.t("Закрыть вкладку", "Close tab")}><Icon name="x" /></button>{/if}
      </div>
      {#if layout !== "list"}<button class="pv" onclick={() => tap(i)} aria-label={m.title(t)}><Thumb {sim} tab={t} {dark} scale={layout === "stack" ? 0.8 : 0.42} /></button>{/if}
    </div>
  {/if}
{/snippet}

<div class="tg l-{layout} {cls}">
  {#each cells as c (c.g ? "g" + c.g.id : "t" + (sim.tabs[c.i]?.id ?? c.i))}
    {#if c.g}
      {@const g = c.g}
      <div class="tc gr" class:on={c.list.some((x) => x.i === sim.ti)} style:--gc={g.color}>
        <div class="h"><i class="dot"></i><button class="nm" onclick={() => (open = g.id)}><span>{g.name}</span></button><button class="x" onclick={() => (open = g.id)} aria-label={m.t("Открыть группу", "Open group")}><Icon name="dots-three-vertical" /></button></div>
        {#if layout !== "list"}<button class="pv four" onclick={() => (open = g.id)} aria-label={g.name}>{#each c.list.slice(0, 4) as x (x.i)}<span><Thumb {sim} tab={sim.tabs[x.i]} {dark} scale={0.2} /></span>{/each}{#if c.list.length > 4}<em>+{c.list.length - 4}</em>{/if}</button>{/if}
      </div>
    {:else}{@render card(c.i)}{/if}
  {/each}
  {#if !cells.length}<div class="empty" style="grid-column: 1 / -1"><span class="eic"><Icon name={only ? "squares-four" : "magnifying-glass"} /></span><b>{only ? m.t("Групп пока нет", "No tab groups yet") : m.t("Ничего не найдено", "No tabs found")}</b>
    {#if only}<button class="btn pri" onclick={() => m.makeGroup([sim.tab.id])}>{m.t("Создать из текущей вкладки", "Create from the current tab")}</button>{/if}</div>{/if}
</div>

{#if grp}
  <Sheet {m} onclose={() => (open = null)} class="gsheet">
    <div class="gh"><i class="dot" style:--gc={grp.color}></i><input value={grp.name} onchange={(e) => m.editGroup(grp!.id, { name: e.currentTarget.value || grp!.name })} aria-label={m.t("Название группы", "Group name")} /></div>
    <div class="gcol">{#each GCOLORS as c (c)}<button class:on={grp.color === c} style:background={c} aria-label={m.t("Цвет группы", "Group colour") + " " + c} onclick={() => m.editGroup(grp!.id, { color: c })}></button>{/each}</div>
    <div class="tg l-grid in">{#each m.tabsIn(grp.id) as x (x.t.id)}{@render card(x.i)}{/each}
      <button class="tc add" onclick={() => m.newTab("newtab", grp!.id)}><Icon name="plus" /><span>{m.t("Новая вкладка в группе", "New tab in group")}</span></button></div>
    <div class="gact"><button class="btn" onclick={() => { const g = grp!.id; open = null; m.ungroup(g); }}>{m.t("Разгруппировать", "Ungroup")}</button><button class="btn" onclick={() => { const g = grp!.id; open = null; m.closeGroup(g); }}>{m.t("Закрыть группу", "Close group")}</button></div>
  </Sheet>
{/if}

<style>
  .tg { display: grid; gap: 12px; padding: 8px 14px 24px; align-content: start; }
  .l-grid { grid-template-columns: 1fr 1fr; }
  .l-list { gap: 0; padding: 0; }
  .tc { position: relative; min-width: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--tc-r, 18px); background: var(--tc-bg, var(--a-surf)); padding: 0 var(--tc-p, 5px) var(--tc-p, 5px); border: 0; transition: opacity .15s; touch-action: pan-y; }
  .tc.on { background: var(--tc-on, var(--a-acc)); color: var(--tc-onink, var(--a-onacc)); }
  .tc.sel { box-shadow: 0 0 0 3px var(--a-acc); }
  .h { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 0 0 8px; font-size: 13px; }
  .nm { flex: 1; min-width: 0; height: 38px; border: 0; padding: 0; background: transparent; text-align: left; display: grid; align-content: center; font-weight: 500; } .nm span, .nm small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .nm small { color: var(--a-mut); font-weight: 400; font-size: 13px; }
  .x { flex: none; width: 34px; height: 38px; border: 0; background: transparent; display: grid; place-items: center; font-size: 17px; }
  .pv { position: relative; height: var(--tc-h, 196px); border: 0; padding: 0; border-radius: calc(var(--tc-r, 18px) - 5px); overflow: hidden; background: var(--a-surf2); display: block; width: 100%; }
  .four { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 5px; background: transparent; } .four span { position: relative; overflow: hidden; border-radius: 9px; background: var(--a-surf2); }
  .four em { position: absolute; right: 6px; bottom: 6px; font: 600 13px/24px var(--a-font); padding: 0 8px; border-radius: 12px; background: rgba(0, 0, 0, .6); color: #fff; }
  .gr { box-shadow: inset 0 0 0 2px var(--gc); }
  .dot { flex: none; width: 14px; height: 14px; border-radius: 50%; background: var(--gc); }
  .l-list .tc { border-radius: 0; background: transparent; border-bottom: 1px solid var(--a-line); } .l-list .tc.on { background: var(--a-surf); color: inherit; box-shadow: inset 4px 0 0 var(--a-acc); } .l-list .gr { box-shadow: inset 4px 0 0 var(--gc); }
  .l-list .h { height: 66px; font-size: 15.5px; gap: 14px; padding-left: 16px; } .l-list .nm { height: 60px; } .l-list .x { width: 48px; height: 60px; }
  .l-stack { gap: 0; padding: 8px 22px 40px; } .l-stack .tc { box-shadow: 0 -6px 20px -8px rgba(0, 0, 0, .35); } .l-stack .tc + .tc { margin-top: -190px; } .l-stack .pv { height: 290px; }
  .gh { display: flex; align-items: center; gap: 12px; padding: 4px 8px 10px; } .gh input { flex: 1; min-width: 0; height: 44px; border: 0; border-bottom: 2px solid var(--a-line); outline: 0; background: transparent; font-size: 19px; } .gh input:focus { border-color: var(--a-acc); }
  .gcol { display: flex; justify-content: space-between; padding: 0 6px 12px; } .gcol button { width: 34px; height: 34px; border-radius: 50%; border: 0; } .gcol .on { box-shadow: 0 0 0 3px var(--a-pop), 0 0 0 5px var(--a-ink); }
  .in { padding: 0 2px 12px; --tc-h: 150px; } .add { min-height: 150px; align-items: center; justify-content: center; gap: 8px; font-size: 13px; text-align: center; color: var(--a-mut); } .add :global(svg) { font-size: 28px; }
  .gact { display: flex; gap: 10px; } .gact .btn { flex: 1; }
</style>
