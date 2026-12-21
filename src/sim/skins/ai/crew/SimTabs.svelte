<!--
  The tabs of one set of tabs (a Space, an agent's tab group): favicon, title, close, middle click.
  It works on any Sim, so a window can show tabs of several sets side by side.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  interface Props {
    sim: Sim;
    /** This set is the one in the page area; its current tab is drawn as selected. */
    active: boolean;
    onpick: (i: number) => void;
    onclose?: (i: number) => void;
    title?: (x: Tab) => string;
    icon?: (x: Tab) => string | null;
    vertical?: boolean;
    /** The agent drives these tabs: no close boxes. */
    locked?: boolean;
    oncontext?: (i: number, e: MouseEvent) => void;
  }
  let { sim, active, onpick, onclose, title, icon, vertical = false, locked = false, oncontext }: Props = $props();
  const name = (x: Tab) => title?.(x) || x.title || display(x.h[x.i] ?? "", true) || sim.t("Новая вкладка", "New Tab");
  const close = (i: number) => (onclose ? onclose(i) : sim.closeTab(i));
</script>

{#each sim.tabs as x, i (x.id)}
  {@const ic = icon?.(x)}
  <div class="st" class:on={active && i === sim.ti} class:vert={vertical} role="tab" tabindex="0" aria-selected={active && i === sim.ti} title={name(x)}
    onclick={() => onpick(i)} onkeydown={(e) => { if (e.key === "Enter") onpick(i); }} onauxclick={(e) => { if (e.button === 1 && !locked) { e.preventDefault(); close(i); } }} oncontextmenu={(e) => { if (oncontext) { e.preventDefault(); oncontext(i, e); } }}>
    {#if ic}<span class="st-ic"><Icon name={ic} /></span>{:else}<AiFavicon url={x.h[x.i] ?? ""} size={16} busy={x.busy} />{/if}
    <span class="st-l">{name(x)}</span>
    {#if !locked}<button class="st-x" onclick={(e) => { e.stopPropagation(); close(i); }} aria-label={sim.t("Закрыть вкладку", "Close tab")}><Icon name="x" /></button>{/if}
  </div>
{/each}

<style>
  .st { position: relative; flex: 0 1 var(--st-w, 220px); min-width: 44px; height: var(--st-h, 32px); display: flex; align-items: center; gap: 8px; padding: 0 6px 0 11px; border-radius: var(--st-r, 9px 9px 0 0); color: var(--st-ink, inherit); cursor: default; overflow: hidden; }
  .st:hover { background: var(--st-hov, rgba(127, 127, 127, .14)); }
  .st.on { background: var(--st-on, #fff); box-shadow: var(--st-shadow, none); }
  .st-ic { width: 16px; height: 16px; display: grid; place-items: center; flex: none; opacity: .8; }
  .st-l { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; -webkit-mask: linear-gradient(90deg, #000 calc(100% - 14px), transparent); mask: linear-gradient(90deg, #000 calc(100% - 14px), transparent); }
  .st-x { flex: none; width: 20px; height: 20px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: inherit; font-size: 11px; opacity: .7; cursor: pointer; }
  .st-x:hover { background: rgba(127, 127, 127, .26); opacity: 1; }
  .vert { flex: none; width: 100%; height: var(--st-vh, 34px); border-radius: 9px; }
</style>
