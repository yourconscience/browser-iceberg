<!-- One tab, horizontal or vertical: favicon or throbber, sound, title, close, drag, hover preview. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { groupColor } from "../gecko.svelte";
  import type { Tab } from "$lib/sim.svelte";
  import { tabMenu, newGroup } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  interface Props { gk: Gk; t: Tab; i: number; vertical?: boolean; kid?: number; twist?: boolean | null; ontwist?: () => void; cls?: string }
  let { gk, t, i, vertical = false, kid = 0, twist = null, ontwist, cls = "" }: Props = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const g = $derived(gk.groupOf(t.id));
  const url = $derived(t.h[t.i] ?? "");
  const split = $derived(gk.splitOf(t.id));
  let drop = $state<"" | "before" | "after" | "into">("");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let el = $state<HTMLDivElement>();
  $effect(() => () => clearTimeout(timer));

  function where(e: DragEvent): typeof drop {
    const r = el!.getBoundingClientRect();
    const k = vertical ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    if (k > 0.3 && k < 0.7 && gk.groupsOn && !t.pinned) return "into";
    return k < 0.5 ? "before" : "after";
  }
  function ondrop(e: DragEvent) {
    const from = Number(e.dataTransfer?.getData("gk/tab"));
    const w = where(e);
    drop = "";
    if (!e.dataTransfer?.types.includes("gk/tab") || !sim.tabs[from] || from === i) return;
    e.preventDefault();
    const moving = sim.tabs[from].id;
    if (w === "into") { if (g) gk.addToGroup(moving, g.id); else newGroup(gk, [t.id, moving]); return; }
    const to = i + (w === "after" ? 1 : 0) - (from < i ? 1 : 0);
    sim.moveTab(from, Math.max(0, Math.min(sim.tabs.length - 1, to)));
    const mine = gk.groupOf(moving);
    if (g && mine?.id !== g.id) { gk.groups = gk.groups.map((x) => ({ ...x, tabs: x.id === g.id ? [...x.tabs, moving] : x.tabs.filter((y) => y !== moving) })).filter((x) => x.tabs.length); }
    else if (!g && mine) gk.groups = gk.groups.map((x) => ({ ...x, tabs: x.tabs.filter((y) => y !== moving) })).filter((x) => x.tabs.length);
  }
  function enter() {
    clearTimeout(timer);
    if (gk.compact || !gk.pref("browser.tabs.hoverPreview.enabled") || i === sim.ti) return;
    timer = setTimeout(() => {
      const rr = gk.root?.getBoundingClientRect(), r = el?.getBoundingClientRect();
      if (!rr || !r) return;
      const s = gk.scale();
      gk.hover = vertical ? { id: t.id, x: (r.right - rr.left) / s + 6, y: (r.top - rr.top) / s } : { id: t.id, x: (r.left - rr.left) / s, y: (r.bottom - rr.top) / s + 6 };
    }, 450);
  }
  function leave() { clearTimeout(timer); if (gk.hover?.id === t.id) gk.hover = null; }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="gk-tab {cls}" class:on={i === sim.ti} class:pinned={t.pinned} class:in-group={!!g} class:insplit={!!split} class:drop-before={drop === "before"} class:drop-after={drop === "after"} class:drop-into={drop === "into"}
  bind:this={el} style:--g={g ? groupColor(g.color) : null} style:margin-left={kid ? kid * 16 + "px" : null} style:width={kid ? `calc(100% - ${kid * 16}px)` : null} role="tab" tabindex="0" aria-selected={i === sim.ti} title={gk.pref("browser.tabs.hoverPreview.enabled") ? undefined : gk.titleOf(t)} draggable="true"
  onclick={() => { sim.switchTab(i); leave(); }} onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); gk.closeTab(i); } }} oncontextmenu={(e) => { e.stopPropagation(); leave(); gk.openMenu(e, tabMenu(gk, i)); }}
  onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sim.switchTab(i); } }}
  ondragstart={(e) => { e.dataTransfer?.setData("gk/tab", String(i)); leave(); }} ondragover={(e) => { if (e.dataTransfer?.types.includes("gk/tab")) { e.preventDefault(); drop = where(e); } }} ondragleave={() => (drop = "")} {ondrop}
  onpointerenter={enter} onpointerleave={leave}>
  {#if twist !== null}<button class="tw" class:shut={twist} onclick={(e) => { e.stopPropagation(); ontwist?.(); }} aria-label={twist ? T("Развернуть ветку", "Expand branch") : T("Свернуть ветку", "Collapse branch")}><GkIcon n="caret-down" size="11px" /></button>{/if}
  <GkFav {gk} {url} busy={t.busy} />
  {#if gk.isPrivateTab(t) && !gk.priv}<span class="mk-p"><GkIcon n="mask" size="11px" /></span>{/if}
  {#if !t.pinned}
    {#if t.muted}<button class="snd" onclick={(e) => { e.stopPropagation(); t.muted = false; }} aria-label={T("Включить звук", "Unmute tab")} title={T("Включить звук", "Unmute tab")}><GkIcon n="speaker-slash" size="13px" /></button>{/if}
    <span class="tt">{gk.titleOf(t)}</span>
    {#if split}<GkIcon n="split" size="12px" class="sp" />{/if}
    <button class="tx" onclick={(e) => { e.stopPropagation(); leave(); gk.closeTab(i); }} aria-label={T("Закрыть вкладку", "Close tab")} title={T("Закрыть вкладку", "Close tab")}><GkIcon n="x" size="11px" /></button>
  {/if}
</div>

<style>
  .tw { flex: none; width: 18px; height: 18px; margin: 0 -2px 0 -4px; padding: 0; border: 0; border-radius: 3px; background: transparent; display: grid; place-items: center; transition: transform .12s; }
  .tw:hover { background: var(--f-hover); } .tw.shut { transform: rotate(-90deg); }
  .gk-tab.drop-after { box-shadow: 2px 0 0 var(--f-accent); }
  .gk-tab :global(.sp) { opacity: .7; }
  .gk-tab.insplit:not(.on) { background: var(--f-hover); }
</style>
