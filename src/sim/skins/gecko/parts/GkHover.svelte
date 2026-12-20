<!-- The card under a hovered tab: title, address, a live thumbnail of its page. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { isWeb } from "../gecko.svelte";
  import { display } from "$lib/sim.svelte";
  import GkStatic from "./GkStatic.svelte";
  let { gk }: { gk: Gk } = $props();
  const t = $derived(gk.hover ? gk.sim.tabs.find((x) => x.id === gk.hover!.id) : undefined);
  const u = $derived(t?.h[t.i] ?? "");
  const x = $derived(Math.max(6, Math.min(gk.hover?.x ?? 0, (gk.root?.offsetWidth ?? 800) - 292)));
  const y = $derived(Math.min(gk.hover?.y ?? 0, (gk.root?.offsetHeight ?? 600) - 220));
</script>

{#if gk.hover && t}
  <div class="hv" style:left="{x}px" style:top="{y}px" role="tooltip">
    <b>{gk.titleOf(t)}</b>{#if isWeb(u)}<span>{display(u, true)}</span>
    <div class="im"><GkStatic {gk} url={u} page={t.page ?? undefined} scale={0.3} inert /></div>{/if}
  </div>
{/if}

<style>
  .hv { position: absolute; z-index: 58; width: 280px; border-radius: 8px; overflow: hidden; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: 0 6px 22px rgba(0, 0, 0, .3), 0 0 0 1px var(--f-panel-line); pointer-events: none; display: grid; animation: hvin .12s ease-out; }
  @keyframes hvin { from { opacity: 0; transform: translateY(-4px); } }
  b { padding: 8px 12px 0; font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } b:last-child { padding-bottom: 8px; }
  span { padding: 2px 12px 8px; color: var(--f-ink2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .im { height: 140px; border-top: 1px solid var(--f-panel-line); }
</style>
